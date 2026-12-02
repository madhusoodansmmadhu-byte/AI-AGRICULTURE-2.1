import { gradeLabel } from '/design-system/js/market-labels.js';
import { Assistant } from '/ai-assistant/assistant.js';
import { FarmerApi, formatINR, localizedApiError, t, vegName } from './farmer-api.js';
import { initFarmerPortalShell, refreshNotificationBadge } from './portal-shell.js';

let vegetables = [];
let marketMap = new Map();
let selectedGrade = 'Grade A';
let pendingPayload = null;
let submitting = false;

function showFeedback(text, isError = false) {
  const el = document.getElementById('listing-feedback');
  if (!el) return;
  el.textContent = text;
  el.className = isError ? 'notice notice-error' : 'notice notice-success';
  el.hidden = false;
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function syncDraftContext() {
  const select = document.getElementById('listing-veg-select');
  const qty = Number(document.getElementById('listing-qty')?.value);
  const minP = Number(document.getElementById('listing-min-price')?.value);
  const maxP = Number(document.getElementById('listing-max-price')?.value);
  Assistant.updatePageContext?.({
    vegetableId: select?.value || null,
    qualityGrade: selectedGrade,
    draftQuantityKg: Number.isFinite(qty) && qty > 0 ? qty : null,
    draftMinPrice: Number.isFinite(minP) && minP > 0 ? minP : null,
    draftMaxPrice: Number.isFinite(maxP) && maxP > 0 ? maxP : null,
  });
}

function updateSelectedVegHeader(vegId) {
  const veg = vegetables.find((v) => v.vegetableId === vegId);
  if (!veg) return;
  document.getElementById('listing-veg-img').src = veg.image;
  document.getElementById('listing-veg-name').textContent = vegName(veg);
  const summary = marketMap.get(vegId);
  document.getElementById('listing-veg-avg').textContent = summary
    ? `${formatINR(summary.sevenDayAverage)}/kg`
    : '—';
  syncDraftContext();
}

function updateGrossPreview() {
  const qty = Number(document.getElementById('listing-qty').value);
  const minP = Number(document.getElementById('listing-min-price').value);
  const maxP = Number(document.getElementById('listing-max-price').value);
  if (Number.isFinite(qty) && qty > 0 && Number.isFinite(minP) && minP > 0 && Number.isFinite(maxP) && maxP >= minP) {
    document.getElementById('gross-sale-preview').textContent = `${formatINR(qty * minP)} – ${formatINR(qty * maxP)}`;
  } else {
    document.getElementById('gross-sale-preview').textContent = '₹0 – ₹0';
  }
  syncDraftContext();
}

function buildReviewMeta(payload) {
  const veg = vegetables.find((v) => v.vegetableId === payload.vegetableId);
  const grid = document.getElementById('review-summary-grid');
  grid.replaceChildren();
  const rows = [
    [t('farmer.create_listing.selected_veg'), vegName(veg)],
    [t('farmer.create_listing.quantity_label'), `${payload.availableQuantityKg} kg`],
    [t('farmer.create_listing.quality_label'), gradeLabel(payload.qualityGrade)],
    [t('farmer.create_listing.price_range_label'), `${formatINR(payload.minPricePerKg)} – ${formatINR(payload.maxPricePerKg)}/kg`],
    [t('farmer.create_listing.location_label'), payload.location],
  ];
  for (const [label, val] of rows) {
    const item = document.createElement('div');
    item.className = 'meta-item';
    const l = document.createElement('span');
    l.className = 'meta-label';
    l.textContent = label;
    const v = document.createElement('span');
    v.className = 'meta-val';
    v.textContent = val;
    item.append(l, v);
    grid.append(item);
  }
}

async function initCreateListing() {
  const farmer = await initFarmerPortalShell({ activeNav: 'sell', backHref: '/farmer/pages/sell-vegetables.html' });
  if (!farmer) return;

  const locationInput = document.getElementById('listing-location');
  locationInput.value = `${farmer.village}, ${farmer.district}, ${farmer.state}`;

  const select = document.getElementById('listing-veg-select');
  try {
    const [vegRes, marketRes] = await Promise.all([
      FarmerApi.vegetables(),
      FarmerApi.marketPrices(),
    ]);
    vegetables = vegRes.vegetables || [];
    for (const m of marketRes.vegetables || []) {
      marketMap.set(m.vegetable.vegetableId, m);
    }

    select.replaceChildren();
    for (const veg of vegetables) {
      const opt = document.createElement('option');
      opt.value = veg.vegetableId;
      opt.textContent = vegName(veg);
      select.append(opt);
    }
    const requested = new URLSearchParams(location.search).get('veg');
    const initialVeg = vegetables.some((v) => v.vegetableId === requested) ? requested : vegetables[0]?.vegetableId;
    if (initialVeg) {
      select.value = initialVeg;
      updateSelectedVegHeader(initialVeg);
    }
  } catch {
    showFeedback(t('farmer.error.generic'), true);
  }

  select.addEventListener('change', () => updateSelectedVegHeader(select.value));

  for (const btn of document.querySelectorAll('[data-grade]')) {
    btn.addEventListener('click', () => {
      selectedGrade = btn.dataset.grade;
      for (const b of document.querySelectorAll('[data-grade]')) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      }
      syncDraftContext();
    });
  }

  for (const id of ['listing-qty', 'listing-min-price', 'listing-max-price']) {
    document.getElementById(id)?.addEventListener('input', updateGrossPreview);
  }

  document.getElementById('create-listing-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const qty = Number(document.getElementById('listing-qty').value);
    const minP = Number(document.getElementById('listing-min-price').value);
    const maxP = Number(document.getElementById('listing-max-price').value);
    const loc = document.getElementById('listing-location').value.trim();

    if (!Number.isFinite(qty) || qty <= 0) {
      showFeedback(t('farmer.error.invalid_quantity'), true);
      return;
    }
    if (!Number.isFinite(minP) || minP <= 0 || !Number.isFinite(maxP) || maxP < minP) {
      showFeedback(t('farmer.error.invalid_price_range'), true);
      return;
    }
    if (!loc) {
      showFeedback(t('farmer.error.required'), true);
      return;
    }

    pendingPayload = {
      vegetableId: select.value,
      availableQuantityKg: qty,
      qualityGrade: selectedGrade,
      minPricePerKg: minP,
      maxPricePerKg: maxP,
      location: loc,
    };
    buildReviewMeta(pendingPayload);
    document.getElementById('listing-feedback').hidden = true;
    document.getElementById('create-listing-form').hidden = true;
    document.getElementById('listing-review-box').hidden = false;
  });

  document.getElementById('edit-draft-btn')?.addEventListener('click', () => {
    document.getElementById('listing-review-box').hidden = true;
    document.getElementById('create-listing-form').hidden = false;
  });

  document.getElementById('confirm-publish-btn')?.addEventListener('click', async () => {
    if (!pendingPayload || submitting) return;
    submitting = true;
    const btn = document.getElementById('confirm-publish-btn');
    btn.disabled = true;
    try {
      await FarmerApi.createListing(pendingPayload);
      void refreshNotificationBadge();
      showFeedback(t('farmer.listing_created'));
      void Assistant.speak('farmer.listing_created');
      document.getElementById('listing-review-box').hidden = true;
      setTimeout(() => {
        location.href = '/farmer/pages/my-listings.html';
      }, 1200);
    } catch (err) {
      showFeedback(localizedApiError(err.code), true);
      btn.disabled = false;
      submitting = false;
    }
  });
}

void initCreateListing();
