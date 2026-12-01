import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { fileURLToPath } from 'node:url';
import { voiceRouter } from './ai/voice/voice.routes.js';
import { createAiConversationRouter } from './ai/conversation/conversation.routes.js';
import { createTranscriptionRouter } from './ai/speech-to-text/transcription.routes.js';
import { createFarmerAuthRouter } from './farmer/routes/auth.routes.js';
import { createFarmerPortalRouter } from './farmer/routes/farmer.routes.js';
import { createBuyerAuthRouter } from './buyer/routes/auth.routes.js';
import { createBuyerPortalRouter } from './buyer/routes/buyer.routes.js';
import { createAgricultureRouter } from './agriculture/routes/agriculture.routes.js';
import { createAppServices } from './shared/services/app-services.js';

export function createApp(overrides = {}) {
  const instance = express();
  const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url));
  const services = createAppServices(overrides);
  instance.locals.services = services;

  instance.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        mediaSrc: ["'self'", 'blob:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        // Localhost serves HTTP. Retain Helmet's HTTPS upgrade in production.
        ...(process.env.NODE_ENV === 'production' ? {} : { upgradeInsecureRequests: null }),
      },
    },
  }));
  instance.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false }));
  instance.get('/api/health', (_request, response) => response.json({ status: 'ok' }));
  // Mount bounded binary audio transcription route before the 16kb JSON parser
  instance.use('/api/ai', createTranscriptionRouter(services));
  instance.use(express.json({ limit: '16kb' }));
  instance.use('/api/voice', voiceRouter);
  instance.use('/api/ai', createAiConversationRouter(services));
  instance.use('/api/farmer/auth', createFarmerAuthRouter(services));
  instance.use('/api/farmer', createFarmerPortalRouter(services));
  instance.use('/api/buyer/auth', createBuyerAuthRouter(services));
  instance.use('/api/buyer', createBuyerPortalRouter(services));
  instance.use('/api/agriculture', createAgricultureRouter(services));
  instance.use(express.static(publicDirectory, { dotfiles: 'ignore' }));
  instance.use((_request, response) => response.status(404).json({ error: 'not_found' }));
  instance.use((error, _request, response, next) => {
    if (response.headersSent) return next(error);
    const status = error.status >= 400 && error.status < 600 ? error.status : 500;
    response.status(status).json({ error: status === 404 ? 'not_found' : 'request_failed' });
  });

  return instance;
}

export const app = createApp();
