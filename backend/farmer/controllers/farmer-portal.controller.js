import { createAppError } from '../../shared/services/json-store.service.js';
import { sanitizeFarmerProfile } from '../services/farmer-auth.service.js';

function cleanText(value, maxLength = 80) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/[<>]/g, '').slice(0, maxLength);
}

function handleError(response, error) {
  const status = error?.status >= 400 && error?.status < 600 ? error.status : 500;
  return response.status(status).json({
    error: error?.code ?? 'request_failed',
  });
}

export function createFarmerPortalController({ storage, marketplace }) {
  return {
    async dashboard(request, response) {
      try {
        const summary = await marketplace.getDashboardSummary(request.farmerProfile);
        return response.json(summary);
      } catch (error) {
        return handleError(response, error);
      }
    },

    profile(request, response) {
      const aadhaar = String(request.farmer?.demoAadhaar || '');
      const maskedDemoAadhaar = aadhaar.length === 12 ? `XXXX-XXXX-${aadhaar.slice(-4)}` : 'XXXX-XXXX-XXXX';
      return response.json({
        farmer: {
          ...request.farmerProfile,
          maskedDemoAadhaar,
        },
      });
    },

    async updateProfile(request, response) {
      try {
        const body = request.body ?? {};
        const updates = {};

        if (body.fullName !== undefined) {
          const fullName = cleanText(body.fullName, 100);
          if (!fullName) throw createAppError(400, 'invalid_full_name', 'Full name is required.');
          updates.fullName = fullName;
        }
        if (body.mobile !== undefined) {
          const mobile = typeof body.mobile === 'string' ? body.mobile.trim() : '';
          if (!/^\d{10}$/.test(mobile)) {
            throw createAppError(400, 'invalid_mobile', 'Enter a 10-digit demo mobile number.');
          }
          updates.mobile = mobile;
        }
        if (body.state !== undefined) {
          const state = cleanText(body.state, 60);
          if (!state) throw createAppError(400, 'invalid_state', 'State is required.');
          updates.state = state;
        }
        if (body.district !== undefined) {
          const district = cleanText(body.district, 60);
          if (!district) throw createAppError(400, 'invalid_district', 'District is required.');
          updates.district = district;
        }
        if (body.taluk !== undefined) {
          const taluk = cleanText(body.taluk, 60);
          if (!taluk) throw createAppError(400, 'invalid_taluk', 'Taluk is required.');
          updates.taluk = taluk;
        }
        if (body.village !== undefined) {
          const village = cleanText(body.village, 80);
          if (!village) throw createAppError(400, 'invalid_village', 'Village or town is required.');
          updates.village = village;
        }
        if (body.preferredLanguage !== undefined) {
          if (!['kn', 'en', 'hi'].includes(body.preferredLanguage)) {
            throw createAppError(400, 'invalid_language', 'Preferred language must be kn, en, or hi.');
          }
          updates.preferredLanguage = body.preferredLanguage;
        }

        const updated = await storage.updateFarmer(request.farmer.farmerId, updates);
        const aadhaar = String(updated.demoAadhaar || '');
        return response.json({
          farmer: {
            ...sanitizeFarmerProfile(updated),
            maskedDemoAadhaar: aadhaar.length === 12 ? `XXXX-XXXX-${aadhaar.slice(-4)}` : 'XXXX-XXXX-XXXX',
          },
        });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async listListings(request, response) {
      try {
        const status = typeof request.query?.status === 'string' ? request.query.status : 'all';
        const listings = await marketplace.listFarmerListings(request.farmer.farmerId, { status });
        return response.json({ listings });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async createListing(request, response) {
      try {
        const listing = await marketplace.createListing(request.farmer.farmerId, request.body ?? {});
        return response.status(201).json({ listing });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async updateListing(request, response) {
      try {
        const listing = await marketplace.updateListing(
          request.farmer.farmerId,
          request.params.listingId,
          request.body ?? {},
        );
        return response.json({ listing });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async closeListing(request, response) {
      try {
        const listing = await marketplace.closeListing(request.farmer.farmerId, request.params.listingId);
        return response.json({ listing });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async listBids(request, response) {
      try {
        const listingId = typeof request.query?.listingId === 'string' ? request.query.listingId : undefined;
        const status = typeof request.query?.status === 'string' ? request.query.status : undefined;
        const bids = await marketplace.listFarmerBids(request.farmer.farmerId, { listingId, status });
        return response.json({ bids });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async acceptBid(request, response) {
      try {
        const result = await marketplace.acceptBid(request.farmer.farmerId, request.params.bidId);
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },

    async rejectBid(request, response) {
      try {
        const result = await marketplace.rejectBid(request.farmer.farmerId, request.params.bidId);
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },

    async listRequirements(request, response) {
      try {
        const filter = request.query?.filter === 'matched' ? 'matched' : 'all';
        const requirements = await marketplace.listBuyerRequirements(request.farmer.farmerId, { filter });
        return response.json({ requirements });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async respondToRequirement(request, response) {
      try {
        const record = await marketplace.respondToRequirement(
          request.farmer.farmerId,
          request.params.requirementId,
          request.body ?? {},
        );
        return response.status(201).json({ response: record });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async listTransactions(request, response) {
      try {
        const transactions = await marketplace.listFarmerTransactions(request.farmer.farmerId);
        return response.json({ transactions });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async listNotifications(request, response) {
      try {
        const data = await marketplace.listNotifications(request.farmer.farmerId);
        return response.json(data);
      } catch (error) {
        return handleError(response, error);
      }
    },

    async markNotificationRead(request, response) {
      try {
        const notification = await marketplace.markNotificationRead(
          request.farmer.farmerId,
          request.params.notificationId,
        );
        return response.json({ notification });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async markAllNotificationsRead(request, response) {
      try {
        const result = await marketplace.markAllNotificationsRead(request.farmer.farmerId);
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },
  };
}
