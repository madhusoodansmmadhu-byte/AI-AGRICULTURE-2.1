import { BuyerApi, formatDate, startPortalPolling, t } from './buyer-api.js';
import { initBuyerPortalShell, refreshBuyerNotificationBadge } from './portal-shell.js';

function relatedDestination(type) {
  switch (type) {
    case 'bid_submitted':
    case 'bid_accepted':
    case 'bid_rejected':
    case 'bid_invalidated':
      return '/buyer/pages/my-bids.html';
    case 'demo_purchase_recorded':
      return '/buyer/pages/purchase-history.html';
    case 'requirement_published':
    case 'requirement_response_received':
    case 'requirement_closed':
      return '/buyer/pages/my-requirements.html';
    case 'wallet_recharged':
    case 'wallet_reserved':
    case 'wallet_payment_settled':
    case 'wallet_released':
      return '/buyer/pages/wallet.html';
    default:
      return '/buyer/pages/dashboard.html';
  }
}

async function loadNotifications() {
  const container = document.getElementById('notifications-container');
  container.replaceChildren();

  try {
    const { notifications } = await BuyerApi.listNotifications();
    void refreshBuyerNotificationBadge();

    if (!notifications || notifications.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = t('buyer.notifications.empty', {}, 'No notifications yet.');
      container.append(empty);
      return;
    }

    for (const item of notifications) {
      const card = document.createElement('article');
      card.className = item.read ? 'record-card' : 'record-card record-card-unread';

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
      badge.textContent = item.read
        ? t('buyer.notifications.read_badge', {}, 'Read')
        : t('buyer.notifications.unread_badge', {}, 'Unread');

      header.append(body, badge);

      const actions = document.createElement('div');
      actions.className = 'record-actions';

      const link = document.createElement('a');
      link.className = 'button button-secondary';
      link.href = relatedDestination(item.type);
      link.textContent = t('buyer.notifications.open_link', {}, 'Open');
      actions.append(link);

      if (!item.read) {
        const markBtn = document.createElement('button');
        markBtn.type = 'button';
        markBtn.className = 'button button-outline';
        markBtn.textContent = t('buyer.notifications.mark_read', {}, 'Mark Read');
        markBtn.addEventListener('click', async () => {
          markBtn.disabled = true;
          await BuyerApi.markNotificationRead(item.notificationId);
          await loadNotifications();
        });
        actions.append(markBtn);
      }

      card.append(header, actions);
      container.append(card);
    }
  } catch (err) {
    const notice = document.createElement('div');
    notice.className = 'notice notice-error';
    notice.textContent = t('buyer.error.generic', {}, 'Unable to load notifications.');
    container.append(notice);
    throw err;
  }
}

async function initNotifications() {
  const buyer = await initBuyerPortalShell({ activeNav: 'notifications', backHref: '/buyer/pages/dashboard.html' });
  if (!buyer) return;

  document.getElementById('mark-all-read-btn')?.addEventListener('click', async () => {
    await BuyerApi.markAllNotificationsRead();
    await loadNotifications();
  });

  try {
    await loadNotifications();
  } catch {}

  startPortalPolling(loadNotifications);
}

void initNotifications();
