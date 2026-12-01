import { initWalletPage } from '/common/wallet/wallet.js';
import { initBuyerPortalShell, refreshBuyerNotificationBadge } from './portal-shell.js';

initWalletPage({
  role: 'buyer',
  initShell: initBuyerPortalShell,
  refreshBadges: refreshBuyerNotificationBadge,
});
