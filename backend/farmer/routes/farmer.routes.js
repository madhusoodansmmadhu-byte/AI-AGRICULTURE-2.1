import express from 'express';
import { createRequireFarmerAuth } from '../middleware/farmer-auth.middleware.js';
import { createFarmerPortalController } from '../controllers/farmer-portal.controller.js';
import { createFarmerWalletRouter } from '../../wallet/routes/wallet.routes.js';

export function createFarmerPortalRouter({ storage, sessions, marketplace, wallet }) {
  const requireFarmerAuth = createRequireFarmerAuth({ sessions, storage });
  const controller = createFarmerPortalController({ storage, marketplace });

  const router = express.Router();
  router.use(requireFarmerAuth);
  if (wallet) {
    router.use('/wallet', createFarmerWalletRouter({ wallet }));
  }

  router.get('/dashboard', controller.dashboard);
  router.get('/profile', controller.profile);
  router.patch('/profile', controller.updateProfile);

  router.get('/listings', controller.listListings);
  router.post('/listings', controller.createListing);
  router.patch('/listings/:listingId', controller.updateListing);
  router.post('/listings/:listingId/close', controller.closeListing);

  router.get('/bids', controller.listBids);
  router.post('/bids/:bidId/accept', controller.acceptBid);
  router.post('/bids/:bidId/reject', controller.rejectBid);

  router.get('/buyer-requirements', controller.listRequirements);
  router.post('/buyer-requirements/:requirementId/respond', controller.respondToRequirement);

  router.get('/transactions', controller.listTransactions);

  router.get('/notifications', controller.listNotifications);
  router.patch('/notifications/:notificationId/read', controller.markNotificationRead);
  router.post('/notifications/read-all', controller.markAllNotificationsRead);

  return router;
}
