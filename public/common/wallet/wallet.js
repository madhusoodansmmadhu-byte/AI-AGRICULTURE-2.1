import { currentLanguage } from '/ai-assistant/voice/language-manager.js';
import { Assistant } from '/ai-assistant/assistant.js';
import {
  formatWalletDate,
  formatWalletINR,
  newOperationId,
  WalletApi,
  walletT,
} from './wallet-api.js';
import { renderReceiptModalContent } from './receipt.js';

const RECHARGE_PRESETS = [500, 1000, 2000, 5000, 10000];

function eventBadgeMeta(eventType) {
  switch (eventType) {
    case 'demo_recharge':
      return { cls: 'badge badge-success', amountCls: 'wallet-amount-positive', sign: '+', key: 'wallet.evt_recharge', fallback: 'Demo Recharge (+ Credit)' };
    case 'sale_credit':
      return { cls: 'badge badge-success', amountCls: 'wallet-amount-positive', sign: '+', key: 'wallet.evt_sale_credit', fallback: 'Sale Payment Received (+ Credit)' };
    case 'demo_withdrawal':
      return { cls: 'badge badge-danger', amountCls: 'wallet-amount-negative', sign: '-', key: 'wallet.evt_withdrawal', fallback: 'Demo Withdrawal (- Debit)' };
    case 'purchase_debit':
      return { cls: 'badge badge-danger', amountCls: 'wallet-amount-negative', sign: '-', key: 'wallet.evt_purchase_debit', fallback: 'Purchase Settled (- Debit)' };
    case 'funds_reserved':
      return { cls: 'badge badge-warning', amountCls: 'wallet-amount-reserved', sign: '', key: 'wallet.evt_reserved', fallback: 'Funds Reserved (Pending Bid)' };
    case 'reservation_released':
      return { cls: 'badge badge-demo', amountCls: 'wallet-amount-released', sign: '', key: 'wallet.evt_released', fallback: 'Reserved Funds Released' };
    default:
      return { cls: 'badge badge-demo', amountCls: '', sign: '', key: eventType, fallback: eventType };
  }
}

export function initWalletPage({ role, initShell, refreshBadges }) {
  let currentPage = 1;
  let currentFilter = 'all';
  let activePendingOpId = newOperationId(role === 'buyer' ? 'rch' : 'wdr');
  let pendingConfirmAmount = null;
  let submitting = false;
  let lastWallet = null;

  function showFeedback(text, isError = false) {
    const el = document.getElementById('wallet-feedback');
    if (!el) return;
    el.textContent = text;
    el.className = isError ? 'notice notice-error wallet-inline-notice' : 'notice notice-success wallet-inline-notice';
    el.hidden = false;
  }

  function hideFeedback() {
    const el = document.getElementById('wallet-feedback');
    if (el) el.hidden = true;
  }

  function renderSummary(data) {
    const w = data.wallet;
    const stats = data.stats || {};
    lastWallet = w;

    document.getElementById('wallet-id-badge').textContent = w.walletId;
    document.getElementById('wallet-available-balance').textContent = formatWalletINR(w.availableRupees);

    if (role === 'buyer') {
      document.getElementById('wallet-total-balance').textContent = formatWalletINR(w.balanceRupees);
      document.getElementById('wallet-reserved-balance').textContent = formatWalletINR(w.reservedRupees);
      document.getElementById('wallet-settled-purchases').textContent = formatWalletINR(stats.settledPurchasesRupees ?? 0);
    } else {
      document.getElementById('wallet-settled-earnings').textContent = formatWalletINR(stats.settledEarningsRupees ?? 0);
      document.getElementById('wallet-total-withdrawals').textContent = formatWalletINR(stats.totalWithdrawalsRupees ?? 0);
    }

    Assistant.updatePageContext?.({
      walletId: w.walletId,
    });
  }

  function renderHistory(historyData) {
    const list = document.getElementById('wallet-history-list');
    const pagerInfo = document.getElementById('wallet-page-info');
    const prevBtn = document.getElementById('wallet-prev-page');
    const nextBtn = document.getElementById('wallet-next-page');
    if (!list) return;

    list.replaceChildren();
    const entries = historyData.entries || [];
    const pg = historyData.pagination || { page: 1, totalPages: 1 };

    if (pagerInfo) {
      pagerInfo.textContent = walletT('wallet.page_of', { page: pg.page, totalPages: pg.totalPages }, `Page ${pg.page} of ${pg.totalPages}`);
    }
    if (prevBtn) prevBtn.disabled = pg.page <= 1;
    if (nextBtn) nextBtn.disabled = pg.page >= pg.totalPages;

    if (entries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const p = document.createElement('p');
      p.textContent = role === 'buyer'
        ? walletT('wallet.no_transactions_buyer', {}, 'No wallet activity yet. Use Add Demo Money above to start bidding.')
        : walletT('wallet.no_transactions_farmer', {}, 'No wallet activity yet. Settled vegetable sales and demo withdrawals appear here.');
      empty.append(p);
      list.append(empty);
      return;
    }

    for (const entry of entries) {
      const meta = eventBadgeMeta(entry.eventType);
      const card = document.createElement('article');
      card.className = 'record-card';

      const header = document.createElement('div');
      header.className = 'record-header';

      const left = document.createElement('div');
      const badge = document.createElement('span');
      badge.className = meta.cls;
      badge.textContent = walletT(meta.key, {}, meta.fallback);
      const dateDiv = document.createElement('div');
      dateDiv.className = 'supporting';
      dateDiv.textContent = formatWalletDate(entry.createdAt);
      left.append(badge, dateDiv);

      const amt = document.createElement('div');
      amt.className = meta.amountCls;
      amt.textContent = `${meta.sign}${formatWalletINR(entry.amountRupees)}`;

      header.append(left, amt);

      const details = document.createElement('div');
      details.className = 'record-meta-grid';
      const refs = [
        [walletT('wallet.status_label', {}, 'Status'), walletT('wallet.status.' + entry.status, {}, entry.status)],
        [walletT('wallet.available_after', {}, 'Available After'), formatWalletINR(entry.availableAfterRupees)],
      ];
      if (entry.relatedTransactionId) {
        refs.push([walletT('wallet.transaction_id', {}, 'Transaction ID'), entry.relatedTransactionId]);
      } else if (entry.relatedBidId) {
        refs.push([walletT('wallet.bid_id', {}, 'Bid ID'), entry.relatedBidId]);
      }
      for (const [k, v] of refs) {
        const item = document.createElement('div');
        item.className = 'meta-item';
        const l = document.createElement('span');
        l.className = 'meta-label';
        l.textContent = k;
        const valEl = document.createElement('span');
        valEl.className = 'meta-val';
        valEl.textContent = String(v);
        item.append(l, valEl);
        details.append(item);
      }

      card.append(header, details);

      const hasReceipt = entry.receiptId && ['demo_recharge', 'demo_withdrawal', 'purchase_debit', 'sale_credit'].includes(entry.eventType);
      if (hasReceipt) {
        const actions = document.createElement('div');
        actions.className = 'record-actions';

        const viewBtn = document.createElement('button');
        viewBtn.type = 'button';
        viewBtn.className = 'button button-outline';
        viewBtn.textContent = walletT('wallet.view_receipt', {}, 'View Receipt');
        viewBtn.addEventListener('click', () => void openReceiptModal(entry.receiptId));

        const dlLink = document.createElement('a');
        dlLink.className = 'button button-primary';
        dlLink.href = WalletApi.receiptDownloadUrl(role, entry.receiptId);
        dlLink.setAttribute('download', `receipt-${entry.receiptId}.html`);
        dlLink.textContent = walletT('wallet.download_receipt', {}, 'Download Receipt');

        actions.append(viewBtn, dlLink);
        card.append(actions);
      }

      list.append(card);
    }
  }

  function renderReservations(reservations) {
    const container = document.getElementById('buyer-reservations-list');
    if (!container) return;
    container.replaceChildren();

    if (!reservations || reservations.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const p = document.createElement('p');
      p.textContent = walletT('wallet.no_reservations', {}, 'No bid fund reservations yet.');
      empty.append(p);
      container.append(empty);
      return;
    }

    for (const r of reservations) {
      const card = document.createElement('article');
      card.className = 'record-card record-card-nested';
      const header = document.createElement('div');
      header.className = 'record-header';

      const info = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = `${r.vegetable?.names?.[currentLanguage()] || r.vegetable?.names?.en || r.vegetableId || r.listingId} · ${r.bidId}`;
      const sub = document.createElement('div');
      sub.className = 'supporting';
      sub.textContent = formatWalletDate(r.createdAt);
      info.append(title, sub);

      const badge = document.createElement('span');
      badge.className = r.status === 'active'
        ? 'badge badge-warning'
        : r.status === 'settled'
          ? 'badge badge-success'
          : 'badge badge-demo';
      badge.textContent = `${walletT('wallet.status.' + r.status, {}, r.status)} · ${formatWalletINR(r.amountRupees)}`;

      header.append(info, badge);
      card.append(header);
      container.append(card);
    }
  }

  async function openReceiptModal(receiptId) {
    const modal = document.getElementById('wallet-receipt-modal');
    const body = document.getElementById('wallet-receipt-body');
    if (!modal || !body) return;
    body.textContent = walletT('wallet.loading', {}, 'Loading receipt...');
    modal.hidden = false;
    try {
      const res = await WalletApi.getReceipt(role, receiptId);
      renderReceiptModalContent(body, role, res.receipt);
    } catch {
      body.textContent = walletT('wallet.receipt_error', {}, 'Unable to load payment receipt.');
    }
  }

  async function refreshAll() {
    const errorBox = document.getElementById('wallet-load-error');
    if (errorBox) errorBox.hidden = true;
    try {
      const tasks = [
        WalletApi.getSummary(role),
        WalletApi.getHistory(role, { filter: currentFilter, page: currentPage, limit: 12 }),
      ];
      if (role === 'buyer') {
        tasks.push(WalletApi.getReservations('all'));
      }
      const [summary, history, reservationsRes] = await Promise.all(tasks);
      renderSummary(summary);
      renderHistory(history);
      if (role === 'buyer' && reservationsRes) {
        renderReservations(reservationsRes.reservations || []);
      }
    } catch {
      if (errorBox) errorBox.hidden = false;
    }
  }

  function setupActionForm() {
    const amountInput = document.getElementById('wallet-amount-input');
    const form = document.getElementById('wallet-action-form');
    const confirmModal = document.getElementById('wallet-confirm-modal');
    const confirmText = document.getElementById('wallet-confirm-text');
    const confirmBtn = document.getElementById('wallet-confirm-submit-btn');
    const cancelConfirmBtn = document.getElementById('wallet-confirm-cancel-btn');

    if (role === 'buyer') {
      const presetRow = document.getElementById('wallet-presets');
      if (presetRow) {
        presetRow.replaceChildren();
        for (const preset of RECHARGE_PRESETS) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'wallet-preset-btn';
          btn.textContent = formatWalletINR(preset);
          btn.addEventListener('click', () => {
            amountInput.value = String(preset);
            for (const b of presetRow.querySelectorAll('button')) {
              b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
            }
          });
          presetRow.append(btn);
        }
      }
    }

    form?.addEventListener('submit', (event) => {
      event.preventDefault();
      hideFeedback();
      const val = Number(amountInput.value);
      if (!Number.isFinite(val) || val <= 0 || Math.round(val * 100) !== Number((val * 100).toFixed(0))) {
        showFeedback(walletT('wallet.invalid_amount', {}, 'Enter a valid positive amount (maximum 2 decimal places).'), true);
        void Assistant.speak('validation.review');
        return;
      }
      if (role === 'farmer' && lastWallet && val > Number(lastWallet.availableRupees || 0)) {
        showFeedback(
          walletT('wallet.insufficient_for_withdrawal', { available: formatWalletINR(lastWallet.availableRupees) }, `Amount exceeds available balance (${formatWalletINR(lastWallet.availableRupees)}).`),
          true,
        );
        return;
      }
      pendingConfirmAmount = val;
      confirmText.textContent = role === 'buyer'
        ? walletT('wallet.confirm_recharge_msg', { amount: formatWalletINR(val) }, `Add ${formatWalletINR(val)} simulated funds to your demo wallet? No real payment is collected.`)
        : walletT('wallet.confirm_withdraw_msg', { amount: formatWalletINR(val) }, `Complete simulated withdrawal of ${formatWalletINR(val)}? No actual bank transfer occurs.`);
      confirmModal.hidden = false;
    });

    cancelConfirmBtn?.addEventListener('click', () => {
      confirmModal.hidden = true;
      pendingConfirmAmount = null;
    });

    confirmBtn?.addEventListener('click', async () => {
      if (submitting || pendingConfirmAmount === null) return;
      submitting = true;
      confirmBtn.disabled = true;
      try {
        const res = role === 'buyer'
          ? await WalletApi.recharge(pendingConfirmAmount, activePendingOpId)
          : await WalletApi.withdraw(pendingConfirmAmount, activePendingOpId);

        activePendingOpId = newOperationId(role === 'buyer' ? 'rch' : 'wdr');
        confirmModal.hidden = true;
        amountInput.value = '';
        pendingConfirmAmount = null;

        showFeedback(
          role === 'buyer'
            ? walletT('wallet.recharge_success', { amount: formatWalletINR(res.ledgerEntry?.amountPaise / 100) }, 'Simulated demo funds added to your wallet.')
            : walletT('wallet.withdrawal_success', { amount: formatWalletINR(res.withdrawal?.amountRupees) }, 'Demo withdrawal completed. No actual money has been transferred.'),
        );
        void Assistant.speak(role === 'buyer' ? 'wallet.recharge_done' : 'wallet.withdrawal_done');
        await refreshAll();
        void refreshBadges?.();
      } catch (err) {
        confirmModal.hidden = true;
        const msg = err.code === 'insufficient_wallet_balance'
          ? walletT('wallet.insufficient_error', {}, 'Insufficient available wallet balance.')
          : err.code === 'recharge_limit_exceeded' || err.code === 'withdrawal_limit_exceeded'
            ? walletT('wallet.limit_exceeded', {}, 'Amount exceeds single demo operation limit (₹1,00,000).')
            : walletT('wallet.action_failed', {}, 'Unable to complete wallet request. Please retry.');
        showFeedback(msg, true);
      } finally {
        submitting = false;
        confirmBtn.disabled = false;
      }
    });
  }

  async function start() {
    const account = await initShell({ activeNav: 'wallet', backHref: `/${role}/pages/dashboard.html` });
    if (!account) return;

    setupActionForm();

    for (const btn of document.querySelectorAll('#wallet-filter-tabs .tab-btn[data-filter]')) {
      btn.addEventListener('click', () => {
        currentFilter = btn.dataset.filter;
        currentPage = 1;
        for (const b of document.querySelectorAll('#wallet-filter-tabs .tab-btn[data-filter]')) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        }
        void refreshAll();
      });
    }

    document.getElementById('wallet-prev-page')?.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage -= 1;
        void refreshAll();
      }
    });
    document.getElementById('wallet-next-page')?.addEventListener('click', () => {
      currentPage += 1;
      void refreshAll();
    });
    document.getElementById('wallet-retry-btn')?.addEventListener('click', () => void refreshAll());
    document.getElementById('wallet-receipt-close-btn')?.addEventListener('click', () => {
      document.getElementById('wallet-receipt-modal').hidden = true;
    });

    await refreshAll();

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        void refreshAll();
      }
    });
    setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshAll();
      }
    }, 8000);
  }

  void start();
}
