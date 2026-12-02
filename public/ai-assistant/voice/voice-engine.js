import { languages, speechDefaults } from '../config/assistant-config.js';
import { playLocalAudio } from './audio-manager.js';
import { sarvamProvider } from './sarvam-provider.js';

export function matchingVoice(voices, locale) {
  const normalized = (tag) => String(tag).replaceAll('_', '-').toLowerCase();
  const tag = normalized(locale);
  const base = tag.split('-')[0];
  return voices.find((voice) => normalized(voice.lang) === tag)
    ?? voices.find((voice) => normalized(voice.lang).split('-')[0] === base);
}

function waitForVoice(synthesis, locale, signal) {
  const find = () => matchingVoice(synthesis.getVoices(), locale);
  const ready = find();
  if (ready || signal.aborted) return Promise.resolve(ready);
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      synthesis.removeEventListener('voiceschanged', changed);
      signal.removeEventListener('abort', finish);
      resolve(signal.aborted ? undefined : find());
    };
    const changed = () => { if (find()) finish(); };
    const timer = setTimeout(finish, speechDefaults.voiceWaitMs);
    synthesis.addEventListener('voiceschanged', changed);
    signal.addEventListener('abort', finish, { once: true });
  });
}

export const browserSpeechProvider = {
  async play(instruction, { signal, rate, onStart }) {
    const synthesis = globalThis.speechSynthesis;
    if (!synthesis || !globalThis.SpeechSynthesisUtterance) return 'unavailable';
    const locale = languages[instruction.language].locale;
    const voice = await waitForVoice(synthesis, locale, signal);
    if (signal.aborted) return 'cancelled';
    if (!voice) return 'unavailable';
    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(instruction.text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = rate;
      utterance.pitch = speechDefaults.pitch;
      let finished = false;
      let timeout = setTimeout(expired, speechDefaults.startWaitMs);
      function finish(result) {
        if (finished) return;
        finished = true;
        clearTimeout(timeout);
        signal.removeEventListener('abort', cancel);
        utterance.onstart = utterance.onend = utterance.onerror = null;
        resolve(result);
      }
      function cancel() { finish('cancelled'); synthesis.cancel(); if (synthesis.paused) synthesis.resume(); }
      function expired() { finish('unavailable'); synthesis.cancel(); }
      signal.addEventListener('abort', cancel, { once: true });
      utterance.onstart = () => {
        clearTimeout(timeout);
        timeout = setTimeout(expired, 90_000);
        const controls = typeof synthesis.pause === 'function' && typeof synthesis.resume === 'function'
          ? {
              pause() { synthesis.pause(); clearTimeout(timeout); },
              resume() { synthesis.resume(); timeout = setTimeout(expired, 90_000); },
            }
          : null;
        onStart?.(controls);
      };
      utterance.onend = () => finish('ended');
      utterance.onerror = ({ error }) => {
        if (error === 'not-allowed') finish('blocked');
        else if (error === 'interrupted' || error === 'canceled') finish('cancelled');
        else finish('unavailable');
      };
      try { synthesis.speak(utterance); } catch { finish('unavailable'); }
    });
  },
};

// A provider returns ended, unavailable, blocked or cancelled and observes AbortSignal.
export class VoiceEngine {
  constructor(provider = browserSpeechProvider, fallback = playLocalAudio, remote = sarvamProvider) {
    this.provider = provider;
    this.fallback = fallback;
    this.remote = remote;
  }
  stop() { this.controller?.abort(); }
  async play(instruction, rate, onStart) {
    this.stop();
    this.controller = new AbortController();
    const { signal } = this.controller;
    const options = { rate, signal, onStart };
    let result;
    const primary = instruction.language === 'kn' ? this.remote : this.provider;
    try { result = await primary.play(instruction, options); } catch { result = 'unavailable'; }
    if (signal.aborted) return 'cancelled';
    if (result === 'ended' || result === 'cancelled' || result === 'blocked') return result;
    let fallback;
    try { fallback = await this.fallback(instruction, options); } catch { fallback = 'unavailable'; }
    if (signal.aborted) return 'cancelled';
    return fallback === 'unavailable' ? result : fallback;
  }
}
