import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpeechHandler } from '../supabase/functions/solace-speech/handler.mjs';
const token = 'test-private-device-code-32-characters';
const env = (name) => ({ SOLACE_VOICE_TOKEN: token, OPENAI_API_KEY: 'test-key' })[name];
const request = (body, code = token) => new Request('https://example.test', { method: 'POST', headers: { 'x-solace-voice-token': code, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
test('fails closed without configuration or correct access code', async () => {
  let calls = 0;
  const fetchAudio = async () => { calls++; return new Response(); };
  assert.equal((await createSpeechHandler({ env: () => undefined, fetchAudio })(request({}))).status, 503);
  assert.equal((await createSpeechHandler({ env, fetchAudio })(request({}, 'wrong'))).status, 401);
  assert.equal(calls, 0);
});
test('validates voice and size before spending API usage', async () => {
  const handler = createSpeechHandler({ env, fetchAudio: () => { throw Error('must not call'); } });
  for (const body of [{ text: '', voice: 'marin' }, { text: 'hello', voice: 'invalid' }, { text: 'x'.repeat(2501), voice: 'marin' }]) assert.equal((await handler(request(body))).status, 400);
  assert.equal((await handler(request({ text: 'x'.repeat(12001), voice: 'marin' }))).status, 413);
});
test('returns audio, fixed model/instructions, and hides upstream errors', async () => {
  let payload;
  const handler = createSpeechHandler({ env, fetchAudio: async (_, options) => { payload = JSON.parse(options.body); return new Response('audio'); } });
  const response = await handler(request({ text: 'Good morning', voice: 'cedar', model: 'untrusted' }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'audio/mpeg');
  assert.equal(payload.model, 'gpt-4o-mini-tts');
  assert.equal(payload.voice, 'cedar');
  assert.equal(await response.text(), 'audio');
  const failure = await createSpeechHandler({ env, fetchAudio: async () => new Response('secret upstream diagnostic', { status: 429 }) })(request({ text: 'Hi', voice: 'marin' }));
  assert.equal(failure.status, 502);
  assert.ok(!(await failure.text()).includes('secret'));
});
test('CORS and method handling never reach paid endpoint', async () => {
  const handler = createSpeechHandler({ env, fetchAudio: () => { throw Error('must not call'); } });
  assert.equal((await handler(new Request('https://test', { method: 'OPTIONS' }))).status, 204);
  assert.equal((await handler(new Request('https://test'))).status, 405);
  assert.equal((await handler(new Request('https://test', { headers: { Origin: 'https://other.test' } }))).status, 403);
});
class FakeAudio {
  pause() {} load() {} removeAttribute() {}
  play() { return Promise.resolve(); }
}
globalThis.Audio = FakeAudio;
await import('../solace/voice.js');
test('cancel during fetch cannot start late playback or fallback', async () => {
  let resolveFetch;
  globalThis.fetch = () => new Promise(resolve => { resolveFetch = resolve; });
  const player = new SolaceVoice('https://test', 'anon');
  const pending = player.play('Hi', 'marin', token);
  player.cancel();
  resolveFetch(new Response('audio'));
  assert.equal(await pending, true);
  assert.equal(player.audio.src, undefined);
});
test('cancel during playback settles and failed requests permit fallback', async () => {
  globalThis.fetch = async () => new Response('audio');
  const player = new SolaceVoice('https://test', 'anon');
  const pending = player.play('Hi', 'marin', token);
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.ok(player.audio.src.startsWith('blob:'));
  player.cancel();
  assert.equal(await pending, true);
  globalThis.fetch = async () => new Response('', { status: 503 });
  assert.equal(await player.play('Hi', 'marin', token), false);
});
test('playback rejection falls back and normal completion settles', async () => {
  globalThis.fetch = async () => new Response('audio');
  const player = new SolaceVoice('https://test', 'anon');
  player.audio.play = () => Promise.reject(Error('autoplay blocked'));
  assert.equal(await player.play('Hi', 'marin', token), false);
  player.audio.play = function () { queueMicrotask(() => this.onended()); return Promise.resolve(); };
  assert.equal(await player.play('Hi', 'cedar', token), true);
});
