const ALLOWED_KEYS = new Set([
  'vegetableId',
  'listingId',
  'bidId',
  'requirementId',
  'selectedPeriod',
  'qualityGrade',
  'draftQuantityKg',
  'draftMinPrice',
  'draftMaxPrice',
  'draftOfferPricePerKg',
  'recognitionStatus',
  'detectedVegetableId',
  'confidenceScore',
]);

let dynamicContext = {};

export function getRegisteredPageContext() {
  const { portal, page } = document.body?.dataset ?? {};
  return {
    portal: portal || 'common',
    page: page || 'language-selection',
    ...dynamicContext,
  };
}

/**
 * Registers or updates only non-sensitive page context keys.
 * Never reads DOM text, form secrets, Aadhaar, OTP, mobile, or storage tokens.
 */
export function setRegisteredPageContext(patch = {}) {
  if (!patch || typeof patch !== 'object') return getRegisteredPageContext();
  const next = { ...dynamicContext };
  for (const [key, val] of Object.entries(patch)) {
    if (!ALLOWED_KEYS.has(key)) continue;
    if (val === undefined || val === null || val === '') {
      delete next[key];
    } else {
      next[key] = val;
    }
  }
  dynamicContext = next;
  return getRegisteredPageContext();
}

export function clearRegisteredPageContext() {
  dynamicContext = {};
}
