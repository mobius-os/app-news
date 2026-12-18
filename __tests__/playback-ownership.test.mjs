import test from 'node:test'
import assert from 'node:assert/strict'
import { createSpeechMediaBridge } from '../speech-media.js'

function player() {
  const element = {
    srcObject: null,
    pauses: 0,
    pause() { this.pauses++ },
    async play() {},
  }
  const audioSession = { type: 'auto' }
  const mediaSession = { metadata: null, setActionHandler() {} }
  const track = { stopped: false, stop() { this.stopped = true } }
  const context = {
    state: 'running',
    createMediaStreamDestination: () => ({ stream: { getTracks: () => [track] } }),
    async suspend() {},
    async resume() {},
  }
  const bridge = createSpeechMediaBridge({
    context, element, navigatorObject: { audioSession, mediaSession },
    metadata: { title: 'Test' },
  })
  return { bridge, element, context, audioSession, mediaSession, track }
}

test('disposal stops the old track without pausing or detaching a replacement stream', () => {
  const { bridge, element, track, mediaSession, audioSession } = player()
  const replacement = {}
  element.srcObject = replacement
  mediaSession.metadata = { title: 'Other' }
  bridge.dispose()
  assert.equal(track.stopped, true)
  assert.equal(element.srcObject, replacement)
  assert.equal(element.pauses, 0)
  assert.equal(audioSession.type, 'playback')
})

test('an outstanding pause cannot pause the next stream after disposal', async () => {
  const { bridge, element, context } = player()
  let finish
  context.suspend = () => new Promise(resolve => { finish = resolve })
  const pending = bridge.pause()
  bridge.dispose()
  element.srcObject = {}
  finish()
  await pending
  assert.equal(element.pauses, 1)
})

test('a late play acknowledgement cannot restart the audio clock after disposal', async () => {
  const { bridge, element, context } = player()
  let finish, resumes = 0
  element.play = () => new Promise(resolve => { finish = resolve })
  context.resume = async () => { resumes++ }
  const pending = bridge.resume()
  bridge.dispose()
  finish()
  await pending
  assert.equal(resumes, 0)
})

test('a delayed initial play cannot suspend a discarded clock or pause the next stream', async () => {
  const { bridge, element, context } = player()
  let finish, suspends = 0
  element.play = () => new Promise(resolve => { finish = resolve })
  context.suspend = async () => { suspends++ }
  const pending = bridge.start()
  bridge.dispose()
  element.srcObject = {}
  finish()
  await pending
  assert.equal(suspends, 0)
  assert.equal(element.pauses, 1)
})
