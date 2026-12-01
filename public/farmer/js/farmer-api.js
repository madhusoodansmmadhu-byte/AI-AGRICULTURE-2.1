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
    throw error;
  }
  return data;
}

export const FarmerApi = {
  dashboard: () => apiFetch('/api/farmer/dashboard'),
  getProfile: () => apiFetch('/api/farmer/profile'),
  updateProfile: (payload) => apiFetch('/api/farmer/profile', { method: 'PATCH', body: payload }),

  vegetables: () => apiFetch('/api/agriculture/vegetables'),
  weather: () => apiFetch('/api/agriculture/weather'),
  marketPrices: () => apiFetch('/api/agriculture/market-prices'),
  marketAnalysis: (vegId) => apiFetch(`/api/agriculture/market-prices/${encodeURIComponent(vegId)}`),
  recognitionStatus: () => apiFetch('/api/agriculture/recognition-status'),

  listListings: (status = 'all') => apiFetch(`/api/farmer/listings?status=${encodeURIComponent(status)}`),
  createListing: (payload) => apiFetch('/api/farmer/listings', { method: 'POST', body: payload }),
  updateListing: (id, payload) => apiFetch(`/api/farmer/listings/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  closeListing: (id) => apiFetch(`/api/farmer/listings/${encodeURIComponent(id)}/close`, { method: 'POST' }),

  listBids: ({ listingId, status } = {}) => {
    const params = new URLSearchParams();
    if (listingId) params.set('listingId', listingId);
    if (status) params.set('status', status);
    const qs = params.toString();
    return apiFetch(`/api/farmer/bids${qs ? '?' + qs : ''}`);
  },
  acceptBid: (id) => apiFetch(`/api/farmer/bids/${encodeURIComponent(id)}/accept`, { method: 'POST' }),
  rejectBid: (id) => apiFetch(`/api/farmer/bids/${encodeURIComponent(id)}/reject`, { method: 'POST' }),

  listRequirements: (filter = 'all') => apiFetch(`/api/farmer/buyer-requirements?filter=${encodeURIComponent(filter)}`),
  respondRequirement: (id, payload) => apiFetch(`/api/farmer/buyer-requirements/${encodeURIComponent(id)}/respond`, { method: 'POST', body: payload }),

  listTransactions: () => apiFetch('/api/farmer/transactions'),
  listNotifications: () => apiFetch('/api/farmer/notifications'),
  markNotificationRead: (id) => apiFetch(`/api/farmer/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () => apiFetch('/api/farmer/notifications/read-all', { method: 'POST' }),
};

export function t(key, params = {}, fallback = '') {
  const res = message(key, params, 'farmer');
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
    invalid_quantity: 'farmer.error.invalid_quantity',
    invalid_min_price: 'farmer.error.invalid_price_range',
    invalid_max_price: 'farmer.error.invalid_price_range',
    invalid_price_range: 'farmer.error.invalid_price_range',
    insufficient_stock: 'farmer.error.insufficient_stock',
    offer_out_of_range: 'farmer.error.offer_out_of_range',
    forbidden_listing: 'farmer.error.forbidden',
    forbidden_bid: 'farmer.error.forbidden',
    forbidden_notification: 'farmer.error.forbidden',
    duplicate_mobile: 'farmer.error.duplicate_mobile',
    invalid_mobile: 'farmer.error.invalid_mobile',
    invalid_full_name: 'farmer.error.required',
    invalid_location: 'farmer.error.required',
    legacy_bid_requires_replacement: 'wallet.legacy_bid_error',
    insufficient_wallet_balance: 'wallet.insufficient_error',
  };
  return t(map[code] || 'farmer.error.generic');
}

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

  return { trigger: () => runCycle(), stop };
}
