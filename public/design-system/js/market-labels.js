import { message } from '/ai-assistant/voice/language-manager.js';

// Keep the stored grade and the provenance of unfamiliar data sources unchanged.
export function gradeLabel(value) {
  const match = /^Grade ([ABC])$/.exec(value);
  return match ? message('market.grade', { grade: match[1] }).text || value : value;
}

export function sourceLabel(value) {
  return ['Synthetic Demo Dataset', 'Synthetic Demo Dataset (Illustrative Only)'].includes(value)
    ? message('market.demo_source').text || value : value;
}

export function forecastLabel(value) {
  return value === '7-day weighted moving average + 14-day linear trend (Demo estimate)'
    ? message('market.forecast_method').text || value : value;
}
