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
  const buyerSteps = {
    register: ['buyer', 'nav.back_buyer'],
    login: ['buyer', 'nav.back_buyer'],
    'aadhaar-verification': ['buyerRegister', 'buyer.common.back'],
    'mobile-verification': ['buyerIdentity', 'buyer.common.back'],
    'otp-verification': ['buyerMobile', 'buyer.common.back'],
    'registration-details': ['buyerRegister', 'buyer.common.back'],
  };
  const backTarget = (context.portal === 'buyer' && buyerSteps[context.page]) || backRouteMap[context.page];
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

// Cycle keyboard focus inside the currently open drawer or dialog.
export function containTab(event, region) {
  if (event.key !== 'Tab') return;
  const controls = [...region.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')]
    .filter(element => element.getClientRects().length);
  if (!controls.length) return;
  const first = controls[0];
  const last = controls.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export function bindPageDialogs() {
  for (const dialog of document.querySelectorAll('.modal-backdrop')) {
    const dismiss = dialog.querySelector('[data-dialog-close]');
    if (!dismiss) continue;
    let opener;
    new MutationObserver(() => {
      if (dialog.hidden) {
        if (opener?.isConnected) opener.focus();
      } else {
        opener = document.activeElement;
        dismiss.focus();
      }
    }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') dismiss.click();
      else containTab(event, dialog);
    });
  }
}
