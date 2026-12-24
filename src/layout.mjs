// LRLink v4 shared layout — flagship product chrome.
// Brand: "Night Freight" — midnight navy #0b1f3a + hi-vis amber #f59e0b,
// route-link mark (origin node -> dashed route -> destination chevron),
// distinct from sister products. Every module is its own route/view/script;
// this file owns sidebar, app header (search, notifications, profile),
// public header, full footer, onboarding, dialog and toast.
export const VERSION = '4.2.0';
export const BRAND = { name: 'LRLink', tagline: 'Consignment · Proof of delivery · Payment',
  navy: '#0b1f3a', amber: '#f59e0b', owner: 'Mohammed Saque N' };

// Inline SVG icons (stroke style, currentColor) — no emoji in chrome.
const I = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  box: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  truck: '<path d="M2 6h12v11H2zM14 10h4l4 4v3h-8"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/>',
  pen: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
  link: '<path d="M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1.5 1.5"/><path d="M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7L12.5 18.5"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 15c2.4.3 4 1.8 4.5 4"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  bell: '<path d="M18 16v-5a6 6 0 10-12 0v5l-2 3h16z"/><path d="M10 21a2.2 2.2 0 004 0"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.9-3.8 4-6 8-6s7.1 2.2 8 6"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3A2.6 2.6 0 1112 12.6V14"/><path d="M12 17.5h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};
export const icon = (name, size = 19) =>
  `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name] || ''}</svg>`;

export const MODULES = [
  { group: 'Overview', items: [
    { key: 'dashboard', href: '/dashboard', icon: 'home', label: 'Dashboard' },
    { key: 'notifications', href: '/notifications', icon: 'bell', label: 'Notifications' },
  ] },
  { group: 'Operations', items: [
    { key: 'consignments', href: '/consignments', icon: 'box', label: 'Consignments' },
    { key: 'new', href: '/consignments/new', icon: 'plus', label: 'New consignment' },
    { key: 'tracking', href: '/tracking', icon: 'truck', label: 'Tracking' },
    { key: 'pod', href: '/pod', icon: 'pen', label: 'Proof of delivery' },
    { key: 'driver', href: '/driver', icon: 'link', label: 'Driver links' },
  ] },
  { group: 'Finance', items: [
    { key: 'receivables', href: '/receivables', icon: 'chart', label: 'Verified Receivables' },
    { key: 'payments', href: '/payments', icon: 'money', label: 'Payments / Receivables' },
    { key: 'customers', href: '/customers', icon: 'users', label: 'Customers' },
    { key: 'reports', href: '/reports', icon: 'chart', label: 'Reports / Analytics' },
  ] },
  { group: 'Account', items: [
    { key: 'profile', href: '/profile', icon: 'user', label: 'Profile' },
    { key: 'settings', href: '/settings', icon: 'gear', label: 'Settings' },
    { key: 'help', href: '/help', icon: 'help', label: 'Help & FAQ' },
  ] },
];

const BOTTOM = [
  ['dashboard', '/dashboard', 'home', 'Home'],
  ['consignments', '/consignments', 'box', 'Loads'],
  ['new', '/consignments/new', 'plus', 'Create'],
  ['tracking', '/tracking', 'truck', 'Tracking'],
  ['pod', '/pod', 'pen', 'POD'],
  ['payments', '/payments', 'money', 'Payments'],
  ['notifications', '/notifications', 'bell', 'Alerts'],
  ['settings', '/settings', 'gear', 'More'],
];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const logoMark = (size = 36) =>
  `<img class="logo-mark" src="/logo.svg" alt="" width="${size}" height="${size}">`;
const wordmark = (sub) =>
  `<span class="wordmark"><span class="wm-lr">LR</span>Link${sub ? `<small>${sub}</small>` : ''}</span>`;

function head({ title, description }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)} · LRLink</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#0b1f3a">
<meta property="og:title" content="${esc(title)} · LRLink">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:image" content="/icons/icon-512.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icons/favicon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="LRLink">
<link rel="stylesheet" href="/styles.css">
<script>try{var t=JSON.parse(localStorage.getItem('lrlink-settings')||'{}').theme;if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;}catch(e){}</script>
</head>`;
}

const banners = `
<div class="banner off" id="offlineBanner" role="alert">You're offline. LRLink still works — updates are saved on this device and sync automatically when you reconnect.</div>
<div class="banner queue" id="queueBanner"></div>`;

const dialogAndToast = `
<dialog id="dlg" aria-labelledby="dlgTitle"><h3 id="dlgTitle"></h3>
  <form id="dlgForm" method="dialog"><div id="dlgFields" style="display:flex;flex-direction:column;gap:10px"></div>
  <div style="display:flex;gap:8px;margin-top:14px">
    <button class="btn" id="dlgSubmit" type="submit">Save</button>
    <button class="btn ghost" type="button" id="dlgCancel">Cancel</button>
  </div></form></dialog>
<dialog id="onboardDlg" class="onboard" aria-labelledby="onboardTitle">
  <div class="onboard-brand">${logoMark(52)}<div><h3 id="onboardTitle">Welcome to LRLink</h3>
  <p class="mut">Dispatch to payment, in one workspace.</p></div></div>
  <ol class="steps">
    <li><b>Create a consignment</b> — LR number, route, customer, amount and payment terms.</li>
    <li><b>Send the driver link</b> — no app, no account. The driver taps milestones and submits proof of delivery.</li>
    <li><b>Get paid on time</b> — POD starts the payment clock; overdue and document alerts surface automatically.</li>
  </ol>
  <p class="mut">Honest note: driver links show milestones only, never live GPS. This workspace uses demo storage — see <a href="/settings">Settings</a>.</p>
  <div class="toolbar">
    <button class="btn" type="button" data-onboard="sample">Load sample data</button>
    <a class="btn ghost" href="/consignments/new" data-onboard="create">Create my first consignment</a>
    <button class="btn ghost" type="button" data-onboard="skip">Skip for now</button>
  </div>
</dialog>
<div class="toast" id="toast" role="status" aria-live="polite"></div>`;

function sidebar(active) {
  return `<nav class="side" aria-label="Main modules">
  <a class="side-brand" href="/dashboard">${logoMark(38)}${wordmark('by Mohammed Saque N')}</a>
${MODULES.map((g) => `  <div class="side-group">${g.group}</div>\n` +
    g.items.map((i) => `  <a href="${i.href}" data-nav="${i.key}"${i.key === active ? ' class="active" aria-current="page"' : ''}>${icon(i.icon)}<span>${i.label}</span>${i.key === 'notifications' ? '<span class="nav-badge" id="sideNotifBadge" hidden></span>' : ''}</a>`).join('\n')).join('\n')}
  <div class="side-foot">LRLink v${VERSION}<br>
  <a href="/about">About</a> · <a href="/contact">Contact</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a><br>
  © 2026 LRLink · Mohammed Saque N</div>
</nav>`;
}

function bottomNav(active) {
  return `<nav class="bottomnav" aria-label="Mobile modules">
${BOTTOM.map(([key, href, ic, label]) =>
  `  <a href="${href}" data-nav="${key}"${key === active ? ' class="active" aria-current="page"' : ''}>${icon(ic, 21)}<span>${label}</span></a>`).join('\n')}
</nav>`;
}

function crumbs(list) {
  if (!list?.length) return '';
  return `<nav class="crumbs" aria-label="Breadcrumb">${list.map((c, i) =>
    i === list.length - 1 || !c.href
      ? `<span aria-current="page" id="crumbCurrent">${esc(c.label)}</span>`
      : `<a href="${esc(c.href)}">${esc(c.label)}</a><span class="crumb-sep" aria-hidden="true">›</span>`).join('')}</nav>`;
}

// Notifications bell + panel and profile menu (operator pages only —
// never rendered on the driver trip page, which must stay trip-scoped).
const headerActions = `
  <div class="menu-wrap">
    <button class="icon-btn" id="bellBtn" type="button" aria-label="Notifications" aria-haspopup="true" aria-expanded="false">${icon('bell', 21)}<span class="bell-badge" id="bellBadge" hidden></span></button>
    <div class="menu-panel notif-panel" id="bellPanel" role="menu" hidden>
      <div class="panel-head"><b>Notifications</b><button class="link-btn" type="button" id="bellMarkRead">Mark all read</button></div>
      <div id="bellList"><p class="mut panel-empty">Loading alerts…</p></div>
      <a class="panel-foot" href="/notifications">View all notifications →</a>
    </div>
  </div>
  <div class="menu-wrap">
    <button class="avatar-btn" id="profileBtn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Account menu">
      <span class="avatar" id="avatarInitials">LR</span><span class="avatar-name" id="avatarName">Operator</span></button>
    <div class="menu-panel" id="profilePanel" role="menu" hidden>
      <div class="panel-head"><div><b id="profileMenuName">Operator</b><br><span class="mut" id="profileMenuSub">Local profile · no account sign-in yet</span><br><span class="mut"><b>Founder:</b> Mohammed Saque N</span></div></div>
      <a role="menuitem" href="/profile">${icon('user', 17)} Profile</a>
      <a role="menuitem" href="/notifications">${icon('bell', 17)} Notifications</a>
      <a role="menuitem" href="/settings">${icon('gear', 17)} Settings</a>
      <a role="menuitem" href="/help">${icon('help', 17)} Help &amp; FAQ</a>
      <a role="menuitem" href="/about">About LRLink</a>
    </div>
  </div>`;

export function siteFooter() {
  return `<footer class="site-footer">
  <div class="foot-grid">
    <div class="foot-brand">
      <a class="foot-logo" href="/">${logoMark(40)}${wordmark('POD-to-payment')}</a>
      <p>Consignments, driver milestone links, proof of delivery and receivables — for freight operators, shippers and dispatch desks anywhere.</p>
      <p><b>Founded by Mohammed Saque N</b></p>
      <p class="mut">Driver links show milestones only, never live GPS.</p>
    </div>
    <nav aria-label="Product"><h4>Product</h4>
      <a href="/dashboard">Dashboard</a><a href="/consignments">Consignments</a>
      <a href="/tracking">Tracking</a><a href="/pod">Proof of delivery</a>
      <a href="/receivables">Verified Receivables</a><a href="/payments">Payments</a><a href="/reports">Reports</a></nav>
    <nav aria-label="Workspace"><h4>Workspace</h4>
      <a href="/consignments/new">New consignment</a><a href="/customers">Customers</a>
      <a href="/driver">Driver links</a><a href="/notifications">Notifications</a>
      <a href="/profile">Profile</a><a href="/settings">Settings</a></nav>
    <nav aria-label="Company"><h4>Company</h4>
      <a href="/about">About</a><a href="/contact">Contact</a><a href="/help">Help &amp; FAQ</a>
      <a href="https://github.com/Saque6666/lrlink" target="_blank" rel="noopener">GitHub</a></nav>
    <nav aria-label="Legal"><h4>Legal</h4>
      <a href="/privacy">Privacy policy</a><a href="/terms">Terms of use</a></nav>
  </div>
  <div class="foot-base">
    <span>© 2026 LRLink · Founded by Mohammed Saque N. All rights reserved.</span>
    <span>LRLink v${VERSION} · Night Freight</span>
  </div>
</footer>`;
}

// App module page: sidebar + header (search/bell/profile) + breadcrumbs.
export function renderAppPage({ title, description, active, breadcrumb, body, script, driverTrip = false }) {
  const header = driverTrip
    ? `<header class="top driver-top">
  <a class="top-brand" href="/" aria-label="LRLink home">${logoMark(34)}${wordmark()}</a>
  <div class="spacer"></div><span class="mut">Driver update · milestones only</span>
</header>`
    : `<header class="top">
  <a class="top-brand" href="/dashboard">${logoMark(34)}${wordmark()}</a>
  ${crumbs(breadcrumb)}
  <div class="spacer"></div>
  <form class="top-search" action="/consignments" method="get" role="search">
    <span class="search-ic">${icon('search', 17)}</span>
    <input type="search" name="q" id="globalSearch" placeholder="Search LR, customer, route…" aria-label="Search consignments" autocomplete="off">
    <kbd aria-hidden="true">/</kbd>
    <div class="search-results" id="searchResults" hidden></div>
  </form>
  <button class="btn ghost" id="installBtn" style="display:none" type="button">Install app</button>
  <a class="btn" href="/consignments/new">+ New consignment</a>
  ${headerActions}
</header>`;
  return `${head({ title, description })}
<body data-module="${esc(active)}">
<a class="skip" href="#main">Skip to content</a>
<div class="shell${driverTrip ? ' shell-driver' : ''}">
${driverTrip ? '' : sidebar(active)}
<div class="shell-main">
${header}
${banners}
<main id="main">
<div id="loadError"></div>
${body}
</main>
${driverTrip
    ? `<footer class="app-foot">© 2026 LRLink · Mohammed Saque N · Milestones only, never live GPS · <a href="/privacy">Privacy</a></footer>`
    : siteFooter()}
</div>
</div>
${driverTrip ? '' : bottomNav(active)}
${dialogAndToast}
<script src="/js/install-core.js" defer></script>
<script src="/js/shared.js" defer></script>
${script ? `<script src="/js/${esc(script)}" defer></script>` : ''}
</body>
</html>`;
}

// Public pages: marketing/legal chrome with full footer.
export function renderSitePage({ title, description, body, script, active = 'landing' }) {
  const nav = [['/', 'Home'], ['/dashboard', 'Dashboard'], ['/about', 'About'],
    ['/help', 'Help'], ['/contact', 'Contact']];
  return `${head({ title, description })}
<body data-module="${esc(active)}">
<a class="skip" href="#main">Skip to content</a>
<header class="top site-top">
  <a class="top-brand" href="/">${logoMark(38)}${wordmark('by Mohammed Saque N · Consignment · POD · Payment')}</a>
  <div class="spacer"></div>
  <nav class="site-nav" id="siteNav" aria-label="Site">
    ${nav.map(([href, label]) => `<a href="${href}"${href === '/' + active || (active === 'landing' && href === '/') ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
  </nav>
  <button class="btn ghost" id="installBtn" style="display:none" type="button">Install app</button>
  <a class="btn" href="/dashboard">Open LRLink</a>
  <button class="icon-btn site-menu-btn" id="siteMenuBtn" type="button" aria-label="Menu" aria-expanded="false">${icon('menu', 22)}</button>
</header>
${banners}
<main class="site-main" id="main">
<div id="loadError"></div>
${body}
</main>
${siteFooter()}
${dialogAndToast}
<script src="/js/install-core.js" defer></script>
<script src="/js/shared.js" defer></script>
${script ? `<script src="/js/${esc(script)}" defer></script>` : ''}
</body>
</html>`;
}
