import { Assistant } from '/ai-assistant/assistant.js';
import { FarmerApi, formatINR, localizedApiError, startPortalPolling, t, vegName } from './farmer-api.js';
import { initFarmerPortalShell, refreshNotificationBadge } from './portal-shell.js';

let currentFilter = 'all';
let activeRequirement = null;

function showFeedback(text, isError = false) {
  const el = document.getElementById('requirements-feedback');
  el.textContent = text;
  el.className = isError ? 'notice notice-error' : 'notice notice-success';
  el.hidden = false;
}

function openRespondModal(req) {
  activeRequirement = req;
  const errEl = document.getElementById('respond-modal-error');
  if (errEl) errEl.hidden = true;
  const select = document.getElementById('respond-listing');
  select.replaceChildren();
  const eligible = req.eligibleListings || [];
  if (eligible.length === 0) {
    showFeedback(t('farmer.requirements.no_eligible_listing'), true);
    return;
  }

  for (const lst of eligible) {
    const opt = document.createElement('option');
    opt.value = lst.listingId;
    opt.textContent = `${lst.listingId} (${lst.availableQuantityKg} kg · ${formatINR(lst.minPricePerKg)}–${formatINR(lst.maxPricePerKg)}/kg)`;
    select.append(opt);
  }

  document.getElementById('respond-req-summary').textContent =
    `${vegName(req.vegetable)} · ${req.buyer?.businessName || req.buyerId} · ${req.requiredQuantityKg} kg`;
  const first = eligible[0];
  document.getElementById('respond-qty').value = String(Math.min(req.requiredQuantityKg, first.availableQuantityKg));
  document.getElementById('respond-price').value = String(first.minPricePerKg);
  document.getElementById('respond-msg').value = '';
  document.getElementById('respond-modal').hidden = false;
}

async function loadRequirements() {
  const container = document.getElementById('requirements-container');
  container.replaceChildren();

  try {
    const { requirements } = await FarmerApi.listRequirements(currentFilter);
    if (!requirements || requirements.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = t('farmer.requirements.empty');
      container.append(empty);
      return;
    }

    for (const req of requirements) {
      const card = document.createElement('article');
      card.className = 'record-card';

      const header = document.createElement('div');
      header.className = 'record-header';
      const left = document.createElement('div');
      left.className = 'record-title-wrap';
      const img = document.createElement('img');
      img.className = 'veg-thumb-md';
      img.src = req.vegetable?.image || '/farmer/assets/vegetables/tomato.svg';
      img.alt = '';
      const info = document.createElement('div');
      const title = document.createElement('h2');
      title.className = 'panel-title';
      title.textContent = vegName(req.vegetable) || req.vegetableId;
      const sub = document.createElement('div');
      sub.className = 'supporting';
      sub.textContent = `${req.buyer?.businessName || req.buyerId} · ${req.location}`;
      info.append(title, sub);
      left.append(img, info);

      const badges = document.createElement('div');
      badges.style.display = 'flex';
      badges.style.gap = '0.4rem';
      if (req.isMatch) {
        const m = document.createElement('span');
        m.className = 'badge badge-success';
        m.textContent = t('farmer.requirements.matched_badge');
        badges.append(m);
      }
      if ((req.myResponses || []).length > 0) {
        const r = document.createElement('span');
        r.className = 'badge badge-demo';
        r.textContent = t('farmer.requirements.already_responded');
        badges.append(r);
      }

      header.append(left, badges);

      const meta = document.createElement('div');
      meta.className = 'record-meta-grid';
      for (const [lbl, val] of [
        [t('farmer.requirements.required_qty'), `${req.requiredQuantityKg} kg`],
        [t('farmer.requirements.expected_price'), `${formatINR(req.minExpectedPrice)} – ${formatINR(req.maxExpectedPrice)}/kg`],
        [t('farmer.my_listings.location_label'), req.location],
      ]) {
        const item = document.createElement('div');
        item.className = 'meta-item';
        const l = document.createElement('span');
        l.className = 'meta-label';
        l.textContent = lbl;
        const v = document.createElement('span');
        v.className = 'meta-val';
        v.textContent = val;
        item.append(l, v);
        meta.append(item);
      }

      const actions = document.createElement('div');
      actions.className = 'record-actions';
      const respondBtn = document.createElement('button');
      respondBtn.type = 'button';
      respondBtn.className = 'button button-primary';
      respondBtn.textContent = t('farmer.requirements.respond_btn');
      respondBtn.addEventListener('click', () => openRespondModal(req));
      actions.append(respondBtn);

      card.append(header, meta, actions);
      container.append(card);
    }
  } catch (err) {
    showFeedback(localizedApiError(err.code), true);
  }
}

async function initRequirements() {
  const farmer = await initFarmerPortalShell({ activeNav: 'requirements', backHref: '/farmer/pages/dashboard.html' });
  if (!farmer) return;

  for (const btn of document.querySelectorAll('.tab-btn[data-filter]')) {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.filter;
      for (const b of document.querySelectorAll('.tab-btn[data-filter]')) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      }
      void loadRequirements();
    });
  }

  document.getElementById('close-respond-modal')?.addEventListener('click', () => {
    document.getElementById('respond-modal').hidden = true;
    activeRequirement = null;
  });

  document.getElementById('respond-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!activeRequirement) return;
    const errEl = document.getElementById('respond-modal-error');
    errEl.hidden = true;
    const qty = Number(document.getElementById('respond-qty').value);
    const price = Number(document.getElementById('respond-price').value);
    if (!Number.isFinite(qty) || qty <= 0) {
      errEl.textContent = t('farmer.error.invalid_quantity');
      errEl.hidden = false;
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      errEl.textContent = t('farmer.error.invalid_price_range');
      errEl.hidden = false;
      return;
    }
    const submitBtn = document.getElementById('submit-response-btn');
    submitBtn.disabled = true;
    try {
      await FarmerApi.respondRequirement(activeRequirement.requirementId, {
        listingId: document.getElementById('respond-listing').value,
        offeredQuantityKg: qty,
        offeredPricePerKg: price,
        message: document.getElementById('respond-msg').value.trim(),
      });
      document.getElementById('respond-modal').hidden = true;
      activeRequirement = null;
      void refreshNotificationBadge();
      showFeedback(t('farmer.response_sent'));
      void Assistant.speak('farmer.response_sent');
      await loadRequirements();
    } catch (err) {
      errEl.textContent = localizedApiError(err.code);
      errEl.hidden = false;
    } finally {
      submitBtn.disabled = false;
    }
  });

  await loadRequirements();
  startPortalPolling(async () => {
    await loadRequirements();
    void refreshNotificationBadge();
  });
}

void initRequirements();
