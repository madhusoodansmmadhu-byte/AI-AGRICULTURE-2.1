import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { renderReceipt } from '../backend/wallet/receipt-view.js';
import { browserSpeechProvider } from '../public/ai-assistant/voice/voice-engine.js';

const publicRoot = new URL('../public/', import.meta.url);
async function pages(directory = publicRoot) {
  const files = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const url = new URL(item.name + (item.isDirectory() ? '/' : ''), directory);
    if (item.isDirectory() && !['vendor', 'models'].includes(item.name)) files.push(...await pages(url));
    else if (item.name.endsWith('.html')) files.push(url);
  }
  return files;
}

test('every application page loads the common UI and has translations for its declared labels', async () => {
  const htmlFiles = await pages();
  const locales = {};
  for (const scope of ['common','farmer','buyer']) {
    locales[scope] = {};
    for (const lang of ['en','kn','hi']) {
      locales[scope][lang] = JSON.parse(await readFile(new URL('locales/' + scope + '/' + lang + '.json', publicRoot)));
      assert.deepEqual(Object.keys(locales[scope][lang]).sort(), Object.keys(locales[scope].en).sort(), scope + '/' + lang);
    }
  }
  const seen = new Set();
  for (const url of htmlFiles) {
    const html = await readFile(url, 'utf8');
    const body = html.match(/<body\b[^>]*>/i)?.[0];
    const scope = body?.match(/data-portal="([^"]+)"/)?.[1];
    assert.ok(scope in locales && /data-page="[^"]+"/.test(body), url.pathname);
    seen.add(scope);
    for (const asset of ['/design-system/css/design-system.css','/design-system/js/ui.js','/ai-assistant/css/assistant.css','/ai-assistant/assistant.js']) {
      assert.ok(html.includes('="' + asset + '"'), url.pathname + ' is missing ' + asset);
    }
    for (const [,key] of html.matchAll(/\b(?:data-i18n(?:-(?:label|placeholder|alt|title))?|data-title-key)="([^"]+)"/g)) {
      for (const lang of ['en','kn','hi']) assert.ok(locales[scope][lang][key]?.trim() || locales.common[lang][key]?.trim(), url.pathname + ' ' + lang + ' ' + key);
    }
  }
  assert.deepEqual([...seen].sort(), ['buyer','common','farmer']);
});

test('localized receipt views escape record values and retain the timestamp and original disclaimer', () => {
  const fixture = {receiptId:'RCP-demo<42>', receiptType:'recharge', farmerRef:'<demo&>', settledAmountRupees:23.05,
    timestamp:'2024-11-30T11:45:00.000Z', demoDisclaimer:'DEMO PAYMENT RECEIPT — NO REAL MONEY TRANSFERRED — NOT A TAX INVOICE'};
  for (const lang of ['en','kn','hi']) {
    const preview = renderReceipt(fixture, {language:lang, download:false});
    const offline = renderReceipt(fixture, {language:lang});
    assert.ok(preview.includes('<html lang="' + lang + '">'));
    assert.ok(preview.includes('href="/common/wallet/receipt.css"') && !preview.includes('<style>'));
    assert.ok(offline.includes('<style>') && !offline.includes('rel="stylesheet"'));
    for (const doc of [preview, offline]) {
      assert.ok(doc.includes('₹23.05') && doc.includes(fixture.demoDisclaimer));
      assert.ok(doc.includes('RCP-demo&lt;42&gt;') && doc.includes('&lt;demo&amp;&gt;') && !doc.includes('<demo&>'));
      assert.ok(doc.includes('<time datetime="' + fixture.timestamp + '">'));
    }
  }
  assert.ok(renderReceipt(fixture, {language:'invalid'}).includes('<html lang="en">'));
});

test('active browser guidance can pause, resume and cancel without leaving the next utterance paused', async (t) => {
  const playing = [];
  let controls;
  const synth = {paused:false, getVoices:() => [{lang:'en-IN'}], speak(utterance) { playing.push(utterance); utterance.onstart(); },
    pause() { this.paused = true; }, resume() { this.paused = false; }, cancel() {}};
  const original = ['speechSynthesis','SpeechSynthesisUtterance'].map(k => Object.getOwnPropertyDescriptor(globalThis,k));
  t.after(() => ['speechSynthesis','SpeechSynthesisUtterance'].forEach((k,i) => original[i] ? Object.defineProperty(globalThis,k,original[i]) : delete globalThis[k]));
  globalThis.speechSynthesis = synth;
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  const abort = new AbortController();
  const play = () => browserSpeechProvider.play({text:'Next step',language:'en'}, {rate:1,signal:abort.signal,onStart: ctl => { controls = ctl; }});
  const first = play();
  await Promise.resolve();
  controls.pause();
  assert.equal(synth.paused,true);
  controls.resume();
  assert.equal(synth.paused,false);
  playing[0].onend();
  assert.equal(await first,'ended');
  const next = play();
  await Promise.resolve();
  controls.pause();
  abort.abort();
  assert.equal(await next,'cancelled');
  assert.equal(synth.paused,false);
});
