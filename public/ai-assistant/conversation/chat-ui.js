import { containTab, icon } from '../../design-system/js/components.js';
import { currentLanguage, message, nativeName } from '../voice/language-manager.js';
import { getRegisteredPageContext } from './page-context.js';

function t(key, fallback) {
  return message(key)?.text || fallback;
}

function suggestedQuestionsForContext({ portal, page, vegetableId }, lang) {
  const bank = {
    en: {
      'farmer/market-prices': [
        'What is the latest demo market price and 7-day average?',
        'Is the price increasing and what is next week estimated?',
      ],
      'farmer/received-bids': [
        'Which pending offer gives the highest price per kg and highest total?',
        'How many pending bids do I have?',
      ],
      'farmer/create-listing': [
        'What is the current demo market price for this vegetable?',
        'How do I fill quantity and price range?',
      ],
      'farmer/scan-vegetable': [
        'How does local vegetable scanning work?',
        'How do I select manually if recognition is uncertain?',
      ],
      'buyer/vegetable-details': [
        'How does this farmer price compare to the demo market price?',
        'How much stock is available?',
      ],
      'buyer/place-bid': [
        'Calculate my total offer amount and check the allowed price range.',
        'How much stock is available for this listing?',
      ],
      'buyer/market-analysis': [
        'What is the latest demo price and next week estimate?',
        'What is the 7-day average price?',
      ],
      'buyer/my-bids': [
        'How many pending and accepted bids do I have?',
        'Explain how bid status updates work.',
      ],
      'farmer/wallet': [
        'What is my wallet balance and how much demo money can I withdraw?',
        'What is my total wallet-settled income?',
      ],
      'buyer/wallet': [
        'What is my wallet balance and why is money reserved?',
        'How can I add demo money and view receipts?',
      ],
      default: [
        'Explain how to use this page.',
        'What are my current dashboard counts?',
      ],
    },
    kn: {
      'farmer/market-prices': [
        'ಇತ್ತೀಚಿನ ಡೆಮೊ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಮತ್ತು 7 ದಿನಗಳ ಸರಾಸರಿ ಎಷ್ಟು?',
        'ಬೆಲೆ ಹೆಚ್ಚಾಗುತ್ತಿದೆಯೇ ಮತ್ತು ಮುಂದಿನ ವಾರದ ಅಂದಾಜು ಏನು?',
      ],
      'farmer/received-bids': [
        'ಯಾವ ಬಿಡ್ ಅತ್ಯಧಿಕ ದರ ಮತ್ತು ಅತ್ಯಧಿಕ ಒಟ್ಟು ಮೊತ್ತ ನೀಡುತ್ತದೆ?',
        'ನನಗೆ ಎಷ್ಟು ಬಾಕಿ ಬಿಡ್‌ಗಳಿವೆ?',
      ],
      'buyer/place-bid': [
        'ನನ್ನ ಒಟ್ಟು ಕೊಡುಗೆ ಮೊತ್ತ ಮತ್ತು ಅನುಮತಿಸಿದ ಬೆಲೆ ಶ್ರೇಣಿ ಎಷ್ಟು?',
        'ಈ ಪಟ್ಟಿಯಲ್ಲಿ ಎಷ್ಟು ದಾಸ್ತಾನು ಲಭ್ಯವಿದೆ?',
      ],
      'buyer/market-analysis': [
        'ಇತ್ತೀಚಿನ ಡೆಮೊ ಬೆಲೆ ಮತ್ತು ಮುಂದಿನ ವಾರದ ಅಂದಾಜು ಎಷ್ಟು?',
        '7 ದಿನಗಳ ಸರಾಸರಿ ಬೆಲೆ ಎಷ್ಟು?',
      ],
      default: [
        'ಈ ಪುಟವನ್ನು ಹೇಗೆ ಬಳಸುವುದು?',
        'ನನ್ನ ಪ್ರಸ್ತುತ ಸಾರಾಂಶ ಎಷ್ಟು?',
      ],
    },
    hi: {
      'farmer/market-prices': [
        'नवीनतम डेमो बाज़ार भाव और 7-दिन का औसत क्या है?',
        'क्या कीमत बढ़ रही है और अगले सप्ताह का अनुमान क्या है?',
      ],
      'farmer/received-bids': [
        'किस बोली में सबसे अधिक प्रति किग्रा दर और कुल राशि है?',
        'मेरे पास कितनी लंबित बोलियाँ हैं?',
      ],
      'buyer/place-bid': [
        'मेरी कुल बोली राशि और अनुमत मूल्य सीमा की गणना करें।',
        'इस लिस्टिंग में कितना स्टॉक उपलब्ध है?',
      ],
      'buyer/market-analysis': [
        'नवीनतम डेमो भाव और अगले सप्ताह का अनुमान क्या है?',
        '7-दिन का औसत मूल्य क्या है?',
      ],
      default: [
        'इस पेज का उपयोग कैसे करें?',
        'मेरा वर्तमान सारांश क्या है?',
      ],
    },
  };

  const langBank = bank[lang] || bank.en;
  const fullKey = `${portal}/${page}`;
  if (langBank[fullKey]) return langBank[fullKey];
  if (vegetableId && langBank['farmer/market-prices'] && portal === 'farmer') {
    return langBank['farmer/market-prices'];
  }
  return langBank.default;
}

export function createConversationUI(handlers) {
  const fab = document.createElement('button');
  fab.type = 'button';
  fab.className = 'ask-ai-fab';
  fab.id = 'ask-ai-fab';
  fab.append(icon('bot'));
  const fabLabel = document.createElement('span');
  fabLabel.dataset.i18n = 'ai.ask_ai';
  fabLabel.textContent = t('ai.ask_ai', 'Ask AI');
  fab.append(fabLabel);

  const backdrop = document.createElement('div');
  backdrop.className = 'ask-ai-backdrop';
  backdrop.id = 'ask-ai-backdrop';
  backdrop.hidden = true;

  const drawer = document.createElement('section');
  drawer.className = 'ask-ai-drawer';
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-labelledby', 'ask-ai-drawer-title');

  drawer.innerHTML = `
    <header class="ask-ai-header">
      <div class="ask-ai-title-wrap">
        <span class="ask-ai-bot-slot" aria-hidden="true"></span>
        <div>
          <h2 id="ask-ai-drawer-title" data-i18n="ai.assistant_title">AI Agriculture Assistant</h2>
          <div class="ask-ai-meta" id="ask-ai-context-meta"></div>
        </div>
      </div>
      <button type="button" class="ask-ai-close" id="ask-ai-close-btn"></button>
    </header>
    <div class="ask-ai-toolbar">
      <label class="ask-ai-toggle">
        <input type="checkbox" id="ask-ai-cloud-toggle" checked>
        <span data-i18n="ai.external_mode">Cloud AI (Gemini) when needed</span>
      </label>
      <button type="button" class="button button-outline ask-ai-btn-compact" id="ask-ai-clear-btn" data-i18n="ai.clear">Clear</button>
    </div>
    <div class="ask-ai-messages" id="ask-ai-messages" aria-live="polite"></div>
    <div class="ask-ai-suggestions" id="ask-ai-suggestions"></div>
    <div class="ask-ai-status-bar" id="ask-ai-status-bar" role="status" hidden></div>
    <form class="ask-ai-composer" id="ask-ai-form" novalidate>
      <div class="ask-ai-input-row">
        <label class="sr-only" for="ask-ai-input" data-i18n="ai.input_placeholder">Type or speak your question...</label>
        <input class="field-control" id="ask-ai-input" type="text" maxlength="500" autocomplete="off">
        <button type="button" class="button button-secondary ask-ai-btn-compact" id="ask-ai-mic-btn"></button>
        <button type="button" class="button button-reject ask-ai-btn-compact" id="ask-ai-stop-rec-btn" hidden></button>
        <button type="button" class="button button-outline ask-ai-btn-compact" id="ask-ai-cancel-rec-btn" hidden></button>
        <button type="submit" class="button button-primary ask-ai-btn-compact" id="ask-ai-send-btn" data-i18n="ai.send">Send</button>
        <button type="button" class="button button-outline ask-ai-btn-compact" id="ask-ai-stop-req-btn" hidden data-i18n="ai.stop">Stop</button>
      </div>
    </form>
  `;

  drawer.querySelector('.ask-ai-bot-slot').append(icon('bot'));
  const closeBtn = drawer.querySelector('#ask-ai-close-btn');
  closeBtn.append(icon('close'));

  const micBtn = drawer.querySelector('#ask-ai-mic-btn');
  micBtn.append(icon('assistant-wave'));
  const stopRecBtn = drawer.querySelector('#ask-ai-stop-rec-btn');
  const cancelRecBtn = drawer.querySelector('#ask-ai-cancel-rec-btn');

  backdrop.append(drawer);
  const dock = document.createElement('div');
  dock.className = 'ask-ai-dock';
  const nav = document.querySelector('nav.bottom-nav');
  if (nav) {
    nav.before(dock);
    dock.append(nav);
  } else {
    document.body.append(dock);
  }
  dock.append(fab);
  document.body.append(backdrop);
  fab.setAttribute('aria-controls', backdrop.id);
  fab.setAttribute('aria-expanded', 'false');

  const drawerTitleEl = drawer.querySelector('#ask-ai-drawer-title');
  const cloudLabelEl = drawer.querySelector('[data-i18n="ai.external_mode"]');
  const messagesEl = drawer.querySelector('#ask-ai-messages');
  const suggestionsEl = drawer.querySelector('#ask-ai-suggestions');
  const statusEl = drawer.querySelector('#ask-ai-status-bar');
  const inputEl = drawer.querySelector('#ask-ai-input');
  const sendBtn = drawer.querySelector('#ask-ai-send-btn');
  const stopReqBtn = drawer.querySelector('#ask-ai-stop-req-btn');
  const cloudToggle = drawer.querySelector('#ask-ai-cloud-toggle');
  const metaEl = drawer.querySelector('#ask-ai-context-meta');
  const clearBtn = drawer.querySelector('#ask-ai-clear-btn');

  let lastFocus = null;

  fab.addEventListener('click', () => handlers.open());
  closeBtn.addEventListener('click', () => handlers.close());
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) handlers.close();
  });
  document.addEventListener('keydown', (event) => {
    if (backdrop.hidden) return;
    if (event.key === 'Escape') handlers.close();
    else containTab(event, drawer);
  });

  clearBtn.addEventListener('click', () => handlers.clear());
  cloudToggle.addEventListener('change', () => handlers.toggleCloud(cloudToggle.checked));
  stopReqBtn.addEventListener('click', () => handlers.cancelRequest());
  micBtn.addEventListener('click', () => handlers.startVoiceInput());
  stopRecBtn.addEventListener('click', () => handlers.stopVoiceInput());
  cancelRecBtn.addEventListener('click', () => handlers.cancelVoiceInput());

  drawer.querySelector('#ask-ai-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const q = inputEl.value.trim();
    if (!q) return;
    inputEl.value = '';
    handlers.submit(q);
  });

  function renderMeta() {
    const ctx = getRegisteredPageContext();
    const lang = currentLanguage();
    const page = message(document.body.dataset.titleKey).text;
    const role = ctx.portal === 'common' ? '' : message(ctx.portal + '.title').text;
    metaEl.textContent = [role, page, nativeName(lang)].filter(Boolean).join(' · ');
    fabLabel.textContent = t('ai.ask_ai', 'Ask AI');
    drawerTitleEl.textContent = t('ai.assistant_title', 'AI Agriculture Assistant');
    cloudLabelEl.textContent = t('ai.external_mode', 'Cloud AI (Gemini) when needed');
    closeBtn.setAttribute('aria-label', t('ai.close', 'Close'));
    micBtn.setAttribute('aria-label', t('ai.mic_label', 'Speak question'));
    micBtn.title = t('ai.mic_label', 'Speak question');
    stopRecBtn.textContent = t('ai.stop_recording', 'Stop');
    cancelRecBtn.textContent = t('ai.cancel', 'Cancel');
    inputEl.placeholder = t('ai.input_placeholder', 'Type or speak your question...');
    sendBtn.textContent = t('ai.send', 'Send');
    stopReqBtn.textContent = t('ai.stop', 'Stop');
    clearBtn.textContent = t('ai.clear', 'Clear');
  }

  function renderSuggestions() {
    const ctx = getRegisteredPageContext();
    const lang = currentLanguage();
    const list = suggestedQuestionsForContext(ctx, lang);
    suggestionsEl.replaceChildren();
    for (const q of list) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'ask-ai-chip';
      chip.textContent = q;
      chip.addEventListener('click', () => {
        inputEl.value = '';
        handlers.submit(q);
      });
      suggestionsEl.append(chip);
    }
  }

  function renderMessages(messages) {
    messagesEl.replaceChildren();
    if (!messages || messages.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'ask-ai-bubble ask-ai-bubble-assistant';
      empty.textContent = t('ai.empty_prompt', 'Ask a question about this page, prices, stock, bids, or requirements.');
      messagesEl.append(empty);
      return;
    }

    for (const msg of messages) {
      const bubble = document.createElement('article');
      bubble.className = msg.role === 'user'
        ? 'ask-ai-bubble ask-ai-bubble-user'
        : 'ask-ai-bubble ask-ai-bubble-assistant';

      const textEl = document.createElement('div');
      textEl.textContent = msg.text;
      bubble.append(textEl);

      if (msg.role === 'assistant') {
        const footer = document.createElement('div');
        footer.className = 'ask-ai-bubble-footer';

        const srcLabel = document.createElement('span');
        srcLabel.textContent = msg.source === 'gemini'
          ? t('ai.source_gemini', 'Gemini contextual explanation')
          : msg.source === 'local-data'
            ? t('ai.source_local_data', 'Local application data')
            : t('ai.source_local_guidance', 'Local application guidance');

        const speakBtn = document.createElement('button');
        speakBtn.type = 'button';
        speakBtn.className = 'button button-outline ask-ai-btn-compact';
        speakBtn.textContent = t('ai.speak_answer', 'Speak Answer');
        speakBtn.addEventListener('click', async () => {
          const result = await handlers.speakAnswer(msg);
          if (result === 'ended') speakBtn.textContent = t('ai.replay_answer', 'Replay answer');
        });

        footer.append(srcLabel, speakBtn);
        bubble.append(footer);

        if (Array.isArray(msg.suggestedActions) && msg.suggestedActions.length > 0) {
          const actionsWrap = document.createElement('div');
          actionsWrap.className = 'ask-ai-actions';
          for (const act of msg.suggestedActions) {
            if (!act?.href || !act?.label) continue;
            const link = document.createElement('a');
            link.className = 'ask-ai-action-link';
            link.href = act.href;
            link.textContent = act.label;
            actionsWrap.append(link);
          }
          if (actionsWrap.children.length > 0) {
            bubble.append(actionsWrap);
          }
        }
      }

      messagesEl.append(bubble);
    }
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  return {
    open(messages) {
      lastFocus = document.activeElement;
      backdrop.hidden = false;
      fab.setAttribute('aria-expanded', 'true');
      renderMeta();
      renderSuggestions();
      renderMessages(messages);
      inputEl.focus();
    },
    close() {
      backdrop.hidden = true;
      fab.setAttribute('aria-expanded', 'false');
      (lastFocus?.isConnected && lastFocus !== document.body && lastFocus !== document.documentElement ? lastFocus : fab).focus();
    },
    isOpen() {
      return !backdrop.hidden;
    },
    refresh(messages) {
      renderMeta();
      renderSuggestions();
      renderMessages(messages);
    },
    setMessages(messages) {
      renderMessages(messages);
    },
    setBusy(busy) {
      sendBtn.hidden = busy;
      stopReqBtn.hidden = !busy;
      inputEl.disabled = busy;
    },
    setRecordingState(recording, noticeText = '') {
      micBtn.hidden = recording;
      stopRecBtn.hidden = !recording;
      cancelRecBtn.hidden = !recording;
      if (noticeText) {
        statusEl.replaceChildren();
        if (recording) {
          const dot = document.createElement('span');
          dot.className = 'ask-ai-rec-dot';
          dot.setAttribute('aria-hidden', 'true');
          statusEl.append(dot);
        }
        statusEl.append(document.createTextNode(noticeText));
        statusEl.hidden = false;
      } else {
        statusEl.hidden = true;
      }
    },
    setStatus(text = '') {
      if (text) {
        statusEl.textContent = text;
        statusEl.hidden = false;
      } else {
        statusEl.textContent = '';
        statusEl.hidden = true;
      }
    },
    setInputText(text) {
      inputEl.value = text;
      inputEl.focus();
    },
    setCloudAvailable(cloudEnabled) {
      cloudToggle.disabled = !cloudEnabled;
      if (!cloudEnabled) cloudToggle.checked = false;
    },
  };
}
