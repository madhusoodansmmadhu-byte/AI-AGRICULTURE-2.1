import express from 'express';
import { BuyerStorageService } from '../services/buyer-storage.service.js';
import { DemoVerificationService } from '../../ai/verification/demo-verification.service.js';
import { BUYER_SESSION_COOKIE_NAME, SessionService, defaultBuyerSessionsPath } from '../../shared/services/session.service.js';
import { BuyerAuthService } from '../services/buyer-auth.service.js';
import { createBuyerAuthController } from '../controllers/auth.controller.js';
import { requireDemoMode } from '../middleware/buyer-auth.middleware.js';

export function createBuyerAuthRouter(deps = {}) {
  const buyerStorage = deps.buyerStorage ?? new BuyerStorageService();
  const verification = deps.verification ?? new DemoVerificationService();
  const buyerSessions = deps.buyerSessions ?? new SessionService({
    sessionsPath: defaultBuyerSessionsPath,
    cookieName: BUYER_SESSION_COOKIE_NAME,
    subjectKey: 'buyerId',
  });
  const authService = new BuyerAuthService({ buyerStorage, verification, buyerSessions, wallet: deps.wallet ?? null });
  const controller = createBuyerAuthController(authService, buyerSessions, deps.conversationService);

  const router = express.Router();
  router.post('/aadhaar/validate', requireDemoMode, controller.validateAadhaar);
  router.post('/otp/send', requireDemoMode, controller.sendOtp);
  router.post('/otp/verify', requireDemoMode, controller.verifyOtp);
  router.post('/register', requireDemoMode, controller.register);
  router.post('/login/otp/send', requireDemoMode, controller.sendLoginOtp);
  router.post('/login', requireDemoMode, controller.login);
  router.get('/me', controller.me);
  router.post('/logout', controller.logout);
  return router;
}
