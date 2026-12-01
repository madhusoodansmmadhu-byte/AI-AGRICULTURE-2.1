import { Assistant } from '/ai-assistant/assistant.js';
import { nativeName, translatePage, useLanguage } from '/ai-assistant/voice/language-manager.js';
import { BuyerApi, localizedApiError, t } from './buyer-api.js';
import { initBuyerPortalShell, performBuyerLogout } from './portal-shell.js';

let currentProfile = null;

function showFeedback(text, isError = false) {
  const el = document.getElementById('profile-feedback');
  if (!el) return;
  el.textContent = text;
  el.className = isError ? 'notice notice-error' : 'notice notice-success';
  el.hidden = false;
}

function renderProfile(buyer) {
  currentProfile = buyer;
  document.getElementById('view-fullname').textContent = buyer.fullName;
  document.getElementById('view-buyer-id').textContent = buyer.buyerId;
  document.getElementById('view-mobile').textContent = buyer.mobile;
  document.getElementById('view-aadhaar').textContent = buyer.maskedDemoAadhaar || 'XXXX-XXXX-XXXX';
  document.getElementById('view-location').textContent = `${buyer.village}, ${buyer.taluk}, ${buyer.district}, ${buyer.state}`;
  document.getElementById('view-language').textContent = nativeName(buyer.preferredLanguage) || buyer.preferredLanguage;
  document.getElementById('view-verify-status').textContent = buyer.simulatedOtpVerified
    ? t('buyer.dashboard.verified_otp', {}, 'Demo OTP Verified')
    : t('buyer.profile.demo_registered', {}, 'Demo Registered');

  document.getElementById('edit-fullname').value = buyer.fullName || '';
  document.getElementById('edit-mobile').value = buyer.mobile || '';
  document.getElementById('edit-state').value = buyer.state || '';
  document.getElementById('edit-district').value = buyer.district || '';
  document.getElementById('edit-taluk').value = buyer.taluk || '';
  document.getElementById('edit-village').value = buyer.village || '';
  document.getElementById('edit-language').value = buyer.preferredLanguage || 'en';
}

function setEditMode(editing) {
  document.getElementById('profile-edit-form-wrap').hidden = !editing;
  document.getElementById('profile-view-card').hidden = editing;
  document.getElementById('toggle-edit-btn').hidden = editing;
}

async function initProfile() {
  const buyer = await initBuyerPortalShell({ activeNav: 'profile', backHref: '/buyer/pages/dashboard.html' });
  if (!buyer) return;
  try {
    const res = await BuyerApi.getProfile();
    renderProfile(res.buyer);
  } catch {
    renderProfile(buyer);
  }
}

document.getElementById('toggle-edit-btn')?.addEventListener('click', () => setEditMode(true));
document.getElementById('cancel-edit-btn')?.addEventListener('click', () => {
  if (currentProfile) renderProfile(currentProfile);
  setEditMode(false);
});
document.getElementById('profile-logout-btn')?.addEventListener('click', () => void performBuyerLogout());

document.getElementById('profile-edit-form')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = {
    fullName: document.getElementById('edit-fullname').value.trim(),
    state: document.getElementById('edit-state').value.trim(),
    district: document.getElementById('edit-district').value.trim(),
    taluk: document.getElementById('edit-taluk').value.trim(),
    village: document.getElementById('edit-village').value.trim(),
    preferredLanguage: document.getElementById('edit-language').value,
  };

  if (!payload.fullName || !payload.state || !payload.district || !payload.taluk || !payload.village) {
    showFeedback(t('buyer.error.required', {}, 'All required fields must be filled.'), true);
    return;
  }

  const saveBtn = document.getElementById('save-profile-btn');
  saveBtn.disabled = true;
  try {
    const res = await BuyerApi.updateProfile(payload);
    await useLanguage(res.buyer.preferredLanguage, { remember: true, namespace: 'buyer' });
    translatePage();
    Assistant.refresh();
    renderProfile(res.buyer);
    setEditMode(false);
    showFeedback(t('buyer.profile.saved_success', {}, 'Profile updated successfully.'));
    void Assistant.speak('buyer.profile.saved_success');
  } catch (err) {
    showFeedback(localizedApiError(err.code), true);
  } finally {
    saveBtn.disabled = false;
  }
});

void initProfile();
