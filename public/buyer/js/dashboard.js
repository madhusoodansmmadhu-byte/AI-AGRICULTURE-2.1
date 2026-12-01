import { BuyerApi, formatINR, startPortalPolling, t, vegName } from './buyer-api.js';
import { initBuyerPortalShell, refreshBuyerNotificationBadge } from './portal-shell.js';

function renderDashboard(summary) {
  const b = summary.buyer;
  if (b) {
    document.getElementById('welcome-heading').textContent = t('buyer.dashboard.welcome_name', { name: b.fullName }, `Welcome, ${b.fullName}`);
    document.getElementById('buyer-id').textContent = b.buyerId;
    document.getElementById('buyer-location').textContent = `${b.village}, ${b.taluk}, ${b.district}, ${b.state}`;
  }

  const stats = summary.stats || {};
  document.getElementById('stat-pending-bids').textContent = String(stats.pendingBidsCount ?? 0);
  document.getElementById('stat-accepted-bids').textContent = String(stats.acceptedBidsCount ?? 0);
  document.getElementById('stat-purchase-value').textContent = formatINR(stats.totalAcceptedPurchaseValue ?? 0);
  const availBal = summary.wallet?.availableRupees ?? 0;
  const statWalletEl = document.getElementById('stat-wallet-balance');
  if (statWalletEl) statWalletEl.textContent = formatINR(availBal);
  const tileWalletEl = document.getElementById('tile-buyer-wallet-balance');
  if (tileWalletEl) tileWalletEl.textContent = formatINR(availBal);
  document.getElementById('stat-unread-notifs').textContent = String(stats.unreadNotificationsCount ?? 0);

  const grid = document.getElementById('recent-listings-grid');
  if (!grid) return;
  grid.replaceChildren();

  const listings = summary.recentListings || [];
  if (listings.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const p = document.createElement('p');
    p.textContent = t('buyer.browse.empty', {}, 'No active vegetable listings available right now.');
    empty.append(p);
    grid.append(empty);
    return;
  }

  for (const item of listings) {
    const card = document.createElement('article');
    card.className = 'record-card record-card-nested';

    const header = document.createElement('div');
    header.className = 'record-header';
    const left = document.createElement('div');
    left.className = 'record-title-wrap';
    const img = document.createElement('img');
    img.className = 'veg-thumb-md';
    img.src = item.vegetable?.image || '/farmer/assets/vegetables/tomato.svg';
    img.alt = '';
    const info = document.createElement('div');
    const title = document.createElement('h3');
    title.className = 'panel-title';
    title.textContent = vegName(item.vegetable) || item.vegetableId;
    const sub = document.createElement('div');
    sub.className = 'supporting';
    sub.textContent = `${t('buyer.browse.by_farmer', { name: item.farmer?.publicName || item.farmerId })} (${item.farmerId}) · ${item.availableQuantityKg} kg`;
    info.append(title, sub);
    left.append(img, info);

    const price = document.createElement('span');
    price.className = 'price-highlight';
    price.textContent = `${formatINR(item.minPricePerKg)} – ${formatINR(item.maxPricePerKg)}/kg`;

    header.append(left, price);

    const actions = document.createElement('div');
    actions.className = 'record-actions';
    const viewBtn = document.createElement('a');
    viewBtn.className = 'button button-primary';
    viewBtn.href = `/buyer/pages/vegetable-details.html?listingId=${encodeURIComponent(item.listingId)}`;
    viewBtn.textContent = t('buyer.browse.view_and_bid', {}, 'View & Bid');
    actions.append(viewBtn);

    card.append(header, actions);
    grid.append(card);
  }
}

async function initDashboard() {
  const buyer = await initBuyerPortalShell({ activeNav: 'home' });
  if (!buyer) return;

  async function load() {
    const summary = await BuyerApi.dashboard();
    renderDashboard(summary);
    void refreshBuyerNotificationBadge();
  }

  try {
    await load();
  } catch {
    return;
  }

  startPortalPolling(load);
}

void initDashboard();
