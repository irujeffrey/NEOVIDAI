(function () {
  'use strict';

  const PAGE_ROUTES = Object.freeze({
    studio: { path: '/studio', eyebrow: 'Creator studio', title: 'Make something people will watch.' },
    'jingle-studio': { path: '/jingle-studio', eyebrow: 'Jingle Studio', title: 'Create audio-led videos for your brand.' },
    projects: { path: '/projects', eyebrow: 'Your workspace', title: 'All your creative work in one place.' },
    publishing: { path: '/publishing', eyebrow: 'Publishing', title: 'Prepare your video for every platform.' },
    'video-series-studio': { path: '/video-series-studio', eyebrow: 'Video Series Studio', title: 'Turn one long narration into a video series.' },
    settings: { path: '/settings', eyebrow: 'Workspace settings', title: 'Manage your NEOVIDAI workspace.' }
  });

  function resolvePageRoute(pathname, hash) {
    const path = (pathname || '/').replace(/\/+$/, '') || '/';
    const match = Object.keys(PAGE_ROUTES).find((key) => PAGE_ROUTES[key].path === path);
    if (match) return match;
    if (path === '/' && hash) {
      const legacy = {
        '#studio': 'studio',
        '#jingle-studio': 'jingle-studio',
        '#projects': 'projects',
        '#publishing': 'publishing',
        '#video-series-studio': 'video-series-studio',
        '#settings': 'settings'
      };
      if (legacy[hash]) return legacy[hash];
    }
    return 'studio';
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PAGE_ROUTES, resolvePageRoute };
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const pageViews = Array.from(document.querySelectorAll('[data-page-view]'));
  const navLinks = Array.from(document.querySelectorAll('.primary-nav .nav-item, .sidebar-bottom .nav-item'));
  const pageEyebrow = document.getElementById('pageEyebrow');
  const pageTitle = document.getElementById('pageTitle');
  const main = document.querySelector('.main-content');

  function renderPage(routeKey) {
    const route = PAGE_ROUTES[routeKey] || PAGE_ROUTES.studio;
    pageViews.forEach((view) => {
      view.classList.toggle('is-active-page', view.dataset.pageView === routeKey);
    });
    navLinks.forEach((link) => {
      const isActive = link.getAttribute('href') === route.path;
      link.classList.toggle('active', isActive);
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (pageEyebrow) pageEyebrow.textContent = route.eyebrow;
    if (pageTitle) pageTitle.textContent = route.title;
    document.title = route.eyebrow + ' | NEOVIDAI';
    if (main) main.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function navigate(routeKey, replace) {
    const route = PAGE_ROUTES[routeKey] || PAGE_ROUTES.studio;
    if (replace) window.history.replaceState({ page: routeKey }, '', route.path);
    else if (window.location.pathname !== route.path) window.history.pushState({ page: routeKey }, '', route.path);
    renderPage(routeKey);
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a.nav-item, a.brand, a.skip-link');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url = new URL(link.href, window.location.origin);
    const routeKey = resolvePageRoute(url.pathname, url.hash);
    if (!PAGE_ROUTES[routeKey]) return;
    event.preventDefault();
    navigate(routeKey, false);
  });

  window.addEventListener('popstate', () => {
    navigate(resolvePageRoute(window.location.pathname, window.location.hash), true);
  });

  window.neovidaiNavigate = function (routeKey) {
    if (!PAGE_ROUTES[routeKey]) return false;
    navigate(routeKey, false);
    return true;
  };

  const initialRoute = resolvePageRoute(window.location.pathname, window.location.hash);
  const initialPath = PAGE_ROUTES[initialRoute].path;
  if (window.location.pathname !== initialPath) window.history.replaceState({ page: initialRoute }, '', initialPath);
  renderPage(initialRoute);
})();
