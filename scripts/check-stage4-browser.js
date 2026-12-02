// Run from the repository root with Node 22+ and an installed Chrome or Edge.
// The browser uses a fresh temporary profile and an anonymous debugging pipe.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
// Offline QA must never use a paid provider key inherited from the user's shell.
delete process.env.SARVAM_API_KEY;
process.env.AI_CLOUD_ENABLED = 'false';
const { app } = await import('../backend/app.js');

const binary = [
  process.env.AGRI_BROWSER, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file));
if (!binary) throw new Error('Set AGRI_BROWSER to the path of an installed Chromium browser.');
const profile = await mkdtemp(join(tmpdir(), 'agri-browser-check-'));
const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const browser = spawn(binary, ['--headless', '--disable-extensions', '--no-first-run',
  '--no-default-browser-check', '--remote-debugging-pipe', '--user-data-dir=' + profile, 'about:blank'],
{ windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const closed = once(browser, 'exit');
const calls = new Map();
const errors = [];
const speechEvents = [];
let sequence = 0;
let buffer = '';
let sessionId;
browser.stdio[4].setEncoding('utf8');
browser.stdio[4].on('data', (chunk) => {
  buffer += chunk;
  let end;
  while ((end = buffer.indexOf('\0')) >= 0) {
    const packet = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    if (packet.method === 'Runtime.exceptionThrown') errors.push(packet.params.exceptionDetails.exception?.description);
    if (packet.method === 'Network.responseReceived' && packet.params.response.status >= 400) {
      const { status, url } = packet.params.response;
      const path = new URL(url).pathname;
      const guestProbe = status === 401 && ['/api/farmer/auth/me', '/api/buyer/auth/me'].includes(path);
      const offlineVoice = status === 503 && path === '/api/voice/synthesize' && !process.env.SARVAM_API_KEY;
      if (!guestProbe && !offlineVoice) errors.push(status + ' ' + path);
    }
    if (packet.method === 'Runtime.bindingCalled' && packet.params.name === 'reportStage4Speech') {
      speechEvents.push(JSON.parse(packet.params.payload));
    }
    const pending = calls.get(packet.id);
    if (pending) {
      calls.delete(packet.id);
      clearTimeout(pending.timer);
      if (packet.error) pending.reject(new Error(packet.error.message));
      else pending.resolve(packet.result);
    }
  }
});
function command(method, params = {}, session = sessionId) {
  const id = ++sequence;
  return new Promise((resolveCall, reject) => {
    const timer = setTimeout(() => { calls.delete(id); reject(new Error('Timed out: ' + method)); }, 10_000);
    calls.set(id, { resolve: resolveCall, reject, timer });
    browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId: session }) + '\0');
  });
}
async function evaluate(expression) {
  const reply = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text);
  return reply.result.value;
}
async function waitFor(expression) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try { if (await evaluate(expression)) return; } catch (error) {
      if (!/context|navigat/i.test(error.message)) throw error;
    }
    await delay(60);
  }
  throw new Error('Condition timed out: ' + expression);
}
async function ready(path, code) {
  await waitFor(`document.readyState === 'complete' && location.pathname === ${JSON.stringify(path)} &&
    document.documentElement.lang === ${JSON.stringify(code)} && !!document.querySelector('[data-instruction]')?.textContent`);
  await evaluate('document.fonts.ready.then(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))');
}
async function navigate(path) {
  await command('Page.navigate', { url: origin + path });
}
async function click(selector) {
  const target = JSON.stringify(selector);
  await waitFor(`document.querySelector(${target})?.getClientRects().length > 0`);
  const point = await evaluate(`(async () => {
    const button = document.querySelector(${target});
    for (let attempt = 0; attempt < 12; attempt++) {
      button.scrollIntoView({block:'center', inline:'nearest', behavior:'instant'});
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      const rect = button.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      if (button.contains(document.elementFromPoint(x,y))) return {x,y};
    }
    throw new Error('Pointer cannot reach ' + ${target});
  })()`);
  await command('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await command('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
}
async function viewport(width) {
  await command('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))');
}
async function screenshot(name) {
  if (!process.env.AGRI_SCREENSHOT_DIR) return;
  const dir = resolve(process.env.AGRI_SCREENSHOT_DIR);
  await mkdir(dir, { recursive: true });
  const size = await evaluate(`(async () => {
    await document.fonts.ready;
    await new Promise(requestAnimationFrame);
    return { width: innerWidth, height: Math.max(innerHeight, document.documentElement.scrollHeight) };
  })()`);
  const clip = { x: 0, y: 0, ...size, scale: 1 };
  const { data } = await command('Page.captureScreenshot', { clip, captureBeyondViewport: true });
  await writeFile(join(dir, name + '.png'), Buffer.from(data, 'base64'));
}
async function layout(page, width) {
  await viewport(width);
  const issues = await evaluate(`(async () => {
    await document.fonts.ready;
    const issues = [];
    if (document.documentElement.scrollWidth > innerWidth) issues.push('horizontal scroll');
    for (const el of document.querySelectorAll('button, select, a:not(.skip-link), h1, h2, p, .language-name')) {
      if (!el.getClientRects().length) continue;
      const r = el.getBoundingClientRect();
      if (r.left < -1 || r.right > innerWidth + 1) issues.push('outside viewport: ' + el.textContent);
      if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) {
        issues.push('clipped: ' + el.textContent + ' ' + [el.clientWidth, el.scrollWidth, el.clientHeight, el.scrollHeight].join('/'));
      }
      if (el.matches('a, button, select') && (r.width < 43.9 || r.height < 43.9)) issues.push('small control: ' + el.outerHTML);
    }
    for (const img of document.images) { await img.decode(); if (!img.naturalWidth) issues.push(img.src); }
    const cards = document.querySelectorAll('.portal-card');
    if (cards.length && ((cards[0].offsetTop === cards[1].offsetTop) !== matchMedia('(min-width:640px)').matches)) issues.push('grid columns');
    const main = document.querySelector('main').getBoundingClientRect();
    const panel = document.querySelector('[data-assistant]').getBoundingClientRect();
    if (panel.top < main.bottom - 1) issues.push('assistant overlaps content');
    return issues;
  })()`);
  if (issues.length) {
    await screenshot('layout-issue');
    console.log('Viewport and assistant widths:', await evaluate(`[innerWidth, ...['.app-frame','.assistant-panel','.assistant-summary','.assistant-copy','.assistant-actions'].map(s => document.querySelector(s).getBoundingClientRect().width)]`));
  }
  assert.deepEqual(issues, [], page + ' at ' + width + 'px: ' + issues.join(', '));
}

try {
  const targets = await command('Target.getTargets');
  const targetId = targets.targetInfos.find((entry) => entry.type === 'page').targetId;
  ({ sessionId } = await command('Target.attachToTarget', { targetId, flatten: true }));
  for (const domain of ['Runtime', 'Page', 'Network', 'DOM', 'CSS']) await command(domain + '.enable');
  await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await command('Runtime.addBinding', { name: 'reportStage4Speech' });
  // Observe native events without supplying a voice or changing playback outcomes.
  await command('Page.addScriptToEvaluateOnNewDocument', { source: `
    if (globalThis.speechSynthesis) {
      const synth = speechSynthesis;
      const speak = synth.speak.bind(synth);
      synth.speak = utterance => {
        const report = (event) => reportStage4Speech(JSON.stringify({
          event, voice: utterance.voice?.lang, language: document.documentElement.lang, page: document.body.dataset.page
        }));
        report('requested');
        for (const type of ['start','end','error']) utterance.addEventListener(type, e => report(e.error || type));
        return speak(utterance);
      };
    }` });
  const version = await command('Browser.getVersion');
  console.log('Browser:', version.product);
  await viewport(1280);
  await navigate('/farmer/');
  await ready('/', 'en');
  assert.equal(await evaluate("localStorage.getItem('agri_language')"), null);
  await screenshot('language-desktop');
  await click('[data-action="speak"]');
  assert.equal(await evaluate('document.activeElement.dataset.language'), 'kn');
  assert.equal(await evaluate("localStorage.getItem('agri_voice_enabled')"), null);
  assert.equal(speechEvents.length, 0);
  console.log('PASS first visit, native choices and silent onboarding');

  const portalPath = '/common/pages/portal-selection.html';
  const widths = [320, 640, 1024, 1440];
  const fonts = {};
  const textOnly = [];
  let layouts = 0;
  for (const code of ['kn', 'en', 'hi']) {
    const dict = await (await fetch(origin + '/locales/common/' + code + '.json')).json();
    await click('[data-language="' + code + '"]');
    await ready(portalPath, code);
    assert.equal(await evaluate("document.querySelector('[data-instruction]').textContent"), dict['guidance.portals']);
    assert.equal(await evaluate("localStorage.getItem('agri_language')"), code);
    assert.equal(await evaluate("localStorage.getItem('agri_voice_enabled')"), 'true');
    const doc = await command('DOM.getDocument');
    const heading = await command('DOM.querySelector', { nodeId: doc.root.nodeId, selector: 'h1' });
    fonts[code] = (await command('CSS.getPlatformFontsForNode', heading)).fonts.map((font) => font.familyName);
    assert.ok(fonts[code].length, 'font rendering for ' + code);
    for (const width of widths) { await layout('portal ' + code, width); layouts++; }
    if (code === 'en') await screenshot('portals-desktop');
    await viewport(320);
    await click('[data-action="expand"]');
    await layout('expanded assistant ' + code, 320);
    await click('[data-action="mute"]');
    assert.equal(await evaluate("localStorage.getItem('agri_voice_muted')"), 'true');
    const fieldCheck = await evaluate(`(async () => {
      const { Assistant } = await import('/ai-assistant/assistant.js');
      Assistant.init();
      Assistant.init();
      const field = document.createElement('input');
      field.dataset.voiceKey = 'registration.enter_mobile';
      field.value = 'private-test-value';
      document.querySelector('main').append(field);
      field.focus();
      const text = document.querySelector('[data-instruction]').textContent;
      field.dispatchEvent(new Event('input', {bubbles:true}));
      const duplicate = await Assistant.speak('registration.enter_mobile');
      field.remove();
      return { text, duplicate, panels: document.querySelectorAll('#voice-tools').length };
    })()`);
    assert.deepEqual(fieldCheck, { text: dict['registration.enter_mobile'], duplicate: 'duplicate', panels: 1 });
    await evaluate(`(() => { const s = document.querySelector('[data-action="speed"]'); s.value = '0.75'; s.dispatchEvent(new Event('change')); })()`);
    for (const role of ['farmer', 'buyer']) {
      await click('a[data-route="' + role + '"]');
      await ready('/' + role + '/', code);
      assert.equal(await evaluate("document.querySelector('[data-instruction]').textContent"), dict['guidance.' + role]);
      assert.equal(await evaluate("document.querySelector('.voice-status').textContent"), dict['assistant.muted']);
      assert.equal(await evaluate("document.querySelector('[data-action=speed]').value"), '0.75');
      for (const width of widths) { await layout(role + ' ' + code, width); layouts++; }
      await click('.entry-copy a[data-route="portals"]');
      await ready(portalPath, code);
    }
    await click('[data-action="expand"]');
    await click('[data-action="mute"]');
    await click('[data-action="repeat"]');
    await waitFor("!!document.querySelector('.voice-status').textContent || speechSynthesis.speaking");
    const matched = await evaluate(`globalThis.speechSynthesis?.getVoices().some(v => v.lang.toLowerCase().split(/[-_]/)[0] === ${JSON.stringify(code)})`);
    if (!matched && (code !== 'kn' || await evaluate("document.querySelector('.voice-status').textContent === " + JSON.stringify(dict['assistant.unavailable'])))) {
      await waitFor(`document.querySelector('.voice-status').textContent === ${JSON.stringify(dict['assistant.unavailable'])}`);
      textOnly.push(code);
    }
    await navigate('/');
    await ready(portalPath, code);
    await click(code === 'en' ? '.header-back' : '.header-language');
    await ready('/', code);
    assert.equal(await evaluate("new URLSearchParams(location.search).get('change')"), '1');
    assert.equal(await evaluate("document.querySelector('[aria-current=true]').dataset.language"), code);
    for (const width of widths) { await layout('language ' + code, width); layouts++; }
    if (code === 'kn') {
      await viewport(320);
      await screenshot('language-kn-320');
    }
    console.log('PASS ' + code + ' choices, both portals, back, repeat, mute, rate, returning and change-language routes');
  }
  await click('[data-action="expand"]');
  await click('[data-action="mute"]');
  const beforeChange = speechEvents.filter((event) => event.event === 'requested').length;
  await click('[data-language="kn"]');
  await ready(portalPath, 'kn');
  assert.equal(await evaluate("localStorage.getItem('agri_voice_muted')"), 'true');
  assert.equal(speechEvents.filter((event) => event.event === 'requested').length, beforeChange);
  console.log('PASS mute through a language change, private-field guidance, duplicate suppression and idempotent initialization');
  await evaluate("globalThis.speechSynthesis?.getVoices()");
  await delay(750);
  const available = await evaluate("globalThis.speechSynthesis?.getVoices().map(v => v.lang) ?? []");
  const localeMatches = (event) => event.voice?.toLowerCase().split(/[-_]/)[0] === event.language;
  assert.ok(speechEvents.filter((event) => event.event === 'requested').every(localeMatches));
  console.log('Browser speech locales:', [...new Set(available)]);
  const counts = {};
  for (const { voice, event } of speechEvents) {
    const key = voice + '/' + event;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  console.log('Observed native speech events:', counts);
  console.log('Verified translated voice-unavailable state:', textOnly);
  // A fresh deep link with an invalid choice must return to onboarding.
  await evaluate('localStorage.clear(); sessionStorage.clear()');
  await navigate(portalPath + '?lang=invalid');
  await ready('/', 'en');
  assert.equal(await evaluate("localStorage.getItem('agri_language')"), null);
  await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  assert.equal(await evaluate("document.activeElement.matches('.skip-link')"), true);
  assert.equal(await evaluate("getComputedStyle(document.activeElement).outlineStyle"), 'solid');
  console.log('PASS invalid language and visible keyboard focus');
  await command('Page.addScriptToEvaluateOnNewDocument', { source: `
    for (const key of ['localStorage','sessionStorage']) {
      Object.defineProperty(window, key, { get() { throw new DOMException('Storage disabled', 'SecurityError'); } });
    }` });
  await navigate('/');
  await ready('/', 'en');
  await click('[data-language="hi"]');
  await ready(portalPath, 'hi');
  assert.equal(await evaluate("new URLSearchParams(location.search).get('lang')"), 'hi');
  await click('a[data-route="buyer"]');
  await ready('/buyer/', 'hi');
  console.log('PASS navigation with both browser storage mechanisms disabled');
  console.log('PASS', layouts, 'page/language/viewport layouts plus three expanded mobile panels');
  console.log('Rendered heading fonts:', JSON.stringify(fonts));
  assert.deepEqual(errors, []);
  console.log('PASS no uncaught page exceptions or failing HTTP resources');
} finally {
  try { await command('Browser.close', {}, undefined); } catch { browser.kill(); }
  await closed;
  await new Promise((done) => server.close(done));
  const base = resolve(tmpdir());
  if (dirname(resolve(profile)) === base && profile.startsWith(join(base, 'agri-browser-check-'))) {
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
  }
}
