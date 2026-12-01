import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  CoordinatedStoreGroup,
  JsonStore,
  createAppError,
} from '../../shared/services/json-store.service.js';
import {
  getWalletConfig,
  paiseToRupees,
  rupeesToPaise,
} from './money.js';

const defaultWalletsPath = fileURLToPath(new URL('../../../data/wallet/wallets.json', import.meta.url));
const defaultLedgerPath = fileURLToPath(new URL('../../../data/wallet/wallet-ledger.json', import.meta.url));
const defaultReservationsPath = fileURLToPath(new URL('../../../data/wallet/wallet-reservations.json', import.meta.url));
const defaultWithdrawalsPath = fileURLToPath(new URL('../../../data/wallet/wallet-withdrawals.json', import.meta.url));

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function makeWalletId(role, ownerId) {
  const tag = role === 'buyer' ? 'BUYER' : 'FARMER';
  return `WAL-${tag}-${ownerId}`;
}

function cleanOperationId(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 72);
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeWallet(wallet) {
  if (!wallet) return null;
  const balancePaise = Number(wallet.balancePaise || 0);
  const reservedPaise = Number(wallet.reservedPaise || 0);
  const availablePaise = balancePaise - reservedPaise;
  return {
    walletId: wallet.walletId,
    ownerRole: wallet.ownerRole,
    ownerId: wallet.ownerId,
    currency: wallet.currency || 'INR',
    balancePaise,
    reservedPaise,
    availablePaise,
    balanceRupees: paiseToRupees(balancePaise),
    reservedRupees: paiseToRupees(reservedPaise),
    availableRupees: paiseToRupees(availablePaise),
    status: wallet.status || 'active',
    demo: true,
    createdAt: wallet.createdAt,
    updatedAt: wallet.updatedAt,
  };
}

function assertWalletInvariants(wallet) {
  if (!Number.isSafeInteger(wallet.balancePaise) || wallet.balancePaise < 0) {
    throw createAppError(409, 'wallet_invariant_violation', 'Wallet balance invariant failed (negative balance).');
  }
  if (!Number.isSafeInteger(wallet.reservedPaise) || wallet.reservedPaise < 0) {
    throw createAppError(409, 'wallet_invariant_violation', 'Wallet reserved invariant failed (negative reserve).');
  }
  if (wallet.reservedPaise > wallet.balancePaise) {
    throw createAppError(409, 'wallet_invariant_violation', 'Reserved balance cannot exceed total wallet balance.');
  }
}

export class WalletService {
  constructor({
    farmerStorage = null,
    buyerStorage = null,
    walletsPath = defaultWalletsPath,
    ledgerPath = defaultLedgerPath,
    reservationsPath = defaultReservationsPath,
    withdrawalsPath = defaultWithdrawalsPath,
    marketplace = null,
  } = {}) {
    this.farmerStorage = farmerStorage;
    this.buyerStorage = buyerStorage;
    this.marketplace = marketplace;

    this.walletsStore = new JsonStore(walletsPath, { defaultValue: [] });
    this.ledgerStore = new JsonStore(ledgerPath, { defaultValue: [] });
    this.reservationsStore = new JsonStore(reservationsPath, { defaultValue: [] });
    this.withdrawalsStore = new JsonStore(withdrawalsPath, { defaultValue: [] });

    this.coordinated = new CoordinatedStoreGroup({
      wallets: this.walletsStore,
      walletLedger: this.ledgerStore,
      walletReservations: this.reservationsStore,
      walletWithdrawals: this.withdrawalsStore,
    });
  }

  attachToCoordinator(coordinator, transactionsStore = null, notificationsStore = null) {
    this.coordinated = coordinator;
    this.transactionsStore = transactionsStore || this.transactionsStore;
    this.notificationsStore = notificationsStore || this.notificationsStore;
  }

  #createNotification(recipientRole, recipientId, type, relatedRecordId, localizedMessageKey, extra = {}) {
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

  #findOrCreateWalletInState(state, ownerRole, ownerId) {
    const wallets = state.wallets;
    let wallet = wallets.find((w) => w.ownerRole === ownerRole && w.ownerId === ownerId);
    if (!wallet) {
      const now = new Date().toISOString();
      const config = getWalletConfig();
      wallet = {
        walletId: makeWalletId(ownerRole, ownerId),
        ownerRole,
        ownerId,
        currency: config.currency,
        balancePaise: 0,
        reservedPaise: 0,
        status: 'active',
        demo: true,
        createdAt: now,
        updatedAt: now,
      };
      wallets.push(wallet);
    }
    return wallet;
  }

  async ensureWalletForAccount(ownerRole, ownerId) {
    if (!['farmer', 'buyer'].includes(ownerRole) || typeof ownerId !== 'string' || !ownerId.trim()) {
      throw createAppError(400, 'invalid_wallet_owner', 'Valid wallet role and owner ID are required.');
    }
    const cleanId = ownerId.trim();
    return this.coordinated.run(async (state) => {
      const wallet = this.#findOrCreateWalletInState(state, ownerRole, cleanId);
      return sanitizeWallet(wallet);
    });
  }

  /**
   * Idempotently initializes zero-balance wallets for all existing registered farmers
   * and registered buyers. Never creates wallets for unregistered fictional fixture buyers
   * and never resets existing balances.
   */
  async ensureAllRegisteredWallets() {
    const [farmers, buyers, existingWallets] = await Promise.all([
      this.farmerStorage ? this.farmerStorage.readFarmers().catch(() => []) : Promise.resolve([]),
      this.buyerStorage ? this.buyerStorage.readBuyers().catch(() => []) : Promise.resolve([]),
      this.walletsStore.read(),
    ]);

    const targets = [];
    for (const f of farmers) {
      if (f?.farmerId && !existingWallets.some((w) => w.ownerRole === 'farmer' && w.ownerId === f.farmerId)) {
        targets.push(['farmer', f.farmerId]);
      }
    }
    for (const b of buyers) {
      if (b?.buyerId && !existingWallets.some((w) => w.ownerRole === 'buyer' && w.ownerId === b.buyerId)) {
        targets.push(['buyer', b.buyerId]);
      }
    }

    if (targets.length === 0) return { initializedCount: 0 };

    return this.coordinated.run(async (state) => {
      let added = 0;
      for (const [role, id] of targets) {
        const before = state.wallets.length;
        this.#findOrCreateWalletInState(state, role, id);
        if (state.wallets.length > before) added += 1;
      }
      return { initializedCount: added };
    });
  }

  async getWalletSummary(ownerRole, ownerId) {
    const existing = (await this.walletsStore.read()).find(
      (w) => w.ownerRole === ownerRole && w.ownerId === ownerId,
    );
    if (existing) return sanitizeWallet(existing);
    return this.ensureWalletForAccount(ownerRole, ownerId);
  }

  async getWalletStatsForDashboard(ownerRole, ownerId) {
    const [wallet, ledger, withdrawals] = await Promise.all([
      this.getWalletSummary(ownerRole, ownerId),
      this.ledgerStore.read(),
      this.withdrawalsStore.read(),
    ]);

    const myEntries = ledger.filter((e) => e.ownerRole === ownerRole && e.ownerId === ownerId);
    const settledSalePaise = myEntries
      .filter((e) => e.eventType === 'sale_credit' && e.status === 'completed')
      .reduce((sum, e) => sum + Number(e.amountPaise || 0), 0);
    const settledPurchasePaise = myEntries
      .filter((e) => e.eventType === 'purchase_debit' && e.status === 'completed')
      .reduce((sum, e) => sum + Number(e.amountPaise || 0), 0);
    const totalWithdrawnPaise = withdrawals
      .filter((w) => w.ownerRole === 'farmer' && w.ownerId === ownerId && w.status === 'completed')
      .reduce((sum, w) => sum + Number(w.amountPaise || 0), 0);
    const totalRechargedPaise = myEntries
      .filter((e) => e.eventType === 'demo_recharge' && e.status === 'completed')
      .reduce((sum, e) => sum + Number(e.amountPaise || 0), 0);

    return {
      walletId: wallet.walletId,
      availablePaise: wallet.availablePaise,
      balancePaise: wallet.balancePaise,
      reservedPaise: wallet.reservedPaise,
      availableBalanceRupees: wallet.availableRupees,
      totalBalanceRupees: wallet.balanceRupees,
      reservedBalanceRupees: wallet.reservedRupees,
      settledEarningsPaise: settledSalePaise,
      settledEarningsRupees: paiseToRupees(settledSalePaise),
      settledPurchasesPaise: settledPurchasePaise,
      settledPurchasesRupees: paiseToRupees(settledPurchasePaise),
      totalWithdrawalsPaise: totalWithdrawnPaise,
      totalWithdrawalsRupees: paiseToRupees(totalWithdrawnPaise),
      totalRechargedPaise,
      totalRechargedRupees: paiseToRupees(totalRechargedPaise),
    };
  }

  #appendLedgerEntry(state, wallet, {
    eventType,
    amountPaise,
    balanceDeltaPaise,
    reservedDeltaPaise,
    balanceBeforePaise,
    reservedBeforePaise,
    operationId,
    transferId = null,
    relatedBidId = null,
    relatedListingId = null,
    relatedTransactionId = null,
    relatedWithdrawalId = null,
    receiptId = null,
    note = '',
  }) {
    const entry = {
      ledgerEntryId: makeId('LDG'),
      walletId: wallet.walletId,
      ownerRole: wallet.ownerRole,
      ownerId: wallet.ownerId,
      eventType,
      amountPaise,
      balanceDeltaPaise,
      reservedDeltaPaise,
      balanceBeforePaise,
      balanceAfterPaise: wallet.balancePaise,
      reservedBeforePaise,
      reservedAfterPaise: wallet.reservedPaise,
      operationId,
      ...(transferId ? { transferId } : {}),
      ...(relatedBidId ? { relatedBidId } : {}),
      ...(relatedListingId ? { relatedListingId } : {}),
      ...(relatedTransactionId ? { relatedTransactionId } : {}),
      ...(relatedWithdrawalId ? { relatedWithdrawalId } : {}),
      ...(receiptId ? { receiptId } : {}),
      ...(note ? { note } : {}),
      createdAt: new Date().toISOString(),
      status: 'completed',
      demo: true,
    };
    state.walletLedger.push(entry);
    return entry;
  }

  async rechargeDemoMoney(buyerId, { amountRupees, clientRequestId } = {}) {
    const config = getWalletConfig();
    if (!config.enabled) {
      throw createAppError(503, 'wallet_disabled', 'Wallet subsystem is disabled.');
    }
    const amountPaise = rupeesToPaise(amountRupees, 'invalid_recharge_amount');
    if (amountPaise > config.maxRechargePaise) {
      throw createAppError(
        400,
        'recharge_limit_exceeded',
        `Single demo recharge cannot exceed ₹${paiseToRupees(config.maxRechargePaise)}.`,
      );
    }

    const opId = cleanOperationId(clientRequestId) || makeId('RCHOP');

    return this.coordinated.run(async (state) => {
      const recon = this.reconcileState(state);
      if (!recon.ok) {
        throw createAppError(409, 'wallet_reconciliation_failed', recon.errors[0]);
      }

      const existing = state.walletLedger.find(
        (e) => e.ownerRole === 'buyer' && e.ownerId === buyerId && e.eventType === 'demo_recharge' && e.operationId === opId,
      );
      if (existing) {
        if (existing.amountPaise !== amountPaise) {
          throw createAppError(409, 'idempotency_conflict', 'This recharge request ID was already used with a different amount.');
        }
        const wallet = this.#findOrCreateWalletInState(state, 'buyer', buyerId);
        return {
          wallet: sanitizeWallet(wallet),
          ledgerEntry: structuredClone(existing),
          receiptId: existing.receiptId || existing.ledgerEntryId,
          duplicate: true,
        };
      }

      const wallet = this.#findOrCreateWalletInState(state, 'buyer', buyerId);
      const beforeBal = wallet.balancePaise;
      const beforeRes = wallet.reservedPaise;
      const receiptId = makeId('RCP-RCH');

      wallet.balancePaise += amountPaise;
      wallet.updatedAt = new Date().toISOString();
      assertWalletInvariants(wallet);

      const entry = this.#appendLedgerEntry(state, wallet, {
        eventType: 'demo_recharge',
        amountPaise,
        balanceDeltaPaise: amountPaise,
        reservedDeltaPaise: 0,
        balanceBeforePaise: beforeBal,
        reservedBeforePaise: beforeRes,
        operationId: opId,
        receiptId,
        note: 'Simulated demo wallet recharge (no real money)',
      });

      if (Array.isArray(state.notifications)) {
        state.notifications.push(
          this.#createNotification(
            'buyer',
            buyerId,
            'wallet_recharged',
            entry.ledgerEntryId,
            'buyer.notifications.msg_wallet_recharged',
            { amountRupees: paiseToRupees(amountPaise), receiptId },
          ),
        );
      }

      return {
        wallet: sanitizeWallet(wallet),
        ledgerEntry: structuredClone(entry),
        receiptId,
        duplicate: false,
      };
    });
  }

  async withdrawDemoMoney(farmerId, { amountRupees, clientRequestId } = {}) {
    const config = getWalletConfig();
    if (!config.enabled) {
      throw createAppError(503, 'wallet_disabled', 'Wallet subsystem is disabled.');
    }
    const amountPaise = rupeesToPaise(amountRupees, 'invalid_withdrawal_amount');
    if (amountPaise > config.maxWithdrawalPaise) {
      throw createAppError(
        400,
        'withdrawal_limit_exceeded',
        `Single demo withdrawal cannot exceed ₹${paiseToRupees(config.maxWithdrawalPaise)}.`,
      );
    }

    const opId = cleanOperationId(clientRequestId) || makeId('WDRWOP');

    return this.coordinated.run(async (state) => {
      const recon = this.reconcileState(state);
      if (!recon.ok) {
        throw createAppError(409, 'wallet_reconciliation_failed', recon.errors[0]);
      }

      const existingWithdrawal = state.walletWithdrawals.find(
        (w) => w.ownerRole === 'farmer' && w.ownerId === farmerId && w.operationId === opId,
      );
      if (existingWithdrawal) {
        if (existingWithdrawal.amountPaise !== amountPaise) {
          throw createAppError(409, 'idempotency_conflict', 'This withdrawal request ID was already used with a different amount.');
        }
        const wallet = this.#findOrCreateWalletInState(state, 'farmer', farmerId);
        return {
          wallet: sanitizeWallet(wallet),
          withdrawal: structuredClone(existingWithdrawal),
          receiptId: existingWithdrawal.receiptId,
          duplicate: true,
        };
      }

      const wallet = this.#findOrCreateWalletInState(state, 'farmer', farmerId);
      const availablePaise = wallet.balancePaise - wallet.reservedPaise;
      if (amountPaise > availablePaise) {
        throw createAppError(
          409,
          'insufficient_wallet_balance',
          `Insufficient available balance. Available: ₹${paiseToRupees(availablePaise)}, requested withdrawal: ₹${paiseToRupees(amountPaise)}.`,
        );
      }

      const beforeBal = wallet.balancePaise;
      const beforeRes = wallet.reservedPaise;
      const now = new Date().toISOString();
      const receiptId = makeId('RCP-WDR');

      wallet.balancePaise -= amountPaise;
      wallet.updatedAt = now;
      assertWalletInvariants(wallet);

      const withdrawal = {
        withdrawalId: makeId('WDR'),
        walletId: wallet.walletId,
        ownerRole: 'farmer',
        ownerId: farmerId,
        amountPaise,
        amountRupees: paiseToRupees(amountPaise),
        currency: wallet.currency || 'INR',
        operationId: opId,
        receiptId,
        status: 'completed',
        note: 'Simulated demo withdrawal (no bank transfer performed)',
        createdAt: now,
        demo: true,
      };
      state.walletWithdrawals.push(withdrawal);

      this.#appendLedgerEntry(state, wallet, {
        eventType: 'demo_withdrawal',
        amountPaise,
        balanceDeltaPaise: -amountPaise,
        reservedDeltaPaise: 0,
        balanceBeforePaise: beforeBal,
        reservedBeforePaise: beforeRes,
        operationId: opId,
        relatedWithdrawalId: withdrawal.withdrawalId,
        receiptId,
        note: 'Simulated demo withdrawal',
      });

      if (Array.isArray(state.notifications)) {
        state.notifications.push(
          this.#createNotification(
            'farmer',
            farmerId,
            'wallet_withdrawn',
            withdrawal.withdrawalId,
            'farmer.notifications.msg_wallet_withdrawn',
            { amountRupees: paiseToRupees(amountPaise), receiptId },
          ),
        );
      }

      return {
        wallet: sanitizeWallet(wallet),
        withdrawal: structuredClone(withdrawal),
        receiptId,
        duplicate: false,
      };
    });
  }

  /**
   * Executes inside the unified Marketplace+Wallet coordinated transaction during bid submission.
   */
  reserveFundsInState(state, { buyerId, farmerId, bidId, listingId, amountPaise, vegetableId, operationId }) {
    const recon = this.reconcileState(state);
    if (!recon.ok) {
      throw createAppError(409, 'wallet_reconciliation_failed', recon.errors[0]);
    }

    const opId = cleanOperationId(operationId) || `RES-${bidId}`;
    const existing = state.walletReservations.find((r) => r.bidId === bidId);
    if (existing) {
      throw createAppError(409, 'duplicate_reservation', 'A wallet reservation already exists for this bid.');
    }

    const wallet = this.#findOrCreateWalletInState(state, 'buyer', buyerId);
    const availablePaise = wallet.balancePaise - wallet.reservedPaise;
    if (amountPaise > availablePaise) {
      const shortagePaise = amountPaise - availablePaise;
      const err = createAppError(
        409,
        'insufficient_wallet_balance',
        `Insufficient wallet balance. Required: ₹${paiseToRupees(amountPaise)}, Available: ₹${paiseToRupees(availablePaise)}, Shortage: ₹${paiseToRupees(shortagePaise)}.`,
      );
      err.details = {
        requiredPaise: amountPaise,
        availablePaise,
        shortagePaise,
        requiredRupees: paiseToRupees(amountPaise),
        availableRupees: paiseToRupees(availablePaise),
        shortageRupees: paiseToRupees(shortagePaise),
      };
      throw err;
    }

    const beforeBal = wallet.balancePaise;
    const beforeRes = wallet.reservedPaise;
    const now = new Date().toISOString();

    wallet.reservedPaise += amountPaise;
    wallet.updatedAt = now;
    assertWalletInvariants(wallet);

    const reservation = {
      reservationId: makeId('RES'),
      walletId: wallet.walletId,
      buyerId,
      farmerId,
      bidId,
      listingId,
      amountPaise,
      amountRupees: paiseToRupees(amountPaise),
      status: 'active',
      operationId: opId,
      createdAt: now,
      updatedAt: now,
      settledAt: null,
      releasedAt: null,
      releaseReason: null,
      relatedTransactionId: null,
      demo: true,
    };
    state.walletReservations.push(reservation);

    this.#appendLedgerEntry(state, wallet, {
      eventType: 'funds_reserved',
      amountPaise,
      balanceDeltaPaise: 0,
      reservedDeltaPaise: amountPaise,
      balanceBeforePaise: beforeBal,
      reservedBeforePaise: beforeRes,
      operationId: opId,
      relatedBidId: bidId,
      relatedListingId: listingId,
      note: 'Reserved funds for pending vegetable bid',
    });

    if (Array.isArray(state.notifications)) {
      state.notifications.push(
        this.#createNotification(
          'buyer',
          buyerId,
          'wallet_reserved',
          bidId,
          'buyer.notifications.msg_wallet_reserved',
          { vegetableId, amountRupees: paiseToRupees(amountPaise) },
        ),
      );
    }

    return reservation;
  }

  /**
   * Executes inside the unified coordinated transaction during bid acceptance.
   */
  settleReservationInState(state, { bid, farmerId, transaction, expectedAmountPaise, vegetableId, operationId }) {
    const recon = this.reconcileState(state);
    if (!recon.ok) {
      throw createAppError(409, 'wallet_reconciliation_failed', recon.errors[0]);
    }

    const reservation = state.walletReservations.find((r) => r.bidId === bid.bidId);
    if (!reservation) {
      throw createAppError(409, 'reservation_missing', 'No active wallet reservation found for this bid.');
    }
    if (reservation.buyerId !== bid.buyerId || reservation.farmerId !== farmerId) {
      throw createAppError(409, 'reservation_owner_mismatch', 'Reservation owner details do not match this bid.');
    }
    if (reservation.status !== 'active') {
      throw createAppError(409, 'reservation_not_active', `Reservation cannot settle from status "${reservation.status}".`);
    }
    if (reservation.amountPaise !== expectedAmountPaise) {
      throw createAppError(409, 'settlement_amount_mismatch', 'Reserved amount does not match authoritative bid total.');
    }

    const buyerWallet = state.wallets.find(
      (w) => w.ownerRole === 'buyer' && w.ownerId === bid.buyerId && w.walletId === reservation.walletId,
    );
    if (!buyerWallet) {
      throw createAppError(409, 'buyer_wallet_missing', 'Registered buyer wallet was not found.');
    }
    const farmerWallet = this.#findOrCreateWalletInState(state, 'farmer', farmerId);

    if (buyerWallet.reservedPaise < expectedAmountPaise || buyerWallet.balancePaise < expectedAmountPaise) {
      throw createAppError(409, 'insufficient_reserved_balance', 'Buyer wallet balance/reserve cannot settle this amount.');
    }

    const alreadySettled = state.walletLedger.some(
      (e) => e.relatedBidId === bid.bidId && (e.eventType === 'purchase_debit' || e.eventType === 'sale_credit'),
    );
    if (alreadySettled) {
      throw createAppError(409, 'duplicate_settlement', 'Payment for this bid was already settled.');
    }

    const now = new Date().toISOString();
    const transferId = makeId('TRF');
    const receiptId = makeId('RCP-TXN');
    const opId = cleanOperationId(operationId) || `STL-${bid.bidId}`;

    const buyerBalBefore = buyerWallet.balancePaise;
    const buyerResBefore = buyerWallet.reservedPaise;
    buyerWallet.balancePaise -= expectedAmountPaise;
    buyerWallet.reservedPaise -= expectedAmountPaise;
    buyerWallet.updatedAt = now;
    assertWalletInvariants(buyerWallet);

    const farmerBalBefore = farmerWallet.balancePaise;
    const farmerResBefore = farmerWallet.reservedPaise;
    farmerWallet.balancePaise += expectedAmountPaise;
    farmerWallet.updatedAt = now;
    assertWalletInvariants(farmerWallet);

    reservation.status = 'settled';
    reservation.settledAt = now;
    reservation.updatedAt = now;
    reservation.relatedTransactionId = transaction.transactionId;

    transaction.paymentMode = 'demo_wallet';
    transaction.paymentStatus = 'demo_settled';
    transaction.walletTransferId = transferId;
    transaction.reservationId = reservation.reservationId;
    transaction.settledAmountPaise = expectedAmountPaise;
    transaction.settledAt = now;
    transaction.receiptId = receiptId;

    this.#appendLedgerEntry(state, buyerWallet, {
      eventType: 'purchase_debit',
      amountPaise: expectedAmountPaise,
      balanceDeltaPaise: -expectedAmountPaise,
      reservedDeltaPaise: -expectedAmountPaise,
      balanceBeforePaise: buyerBalBefore,
      reservedBeforePaise: buyerResBefore,
      operationId: `${opId}-DEBIT`,
      transferId,
      relatedBidId: bid.bidId,
      relatedListingId: bid.listingId,
      relatedTransactionId: transaction.transactionId,
      receiptId,
      note: 'Settled purchase debit from reserved wallet funds',
    });

    this.#appendLedgerEntry(state, farmerWallet, {
      eventType: 'sale_credit',
      amountPaise: expectedAmountPaise,
      balanceDeltaPaise: expectedAmountPaise,
      reservedDeltaPaise: 0,
      balanceBeforePaise: farmerBalBefore,
      reservedBeforePaise: farmerResBefore,
      operationId: `${opId}-CREDIT`,
      transferId,
      relatedBidId: bid.bidId,
      relatedListingId: bid.listingId,
      relatedTransactionId: transaction.transactionId,
      receiptId,
      note: 'Settled vegetable sale credit to farmer wallet',
    });

    if (Array.isArray(state.notifications)) {
      state.notifications.push(
        this.#createNotification(
          'farmer',
          farmerId,
          'wallet_payment_received',
          transaction.transactionId,
          'farmer.notifications.msg_wallet_payment_received',
          { vegetableId, amountRupees: paiseToRupees(expectedAmountPaise), receiptId },
        ),
        this.#createNotification(
          'buyer',
          bid.buyerId,
          'wallet_payment_settled',
          transaction.transactionId,
          'buyer.notifications.msg_wallet_settled',
          { vegetableId, amountRupees: paiseToRupees(expectedAmountPaise), receiptId },
        ),
      );
    }

    return {
      transferId,
      receiptId,
      reservation: structuredClone(reservation),
      buyerWallet: sanitizeWallet(buyerWallet),
      farmerWallet: sanitizeWallet(farmerWallet),
    };
  }

  /**
   * Releases an active wallet reservation when a bid is rejected or invalidated.
   * Safe and idempotent if no reservation exists (legacy bid) or already released/settled.
   */
  releaseReservationInState(state, { bid, reason = 'bid_rejected', vegetableId = null, operationId = '' }) {
    const reservation = state.walletReservations.find((r) => r.bidId === bid.bidId);
    if (!reservation || reservation.status !== 'active') {
      return null;
    }

    const buyerWallet = state.wallets.find(
      (w) => w.ownerRole === 'buyer' && w.ownerId === reservation.buyerId && w.walletId === reservation.walletId,
    );
    if (!buyerWallet) {
      throw createAppError(409, 'buyer_wallet_missing', 'Buyer wallet for active reservation was not found.');
    }
    if (buyerWallet.reservedPaise < reservation.amountPaise) {
      throw createAppError(409, 'wallet_invariant_violation', 'Reserved wallet balance is lower than active reservation.');
    }

    const opId = cleanOperationId(operationId) || `REL-${bid.bidId}`;
    const alreadyReleased = state.walletLedger.some(
      (e) => e.relatedBidId === bid.bidId && e.eventType === 'reservation_released',
    );
    if (alreadyReleased) {
      throw createAppError(409, 'duplicate_release', 'Reservation for this bid was already released.');
    }

    const now = new Date().toISOString();
    const beforeBal = buyerWallet.balancePaise;
    const beforeRes = buyerWallet.reservedPaise;

    buyerWallet.reservedPaise -= reservation.amountPaise;
    buyerWallet.updatedAt = now;
    assertWalletInvariants(buyerWallet);

    reservation.status = 'released';
    reservation.releasedAt = now;
    reservation.updatedAt = now;
    reservation.releaseReason = reason;

    this.#appendLedgerEntry(state, buyerWallet, {
      eventType: 'reservation_released',
      amountPaise: reservation.amountPaise,
      balanceDeltaPaise: 0,
      reservedDeltaPaise: -reservation.amountPaise,
      balanceBeforePaise: beforeBal,
      reservedBeforePaise: beforeRes,
      operationId: opId,
      relatedBidId: bid.bidId,
      relatedListingId: bid.listingId,
      note: `Released reserved funds (${reason})`,
    });

    if (Array.isArray(state.notifications)) {
      state.notifications.push(
        this.#createNotification(
          'buyer',
          reservation.buyerId,
          'wallet_released',
          bid.bidId,
          'buyer.notifications.msg_wallet_released',
          { vegetableId, amountRupees: paiseToRupees(reservation.amountPaise), reason },
        ),
      );
    }

    return structuredClone(reservation);
  }

  reconcileState(state) {
    const errors = [];
    const wallets = state.wallets || [];
    const ledger = state.walletLedger || [];
    const reservations = state.walletReservations || [];
    const withdrawals = state.walletWithdrawals || [];

    const activeReserveByWallet = new Map();
    for (const r of reservations) {
      if (r.status === 'active') {
        activeReserveByWallet.set(r.walletId, (activeReserveByWallet.get(r.walletId) || 0) + Number(r.amountPaise || 0));
      }
    }

    const balByWallet = new Map();
    const resByWallet = new Map();
    const settlementPairs = new Map();

    for (const e of ledger) {
      if (e.status !== 'completed') continue;
      balByWallet.set(e.walletId, (balByWallet.get(e.walletId) || 0) + Number(e.balanceDeltaPaise || 0));
      resByWallet.set(e.walletId, (resByWallet.get(e.walletId) || 0) + Number(e.reservedDeltaPaise || 0));

      if (e.eventType === 'purchase_debit' || e.eventType === 'sale_credit') {
        const key = e.transferId || e.relatedTransactionId;
        const pair = settlementPairs.get(key) || { debits: [], credits: [] };
        if (e.eventType === 'purchase_debit') pair.debits.push(e);
        else pair.credits.push(e);
        settlementPairs.set(key, pair);
      }
    }

    for (const w of wallets) {
      if (!Number.isSafeInteger(w.balancePaise) || w.balancePaise < 0) {
        errors.push(`Negative balance on wallet ${w.walletId}`);
      }
      if (!Number.isSafeInteger(w.reservedPaise) || w.reservedPaise < 0) {
        errors.push(`Negative reserved balance on wallet ${w.walletId}`);
      }
      if (w.reservedPaise > w.balancePaise) {
        errors.push(`Reserved exceeds total balance on wallet ${w.walletId}`);
      }
      const expectedBal = balByWallet.get(w.walletId) || 0;
      const expectedRes = resByWallet.get(w.walletId) || 0;
      const expectedActive = activeReserveByWallet.get(w.walletId) || 0;
      if (w.balancePaise !== expectedBal) {
        errors.push(`Ledger balance mismatch for wallet ${w.walletId} (${w.balancePaise} !== ${expectedBal})`);
      }
      if (w.reservedPaise !== expectedRes) {
        errors.push(`Ledger reserve mismatch for wallet ${w.walletId} (${w.reservedPaise} !== ${expectedRes})`);
      }
      if (w.reservedPaise !== expectedActive) {
        errors.push(`Active reservation mismatch for wallet ${w.walletId} (${w.reservedPaise} !== ${expectedActive})`);
      }
    }

    for (const [key, pair] of settlementPairs.entries()) {
      if (pair.debits.length !== 1 || pair.credits.length !== 1) {
        errors.push(`Unpaired settlement transfer ${key}`);
      } else if (pair.debits[0].amountPaise !== pair.credits[0].amountPaise) {
        errors.push(`Settlement amount mismatch for transfer ${key}`);
      }
    }

    // Withdrawal duplicate operation check
    const seenWdrOps = new Set();
    for (const wd of withdrawals) {
      const k = `${wd.ownerRole}:${wd.ownerId}:${wd.operationId}`;
      if (seenWdrOps.has(k)) {
        errors.push(`Duplicate withdrawal operation ${k}`);
      }
      seenWdrOps.add(k);
    }

    return { ok: errors.length === 0, errors };
  }

  async checkConsistency() {
    const [wallets, walletLedger, walletReservations, walletWithdrawals] = await Promise.all([
      this.walletsStore.read(),
      this.ledgerStore.read(),
      this.reservationsStore.read(),
      this.withdrawalsStore.read(),
    ]);
    return this.reconcileState({ wallets, walletLedger, walletReservations, walletWithdrawals });
  }

  async listHistory(ownerRole, ownerId, { filter = 'all', page = 1, limit = 25 } = {}) {
    const ledger = await this.ledgerStore.read();
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 25));
    const safePage = Math.max(1, Number(page) || 1);

    let items = ledger
      .filter((e) => e.ownerRole === ownerRole && e.ownerId === ownerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    if (filter === 'credits') {
      items = items.filter((e) => e.balanceDeltaPaise > 0);
    } else if (filter === 'debits') {
      items = items.filter((e) => e.balanceDeltaPaise < 0);
    } else if (filter === 'reservations') {
      items = items.filter((e) => e.eventType === 'funds_reserved');
    } else if (filter === 'released') {
      items = items.filter((e) => e.eventType === 'reservation_released');
    } else if (filter === 'recharges') {
      items = items.filter((e) => e.eventType === 'demo_recharge');
    } else if (filter === 'withdrawals') {
      items = items.filter((e) => e.eventType === 'demo_withdrawal');
    }

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const clampedPage = Math.min(safePage, totalPages);
    const start = (clampedPage - 1) * safeLimit;
    const paged = items.slice(start, start + safeLimit).map((e) => ({
      ...e,
      amountRupees: paiseToRupees(e.amountPaise),
      balanceAfterRupees: paiseToRupees(e.balanceAfterPaise),
      availableAfterRupees: paiseToRupees(Number(e.balanceAfterPaise || 0) - Number(e.reservedAfterPaise || 0)),
    }));

    return {
      entries: paged,
      pagination: { page: clampedPage, limit: safeLimit, total, totalPages },
    };
  }

  async listBuyerReservations(buyerId, { status = 'all' } = {}) {
    const [reservations, vegMap, listings] = await Promise.all([
      this.reservationsStore.read(),
      this.marketplace?.agriculture ? this.marketplace.agriculture.getVegetables().then((list) => new Map(list.map((v) => [v.vegetableId, v]))) : Promise.resolve(new Map()),
      this.marketplace?.listingsStore ? this.marketplace.listingsStore.read() : Promise.resolve([]),
    ]);
    const listingMap = new Map(listings.map((l) => [l.listingId, l]));

    return reservations
      .filter((r) => r.buyerId === buyerId)
      .filter((r) => !status || status === 'all' || r.status === status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => {
        const listing = listingMap.get(r.listingId) || null;
        const veg = listing ? (vegMap.get(listing.vegetableId) || null) : null;
        return {
          ...r,
          amountRupees: paiseToRupees(r.amountPaise),
          vegetableId: listing?.vegetableId || null,
          vegetable: veg,
        };
      });
  }

  async getReceipt(ownerRole, ownerId, receiptId) {
    if (typeof receiptId !== 'string' || !receiptId.trim()) {
      throw createAppError(400, 'invalid_receipt_id', 'Receipt ID is required.');
    }
    const cleanId = receiptId.trim();

    const [ledger, withdrawals, transactions] = await Promise.all([
      this.ledgerStore.read(),
      this.withdrawalsStore.read(),
      this.marketplace?.transactionsStore ? this.marketplace.transactionsStore.read() : Promise.resolve([]),
    ]);

    const txnByReceipt = transactions.find(
      (t) => (t.receiptId === cleanId || t.transactionId === cleanId) && t.status === 'completed',
    );
    if (txnByReceipt) {
      const ownsTxn = (ownerRole === 'farmer' && txnByReceipt.farmerId === ownerId)
        || (ownerRole === 'buyer' && txnByReceipt.buyerId === ownerId);
      if (!ownsTxn) {
        throw createAppError(403, 'forbidden_receipt', 'You do not have access to this payment receipt.');
      }
      if (txnByReceipt.paymentMode !== 'demo_wallet') {
        throw createAppError(409, 'legacy_transaction_receipt', 'Pre-wallet legacy demo transactions do not have a wallet settlement receipt.');
      }
      const veg = this.marketplace?.agriculture
        ? await this.marketplace.agriculture.getVegetableById(txnByReceipt.vegetableId).catch(() => null)
        : null;
      return {
        receiptType: ownerRole === 'farmer' ? 'sale_settlement' : 'purchase_settlement',
        receiptId: txnByReceipt.receiptId || cleanId,
        transactionId: txnByReceipt.transactionId,
        walletTransferId: txnByReceipt.walletTransferId,
        reservationId: txnByReceipt.reservationId,
        timestamp: txnByReceipt.settledAt || txnByReceipt.transactionDate,
        farmerRef: txnByReceipt.farmerId,
        buyerRef: txnByReceipt.buyerId,
        vegetableId: txnByReceipt.vegetableId,
        vegetableName: veg?.names?.en || txnByReceipt.vegetableId,
        quantityKg: txnByReceipt.quantityKg,
        pricePerKg: txnByReceipt.pricePerKg,
        settledAmountPaise: txnByReceipt.settledAmountPaise ?? Math.round(Number(txnByReceipt.totalAmount || 0) * 100),
        settledAmountRupees: paiseToRupees(txnByReceipt.settledAmountPaise ?? Math.round(Number(txnByReceipt.totalAmount || 0) * 100)),
        paymentMode: 'demo_wallet',
        paymentStatus: 'demo_settled',
        demoDisclaimer: 'DEMO PAYMENT RECEIPT — NO REAL MONEY TRANSFERRED — NOT A TAX INVOICE',
      };
    }

    const withdrawal = withdrawals.find((w) => w.receiptId === cleanId || w.withdrawalId === cleanId);
    if (withdrawal) {
      if (withdrawal.ownerRole !== ownerRole || withdrawal.ownerId !== ownerId) {
        throw createAppError(403, 'forbidden_receipt', 'You do not have access to this withdrawal receipt.');
      }
      return {
        receiptType: 'demo_withdrawal',
        receiptId: withdrawal.receiptId,
        withdrawalId: withdrawal.withdrawalId,
        walletId: withdrawal.walletId,
        timestamp: withdrawal.createdAt,
        farmerRef: withdrawal.ownerId,
        settledAmountPaise: withdrawal.amountPaise,
        settledAmountRupees: withdrawal.amountRupees,
        paymentMode: 'demo_wallet',
        paymentStatus: 'completed',
        demoDisclaimer: 'DEMO PAYMENT RECEIPT — NO REAL MONEY TRANSFERRED — NOT A TAX INVOICE',
      };
    }

    const recharge = ledger.find(
      (e) => e.eventType === 'demo_recharge' && (e.receiptId === cleanId || e.ledgerEntryId === cleanId),
    );
    if (recharge) {
      if (recharge.ownerRole !== ownerRole || recharge.ownerId !== ownerId) {
        throw createAppError(403, 'forbidden_receipt', 'You do not have access to this recharge receipt.');
      }
      return {
        receiptType: 'demo_recharge',
        receiptId: recharge.receiptId || recharge.ledgerEntryId,
        ledgerEntryId: recharge.ledgerEntryId,
        walletId: recharge.walletId,
        timestamp: recharge.createdAt,
        buyerRef: recharge.ownerId,
        settledAmountPaise: recharge.amountPaise,
        settledAmountRupees: paiseToRupees(recharge.amountPaise),
        paymentMode: 'demo_wallet',
        paymentStatus: 'completed',
        demoDisclaimer: 'DEMO PAYMENT RECEIPT — NO REAL MONEY TRANSFERRED — NOT A TAX INVOICE',
      };
    }

    throw createAppError(404, 'receipt_not_found', 'Payment receipt was not found.');
  }

  renderReceiptHtml(receipt) {
    const rows = [
      ['Receipt ID', receipt.receiptId],
      ['Receipt Type', receipt.receiptType],
      ...(receipt.transactionId ? [['Shared Transaction ID', receipt.transactionId]] : []),
      ...(receipt.walletTransferId ? [['Wallet Transfer ID', receipt.walletTransferId]] : []),
      ...(receipt.withdrawalId ? [['Withdrawal ID', receipt.withdrawalId]] : []),
      ...(receipt.walletId ? [['Wallet ID', receipt.walletId]] : []),
      ...(receipt.farmerRef ? [['Farmer Reference', receipt.farmerRef]] : []),
      ...(receipt.buyerRef ? [['Buyer Reference', receipt.buyerRef]] : []),
      ...(receipt.vegetableName ? [['Vegetable', receipt.vegetableName]] : []),
      ...(receipt.quantityKg != null ? [['Quantity', `${receipt.quantityKg} kg`]] : []),
      ...(receipt.pricePerKg != null ? [['Price per kg', `₹${receipt.pricePerKg}/kg`]] : []),
      ['Settled Amount', `₹${Number(receipt.settledAmountRupees || 0).toFixed(2)}`],
      ['Payment Mode', receipt.paymentMode],
      ['Status', receipt.paymentStatus],
      ['Timestamp', receipt.timestamp],
    ];
    const rowHtml = rows
      .map(([k, v]) => `<tr><th>${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`)
      .join('');

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Demo Payment Receipt ${escapeHtml(receipt.receiptId)}</title>
<style>
  body { font-family: system-ui, sans-serif; color: #0B2545; max-width: 680px; margin: 2rem auto; padding: 1.5rem; }
  .banner { background: #FFF4E5; border: 1.5px solid #D97706; color: #7C2D12; padding: 0.75rem 1rem; border-radius: 8px; font-weight: 700; margin-bottom: 1.25rem; }
  h1 { margin: 0 0 0.25rem; color: #092D73; }
  .brand { color: #16803C; font-weight: 700; margin-bottom: 1rem; }
  table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
  th, td { text-align: left; padding: 0.6rem 0.75rem; border-bottom: 1px solid #CBD5E1; }
  th { width: 42%; color: #475569; }
</style>
</head>
<body>
  <div class="brand">AI Agriculture — Connecting Farmers, Buyers and Technology</div>
  <h1>Demo Payment Receipt</h1>
  <div class="banner">${escapeHtml(receipt.demoDisclaimer)}</div>
  <table>${rowHtml}</table>
</body>
</html>`;
  }
}
