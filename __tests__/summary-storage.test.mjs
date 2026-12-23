import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// Run only the summary writer with an in-memory storage service.
const script = readFileSync(new URL('../fetch.sh', import.meta.url), 'utf8')
const writer = script.split('emit_cron_summary() {')[1].split("<<'PY'")[1].split('\nPY\n')[0]
const stub = `
import io, json, sys, urllib.request, urllib.error
from email.message import Message
mode = sys.argv[1]
sys.argv = ['-', 'https://example.invalid', '1', 'test', 'ok', 'codex', '0', '1', '1', 'saved']
attempts = 0

def storage(req, timeout):
    global attempts
    if req.get_method() == 'GET':
        if mode in ('503', '404'):
            raise urllib.error.HTTPError(req.full_url, int(mode), '', {}, None)
        body = b'{"name":"old"}'
        if mode == 'full':
            body = b'\\n'.join(json.dumps({'name': str(i)}).encode() for i in range(500))
        if attempts:
            body += b'\\n{"name":"other"}'
        response = io.BytesIO(body)
        response.status = 200
        response.headers = Message()
        if mode != 'unversioned':
            response.headers['ETag'] = '"v%d"' % attempts
        return response
    print(json.dumps([req.get_header('If-match'), req.get_header('If-none-match'),
                      [json.loads(line)['name'] for line in req.data.splitlines()]]))
    attempts += 1
    if mode == 'busy' or (mode == 'race' and attempts == 1):
        raise urllib.error.HTTPError(req.full_url, 412, '', {}, None)
    return io.BytesIO()

urllib.request.urlopen = storage
`

function append(mode) {
  const result = spawnSync('python3', ['-c', stub + writer.slice(writer.indexOf('\n')), mode], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
}

test('failed summary reads leave history intact', () => {
  assert.deepEqual(append('503'), [])
  assert.deepEqual(append('unversioned'), [])
})

test('only a confirmed absence allows a create-only summary write', () => {
  assert.deepEqual(append('404'), [[null, '*', ['cron_summary']]])
})

test('conflicts re-read history before appending the summary', () => {
  assert.deepEqual(append('race'), [
    ['"v0"', null, ['old', 'cron_summary']],
    ['"v1"', null, ['old', 'other', 'cron_summary']],
  ])
})

test('the summary writer gives up on continuous conflicts', () => {
  assert.equal(append('busy').length, 3)
})

test('the summary keeps the newest 500 lines, including the new entry', () => {
  const [[, , names]] = append('full')
  assert.equal(names.length, 500)
  assert.equal(names[0], '1')
  assert.deepEqual(names.slice(-2), ['499', 'cron_summary'])
})

test('every exit publishes the run status before it notifies or writes the summary', () => {
  // The Reports poll trusts run.json, so neither may delay it.
  const calls = script.split('\n')
    .map(line => line.trim().match(/^(write_run_status "(?:ok|error)"|send_notification "|emit_cron_summary "|exit )/)?.[1].split(' ')[0])
    .filter(Boolean)
  const exits = calls.join(' ').split(' exit').map(path => path.trim()).filter(path => path.includes('emit_cron_summary'))
  const early = 'write_run_status emit_cron_summary'
  const notified = 'write_run_status send_notification emit_cron_summary'
  assert.deepEqual(exits, [early, early, early, notified, notified])
})
