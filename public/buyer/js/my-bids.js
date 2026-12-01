import { BuyerApi, formatDate, formatINR, localizedApiError, startPortalPolling, t, vegName } from './buyer-api.js';
import { initBuyerPortalShell, refreshBuyerNotificationBadge } from './portal-shell.js';

let currentStatus = 'all';

function bidStatusBadge(bid) {
  const span = document.createElement('span');
  if (bid.status === 'accepted') {
    span.className = 'badge badge-success';
    span.textContent = t('buyer.bids.status_accepted', {}, 'Accepted');
  } else if (bid.status === 'rejected') {
    span.className = 'badge badge-danger';
    span.textContent = t('buyer.bids.status_rejected', {}, 'Rejected');
  } else if (!bid.eligible) {
    span.className = 'badge badge-danger';
    span.textContent = t('buyer.bids.status_invalidated', {}, 'Needs Attention / Unavailable');
  } else {
    span.className = 'badge badge-warning';
    span.textContent = t('buyer.bids.status_pending', {}, 'Pending');
  }
  return span;
}

function renderBids(bids) {
  const container = document.getElementById('my-bids-container');
  container.replaceChildren();

  if (!bids || bids.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const p = document.createElement('p');
    p.textContent = t('buyer.bids.empty', {}, 'No bids found in this category.');
    const link = document.createElement('a');
    link.className = 'button button-primary';
    link.href = '/buyer/pages/browse-vegetables.html';
    link.textContent = t('buyer.services.browse_title', {}, 'Browse Vegetables');
    empty.append(p, link);
    container.append(empty);
    return;
  }

  for (const bid of bids) {
    const card = document.createElement('article');
    card.className = 'record-card';

    const header = document.createElement('div');
    header.className = 'record-header';
    const left = document.createElement('div');
    left.className = 'record-title-wrap';
    const img = document.createElement('img');
    img.className = 'veg-thumb-md';
    img.src = bid.vegetable?.image || '/farmer/assets/vegetables/tomato.svg';
    img.alt = '';
    const info = document.createElement('div');
    const title = document.createElement('h2');
    title.className = 'panel-title';
    title.textContent = vegName(bid.vegetable) || bid.listing?.vegetableId || bid.listingId;
    const sub = document.createElement('div');
    sub.className = 'supporting';
    sub.textContent = `${t('buyer.details_page.farmer_label', {}, 'Farmer')}: ${bid.farmer?.publicName || bid.farmerId} (${bid.farmerId}) · ${formatDate(bid.createdAt)}`;
    info.append(title, sub);
    left.append(img, info);

    header.append(left, bidStatusBadge(bid));

    const meta = document.createElement('div');
    meta.className = 'record-meta-grid';
    for (const [lbl, val] of [
      [t('buyer.place_bid.quantity_label', {}, 'Quantity'), `${bid.requestedQuantityKg} kg`],
      [t('buyer.place_bid.offer_price_label', {}, 'Offer Price'), `${formatINR(bid.offerPricePerKg)}/kg`],
      [t('buyer.place_bid.total_offer', {}, 'Total Offer'), formatINR(bid.totalOfferValue)],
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

    card.append(header, meta);

    if (bid.status === 'pending' && !bid.eligible && bid.validationIssue) {
      const warn = document.createElement('div');
      warn.className = 'notice notice-error';
      warn.textContent = bid.validationIssue === 'insufficient_stock'
        ? t('buyer.bids.warn_stock', {}, 'Remaining farmer stock is now lower than your requested quantity.')
        : bid.validationIssue === 'out_of_price_range'
          ? t('buyer.bids.warn_price', {}, 'Farmer updated the listing price range outside your offer.')
          : t('buyer.bids.warn_closed', {}, 'This listing is no longer active.');
      card.append(warn);
    }

    const actions = document.createElement('div');
    actions.className = 'record-actions';
    if (bid.listing) {
      const detailsLink = document.createElement('a');
      detailsLink.className = 'button button-outline';
      detailsLink.href = `/buyer/pages/vegetable-details.html?listingId=${encodeURIComponent(bid.listingId)}`;
      detailsLink.textContent = t('buyer.browse.view_details', {}, 'View Listing');
      actions.append(detailsLink);
    }
    if (bid.status === 'accepted') {
      const histLink = document.createElement('a');
      histLink.className = 'button button-primary';
      histLink.href = '/buyer/pages/purchase-history.html';
      histLink.textContent = t('buyer.services.history_title', {}, 'View Purchase History');
      actions.append(histLink);
    }
    if (actions.children.length > 0) card.append(actions);

    container.append(card);
  }
}

async function loadBids() {
  const errEl = document.getElementById('my-bids-error');
  if (errEl) errEl.hidden = true;
  try {
    const { bids } = await BuyerApi.listBids(currentStatus);
    renderBids(bids);
    void refreshBuyerNotificationBadge();
  } catch (err) {
    if (errEl) {
      errEl.textContent = localizedApiError(err.code);
      errEl.hidden = false;
    }
    throw err;
  }
}

async function initMyBids() {
  const buyer = await initBuyerPortalShell({ activeNav: 'bids', backHref: '/buyer/pages/dashboard.html' });
  if (!buyer) return;

  for (const btn of document.querySelectorAll('.tab-btn[data-status]')) {
    btn.addEventListener('click', () => {
      currentStatus = btn.dataset.status;
      for (const b of document.querySelectorAll('.tab-btn[data-status]')) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      }
      void loadBids();
    });
  }

  try {
    await loadBids();
  } catch {}

  startPortalPolling(loadBids);
}

void initMyBids();
