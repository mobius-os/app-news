import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isErrorReport } from '../report-schema.mjs'

// Execute the job's storage functions and terminal branches, never the generator.
const script = readFileSync(new URL('../fetch.sh', import.meta.url), 'utf8')
const start = script.indexOf('\n', script.indexOf('USER_TURN='))
const end = script.indexOf('run_agent_cli() {', start)
const failure = script.indexOf('# 7. PUT the error report', end)
const save = script.indexOf('if [ "$EXTRACT_RC" -eq 0 ]', end)
const saveEnd = script.indexOf('log "Agent did not produce', save)
assert.ok(start > 0 && end > start && save > end && saveEnd > save && failure > saveEnd)

// `digest` is the storage reply to an extracted digest; without it the run has none to save.
function run(t, { status = '200', html = '', meta = '404', data = '', legacy = '404', json = '', put = '204', digest = '', ready = false, version = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'news-rerun-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'report'), html)
  writeFileSync(join(dir, 'meta'), data)
  writeFileSync(join(dir, 'legacy'), json)
  writeFileSync(join(dir, 'extracted'), digest && '<article/>')
  const stub = `
    set -uo pipefail
    exec 3>&2
    WORK_DIR=$PWD LOG_FILE=$PWD/log ERROR_FILE=$PWD/error
    AUTH_TOKEN=test REPORT_URL=report REPORT_META_URL=meta LEGACY_REPORT_URL=legacy TODAY=2026-03-01
    EXTRACTED_FILE=$PWD/extracted EXTRACT_RC=0
    PROVIDER=codex MODEL=test CLI_EXIT=1 APP_ID=1 API_BASE_URL=offline
    log() { echo "$*" >&2; }
    emit_cron_summary() { :; }
    write_run_status() { echo "run $1: $2" >&2; }
    curl() {
      local key= out= headers= method=GET condition= data= reply=$PUT deadline=none
      while (( $# )); do
        case "$1" in
          report|meta|legacy) key=$1 ;;
          -X) method=$2; shift ;;
          -d) data=$2; shift ;;
          --data-binary) [[ $2 != @*/extracted ]] || reply=$DIGEST; shift ;;
          --max-time) deadline=$2; shift ;;
          -D) headers=$2; shift ;;
          -o) out=$2; shift ;;
          -H) case "$2" in If-*) condition=$2 ;; esac; shift ;;
        esac
        shift
      done
      if [[ $method == GET ]]; then
        cp "$key" "$out"
        if [[ -n $headers && $VERSION == yes ]]; then printf 'ETag: "%s-v1"\\r\\n' "$key" > "$headers"; fi
        case $key in meta) echo "$META" ;; legacy) echo "$LEGACY" ;; *) echo "$STATUS" ;; esac
      elif [[ $method == PUT ]]; then
        echo "PUT $key $condition" >&2
        echo "$reply"
      elif [[ $method == POST ]]; then
        echo "NOTIFY deadline=$deadline $(tr '\n' ' ' <<< "$data")" >&3
      fi
    }
  `
  const result = spawnSync('bash', ['-c', stub +
    script.slice(start, end) + (ready ? 'write_report_meta ready' : script.slice(save, saveEnd) + script.slice(failure))], {
    cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, STATUS: status, META: meta, LEGACY: legacy, PUT: put, DIGEST: digest, VERSION: version ? 'yes' : 'no' },
  })
  if (ready) {
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stderr, /PUT meta If-Match: "meta-v1"/)
    return JSON.parse(readFileSync(join(dir, 'report-meta.json'), 'utf8'))
  }
  const saved = digest === '204'
  assert.equal(result.status, saved ? 0 : 1, result.stderr)
  assert.match(result.stderr, saved ? /^run ok: /m : /^run error: /m)
  return result.stderr.split('\n')
}

function rerun(t, options) {
  return run(t, options).filter(line => line.startsWith('PUT '))
}

// The failure notification a run sends, as its body and button title. The run
// status the app's banner shows must already hold the same text, so a slow or
// interrupted notification can't leave the app waiting for a result.
function notice(t, options) {
  const lines = run(t, options)
  const sent = lines.filter(line => line.startsWith('NOTIFY '))
  assert.equal(sent.length, 1, 'a failed run notifies exactly once')
  assert.match(sent[0], /^NOTIFY deadline=\d+ /)
  const body = sent[0].match(/"body": "([^"]*)"/)[1]
  const recorded = lines.indexOf(`run error: ${body}`)
  assert.ok(recorded >= 0 && recorded < lines.indexOf(sent[0]), lines.join('\n'))
  return { body, action: sent[0].match(/"title": "(\w+)", "target"/)[1] }
}

const diagnostics = "<p>Today's digest could not be generated.</p><h2>Diagnostics</h2>"

test('an unavailable report cannot be replaced by diagnostics', t => {
  for (const status of ['503', '000']) assert.deepEqual(rerun(t, { status }), [])
  assert.deepEqual(rerun(t, { html: diagnostics, version: false }), [])
})

test('diagnostics create only a missing report and respect a concurrent winner', t => {
  assert.deepEqual(rerun(t, { status: '404', put: '412' }), ['PUT report If-None-Match: *'])
  assert.deepEqual(rerun(t, { status: '404' }), [
    'PUT report If-None-Match: *', 'PUT meta If-None-Match: *',
  ])
})

test('an older failure may be replaced only at its observed version', t => {
  assert.deepEqual(rerun(t, { html: diagnostics, meta: '200', data: '{"status":"error"}' }), [
    'PUT report If-Match: "report-v1"', 'PUT meta If-Match: "meta-v1"',
  ])
  assert.deepEqual(rerun(t, { html: diagnostics, meta: '200', data: '{"status":"ready"}' }), [])
})

test('a failed or malformed metadata read cannot erase an existing chat link', t => {
  for (const meta of ['503', '200']) {
    assert.ok(!rerun(t, { status: '404', meta, data: 'invalid' }).some(line => line.startsWith('PUT meta')))
  }
})

test('ordinary coverage of diagnostics is not a failed digest', t => {
  const html = "<p>A diagnostics report couldn't be generated last week.</p>"
  assert.equal(isErrorReport({ html }), false)
  assert.deepEqual(rerun(t, { html }), [])
  assert.equal(isErrorReport({ summary: "Today's digest could not be generated.", html: diagnostics }), true)
})

test('a report with its own Diagnostics heading is not a failed digest', () => {
  const report = {
    summary: 'Regulators published new rules for car software updates.',
    html: '<article><h2>Diagnostics</h2><p>Remote fault checks become mandatory.</p></article>',
  }
  assert.equal(isErrorReport(report), false)
})

test('a same-date legacy digest is never hidden behind diagnostics', t => {
  const digest = '{"date":"2026-03-01","summary":"Markets rallied after the rate decision.","sections":[]}'
  assert.deepEqual(rerun(t, { status: '404', legacy: '200', json: digest }), [])
  const city = JSON.stringify({ summary: "Today's digest could not be generated by City Hall after a database outage.", sections: [] })
  assert.deepEqual(rerun(t, { status: '404', legacy: '200', json: city }), [])
  assert.deepEqual(rerun(t, { status: '404', legacy: '200', json: 'invalid' }), [])
  assert.deepEqual(rerun(t, { status: '404', legacy: '503' }), [])
})

test('every legacy failure report the job wrote may be superseded by fresh diagnostics', t => {
  for (const summary of [
    "Today's digest could not be generated — the news curator returned no parseable output. Check /data/cron-logs/news.log for details.",
    "Today's digest could not be generated. The news curator did not return a usable report — check /data/cron-logs/news.log for details. The next scheduled run will try again.",
    "Today's digest could not be generated. Expand for what went wrong — the next scheduled run will retry automatically.",
  ]) {
    assert.deepEqual(rerun(t, { status: '404', legacy: '200', json: JSON.stringify({ summary, sections: [] }) }), [
      'PUT report If-None-Match: *', 'PUT meta If-None-Match: *',
    ])
  }
})

test('a failed run reports only what storage confirmed', t => {
  const good = '<article><p>Markets rallied.</p></article>'
  const legacy = '{"summary":"Markets rallied after the rate decision."}'
  assert.deepEqual(notice(t, { status: '404' }), {
    body: "Today's digest for 2026-03-01 couldn't be generated — open for details.", action: 'Details',
  })
  const preserved = {
    body: "Today's rerun for 2026-03-01 failed; your existing digest was left in place.", action: 'Open',
  }
  assert.deepEqual(notice(t, { html: good, meta: '200', data: '{"status":"ready"}' }), preserved)
  assert.deepEqual(notice(t, { status: '404', legacy: '200', json: legacy }), preserved)
  assert.deepEqual(notice(t, { status: '404', put: '412' }), {
    body: "Today's digest for 2026-03-01 couldn't be generated, and no details were saved. Any saved report was left unchanged.",
    action: 'Open',
  })
  const unchecked = {
    body: "Today's digest for 2026-03-01 couldn't be generated. News couldn't check for an existing report, so it saved no details.",
    action: 'Open',
  }
  assert.deepEqual(notice(t, { html: good, meta: '200', data: 'invalid' }), unchecked)
  assert.deepEqual(notice(t, { status: '503' }), unchecked)
  for (const json of ['invalid', '[]', '{"sections":[]}', '{"summary":" "}']) {
    assert.deepEqual(notice(t, { status: '404', legacy: '200', json }), unchecked)
  }
})

test('a write whose reply was lost is reported as unconfirmed, not as unsaved', t => {
  for (const lost of ['000', '502']) {
    assert.deepEqual(notice(t, { status: '404', put: lost }), {
      body: "Today's digest for 2026-03-01 couldn't be generated, and News couldn't confirm the details were saved. Check today's report.",
      action: 'Open',
    })
    assert.deepEqual(notice(t, { html: '<article><p>New digest.</p></article>', digest: lost }), {
      body: "A digest for 2026-03-01 was generated, but News couldn't confirm it was saved. Check today's report.",
      action: 'Open',
    })
  }
})

test('a saved digest is recorded before its notification is sent', t => {
  const events = run(t, { digest: '204', meta: '404' }).filter(line => /^(run|NOTIFY) /.test(line))
  assert.equal(events.length, 2)
  assert.equal(events[0], 'run ok: digest saved')
  assert.match(events[1], /^NOTIFY deadline=\d+ .*"News digest ready"/)
})

test('a successful rerun preserves the legacy chat link', t => {
  const meta = run(t, { ready: true, meta: '200', data: '{"status":"error","chat_id":"legacy"}' })
  assert.equal(meta.status, 'ready')
  assert.equal(meta.chat_id, 'legacy')
})
