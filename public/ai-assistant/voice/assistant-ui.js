import { icon } from '../../design-system/js/components.js';
import { routeWithLanguage, routes } from '../../design-system/js/navigation.js';
import { message, translatePage } from './language-manager.js';

export function createAssistantUI(actions) {
  const panel = document.querySelector('[data-assistant]');
  // Only static component markup is parsed. Instruction text always uses textContent.
  panel.innerHTML = `
    <div class="assistant-summary">
      <span class="assistant-avatar" aria-hidden="true"></span>
      <div class="assistant-copy">
        <h2 id="assistant-title" data-i18n="assistant.title">AI Voice Assistant</h2>
        <p class="voice-instruction" data-instruction></p>
      </div>
      <div class="assistant-actions">
        <button type="button" class="icon-button voice-play" data-action="speak"></button>
        <button type="button" class="icon-button voice-toggle" data-action="expand" aria-controls="voice-tools" aria-expanded="false"></button>
      </div>
    </div>
    <p class="voice-status" role="status" hidden></p>
    <div id="voice-tools" class="assistant-tools" hidden>
      <button type="button" class="button button-outline" data-action="repeat"><span data-i18n="assistant.repeat">Repeat</span></button>
      <button type="button" class="button button-outline" data-action="mute"><span></span></button>
      <a class="button button-outline" data-action="language" data-route="language" href="/?change=1"><span data-i18n="nav.language">Change language</span></a>
      <label class="voice-rate"><span class="field-label" data-i18n="assistant.speed">Speech speed</span>
        <select class="field-control" data-action="speed">
          <option value="0.75" data-i18n="assistant.slow">Slow</option>
          <option value="1" data-i18n="assistant.normal">Normal</option>
          <option value="1.25" data-i18n="assistant.fast">Fast</option>
        </select>
      </label>
    </div>`;
  panel.setAttribute('aria-labelledby', 'assistant-title');
  const control = (name) => panel.querySelector(`[data-action="${name}"]`);
  const details = panel.querySelector('#voice-tools');
  const instruction = panel.querySelector('[data-instruction]');
  const status = panel.querySelector('.voice-status');
  panel.querySelector('.assistant-avatar').append(icon('bot'));
  control('expand').append(icon('down'));
  control('repeat').prepend(icon('repeat'));
  control('language').prepend(icon('globe'));
  function setLabel(button, key) {
    const label = message(key).text;
    button.setAttribute('aria-label', label);
    button.title = label;
  }
  control('expand').addEventListener('click', () => {
    details.hidden = !details.hidden;
    control('expand').setAttribute('aria-expanded', String(!details.hidden));
    setLabel(control('expand'), details.hidden ? 'assistant.expand' : 'assistant.collapse');
  });
  control('speak').addEventListener('click', actions.speak);
  control('repeat').addEventListener('click', actions.repeat);
  control('mute').addEventListener('click', actions.mute);
  control('speed').addEventListener('change', () => actions.speed(Number(control('speed').value)));
  control('language').addEventListener('click', (event) => {
    if (document.body.dataset.page === 'language-selection') {
      event.preventDefault();
      document.querySelector('[data-language]')?.focus();
    }
  });
  let playbackState = 'idle';
  let isMuted = false;
  function renderPlayback() {
    let key = isMuted ? 'assistant.unmute' : 'assistant.speak';
    let symbol = isMuted ? 'muted' : 'sound';
    if (playbackState === 'playing') { key = 'assistant.pause'; symbol = 'pause'; }
    if (playbackState === 'paused') { key = 'assistant.resume'; symbol = 'sound'; }
    setLabel(control('speak'), key);
    control('speak').replaceChildren(icon(symbol));
  }
  return {
    playback(state) {
      playbackState = state;
      renderPlayback();
    },
    refresh({ muted, speed }) {
      translatePage(panel);
      const mute = control('mute');
      const muteKey = muted ? 'assistant.unmute' : 'assistant.mute';
      const muteLabel = document.createElement('span');
      muteLabel.textContent = message(muteKey).text;
      mute.replaceChildren(icon(muted ? 'sound' : 'muted'), muteLabel);
      isMuted = muted;
      renderPlayback();
      setLabel(control('expand'), details.hidden ? 'assistant.expand' : 'assistant.collapse');
      control('language').href = routeWithLanguage(routes.language);
      control('speed').value = String(speed);
    },
    instruction(value) {
      instruction.textContent = value.text;
      instruction.lang = value.language;
    },
    status(key) {
      const result = key && message(key);
      status.textContent = result?.text || '';
      if (result) status.lang = result.language;
      status.hidden = !status.textContent;
    },
  };
}
