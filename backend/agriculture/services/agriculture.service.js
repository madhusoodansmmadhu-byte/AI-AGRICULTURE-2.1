import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createAppError } from '../../shared/services/json-store.service.js';

const defaultVegetablesPath = fileURLToPath(new URL('../../../data/agriculture/vegetables.json', import.meta.url));
const defaultMarketPricesPath = fileURLToPath(new URL('../../../data/agriculture/market-prices.json', import.meta.url));
const defaultWeatherPath = fileURLToPath(new URL('../../../data/agriculture/weather.json', import.meta.url));

function round2(value) {
  return Number(Number(value).toFixed(2));
}

function round1(value) {
  return Number(Number(value).toFixed(1));
}

function addDays(isoDate, offset) {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

/**
 * Deterministic lightweight statistical forecast using a 7-day weighted moving average
 * combined with an ordinary-least-squares linear trend over the last 14 observations.
 * Clearly labeled as an illustrative demo estimate, never a guaranteed market price.
 */
export function computeDeterministicForecast(records) {
  if (!Array.isArray(records) || records.length < 2) {
    return null;
  }
  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
  const last14 = sorted.slice(-14);
  const last7 = sorted.slice(-7);

  // Weighted moving average over last 7 days (linearly increasing weights 1..N)
  let weightSum = 0;
  let weightedTotal = 0;
  last7.forEach((rec, idx) => {
    const w = idx + 1;
    weightedTotal += rec.pricePerKg * w;
    weightSum += w;
  });
  const wma7 = weightedTotal / weightSum;

  // Linear regression slope over last 14 days
  const n = last14.length;
  const meanX = (n - 1) / 2;
  const meanY = last14.reduce((acc, r) => acc + r.pricePerKg, 0) / n;
  let num = 0;
  let den = 0;
  last14.forEach((rec, i) => {
    num += (i - meanX) * (rec.pricePerKg - meanY);
    den += (i - meanX) ** 2;
  });
  const rawSlope = den > 0 ? num / den : 0;
  // Dampen slope to avoid unrealistic spikes on volatile demo curves
  const slope = Math.max(-1.5, Math.min(1.5, rawSlope * 0.5));

  // Residual standard deviation over last 7 days for confidence band
  const diffs = last7.map((r) => r.pricePerKg - wma7);
  const variance = diffs.reduce((acc, d) => acc + d * d, 0) / last7.length;
  const stdDev = Math.max(1.0, Math.sqrt(variance));

  const latest = sorted[sorted.length - 1];
  const dailyPoints = [];
  for (let day = 1; day <= 7; day++) {
    const projected = Math.max(5, round1(wma7 + slope * day));
    dailyPoints.push({
      date: addDays(latest.date, day),
      estimatedPricePerKg: projected,
      lowPricePerKg: Math.max(4, round1(projected - stdDev)),
      highPricePerKg: round1(projected + stdDev),
      isForecast: true,
    });
  }

  const mid = round1(dailyPoints.reduce((acc, p) => acc + p.estimatedPricePerKg, 0) / dailyPoints.length);
  const minEst = Math.min(...dailyPoints.map((p) => p.lowPricePerKg));
  const maxEst = Math.max(...dailyPoints.map((p) => p.highPricePerKg));

  return {
    method: 'deterministic_weighted_moving_average_linear_trend',
    methodLabel: '7-day weighted moving average + 14-day linear trend (Demo estimate)',
    estimatedMidPrice: mid,
    estimatedMinPrice: round1(minEst),
    estimatedMaxPrice: round1(maxEst),
    dailyPoints,
    disclaimer: 'Illustrative demo forecast only, not a guaranteed market price.',
    demo: true,
  };
}

export class AgricultureService {
  constructor({
    vegetablesPath = defaultVegetablesPath,
    marketPricesPath = defaultMarketPricesPath,
    weatherPath = defaultWeatherPath,
  } = {}) {
    this.vegetablesPath = vegetablesPath;
    this.marketPricesPath = marketPricesPath;
    this.weatherPath = weatherPath;
  }

  async readJson(filePath, code) {
    let raw;
    try {
      raw = await readFile(filePath, 'utf8');
    } catch {
      throw createAppError(500, `${code}_unreadable`, `Unable to load ${code} dataset.`);
    }
    try {
      return JSON.parse(raw);
    } catch {
      throw createAppError(500, `${code}_corrupted`, `Dataset ${code} is corrupted.`);
    }
  }

  async getVegetables() {
    const list = await this.readJson(this.vegetablesPath, 'vegetables');
    if (!Array.isArray(list)) {
      throw createAppError(500, 'vegetables_corrupted', 'Vegetables catalog must be an array.');
    }
    return list.filter((item) => item && item.active !== false);
  }

  async getVegetableById(vegetableId) {
    const vegetables = await this.getVegetables();
    return vegetables.find((v) => v.vegetableId === vegetableId) ?? null;
  }

  async getWeather() {
    const weather = await this.readJson(this.weatherPath, 'weather');
    return { ...weather, demo: true };
  }

  async getAllMarketPrices() {
    const [vegetables, records] = await Promise.all([
      this.getVegetables(),
      this.readJson(this.marketPricesPath, 'market_prices'),
    ]);
    if (!Array.isArray(records)) {
      throw createAppError(500, 'market_prices_corrupted', 'Market prices dataset must be an array.');
    }

    const summaries = vegetables.map((veg) => {
      const vegRecords = records
        .filter((r) => r.vegetableId === veg.vegetableId)
        .map((r) => this.#normalizePriceRecord(r))
        .sort((a, b) => a.date.localeCompare(b.date));

      return this.#buildSummary(veg, vegRecords, false);
    });

    return {
      marketName: summaries[0]?.marketName || 'Shivamogga APMC',
      district: summaries[0]?.district || 'Shivamogga',
      source: 'Synthetic Demo Dataset (Illustrative Only)',
      demo: true,
      vegetables: summaries,
    };
  }

  async getVegetableMarketAnalysis(vegetableId) {
    const veg = await this.getVegetableById(vegetableId);
    if (!veg) {
      throw createAppError(404, 'vegetable_not_found', 'Supported vegetable was not found.');
    }
    const records = await this.readJson(this.marketPricesPath, 'market_prices');
    if (!Array.isArray(records)) {
      throw createAppError(500, 'market_prices_corrupted', 'Market prices dataset must be an array.');
    }
    const vegRecords = records
      .filter((r) => r.vegetableId === vegetableId)
      .map((r) => this.#normalizePriceRecord(r))
      .sort((a, b) => a.date.localeCompare(b.date));

    if (vegRecords.length === 0) {
      throw createAppError(404, 'market_data_unavailable', 'No historical market records found for this vegetable.');
    }

    return this.#buildSummary(veg, vegRecords, true);
  }

  #normalizePriceRecord(record) {
    const price = Number(record.pricePerKg ?? record.price ?? 0);
    return {
      vegetableId: record.vegetableId,
      marketName: record.marketName || record.market || 'Shivamogga APMC',
      district: record.district || 'Shivamogga',
      date: String(record.date),
      pricePerKg: round1(price),
      minPricePerKg: round1(record.minPricePerKg ?? price * 0.9),
      maxPricePerKg: round1(record.maxPricePerKg ?? price * 1.1),
      source: record.source || 'Synthetic Demo Dataset',
      demo: true,
    };
  }

  #buildSummary(vegetable, sortedRecords, includeSeries) {
    if (sortedRecords.length === 0) {
      return {
        vegetable,
        marketName: 'Shivamogga APMC',
        district: 'Shivamogga',
        latestDate: null,
        latestPricePerKg: null,
        previousPricePerKg: null,
        dailyChangePct: null,
        weeklyChangePct: 0,
        monthlyChangePct: null,
        trendDirection: 'stable',
        sevenDayAverage: null,
        minPricePerKg: null,
        maxPricePerKg: null,
        recordCount: 0,
        source: 'Synthetic Demo Dataset',
        demo: true,
      };
    }

    const latest = sortedRecords[sortedRecords.length - 1];
    const previous = sortedRecords.length >= 2 ? sortedRecords[sortedRecords.length - 2] : null;
    const last7 = sortedRecords.slice(-7);
    const last30 = sortedRecords.slice(-30);
    const compareIndex = Math.max(0, sortedRecords.length - 8);
    const baseline = sortedRecords[compareIndex];
    const dailyChangePct = previous && previous.pricePerKg > 0
      ? round1(((latest.pricePerKg - previous.pricePerKg) / previous.pricePerKg) * 100)
      : null;
    const weeklyChangePct = baseline.pricePerKg > 0
      ? round1(((latest.pricePerKg - baseline.pricePerKg) / baseline.pricePerKg) * 100)
      : 0;
    const monthBaseline = last30[0];
    const monthlyChangePct = last30.length >= 2 && monthBaseline?.pricePerKg > 0
      ? round1(((latest.pricePerKg - monthBaseline.pricePerKg) / monthBaseline.pricePerKg) * 100)
      : null;

    const sevenDayAverage = round1(
      last7.reduce((sum, r) => sum + r.pricePerKg, 0) / last7.length,
    );
    const minPricePerKg = round1(Math.min(...sortedRecords.map((r) => r.pricePerKg)));
    const maxPricePerKg = round1(Math.max(...sortedRecords.map((r) => r.pricePerKg)));

    const trendDelta = dailyChangePct !== null ? dailyChangePct : weeklyChangePct;
    const trendDirection = trendDelta > 0.5 ? 'increasing' : trendDelta < -0.5 ? 'decreasing' : 'stable';

    const statsFor = (slice) => {
      if (!slice.length) return { min: null, avg: null, max: null };
      const prices = slice.map((r) => r.pricePerKg);
      return {
        min: round1(Math.min(...prices)),
        avg: round1(prices.reduce((s, v) => s + v, 0) / prices.length),
        max: round1(Math.max(...prices)),
      };
    };

    const daysSinceLatest = Math.max(
      0,
      Math.floor((Date.now() - Date.parse(`${latest.date}T00:00:00.000Z`)) / (24 * 60 * 60 * 1000)),
    );

    const base = {
      vegetable,
      marketName: latest.marketName,
      district: latest.district,
      latestDate: latest.date,
      latestPricePerKg: latest.pricePerKg,
      previousPricePerKg: previous ? previous.pricePerKg : null,
      dailyChangePct,
      weeklyChangePct,
      monthlyChangePct,
      trendDirection,
      sevenDayAverage,
      minPricePerKg,
      maxPricePerKg,
      recordCount: sortedRecords.length,
      source: latest.source,
      dataFreshness: {
        latestDate: latest.date,
        isHistoricalDemo: true,
        isStaleComparedToToday: daysSinceLatest > 7,
        daysSinceLatest,
      },
      demo: true,
    };

    if (!includeSeries) {
      return base;
    }

    // Build weekly buckets (5-week rollup across the 35 days)
    const weeklyBuckets = [];
    for (let i = 0; i < sortedRecords.length; i += 7) {
      const slice = sortedRecords.slice(i, i + 7);
      const avg = round1(slice.reduce((s, r) => s + r.pricePerKg, 0) / slice.length);
      weeklyBuckets.push({
        label: `${slice[0].date.slice(5)}`,
        startDate: slice[0].date,
        endDate: slice[slice.length - 1].date,
        pricePerKg: avg,
      });
    }

    return {
      ...base,
      periodStats: {
        day: statsFor(sortedRecords.slice(-2)),
        week: statsFor(last7),
        month: statsFor(last30),
      },
      series: {
        day: sortedRecords.slice(-2).map((r) => ({ date: r.date, pricePerKg: r.pricePerKg })),
        trend: last7.map((r) => ({ date: r.date, pricePerKg: r.pricePerKg })),
        weekly: weeklyBuckets,
        monthly: last30.map((r) => ({ date: r.date, pricePerKg: r.pricePerKg })),
      },
      forecast: computeDeterministicForecast(sortedRecords),
      round2Available: round2(sevenDayAverage),
    };
  }
}
