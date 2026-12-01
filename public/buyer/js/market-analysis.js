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

function renderChart(analysis, mode) {
  const container = document.getElementById('chart-container');
  container.replaceChildren();

  let points = [];
  let forecastPoints = [];
  if (mode === 'day') {
    points = (analysis.series?.day || []).map((p) => ({ label: p.date.slice(5), value: p.pricePerKg, isForecast: false }));
  } else if (mode === 'trend') {
    points = (analysis.series?.trend || []).map((p) => ({ label: p.date.slice(5), value: p.pricePerKg, isForecast: false }));
  } else if (mode === 'monthly') {
    points = (analysis.series?.monthly || []).map((p, idx, arr) => ({
      label: idx === 0 || idx === arr.length - 1 || idx % 6 === 0 ? p.date.slice(5) : '',
      value: p.pricePerKg,
      isForecast: false,
    }));
  } else if (mode === 'forecast') {
    points = (analysis.series?.trend || []).slice(-5).map((p) => ({ label: p.date.slice(5), value: p.pricePerKg, isForecast: false }));
    forecastPoints = (analysis.forecast?.dailyPoints || []).map((p) => ({
      label: p.date.slice(5),
      value: p.estimatedPricePerKg,
      low: p.lowPricePerKg,
      high: p.highPricePerKg,
      isForecast: true,
    }));
  }

  const combined = [...points, ...forecastPoints];
  if (combined.length === 0) {
    container.textContent = t('buyer.market.no_data', {}, 'No historical data available.');
    return;
  }

  const width = 620;
  const height = 240;
  const pad = { top: 22, right: 20, bottom: 38, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allValues = combined.flatMap((p) => (p.isForecast ? [p.low, p.high, p.value] : [p.value]));
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const margin = Math.max(2, (rawMax - rawMin) * 0.18);
  const yMin = Math.max(0, Math.floor(rawMin - margin));
  const yMax = Math.ceil(rawMax + margin);
  const ySpan = Math.max(1, yMax - yMin);

  const xFor = (i) => pad.left + (combined.length === 1 ? plotW / 2 : (i / (combined.length - 1)) * plotW);
  const yFor = (val) => pad.top + plotH - ((val - yMin) / ySpan) * plotH;

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('class', 'chart-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${vegName(analysis.vegetable)} ${mode}`);

  for (let step = 0; step <= 4; step++) {
    const val = yMin + (ySpan * step) / 4;
    const y = yFor(val);
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', String(pad.left));
    line.setAttribute('x2', String(width - pad.right));
    line.setAttribute('y1', String(y));
    line.setAttribute('y2', String(y));
    line.setAttribute('stroke', '#D5E5F3');
    line.setAttribute('stroke-width', '1');
    svg.append(line);

    const lbl = document.createElementNS(ns, 'text');
    lbl.setAttribute('x', String(pad.left - 8));
    lbl.setAttribute('y', String(y + 4));
    lbl.setAttribute('text-anchor', 'end');
    lbl.setAttribute('font-size', '11');
    lbl.setAttribute('fill', '#64748B');
    lbl.textContent = `₹${Math.round(val)}`;
    svg.append(lbl);
  }

  if (mode === 'forecast' && forecastPoints.length > 0) {
    const startIdx = points.length;
    const upper = forecastPoints.map((p, k) => `${xFor(startIdx + k)},${yFor(p.high)}`);
    const lower = [...forecastPoints].reverse().map((p, k) => `${xFor(startIdx + (forecastPoints.length - 1 - k))},${yFor(p.low)}`);
    const band = document.createElementNS(ns, 'polygon');
    band.setAttribute('points', [...upper, ...lower].join(' '));
    band.setAttribute('fill', '#52A923');
    band.setAttribute('fill-opacity', '0.16');
    svg.append(band);
  }

  if (points.length > 0) {
    const histCoords = points.map((p, i) => `${xFor(i)},${yFor(p.value)}`);
    if (points.length >= 2) {
      const areaCoords = [
        `${xFor(0)},${pad.top + plotH}`,
        ...histCoords,
        `${xFor(points.length - 1)},${pad.top + plotH}`,
      ];
      const area = document.createElementNS(ns, 'polygon');
      area.setAttribute('points', areaCoords.join(' '));
      area.setAttribute('fill', '#075BB9');
      area.setAttribute('fill-opacity', '0.1');
      svg.append(area);
    }

    const poly = document.createElementNS(ns, 'polyline');
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', '#075BB9');
    poly.setAttribute('stroke-width', '3');
    poly.setAttribute('stroke-linecap', 'round');
    poly.setAttribute('stroke-linejoin', 'round');
    poly.setAttribute('points', histCoords.join(' '));
    svg.append(poly);
  }

  if (forecastPoints.length > 0) {
    const bridgeStart = points.length > 0 ? [`${xFor(points.length - 1)},${yFor(points[points.length - 1].value)}`] : [];
    const fCoords = forecastPoints.map((p, k) => `${xFor(points.length + k)},${yFor(p.value)}`);
    const fPoly = document.createElementNS(ns, 'polyline');
    fPoly.setAttribute('fill', 'none');
    fPoly.setAttribute('stroke', '#16803C');
    fPoly.setAttribute('stroke-width', '3');
    fPoly.setAttribute('stroke-dasharray', '6 5');
    fPoly.setAttribute('points', [...bridgeStart, ...fCoords].join(' '));
    svg.append(fPoly);
  }

  combined.forEach((p, idx) => {
    const cx = xFor(idx);
    const cy = yFor(p.value);
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', String(cx));
    dot.setAttribute('cy', String(cy));
    dot.setAttribute('r', p.isForecast ? '4.5' : '4');
    dot.setAttribute('fill', p.isForecast ? '#16803C' : '#075BB9');
    dot.setAttribute('stroke', '#FFFFFF');
    dot.setAttribute('stroke-width', '1.5');
    svg.append(dot);

    if (p.label) {
      const xLbl = document.createElementNS(ns, 'text');
      xLbl.setAttribute('x', String(cx));
      xLbl.setAttribute('y', String(height - 12));
      xLbl.setAttribute('text-anchor', 'middle');
      xLbl.setAttribute('font-size', '10.5');
      xLbl.setAttribute('fill', '#64748B');
      xLbl.textContent = p.label;
      svg.append(xLbl);
    }
  });

  container.append(svg);
}

function renderAnalysis(analysis, { announce = false } = {}) {
  currentAnalysis = analysis;
  document.getElementById('market-veg-img').src = analysis.vegetable.image;
  document.getElementById('market-name').textContent = `${analysis.marketName} (${analysis.district})`;
  document.getElementById('market-date').textContent = analysis.latestDate || '—';
  document.getElementById('market-source').textContent = `${analysis.source} · DEMO`;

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
    document.getElementById('forecast-method').textContent = analysis.forecast.methodLabel;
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
