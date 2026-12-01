import { ChatApi } from './chat-api.js';
import { getRegisteredPageContext } from './page-context.js';
import { currentLanguage } from '../voice/language-manager.js';

const MAX_TURNS = 6;

export class ConversationManager {
  constructor() {
    this.messages = [];
    this.activeController = null;
    this.allowCloud = true;
    this.serverStatus = null;
  }

  async loadStatus() {
    try {
      this.serverStatus = await ChatApi.status();
    } catch {
      this.serverStatus = {
        conversationEnabled: true,
        cloudEnabled: false,
        cloudConfigured: false,
        maxRecordingSeconds: 20,
      };
    }
    return this.serverStatus;
  }

  setCloudAllowed(allowed) {
    this.allowCloud = Boolean(allowed);
  }

  cancelPending() {
    if (this.activeController) {
      this.activeController.abort();
      this.activeController = null;
    }
  }

  async sendQuestion(question) {
    this.cancelPending();
    const controller = new AbortController();
    this.activeController = controller;

    const context = getRegisteredPageContext();
    const language = currentLanguage();
    const userEntry = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: question,
      language,
      context,
    };
    this.messages.push(userEntry);
    this.#trim();

    try {
      const res = await ChatApi.chat(
        {
          question,
          language,
          context,
          allowCloud: this.allowCloud,
        },
        { signal: controller.signal },
      );
      if (this.activeController !== controller) {
        return { cancelled: true };
      }
      const assistantEntry = {
        id: res.responseId,
        responseId: res.responseId,
        role: 'assistant',
        text: res.answer,
        language: res.language,
        source: res.source,
        portal: context.portal,
        suggestedActions: res.suggestedActions || [],
        warnings: res.warnings || [],
      };
      this.messages.push(assistantEntry);
      this.#trim();
      return { cancelled: false, entry: assistantEntry };
    } finally {
      if (this.activeController === controller) {
        this.activeController = null;
      }
    }
  }

  async clear() {
    this.cancelPending();
    this.messages = [];
    const { portal } = getRegisteredPageContext();
    try {
      await ChatApi.clear(portal);
    } catch {}
  }

  #trim() {
    if (this.messages.length > MAX_TURNS * 2) {
      this.messages = this.messages.slice(-(MAX_TURNS * 2));
    }
  }
}
