import { message } from '/ai-assistant/voice/language-manager.js';

function drawChart(container, analysis, mode, vegName, emptyKey) {
  container.replaceChildren();

  let points = [];
  let forecastPoints = [];
  if (mode === 'day') {
    points = (analysis.series?.day || []).map((p) => ({ label: p.date.slice(5), value: p.pricePerKg, isForecast: false }));
  } else if (mode === 'trend') {
    points = (analysis.series?.trend || []).map((p) => ({ label: p.date.slice(5), value: p.pricePerKg, isForecast: false }));
  } else if (mode === 'weekly') {
    points = (analysis.series?.weekly || []).map(p => ({ label: p.label, value: p.pricePerKg }));
  } else if (mode === 'monthly') {
    points = (analysis.series?.monthly || []).map(p => ({
      label: p.date.slice(5),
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
    container.textContent = message(emptyKey).text;
    return;
  }

  const width = Math.max(220, container.clientWidth);
  const height = 220;
  const pad = { top: 22, right: 30, bottom: 38, left: 48 };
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
  const period = document.querySelector('.tab-btn[data-mode="' + mode + '"]')?.textContent || '';
  svg.setAttribute('aria-label', vegName(analysis.vegetable) + ' · ' + period);

  for (let step = 0; step <= 4; step++) {
    const val = yMin + (ySpan * step) / 4;
    const y = yFor(val);
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', String(pad.left));
    line.setAttribute('x2', String(width - pad.right));
    line.setAttribute('y1', String(y));
    line.setAttribute('y2', String(y));
    line.setAttribute('stroke', 'var(--border)');
    line.setAttribute('stroke-width', '1');
    svg.append(line);

    const lbl = document.createElementNS(ns, 'text');
    lbl.setAttribute('x', String(pad.left - 8));
    lbl.setAttribute('y', String(y + 4));
    lbl.setAttribute('text-anchor', 'end');
    lbl.setAttribute('font-size', '12');
    lbl.setAttribute('fill', 'var(--muted)');
    lbl.textContent = `₹${Math.round(val)}`;
    svg.append(lbl);
  }

  if (mode === 'forecast' && forecastPoints.length > 0) {
    const startIdx = points.length;
    const upper = forecastPoints.map((p, k) => `${xFor(startIdx + k)},${yFor(p.high)}`);
    const lower = [...forecastPoints].reverse().map((p, k) => `${xFor(startIdx + (forecastPoints.length - 1 - k))},${yFor(p.low)}`);
    const band = document.createElementNS(ns, 'polygon');
    band.setAttribute('points', [...upper, ...lower].join(' '));
    band.setAttribute('fill', 'var(--color-accent)');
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
      area.setAttribute('fill', 'var(--primary)');
      area.setAttribute('fill-opacity', '0.1');
      svg.append(area);
    }

    const poly = document.createElementNS(ns, 'polyline');
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', 'var(--primary)');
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
    fPoly.setAttribute('stroke', 'var(--color-accent-ink)');
    fPoly.setAttribute('stroke-width', '3');
    fPoly.setAttribute('stroke-dasharray', '6 5');
    fPoly.setAttribute('points', [...bridgeStart, ...fCoords].join(' '));
    svg.append(fPoly);
  }

  const labelStride = Math.max(1, Math.ceil((combined.length - 1) * 50 / plotW));
  combined.forEach((p, idx) => {
    const cx = xFor(idx);
    const cy = yFor(p.value);
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', String(cx));
    dot.setAttribute('cy', String(cy));
    dot.setAttribute('r', p.isForecast ? '4.5' : '4');
    dot.setAttribute('fill', p.isForecast ? 'var(--color-accent-ink)' : 'var(--primary)');
    dot.setAttribute('stroke', 'var(--white)');
    dot.setAttribute('stroke-width', '1.5');
    svg.append(dot);

    const last = combined.length - 1;
    if (p.label && (idx === last || (idx % labelStride === 0 && idx <= last - labelStride))) {
      const xLbl = document.createElementNS(ns, 'text');
      xLbl.setAttribute('x', String(cx));
      xLbl.setAttribute('y', String(height - 12));
      xLbl.setAttribute('text-anchor', 'middle');
      xLbl.setAttribute('font-size', '12');
      xLbl.setAttribute('fill', 'var(--muted)');
      xLbl.textContent = p.label;
      svg.append(xLbl);
    }
  });

  container.append(svg);
}

export function createMarketChart(vegName, emptyKey) {
  const container = document.getElementById('chart-container');
  let selected;
  let width;
  const observer = new ResizeObserver(() => {
    if (selected && width !== container.clientWidth) render(selected.analysis, selected.mode);
  });
  observer.observe(container);
  function render(analysis, mode) {
    selected = { analysis, mode };
    width = container.clientWidth;
    drawChart(container, analysis, mode, vegName, emptyKey);
  }
  return render;
}
