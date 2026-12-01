import { Assistant } from '/ai-assistant/assistant.js';
import { FarmerApi, formatINR, t, vegName } from './farmer-api.js';
import { initFarmerPortalShell } from './portal-shell.js';

let currentAnalysis = null;
let currentMode = 'trend';

function renderChart(analysis, mode) {
  const container = document.getElementById('chart-container');
  container.replaceChildren();

  let points = [];
  let forecastPoints = [];
  if (mode === 'trend') {
    points = (analysis.series?.trend || []).map((p) => ({ label: p.date.slice(5), value: p.pricePerKg, isForecast: false }));
  } else if (mode === 'weekly') {
    points = (analysis.series?.weekly || []).map((p) => ({ label: p.label, value: p.pricePerKg, isForecast: false }));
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
    container.textContent = t('farmer.market.no_data');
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

  // Horizontal grid lines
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

  // Forecast confidence band if in forecast mode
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

  // Historical line
  if (points.length > 0) {
    const histCoords = points.map((p, i) => `${xFor(i)},${yFor(p.value)}`);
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

    const poly = document.createElementNS(ns, 'polyline');
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', '#075BB9');
    poly.setAttribute('stroke-width', '3');
    poly.setAttribute('stroke-linecap', 'round');
    poly.setAttribute('stroke-linejoin', 'round');
    poly.setAttribute('points', histCoords.join(' '));
    svg.append(poly);
  }

  // Forecast dashed line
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

  // Dots and X labels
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
  document.getElementById('market-source').textContent = analysis.source;

  document.getElementById('metric-current').textContent = `${formatINR(analysis.latestPricePerKg)}/kg`;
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
    document.getElementById('forecast-method').textContent = analysis.forecast.methodLabel;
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
