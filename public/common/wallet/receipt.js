import { formatWalletDate, formatWalletINR, WalletApi, walletT } from './wallet-api.js';

export function renderReceiptModalContent(container, role, receipt) {
  if (!container || !receipt) return;
  container.replaceChildren();

  const disclaimer = document.createElement('div');
  disclaimer.className = 'wallet-banner';
  disclaimer.textContent = walletT(
    'wallet.receipt_disclaimer',
    {},
    receipt.demoDisclaimer || 'DEMO PAYMENT RECEIPT — NO REAL MONEY TRANSFERRED — NOT A TAX INVOICE',
  );

  const grid = document.createElement('div');
  grid.className = 'record-meta-grid';
  const rows = [
    [walletT('wallet.receipt_id', {}, 'Receipt ID'), receipt.receiptId],
    [walletT('wallet.receipt_type', {}, 'Type'), walletT('wallet.type.' + receipt.receiptType, {}, receipt.receiptType)],
    ...(receipt.transactionId ? [[walletT('wallet.transaction_id', {}, 'Transaction ID'), receipt.transactionId]] : []),
    ...(receipt.walletTransferId ? [[walletT('wallet.transfer_id', {}, 'Transfer ID'), receipt.walletTransferId]] : []),
    ...(receipt.withdrawalId ? [[walletT('wallet.withdrawal_id', {}, 'Withdrawal ID'), receipt.withdrawalId]] : []),
    ...(receipt.walletId ? [[walletT('wallet.wallet_id', {}, 'Wallet ID'), receipt.walletId]] : []),
    ...(receipt.vegetableName ? [[walletT('wallet.vegetable', {}, 'Vegetable'), walletT('crop.' + receipt.vegetableId, {}, receipt.vegetableName)]] : []),
    ...(receipt.quantityKg != null ? [[walletT('wallet.quantity', {}, 'Quantity'), `${receipt.quantityKg} kg`]] : []),
    ...(receipt.pricePerKg != null ? [[walletT('wallet.unit_price', {}, 'Price / kg'), `${formatWalletINR(receipt.pricePerKg)}/kg`]] : []),
    [walletT('wallet.settled_amount', {}, 'Amount'), formatWalletINR(receipt.settledAmountRupees)],
    [walletT('wallet.date_time', {}, 'Timestamp'), formatWalletDate(receipt.timestamp)],
  ];

  for (const [label, val] of rows) {
    const item = document.createElement('div');
    item.className = 'meta-item';
    const l = document.createElement('span');
    l.className = 'meta-label';
    l.textContent = label;
    const v = document.createElement('span');
    v.className = 'meta-val';
    v.textContent = String(val);
    item.append(l, v);
    grid.append(item);
  }

  const actions = document.createElement('div');
  actions.className = 'record-actions';

  const dl = document.createElement('a');
  dl.className = 'button button-primary';
  dl.href = WalletApi.receiptDownloadUrl(role, receipt.receiptId);
  dl.setAttribute('download', `receipt-${receipt.receiptId}.html`);
  dl.textContent = walletT('wallet.download_receipt', {}, 'Download Receipt');

  const openPrint = document.createElement('a');
  openPrint.className = 'button button-outline';
  openPrint.href = WalletApi.receiptViewUrl(role, receipt.receiptId);
  openPrint.target = '_blank';
  openPrint.rel = 'noopener noreferrer';
  openPrint.textContent = walletT('wallet.open_printable_receipt', {}, 'Printable View');

  actions.append(dl, openPrint);
  container.append(disclaimer, grid, actions);
}
