import { Assistant } from '/ai-assistant/assistant.js';
import { BuyerApi, localizedApiError, t, vegName } from './buyer-api.js';
import { initBuyerPortalShell, refreshBuyerNotificationBadge } from './portal-shell.js';

async function initCreateRequirement() {
  const buyer = await initBuyerPortalShell({ activeNav: 'requirements', backHref: '/buyer/pages/my-requirements.html' });
  if (!buyer) return;

  const vegSelect = document.getElementById('req-veg');
  try {
    const { vegetables } = await BuyerApi.vegetables();
    vegSelect.replaceChildren();
    for (const veg of vegetables || []) {
      const opt = document.createElement('option');
      opt.value = veg.vegetableId;
      opt.textContent = vegName(veg);
      vegSelect.append(opt);
    }
  } catch {}

  const locationInput = document.getElementById('req-location');
  if (locationInput && !locationInput.value) {
    locationInput.value = `${buyer.district}, ${buyer.state}`;
  }

  const errEl = document.getElementById('create-req-error');
  const okEl = document.getElementById('create-req-success');
  const submitBtn = document.getElementById('publish-req-btn');

  document.getElementById('create-req-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    errEl.hidden = true;
    okEl.hidden = true;

    const payload = {
      vegetableId: vegSelect.value,
      requiredQuantityKg: Number(document.getElementById('req-qty').value),
      minExpectedPrice: Number(document.getElementById('req-min-price').value),
      maxExpectedPrice: Number(document.getElementById('req-max-price').value),
      location: locationInput.value.trim(),
      preferredQualityGrade: document.getElementById('req-grade').value,
      requiredDeliveryDate: document.getElementById('req-date').value,
      note: document.getElementById('req-note').value.trim(),
    };

    if (!Number.isFinite(payload.requiredQuantityKg) || payload.requiredQuantityKg <= 0) {
      errEl.textContent = t('buyer.error.invalid_quantity', {}, 'Enter a valid positive quantity.');
      errEl.hidden = false;
      return;
    }
    if (!Number.isFinite(payload.minExpectedPrice) || !Number.isFinite(payload.maxExpectedPrice) ||
      payload.minExpectedPrice <= 0 || payload.maxExpectedPrice < payload.minExpectedPrice) {
      errEl.textContent = t('buyer.error.invalid_price_range', {}, 'Maximum price must be greater than or equal to minimum price.');
      errEl.hidden = false;
      return;
    }
    if (!payload.location) {
      errEl.textContent = t('buyer.error.required', {}, 'Location is required.');
      errEl.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    try {
      await BuyerApi.createRequirement(payload);
      void refreshBuyerNotificationBadge();
      okEl.textContent = t('buyer.requirements.published_msg', {}, 'Requirement published successfully.');
      okEl.hidden = false;
      await Assistant.speak('buyer.requirements.published_voice');
      setTimeout(() => {
        location.href = '/buyer/pages/my-requirements.html';
      }, 900);
    } catch (err) {
      errEl.textContent = localizedApiError(err.code);
      errEl.hidden = false;
    } finally {
      submitBtn.disabled = false;
    }
  });
}

void initCreateRequirement();
