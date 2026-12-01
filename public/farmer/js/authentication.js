import { Assistant } from '/ai-assistant/assistant.js';
import { message } from '/ai-assistant/voice/language-manager.js';
import { AuthApi, clearChallengeState, loadRegistrationSummary, saveChallengeState } from './auth-api.js';

async function redirectIfAuthenticated() {
  try {
    const { farmer } = await AuthApi.me();
    if (farmer) {
      location.replace('/farmer/pages/dashboard.html');
      return true;
    }
  } catch {}
  return false;
}

function showError(element, key, fallbackText) {
  if (!element) return;
  const localized = message(key, {}, 'farmer')?.text;
  element.textContent = localized || fallbackText;
  element.hidden = false;
}

function initAadhaarPage() {
  const params = new URLSearchParams(location.search);
  const method = params.get('method');
  if (!['camera', 'otp'].includes(method)) {
    location.replace('/farmer/pages/register.html');
    return;
  }
  clearChallengeState();

  const form = document.getElementById('aadhaar-form');
  const input = document.getElementById('demo-aadhaar-input');
  const errorEl = document.getElementById('aadhaar-error');
  const statusEl = document.getElementById('aadhaar-status');
  const submitBtn = document.getElementById('aadhaar-submit');

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (errorEl) errorEl.hidden = true;
    if (statusEl) statusEl.hidden = true;
    input?.setAttribute('aria-invalid', 'false');

    const value = (input?.value || '').trim();
    if (!/^\d{12}$/.test(value)) {
      input?.setAttribute('aria-invalid', 'true');
      showError(errorEl, 'farmer.error.invalid_aadhaar', 'Enter a 12-digit demo Aadhaar number.');
      void Assistant.speak('farmer.invalid_aadhaar');
      input?.focus();
      return;
    }

    submitBtn.disabled = true;
    try {
      const result = await AuthApi.validateAadhaar(value, method);
      saveChallengeState({
        challengeId: result.challengeId,
        method: result.method,
        maskedMobile: result.maskedMobile || '',
        verified: false,
      });
      location.href = method === 'camera'
        ? '/farmer/pages/face-verification.html'
        : '/farmer/pages/otp-verification.html';
    } catch (error) {
      const map = {
        aadhaar_not_found: 'farmer.error.aadhaar_not_found',
        duplicate_farmer: 'farmer.error.duplicate_farmer',
        invalid_aadhaar_format: 'farmer.error.invalid_aadhaar',
      };
      showError(statusEl, map[error.code] || 'farmer.error.generic', 'Unable to validate demo Aadhaar.');
      void Assistant.speak('farmer.invalid_aadhaar');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

function initLoginPage() {
  const form = document.getElementById('login-form');
  const input = document.getElementById('login-aadhaar');
  const statusEl = document.getElementById('login-status');
  const submitBtn = document.getElementById('login-submit');

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (statusEl) statusEl.hidden = true;
    const value = (input?.value || '').trim();
    if (!/^\d{12}$/.test(value)) {
      showError(statusEl, 'farmer.error.invalid_aadhaar', 'Enter a 12-digit demo Aadhaar number.');
      void Assistant.speak('farmer.invalid_aadhaar');
      input?.focus();
      return;
    }

    submitBtn.disabled = true;
    try {
      await AuthApi.login(value);
      location.replace('/farmer/pages/dashboard.html');
    } catch (error) {
      const key = error.code === 'farmer_not_registered'
        ? 'farmer.error.not_registered'
        : 'farmer.error.generic';
      showError(statusEl, key, 'No registered farmer account found for this demo Aadhaar.');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

async function initSuccessPage() {
  const summary = loadRegistrationSummary();
  const idEl = document.getElementById('success-farmer-id');
  if (summary?.farmerId && idEl) {
    idEl.textContent = summary.farmerId;
    return;
  }
  try {
    const { farmer } = await AuthApi.me();
    if (farmer && idEl) {
      idEl.textContent = farmer.farmerId;
      return;
    }
  } catch {}
  location.replace('/farmer/');
}

async function bootstrap() {
  const page = document.body.dataset.page;
  if (['entry', 'register', 'login', 'aadhaar-verification'].includes(page)) {
    if (await redirectIfAuthenticated()) return;
  }
  if (page === 'aadhaar-verification') initAadhaarPage();
  else if (page === 'login') initLoginPage();
  else if (page === 'registration-success') await initSuccessPage();
}

void bootstrap();
