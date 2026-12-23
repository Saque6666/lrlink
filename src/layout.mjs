// LRLink v3 shared layout — server-composed multi-page app shell.
// Every module is its own route + its own view file (public/pages/*.html)
// + its own script (public/js/*.js). This file only owns the chrome that
// real logistics platforms share across modules: grouped sidebar
// (Overview / Operations / Finance / System, after Locus/FarEye/LogiNext/
// Fleetx/project44 control-tower patterns), top bar, breadcrumbs,
// mobile bottom nav, banners, dialog and toast.
export const VERSION = '3.1.0';

export const MODULES = [
  { group: 'Overview', items: [
    { key: 'dashboard', href: '/dashboard', icon: '🏠', label: 'Dashboard' },
  ] },
  { group: 'Operations', items: [
    { key: 'consignments', href: '/consignments', icon: '📦', label: 'Consignments' },
    { key: 'new', href: '/consignments/new', icon: '➕', label: 'New consignment' },
    { key: 'tracking', href: '/tracking', icon: '🚚', label: 'Tracking' },
    { key: 'pod', href: '/pod', icon: '✍️', label: 'Proof of delivery' },
    { key: 'driver', href: '/driver', icon: '🧑‍✈️', label: 'Driver links' },
  ] },
  { group: 'Finance', items: [
    { key: 'payments', href: '/payments', icon: '💸', label: 'Payments / Receivables' },
    { key: 'customers', href: '/customers', icon: '👥', label: 'Customers' },
    { key: 'reports', href: '/reports', icon: '📊', label: 'Reports / Analytics' },
  ] },
  { group: 'System', items: [
    { key: 'settings', href: '/settings', icon: '⚙️', label: 'Settings' },
    { key: 'help', href: '/help', icon: '❓', label: 'Help' },
  ] },
];

const BOTTOM = [
  ['dashboard', '/dashboard', '🏠', 'Home'],
  ['consignments', '/consignments', '📦', 'Loads'],
  ['new', '/consignments/new', '➕', 'Create'],
  ['tracking', '/tracking', '🚚', 'Tracking'],
  ['pod', '/pod', '✍️', 'POD'],
  ['payments', '/payments', '💸', 'Payments'],
  ['reports', '/reports', '📊', 'Reports'],
  ['settings', '/settings', '⚙️', 'More'],
];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function head({ title, description }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)} · LRLink</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#0b1f3a">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icons/favicon-32.png">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="LRLink">
<link rel="stylesheet" href="/styles.css">
</head>`;
}

const banners = `
<div class="banner off" id="offlineBanner">📴 You're offline. LRLink still works — updates are saved on this device and sync automatically when you reconnect.</div>
<div class="banner queue" id="queueBanner"></div>`;

const dialogAndToast = `
<dialog id="dlg"><h3 id="dlgTitle"></h3>
  <form id="dlgForm" method="dialog"><div id="dlgFields" style="display:flex;flex-direction:column;gap:10px"></div>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button class="btn" id="dlgSubmit" type="submit">Save</button>
    <button class="btn ghost" type="button" id="dlgCancel">Cancel</button>
  </div></form></dialog>
<div class="toast" id="toast" role="status"></div>`;

function sidebar(active) {
  return `<nav class="side" aria-label="Main modules">
  <a class="side-brand" href="/dashboard"><img src="/icons/icon-192.png" alt="" width="34" height="34"><span>LRLink<small>POD-to-payment</small></span></a>
${MODULES.map((g) => `  <div class="side-group">${g.group}</div>\n` +
    g.items.map((i) => `  <a href="${i.href}" data-nav="${i.key}"${i.key === active ? ' class="active" aria-current="page"' : ''}>${i.icon} ${i.label}</a>`).join('\n')).join('\n')}
  <div class="side-foot">LRLink v${VERSION}<br><a href="/">About LRLink</a> · <a href="/help">Help</a></div>
</nav>`;
}

function bottomNav(active) {
  return `<nav class="bottomnav" aria-label="Mobile modules">
${BOTTOM.map(([key, href, icon, label]) =>
  `  <a href="${href}" data-nav="${key}"${key === active ? ' class="active" aria-current="page"' : ''}>${icon}<br>${label}</a>`).join('\n')}
</nav>`;
}

function crumbs(list) {
  if (!list?.length) return '';
  return `<nav class="crumbs" aria-label="Breadcrumb">${list.map((c, i) =>
    i === list.length - 1 || !c.href
      ? `<span aria-current="page" id="crumbCurrent">${esc(c.label)}</span>`
      : `<a href="${esc(c.href)}">${esc(c.label)}</a><span class="crumb-sep">›</span>`).join('')}</nav>`;
}

// App module page: sidebar + top bar + breadcrumbs + bottom nav.
export function renderAppPage({ title, description, active, breadcrumb, body, script }) {
  return `${head({ title, description })}
<body data-module="${esc(active)}">
<div class="shell">
${sidebar(active)}
<div class="shell-main">
<header class="top">
  <a class="top-brand" href="/dashboard"><img src="/icons/icon-192.png" alt="" width="34" height="34"><span>LRLink</span></a>
  ${crumbs(breadcrumb)}
  <div class="spacer"></div>
  <form class="top-search" action="/consignments" method="get" role="search">
    <input type="search" name="q" placeholder="Search LR, customer, route…" aria-label="Search consignments">
  </form>
  <button class="btn ghost" id="installBtn" style="display:none" type="button">Install app</button>
  <a class="btn" href="/consignments/new">+ New consignment</a>
</header>
${banners}
<main>
<div id="loadError"></div>
${body}
</main>
<footer class="app-foot">LRLink v${VERSION} · Consignment · Proof of delivery · Payment · Driver links show milestones only, never live GPS.</footer>
</div>
</div>
${bottomNav(active)}
${dialogAndToast}
<script src="/js/shared.js" defer></script>
${script ? `<script src="/js/${esc(script)}" defer></script>` : ''}
</body>
</html>`;
}

// Public landing page: marketing chrome, links into the app modules.
export function renderSitePage({ title, description, body, script }) {
  return `${head({ title, description })}
<body data-module="landing">
<header class="top site-top">
  <a class="top-brand" href="/"><img src="/icons/icon-192.png" alt="" width="38" height="38"><span>LRLink<small>Consignment · Proof of delivery · Payment</small></span></a>
  <div class="spacer"></div>
  <nav class="site-nav" aria-label="Site">
    <a href="/dashboard">Dashboard</a><a href="/consignments">Consignments</a>
    <a href="/tracking">Tracking</a><a href="/payments">Payments</a>
    <a href="/reports">Reports</a><a href="/help">Help</a>
  </nav>
  <button class="btn ghost" id="installBtn" style="display:none" type="button">Install app</button>
  <a class="btn" href="/dashboard">Open LRLink</a>
</header>
${banners}
<main class="site-main">
<div id="loadError"></div>
${body}
</main>
<footer class="app-foot site-foot">LRLink v${VERSION} · For freight operators, shippers and dispatch desks anywhere · Driver links show milestones only, never live GPS · <a href="/help">Help</a> · <a href="/settings">Settings</a></footer>
${dialogAndToast}
<script src="/js/shared.js" defer></script>
${script ? `<script src="/js/${esc(script)}" defer></script>` : ''}
</body>
</html>`;
}
