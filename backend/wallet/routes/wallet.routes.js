import express from 'express';
import {
  createBuyerWalletController,
  createFarmerWalletController,
} from '../controllers/wallet.controller.js';

export function createFarmerWalletRouter({ wallet }) {
  const controller = createFarmerWalletController({ wallet });
  const router = express.Router();

  router.get('/', controller.summary);
  router.get('/history', controller.history);
  router.post('/withdraw', controller.withdraw);
  router.get('/receipts/:receiptId', controller.receipt);

  return router;
}

export function createBuyerWalletRouter({ wallet }) {
  const controller = createBuyerWalletController({ wallet });
  const router = express.Router();

  router.get('/', controller.summary);
  router.get('/history', controller.history);
  router.post('/recharge', controller.recharge);
  router.post('/withdraw', controller.rejectBuyerWithdraw);
  router.get('/reservations', controller.reservations);
  router.get('/receipts/:receiptId', controller.receipt);

  return router;
}
