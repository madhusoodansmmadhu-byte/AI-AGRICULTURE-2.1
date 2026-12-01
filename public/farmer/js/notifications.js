import { FarmerApi, formatDate, startPortalPolling, t } from './farmer-api.js';
import { initFarmerPortalShell, refreshNotificationBadge } from './portal-shell.js';

function relatedDestination(type) {
  switch (type) {
    case 'new_bid':
    case 'bid_accepted':
    case 'bid_rejected':
      return '/farmer/pages/received-bids.html';
    case 'listing_published':
    case 'listing_closed':
      return '/farmer/pages/my-listings.html';
    case 'requirement_response':
      return '/farmer/pages/buyer-requirements.html';
    case 'transaction_created':
      return '/farmer/pages/transactions.html';
    case 'wallet_payment_received':
    case 'wallet_withdrawn':
      return '/farmer/pages/wallet.html';
    default:
      return '/farmer/pages/dashboard.html';
  }
}

async function loadNotifications() {
  const container = document.getElementById('notifications-container');
  container.replaceChildren();

  try {
    const { notifications } = await FarmerApi.listNotifications();
    void refreshNotificationBadge();

    if (!notifications || notifications.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = t('farmer.notifications.empty');
      container.append(empty);
      return;
    }

    for (const item of notifications) {
      const card = document.createElement('article');
      card.className = 'record-card';
      if (!item.read) {
        card.style.borderColor = 'var(--primary)';
        card.style.background = 'var(--light-blue)';
      }

      const header = document.createElement('div');
      header.className = 'record-header';
      const body = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = t(item.localizedMessageKey);
      const sub = document.createElement('div');
      sub.className = 'supporting';
      sub.textContent = `${formatDate(item.createdAt)} · ${item.relatedRecordId}`;
      body.append(title, sub);

      const badge = document.createElement('span');
      badge.className = item.read ? 'badge badge-muted' : 'badge badge-demo';
      badge.textContent = item.read ? t('farmer.notifications.read_badge') : t('farmer.notifications.unread_badge');

      header.append(body, badge);

      const actions = document.createElement('div');
      actions.className = 'record-actions';

      const link = document.createElement('a');
      link.className = 'button button-secondary';
      link.href = relatedDestination(item.type);
      link.textContent = t('farmer.notifications.open_link');
      actions.append(link);

      if (!item.read) {
        const markBtn = document.createElement('button');
        markBtn.type = 'button';
        markBtn.className = 'button button-outline';
        markBtn.textContent = t('farmer.notifications.mark_read');
        markBtn.addEventListener('click', async () => {
          markBtn.disabled = true;
          await FarmerApi.markNotificationRead(item.notificationId);
          await loadNotifications();
        });
        actions.append(markBtn);
      }

      card.append(header, actions);
      container.append(card);
    }
  } catch {
    const err = document.createElement('div');
    err.className = 'notice notice-error';
    err.textContent = t('farmer.error.generic');
    container.append(err);
  }
}

async function initNotifications() {
  const farmer = await initFarmerPortalShell({ activeNav: 'notifications', backHref: '/farmer/pages/dashboard.html' });
  if (!farmer) return;

  document.getElementById('mark-all-read-btn')?.addEventListener('click', async () => {
    await FarmerApi.markAllNotificationsRead();
    await loadNotifications();
  });

  await loadNotifications();
  startPortalPolling(loadNotifications);
}

void initNotifications();
