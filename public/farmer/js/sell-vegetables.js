import { Assistant } from '/ai-assistant/assistant.js';
import { FarmerApi, t, vegName } from './farmer-api.js';
import { initFarmerPortalShell } from './portal-shell.js';

let selectedVeg = null;

function selectVegetable(veg, grid) {
  selectedVeg = veg;
  for (const btn of grid.querySelectorAll('.veg-card')) {
    btn.setAttribute('aria-pressed', btn.dataset.vegId === veg.vegetableId ? 'true' : 'false');
  }
  const bar = document.getElementById('selected-veg-bar');
  document.getElementById('selected-veg-img').src = veg.image;
  document.getElementById('selected-veg-name').textContent = vegName(veg);
  document.getElementById('go-market-btn').href = `/farmer/pages/market-prices.html?veg=${encodeURIComponent(veg.vegetableId)}&from=sell`;
  document.getElementById('go-listing-btn').href = `/farmer/pages/create-listing.html?veg=${encodeURIComponent(veg.vegetableId)}`;
  bar.hidden = false;
  bar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  void Assistant.speak('recognition.result', { crop: veg.vegetableId });
}

async function initSell() {
  const farmer = await initFarmerPortalShell({ activeNav: 'sell', backHref: '/farmer/pages/dashboard.html' });
  if (!farmer) return;

  const grid = document.getElementById('vegetable-grid');
  try {
    const { vegetables } = await FarmerApi.vegetables();
    grid.replaceChildren();
    const initialId = new URLSearchParams(location.search).get('veg');

    for (const veg of vegetables) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'veg-card';
      btn.dataset.vegId = veg.vegetableId;
      btn.setAttribute('aria-pressed', 'false');

      const img = document.createElement('img');
      img.src = veg.image;
      img.alt = '';
      const name = document.createElement('span');
      name.className = 'veg-card-name';
      name.textContent = vegName(veg);
      btn.append(img, name);
      btn.addEventListener('click', () => selectVegetable(veg, grid));
      grid.append(btn);

      if (initialId && initialId === veg.vegetableId) {
        selectVegetable(veg, grid);
      }
    }
  } catch {
    grid.textContent = t('farmer.error.generic');
  }
}

void initSell();
