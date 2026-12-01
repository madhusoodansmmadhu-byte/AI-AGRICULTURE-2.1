const CHALLENGE_KEY = 'agri_farmer_demo_challenge';
const SUCCESS_KEY = 'agri_farmer_reg_success';

async function apiRequest(url, { method = 'GET', body } = {}) {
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

export const AuthApi = {
  validateAadhaar(demoAadhaar, method) {
    return apiRequest('/api/farmer/auth/aadhaar/validate', {
      method: 'POST',
      body: { demoAadhaar, method },
    });
  },
  sendOtp(challengeId) {
    return apiRequest('/api/farmer/auth/otp/send', {
      method: 'POST',
      body: { challengeId },
    });
  },
  verifyOtp(challengeId, otp) {
    return apiRequest('/api/farmer/auth/otp/verify', {
      method: 'POST',
      body: { challengeId, otp },
    });
  },
  verifyFace(challengeId, faceDetected, faceCount) {
    return apiRequest('/api/farmer/auth/face/verify', {
      method: 'POST',
      body: { challengeId, faceDetected, faceCount },
    });
  },
  register(payload) {
    return apiRequest('/api/farmer/auth/register', {
      method: 'POST',
      body: payload,
    });
  },
  login(demoAadhaar) {
    return apiRequest('/api/farmer/auth/login', {
      method: 'POST',
      body: { demoAadhaar },
    });
  },
  me() {
    return apiRequest('/api/farmer/auth/me');
  },
  logout() {
    return apiRequest('/api/farmer/auth/logout', { method: 'POST' });
  },
};

export function saveChallengeState(state) {
  try {
    sessionStorage.setItem(CHALLENGE_KEY, JSON.stringify(state));
  } catch {}
}

export function loadChallengeState() {
  try {
    const raw = sessionStorage.getItem(CHALLENGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearChallengeState() {
  try {
    sessionStorage.removeItem(CHALLENGE_KEY);
  } catch {}
}

export function saveRegistrationSummary(summary) {
  try {
    sessionStorage.setItem(SUCCESS_KEY, JSON.stringify(summary));
  } catch {}
}

export function loadRegistrationSummary() {
  try {
    const raw = sessionStorage.getItem(SUCCESS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
