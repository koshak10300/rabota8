const routes = [
  {name: 'home', re: /^\/$/},
  {name: 'catalog', re: /^\/spaces$/},
  {name: 'detail', re: /^\/spaces\/(\d+)$/, keys: ['id']},
  {name: 'booking', re: /^\/booking\/(\d+)\/([1-4])$/, keys: ['id', 'step']},
  {name: 'confirmation', re: /^\/confirmation\/(\d+)$/, keys: ['id']},
  {name: 'history', re: /^\/my-bookings$/}
];

export function matchRoute(pathname) {
  let path = pathname || '/';
  if (path.length > 1) path = path.replace(/\/+$/, '');

  for (const r of routes) {
    const m = path.match(r.re);
    if (m) {
      const params = {};
      (r.keys || []).forEach((k, i) => params[k] = m[i + 1]);
      return {name: r.name, params};
    }
  }
  return {name: 'notFound', params: {}};
}

export function navigate(path, {replace = false} = {}) {
  if (replace) history.replaceState({}, '', path);
  else history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

let started = false;

export function startRouter(render) {
  if (started) return;
  started = true;

  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-route]');
    if (!a) return;

    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;

    const url = new URL(href, location.origin);
    if (url.origin !== location.origin) return;
    if (a.target && a.target !== '_self') return;

    e.preventDefault();
    navigate(url.pathname + url.search + url.hash);
  });

  window.addEventListener('popstate', () => render(location.pathname));
  render(location.pathname);
}