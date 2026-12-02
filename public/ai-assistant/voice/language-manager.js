import { languages, preferenceKeys, speechDefaults, speechRates, supportsLanguage } from '../config/assistant-config.js';

const memory = new Map();
const dictionaries = new Map();
const pending = new Map();
let activeLanguage = 'en';
let activeNamespace = 'common';

function stored(key) {
  for (const storage of ['sessionStorage', 'localStorage']) {
    try {
      const value = window[storage].getItem(key);
      if (value !== null) return value;
    } catch { /* The browser may disallow storage. */ }
  }
  return null;
}

export function savePreference(name, value) {
  if (!Object.hasOwn(preferenceKeys, name)) return;
  const key = preferenceKeys[name];
  for (const storage of ['localStorage', 'sessionStorage']) {
    try {
      window[storage].setItem(key, String(value));
      memory.delete(key);
      if (storage === 'localStorage') {
        try { window.sessionStorage.removeItem(key); } catch { /* Optional session fallback. */ }
      }
      return;
    } catch { /* Try session storage, then retain this page's preference. */ }
  }
  memory.set(key, String(value));
}

function preference(name) {
  const key = preferenceKeys[name];
  return memory.get(key) ?? stored(key);
}

export function savedLanguage() {
  const code = preference('language');
  return supportsLanguage(code) ? code : null;
}
export function hasStoredLanguage() {
  const code = savedLanguage();
  return code !== null && stored(preferenceKeys.language) === code;
}
export function currentLanguage() { return activeLanguage; }
export function voicePreferences() {
  const rate = Number(preference('speed'));
  return {
    enabled: preference('enabled') === 'true',
    muted: preference('muted') === 'true',
    speed: speechRates.includes(rate) ? rate : speechDefaults.rate,
  };
}

export function activateVoice() {
  savePreference('enabled', true);
  if (preference('muted') === null) savePreference('muted', false);
  if (preference('speed') === null) savePreference('speed', speechDefaults.rate);
}

export async function loadDictionary(code, namespace = 'common') {
  if (!supportsLanguage(code) || !['common', 'farmer', 'buyer'].includes(namespace)) return;
  const id = `${namespace}/${code}`;
  if (dictionaries.has(id)) return;
  if (!pending.has(id)) {
    const request = fetch(`/locales/${id}.json`).then(async (response) => {
      if (!response.ok) throw new Error('Dictionary unavailable');
      const messages = await response.json();
      dictionaries.set(id, messages);
    }).catch(() => { /* Existing markup and the English dictionary supply readable fallbacks. */ })
      .finally(() => pending.delete(id));
    pending.set(id, request);
  }
  await pending.get(id);
}

export async function useLanguage(code, { remember = false, namespace = 'common' } = {}) {
  if (!supportsLanguage(code)) return false;
  activeLanguage = code;
  activeNamespace = ['farmer', 'buyer'].includes(namespace) ? namespace : 'common';
  document.documentElement.lang = code;
  if (remember) savePreference('language', code);
  const scopes = new Set(['common', activeNamespace]);
  await Promise.all([...scopes].flatMap((scope) => [loadDictionary(code, scope), loadDictionary('en', scope)]));
  return true;
}

export function message(key, parameters = {}, namespace = activeNamespace, requestedLanguage = activeLanguage) {
  for (const language of new Set([requestedLanguage, 'en'])) {
    for (const scope of new Set([namespace, 'common'])) {
      const dictionary = dictionaries.get(`${scope}/${language}`);
      if (!dictionary || !Object.hasOwn(dictionary, key) || typeof dictionary[key] !== 'string') continue;
      const text = dictionary[key].replace(/\{(\w+)\}/g, (_match, name) =>
        Object.hasOwn(parameters, name) ? String(parameters[name]) : '');
      return { text, language };
    }
  }
  return { text: '', language: activeLanguage };
}

export function translatePage(root = document) {
  for (const element of root.querySelectorAll('[data-i18n]')) {
    const result = message(element.dataset.i18n);
    if (result.text) {
      element.textContent = result.text;
      element.lang = result.language;
    }
  }
  for (const element of root.querySelectorAll('[data-i18n-placeholder]')) {
    const result = message(element.dataset.i18nPlaceholder);
    if (result.text) element.placeholder = result.text;
  }
  for (const element of root.querySelectorAll('[data-i18n-label]')) {
    const label = message(element.dataset.i18nLabel).text;
    if (label) {
      element.setAttribute('aria-label', label);
      element.title = label;
    }
  }
}

export function nativeName(code) { return languages[code]?.name ?? ''; }
