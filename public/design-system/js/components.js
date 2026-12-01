import { message, nativeName, translatePage } from '../../ai-assistant/voice/language-manager.js';
import { routes } from './navigation.js';

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const graphic = document.createElementNS(ns, 'svg');
  graphic.setAttribute('class', 'icon');
  graphic.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', '/design-system/assets/icons/symbols.svg#' + name);
  graphic.append(use);
  return graphic;
}

export function renderHeader(context, selected) {
  const header = document.querySelector('[data-brand-header]');
  if (!header) return;
  const tools = header.querySelector('.brand-tools');
  if (!tools) return;
  tools.replaceChildren();
  const choosing = context.page === 'language-selection';
  const backRouteMap = {
    'portal-selection': ['language', 'nav.back_language'],
    entry: ['portals', 'nav.portals'],
    register: ['farmer', 'nav.back_farmer'],
    login: ['farmer', 'nav.back_farmer'],
    'aadhaar-verification': ['farmerRegister', 'nav.back_method'],
    'face-verification': ['farmerRegister', 'nav.back_method'],
    'otp-verification': ['farmerRegister', 'nav.back_method'],
    'registration-details': ['farmerRegister', 'nav.back_method'],
  };
  const backTarget = backRouteMap[context.page];
  if ((selected || !choosing) && (backTarget || (!choosing && context.page !== 'dashboard' && context.page !== 'registration-success'))) {
    const [routeKey, labelKey] = backTarget ?? ['portals', 'nav.portals'];
    const back = document.createElement('a');
    back.className = 'icon-button header-back';
    back.dataset.route = routeKey;
    back.href = routes[routeKey];
    back.dataset.i18nLabel = labelKey;
    back.append(icon('back'));
    tools.append(back);
  }
  if (!choosing && selected) {
    const link = document.createElement('a');
    link.className = 'button button-primary header-language';
    link.href = routes.language;
    link.dataset.route = 'language';
    const label = document.createElement('span');
    label.textContent = nativeName(selected);
    label.lang = selected;
    link.append(icon('globe'), label, icon('down'));
    const description = message('nav.current_language', { language: label.textContent }).text;
    link.setAttribute('aria-label', description);
    link.title = description;
    tools.append(link);
  }
  translatePage(header);
}

export function renderLanguageChoices(selected) {
  for (const option of document.querySelectorAll('[data-language]')) {
    const code = option.dataset.language;
    if (code === selected) option.setAttribute('aria-current', 'true');
    else option.removeAttribute('aria-current');
    const secondary = option.querySelector('.supporting');
    secondary.hidden = secondary.textContent === nativeName(code);
  }
  const prompt = document.querySelector('[data-native-prompt]');
  if (prompt) prompt.hidden = Boolean(selected);
}
