import { gradeLabel } from '/design-system/js/market-labels.js';
import { Assistant } from '/ai-assistant/assistant.js';
import { BuyerApi, formatDate, formatINR, localizedApiError, startPortalPolling, t, vegName } from './buyer-api.js';
import { initBuyerPortalShell, refreshBuyerNotificationBadge } from './portal-shell.js';

let currentFilter = 'all';
let editingReqId = '';

function showFeedback(text, isError = false) {
  const el = document.getElementById('req-feedback');
  if (!el) return;
  el.textContent = text;
  el.className = isError ? 'notice notice-error' : 'notice notice-success';
  el.hidden = false;
}

function openEditModal(req) {
  editingReqId = req.requirementId;
  document.getElementById('edit-req-error').hidden = true;
  document.getElementById('edit-req-qty').value = String(req.requiredQuantityKg);
  document.getElementById('edit-req-min').value = String(req.minExpectedPrice);
  document.getElementById('edit-req-max').value = String(req.maxExpectedPrice);
  document.getElementById('edit-req-location').value = req.location || '';
  document.getElementById('edit-req-grade').value = req.preferredQualityGrade || '';
  document.getElementById('edit-req-date').value = req.requiredDeliveryDate || '';
  document.getElementById('edit-req-note').value = req.note || '';
  document.getElementById('edit-req-modal').hidden = false;
}

function renderRequirements(requirements) {
  const container = document.getElementById('requirements-container');
  container.replaceChildren();
  const activeReq = (requirements || []).find((r) => r.status === 'open') || requirements?.[0] || null;
  Assistant.updatePageContext?.({
    requirementId: activeReq?.requirementId || null,
    vegetableId: activeReq?.vegetableId || null,
  });

  if (!requirements || requirements.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const p = document.createElement('p');
    p.textContent = t('buyer.requirements.empty', {}, 'No requirements found in this category.');
    const link = document.createElement('a');
    link.className = 'button button-primary';
    link.href = '/buyer/pages/create-requirement.html';
    link.textContent = t('buyer.requirements.create_btn', {}, 'Publish Requirement');
    empty.append(p, link);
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
    sub.textContent = `${req.requirementId} · ${formatDate(req.createdAt)}`;
    info.append(title, sub);
    left.append(img, info);

    const statusBadge = document.createElement('span');
    statusBadge.className = req.status === 'open' ? 'badge badge-success' : 'badge badge-muted';
    statusBadge.textContent = req.status === 'open'
      ? t('buyer.requirements.status_open', {}, 'Active')
      : t('buyer.requirements.status_closed', {}, 'Closed');
    header.append(left, statusBadge);

    const meta = document.createElement('div');
    meta.className = 'record-meta-grid';
    const fields = [
      [t('buyer.requirements.qty_label', {}, 'Required Quantity'), `${req.requiredQuantityKg} kg`],
      [t('buyer.requirements.price_range', {}, 'Expected Price'), `${formatINR(req.minExpectedPrice)} – ${formatINR(req.maxExpectedPrice)}/kg`],
      [t('buyer.requirements.location_label', {}, 'Location'), req.location],
    ];
    if (req.preferredQualityGrade) {
      fields.push([t('buyer.requirements.grade_label', {}, 'Preferred Quality'), gradeLabel(req.preferredQualityGrade)]);
    }
    if (req.requiredDeliveryDate) {
      fields.push([t('buyer.requirements.delivery_date_label', {}, 'Delivery Date'), req.requiredDeliveryDate]);
    }
    for (const [lbl, val] of fields) {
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

    card.append(header, meta);

    if (req.note) {
      const noteEl = document.createElement('p');
      noteEl.className = 'supporting';
      noteEl.textContent = req.note;
      card.append(noteEl);
    }

    if (req.status === 'open') {
      const actions = document.createElement('div');
      actions.className = 'record-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'button button-outline';
      editBtn.textContent = t('buyer.requirements.edit_btn', {}, 'Edit');
      editBtn.addEventListener('click', () => openEditModal(req));

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'button button-reject';
      closeBtn.textContent = t('buyer.requirements.close_btn', {}, 'Close Requirement');
      closeBtn.addEventListener('click', async () => {
        closeBtn.disabled = true;
        try {
          await BuyerApi.closeRequirement(req.requirementId);
          showFeedback(t('buyer.requirements.closed_msg', {}, 'Requirement closed. Historical responses are preserved.'));
          await loadRequirements();
        } catch (err) {
          showFeedback(localizedApiError(err.code), true);
        } finally {
          closeBtn.disabled = false;
        }
      });

      actions.append(editBtn, closeBtn);
      card.append(actions);
    }

    // Farmer Responses section
    const respSection = document.createElement('div');
    respSection.className = 'records-list';
    const respTitle = document.createElement('h3');
    respTitle.className = 'panel-title';
    respTitle.textContent = `${t('buyer.requirements.responses_heading', {}, 'Farmer Responses')} (${req.responses?.length || 0})`;
    respSection.append(respTitle);

    if (!req.responses || req.responses.length === 0) {
      const none = document.createElement('p');
      none.className = 'supporting';
      none.textContent = t('buyer.requirements.no_responses', {}, 'No farmer responses yet.');
      respSection.append(none);
    } else {
      for (const resp of req.responses) {
        const rCard = document.createElement('article');
        rCard.className = 'record-card record-card-nested';

        const rHead = document.createElement('div');
        rHead.className = 'record-header';
        const fInfo = document.createElement('div');
        const fStrong = document.createElement('strong');
        fStrong.textContent = `${resp.farmer?.publicName || resp.farmerId} (${resp.farmerId})`;
        const fSub = document.createElement('div');
        fSub.className = 'supporting';
        fSub.textContent = `${t('buyer.requirements.response_date', {}, 'Responded')}: ${formatDate(resp.createdAt)}`;
        fInfo.append(fStrong, fSub);

        const compatBadge = document.createElement('span');
        compatBadge.className = resp.stillCompatible ? 'badge badge-success' : 'badge badge-warning';
        compatBadge.textContent = resp.stillCompatible
          ? t('buyer.requirements.compatible_badge', {}, 'Compatible & Active')
          : t('buyer.requirements.incompatible_badge', {}, 'Terms or Availability Changed');
        rHead.append(fInfo, compatBadge);

        const rMeta = document.createElement('div');
        rMeta.className = 'record-meta-grid';
        for (const [lbl, val] of [
          [t('buyer.requirements.offered_qty', {}, 'Offered Qty'), `${resp.offeredQuantityKg} kg`],
          [t('buyer.requirements.offered_price', {}, 'Offered Price'), `${formatINR(resp.offeredPricePerKg)}/kg`],
          [
            t('buyer.requirements.listing_availability', {}, 'Listing Stock'),
            resp.listing ? `${resp.listing.availableQuantityKg} kg (${resp.listing.status})` : '—',
          ],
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
          rMeta.append(item);
        }

        rCard.append(rHead, rMeta);
        if (resp.message) {
          const msgEl = document.createElement('p');
          msgEl.className = 'supporting';
          msgEl.textContent = resp.message;
          rCard.append(msgEl);
        }

        if (resp.listing) {
          const rActions = document.createElement('div');
          rActions.className = 'record-actions';

          const viewLink = document.createElement('a');
          viewLink.className = 'button button-outline';
          viewLink.href = `/buyer/pages/vegetable-details.html?listingId=${encodeURIComponent(resp.listingId)}`;
          viewLink.textContent = t('buyer.browse.view_details', {}, 'View Listing');
          rActions.append(viewLink);

          if (resp.listing.status === 'active' && resp.listing.availableQuantityKg > 0) {
            const bidLink = document.createElement('a');
            bidLink.className = 'button button-primary';
            bidLink.href = `/buyer/pages/place-bid.html?listingId=${encodeURIComponent(resp.listingId)}&qty=${encodeURIComponent(resp.offeredQuantityKg)}&price=${encodeURIComponent(resp.offeredPricePerKg)}`;
            bidLink.textContent = t('buyer.requirements.open_place_bid', {}, 'Open & Place Bid');
            rActions.append(bidLink);
          }
          rCard.append(rActions);
        }

        respSection.append(rCard);
      }
    }

    card.append(respSection);
    container.append(card);
  }
}

async function loadRequirements() {
  try {
    const { requirements } = await BuyerApi.listRequirements(currentFilter);
    renderRequirements(requirements);
    void refreshBuyerNotificationBadge();
  } catch (err) {
    showFeedback(localizedApiError(err.code), true);
    throw err;
  }
}

async function initMyRequirements() {
  const buyer = await initBuyerPortalShell({ activeNav: 'requirements', backHref: '/buyer/pages/dashboard.html' });
  if (!buyer) return;

  for (const btn of document.querySelectorAll('.tab-btn[data-filter]')) {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.filter;
      for (const b of document.querySelectorAll('.tab-btn[data-filter]')) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      }
      if (currentFilter === 'responses') {
        void Assistant.speak('buyer.requirements.responses_voice');
      }
      void loadRequirements();
    });
  }

  document.getElementById('close-edit-req-modal')?.addEventListener('click', () => {
    document.getElementById('edit-req-modal').hidden = true;
    editingReqId = '';
  });

  document.getElementById('edit-req-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!editingReqId) return;
    const errEl = document.getElementById('edit-req-error');
    errEl.hidden = true;

    const payload = {
      requiredQuantityKg: Number(document.getElementById('edit-req-qty').value),
      minExpectedPrice: Number(document.getElementById('edit-req-min').value),
      maxExpectedPrice: Number(document.getElementById('edit-req-max').value),
      location: document.getElementById('edit-req-location').value.trim(),
      preferredQualityGrade: document.getElementById('edit-req-grade').value,
      requiredDeliveryDate: document.getElementById('edit-req-date').value,
      note: document.getElementById('edit-req-note').value.trim(),
    };

    const saveBtn = document.getElementById('save-edit-req-btn');
    saveBtn.disabled = true;
    try {
      await BuyerApi.updateRequirement(editingReqId, payload);
      document.getElementById('edit-req-modal').hidden = true;
      editingReqId = '';
      showFeedback(t('buyer.requirements.updated_msg', {}, 'Requirement updated. Historical responses preserved.'));
      await loadRequirements();
    } catch (err) {
      errEl.textContent = localizedApiError(err.code);
      errEl.hidden = false;
    } finally {
      saveBtn.disabled = false;
    }
  });

  try {
    await loadRequirements();
  } catch {}

  startPortalPolling(loadRequirements);
}

void initMyRequirements();
