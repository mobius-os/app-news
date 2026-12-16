import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isErrorReport } from '../report-schema.mjs'

// Execute the job's storage functions and failure branch, never the generator.
const script = readFileSync(new URL('../fetch.sh', import.meta.url), 'utf8')
const start = script.indexOf('\n', script.indexOf('USER_TURN='))
const end = script.indexOf('run_agent_cli() {', start)
const failure = script.indexOf('# 7. PUT the error report', end)
assert.ok(start > 0 && end > start && failure > end)

function run(t, { status = '200', html = '', meta = '404', data = '', legacy = '404', json = '', put = '204', ready = false, version = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'news-rerun-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'report'), html)
  writeFileSync(join(dir, 'meta'), data)
  writeFileSync(join(dir, 'legacy'), json)
  const stub = `
    set -uo pipefail
    exec 3>&2
    WORK_DIR=$PWD LOG_FILE=$PWD/log ERROR_FILE=$PWD/error
    AUTH_TOKEN=test REPORT_URL=report REPORT_META_URL=meta LEGACY_REPORT_URL=legacy TODAY=2026-03-01
    PROVIDER=codex MODEL=test CLI_EXIT=1 APP_ID=1 API_BASE_URL=offline
    log() { echo "$*" >&2; }
    emit_cron_summary() { :; }
    write_run_status() { echo "run $1" >&2; }
    curl() {
      local key= out= headers= method=GET condition= data=
      while (( $# )); do
        case "$1" in
          report|meta|legacy) key=$1 ;;
          -X) method=$2; shift ;;
          -d) data=$2; shift ;;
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
        echo "$PUT"
      elif [[ $method == POST ]]; then
        echo "NOTIFY $(tr '\n' ' ' <<< "$data")" >&3
      fi
    }
  `
  const result = spawnSync('bash', ['-c', stub +
    script.slice(start, end) + (ready ? 'write_report_meta ready' : script.slice(failure))], {
    cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, STATUS: status, META: meta, LEGACY: legacy, PUT: put, VERSION: version ? 'yes' : 'no' },
  })
  if (ready) {
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stderr, /PUT meta If-Match: "meta-v1"/)
    return JSON.parse(readFileSync(join(dir, 'report-meta.json'), 'utf8'))
  }
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stderr, /run error/, result.stderr)
  return result.stderr.split('\n')
}

function rerun(t, options) {
  return run(t, options).filter(line => line.startsWith('PUT '))
}

// The failure notification a run sends, as its body and button title.
function notice(t, options) {
  const sent = run(t, options).filter(line => line.startsWith('NOTIFY '))
  assert.equal(sent.length, 1, 'a failed run notifies exactly once')
  return {
    body: sent[0].match(/"body": "([^"]*)"/)[1],
    action: sent[0].match(/"title": "(\w+)", "target"/)[1],
  }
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
  assert.equal(notice(t, { status: '404', legacy: '200', json: digest }).action, 'Details')
  assert.deepEqual(rerun(t, { status: '404', legacy: '200', json: 'invalid' }), [])
  assert.deepEqual(rerun(t, { status: '404', legacy: '503' }), [])
})

test('a legacy failure report may be superseded by fresh diagnostics', t => {
  const failure = '{"date":"2026-03-01","summary":"Today\'s digest could not be generated — no output.","sections":[]}'
  assert.deepEqual(rerun(t, { status: '404', legacy: '200', json: failure }), [
    'PUT report If-None-Match: *', 'PUT meta If-None-Match: *',
  ])
})

test('every failed run notifies, pointing to details only when they were saved', t => {
  const good = '<article><p>Markets rallied.</p></article>'
  assert.deepEqual(notice(t, { status: '404' }), {
    body: "Today's digest for 2026-03-01 couldn't be generated — open for details.", action: 'Details',
  })
  assert.deepEqual(notice(t, { html: good, meta: '200', data: '{"status":"ready"}' }), {
    body: "Today's rerun for 2026-03-01 failed; your existing digest was left in place.", action: 'Details',
  })
  const unsaved = {
    body: "Today's digest for 2026-03-01 couldn't be generated, and no details were saved. Any saved report was left unchanged.",
    action: 'Open',
  }
  assert.deepEqual(notice(t, { html: good, meta: '200', data: 'invalid' }), unsaved)
  assert.deepEqual(notice(t, { status: '503' }), unsaved)
  assert.deepEqual(notice(t, { status: '404', put: '412' }), unsaved)
})

test('a successful rerun preserves the legacy chat link', t => {
  const meta = run(t, { ready: true, meta: '200', data: '{"status":"error","chat_id":"legacy"}' })
  assert.equal(meta.status, 'ready')
  assert.equal(meta.chat_id, 'legacy')
})
