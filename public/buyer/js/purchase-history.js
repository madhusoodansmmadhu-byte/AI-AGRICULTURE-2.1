import { WalletApi } from '/common/wallet/wallet-api.js';
import { BuyerApi, formatDate, formatINR, localizedApiError, startPortalPolling, t, vegName } from './buyer-api.js';
import { initBuyerPortalShell, refreshBuyerNotificationBadge } from './portal-shell.js';

function renderTransactions(transactions) {
  const container = document.getElementById('history-container');
  container.replaceChildren();

  if (!transactions || transactions.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const p = document.createElement('p');
    p.textContent = t('buyer.history.empty', {}, 'No completed demo purchases yet.');
    const link = document.createElement('a');
    link.className = 'button button-primary';
    link.href = '/buyer/pages/browse-vegetables.html';
    link.textContent = t('buyer.services.browse_title', {}, 'Browse Vegetables');
    empty.append(p, link);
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
    sub.textContent = `${t('buyer.details_page.farmer_label', {}, 'Farmer')}: ${tx.farmer?.publicName || tx.farmerId} (${tx.farmerId}) · ${tx.transactionId}`;
    info.append(title, sub);
    left.append(img, info);

    const badge = document.createElement('span');
    badge.className = 'badge badge-success';
    badge.textContent = t('buyer.history.status_completed', {}, 'Completed (Demo)');
    header.append(left, badge);

    const meta = document.createElement('div');
    meta.className = 'record-meta-grid';
    for (const [lbl, val] of [
      [t('buyer.history.accepted_qty', {}, 'Accepted Quantity'), `${tx.quantityKg} kg`],
      [t('buyer.history.accepted_price', {}, 'Accepted Price'), `${formatINR(tx.pricePerKg)}/kg`],
      [t('buyer.history.total_amount', {}, 'Total Amount'), formatINR(tx.totalAmount)],
      [t('buyer.history.date', {}, 'Date'), formatDate(tx.transactionDate)],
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
      dl.href = WalletApi.receiptDownloadUrl('buyer', tx.receiptId);
      dl.setAttribute('download', `receipt-${tx.receiptId}.html`);
      dl.textContent = t('wallet.download_receipt', {}, 'Download Receipt');
      actions.append(dl);
      card.append(actions);
    }
    container.append(card);
  }
}

async function loadHistory() {
  const errEl = document.getElementById('history-error');
  if (errEl) errEl.hidden = true;
  try {
    const { transactions } = await BuyerApi.listTransactions();
    renderTransactions(transactions);
    void refreshBuyerNotificationBadge();
  } catch (err) {
    if (errEl) {
      errEl.textContent = localizedApiError(err.code);
      errEl.hidden = false;
    }
    throw err;
  }
}

async function initPurchaseHistory() {
  const buyer = await initBuyerPortalShell({ activeNav: 'history', backHref: '/buyer/pages/dashboard.html' });
  if (!buyer) return;

  try {
    await loadHistory();
  } catch {}

  startPortalPolling(loadHistory);
}

void initPurchaseHistory();
