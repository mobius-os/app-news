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
const failure = script.indexOf('PRESERVED_READY=0', end)
assert.ok(start > 0 && end > start && failure > end)

function rerun(t, { status = '200', html = '', meta = '404', data = '', put = '204', ready = false, version = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'news-rerun-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'report'), html)
  writeFileSync(join(dir, 'meta'), data)
  const stub = `
    set -uo pipefail
    WORK_DIR=$PWD LOG_FILE=$PWD/log ERROR_FILE=$PWD/error
    AUTH_TOKEN=test REPORT_URL=report REPORT_META_URL=meta TODAY=2026-03-01
    PROVIDER=codex MODEL=test CLI_EXIT=1 APP_ID=1 API_BASE_URL=offline
    log() { echo "$*" >&2; }
    emit_cron_summary() { :; }
    write_run_status() { echo "run $1" >&2; }
    curl() {
      local key= out= headers= method=GET condition=
      while (( $# )); do
        case "$1" in
          report|meta) key=$1 ;;
          -X) method=$2; shift ;;
          -D) headers=$2; shift ;;
          -o) out=$2; shift ;;
          -H) case "$2" in If-*) condition=$2 ;; esac; shift ;;
        esac
        shift
      done
      if [[ $method == GET ]]; then
        cp "$key" "$out"
        if [[ -n $headers && $VERSION == yes ]]; then printf 'ETag: "%s-v1"\\r\\n' "$key" > "$headers"; fi
        if [[ $key == meta ]]; then echo "$META"; else echo "$STATUS"; fi
      elif [[ $method == PUT ]]; then
        echo "PUT $key $condition" >&2
        echo "$PUT"
      fi
    }
  `
  const result = spawnSync('bash', ['-c', stub +
    script.slice(start, end) + (ready ? 'write_report_meta ready' : script.slice(failure))], {
    cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, STATUS: status, META: meta, PUT: put, VERSION: version ? 'yes' : 'no' },
  })
  if (ready) {
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stderr, /PUT meta If-Match: "meta-v1"/)
    return JSON.parse(readFileSync(join(dir, 'report-meta.json'), 'utf8'))
  }
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stderr, /run error/, result.stderr)
  return result.stderr.split('\n').filter(line => line.startsWith('PUT '))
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
  assert.equal(isErrorReport({ html: diagnostics }), true)
})

test('a successful rerun preserves the legacy chat link', t => {
  const meta = rerun(t, { ready: true, meta: '200', data: '{"status":"error","chat_id":"legacy"}' })
  assert.equal(meta.status, 'ready')
  assert.equal(meta.chat_id, 'legacy')
})
