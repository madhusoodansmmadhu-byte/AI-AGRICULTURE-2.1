import { sourceLabel, forecastLabel } from '/design-system/js/market-labels.js';
import { createMarketChart } from '/design-system/js/market-chart.js';
import { Assistant } from '/ai-assistant/assistant.js';
import { BuyerApi, formatINR, t, vegName } from './buyer-api.js';
import { initBuyerPortalShell } from './portal-shell.js';

let currentAnalysis = null;
let currentMode = 'trend';

function formatChange(el, pct) {
  if (pct === null || pct === undefined || !Number.isFinite(Number(pct))) {
    el.textContent = t('buyer.market.unavailable', {}, 'N/A');
    el.className = 'stat-value trend-flat';
    return;
  }
  const num = Number(pct);
  const arrow = num > 0 ? '▲ ' : num < 0 ? '▼ ' : '• ';
  el.textContent = `${arrow}${num >= 0 ? '+' : ''}${num}%`;
  el.className = `stat-value ${num > 0 ? 'trend-up' : num < 0 ? 'trend-down' : 'trend-flat'}`;
}

function renderPeriodStats(analysis, mode) {
  let stats = analysis.periodStats?.week;
  if (mode === 'day') stats = analysis.periodStats?.day;
  else if (mode === 'monthly') stats = analysis.periodStats?.month;

  if (mode === 'forecast' && analysis.forecast) {
    document.getElementById('period-min').textContent = `${formatINR(analysis.forecast.estimatedMinPrice)}/kg`;
    document.getElementById('period-avg').textContent = `${formatINR(analysis.forecast.estimatedMidPrice)}/kg`;
    document.getElementById('period-max').textContent = `${formatINR(analysis.forecast.estimatedMaxPrice)}/kg`;
    return;
  }

  document.getElementById('period-min').textContent = stats?.min != null ? `${formatINR(stats.min)}/kg` : '—';
  document.getElementById('period-avg').textContent = stats?.avg != null ? `${formatINR(stats.avg)}/kg` : '—';
  document.getElementById('period-max').textContent = stats?.max != null ? `${formatINR(stats.max)}/kg` : '—';
}

const renderChart = createMarketChart(vegName, 'buyer.market.no_data');

function renderAnalysis(analysis, { announce = false } = {}) {
  currentAnalysis = analysis;
  document.getElementById('market-veg-img').src = analysis.vegetable.image;
  document.getElementById('market-name').textContent = `${analysis.marketName} (${analysis.district})`;
  document.getElementById('market-date').textContent = analysis.latestDate || '—';
  document.getElementById('market-source').textContent = sourceLabel(analysis.source);

  const staleBox = document.getElementById('stale-dataset-note');
  const staleText = document.getElementById('stale-dataset-text');
  if (analysis.dataFreshness?.isStaleComparedToToday && staleBox && staleText) {
    staleText.textContent = t(
      'buyer.market.stale_notice',
      { date: analysis.latestDate },
      `Historical demo dataset anchored to ${analysis.latestDate}. Next-week estimates reflect the week following that recorded period.`,
    );
    staleBox.hidden = false;
  } else if (staleBox) {
    staleBox.hidden = true;
  }

  document.getElementById('metric-latest').textContent =
    analysis.latestPricePerKg != null ? `${formatINR(analysis.latestPricePerKg)}/kg` : '—';
  document.getElementById('metric-previous').textContent =
    analysis.previousPricePerKg != null ? `${formatINR(analysis.previousPricePerKg)}/kg` : t('buyer.market.unavailable', {}, 'N/A');

  formatChange(document.getElementById('metric-daily-change'), analysis.dailyChangePct);
  formatChange(document.getElementById('metric-weekly-change'), analysis.weeklyChangePct);
  formatChange(document.getElementById('metric-monthly-change'), analysis.monthlyChangePct);

  const trendEl = document.getElementById('metric-trend-dir');
  if (analysis.trendDirection === 'increasing') {
    trendEl.textContent = `▲ ${t('buyer.market.trend_up', {}, 'Increasing')}`;
    trendEl.className = 'stat-value trend-up';
  } else if (analysis.trendDirection === 'decreasing') {
    trendEl.textContent = `▼ ${t('buyer.market.trend_down', {}, 'Decreasing')}`;
    trendEl.className = 'stat-value trend-down';
  } else {
    trendEl.textContent = `• ${t('buyer.market.trend_stable', {}, 'Stable')}`;
    trendEl.className = 'stat-value trend-flat';
  }

  if (analysis.forecast) {
    document.getElementById('forecast-mid').textContent = `${formatINR(analysis.forecast.estimatedMidPrice)}/kg`;
    document.getElementById('forecast-range').textContent =
      `${formatINR(analysis.forecast.estimatedMinPrice)} – ${formatINR(analysis.forecast.estimatedMaxPrice)}/kg`;
    document.getElementById('forecast-method').textContent = forecastLabel(analysis.forecast.methodLabel);
  }

  document.getElementById('market-browse-btn').href =
    `/buyer/pages/browse-vegetables.html?veg=${encodeURIComponent(analysis.vegetable.vegetableId)}`;

  renderPeriodStats(analysis, currentMode);
  renderChart(analysis, currentMode);
  Assistant.updatePageContext?.({
    vegetableId: analysis.vegetable.vegetableId,
    selectedPeriod: currentMode,
  });

  if (announce && analysis.latestPricePerKg != null) {
    void Assistant.speak('market.price_summary', {
      crop: analysis.vegetable.vegetableId,
      price: analysis.latestPricePerKg,
    });
  }
}

async function initMarketAnalysis() {
  const buyer = await initBuyerPortalShell({ activeNav: 'market', backHref: '/buyer/pages/dashboard.html' });
  if (!buyer) return;

  const params = new URLSearchParams(location.search);
  const initialVeg = params.get('veg') || 'tomato';
  const listingId = params.get('listingId');

  if (listingId) {
    const backBtn = document.getElementById('market-back-listing-btn');
    if (backBtn) {
      backBtn.href = `/buyer/pages/vegetable-details.html?listingId=${encodeURIComponent(listingId)}`;
      backBtn.hidden = false;
    }
  }

  const select = document.getElementById('market-veg-select');
  try {
    const { vegetables } = await BuyerApi.vegetables();
    select.replaceChildren();
    for (const veg of vegetables || []) {
      const opt = document.createElement('option');
      opt.value = veg.vegetableId;
      opt.textContent = vegName(veg);
      if (veg.vegetableId === initialVeg) opt.selected = true;
      select.append(opt);
    }
  } catch {
    return;
  }

  async function loadVeg(vegId, announce = false) {
    try {
      const analysis = await BuyerApi.marketAnalysis(vegId);
      renderAnalysis(analysis, { announce });
    } catch {}
  }

  select.addEventListener('change', () => {
    void loadVeg(select.value, true);
  });

  for (const btn of document.querySelectorAll('.tab-btn[data-mode]')) {
    btn.addEventListener('click', () => {
      currentMode = btn.dataset.mode;
      for (const b of document.querySelectorAll('.tab-btn[data-mode]')) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      }
      if (currentAnalysis) {
        renderPeriodStats(currentAnalysis, currentMode);
        renderChart(currentAnalysis, currentMode);
        Assistant.updatePageContext?.({
          vegetableId: currentAnalysis.vegetable.vegetableId,
          selectedPeriod: currentMode,
        });
        if (currentMode === 'forecast') {
          void Assistant.speak('buyer.market.forecast_voice');
        }
      }
    });
  }

  await loadVeg(select.value || 'tomato', false);
}

void initMarketAnalysis();
