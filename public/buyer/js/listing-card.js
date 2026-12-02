import { gradeLabel } from '/design-system/js/market-labels.js';
import { formatINR, t, vegName } from './buyer-api.js';

// Both views receive the same public listing projection from the marketplace.
export function listingCard(item) {
  const card = document.createElement('article');
  card.className = 'produce-card';
  const art = document.createElement('div');
  art.className = 'produce-art';
  if (item.vegetable?.image) {
    const image = document.createElement('img');
    image.src = item.vegetable.image;
    image.alt = '';
    image.loading = 'lazy';
    art.append(image);
  }
  const grade = document.createElement('span');
  grade.className = 'badge badge-demo';
  grade.textContent = gradeLabel(item.qualityGrade);
  art.append(grade);

  const heading = document.createElement('div');
  const title = document.createElement('h3');
  title.className = 'panel-title';
  title.textContent = vegName(item.vegetable) || item.vegetableId;
  const farmer = document.createElement('p');
  farmer.className = 'supporting';
  farmer.textContent = t('buyer.browse.by_farmer', { name: item.farmer?.publicName || item.farmerId }) + ' (' + item.farmerId + ')';
  heading.append(title, farmer);

  const details = document.createElement('dl');
  details.className = 'record-meta-grid';
  const fields = [
    ['buyer.browse.available_qty', item.availableQuantityKg + ' kg'],
    ['buyer.browse.expected_price', formatINR(item.minPricePerKg) + ' – ' + formatINR(item.maxPricePerKg) + '/kg'],
    ['buyer.browse.location_label', item.location],
  ];
  for (const [key, value] of fields) {
    const group = document.createElement('div');
    group.className = 'meta-item';
    const name = document.createElement('dt');
    name.className = 'meta-label';
    name.textContent = t(key);
    const data = document.createElement('dd');
    data.className = 'meta-val';
    data.textContent = value;
    group.append(name, data);
    details.append(group);
  }

  const actions = document.createElement('div');
  actions.className = 'record-actions';
  const query = '?listingId=' + encodeURIComponent(item.listingId);
  for (const [page, key, style] of [
    ['vegetable-details', 'buyer.browse.view_details', 'button-outline'],
    ['place-bid', 'buyer.browse.place_bid', 'button-primary'],
  ]) {
    const link = document.createElement('a');
    link.href = '/buyer/pages/' + page + '.html' + query;
    link.className = 'button ' + style;
    link.textContent = t(key);
    actions.append(link);
  }
  card.append(art, heading, details, actions);
  return card;
}
