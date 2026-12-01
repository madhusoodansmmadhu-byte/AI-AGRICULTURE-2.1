import { createAppError } from '../../shared/services/json-store.service.js';

export const DEFAULT_MAX_RECHARGE_PAISE = 10_000_000; // ₹1,00,000
export const DEFAULT_MAX_WITHDRAWAL_PAISE = 10_000_000; // ₹1,00,000

export function getWalletConfig() {
  const maxRecharge = Number(process.env.WALLET_MAX_RECHARGE_PAISE ?? DEFAULT_MAX_RECHARGE_PAISE);
  const maxWithdrawal = Number(process.env.WALLET_MAX_WITHDRAWAL_PAISE ?? DEFAULT_MAX_WITHDRAWAL_PAISE);
  const currency = typeof process.env.WALLET_CURRENCY === 'string' && process.env.WALLET_CURRENCY.trim()
    ? process.env.WALLET_CURRENCY.trim().toUpperCase()
    : 'INR';

  return {
    enabled: process.env.WALLET_ENABLED !== 'false',
    demoOnly: process.env.WALLET_DEMO_ONLY !== 'false',
    currency,
    maxRechargePaise: Number.isSafeInteger(maxRecharge) && maxRecharge > 0 ? maxRecharge : DEFAULT_MAX_RECHARGE_PAISE,
    maxWithdrawalPaise: Number.isSafeInteger(maxWithdrawal) && maxWithdrawal > 0 ? maxWithdrawal : DEFAULT_MAX_WITHDRAWAL_PAISE,
  };
}

/**
 * Strictly parses a positive INR rupee amount (up to 2 decimals) into integer paise.
 * Rejects NaN, Infinity, <= 0, non-numeric strings, and >2 decimal precision.
 */
export function rupeesToPaise(input, code = 'invalid_amount') {
  if (typeof input === 'boolean' || input === null || input === undefined) {
    throw createAppError(400, code, 'Enter a valid positive amount.');
  }

  let normalizedStr;
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) {
      throw createAppError(400, code, 'Enter a valid finite amount.');
    }
    normalizedStr = String(input);
  } else if (typeof input === 'string') {
    normalizedStr = input.trim();
    if (!normalizedStr || !/^-?\d+(?:\.\d+)?$/.test(normalizedStr)) {
      throw createAppError(400, code, 'Enter a valid numeric amount.');
    }
  } else {
    throw createAppError(400, code, 'Enter a valid numeric amount.');
  }

  if (normalizedStr.startsWith('-')) {
    throw createAppError(400, code, 'Amount must be greater than zero.');
  }

  const [wholePart, fracPart = ''] = normalizedStr.split('.');
  if (fracPart.length > 2) {
    throw createAppError(400, code, 'Amount cannot have more than 2 decimal places.');
  }

  const whole = Number(wholePart);
  const frac = Number(fracPart.padEnd(2, '0'));
  const paise = whole * 100 + frac;

  if (!Number.isSafeInteger(paise) || paise <= 0) {
    throw createAppError(400, code, 'Amount must be greater than zero.');
  }
  return paise;
}

export function paiseToRupees(paise) {
  const safe = Number(paise);
  if (!Number.isFinite(safe)) return 0;
  return Number((safe / 100).toFixed(2));
}

/**
 * Authoritative fixed-point bid total in integer paise:
 * quantity (rounded to 2 decimals -> hundredths) * offerPricePerKg (paise) / 100.
 */
export function computeBidTotalPaise(quantityKg, pricePerKg) {
  const qty = Number(quantityKg);
  const price = Number(pricePerKg);
  if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price <= 0) {
    throw createAppError(400, 'invalid_amount', 'Quantity and unit price must be positive numbers.');
  }
  const qtyHundredths = Math.round(qty * 100);
  const pricePaise = Math.round(price * 100);
  const totalPaise = Math.round((qtyHundredths * pricePaise) / 100);
  if (!Number.isSafeInteger(totalPaise) || totalPaise <= 0) {
    throw createAppError(400, 'invalid_amount', 'Calculated total amount exceeds safe integer limits.');
  }
  return totalPaise;
}
