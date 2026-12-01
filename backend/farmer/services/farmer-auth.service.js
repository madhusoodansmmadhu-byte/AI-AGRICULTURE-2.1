import { maskMobile } from '../../ai/verification/demo-verification.service.js';

function makeError(status, code, message) {
  const err = new Error(message || code);
  err.status = status;
  err.code = code;
  return err;
}

function cleanText(value, maxLength = 80) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function sanitizeFarmerProfile(farmer) {
  if (!farmer) return null;
  return {
    farmerId: farmer.farmerId,
    fullName: farmer.fullName,
    mobile: farmer.mobile,
    state: farmer.state,
    district: farmer.district,
    taluk: farmer.taluk,
    village: farmer.village,
    preferredLanguage: farmer.preferredLanguage,
    registrationMethod: farmer.registrationMethod,
    demoAadhaarValidated: farmer.demoAadhaarValidated,
    simulatedCameraVerified: farmer.simulatedCameraVerified,
    simulatedOtpVerified: farmer.simulatedOtpVerified,
    registrationCompleted: farmer.registrationCompleted,
    createdAt: farmer.createdAt,
  };
}

export class FarmerAuthService {
  constructor({ storage, verification, sessions, wallet = null }) {
    this.storage = storage;
    this.verification = verification;
    this.sessions = sessions;
    this.wallet = wallet;
  }

  ensureDemoMode() {
    if (process.env.DEMO_MODE !== 'true') {
      throw makeError(403, 'demo_mode_disabled', 'Demo verification is disabled.');
    }
  }

  async validateAadhaar({ demoAadhaar, method }) {
    this.ensureDemoMode();
    if (typeof demoAadhaar !== 'string' || !/^\d{12}$/.test(demoAadhaar)) {
      throw makeError(400, 'invalid_aadhaar_format', 'Enter a 12-digit demo Aadhaar number.');
    }
    if (!['camera', 'otp'].includes(method)) {
      throw makeError(400, 'invalid_method', 'Select camera or OTP verification.');
    }
    const identity = await this.storage.findIdentityByAadhaar(demoAadhaar);
    if (!identity) {
      throw makeError(404, 'aadhaar_not_found', 'Demo Aadhaar number was not found in the prototype dataset.');
    }
    const existing = await this.storage.findFarmerById(identity.farmerId);
    if (existing) {
      throw makeError(409, 'duplicate_farmer', 'This demo farmer is already registered. Please sign in.');
    }
    const challenge = this.verification.createChallenge({
      farmerId: identity.farmerId,
      demoAadhaar: identity.demoAadhaar,
      demoMobile: identity.demoMobile,
      method,
    });
    return {
      challengeId: challenge.challengeId,
      method: challenge.method,
      maskedMobile: method === 'otp' ? maskMobile(identity.demoMobile) : undefined,
      expiresAt: new Date(challenge.expiresAt).toISOString(),
    };
  }

  sendOtp({ challengeId }) {
    this.ensureDemoMode();
    return this.verification.refreshOtpChallenge(challengeId);
  }

  verifyOtp({ challengeId, otp }) {
    this.ensureDemoMode();
    return this.verification.verifyOtpChallenge(challengeId, otp);
  }

  verifyFace({ challengeId, faceDetected, faceCount }) {
    this.ensureDemoMode();
    return this.verification.verifyCameraChallenge(challengeId, { faceDetected, faceCount });
  }

  async registerFarmer({ challengeId, fullName, mobile, state, district, taluk, village, preferredLanguage }) {
    this.ensureDemoMode();
    const challenge = this.verification.getActiveChallenge(challengeId);
    if (!challenge.verified) {
      throw makeError(403, 'verification_incomplete', 'Complete demo verification before submitting registration.');
    }

    const name = cleanText(fullName, 100);
    const phone = typeof mobile === 'string' ? mobile.trim() : '';
    const stateVal = cleanText(state, 60);
    const districtVal = cleanText(district, 60);
    const talukVal = cleanText(taluk, 60);
    const villageVal = cleanText(village, 80);
    const lang = ['kn', 'en', 'hi'].includes(preferredLanguage) ? preferredLanguage : 'en';

    if (!name) throw makeError(400, 'invalid_full_name', 'Full name is required.');
    if (!/^\d{10}$/.test(phone)) throw makeError(400, 'invalid_mobile', 'Enter a 10-digit demo mobile number.');
    if (!stateVal) throw makeError(400, 'invalid_state', 'State is required.');
    if (!districtVal) throw makeError(400, 'invalid_district', 'District is required.');
    if (!talukVal) throw makeError(400, 'invalid_taluk', 'Taluk is required.');
    if (!villageVal) throw makeError(400, 'invalid_village', 'Village or town is required.');

    const now = new Date().toISOString();
    const record = {
      farmerId: challenge.farmerId,
      demoAadhaar: challenge.demoAadhaar,
      fullName: name,
      mobile: phone,
      state: stateVal,
      district: districtVal,
      taluk: talukVal,
      village: villageVal,
      preferredLanguage: lang,
      registrationMethod: challenge.method,
      demoAadhaarValidated: true,
      simulatedCameraVerified: challenge.simulatedCameraVerified,
      simulatedOtpVerified: challenge.simulatedOtpVerified,
      registrationCompleted: true,
      createdAt: now,
      updatedAt: now,
    };

    const created = await this.storage.createFarmer(record);
    if (this.wallet) {
      await this.wallet.ensureWalletForAccount('farmer', created.farmerId);
    }
    this.verification.consumeVerifiedChallenge(challengeId);
    const session = await this.sessions.createSession(created.farmerId);

    return {
      farmer: sanitizeFarmerProfile(created),
      session,
    };
  }

  async loginFarmer({ demoAadhaar }) {
    this.ensureDemoMode();
    if (typeof demoAadhaar !== 'string' || !/^\d{12}$/.test(demoAadhaar)) {
      throw makeError(400, 'invalid_aadhaar_format', 'Enter a 12-digit demo Aadhaar number.');
    }
    const farmer = await this.storage.findFarmerByAadhaar(demoAadhaar);
    if (!farmer) {
      throw makeError(404, 'farmer_not_registered', 'No registered farmer account found for this demo Aadhaar.');
    }
    const session = await this.sessions.createSession(farmer.farmerId);
    return {
      farmer: sanitizeFarmerProfile(farmer),
      session,
    };
  }

  async getCurrentFarmer(rawToken) {
    const session = await this.sessions.validateSession(rawToken);
    if (!session) return null;
    const farmer = await this.storage.findFarmerById(session.farmerId);
    if (!farmer) return null;
    return sanitizeFarmerProfile(farmer);
  }

  async logoutFarmer(rawToken) {
    return this.sessions.revokeSession(rawToken);
  }
}
