import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const widths = [320, 375, 430, 768, 1024, 1366, 1440];
const frame = 'new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))';

// This runs against the disposable stores and fresh Chrome profile of check-phase8-9-browser.
export async function checkOrganicLayouts({ origin, server, cmd, evalJs, waitFor, language }) {
  assert.ok(['en', 'kn', 'hi'].includes(language));
  const seen = new Set();
  const issues = new Set();
  const encoded = JSON.stringify;
  const ready = expr => waitFor(expr);
  const query = selector => 'document.querySelector(' + encoded(selector) + ')';
  const click = selector => evalJs(query(selector) + '.click()');
  const submit = selector => evalJs(query(selector) + '.requestSubmit()');
  const pathFor = (role, page) => page === 'entry' ? '/' + role + '/' : '/' + role + '/pages/' + page + '.html';
  const fill = async values => {
    await evalJs('Object.entries(' + encoded(values) + ').forEach(([key,value]) => { const el = document.querySelector(key); el.value = value; el.dispatchEvent(new Event("input",{bubbles:true})); })');
  };
  const key = async (name, code, modifiers = 0) => {
    for (const type of ['keyDown', 'keyUp']) await cmd('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: code, modifiers });
  };
  const viewport = async width => {
    await cmd('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: false });
    await evalJs(frame);
  };
  let remaining = 120;
  let resets = 0;
  server.prependListener('request', (_request, response) => response.once('finish', () => {
    const header = String(response.getHeader('RateLimit') || '');
    const match = header.match(/r=(\d+);[\s]*t=(\d+)/);
    if (match) {
      remaining = Number(match[1]);
      resets = Date.now() + Number(match[2]) * 1000;
    }
  }));
  async function pace() {
    if (remaining < 23 && Date.now() < resets) await delay(resets - Date.now() + 350);
  }
  async function shot(name) {
    const destination = process.env.AGRI_SCREENSHOT_DIR;
    if (!destination) return;
    await mkdir(destination, { recursive: true });
    const { data } = await cmd('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(destination, language + '-' + name + '.png'), Buffer.from(data, 'base64'));
  }
  async function inspect(route, condition = 'true') {
    const pathname = route.split('?')[0];
    await ready('location.pathname === ' + encoded(pathname) + ' && document.readyState === "complete" && document.documentElement.lang === ' +
      encoded(language) + ' && !!document.querySelector("[data-instruction]")?.textContent && (!document.body.dataset.authRequired || !!document.querySelector(".sidebar-link")) && (' + condition + ')');
    await evalJs('document.fonts.ready');
    for (const width of widths) {
      await viewport(width);
      const problems = await evalJs('(' + measure.toString() + ')()');
      for (const p of problems) issues.add(pathname + ' ' + width + 'px ' + p);
      if ((width === 320 || width === 1366) && ['/', '/farmer/pages/dashboard.html', '/buyer/pages/browse-vegetables.html', '/buyer/pages/wallet.html'].includes(pathname)) {
        await evalJs('scrollTo(0,0)');
        await shot((pathname.replaceAll('/', '-').replace('.html', '') || 'entry') + '-' + width);
      }
    }
    seen.add(pathname);
    console.log('Layout', language, pathname);
  }
  async function visit(path, condition) {
    await pace();
    await cmd('Page.navigate', { url: origin + path });
    await inspect(path, condition);
  }
  const visitRole = (role, page, condition, params = '') => visit(pathFor(role, page) + params, condition);
  const inspectRole = (role, page, condition) => inspect(pathFor(role, page), condition);
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source:
    'localStorage.setItem("agri_language",' + encoded(language) + '); localStorage.setItem("agri_voice_muted","true");' });
  await visit('/?change=1');
  await click('[data-language="' + language + '"]');
  await inspect('/common/pages/portal-selection.html');

  await visitRole('farmer', 'entry');
  await visitRole('farmer', 'login');
  await visitRole('farmer', 'register');
  await click('[data-method=camera]');
  await inspectRole('farmer', 'aadhaar-verification');
  await fill({ '#demo-aadhaar-input': '000000000001' });
  await submit('#aadhaar-form');
  await inspectRole('farmer', 'face-verification');
  await visitRole('farmer', 'aadhaar-verification', 'true', '?method=otp');
  await fill({ '#demo-aadhaar-input': '000000000001' });
  await submit('#aadhaar-form');
  await inspectRole('farmer', 'otp-verification');
  await fill({ '#demo-otp-input': '123456' });
  await submit('#otp-form');
  await inspectRole('farmer', 'registration-details');
  await fill({ '[name=fullName]': 'Demo Farmer', '[name=mobile]': '0000000001', '[name=district]': 'Kolar', '[name=taluk]': 'Kolar', '[name=village]': 'Demo Village' });
  await submit('#registration-form');
  await inspectRole('farmer', 'registration-success');

  await visitRole('buyer', 'entry');
  await visitRole('buyer', 'login');
  await visitRole('buyer', 'register');
  await fill({ '#buyer-full-name': 'Demo Buyer' });
  await submit('#buyer-register-start-form');
  await inspectRole('buyer', 'aadhaar-verification');
  await fill({ '#buyer-demo-aadhaar': '000000000005' });
  await submit('#buyer-aadhaar-form');
  await inspectRole('buyer', 'mobile-verification');
  await fill({ '#buyer-demo-mobile': '0000000005' });
  await submit('#buyer-mobile-form');
  await inspectRole('buyer', 'otp-verification');
  await fill({ '#buyer-demo-otp': '654321' });
  await submit('#buyer-otp-form');
  await inspectRole('buyer', 'registration-details');
  await fill({ '#buyer-name': 'Demo Buyer', '#buyer-district': 'Kolar', '#buyer-taluk': 'Kolar', '#buyer-village': 'Demo Village' });
  await click('#review-details-btn');
  await submit('#buyer-details-form');
  await inspectRole('buyer', 'registration-success');

  await visitRole('farmer', 'dashboard', query('#stat-completed-sales') + '.textContent === "0"');
  await viewport(320);
  await click('.topbar-menu-btn');
  await ready('document.activeElement.classList.contains("drawer-close")');
  await key('Tab', 9, 8);
  assert.equal(await evalJs('document.activeElement.closest(".sidebar-footer") !== null'), true);
  await key('Escape', 27);
  assert.equal(await evalJs('document.activeElement.classList.contains("topbar-menu-btn")'), true);

  await visitRole('farmer', 'sell-vegetables', 'document.querySelectorAll(".veg-card").length === 7');
  await visitRole('farmer', 'scan-vegetable', 'document.querySelectorAll("#scan-veg-grid a").length === 7');
  await click('#start-camera-btn');
  await ready(query('#veg-video') + '.videoWidth > 0');
  await click('#capture-veg-btn');
  await ready('!document.querySelector("#recognition-result-card").hidden');
  assert.equal(await evalJs('document.querySelector("#rec-confirm-btn").hidden && !document.querySelector("#veg-snapshot").hidden && !document.querySelector("#veg-video").srcObject'), true);
  for (const role of ['farmer','buyer']) {
    await visitRole(role, role === 'farmer' ? 'market-prices' : 'market-analysis', '!!document.querySelector(".chart-svg")');
    for (const mode of await evalJs('[...document.querySelectorAll("[data-mode]")].map(b => b.dataset.mode)')) {
      await click('[data-mode="' + mode + '"]');
      assert.ok(await evalJs('!!document.querySelector(".chart-svg circle")'));
    }
    assert.ok(await evalJs('!!document.querySelector(".chart-svg [stroke-dasharray]")'));
    await viewport(375);
    await evalJs('document.querySelector("#chart-container").scrollIntoView({block:"center"})');
    await evalJs(frame);
    await shot(role + '-chart');
  }

  await visitRole('farmer', 'create-listing', 'document.querySelector("#listing-veg-select").options.length === 7');
  await fill({ '#listing-qty': '30', '#listing-min-price': '25', '#listing-max-price': '50', '#listing-location': 'Demo Market' });
  await submit('#create-listing-form');
  await ready('!document.querySelector("#listing-review-box").hidden');
  await click('#confirm-publish-btn');
  await inspectRole('farmer', 'my-listings', '!!document.querySelector("#listings-container .record-card")');
  await visitRole('buyer', 'wallet', 'document.querySelector("#wallet-id-badge").textContent.startsWith("WAL-")');
  await click('#wallet-presets button:nth-child(2)');
  await submit('#wallet-action-form');
  await ready('!document.querySelector("#wallet-confirm-modal").hidden');
  await key('Escape', 27);
  await ready('document.querySelector("#wallet-confirm-modal").hidden');
  await submit('#wallet-action-form');
  await click('#wallet-confirm-submit-btn');
  await ready('!!document.querySelector("#wallet-history-list a[download]")');
  const receipt = await evalJs('document.querySelector("#wallet-history-list a[download]").href');
  const download = await evalJs('(async () => { const r = await fetch(' + encoded(receipt) + '); const doc = new DOMParser().parseFromString(await r.text(), "text/html"); return [r.status, r.headers.get("Content-Disposition")?.startsWith("attachment"), doc.documentElement.lang, !!doc.querySelector("style"), doc.querySelector(".amount td")?.textContent]; })()');
  assert.deepEqual(download, [200, true, language, true, '₹1000.00']);
  const printable = new URL(receipt);
  printable.searchParams.delete('download');
  await cmd('Page.navigate', { url: printable.href });
  await ready('document.readyState === "complete" && !!document.querySelector(".amount")');
  assert.equal(await evalJs('getComputedStyle(document.querySelector(".brand")).color'), 'rgb(63, 98, 18)');
  await cmd('Emulation.setEmulatedMedia', { media: 'print' });
  assert.equal(await evalJs('getComputedStyle(document.body).backgroundColor'), 'rgb(255, 255, 255)');
  await shot('receipt-print');
  await cmd('Emulation.setEmulatedMedia', { media: '' });

  await visitRole('buyer', 'dashboard', 'document.querySelectorAll("#dashboard-categories a").length === 7 && !!document.querySelector(".produce-card")');
  await fill({ '#dashboard-query': 'Demo Market' });
  await submit('.market-search-form');
  await inspectRole('buyer', 'browse-vegetables', '!!document.querySelector(".produce-card")');
  assert.equal(await evalJs(query('#market-search') + '.value'), 'Demo Market');
  await click('.produce-card .button-outline');
  await inspectRole('buyer', 'vegetable-details', '!document.querySelector("#detail-place-bid-btn").hidden');
  await click('#detail-place-bid-btn');
  await inspectRole('buyer', 'place-bid', '!document.querySelector("#bid-card").hidden');
  await fill({ '#bid-price-input': '30', '#bid-qty-input': '3' });
  await submit('#place-bid-form');
  await ready('!document.querySelector("#bid-review-modal").hidden');
  await click('#confirm-submit-bid-btn');
  await inspectRole('buyer', 'my-bids', '!!document.querySelector("#my-bids-container .record-card")');

  await visitRole('farmer', 'received-bids', '!!document.querySelector("#bids-container .button-success")');
  await click('#bids-container .button-success');
  await ready('document.querySelector("#bids-accepted-total")?.textContent.includes("90")');
  await visitRole('farmer', 'transactions', '!!document.querySelector("main a[download]")');
  await visitRole('buyer', 'purchase-history', '!!document.querySelector("main a[download]")');
  await visitRole('farmer', 'wallet', 'document.querySelector("#wallet-available-balance").textContent.includes("90")');
  await fill({ '#wallet-amount-input': '10' });
  await submit('#wallet-action-form');
  await click('#wallet-confirm-submit-btn');
  await ready('document.querySelector("#wallet-available-balance").textContent.includes("80")');

  await visitRole('buyer', 'create-requirement', 'document.querySelector("#req-veg").options.length >= 7');
  await fill({ '#req-qty': '3', '#req-min-price': '25', '#req-max-price': '45', '#req-location': 'Demo Market' });
  await submit('#create-req-form');
  await inspectRole('buyer', 'my-requirements', '!!document.querySelector("main .record-card")');
  await visitRole('farmer', 'buyer-requirements', '!!document.querySelector("main .record-card")');
  for (const role of ['farmer','buyer']) {
    await visitRole(role, 'profile');
    await visitRole(role, 'notifications');
  }
  await viewport(320);
  await click('#ask-ai-fab');
  await ready('document.activeElement.id === "ask-ai-input"');
  await key('Tab', 9);
  assert.equal(await evalJs('document.activeElement.closest(".ask-ai-drawer") !== null'), true);
  await shot('assistant-mobile');
  await viewport(1366);
  await shot('assistant-desktop');
  await key('Escape', 27);
  assert.equal(await evalJs('document.activeElement.id'), 'ask-ai-fab');

  assert.equal(seen.size, 42);
  if (issues.size) console.error([...issues].join('\n'));
  assert.deepEqual([...issues], [], 'Layout defects');
  console.log('PASS ' + language + ' · ' + seen.size + ' pages × ' + widths.length + ' widths, authenticated marketplace, receipts and keyboard controls');
}

function measure() {
  const issues = [];
  const contentWidth = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > contentWidth + 1) issues.push('horizontal overflow');
  for (const el of document.querySelectorAll('button, a[href], input, select, textarea, h1, h2, h3, .stat-value, .language-name')) {
    if (el.closest('.sr-only,.skip-link') || !el.checkVisibility({ visibilityProperty: true })) continue;
    const box = el.getBoundingClientRect();
    const name = el.id || el.getAttribute('data-i18n') || el.className || el.tagName;
    if (box.left < -1 || box.right > contentWidth + 1) issues.push('outside ' + name);
    if (el.matches('button, a, select') && (box.width < 43.9 || box.height < 43.9)) issues.push('target ' + name);
    if (el.matches('button,a,h1,h2,h3,.stat-value') && el.scrollWidth > el.clientWidth + 2) issues.push('text width ' + name);
  }
  if (innerWidth < 1024 && document.querySelector('body > .ask-ai-dock')) {
    const content = document.querySelector('.app-layout').getBoundingClientRect();
    if (content.bottom > document.querySelector('#ask-ai-fab').getBoundingClientRect().top + 1) issues.push('assistant covers public content');
  }
  const nav = document.querySelector('.bottom-nav');
  if (nav && innerWidth < 1024 && nav.getBoundingClientRect().right > document.querySelector('#ask-ai-fab').getBoundingClientRect().left + 1) issues.push('assistant overlaps navigation');
  return issues;
}
