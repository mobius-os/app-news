// A finished run publishes its result before its job exits, and the platform
// accepts a new trigger but skips it until that exit. These tests run the real
// Reports tab against a stand-in for that behaviour; nothing is generated.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repo = fileURLToPath(new URL('..', import.meta.url))
const local = join(repo, 'node_modules', '.bin', 'esbuild')
const out = mkdtempSync(join(tmpdir(), 'news-handoff-'))
const shim = join(out, 'react.js')
// Just enough React to run one component's hooks: every state change renders
// again at once, then runs the effects whose dependencies changed.
writeFileSync(shim, `
let hooks, at
const slot = init => hooks[at++] ??= init()
const changed = (hook, deps) => !hook.deps || deps.some((dep, i) => !Object.is(dep, hook.deps[i]))
export const useRef = value => slot(() => ({ current: value }))
export const useState = init => {
  const hook = slot(() => ({ value: typeof init === 'function' ? init() : init }))
  const view = hooks
  hook.set ??= next => {
    hook.value = typeof next === 'function' ? next(hook.value) : next
    view.render()
  }
  return [hook.value, hook.set]
}
export const useCallback = (fn, deps) => {
  const hook = slot(() => ({}))
  if (changed(hook, deps)) Object.assign(hook, { fn, deps })
  return hook.fn
}
export const useEffect = (run, deps) => {
  const hook = slot(() => ({}))
  if (changed(hook, deps)) hooks.effects.push(() => { hook.cleanup?.(); hook.cleanup = run() })
  hook.deps = deps
}
export function mount(component, props) {
  const view = []
  view.render = () => {
    if (view.closed) return
    hooks = view; at = 0; view.effects = []
    view.tree = component(props)
    for (const effect of view.effects) effect()
  }
  view.unmount = () => { view.closed = true; for (const hook of view) hook.cleanup?.() }
  view.render()
  return view
}
export const useMemo = fn => fn()
export const useId = () => 'id'
export const jsx = (type, props) => ({ type, props })
export const jsxs = jsx
export const Fragment = 'fragment'
export const createPortal = node => node
export const flushSync = fn => fn()
export const ArrowLeft = null, Chat = null, ChevronDown = null, ChevronRight = null, OpenaiLogoRegular = null
export const Pause = null, Play = null, Stop = null, TextToSpeech = null, X = null
export default {}
`)
const bundle = join(out, 'reports.mjs')
execFileSync(existsSync(local) ? local : 'esbuild', [
  '--bundle', '--log-level=warning', '--format=esm', '--jsx=automatic',
  ...['react', 'react-dom', 'react/jsx-runtime', '@openai/apps-sdk-ui/components/Icon'].map(name => `--alias:${name}=${shim}`),
  `--outfile=${bundle}`,
], {
  input: `export { ReportsTab } from ${JSON.stringify(join(repo, 'ui/ReportsTab.jsx'))}; export { mount } from ${JSON.stringify(shim)}`,
  cwd: repo,
  stdio: ['pipe', 'ignore', 'inherit'],
})
const { ReportsTab, mount } = await import(pathToFileURL(bundle).href)
test.after(() => rmSync(out, { recursive: true, force: true }))

const START = Date.parse('2026-03-02T08:00:00Z')
const SECOND = 1000
const MINUTE = 60 * SECOND

// One app's storage and its single run slot. Each accepted trigger consumes the
// next `runs` plan; a trigger that arrives while a job is alive is skipped.
function platform(t, runs = []) {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: START })
  const files = new Map()
  const server = { files, triggers: 0, skipped: 0, busy: false, unreadable: '' }
  const iso = () => new Date().toISOString()
  server.put = (name, body) => files.set(name, { body, modified_at: iso() })
  server.finishedRun = (date = '2026-03-02') => {
    server.put(`${date}.html`, '<article><p>Morning digest.</p></article>')
    server.put(`${date}.run.json`, { started_at: iso(), finished_at: iso(), status: 'ok', message: '' })
  }
  // `startsAfter` until the job records itself, `takes` until its result (never
  // when omitted), `exitsAfter` that until the slot is free.
  server.job = ({ startsAfter = SECOND, takes, exitsAfter = 0, date = '2026-03-02', status = 'ok', message = '' }) => {
    server.busy = true
    setTimeout(() => {
      const started_at = iso()
      server.put(`${date}.run.json`, { started_at, finished_at: null, status: 'running', message: '' })
      if (takes == null) return
      setTimeout(() => {
        if (status === 'ok') server.put(`${date}.html`, '<article><p>New digest.</p></article>')
        server.put(`${date}.run.json`, { started_at, finished_at: iso(), status, message })
        setTimeout(() => { server.busy = false }, exitsAfter)
      }, takes)
    }, startsAfter)
  }
  const reply = body => ({ ok: true, status: 200, json: async () => body, text: async () => body })
  globalThis.fetch = async (url) => {
    if (url.endsWith('/run-job')) {
      server.triggers++
      if (server.busy) server.skipped++
      else if (runs.length) server.job(runs.shift())
      return reply({})
    }
    if (url.includes('/apps-list/')) {
      return reply({ entries: [...files].map(([name, { modified_at }]) => ({ type: 'file', name, modified_at })) })
    }
    const name = url.split('/').pop()
    if (!files.has(name) || server.unreadable === name) return { ok: false, status: files.has(name) ? 503 : 404 }
    return reply(files.get(name).body)
  }
  return server
}

const settled = async () => { for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve)) }

async function pass(t, ms) {
  for (let left = ms; left > 0; left -= SECOND) {
    t.mock.timers.tick(Math.min(SECOND, left))
    await settled()
  }
}

async function open(t) {
  const signals = []
  globalThis.window = { mobius: { signal: (name, payload) => signals.push([name, payload]) } }
  globalThis.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} }
  const view = mount(ReportsTab, { appId: 1, token: 't', online: true, onRequestGenerate: start => start() })
  t.after(view.unmount)
  await settled()
  const find = (matches, node) => {
    if (Array.isArray(node)) return node.map(child => find(matches, child)).find(Boolean)
    if (!node?.props) return null
    return matches(node.props) ? node.props : find(matches, node.props.children)
  }
  const button = () => find(props => /^Generat(e report now|ing…)$/.test(props.children), view.tree)
  const text = className => find(props => props.className?.split(' ').includes(className), view.tree)?.children ?? ''
  return {
    signals,
    close: view.unmount,
    offered: () => !button().disabled,
    status: () => text('nw-status-hint'),
    error: () => text('nw-error-toast'),
    generate: async () => { button().onClick(); await settled() },
  }
}

const NOT_STARTED = /couldn’t confirm that a new run started.*try again/

test('a trigger skipped while the last job exits ends in a retry that works', async t => {
  const server = platform(t, [{ takes: 2 * MINUTE, exitsAfter: 40 * SECOND }, { takes: 2 * MINUTE }])
  const app = await open(t)
  await app.generate()
  await pass(t, 2 * MINUTE + 15 * SECOND)
  assert.equal(app.status(), 'Report ready.', 'the result shows while its job is still alive')
  assert.ok(app.offered() && server.busy)

  await app.generate()
  assert.equal(server.skipped, 1)
  await pass(t, 45 * SECOND)
  assert.ok(!app.offered(), 'a start may still be on its way')
  await pass(t, 15 * SECOND)
  assert.ok(app.offered())
  assert.match(app.error(), NOT_STARTED)
  assert.equal(app.status(), '')
  await pass(t, MINUTE)
  assert.match(app.error(), NOT_STARTED, 'the message stays until the retry')

  await app.generate()
  assert.equal(app.error(), '')
  await pass(t, 2 * MINUTE + 15 * SECOND)
  assert.equal(app.status(), 'Report ready.')
  assert.equal(server.skipped, 1)
  assert.equal(app.signals.filter(([name]) => name === 'generate_completed').length, 2)
})

test('reopening the app during the handoff cannot start an endless wait', async t => {
  const server = platform(t, [{ takes: MINUTE, exitsAfter: 30 * SECOND }])
  const first = await open(t)
  await first.generate()
  await pass(t, MINUTE + 5 * SECOND)
  first.close()
  const reopened = await open(t)
  await reopened.generate()
  assert.equal(server.skipped, 1)
  await pass(t, MINUTE)
  assert.ok(reopened.offered())
  assert.match(reopened.error(), NOT_STARTED)
})

test('a device whose trigger was skipped follows the run another device started', async t => {
  const server = platform(t, [{ takes: 3 * MINUTE }])
  server.finishedRun()
  server.busy = true
  await pass(t, MINUTE)
  const phone = await open(t)
  const laptop = await open(t)
  await phone.generate()
  server.busy = false
  await pass(t, 10 * SECOND)
  await laptop.generate()
  assert.equal(server.skipped, 1)
  await pass(t, 2 * MINUTE)
  assert.ok(!phone.offered() && !laptop.offered())
  await pass(t, MINUTE + 15 * SECOND)
  for (const device of [phone, laptop]) {
    assert.ok(device.offered())
    assert.equal(device.error(), '')
  }
})

test('a trigger during a run reports that run instead of a failed start', async t => {
  const server = platform(t, [{ takes: 5 * MINUTE, status: 'error', message: 'Digest kept.' }])
  const first = await open(t)
  const second = await open(t)
  await first.generate()
  await pass(t, MINUTE)
  await second.generate()
  assert.equal(server.skipped, 1)
  await pass(t, 3 * MINUTE)
  assert.ok(!second.offered())
  await pass(t, MINUTE + 15 * SECOND)
  assert.equal(second.error(), 'Digest kept.')
})

test('a slow start is followed, and a later one is picked up by the retry', async t => {
  const server = platform(t, [{ startsAfter: 40 * SECOND, takes: 20 * MINUTE }, { startsAfter: 70 * SECOND, takes: 5 * MINUTE }])
  server.finishedRun()
  const app = await open(t)
  await app.generate()
  await pass(t, 20 * MINUTE)
  assert.ok(!app.offered())
  await pass(t, MINUTE)
  assert.equal(app.error(), '')
  assert.ok(app.offered())

  await app.generate()
  await pass(t, MINUTE)
  assert.match(app.error(), NOT_STARTED)
  await app.generate()
  assert.equal(server.skipped, 1)
  await pass(t, 4 * MINUTE)
  assert.ok(!app.offered() && !app.error())
  await pass(t, 2 * MINUTE)
  assert.ok(app.offered() && !app.error())
})

test('a run dated in the schedule timezone is recognised', async t => {
  const server = platform(t, [{ takes: MINUTE, date: '2026-03-03' }])
  server.finishedRun()
  const app = await open(t)
  await app.generate()
  await pass(t, MINUTE + 15 * SECOND)
  assert.equal(app.status(), 'Report ready.')
  server.busy = true
  await app.generate()
  await pass(t, MINUTE)
  assert.match(app.error(), NOT_STARTED)
})

test('the first ever trigger is bounded too', async t => {
  platform(t)
  const app = await open(t)
  await app.generate()
  await pass(t, MINUTE)
  assert.match(app.error(), NOT_STARTED)
})

test('a run that dies without a result does not keep the app waiting forever', async t => {
  platform(t, [{}])
  const app = await open(t)
  await app.generate()
  await pass(t, 31 * MINUTE)
  assert.ok(!app.offered(), 'both agents may use their full time')
  await pass(t, 10 * MINUTE)
  assert.match(app.error(), /couldn’t confirm how that run ended/)
  assert.ok(app.offered())
})

test('an unreadable run record is neither a result nor a failed start', async t => {
  const server = platform(t, [{ takes: 5 * MINUTE }])
  server.finishedRun()
  const app = await open(t)
  server.unreadable = '2026-03-02.run.json'
  await app.generate()
  assert.equal(server.triggers, 0, 'without a baseline the old result could pass for the new one')
  assert.ok(app.offered() && app.error())

  server.unreadable = ''
  await app.generate()
  await pass(t, 30 * SECOND)
  server.unreadable = '2026-03-02.run.json'
  await pass(t, 2 * MINUTE)
  assert.ok(!app.offered())
  server.unreadable = ''
  await pass(t, 3 * MINUTE)
  assert.ok(app.offered() && !app.error())
})
