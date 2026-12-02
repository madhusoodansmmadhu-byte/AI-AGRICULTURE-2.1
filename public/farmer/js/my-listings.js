import { gradeLabel } from '/design-system/js/market-labels.js';
import { FarmerApi, formatDate, formatINR, localizedApiError, t, vegName } from './farmer-api.js';
import { initFarmerPortalShell, refreshNotificationBadge } from './portal-shell.js';

let currentFilter = 'all';
let editingListingId = null;

function showFeedback(text, isError = false) {
  const el = document.getElementById('listings-feedback');
  el.textContent = text;
  el.className = isError ? 'notice notice-error' : 'notice notice-success';
  el.hidden = false;
}

function statusBadge(status) {
  const span = document.createElement('span');
  if (status === 'active') {
    span.className = 'badge badge-success';
    span.textContent = t('farmer.my_listings.status_active');
  } else if (status === 'sold_out') {
    span.className = 'badge badge-warning';
    span.textContent = t('farmer.my_listings.status_sold_out');
  } else {
    span.className = 'badge badge-muted';
    span.textContent = t('farmer.my_listings.status_closed');
  }
  return span;
}

function openViewModal(listing) {
  document.getElementById('view-modal-title').textContent = `${vegName(listing.vegetable) || listing.vegetableId} · ${listing.listingId}`;
  const grid = document.getElementById('view-modal-grid');
  grid.replaceChildren();
  const rows = [
    [t('farmer.create_listing.quality_label'), gradeLabel(listing.qualityGrade)],
    [t('farmer.my_listings.listed_qty'), `${listing.initialQuantityKg} kg`],
    [t('farmer.my_listings.available_qty'), `${listing.availableQuantityKg} kg`],
    [t('farmer.my_listings.sold_qty'), `${listing.soldQuantityKg} kg`],
    [t('farmer.my_listings.price_range'), `${formatINR(listing.minPricePerKg)} – ${formatINR(listing.maxPricePerKg)}/kg`],
    [t('farmer.my_listings.location_label'), listing.location],
    [t('farmer.my_listings.published_on'), formatDate(listing.createdAt)],
  ];
  for (const [lbl, val] of rows) {
    const item = document.createElement('div');
    item.className = 'meta-item';
    const l = document.createElement('span');
    l.className = 'meta-label';
    l.textContent = lbl;
    const v = document.createElement('span');
    v.className = 'meta-val';
    v.textContent = val;
    item.append(l, v);
    grid.append(item);
  }
  document.getElementById('view-modal-bids-link').href = `/farmer/pages/received-bids.html?listingId=${encodeURIComponent(listing.listingId)}`;
  document.getElementById('view-listing-modal').hidden = false;
}

function openEditModal(listing) {
  editingListingId = listing.listingId;
  const errEl = document.getElementById('edit-modal-error');
  if (errEl) errEl.hidden = true;
  document.getElementById('edit-qty').value = String(listing.availableQuantityKg);
  document.getElementById('edit-grade').value = listing.qualityGrade;
  document.getElementById('edit-min-price').value = String(listing.minPricePerKg);
  document.getElementById('edit-max-price').value = String(listing.maxPricePerKg);
  document.getElementById('edit-location').value = listing.location;
  document.getElementById('edit-listing-modal').hidden = false;
}

async function loadListings() {
  const container = document.getElementById('listings-container');
  container.replaceChildren();
  const loading = document.createElement('p');
  loading.className = 'supporting';
  loading.textContent = t('farmer.common.loading');
  container.append(loading);

  try {
    const { listings } = await FarmerApi.listListings(currentFilter);
    container.replaceChildren();

    if (!listings || listings.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const msg = document.createElement('p');
      msg.textContent = t('farmer.my_listings.empty');
      const cta = document.createElement('a');
      cta.className = 'button button-primary';
      cta.href = '/farmer/pages/sell-vegetables.html';
      cta.textContent = t('farmer.my_listings.create_new');
      empty.append(msg, cta);
      container.append(empty);
      return;
    }

    for (const listing of listings) {
      const card = document.createElement('article');
      card.className = 'record-card';

      const header = document.createElement('div');
      header.className = 'record-header';
      const left = document.createElement('div');
      left.className = 'record-title-wrap';
      const img = document.createElement('img');
      img.className = 'veg-thumb-md';
      img.src = listing.vegetable?.image || '/farmer/assets/vegetables/tomato.svg';
      img.alt = '';
      const info = document.createElement('div');
      const title = document.createElement('h2');
      title.className = 'panel-title';
      title.textContent = vegName(listing.vegetable) || listing.vegetableId;
      const sub = document.createElement('div');
      sub.className = 'supporting';
      sub.textContent = `${gradeLabel(listing.qualityGrade)} · ${listing.listingId}`;
      info.append(title, sub);
      left.append(img, info);

      header.append(left, statusBadge(listing.status));

      const meta = document.createElement('div');
      meta.className = 'record-meta-grid';
      const cells = [
        [t('farmer.my_listings.listed_qty'), `${listing.initialQuantityKg} kg`],
        [t('farmer.my_listings.available_qty'), `${listing.availableQuantityKg} kg`],
        [t('farmer.my_listings.sold_qty'), `${listing.soldQuantityKg} kg`],
        [t('farmer.my_listings.price_range'), `${formatINR(listing.minPricePerKg)} – ${formatINR(listing.maxPricePerKg)}/kg`],
        [t('farmer.my_listings.location_label'), listing.location],
        [t('farmer.my_listings.published_on'), formatDate(listing.createdAt)],
      ];
      for (const [lbl, val] of cells) {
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

      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'button button-outline';
      viewBtn.textContent = t('farmer.notifications.open_link');
      viewBtn.addEventListener('click', () => openViewModal(listing));
      actions.append(viewBtn);

      const bidsLink = document.createElement('a');
      bidsLink.className = 'button button-secondary';
      bidsLink.href = `/farmer/pages/received-bids.html?listingId=${encodeURIComponent(listing.listingId)}`;
      bidsLink.textContent = `${t('farmer.my_listings.view_bids')} (${listing.pendingBidsCount ?? 0})`;
      actions.append(bidsLink);

      if (listing.status === 'active') {
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'button button-outline';
        editBtn.textContent = t('farmer.my_listings.edit_btn');
        editBtn.addEventListener('click', () => openEditModal(listing));

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'button button-outline';
        closeBtn.textContent = t('farmer.my_listings.close_btn');
        closeBtn.addEventListener('click', async () => {
          closeBtn.disabled = true;
          try {
            await FarmerApi.closeListing(listing.listingId);
            void refreshNotificationBadge();
            await loadListings();
          } catch (err) {
            showFeedback(localizedApiError(err.code), true);
            closeBtn.disabled = false;
          }
        });

        actions.append(editBtn, closeBtn);
      }

      card.append(header, meta, actions);
      container.append(card);
    }
  } catch (err) {
    container.replaceChildren();
    showFeedback(localizedApiError(err.code), true);
  }
}

async function initMyListings() {
  const farmer = await initFarmerPortalShell({ activeNav: 'listings', backHref: '/farmer/pages/dashboard.html' });
  if (!farmer) return;

  for (const btn of document.querySelectorAll('.tab-btn[data-status]')) {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.status;
      for (const b of document.querySelectorAll('.tab-btn[data-status]')) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      }
      void loadListings();
    });
  }

  document.getElementById('close-view-modal')?.addEventListener('click', () => {
    document.getElementById('view-listing-modal').hidden = true;
  });

  document.getElementById('close-edit-modal')?.addEventListener('click', () => {
    document.getElementById('edit-listing-modal').hidden = true;
    editingListingId = null;
  });

  document.getElementById('edit-listing-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!editingListingId) return;
    const errEl = document.getElementById('edit-modal-error');
    errEl.hidden = true;

    const payload = {
      availableQuantityKg: Number(document.getElementById('edit-qty').value),
      qualityGrade: document.getElementById('edit-grade').value,
      minPricePerKg: Number(document.getElementById('edit-min-price').value),
      maxPricePerKg: Number(document.getElementById('edit-max-price').value),
      location: document.getElementById('edit-location').value.trim(),
    };
    if (!Number.isFinite(payload.availableQuantityKg) || payload.availableQuantityKg < 0) {
      errEl.textContent = t('farmer.error.invalid_quantity');
      errEl.hidden = false;
      return;
    }
    if (!Number.isFinite(payload.minPricePerKg) || payload.minPricePerKg <= 0 || !Number.isFinite(payload.maxPricePerKg) || payload.maxPricePerKg < payload.minPricePerKg) {
      errEl.textContent = t('farmer.error.invalid_price_range');
      errEl.hidden = false;
      return;
    }
    if (!payload.location) {
      errEl.textContent = t('farmer.error.required');
      errEl.hidden = false;
      return;
    }

    try {
      await FarmerApi.updateListing(editingListingId, payload);
      document.getElementById('edit-listing-modal').hidden = true;
      editingListingId = null;
      await loadListings();
    } catch (err) {
      errEl.textContent = localizedApiError(err.code);
      errEl.hidden = false;
    }
  });

  await loadListings();
}

void initMyListings();
