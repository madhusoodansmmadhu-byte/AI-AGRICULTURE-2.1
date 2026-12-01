import { Assistant } from '/ai-assistant/assistant.js';
import { BuyerApi, formatINR, localizedApiError, startPortalPolling, t, vegName } from './buyer-api.js';
import { initBuyerPortalShell } from './portal-shell.js';

let selectedVeg = 'all';

function renderCategoryTabs(vegetables) {
  const container = document.getElementById('veg-category-tabs');
  if (!container) return;
  container.replaceChildren();

  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = 'tab-btn';
  allBtn.dataset.veg = 'all';
  allBtn.setAttribute('aria-pressed', selectedVeg === 'all' ? 'true' : 'false');
  allBtn.textContent = t('buyer.browse.tab_all', {}, 'All');
  container.append(allBtn);

  for (const veg of vegetables) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab-btn';
    btn.dataset.veg = veg.vegetableId;
    btn.setAttribute('aria-pressed', selectedVeg === veg.vegetableId ? 'true' : 'false');
    btn.textContent = vegName(veg);
    container.append(btn);
  }

  for (const btn of container.querySelectorAll('.tab-btn[data-veg]')) {
    btn.addEventListener('click', () => {
      selectedVeg = btn.dataset.veg;
      for (const b of container.querySelectorAll('.tab-btn[data-veg]')) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      }
      if (selectedVeg !== 'all') {
        void Assistant.speak('buyer.browse.veg_selected');
      }
      Assistant.updatePageContext?.({ vegetableId: selectedVeg !== 'all' ? selectedVeg : null });
      void loadListings();
    });
  }
}

function currentFilters() {
  return {
    q: document.getElementById('market-search')?.value.trim() || '',
    vegetableId: selectedVeg,
    location: document.getElementById('filter-location')?.value.trim() || '',
    qualityGrade: document.getElementById('filter-quality')?.value || 'all',
    minPrice: document.getElementById('filter-min-price')?.value || '',
    maxPrice: document.getElementById('filter-max-price')?.value || '',
    minQty: document.getElementById('filter-min-qty')?.value || '',
    sort: document.getElementById('filter-sort')?.value || 'recent',
  };
}

function renderListings(listings) {
  const container = document.getElementById('marketplace-listings');
  if (!container) return;
  container.replaceChildren();

  if (!listings || listings.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const p = document.createElement('p');
    p.textContent = t('buyer.browse.empty', {}, 'No matching active vegetable listings found.');
    const reqLink = document.createElement('a');
    reqLink.className = 'button button-primary';
    reqLink.href = '/buyer/pages/create-requirement.html';
    reqLink.textContent = t('buyer.requirements.create_btn', {}, 'Publish Requirement');
    empty.append(p, reqLink);
    container.append(empty);
    return;
  }

  for (const item of listings) {
    const card = document.createElement('article');
    card.className = 'record-card';

    const header = document.createElement('div');
    header.className = 'record-header';
    const left = document.createElement('div');
    left.className = 'record-title-wrap';
    const img = document.createElement('img');
    img.className = 'veg-thumb-md';
    img.src = item.vegetable?.image || '/farmer/assets/vegetables/tomato.svg';
    img.alt = '';
    const info = document.createElement('div');
    const title = document.createElement('h2');
    title.className = 'panel-title';
    title.textContent = vegName(item.vegetable) || item.vegetableId;
    const sub = document.createElement('div');
    sub.className = 'supporting';
    sub.textContent = `${t('buyer.browse.by_farmer', { name: item.farmer?.publicName || item.farmerId })} (${item.farmerId})`;
    info.append(title, sub);
    left.append(img, info);

    const gradeBadge = document.createElement('span');
    gradeBadge.className = 'badge badge-demo';
    gradeBadge.textContent = item.qualityGrade;
    header.append(left, gradeBadge);

    const meta = document.createElement('div');
    meta.className = 'record-meta-grid';
    for (const [lbl, val, isPrice] of [
      [t('buyer.browse.available_qty', {}, 'Available'), `${item.availableQuantityKg} kg`, false],
      [t('buyer.browse.expected_price', {}, 'Farmer Price'), `${formatINR(item.minPricePerKg)} – ${formatINR(item.maxPricePerKg)}/kg`, true],
      [t('buyer.browse.location_label', {}, 'Location'), item.location, false],
    ]) {
      const m = document.createElement('div');
      m.className = 'meta-item';
      const l = document.createElement('span');
      l.className = 'meta-label';
      l.textContent = lbl;
      const v = document.createElement('span');
      v.className = isPrice ? 'meta-val price-highlight' : 'meta-val';
      v.textContent = val;
      m.append(l, v);
      meta.append(m);
    }

    const actions = document.createElement('div');
    actions.className = 'record-actions';

    const detailsLink = document.createElement('a');
    detailsLink.className = 'button button-outline';
    detailsLink.href = `/buyer/pages/vegetable-details.html?listingId=${encodeURIComponent(item.listingId)}`;
    detailsLink.textContent = t('buyer.browse.view_details', {}, 'View Details');

    const bidLink = document.createElement('a');
    bidLink.className = 'button button-primary';
    bidLink.href = `/buyer/pages/place-bid.html?listingId=${encodeURIComponent(item.listingId)}`;
    bidLink.textContent = t('buyer.browse.place_bid', {}, 'Place Bid');

    actions.append(detailsLink, bidLink);
    card.append(header, meta, actions);
    container.append(card);
  }
}

async function loadListings() {
  const errEl = document.getElementById('browse-error');
  if (errEl) errEl.hidden = true;
  try {
    const { listings } = await BuyerApi.listListings(currentFilters());
    renderListings(listings);
  } catch (err) {
    if (errEl) {
      errEl.textContent = localizedApiError(err.code);
      errEl.hidden = false;
    }
    throw err;
  }
}

async function initBrowse() {
  const buyer = await initBuyerPortalShell({ activeNav: 'browse', backHref: '/buyer/pages/dashboard.html' });
  if (!buyer) return;

  const params = new URLSearchParams(location.search);
  const initialVeg = params.get('veg');
  if (initialVeg) {
    selectedVeg = initialVeg;
    Assistant.updatePageContext?.({ vegetableId: initialVeg });
  }

  const searchInput = document.getElementById('market-search');
  if (searchInput) {
    searchInput.placeholder = t('buyer.browse.search_placeholder', {}, 'Search vegetables, location, farmer...');
  }

  try {
    const { vegetables } = await BuyerApi.vegetables();
    renderCategoryTabs(vegetables || []);
  } catch {}

  const filterBtn = document.getElementById('toggle-filters-btn');
  const filterPanel = document.getElementById('market-filters-panel');
  filterBtn?.addEventListener('click', () => {
    const nextHidden = !filterPanel.hidden;
    filterPanel.hidden = nextHidden;
    filterBtn.setAttribute('aria-expanded', nextHidden ? 'false' : 'true');
  });

  let debounceTimer = null;
  const triggerSearch = () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => { void loadListings(); }, 180);
  };

  for (const id of ['market-search', 'filter-location', 'filter-min-price', 'filter-max-price', 'filter-min-qty']) {
    document.getElementById(id)?.addEventListener('input', triggerSearch);
  }
  for (const id of ['filter-quality', 'filter-sort']) {
    document.getElementById(id)?.addEventListener('change', () => { void loadListings(); });
  }

  try {
    await loadListings();
  } catch {}

  startPortalPolling(loadListings);
}

void initBrowse();
