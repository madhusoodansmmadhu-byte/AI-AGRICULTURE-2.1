import { initWalletPage } from '/common/wallet/wallet.js';
import { initFarmerPortalShell, refreshNotificationBadge } from './portal-shell.js';

initWalletPage({
  role: 'farmer',
  initShell: initFarmerPortalShell,
  refreshBadges: refreshNotificationBadge,
});
