import { Assistant } from '/ai-assistant/assistant.js';
import { nativeName, translatePage, useLanguage } from '/ai-assistant/voice/language-manager.js';
import { FarmerApi, localizedApiError, t } from './farmer-api.js';
import { initFarmerPortalShell, performLogout } from './portal-shell.js';

let currentProfile = null;

function showFeedback(text, isError = false) {
  const el = document.getElementById('profile-feedback');
  if (!el) return;
  el.textContent = text;
  el.className = isError ? 'notice notice-error' : 'notice notice-success';
  el.hidden = false;
}

function renderProfile(farmer) {
  currentProfile = farmer;
  document.getElementById('view-fullname').textContent = farmer.fullName;
  document.getElementById('view-farmer-id').textContent = farmer.farmerId;
  document.getElementById('view-mobile').textContent = farmer.mobile;
  document.getElementById('view-aadhaar').textContent = farmer.maskedDemoAadhaar || 'XXXX-XXXX-XXXX';
  document.getElementById('view-location').textContent = `${farmer.village}, ${farmer.taluk}, ${farmer.district}, ${farmer.state}`;
  document.getElementById('view-language').textContent = nativeName(farmer.preferredLanguage) || farmer.preferredLanguage;
  document.getElementById('view-verify-status').textContent = farmer.simulatedCameraVerified
    ? t('farmer.dashboard.verified_camera', {}, 'Demo Camera Verified')
    : t('farmer.dashboard.verified_otp', {}, 'Demo OTP Verified');

  document.getElementById('edit-fullname').value = farmer.fullName || '';
  document.getElementById('edit-mobile').value = farmer.mobile || '';
  document.getElementById('edit-state').value = farmer.state || '';
  document.getElementById('edit-district').value = farmer.district || '';
  document.getElementById('edit-taluk').value = farmer.taluk || '';
  document.getElementById('edit-village').value = farmer.village || '';
  document.getElementById('edit-language').value = farmer.preferredLanguage || 'en';
}

function setEditMode(editing) {
  document.getElementById('profile-edit-form').hidden = !editing;
  document.getElementById('profile-view-card').hidden = editing;
  document.getElementById('toggle-edit-btn').hidden = editing;
}

async function initProfile() {
  const farmer = await initFarmerPortalShell({ activeNav: 'profile', backHref: '/farmer/pages/dashboard.html' });
  if (!farmer) return;
  try {
    const res = await FarmerApi.getProfile();
    renderProfile(res.farmer);
  } catch {
    renderProfile(farmer);
  }
}

document.getElementById('toggle-edit-btn')?.addEventListener('click', () => setEditMode(true));
document.getElementById('cancel-edit-btn')?.addEventListener('click', () => {
  if (currentProfile) renderProfile(currentProfile);
  setEditMode(false);
});
document.getElementById('profile-logout-btn')?.addEventListener('click', () => void performLogout());

document.getElementById('profile-edit-form')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = {
    fullName: document.getElementById('edit-fullname').value.trim(),
    mobile: document.getElementById('edit-mobile').value.trim(),
    state: document.getElementById('edit-state').value.trim(),
    district: document.getElementById('edit-district').value.trim(),
    taluk: document.getElementById('edit-taluk').value.trim(),
    village: document.getElementById('edit-village').value.trim(),
    preferredLanguage: document.getElementById('edit-language').value,
  };

  if (!payload.fullName || !payload.state || !payload.district || !payload.taluk || !payload.village) {
    showFeedback(t('farmer.error.required'), true);
    return;
  }
  if (!/^\d{10}$/.test(payload.mobile)) {
    showFeedback(t('farmer.error.invalid_mobile'), true);
    return;
  }

  const saveBtn = document.getElementById('save-profile-btn');
  saveBtn.disabled = true;
  try {
    const res = await FarmerApi.updateProfile(payload);
    await useLanguage(res.farmer.preferredLanguage, { remember: true, namespace: 'farmer' });
    translatePage();
    Assistant.refresh();
    renderProfile(res.farmer);
    setEditMode(false);
    showFeedback(t('farmer.profile.saved_success'));
    void Assistant.speak('farmer.profile.saved_success');
  } catch (err) {
    showFeedback(localizedApiError(err.code), true);
  } finally {
    saveBtn.disabled = false;
  }
});

void initProfile();
