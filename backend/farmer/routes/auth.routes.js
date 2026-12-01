import express from 'express';
import { FarmerStorageService } from '../services/farmer-storage.service.js';
import { DemoVerificationService } from '../../ai/verification/demo-verification.service.js';
import { SessionService } from '../../shared/services/session.service.js';
import { FarmerAuthService } from '../services/farmer-auth.service.js';
import { createFarmerAuthController } from '../controllers/auth.controller.js';
import { requireDemoMode } from '../middleware/farmer-auth.middleware.js';

export function createFarmerAuthRouter(deps = {}) {
  const storage = deps.storage ?? new FarmerStorageService();
  const verification = deps.verification ?? new DemoVerificationService();
  const sessions = deps.sessions ?? new SessionService();
  const authService = new FarmerAuthService({ storage, verification, sessions, wallet: deps.wallet ?? null });
  const controller = createFarmerAuthController(authService, sessions, deps.conversationService);

  const router = express.Router();
  router.post('/aadhaar/validate', requireDemoMode, controller.validateAadhaar);
  router.post('/face/verify', requireDemoMode, controller.verifyFace);
  router.post('/otp/send', requireDemoMode, controller.sendOtp);
  router.post('/otp/verify', requireDemoMode, controller.verifyOtp);
  router.post('/register', requireDemoMode, controller.register);
  router.post('/login', requireDemoMode, controller.login);
  router.get('/me', controller.me);
  router.post('/logout', controller.logout);
  return router;
}

export const farmerAuthRouter = createFarmerAuthRouter();
