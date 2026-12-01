import { SESSION_COOKIE_NAME } from '../../shared/services/session.service.js';
import { sanitizeFarmerProfile } from '../services/farmer-auth.service.js';

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const index = part.indexOf('=');
    if (index <= 0) continue;
    const key = part.slice(0, index).trim();
    const val = part.slice(index + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

export function extractSessionToken(request) {
  const cookies = parseCookies(request.headers?.cookie);
  return cookies[SESSION_COOKIE_NAME] ?? null;
}

export function requireDemoMode(_request, response, next) {
  if (process.env.DEMO_MODE !== 'true') {
    return response.status(403).json({ error: 'demo_mode_disabled' });
  }
  return next();
}

export function createRequireFarmerAuth({ sessions, storage }) {
  return async function requireFarmerAuth(request, response, next) {
    try {
      const token = extractSessionToken(request);
      if (!token) {
        return response.status(401).json({ error: 'unauthenticated' });
      }
      const session = await sessions.validateSession(token);
      if (!session) {
        return response.status(401).json({ error: 'unauthenticated' });
      }
      const farmer = await storage.findFarmerById(session.farmerId);
      if (!farmer) {
        return response.status(401).json({ error: 'unauthenticated' });
      }
      request.farmerSession = session;
      request.farmer = farmer;
      request.farmerProfile = sanitizeFarmerProfile(farmer);
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
