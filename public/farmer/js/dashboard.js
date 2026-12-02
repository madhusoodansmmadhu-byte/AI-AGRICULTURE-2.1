import { Assistant } from '/ai-assistant/assistant.js';
import { currentLanguage } from '/ai-assistant/voice/language-manager.js';
import { FarmerApi, formatINR, localizedApiError, t, vegName } from './farmer-api.js';
import { initFarmerPortalShell } from './portal-shell.js';

async function loadDashboard() {
  const farmer = await initFarmerPortalShell({ activeNav: 'home' });
  if (!farmer) return;

  let summary;
  try {
    summary = await FarmerApi.dashboard();
  } catch (error) {
    const notice = document.getElementById('dashboard-error');
    notice.textContent = localizedApiError(error.code);
    notice.hidden = false;
    return;
  }

  const f = summary.farmer || farmer;
  document.getElementById('welcome-heading').textContent = t('farmer.dashboard.welcome_name', { name: f.fullName }, `Welcome, ${f.fullName}`);
  document.getElementById('farmer-id').textContent = f.farmerId;
  document.getElementById('farmer-location').textContent = `${f.village}, ${f.taluk}, ${f.district}, ${f.state}`;
  document.getElementById('farmer-verify-badge').textContent = f.simulatedCameraVerified
    ? t('farmer.dashboard.verified_camera', {}, 'Demo Camera Verified')
    : t('farmer.dashboard.verified_otp', {}, 'Demo OTP Verified');

  document.getElementById('stat-active-listings').textContent = String(summary.stats?.activeListingsCount ?? 0);
  document.getElementById('stat-pending-bids').textContent = String(summary.stats?.pendingBidsCount ?? 0);
  document.getElementById('stat-total-sales').textContent = formatINR(summary.stats?.totalAcceptedSalesValue ?? 0);
  const availBal = summary.wallet?.availableRupees ?? 0;
  const statWalletEl = document.getElementById('stat-wallet-balance');
  if (statWalletEl) statWalletEl.textContent = formatINR(availBal);
  const tileWalletEl = document.getElementById('tile-farmer-wallet-balance');
  if (tileWalletEl) tileWalletEl.textContent = formatINR(availBal);

  const earnings = summary.walletStats?.settledEarningsRupees;
  if (earnings != null) document.getElementById('stat-earnings').textContent = formatINR(earnings);
  // The dashboard summary contains sale value. Transaction history supplies the count.
  void FarmerApi.listTransactions().then(({ transactions }) => {
    document.getElementById('stat-completed-sales').textContent = String(transactions.filter(tx => tx.status === 'completed').length);
  }).catch(error => {
    const notice = document.getElementById('dashboard-error');
    notice.textContent = localizedApiError(error.code);
    notice.hidden = false;
  });

  const weather = summary.weather;
  if (weather) {
    const lang = currentLanguage();
    document.getElementById('weather-temp').textContent = `${weather.temperatureC}°C`;
    document.getElementById('weather-condition').textContent =
      weather.conditionLabel?.[lang] || weather.conditionLabel?.en || '—';
    document.getElementById('weather-humidity').textContent = `${weather.humidityPct}%`;
    document.getElementById('weather-rain').textContent = `${weather.rainProbabilityPct}%`;
    document.getElementById('weather-location').textContent = `${weather.location} · ${weather.source}`;
  }

  const list = document.getElementById('market-preview-list');
  if (list) {
    list.replaceChildren();
    const items = summary.marketOverview?.items || [];
    for (const item of items) {
      const row = document.createElement('a');
      row.className = 'market-preview-row';
      row.href = `/farmer/pages/market-prices.html?veg=${encodeURIComponent(item.vegetable.vegetableId)}`;

      const left = document.createElement('div');
      left.className = 'market-veg-info';
      const img = document.createElement('img');
      img.src = item.vegetable.image;
      img.alt = '';
      img.className = 'veg-thumb-sm';
      const nameSpan = document.createElement('strong');
      nameSpan.textContent = vegName(item.vegetable);
      left.append(img, nameSpan);

      const right = document.createElement('div');
      right.className = 'market-quote';
      const priceEl = document.createElement('strong');
      priceEl.textContent = `${formatINR(item.latestPricePerKg)}/kg `;
      const changeEl = document.createElement('span');
      const pct = Number(item.weeklyChangePct || 0);
      changeEl.className = pct >= 0 ? 'trend-up' : 'trend-down';
      changeEl.textContent = `${pct >= 0 ? '+' : ''}${pct}%`;
      right.append(priceEl, changeEl);

      row.append(left, right);
      list.append(row);
    }
  }
}

document.getElementById('dashboard-assistant-btn')?.addEventListener('click', () => {
  if (typeof Assistant.openConversation === 'function') {
    Assistant.openConversation();
    return;
  }
  const panel = document.querySelector('[data-assistant]');
  panel?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  panel?.querySelector('button')?.focus();
  void Assistant.speak('guidance.farmer_dashboard');
});

void loadDashboard();
