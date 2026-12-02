import { readFileSync } from 'node:fs';

const publicRoot = new URL('../../public/', import.meta.url);
const readAsset = path => readFileSync(new URL(path, publicRoot), 'utf8');
const dictionaries = Object.fromEntries(['en', 'kn', 'hi'].map(code =>
  [code, JSON.parse(readAsset('locales/common/' + code + '.json'))]));
const stylesheets = ['design-system/css/tokens.css', 'common/wallet/receipt.css'];
const offlineStyle = stylesheets.map(readAsset).join('\n');

function receiptTime(value, lang) {
  if (!value || !Number.isFinite(Date.parse(value))) return escapeHtml(value);
  const text = new Intl.DateTimeFormat(lang + '-IN', {
    timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'long',
  }).format(new Date(value));
  return '<time datetime="' + escapeHtml(value) + '">' + escapeHtml(text) + '</time>';
}

function escapeHtml(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

export function renderReceipt(receipt, { language = 'en', download = true } = {}) {
  const lang = typeof language === 'string' && Object.hasOwn(dictionaries, language) ? language : 'en';
  const dictionary = dictionaries[lang];
  const label = key => dictionary[key] || dictionaries.en[key];
  const rows = [
    ['wallet.receipt_id', receipt.receiptId],
    ['wallet.receipt_type', label('wallet.type.' + receipt.receiptType) || receipt.receiptType],
    ['wallet.transaction_id', receipt.transactionId],
    ['wallet.transfer_id', receipt.walletTransferId],
    ['wallet.withdrawal_id', receipt.withdrawalId],
    ['wallet.wallet_id', receipt.walletId],
    ['wallet.farmer_ref', receipt.farmerRef],
    ['wallet.buyer_ref', receipt.buyerRef],
    ['wallet.vegetable', label('crop.' + receipt.vegetableId) || receipt.vegetableName],
    ['wallet.quantity', receipt.quantityKg == null ? null : receipt.quantityKg + ' kg'],
    ['wallet.unit_price', receipt.pricePerKg == null ? null : '₹' + receipt.pricePerKg + '/kg'],
    ['wallet.settled_amount', '₹' + Number(receipt.settledAmountRupees).toFixed(2)],
    ['wallet.payment_mode_label', label('wallet.mode.' + receipt.paymentMode) || receipt.paymentMode],
    ['wallet.status_label', label('wallet.status.' + receipt.paymentStatus) || receipt.paymentStatus],
    ['wallet.date_time', receipt.timestamp],
  ];
  const details = rows.filter(([, value]) => value != null).map(([key, value]) =>
    '<tr' + (key === 'wallet.settled_amount' ? ' class="amount"' : '') + '><th scope="row">' +
    escapeHtml(label(key)) + '</th><td>' + (key === 'wallet.date_time' ? receiptTime(value, lang) : escapeHtml(value)) + '</td></tr>').join('\n');
  const style = download ? '<style>' + offlineStyle + '</style>'
    : stylesheets.map(path => '<link rel="stylesheet" href="/' + path + '">').join('\n');
  const originalNotice = escapeHtml(receipt.demoDisclaimer);
  const notice = lang === 'en' ? originalNotice
    : escapeHtml(label('wallet.receipt_disclaimer')) + '<small lang="en">' + originalNotice + '</small>';
  const title = escapeHtml(label('wallet.document_title'));
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · ${escapeHtml(receipt.receiptId)}</title>
${download ? '' : '<link rel="icon" href="/design-system/assets/logo/leaf.svg" type="image/svg+xml">'}
${style}
</head>
<body>
<header><div class="brand">${escapeHtml(label('app.name'))}</div><h1>${title}</h1></header>
<main><p class="disclaimer">${notice}</p><table aria-label="${title}">${details}</table></main>
</body>
</html>`;
}
