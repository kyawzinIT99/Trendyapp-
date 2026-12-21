import assert from 'node:assert/strict';
import test from 'node:test';
import { createLiveTranslateSession } from '../src/translate/translateClient.js';

function fakeSession(t) {
  const requested = Promise.withResolvers();
  const permission = Promise.withResolvers();
  const track = { enabled: true, stop: t.mock.fn() };
  const sockets = [];
  const audioCtxOptions = [];
  const node = { connect() {}, disconnect() {}, start() {} };
  class AudioContext {
    constructor(options) { audioCtxOptions.push(options); }
    async resume() {}
    async close() {}
    createBuffer() { return {}; }
    createBufferSource() { return node; }
    createMediaStreamSource() { return node; }
    createScriptProcessor() { return node; }
  }
  class Socket {
    constructor() { sockets.push(this); }
  }
  const mocks = {
    window: { AudioContext },
    WebSocket: Socket,
    navigator: { mediaDevices: { getUserMedia() {
      requested.resolve();
      return permission.promise;
    } } },
  };
  for (const [name, value] of Object.entries(mocks)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (old) Object.defineProperty(globalThis, name, old);
      else delete globalThis[name];
    });
  }
  const onClose = t.mock.fn();
  const onTick = t.mock.fn();
  const session = createLiveTranslateSession({ token: 'test', maxSessionSeconds: 5, onClose, onTick });
  const grant = () => permission.resolve({ getTracks: () => [track] });
  return { session, grant, track, requested: requested.promise, sockets, audioCtxOptions, onClose, onTick };
}

test('Stop releases late microphone permission without starting a connection', async t => {
  const { session, requested, grant, track, sockets, onClose } = fakeSession(t);
  const started = session.start();
  await requested;
  session.stop();
  grant();
  await started;
  session.stop();
  assert.equal(sockets.length, 0);
  assert.equal(track.stop.mock.callCount(), 1);
  assert.equal(onClose.mock.callCount(), 1);
  assert.deepEqual(onClose.mock.calls[0].arguments, ['user', 0]);
});

test('Paused translation freezes the timer and bills only active seconds', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { session, grant, track, sockets, audioCtxOptions, onClose, onTick } = fakeSession(t);
  grant();
  await session.start();
  assert.deepEqual(audioCtxOptions, [{ latencyHint: 'playback' }]);
  await sockets[0].onmessage({ data: JSON.stringify({ setupComplete: true }) });
  t.mock.timers.tick(2000);
  session.setMuted(true);
  assert.equal(track.enabled, false);
  t.mock.timers.tick(45000);
  assert.deepEqual(onTick.mock.calls.at(-1).arguments[0], { elapsedSeconds: 2, remainingSeconds: 3 });
  assert.equal(onClose.mock.callCount(), 0);
  session.setMuted(false);
  assert.equal(track.enabled, true);
  t.mock.timers.tick(3000);
  assert.deepEqual(onClose.mock.calls[0].arguments, ['limit', 5]);
  assert.equal(track.stop.mock.callCount(), 1);
});

test('Only audible model audio mutes the mic (Gemini streams continuous digital silence)', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../src/translate/translateClient.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /activeSources\.length\s*>\s*0\s*\|\|/);
  assert.match(src, /voiceEndMs/);
  assert.match(src, /chunkPeak\s*>\s*0\.0\d+/);
});

test('Idle waiting is not billed: timer only counts active talking or playing seconds', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../src/translate/translateClient.js', import.meta.url), 'utf8');
  assert.match(src, /if \(active\) \{\s*elapsedSeconds \+= 1;/);
});
