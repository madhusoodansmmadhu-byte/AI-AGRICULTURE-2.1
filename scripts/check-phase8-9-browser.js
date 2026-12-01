// End-to-end headless Chrome/Edge verification for Phase 8, Phase 9 Ask AI, Farmer & Buyer portals.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createApp } from '../backend/app.js';
import { DemoVerificationService } from '../backend/ai/verification/demo-verification.service.js';

const binary = [
  process.env.AGRI_BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((f) => f && existsSync(f));

if (!binary) {
  throw new Error('Chrome/Edge not found for headless verification.');
}

const root = new URL('../', import.meta.url);
const tempDir = await mkdtemp(join(tmpdir(), 'agri-p89-browser-'));
const profile = await mkdtemp(join(tmpdir(), 'agri-p89-profile-'));

const copyData = async (rel, name) => {
  const dest = join(tempDir, name);
  await writeFile(dest, await readFile(new URL(rel, root)));
  return dest;
};

const emptyJson = async (name) => {
  const dest = join(tempDir, name);
  await writeFile(dest, '[]\n');
  return dest;
};

const app = createApp({
  storageOptions: {
    identitiesPath: await copyData('./data/private/demo-identities.json', 'f-ids.json'),
    farmersPath: await emptyJson('farmers.json'),
  },
  buyerStorageOptions: {
    identitiesPath: await copyData('./data/private/buyer-demo-identities.json', 'b-ids.json'),
    buyersPath: await emptyJson('buyers.json'),
  },
  sessionOptions: { sessionsPath: await emptyJson('f-sess.json') },
  buyerSessionOptions: { sessionsPath: await emptyJson('b-sess.json') },
  verification: new DemoVerificationService({ ttlMs: 60_000, cooldownMs: 0 }),
  agricultureOptions: {
    vegetablesPath: await copyData('./data/agriculture/vegetables.json', 'veg.json'),
    marketPricesPath: await copyData('./data/agriculture/market-prices.json', 'prices.json'),
    weatherPath: await copyData('./data/agriculture/weather.json', 'weather.json'),
  },
  marketplaceOptions: {
    buyersPath: await copyData('./data/buyer/buyers.json', 'dir-buyers.json'),
    listingsPath: await emptyJson('listings.json'),
    bidsPath: await emptyJson('bids.json'),
    requestsPath: await copyData('./data/marketplace/purchase-requests.json', 'req.json'),
    responsesPath: await emptyJson('resp.json'),
    transactionsPath: await emptyJson('tx.json'),
    notificationsPath: await emptyJson('notif.json'),
  },
});

const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = spawn(binary, [
  '--headless',
  '--disable-extensions',
  '--no-first-run',
  '--no-default-browser-check',
  '--remote-debugging-pipe',
  `--user-data-dir=${profile}`,
  'about:blank',
], { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

const calls = new Map();
const errors = [];
let seq = 0;
let buf = '';
let sessionId;

browser.stdio[4].setEncoding('utf8');
browser.stdio[4].on('data', (chunk) => {
  buf += chunk;
  let idx;
  while ((idx = buf.indexOf('\0')) >= 0) {
    const pkt = JSON.parse(buf.slice(0, idx));
    buf = buf.slice(idx + 1);
    if (pkt.method === 'Runtime.exceptionThrown') {
      errors.push(`JS: ${pkt.params.exceptionDetails?.exception?.description || pkt.params.exceptionDetails?.text}`);
    }
    if (pkt.method === 'Security.securityStateChanged' && pkt.params.securityState === 'insecure') {
      // localhost http is normal
    }
    if (pkt.method === 'Network.responseReceived' && pkt.params.response.status >= 400) {
      errors.push(`HTTP ${pkt.params.response.status}: ${pkt.params.response.url}`);
    }
    const p = calls.get(pkt.id);
    if (p) {
      calls.delete(pkt.id);
      clearTimeout(p.timer);
      if (pkt.error) p.reject(new Error(pkt.error.message));
      else p.resolve(pkt.result);
    }
  }
});

function cmd(method, params = {}, sid = sessionId) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      calls.delete(id);
      reject(new Error(`CDP timeout: ${method}`));
    }, 10_000);
    calls.set(id, { resolve, reject, timer });
    browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId: sid }) + '\0');
  });
}

async function evalJs(expr) {
  const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}

async function waitFor(expr) {
  for (let i = 0; i < 120; i++) {
    try {
      if (await evalJs(expr)) return;
    } catch (e) {
      if (!/context|navigat|destroyed/i.test(e.message)) throw e;
    }
    await delay(50);
  }
  throw new Error(`Timed out waiting for: ${expr}`);
}

async function visitAndCheck(path, readyExpr) {
  await cmd('Page.navigate', { url: `${origin}${path}` });
  await waitFor(`document.readyState === 'complete' && (${readyExpr})`);
  await cmd('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: true });
  await delay(60);
  const mobileOverflow = await evalJs('document.documentElement.scrollWidth > window.innerWidth + 2');
  assert.equal(mobileOverflow, false, `Mobile horizontal overflow on ${path}`);

  await cmd('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await delay(60);
  const desktopOverflow = await evalJs('document.documentElement.scrollWidth > window.innerWidth + 2');
  assert.equal(desktopOverflow, false, `Desktop horizontal overflow on ${path}`);
}

try {
  const { targetInfos } = await cmd('Target.getTargets', {}, undefined);
  const targetId = targetInfos[0].targetId;
  ({ sessionId } = await cmd('Target.attachToTarget', { targetId, flatten: true }, undefined));
  await cmd('Page.enable');
  await cmd('Runtime.enable');
  await cmd('Network.enable');

  // 1. Common entry & portal selection + Ask AI
  await visitAndCheck('/', "!!document.querySelector('#ask-ai-fab') && !!document.querySelector('[data-language=\"en\"]')");
  await evalJs("document.querySelector('[data-language=\"en\"]').click()");
  await waitFor("location.pathname === '/common/pages/portal-selection.html'");
  await visitAndCheck('/common/pages/portal-selection.html', "!!document.querySelector('#ask-ai-fab')");

  // 2. Register demo farmer via fetch inside browser context so session cookie is set cleanly
  await evalJs(`(async () => {
    const v = await (await fetch('/api/farmer/auth/aadhaar/validate', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ demoAadhaar: '000000000001', method: 'otp' }) })).json();
    await fetch('/api/farmer/auth/otp/verify', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ challengeId: v.challengeId, otp: '123456' }) });
    await fetch('/api/farmer/auth/register', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ challengeId: v.challengeId, fullName: 'Ramesh', mobile: '0000000001', state: 'Karnataka', district: 'Kolar', taluk: 'Kolar', village: 'Kolar', preferredLanguage: 'en' }) });
  })()`);

  // 3. Farmer Dashboard, Farmer Wallet, Scan Vegetable (missing model fallback), Market Prices + live Ask AI question
  await visitAndCheck('/farmer/pages/dashboard.html', "!!document.querySelector('#dashboard-assistant-btn') && !!document.querySelector('#stat-wallet-balance')");
  await visitAndCheck('/farmer/pages/wallet.html', "document.querySelector('#wallet-id-badge')?.textContent?.startsWith('WAL-FARMER-')");
  await visitAndCheck('/farmer/pages/scan-vegetable.html', "!!document.querySelector('#recognition-notice') && !document.querySelector('#recognition-notice').textContent.includes('undefined')");
  await visitAndCheck('/farmer/pages/market-prices.html?veg=tomato', "document.querySelector('#metric-current')?.textContent?.includes('₹')");

  await evalJs("document.querySelector('#ask-ai-fab').click()");
  await waitFor("!document.querySelector('#ask-ai-backdrop').hidden && document.querySelectorAll('.ask-ai-chip').length > 0");
  await evalJs("document.querySelector('.ask-ai-chip').click()");
  await waitFor("document.querySelector('#ask-ai-messages').textContent.includes('₹')");
  await evalJs("document.querySelector('#ask-ai-close-btn').click()");
  await waitFor("document.querySelector('#ask-ai-backdrop').hidden");

  // 4. Register demo buyer & verify Buyer Portal + Ask AI
  await evalJs(`(async () => {
    await fetch('/api/buyer/auth/aadhaar/validate', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ demoAadhaar: '000000000005' }) });
    const s = await (await fetch('/api/buyer/auth/otp/send', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ demoAadhaar: '000000000005', mobile: '0000000005' }) })).json();
    await fetch('/api/buyer/auth/otp/verify', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ challengeId: s.challengeId, otp: '654321' }) });
    await fetch('/api/buyer/auth/register', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ challengeId: s.challengeId, fullName: 'Arvind', state: 'Karnataka', district: 'Bengaluru', taluk: 'South', village: 'Jayanagar', preferredLanguage: 'en' }) });
  })()`);

  await visitAndCheck('/buyer/pages/dashboard.html', "!!document.querySelector('#ask-ai-fab') && !!document.querySelector('#stat-wallet-balance')");
  await visitAndCheck('/buyer/pages/wallet.html', "document.querySelector('#wallet-id-badge')?.textContent?.startsWith('WAL-BUYER-')");
  // Click preset ₹1,000, submit Add Demo Money, confirm modal, verify balance updates to ₹1,000
  await evalJs("document.querySelectorAll('#wallet-presets button')[1].click(); document.querySelector('#wallet-action-form button[type=\"submit\"]').click();");
  await waitFor("!document.querySelector('#wallet-confirm-modal').hidden");
  await evalJs("document.querySelector('#wallet-confirm-submit-btn').click()");
  await waitFor("document.querySelector('#wallet-available-balance').textContent.includes('1,000')");
  await visitAndCheck('/buyer/pages/market-analysis.html?veg=tomato', "document.querySelector('#metric-latest')?.textContent?.includes('₹')");
  await evalJs("document.querySelector('#ask-ai-fab').click()");
  await waitFor("!document.querySelector('#ask-ai-backdrop').hidden");
  await evalJs("document.querySelector('.ask-ai-chip').click()");
  await waitFor("document.querySelector('#ask-ai-messages').textContent.includes('₹')");
  await evalJs("document.querySelector('#ask-ai-close-btn').click()");

  assert.deepEqual(errors, [], `Browser errors detected: ${errors.join('; ')}`);
  console.log('HEADLESS_CHROME_E2E_OK pages=8 viewports=375px,1280px askAiVerified=true errors=0');
} finally {
  browser.kill();
  await once(browser, 'exit').catch(() => {});
  await new Promise((r) => server.close(r));
  await rm(tempDir, { recursive: true, force: true });
  await rm(profile, { recursive: true, force: true });
}
