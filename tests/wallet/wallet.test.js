import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../../backend/app.js';
import { DemoVerificationService } from '../../backend/ai/verification/demo-verification.service.js';
import { rupeesToPaise, paiseToRupees, computeBidTotalPaise } from '../../backend/wallet/services/money.js';
import { WalletService } from '../../backend/wallet/services/wallet.service.js';

const root = new URL('../../', import.meta.url);
let tempDir;
let paths;
let app;
let server;
let origin;
let prevDemoMode;

async function registerFarmer({ demoAadhaar, fullName, mobile, preferredLanguage = 'en' }) {
  const val = await fetch(`${origin}/api/farmer/auth/aadhaar/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar, method: 'otp' }),
  });
  assert.equal(val.status, 200);
  const { challengeId } = await val.json();
  assert.equal((await fetch(`${origin}/api/farmer/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, otp: '123456' }),
  })).status, 200);
  const reg = await fetch(`${origin}/api/farmer/auth/register`, {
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
  return {
    cookie: reg.headers.get('set-cookie').split(';')[0],
    farmer: (await reg.json()).farmer,
  };
}

async function registerBuyer({ demoAadhaar, fullName, mobile, preferredLanguage = 'en' }) {
  assert.equal((await fetch(`${origin}/api/buyer/auth/aadhaar/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar }),
  })).status, 200);
  const sendOtp = await fetch(`${origin}/api/buyer/auth/otp/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar, mobile }),
  });
  assert.equal(sendOtp.status, 200);
  const { challengeId } = await sendOtp.json();
  assert.equal((await fetch(`${origin}/api/buyer/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, otp: '654321' }),
  })).status, 200);
  const reg = await fetch(`${origin}/api/buyer/auth/register`, {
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
  return {
    cookie: reg.headers.get('set-cookie').split(';')[0],
    buyer: (await reg.json()).buyer,
  };
}

before(async () => {
  prevDemoMode = process.env.DEMO_MODE;
  process.env.DEMO_MODE = 'true';
  tempDir = await mkdtemp(join(tmpdir(), 'agri-wallet-test-'));

  const copy = async (rel, name) => {
    const dest = join(tempDir, name);
    await writeFile(dest, await readFile(new URL(rel, root)));
    return dest;
  };
  const empty = async (name) => {
    const dest = join(tempDir, name);
    await writeFile(dest, '[]\n');
    return dest;
  };

  paths = {
    farmerIdentitiesPath: await copy('./data/private/demo-identities.json', 'farmer-ids.json'),
    buyerIdentitiesPath: await copy('./data/private/buyer-demo-identities.json', 'buyer-ids.json'),
    vegetablesPath: await copy('./data/agriculture/vegetables.json', 'vegetables.json'),
    marketPricesPath: await copy('./data/agriculture/market-prices.json', 'market-prices.json'),
    weatherPath: await copy('./data/agriculture/weather.json', 'weather.json'),
    buyersPath: await copy('./data/buyer/buyers.json', 'buyers.json'),
    farmersPath: await empty('farmers.json'),
    buyerAccountsPath: await empty('buyer-accounts.json'),
    farmerSessionsPath: await empty('farmer-sessions.json'),
    buyerSessionsPath: await empty('buyer-sessions.json'),
    listingsPath: await empty('listings.json'),
    bidsPath: await empty('bids.json'),
    requestsPath: await empty('requests.json'),
    responsesPath: await empty('responses.json'),
    transactionsPath: await empty('transactions.json'),
    notificationsPath: await empty('notifications.json'),
  };

  app = createApp({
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

  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await rm(tempDir, { recursive: true, force: true });
  if (prevDemoMode === undefined) delete process.env.DEMO_MODE;
  else process.env.DEMO_MODE = prevDemoMode;
});

test('W1: Integer paise validation and idempotent registration/startup wallet initialization', async () => {
  assert.equal(rupeesToPaise(2080), 208000);
  assert.equal(rupeesToPaise('52.50'), 5250);
  assert.equal(paiseToRupees(208000), 2080);
  assert.equal(computeBidTotalPaise(40, 52), 208000);

  for (const bad of [-10, 0, 'abc', NaN, Infinity, '10.123']) {
    assert.throws(() => rupeesToPaise(bad), { status: 400 });
  }

  const f1 = await registerFarmer({ demoAadhaar: '000000000001', fullName: 'Ramesh', mobile: '0000000001' });
  const b1 = await registerBuyer({ demoAadhaar: '000000000005', fullName: 'Arvind', mobile: '0000000005' });

  const fWal = await (await fetch(`${origin}/api/farmer/wallet`, { headers: { Cookie: f1.cookie } })).json();
  const bWal = await (await fetch(`${origin}/api/buyer/wallet`, { headers: { Cookie: b1.cookie } })).json();
  assert.equal(fWal.wallet.balancePaise, 0);
  assert.equal(bWal.wallet.balancePaise, 0);
  assert.notEqual(fWal.wallet.walletId, bWal.wallet.walletId);

  // Repeated ensureAllRegisteredWallets is idempotent and excludes fictional fixture BUY001..BUY003
  const svc = app.locals.services.wallet;
  const second = await svc.ensureAllRegisteredWallets();
  assert.equal(second.initializedCount, 0);
  const allWallets = await svc.walletsStore.read();
  assert.equal(allWallets.some((w) => w.ownerId === 'BUY001'), false);

  // Recharge & withdrawal role/validation boundaries
  assert.equal((await fetch(`${origin}/api/buyer/wallet/recharge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f1.cookie },
    body: JSON.stringify({ amountRupees: 500 }),
  })).status, 401);

  assert.equal((await fetch(`${origin}/api/buyer/wallet/withdraw`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b1.cookie },
    body: JSON.stringify({ amountRupees: 100 }),
  })).status, 403);

  assert.equal((await fetch(`${origin}/api/buyer/wallet/recharge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b1.cookie },
    body: JSON.stringify({ amountRupees: -50 }),
  })).status, 400);

  assert.equal((await fetch(`${origin}/api/buyer/wallet/recharge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b1.cookie },
    body: JSON.stringify({ amountRupees: 500000 }),
  })).status, 400);
});

test('W3–W7 Mandatory Scenario A: Recharge -> Listing -> Reserve Bid -> Auto Settlement -> History -> Receipts -> Withdrawal', async () => {
  const f = await registerFarmer({ demoAadhaar: '000000000002', fullName: 'Sita', mobile: '0000000002' });
  const b = await registerBuyer({ demoAadhaar: '000000000006', fullName: 'Meera', mobile: '0000000006' });

  // Step 1: Buyer adds ₹10,000 + test idempotency & conflict
  const rch1 = await fetch(`${origin}/api/buyer/wallet/recharge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b.cookie },
    body: JSON.stringify({ amountRupees: 10000, clientRequestId: 'scen-a-rch' }),
  });
  assert.equal(rch1.status, 201);
  const rchDup = await fetch(`${origin}/api/buyer/wallet/recharge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b.cookie },
    body: JSON.stringify({ amountRupees: 10000, clientRequestId: 'scen-a-rch' }),
  });
  assert.equal(rchDup.status, 200);
  assert.equal((await rchDup.json()).wallet.balanceRupees, 10000);
  assert.equal((await fetch(`${origin}/api/buyer/wallet/recharge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b.cookie },
    body: JSON.stringify({ amountRupees: 500, clientRequestId: 'scen-a-rch' }),
  })).status, 409);

  // Step 2: Farmer publishes 100 kg tomato (₹35-70/kg)
  const lRes = await fetch(`${origin}/api/farmer/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f.cookie },
    body: JSON.stringify({
      vegetableId: 'tomato',
      availableQuantityKg: 100,
      qualityGrade: 'Grade A',
      minPricePerKg: 35,
      maxPricePerKg: 70,
      location: 'Kolar',
    }),
  });
  const { listing } = await lRes.json();

  // Step 3: Buyer bids 40 kg @ ₹52/kg = ₹2,080 -> reserved ₹2,080, available ₹7,920, total ₹10,000
  const bidRes = await fetch(`${origin}/api/buyer/bids`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b.cookie },
    body: JSON.stringify({
      listingId: listing.listingId,
      requestedQuantityKg: 40,
      offerPricePerKg: 52,
      clientRequestId: 'scen-a-bid',
    }),
  });
  assert.equal(bidRes.status, 201);
  const { bid } = await bidRes.json();
  assert.equal(bid.walletBacked, true);

  let bWal = await (await fetch(`${origin}/api/buyer/wallet`, { headers: { Cookie: b.cookie } })).json();
  assert.equal(bWal.wallet.balancePaise, 1000000);
  assert.equal(bWal.wallet.reservedPaise, 208000);
  assert.equal(bWal.wallet.availablePaise, 792000);

  let fWal = await (await fetch(`${origin}/api/farmer/wallet`, { headers: { Cookie: f.cookie } })).json();
  assert.equal(fWal.wallet.balancePaise, 0);

  // Step 4: Farmer accepts bid -> buyer total 7920, reserved 0; farmer 2080; stock 60
  const accRes = await fetch(`${origin}/api/farmer/bids/${bid.bidId}/accept`, {
    method: 'POST',
    headers: { Cookie: f.cookie },
  });
  assert.equal(accRes.status, 200);
  const accData = await accRes.json();
  assert.equal(accData.listing.availableQuantityKg, 60);
  assert.equal(accData.transaction.paymentMode, 'demo_wallet');
  assert.equal(accData.transaction.paymentStatus, 'demo_settled');

  bWal = await (await fetch(`${origin}/api/buyer/wallet`, { headers: { Cookie: b.cookie } })).json();
  fWal = await (await fetch(`${origin}/api/farmer/wallet`, { headers: { Cookie: f.cookie } })).json();
  assert.equal(bWal.wallet.balancePaise, 792000);
  assert.equal(bWal.wallet.reservedPaise, 0);
  assert.equal(bWal.wallet.availablePaise, 792000);
  assert.equal(fWal.wallet.balancePaise, 208000);

  // Step 5 & 6: History and downloadable receipts + cross-owner denial
  const fHist = await (await fetch(`${origin}/api/farmer/wallet/history`, { headers: { Cookie: f.cookie } })).json();
  const bHist = await (await fetch(`${origin}/api/buyer/wallet/history`, { headers: { Cookie: b.cookie } })).json();
  assert.ok(fHist.entries.some((e) => e.eventType === 'sale_credit' && e.relatedTransactionId === accData.transaction.transactionId));
  assert.ok(bHist.entries.some((e) => e.eventType === 'purchase_debit' && e.relatedTransactionId === accData.transaction.transactionId));

  const rcptId = accData.transaction.receiptId;
  const fRcptHtml = await fetch(`${origin}/api/farmer/wallet/receipts/${rcptId}?format=html&download=1`, { headers: { Cookie: f.cookie } });
  assert.equal(fRcptHtml.status, 200);
  const rcptBody = await fRcptHtml.text();
  assert.match(rcptBody, /DEMO PAYMENT RECEIPT — NO REAL MONEY TRANSFERRED — NOT A TAX INVOICE/);
  assert.match(rcptBody, /2080\.00/);

  // Step 7: Farmer withdraws ₹500 (invalid withdrawal > available rejected)
  assert.equal((await fetch(`${origin}/api/farmer/wallet/withdraw`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f.cookie },
    body: JSON.stringify({ amountRupees: 5000, clientRequestId: 'bad-wdr' }),
  })).status, 409);

  const wdrRes = await fetch(`${origin}/api/farmer/wallet/withdraw`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f.cookie },
    body: JSON.stringify({ amountRupees: 500, clientRequestId: 'scen-a-wdr' }),
  });
  assert.equal(wdrRes.status, 201);
  const wdrJson = await wdrRes.json();
  assert.equal(wdrJson.wallet.availablePaise, 158000);

  // Cross-owner receipt blocked
  assert.equal((await fetch(`${origin}/api/buyer/wallet/receipts/${wdrJson.receiptId}`, { headers: { Cookie: b.cookie } })).status, 403);
  assert.equal((await app.locals.services.wallet.checkConsistency()).ok, true);
});

test('W4–W6 Scenario B (Rejection Release), Scenario C (Insufficient Balance), and Listing Close Release', async () => {
  const f = await registerFarmer({ demoAadhaar: '000000000003', fullName: 'Kiran', mobile: '0000000003' });
  const b3 = await registerBuyer({ demoAadhaar: '000000000007', fullName: 'Vikram', mobile: '0000000007' });
  const b4 = await registerBuyer({ demoAadhaar: '000000000008', fullName: 'Deepa', mobile: '0000000008' });

  const { listing } = await (await fetch(`${origin}/api/farmer/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f.cookie },
    body: JSON.stringify({
      vegetableId: 'onion',
      availableQuantityKg: 200,
      qualityGrade: 'Grade A',
      minPricePerKg: 20,
      maxPricePerKg: 60,
      location: 'Hubballi',
    }),
  })).json();

  // Scenario C: Buyer has ₹1,000, tries ₹2,080 bid -> rejected with shortage breakdown
  assert.equal((await fetch(`${origin}/api/buyer/wallet/recharge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b4.cookie },
    body: JSON.stringify({ amountRupees: 1000, clientRequestId: 'scen-c-rch' }),
  })).status, 201);

  const failBid = await fetch(`${origin}/api/buyer/bids`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b4.cookie },
    body: JSON.stringify({ listingId: listing.listingId, requestedQuantityKg: 40, offerPricePerKg: 52 }),
  });
  assert.equal(failBid.status, 409);
  const failErr = await failBid.json();
  assert.equal(failErr.error, 'insufficient_wallet_balance');
  assert.equal(failErr.details.shortageRupees, 1080);

  // Scenario B: Buyer b3 adds ₹5,000, bids ₹2,000 -> reserved ₹2,000, available ₹3,000 -> farmer rejects -> released back to ₹5,000
  assert.equal((await fetch(`${origin}/api/buyer/wallet/recharge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b3.cookie },
    body: JSON.stringify({ amountRupees: 5000, clientRequestId: 'scen-b-rch' }),
  })).status, 201);

  const b3Bid = await (await fetch(`${origin}/api/buyer/bids`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b3.cookie },
    body: JSON.stringify({ listingId: listing.listingId, requestedQuantityKg: 50, offerPricePerKg: 40 }),
  })).json();

  let b3Wal = await (await fetch(`${origin}/api/buyer/wallet`, { headers: { Cookie: b3.cookie } })).json();
  assert.equal(b3Wal.wallet.reservedRupees, 2000);
  assert.equal(b3Wal.wallet.availableRupees, 3000);

  assert.equal((await fetch(`${origin}/api/farmer/bids/${b3Bid.bid.bidId}/reject`, {
    method: 'POST',
    headers: { Cookie: f.cookie },
  })).status, 200);

  b3Wal = await (await fetch(`${origin}/api/buyer/wallet`, { headers: { Cookie: b3.cookie } })).json();
  assert.equal(b3Wal.wallet.balanceRupees, 5000);
  assert.equal(b3Wal.wallet.reservedRupees, 0);
  assert.equal(b3Wal.wallet.availableRupees, 5000);

  // Listing closure also releases any open bids cleanly
  const openBid = await (await fetch(`${origin}/api/buyer/bids`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b3.cookie },
    body: JSON.stringify({ listingId: listing.listingId, requestedQuantityKg: 30, offerPricePerKg: 30 }),
  })).json();
  assert.equal((await fetch(`${origin}/api/farmer/listings/${listing.listingId}/close`, {
    method: 'POST',
    headers: { Cookie: f.cookie },
  })).status, 200);

  b3Wal = await (await fetch(`${origin}/api/buyer/wallet`, { headers: { Cookie: b3.cookie } })).json();
  assert.equal(b3Wal.wallet.reservedRupees, 0);
  assert.equal(b3Wal.wallet.availableRupees, 5000);
  assert.equal(openBid.bid.walletBacked, true);
});

test('W8 & W9 Concurrency double-spend protection, AI wallet read-only context, and journal crash recovery', async () => {
  // Reconcile state before concurrency check
  assert.equal((await app.locals.services.wallet.checkConsistency()).ok, true);

  // Use farmer4 & buyer1 (already registered in W1) for ₹10,000 double-spend race
  const f4 = await registerFarmer({ demoAadhaar: '000000000004', fullName: 'Manjunath', mobile: '0000000004' });
  const { listing } = await (await fetch(`${origin}/api/farmer/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: f4.cookie },
    body: JSON.stringify({
      vegetableId: 'potato',
      availableQuantityKg: 500,
      qualityGrade: 'Grade A',
      minPricePerKg: 20,
      maxPricePerKg: 80,
      location: 'Hassan',
    }),
  })).json();

  // Re-login buyer BUY004 (b1 from first test) and ensure ₹10,000 available
  const loginSend = await (await fetch(`${origin}/api/buyer/auth/login/otp/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile: '0000000005' }),
  })).json();
  const loginRes = await fetch(`${origin}/api/buyer/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId: loginSend.challengeId, otp: '112233' }),
  });
  const b1Cookie = loginRes.headers.get('set-cookie').split(';')[0];

  assert.equal((await fetch(`${origin}/api/buyer/wallet/recharge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b1Cookie },
    body: JSON.stringify({ amountRupees: 10000, clientRequestId: 'conc-rch-10k' }),
  })).status, 201);

  // Two concurrent ₹7,000 bids: at most ONE succeeds!
  const [race1, race2] = await Promise.all([
    fetch(`${origin}/api/buyer/bids`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: b1Cookie },
      body: JSON.stringify({ listingId: listing.listingId, requestedQuantityKg: 140, offerPricePerKg: 50, clientRequestId: 'race-a' }),
    }),
    fetch(`${origin}/api/buyer/bids`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: b1Cookie },
      body: JSON.stringify({ listingId: listing.listingId, requestedQuantityKg: 140, offerPricePerKg: 50, clientRequestId: 'race-b' }),
    }),
  ]);
  assert.deepEqual([race1.status, race2.status].sort((a, b) => a - b), [201, 409]);

  const b1Wal = await (await fetch(`${origin}/api/buyer/wallet`, { headers: { Cookie: b1Cookie } })).json();
  assert.equal(b1Wal.wallet.reservedRupees, 7000);
  assert.equal(b1Wal.wallet.availableRupees, 3000);

  // Concurrent duplicate bid acceptance -> 200 and 409, single settlement
  const winningBid = await (race1.status === 201 ? race1.json() : race2.json());
  const [acc1, acc2] = await Promise.all([
    fetch(`${origin}/api/farmer/bids/${winningBid.bid.bidId}/accept`, { method: 'POST', headers: { Cookie: f4.cookie } }),
    fetch(`${origin}/api/farmer/bids/${winningBid.bid.bidId}/accept`, { method: 'POST', headers: { Cookie: f4.cookie } }),
  ]);
  assert.deepEqual([acc1.status, acc2.status].sort((a, b) => a - b), [200, 409]);

  const f4Wal = await (await fetch(`${origin}/api/farmer/wallet`, { headers: { Cookie: f4.cookie } })).json();
  assert.equal(f4Wal.wallet.balanceRupees, 7000);

  // AI deterministic wallet Q&A (read-only, kn/en/hi)
  const aiBal = await fetch(`${origin}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: b1Cookie },
    body: JSON.stringify({
      question: 'What is my wallet balance and available money?',
      language: 'en',
      context: { portal: 'buyer', page: 'wallet' },
    }),
  });
  assert.equal(aiBal.status, 200);
  const aiJson = await aiBal.json();
  assert.equal(aiJson.source, 'local-data');
  assert.match(aiJson.answer, /3000/);

  // Simulated journal recovery test on WalletService stores
  const recDir = await mkdtemp(join(tmpdir(), 'agri-wal-rec-'));
  try {
    const svc = new WalletService({
      walletsPath: join(recDir, 'wallets.json'),
      ledgerPath: join(recDir, 'ledger.json'),
      reservationsPath: join(recDir, 'reservations.json'),
      withdrawalsPath: join(recDir, 'withdrawals.json'),
    });
    await svc.rechargeDemoMoney('BUY004', { amountRupees: 2500, clientRequestId: 'rec-op-1' });
    // Simulate crashed mid-write state + pending recovery journal
    const cleanWallets = await svc.walletsStore.read();
    const cleanLedger = await svc.ledgerStore.read();
    await writeFile(svc.walletsStore.filePath, JSON.stringify([{ ...cleanWallets[0], balancePaise: 999999 }]), 'utf8');
    await writeFile(svc.coordinated.journalPath, JSON.stringify({
      status: 'pending',
      snapshots: {
        wallets: cleanWallets,
        walletLedger: cleanLedger,
        walletReservations: [],
        walletWithdrawals: [],
      },
    }), 'utf8');
    assert.equal(await svc.coordinated.recover(), true);
    const recoveredWallets = await svc.walletsStore.read();
    assert.equal(recoveredWallets[0].balancePaise, 250000);
    assert.equal((await svc.checkConsistency()).ok, true);
  } finally {
    await rm(recDir, { recursive: true, force: true });
  }
});
