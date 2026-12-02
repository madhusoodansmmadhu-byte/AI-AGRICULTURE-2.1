import { icon as svgIcon, containTab } from '/design-system/js/components.js';
import { Assistant } from '/ai-assistant/assistant.js';
import { translatePage, useLanguage } from '/ai-assistant/voice/language-manager.js';
import { BuyerAuthApi } from './auth-api.js';
import { BuyerApi, t } from './buyer-api.js';

const SIDEBAR_ITEMS = [
  { id: 'home', href: '/buyer/pages/dashboard.html', icon: 'home', labelKey: 'buyer.nav.dashboard' },
  { id: 'browse', href: '/buyer/pages/browse-vegetables.html', icon: 'cart', labelKey: 'buyer.services.browse_title' },
  { id: 'market', href: '/buyer/pages/market-analysis.html', icon: 'chart', labelKey: 'buyer.services.market_title' },
  { id: 'bids', href: '/buyer/pages/my-bids.html', icon: 'gavel', labelKey: 'buyer.services.bids_title' },
  { id: 'history', href: '/buyer/pages/purchase-history.html', icon: 'history', labelKey: 'buyer.services.history_title' },
  { id: 'requirements', href: '/buyer/pages/my-requirements.html', icon: 'clipboard', labelKey: 'buyer.services.requirements_title' },
  { id: 'wallet', href: '/buyer/pages/wallet.html', icon: 'wallet', labelKey: 'wallet.nav_title' },
  { id: 'profile', href: '/buyer/pages/profile.html', icon: 'user', labelKey: 'buyer.services.profile_title' },
  { id: 'notifications', href: '/buyer/pages/notifications.html', icon: 'bell', labelKey: 'buyer.nav.notifications' },
];

const BOTTOM_ITEMS = [
  { id: 'home', href: '/buyer/pages/dashboard.html', icon: 'home', labelKey: 'buyer.nav.home' },
  { id: 'browse', href: '/buyer/pages/browse-vegetables.html', icon: 'cart', labelKey: 'buyer.nav.browse' },
  { id: 'bids', href: '/buyer/pages/my-bids.html', icon: 'gavel', labelKey: 'buyer.nav.bids' },
  { id: 'wallet', href: '/buyer/pages/wallet.html', icon: 'wallet', labelKey: 'nav.wallet_short' },
  { id: 'profile', href: '/buyer/pages/profile.html', icon: 'user', labelKey: 'buyer.nav.profile' },
];

export async function performBuyerLogout() {
  try {
    Assistant.clearConversation?.();
  } catch {}
  try {
    await Assistant.speak('buyer.logout_done');
  } catch {}
  try {
    await BuyerAuthApi.logout();
  } catch {}
  location.replace('/buyer/');
}

export async function initBuyerPortalShell({ activeNav = 'home', backHref = null } = {}) {
  let buyer;
  try {
    const res = await BuyerAuthApi.me();
    buyer = res?.buyer;
  } catch {
    location.replace('/buyer/');
    return null;
  }
  if (!buyer) {
    location.replace('/buyer/');
    return null;
  }

  if (buyer.preferredLanguage) {
    await useLanguage(buyer.preferredLanguage, { remember: true, namespace: 'buyer' });
  } else {
    await useLanguage('en', { remember: false, namespace: 'buyer' });
  }

  const sidebar = document.getElementById('buyer-sidebar');
  const backdrop = document.getElementById('drawer-backdrop');
  const topbar = document.getElementById('buyer-topbar');
  const bottomNav = document.getElementById('buyer-bottom-nav');

  function closeDrawer() {
    if (!sidebar?.classList.contains('is-open')) return;
    sidebar.classList.remove('is-open');
    const trigger = topbar?.querySelector('.topbar-menu-btn');
    trigger?.setAttribute('aria-expanded', 'false');
    if (trigger?.offsetWidth) trigger.focus();
    if (backdrop) backdrop.hidden = true;
  }

  function openDrawer() {
    sidebar?.classList.add('is-open');
    topbar?.querySelector('.topbar-menu-btn')?.setAttribute('aria-expanded', 'true');
    sidebar?.querySelector('.drawer-close')?.focus();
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
    bSub.dataset.i18n = 'buyer.dashboard.portal_subtitle';
    bSub.textContent = 'Buyer Portal';
    brandText.append(bTitle, bSub);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'drawer-close';
    close.dataset.i18nLabel = 'ai.close';
    close.append(svgIcon('close'));
    close.addEventListener('click', closeDrawer);
    brand.append(logo, brandText, close);

    const nav = document.createElement('nav');
    nav.className = 'sidebar-nav';
    nav.setAttribute('aria-label', t('buyer.services.title', {}, 'Buyer Services'));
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

    const assistantBtn = document.createElement('button');
    assistantBtn.type = 'button';
    assistantBtn.className = 'sidebar-link';
    assistantBtn.append(svgIcon('assistant-wave'));
    const assistantSpan = document.createElement('span');
    assistantSpan.dataset.i18n = 'buyer.nav.assistant';
    assistantSpan.textContent = t('buyer.nav.assistant', {}, 'AI Assistant');
    assistantBtn.append(assistantSpan);
    assistantBtn.addEventListener('click', () => {
      closeDrawer();
      if (typeof Assistant.openConversation === 'function') {
        Assistant.openConversation();
        return;
      }
      const panel = document.querySelector('[data-assistant]');
      panel?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      panel?.querySelector('button')?.focus();
    });
    nav.append(assistantBtn);

    const footer = document.createElement('div');
    footer.className = 'sidebar-footer';

    const portalLink = document.createElement('a');
    portalLink.className = 'sidebar-link';
    portalLink.href = '/common/pages/portal-selection.html';
    portalLink.append(svgIcon('globe'));
    const portalSpan = document.createElement('span');
    portalSpan.dataset.i18n = 'buyer.nav.portal_selection';
    portalSpan.textContent = t('buyer.nav.portal_selection', {}, 'Portal Selection');
    portalLink.append(portalSpan);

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
    logoutSpan.dataset.i18n = 'buyer.dashboard.logout';
    logoutSpan.textContent = t('buyer.dashboard.logout', {}, 'Logout');
    logoutBtn.append(logoutSpan);
    logoutBtn.addEventListener('click', () => void performBuyerLogout());

    footer.append(portalLink, langLink, logoutBtn);
    sidebar.append(brand, nav, footer);
  }

  sidebar?.addEventListener('keydown', event => {
    if (!sidebar.classList.contains('is-open')) return;
    if (event.key === 'Escape') closeDrawer();
    else containTab(event, sidebar);
  });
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
      backBtn.setAttribute('aria-label', t('buyer.common.back_dashboard', {}, 'Back'));
      backBtn.append(svgIcon('back'));
      left.append(backBtn);
    }

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'topbar-icon-btn topbar-menu-btn';
    menuBtn.setAttribute('aria-label', t('buyer.nav.menu', {}, 'Menu'));
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-controls', sidebar.id);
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
    sub.dataset.i18n = 'buyer.dashboard.portal_subtitle';
    sub.textContent = 'Buyer Portal';
    titles.append(h, sub);
    titleGroup.append(leaf, titles);
    left.append(titleGroup);

    const right = document.createElement('div');
    right.className = 'topbar-right';

    const bell = document.createElement('a');
    bell.className = 'topbar-icon-btn';
    bell.href = '/buyer/pages/notifications.html';
    bell.setAttribute('aria-label', t('buyer.nav.notifications', {}, 'Notifications'));
    bell.append(svgIcon('bell'));
    const badge = document.createElement('span');
    badge.className = 'notif-badge';
    badge.id = 'topbar-notif-badge';
    badge.hidden = true;
    bell.append(badge);

    const prof = document.createElement('a');
    prof.className = 'topbar-icon-btn';
    prof.href = '/buyer/pages/profile.html';
    prof.setAttribute('aria-label', t('buyer.nav.profile', {}, 'Profile'));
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
  void refreshBuyerNotificationBadge();

  return buyer;
}

export async function refreshBuyerNotificationBadge() {
  const badge = document.getElementById('topbar-notif-badge');
  if (!badge) return;
  try {
    const { unreadCount } = await BuyerApi.listNotifications();
    if (unreadCount > 0) {
      badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  } catch {}
}
