import { Assistant } from '/ai-assistant/assistant.js';
import { translatePage, useLanguage } from '/ai-assistant/voice/language-manager.js';
import { AuthApi } from './auth-api.js';
import { FarmerApi, t } from './farmer-api.js';

const SIDEBAR_ITEMS = [
  { id: 'home', href: '/farmer/pages/dashboard.html', icon: 'home', labelKey: 'farmer.nav.home' },
  { id: 'sell', href: '/farmer/pages/sell-vegetables.html', icon: 'plus-circle', labelKey: 'farmer.services.sell_title' },
  { id: 'listings', href: '/farmer/pages/my-listings.html', icon: 'box', labelKey: 'farmer.nav.listings' },
  { id: 'bids', href: '/farmer/pages/received-bids.html', icon: 'gavel', labelKey: 'farmer.services.bids_title' },
  { id: 'requirements', href: '/farmer/pages/buyer-requirements.html', icon: 'users', labelKey: 'farmer.nav.requirements' },
  { id: 'market', href: '/farmer/pages/market-prices.html', icon: 'chart', labelKey: 'farmer.nav.market' },
  { id: 'history', href: '/farmer/pages/transactions.html', icon: 'history', labelKey: 'farmer.services.history_title' },
  { id: 'wallet', href: '/farmer/pages/wallet.html', icon: 'wallet', labelKey: 'wallet.nav_title' },
  { id: 'notifications', href: '/farmer/pages/notifications.html', icon: 'bell', labelKey: 'farmer.nav.notifications' },
  { id: 'profile', href: '/farmer/pages/profile.html', icon: 'user', labelKey: 'farmer.services.profile_title' },
];

const BOTTOM_ITEMS = [
  { id: 'home', href: '/farmer/pages/dashboard.html', icon: 'home', labelKey: 'farmer.nav.home' },
  { id: 'sell', href: '/farmer/pages/sell-vegetables.html', icon: 'plus-circle', labelKey: 'farmer.nav.sell' },
  { id: 'bids', href: '/farmer/pages/received-bids.html', icon: 'gavel', labelKey: 'farmer.nav.bids' },
  { id: 'history', href: '/farmer/pages/transactions.html', icon: 'history', labelKey: 'farmer.nav.history' },
  { id: 'profile', href: '/farmer/pages/profile.html', icon: 'user', labelKey: 'farmer.nav.profile' },
];

function svgIcon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', `/design-system/assets/icons/symbols.svg#${name}`);
  svg.append(use);
  return svg;
}

export async function performLogout() {
  try {
    Assistant.clearConversation?.();
  } catch {}
  try {
    await Assistant.speak('farmer.logout_done');
  } catch {}
  try {
    await AuthApi.logout();
  } catch {}
  location.replace('/farmer/');
}

export async function initFarmerPortalShell({ activeNav = 'home', backHref = null } = {}) {
  let farmer;
  try {
    const res = await AuthApi.me();
    farmer = res?.farmer;
  } catch {
    location.replace('/farmer/');
    return null;
  }
  if (!farmer) {
    location.replace('/farmer/');
    return null;
  }

  if (farmer.preferredLanguage) {
    await useLanguage(farmer.preferredLanguage, { remember: true, namespace: 'farmer' });
  } else {
    await useLanguage('en', { remember: false, namespace: 'farmer' });
  }

  const sidebar = document.getElementById('farmer-sidebar');
  const backdrop = document.getElementById('drawer-backdrop');
  const topbar = document.getElementById('farmer-topbar');
  const bottomNav = document.getElementById('farmer-bottom-nav');

  function closeDrawer() {
    sidebar?.classList.remove('is-open');
    if (backdrop) backdrop.hidden = true;
  }

  function openDrawer() {
    sidebar?.classList.add('is-open');
    if (backdrop) backdrop.hidden = false;
  }

  if (sidebar) {
    sidebar.replaceChildren();
    const brand = document.createElement('div');
    brand.className = 'sidebar-brand';
    const logo = document.createElement('img');
    logo.src = '/design-system/assets/logo/leaf.svg';
    logo.alt = '';
    const brandText = document.createElement('div');
    const bTitle = document.createElement('div');
    bTitle.className = 'sidebar-brand-title';
    bTitle.dataset.i18n = 'app.name';
    bTitle.textContent = 'AI Agriculture';
    const bSub = document.createElement('div');
    bSub.className = 'sidebar-brand-sub';
    bSub.dataset.i18n = 'farmer.dashboard.portal_subtitle';
    bSub.textContent = 'Farmer Portal';
    brandText.append(bTitle, bSub);
    brand.append(logo, brandText);

    const nav = document.createElement('nav');
    nav.className = 'sidebar-nav';
    nav.setAttribute('aria-label', t('farmer.services.title', {}, 'Farmer Services'));
    for (const item of SIDEBAR_ITEMS) {
      const a = document.createElement('a');
      a.className = 'sidebar-link';
      a.href = item.href;
      if (item.id === activeNav) a.setAttribute('aria-current', 'page');
      a.append(svgIcon(item.icon));
      const span = document.createElement('span');
      span.dataset.i18n = item.labelKey;
      span.textContent = t(item.labelKey);
      a.append(span);
      a.addEventListener('click', closeDrawer);
      nav.append(a);
    }

    const footer = document.createElement('div');
    footer.className = 'sidebar-footer';

    const langLink = document.createElement('a');
    langLink.className = 'sidebar-link';
    langLink.href = '/?change=1';
    langLink.append(svgIcon('globe'));
    const langSpan = document.createElement('span');
    langSpan.dataset.i18n = 'nav.language';
    langSpan.textContent = t('nav.language', {}, 'Change language');
    langLink.append(langSpan);

    const logoutBtn = document.createElement('button');
    logoutBtn.type = 'button';
    logoutBtn.className = 'sidebar-link';
    logoutBtn.append(svgIcon('logout'));
    const logoutSpan = document.createElement('span');
    logoutSpan.dataset.i18n = 'farmer.dashboard.logout';
    logoutSpan.textContent = t('farmer.dashboard.logout', {}, 'Logout');
    logoutBtn.append(logoutSpan);
    logoutBtn.addEventListener('click', () => void performLogout());

    footer.append(langLink, logoutBtn);
    sidebar.append(brand, nav, footer);
  }

  backdrop?.addEventListener('click', closeDrawer);
  const desktopMedia = window.matchMedia?.('(min-width: 1024px)');
  desktopMedia?.addEventListener('change', (event) => {
    if (event.matches) closeDrawer();
  });

  if (topbar) {
    topbar.replaceChildren();
    const left = document.createElement('div');
    left.className = 'topbar-left';

    if (backHref) {
      const backBtn = document.createElement('a');
      backBtn.className = 'topbar-icon-btn';
      backBtn.href = backHref;
      backBtn.setAttribute('aria-label', t('farmer.common.back_dashboard', {}, 'Back'));
      backBtn.append(svgIcon('back'));
      left.append(backBtn);
    }

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'topbar-icon-btn topbar-menu-btn';
    menuBtn.setAttribute('aria-label', t('farmer.nav.menu', {}, 'Menu'));
    menuBtn.append(svgIcon('menu'));
    menuBtn.addEventListener('click', openDrawer);
    left.append(menuBtn);

    const titleGroup = document.createElement('div');
    titleGroup.className = 'topbar-title-group';
    const leaf = document.createElement('img');
    leaf.src = '/design-system/assets/logo/leaf.svg';
    leaf.className = 'topbar-leaf';
    leaf.alt = '';
    const titles = document.createElement('div');
    const h = document.createElement('div');
    h.className = 'topbar-heading';
    h.dataset.i18n = 'app.name';
    h.textContent = 'AI Agriculture';
    const sub = document.createElement('div');
    sub.className = 'topbar-sub';
    sub.dataset.i18n = 'farmer.dashboard.portal_subtitle';
    sub.textContent = 'Farmer Portal';
    titles.append(h, sub);
    titleGroup.append(leaf, titles);
    left.append(titleGroup);

    const right = document.createElement('div');
    right.className = 'topbar-right';

    const bell = document.createElement('a');
    bell.className = 'topbar-icon-btn';
    bell.href = '/farmer/pages/notifications.html';
    bell.setAttribute('aria-label', t('farmer.nav.notifications', {}, 'Notifications'));
    bell.append(svgIcon('bell'));
    const badge = document.createElement('span');
    badge.className = 'notif-badge';
    badge.id = 'topbar-notif-badge';
    badge.hidden = true;
    bell.append(badge);

    const prof = document.createElement('a');
    prof.className = 'topbar-icon-btn';
    prof.href = '/farmer/pages/profile.html';
    prof.setAttribute('aria-label', t('farmer.nav.profile', {}, 'Profile'));
    prof.append(svgIcon('user'));

    right.append(bell, prof);
    topbar.append(left, right);
  }

  if (bottomNav) {
    bottomNav.replaceChildren();
    for (const item of BOTTOM_ITEMS) {
      const a = document.createElement('a');
      a.className = 'bottom-nav-link';
      a.href = item.href;
      if (item.id === activeNav) a.setAttribute('aria-current', 'page');
      a.append(svgIcon(item.icon));
      const span = document.createElement('span');
      span.dataset.i18n = item.labelKey;
      span.textContent = t(item.labelKey);
      a.append(span);
      bottomNav.append(a);
    }
  }

  translatePage();
  const titleKey = document.body.dataset.titleKey;
  if (titleKey) {
    const pageTitle = t(titleKey);
    const appTitle = t('app.name', {}, 'AI Agriculture');
    if (pageTitle && appTitle) document.title = `${pageTitle} | ${appTitle}`;
  }
  Assistant.init();
  Assistant.refresh();

  // Refresh unread notification badge asynchronously
  void refreshNotificationBadge();

  return farmer;
}

export async function refreshNotificationBadge() {
  const badge = document.getElementById('topbar-notif-badge');
  if (!badge) return;
  try {
    const data = await FarmerApi.listNotifications();
    const count = Number(data?.unreadCount || 0);
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.hidden = count <= 0;
  } catch {}
}
