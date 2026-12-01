import { WalletApi } from '/common/wallet/wallet-api.js';
import { FarmerApi, formatDate, formatINR, t, vegName } from './farmer-api.js';
import { initFarmerPortalShell } from './portal-shell.js';

let activeTab = 'completed';

async function loadHistory() {
  const container = document.getElementById('transactions-container');
  container.replaceChildren();

  try {
    if (activeTab === 'completed') {
      const { transactions } = await FarmerApi.listTransactions();
      if (!transactions || transactions.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = t('farmer.transactions.empty');
        container.append(empty);
        return;
      }

      for (const tx of transactions) {
        const card = document.createElement('article');
        card.className = 'record-card';

        const header = document.createElement('div');
        header.className = 'record-header';
        const left = document.createElement('div');
        left.className = 'record-title-wrap';
        const img = document.createElement('img');
        img.className = 'veg-thumb-md';
        img.src = tx.vegetable?.image || '/farmer/assets/vegetables/tomato.svg';
        img.alt = '';
        const info = document.createElement('div');
        const title = document.createElement('h2');
        title.className = 'panel-title';
        title.textContent = vegName(tx.vegetable) || tx.vegetableId;
        const sub = document.createElement('div');
        sub.className = 'supporting';
        sub.textContent = `${t('farmer.bids.buyer')}: ${tx.buyer?.businessName || tx.buyerId} · ${tx.transactionId}`;
        info.append(title, sub);
        left.append(img, info);

        const badge = document.createElement('span');
        badge.className = 'badge badge-success';
        badge.textContent = t('farmer.transactions.status_completed');
        header.append(left, badge);

        const meta = document.createElement('div');
        meta.className = 'record-meta-grid';
        for (const [lbl, val] of [
          [t('farmer.transactions.sold_qty'), `${tx.quantityKg} kg`],
          [t('farmer.transactions.sold_price'), `${formatINR(tx.pricePerKg)}/kg`],
          [t('farmer.transactions.total_amount'), formatINR(tx.totalAmount)],
          [t('farmer.transactions.date'), formatDate(tx.transactionDate)],
          [
            t('wallet.payment_mode_label', {}, 'Payment Mode'),
            tx.paymentMode === 'demo_wallet'
              ? t('wallet.payment_mode_wallet', {}, 'Demo Wallet Settled')
              : t('wallet.legacy_transaction', {}, 'Legacy Demo (Pre-Wallet)'),
          ],
        ]) {
          const item = document.createElement('div');
          item.className = 'meta-item';
          const l = document.createElement('span');
          l.className = 'meta-label';
          l.textContent = lbl;
          const v = document.createElement('span');
          v.className = 'meta-val';
          v.textContent = val;
          item.append(l, v);
          meta.append(item);
        }

        card.append(header, meta);
        if (tx.paymentMode === 'demo_wallet' && tx.receiptId) {
          const actions = document.createElement('div');
          actions.className = 'record-actions';
          const dl = document.createElement('a');
          dl.className = 'button button-outline';
          dl.href = WalletApi.receiptDownloadUrl('farmer', tx.receiptId);
          dl.setAttribute('download', `receipt-${tx.receiptId}.html`);
          dl.textContent = t('wallet.download_receipt', {}, 'Download Receipt');
          actions.append(dl);
          card.append(actions);
        }
        container.append(card);
      }
    } else {
      // Rejected bids tab — explicitly labelled as bid history, never completed transactions
      const { bids } = await FarmerApi.listBids({ status: 'rejected' });
      if (!bids || bids.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = t('farmer.bids.empty');
        container.append(empty);
        return;
      }

      for (const bid of bids) {
        const card = document.createElement('article');
        card.className = 'record-card';

        const header = document.createElement('div');
        header.className = 'record-header';
        const left = document.createElement('div');
        left.className = 'record-title-wrap';
        const img = document.createElement('img');
        img.className = 'veg-thumb-md';
        img.src = bid.vegetable?.image || '/farmer/assets/vegetables/tomato.svg';
        img.alt = '';
        const info = document.createElement('div');
        const title = document.createElement('h2');
        title.className = 'panel-title';
        title.textContent = vegName(bid.vegetable) || bid.listingId;
        const sub = document.createElement('div');
        sub.className = 'supporting';
        sub.textContent = `${t('farmer.bids.buyer')}: ${bid.buyer?.businessName || bid.buyerId}`;
        info.append(title, sub);
        left.append(img, info);

        const badge = document.createElement('span');
        badge.className = 'badge badge-danger';
        badge.textContent = t('farmer.bids.status_rejected');
        header.append(left, badge);

        const meta = document.createElement('div');
        meta.className = 'record-meta-grid';
        for (const [lbl, val] of [
          [t('farmer.bids.requested_qty'), `${bid.requestedQuantityKg} kg`],
          [t('farmer.bids.offer_price'), `${formatINR(bid.offerPricePerKg)}/kg`],
          [t('farmer.bids.total_value'), formatINR(bid.totalOfferValue)],
          [t('farmer.transactions.date'), formatDate(bid.updatedAt || bid.createdAt)],
        ]) {
          const item = document.createElement('div');
          item.className = 'meta-item';
          const l = document.createElement('span');
          l.className = 'meta-label';
          l.textContent = lbl;
          const v = document.createElement('span');
          v.className = 'meta-val';
          v.textContent = val;
          item.append(l, v);
          meta.append(item);
        }

        card.append(header, meta);
        container.append(card);
      }
    }
  } catch {
    const err = document.createElement('div');
    err.className = 'notice notice-error';
    err.textContent = t('farmer.error.generic');
    container.append(err);
  }
}

async function initTransactions() {
  const farmer = await initFarmerPortalShell({ activeNav: 'history', backHref: '/farmer/pages/dashboard.html' });
  if (!farmer) return;

  for (const btn of document.querySelectorAll('.tab-btn[data-tab]')) {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      for (const b of document.querySelectorAll('.tab-btn[data-tab]')) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      }
      void loadHistory();
    });
  }

  await loadHistory();
}

void initTransactions();
