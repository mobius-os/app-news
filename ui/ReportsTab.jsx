import React, { useState, useEffect, useCallback, useRef } from 'react'
import { flushSync } from 'react-dom'
import { ChevronRight } from '@openai/apps-sdk-ui/components/Icon'
import { formatDate, decideGenerateOutcome, selectRefreshTriggers } from '../domain.js'
import { isErrorReport, reportMastheadTitle } from '../report-schema.mjs'
import {
  readCache,
  writeCache,
  loadReportEntries,
  loadReportBody,
  loadRunStatus,
} from '../storage.js'
import { signal, signalError } from '../signals.js'
import { ReportReader } from './ReportReader.jsx'

// Shown when an accepted trigger can no longer be expected to bring a result
// (see decideGenerateOutcome).
const UNCONFIRMED_RUN_MESSAGES = {
  'not-started': 'News couldn’t confirm that a new run started. The last one may still be finishing — try again in a moment.',
  lost: 'News couldn’t confirm how that run ended. Check today’s report, or try again.',
}

function ageDays(dateStr) {
  const then = Date.parse(`${dateStr}T12:00:00`)
  if (!Number.isFinite(then)) return 0
  return Math.max(0, Math.floor((Date.now() - then) / 86_400_000))
}

export function ReportsTab({ appId, token, online, preferences, onSetup, onRequestGenerate }) {
  const initialCacheRef = useRef(null)
  if (initialCacheRef.current === null) initialCacheRef.current = readCache(appId) || {}
  const [entries, setEntries] = useState([])
  const [reportCache, setReportCache] = useState(() => ({
    reports: initialCacheRef.current.reports || {},
    mtimes: initialCacheRef.current.mtimes || {},
  }))
  const cachedReports = reportCache.reports
  // Live mirror of cachedReports for the prefetch loop's already-cached
  // guard. Keeping cachedReports itself out of the prefetch effect's deps
  // stops the same feedback loop the reader had: caching a body changes
  // cachedReports, which would re-run the effect, cancel the in-flight
  // load, and restart — N runs for N reports. Read the ref instead so the
  // prefetch fires once per entries change.
  const cachedReportsRef = useRef(cachedReports)
  cachedReportsRef.current = cachedReports
  const cachedMtimesRef = useRef(reportCache.mtimes)
  cachedMtimesRef.current = reportCache.mtimes
  const [loading, setLoading] = useState(true)
  const [detail, setDetail] = useState(null)
  const [openingDate, setOpeningDate] = useState('')
  const [generating, setGenerating] = useState(null)
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [listError, setListError] = useState(null)
  const pollRef = useRef(null)
  const generatingRef = useRef(false)
  const activeGenerationRef = useRef(null)
  const onlineRef = useRef(online)
  onlineRef.current = online
  const navRef = useRef(null)
  const openingRef = useRef(false)

  const cacheBody = useCallback((date, body, sourceMtime = '') => {
    const knownMtime = sourceMtime || entries.find((entry) => entry.date === date)?.mtime || ''
    setReportCache((prev) => {
      const next = {
        reports: { ...prev.reports, [date]: body },
        mtimes: knownMtime ? { ...prev.mtimes, [date]: knownMtime } : prev.mtimes,
      }
      writeCache(appId, entries.map((e) => e.date), next.reports, next.mtimes)
      return next
    })
  }, [appId, entries])

  // Stop waiting for a manual generation and offer Generate again. Returns
  // false when another relist already ended it.
  const endGeneration = useCallback((active) => {
    // Idempotency guard: two relists (the 15s poll and a visibility/online
    // relist) can both observe the same terminal after their awaits. Only the
    // first settles — a stale caller finds the ref already cleared and bails, so
    // generate_completed can't fire twice.
    if (activeGenerationRef.current !== active) return false
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
    activeGenerationRef.current = null
    setGenerating(null)
    generatingRef.current = false
    return true
  }, [])

  // Terminate a manual generation honestly: stop the poll, cache the landed
  // body, clear the busy state, and surface the outcome. `status` is 'ok' or
  // 'error'; on 'error' the banner shows the run's own explanation when it
  // recorded one, and the existing feed (which may hold a preserved good
  // digest) is left intact.
  const settleGeneration = useCallback((active, finalEntries, status, freshBody, message = '') => {
    if (!endGeneration(active)) return
    if (freshBody && freshBody.date) {
      const sourceMtime = finalEntries.find((entry) => entry.date === freshBody.date)?.mtime || ''
      setReportCache((prev) => {
        const next = {
          reports: { ...prev.reports, [freshBody.date]: freshBody },
          mtimes: sourceMtime ? { ...prev.mtimes, [freshBody.date]: sourceMtime } : prev.mtimes,
        }
        writeCache(appId, finalEntries.map((e) => e.date), next.reports, next.mtimes)
        return next
      })
    }
    const seconds = Math.max(0, Math.round((Date.now() - active.started) / 1000))
    if (status === 'ok') {
      setErrorMsg('')
      setStatusMsg('Report ready.')
      setTimeout(() => setStatusMsg(''), 3500)
    } else {
      setStatusMsg('')
      setErrorMsg(message || 'That run didn’t finish — your last digest is unchanged. Open today for details.')
      setTimeout(() => setErrorMsg(''), 6000)
    }
    // Gated on the real run outcome (should-fix): the completed signal + the
    // "Report ready." toast no longer fire for a landed ERROR report, so
    // Reflection's success counts stay honest.
    signal('generate_completed', { status, seconds })
  }, [appId, endGeneration])

  // Decide whether the in-flight manual generation has finished and, if so,
  // settle it. PRIMARY signal is the run-status side file
  // (reports/<date>.run.json) fetch.sh writes on every terminal — it fires even
  // when the overwrite guard leaves today's report untouched (a failed rerun
  // that preserves a good digest), the exact case the mtime heuristic below
  // cannot see (the blocker this closes). When run.json is ABSENT (pre-upgrade
  // fetch.sh) we fall back to the legacy new-file/mtime detection and gate its
  // success on the landed report's kind.
  const evaluateGeneration = useCallback(async (active, { entries: finalEntries, runDate }, waitedMs) => {
    const runStatus = runDate ? await loadRunStatus(appId, token, runDate) : null
    // A record that is listed but can't be read may belong to a run in flight.
    const record = runDate ? runStatus || {} : null
    const outcome = decideGenerateOutcome(record, { finishedAt: active.beforeRunFinishedAt }, waitedMs)
    if (outcome.kind === 'done') {
      // The stored report for the run's date is the source of truth for the
      // body (the good digest on a preserved failure, the error report on a
      // first-run failure, the fresh digest on success).
      const runEntry = finalEntries.find((e) => e.date === runDate)
      const freshBody = runEntry ? await loadReportBody(appId, token, runEntry) : null
      settleGeneration(active, finalEntries, outcome.status, freshBody, outcome.message)
      return
    }
    // No readable run.json — legacy mtime / new-file heuristic.
    const done = !runStatus && finalEntries.find((e) =>
      !active.knownFiles.has(`${e.date}.${e.ext || 'html'}`)
      || (e.mtime && e.mtime !== active.beforeMtime[e.date]))
    if (done) {
      const freshBody = await loadReportBody(appId, token, done)
      const status = isErrorReport(freshBody) ? 'error' : 'ok'
      settleGeneration(active, finalEntries, status, freshBody)
      return
    }
    const message = UNCONFIRMED_RUN_MESSAGES[outcome.kind]
    if (!message || !endGeneration(active)) return
    setStatusMsg('')
    setErrorMsg(message)
    signalError(`run ${outcome.kind}`, 'generate')
  }, [appId, token, endGeneration, settleGeneration])

  const refreshReports = useCallback(async ({ signalReady = false } = {}) => {
    const askedAt = Date.now()
    const listed = await loadReportEntries(appId, token)
    let finalEntries = []
    if (!listed.ok) {
      const cache = readCache(appId)
      finalEntries = (cache?.dates || []).map((d) => ({
        date: d,
        ext: cache?.reports?.[d]?.html ? 'html' : 'json',
        mtime: '',
      }))
      setEntries(finalEntries)
      if (finalEntries.length === 0 && onlineRef.current) {
        setListError(listed.status || 0)
        // Deduped at the emitter (should-fix): the active-generation poll (15s)
        // and the while-visible poll (60s) both call refreshReports, so an
        // outage would otherwise emit this every tick. signalError collapses
        // identical rows to one per 60s window.
        signalError('report listing failed', 'reports_list')
      } else {
        setListError(null)
      }
      setLoading(false)
      if (signalReady) signal('app_ready', { item_count: finalEntries.length })
      return finalEntries
    }

    finalEntries = listed.entries
    setListError(null)
    setEntries(finalEntries)
    setLoading(false)
    if (signalReady) signal('app_ready', { item_count: finalEntries.length })

    const active = activeGenerationRef.current
    // Judge the listing by when it was requested: one older than the trigger
    // says nothing about it, and a device can sleep while a request is open.
    if (active && askedAt >= active.started) await evaluateGeneration(active, listed, askedAt - active.started)
    return finalEntries
  }, [appId, token, evaluateGeneration])

  useEffect(() => {
    refreshReports({ signalReady: true })
  }, [refreshReports])

  useEffect(() => {
    if (online) refreshReports()
  }, [online, refreshReports])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    // Live-refresh for OUT-OF-BAND (cron) writes. We deliberately do NOT wire
    // window.mobius.storage.subscribe/subscribeText: runtime subscribe only
    // re-notifies on THIS tab's own writes/reads, so a cron PUT from fetch.sh
    // never fires it — subscribing would imply a live-update path that does not
    // exist. Do not "upgrade" this back to subscribe (see selectRefreshTriggers).
    // Instead we relist on the events that actually signal the world may have
    // changed under us: foreground, reconnect, and a quiet while-visible poll.
    const triggers = new Set(selectRefreshTriggers(window.mobius))
    const cleanups = []

    if (triggers.has('visibility')) {
      const onVisible = () => {
        if (document.visibilityState === 'visible') refreshReports()
      }
      document.addEventListener('visibilitychange', onVisible)
      cleanups.push(() => document.removeEventListener('visibilitychange', onVisible))
    }

    if (triggers.has('online') && typeof window.mobius?.onOnlineChange === 'function') {
      const unsub = window.mobius.onOnlineChange((isOnline) => {
        if (isOnline) refreshReports()
      })
      cleanups.push(() => { try { unsub?.() } catch {} })
    }

    if (triggers.has('poll')) {
      // Modest 60s relist while the tab is foregrounded so a scheduled digest
      // that lands while the app is open appears without a manual reopen. Skips
      // ticks while hidden or offline so a backgrounded tab isn't kept awake and
      // an offline tab doesn't spin failing requests.
      const id = setInterval(() => {
        if (document.visibilityState === 'visible' && onlineRef.current) refreshReports()
      }, 60_000)
      cleanups.push(() => clearInterval(id))
    }

    return () => { for (const c of cleanups) c() }
  }, [refreshReports])

  useEffect(() => () => {
    if (pollRef.current) clearInterval(pollRef.current)
    try { navRef.current?.close?.() } catch {}
  }, [])

  useEffect(() => {
    if (!entries.length) return undefined
    let cancelled = false
    ;(async () => {
      for (const entry of entries.slice(0, 6)) {
        if (cancelled) return
        const cached = cachedReportsRef.current[entry.date]
        const cachedMtime = cachedMtimesRef.current[entry.date]
        // A same-day regeneration keeps the filename but advances mtime. A
        // blank mtime means this is an offline listing, where the cached body
        // is deliberately the only source available.
        if (cached && (!entry.mtime || cachedMtime === entry.mtime)) continue
        const body = await loadReportBody(appId, token, entry)
        if (cancelled) return
        if (body) cacheBody(entry.date, body, entry.mtime)
      }
    })()
    return () => { cancelled = true }
  }, [entries, appId, token])

  const openDetail = useCallback(async (entry) => {
    if (openingRef.current) return
    openingRef.current = true
    setOpeningDate(entry.date)

    if (typeof window !== 'undefined' && window.mobius?.nav?.open) {
      let handle = null
      handle = window.mobius.nav.open('news-report', {
        onBack: () => {
          navRef.current = null
          setDetail(null)
        },
        onForward: () => {
          navRef.current = handle
          setDetail(entry)
        },
      })
      navRef.current = handle
      const { status } = await handle.outcome
      if (navRef.current !== handle) {
        openingRef.current = false
        setOpeningDate('')
        handle.close()
        return
      }
      if (status !== 'owned' && status !== 'standalone') {
        openingRef.current = false
        setOpeningDate('')
        navRef.current = null
        return
      }
    }
    // Keep the report list painted until the shell owns the Back target, then
    // commit the opaque reader in this same task. This preserves Android's
    // list-page back preview without leaving another React frame in which the
    // released card snaps back before the reader covers it.
    flushSync(() => {
      setOpeningDate('')
      setDetail(entry)
    })
    openingRef.current = false
    // Count how many articles are in the cached report (if available) so
    // Dreaming knows roughly how much content the user consumed. HTML reports
    // (the current format) normalize to sections:[] + a populated headlines[],
    // so test sections.LENGTH, not its truthiness — an empty-but-present array
    // is truthy and would otherwise pin every HTML report's count to 0.
    const cached = cachedReportsRef.current[entry.date]
    const articleCount = cached?.sections?.length
      ? cached.sections.reduce((n, s) => n + (s.articles?.length || 0), 0)
      : (cached?.headlines?.length ?? 0)
    signal('digest_read', { article_count: articleCount })
    signal('item_opened', {
      type: 'digest',
      item_age_days: ageDays(entry.date),
      article_count: articleCount,
    })
  }, [])

  const closeDetail = useCallback(() => {
    try { navRef.current?.close?.() } catch {}
    navRef.current = null
    setDetail(null)
  }, [])

  const handleGenerate = useCallback(async () => {
    if (generatingRef.current) return
    generatingRef.current = true
    setErrorMsg('')
    setStatusMsg('Generating report…')
    const failStart = (message, reason) => {
      setStatusMsg('')
      setErrorMsg(message)
      generatingRef.current = false
      signalError(reason, 'generate')
    }
    const before = await loadReportEntries(appId, token)
    const priorRun = before.runDate ? await loadRunStatus(appId, token, before.runDate) : null
    if (!before.ok || (before.runDate && !priorRun)) {
      // Without the baseline, an earlier run's result would pass for this one's.
      failStart('Could not check the last run. Try again.', 'run baseline unavailable')
      return
    }
    const knownFiles = new Set(before.entries.map((e) => `${e.date}.${e.ext || 'html'}`))
    const beforeMtime = {}
    // fetch.sh overwrites reports/<today>.html, so a same-day
    // regeneration shows up as today's modified_at advancing, not as a
    // new date. Snapshot the baseline before starting so a fast job
    // landing mid-call can't poison the poll's change-detection.
    for (const e of before.entries) beforeMtime[e.date] = e.mtime
    // Baseline for run-status completion detection: run.json.finished_at as it
    // stands BEFORE we trigger this run. Captured before the POST on purpose —
    // fetch.sh can write its terminal within a second (e.g. CLI-not-installed),
    // so reading after the POST could snapshot THIS run's own terminal and make
    // the poll wait forever for a change that already happened. A later,
    // DIFFERENT finished_at is how the poll knows this run finished, even when
    // the overwrite guard leaves today's report (and its mtime) untouched
    // because a good digest was preserved (see decideGenerateOutcome).
    const beforeRunFinishedAt = priorRun?.finished_at ?? null
    let started
    try {
      const result = await fetch(`/api/apps/${appId}/run-job`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!result.ok) {
        failStart(
          result.status ? `Could not start job (HTTP ${result.status}).` : 'Could not reach the server.',
          `run-job failed: HTTP ${result.status || 0}`,
        )
        return
      }
      started = Date.now()
    } catch (e) {
      failStart('Could not reach the server.', e?.message || 'Could not reach the server')
      return
    }
    signal('generate_started')
    setGenerating({ since: started })
    activeGenerationRef.current = { started, knownFiles, beforeMtime, beforeRunFinishedAt }
    // Defensive: if a prior poll loop is somehow still around (e.g.
    // a future bug in the cleanup path), clear it before installing
    // a new one so we never double-poll.
    if (pollRef.current) clearInterval(pollRef.current)
    // The run.json poll (evaluateGeneration) plus visibility/online relists
    // handle completion. This quiet fallback stays active for long NEWS_TIMEOUT
    // runs instead of declaring a false timeout after 90 seconds. It gives up
    // early only when no run has started (see decideGenerateOutcome).
    pollRef.current = setInterval(async () => {
      refreshReports()
    }, 15_000)
  }, [appId, token, refreshReports])

  if (loading) return <div className="nw-loading">Loading reports…</div>

  const generateDisabled = !!generating || !online

  return (
    <div>
      {!online && (
        <div className="nw-offline-banner">
          Offline — showing last cached reports. New digests resume once
          you’re back online.
        </div>
      )}
      <div className="nw-top-row">
        <h2 className="nw-feed-heading">Digests</h2>
        <button
          type="button"
          className="nw-btn"
          onClick={() => onRequestGenerate?.(handleGenerate)}
          disabled={generateDisabled}
          title={!online ? 'Online required to trigger a fetch' : undefined}
        >
          {generating ? 'Generating…' : 'Generate report now'}
        </button>
        {statusMsg && <span className="nw-feed-status nw-status-hint" role="status">{statusMsg}</span>}
        {errorMsg && <span className="nw-feed-status nw-error-toast" role="alert">{errorMsg}</span>}
      </div>

      {entries.length === 0 ? (
        listError ? (
          <div className="nw-empty">
            <div className="nw-empty__mark" aria-hidden="true">!</div>
            <h2 className="nw-empty__title">Reports could not load</h2>
            <p className="nw-empty__subtitle">Check your connection and try again.</p>
            <button type="button" className="nw-btn" onClick={() => refreshReports()}>
              Retry
            </button>
          </div>
        ) : (
          <div className="nw-empty">
            <div className="nw-empty__mark" aria-hidden="true">N</div>
            <h2 className="nw-empty__title">No digests yet</h2>
            <p className="nw-empty__subtitle">
              Start with your editorial prompt, then generate a digest or set a daily time.
            </p>
            <button type="button" className="nw-btn" onClick={onSetup}>
              Open Settings
            </button>
          </div>
        )
      ) : (
        <div className="nw-feed-list">
          {entries.map((entry) => {
            const report = cachedReports[entry.date]
            const headline = reportMastheadTitle(report)
            return (
              <button
                key={`${entry.date}:${entry.mtime || ''}`}
                type="button"
                className="nw-feed-item"
                aria-busy={openingDate === entry.date || undefined}
                onClick={() => openDetail(entry)}
              >
                <span className="nw-feed-copy">
                  {headline && <strong className="nw-feed-headline">{headline}</strong>}
                  <time className="nw-feed-date" dateTime={entry.date}>{formatDate(entry.date)}</time>
                  {report?.summary && <span className="nw-feed-summary">{report.summary}</span>}
                </span>
                <ChevronRight className="nw-feed-chevron" width={16} height={16} aria-hidden="true" />
              </button>
            )
          })}
        </div>
      )}
      {detail && (
        <ReportReader
          entry={detail}
          appId={appId}
          token={token}
          preferences={preferences}
          cachedReport={cachedReports[detail.date]}
          onBodyLoaded={cacheBody}
          onBack={closeDetail}
        />
      )}
    </div>
  )
}
