import express from 'express';
import { createRequireBuyerAuth } from '../middleware/buyer-auth.middleware.js';
import { createBuyerPortalController } from '../controllers/buyer-portal.controller.js';
import { createBuyerWalletRouter } from '../../wallet/routes/wallet.routes.js';

export function createBuyerPortalRouter({ buyerStorage, buyerSessions, marketplace, wallet }) {
  const requireBuyerAuth = createRequireBuyerAuth({ buyerSessions, buyerStorage });
  const controller = createBuyerPortalController({ buyerStorage, marketplace });

  const router = express.Router();
  router.use(requireBuyerAuth);
  if (wallet) {
    router.use('/wallet', createBuyerWalletRouter({ wallet }));
  }

  router.get('/dashboard', controller.dashboard);
  router.get('/profile', controller.profile);
  router.patch('/profile', controller.updateProfile);

  router.get('/listings', controller.listListings);
  router.get('/listings/:listingId', controller.getListingDetails);

  router.get('/bids', controller.listBids);
  router.post('/bids', controller.submitBid);

  router.get('/transactions', controller.listTransactions);

  router.get('/requirements', controller.listRequirements);
  router.post('/requirements', controller.createRequirement);
  router.get('/requirements/:requirementId', controller.getRequirement);
  router.patch('/requirements/:requirementId', controller.updateRequirement);
  router.post('/requirements/:requirementId/close', controller.closeRequirement);
  router.get('/requirements/:requirementId/responses', controller.listRequirementResponses);

  router.get('/notifications', controller.listNotifications);
  router.patch('/notifications/:notificationId/read', controller.markNotificationRead);
  router.post('/notifications/read-all', controller.markAllNotificationsRead);

  return router;
}
