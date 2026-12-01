import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../../backend/app.js';
import { DemoVerificationService } from '../../backend/ai/verification/demo-verification.service.js';
import { CoordinatedStoreGroup, JsonStore } from '../../backend/shared/services/json-store.service.js';
import { VoiceService } from '../../backend/ai/voice/voice.service.js';
import { instruction, pageInstruction } from '../../public/ai-assistant/voice/guidance-engine.js';
import { loadDictionary, useLanguage } from '../../public/ai-assistant/voice/language-manager.js';

const root = new URL('../../', import.meta.url);
let tempDir;
let server;
let origin;
let mainServer;
let mainOrigin;
let prevDemoMode;
let paths;

function createAppWithIsolatedPaths() {
  return createApp({
    storageOptions: { identitiesPath: paths.farmerIdentitiesPath, farmersPath: paths.farmersPath },
    buyerStorageOptions: { identitiesPath: paths.buyerIdentitiesPath, buyersPath: paths.buyerAccountsPath },
    sessionOptions: { sessionsPath: paths.farmerSessionsPath },
    buyerSessionOptions: { sessionsPath: paths.buyerSessionsPath },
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
}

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

async function registerDemoBuyer(baseOrigin, { demoAadhaar, mobile, fullName, preferredLanguage = 'en', otp = '123456' }) {
  const val = await fetch(`${baseOrigin}/api/buyer/auth/aadhaar/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar }),
  });
  assert.equal(val.status, 200);

  const sendOtp = await fetch(`${baseOrigin}/api/buyer/auth/otp/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar, mobile }),
  });
  assert.equal(sendOtp.status, 200);
  const { challengeId } = await sendOtp.json();

  const verifyOtp = await fetch(`${baseOrigin}/api/buyer/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, otp }),
  });
  assert.equal(verifyOtp.status, 200);

  const reg = await fetch(`${baseOrigin}/api/buyer/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      challengeId,
      fullName,
      state: 'Karnataka',
      district: 'Shivamogga',
      taluk: 'Shivamogga',
      village: 'Vinoba Nagar',
      preferredLanguage,
    }),
  });
  assert.equal(reg.status, 201);
  const cookie = reg.headers.get('set-cookie').split(';')[0];
  const { buyer } = await reg.json();
  return { cookie, buyer };
}

before(async () => {
  prevDemoMode = process.env.DEMO_MODE;
  process.env.DEMO_MODE = 'true';
  tempDir = await mkdtemp(join(tmpdir(), 'agri-buyer-portal-test-'));

  const [
    farmerIdentities,
    buyerIdentities,
    vegetables,
    marketPrices,
    weather,
    buyers,
    requests,
  ] = await Promise.all([
    readFile(new URL('data/private/demo-identities.json', root), 'utf8'),
    readFile(new URL('data/private/buyer-demo-identities.json', root), 'utf8'),
    readFile(new URL('data/agriculture/vegetables.json', root), 'utf8'),
    readFile(new URL('data/agriculture/market-prices.json', root), 'utf8'),
    readFile(new URL('data/agriculture/weather.json', root), 'utf8'),
    readFile(new URL('data/buyer/buyers.json', root), 'utf8'),
    readFile(new URL('data/marketplace/purchase-requests.json', root), 'utf8'),
  ]);

  paths = {
    farmerIdentitiesPath: join(tempDir, 'demo-identities.json'),
    buyerIdentitiesPath: join(tempDir, 'buyer-demo-identities.json'),
    farmersPath: join(tempDir, 'farmers.json'),
    buyerAccountsPath: join(tempDir, 'buyer-accounts.json'),
    farmerSessionsPath: join(tempDir, 'sessions.json'),
    buyerSessionsPath: join(tempDir, 'buyer-sessions.json'),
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
    writeFile(paths.farmerIdentitiesPath, farmerIdentities, 'utf8'),
    writeFile(paths.buyerIdentitiesPath, buyerIdentities, 'utf8'),
    writeFile(paths.farmersPath, '[]', 'utf8'),
    writeFile(paths.buyerAccountsPath, '[]', 'utf8'),
    writeFile(paths.farmerSessionsPath, '[]', 'utf8'),
    writeFile(paths.buyerSessionsPath, '[]', 'utf8'),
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

  const isolatedApp = createAppWithIsolatedPaths();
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
  await Promise.all([
    new Promise((resolve) => server.close(resolve)),
    new Promise((resolve) => mainServer.close(resolve)),
  ]);
  await rm(tempDir, { recursive: true, force: true });
  if (prevDemoMode === undefined) delete process.env.DEMO_MODE;
  else process.env.DEMO_MODE = prevDemoMode;
});

test('B1: buyer demo identities, linked mobile check, simulated OTP, login, session isolation, and duplicate prevention', async () => {
  const identities = JSON.parse(await readFile(paths.buyerIdentitiesPath, 'utf8'));
  const existingBuyers = JSON.parse(await readFile(paths.buyersPath, 'utf8'));
  assert.equal(identities.length, 4);
  const existingIds = new Set(existingBuyers.map((b) => b.buyerId));
  for (const id of identities) {
    assert.equal(existingIds.has(id.buyerId), false, `Conflict with ${id.buyerId}`);
    assert.match(id.demoAadhaar, /^0{11}\d$/);
    assert.match(id.demoMobile, /^0{9}\d$/);
  }

  // Unauthenticated dashboard rejected
  assert.equal((await fetch(`${origin}/api/buyer/dashboard`)).status, 401);

  // Wrong linked mobile rejected
  const valRes = await fetch(`${origin}/api/buyer/auth/aadhaar/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar: '000000000005' }),
  });
  assert.equal(valRes.status, 200);

  const badMobile = await fetch(`${origin}/api/buyer/auth/otp/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar: '000000000005', mobile: '9999999999' }),
  });
  assert.equal(badMobile.status, 400);
  assert.equal((await badMobile.json()).error, 'mobile_mismatch');

  // Correct linked mobile -> OTP challenge
  const goodMobile = await fetch(`${origin}/api/buyer/auth/otp/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar: '000000000005', mobile: '0000000005' }),
  });
  assert.equal(goodMobile.status, 200);
  const { challengeId } = await goodMobile.json();

  // Invalid OTP formats rejected; valid 6-digit accepted
  for (const bad of ['123', 'ABCDEF', '']) {
    const r = await fetch(`${origin}/api/buyer/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId, otp: bad }),
    });
    assert.equal(r.status, 400);
  }
  const okOtp = await fetch(`${origin}/api/buyer/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, otp: '000000' }),
  });
  assert.equal(okOtp.status, 200);

  // Cannot use a registration challenge on login endpoint
  const misuseLogin = await fetch(`${origin}/api/buyer/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, otp: '000000' }),
  });
  assert.equal(misuseLogin.status, 403);

  // Complete registration for BUY004
  const regRes = await fetch(`${origin}/api/buyer/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      challengeId,
      fullName: 'Ananya Traders',
      state: 'Karnataka',
      district: 'Shivamogga',
      taluk: 'Shivamogga',
      village: 'Gandhi Nagar',
      preferredLanguage: 'kn',
    }),
  });
  assert.equal(regRes.status, 201);
  const buyerCookie = regRes.headers.get('set-cookie').split(';')[0];
  assert.match(buyerCookie, /^agri_buyer_session=/);
  const { buyer } = await regRes.json();
  assert.equal(buyer.buyerId, 'BUY004');
  assert.equal(buyer.demoAadhaar, undefined);
  assert.equal(buyer.maskedDemoAadhaar, 'XXXX-XXXX-0005');

  // Duplicate Aadhaar validation blocked
  const dupVal = await fetch(`${origin}/api/buyer/auth/aadhaar/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar: '000000000005' }),
  });
  assert.equal(dupVal.status, 409);

  // Unregistered mobile login rejected
  const unregLogin = await fetch(`${origin}/api/buyer/auth/login/otp/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: '0000000008' }),
  });
  assert.equal(unregLogin.status, 404);

  // Register a farmer and verify cross-role cookie isolation
  const farmer = await registerDemoFarmer(origin, {
    demoAadhaar: '000000000001',
    fullName: 'Raju Gowda',
    mobile: '0000000001',
  });
  assert.equal((await fetch(`${origin}/api/buyer/dashboard`, { headers: { Cookie: farmer.cookie } })).status, 401);
  assert.equal((await fetch(`${origin}/api/farmer/dashboard`, { headers: { Cookie: buyerCookie } })).status, 401);

  // Logout buyer only revokes buyer session; farmer remains active
  await fetch(`${origin}/api/buyer/auth/logout`, { method: 'POST', headers: { Cookie: buyerCookie } });
  assert.equal((await fetch(`${origin}/api/buyer/auth/me`, { headers: { Cookie: buyerCookie } })).status, 401);
  assert.equal((await fetch(`${origin}/api/farmer/auth/me`, { headers: { Cookie: farmer.cookie } })).status, 200);

  // Re-login buyer via registered mobile + simulated OTP
  const loginSend = await fetch(`${origin}/api/buyer/auth/login/otp/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: '0000000005' }),
  });
  assert.equal(loginSend.status, 200);
  const { challengeId: loginChallenge } = await loginSend.json();
  const loginRes = await fetch(`${origin}/api/buyer/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId: loginChallenge, otp: '987654' }),
  });
  assert.equal(loginRes.status, 200);
  const reloginCookie = loginRes.headers.get('set-cookie').split(';')[0];

  // Zero-state dashboard for newly registered buyer
  const dash = await (await fetch(`${origin}/api/buyer/dashboard`, { headers: { Cookie: reloginCookie } })).json();
  assert.equal(dash.buyer.buyerId, 'BUY004');
  assert.equal(dash.stats.pendingBidsCount, 0);
  assert.equal(dash.stats.acceptedBidsCount, 0);
  assert.equal(dash.stats.totalAcceptedPurchaseValue, 0);
  assert.equal(dash.stats.activeRequirementsCount, 0);
  assert.equal(dash.stats.unreadNotificationsCount, 0);
});

test('B3–B6: End-to-End Scenarios A & B, concurrency, rejection, garlic compatibility, profile, requirements, and restart persistence', async () => {
  const f1 = await registerDemoFarmer(origin, {
    demoAadhaar: '000000000002',
    fullName: 'Kiran Patil',
    mobile: '0000000002',
  });
  const b2 = await registerDemoBuyer(origin, {
    demoAadhaar: '000000000006',
    mobile: '0000000006',
    fullName: 'Meera Produce Co',
  });
  const b3 = await registerDemoBuyer(origin, {
    demoAadhaar: '000000000007',
    mobile: '0000000007',
    fullName: 'Vikram Foods',
  });

  // Market analysis enhanced metrics check (daily, weekly, monthly, periodStats, stale flag)
  const marketRes = await fetch(`${origin}/api/agriculture/market-prices/tomato`);
  assert.equal(marketRes.status, 200);
  const tomatoMarket = await marketRes.json();
  assert.equal(tomatoMarket.recordCount, 35);
  assert.ok(typeof tomatoMarket.previousPricePerKg === 'number');
  assert.ok(typeof tomatoMarket.dailyChangePct === 'number');
  assert.ok(typeof tomatoMarket.weeklyChangePct === 'number');
  assert.ok(typeof tomatoMarket.monthlyChangePct === 'number');
  assert.ok(['increasing', 'decreasing', 'stable'].includes(tomatoMarket.trendDirection));
  assert.equal(tomatoMarket.dataFreshness.isHistoricalDemo, true);
  assert.equal(tomatoMarket.series.day.length, 2);

  // Farmer publishes Scenario A listing: 100 kg Tomato, Grade A, Rs 35-70/kg + a Garlic listing
  const createTomato = await fetch(`${origin}/api/farmer/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f1.cookie },
    body: JSON.stringify({
      vegetableId: 'tomato',
      availableQuantityKg: 100,
      qualityGrade: 'Grade A',
      minPricePerKg: 35,
      maxPricePerKg: 70,
      location: 'Shivamogga, Karnataka',
    }),
  });
  assert.equal(createTomato.status, 201);
  const { listing: tomatoListing } = await createTomato.json();

  const createGarlic = await fetch(`${origin}/api/farmer/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f1.cookie },
    body: JSON.stringify({
      vegetableId: 'garlic',
      availableQuantityKg: 50,
      qualityGrade: 'Grade B',
      minPricePerKg: 80,
      maxPricePerKg: 120,
      location: 'Davanagere, Karnataka',
    }),
  });
  assert.equal(createGarlic.status, 201);

  // Buyer discovers both listings, Garlic filter works, details hides private farmer fields
  const garlicSearch = await (await fetch(`${origin}/api/buyer/listings?vegetableId=garlic`, {
    headers: { Cookie: b2.cookie },
  })).json();
  assert.equal(garlicSearch.listings.length, 1);
  assert.equal(garlicSearch.listings[0].farmer.demoAadhaar, undefined);
  assert.equal(garlicSearch.listings[0].farmer.mobile, undefined);

  const detailsRes = await (await fetch(`${origin}/api/buyer/listings/${tomatoListing.listingId}`, {
    headers: { Cookie: b2.cookie },
  })).json();
  assert.equal(detailsRes.listing.listingId, tomatoListing.listingId);
  assert.ok(detailsRes.marketReference.latestPricePerKg > 0);

  // Invalid bids rejected
  const badPrice = await fetch(`${origin}/api/buyer/bids`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b2.cookie },
    body: JSON.stringify({ listingId: tomatoListing.listingId, requestedQuantityKg: 10, offerPricePerKg: 95 }),
  });
  assert.equal(badPrice.status, 409);

  const badQty = await fetch(`${origin}/api/buyer/bids`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b2.cookie },
    body: JSON.stringify({ listingId: tomatoListing.listingId, requestedQuantityKg: 150, offerPricePerKg: 50 }),
  });
  assert.equal(badQty.status, 409);

  // Fund b2 & b3 demo wallets for wallet-backed bidding
  assert.equal((await fetch(`${origin}/api/buyer/wallet/recharge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b2.cookie },
    body: JSON.stringify({ amountRupees: 10000, clientRequestId: 'test-b2-rch' }),
  })).status, 201);
  assert.equal((await fetch(`${origin}/api/buyer/wallet/recharge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b3.cookie },
    body: JSON.stringify({ amountRupees: 10000, clientRequestId: 'test-b3-rch' }),
  })).status, 201);

  // Scenario A: Buyer submits 40 kg @ Rs 52/kg with clientRequestId (duplicate retry idempotency)
  const reqId = 'idem-bid-001';
  const bid1Res = await fetch(`${origin}/api/buyer/bids`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b2.cookie },
    body: JSON.stringify({
      listingId: tomatoListing.listingId,
      requestedQuantityKg: 40,
      offerPricePerKg: 52,
      clientRequestId: reqId,
    }),
  });
  assert.equal(bid1Res.status, 201);
  const { bid: bid1 } = await bid1Res.json();
  assert.equal(bid1.totalOfferValue, 2080);
  assert.equal(bid1.status, 'pending');

  const retryRes = await fetch(`${origin}/api/buyer/bids`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b2.cookie },
    body: JSON.stringify({
      listingId: tomatoListing.listingId,
      requestedQuantityKg: 40,
      offerPricePerKg: 52,
      clientRequestId: reqId,
    }),
  });
  assert.equal(retryRes.status, 201);
  assert.equal((await retryRes.json()).bid.bidId, bid1.bidId);

  // Farmer sees bid with registered buyer display name
  const farmerBids = await (await fetch(`${origin}/api/farmer/bids`, { headers: { Cookie: f1.cookie } })).json();
  const receivedBid1 = farmerBids.bids.find((b) => b.bidId === bid1.bidId);
  assert.equal(receivedBid1.buyer.businessName, 'Meera Produce Co');

  // Farmer accepts bid1
  const acceptRes = await fetch(`${origin}/api/farmer/bids/${bid1.bidId}/accept`, {
    method: 'POST',
    headers: { Cookie: f1.cookie },
  });
  assert.equal(acceptRes.status, 200);
  const acceptedData = await acceptRes.json();
  assert.equal(acceptedData.listing.availableQuantityKg, 60);
  assert.equal(acceptedData.transaction.totalAmount, 2080);

  // Repeated acceptance rejected, no duplicate transaction
  const repeatAccept = await fetch(`${origin}/api/farmer/bids/${bid1.bidId}/accept`, {
    method: 'POST',
    headers: { Cookie: f1.cookie },
  });
  assert.equal(repeatAccept.status, 409);

  // Buyer sees accepted bid & shared transaction
  const buyerBids = await (await fetch(`${origin}/api/buyer/bids`, { headers: { Cookie: b2.cookie } })).json();
  assert.equal(buyerBids.bids.find((b) => b.bidId === bid1.bidId).status, 'accepted');

  const buyerTxns = await (await fetch(`${origin}/api/buyer/transactions`, { headers: { Cookie: b2.cookie } })).json();
  const farmerTxns = await (await fetch(`${origin}/api/farmer/transactions`, { headers: { Cookie: f1.cookie } })).json();
  assert.equal(buyerTxns.transactions.length, 1);
  assert.equal(buyerTxns.transactions[0].transactionId, farmerTxns.transactions[0].transactionId);
  assert.equal(buyerTxns.transactions[0].totalAmount, 2080);

  // Rejection preserves stock and creates no sale
  const rejBidRes = await (await fetch(`${origin}/api/buyer/bids`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b2.cookie },
    body: JSON.stringify({ listingId: tomatoListing.listingId, requestedQuantityKg: 10, offerPricePerKg: 40 }),
  })).json();
  await fetch(`${origin}/api/farmer/bids/${rejBidRes.bid.bidId}/reject`, {
    method: 'POST',
    headers: { Cookie: f1.cookie },
  });
  const afterRejectDetails = await (await fetch(`${origin}/api/buyer/listings/${tomatoListing.listingId}`, {
    headers: { Cookie: b2.cookie },
  })).json();
  assert.equal(afterRejectDetails.listing.availableQuantityKg, 60);
  assert.equal((await (await fetch(`${origin}/api/buyer/transactions`, { headers: { Cookie: b2.cookie } })).json()).transactions.length, 1);

  // Concurrency test: two 40 kg bids on remaining 60 kg -> only one can succeed
  const c1 = await (await fetch(`${origin}/api/buyer/bids`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b2.cookie },
    body: JSON.stringify({ listingId: tomatoListing.listingId, requestedQuantityKg: 40, offerPricePerKg: 55 }),
  })).json();
  const c2 = await (await fetch(`${origin}/api/buyer/bids`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b3.cookie },
    body: JSON.stringify({ listingId: tomatoListing.listingId, requestedQuantityKg: 40, offerPricePerKg: 58 }),
  })).json();

  const [r1, r2] = await Promise.all([
    fetch(`${origin}/api/farmer/bids/${c1.bid.bidId}/accept`, { method: 'POST', headers: { Cookie: f1.cookie } }),
    fetch(`${origin}/api/farmer/bids/${c2.bid.bidId}/accept`, { method: 'POST', headers: { Cookie: f1.cookie } }),
  ]);
  assert.deepEqual([r1.status, r2.status].sort((a, b) => a - b), [200, 409]);

  // Buyer b3 cannot see b2's bids or transactions
  const b3Txns = await (await fetch(`${origin}/api/buyer/transactions`, { headers: { Cookie: b3.cookie } })).json();
  assert.ok(b3Txns.transactions.every((t) => t.buyerId === b3.buyer.buyerId));

  // Scenario B: Buyer publishes requirement -> Farmer sees & responds -> Buyer views response -> edits & closes requirement
  const reqCreate = await fetch(`${origin}/api/buyer/requirements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b2.cookie },
    body: JSON.stringify({
      vegetableId: 'tomato',
      requiredQuantityKg: 20,
      minExpectedPrice: 40,
      maxExpectedPrice: 60,
      location: 'Shivamogga, Karnataka',
      preferredQualityGrade: 'Grade A',
      note: 'Need fresh tomatoes',
    }),
  });
  assert.equal(reqCreate.status, 201);
  const { requirement: myReq } = await reqCreate.json();

  const farmerReqs = await (await fetch(`${origin}/api/farmer/buyer-requirements`, { headers: { Cookie: f1.cookie } })).json();
  assert.ok(farmerReqs.requirements.some((r) => r.requirementId === myReq.requirementId && r.buyer.businessName === 'Meera Produce Co'));

  const respRes = await fetch(`${origin}/api/farmer/buyer-requirements/${myReq.requirementId}/respond`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f1.cookie },
    body: JSON.stringify({
      listingId: tomatoListing.listingId,
      offeredQuantityKg: 20,
      offeredPricePerKg: 50,
      message: 'Ready for pickup',
    }),
  });
  assert.equal(respRes.status, 201);

  // Stock unchanged by response alone
  const afterRespDetails = await (await fetch(`${origin}/api/buyer/listings/${tomatoListing.listingId}`, {
    headers: { Cookie: b2.cookie },
  })).json();
  assert.equal(afterRespDetails.listing.availableQuantityKg, 20);

  // Buyer sees response + notification; cross-account edit/close rejected (403)
  const b2ReqDetail = await (await fetch(`${origin}/api/buyer/requirements/${myReq.requirementId}`, {
    headers: { Cookie: b2.cookie },
  })).json();
  assert.equal(b2ReqDetail.requirement.responses.length, 1);
  assert.equal(b2ReqDetail.requirement.responses[0].stillCompatible, true);

  const b3ForbiddenClose = await fetch(`${origin}/api/buyer/requirements/${myReq.requirementId}/close`, {
    method: 'POST',
    headers: { Cookie: b3.cookie },
  });
  assert.equal(b3ForbiddenClose.status, 403);

  // Close requirement preserves response history
  const closeReq = await fetch(`${origin}/api/buyer/requirements/${myReq.requirementId}/close`, {
    method: 'POST',
    headers: { Cookie: b2.cookie },
  });
  assert.equal(closeReq.status, 200);
  const responsesAfterClose = await (await fetch(`${origin}/api/buyer/requirements/${myReq.requirementId}/responses`, {
    headers: { Cookie: b2.cookie },
  })).json();
  assert.equal(responsesAfterClose.responses.length, 1);

  // Profile update keeps immutable fields and updates marketplace display
  const profPatch = await fetch(`${origin}/api/buyer/profile`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: b2.cookie },
    body: JSON.stringify({
      fullName: 'Meera Fresh Mart',
      mobile: '9999999999', // must be ignored/preserved
      buyerId: 'BUY999',
      preferredLanguage: 'hi',
    }),
  });
  assert.equal(profPatch.status, 200);
  const { buyer: updatedBuyer } = await profPatch.json();
  assert.equal(updatedBuyer.fullName, 'Meera Fresh Mart');
  assert.equal(updatedBuyer.buyerId, 'BUY005');
  assert.equal(updatedBuyer.mobile, '0000000006');

  // Notifications isolation & mark-read
  const b2Notifs = await (await fetch(`${origin}/api/buyer/notifications`, { headers: { Cookie: b2.cookie } })).json();
  assert.ok(b2Notifs.notifications.length > 0);
  const firstNotifId = b2Notifs.notifications[0].notificationId;
  const crossNotif = await fetch(`${origin}/api/buyer/notifications/${firstNotifId}/read`, {
    method: 'PATCH',
    headers: { Cookie: b3.cookie },
  });
  assert.equal(crossNotif.status, 403);

  // Restart persistence simulation
  const restartedApp = createAppWithIsolatedPaths();
  const restartedServer = await new Promise((resolve) => {
    const s = restartedApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  const restartedOrigin = 'http://127.0.0.1:' + restartedServer.address().port;
  try {
    const meAfterRestart = await fetch(`${restartedOrigin}/api/buyer/auth/me`, { headers: { Cookie: b2.cookie } });
    assert.equal(meAfterRestart.status, 200);
    assert.equal((await meAfterRestart.json()).buyer.fullName, 'Meera Fresh Mart');
  } finally {
    await new Promise((resolve) => restartedServer.close(resolve));
  }
});

test('Storage coordination recovery journal restores snapshots if interrupted before commit completion', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'agri-journal-test-'));
  try {
    const aPath = join(dir, 'a.json');
    const bPath = join(dir, 'b.json');
    const jPath = join(dir, '.coord-recovery-journal.json');
    await writeFile(aPath, '[{"id":1}]', 'utf8');
    await writeFile(bPath, '[{"id":2}]', 'utf8');
    // Simulate interrupted commit where store A was partially changed and journal remained pending
    await writeFile(aPath, '[{"id":999}]', 'utf8');
    await writeFile(jPath, JSON.stringify({
      version: 1,
      status: 'pending',
      snapshots: { a: [{ id: 1 }], b: [{ id: 2 }] },
    }), 'utf8');

    const group = new CoordinatedStoreGroup({
      a: new JsonStore(aPath, { defaultValue: [] }),
      b: new JsonStore(bPath, { defaultValue: [] }),
    }, { journalPath: jPath });

    const recovered = await group.recover();
    assert.equal(recovered, true);
    assert.deepEqual(JSON.parse(await readFile(aPath, 'utf8')), [{ id: 1 }]);
    assert.deepEqual(JSON.parse(await readFile(bPath, 'utf8')), [{ id: 2 }]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('B7: All 20 Buyer HTML pages, CSP, 3-language parity, and strict voice routing', async (t) => {
  const pages = [
    '/buyer/',
    '/buyer/pages/register.html',
    '/buyer/pages/aadhaar-verification.html',
    '/buyer/pages/mobile-verification.html',
    '/buyer/pages/otp-verification.html',
    '/buyer/pages/registration-details.html',
    '/buyer/pages/registration-success.html',
    '/buyer/pages/login.html',
    '/buyer/pages/dashboard.html',
    '/buyer/pages/browse-vegetables.html',
    '/buyer/pages/vegetable-details.html',
    '/buyer/pages/market-analysis.html',
    '/buyer/pages/place-bid.html',
    '/buyer/pages/my-bids.html',
    '/buyer/pages/purchase-history.html',
    '/buyer/pages/wallet.html',
    '/buyer/pages/my-requirements.html',
    '/buyer/pages/create-requirement.html',
    '/buyer/pages/profile.html',
    '/buyer/pages/notifications.html',
  ];

  const commonDict = JSON.parse(await readFile(new URL('public/locales/common/en.json', root), 'utf8'));
  const buyerDicts = {};
  for (const code of ['kn', 'en', 'hi']) {
    const res = await fetch(`${mainOrigin}/locales/buyer/${code}.json`);
    assert.equal(res.status, 200);
    buyerDicts[code] = await res.json();
  }
  assert.deepEqual(Object.keys(buyerDicts.kn).sort(), Object.keys(buyerDicts.en).sort());
  assert.deepEqual(Object.keys(buyerDicts.hi).sort(), Object.keys(buyerDicts.en).sort());

  // Template parameter parity across kn, en, hi
  for (const key of Object.keys(buyerDicts.en)) {
    const enParams = (buyerDicts.en[key].match(/\{\w+\}/g) ?? []).sort();
    const knParams = (buyerDicts.kn[key].match(/\{\w+\}/g) ?? []).sort();
    const hiParams = (buyerDicts.hi[key].match(/\{\w+\}/g) ?? []).sort();
    assert.deepEqual(knParams, enParams, `Param mismatch in kn for ${key}`);
    assert.deepEqual(hiParams, enParams, `Param mismatch in hi for ${key}`);
  }

  for (const page of pages) {
    const res = await fetch(`${mainOrigin}${page}`);
    assert.equal(res.status, 200, page);
    const html = await res.text();
    assert.match(html, /data-portal="buyer"/, page);
    assert.match(html, /\/design-system\/css\/design-system\.css/, page);
    assert.match(html, /\/ai-assistant\/assistant\.js/, page);
    assert.equal(/\sstyle="/i.test(html), false, `Inline style attribute violates CSP on ${page}`);
    for (const match of html.matchAll(/data-(?:i18n|title-key)="([^"]+)"/g)) {
      assert.ok(buyerDicts.en[match[1]] || commonDict[match[1]], `Missing i18n key ${match[1]} on ${page}`);
    }
  }

  // Guidance engine page introductions & voice synthesis allowlist
  assert.equal(pageInstruction({ portal: 'buyer', page: 'dashboard' }), 'guidance.buyer_dashboard');
  assert.equal(pageInstruction({ portal: 'buyer', page: 'my-requirements' }), 'guidance.buyer_requirements');

  t.after(() => { delete globalThis.document; });
  globalThis.document = { documentElement: {} };
  const originalFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (path, init) => (
    String(path).startsWith('http') ? originalFetch(path, init) : originalFetch(mainOrigin + path, init)
  ));
  await useLanguage('kn', { namespace: 'buyer' });
  await loadDictionary('kn', 'buyer');
  const guide = instruction('guidance.buyer_place_bid');
  assert.equal(guide.language, 'kn');
  assert.ok(guide.text.length > 0);

  // VoiceService resolves buyer-specific Kannada key and rejects en/hi for Sarvam
  const voiceSvc = new VoiceService();
  const resolvedKn = await voiceSvc.resolveInstruction('guidance.buyer_dashboard', 'kn');
  assert.ok(resolvedKn.length > 0);
  await assert.rejects(() => voiceSvc.synthesize('guidance.buyer_dashboard', 'en'), (err) => err.code === 'invalid_language');
  await assert.rejects(() => voiceSvc.synthesize('guidance.buyer_dashboard', 'hi'), (err) => err.code === 'invalid_language');

  const enHttp = await originalFetch(`${mainOrigin}/api/voice/synthesize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: 'guidance.buyer_dashboard', language: 'en' }),
  });
  assert.equal(enHttp.status, 400);
});
