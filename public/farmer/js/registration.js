import { Assistant } from '/ai-assistant/assistant.js';
import { currentLanguage, message } from '/ai-assistant/voice/language-manager.js';
import { AuthApi, clearChallengeState, loadChallengeState, saveRegistrationSummary } from './auth-api.js';

const challenge = loadChallengeState();
if (!challenge?.challengeId || !challenge.verified) {
  location.replace('/farmer/pages/register.html');
}

const form = document.getElementById('registration-form');
const statusEl = document.getElementById('registration-status');
const submitBtn = document.getElementById('registration-submit');

function setFieldError(name, key, fallback) {
  const input = form?.elements?.[name];
  const errorEl = document.getElementById('error-' + name);
  if (input) input.setAttribute('aria-invalid', 'true');
  if (errorEl) {
    errorEl.textContent = message(key, {}, 'farmer')?.text || fallback;
    errorEl.hidden = false;
  }
}

function clearErrors() {
  if (statusEl) statusEl.hidden = true;
  for (const name of ['fullName', 'mobile', 'state', 'district', 'taluk', 'village']) {
    const input = form?.elements?.[name];
    const errorEl = document.getElementById('error-' + name);
    if (input) input.setAttribute('aria-invalid', 'false');
    if (errorEl) errorEl.hidden = true;
  }
}

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors();

  const fullName = form.elements.fullName.value.trim();
  const mobile = form.elements.mobile.value.trim();
  const state = form.elements.state.value.trim();
  const district = form.elements.district.value.trim();
  const taluk = form.elements.taluk.value.trim();
  const village = form.elements.village.value.trim();

  let hasError = false;
  if (!fullName) { setFieldError('fullName', 'farmer.error.required', 'Full name is required.'); hasError = true; }
  if (!/^\d{10}$/.test(mobile)) { setFieldError('mobile', 'farmer.error.invalid_mobile', 'Enter a 10-digit demo mobile number.'); hasError = true; }
  if (!state) { setFieldError('state', 'farmer.error.required', 'State is required.'); hasError = true; }
  if (!district) { setFieldError('district', 'farmer.error.required', 'District is required.'); hasError = true; }
  if (!taluk) { setFieldError('taluk', 'farmer.error.required', 'Taluk is required.'); hasError = true; }
  if (!village) { setFieldError('village', 'farmer.error.required', 'Village or town is required.'); hasError = true; }

  if (hasError) {
    void Assistant.speak('validation.review');
    return;
  }

  submitBtn.disabled = true;
  try {
    const { farmer } = await AuthApi.register({
      challengeId: challenge.challengeId,
      fullName,
      mobile,
      state,
      district,
      taluk,
      village,
      preferredLanguage: currentLanguage(),
    });
    clearChallengeState();
    saveRegistrationSummary({ farmerId: farmer.farmerId, method: farmer.registrationMethod });
    await Assistant.speak('farmer.registration_success');
    location.replace('/farmer/pages/registration-success.html');
  } catch (error) {
    const keyMap = {
      duplicate_farmer: 'farmer.error.duplicate_farmer',
      duplicate_mobile: 'farmer.error.duplicate_mobile',
      challenge_expired: 'farmer.error.challenge_expired',
      verification_incomplete: 'farmer.error.verification_incomplete',
    };
    if (statusEl) {
      statusEl.textContent = message(keyMap[error.code] || 'farmer.error.generic', {}, 'farmer')?.text || 'Registration failed.';
      statusEl.hidden = false;
    }
    if (error.code === 'duplicate_farmer' || error.code === 'duplicate_mobile') {
      void Assistant.speak('farmer.duplicate_account');
    }
  } finally {
    submitBtn.disabled = false;
  }
});
