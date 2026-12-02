import { listingCard } from './listing-card.js';
import { BuyerApi, formatINR, localizedApiError, startPortalPolling, t, vegName } from './buyer-api.js';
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

  grid.append(...listings.map(listingCard));
}

async function initDashboard() {
  const buyer = await initBuyerPortalShell({ activeNav: 'home' });
  if (!buyer) return;

  void BuyerApi.vegetables().then(({ vegetables }) => {
    const categories = document.getElementById('dashboard-categories');
    for (const veg of vegetables) {
      const link = document.createElement('a');
      link.className = 'tab-btn';
      link.href = '/buyer/pages/browse-vegetables.html?veg=' + encodeURIComponent(veg.vegetableId);
      const image = document.createElement('img');
      image.src = veg.image;
      image.alt = '';
      link.append(image, document.createTextNode(vegName(veg)));
      categories.append(link);
    }
  }).catch(() => { document.getElementById('dashboard-categories').hidden = true; });

  async function load() {
    const summary = await BuyerApi.dashboard();
    renderDashboard(summary);
    void refreshBuyerNotificationBadge();
  }

  try {
    await load();
  } catch (error) {
    const notice = document.getElementById('dashboard-error');
    notice.textContent = localizedApiError(error.code);
    notice.hidden = false;
    return;
  }

  startPortalPolling(load);
}

void initDashboard();
