const DRAFT_KEY = 'agri_buyer_reg_draft';
const SUMMARY_KEY = 'agri_buyer_reg_summary';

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

export const BuyerAuthApi = {
  validateAadhaar: (demoAadhaar) =>
    apiFetch('/api/buyer/auth/aadhaar/validate', { method: 'POST', body: { demoAadhaar } }),
  sendOtp: (payload) =>
    apiFetch('/api/buyer/auth/otp/send', { method: 'POST', body: payload }),
  verifyOtp: (challengeId, otp) =>
    apiFetch('/api/buyer/auth/otp/verify', { method: 'POST', body: { challengeId, otp } }),
  register: (payload) =>
    apiFetch('/api/buyer/auth/register', { method: 'POST', body: payload }),
  sendLoginOtp: (payload) =>
    apiFetch('/api/buyer/auth/login/otp/send', { method: 'POST', body: payload }),
  login: (challengeId, otp) =>
    apiFetch('/api/buyer/auth/login', { method: 'POST', body: { challengeId, otp } }),
  me: () => apiFetch('/api/buyer/auth/me'),
  logout: () => apiFetch('/api/buyer/auth/logout', { method: 'POST' }),
};

export function loadBuyerDraft() {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveBuyerDraft(patch) {
  try {
    const current = loadBuyerDraft();
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...current, ...patch }));
  } catch {}
}

export function clearBuyerDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {}
}

export function saveBuyerRegistrationSummary(summary) {
  try {
    sessionStorage.setItem(SUMMARY_KEY, JSON.stringify(summary));
  } catch {}
}

export function loadBuyerRegistrationSummary() {
  try {
    const raw = sessionStorage.getItem(SUMMARY_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
