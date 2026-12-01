import express from 'express';
import { VoiceService } from './voice.service.js';
import { synthesizeVoice } from './voice.controller.js';

export const voiceRouter = express.Router();
const voiceService = new VoiceService();
voiceRouter.post('/synthesize', synthesizeVoice(voiceService));
