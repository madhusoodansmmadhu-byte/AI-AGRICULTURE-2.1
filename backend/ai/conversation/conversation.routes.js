import express from 'express';
import { createConversationController } from './conversation.controller.js';

export function createAiConversationRouter({ conversationService, dynamicSpeechService }) {
  const controller = createConversationController({ conversationService, dynamicSpeechService });
  const router = express.Router();

  router.get('/status', controller.status);
  router.post('/chat', controller.chat);
  router.post('/clear', controller.clear);
  router.post('/speak-response', controller.speakResponse);

  return router;
}
