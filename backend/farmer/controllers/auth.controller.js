import { extractSessionToken } from '../middleware/farmer-auth.middleware.js';
import { SESSION_COOKIE_NAME } from '../../shared/services/session.service.js';

function handleError(response, error) {
  const status = error?.status >= 400 && error?.status < 600 ? error.status : 500;
  return response.status(status).json({
    error: error?.code ?? 'request_failed',
  });
}

export function createFarmerAuthController(authService, sessionService, conversationService = null) {
  return {
    async validateAadhaar(request, response) {
      try {
        const result = await authService.validateAadhaar(request.body ?? {});
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },

    sendOtp(request, response) {
      try {
        const result = authService.sendOtp(request.body ?? {});
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },

    verifyOtp(request, response) {
      try {
        const result = authService.verifyOtp(request.body ?? {});
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },

    verifyFace(request, response) {
      try {
        const result = authService.verifyFace(request.body ?? {});
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },

    async register(request, response) {
      try {
        const { farmer, session } = await authService.registerFarmer(request.body ?? {});
        response.cookie(SESSION_COOKIE_NAME, session.rawToken, sessionService.cookieOptions(request));
        return response.status(201).json({ farmer, expiresAt: session.expiresAt });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async login(request, response) {
      try {
        const { farmer, session } = await authService.loginFarmer(request.body ?? {});
        response.cookie(SESSION_COOKIE_NAME, session.rawToken, sessionService.cookieOptions(request));
        return response.json({ farmer, expiresAt: session.expiresAt });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async me(request, response) {
      try {
        const token = extractSessionToken(request);
        const farmer = await authService.getCurrentFarmer(token);
        if (!farmer) {
          return response.status(401).json({ error: 'unauthenticated' });
        }
        return response.json({ farmer });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async logout(request, response) {
      try {
        const token = extractSessionToken(request);
        const current = token ? await authService.getCurrentFarmer(token) : null;
        await authService.logoutFarmer(token);
        if (current?.farmerId && conversationService) {
          conversationService.clearByOwner('farmer', current.farmerId);
        }
        response.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
        return response.json({ ok: true });
      } catch (error) {
        return handleError(response, error);
      }
    },
  };
}
