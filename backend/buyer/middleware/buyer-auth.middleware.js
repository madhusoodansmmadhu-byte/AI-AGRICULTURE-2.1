import { BUYER_SESSION_COOKIE_NAME } from '../../shared/services/session.service.js';
import { parseCookies, requireDemoMode } from '../../farmer/middleware/farmer-auth.middleware.js';
import { sanitizeBuyerProfile } from '../services/buyer-auth.service.js';

export { requireDemoMode };

export function extractBuyerSessionToken(request) {
  const cookies = parseCookies(request.headers?.cookie);
  return cookies[BUYER_SESSION_COOKIE_NAME] ?? null;
}

export function createRequireBuyerAuth({ buyerSessions, buyerStorage }) {
  return async function requireBuyerAuth(request, response, next) {
    try {
      const token = extractBuyerSessionToken(request);
      if (!token) {
        return response.status(401).json({ error: 'unauthenticated' });
      }
      const session = await buyerSessions.validateSession(token);
      if (!session) {
        return response.status(401).json({ error: 'unauthenticated' });
      }
      const buyerId = session.buyerId || session.subjectId;
      const buyer = await buyerStorage.findBuyerById(buyerId);
      if (!buyer) {
        return response.status(401).json({ error: 'unauthenticated' });
      }
      request.buyerSession = session;
      request.buyer = buyer;
      request.buyerProfile = sanitizeBuyerProfile(buyer);
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
