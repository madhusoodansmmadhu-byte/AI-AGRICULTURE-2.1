import { dirname, join } from 'node:path';
import { FarmerStorageService } from '../../farmer/services/farmer-storage.service.js';
import { BuyerStorageService } from '../../buyer/services/buyer-storage.service.js';
import { DemoVerificationService } from '../../ai/verification/demo-verification.service.js';
import {
  BUYER_SESSION_COOKIE_NAME,
  SessionService,
  defaultBuyerSessionsPath,
} from './session.service.js';
import { AgricultureService } from '../../agriculture/services/agriculture.service.js';
import { MarketplaceService } from '../../marketplace/services/marketplace.service.js';
import { WalletService } from '../../wallet/services/wallet.service.js';
import { VegetableRecognitionService } from '../../ai/vegetable-recognition/vegetable-recognition.service.js';
import { GeminiService } from '../../ai/providers/gemini.service.js';
import { ConversationContextService } from '../../ai/conversation/context.service.js';
import { LocalAnswerService } from '../../ai/conversation/local-answer.service.js';
import { DynamicSpeechService } from '../../ai/voice/dynamic-speech.service.js';
import { ConversationService } from '../../ai/conversation/conversation.service.js';
import { TranscriptionService } from '../../ai/speech-to-text/transcription.service.js';

export function createAppServices(overrides = {}) {
  const storage = overrides.storage ?? new FarmerStorageService(overrides.storageOptions);
  const buyerStorage = overrides.buyerStorage ?? new BuyerStorageService(overrides.buyerStorageOptions);
  const sessions = overrides.sessions ?? new SessionService(overrides.sessionOptions);
  const buyerSessions = overrides.buyerSessions ?? new SessionService({
    sessionsPath: defaultBuyerSessionsPath,
    cookieName: BUYER_SESSION_COOKIE_NAME,
    subjectKey: 'buyerId',
    ...(overrides.buyerSessionOptions ?? {}),
  });
  const verification = overrides.verification ?? new DemoVerificationService(overrides.verificationOptions);
  const agriculture = overrides.agriculture ?? new AgricultureService(overrides.agricultureOptions);
  const isolatedWalletDir = overrides.marketplaceOptions?.listingsPath
    ? dirname(overrides.marketplaceOptions.listingsPath)
    : null;
  const derivedWalletOptions = isolatedWalletDir
    ? {
        walletsPath: join(isolatedWalletDir, 'wallets.json'),
        ledgerPath: join(isolatedWalletDir, 'wallet-ledger.json'),
        reservationsPath: join(isolatedWalletDir, 'wallet-reservations.json'),
        withdrawalsPath: join(isolatedWalletDir, 'wallet-withdrawals.json'),
      }
    : {};
  const wallet = overrides.wallet ?? new WalletService({
    farmerStorage: storage,
    buyerStorage,
    ...derivedWalletOptions,
    ...(overrides.walletOptions ?? {}),
  });
  const marketplace = overrides.marketplace ?? new MarketplaceService({
    agriculture,
    farmerStorage: storage,
    buyerStorage,
    wallet,
    ...(overrides.marketplaceOptions ?? {}),
  });
  const recognition = overrides.recognition ?? new VegetableRecognitionService(overrides.recognitionOptions);

  const geminiService = overrides.geminiService ?? new GeminiService(overrides.geminiOptions);
  const contextService = overrides.contextService ?? new ConversationContextService({
    sessions,
    buyerSessions,
    storage,
    buyerStorage,
    agriculture,
    marketplace,
    wallet,
    recognition,
  });
  const localAnswerService = overrides.localAnswerService ?? new LocalAnswerService();
  const dynamicSpeechService = overrides.dynamicSpeechService ?? new DynamicSpeechService(overrides.dynamicSpeechOptions);
  const conversationService = overrides.conversationService ?? new ConversationService({
    contextService,
    localAnswerService,
    geminiService,
    dynamicSpeechService,
  });
  const transcriptionService = overrides.transcriptionService ?? new TranscriptionService(overrides.transcriptionOptions);

  return {
    storage,
    buyerStorage,
    sessions,
    buyerSessions,
    verification,
    agriculture,
    wallet,
    marketplace,
    recognition,
    geminiService,
    contextService,
    localAnswerService,
    dynamicSpeechService,
    conversationService,
    transcriptionService,
  };
}
