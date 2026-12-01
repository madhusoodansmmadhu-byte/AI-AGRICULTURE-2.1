import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import { app as mainApp } from '../../backend/app.js';
import { FarmerStorageService, validateIdentityDataset } from '../../backend/farmer/services/farmer-storage.service.js';
import { DemoVerificationService } from '../../backend/ai/verification/demo-verification.service.js';
import { SessionService, SESSION_COOKIE_NAME } from '../../backend/shared/services/session.service.js';
import { createFarmerAuthRouter } from '../../backend/farmer/routes/auth.routes.js';
import { VoiceEngine } from '../../public/ai-assistant/voice/voice-engine.js';

const root = new URL('../../', import.meta.url);
let tempDir;
let mainServer;
let mainOrigin;
let testServer;
let testOrigin;
let prevDemoMode;

before(async () => {
  prevDemoMode = process.env.DEMO_MODE;
  process.env.DEMO_MODE = 'true';
  tempDir = await mkdtemp(join(tmpdir(), 'agri-stage5-test-'));

  const identities = JSON.parse(await readFile(new URL('data/private/demo-identities.json', root), 'utf8'));
  const identitiesPath = join(tempDir, 'demo-identities.json');
  const farmersPath = join(tempDir, 'farmers.json');
  const sessionsPath = join(tempDir, 'sessions.json');
  await writeFile(identitiesPath, JSON.stringify(identities), 'utf8');

  const storage = new FarmerStorageService({ identitiesPath, farmersPath });
  const verification = new DemoVerificationService({ ttlMs: 60_000, cooldownMs: 0 });
  const sessions = new SessionService({ sessionsPath });

  const isolatedApp = express();
  isolatedApp.use(express.json());
  isolatedApp.use('/api/farmer/auth', createFarmerAuthRouter({ storage, verification, sessions }));

  testServer = await new Promise((resolve) => {
    const s = isolatedApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  testOrigin = 'http://127.0.0.1:' + testServer.address().port;

  mainServer = await new Promise((resolve) => {
    const s = mainApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  mainOrigin = 'http://127.0.0.1:' + mainServer.address().port;
});

after(async () => {
  process.env.DEMO_MODE = prevDemoMode;
  await new Promise((resolve) => testServer.close(resolve));
  await new Promise((resolve) => mainServer.close(resolve));
  await rm(tempDir, { recursive: true, force: true });
});

test('supplied 4-person fictional dataset is valid and preserves leading zeroes', async () => {
  const storage = new FarmerStorageService();
  const records = await storage.loadIdentities();
  assert.equal(records.length, 4);
  assert.equal(records[0].farmerId, 'F001');
  assert.equal(records[0].demoAadhaar, '000000000001');
  assert.equal(records[0].demoMobile, '0000000001');
  assert.equal(records[0].referencePhoto, 'F001.jpg');
  assert.throws(() => validateIdentityDataset([records[0]]), /invalid_identity_dataset|4 records/);
});

test('camera verification method: Aadhaar -> Face -> Register -> Session -> Logout', async () => {
  // Invalid Aadhaar rejected
  const bad = await fetch(testOrigin + '/api/farmer/auth/aadhaar/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar: '999999999999', method: 'camera' }),
  });
  assert.equal(bad.status, 404);

  // Valid Aadhaar F001
  const valid = await fetch(testOrigin + '/api/farmer/auth/aadhaar/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar: '000000000001', method: 'camera' }),
  });
  assert.equal(valid.status, 200);
  const { challengeId, method } = await valid.json();
  assert.equal(method, 'camera');
  assert.ok(challengeId);

  // Registering before face verification fails
  const earlyReg = await fetch(testOrigin + '/api/farmer/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      challengeId,
      fullName: 'Ramesh',
      mobile: '0000000001',
      state: 'Karnataka',
      district: 'Shivamogga',
      taluk: 'Sagara',
      village: 'Holehonnur',
    }),
  });
  assert.equal(earlyReg.status, 403);

  // Face verification fails if multiple faces or no face
  const multiFace = await fetch(testOrigin + '/api/farmer/auth/face/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, faceDetected: true, faceCount: 2 }),
  });
  assert.equal(multiFace.status, 400);

  // Face verification succeeds for single visible face
  const faceOk = await fetch(testOrigin + '/api/farmer/auth/face/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, faceDetected: true, faceCount: 1 }),
  });
  assert.equal(faceOk.status, 200);
  const faceData = await faceOk.json();
  assert.equal(faceData.simulatedCameraVerified, true);

  // Invalid form field preserves challenge
  const badForm = await fetch(testOrigin + '/api/farmer/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      challengeId,
      fullName: 'Ramesh',
      mobile: '0000000001',
      state: 'Karnataka',
      district: '',
      taluk: 'Sagara',
      village: 'Holehonnur',
    }),
  });
  assert.equal(badForm.status, 400);

  // Valid registration succeeds and sets HttpOnly session cookie
  const reg = await fetch(testOrigin + '/api/farmer/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      challengeId,
      fullName: 'Ramesh Gowda',
      mobile: '0000000001',
      state: 'Karnataka',
      district: 'Shivamogga',
      taluk: 'Sagara',
      village: 'Holehonnur',
      preferredLanguage: 'kn',
    }),
  });
  assert.equal(reg.status, 201);
  const cookieHeader = reg.headers.get('set-cookie');
  assert.match(cookieHeader, new RegExp(`${SESSION_COOKIE_NAME}=[^;]+`));
  assert.match(cookieHeader, /HttpOnly/i);
  const cookie = cookieHeader.split(';')[0];

  const { farmer } = await reg.json();
  assert.equal(farmer.farmerId, 'F001');
  assert.equal(farmer.simulatedCameraVerified, true);
  assert.equal(farmer.simulatedOtpVerified, false);

  // Duplicate Aadhaar registration prevented
  const dup = await fetch(testOrigin + '/api/farmer/auth/aadhaar/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar: '000000000001', method: 'otp' }),
  });
  assert.equal(dup.status, 409);

  // Session restores farmer via /me
  const me = await fetch(testOrigin + '/api/farmer/auth/me', { headers: { Cookie: cookie } });
  assert.equal(me.status, 200);
  const meData = await me.json();
  assert.equal(meData.farmer.farmerId, 'F001');

  // Simulated server restart (new router reading same JSON files) still restores farmer
  const restartedApp = express();
  restartedApp.use(express.json());
  restartedApp.use('/api/farmer/auth', createFarmerAuthRouter({
    storage: new FarmerStorageService({
      identitiesPath: join(tempDir, 'demo-identities.json'),
      farmersPath: join(tempDir, 'farmers.json'),
    }),
    sessions: new SessionService({ sessionsPath: join(tempDir, 'sessions.json') }),
  }));
  const restartedServer = await new Promise((resolve) => {
    const s = restartedApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  const restartedOrigin = 'http://127.0.0.1:' + restartedServer.address().port;
  const meAfterRestart = await fetch(restartedOrigin + '/api/farmer/auth/me', { headers: { Cookie: cookie } });
  assert.equal(meAfterRestart.status, 200);
  await new Promise((resolve) => restartedServer.close(resolve));

  // Logout revokes session
  const out = await fetch(testOrigin + '/api/farmer/auth/logout', { method: 'POST', headers: { Cookie: cookie } });
  assert.equal(out.status, 200);
  const meAfterLogout = await fetch(testOrigin + '/api/farmer/auth/me', { headers: { Cookie: cookie } });
  assert.equal(meAfterLogout.status, 401);

  // Existing Farmer Login restores account
  const login = await fetch(testOrigin + '/api/farmer/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar: '000000000001' }),
  });
  assert.equal(login.status, 200);
});

test('OTP verification method: any 6-digit code accepted, invalid rejected, DEMO_MODE enforced', async () => {
  const valid = await fetch(testOrigin + '/api/farmer/auth/aadhaar/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar: '000000000002', method: 'otp' }),
  });
  assert.equal(valid.status, 200);
  const { challengeId, maskedMobile } = await valid.json();
  assert.equal(maskedMobile, '******0002');

  // Invalid OTP formats rejected
  for (const badOtp of ['123', 'ABCDEF', '']) {
    const res = await fetch(testOrigin + '/api/farmer/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId, otp: badOtp }),
    });
    assert.equal(res.status, 400);
  }

  // Wrong method endpoint rejected
  const wrongMethod = await fetch(testOrigin + '/api/farmer/auth/face/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, faceDetected: true, faceCount: 1 }),
  });
  assert.equal(wrongMethod.status, 400);

  // Valid 6-digit demo code with leading zeroes accepted
  const otpOk = await fetch(testOrigin + '/api/farmer/auth/otp/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, otp: '000000' }),
  });
  assert.equal(otpOk.status, 200);
  const otpData = await otpOk.json();
  assert.equal(otpData.simulatedOtpVerified, true);

  // Register F002
  const reg = await fetch(testOrigin + '/api/farmer/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      challengeId,
      fullName: 'Suresh Patil',
      mobile: '0000000002',
      state: 'Karnataka',
      district: 'Belagavi',
      taluk: 'Gokak',
      village: 'Mudalagi',
      preferredLanguage: 'en',
    }),
  });
  assert.equal(reg.status, 201);
  const { farmer } = await reg.json();
  assert.equal(farmer.farmerId, 'F002');
  assert.equal(farmer.simulatedOtpVerified, true);
  assert.equal(farmer.simulatedCameraVerified, false);

  // DEMO_MODE=false disables demo endpoints
  process.env.DEMO_MODE = 'false';
  const disabled = await fetch(testOrigin + '/api/farmer/auth/aadhaar/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demoAadhaar: '000000000003', method: 'otp' }),
  });
  assert.equal(disabled.status, 403);
  process.env.DEMO_MODE = 'true';
});

test('strict voice routing: Kannada uses Sarvam only; English and Hindi use Web Speech only', async () => {
  // Backend /api/voice/synthesize rejects en and hi
  for (const lang of ['en', 'hi']) {
    const res = await fetch(mainOrigin + '/api/voice/synthesize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'guidance.portals', language: lang }),
    });
    assert.equal(res.status, 400);
  }

  // Frontend VoiceEngine strict routing
  const calls = [];
  const mockBrowser = { play: async (inst) => { calls.push('browser:' + inst.language); return 'ended'; } };
  const mockSarvam = { play: async (inst) => { calls.push('sarvam:' + inst.language); return 'ended'; } };
  const mockFallback = async () => 'unavailable';
  const engine = new VoiceEngine(mockBrowser, mockFallback, mockSarvam);

  await engine.play({ key: 'guidance.farmer', language: 'kn', text: 'ಸ್ವಾಗತ' }, 1);
  await engine.play({ key: 'guidance.farmer', language: 'en', text: 'Welcome' }, 1);
  await engine.play({ key: 'guidance.farmer', language: 'hi', text: 'स्वागत' }, 1);
  assert.deepEqual(calls, ['sarvam:kn', 'browser:en', 'browser:hi']);
});

test('Stage 5 Farmer HTML pages, CSP blob policy, localization parity and private file protection', async () => {
  const health = await fetch(mainOrigin + '/api/health');
  assert.equal(health.status, 200);
  assert.match(health.headers.get('content-security-policy'), /media-src 'self' blob:/);

  const farmerPages = [
    '/farmer/',
    '/farmer/pages/register.html',
    '/farmer/pages/login.html',
    '/farmer/pages/aadhaar-verification.html',
    '/farmer/pages/face-verification.html',
    '/farmer/pages/otp-verification.html',
    '/farmer/pages/registration-details.html',
    '/farmer/pages/registration-success.html',
    '/farmer/pages/dashboard.html',
  ];

  // Check localization parity
  const commonDict = JSON.parse(await readFile(new URL('public/locales/common/en.json', root), 'utf8'));
  const farmerDicts = {};
  for (const code of ['kn', 'en', 'hi']) {
    const res = await fetch(mainOrigin + `/locales/farmer/${code}.json`);
    assert.equal(res.status, 200);
    farmerDicts[code] = await res.json();
  }
  assert.deepEqual(Object.keys(farmerDicts.kn).sort(), Object.keys(farmerDicts.en).sort());
  assert.deepEqual(Object.keys(farmerDicts.hi).sort(), Object.keys(farmerDicts.en).sort());

  for (const page of farmerPages) {
    const res = await fetch(mainOrigin + page);
    assert.equal(res.status, 200, page);
    const html = await res.text();
    assert.match(html, /data-portal="farmer"/, page);
    assert.match(html, /\/design-system\/css\/design-system\.css/, page);
    assert.match(html, /\/ai-assistant\/assistant\.js/, page);
    for (const match of html.matchAll(/data-i18n="([^"]+)"/g)) {
      assert.ok(farmerDicts.en[match[1]] || commonDict[match[1]], `Missing i18n key ${match[1]} on ${page}`);
    }
  }

  // Private Stage 5 files return 404
  for (const privatePath of [
    '/data/private/demo-identities.json',
    '/data/private/sessions.json',
    '/data/private/face-dataset/F001.jpg',
    '/data/farmer/farmers.json',
  ]) {
    assert.equal((await fetch(mainOrigin + privatePath)).status, 404, privatePath);
  }
});
