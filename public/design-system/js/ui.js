import { Assistant } from '../../ai-assistant/assistant.js';
import { languages, preferenceKeys, supportsLanguage } from '../../ai-assistant/config/assistant-config.js';
import { pageContext } from '../../ai-assistant/voice/context-manager.js';
import {
  activateVoice, hasStoredLanguage, loadDictionary, message, translatePage, useLanguage,
} from '../../ai-assistant/voice/language-manager.js';
import { bindPageDialogs, renderHeader, renderLanguageChoices } from './components.js';
import { guardPage, preferredLanguage, refreshLinks, routeWithLanguage, routes } from './navigation.js';

let version = 0;
let pendingChoice;
function render(selected) {
  const context = pageContext();
  renderHeader(context, selected);
  translatePage();
  renderLanguageChoices(selected);
  refreshLinks();
  const heading = message(document.body.dataset.titleKey).text;
  const brand = message('app.name').text;
  if (heading && brand) document.title = heading + ' | ' + brand;
  Assistant.init();
  Assistant.refresh();
}

async function initialize() {
  const run = ++version;
  const { page } = pageContext();
  if (page === 'language-selection' && new URLSearchParams(location.search).get('change') !== '1') {
    try {
      const [farmerRes, buyerRes] = await Promise.all([
        fetch('/api/farmer/auth/me', { credentials: 'same-origin' }).catch(() => null),
        fetch('/api/buyer/auth/me', { credentials: 'same-origin' }).catch(() => null),
      ]);
      const farmer = farmerRes?.ok ? (await farmerRes.json().catch(() => ({})))?.farmer : null;
      const buyer = buyerRes?.ok ? (await buyerRes.json().catch(() => ({})))?.buyer : null;

      if (farmer && buyer) {
        location.replace(routes.portals);
        return;
      }
      if (farmer) {
        if (supportsLanguage(farmer.preferredLanguage)) {
          await useLanguage(farmer.preferredLanguage, { remember: true });
        }
        location.replace(routes.farmerDashboard);
        return;
      }
      if (buyer) {
        if (supportsLanguage(buyer.preferredLanguage)) {
          await useLanguage(buyer.preferredLanguage, { remember: true });
        }
        location.replace(routes.buyerDashboard);
        return;
      }
    } catch {}
  }
  const selected = preferredLanguage();
  const authRole = document.body.dataset.authRequired;
  if (authRole !== 'farmer' && authRole !== 'buyer' && !guardPage(page, selected)) return;
  await useLanguage(selected ?? 'en', { remember: Boolean(selected), namespace: document.body.dataset.localeNamespace });
  if (run !== version) return;
  if (hasStoredLanguage() && new URLSearchParams(location.search).has('lang')) {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(history.state, '', url);
  }
  render(selected);
  if (page === 'language-selection') {
    for (const code of Object.keys(languages)) void loadDictionary(code);
  }
  void Assistant.introduce();
}

async function chooseLanguage(code) {
  if (!supportsLanguage(code) || pendingChoice === code) return;
  pendingChoice = code;
  const run = ++version;
  Assistant.stop();
  activateVoice();
  await useLanguage(code, { remember: true });
  if (run !== version) return;
  render(code);
  // Some engines never finish an utterance. A language choice must still navigate.
  let timer;
  await Promise.race([
    Assistant.speak('language.confirmed'),
    new Promise((resolve) => { timer = setTimeout(resolve, 2300); }),
  ]);
  clearTimeout(timer);
  if (run !== version) return;
  Assistant.stop();
  location.replace(routeWithLanguage(routes.portals, code));
}

document.addEventListener('click', (event) => {
  const choice = event.target.closest?.('a[data-language]');
  if (!choice || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  void chooseLanguage(choice.dataset.language);
});
window.addEventListener('pagehide', () => { version++; pendingChoice = null; });
window.addEventListener('pageshow', (event) => { if (event.persisted) void initialize(); });
window.addEventListener('storage', (event) => {
  if (event.key === null || event.key === preferenceKeys.language) {
    Assistant.stop();
    void initialize();
  } else if (event.key === preferenceKeys.muted || event.key === preferenceKeys.enabled) {
    Assistant.stop();
    Assistant.refresh(true);
  } else if (event.key === preferenceKeys.speed) {
    Assistant.refresh();
  }
});
bindPageDialogs();
void initialize();
