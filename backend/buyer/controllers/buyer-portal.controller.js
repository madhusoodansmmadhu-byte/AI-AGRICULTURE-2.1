import { createAppError } from '../../shared/services/json-store.service.js';
import { sanitizeBuyerProfile } from '../services/buyer-auth.service.js';

function cleanText(value, maxLength = 80) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/[<>]/g, '').slice(0, maxLength);
}

function handleError(response, error) {
  const status = error?.status >= 400 && error?.status < 600 ? error.status : 500;
  return response.status(status).json({
    error: error?.code ?? 'request_failed',
    ...(error?.details ? { details: error.details } : {}),
  });
}

export function createBuyerPortalController({ buyerStorage, marketplace }) {
  return {
    async dashboard(request, response) {
      try {
        const summary = await marketplace.getBuyerDashboardSummary(request.buyerProfile);
        return response.json(summary);
      } catch (error) {
        return handleError(response, error);
      }
    },

    profile(request, response) {
      return response.json({
        buyer: request.buyerProfile,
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
          if (!village) throw createAppError(400, 'invalid_village', 'Village, town or city is required.');
          updates.village = village;
        }
        if (body.preferredLanguage !== undefined) {
          if (!['kn', 'en', 'hi'].includes(body.preferredLanguage)) {
            throw createAppError(400, 'invalid_language', 'Preferred language must be kn, en, or hi.');
          }
          updates.preferredLanguage = body.preferredLanguage;
        }

        const updated = await buyerStorage.updateBuyer(request.buyer.buyerId, updates);
        return response.json({
          buyer: sanitizeBuyerProfile(updated),
        });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async listListings(request, response) {
      try {
        const listings = await marketplace.listMarketplaceListings({
          q: typeof request.query?.q === 'string' ? request.query.q : '',
          vegetableId: typeof request.query?.vegetableId === 'string' ? request.query.vegetableId : 'all',
          location: typeof request.query?.location === 'string' ? request.query.location : '',
          qualityGrade: typeof request.query?.qualityGrade === 'string' ? request.query.qualityGrade : 'all',
          minPrice: request.query?.minPrice,
          maxPrice: request.query?.maxPrice,
          minQty: request.query?.minQty,
          sort: typeof request.query?.sort === 'string' ? request.query.sort : 'recent',
        });
        return response.json({ listings });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async getListingDetails(request, response) {
      try {
        const details = await marketplace.getMarketplaceListingDetails(request.params.listingId);
        return response.json(details);
      } catch (error) {
        return handleError(response, error);
      }
    },

    async listBids(request, response) {
      try {
        const status = typeof request.query?.status === 'string' ? request.query.status : 'all';
        const bids = await marketplace.listBuyerBids(request.buyer.buyerId, { status });
        return response.json({ bids });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async submitBid(request, response) {
      try {
        const bid = await marketplace.submitBid(request.buyer.buyerId, request.body ?? {});
        return response.status(201).json({ bid });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async listTransactions(request, response) {
      try {
        const transactions = await marketplace.listBuyerTransactions(request.buyer.buyerId);
        return response.json({ transactions });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async listRequirements(request, response) {
      try {
        const filter = typeof request.query?.filter === 'string' ? request.query.filter : 'all';
        const requirements = await marketplace.listBuyerOwnRequirements(request.buyer.buyerId, { filter });
        return response.json({ requirements });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async createRequirement(request, response) {
      try {
        const requirement = await marketplace.createRequirement(request.buyer.buyerId, request.body ?? {});
        return response.status(201).json({ requirement });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async getRequirement(request, response) {
      try {
        const requirement = await marketplace.getBuyerRequirement(request.buyer.buyerId, request.params.requirementId);
        return response.json({ requirement });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async updateRequirement(request, response) {
      try {
        const requirement = await marketplace.updateRequirement(
          request.buyer.buyerId,
          request.params.requirementId,
          request.body ?? {},
        );
        return response.json({ requirement });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async closeRequirement(request, response) {
      try {
        const requirement = await marketplace.closeRequirement(request.buyer.buyerId, request.params.requirementId);
        return response.json({ requirement });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async listRequirementResponses(request, response) {
      try {
        const responses = await marketplace.getRequirementResponsesForBuyer(
          request.buyer.buyerId,
          request.params.requirementId,
        );
        return response.json({ responses });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async listNotifications(request, response) {
      try {
        const data = await marketplace.listBuyerNotifications(request.buyer.buyerId);
        return response.json(data);
      } catch (error) {
        return handleError(response, error);
      }
    },

    async markNotificationRead(request, response) {
      try {
        const notification = await marketplace.markBuyerNotificationRead(
          request.buyer.buyerId,
          request.params.notificationId,
        );
        return response.json({ notification });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async markAllNotificationsRead(request, response) {
      try {
        const result = await marketplace.markAllBuyerNotificationsRead(request.buyer.buyerId);
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },
  };
}
