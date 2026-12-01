import { Assistant } from '/ai-assistant/assistant.js';
import { currentLanguage, message } from '/ai-assistant/voice/language-manager.js';
import {
  BuyerAuthApi,
  clearBuyerDraft,
  loadBuyerDraft,
  loadBuyerRegistrationSummary,
  saveBuyerDraft,
  saveBuyerRegistrationSummary,
} from './auth-api.js';

function t(key, fallback) {
  return message(key, {}, 'buyer')?.text || fallback;
}

function showNotice(el, key, fallback, isError = true) {
  if (!el) return;
  el.textContent = t(key, fallback);
  el.className = isError ? 'notice notice-error' : 'notice notice-success';
  el.hidden = false;
}

async function redirectIfAuthenticated() {
  try {
    const { buyer } = await BuyerAuthApi.me();
    if (buyer) {
      location.replace('/buyer/pages/dashboard.html');
      return true;
    }
  } catch {}
  return false;
}

function initRegisterPage() {
  const form = document.getElementById('buyer-register-start-form');
  const nameInput = document.getElementById('buyer-full-name');
  const errorEl = document.getElementById('error-fullName');
  const draft = loadBuyerDraft();
  if (nameInput && draft.fullName) {
    nameInput.value = draft.fullName;
  }

  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (errorEl) errorEl.hidden = true;
    nameInput?.setAttribute('aria-invalid', 'false');
    const fullName = (nameInput?.value || '').trim();
    if (!fullName) {
      nameInput?.setAttribute('aria-invalid', 'true');
      if (errorEl) {
        errorEl.textContent = t('buyer.error.required', 'Full name is required.');
        errorEl.hidden = false;
      }
      void Assistant.speak('registration.enter_name');
      nameInput?.focus();
      return;
    }
    saveBuyerDraft({ fullName, aadhaarVerified: false, otpVerified: false, challengeId: '' });
    location.href = '/buyer/pages/aadhaar-verification.html';
  });
}

function initAadhaarPage() {
  const form = document.getElementById('buyer-aadhaar-form');
  const input = document.getElementById('buyer-demo-aadhaar');
  const errorEl = document.getElementById('aadhaar-error');
  const statusEl = document.getElementById('aadhaar-status');
  const submitBtn = document.getElementById('aadhaar-submit');

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (errorEl) errorEl.hidden = true;
    if (statusEl) statusEl.hidden = true;
    input?.setAttribute('aria-invalid', 'false');

    const demoAadhaar = (input?.value || '').trim();
    if (!/^\d{12}$/.test(demoAadhaar)) {
      input?.setAttribute('aria-invalid', 'true');
      if (errorEl) {
        errorEl.textContent = t('buyer.error.invalid_aadhaar', 'Enter a 12-digit demo Aadhaar number.');
        errorEl.hidden = false;
      }
      void Assistant.speak('buyer.invalid_aadhaar');
      input?.focus();
      return;
    }

    submitBtn.disabled = true;
    try {
      const res = await BuyerAuthApi.validateAadhaar(demoAadhaar);
      saveBuyerDraft({
        demoAadhaar,
        maskedMobile: res.maskedMobile,
        aadhaarVerified: true,
        otpVerified: false,
        challengeId: '',
      });
      location.href = '/buyer/pages/mobile-verification.html';
    } catch (error) {
      const map = {
        aadhaar_not_found: 'buyer.error.aadhaar_not_found',
        duplicate_buyer: 'buyer.error.duplicate_buyer',
        invalid_aadhaar_format: 'buyer.error.invalid_aadhaar',
      };
      showNotice(statusEl, map[error.code] || 'buyer.error.generic', 'Unable to validate demo Aadhaar.');
      if (error.code === 'duplicate_buyer') {
        void Assistant.speak('buyer.duplicate_account');
      } else {
        void Assistant.speak('buyer.invalid_aadhaar');
      }
    } finally {
      submitBtn.disabled = false;
    }
  });
}

function initMobilePage() {
  const draft = loadBuyerDraft();
  if (!draft.demoAadhaar || !draft.aadhaarVerified) {
    location.replace('/buyer/pages/aadhaar-verification.html');
    return;
  }

  const hintEl = document.getElementById('mobile-linked-hint');
  if (hintEl && draft.maskedMobile) {
    hintEl.textContent = `${t('buyer.mobile.linked_hint', 'Linked demo mobile')}: ${draft.maskedMobile}`;
  }

  const form = document.getElementById('buyer-mobile-form');
  const input = document.getElementById('buyer-demo-mobile');
  const errorEl = document.getElementById('mobile-error');
  const statusEl = document.getElementById('mobile-status');
  const submitBtn = document.getElementById('mobile-submit');

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (errorEl) errorEl.hidden = true;
    if (statusEl) statusEl.hidden = true;
    input?.setAttribute('aria-invalid', 'false');

    const mobile = (input?.value || '').trim();
    if (!/^\d{10}$/.test(mobile)) {
      input?.setAttribute('aria-invalid', 'true');
      if (errorEl) {
        errorEl.textContent = t('buyer.error.invalid_mobile', 'Enter a 10-digit demo mobile number.');
        errorEl.hidden = false;
      }
      void Assistant.speak('registration.enter_mobile');
      input?.focus();
      return;
    }

    submitBtn.disabled = true;
    try {
      const res = await BuyerAuthApi.sendOtp({ demoAadhaar: draft.demoAadhaar, mobile });
      saveBuyerDraft({
        mobile,
        challengeId: res.challengeId,
        maskedMobile: res.maskedMobile,
        otpVerified: false,
      });
      location.href = '/buyer/pages/otp-verification.html';
    } catch (error) {
      const map = {
        mobile_mismatch: 'buyer.error.mobile_mismatch',
        duplicate_buyer: 'buyer.error.duplicate_buyer',
        aadhaar_not_found: 'buyer.error.aadhaar_not_found',
      };
      showNotice(statusEl, map[error.code] || 'buyer.error.generic', 'Mobile number does not match the linked demo buyer identity.');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

function initOtpPage() {
  const draft = loadBuyerDraft();
  if (!draft.challengeId) {
    location.replace('/buyer/pages/register.html');
    return;
  }

  const infoEl = document.getElementById('otp-mobile-info');
  if (infoEl && draft.maskedMobile) {
    infoEl.textContent = `${t('buyer.otp.description', 'Linked demo mobile number:')} ${draft.maskedMobile}`;
  }

  const form = document.getElementById('buyer-otp-form');
  const otpInput = document.getElementById('buyer-demo-otp');
  const errorEl = document.getElementById('otp-error');
  const statusEl = document.getElementById('otp-status');
  const submitBtn = document.getElementById('otp-submit');
  const resendBtn = document.getElementById('otp-resend-btn');

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (errorEl) errorEl.hidden = true;
    if (statusEl) statusEl.hidden = true;
    otpInput?.setAttribute('aria-invalid', 'false');

    const otp = (otpInput?.value || '').trim();
    if (!/^\d{6}$/.test(otp)) {
      otpInput?.setAttribute('aria-invalid', 'true');
      if (errorEl) {
        errorEl.textContent = t('buyer.error.invalid_otp', 'Enter any 6-digit numeric code.');
        errorEl.hidden = false;
      }
      void Assistant.speak('buyer.invalid_otp');
      otpInput?.focus();
      return;
    }

    submitBtn.disabled = true;
    try {
      await BuyerAuthApi.verifyOtp(draft.challengeId, otp);
      saveBuyerDraft({ otpVerified: true });
      await Assistant.speak('buyer.otp_verified');
      location.href = '/buyer/pages/registration-details.html';
    } catch (error) {
      const map = {
        challenge_expired: 'buyer.error.challenge_expired',
        challenge_not_found: 'buyer.error.challenge_expired',
        invalid_otp_format: 'buyer.error.invalid_otp',
      };
      showNotice(statusEl, map[error.code] || 'buyer.error.generic', 'OTP verification failed.');
      if (error.code === 'challenge_expired' || error.code === 'challenge_not_found') {
        void Assistant.speak('buyer.challenge_expired');
      }
    } finally {
      submitBtn.disabled = false;
    }
  });

  resendBtn?.addEventListener('click', async () => {
    if (statusEl) statusEl.hidden = true;
    resendBtn.disabled = true;
    try {
      await BuyerAuthApi.sendOtp({ challengeId: draft.challengeId });
      showNotice(statusEl, 'buyer.otp.refreshed', 'Demo OTP challenge refreshed.', false);
    } catch (error) {
      const key = error.code === 'otp_cooldown' ? 'buyer.error.otp_cooldown' : 'buyer.error.generic';
      showNotice(statusEl, key, 'Please wait before refreshing.');
    } finally {
      resendBtn.disabled = false;
    }
  });
}

function initRegistrationDetailsPage() {
  const draft = loadBuyerDraft();
  if (!draft.challengeId || !draft.otpVerified) {
    location.replace('/buyer/pages/register.html');
    return;
  }

  const form = document.getElementById('buyer-details-form');
  const statusEl = document.getElementById('registration-status');
  const submitBtn = document.getElementById('registration-submit');
  const reviewPanel = document.getElementById('review-summary-card');
  const reviewBtn = document.getElementById('review-details-btn');

  if (form?.elements?.fullName && draft.fullName) {
    form.elements.fullName.value = draft.fullName;
  }
  const maskedMobEl = document.getElementById('verified-mobile-display');
  if (maskedMobEl) maskedMobEl.textContent = draft.maskedMobile || '******';

  function clearErrors() {
    if (statusEl) statusEl.hidden = true;
    for (const name of ['fullName', 'state', 'district', 'taluk', 'village']) {
      const input = form?.elements?.[name];
      const err = document.getElementById('error-' + name);
      if (input) input.setAttribute('aria-invalid', 'false');
      if (err) err.hidden = true;
    }
  }

  function validateFields() {
    clearErrors();
    const values = {
      fullName: form.elements.fullName.value.trim(),
      state: form.elements.state.value.trim(),
      district: form.elements.district.value.trim(),
      taluk: form.elements.taluk.value.trim(),
      village: form.elements.village.value.trim(),
    };
    let ok = true;
    for (const [key, val] of Object.entries(values)) {
      if (!val) {
        form.elements[key]?.setAttribute('aria-invalid', 'true');
        const err = document.getElementById('error-' + key);
        if (err) {
          err.textContent = t('buyer.error.required', 'This field is required.');
          err.hidden = false;
        }
        ok = false;
      }
    }
    return ok ? values : null;
  }

  reviewBtn?.addEventListener('click', () => {
    const values = validateFields();
    if (!values) {
      void Assistant.speak('validation.review');
      return;
    }
    document.getElementById('rev-name').textContent = values.fullName;
    document.getElementById('rev-mobile').textContent = draft.maskedMobile || '******';
    document.getElementById('rev-location').textContent = `${values.village}, ${values.taluk}, ${values.district}, ${values.state}`;
    if (reviewPanel) reviewPanel.hidden = false;
    void Assistant.speak('validation.review');
  });

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = validateFields();
    if (!values) {
      void Assistant.speak('validation.review');
      return;
    }

    submitBtn.disabled = true;
    try {
      const { buyer } = await BuyerAuthApi.register({
        challengeId: draft.challengeId,
        ...values,
        preferredLanguage: currentLanguage(),
      });
      clearBuyerDraft();
      saveBuyerRegistrationSummary({ buyerId: buyer.buyerId, fullName: buyer.fullName });
      await Assistant.speak('buyer.registration_success');
      location.replace('/buyer/pages/registration-success.html');
    } catch (error) {
      const map = {
        duplicate_buyer: 'buyer.error.duplicate_buyer',
        duplicate_mobile: 'buyer.error.duplicate_mobile',
        challenge_expired: 'buyer.error.challenge_expired',
        verification_incomplete: 'buyer.error.verification_incomplete',
      };
      showNotice(statusEl, map[error.code] || 'buyer.error.generic', 'Registration failed.');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

async function initSuccessPage() {
  const summary = loadBuyerRegistrationSummary();
  const idEl = document.getElementById('success-buyer-id');
  const nameEl = document.getElementById('success-buyer-name');
  if (summary?.buyerId && idEl) {
    idEl.textContent = summary.buyerId;
    if (nameEl && summary.fullName) nameEl.textContent = summary.fullName;
    return;
  }
  try {
    const { buyer } = await BuyerAuthApi.me();
    if (buyer && idEl) {
      idEl.textContent = buyer.buyerId;
      if (nameEl) nameEl.textContent = buyer.fullName;
      return;
    }
  } catch {}
  location.replace('/buyer/');
}

function initLoginPage() {
  const form = document.getElementById('buyer-login-form');
  const mobileInput = document.getElementById('login-mobile');
  const sendOtpBtn = document.getElementById('login-send-otp-btn');
  const otpGroup = document.getElementById('login-otp-group');
  const otpInput = document.getElementById('login-otp');
  const submitBtn = document.getElementById('login-submit');
  const statusEl = document.getElementById('login-status');

  let activeChallengeId = '';

  sendOtpBtn?.addEventListener('click', async () => {
    if (statusEl) statusEl.hidden = true;
    const mobile = (mobileInput?.value || '').trim();
    if (!/^\d{10}$/.test(mobile)) {
      showNotice(statusEl, 'buyer.error.invalid_mobile', 'Enter a 10-digit demo mobile number.');
      void Assistant.speak('registration.enter_mobile');
      mobileInput?.focus();
      return;
    }

    sendOtpBtn.disabled = true;
    try {
      const res = await BuyerAuthApi.sendLoginOtp({ mobile });
      activeChallengeId = res.challengeId;
      if (otpGroup) otpGroup.hidden = false;
      if (submitBtn) submitBtn.disabled = false;
      showNotice(statusEl, 'buyer.login.otp_ready', 'Demo OTP challenge created. Enter any 6-digit code.', false);
      otpInput?.focus();
    } catch (error) {
      const key = error.code === 'buyer_not_registered'
        ? 'buyer.error.not_registered'
        : error.code === 'otp_cooldown'
          ? 'buyer.error.otp_cooldown'
          : 'buyer.error.generic';
      showNotice(statusEl, key, 'No registered buyer account found for this demo mobile number.');
    } finally {
      sendOtpBtn.disabled = false;
    }
  });

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (statusEl) statusEl.hidden = true;
    if (!activeChallengeId) {
      showNotice(statusEl, 'buyer.login.request_otp_first', 'Press Send OTP first.');
      return;
    }
    const otp = (otpInput?.value || '').trim();
    if (!/^\d{6}$/.test(otp)) {
      showNotice(statusEl, 'buyer.error.invalid_otp', 'Enter any 6-digit numeric code.');
      void Assistant.speak('buyer.invalid_otp');
      otpInput?.focus();
      return;
    }

    submitBtn.disabled = true;
    try {
      await BuyerAuthApi.login(activeChallengeId, otp);
      location.replace('/buyer/pages/dashboard.html');
    } catch (error) {
      const key = error.code === 'challenge_expired' || error.code === 'challenge_not_found'
        ? 'buyer.error.challenge_expired'
        : error.code === 'buyer_not_registered'
          ? 'buyer.error.not_registered'
          : 'buyer.error.generic';
      showNotice(statusEl, key, 'Login failed.');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

async function bootstrap() {
  const page = document.body.dataset.page;
  if (['entry', 'register', 'login', 'aadhaar-verification'].includes(page)) {
    if (await redirectIfAuthenticated()) return;
  }
  if (page === 'register') initRegisterPage();
  else if (page === 'aadhaar-verification') initAadhaarPage();
  else if (page === 'mobile-verification') initMobilePage();
  else if (page === 'otp-verification') initOtpPage();
  else if (page === 'registration-details') initRegistrationDetailsPage();
  else if (page === 'registration-success') await initSuccessPage();
  else if (page === 'login') initLoginPage();
}

void bootstrap();
