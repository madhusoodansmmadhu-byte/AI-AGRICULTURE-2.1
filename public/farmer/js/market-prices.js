import { sourceLabel, forecastLabel } from '/design-system/js/market-labels.js';
import { createMarketChart } from '/design-system/js/market-chart.js';
import { Assistant } from '/ai-assistant/assistant.js';
import { FarmerApi, formatINR, t, vegName } from './farmer-api.js';
import { initFarmerPortalShell } from './portal-shell.js';

let currentAnalysis = null;
let currentMode = 'trend';

const renderChart = createMarketChart(vegName, 'farmer.market.no_data');

function renderAnalysis(analysis, { announce = false } = {}) {
  currentAnalysis = analysis;
  document.getElementById('market-veg-img').src = analysis.vegetable.image;
  document.getElementById('market-name').textContent = `${analysis.marketName} (${analysis.district})`;
  document.getElementById('market-date').textContent = analysis.latestDate || '—';
  document.getElementById('market-source').textContent = sourceLabel(analysis.source);

  document.getElementById('metric-current').textContent = `${formatINR(analysis.latestPricePerKg)}/kg`;
  for (const [id, value] of [['metric-day-change', analysis.dailyChangePct], ['metric-month-change', analysis.monthlyChangePct]]) {
    const el = document.getElementById(id);
    el.textContent = value == null ? '—' : (value > 0 ? '+' : '') + value + '%';
    el.className = 'stat-value ' + (value < 0 ? 'trend-down' : value > 0 ? 'trend-up' : 'trend-flat');
  }
  const pct = Number(analysis.weeklyChangePct || 0);
  const changeEl = document.getElementById('metric-change');
  changeEl.textContent = `${pct >= 0 ? '+' : ''}${pct}%`;
  changeEl.className = `stat-value ${pct >= 0 ? 'trend-up' : 'trend-down'}`;

  document.getElementById('metric-avg7').textContent = `${formatINR(analysis.sevenDayAverage)}/kg`;
  document.getElementById('metric-min').textContent = `${formatINR(analysis.minPricePerKg)}/kg`;
  document.getElementById('metric-avg-summary').textContent = `${formatINR(analysis.sevenDayAverage)}/kg`;
  document.getElementById('metric-max').textContent = `${formatINR(analysis.maxPricePerKg)}/kg`;

  if (analysis.forecast) {
    document.getElementById('forecast-range').textContent =
      `${formatINR(analysis.forecast.estimatedMinPrice)} – ${formatINR(analysis.forecast.estimatedMaxPrice)}/kg`;
    document.getElementById('forecast-method').textContent = forecastLabel(analysis.forecast.methodLabel);
  }

  document.getElementById('continue-listing-btn').href =
    `/farmer/pages/create-listing.html?veg=${encodeURIComponent(analysis.vegetable.vegetableId)}`;

  renderChart(analysis, currentMode);
  Assistant.updatePageContext?.({
    vegetableId: analysis.vegetable.vegetableId,
    selectedPeriod: currentMode,
  });
  if (announce) {
    void Assistant.speak('market.price_summary', {
      crop: analysis.vegetable.vegetableId,
      price: analysis.latestPricePerKg,
    });
  }
}

async function loadVegetable(vegId, options = {}) {
  try {
    const analysis = await FarmerApi.marketAnalysis(vegId);
    renderAnalysis(analysis, options);
  } catch {
    document.getElementById('chart-container').textContent = t('farmer.market.no_data');
  }
}

async function initMarketPrices() {
  const farmer = await initFarmerPortalShell({ activeNav: 'market', backHref: '/farmer/pages/dashboard.html' });
  if (!farmer) return;

  const select = document.getElementById('veg-select');
  const params = new URLSearchParams(location.search);
  const requestedVeg = params.get('veg') || 'tomato';

  try {
    const { vegetables } = await FarmerApi.vegetables();
    select.replaceChildren();
    for (const veg of vegetables) {
      const opt = document.createElement('option');
      opt.value = veg.vegetableId;
      opt.textContent = vegName(veg);
      select.append(opt);
    }
    const validInitial = vegetables.some((v) => v.vegetableId === requestedVeg) ? requestedVeg : vegetables[0].vegetableId;
    select.value = validInitial;
    await loadVegetable(validInitial);
  } catch {}

  select.addEventListener('change', () => void loadVegetable(select.value, { announce: true }));

  for (const btn of document.querySelectorAll('.tab-btn[data-mode]')) {
    btn.addEventListener('click', () => {
      currentMode = btn.dataset.mode;
      for (const b of document.querySelectorAll('.tab-btn[data-mode]')) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      }
      if (currentAnalysis) {
        renderChart(currentAnalysis, currentMode);
        Assistant.updatePageContext?.({
          vegetableId: currentAnalysis.vegetable.vegetableId,
          selectedPeriod: currentMode,
        });
      }
    });
  }
}

void initMarketPrices();
