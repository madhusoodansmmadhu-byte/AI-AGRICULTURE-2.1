import { Assistant } from '/ai-assistant/assistant.js';
import { FarmerApi, formatINR, localizedApiError, startPortalPolling, t, vegName } from './farmer-api.js';
import { initFarmerPortalShell, refreshNotificationBadge } from './portal-shell.js';

let filterListingId = null;

function showFeedback(text, isError = false) {
  const el = document.getElementById('bids-feedback');
  el.textContent = text;
  el.className = isError ? 'notice notice-error' : 'notice notice-success';
  el.hidden = false;
}

function bidStatusBadge({ status, eligible }) {
  const span = document.createElement('span');
  if (status === 'accepted') {
    span.className = 'badge badge-success';
    span.textContent = t('farmer.bids.status_accepted');
  } else if (status === 'rejected') {
    span.className = 'badge badge-danger';
    span.textContent = t('farmer.bids.status_rejected');
  } else if (eligible === false) {
    span.className = 'badge badge-muted';
    span.textContent = t('farmer.bids.status_invalidated');
  } else {
    span.className = 'badge badge-warning';
    span.textContent = t('farmer.bids.status_pending');
  }
  return span;
}

async function loadBids() {
  const container = document.getElementById('bids-container');
  container.replaceChildren();

  try {
    const [bidsRes, txnsRes] = await Promise.all([
      FarmerApi.listBids({ listingId: filterListingId }),
      FarmerApi.listTransactions(),
    ]);

    const acceptedTotal = (txnsRes.transactions || [])
      .filter((tx) => tx.status === 'completed')
      .reduce((sum, tx) => sum + Number(tx.totalAmount || 0), 0);
    document.getElementById('bids-accepted-total').textContent = formatINR(acceptedTotal);

    const bids = bidsRes.bids || [];
    Assistant.updatePageContext?.({
      listingId: filterListingId || bids[0]?.listingId || null,
      vegetableId: bids[0]?.vegetableId || null,
    });
    if (bids.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const p = document.createElement('p');
      p.textContent = t('farmer.bids.empty');
      empty.append(p);
      container.append(empty);
      return;
    }

    // Group bids by listingId
    const groups = new Map();
    for (const bid of bids) {
      const key = bid.listingId;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(bid);
    }

    for (const [, groupBids] of groups) {
      const sample = groupBids[0];
      const listing = sample.listing;
      const veg = sample.vegetable;

      const section = document.createElement('section');
      section.className = 'panel-card';

      const header = document.createElement('div');
      header.className = 'record-header';
      const titleWrap = document.createElement('div');
      titleWrap.className = 'record-title-wrap';
      const img = document.createElement('img');
      img.className = 'veg-thumb-md';
      img.src = veg?.image || '/farmer/assets/vegetables/tomato.svg';
      img.alt = '';
      const info = document.createElement('div');
      const title = document.createElement('h2');
      title.className = 'panel-title';
      title.textContent = vegName(veg) || listing?.vegetableId || sample.listingId;
      const sub = document.createElement('div');
      sub.className = 'supporting';
      if (listing) {
        sub.textContent = `${t('farmer.bids.listed_qty')}: ${listing.initialQuantityKg} kg · ${t('farmer.bids.remaining_qty')}: ${listing.availableQuantityKg} kg · ${t('farmer.bids.price_range')}: ${formatINR(listing.minPricePerKg)}–${formatINR(listing.maxPricePerKg)}/kg`;
      }
      info.append(title, sub);
      titleWrap.append(img, info);
      header.append(titleWrap);
      section.append(header);

      const bidList = document.createElement('div');
      bidList.className = 'records-list';

      for (const bid of groupBids) {
        const card = document.createElement('article');
        card.className = 'record-card record-card-nested';

        const rowHead = document.createElement('div');
        rowHead.className = 'record-header';
        const buyerEl = document.createElement('div');
        const buyerLabel = document.createElement('strong');
        buyerLabel.textContent = `${t('farmer.bids.buyer')}: ${bid.buyer?.businessName || bid.buyerId}`;
        buyerEl.append(buyerLabel);
        rowHead.append(buyerEl, bidStatusBadge(bid));

        const meta = document.createElement('div');
        meta.className = 'record-meta-grid';
        for (const [lbl, val] of [
          [t('farmer.bids.requested_qty'), `${bid.requestedQuantityKg} kg`],
          [t('farmer.bids.offer_price'), `${formatINR(bid.offerPricePerKg)}/kg`],
          [t('farmer.bids.total_value'), formatINR(bid.totalOfferValue)],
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

        card.append(rowHead, meta);

        if (bid.status === 'pending' && !bid.eligible && bid.validationIssue) {
          const warn = document.createElement('div');
          warn.className = 'notice notice-error';
          warn.textContent = bid.validationIssue === 'insufficient_stock'
            ? t('farmer.bids.out_of_stock_warn')
            : bid.validationIssue === 'out_of_price_range'
              ? t('farmer.bids.out_of_range_warn')
              : t('farmer.error.generic');
          card.append(warn);
        }

        if (bid.status === 'pending') {
          const actions = document.createElement('div');
          actions.className = 'record-actions';

          const acceptBtn = document.createElement('button');
          acceptBtn.type = 'button';
          acceptBtn.className = 'button button-success';
          acceptBtn.textContent = t('farmer.bids.accept_btn');
          acceptBtn.disabled = !bid.eligible;

          const rejectBtn = document.createElement('button');
          rejectBtn.type = 'button';
          rejectBtn.className = 'button button-reject';
          rejectBtn.textContent = t('farmer.bids.reject_btn');

          acceptBtn.addEventListener('click', async () => {
            acceptBtn.disabled = true;
            rejectBtn.disabled = true;
            try {
              await FarmerApi.acceptBid(bid.bidId);
              void refreshNotificationBadge();
              showFeedback(t('farmer.bid_accepted'));
              void Assistant.speak('farmer.bid_accepted');
              await loadBids();
            } catch (err) {
              showFeedback(localizedApiError(err.code), true);
              if (err.code === 'insufficient_stock') {
                void Assistant.speak('farmer.error.insufficient_stock');
              }
              await loadBids();
            }
          });

          rejectBtn.addEventListener('click', async () => {
            acceptBtn.disabled = true;
            rejectBtn.disabled = true;
            try {
              await FarmerApi.rejectBid(bid.bidId);
              void refreshNotificationBadge();
              showFeedback(t('farmer.bid_rejected'));
              void Assistant.speak('farmer.bid_rejected');
              await loadBids();
            } catch (err) {
              showFeedback(localizedApiError(err.code), true);
              await loadBids();
            }
          });

          actions.append(acceptBtn, rejectBtn);
          card.append(actions);
        }

        bidList.append(card);
      }

      section.append(bidList);
      container.append(section);
    }
  } catch (err) {
    showFeedback(localizedApiError(err.code), true);
  }
}

async function initReceivedBids() {
  const farmer = await initFarmerPortalShell({ activeNav: 'bids', backHref: '/farmer/pages/dashboard.html' });
  if (!farmer) return;
  filterListingId = new URLSearchParams(location.search).get('listingId') || null;
  await loadBids();
  startPortalPolling(async () => {
    await loadBids();
    void refreshNotificationBadge();
  });
}

void initReceivedBids();
