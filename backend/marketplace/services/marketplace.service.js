import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { CoordinatedStoreGroup, JsonStore, createAppError } from '../../shared/services/json-store.service.js';
import { computeBidTotalPaise, paiseToRupees } from '../../wallet/services/money.js';

const defaultBuyersPath = fileURLToPath(new URL('../../../data/buyer/buyers.json', import.meta.url));
const defaultListingsPath = fileURLToPath(new URL('../../../data/marketplace/listings.json', import.meta.url));
const defaultBidsPath = fileURLToPath(new URL('../../../data/marketplace/bids.json', import.meta.url));
const defaultRequestsPath = fileURLToPath(new URL('../../../data/marketplace/purchase-requests.json', import.meta.url));
const defaultResponsesPath = fileURLToPath(new URL('../../../data/marketplace/requirement-responses.json', import.meta.url));
const defaultTransactionsPath = fileURLToPath(new URL('../../../data/marketplace/transactions.json', import.meta.url));
const defaultNotificationsPath = fileURLToPath(new URL('../../../data/marketplace/notifications.json', import.meta.url));

const VALID_GRADES = new Set(['Grade A', 'Grade B', 'Grade C']);

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function round2(value) {
  return Number(Number(value).toFixed(2));
}

function cleanText(value, maxLength = 120) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/[<>]/g, '').slice(0, maxLength);
}

function parsePositiveNumber(value, fieldCode) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw createAppError(400, fieldCode, `Invalid positive numeric value for ${fieldCode}.`);
  }
  return round2(num);
}

function parseNonNegativeNumber(value, fieldCode) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw createAppError(400, fieldCode, `Invalid non-negative numeric value for ${fieldCode}.`);
  }
  return round2(num);
}

export class MarketplaceService {
  constructor({
    agriculture,
    farmerStorage = null,
    buyerStorage = null,
    wallet = null,
    buyersPath = defaultBuyersPath,
    listingsPath = defaultListingsPath,
    bidsPath = defaultBidsPath,
    requestsPath = defaultRequestsPath,
    responsesPath = defaultResponsesPath,
    transactionsPath = defaultTransactionsPath,
    notificationsPath = defaultNotificationsPath,
  }) {
    this.agriculture = agriculture;
    this.farmerStorage = farmerStorage;
    this.buyerStorage = buyerStorage;
    this.wallet = wallet;
    this.buyersStore = new JsonStore(buyersPath, { defaultValue: [] });
    this.listingsStore = new JsonStore(listingsPath, { defaultValue: [] });
    this.bidsStore = new JsonStore(bidsPath, { defaultValue: [] });
    this.requestsStore = new JsonStore(requestsPath, { defaultValue: [] });
    this.responsesStore = new JsonStore(responsesPath, { defaultValue: [] });
    this.transactionsStore = new JsonStore(transactionsPath, { defaultValue: [] });
    this.notificationsStore = new JsonStore(notificationsPath, { defaultValue: [] });

    const coordinatorStores = {
      listings: this.listingsStore,
      bids: this.bidsStore,
      requests: this.requestsStore,
      responses: this.responsesStore,
      transactions: this.transactionsStore,
      notifications: this.notificationsStore,
      ...(wallet ? {
        wallets: wallet.walletsStore,
        walletLedger: wallet.ledgerStore,
        walletReservations: wallet.reservationsStore,
        walletWithdrawals: wallet.withdrawalsStore,
      } : {}),
    };
    this.coordinated = new CoordinatedStoreGroup(coordinatorStores);
    if (wallet) {
      wallet.marketplace = this;
      wallet.attachToCoordinator(this.coordinated, this.transactionsStore, this.notificationsStore);
    }
  }

  async #vegetableMap() {
    const vegetables = await this.agriculture.getVegetables();
    return new Map(vegetables.map((v) => [v.vegetableId, v]));
  }

  async #farmerPublicMap() {
    const map = new Map();
    if (!this.farmerStorage) return map;
    try {
      const farmers = await this.farmerStorage.readFarmers();
      for (const f of farmers) {
        if (!f?.farmerId) continue;
        map.set(f.farmerId, {
          farmerId: f.farmerId,
          publicName: f.fullName || f.farmerId,
          locationSummary: [f.village, f.taluk, f.district, f.state].filter(Boolean).join(', '),
        });
      }
    } catch {
      // Safe fallback to IDs if optional farmer storage is unavailable
    }
    return map;
  }

  async #buyerMap() {
    const map = new Map();
    const buyers = await this.buyersStore.read();
    for (const b of buyers) {
      if (b?.buyerId) map.set(b.buyerId, b);
    }
    if (this.buyerStorage) {
      try {
        const registered = await this.buyerStorage.readBuyers();
        for (const b of registered) {
          if (!b?.buyerId) continue;
          map.set(b.buyerId, {
            buyerId: b.buyerId,
            businessName: b.fullName || b.buyerId,
            location: [b.village, b.taluk, b.district, b.state].filter(Boolean).join(', '),
            type: 'Registered Buyer (Demo)',
            demo: true,
          });
        }
      } catch {
        // Safe fallback if optional buyer storage is unavailable
      }
    }
    return map;
  }

  #createNotificationRecord(recipientId, type, relatedRecordId, localizedMessageKey, extra = {}, recipientRole = 'farmer') {
    const base = {
      notificationId: makeId('NTF'),
      recipientRole,
      type,
      relatedRecordId,
      localizedMessageKey,
      ...extra,
      createdAt: new Date().toISOString(),
      read: false,
      demo: true,
    };
    if (recipientRole === 'buyer') {
      base.buyerId = recipientId;
    } else {
      base.farmerId = recipientId;
    }
    return base;
  }

  async getDashboardSummary(farmerProfile) {
    const farmerId = farmerProfile.farmerId;
    const [listings, bids, transactions, notifications, marketOverview, weather] = await Promise.all([
      this.listingsStore.read(),
      this.bidsStore.read(),
      this.transactionsStore.read(),
      this.notificationsStore.read(),
      this.agriculture.getAllMarketPrices(),
      this.agriculture.getWeather(),
    ]);

    const myListings = listings.filter((l) => l.farmerId === farmerId);
    const activeListingsCount = myListings.filter((l) => l.status === 'active').length;
    const pendingBidsCount = bids.filter((b) => b.farmerId === farmerId && b.status === 'pending').length;
    const totalAcceptedSalesValue = round2(
      transactions
        .filter((t) => t.farmerId === farmerId && t.status === 'completed')
        .reduce((sum, t) => sum + Number(t.totalAmount || 0), 0),
    );
    const unreadNotificationsCount = notifications.filter(
      (n) => (n.recipientRole === 'farmer' || !n.recipientRole) && n.farmerId === farmerId && !n.read,
    ).length;

    const [walletSummary, walletStats] = this.wallet
      ? await Promise.all([
          this.wallet.getWalletSummary('farmer', farmerId),
          this.wallet.getWalletStatsForDashboard('farmer', farmerId),
        ])
      : [null, null];

    return {
      farmer: farmerProfile,
      stats: {
        activeListingsCount,
        pendingBidsCount,
        totalAcceptedSalesValue,
        unreadNotificationsCount,
      },
      wallet: walletSummary,
      walletStats,
      weather,
      marketOverview: {
        marketName: marketOverview.marketName,
        source: marketOverview.source,
        demo: true,
        items: marketOverview.vegetables.slice(0, 4),
      },
    };
  }

  async listFarmerListings(farmerId, { status = 'all' } = {}) {
    const [listings, bids, vegMap] = await Promise.all([
      this.listingsStore.read(),
      this.bidsStore.read(),
      this.#vegetableMap(),
    ]);

    const bidCountByListing = new Map();
    for (const bid of bids) {
      if (bid.farmerId === farmerId && bid.status === 'pending') {
        bidCountByListing.set(bid.listingId, (bidCountByListing.get(bid.listingId) || 0) + 1);
      }
    }

    return listings
      .filter((l) => l.farmerId === farmerId && (status === 'all' || l.status === status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((l) => ({
        ...l,
        vegetable: vegMap.get(l.vegetableId) ?? null,
        pendingBidsCount: bidCountByListing.get(l.listingId) || 0,
      }));
  }

  async createListing(farmerId, payload) {
    const vegetableId = typeof payload?.vegetableId === 'string' ? payload.vegetableId.trim() : '';
    const veg = await this.agriculture.getVegetableById(vegetableId);
    if (!veg) {
      throw createAppError(400, 'invalid_vegetable', 'Select a supported vegetable.');
    }

    const quantityKg = parsePositiveNumber(payload?.availableQuantityKg ?? payload?.quantityKg, 'invalid_quantity');
    if (quantityKg > 100000) {
      throw createAppError(400, 'invalid_quantity', 'Quantity exceeds supported demo limit.');
    }

    const qualityGrade = typeof payload?.qualityGrade === 'string' ? payload.qualityGrade.trim() : '';
    if (!VALID_GRADES.has(qualityGrade)) {
      throw createAppError(400, 'invalid_quality_grade', 'Select Grade A, Grade B, or Grade C.');
    }

    const minPricePerKg = parsePositiveNumber(payload?.minPricePerKg, 'invalid_min_price');
    const maxPricePerKg = parsePositiveNumber(payload?.maxPricePerKg, 'invalid_max_price');
    if (maxPricePerKg < minPricePerKg) {
      throw createAppError(400, 'invalid_price_range', 'Maximum price must be greater than or equal to minimum price.');
    }

    const location = cleanText(payload?.location, 120);
    if (!location) {
      throw createAppError(400, 'invalid_location', 'Selling location is required.');
    }

    const now = new Date().toISOString();
    const listing = {
      listingId: makeId('LST'),
      farmerId,
      vegetableId: veg.vegetableId,
      initialQuantityKg: quantityKg,
      availableQuantityKg: quantityKg,
      soldQuantityKg: 0,
      qualityGrade,
      minPricePerKg,
      maxPricePerKg,
      location,
      status: 'active',
      createdAt: now,
      updatedAt: now,
      demo: true,
    };

    await this.coordinated.run(async (state) => {
      state.listings.push(listing);
      state.notifications.push(
        this.#createNotificationRecord(
          farmerId,
          'listing_published',
          listing.listingId,
          'farmer.notifications.msg_listing_published',
          { vegetableId: veg.vegetableId },
        ),
      );
    });

    return {
      ...listing,
      vegetable: veg,
      pendingBidsCount: 0,
    };
  }

  async updateListing(farmerId, listingId, payload) {
    const vegMap = await this.#vegetableMap();
    const updated = await this.coordinated.run(async (state) => {
      const listing = state.listings.find((l) => l.listingId === listingId);
      if (!listing) {
        throw createAppError(404, 'listing_not_found', 'Listing was not found.');
      }
      if (listing.farmerId !== farmerId) {
        throw createAppError(403, 'forbidden_listing', 'You do not have access to this listing.');
      }
      if (listing.status !== 'active') {
        throw createAppError(409, 'listing_not_editable', 'Closed or sold-out listings cannot be edited.');
      }

      let nextAvailable = listing.availableQuantityKg;
      let nextInitial = listing.initialQuantityKg;
      if (payload?.availableQuantityKg !== undefined) {
        nextAvailable = parseNonNegativeNumber(payload.availableQuantityKg, 'invalid_quantity');
        if (nextAvailable > 100000) {
          throw createAppError(400, 'invalid_quantity', 'Quantity exceeds supported demo limit.');
        }
        nextInitial = round2(listing.soldQuantityKg + nextAvailable);
      } else if (payload?.initialQuantityKg !== undefined) {
        nextInitial = parsePositiveNumber(payload.initialQuantityKg, 'invalid_quantity');
        if (nextInitial < listing.soldQuantityKg) {
          throw createAppError(400, 'quantity_below_sold', 'Total quantity cannot be less than already sold quantity.');
        }
        nextAvailable = round2(nextInitial - listing.soldQuantityKg);
      }

      const nextQuality = payload?.qualityGrade !== undefined
        ? String(payload.qualityGrade).trim()
        : listing.qualityGrade;
      if (!VALID_GRADES.has(nextQuality)) {
        throw createAppError(400, 'invalid_quality_grade', 'Select Grade A, Grade B, or Grade C.');
      }

      const nextMin = payload?.minPricePerKg !== undefined
        ? parsePositiveNumber(payload.minPricePerKg, 'invalid_min_price')
        : listing.minPricePerKg;
      const nextMax = payload?.maxPricePerKg !== undefined
        ? parsePositiveNumber(payload.maxPricePerKg, 'invalid_max_price')
        : listing.maxPricePerKg;
      if (nextMax < nextMin) {
        throw createAppError(400, 'invalid_price_range', 'Maximum price must be greater than or equal to minimum price.');
      }

      const nextLocation = payload?.location !== undefined
        ? cleanText(payload.location, 120)
        : listing.location;
      if (!nextLocation) {
        throw createAppError(400, 'invalid_location', 'Selling location is required.');
      }

      const now = new Date().toISOString();
      listing.initialQuantityKg = nextInitial;
      listing.availableQuantityKg = nextAvailable;
      listing.qualityGrade = nextQuality;
      listing.minPricePerKg = nextMin;
      listing.maxPricePerKg = nextMax;
      listing.location = nextLocation;
      listing.status = nextAvailable === 0 ? 'sold_out' : 'active';
      listing.updatedAt = now;

      // Revalidate pending bids against updated stock and price range without removing history
      for (const bid of state.bids) {
        if (bid.listingId === listing.listingId && bid.status === 'pending') {
          const prevEligible = bid.eligible !== false;
          const outOfStock = bid.requestedQuantityKg > listing.availableQuantityKg;
          const outOfRange = bid.offerPricePerKg < listing.minPricePerKg || bid.offerPricePerKg > listing.maxPricePerKg;
          bid.eligible = !outOfStock && !outOfRange && listing.status === 'active';
          bid.validationIssue = listing.status !== 'active'
            ? 'listing_not_active'
            : outOfStock
              ? 'insufficient_stock'
              : outOfRange
                ? 'out_of_price_range'
                : null;
          bid.revalidatedAt = now;
          if (!bid.eligible) {
            const rel = this.wallet?.releaseReservationInState(state, {
              bid,
              reason: bid.validationIssue || 'listing_updated',
              vegetableId: listing.vegetableId,
              operationId: `REL-UPD-${bid.bidId}-${Date.now()}`,
            });
            if (prevEligible || rel) {
              state.notifications.push(
                this.#createNotificationRecord(
                  bid.buyerId,
                  'bid_invalidated',
                  bid.bidId,
                  'buyer.notifications.msg_bid_invalidated',
                  { vegetableId: listing.vegetableId, reason: bid.validationIssue },
                  'buyer',
                ),
              );
            }
          }
        }
      }

      return structuredClone(listing);
    });

    return {
      ...updated,
      vegetable: vegMap.get(updated.vegetableId) ?? null,
    };
  }

  async closeListing(farmerId, listingId) {
    const vegMap = await this.#vegetableMap();
    const closed = await this.coordinated.run(async (state) => {
      const listing = state.listings.find((l) => l.listingId === listingId);
      if (!listing) {
        throw createAppError(404, 'listing_not_found', 'Listing was not found.');
      }
      if (listing.farmerId !== farmerId) {
        throw createAppError(403, 'forbidden_listing', 'You do not have access to this listing.');
      }
      if (listing.status === 'closed') {
        return structuredClone(listing);
      }
      if (listing.status === 'sold_out') {
        throw createAppError(409, 'listing_already_sold_out', 'Sold-out listings cannot be closed.');
      }

      const now = new Date().toISOString();
      listing.status = 'closed';
      listing.updatedAt = now;

      for (const bid of state.bids) {
        if (bid.listingId === listing.listingId && bid.status === 'pending') {
          const prevEligible = bid.eligible !== false;
          bid.eligible = false;
          bid.validationIssue = 'listing_closed';
          bid.revalidatedAt = now;
          const rel = this.wallet?.releaseReservationInState(state, {
            bid,
            reason: 'listing_closed',
            vegetableId: listing.vegetableId,
            operationId: `REL-CLS-${bid.bidId}`,
          });
          if (prevEligible || rel) {
            state.notifications.push(
              this.#createNotificationRecord(
                bid.buyerId,
                'bid_invalidated',
                bid.bidId,
                'buyer.notifications.msg_bid_invalidated',
                { vegetableId: listing.vegetableId, reason: 'listing_closed' },
                'buyer',
              ),
            );
          }
        }
      }

      state.notifications.push(
        this.#createNotificationRecord(
          farmerId,
          'listing_closed',
          listing.listingId,
          'farmer.notifications.msg_listing_closed',
          { vegetableId: listing.vegetableId },
        ),
      );
      return structuredClone(listing);
    });

    return {
      ...closed,
      vegetable: vegMap.get(closed.vegetableId) ?? null,
    };
  }

  async listFarmerBids(farmerId, { listingId, status } = {}) {
    const [bids, listings, buyersMap, vegMap] = await Promise.all([
      this.bidsStore.read(),
      this.listingsStore.read(),
      this.#buyerMap(),
      this.#vegetableMap(),
    ]);

    const listingMap = new Map(listings.filter((l) => l.farmerId === farmerId).map((l) => [l.listingId, l]));

    return bids
      .filter((b) => b.farmerId === farmerId)
      .filter((b) => !listingId || b.listingId === listingId)
      .filter((b) => !status || status === 'all' || b.status === status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((b) => {
        const listing = listingMap.get(b.listingId) ?? null;
        const buyer = buyersMap.get(b.buyerId) ?? { buyerId: b.buyerId, businessName: b.buyerId };
        const vegetable = listing ? (vegMap.get(listing.vegetableId) ?? null) : null;
        const outOfStock = !listing || b.requestedQuantityKg > listing.availableQuantityKg;
        const outOfRange = !listing || b.offerPricePerKg < listing.minPricePerKg || b.offerPricePerKg > listing.maxPricePerKg;
        const eligible = b.status === 'pending' && Boolean(listing) && listing.status === 'active' && !outOfStock && !outOfRange;

        return {
          ...b,
          buyer,
          vegetable,
          listing: listing
            ? {
                listingId: listing.listingId,
                vegetableId: listing.vegetableId,
                initialQuantityKg: listing.initialQuantityKg,
                availableQuantityKg: listing.availableQuantityKg,
                soldQuantityKg: listing.soldQuantityKg,
                minPricePerKg: listing.minPricePerKg,
                maxPricePerKg: listing.maxPricePerKg,
                status: listing.status,
              }
            : null,
          eligible,
          validationIssue: b.status === 'pending'
            ? (listing?.status !== 'active' ? 'listing_not_active' : outOfStock ? 'insufficient_stock' : outOfRange ? 'out_of_price_range' : null)
            : null,
        };
      });
  }

  async acceptBid(farmerId, bidId) {
    const registeredBuyers = this.buyerStorage ? await this.buyerStorage.readBuyers().catch(() => []) : [];
    const registeredBuyerIds = new Set(registeredBuyers.map((b) => b.buyerId));

    return this.coordinated.run(async (state) => {
      const bid = state.bids.find((b) => b.bidId === bidId);
      if (!bid) {
        throw createAppError(404, 'bid_not_found', 'Bid was not found.');
      }
      if (bid.farmerId !== farmerId) {
        throw createAppError(403, 'forbidden_bid', 'You do not have permission to manage this bid.');
      }
      if (bid.status !== 'pending') {
        throw createAppError(409, 'bid_already_processed', 'This bid has already been accepted or rejected.');
      }

      if (state.transactions.some((t) => t.bidId === bid.bidId)) {
        throw createAppError(409, 'duplicate_transaction', 'A transaction already exists for this bid.');
      }

      const listing = state.listings.find((l) => l.listingId === bid.listingId);
      if (!listing || listing.farmerId !== farmerId) {
        throw createAppError(404, 'listing_not_found', 'Associated listing was not found.');
      }
      if (listing.status !== 'active') {
        throw createAppError(409, 'listing_not_active', 'Associated listing is no longer active.');
      }
      if (!Number.isFinite(bid.requestedQuantityKg) || bid.requestedQuantityKg <= 0) {
        throw createAppError(400, 'invalid_bid_quantity', 'Bid quantity must be positive.');
      }
      if (bid.requestedQuantityKg > listing.availableQuantityKg) {
        throw createAppError(409, 'insufficient_stock', 'Requested bid quantity exceeds available listing stock.');
      }
      if (bid.offerPricePerKg < listing.minPricePerKg || bid.offerPricePerKg > listing.maxPricePerKg) {
        throw createAppError(409, 'offer_out_of_range', 'Offered price is outside the listing permitted price range.');
      }

      const authoritativeAmountPaise = Number.isSafeInteger(bid.amountPaise)
        ? bid.amountPaise
        : computeBidTotalPaise(bid.requestedQuantityKg, bid.offerPricePerKg);
      const isWalletBacked = Boolean(
        bid.walletBacked || state.walletReservations?.some((r) => r.bidId === bid.bidId),
      );

      if (!isWalletBacked && this.wallet && registeredBuyerIds.has(bid.buyerId)) {
        throw createAppError(
          409,
          'legacy_bid_requires_replacement',
          'Pre-wallet pending bid has no reserved funds. Reject it so the buyer can place a funded wallet-backed bid.',
        );
      }

      const now = new Date().toISOString();
      bid.status = 'accepted';
      bid.updatedAt = now;
      bid.eligible = false;
      bid.validationIssue = null;

      listing.availableQuantityKg = Math.max(0, round2(listing.availableQuantityKg - bid.requestedQuantityKg));
      listing.soldQuantityKg = round2(listing.soldQuantityKg + bid.requestedQuantityKg);
      if (listing.availableQuantityKg === 0) {
        listing.status = 'sold_out';
      }
      listing.updatedAt = now;

      // Revalidate remaining pending bids on the same listing after stock decreases
      const invalidatedBids = [];
      for (const other of state.bids) {
        if (other.listingId === listing.listingId && other.status === 'pending') {
          const prevEligible = other.eligible !== false;
          const insufficient = other.requestedQuantityKg > listing.availableQuantityKg;
          const notActive = listing.status !== 'active';
          other.eligible = !insufficient && !notActive;
          other.validationIssue = notActive ? 'listing_not_active' : insufficient ? 'insufficient_stock' : null;
          other.revalidatedAt = now;
          if (prevEligible && !other.eligible) {
            invalidatedBids.push(other);
          }
          if (!other.eligible && this.wallet) {
            this.wallet.releaseReservationInState(state, {
              bid: other,
              reason: other.validationIssue || 'listing_invalidated',
              vegetableId: listing.vegetableId,
              operationId: `REL-ACC-${other.bidId}`,
            });
          }
        }
      }

      const transaction = {
        transactionId: makeId('TXN'),
        bidId: bid.bidId,
        listingId: listing.listingId,
        farmerId,
        buyerId: bid.buyerId,
        vegetableId: listing.vegetableId,
        quantityKg: bid.requestedQuantityKg,
        pricePerKg: bid.offerPricePerKg,
        totalAmount: paiseToRupees(authoritativeAmountPaise),
        transactionDate: now,
        status: 'completed',
        paymentMode: isWalletBacked ? 'demo_wallet' : 'legacy_demo',
        paymentStatus: isWalletBacked ? 'demo_settled' : 'pre_wallet',
        demo: true,
      };

      let settlement = null;
      if (isWalletBacked && this.wallet) {
        settlement = this.wallet.settleReservationInState(state, {
          bid,
          farmerId,
          transaction,
          expectedAmountPaise: authoritativeAmountPaise,
          vegetableId: listing.vegetableId,
          operationId: bid.bidId,
        });
      }

      state.transactions.push(transaction);

      state.notifications.push(
        this.#createNotificationRecord(
          farmerId,
          'bid_accepted',
          bid.bidId,
          'farmer.notifications.msg_bid_accepted',
          { vegetableId: listing.vegetableId, transactionId: transaction.transactionId },
          'farmer',
        ),
        this.#createNotificationRecord(
          farmerId,
          'transaction_created',
          transaction.transactionId,
          'farmer.notifications.msg_transaction_created',
          { vegetableId: listing.vegetableId, totalAmount: transaction.totalAmount },
          'farmer',
        ),
        this.#createNotificationRecord(
          bid.buyerId,
          'bid_accepted',
          bid.bidId,
          'buyer.notifications.msg_bid_accepted',
          { vegetableId: listing.vegetableId, transactionId: transaction.transactionId },
          'buyer',
        ),
        this.#createNotificationRecord(
          bid.buyerId,
          'demo_purchase_recorded',
          transaction.transactionId,
          'buyer.notifications.msg_purchase_recorded',
          { vegetableId: listing.vegetableId, totalAmount: transaction.totalAmount },
          'buyer',
        ),
      );

      for (const inv of invalidatedBids) {
        state.notifications.push(
          this.#createNotificationRecord(
            inv.buyerId,
            'bid_invalidated',
            inv.bidId,
            'buyer.notifications.msg_bid_invalidated',
            { vegetableId: listing.vegetableId, reason: inv.validationIssue },
            'buyer',
          ),
        );
      }

      return {
        bid: structuredClone(bid),
        listing: structuredClone(listing),
        transaction,
        ...(settlement ? { settlement } : {}),
      };
    });
  }

  async rejectBid(farmerId, bidId) {
    return this.coordinated.run(async (state) => {
      const bid = state.bids.find((b) => b.bidId === bidId);
      if (!bid) {
        throw createAppError(404, 'bid_not_found', 'Bid was not found.');
      }
      if (bid.farmerId !== farmerId) {
        throw createAppError(403, 'forbidden_bid', 'You do not have permission to manage this bid.');
      }
      if (bid.status !== 'pending') {
        throw createAppError(409, 'bid_already_processed', 'This bid has already been processed.');
      }

      const listing = state.listings.find((l) => l.listingId === bid.listingId);
      bid.status = 'rejected';
      bid.eligible = false;
      bid.updatedAt = new Date().toISOString();

      const releasedReservation = this.wallet
        ? this.wallet.releaseReservationInState(state, {
            bid,
            reason: 'bid_rejected',
            vegetableId: listing?.vegetableId ?? null,
            operationId: `REL-REJ-${bid.bidId}`,
          })
        : null;

      state.notifications.push(
        this.#createNotificationRecord(
          farmerId,
          'bid_rejected',
          bid.bidId,
          'farmer.notifications.msg_bid_rejected',
          { vegetableId: listing?.vegetableId ?? null },
          'farmer',
        ),
        this.#createNotificationRecord(
          bid.buyerId,
          'bid_rejected',
          bid.bidId,
          'buyer.notifications.msg_bid_rejected',
          { vegetableId: listing?.vegetableId ?? null },
          'buyer',
        ),
      );

      return {
        bid: structuredClone(bid),
        listing: listing ? structuredClone(listing) : null,
        ...(releasedReservation ? { releasedReservation } : {}),
      };
    });
  }

  /**
   * Matching Rule:
   * A buyer purchase requirement matches the farmer when the farmer owns at least one
   * active listing with `availableQuantityKg > 0` for the same `vegetableId` whose
   * expected price range overlaps `[minExpectedPrice, maxExpectedPrice]`.
   */
  async listBuyerRequirements(farmerId, { filter = 'all' } = {}) {
    const [requests, listings, responses, buyersMap, vegMap] = await Promise.all([
      this.requestsStore.read(),
      this.listingsStore.read(),
      this.responsesStore.read(),
      this.#buyerMap(),
      this.#vegetableMap(),
    ]);

    const activeFarmerListings = listings.filter((l) => l.farmerId === farmerId && l.status === 'active' && l.availableQuantityKg > 0);
    const farmerResponsesByReq = new Map();
    for (const resp of responses) {
      if (resp.farmerId === farmerId) {
        const arr = farmerResponsesByReq.get(resp.requirementId) ?? [];
        arr.push(resp);
        farmerResponsesByReq.set(resp.requirementId, arr);
      }
    }

    const enriched = requests
      .filter((req) => req.status === 'open')
      .map((req) => {
        const sameVegListings = activeFarmerListings.filter((l) => l.vegetableId === req.vegetableId);
        const matchingListings = sameVegListings.filter(
          (l) => l.minPricePerKg <= req.maxExpectedPrice && l.maxPricePerKg >= req.minExpectedPrice,
        );
        const isMatch = matchingListings.length > 0;

        return {
          ...req,
          buyer: buyersMap.get(req.buyerId) ?? { buyerId: req.buyerId, businessName: req.buyerId },
          vegetable: vegMap.get(req.vegetableId) ?? null,
          isMatch,
          matchingListings,
          eligibleListings: sameVegListings,
          myResponses: farmerResponsesByReq.get(req.requirementId) ?? [],
        };
      });

    return filter === 'matched' ? enriched.filter((r) => r.isMatch) : enriched;
  }

  async respondToRequirement(farmerId, requirementId, payload) {
    const offeredQuantityKg = parsePositiveNumber(payload?.offeredQuantityKg, 'invalid_quantity');
    const offeredPricePerKg = parsePositiveNumber(payload?.offeredPricePerKg, 'invalid_price');
    const message = cleanText(payload?.message ?? '', 240);
    const listingId = typeof payload?.listingId === 'string' ? payload.listingId.trim() : '';

    return this.coordinated.run(async (state) => {
      const requirement = state.requests.find((r) => r.requirementId === requirementId);
      if (!requirement || requirement.status !== 'open') {
        throw createAppError(404, 'requirement_not_found', 'Buyer requirement was not found or is closed.');
      }

      const listing = state.listings.find((l) => l.listingId === listingId);
      if (!listing) {
        throw createAppError(404, 'listing_not_found', 'Selected listing was not found.');
      }
      if (listing.farmerId !== farmerId) {
        throw createAppError(403, 'forbidden_listing', 'You can only respond using your own active listing.');
      }
      if (listing.status !== 'active' || listing.availableQuantityKg <= 0) {
        throw createAppError(409, 'listing_not_active', 'Selected listing has no active stock.');
      }
      if (listing.vegetableId !== requirement.vegetableId) {
        throw createAppError(400, 'vegetable_mismatch', 'Selected listing vegetable does not match the buyer requirement.');
      }
      if (offeredQuantityKg > listing.availableQuantityKg) {
        throw createAppError(400, 'insufficient_stock', 'Offered quantity cannot exceed available listing stock.');
      }

      const responseRecord = {
        responseId: makeId('RSP'),
        requirementId: requirement.requirementId,
        buyerId: requirement.buyerId,
        farmerId,
        listingId: listing.listingId,
        vegetableId: listing.vegetableId,
        offeredQuantityKg,
        offeredPricePerKg,
        message,
        status: 'submitted',
        createdAt: new Date().toISOString(),
        demo: true,
      };

      state.responses.push(responseRecord);
      state.notifications.push(
        this.#createNotificationRecord(
          farmerId,
          'requirement_response',
          responseRecord.responseId,
          'farmer.notifications.msg_requirement_response',
          { vegetableId: requirement.vegetableId },
          'farmer',
        ),
        this.#createNotificationRecord(
          requirement.buyerId,
          'requirement_response_received',
          requirement.requirementId,
          'buyer.notifications.msg_requirement_response_received',
          { vegetableId: requirement.vegetableId, responseId: responseRecord.responseId },
          'buyer',
        ),
      );

      return responseRecord;
    });
  }

  async listFarmerTransactions(farmerId) {
    const [transactions, buyersMap, vegMap] = await Promise.all([
      this.transactionsStore.read(),
      this.#buyerMap(),
      this.#vegetableMap(),
    ]);

    return transactions
      .filter((t) => t.farmerId === farmerId)
      .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
      .map((t) => ({
        ...t,
        paymentMode: t.paymentMode || 'legacy_demo',
        paymentStatus: t.paymentStatus || 'pre_wallet',
        buyer: buyersMap.get(t.buyerId) ?? { buyerId: t.buyerId, businessName: t.buyerId },
        vegetable: vegMap.get(t.vegetableId) ?? null,
      }));
  }

  async listNotifications(farmerId) {
    const notifications = await this.notificationsStore.read();
    const mine = notifications
      .filter((n) => (n.recipientRole === 'farmer' || !n.recipientRole) && n.farmerId === farmerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return {
      unreadCount: mine.filter((n) => !n.read).length,
      notifications: mine,
    };
  }

  async markNotificationRead(farmerId, notificationId) {
    return this.coordinated.run(async (state) => {
      const target = state.notifications.find((n) => n.notificationId === notificationId);
      if (!target) {
        throw createAppError(404, 'notification_not_found', 'Notification was not found.');
      }
      if ((target.recipientRole && target.recipientRole !== 'farmer') || target.farmerId !== farmerId) {
        throw createAppError(403, 'forbidden_notification', 'You do not have access to this notification.');
      }
      target.read = true;
      target.readAt = new Date().toISOString();
      return structuredClone(target);
    });
  }

  async markAllNotificationsRead(farmerId) {
    return this.coordinated.run(async (state) => {
      const now = new Date().toISOString();
      let updated = 0;
      for (const item of state.notifications) {
        if ((item.recipientRole === 'farmer' || !item.recipientRole) && item.farmerId === farmerId && !item.read) {
          item.read = true;
          item.readAt = now;
          updated++;
        }
      }
      return { updated };
    });
  }

  // ==================== BUYER PORTAL OPERATIONS ====================

  async getBuyerDashboardSummary(buyerProfile) {
    const buyerId = buyerProfile.buyerId;
    const [bids, transactions, requests, notifications, recentListings] = await Promise.all([
      this.bidsStore.read(),
      this.transactionsStore.read(),
      this.requestsStore.read(),
      this.notificationsStore.read(),
      this.listMarketplaceListings({ sort: 'recent' }),
    ]);

    const myBids = bids.filter((b) => b.buyerId === buyerId);
    const pendingBidsCount = myBids.filter((b) => b.status === 'pending').length;
    const acceptedBidsCount = myBids.filter((b) => b.status === 'accepted').length;
    const rejectedBidsCount = myBids.filter((b) => b.status === 'rejected').length;
    const totalAcceptedPurchaseValue = round2(
      transactions
        .filter((t) => t.buyerId === buyerId && t.status === 'completed')
        .reduce((sum, t) => sum + Number(t.totalAmount || 0), 0),
    );
    const activeRequirementsCount = requests.filter((r) => r.buyerId === buyerId && r.status === 'open').length;
    const unreadNotificationsCount = notifications.filter(
      (n) => n.recipientRole === 'buyer' && n.buyerId === buyerId && !n.read,
    ).length;

    const [walletSummary, walletStats] = this.wallet
      ? await Promise.all([
          this.wallet.getWalletSummary('buyer', buyerId),
          this.wallet.getWalletStatsForDashboard('buyer', buyerId),
        ])
      : [null, null];

    return {
      buyer: buyerProfile,
      stats: {
        pendingBidsCount,
        acceptedBidsCount,
        rejectedBidsCount,
        totalAcceptedPurchaseValue,
        activeRequirementsCount,
        unreadNotificationsCount,
      },
      wallet: walletSummary,
      walletStats,
      recentListings: recentListings.slice(0, 6),
    };
  }

  async listMarketplaceListings({
    q = '',
    vegetableId = 'all',
    location = '',
    qualityGrade = 'all',
    minPrice,
    maxPrice,
    minQty,
    sort = 'recent',
  } = {}) {
    const [listings, vegMap, farmerMap, marketData] = await Promise.all([
      this.listingsStore.read(),
      this.#vegetableMap(),
      this.#farmerPublicMap(),
      this.agriculture.getAllMarketPrices(),
    ]);

    const marketByVeg = new Map((marketData?.vegetables || []).map((m) => [m.vegetable?.vegetableId, m]));
    const searchNeedle = cleanText(q, 80).toLowerCase();
    const locationNeedle = cleanText(location, 80).toLowerCase();
    const minPriceNum = minPrice !== undefined && minPrice !== '' ? Number(minPrice) : null;
    const maxPriceNum = maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : null;
    const minQtyNum = minQty !== undefined && minQty !== '' ? Number(minQty) : null;

    const filtered = listings
      .filter((l) => l.status === 'active' && Number(l.availableQuantityKg) > 0)
      .filter((l) => !vegetableId || vegetableId === 'all' || l.vegetableId === vegetableId)
      .filter((l) => !qualityGrade || qualityGrade === 'all' || l.qualityGrade === qualityGrade)
      .filter((l) => !locationNeedle || String(l.location || '').toLowerCase().includes(locationNeedle))
      .filter((l) => minPriceNum === null || !Number.isFinite(minPriceNum) || Number(l.maxPricePerKg) >= minPriceNum)
      .filter((l) => maxPriceNum === null || !Number.isFinite(maxPriceNum) || Number(l.minPricePerKg) <= maxPriceNum)
      .filter((l) => minQtyNum === null || !Number.isFinite(minQtyNum) || Number(l.availableQuantityKg) >= minQtyNum)
      .map((l) => {
        const vegetable = vegMap.get(l.vegetableId) ?? null;
        const farmer = farmerMap.get(l.farmerId) ?? { farmerId: l.farmerId, publicName: l.farmerId, locationSummary: l.location };
        const marketRef = marketByVeg.get(l.vegetableId) ?? null;
        return {
          listingId: l.listingId,
          farmerId: l.farmerId,
          farmer,
          vegetableId: l.vegetableId,
          vegetable,
          initialQuantityKg: l.initialQuantityKg,
          availableQuantityKg: l.availableQuantityKg,
          soldQuantityKg: l.soldQuantityKg,
          qualityGrade: l.qualityGrade,
          minPricePerKg: l.minPricePerKg,
          maxPricePerKg: l.maxPricePerKg,
          location: l.location,
          status: l.status,
          createdAt: l.createdAt,
          updatedAt: l.updatedAt,
          demo: Boolean(l.demo),
          marketReference: marketRef
            ? {
                latestPricePerKg: marketRef.latestPricePerKg,
                latestDate: marketRef.latestDate,
                marketName: marketRef.marketName,
                source: marketRef.source,
              }
            : null,
        };
      })
      .filter((item) => {
        if (!searchNeedle) return true;
        const vegNames = item.vegetable ? Object.values(item.vegetable.names || {}).join(' ') : '';
        const haystack = `${item.vegetableId} ${vegNames} ${item.location} ${item.qualityGrade} ${item.farmer.publicName} ${item.farmerId}`.toLowerCase();
        return haystack.includes(searchNeedle);
      });

    if (sort === 'price_asc') {
      filtered.sort((a, b) => a.minPricePerKg - b.minPricePerKg);
    } else if (sort === 'price_desc') {
      filtered.sort((a, b) => b.maxPricePerKg - a.maxPricePerKg);
    } else if (sort === 'qty_desc') {
      filtered.sort((a, b) => b.availableQuantityKg - a.availableQuantityKg);
    } else {
      filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    return filtered;
  }

  async getMarketplaceListingDetails(listingId) {
    if (typeof listingId !== 'string' || !listingId.trim()) {
      throw createAppError(400, 'invalid_listing_id', 'Listing ID is required.');
    }
    const cleanId = listingId.trim();
    const [listings, vegMap, farmerMap, marketData] = await Promise.all([
      this.listingsStore.read(),
      this.#vegetableMap(),
      this.#farmerPublicMap(),
      this.agriculture.getAllMarketPrices(),
    ]);

    const target = listings.find((l) => l.listingId === cleanId);
    if (!target) {
      throw createAppError(404, 'listing_not_found', 'Listing was not found.');
    }

    const marketByVeg = new Map((marketData?.vegetables || []).map((m) => [m.vegetable?.vegetableId, m]));
    const formatListing = (l) => ({
      listingId: l.listingId,
      farmerId: l.farmerId,
      farmer: farmerMap.get(l.farmerId) ?? { farmerId: l.farmerId, publicName: l.farmerId, locationSummary: l.location },
      vegetableId: l.vegetableId,
      vegetable: vegMap.get(l.vegetableId) ?? null,
      initialQuantityKg: l.initialQuantityKg,
      availableQuantityKg: l.availableQuantityKg,
      soldQuantityKg: l.soldQuantityKg,
      qualityGrade: l.qualityGrade,
      minPricePerKg: l.minPricePerKg,
      maxPricePerKg: l.maxPricePerKg,
      location: l.location,
      status: l.status,
      createdAt: l.createdAt,
      updatedAt: l.updatedAt,
      demo: Boolean(l.demo),
    });

    const marketRef = marketByVeg.get(target.vegetableId) ?? null;
    const otherActiveListings = listings
      .filter((l) => l.listingId !== target.listingId && l.vegetableId === target.vegetableId && l.status === 'active' && Number(l.availableQuantityKg) > 0)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(formatListing);

    return {
      listing: formatListing(target),
      marketReference: marketRef
        ? {
            latestPricePerKg: marketRef.latestPricePerKg,
            latestDate: marketRef.latestDate,
            marketName: marketRef.marketName,
            district: marketRef.district,
            source: marketRef.source,
            sevenDayAverage: marketRef.sevenDayAverage,
          }
        : null,
      otherActiveListings,
    };
  }

  async submitBid(buyerId, payload) {
    const listingId = typeof payload?.listingId === 'string' ? payload.listingId.trim() : '';
    if (!listingId) {
      throw createAppError(400, 'invalid_listing_id', 'Listing ID is required.');
    }
    const requestedQuantityKg = parsePositiveNumber(payload?.requestedQuantityKg, 'invalid_quantity');
    const offerPricePerKg = parsePositiveNumber(payload?.offerPricePerKg, 'invalid_price');
    const clientRequestId = typeof payload?.clientRequestId === 'string'
      ? cleanText(payload.clientRequestId, 64)
      : '';

    const [vegMap, farmerMap] = await Promise.all([
      this.#vegetableMap(),
      this.#farmerPublicMap(),
    ]);

    const bidRecord = await this.coordinated.run(async (state) => {
      if (clientRequestId) {
        const duplicate = state.bids.find(
          (b) => b.buyerId === buyerId && b.listingId === listingId && b.clientRequestId === clientRequestId,
        );
        if (duplicate) {
          return structuredClone(duplicate);
        }
      }

      const listing = state.listings.find((l) => l.listingId === listingId);
      if (!listing) {
        throw createAppError(404, 'listing_not_found', 'Listing was not found.');
      }
      if (listing.status !== 'active') {
        throw createAppError(409, 'listing_not_active', 'This listing is closed or sold out and no longer accepts bids.');
      }
      if (!Number.isFinite(listing.availableQuantityKg) || listing.availableQuantityKg <= 0) {
        throw createAppError(409, 'insufficient_stock', 'No remaining stock is available for this listing.');
      }
      if (requestedQuantityKg > listing.availableQuantityKg) {
        throw createAppError(409, 'insufficient_stock', 'Requested quantity exceeds remaining available stock.');
      }
      if (offerPricePerKg < listing.minPricePerKg || offerPricePerKg > listing.maxPricePerKg) {
        throw createAppError(409, 'offer_out_of_range', 'Offered price must be within the farmer price range.');
      }

      const amountPaise = computeBidTotalPaise(requestedQuantityKg, offerPricePerKg);
      const now = new Date().toISOString();
      const created = {
        bidId: makeId('BID'),
        buyerId,
        listingId: listing.listingId,
        farmerId: listing.farmerId,
        requestedQuantityKg,
        offerPricePerKg,
        totalOfferValue: paiseToRupees(amountPaise),
        amountPaise,
        status: 'pending',
        eligible: true,
        validationIssue: null,
        clientRequestId: clientRequestId || undefined,
        createdAt: now,
        updatedAt: now,
        demo: true,
      };

      if (this.wallet) {
        const resv = this.wallet.reserveFundsInState(state, {
          buyerId,
          farmerId: listing.farmerId,
          bidId: created.bidId,
          listingId: listing.listingId,
          amountPaise,
          vegetableId: listing.vegetableId,
          operationId: clientRequestId ? `RES-${clientRequestId}` : `RES-${created.bidId}`,
        });
        created.walletBacked = true;
        created.walletReservationId = resv.reservationId;
      }

      state.bids.push(created);
      state.notifications.push(
        this.#createNotificationRecord(
          listing.farmerId,
          'new_bid',
          created.bidId,
          'farmer.notifications.msg_new_bid',
          { vegetableId: listing.vegetableId, listingId: listing.listingId },
          'farmer',
        ),
        this.#createNotificationRecord(
          buyerId,
          'bid_submitted',
          created.bidId,
          'buyer.notifications.msg_bid_submitted',
          { vegetableId: listing.vegetableId, listingId: listing.listingId },
          'buyer',
        ),
      );

      return structuredClone(created);
    });

    const listing = (await this.listingsStore.read()).find((l) => l.listingId === bidRecord.listingId) ?? null;
    return {
      ...bidRecord,
      vegetable: listing ? (vegMap.get(listing.vegetableId) ?? null) : null,
      farmer: farmerMap.get(bidRecord.farmerId) ?? { farmerId: bidRecord.farmerId, publicName: bidRecord.farmerId },
      listing: listing
        ? {
            listingId: listing.listingId,
            vegetableId: listing.vegetableId,
            availableQuantityKg: listing.availableQuantityKg,
            minPricePerKg: listing.minPricePerKg,
            maxPricePerKg: listing.maxPricePerKg,
            location: listing.location,
            status: listing.status,
          }
        : null,
    };
  }

  async listBuyerBids(buyerId, { status = 'all' } = {}) {
    const [bids, listings, vegMap, farmerMap] = await Promise.all([
      this.bidsStore.read(),
      this.listingsStore.read(),
      this.#vegetableMap(),
      this.#farmerPublicMap(),
    ]);

    const listingMap = new Map(listings.map((l) => [l.listingId, l]));

    return bids
      .filter((b) => b.buyerId === buyerId)
      .filter((b) => !status || status === 'all' || b.status === status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((b) => {
        const listing = listingMap.get(b.listingId) ?? null;
        const vegetable = listing ? (vegMap.get(listing.vegetableId) ?? null) : null;
        const farmer = farmerMap.get(b.farmerId) ?? {
          farmerId: b.farmerId,
          publicName: b.farmerId,
          locationSummary: listing?.location || '',
        };
        const outOfStock = !listing || b.requestedQuantityKg > listing.availableQuantityKg;
        const outOfRange = !listing || b.offerPricePerKg < listing.minPricePerKg || b.offerPricePerKg > listing.maxPricePerKg;
        const stillEligible = b.status === 'pending' && Boolean(listing) && listing.status === 'active' && !outOfStock && !outOfRange;

        return {
          ...b,
          eligible: b.status === 'pending' ? stillEligible : false,
          validationIssue: b.status === 'pending'
            ? (listing?.status !== 'active' ? 'listing_not_active' : outOfStock ? 'insufficient_stock' : outOfRange ? 'out_of_price_range' : null)
            : null,
          vegetable,
          farmer,
          listing: listing
            ? {
                listingId: listing.listingId,
                vegetableId: listing.vegetableId,
                availableQuantityKg: listing.availableQuantityKg,
                minPricePerKg: listing.minPricePerKg,
                maxPricePerKg: listing.maxPricePerKg,
                location: listing.location,
                status: listing.status,
              }
            : null,
        };
      });
  }

  async listBuyerTransactions(buyerId) {
    const [transactions, vegMap, farmerMap] = await Promise.all([
      this.transactionsStore.read(),
      this.#vegetableMap(),
      this.#farmerPublicMap(),
    ]);

    return transactions
      .filter((t) => t.buyerId === buyerId)
      .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
      .map((t) => ({
        ...t,
        paymentMode: t.paymentMode || 'legacy_demo',
        paymentStatus: t.paymentStatus || 'pre_wallet',
        vegetable: vegMap.get(t.vegetableId) ?? null,
        farmer: farmerMap.get(t.farmerId) ?? { farmerId: t.farmerId, publicName: t.farmerId },
      }));
  }

  async createRequirement(buyerId, payload) {
    const vegetableId = typeof payload?.vegetableId === 'string' ? payload.vegetableId.trim() : '';
    const veg = await this.agriculture.getVegetableById(vegetableId);
    if (!veg) {
      throw createAppError(400, 'invalid_vegetable', 'Select a supported vegetable.');
    }

    const requiredQuantityKg = parsePositiveNumber(payload?.requiredQuantityKg, 'invalid_quantity');
    if (requiredQuantityKg > 100000) {
      throw createAppError(400, 'invalid_quantity', 'Quantity exceeds supported demo limit.');
    }

    const minExpectedPrice = parsePositiveNumber(payload?.minExpectedPrice, 'invalid_min_price');
    const maxExpectedPrice = parsePositiveNumber(payload?.maxExpectedPrice, 'invalid_max_price');
    if (maxExpectedPrice < minExpectedPrice) {
      throw createAppError(400, 'invalid_price_range', 'Maximum price must be greater than or equal to minimum price.');
    }

    const location = cleanText(payload?.location, 120);
    if (!location) {
      throw createAppError(400, 'invalid_location', 'Required location is required.');
    }

    const preferredQualityGrade = typeof payload?.preferredQualityGrade === 'string'
      ? payload.preferredQualityGrade.trim()
      : '';
    if (preferredQualityGrade && !VALID_GRADES.has(preferredQualityGrade)) {
      throw createAppError(400, 'invalid_quality_grade', 'Select Grade A, Grade B, or Grade C.');
    }

    const requiredDeliveryDate = typeof payload?.requiredDeliveryDate === 'string'
      ? payload.requiredDeliveryDate.trim()
      : '';
    if (requiredDeliveryDate && !/^\d{4}-\d{2}-\d{2}$/.test(requiredDeliveryDate)) {
      throw createAppError(400, 'invalid_delivery_date', 'Delivery date must use YYYY-MM-DD format.');
    }

    const note = cleanText(payload?.note ?? '', 240);
    const now = new Date().toISOString();
    const record = {
      requirementId: makeId('REQ'),
      buyerId,
      vegetableId: veg.vegetableId,
      requiredQuantityKg,
      minExpectedPrice,
      maxExpectedPrice,
      location,
      ...(preferredQualityGrade ? { preferredQualityGrade } : {}),
      ...(requiredDeliveryDate ? { requiredDeliveryDate } : {}),
      ...(note ? { note } : {}),
      status: 'open',
      createdAt: now,
      updatedAt: now,
      demo: true,
    };

    await this.coordinated.run(async (state) => {
      state.requests.push(record);
      state.notifications.push(
        this.#createNotificationRecord(
          buyerId,
          'requirement_published',
          record.requirementId,
          'buyer.notifications.msg_requirement_published',
          { vegetableId: veg.vegetableId },
          'buyer',
        ),
      );
    });

    return {
      ...record,
      vegetable: veg,
      responses: [],
    };
  }

  #enrichBuyerRequirement(req, responses, listingsMap, vegMap, farmerMap) {
    const reqResponses = responses
      .filter((r) => r.requirementId === req.requirementId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => {
        const listing = listingsMap.get(r.listingId) ?? null;
        const farmer = farmerMap.get(r.farmerId) ?? {
          farmerId: r.farmerId,
          publicName: r.farmerId,
          locationSummary: listing?.location || '',
        };
        const listingActive = Boolean(listing) && listing.status === 'active' && Number(listing.availableQuantityKg) > 0;
        const qtyOk = listingActive && Number(r.offeredQuantityKg) <= Number(listing.availableQuantityKg);
        const priceOk = Number(r.offeredPricePerKg) >= Number(req.minExpectedPrice) && Number(r.offeredPricePerKg) <= Number(req.maxExpectedPrice);
        const gradeOk = !req.preferredQualityGrade || (listing && listing.qualityGrade === req.preferredQualityGrade);
        const stillCompatible = req.status === 'open' && listingActive && qtyOk && priceOk && gradeOk;

        return {
          ...r,
          farmer,
          listing: listing
            ? {
                listingId: listing.listingId,
                availableQuantityKg: listing.availableQuantityKg,
                qualityGrade: listing.qualityGrade,
                minPricePerKg: listing.minPricePerKg,
                maxPricePerKg: listing.maxPricePerKg,
                location: listing.location,
                status: listing.status,
              }
            : null,
          stillCompatible,
          compatibilityIssue: !listingActive
            ? 'listing_unavailable'
            : !qtyOk
              ? 'insufficient_stock'
              : !priceOk
                ? 'price_changed'
                : !gradeOk
                  ? 'grade_mismatch'
                  : req.status !== 'open'
                    ? 'requirement_closed'
                    : null,
        };
      });

    return {
      ...req,
      vegetable: vegMap.get(req.vegetableId) ?? null,
      responses: reqResponses,
      responseCount: reqResponses.length,
    };
  }

  async listBuyerOwnRequirements(buyerId, { filter = 'all' } = {}) {
    const [requests, responses, listings, vegMap, farmerMap] = await Promise.all([
      this.requestsStore.read(),
      this.responsesStore.read(),
      this.listingsStore.read(),
      this.#vegetableMap(),
      this.#farmerPublicMap(),
    ]);

    const listingsMap = new Map(listings.map((l) => [l.listingId, l]));
    let mine = requests
      .filter((r) => r.buyerId === buyerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => this.#enrichBuyerRequirement(r, responses, listingsMap, vegMap, farmerMap));

    if (filter === 'active') {
      mine = mine.filter((r) => r.status === 'open');
    } else if (filter === 'closed') {
      mine = mine.filter((r) => r.status === 'closed');
    } else if (filter === 'responses') {
      mine = mine.filter((r) => r.responses.length > 0);
    }

    return mine;
  }

  async getBuyerRequirement(buyerId, requirementId) {
    const [requests, responses, listings, vegMap, farmerMap] = await Promise.all([
      this.requestsStore.read(),
      this.responsesStore.read(),
      this.listingsStore.read(),
      this.#vegetableMap(),
      this.#farmerPublicMap(),
    ]);

    const req = requests.find((r) => r.requirementId === requirementId);
    if (!req) {
      throw createAppError(404, 'requirement_not_found', 'Requirement was not found.');
    }
    if (req.buyerId !== buyerId) {
      throw createAppError(403, 'forbidden_requirement', 'You do not have access to this requirement.');
    }
    const listingsMap = new Map(listings.map((l) => [l.listingId, l]));
    return this.#enrichBuyerRequirement(req, responses, listingsMap, vegMap, farmerMap);
  }

  async updateRequirement(buyerId, requirementId, payload) {
    const vegMap = await this.#vegetableMap();
    const updated = await this.coordinated.run(async (state) => {
      const req = state.requests.find((r) => r.requirementId === requirementId);
      if (!req) {
        throw createAppError(404, 'requirement_not_found', 'Requirement was not found.');
      }
      if (req.buyerId !== buyerId) {
        throw createAppError(403, 'forbidden_requirement', 'You do not have permission to edit this requirement.');
      }
      if (req.status !== 'open') {
        throw createAppError(409, 'requirement_closed', 'Closed requirements cannot be edited.');
      }

      const nextQty = payload?.requiredQuantityKg !== undefined
        ? parsePositiveNumber(payload.requiredQuantityKg, 'invalid_quantity')
        : req.requiredQuantityKg;
      if (nextQty > 100000) {
        throw createAppError(400, 'invalid_quantity', 'Quantity exceeds supported demo limit.');
      }

      const nextMin = payload?.minExpectedPrice !== undefined
        ? parsePositiveNumber(payload.minExpectedPrice, 'invalid_min_price')
        : req.minExpectedPrice;
      const nextMax = payload?.maxExpectedPrice !== undefined
        ? parsePositiveNumber(payload.maxExpectedPrice, 'invalid_max_price')
        : req.maxExpectedPrice;
      if (nextMax < nextMin) {
        throw createAppError(400, 'invalid_price_range', 'Maximum price must be greater than or equal to minimum price.');
      }

      const nextLocation = payload?.location !== undefined
        ? cleanText(payload.location, 120)
        : req.location;
      if (!nextLocation) {
        throw createAppError(400, 'invalid_location', 'Required location is required.');
      }

      const nextGrade = payload?.preferredQualityGrade !== undefined
        ? String(payload.preferredQualityGrade || '').trim()
        : (req.preferredQualityGrade || '');
      if (nextGrade && !VALID_GRADES.has(nextGrade)) {
        throw createAppError(400, 'invalid_quality_grade', 'Select Grade A, Grade B, or Grade C.');
      }

      const nextDate = payload?.requiredDeliveryDate !== undefined
        ? String(payload.requiredDeliveryDate || '').trim()
        : (req.requiredDeliveryDate || '');
      if (nextDate && !/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
        throw createAppError(400, 'invalid_delivery_date', 'Delivery date must use YYYY-MM-DD format.');
      }

      const nextNote = payload?.note !== undefined ? cleanText(payload.note, 240) : (req.note || '');

      req.requiredQuantityKg = nextQty;
      req.minExpectedPrice = nextMin;
      req.maxExpectedPrice = nextMax;
      req.location = nextLocation;
      if (nextGrade) req.preferredQualityGrade = nextGrade;
      else delete req.preferredQualityGrade;
      if (nextDate) req.requiredDeliveryDate = nextDate;
      else delete req.requiredDeliveryDate;
      if (nextNote) req.note = nextNote;
      else delete req.note;
      req.updatedAt = new Date().toISOString();

      return structuredClone(req);
    });

    return {
      ...updated,
      vegetable: vegMap.get(updated.vegetableId) ?? null,
    };
  }

  async closeRequirement(buyerId, requirementId) {
    const vegMap = await this.#vegetableMap();
    const closed = await this.coordinated.run(async (state) => {
      const req = state.requests.find((r) => r.requirementId === requirementId);
      if (!req) {
        throw createAppError(404, 'requirement_not_found', 'Requirement was not found.');
      }
      if (req.buyerId !== buyerId) {
        throw createAppError(403, 'forbidden_requirement', 'You do not have permission to close this requirement.');
      }
      if (req.status === 'closed') {
        return structuredClone(req);
      }
      req.status = 'closed';
      req.updatedAt = new Date().toISOString();
      state.notifications.push(
        this.#createNotificationRecord(
          buyerId,
          'requirement_closed',
          req.requirementId,
          'buyer.notifications.msg_requirement_closed',
          { vegetableId: req.vegetableId },
          'buyer',
        ),
      );
      return structuredClone(req);
    });

    return {
      ...closed,
      vegetable: vegMap.get(closed.vegetableId) ?? null,
    };
  }

  async getRequirementResponsesForBuyer(buyerId, requirementId) {
    const req = await this.getBuyerRequirement(buyerId, requirementId);
    return req.responses;
  }

  async listBuyerNotifications(buyerId) {
    const notifications = await this.notificationsStore.read();
    const mine = notifications
      .filter((n) => n.recipientRole === 'buyer' && n.buyerId === buyerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return {
      unreadCount: mine.filter((n) => !n.read).length,
      notifications: mine,
    };
  }

  async markBuyerNotificationRead(buyerId, notificationId) {
    return this.coordinated.run(async (state) => {
      const target = state.notifications.find((n) => n.notificationId === notificationId);
      if (!target) {
        throw createAppError(404, 'notification_not_found', 'Notification was not found.');
      }
      if (target.recipientRole !== 'buyer' || target.buyerId !== buyerId) {
        throw createAppError(403, 'forbidden_notification', 'You do not have access to this notification.');
      }
      target.read = true;
      target.readAt = new Date().toISOString();
      return structuredClone(target);
    });
  }

  async markAllBuyerNotificationsRead(buyerId) {
    return this.coordinated.run(async (state) => {
      const now = new Date().toISOString();
      let updated = 0;
      for (const item of state.notifications) {
        if (item.recipientRole === 'buyer' && item.buyerId === buyerId && !item.read) {
          item.read = true;
          item.readAt = now;
          updated++;
        }
      }
      return { updated };
    });
  }
}
