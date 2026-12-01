import { maskMobile } from '../../ai/verification/demo-verification.service.js';

function makeError(status, code, message) {
  const err = new Error(message || code);
  err.status = status;
  err.code = code;
  return err;
}

function cleanText(value, maxLength = 80) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/[<>]/g, '').slice(0, maxLength);
}

export function maskAadhaar(aadhaar) {
  if (typeof aadhaar !== 'string' || aadhaar.length < 4) return 'XXXX-XXXX-XXXX';
  return 'XXXX-XXXX-' + aadhaar.slice(-4);
}

export function sanitizeBuyerProfile(buyer) {
  if (!buyer) return null;
  return {
    buyerId: buyer.buyerId,
    fullName: buyer.fullName,
    mobile: buyer.mobile,
    maskedDemoAadhaar: maskAadhaar(buyer.demoAadhaar),
    state: buyer.state,
    district: buyer.district,
    taluk: buyer.taluk,
    village: buyer.village,
    preferredLanguage: buyer.preferredLanguage,
    demoAadhaarValidated: Boolean(buyer.demoAadhaarValidated),
    simulatedOtpVerified: Boolean(buyer.simulatedOtpVerified),
    registrationCompleted: Boolean(buyer.registrationCompleted),
    createdAt: buyer.createdAt,
    updatedAt: buyer.updatedAt,
  };
}

export class BuyerAuthService {
  constructor({ buyerStorage, verification, buyerSessions, wallet = null }) {
    this.storage = buyerStorage;
    this.verification = verification;
    this.sessions = buyerSessions;
    this.wallet = wallet;
  }

  ensureDemoMode() {
    if (process.env.DEMO_MODE !== 'true') {
      throw makeError(403, 'demo_mode_disabled', 'Demo verification is disabled.');
    }
  }

  async validateAadhaar({ demoAadhaar }) {
    this.ensureDemoMode();
    if (typeof demoAadhaar !== 'string' || !/^\d{12}$/.test(demoAadhaar)) {
      throw makeError(400, 'invalid_aadhaar_format', 'Enter a 12-digit demo Aadhaar number.');
    }
    const identity = await this.storage.findIdentityByAadhaar(demoAadhaar);
    if (!identity) {
      throw makeError(404, 'aadhaar_not_found', 'Demo Aadhaar number was not found in the buyer prototype dataset.');
    }
    const existing = await this.storage.findBuyerById(identity.buyerId);
    if (existing) {
      throw makeError(409, 'duplicate_buyer', 'This demo buyer is already registered. Please sign in.');
    }
    return {
      valid: true,
      maskedMobile: maskMobile(identity.demoMobile),
    };
  }

  async sendRegistrationOtp({ demoAadhaar, mobile, challengeId }) {
    this.ensureDemoMode();
    if (challengeId) {
      return this.verification.refreshOtpChallenge(challengeId, {
        expectedRole: 'buyer',
        expectedPurpose: 'registration',
      });
    }

    if (typeof demoAadhaar !== 'string' || !/^\d{12}$/.test(demoAadhaar)) {
      throw makeError(400, 'invalid_aadhaar_format', 'Enter a 12-digit demo Aadhaar number.');
    }
    const phone = typeof mobile === 'string' ? mobile.trim() : '';
    if (!/^\d{10}$/.test(phone)) {
      throw makeError(400, 'invalid_mobile', 'Enter a 10-digit demo mobile number.');
    }

    const identity = await this.storage.findIdentityByAadhaar(demoAadhaar);
    if (!identity) {
      throw makeError(404, 'aadhaar_not_found', 'Demo Aadhaar number was not found in the buyer prototype dataset.');
    }
    const existing = await this.storage.findBuyerById(identity.buyerId);
    if (existing) {
      throw makeError(409, 'duplicate_buyer', 'This demo buyer is already registered. Please sign in.');
    }
    if (identity.demoMobile !== phone) {
      throw makeError(400, 'mobile_mismatch', 'Mobile number does not match the linked demo buyer identity.');
    }

    const challenge = this.verification.createChallenge({
      role: 'buyer',
      purpose: 'registration',
      subjectId: identity.buyerId,
      buyerId: identity.buyerId,
      demoAadhaar: identity.demoAadhaar,
      demoMobile: identity.demoMobile,
      method: 'otp',
    });

    return {
      challengeId: challenge.challengeId,
      maskedMobile: maskMobile(challenge.demoMobile),
      expiresAt: new Date(challenge.expiresAt).toISOString(),
    };
  }

  verifyRegistrationOtp({ challengeId, otp }) {
    this.ensureDemoMode();
    return this.verification.verifyOtpChallenge(challengeId, otp, {
      expectedRole: 'buyer',
      expectedPurpose: 'registration',
    });
  }

  async registerBuyer({ challengeId, fullName, state, district, taluk, village, preferredLanguage }) {
    this.ensureDemoMode();
    const challenge = this.verification.getActiveChallenge(challengeId, 'otp', {
      expectedRole: 'buyer',
      expectedPurpose: 'registration',
    });
    if (!challenge.verified) {
      throw makeError(403, 'verification_incomplete', 'Complete simulated OTP verification before submitting registration.');
    }

    const name = cleanText(fullName, 100);
    const stateVal = cleanText(state, 60);
    const districtVal = cleanText(district, 60);
    const talukVal = cleanText(taluk, 60);
    const villageVal = cleanText(village, 80);
    const lang = ['kn', 'en', 'hi'].includes(preferredLanguage) ? preferredLanguage : 'en';

    if (!name) throw makeError(400, 'invalid_full_name', 'Full name is required.');
    if (!stateVal) throw makeError(400, 'invalid_state', 'State is required.');
    if (!districtVal) throw makeError(400, 'invalid_district', 'District is required.');
    if (!talukVal) throw makeError(400, 'invalid_taluk', 'Taluk is required.');
    if (!villageVal) throw makeError(400, 'invalid_village', 'Village, town or city is required.');

    const now = new Date().toISOString();
    const record = {
      buyerId: challenge.subjectId,
      demoAadhaar: challenge.demoAadhaar,
      fullName: name,
      mobile: challenge.demoMobile,
      state: stateVal,
      district: districtVal,
      taluk: talukVal,
      village: villageVal,
      preferredLanguage: lang,
      demoAadhaarValidated: true,
      simulatedOtpVerified: true,
      registrationCompleted: true,
      createdAt: now,
      updatedAt: now,
    };

    const created = await this.storage.createBuyer(record);
    if (this.wallet) {
      await this.wallet.ensureWalletForAccount('buyer', created.buyerId);
    }
    this.verification.consumeVerifiedChallenge(challengeId, {
      expectedRole: 'buyer',
      expectedPurpose: 'registration',
    });
    const session = await this.sessions.createSession(created.buyerId);

    return {
      buyer: sanitizeBuyerProfile(created),
      session,
    };
  }

  async sendLoginOtp({ mobile, challengeId }) {
    this.ensureDemoMode();
    if (challengeId) {
      return this.verification.refreshOtpChallenge(challengeId, {
        expectedRole: 'buyer',
        expectedPurpose: 'login',
      });
    }

    const phone = typeof mobile === 'string' ? mobile.trim() : '';
    if (!/^\d{10}$/.test(phone)) {
      throw makeError(400, 'invalid_mobile', 'Enter a 10-digit registered demo mobile number.');
    }

    const buyer = await this.storage.findBuyerByMobile(phone);
    if (!buyer) {
      throw makeError(404, 'buyer_not_registered', 'No registered buyer account found for this demo mobile number.');
    }

    const challenge = this.verification.createChallenge({
      role: 'buyer',
      purpose: 'login',
      subjectId: buyer.buyerId,
      buyerId: buyer.buyerId,
      demoAadhaar: buyer.demoAadhaar,
      demoMobile: buyer.mobile,
      method: 'otp',
    });

    return {
      challengeId: challenge.challengeId,
      maskedMobile: maskMobile(buyer.mobile),
      expiresAt: new Date(challenge.expiresAt).toISOString(),
    };
  }

  async loginBuyer({ challengeId, otp }) {
    this.ensureDemoMode();
    this.verification.verifyOtpChallenge(challengeId, otp, {
      expectedRole: 'buyer',
      expectedPurpose: 'login',
    });
    const challenge = this.verification.consumeVerifiedChallenge(challengeId, {
      expectedRole: 'buyer',
      expectedPurpose: 'login',
    });

    const buyer = await this.storage.findBuyerById(challenge.subjectId);
    if (!buyer) {
      throw makeError(404, 'buyer_not_registered', 'Registered buyer account was not found.');
    }
    const session = await this.sessions.createSession(buyer.buyerId);
    return {
      buyer: sanitizeBuyerProfile(buyer),
      session,
    };
  }

  async getCurrentBuyer(rawToken) {
    const session = await this.sessions.validateSession(rawToken);
    if (!session) return null;
    const buyerId = session.buyerId || session.subjectId;
    const buyer = await this.storage.findBuyerById(buyerId);
    if (!buyer) return null;
    return sanitizeBuyerProfile(buyer);
  }

  async logoutBuyer(rawToken) {
    return this.sessions.revokeSession(rawToken);
  }
}
