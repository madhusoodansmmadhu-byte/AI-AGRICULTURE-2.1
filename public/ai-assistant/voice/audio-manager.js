import { audioManifest, supportsLanguage } from '../config/assistant-config.js';

export function localRecording(instruction, manifest = audioManifest) {
  const { key, language, dynamic } = instruction;
  if (dynamic || !supportsLanguage(language) || !Object.hasOwn(manifest[language] ?? {}, key)) return null;
  const filename = manifest[language][key];
  if (typeof filename !== 'string' || !/^[\w-]+\.(mp3|wav|ogg|m4a)$/i.test(filename)) return null;
  return '/assets/audio/' + language + '/' + filename;
}

export function playLocalAudio(instruction, { signal, rate, onStart }, manifest = audioManifest) {
  const src = localRecording(instruction, manifest);
  if (signal.aborted) return Promise.resolve('cancelled');
  if (!src || typeof Audio === 'undefined') return Promise.resolve('unavailable');
  return new Promise((resolve) => {
    const audio = new Audio();
    let finished = false;
    let timeout = setTimeout(() => finish('unavailable'), 4000);
    function finish(result) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      signal.removeEventListener('abort', cancel);
      audio.onplaying = audio.onerror = audio.onended = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      resolve(result);
    }
    function cancel() { finish('cancelled'); }
    signal.addEventListener('abort', cancel, { once: true });
    audio.onplaying = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => finish('unavailable'), 90_000);
      onStart?.({
        pause() { audio.pause(); clearTimeout(timeout); },
        resume() { audio.play().catch(() => finish('blocked')); },
      });
    };
    audio.onended = () => finish('ended');
    audio.onerror = () => finish('unavailable');
    audio.src = src;
    audio.playbackRate = rate;
    audio.play().catch((error) => finish(error.name === 'NotAllowedError' ? 'blocked' : 'unavailable'));
  });
}
