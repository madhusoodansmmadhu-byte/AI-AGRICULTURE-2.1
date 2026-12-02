import { supportsLanguage } from '../../ai-assistant/config/assistant-config.js';
import { hasStoredLanguage, savedLanguage } from '../../ai-assistant/voice/language-manager.js';

export const routes = Object.freeze({
  language: '/?change=1',
  portals: '/common/pages/portal-selection.html',
  farmer: '/farmer/',
  farmerRegister: '/farmer/pages/register.html',
  farmerLogin: '/farmer/pages/login.html',
  farmerDashboard: '/farmer/pages/dashboard.html',
  farmerWallet: '/farmer/pages/wallet.html',
  buyer: '/buyer/',
  buyerRegister: '/buyer/pages/register.html',
  buyerIdentity: '/buyer/pages/aadhaar-verification.html',
  buyerMobile: '/buyer/pages/mobile-verification.html',
  buyerLogin: '/buyer/pages/login.html',
  buyerDashboard: '/buyer/pages/dashboard.html',
  buyerWallet: '/buyer/pages/wallet.html',
});

export function preferredLanguage() {
  const requested = new URLSearchParams(location.search).get('lang');
  return supportsLanguage(requested) ? requested : savedLanguage();
}

export function routeWithLanguage(path, language = preferredLanguage()) {
  const url = new URL(path, location.origin);
  if (language && (!hasStoredLanguage() || savedLanguage() !== language)) url.searchParams.set('lang', language);
  return url.pathname + url.search + url.hash;
}

export function guardPage(page, language) {
  const changing = new URLSearchParams(location.search).get('change') === '1';
  if (page === 'language-selection' && language && !changing) {
    location.replace(routeWithLanguage(routes.portals, language));
    return false;
  }
  if (page !== 'language-selection' && !language) {
    location.replace('/');
    return false;
  }
  return true;
}

export function refreshLinks() {
  for (const link of document.querySelectorAll('a[data-route]')) {
    const route = routes[link.dataset.route];
    if (route) link.href = routeWithLanguage(route);
  }
}
