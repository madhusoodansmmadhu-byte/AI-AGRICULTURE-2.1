import { gradeLabel } from '/design-system/js/market-labels.js';
import { Assistant } from '/ai-assistant/assistant.js';
import { WalletApi } from '/common/wallet/wallet-api.js';
import { BuyerApi, formatINR, localizedApiError, t, vegName } from './buyer-api.js';
import { initBuyerPortalShell, refreshBuyerNotificationBadge } from './portal-shell.js';

let currentListing = null;
let currentRequestId = '';
let currentWallet = null;

function newRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function updateTotalPreview() {
  const price = Number(document.getElementById('bid-price-input')?.value || 0);
  const qty = Number(document.getElementById('bid-qty-input')?.value || 0);
  const total = Number.isFinite(price) && Number.isFinite(qty) && price > 0 && qty > 0
    ? Number((price * qty).toFixed(2))
    : 0;
  document.getElementById('bid-total-value').textContent = formatINR(total);
  const available = Number(currentWallet?.availableRupees ?? 0);
  const availEl = document.getElementById('bid-wallet-available');
  const reqEl = document.getElementById('bid-wallet-required');
  const remEl = document.getElementById('bid-wallet-remaining');
  const insufBox = document.getElementById('bid-wallet-insufficient');
  const shortageText = document.getElementById('bid-wallet-shortage-text');
  if (availEl) availEl.textContent = formatINR(available);
  if (reqEl) reqEl.textContent = formatINR(total);
  if (remEl) {
    remEl.textContent = total <= available
      ? formatINR(Number((available - total).toFixed(2)))
      : `-${formatINR(Number((total - available).toFixed(2)))}`;
  }
  if (insufBox && shortageText) {
    if (total > available) {
      const shortage = Number((total - available).toFixed(2));
      shortageText.textContent = t(
        'wallet.insufficient_bid_shortage',
        { required: formatINR(total), available: formatINR(available), shortage: formatINR(shortage) },
        `Insufficient wallet balance. Need ${formatINR(total)}, available ${formatINR(available)} (short by ${formatINR(shortage)}).`,
      );
      insufBox.hidden = false;
    } else {
      insufBox.hidden = true;
    }
  }
  if (currentListing) {
    Assistant.updatePageContext?.({
      listingId: currentListing.listingId,
      vegetableId: currentListing.vegetableId,
      draftOfferPricePerKg: Number.isFinite(price) && price > 0 ? price : null,
      draftQuantityKg: Number.isFinite(qty) && qty > 0 ? qty : null,
    });
  }
}

function validateBidInputs() {
  const priceEl = document.getElementById('bid-price-input');
  const qtyEl = document.getElementById('bid-qty-input');
  const priceErr = document.getElementById('bid-price-error');
  const qtyErr = document.getElementById('bid-qty-error');
  priceErr.hidden = true;
  qtyErr.hidden = true;
  priceEl.setAttribute('aria-invalid', 'false');
  qtyEl.setAttribute('aria-invalid', 'false');

  const price = Number(priceEl.value);
  const qty = Number(qtyEl.value);
  let valid = true;

  if (!Number.isFinite(price) || price <= 0) {
    priceErr.textContent = t('buyer.error.invalid_price', {}, 'Enter a valid positive offer price.');
    priceErr.hidden = false;
    priceEl.setAttribute('aria-invalid', 'true');
    void Assistant.speak('buyer.place_bid.invalid_price');
    valid = false;
  } else if (currentListing && (price < currentListing.minPricePerKg || price > currentListing.maxPricePerKg)) {
    priceErr.textContent = t(
      'buyer.place_bid.price_range_hint',
      { min: currentListing.minPricePerKg, max: currentListing.maxPricePerKg },
      `Offer price must be between ₹${currentListing.minPricePerKg} and ₹${currentListing.maxPricePerKg}/kg.`,
    );
    priceErr.hidden = false;
    priceEl.setAttribute('aria-invalid', 'true');
    void Assistant.speak('buyer.place_bid.invalid_price');
    valid = false;
  }

  if (!Number.isFinite(qty) || qty <= 0) {
    qtyErr.textContent = t('buyer.error.invalid_quantity', {}, 'Enter a valid positive quantity in kilograms.');
    qtyErr.hidden = false;
    qtyEl.setAttribute('aria-invalid', 'true');
    valid = false;
  } else if (currentListing && qty > currentListing.availableQuantityKg) {
    qtyErr.textContent = t(
      'buyer.place_bid.qty_limit_hint',
      { max: currentListing.availableQuantityKg },
      `Maximum available quantity is ${currentListing.availableQuantityKg} kg.`,
    );
    qtyErr.hidden = false;
    qtyEl.setAttribute('aria-invalid', 'true');
    void Assistant.speak('buyer.place_bid.insufficient_stock');
    valid = false;
  }

  return valid ? { price: Number(price.toFixed(2)), qty: Number(qty.toFixed(2)) } : null;
}

async function initPlaceBid() {
  const buyer = await initBuyerPortalShell({ activeNav: 'browse', backHref: '/buyer/pages/browse-vegetables.html' });
  if (!buyer) return;

  const params = new URLSearchParams(location.search);
  const listingId = params.get('listingId') || '';
  const prefillQty = Number(params.get('qty'));
  const prefillPrice = Number(params.get('price'));

  const errorBanner = document.getElementById('bid-error-banner');
  const successBanner = document.getElementById('bid-success-banner');
  const bidCard = document.getElementById('bid-card');

  if (!listingId) {
    errorBanner.textContent = t('buyer.error.listing_unavailable', {}, 'Listing was not found.');
    errorBanner.hidden = false;
    return;
  }

  document.getElementById('bid-back-details').href = `/buyer/pages/vegetable-details.html?listingId=${encodeURIComponent(listingId)}`;

  try {
    const [data, walletRes] = await Promise.all([
      BuyerApi.getListingDetails(listingId),
      WalletApi.getSummary('buyer').catch(() => ({ wallet: { availableRupees: 0 } })),
    ]);
    currentListing = data.listing;
    currentWallet = walletRes.wallet;
    const market = data.marketReference;

    if (currentListing.status !== 'active' || currentListing.availableQuantityKg <= 0) {
      errorBanner.textContent = t('buyer.error.listing_unavailable', {}, 'This listing is closed or sold out.');
      errorBanner.hidden = false;
      void Assistant.speak('buyer.place_bid.listing_unavailable');
      return;
    }

    bidCard.hidden = false;
    document.getElementById('bid-veg-img').src = currentListing.vegetable?.image || '/farmer/assets/vegetables/tomato.svg';
    document.getElementById('bid-veg-name').textContent = vegName(currentListing.vegetable) || currentListing.vegetableId;
    document.getElementById('bid-farmer-info').textContent =
      `${t('buyer.details_page.farmer_label', {}, 'Farmer')}: ${currentListing.farmer?.publicName || currentListing.farmerId} (${currentListing.farmerId}) · ${currentListing.location}`;
    document.getElementById('bid-grade-badge').textContent = gradeLabel(currentListing.qualityGrade);
    document.getElementById('bid-available-qty').textContent = `${currentListing.availableQuantityKg} kg`;
    document.getElementById('bid-price-range').textContent = `${formatINR(currentListing.minPricePerKg)} – ${formatINR(currentListing.maxPricePerKg)}/kg`;
    document.getElementById('bid-market-ref').textContent = market
      ? `${formatINR(market.latestPricePerKg)}/kg (${market.marketName} · Demo)`
      : '—';

    const priceInput = document.getElementById('bid-price-input');
    const qtyInput = document.getElementById('bid-qty-input');

    const midPrice = Math.round((currentListing.minPricePerKg + currentListing.maxPricePerKg) / 2);
    const initPrice = Number.isFinite(prefillPrice) && prefillPrice >= currentListing.minPricePerKg && prefillPrice <= currentListing.maxPricePerKg
      ? prefillPrice
      : midPrice;
    const initQty = Number.isFinite(prefillQty) && prefillQty > 0
      ? Math.min(prefillQty, currentListing.availableQuantityKg)
      : Math.min(40, currentListing.availableQuantityKg);

    priceInput.min = String(currentListing.minPricePerKg);
    priceInput.max = String(currentListing.maxPricePerKg);
    priceInput.value = String(initPrice);

    qtyInput.max = String(currentListing.availableQuantityKg);
    qtyInput.value = String(initQty);

    currentRequestId = newRequestId();
    updateTotalPreview();
  } catch (err) {
    errorBanner.textContent = localizedApiError(err.code);
    errorBanner.hidden = false;
    return;
  }

  const priceInput = document.getElementById('bid-price-input');
  const qtyInput = document.getElementById('bid-qty-input');

  const adjustPrice = (delta) => {
    const val = Number(priceInput.value || currentListing.minPricePerKg) + delta;
    const clamped = Math.max(currentListing.minPricePerKg, Math.min(currentListing.maxPricePerKg, val));
    priceInput.value = String(clamped);
    updateTotalPreview();
  };
  const adjustQty = (delta) => {
    const val = Number(qtyInput.value || 1) + delta;
    const clamped = Math.max(1, Math.min(currentListing.availableQuantityKg, val));
    qtyInput.value = String(clamped);
    updateTotalPreview();
  };

  document.getElementById('price-minus-btn').addEventListener('click', () => adjustPrice(-1));
  document.getElementById('price-plus-btn').addEventListener('click', () => adjustPrice(1));
  document.getElementById('qty-minus-btn').addEventListener('click', () => adjustQty(-5));
  document.getElementById('qty-plus-btn').addEventListener('click', () => adjustQty(5));
  priceInput.addEventListener('input', updateTotalPreview);
  qtyInput.addEventListener('input', updateTotalPreview);

  const modal = document.getElementById('bid-review-modal');
  let pendingBid = null;

  document.getElementById('place-bid-form').addEventListener('submit', (event) => {
    event.preventDefault();
    errorBanner.hidden = true;
    successBanner.hidden = true;
    const validated = validateBidInputs();
    if (!validated) return;

    pendingBid = validated;
    const estTotal = Number((validated.qty * validated.price).toFixed(2));
    document.getElementById('rev-bid-veg').textContent = vegName(currentListing.vegetable) || currentListing.vegetableId;
    document.getElementById('rev-bid-qty').textContent = `${validated.qty} kg`;
    document.getElementById('rev-bid-price').textContent = `${formatINR(validated.price)}/kg`;
    document.getElementById('rev-bid-total').textContent = formatINR(estTotal);
    const reserveNote = document.getElementById('rev-bid-reserve-note');
    if (reserveNote) {
      reserveNote.textContent = t(
        'wallet.reserve_confirm_note',
        { amount: formatINR(estTotal) },
        `${formatINR(estTotal)} will be reserved from your demo wallet until the farmer accepts or rejects this bid.`,
      );
    }
    modal.hidden = false;
    void Assistant.speak('buyer.place_bid.review_voice');
  });

  document.getElementById('cancel-review-bid-btn').addEventListener('click', () => {
    modal.hidden = true;
  });

  const confirmBtn = document.getElementById('confirm-submit-bid-btn');
  confirmBtn.addEventListener('click', async () => {
    if (!pendingBid || !currentListing) return;
    confirmBtn.disabled = true;
    errorBanner.hidden = true;
    try {
      await BuyerApi.submitBid({
        listingId: currentListing.listingId,
        requestedQuantityKg: pendingBid.qty,
        offerPricePerKg: pendingBid.price,
        clientRequestId: currentRequestId,
      });
      modal.hidden = true;
      currentRequestId = newRequestId();
      void refreshBuyerNotificationBadge();
      successBanner.textContent = t('buyer.place_bid.success_msg', {}, 'Bid submitted successfully and sent to the farmer.');
      successBanner.hidden = false;
      await Assistant.speak('buyer.place_bid.submitted_voice');
      setTimeout(() => {
        location.href = '/buyer/pages/my-bids.html';
      }, 900);
    } catch (err) {
      modal.hidden = true;
      if (err.code === 'insufficient_wallet_balance' && err.details) {
        errorBanner.textContent = t(
          'wallet.insufficient_bid_shortage',
          {
            required: formatINR(err.details.requiredRupees),
            available: formatINR(err.details.availableRupees),
            shortage: formatINR(err.details.shortageRupees),
          },
          `Insufficient wallet balance. Need ${formatINR(err.details.requiredRupees)}, available ${formatINR(err.details.availableRupees)} (short by ${formatINR(err.details.shortageRupees)}).`,
        );
      } else {
        errorBanner.textContent = localizedApiError(err.code);
      }
      errorBanner.hidden = false;
      void Assistant.speak('wallet.insufficient_balance');
    } finally {
      confirmBtn.disabled = false;
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && currentListing) {
      void Promise.all([
        BuyerApi.getListingDetails(currentListing.listingId).catch(() => null),
        WalletApi.getSummary('buyer').catch(() => null),
      ]).then(([d, w]) => {
        if (d?.listing) currentListing = d.listing;
        if (w?.wallet) currentWallet = w.wallet;
        updateTotalPreview();
      });
    }
  });
}

void initPlaceBid();
