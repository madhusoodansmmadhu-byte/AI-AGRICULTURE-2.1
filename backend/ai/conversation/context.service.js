import { extractSessionToken } from '../../farmer/middleware/farmer-auth.middleware.js';
import { extractBuyerSessionToken } from '../../buyer/middleware/buyer-auth.middleware.js';
import { createAppError } from '../../shared/services/json-store.service.js';

const PUBLIC_PAGES = new Set([
  'common/language-selection',
  'common/portal-selection',
  'farmer/entry',
  'farmer/register',
  'farmer/aadhaar-verification',
  'farmer/face-verification',
  'farmer/otp-verification',
  'farmer/registration-details',
  'farmer/registration-success',
  'farmer/login',
  'buyer/entry',
  'buyer/register',
  'buyer/aadhaar-verification',
  'buyer/mobile-verification',
  'buyer/otp-verification',
  'buyer/registration-details',
  'buyer/registration-success',
  'buyer/login',
]);

const FARMER_PAGES = new Set([
  'dashboard',
  'sell-vegetables',
  'scan-vegetable',
  'market-prices',
  'create-listing',
  'my-listings',
  'received-bids',
  'buyer-requirements',
  'transactions',
  'wallet',
  'profile',
  'notifications',
]);

const BUYER_PAGES = new Set([
  'dashboard',
  'browse-vegetables',
  'vegetable-details',
  'market-analysis',
  'place-bid',
  'my-bids',
  'purchase-history',
  'wallet',
  'my-requirements',
  'create-requirement',
  'profile',
  'notifications',
]);

function cleanId(value, max = 64) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^[A-Za-z0-9_-]{1,64}$/.test(trimmed) ? trimmed.slice(0, max) : null;
}

function finiteNumberOrNull(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Number(n.toFixed(2)) : null;
}

export class ConversationContextService {
  constructor({
    sessions,
    buyerSessions,
    storage,
    buyerStorage,
    agriculture,
    marketplace,
    wallet = null,
    recognition,
  }) {
    this.sessions = sessions;
    this.buyerSessions = buyerSessions;
    this.storage = storage;
    this.buyerStorage = buyerStorage;
    this.agriculture = agriculture;
    this.marketplace = marketplace;
    this.wallet = wallet;
    this.recognition = recognition;
  }

  async resolveContext(request, rawContext = {}) {
    const portal = typeof rawContext?.portal === 'string' ? rawContext.portal.trim() : '';
    const page = typeof rawContext?.page === 'string' ? rawContext.page.trim() : '';
    if (!['common', 'farmer', 'buyer'].includes(portal) || !/^[a-z-]{2,40}$/.test(page)) {
      throw createAppError(400, 'invalid_page_context', 'Valid portal and page context are required.');
    }

    const key = `${portal}/${page}`;
    if (PUBLIC_PAGES.has(key)) {
      return {
        isPublicPage: true,
        role: 'public',
        ownerId: 'public',
        portal,
        page,
        data: {},
      };
    }

    if (portal === 'farmer' && FARMER_PAGES.has(page)) {
      const token = extractSessionToken(request);
      const session = token ? await this.sessions.validateSession(token) : null;
      const farmer = session ? await this.storage.findFarmerById(session.farmerId) : null;
      if (!farmer) {
        throw createAppError(401, 'unauthenticated', 'Farmer sign-in is required for this page.');
      }
      const data = await this.#buildFarmerData(farmer, page, rawContext);
      return {
        isPublicPage: false,
        role: 'farmer',
        ownerId: farmer.farmerId,
        portal,
        page,
        data,
      };
    }

    if (portal === 'buyer' && BUYER_PAGES.has(page)) {
      const token = extractBuyerSessionToken(request);
      const session = token ? await this.buyerSessions.validateSession(token) : null;
      const buyerId = session ? (session.buyerId || session.subjectId) : null;
      const buyer = buyerId ? await this.buyerStorage.findBuyerById(buyerId) : null;
      if (!buyer) {
        throw createAppError(401, 'unauthenticated', 'Buyer sign-in is required for this page.');
      }
      const data = await this.#buildBuyerData(buyer, page, rawContext);
      return {
        isPublicPage: false,
        role: 'buyer',
        ownerId: buyer.buyerId,
        portal,
        page,
        data,
      };
    }

    throw createAppError(400, 'invalid_page_context', 'Unsupported portal page context.');
  }

  async #safeVegetableAnalysis(vegetableId) {
    if (!vegetableId) return null;
    try {
      const analysis = await this.agriculture.getVegetableMarketAnalysis(vegetableId);
      return {
        vegetableId: analysis.vegetable.vegetableId,
        names: analysis.vegetable.names,
        marketName: analysis.marketName,
        district: analysis.district,
        latestDate: analysis.latestDate,
        latestPricePerKg: analysis.latestPricePerKg,
        previousPricePerKg: analysis.previousPricePerKg,
        dailyChangePct: analysis.dailyChangePct,
        weeklyChangePct: analysis.weeklyChangePct,
        monthlyChangePct: analysis.monthlyChangePct,
        trendDirection: analysis.trendDirection,
        sevenDayAverage: analysis.sevenDayAverage,
        minPricePerKg: analysis.minPricePerKg,
        maxPricePerKg: analysis.maxPricePerKg,
        source: analysis.source,
        forecast: analysis.forecast
          ? {
              estimatedMidPrice: analysis.forecast.estimatedMidPrice,
              estimatedMinPrice: analysis.forecast.estimatedMinPrice,
              estimatedMaxPrice: analysis.forecast.estimatedMaxPrice,
              methodLabel: analysis.forecast.methodLabel,
            }
          : null,
      };
    } catch {
      return null;
    }
  }

  async #buildFarmerData(farmer, page, raw) {
    const farmerId = farmer.farmerId;
    const vegetableId = cleanId(raw?.vegetableId);
    const listingId = cleanId(raw?.listingId);
    const bidId = cleanId(raw?.bidId);

    const summary = await this.marketplace.getDashboardSummary({
      farmerId,
      district: farmer.district,
      state: farmer.state,
    });

    const data = {
      stats: summary.stats,
      wallet: summary.walletStats || null,
      supportedVegetables: (await this.agriculture.getVegetables()).map((v) => ({
        vegetableId: v.vegetableId,
        names: v.names,
      })),
    };

    if (vegetableId) {
      data.selectedVegetableAnalysis = await this.#safeVegetableAnalysis(vegetableId);
    }

    if (page === 'scan-vegetable') {
      const rec = await this.recognition.getStatus();
      const detectedVeg = cleanId(raw?.detectedVegetableId);
      data.scan = {
        modelAvailable: rec.available,
        backendStatus: rec.status,
        runtimeStatus: typeof raw?.recognitionStatus === 'string' ? raw.recognitionStatus.slice(0, 40) : rec.status,
        detectedVegetableId: detectedVeg,
        confidenceScore: finiteNumberOrNull(raw?.confidenceScore),
      };
    }

    if (page === 'market-prices') {
      const veg = vegetableId || 'tomato';
      data.selectedPeriod = ['day', 'trend', 'weekly', 'monthly', 'forecast'].includes(raw?.selectedPeriod)
        ? raw.selectedPeriod
        : 'trend';
      data.selectedVegetableAnalysis = await this.#safeVegetableAnalysis(veg);
    }

    if (page === 'create-listing') {
      const draftQty = finiteNumberOrNull(raw?.draftQuantityKg);
      const draftMin = finiteNumberOrNull(raw?.draftMinPrice);
      const draftMax = finiteNumberOrNull(raw?.draftMaxPrice);
      data.listingDraft = {
        vegetableId,
        qualityGrade: ['Grade A', 'Grade B', 'Grade C'].includes(raw?.qualityGrade) ? raw.qualityGrade : null,
        quantityKg: draftQty,
        minPricePerKg: draftMin,
        maxPricePerKg: draftMax,
        potentialGrossMin: draftQty && draftMin ? Number((draftQty * draftMin).toFixed(2)) : null,
        potentialGrossMax: draftQty && draftMax ? Number((draftQty * draftMax).toFixed(2)) : null,
      };
      if (vegetableId && !data.selectedVegetableAnalysis) {
        data.selectedVegetableAnalysis = await this.#safeVegetableAnalysis(vegetableId);
      }
    }

    if (page === 'my-listings' || page === 'received-bids' || listingId) {
      const listings = await this.marketplace.listFarmerListings(farmerId, { status: 'all' });
      if (listingId) {
        const owned = listings.find((l) => l.listingId === listingId);
        if (!owned) {
          throw createAppError(403, 'forbidden_listing', 'Listing not found or does not belong to your account.');
        }
        data.selectedListing = {
          listingId: owned.listingId,
          vegetableId: owned.vegetableId,
          availableQuantityKg: owned.availableQuantityKg,
          soldQuantityKg: owned.soldQuantityKg,
          minPricePerKg: owned.minPricePerKg,
          maxPricePerKg: owned.maxPricePerKg,
          qualityGrade: owned.qualityGrade,
          status: owned.status,
        };
      }
      data.listings = listings.slice(0, 10).map((l) => ({
        listingId: l.listingId,
        vegetableId: l.vegetableId,
        availableQuantityKg: l.availableQuantityKg,
        soldQuantityKg: l.soldQuantityKg,
        minPricePerKg: l.minPricePerKg,
        maxPricePerKg: l.maxPricePerKg,
        qualityGrade: l.qualityGrade,
        status: l.status,
        pendingBidsCount: l.pendingBidsCount,
      }));
    }

    if (page === 'received-bids' || bidId) {
      const bids = await this.marketplace.listFarmerBids(farmerId, listingId ? { listingId } : {});
      if (bidId && !bids.some((b) => b.bidId === bidId)) {
        throw createAppError(403, 'forbidden_bid', 'Bid not found or does not belong to your account.');
      }
      const eligiblePending = bids.filter((b) => b.status === 'pending' && b.eligible);
      const highestUnitOffer = eligiblePending.length
        ? [...eligiblePending].sort((a, b) => b.offerPricePerKg - a.offerPricePerKg)[0]
        : null;
      const highestTotalOffer = eligiblePending.length
        ? [...eligiblePending].sort((a, b) => b.totalOfferValue - a.totalOfferValue)[0]
        : null;

      data.bids = bids.slice(0, 12).map((b) => ({
        bidId: b.bidId,
        listingId: b.listingId,
        vegetableId: b.listing?.vegetableId || null,
        buyerLabel: b.buyer?.businessName || b.buyerId,
        requestedQuantityKg: b.requestedQuantityKg,
        offerPricePerKg: b.offerPricePerKg,
        totalOfferValue: b.totalOfferValue,
        status: b.status,
        eligible: b.eligible,
      }));
      data.bidComparison = {
        pendingCount: bids.filter((b) => b.status === 'pending').length,
        eligiblePendingCount: eligiblePending.length,
        highestUnitOffer: highestUnitOffer
          ? {
              bidId: highestUnitOffer.bidId,
              buyerLabel: highestUnitOffer.buyer?.businessName || highestUnitOffer.buyerId,
              offerPricePerKg: highestUnitOffer.offerPricePerKg,
              totalOfferValue: highestUnitOffer.totalOfferValue,
            }
          : null,
        highestTotalOffer: highestTotalOffer
          ? {
              bidId: highestTotalOffer.bidId,
              buyerLabel: highestTotalOffer.buyer?.businessName || highestTotalOffer.buyerId,
              offerPricePerKg: highestTotalOffer.offerPricePerKg,
              totalOfferValue: highestTotalOffer.totalOfferValue,
            }
          : null,
      };
    }

    if (page === 'buyer-requirements') {
      const reqs = await this.marketplace.listBuyerRequirements(farmerId, { filter: 'all' });
      data.buyerRequirements = reqs.slice(0, 10).map((r) => ({
        requirementId: r.requirementId,
        vegetableId: r.vegetableId,
        requiredQuantityKg: r.requiredQuantityKg,
        minExpectedPrice: r.minExpectedPrice,
        maxExpectedPrice: r.maxExpectedPrice,
        location: r.location,
        isMatch: r.isMatch,
        myResponseCount: r.myResponses.length,
      }));
    }

    if (page === 'transactions') {
      const txns = await this.marketplace.listFarmerTransactions(farmerId);
      data.transactionsSummary = {
        count: txns.length,
        totalDemoSales: summary.stats.totalAcceptedSalesValue,
        recent: txns.slice(0, 5).map((t) => ({
          transactionId: t.transactionId,
          vegetableId: t.vegetableId,
          quantityKg: t.quantityKg,
          pricePerKg: t.pricePerKg,
          totalAmount: t.totalAmount,
          status: t.status,
        })),
      };
    }

    return data;
  }

  async #buildBuyerData(buyer, page, raw) {
    const buyerId = buyer.buyerId;
    const vegetableId = cleanId(raw?.vegetableId);
    const listingId = cleanId(raw?.listingId);
    const bidId = cleanId(raw?.bidId);
    const requirementId = cleanId(raw?.requirementId);

    const summary = await this.marketplace.getBuyerDashboardSummary({
      buyerId,
      district: buyer.district,
      state: buyer.state,
    });

    const data = {
      stats: summary.stats,
      wallet: summary.walletStats || null,
      supportedVegetables: (await this.agriculture.getVegetables()).map((v) => ({
        vegetableId: v.vegetableId,
        names: v.names,
      })),
    };

    if (vegetableId) {
      data.selectedVegetableAnalysis = await this.#safeVegetableAnalysis(vegetableId);
    }

    if (page === 'browse-vegetables') {
      const active = await this.marketplace.listMarketplaceListings(
        vegetableId ? { vegetableId } : {},
      );
      data.activeListingsCount = active.length;
      data.activeListings = active.slice(0, 10).map((l) => ({
        listingId: l.listingId,
        vegetableId: l.vegetableId,
        availableQuantityKg: l.availableQuantityKg,
        qualityGrade: l.qualityGrade,
        minPricePerKg: l.minPricePerKg,
        maxPricePerKg: l.maxPricePerKg,
        location: l.location,
      }));
    }

    if (page === 'market-analysis') {
      const veg = vegetableId || 'tomato';
      data.selectedPeriod = ['day', 'trend', 'weekly', 'monthly', 'forecast'].includes(raw?.selectedPeriod)
        ? raw.selectedPeriod
        : 'trend';
      data.selectedVegetableAnalysis = await this.#safeVegetableAnalysis(veg);
    }

    if ((page === 'vegetable-details' || page === 'place-bid') && listingId) {
      const details = await this.marketplace.getMarketplaceListingDetails(listingId);
      const l = details.listing;
      data.selectedListing = {
        listingId: l.listingId,
        vegetableId: l.vegetableId,
        availableQuantityKg: l.availableQuantityKg,
        qualityGrade: l.qualityGrade,
        minPricePerKg: l.minPricePerKg,
        maxPricePerKg: l.maxPricePerKg,
        location: l.location,
        status: l.status,
      };
      data.selectedVegetableAnalysis = await this.#safeVegetableAnalysis(l.vegetableId);

      if (page === 'place-bid') {
        const draftQty = finiteNumberOrNull(raw?.draftQuantityKg);
        const draftPrice = finiteNumberOrNull(raw?.draftOfferPricePerKg);
        data.bidDraft = {
          quantityKg: draftQty,
          offerPricePerKg: draftPrice,
          calculatedTotalOffer: draftQty && draftPrice ? Number((draftQty * draftPrice).toFixed(2)) : null,
          withinStock: draftQty !== null ? draftQty > 0 && draftQty <= l.availableQuantityKg : null,
          withinPriceRange: draftPrice !== null
            ? draftPrice >= l.minPricePerKg && draftPrice <= l.maxPricePerKg
            : null,
        };
      }
    }

    if (page === 'my-bids' || bidId) {
      const bids = await this.marketplace.listBuyerBids(buyerId, { status: 'all' });
      if (bidId && !bids.some((b) => b.bidId === bidId)) {
        throw createAppError(403, 'forbidden_bid', 'Bid not found or does not belong to your account.');
      }
      data.bids = bids.slice(0, 12).map((b) => ({
        bidId: b.bidId,
        listingId: b.listingId,
        vegetableId: b.vegetable?.vegetableId || null,
        requestedQuantityKg: b.requestedQuantityKg,
        offerPricePerKg: b.offerPricePerKg,
        totalOfferValue: b.totalOfferValue,
        status: b.status,
        eligible: b.eligible,
        validationIssue: b.validationIssue,
      }));
    }

    if (page === 'my-requirements' || page === 'create-requirement' || requirementId) {
      if (requirementId) {
        const ownedReq = await this.marketplace.getBuyerRequirement(buyerId, requirementId);
        data.selectedRequirement = {
          requirementId: ownedReq.requirementId,
          vegetableId: ownedReq.vegetableId,
          requiredQuantityKg: ownedReq.requiredQuantityKg,
          minExpectedPrice: ownedReq.minExpectedPrice,
          maxExpectedPrice: ownedReq.maxExpectedPrice,
          status: ownedReq.status,
          responseCount: ownedReq.responses.length,
          responses: ownedReq.responses.slice(0, 5).map((r) => ({
            offeredQuantityKg: r.offeredQuantityKg,
            offeredPricePerKg: r.offeredPricePerKg,
            stillCompatible: r.stillCompatible,
          })),
        };
      }
      const reqs = await this.marketplace.listBuyerOwnRequirements(buyerId, { filter: 'all' });
      data.requirements = reqs.slice(0, 10).map((r) => ({
        requirementId: r.requirementId,
        vegetableId: r.vegetableId,
        requiredQuantityKg: r.requiredQuantityKg,
        minExpectedPrice: r.minExpectedPrice,
        maxExpectedPrice: r.maxExpectedPrice,
        status: r.status,
        responseCount: r.responseCount,
      }));
    }

    if (page === 'wallet' && this.wallet) {
      const [historyRes, reservations] = await Promise.all([
        this.wallet.listBuyerReservations ? this.wallet.listHistory('buyer', buyerId, { limit: 5 }) : Promise.resolve({ entries: [] }),
        this.wallet.listBuyerReservations(buyerId, { status: 'active' }),
      ]);
      data.activeReservationsCount = reservations.length;
      data.recentWalletEventsCount = historyRes.entries?.length || 0;
    }

    if (page === 'purchase-history') {
      const txns = await this.marketplace.listBuyerTransactions(buyerId);
      data.transactionsSummary = {
        count: txns.length,
        totalDemoPurchases: summary.stats.totalAcceptedPurchaseValue,
        recent: txns.slice(0, 5).map((t) => ({
          transactionId: t.transactionId,
          vegetableId: t.vegetableId,
          quantityKg: t.quantityKg,
          pricePerKg: t.pricePerKg,
          totalAmount: t.totalAmount,
          status: t.status,
        })),
      };
    }

    return data;
  }
}
