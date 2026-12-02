import { speechRates } from './config/assistant-config.js';
import { pageContext, fieldInstruction } from './voice/context-manager.js';
import { instruction, pageInstruction } from './voice/guidance-engine.js';
import { activateVoice, currentLanguage, message, savedLanguage, savePreference, voicePreferences } from './voice/language-manager.js';
import { VoiceEngine } from './voice/voice-engine.js';
import { createAssistantUI } from './voice/assistant-ui.js';
import { clearRegisteredPageContext, getRegisteredPageContext, setRegisteredPageContext } from './conversation/page-context.js';
import { ConversationManager } from './conversation/conversation-manager.js';
import { createConversationUI } from './conversation/chat-ui.js';
import { KannadaMicrophoneRecorder } from './speech-input/microphone.js';
import { BrowserSpeechInput } from './speech-input/speech-recognition.js';

const engine = new VoiceEngine();
const conversation = new ConversationManager();
let panel;
let chatUI;
let micRecorder;
let browserSpeech;
let current;
let revision = 0;
let lastMessage = '';

let guidanceControls;
let guidancePaused = false;
function stop() {
  revision++;
  engine.stop();
  guidanceControls = null;
  guidancePaused = false;
  panel?.playback('idle');
}

async function announce(value, { repeat = false, audible = true } = {}) {
  if (!value?.text || !panel) return 'unavailable';
  const signature = JSON.stringify([value.key, value.language, value.text]);
  if (!repeat && signature === lastMessage) return 'duplicate';
  stop();
  const version = revision;
  current = value;
  lastMessage = signature;
  panel.instruction(value);
  const prefs = voicePreferences();
  if (value.language !== currentLanguage()) {
    panel.status('assistant.text_fallback');
    return 'unavailable';
  }
  panel.status(prefs.muted ? 'assistant.muted' : '');
  const suppressAuto = Boolean(chatUI?.isOpen() || micRecorder?.isRecording() || browserSpeech?.isListening());
  if (!audible || !prefs.enabled || prefs.muted || suppressAuto) return 'silent';
  const result = await engine.play(value, prefs.speed, controls => {
    if (revision !== version) return;
    guidanceControls = controls;
    guidancePaused = false;
    panel.playback(controls ? 'playing' : 'idle');
    panel.status('assistant.listening');
  });
  if (revision === version) {
    guidanceControls = null;
    panel.playback('idle');
    const status = { blocked: 'assistant.blocked', unavailable: 'assistant.unavailable' };
    panel.status(status[result]);
  }
  return result;
}

function speak(key, parameters = {}) { return announce(instruction(key, parameters)); }

function introduce() {
  const context = pageContext();
  return announce(instruction(pageInstruction(context)), { repeat: true, audible: context.page !== 'language-selection' });
}

function replay() {
  if (!savedLanguage()) {
    document.querySelector('[data-language]')?.focus();
    return;
  }
  activateVoice();
  if (current) return announce(current, { repeat: true });
}

function setMuted(muted) {
  stop();
  savePreference('muted', muted);
  panel?.refresh(voicePreferences());
  panel?.status(muted ? 'assistant.muted' : '');
}

async function speakResponse(entry) {
  if (!entry?.text) return 'unavailable';
  stop();
  activateVoice();
  const prefs = voicePreferences();
  if (prefs.muted) setMuted(false);
  chatUI?.setStatus(message('ai.speaking_answer')?.text || 'Speaking answer...');
  const payload = {
    key: null,
    responseId: entry.responseId,
    portal: entry.portal || getRegisteredPageContext().portal,
    language: entry.language || currentLanguage(),
    text: entry.text,
    dynamic: true,
  };
  const result = await engine.play(payload, voicePreferences().speed, () => {});
  if (result === 'unavailable' || result === 'blocked') {
    chatUI?.setStatus(message('assistant.unavailable')?.text || 'Voice unavailable; read the answer above.');
  } else {
    chatUI?.setStatus('');
  }
  return result;
}

async function submitQuestion(question) {
  if (!chatUI) return;
  stop();
  chatUI.setStatus(message('ai.thinking')?.text || 'Thinking...');
  chatUI.setBusy(true);
  chatUI.setMessages([...conversation.messages, { role: 'user', text: question }]);
  try {
    const res = await conversation.sendQuestion(question);
    if (!res.cancelled) {
      chatUI.setMessages(conversation.messages);
      if (res.entry?.warnings?.includes('quota_exhausted')) {
        chatUI.setStatus(message('ai.quota_exhausted')?.text || 'Cloud quota reached; showing local data.');
      } else if (res.entry?.warnings?.includes('rate_limited')) {
        chatUI.setStatus(message('ai.rate_limited')?.text || 'Rate limit reached; please wait.');
      } else {
        chatUI.setStatus('');
      }
    }
  } catch (err) {
    if (err?.name !== 'AbortError') {
      chatUI.setStatus(message('ai.request_error')?.text || 'Unable to answer right now. Please try again.');
    }
  } finally {
    chatUI.setBusy(false);
  }
}

async function startVoiceInput() {
  stop();
  const lang = currentLanguage();
  const ctx = getRegisteredPageContext();

  if (lang === 'kn') {
    if (!micRecorder?.isSupported()) {
      chatUI?.setStatus(message('ai.mic_unsupported')?.text || 'Microphone recording is unsupported; type your question.');
      return;
    }
    try {
      const notice = message('ai.sarvam_recording_notice')?.text || 'Recording Kannada speech for Sarvam STT...';
      await micRecorder.start({
        onAutoStop: () => { void stopVoiceInput(); },
      });
      chatUI?.setRecordingState(true, notice);
    } catch (err) {
      const key = err?.code === 'mic_permission_denied' ? 'ai.mic_denied' : 'ai.mic_unsupported';
      chatUI?.setRecordingState(false, message(key)?.text || 'Microphone unavailable.');
    }
    return;
  }

  if (!browserSpeech?.isSupported()) {
    chatUI?.setStatus(message('ai.browser_speech_unsupported')?.text || 'Browser speech recognition is unavailable; type your question.');
    return;
  }
  chatUI?.setRecordingState(true, message('ai.browser_listening_notice')?.text || 'Listening via browser speech recognition...');
  browserSpeech.start({
    language: lang,
    onResult(transcript) {
      chatUI?.setRecordingState(false, message('ai.review_transcript')?.text || 'Review transcript and tap Send.');
      chatUI?.setInputText(transcript);
    },
    onError(code) {
      const key = code === 'mic_permission_denied' ? 'ai.mic_denied' : 'ai.speech_failed';
      chatUI?.setRecordingState(false, message(key)?.text || 'Could not capture speech; please type your question.');
    },
    onEnd() {
      if (!browserSpeech?.isListening()) {
        chatUI?.setRecordingState(false, '');
      }
    },
  });
  void ctx;
}

async function stopVoiceInput() {
  if (micRecorder?.isRecording()) {
    const ctx = getRegisteredPageContext();
    chatUI?.setRecordingState(false, message('ai.transcribing')?.text || 'Transcribing Kannada speech...');
    try {
      const res = await micRecorder.stopAndTranscribe(ctx);
      if (res?.transcript) {
        chatUI?.setStatus(message('ai.review_transcript')?.text || 'Review transcript and tap Send.');
        chatUI?.setInputText(res.transcript);
      } else {
        chatUI?.setStatus(message('ai.speech_failed')?.text || 'No speech detected.');
      }
    } catch {
      chatUI?.setStatus(message('ai.stt_unavailable')?.text || 'Kannada transcription unavailable; type your question.');
    }
    return;
  }
  if (browserSpeech?.isListening()) {
    browserSpeech.stop();
  }
}

function cancelVoiceInput() {
  micRecorder?.cancel();
  browserSpeech?.cancel();
  chatUI?.setRecordingState(false, '');
}

function openConversation() {
  stop();
  chatUI?.open(conversation.messages);
}

function closeConversation() {
  cancelVoiceInput();
  conversation.cancelPending();
  stop();
  chatUI?.close();
}

function updatePageContext(patch) {
  const next = setRegisteredPageContext(patch);
  if (chatUI?.isOpen()) {
    chatUI.refresh(conversation.messages);
  }
  return next;
}

async function clearConversation() {
  cancelVoiceInput();
  stop();
  await conversation.clear();
  chatUI?.setMessages([]);
  chatUI?.setStatus('');
}

function init() {
  if (panel) return;
  panel = createAssistantUI({
    speak() {
      if (guidanceControls) {
        if (guidancePaused) guidanceControls.resume();
        else guidanceControls.pause();
        guidancePaused = !guidancePaused;
        panel.playback(guidancePaused ? 'paused' : 'playing');
        panel.status(guidancePaused ? 'assistant.paused' : 'assistant.listening');
        return;
      }
      if (voicePreferences().muted) setMuted(false);
      return replay();
    },
    repeat: replay,
    mute() { setMuted(!voicePreferences().muted); },
    speed(rate) { if (speechRates.includes(rate)) savePreference('speed', rate); },
  });

  if (typeof document !== 'undefined' && document.body) {
    micRecorder = new KannadaMicrophoneRecorder();
    browserSpeech = new BrowserSpeechInput();
    chatUI = createConversationUI({
      open: openConversation,
      close: closeConversation,
      submit: (q) => void submitQuestion(q),
      clear: () => void clearConversation(),
      toggleCloud: (allowed) => conversation.setCloudAllowed(allowed),
      cancelRequest: () => {
        conversation.cancelPending();
        chatUI?.setBusy(false);
        chatUI?.setStatus('');
      },
      speakAnswer: speakResponse,
      startVoiceInput: () => void startVoiceInput(),
      stopVoiceInput: () => void stopVoiceInput(),
      cancelVoiceInput,
    });
    void conversation.loadStatus().then((st) => {
      chatUI?.setCloudAvailable(Boolean(st?.cloudEnabled && st?.cloudConfigured));
      if (st?.maxRecordingSeconds && micRecorder) {
        micRecorder.maxSeconds = st.maxRecordingSeconds;
      }
    });
  }

  document.addEventListener('focusin', (event) => {
    const key = fieldInstruction(event.target);
    if (key && savedLanguage()) void speak(key);
  });
  window.addEventListener('pagehide', () => {
    stop();
    cancelVoiceInput();
    conversation.cancelPending();
    clearRegisteredPageContext();
  });
  panel.refresh(voicePreferences());
}

function refresh(showVoiceState = false) {
  const prefs = voicePreferences();
  panel?.refresh(prefs);
  chatUI?.refresh(conversation.messages);
  if (showVoiceState) panel?.status(prefs.muted ? 'assistant.muted' : '');
}

export const Assistant = Object.freeze({
  init,
  speak,
  stop,
  refresh,
  introduce,
  openConversation,
  closeConversation,
  updatePageContext,
  submitQuestion,
  cancelConversationRequest: () => conversation.cancelPending(),
  speakResponse,
  clearConversation,
});
