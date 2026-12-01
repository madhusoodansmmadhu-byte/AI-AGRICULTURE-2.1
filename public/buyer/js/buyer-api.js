import { currentLanguage, message } from '/ai-assistant/voice/language-manager.js';

async function apiFetch(url, { method = 'GET', body } = {}) {
  const options = {
    method,
    credentials: 'same-origin',
    headers: {},
  };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.error || 'request_failed');
    error.status = response.status;
    error.code = data?.error || 'request_failed';
    error.details = data?.details || null;
    throw error;
  }
  return data;
}

export const BuyerApi = {
  dashboard: () => apiFetch('/api/buyer/dashboard'),
  getProfile: () => apiFetch('/api/buyer/profile'),
  updateProfile: (payload) => apiFetch('/api/buyer/profile', { method: 'PATCH', body: payload }),

  vegetables: () => apiFetch('/api/agriculture/vegetables'),
  marketPrices: () => apiFetch('/api/agriculture/market-prices'),
  marketAnalysis: (vegId) => apiFetch(`/api/agriculture/market-prices/${encodeURIComponent(vegId)}`),

  listListings: (params = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    }
    const query = qs.toString();
    return apiFetch(`/api/buyer/listings${query ? '?' + query : ''}`);
  },
  getListingDetails: (listingId) => apiFetch(`/api/buyer/listings/${encodeURIComponent(listingId)}`),

  listBids: (status = 'all') => apiFetch(`/api/buyer/bids?status=${encodeURIComponent(status)}`),
  submitBid: (payload) => apiFetch('/api/buyer/bids', { method: 'POST', body: payload }),

  listTransactions: () => apiFetch('/api/buyer/transactions'),

  listRequirements: (filter = 'all') => apiFetch(`/api/buyer/requirements?filter=${encodeURIComponent(filter)}`),
  createRequirement: (payload) => apiFetch('/api/buyer/requirements', { method: 'POST', body: payload }),
  getRequirement: (id) => apiFetch(`/api/buyer/requirements/${encodeURIComponent(id)}`),
  updateRequirement: (id, payload) => apiFetch(`/api/buyer/requirements/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  closeRequirement: (id) => apiFetch(`/api/buyer/requirements/${encodeURIComponent(id)}/close`, { method: 'POST' }),
  listRequirementResponses: (id) => apiFetch(`/api/buyer/requirements/${encodeURIComponent(id)}/responses`),

  listNotifications: () => apiFetch('/api/buyer/notifications'),
  markNotificationRead: (id) => apiFetch(`/api/buyer/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () => apiFetch('/api/buyer/notifications/read-all', { method: 'POST' }),
};

export function t(key, params = {}, fallback = '') {
  const res = message(key, params, 'buyer');
  return res?.text || fallback || key;
}

export function vegName(vegetable) {
  if (!vegetable) return '';
  const lang = currentLanguage();
  return vegetable.names?.[lang] || vegetable.names?.en || vegetable.vegetableId || '';
}

export function formatINR(amount) {
  const num = Number(amount || 0);
  return '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(num);
}

export function formatDate(iso) {
  if (!iso) return '—';
  try {
    const lang = currentLanguage();
    const locale = lang === 'kn' ? 'kn-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(iso));
  } catch {
    return String(iso).slice(0, 10);
  }
}

export function localizedApiError(code) {
  const map = {
    invalid_quantity: 'buyer.error.invalid_quantity',
    invalid_price: 'buyer.error.invalid_price',
    invalid_min_price: 'buyer.error.invalid_price_range',
    invalid_max_price: 'buyer.error.invalid_price_range',
    invalid_price_range: 'buyer.error.invalid_price_range',
    insufficient_stock: 'buyer.error.insufficient_stock',
    offer_out_of_range: 'buyer.error.offer_out_of_range',
    listing_not_active: 'buyer.error.listing_unavailable',
    listing_not_found: 'buyer.error.listing_unavailable',
    forbidden_requirement: 'buyer.error.forbidden',
    forbidden_notification: 'buyer.error.forbidden',
    requirement_closed: 'buyer.error.requirement_closed',
    invalid_full_name: 'buyer.error.required',
    invalid_location: 'buyer.error.required',
    invalid_delivery_date: 'buyer.error.invalid_date',
    insufficient_wallet_balance: 'wallet.insufficient_error',
    legacy_bid_requires_replacement: 'wallet.legacy_bid_error',
  };
  return t(map[code] || 'buyer.error.generic');
}

/**
 * Lightweight synchronized polling controller:
 * - Avoids overlapping requests
 * - Refreshes on tab focus
 * - Backs off on network/rate-limit errors
 * - Stops when hidden, unloaded, or unauthenticated (401)
 */
export function startPortalPolling(task, { baseIntervalMs = 5000, maxIntervalMs = 30000 } = {}) {
  let timerId = null;
  let inFlight = false;
  let stopped = false;
  let delay = baseIntervalMs;

  function clearTimer() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  }

  function schedule() {
    clearTimer();
    if (stopped || document.visibilityState === 'hidden') return;
    timerId = setTimeout(() => {
      void runCycle();
    }, delay);
  }

  async function runCycle() {
    if (stopped || inFlight || document.visibilityState === 'hidden') return;
    inFlight = true;
    try {
      await task();
      delay = baseIntervalMs;
    } catch (error) {
      if (error?.status === 401) {
        stopped = true;
        clearTimer();
        return;
      }
      delay = Math.min(maxIntervalMs, Math.round(delay * 2));
    } finally {
      inFlight = false;
      schedule();
    }
  }

  function onVisibility() {
    if (document.visibilityState === 'visible' && !stopped) {
      void runCycle();
    } else {
      clearTimer();
    }
  }

  function onFocus() {
    if (!stopped && document.visibilityState === 'visible') {
      void runCycle();
    }
  }

  function stop() {
    stopped = true;
    clearTimer();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('focus', onFocus);
    window.removeEventListener('pagehide', stop);
  }

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('focus', onFocus);
  window.addEventListener('pagehide', stop);
  schedule();

  return {
    trigger: () => runCycle(),
    stop,
  };
}
