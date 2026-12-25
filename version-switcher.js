/* Injects the top-left V1 / V2 / V3 switcher across index.html, v2.html, and v3.html */
(() => {
  if (document.getElementById('trivio-version-switcher')) return;
  const path = location.pathname.toLowerCase();
  const isFile = location.protocol === 'file:';
  const isLocalCms = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && !path.endsWith('.html');
  const current = path.includes('/v3') || path.endsWith('v3.html') ? 3
    : path.includes('/v2') || path.endsWith('v2.html') ? 2
    : 1;

  const versions = [
    { id: 1, label: '1', title: 'Версия 1', href: isLocalCms ? '/' : (isFile ? 'index.html' : './') },
    { id: 2, label: '2', title: 'Версия 2', href: isLocalCms ? '/v2' : 'v2.html' },
    { id: 3, label: '3', title: 'Версия 3', href: isLocalCms ? '/v3' : 'v3.html' },
  ];

  const nav = document.createElement('nav');
  nav.id = 'trivio-version-switcher';
  nav.className = 'trivio-ver-switch';
  nav.setAttribute('aria-label', 'Переключатель версий лендинга');

  const lbl = document.createElement('span');
  lbl.className = 'trivio-ver-label';
  lbl.textContent = 'Версия';
  nav.appendChild(lbl);

  for (const v of versions) {
    const a = document.createElement('a');
    a.className = 'trivio-ver-btn';
    a.href = v.href;
    a.textContent = v.label;
    a.title = v.title;
    a.setAttribute('aria-label', v.title);
    if (v.id === current) a.setAttribute('aria-current', 'page');
    nav.appendChild(a);
  }

  document.body.prepend(nav);
})();
