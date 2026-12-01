const ALLOWED_ACTION_PATHS = new Set([
  '/farmer/pages/dashboard.html',
  '/farmer/pages/sell-vegetables.html',
  '/farmer/pages/scan-vegetable.html',
  '/farmer/pages/market-prices.html',
  '/farmer/pages/create-listing.html',
  '/farmer/pages/my-listings.html',
  '/farmer/pages/received-bids.html',
  '/farmer/pages/buyer-requirements.html',
  '/farmer/pages/transactions.html',
  '/farmer/pages/wallet.html',
  '/farmer/pages/profile.html',
  '/farmer/pages/notifications.html',
  '/buyer/pages/dashboard.html',
  '/buyer/pages/browse-vegetables.html',
  '/buyer/pages/vegetable-details.html',
  '/buyer/pages/market-analysis.html',
  '/buyer/pages/place-bid.html',
  '/buyer/pages/my-bids.html',
  '/buyer/pages/purchase-history.html',
  '/buyer/pages/wallet.html',
  '/buyer/pages/my-requirements.html',
  '/buyer/pages/create-requirement.html',
  '/buyer/pages/profile.html',
  '/buyer/pages/notifications.html',
  '/common/pages/portal-selection.html',
]);

/**
 * Strips likely 12-digit Aadhaar numbers, 10-digit phone numbers,
 * and cookie/token patterns before any external AI call.
 */
export function stripSensitiveIdentifiers(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ID]')
    .replace(/(?:\+91[\s-]?)?\b\d{10}\b/g, '[REDACTED_PHONE]')
    .replace(/agri_(?:farmer|buyer)_session=[^\s;]+/gi, '[REDACTED_SESSION]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]');
}

export function sanitizeAnswerText(rawText, maxLength = 1200) {
  if (typeof rawText !== 'string') return '';
  const noTags = rawText
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+\n/g, '\n')
    .trim();
  return noTags.slice(0, maxLength);
}

export function filterSuggestedActions(actions) {
  if (!Array.isArray(actions)) return [];
  const clean = [];
  for (const item of actions) {
    if (!item || typeof item !== 'object') continue;
    const rawHref = typeof item.href === 'string' ? item.href.trim() : '';
    const pathname = rawHref.split('?')[0];
    if (!ALLOWED_ACTION_PATHS.has(pathname)) continue;
    const label = sanitizeAnswerText(String(item.label || ''), 60);
    if (!label) continue;
    clean.push({ label, href: rawHref });
    if (clean.length >= 3) break;
  }
  return clean;
}
