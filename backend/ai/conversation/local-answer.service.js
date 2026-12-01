function cropDisplayName(analysis, lang, fallbackId = '') {
  if (analysis?.names?.[lang]) return analysis.names[lang];
  if (analysis?.names?.en) return analysis.names.en;
  return fallbackId || 'vegetable';
}

function localizedText(lang, templates) {
  return templates[lang] || templates.en;
}

function hasAny(text, keywords) {
  return keywords.some((kw) => text.includes(kw));
}

/**
 * Deterministic local Q&A layer to handle unambiguous numeric, status,
 * price, stock, and page-guidance questions without consuming Gemini quota.
 */
export class LocalAnswerService {
  answer(question, context, language = 'en') {
    const lang = ['kn', 'en', 'hi'].includes(language) ? language : 'en';
    const q = String(question || '').trim().toLowerCase();
    const { portal, page, data, isPublicPage } = context;

    if (!q) return null;

    // 1. Public & authentication pages always receive safe local guidance only
    if (isPublicPage) {
      return {
        answer: this.#publicGuidance(portal, page, lang),
        source: 'local-guidance',
        suggestedActions: [],
      };
    }

    const analysis = data?.selectedVegetableAnalysis;
    const crop = cropDisplayName(analysis, lang, analysis?.vegetableId || data?.selectedListing?.vegetableId);
    const w = data?.wallet;

    // 1B. Deterministic Read-Only Wallet Q&A (avoids consuming Gemini quota)
    if (w && hasAny(q, [
      'wallet', 'balance', 'available money', 'reserved', 'withdraw', 'add money', 'add demo money',
      'recharge', 'settled purchase', 'settled income', 'wallet-settled', 'receive payment',
      'additional money', 'shortage', 'insufficient', 'rejected',
      'ವ್ಯಾಲೆಟ್', 'ಬ್ಯಾಲೆನ್ಸ್', 'ಮೀಸಲಿಟ್ಟ', 'ಹಿಂಪಡೆಯಲು', 'ಹಣ ಸೇರಿಸ',
      'वॉलेट', 'बैलेंस', 'शेष राशि', 'आरक्षित', 'निकासी', 'पैसे जोड़ें',
    ])) {
      if (hasAny(q, ['additional money', 'shortage', 'insufficient', 'add money', 'add demo money', 'recharge', 'ಹಣ ಸೇರಿಸ', 'पैसे जोड़ें'])
        && portal === 'buyer' && page === 'place-bid' && data?.bidDraft?.calculatedTotalOffer != null) {
        const required = Number(data.bidDraft.calculatedTotalOffer);
        const avail = Number(w.availableBalanceRupees || 0);
        const need = Math.max(0, Number((required - avail).toFixed(2)));
        return {
          answer: need > 0
            ? localizedText(lang, {
                en: `Your bid requires ₹${required}, and your available wallet balance is ₹${avail}. You need ₹${need} more in your demo wallet. Open My Wallet to Add Demo Money, then return here to submit the bid.`,
                kn: `ನಿಮ್ಮ ಬಿಡ್‌ಗೆ ₹${required} ಅಗತ್ಯವಿದೆ ಮತ್ತು ಲಭ್ಯ ಬ್ಯಾಲೆನ್ಸ್ ₹${avail}. ನಿಮಗೆ ಇನ್ನೂ ₹${need} ಬೇಕಾಗುತ್ತದೆ. ಡೆಮೊ ಹಣ ಸೇರಿಸಲು ನನ್ನ ವ್ಯಾಲೆಟ್ ತೆರೆಯಿರಿ.`,
                hi: `आपकी बोली के लिए ₹${required} चाहिए और आपका उपलब्ध बैलेंस ₹${avail} है। आपको ₹${need} और चाहिए। डेमो पैसे जोड़ने के लिए मेरा वॉलेट खोलें।`,
              })
            : localizedText(lang, {
                en: `You have enough available balance (₹${avail}) to cover this ₹${required} bid. Remaining available balance after reservation will be ₹${Number((avail - required).toFixed(2))}.`,
                kn: `ಈ ₹${required} ಬಿಡ್‌ಗೆ ನಿಮ್ಮ ಲಭ್ಯ ಬ್ಯಾಲೆನ್ಸ್ (₹${avail}) ಸಾಕಾಗುತ್ತದೆ.`,
                hi: `इस ₹${required} की बोली के लिए आपका उपलब्ध बैलेंस (₹${avail}) पर्याप्त है।`,
              }),
          source: 'local-data',
          suggestedActions: [{ label: localizedText(lang, { en: 'Open Buyer Wallet', kn: 'ಖರೀದಿದಾರ ವ್ಯಾಲೆಟ್ ತೆರೆಯಿರಿ', hi: 'खरीदार वॉलेट खोलें' }), href: '/buyer/pages/wallet.html' }],
        };
      }

      if (hasAny(q, ['add money', 'add demo money', 'recharge', 'ಹಣ ಸೇರಿಸ', 'पैसे जोड़ें'])) {
        return {
          answer: portal === 'buyer'
            ? localizedText(lang, {
                en: `To add simulated demo funds (current available balance: ₹${w.availableBalanceRupees}), open Buyer Wallet, pick a preset or custom amount up to ₹1,00,000, and confirm. No real money or payment gateway is used.`,
                kn: `ಡೆಮೊ ಹಣ ಸೇರಿಸಲು (ಪ್ರಸ್ತುತ ಲಭ್ಯ: ₹${w.availableBalanceRupees}), ಖರೀದಿದಾರ ವ್ಯಾಲೆಟ್ ತೆರೆಯಿರಿ ಮತ್ತು ದೃಢೀಕರಿಸಿ. ನಿಜವಾದ ಹಣ ಬಳಕೆಯಾಗುವುದಿಲ್ಲ.`,
                hi: `डेमो पैसे जोड़ने के लिए (उपलब्ध: ₹${w.availableBalanceRupees}), खरीदार वॉलेट खोलें और राशि की पुष्टि करें। कोई वास्तविक भुगतान नहीं होता।`,
              })
            : localizedText(lang, {
                en: `Farmers receive settled demo earnings when accepting buyer bids, and can perform simulated withdrawals on Farmer Wallet (current balance: ₹${w.availableBalanceRupees}).`,
                kn: `ರೈತರು ಬಿಡ್ ಸ್ವೀಕರಿಸಿದಾಗ ವ್ಯಾಲೆಟ್ ಗಳಿಕೆ ಪಡೆಯುತ್ತಾರೆ (ಪ್ರಸ್ತುತ ಬ್ಯಾಲೆನ್ಸ್: ₹${w.availableBalanceRupees}).`,
                hi: `किसान बोली स्वीकार करने पर वॉलेट आय प्राप्त करते हैं (वर्तमान बैलेंस: ₹${w.availableBalanceRupees})।`,
              }),
          source: 'local-data',
          suggestedActions: [{ label: localizedText(lang, { en: 'Open My Wallet', kn: 'ನನ್ನ ವ್ಯಾಲೆಟ್ ತೆರೆಯಿರಿ', hi: 'मेरा वॉलेट खोलें' }), href: portal === 'buyer' ? '/buyer/pages/wallet.html' : '/farmer/pages/wallet.html' }],
        };
      }

      if (hasAny(q, ['withdraw', 'ಹಿಂಪಡೆಯಲು', 'ನಿಕಾಸಿ', 'निकासी'])) {
        return {
          answer: portal === 'farmer'
            ? localizedText(lang, {
                en: `You can withdraw up to your full available demo balance of ₹${w.availableBalanceRupees} (total settled earnings so far: ₹${w.settledEarningsRupees}, total withdrawn: ₹${w.totalWithdrawalsRupees}). Use the Withdraw Demo Money form on Farmer Wallet; no bank transfer occurs.`,
                kn: `ನಿಮ್ಮ ಲಭ್ಯ ಡೆಮೊ ಬ್ಯಾಲೆನ್ಸ್ ₹${w.availableBalanceRupees} ವರೆಗೆ ನೀವು ಹಿಂಪಡೆಯಬಹುದು (ಒಟ್ಟು ಗಳಿಕೆ: ₹${w.settledEarningsRupees}). ರೈತರ ವ್ಯಾಲೆಟ್ ಪುಟದಲ್ಲಿ ಹಿಂಪಡೆಯಿರಿ.`,
                hi: `आप अपने उपलब्ध डेमो बैलेंस ₹${w.availableBalanceRupees} तक निकासी कर सकते हैं (कुल आय: ₹${w.settledEarningsRupees})। किसान वॉलेट से पुष्टि करें।`,
              })
            : localizedText(lang, {
                en: 'Demo withdrawals apply only to registered farmer wallets. Buyers can add demo funds and place bids with reservation protection.',
                kn: 'ಡೆಮೊ ಹಣ ಹಿಂಪಡೆಯುವಿಕೆ ರೈತರ ವ್ಯಾಲೆಟ್‌ಗಳಿಗೆ ಮಾತ್ರ ಲಭ್ಯವಿದೆ.',
                hi: 'डेमो निकासी केवल पंजीकृत किसान वॉलेट के लिए उपलब्ध है।',
              }),
          source: 'local-data',
          suggestedActions: [{ label: localizedText(lang, { en: 'Open Farmer Wallet', kn: 'ರೈತರ ವ್ಯಾಲೆಟ್', hi: 'किसान वॉलेट' }), href: portal === 'farmer' ? '/farmer/pages/wallet.html' : '/buyer/pages/wallet.html' }],
        };
      }

      if (hasAny(q, ['reserved', 'why is my money', 'ಮೀಸಲಿಟ್ಟ', 'आरक्षित'])) {
        return {
          answer: localizedText(lang, {
            en: portal === 'buyer'
              ? `Your total demo wallet balance is ₹${w.totalBalanceRupees}, of which ₹${w.reservedBalanceRupees} is reserved for active pending bids. Reserved funds remain unavailable for new bids until the farmer accepts (debit + settlement) or rejects/closes the bid (release back to ₹${w.availableBalanceRupees} available + ₹${w.reservedBalanceRupees}).`
              : `Farmer wallet total balance is ₹${w.totalBalanceRupees} (available: ₹${w.availableBalanceRupees}). Farmers do not reserve funds.`,
            kn: portal === 'buyer'
              ? `ನಿಮ್ಮ ಒಟ್ಟು ವ್ಯಾಲೆಟ್ ಬ್ಯಾಲೆನ್ಸ್ ₹${w.totalBalanceRupees}. ಇದರಲ್ಲಿ ₹${w.reservedBalanceRupees} ಬಾಕಿ ಬಿಡ್‌ಗಳಿಗಾಗಿ ಮೀಸಲಾಗಿದೆ; ಲಭ್ಯ ಬ್ಯಾಲೆನ್ಸ್ ₹${w.availableBalanceRupees}.`
              : `ರೈತರ ವ್ಯಾಲೆಟ್ ಬ್ಯಾಲೆನ್ಸ್ ₹${w.availableBalanceRupees}.`,
            hi: portal === 'buyer'
              ? `आपका कुल वॉलेट बैलेंस ₹${w.totalBalanceRupees} है, जिसमें से ₹${w.reservedBalanceRupees} लंबित बोलियों के लिए आरक्षित है और ₹${w.availableBalanceRupees} उपलब्ध है।`
              : `किसान वॉलेट बैलेंस ₹${w.availableBalanceRupees} है।`,
          }),
          source: 'local-data',
          suggestedActions: [],
        };
      }

      if (hasAny(q, ['settled', 'income', 'receive payment', 'purchase', 'earnings'])) {
        return {
          answer: portal === 'farmer'
            ? localizedText(lang, {
                en: `Your total wallet-settled demo sale income is ₹${w.settledEarningsRupees}, total demo withdrawals are ₹${w.totalWithdrawalsRupees}, and current available balance is ₹${w.availableBalanceRupees}. Note: pre-wallet legacy transactions do not add wallet balance.`,
                kn: `ನಿಮ್ಮ ಒಟ್ಟು ವ್ಯಾಲೆಟ್-ಸೆಟಲ್ ಮಾರಾಟ ಆದಾಯ ₹${w.settledEarningsRupees}, ಹಿಂಪಡೆದ ಮೊತ್ತ ₹${w.totalWithdrawalsRupees}, ಮತ್ತು ಲಭ್ಯ ಬ್ಯಾಲೆನ್ಸ್ ₹${w.availableBalanceRupees}.`,
                hi: `आपकी कुल वॉलेट-सेटल बिक्री आय ₹${w.settledEarningsRupees}, कुल निकासी ₹${w.totalWithdrawalsRupees}, और उपलब्ध बैलेंस ₹${w.availableBalanceRupees} है।`,
              })
            : localizedText(lang, {
                en: `Your total wallet-settled demo purchases equal ₹${w.settledPurchasesRupees}. Current total balance is ₹${w.totalBalanceRupees} (available ₹${w.availableBalanceRupees}, reserved ₹${w.reservedBalanceRupees}).`,
                kn: `ನಿಮ್ಮ ಒಟ್ಟು ವ್ಯಾಲೆಟ್-ಸೆಟಲ್ ಖರೀದಿ ಮೌಲ್ಯ ₹${w.settledPurchasesRupees}. ಲಭ್ಯ ಬ್ಯಾಲೆನ್ಸ್ ₹${w.availableBalanceRupees}.`,
                hi: `आपकी कुल वॉलेट-सेटल खरीद ₹${w.settledPurchasesRupees} है। उपलब्ध बैलेंस ₹${w.availableBalanceRupees} है।`,
              }),
          source: 'local-data',
          suggestedActions: [],
        };
      }

      return {
        answer: portal === 'buyer'
          ? localizedText(lang, {
              en: `Demo Wallet (${w.walletId}): Total balance ₹${w.totalBalanceRupees}, Reserved for pending bids ₹${w.reservedBalanceRupees}, Available balance ₹${w.availableBalanceRupees}, Settled purchases ₹${w.settledPurchasesRupees}.`,
              kn: `ಡೆಮೊ ವ್ಯಾಲೆಟ್ (${w.walletId}): ಒಟ್ಟು ₹${w.totalBalanceRupees}, ಮೀಸಲು ₹${w.reservedBalanceRupees}, ಲಭ್ಯ ಬ್ಯಾಲೆನ್ಸ್ ₹${w.availableBalanceRupees}.`,
              hi: `डेमो वॉलेट (${w.walletId}): कुल ₹${w.totalBalanceRupees}, आरक्षित ₹${w.reservedBalanceRupees}, उपलब्ध बैलेंस ₹${w.availableBalanceRupees}।`,
            })
          : localizedText(lang, {
              en: `Demo Wallet (${w.walletId}): Available balance ₹${w.availableBalanceRupees}, Total settled earnings ₹${w.settledEarningsRupees}, Total demo withdrawals ₹${w.totalWithdrawalsRupees}.`,
              kn: `ಡೆಮೊ ವ್ಯಾಲೆಟ್ (${w.walletId}): ಲಭ್ಯ ಬ್ಯಾಲೆನ್ಸ್ ₹${w.availableBalanceRupees}, ಒಟ್ಟು ಗಳಿಕೆ ₹${w.settledEarningsRupees}, ಒಟ್ಟು ಹಿಂಪಡೆದದ್ದು ₹${w.totalWithdrawalsRupees}.`,
              hi: `डेमो वॉलेट (${w.walletId}): उपलब्ध बैलेंस ₹${w.availableBalanceRupees}, कुल आय ₹${w.settledEarningsRupees}, कुल निकासी ₹${w.totalWithdrawalsRupees}।`,
            }),
        source: 'local-data',
        suggestedActions: [{ label: localizedText(lang, { en: 'Open My Wallet', kn: 'ನನ್ನ ವ್ಯಾಲೆಟ್ ತೆರೆಯಿರಿ', hi: 'मेरा वॉलेट खोलें' }), href: portal === 'buyer' ? '/buyer/pages/wallet.html' : '/farmer/pages/wallet.html' }],
      };
    }

    // 2. Bid total / offer calculation on place-bid
    if (page === 'place-bid' && data?.bidDraft?.calculatedTotalOffer != null &&
      hasAny(q, ['total', 'amount', 'calculate', 'value', 'ಮೊತ್ತ', 'ಒಟ್ಟು', 'कुल', 'राशि'])) {
      const d = data.bidDraft;
      return {
        answer: localizedText(lang, {
          en: `Your current offer is ${d.quantityKg} kg at ₹${d.offerPricePerKg}/kg, which equals a total offer value of ₹${d.calculatedTotalOffer}. Farmer permitted range: ₹${data.selectedListing?.minPricePerKg}–₹${data.selectedListing?.maxPricePerKg}/kg (available stock: ${data.selectedListing?.availableQuantityKg} kg).`,
          kn: `ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಕೊಡುಗೆ ${d.quantityKg} ಕೆ.ಜಿ × ₹${d.offerPricePerKg}/ಕೆ.ಜಿ = ಒಟ್ಟು ₹${d.calculatedTotalOffer}. ರೈತರ ಅನುಮತಿಸಿದ ಬೆಲೆ ಶ್ರೇಣಿ: ₹${data.selectedListing?.minPricePerKg}–₹${data.selectedListing?.maxPricePerKg}/ಕೆ.ಜಿ (ಲಭ್ಯ ದಾಸ್ತಾನು: ${data.selectedListing?.availableQuantityKg} ಕೆ.ಜಿ).`,
          hi: `आपकी वर्तमान बोली ${d.quantityKg} किग्रा × ₹${d.offerPricePerKg}/किग्रा = कुल ₹${d.calculatedTotalOffer} है। किसान की अनुमत सीमा: ₹${data.selectedListing?.minPricePerKg}–₹${data.selectedListing?.maxPricePerKg}/किग्रा (उपलब्ध स्टॉक: ${data.selectedListing?.availableQuantityKg} किग्रा)।`,
        }),
        source: 'local-data',
        suggestedActions: [],
      };
    }

    // 3. Farmer Received Bids: highest offer comparison (unit price vs total value)
    if (portal === 'farmer' && page === 'received-bids' && data?.bidComparison &&
      hasAny(q, ['highest', 'best', 'compare', 'offer', 'bid', 'ಗರಿಷ್ಠ', 'ಅತ್ಯುತ್ತಮ', 'ಬಿಡ್', 'सबसे अधिक', 'बोली'])) {
      const { highestUnitOffer, highestTotalOffer, eligiblePendingCount } = data.bidComparison;
      if (!eligiblePendingCount || !highestUnitOffer || !highestTotalOffer) {
        return {
          answer: localizedText(lang, {
            en: 'You currently have no eligible pending buyer offers to compare.',
            kn: 'ಹೋಲಿಸಲು ಪ್ರಸ್ತುತ ಯಾವುದೇ ಅರ್ಹ ಬಾಕಿ ಬಿಡ್‌ಗಳಿಲ್ಲ.',
            hi: 'तुलना करने के लिए अभी कोई पात्र लंबित बोली नहीं है।',
          }),
          source: 'local-data',
          suggestedActions: [],
        };
      }
      return {
        answer: localizedText(lang, {
          en: `Among ${eligiblePendingCount} eligible pending offers: highest price per kg is ₹${highestUnitOffer.offerPricePerKg}/kg from ${highestUnitOffer.buyerLabel} (total ₹${highestUnitOffer.totalOfferValue}); highest total value is ₹${highestTotalOffer.totalOfferValue} from ${highestTotalOffer.buyerLabel} (₹${highestTotalOffer.offerPricePerKg}/kg). Use the Accept or Reject buttons on the page to decide.`,
          kn: `${eligiblePendingCount} ಅರ್ಹ ಬಾಕಿ ಬಿಡ್‌ಗಳಲ್ಲಿ: ಪ್ರತಿ ಕೆ.ಜಿ.ಗೆ ಗರಿಷ್ಠ ದರ ₹${highestUnitOffer.offerPricePerKg}/ಕೆ.ಜಿ (${highestUnitOffer.buyerLabel}, ಒಟ್ಟು ₹${highestUnitOffer.totalOfferValue}); ಗರಿಷ್ಠ ಒಟ್ಟು ಮೊತ್ತ ₹${highestTotalOffer.totalOfferValue} (${highestTotalOffer.buyerLabel}, ₹${highestTotalOffer.offerPricePerKg}/ಕೆ.ಜಿ). ನಿರ್ಧರಿಸಲು ಪುಟದಲ್ಲಿನ ಅಂಗೀಕರಿಸಿ ಅಥವಾ ತಿರಸ್ಕರಿಸಿ ಬಟನ್ ಬಳಸಿ.`,
          hi: `${eligiblePendingCount} पात्र लंबित बोलियों में: प्रति किग्रा सबसे अधिक दर ₹${highestUnitOffer.offerPricePerKg}/किग्रा (${highestUnitOffer.buyerLabel}, कुल ₹${highestUnitOffer.totalOfferValue}) है; सबसे अधिक कुल मूल्य ₹${highestTotalOffer.totalOfferValue} (${highestTotalOffer.buyerLabel}, ₹${highestTotalOffer.offerPricePerKg}/किग्रा) है। निर्णय लेने के लिए पृष्ठ पर स्वीकार या अस्वीकार बटन का उपयोग करें।`,
        }),
        source: 'local-data',
        suggestedActions: [],
      };
    }

    // 4. Market price / 7-day average / trend / forecast
    if (analysis && hasAny(q, ['market price', 'current price', '7-day', 'average', 'forecast', 'next week', 'increasing', 'decreasing', 'trend', 'ಮಾರುಕಟ್ಟೆ ಬೆಲೆ', 'ಸರಾಸರಿ', 'ಮುಂದಿನ ವಾರ', 'ಹೆಚ್ಚಾಗುತ್ತದೆಯೇ', 'ಪ್ರವೃತ್ತಿ', 'बाजार भाव', 'औसत', 'अगले सप्ताह', 'बढ़', 'रुझान'])) {
      const f = analysis.forecast;
      const trendWord = localizedText(lang, {
        en: analysis.trendDirection === 'increasing' ? 'an increasing' : analysis.trendDirection === 'decreasing' ? 'a decreasing' : 'a stable',
        kn: analysis.trendDirection === 'increasing' ? 'ಏರಿಕೆಯ' : analysis.trendDirection === 'decreasing' ? 'ಇಳಿಕೆಯ' : 'ಸ್ಥಿರ',
        hi: analysis.trendDirection === 'increasing' ? 'बढ़ती' : analysis.trendDirection === 'decreasing' ? 'घटती' : 'स्थिर',
      });
      return {
        answer: localizedText(lang, {
          en: `${crop} (${analysis.marketName}, recorded ${analysis.latestDate} · Demo): latest price is ₹${analysis.latestPricePerKg}/kg, 7-day average is ₹${analysis.sevenDayAverage}/kg, and the dataset shows ${trendWord} trend (${analysis.weeklyChangePct >= 0 ? '+' : ''}${analysis.weeklyChangePct}% weekly).${f ? ` Statistical next-week demo estimate is ₹${f.estimatedMinPrice}–₹${f.estimatedMaxPrice}/kg (not a guaranteed future price).` : ''}`,
          kn: `${crop} (${analysis.marketName}, ದಾಖಲೆ ದಿನಾಂಕ ${analysis.latestDate} · ಡೆಮೊ): ಇತ್ತೀಚಿನ ಬೆಲೆ ₹${analysis.latestPricePerKg}/ಕೆ.ಜಿ, 7 ದಿನಗಳ ಸರಾಸರಿ ₹${analysis.sevenDayAverage}/ಕೆ.ಜಿ ಮತ್ತು ದತ್ತಾಂಶವು ${trendWord} ಪ್ರವೃತ್ತಿಯನ್ನು ತೋರಿಸುತ್ತಿದೆ (ವಾರದ ಬದಲಾವಣೆ ${analysis.weeklyChangePct >= 0 ? '+' : ''}${analysis.weeklyChangePct}%).${f ? ` ಮುಂದಿನ ವಾರದ ಸಾಂಖ್ಯಿಕ ಡೆಮೊ ಅಂದಾಜು ₹${f.estimatedMinPrice}–₹${f.estimatedMaxPrice}/ಕೆ.ಜಿ (ಖಚಿತ ಬೆಲೆ ಅಲ್ಲ).` : ''}`,
          hi: `${crop} (${analysis.marketName}, रिकॉर्ड तिथि ${analysis.latestDate} · डेमो): नवीनतम मूल्य ₹${analysis.latestPricePerKg}/किग्रा, 7-दिन का औसत ₹${analysis.sevenDayAverage}/किग्रा है, और डेटा ${trendWord} प्रवृत्ति दिखाता है (साप्ताहिक ${analysis.weeklyChangePct >= 0 ? '+' : ''}${analysis.weeklyChangePct}%)।${f ? ` अगले सप्ताह का सांख्यिकीय डेमो अनुमान ₹${f.estimatedMinPrice}–₹${f.estimatedMaxPrice}/किग्रा है (गारंटीकृत मूल्य नहीं)।` : ''}`,
        }),
        source: 'local-data',
        suggestedActions: [],
      };
    }

    // 5. Available stock for selected listing or farmer listings
    if (hasAny(q, ['available stock', 'how much stock', 'remaining stock', 'quantity left', 'ದಾಸ್ತಾನು', 'ಉಳಿದ ಪ್ರಮಾಣ', 'कितना स्टॉक', 'शेष मात्रा'])) {
      if (data?.selectedListing) {
        return {
          answer: localizedText(lang, {
            en: `Selected listing (${data.selectedListing.listingId}) has ${data.selectedListing.availableQuantityKg} kg available (status: ${data.selectedListing.status}, price range: ₹${data.selectedListing.minPricePerKg}–₹${data.selectedListing.maxPricePerKg}/kg).`,
            kn: `ಆಯ್ಕೆಮಾಡಿದ ಪಟ್ಟಿಯಲ್ಲಿ (${data.selectedListing.listingId}) ${data.selectedListing.availableQuantityKg} ಕೆ.ಜಿ ಲಭ್ಯವಿದೆ (ಸ್ಥಿತಿ: ${data.selectedListing.status}, ಬೆಲೆ: ₹${data.selectedListing.minPricePerKg}–₹${data.selectedListing.maxPricePerKg}/ಕೆ.ಜಿ).`,
            hi: `चयनित लिस्टिंग (${data.selectedListing.listingId}) में ${data.selectedListing.availableQuantityKg} किग्रा उपलब्ध है (स्थिति: ${data.selectedListing.status}, मूल्य: ₹${data.selectedListing.minPricePerKg}–₹${data.selectedListing.maxPricePerKg}/किग्रा)।`,
          }),
          source: 'local-data',
          suggestedActions: [],
        };
      }
      if (Array.isArray(data?.listings)) {
        const totalAvail = data.listings.reduce((s, l) => s + Number(l.availableQuantityKg || 0), 0);
        return {
          answer: localizedText(lang, {
            en: `Across your ${data.listings.length} listed records, total remaining available stock is ${Number(totalAvail.toFixed(2))} kg.`,
            kn: `ನಿಮ್ಮ ${data.listings.length} ಪಟ್ಟಿಗಳಲ್ಲಿ ಒಟ್ಟು ಉಳಿದ ದಾಸ್ತಾನು ${Number(totalAvail.toFixed(2))} ಕೆ.ಜಿ ಆಗಿದೆ.`,
            hi: `आपकी ${data.listings.length} लिस्टिंग में कुल शेष उपलब्ध स्टॉक ${Number(totalAvail.toFixed(2))} किग्रा है।`,
          }),
          source: 'local-data',
          suggestedActions: [],
        };
      }
    }

    // 6. Dashboard / Bid count / Sales / Purchase totals
    if (data?.stats && hasAny(q, ['how many bids', 'pending bids', 'accepted bids', 'total sales', 'total purchase', 'active listings', 'unread', 'ಎಷ್ಟು ಬಿಡ್', 'ಒಟ್ಟು ಮಾರಾಟ', 'ಒಟ್ಟು ಖರೀದಿ', 'सक्रिय लिस्टिंग', 'कितनी बोलियाँ', 'कुल बिक्री', 'कुल खरीद'])) {
      const s = data.stats;
      if (portal === 'farmer') {
        return {
          answer: localizedText(lang, {
            en: `Farmer summary: ${s.activeListingsCount} active listings, ${s.pendingBidsCount} pending bids, ₹${s.totalAcceptedSalesValue} total accepted demo sales, and ${s.unreadNotificationsCount} unread notifications.`,
            kn: `ರೈತರ ಸಾರಾಂಶ: ${s.activeListingsCount} ಸಕ್ರಿಯ ಪಟ್ಟಿಗಳು, ${s.pendingBidsCount} ಬಾಕಿ ಬಿಡ್‌ಗಳು, ₹${s.totalAcceptedSalesValue} ಒಟ್ಟು ಅಂಗೀಕೃತ ಡೆಮೊ ಮಾರಾಟ ಮತ್ತು ${s.unreadNotificationsCount} ಓದದ ಸೂಚನೆಗಳು.`,
            hi: `किसान सारांश: ${s.activeListingsCount} सक्रिय लिस्टिंग, ${s.pendingBidsCount} लंबित बोलियाँ, ₹${s.totalAcceptedSalesValue} कुल स्वीकृत डेमो बिक्री, और ${s.unreadNotificationsCount} अपठित सूचनाएँ।`,
          }),
          source: 'local-data',
          suggestedActions: [],
        };
      }
      return {
        answer: localizedText(lang, {
          en: `Buyer summary: ${s.pendingBidsCount} pending bids, ${s.acceptedBidsCount} accepted bids, ₹${s.totalAcceptedPurchaseValue} demo purchase value, ${s.activeRequirementsCount} active requirements, and ${s.unreadNotificationsCount} unread alerts.`,
          kn: `ಖರೀದಿದಾರ ಸಾರಾಂಶ: ${s.pendingBidsCount} ಬಾಕಿ ಬಿಡ್‌ಗಳು, ${s.acceptedBidsCount} ಅಂಗೀಕೃತ ಬಿಡ್‌ಗಳು, ₹${s.totalAcceptedPurchaseValue} ಡೆಮೊ ಖರೀದಿ ಮೌಲ್ಯ, ${s.activeRequirementsCount} ಸಕ್ರಿಯ ಬೇಡಿಕೆಗಳು ಮತ್ತು ${s.unreadNotificationsCount} ಓದದ ಸೂಚನೆಗಳು.`,
          hi: `खरीदार सारांश: ${s.pendingBidsCount} लंबित बोलियाँ, ${s.acceptedBidsCount} स्वीकृत बोलियाँ, ₹${s.totalAcceptedPurchaseValue} डेमो खरीद मूल्य, ${s.activeRequirementsCount} सक्रिय आवश्यकताएँ, और ${s.unreadNotificationsCount} अपठित सूचनाएँ।`,
        }),
        source: 'local-data',
        suggestedActions: [],
      };
    }

    // 7. Page help / how does this page work
    if (hasAny(q, ['how to use', 'what can i do', 'help me on this page', 'explain this page', 'ಹೇಗೆ ಬಳಸುವುದು', 'ಈ ಪುಟ', 'कैसे उपयोग', 'इस पेज'])) {
      return {
        answer: this.#protectedPageHelp(portal, page, lang),
        source: 'local-guidance',
        suggestedActions: [],
      };
    }

    return null;
  }

  #publicGuidance(portal, page, lang) {
    if (portal === 'common') {
      return localizedText(lang, {
        en: 'Select your preferred language and choose Farmer Portal (to sell produce) or Buyer Portal (to browse and place bids). No account data is accessed here.',
        kn: 'ನಿಮ್ಮ ಆದ್ಯತೆಯ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ರೈತ ಪೋರ್ಟಲ್ (ಉತ್ಪನ್ನ ಮಾರಾಟ) ಅಥವಾ ಖರೀದಿದಾರ ಪೋರ್ಟಲ್ (ಖರೀದಿ ಮತ್ತು ಬಿಡ್) ಆಯ್ಕೆಮಾಡಿ.',
        hi: 'अपनी पसंदीदा भाषा चुनें और किसान पोर्टल (उपज बेचने के लिए) या खरीदार पोर्टल (सब्जियाँ देखने और बोली लगाने के लिए) चुनें।',
      });
    }
    if (page === 'login') {
      return localizedText(lang, {
        en: 'Use your previously registered demo credentials on this login page. Never enter real Aadhaar numbers.',
        kn: 'ಈ ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ನಿಮ್ಮ ನೋಂದಾಯಿತ ಡೆಮೊ ವಿವರಗಳನ್ನು ನಮೂದಿಸಿ. ನಿಜವಾದ ಆಧಾರ್ ಸಂಖ್ಯೆಗಳನ್ನು ನಮೂದಿಸಬೇಡಿ.',
        hi: 'इस लॉगिन पेज पर अपने पंजीकृत डेमो विवरण दर्ज करें। असली आधार नंबर कभी न डालें।',
      });
    }
    return localizedText(lang, {
      en: 'Follow the demo verification steps shown on screen. All Aadhaar and OTP steps are simulated for the local hackathon prototype.',
      kn: 'ಪರದೆಯ ಮೇಲೆ ತೋರಿಸಿರುವ ಡೆಮೊ ಪರಿಶೀಲನೆ ಹಂತಗಳನ್ನು ಅನುಸರಿಸಿ. ಎಲ್ಲಾ ಆಧಾರ್ ಮತ್ತು ಓಟಿಪಿ ಹಂತಗಳು ಸ್ಥಳೀಯ ಡೆಮೊ ಮಾತ್ರ.',
      hi: 'स्क्रीन पर दिखाए गए डेमो सत्यापन चरणों का पालन करें। सभी आधार और ओटीपी चरण केवल स्थानीय डेमो के लिए हैं।',
    });
  }

  #protectedPageHelp(portal, page, lang) {
    return localizedText(lang, {
      en: `You are on the ${portal} "${page}" page. Review the displayed live data and use the page buttons to continue manually; the assistant explains data without changing records automatically.`,
      kn: `ನೀವು ${portal} "${page}" ಪುಟದಲ್ಲಿದ್ದೀರಿ. ಪರದೆಯ ಮೇಲಿನ ದತ್ತಾಂಶವನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಮುಂದುವರಿಯಲು ಪುಟದ ಬಟನ್‌ಗಳನ್ನು ಬಳಸಿ; ಸಹಾಯಕವು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ದಾಖಲೆಗಳನ್ನು ಬದಲಾಯಿಸುವುದಿಲ್ಲ.`,
      hi: `आप ${portal} "${page}" पृष्ठ पर हैं। प्रदर्शित डेटा देखें और आगे बढ़ने के लिए पृष्ठ के बटन उपयोग करें; सहायक स्वचालित रूप से कोई रिकॉर्ड नहीं बदलता।`,
    });
  }
}
