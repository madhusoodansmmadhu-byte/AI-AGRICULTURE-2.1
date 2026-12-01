import { languages } from '../config/assistant-config.js';
import { message } from './language-manager.js';

const introductions = {
  'common/language-selection': 'guidance.language',
  'common/portal-selection': 'guidance.portals',
  'farmer/entry': 'guidance.farmer',
  'farmer/register': 'guidance.farmer_register',
  'farmer/aadhaar-verification': 'guidance.farmer_aadhaar',
  'farmer/face-verification': 'guidance.farmer_face',
  'farmer/otp-verification': 'guidance.farmer_otp',
  'farmer/registration-details': 'guidance.farmer_details',
  'farmer/registration-success': 'guidance.farmer_success',
  'farmer/login': 'guidance.farmer_login',
  'farmer/dashboard': 'guidance.farmer_dashboard',
  'farmer/sell-vegetables': 'guidance.farmer_sell',
  'farmer/scan-vegetable': 'guidance.farmer_scan',
  'farmer/market-prices': 'guidance.farmer_market',
  'farmer/create-listing': 'guidance.farmer_create_listing',
  'farmer/my-listings': 'guidance.farmer_my_listings',
  'farmer/received-bids': 'guidance.farmer_bids',
  'farmer/buyer-requirements': 'guidance.farmer_requirements',
  'farmer/transactions': 'guidance.farmer_transactions',
  'farmer/wallet': 'guidance.farmer_wallet',
  'farmer/profile': 'guidance.farmer_profile',
  'farmer/notifications': 'guidance.farmer_notifications',
  'buyer/entry': 'guidance.buyer',
  'buyer/register': 'guidance.buyer_register',
  'buyer/aadhaar-verification': 'guidance.buyer_aadhaar',
  'buyer/mobile-verification': 'guidance.buyer_mobile',
  'buyer/otp-verification': 'guidance.buyer_otp',
  'buyer/registration-details': 'guidance.buyer_details',
  'buyer/registration-success': 'guidance.buyer_success',
  'buyer/login': 'guidance.buyer_login',
  'buyer/dashboard': 'guidance.buyer_dashboard',
  'buyer/browse-vegetables': 'guidance.buyer_browse',
  'buyer/vegetable-details': 'guidance.buyer_vegetable_details',
  'buyer/market-analysis': 'guidance.buyer_market',
  'buyer/place-bid': 'guidance.buyer_place_bid',
  'buyer/my-bids': 'guidance.buyer_my_bids',
  'buyer/purchase-history': 'guidance.buyer_history',
  'buyer/wallet': 'guidance.buyer_wallet',
  'buyer/my-requirements': 'guidance.buyer_requirements',
  'buyer/create-requirement': 'guidance.buyer_create_requirement',
  'buyer/profile': 'guidance.buyer_profile',
  'buyer/notifications': 'guidance.buyer_notifications',
};
export function pageInstruction({ portal, page }) {
  return introductions[`${portal}/${page}`] ?? 'guidance.details';
}

const staticKeys = new Set([
  ...Object.values(introductions), 'language.confirmed', 'guidance.details',
  'registration.enter_mobile', 'registration.enter_aadhaar', 'registration.enter_name',
  'registration.enter_state', 'registration.enter_district', 'registration.enter_taluk',
  'registration.enter_village', 'verification.enter_otp', 'verification.camera',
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
  'buyer.invalid_aadhaar', 'buyer.duplicate_account', 'buyer.invalid_otp',
  'buyer.challenge_expired', 'buyer.otp_verified', 'buyer.registration_success',
  'buyer.logout_done', 'buyer.browse.search_voice', 'buyer.browse.veg_selected',
  'buyer.market.forecast_voice', 'buyer.place_bid.enter_price', 'buyer.place_bid.enter_qty',
  'buyer.place_bid.review_voice', 'buyer.place_bid.submitted_voice',
  'buyer.place_bid.invalid_price', 'buyer.place_bid.insufficient_stock',
  'buyer.place_bid.listing_unavailable', 'buyer.requirements.select_veg_voice',
  'buyer.requirements.enter_qty_price_voice', 'buyer.requirements.published_voice',
  'buyer.requirements.responses_voice', 'buyer.profile.saved_success',
  'listing.scan', 'listing.quantity', 'listing.price',
  'listing.published', 'validation.review', 'transaction.confirmed',
  'wallet.insufficient_balance', 'wallet.recharge_done', 'wallet.withdrawal_done',
  'wallet.payment_settled', 'wallet.reservation_released',
]);
const eventFields = new Map([
  ['market.price_summary', ['crop', 'price']], ['recognition.result', ['crop']],
  ['bid.placed', ['price']], ['bid.status', ['status']],
]);
const crops = new Set(['tomato', 'onion', 'garlic', 'potato', 'carrot', 'green-chilli', 'cabbage']);
const statuses = new Set(['pending', 'accepted', 'rejected']);

function safeParameter(name, value, language) {
  if (name === 'price' && Number.isFinite(value) && value >= 0) {
    return new Intl.NumberFormat(languages[language].locale, { maximumFractionDigits: 2 }).format(value);
  }
  let key;
  if (name === 'crop' && crops.has(value)) key = 'crop.' + value;
  if (name === 'status' && statuses.has(value)) key = 'state.' + value;
  if (!key) return null;
  const result = message(key, {}, undefined, language);
  return result.language === language && result.text ? result.text : null;
}

export function instruction(key, parameters = {}) {
  if (staticKeys.has(key)) return { key, ...message(key), dynamic: false };
  const fields = eventFields.get(key);
  if (!fields) return null;
  const { language } = message(key);
  const values = {};
  for (const name of fields) {
    const value = safeParameter(name, parameters?.[name], language);
    if (value === null) return instruction('guidance.details');
    values[name] = value;
  }
  return { key, ...message(key, values, undefined, language), dynamic: true };
}
