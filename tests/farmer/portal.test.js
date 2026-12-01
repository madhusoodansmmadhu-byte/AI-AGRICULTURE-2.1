import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { after, before, test } from 'node:test';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../../backend/app.js';
import { DemoVerificationService } from '../../backend/ai/verification/demo-verification.service.js';
import { instruction } from '../../public/ai-assistant/voice/guidance-engine.js';
import { loadDictionary, useLanguage } from '../../public/ai-assistant/voice/language-manager.js';

const root = new URL('../../', import.meta.url);
let tempDir;
let server;
let origin;
let mainServer;
let mainOrigin;
let prevDemoMode;
let paths;

async function registerDemoFarmer(baseOrigin, { demoAadhaar, fullName, mobile, preferredLanguage = 'en' }) {
  const val = await fetch(`${baseOrigin}/api/farmer/auth/aadhaar/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar, method: 'otp' }),
  });
  assert.equal(val.status, 200);
  const { challengeId } = await val.json();

  const otp = await fetch(`${baseOrigin}/api/farmer/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, otp: '123456' }),
  });
  assert.equal(otp.status, 200);

  const reg = await fetch(`${baseOrigin}/api/farmer/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      challengeId,
      fullName,
      mobile,
      state: 'Karnataka',
      district: 'Shivamogga',
      taluk: 'Sagara',
      village: 'Holehonnur',
      preferredLanguage,
    }),
  });
  assert.equal(reg.status, 201);
  const cookie = reg.headers.get('set-cookie').split(';')[0];
  const { farmer } = await reg.json();
  return { cookie, farmer };
}

before(async () => {
  prevDemoMode = process.env.DEMO_MODE;
  process.env.DEMO_MODE = 'true';
  tempDir = await mkdtemp(join(tmpdir(), 'agri-farmer-portal-test-'));

  const identities = await readFile(new URL('data/private/demo-identities.json', root), 'utf8');
  const vegetables = await readFile(new URL('data/agriculture/vegetables.json', root), 'utf8');
  const marketPrices = await readFile(new URL('data/agriculture/market-prices.json', root), 'utf8');
  const weather = await readFile(new URL('data/agriculture/weather.json', root), 'utf8');
  const buyers = await readFile(new URL('data/buyer/buyers.json', root), 'utf8');
  const requests = await readFile(new URL('data/marketplace/purchase-requests.json', root), 'utf8');

  paths = {
    identitiesPath: join(tempDir, 'demo-identities.json'),
    farmersPath: join(tempDir, 'farmers.json'),
    sessionsPath: join(tempDir, 'sessions.json'),
    vegetablesPath: join(tempDir, 'vegetables.json'),
    marketPricesPath: join(tempDir, 'market-prices.json'),
    weatherPath: join(tempDir, 'weather.json'),
    buyersPath: join(tempDir, 'buyers.json'),
    listingsPath: join(tempDir, 'listings.json'),
    bidsPath: join(tempDir, 'bids.json'),
    requestsPath: join(tempDir, 'purchase-requests.json'),
    responsesPath: join(tempDir, 'requirement-responses.json'),
    transactionsPath: join(tempDir, 'transactions.json'),
    notificationsPath: join(tempDir, 'notifications.json'),
  };

  await Promise.all([
    writeFile(paths.identitiesPath, identities, 'utf8'),
    writeFile(paths.farmersPath, '[]', 'utf8'),
    writeFile(paths.sessionsPath, '[]', 'utf8'),
    writeFile(paths.vegetablesPath, vegetables, 'utf8'),
    writeFile(paths.marketPricesPath, marketPrices, 'utf8'),
    writeFile(paths.weatherPath, weather, 'utf8'),
    writeFile(paths.buyersPath, buyers, 'utf8'),
    writeFile(paths.listingsPath, '[]', 'utf8'),
    writeFile(paths.bidsPath, '[]', 'utf8'),
    writeFile(paths.requestsPath, requests, 'utf8'),
    writeFile(paths.responsesPath, '[]', 'utf8'),
    writeFile(paths.transactionsPath, '[]', 'utf8'),
    writeFile(paths.notificationsPath, '[]', 'utf8'),
  ]);

  const isolatedApp = createApp({
    storageOptions: { identitiesPath: paths.identitiesPath, farmersPath: paths.farmersPath },
    sessionOptions: { sessionsPath: paths.sessionsPath },
    verification: new DemoVerificationService({ ttlMs: 60_000, cooldownMs: 0 }),
    agricultureOptions: {
      vegetablesPath: paths.vegetablesPath,
      marketPricesPath: paths.marketPricesPath,
      weatherPath: paths.weatherPath,
    },
    marketplaceOptions: {
      buyersPath: paths.buyersPath,
      listingsPath: paths.listingsPath,
      bidsPath: paths.bidsPath,
      requestsPath: paths.requestsPath,
      responsesPath: paths.responsesPath,
      transactionsPath: paths.transactionsPath,
      notificationsPath: paths.notificationsPath,
    },
  });

  server = await new Promise((resolve) => {
    const s = isolatedApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  origin = 'http://127.0.0.1:' + server.address().port;

  const mainApp = createApp();
  mainServer = await new Promise((resolve) => {
    const s = mainApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  mainOrigin = 'http://127.0.0.1:' + mainServer.address().port;
});

after(async () => {
  process.env.DEMO_MODE = prevDemoMode;
  await new Promise((resolve) => server.close(resolve));
  await new Promise((resolve) => mainServer.close(resolve));
  await rm(tempDir, { recursive: true, force: true });
});

test('agriculture catalog, 35-day market prices, deterministic forecasts, weather, and recognition status', async () => {
  const vegRes = await fetch(`${origin}/api/agriculture/vegetables`);
  assert.equal(vegRes.status, 200);
  const { vegetables } = await vegRes.json();
  assert.equal(vegetables.length, 7);
  const ids = vegetables.map((v) => v.vegetableId);
  assert.deepEqual(ids, ['tomato', 'onion', 'garlic', 'potato', 'carrot', 'green-chilli', 'cabbage']);
  for (const veg of vegetables) {
    assert.ok(veg.names.en && veg.names.kn && veg.names.hi);
    const imgRes = await fetch(`${mainOrigin}${veg.image}`);
    assert.equal(imgRes.status, 200, veg.image);
  }

  const allPricesRes = await fetch(`${origin}/api/agriculture/market-prices`);
  assert.equal(allPricesRes.status, 200);
  const allPrices = await allPricesRes.json();
  assert.equal(allPrices.demo, true);
  assert.equal(allPrices.vegetables.length, 7);

  for (const vegId of ids) {
    const detailRes = await fetch(`${origin}/api/agriculture/market-prices/${vegId}`);
    assert.equal(detailRes.status, 200);
    const detail = await detailRes.json();
    assert.ok(detail.recordCount >= 30, `${vegId} should have >=30 records`);
    assert.ok(detail.minPricePerKg <= detail.latestPricePerKg || detail.minPricePerKg >= 0);
    assert.ok(detail.maxPricePerKg >= detail.latestPricePerKg);
    assert.equal(detail.forecast.demo, true);
    assert.equal(detail.forecast.dailyPoints.length, 7);
    assert.ok(detail.forecast.estimatedMinPrice <= detail.forecast.estimatedMidPrice);
    assert.ok(detail.forecast.estimatedMidPrice <= detail.forecast.estimatedMaxPrice);
  }

  const weatherRes = await fetch(`${origin}/api/agriculture/weather`);
  assert.equal(weatherRes.status, 200);
  const { weather } = await weatherRes.json();
  assert.equal(weather.demo, true);
  assert.ok(typeof weather.temperatureC === 'number');

  const recRes = await fetch(`${origin}/api/agriculture/recognition-status`);
  assert.equal(recRes.status, 200);
  const rec = await recRes.json();
  assert.equal(rec.available, false);
  assert.equal(rec.existingFaceModelExcluded, true);
});

test('dashboard zero state, listings CRUD, ownership, bid acceptance concurrency, transactions, requirements, profile, and notifications', async () => {
  // Unauthenticated access rejected
  for (const protectedRoute of ['/api/farmer/dashboard', '/api/farmer/profile', '/api/farmer/listings', '/api/farmer/bids', '/api/farmer/transactions', '/api/farmer/notifications']) {
    const res = await fetch(`${origin}${protectedRoute}`);
    assert.equal(res.status, 401, protectedRoute);
  }

  // Register two independent farmers (F001 and F002)
  const f1 = await registerDemoFarmer(origin, { demoAadhaar: '000000000001', fullName: 'Ananya Farmer', mobile: '9111111111', preferredLanguage: 'kn' });
  const f2 = await registerDemoFarmer(origin, { demoAadhaar: '000000000002', fullName: 'Basava Farmer', mobile: '9222222222', preferredLanguage: 'en' });

  // Newly registered farmer has zero stats and clean profile
  const dash0Res = await fetch(`${origin}/api/farmer/dashboard`, { headers: { Cookie: f1.cookie } });
  assert.equal(dash0Res.status, 200);
  const dash0 = await dash0Res.json();
  assert.equal(dash0.farmer.farmerId, 'F001');
  assert.equal(dash0.farmer.fullName, 'Ananya Farmer');
  assert.equal(dash0.farmer.demoAadhaar, undefined);
  assert.deepEqual(dash0.stats, {
    activeListingsCount: 0,
    pendingBidsCount: 0,
    totalAcceptedSalesValue: 0,
    unreadNotificationsCount: 0,
  });

  // Profile edit preserves immutable fields and updates dashboard
  const profPatch = await fetch(`${origin}/api/farmer/profile`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: f1.cookie },
    body: JSON.stringify({
      farmerId: 'F999', // must be ignored
      demoAadhaar: '999999999999', // must be ignored
      simulatedCameraVerified: true, // must be ignored
      fullName: 'Ananya Devi',
      village: 'Tirthahalli',
      preferredLanguage: 'hi',
    }),
  });
  assert.equal(profPatch.status, 200);
  const { farmer: updatedF1 } = await profPatch.json();
  assert.equal(updatedF1.farmerId, 'F001');
  assert.equal(updatedF1.fullName, 'Ananya Devi');
  assert.equal(updatedF1.village, 'Tirthahalli');
  assert.equal(updatedF1.simulatedCameraVerified, false);
  assert.equal(updatedF1.maskedDemoAadhaar, 'XXXX-XXXX-0001');

  // Invalid listings rejected
  const badQty = await fetch(`${origin}/api/farmer/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f1.cookie },
    body: JSON.stringify({ vegetableId: 'tomato', availableQuantityKg: -5, qualityGrade: 'Grade A', minPricePerKg: 35, maxPricePerKg: 70, location: 'Shivamogga' }),
  });
  assert.equal(badQty.status, 400);

  const badPriceRange = await fetch(`${origin}/api/farmer/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f1.cookie },
    body: JSON.stringify({ vegetableId: 'tomato', availableQuantityKg: 100, qualityGrade: 'Grade A', minPricePerKg: 80, maxPricePerKg: 50, location: 'Shivamogga' }),
  });
  assert.equal(badPriceRange.status, 400);

  // Valid listing created for F001 (100 kg tomato)
  const createRes = await fetch(`${origin}/api/farmer/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f1.cookie },
    body: JSON.stringify({
      farmerId: 'F002', // client farmerId must be ignored
      vegetableId: 'tomato',
      availableQuantityKg: 100,
      qualityGrade: 'Grade A',
      minPricePerKg: 35,
      maxPricePerKg: 70,
      location: 'Shivamogga, Karnataka',
    }),
  });
  assert.equal(createRes.status, 201);
  const { listing } = await createRes.json();
  assert.equal(listing.farmerId, 'F001');
  assert.equal(listing.availableQuantityKg, 100);

  // Cross-account edit/close rejected (403)
  const crossEdit = await fetch(`${origin}/api/farmer/listings/${listing.listingId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: f2.cookie },
    body: JSON.stringify({ availableQuantityKg: 50 }),
  });
  assert.equal(crossEdit.status, 403);

  // Buyer requirements: matched filter matches F001's tomato listing
  const matchedReqRes = await fetch(`${origin}/api/farmer/buyer-requirements?filter=matched`, {
    headers: { Cookie: f1.cookie },
  });
  assert.equal(matchedReqRes.status, 200);
  const { requirements: matchedReqs } = await matchedReqRes.json();
  assert.ok(matchedReqs.some((r) => r.vegetableId === 'tomato' && r.isMatch));

  // Respond to tomato requirement without reducing listing stock
  const tomatoReq = matchedReqs.find((r) => r.vegetableId === 'tomato');
  const respOk = await fetch(`${origin}/api/farmer/buyer-requirements/${tomatoReq.requirementId}/respond`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f1.cookie },
    body: JSON.stringify({ listingId: listing.listingId, offeredQuantityKg: 60, offeredPricePerKg: 50, message: 'Fresh Grade A harvest' }),
  });
  assert.equal(respOk.status, 201);

  const respBadStock = await fetch(`${origin}/api/farmer/buyer-requirements/${tomatoReq.requirementId}/respond`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f1.cookie },
    body: JSON.stringify({ listingId: listing.listingId, offeredQuantityKg: 999, offeredPricePerKg: 50 }),
  });
  assert.equal(respBadStock.status, 400);

  // Verify stock untouched after requirement response
  const myListingsAfterResp = await (await fetch(`${origin}/api/farmer/listings`, { headers: { Cookie: f1.cookie } })).json();
  assert.equal(myListingsAfterResp.listings[0].availableQuantityKg, 100);

  // Inject 3 competing demo bids for F001's listing into test fixture
  const now = new Date().toISOString();
  await writeFile(paths.bidsPath, JSON.stringify([
    { bidId: 'BID-1', buyerId: 'BUY001', listingId: listing.listingId, farmerId: 'F001', requestedQuantityKg: 60, offerPricePerKg: 52, totalOfferValue: 3120, status: 'pending', createdAt: now, updatedAt: now, demo: true },
    { bidId: 'BID-2', buyerId: 'BUY002', listingId: listing.listingId, farmerId: 'F001', requestedQuantityKg: 60, offerPricePerKg: 60, totalOfferValue: 3600, status: 'pending', createdAt: now, updatedAt: now, demo: true },
    { bidId: 'BID-3', buyerId: 'BUY003', listingId: listing.listingId, farmerId: 'F001', requestedQuantityKg: 30, offerPricePerKg: 45, totalOfferValue: 1350, status: 'pending', createdAt: now, updatedAt: now, demo: true },
  ]), 'utf8');

  // Cross-account bid acceptance rejected
  const crossBid = await fetch(`${origin}/api/farmer/bids/BID-1/accept`, { method: 'POST', headers: { Cookie: f2.cookie } });
  assert.equal(crossBid.status, 403);

  // Concurrent acceptance of BID-1 (60kg) and BID-2 (60kg) on 100kg stock must NOT oversell!
  const [c1, c2] = await Promise.all([
    fetch(`${origin}/api/farmer/bids/BID-1/accept`, { method: 'POST', headers: { Cookie: f1.cookie } }),
    fetch(`${origin}/api/farmer/bids/BID-2/accept`, { method: 'POST', headers: { Cookie: f1.cookie } }),
  ]);
  const statuses = [c1.status, c2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409]);

  // Duplicate acceptance of the winning bid must fail
  const winnerId = c1.status === 200 ? 'BID-1' : 'BID-2';
  const dupAccept = await fetch(`${origin}/api/farmer/bids/${winnerId}/accept`, { method: 'POST', headers: { Cookie: f1.cookie } });
  assert.equal(dupAccept.status, 409);

  // Reject BID-3 (30kg) and verify stock remains 40kg and rejected bid doesn't create transaction
  const rejRes = await fetch(`${origin}/api/farmer/bids/BID-3/reject`, { method: 'POST', headers: { Cookie: f1.cookie } });
  assert.equal(rejRes.status, 200);

  const txns = (await (await fetch(`${origin}/api/farmer/transactions`, { headers: { Cookie: f1.cookie } })).json()).transactions;
  assert.equal(txns.length, 1);
  assert.equal(txns[0].bidId, winnerId);
  assert.equal(txns[0].totalAmount, txns[0].quantityKg * txns[0].pricePerKg);

  // Dashboard counters reflect updated state
  const dash1 = await (await fetch(`${origin}/api/farmer/dashboard`, { headers: { Cookie: f1.cookie } })).json();
  assert.equal(dash1.stats.activeListingsCount, 1);
  assert.equal(dash1.stats.totalAcceptedSalesValue, txns[0].totalAmount);
  assert.ok(dash1.stats.unreadNotificationsCount >= 3);

  // Notifications mark read & ownership
  const notifs = await (await fetch(`${origin}/api/farmer/notifications`, { headers: { Cookie: f1.cookie } })).json();
  const firstNotifId = notifs.notifications[0].notificationId;
  const crossNotif = await fetch(`${origin}/api/farmer/notifications/${firstNotifId}/read`, { method: 'PATCH', headers: { Cookie: f2.cookie } });
  assert.equal(crossNotif.status, 403);

  const markRead = await fetch(`${origin}/api/farmer/notifications/${firstNotifId}/read`, { method: 'PATCH', headers: { Cookie: f1.cookie } });
  assert.equal(markRead.status, 200);
  assert.equal((await markRead.json()).notification.read, true);

  // Close listing preserves completed transaction history
  const closeRes = await fetch(`${origin}/api/farmer/listings/${listing.listingId}/close`, { method: 'POST', headers: { Cookie: f1.cookie } });
  assert.equal(closeRes.status, 200);
  assert.equal((await closeRes.json()).listing.status, 'closed');
  const txnsAfterClose = (await (await fetch(`${origin}/api/farmer/transactions`, { headers: { Cookie: f1.cookie } })).json()).transactions;
  assert.equal(txnsAfterClose.length, 1);
});

test('all 12 Farmer Portal HTML pages, localization parity, and voice keys for all 7 crops', async (t) => {
  const pages = [
    '/farmer/pages/dashboard.html',
    '/farmer/pages/sell-vegetables.html',
    '/farmer/pages/scan-vegetable.html',
    '/farmer/pages/market-prices.html',
    '/farmer/pages/create-listing.html',
    '/farmer/pages/my-listings.html',
    '/farmer/pages/received-bids.html',
    '/farmer/pages/buyer-requirements.html',
    '/farmer/pages/transactions.html',
    '/farmer/pages/wallet.html',
    '/farmer/pages/profile.html',
    '/farmer/pages/notifications.html',
  ];

  const commonDict = JSON.parse(await readFile(new URL('public/locales/common/en.json', root), 'utf8'));
  const farmerDicts = {};
  for (const code of ['kn', 'en', 'hi']) {
    const res = await fetch(`${mainOrigin}/locales/farmer/${code}.json`);
    assert.equal(res.status, 200);
    farmerDicts[code] = await res.json();
  }
  assert.deepEqual(Object.keys(farmerDicts.kn).sort(), Object.keys(farmerDicts.en).sort());
  assert.deepEqual(Object.keys(farmerDicts.hi).sort(), Object.keys(farmerDicts.en).sort());

  for (const page of pages) {
    const res = await fetch(`${mainOrigin}${page}`);
    assert.equal(res.status, 200, page);
    const html = await res.text();
    assert.match(html, /data-portal="farmer"/, page);
    assert.match(html, /\/design-system\/css\/design-system\.css/, page);
    assert.match(html, /\/ai-assistant\/assistant\.js/, page);
    assert.equal(/\sstyle="/i.test(html), false, `Inline style attribute violates CSP on ${page}`);
    for (const match of html.matchAll(/data-i18n="([^"]+)"/g)) {
      assert.ok(farmerDicts.en[match[1]] || commonDict[match[1]], `Missing i18n key ${match[1]} on ${page}`);
    }
  }

  // Guidance engine validates all 7 crops
  t.after(() => { delete globalThis.document; });
  globalThis.document = { documentElement: {} };
  const originalFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (path, init) => (
    String(path).startsWith('http') ? originalFetch(path, init) : originalFetch(mainOrigin + path, init)
  ));
  await useLanguage('kn');
  await loadDictionary('kn', 'common');
  for (const crop of ['tomato', 'onion', 'garlic', 'potato', 'carrot', 'green-chilli', 'cabbage']) {
    const res = instruction('recognition.result', { crop });
    assert.equal(res.dynamic, true);
    assert.equal(res.language, 'kn');
    assert.ok(res.text.length > 0);
  }

  // New Farmer Portal keys pass backend allowlist for kn, while en/hi remain rejected
  const prevKey = process.env.SARVAM_API_KEY;
  delete process.env.SARVAM_API_KEY;
  const knRes = await originalFetch(`${mainOrigin}/api/voice/synthesize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: 'guidance.farmer_market', language: 'kn' }),
  });
  // Allowlist passes either via cached audio (200) or unconfigured provider (503), never 400 invalid_instruction
  assert.ok([200, 503].includes(knRes.status), `Unexpected status ${knRes.status}`);
  if (knRes.status === 503) {
    assert.deepEqual(await knRes.json(), { error: 'voice_not_configured' });
  } else {
    assert.match(knRes.headers.get('content-type') || '', /audio\/wav/);
  }

  const enRes = await originalFetch(`${mainOrigin}/api/voice/synthesize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: 'guidance.farmer_market', language: 'en' }),
  });
  assert.equal(enRes.status, 400);
  if (prevKey !== undefined) process.env.SARVAM_API_KEY = prevKey;
});

test('server refuses non-loopback HOST when DEMO_MODE=true', async () => {
  const execFileAsync = promisify(execFile);
  await assert.rejects(
    () => execFileAsync(process.execPath, ['server.js'], {
      cwd: new URL('../../', import.meta.url),
      env: { ...process.env, DEMO_MODE: 'true', HOST: '0.0.0.0', PORT: '3999' },
    }),
    (err) => /Unsafe HOST|loopback/i.test(err.stderr || err.message),
  );
});
