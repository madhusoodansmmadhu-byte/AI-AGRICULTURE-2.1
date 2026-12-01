import { BUYER_SESSION_COOKIE_NAME } from '../../shared/services/session.service.js';
import { extractBuyerSessionToken } from '../middleware/buyer-auth.middleware.js';

function handleError(response, error) {
  const status = error?.status >= 400 && error?.status < 600 ? error.status : 500;
  return response.status(status).json({
    error: error?.code ?? 'request_failed',
  });
}

export function createBuyerAuthController(authService, sessionService, conversationService = null) {
  return {
    async validateAadhaar(request, response) {
      try {
        const result = await authService.validateAadhaar(request.body ?? {});
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },

    async sendOtp(request, response) {
      try {
        const result = await authService.sendRegistrationOtp(request.body ?? {});
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },

    verifyOtp(request, response) {
      try {
        const result = authService.verifyRegistrationOtp(request.body ?? {});
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },

    async register(request, response) {
      try {
        const { buyer, session } = await authService.registerBuyer(request.body ?? {});
        response.cookie(BUYER_SESSION_COOKIE_NAME, session.rawToken, sessionService.cookieOptions(request));
        return response.status(201).json({ buyer, expiresAt: session.expiresAt });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async sendLoginOtp(request, response) {
      try {
        const result = await authService.sendLoginOtp(request.body ?? {});
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },

    async login(request, response) {
      try {
        const { buyer, session } = await authService.loginBuyer(request.body ?? {});
        response.cookie(BUYER_SESSION_COOKIE_NAME, session.rawToken, sessionService.cookieOptions(request));
        return response.json({ buyer, expiresAt: session.expiresAt });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async me(request, response) {
      try {
        const token = extractBuyerSessionToken(request);
        const buyer = await authService.getCurrentBuyer(token);
        if (!buyer) {
          return response.status(401).json({ error: 'unauthenticated' });
        }
        return response.json({ buyer });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async logout(request, response) {
      try {
        const token = extractBuyerSessionToken(request);
        const current = token ? await authService.getCurrentBuyer(token) : null;
        await authService.logoutBuyer(token);
        if (current?.buyerId && conversationService) {
          conversationService.clearByOwner('buyer', current.buyerId);
        }
        response.clearCookie(BUYER_SESSION_COOKIE_NAME, { path: '/' });
        return response.json({ ok: true });
      } catch (error) {
        return handleError(response, error);
      }
    },
  };
}
