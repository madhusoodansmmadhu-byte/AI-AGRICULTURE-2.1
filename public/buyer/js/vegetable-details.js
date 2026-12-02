import { gradeLabel } from '/design-system/js/market-labels.js';
import { Assistant } from '/ai-assistant/assistant.js';
import { BuyerApi, formatDate, formatINR, localizedApiError, startPortalPolling, t, vegName } from './buyer-api.js';
import { initBuyerPortalShell } from './portal-shell.js';

let currentListingId = '';

function renderDetails(data) {
  const l = data.listing;
  const m = data.marketReference;

  Assistant.updatePageContext?.({
    listingId: l.listingId,
    vegetableId: l.vegetableId,
  });

  document.getElementById('listing-details-card').hidden = false;
  document.getElementById('detail-veg-img').src = l.vegetable?.image || '/farmer/assets/vegetables/tomato.svg';
  document.getElementById('detail-veg-name').textContent = vegName(l.vegetable) || l.vegetableId;
  document.getElementById('detail-farmer-line').textContent =
    `${t('buyer.details_page.farmer_label', {}, 'Farmer')}: ${l.farmer?.publicName || l.farmerId} (${l.farmerId})`;

  const statusBadge = document.getElementById('detail-status-badge');
  const unavailNotice = document.getElementById('detail-unavailable-notice');
  const bidBtn = document.getElementById('detail-place-bid-btn');

  const isBiddable = l.status === 'active' && Number(l.availableQuantityKg) > 0;
  if (isBiddable) {
    statusBadge.className = 'badge badge-success';
    statusBadge.textContent = t('buyer.details_page.status_active', {}, 'Active');
    unavailNotice.hidden = true;
    bidBtn.hidden = false;
    bidBtn.href = `/buyer/pages/place-bid.html?listingId=${encodeURIComponent(l.listingId)}`;
  } else {
    statusBadge.className = 'badge badge-danger';
    statusBadge.textContent = l.status === 'sold_out'
      ? t('buyer.details_page.status_sold_out', {}, 'Sold Out')
      : t('buyer.details_page.status_closed', {}, 'Closed');
    unavailNotice.textContent = l.status === 'sold_out'
      ? t('buyer.details_page.unavailable_sold_out', {}, 'This listing is sold out and cannot accept new bids.')
      : t('buyer.details_page.unavailable_closed', {}, 'This listing is closed and cannot accept new bids.');
    unavailNotice.hidden = false;
    bidBtn.hidden = true;
  }

  document.getElementById('detail-qty').textContent = `${l.availableQuantityKg} kg`;
  document.getElementById('detail-grade').textContent = gradeLabel(l.qualityGrade);
  document.getElementById('detail-location').textContent = l.location;
  document.getElementById('detail-price-range').textContent = `${formatINR(l.minPricePerKg)} – ${formatINR(l.maxPricePerKg)}/kg`;
  document.getElementById('detail-market-ref').textContent = m
    ? `${formatINR(m.latestPricePerKg)}/kg (${m.marketName}, ${m.latestDate} · Demo)`
    : '—';
  document.getElementById('detail-listed-date').textContent = formatDate(l.createdAt);

  document.getElementById('detail-market-btn').href =
    `/buyer/pages/market-analysis.html?veg=${encodeURIComponent(l.vegetableId)}&listingId=${encodeURIComponent(l.listingId)}`;

  const othersSection = document.getElementById('other-listings-section');
  const othersList = document.getElementById('other-listings-list');
  const others = data.otherActiveListings || [];
  othersList.replaceChildren();

  if (others.length > 0) {
    othersSection.hidden = false;
    for (const item of others) {
      const card = document.createElement('article');
      card.className = 'record-card record-card-nested';
      const head = document.createElement('div');
      head.className = 'record-header';
      const info = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = `${item.farmer?.publicName || item.farmerId} (${item.farmerId}) · ${gradeLabel(item.qualityGrade)}`;
      const sub = document.createElement('div');
      sub.className = 'supporting';
      sub.textContent = `${item.availableQuantityKg} kg · ${formatINR(item.minPricePerKg)}–${formatINR(item.maxPricePerKg)}/kg · ${item.location}`;
      info.append(strong, sub);

      const link = document.createElement('a');
      link.className = 'button button-outline';
      link.href = `/buyer/pages/vegetable-details.html?listingId=${encodeURIComponent(item.listingId)}`;
      link.textContent = t('buyer.browse.view_details', {}, 'View Details');

      head.append(info, link);
      card.append(head);
      othersList.append(card);
    }
  } else {
    othersSection.hidden = true;
  }
}

async function initDetails() {
  const buyer = await initBuyerPortalShell({ activeNav: 'browse', backHref: '/buyer/pages/browse-vegetables.html' });
  if (!buyer) return;

  const params = new URLSearchParams(location.search);
  currentListingId = params.get('listingId') || '';
  const errEl = document.getElementById('details-error');

  if (!currentListingId) {
    errEl.textContent = t('buyer.error.listing_unavailable', {}, 'Selected listing was not found.');
    errEl.hidden = false;
    return;
  }

  async function load() {
    try {
      const data = await BuyerApi.getListingDetails(currentListingId);
      errEl.hidden = true;
      renderDetails(data);
    } catch (err) {
      errEl.textContent = localizedApiError(err.code);
      errEl.hidden = false;
      throw err;
    }
  }

  try {
    await load();
  } catch {
    return;
  }

  startPortalPolling(load);
}

void initDetails();
