import { currentLanguage, message } from '/ai-assistant/voice/language-manager.js';

export function walletT(key, params = {}, fallback = '') {
  const res = message(key, params);
  if (res?.text) {
    return res.text;
  }
  let text = fallback || key;
  for (const [k, v] of Object.entries(params)) {
    text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}

export function formatWalletINR(amount) {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString(currentLanguage() + '-IN', { maximumFractionDigits: 2 })}`;
}

export function formatWalletDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString(currentLanguage() + '-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function newOperationId(prefix = 'op') {
  if (globalThis.crypto?.randomUUID) {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function requestJson(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || 'wallet_request_failed');
    err.status = res.status;
    err.code = data?.error || 'wallet_request_failed';
    err.details = data?.details || null;
    throw err;
  }
  return data;
}

export const WalletApi = {
  getSummary(role) {
    return requestJson(`/api/${role}/wallet`);
  },
  getHistory(role, { filter = 'all', page = 1, limit = 15 } = {}) {
    const params = new URLSearchParams({ filter, page: String(page), limit: String(limit) });
    return requestJson(`/api/${role}/wallet/history?${params.toString()}`);
  },
  recharge(amountRupees, clientRequestId) {
    return requestJson('/api/buyer/wallet/recharge', {
      method: 'POST',
      body: JSON.stringify({ amountRupees, clientRequestId }),
    });
  },
  withdraw(amountRupees, clientRequestId) {
    return requestJson('/api/farmer/wallet/withdraw', {
      method: 'POST',
      body: JSON.stringify({ amountRupees, clientRequestId }),
    });
  },
  getReservations(status = 'all') {
    const params = new URLSearchParams({ status });
    return requestJson(`/api/buyer/wallet/reservations?${params.toString()}`);
  },
  getReceipt(role, receiptId) {
    return requestJson(`/api/${role}/wallet/receipts/${encodeURIComponent(receiptId)}`);
  },
  receiptDownloadUrl(role, receiptId) {
    return `/api/${role}/wallet/receipts/${encodeURIComponent(receiptId)}?format=html&download=1&lang=${currentLanguage()}`;
  },
  receiptViewUrl(role, receiptId) {
    return `/api/${role}/wallet/receipts/${encodeURIComponent(receiptId)}?format=html&lang=${currentLanguage()}`;
  },
};
