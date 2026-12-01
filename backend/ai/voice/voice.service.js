import crypto from 'node:crypto';
import { mkdir, readFile, readdir, stat, writeFile, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SarvamAIClient } from 'sarvamai';

const allowedKeys = new Set([
  'guidance.language', 'language.confirmed', 'guidance.portals', 'guidance.farmer',
  'guidance.buyer', 'guidance.details', 'registration.enter_mobile',
  'registration.enter_aadhaar', 'registration.enter_name', 'registration.enter_state',
  'registration.enter_district', 'registration.enter_taluk', 'registration.enter_village',
  'guidance.farmer_register', 'guidance.farmer_aadhaar', 'guidance.farmer_face',
  'guidance.farmer_otp', 'guidance.farmer_details', 'guidance.farmer_success',
  'guidance.farmer_login', 'guidance.farmer_dashboard',
  'guidance.farmer_sell', 'guidance.farmer_scan', 'guidance.farmer_market',
  'guidance.farmer_create_listing', 'guidance.farmer_my_listings', 'guidance.farmer_bids',
  'guidance.farmer_requirements', 'guidance.farmer_transactions', 'guidance.farmer_wallet',
  'guidance.farmer_profile', 'guidance.farmer_notifications',
  'farmer.invalid_aadhaar', 'farmer.camera_permission', 'farmer.no_face',
  'farmer.multiple_faces', 'farmer.camera_unavailable', 'farmer.face_ready',
  'farmer.camera_verified', 'farmer.invalid_otp', 'farmer.challenge_expired',
  'farmer.otp_verified', 'farmer.duplicate_account', 'farmer.registration_success',
  'farmer.logout_done', 'farmer.listing_created', 'farmer.bid_accepted',
  'farmer.bid_rejected', 'farmer.response_sent', 'farmer.profile.saved_success',
  'farmer.scan.notice', 'farmer.market.forecast_disclaimer',
  'farmer.create_listing.quantity_label', 'farmer.create_listing.quality_label',
  'farmer.create_listing.min_price', 'farmer.create_listing.max_price',
  'farmer.create_listing.location_label', 'farmer.error.insufficient_stock',
  'guidance.buyer_register', 'guidance.buyer_aadhaar', 'guidance.buyer_mobile',
  'guidance.buyer_otp', 'guidance.buyer_details', 'guidance.buyer_success',
  'guidance.buyer_login', 'guidance.buyer_dashboard', 'guidance.buyer_browse',
  'guidance.buyer_vegetable_details', 'guidance.buyer_market', 'guidance.buyer_place_bid',
  'guidance.buyer_my_bids', 'guidance.buyer_history', 'guidance.buyer_requirements',
  'guidance.buyer_create_requirement', 'guidance.buyer_profile', 'guidance.buyer_notifications',
  'buyer.invalid_aadhaar', 'buyer.duplicate_account', 'buyer.invalid_otp',
  'buyer.challenge_expired', 'buyer.otp_verified', 'buyer.registration_success',
  'buyer.logout_done', 'buyer.browse.search_voice', 'buyer.browse.veg_selected',
  'buyer.market.forecast_voice', 'buyer.place_bid.enter_price', 'buyer.place_bid.enter_qty',
  'buyer.place_bid.review_voice', 'buyer.place_bid.submitted_voice',
  'buyer.place_bid.invalid_price', 'buyer.place_bid.insufficient_stock',
  'buyer.place_bid.listing_unavailable', 'buyer.requirements.select_veg_voice',
  'buyer.requirements.enter_qty_price_voice', 'buyer.requirements.published_voice',
  'buyer.requirements.responses_voice', 'buyer.profile.saved_success',
  'guidance.buyer_wallet', 'wallet.insufficient_balance', 'wallet.recharge_done',
  'wallet.withdrawal_done', 'wallet.payment_settled', 'wallet.reservation_released',
  'verification.enter_otp', 'verification.camera', 'listing.scan', 'listing.quantity',
  'listing.price', 'listing.published', 'validation.review', 'transaction.confirmed',
]);
const locales = { kn: 'kn-IN' };
const cacheDirectory = fileURLToPath(new URL('../../../data/audio-cache/', import.meta.url));

export class VoiceService {
  constructor() {
    this.pending = new Map();
  }

  async resolveInstruction(key, language) {
    if (!allowedKeys.has(key)) throw this.error(400, 'invalid_instruction');
    let text;
    for (const scope of ['buyer', 'farmer', 'common']) {
      try {
        const dictionaryPath = fileURLToPath(new URL(`../../../public/locales/${scope}/${language}.json`, import.meta.url));
        const dictionary = JSON.parse(await readFile(dictionaryPath, 'utf8'));
        if (typeof dictionary[key] === 'string' && dictionary[key].trim()) {
          text = dictionary[key];
          break;
        }
      } catch {}
    }
    if (typeof text !== 'string' || !text.trim() || text.length > 2500) {
      throw this.error(502, 'instruction_unavailable');
    }
    return text;
  }

  error(status, code) {
    const error = new Error(code);
    error.status = status;
    error.code = code;
    return error;
  }

  async synthesize(key, language) {
    if (!allowedKeys.has(key)) throw this.error(400, 'invalid_instruction');
    if (!locales[language]) throw this.error(400, 'invalid_language');
    const text = await this.resolveInstruction(key, language);
    const settings = { model: 'bulbul:v3', speaker: 'shubh', pace: 0.85, outputAudioCodec: 'wav' };
    const digest = crypto.createHash('sha256').update(JSON.stringify({
      text, language, model: settings.model, speaker: settings.speaker, pace: settings.pace,
      outputAudioCodec: settings.outputAudioCodec,
    })).digest('hex');
    await mkdir(cacheDirectory, { recursive: true });
    const cachePath = join(cacheDirectory, `${digest}.wav`);
    try {
      const audio = await readFile(cachePath);
      if (audio.length > 0) return { audio, mime: 'audio/wav' };
    } catch {}

    if (this.pending.has(digest)) return this.pending.get(digest);
    const generation = this.generate(text, language, settings, cachePath);
    this.pending.set(digest, generation);
    try {
      return await generation;
    } finally {
      this.pending.delete(digest);
    }
  }

  async generate(text, language, settings, cachePath) {
    const apiKey = process.env.SARVAM_API_KEY;
    if (!apiKey) throw this.error(503, 'voice_not_configured');
    const client = new SarvamAIClient({ apiSubscriptionKey: apiKey, timeoutInSeconds: 12 });
    let result;
    try {
      result = await client.textToSpeech.convert({
        text,
        language_code: locales[language],
        model: settings.model,
        speaker: settings.speaker,
        pace: settings.pace,
        output_audio_codec: settings.outputAudioCodec,
      });
    } catch (error) {
      const status = error?.statusCode;
      if (status === 429) throw this.error(429, 'rate_limited');
      if (status === 402 || status === 403) throw this.error(status, 'provider_credits_or_access');
      if (status === 408 || error?.name === 'TimeoutError') throw this.error(504, 'provider_timeout');
      throw this.error(502, 'provider_error');
    }
    const base64 = result?.audios?.[0] ?? result?.data?.audios?.[0];
    if (typeof base64 !== 'string' || !base64) throw this.error(502, 'provider_empty_audio');
    const audio = Buffer.from(base64, 'base64');
    if (!audio.length) throw this.error(502, 'provider_empty_audio');
    await writeFile(cachePath, audio, { flag: 'wx' }).catch(async (error) => {
      if (error?.code !== 'EEXIST') throw error;
    });
    await this.pruneCache();
    return { audio, mime: 'audio/wav' };
  }

  async pruneCache() {
    const entries = await readdir(cacheDirectory).catch(() => []);
    if (entries.length <= 200) return;
    const withStats = await Promise.all(entries.map(async (name) => ({
      name,
      time: (await stat(join(cacheDirectory, name)).catch(() => ({ mtimeMs: 0 }))).mtimeMs,
    })));
    withStats.sort((a, b) => a.time - b.time);
    for (const entry of withStats.slice(0, entries.length - 200)) {
      await unlink(join(cacheDirectory, entry.name)).catch(() => {});
    }
  }
}
