import { Assistant } from '/ai-assistant/assistant.js';
import { message } from '/ai-assistant/voice/language-manager.js';
import { AuthApi, loadChallengeState, saveChallengeState } from './auth-api.js';

const challenge = loadChallengeState();
if (!challenge?.challengeId || challenge.method !== 'otp') {
  location.replace('/farmer/pages/register.html');
}

const mobileInfoEl = document.getElementById('otp-mobile-info');
const form = document.getElementById('otp-form');
const otpInput = document.getElementById('demo-otp-input');
const errorEl = document.getElementById('otp-error');
const statusEl = document.getElementById('otp-status');
const submitBtn = document.getElementById('otp-submit');
const resendBtn = document.getElementById('otp-resend-btn');

if (mobileInfoEl && challenge?.maskedMobile) {
  const prefix = message('farmer.otp.description', {}, 'farmer')?.text || 'Linked demo mobile number:';
  mobileInfoEl.textContent = `${prefix} ${challenge.maskedMobile}`;
}

function showMessage(target, key, fallback, isError = true) {
  if (!target) return;
  const localized = message(key, {}, 'farmer')?.text;
  target.textContent = localized || fallback;
  target.className = isError ? 'notice notice-error' : 'notice notice-success';
  target.hidden = false;
}

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (errorEl) errorEl.hidden = true;
  if (statusEl) statusEl.hidden = true;
  otpInput?.setAttribute('aria-invalid', 'false');

  const otp = (otpInput?.value || '').trim();
  if (!/^\d{6}$/.test(otp)) {
    otpInput?.setAttribute('aria-invalid', 'true');
    const errText = message('farmer.error.invalid_otp', {}, 'farmer')?.text || 'Enter any 6-digit numeric code.';
    if (errorEl) {
      errorEl.textContent = errText;
      errorEl.hidden = false;
    }
    void Assistant.speak('farmer.invalid_otp');
    otpInput?.focus();
    return;
  }

  submitBtn.disabled = true;
  try {
    await AuthApi.verifyOtp(challenge.challengeId, otp);
    saveChallengeState({ ...challenge, verified: true });
    await Assistant.speak('farmer.otp_verified');
    location.href = '/farmer/pages/registration-details.html';
  } catch (error) {
    const keyMap = {
      challenge_expired: 'farmer.error.challenge_expired',
      challenge_not_found: 'farmer.error.challenge_expired',
      invalid_otp_format: 'farmer.error.invalid_otp',
    };
    showMessage(statusEl, keyMap[error.code] || 'farmer.error.generic', 'OTP verification failed.');
    if (error.code === 'challenge_expired' || error.code === 'challenge_not_found') {
      void Assistant.speak('farmer.challenge_expired');
    }
  } finally {
    submitBtn.disabled = false;
  }
});

resendBtn?.addEventListener('click', async () => {
  if (!challenge?.challengeId) return;
  if (statusEl) statusEl.hidden = true;
  resendBtn.disabled = true;
  try {
    await AuthApi.sendOtp(challenge.challengeId);
    showMessage(statusEl, 'farmer.otp.refreshed', 'Demo OTP challenge refreshed.', false);
  } catch (error) {
    const key = error.code === 'otp_cooldown' ? 'farmer.error.otp_cooldown' : 'farmer.error.generic';
    showMessage(statusEl, key, 'Please wait before refreshing.');
  } finally {
    resendBtn.disabled = false;
  }
});
