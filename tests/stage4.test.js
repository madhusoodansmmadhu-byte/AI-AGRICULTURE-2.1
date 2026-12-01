import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { readFile, readdir, stat } from 'node:fs/promises';
import { app } from '../backend/app.js';
import { languages } from '../public/ai-assistant/config/assistant-config.js';
import { localRecording, playLocalAudio } from '../public/ai-assistant/voice/audio-manager.js';
import { instruction, pageInstruction } from '../public/ai-assistant/voice/guidance-engine.js';
import { loadDictionary, message, useLanguage } from '../public/ai-assistant/voice/language-manager.js';
import { browserSpeechProvider, matchingVoice, VoiceEngine } from '../public/ai-assistant/voice/voice-engine.js';

const root = new URL('../', import.meta.url);
const pages = ['/', '/common/pages/portal-selection.html', '/farmer/', '/buyer/'];
let server;
let origin;
before(async () => {
  server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  origin = 'http://127.0.0.1:' + server.address().port;
});
after(() => new Promise((resolve) => server.close(resolve)));

test('health and all four entry pages use the one public application', async () => {
  const health = await fetch(origin + '/api/health');
  assert.deepEqual(await health.json(), { status: 'ok' });
  assert.ok(health.headers.has('ratelimit'));
  for (const page of pages) {
    const response = await fetch(origin + page);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-security-policy'), /script-src 'self'/);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('x-powered-by'), null);
    const html = await response.text();
    for (const shared of ['/design-system/css/design-system.css', '/design-system/js/ui.js',
      '/ai-assistant/css/assistant.css', '/ai-assistant/assistant.js']) {
      assert.equal(html.split('"' + shared + '"').length, 2);
    }
    assert.match(html, /<body data-portal="\w+" data-page="[\w-]+"/);
  }
});

test('private project files, references, and future routes return 404', async () => {
  for (const path of ['/.env', '/.env.example', '/.git/config', '/server.js', '/backend/app.js',
    '/package.json', '/package-lock.json', '/data/', '/docs/UI-DESIGN-SYSTEM.md', '/AGENTS.md',
    '/design-references/AI Agriculture Portal Selection UI-1.png', '/farmer/dashboard', '/buyer/dashboard']) {
    assert.equal((await fetch(origin + path)).status, 404, path);
  }
});

test('voice synthesis accepts only reviewed keys and supported languages', async () => {
  const invalidLanguage = await fetch(origin + '/api/voice/synthesize', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ key: 'language.confirmed', language: 'xx' }),
  });
  assert.equal(invalidLanguage.status, 400);
  assert.deepEqual(await invalidLanguage.json(), { error: 'invalid_language' });

  const invalidKey = await fetch(origin + '/api/voice/synthesize', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ key: 'private user text', language: 'kn' }),
  });
  assert.equal(invalidKey.status, 400);
  assert.deepEqual(await invalidKey.json(), { error: 'invalid_instruction' });
});

test('localization keys and template parameters match across all languages', async () => {
  let reference;
  for (const code of Object.keys(languages)) {
    const response = await fetch(origin + '/locales/common/' + code + '.json');
    assert.equal(response.status, 200);
    const dictionary = await response.json();
    const schema = Object.fromEntries(Object.entries(dictionary).map(([key, value]) => {
      assert.ok(value.trim(), key);
      return [key, (value.match(/\{\w+\}/g) ?? []).sort()];
    }));
    if (reference) assert.deepEqual(schema, reference);
    reference = schema;
  }
  for (const page of pages) {
    const html = await (await fetch(origin + page)).text();
    for (const match of html.matchAll(/data-(?:i18n|title-key)="([^"]+)"/g)) assert.ok(reference[match[1]], match[1]);
  }
});

test('every design, assistant, model and WebAssembly resource is served with a usable type', async () => {
  async function walk(path) {
    const entries = await readdir(new URL('public' + path, root), { withFileTypes: true });
    for (const entry of entries) {
      const child = path + entry.name;
      if (entry.isDirectory()) await walk(child + '/');
      else {
        const response = await fetch(origin + child, { method: 'HEAD' });
        assert.equal(response.status, 200, child);
        assert.ok(Number(response.headers.get('content-length')) > 0, child);
        if (child.endsWith('.wasm')) assert.match(response.headers.get('content-type'), /application\/wasm/);
      }
    }
  }
  for (const dir of ['/design-system/', '/ai-assistant/', '/models/', '/vendor/']) await walk(dir);
});

test('required documentation and four original reference PNGs exist outside public', async () => {
  for (const path of ['AGENTS.md', '.github/copilot-instructions.md', 'docs/UI-DESIGN-SYSTEM.md',
    'docs/PROJECT-REQUIREMENTS.md', 'docs/AI-ASSISTANT-ARCHITECTURE.md', 'docs/DEVELOPMENT-ROADMAP.md',
    'docs/DEVELOPMENT-STATUS.md']) assert.ok((await stat(new URL(path, root))).size > 100);
  const directory = new URL('design-references/', root);
  const refs = ['AI Agriculture Portal Selection UI-1.png', 'Farmer Portal Authentication Flow Mockup-2.png',
    'AI Agriculture Farmer Portal Dashboard-3.png', 'AI Agriculture Buyer Portal UI Preview-4.png'];
  for (const ref of refs) assert.equal((await readFile(new URL(ref, directory))).subarray(1, 4).toString(), 'PNG');
});

test('page introductions distinguish both entries and both common pages', () => {
  assert.equal(pageInstruction({ portal: 'farmer', page: 'entry' }), 'guidance.farmer');
  assert.equal(pageInstruction({ portal: 'buyer', page: 'entry' }), 'guidance.buyer');
  assert.equal(pageInstruction({ portal: 'common', page: 'portal-selection' }), 'guidance.portals');
  assert.equal(pageInstruction({ portal: 'common', page: 'language-selection' }), 'guidance.language');
});

test('shared body, button, semantic and assistant text pairs meet 4.5:1 contrast', async () => {
  const css = await readFile(new URL('public/design-system/css/tokens.css', root), 'utf8');
  const palette = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[\da-f]+);/gi)].map(([, key, value]) => [key, value]));
  function luminance(key) {
    let hex = palette[key].slice(1);
    if (hex.length === 3) hex = [...hex].map((digit) => digit + digit).join('');
    const [red, green, blue] = hex.match(/../g).map((pair) => parseInt(pair, 16) / 255)
      .map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * red + .7152 * green + .0722 * blue;
  }
  for (const [foreground, background] of [
    ['navy', 'white'], ['text', 'light-blue'], ['muted', 'surface'], ['muted', 'white'],
    ['white', 'primary'], ['white', 'action-top'], ['primary', 'sky'], ['white', 'success'],
    ['white', 'danger'], ['danger-text', 'danger-bg'], ['success', 'success-bg'], ['warning', 'warning-bg'],
  ]) {
    const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    const ratio = (values[0] + .05) / (values[1] + .05);
    assert.ok(ratio >= 4.5, foreground + '/' + background + ' contrast = ' + ratio.toFixed(2));
  }
});

test('regional voice choice prefers exact matches and rejects other languages', () => {
  const voices = [{ lang: 'en-US' }, { lang: 'hi-IN' }, { lang: 'en_IN' }];
  assert.equal(matchingVoice(voices, 'en-IN'), voices[2]);
  assert.equal(matchingVoice(voices, 'en-GB'), voices[0]);
  assert.equal(matchingVoice(voices, 'kn-IN'), undefined);
});

const sample = { key: 'guidance.portals', language: 'kn', text: 'ಸ್ವಾಗತ', dynamic: false };
test('a late browser voice triggers the matching utterance and playback status comes from its events', async (t) => {
  const synthesis = new EventTarget();
  let voices = [];
  const started = [];
  synthesis.getVoices = () => voices;
  synthesis.speak = (utterance) => {
    started.push(utterance);
    utterance.onstart();
    utterance.onend();
  };
  synthesis.cancel = () => {};
  t.after(() => { delete globalThis.speechSynthesis; delete globalThis.SpeechSynthesisUtterance; });
  globalThis.speechSynthesis = synthesis;
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  let starts = 0;
  const playing = browserSpeechProvider.play(sample, { signal: new AbortController().signal, rate: .75, onStart: () => starts++ });
  voices = [{ lang: 'en-US' }, { lang: 'kn-IN' }];
  synthesis.dispatchEvent(new Event('voiceschanged'));
  assert.equal(await playing, 'ended');
  assert.equal(starts, 1);
  assert.equal(started[0].voice.lang, 'kn-IN');
  assert.equal(started[0].text, sample.text);
  assert.equal(started[0].rate, .75);
  synthesis.speak = (utterance) => utterance.onerror({ error: 'not-allowed' });
  assert.equal(await browserSpeechProvider.play(sample, { signal: new AbortController().signal, rate: 1 }), 'blocked');
});

test('new speech and navigation cancel pending playback before starting another instruction', async () => {
  const calls = [];
  const engine = new VoiceEngine({
    play(value, { signal }) {
      calls.push('start ' + value.key);
      return new Promise((resolve) => signal.addEventListener('abort', () => {
        calls.push('stop ' + value.key);
        resolve('cancelled');
      }, { once: true }));
    },
  });
  const first = engine.play({ key: 'first' }, 1);
  const second = engine.play({ key: 'second' }, 1);
  engine.stop();
  assert.equal(await first, 'cancelled');
  assert.equal(await second, 'cancelled');
  assert.deepEqual(calls, ['start first', 'stop first', 'start second', 'stop second']);
});

test('audio fallback is limited to matching installed manifest entries and static guidance', async () => {
  const manifest = { kn: { 'guidance.portals': 'welcome.ogg' } };
  assert.equal(localRecording(sample), null);
  assert.equal(localRecording(sample, manifest), '/assets/audio/kn/welcome.ogg');
  assert.equal(localRecording({ ...sample, language: 'hi' }, manifest), null);
  assert.equal(localRecording({ ...sample, dynamic: true }, manifest), null);
  assert.equal(localRecording(sample, { kn: { 'guidance.portals': '../hi/file.ogg' } }), null);
  assert.equal(await playLocalAudio(sample, { signal: new AbortController().signal }), 'unavailable');
  const unavailable = { play: async () => 'unavailable' };
  assert.equal(await new VoiceEngine(unavailable).play(sample, 1), 'unavailable');
  assert.equal(await new VoiceEngine(unavailable, async () => 'ended').play(sample, 1), 'ended');
});

test('local audio manager observes media end, failure, autoplay denial and cancellation', async (t) => {
  const instances = [];
  globalThis.Audio = class {
    constructor() { instances.push(this); }
    async play() {}
    pause() { this.paused = true; }
    removeAttribute() {}
    load() {}
  };
  t.after(() => { delete globalThis.Audio; });
  const manifest = { kn: { 'guidance.portals': 'test.ogg' } };
  const controller = new AbortController();
  let starts = 0;
  const options = { signal: controller.signal, rate: 1.25, onStart: () => starts++ };
  const ended = playLocalAudio(sample, options, manifest);
  assert.equal(starts, 0);
  assert.equal(instances[0].playbackRate, 1.25);
  instances[0].onplaying();
  instances[0].onended();
  assert.equal(starts, 1);
  assert.equal(await ended, 'ended');
  const missing = playLocalAudio(sample, options, manifest);
  instances[1].onerror();
  assert.equal(await missing, 'unavailable');
  const cancelled = playLocalAudio(sample, options, manifest);
  controller.abort();
  assert.equal(await cancelled, 'cancelled');
  assert.ok(instances[2].paused);
  globalThis.Audio.prototype.play = async () => { throw new DOMException('', 'NotAllowedError'); };
  assert.equal(await playLocalAudio(sample, { ...options, signal: new AbortController().signal }, manifest), 'blocked');
});

test('guidance interpolates validated semantic values and identifies the actual fallback language', async (t) => {
  t.after(() => { delete globalThis.document; });
  globalThis.document = { documentElement: {} };
  const originalFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (path) => {
    if (path === '/locales/farmer/en.json') return Response.json({ 'future.example': 'English fallback' });
    if (path === '/locales/farmer/kn.json') return Response.json({});
    return originalFetch(origin + path);
  });
  await useLanguage('kn');
  await loadDictionary('en', 'farmer');
  await loadDictionary('kn', 'farmer');
  assert.deepEqual(message('future.example', {}, 'farmer'), { text: 'English fallback', language: 'en' });
  assert.match(instruction('market.price_summary', { crop: 'tomato', price: 32 }).text, /ಟೊಮೇಟೊ/);
  assert.equal(instruction('market.price_summary', { crop: '<script>', price: 12 }).key, 'guidance.details');
  assert.equal(instruction('bid.placed', { price: '123456' }).key, 'guidance.details');
  assert.equal(instruction('verification.enter_otp', { otp: '123456' }).text.includes('123456'), false);
  assert.equal(instruction('user provided text'), null);
});
