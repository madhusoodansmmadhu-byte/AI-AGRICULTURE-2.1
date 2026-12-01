export const languages = Object.freeze({
  kn: { locale: 'kn-IN', name: 'ಕನ್ನಡ' },
  en: { locale: 'en-IN', name: 'English' },
  hi: { locale: 'hi-IN', name: 'हिन्दी' },
});
export const supportsLanguage = (code) => Object.hasOwn(languages, code);
export const preferenceKeys = Object.freeze({
  language: 'agri_language',
  enabled: 'agri_voice_enabled',
  muted: 'agri_voice_muted',
  speed: 'agri_voice_speed',
});
export const speechRates = [0.75, 1, 1.25];
export const speechDefaults = { rate: 1, pitch: 1, voiceWaitMs: 650, startWaitMs: 3500 };

// Add an instruction key and a reviewed recording's filename only after the file
// is installed in /assets/audio/<language>/. Parameterized messages are text/TTS only.
export const audioManifest = { kn: {}, en: {}, hi: {} };
