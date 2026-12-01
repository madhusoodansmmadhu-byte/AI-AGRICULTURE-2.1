import crypto from 'node:crypto';

const CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 10 * 1000; // 10 seconds
const MAX_OTP_ATTEMPTS = 5;

function makeError(status, code, message) {
  const err = new Error(message || code);
  err.status = status;
  err.code = code;
  return err;
}

export function maskMobile(mobile) {
  if (typeof mobile !== 'string' || mobile.length < 4) return '******';
  return '******' + mobile.slice(-4);
}

export class DemoVerificationService {
  constructor({ ttlMs = CHALLENGE_TTL_MS, cooldownMs = RESEND_COOLDOWN_MS } = {}) {
    this.challenges = new Map();
    this.ttlMs = ttlMs;
    this.cooldownMs = cooldownMs;
  }

  cleanupExpired() {
    const now = Date.now();
    for (const [id, entry] of this.challenges.entries()) {
      if (entry.expiresAt <= now || entry.consumed) {
        this.challenges.delete(id);
      }
    }
  }

  createChallenge({
    farmerId,
    buyerId,
    subjectId,
    demoAadhaar,
    demoMobile,
    method,
    role = 'farmer',
    purpose = 'registration',
  }) {
    this.cleanupExpired();
    if (!['camera', 'otp'].includes(method)) {
      throw makeError(400, 'invalid_method', 'Unsupported verification method.');
    }
    if (!['farmer', 'buyer'].includes(role)) {
      throw makeError(400, 'invalid_role', 'Unsupported verification role.');
    }
    if (!['registration', 'login'].includes(purpose)) {
      throw makeError(400, 'invalid_purpose', 'Unsupported verification purpose.');
    }

    const resolvedSubjectId = subjectId || farmerId || buyerId;
    // Invalidate any prior active challenge for the same role, subjectId, and purpose
    for (const [id, existing] of this.challenges.entries()) {
      if (existing.role === role && existing.subjectId === resolvedSubjectId && existing.purpose === purpose) {
        this.challenges.delete(id);
      }
    }

    const now = Date.now();
    const challengeId = crypto.randomBytes(24).toString('hex');
    const challenge = {
      challengeId,
      role,
      subjectId: resolvedSubjectId,
      farmerId: role === 'farmer' ? resolvedSubjectId : undefined,
      buyerId: role === 'buyer' ? resolvedSubjectId : undefined,
      demoAadhaar,
      demoMobile,
      method,
      purpose,
      createdAt: now,
      expiresAt: now + this.ttlMs,
      lastSentAt: now,
      attempts: 0,
      verified: false,
      simulatedCameraVerified: false,
      simulatedOtpVerified: false,
      consumed: false,
    };
    this.challenges.set(challengeId, challenge);
    return challenge;
  }

  getActiveChallenge(challengeId, expectedMethod, { expectedRole, expectedPurpose } = {}) {
    if (typeof challengeId !== 'string' || !challengeId) {
      throw makeError(400, 'missing_challenge', 'Verification challenge is required.');
    }
    const challenge = this.challenges.get(challengeId);
    if (!challenge) {
      throw makeError(404, 'challenge_not_found', 'Verification challenge not found or expired.');
    }
    if (challenge.consumed) {
      throw makeError(409, 'challenge_consumed', 'Verification challenge has already been used.');
    }
    if (Date.now() > challenge.expiresAt) {
      this.challenges.delete(challengeId);
      throw makeError(410, 'challenge_expired', 'Verification challenge has expired.');
    }
    if (expectedMethod && challenge.method !== expectedMethod) {
      throw makeError(400, 'method_mismatch', 'Verification challenge does not match this method.');
    }
    if (expectedRole && challenge.role !== expectedRole) {
      throw makeError(403, 'role_mismatch', 'Verification challenge does not match this portal.');
    }
    if (expectedPurpose && challenge.purpose !== expectedPurpose) {
      throw makeError(403, 'purpose_mismatch', 'Verification challenge does not match this operation.');
    }
    return challenge;
  }

  refreshOtpChallenge(challengeId, options = {}) {
    const challenge = this.getActiveChallenge(challengeId, 'otp', options);
    const now = Date.now();
    if (now - challenge.lastSentAt < this.cooldownMs) {
      throw makeError(429, 'otp_cooldown', 'Please wait before refreshing the demo OTP challenge.');
    }
    challenge.lastSentAt = now;
    challenge.expiresAt = now + this.ttlMs;
    challenge.attempts = 0;
    return {
      challengeId: challenge.challengeId,
      maskedMobile: maskMobile(challenge.demoMobile),
      expiresAt: new Date(challenge.expiresAt).toISOString(),
    };
  }

  verifyOtpChallenge(challengeId, otp, options = {}) {
    if (process.env.DEMO_MODE !== 'true') {
      throw makeError(403, 'demo_mode_disabled', 'Simulated OTP verification is available only in demo mode.');
    }
    const challenge = this.getActiveChallenge(challengeId, 'otp', options);
    challenge.attempts += 1;
    if (challenge.attempts > MAX_OTP_ATTEMPTS) {
      this.challenges.delete(challengeId);
      throw makeError(429, 'too_many_attempts', 'Too many invalid OTP attempts. Please start again.');
    }
    if (typeof otp !== 'string' || !/^\d{6}$/.test(otp)) {
      throw makeError(400, 'invalid_otp_format', 'Enter any 6-digit numeric code.');
    }
    challenge.verified = true;
    challenge.simulatedOtpVerified = true;
    return {
      challengeId: challenge.challengeId,
      method: challenge.method,
      simulatedOtpVerified: true,
    };
  }

  verifyCameraChallenge(challengeId, { faceDetected, faceCount } = {}) {
    if (process.env.DEMO_MODE !== 'true') {
      throw makeError(403, 'demo_mode_disabled', 'Simulated camera verification is available only in demo mode.');
    }
    const challenge = this.getActiveChallenge(challengeId, 'camera', { expectedRole: 'farmer', expectedPurpose: 'registration' });
    if (faceDetected !== true || faceCount !== 1) {
      throw makeError(400, 'face_not_detected', 'A single visible face must be detected before continuing.');
    }
    challenge.verified = true;
    challenge.simulatedCameraVerified = true;
    return {
      challengeId: challenge.challengeId,
      method: challenge.method,
      simulatedCameraVerified: true,
    };
  }

  consumeVerifiedChallenge(challengeId, options = {}) {
    const challenge = this.getActiveChallenge(challengeId, undefined, options);
    if (!challenge.verified) {
      throw makeError(403, 'verification_incomplete', 'Verification must be completed before continuing.');
    }
    challenge.consumed = true;
    this.challenges.delete(challengeId);
    return challenge;
  }
}
