import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createApp, VERSION, PAGES } from '../src/server.mjs';

const pub = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');

test('v4 brand: SVG route-link logo, favicon, Night Freight tokens', () => {
  assert.equal(VERSION, '4.2.1');
  const logo = pub('logo.svg');
  assert.match(logo, /<svg/); assert.match(logo, /#0b1f3a|#122c50/); assert.match(logo, /#f59e0b/);
  assert.ok(existsSync(new URL('../public/favicon.svg', import.meta.url)));
  const css = pub('styles.css');
  assert.match(css, /--navy:#0b1f3a/); assert.match(css, /--amber:#f59e0b/);
  assert.match(css, /data-theme="dark"/); // appearance setting
  assert.match(css, /\.site-footer/); assert.match(css, /\.bottomnav/);
});

test('v4 pages exist as view+script: privacy/terms/about/contact/profile/notifications', () => {
  for (const route of ['/privacy', '/terms', '/about', '/contact', '/profile', '/notifications']) {
    assert.ok(PAGES[route], route);
    assert.ok(existsSync(new URL(`../public/pages/${PAGES[route].file}`, import.meta.url)), route);
    assert.ok(existsSync(new URL(`../public/js/${PAGES[route].script}`, import.meta.url)), route);
  }
  const sw = pub('sw.js');
  for (const route of ['/privacy', '/terms', '/about', '/contact', '/profile', '/notifications', '/logo.svg'])
    assert.ok(sw.includes(`'${route}'`), `SW precaches ${route}`);
  assert.match(sw, /startsWith\('\/api\/'\)/); // API still never cached
});

test('v4 settings/profile/help content: honest, complete', () => {
  const settings = pub('pages/settings.html');
  for (const frag of ['Company profile', 'Notification preferences', 'Appearance',
    'Default currency', 'ephemeral', 'no production database', 'Export consignments',
    'Danger zone', 'Add to Home Screen'])
    assert.ok(settings.includes(frag), frag);
  assert.match(pub('pages/profile.html'), /no account sign-in yet/);
  assert.match(pub('pages/profile.html'), /stored only on this device/);
  assert.match(pub('pages/help.html'), /Frequently asked questions/);
  assert.match(pub('pages/privacy.html'), /never live GPS|No live GPS/);
  assert.match(pub('pages/terms.html'), /Milestones only/);
  assert.match(pub('pages/contact.html'), /github\.com\/Saque6666\/lrlink/);
  const shared = pub('js/shared.js');
  for (const frag of ['getNotifications', 'showOnboarding', 'confirmDialog',
    'lrlink-onboarded-v4', 'globalSearch', 'bellBadge', 'avatarInitials'])
    assert.ok(shared.includes(frag), frag);
});

test('HTTP v4: new routes 200, footer/copyright, header chrome, driver trip stays scoped', async () => {
  const srv = createApp({ dataFile: null });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    for (const route of ['/', '/dashboard', '/consignments', '/tracking', '/pod', '/payments',
      '/reports', '/privacy', '/terms', '/contact', '/settings', '/profile',
      '/notifications', '/help', '/about', '/customers', '/driver', '/offline']) {
      const res = await fetch(base + route);
      assert.equal(res.status, 200, route);
      const body = await res.text();
      assert.match(body, /© 2026 LRLink/, `${route} copyright`);
      assert.match(body, /SAQUE/, `${route} owner`);
      assert.match(body, /\/logo\.svg/, `${route} logo`);
      assert.match(body, /\/favicon\.svg/, `${route} favicon`);
      assert.doesNotMatch(body, /Ambur|Chennai|Tamil/, route);
      assert.doesNotMatch(body, /Mohammed Saque N|Founded by|Founder/, route);
    }
    const dash = await (await fetch(base + '/dashboard')).text();
    for (const frag of ['id="bellBtn"', 'id="bellPanel"', 'id="profileBtn"', 'id="globalSearch"',
      'id="onboardDlg"', 'Welcome to LRLink', 'site-footer', 'Privacy policy', 'Terms of use'])
      assert.ok(dash.includes(frag), `dashboard ${frag}`);
    const landing = await (await fetch(base + '/')).text();
    for (const frag of ['site-footer', '/about', '/contact', '/privacy', '/terms',
      'live numbers, not marketing stats'])
      assert.ok(landing.includes(frag), `landing ${frag}`);
    // Driver trip page must NOT expose operator chrome (bell/profile/search/sidebar)
    const driver = await (await fetch(base + '/driver/some-token')).text();
    assert.doesNotMatch(driver, /id="bellBtn"|id="profileBtn"|id="globalSearch"|class="side"/);
    assert.match(driver, /milestones only/i);
    for (const asset of ['/logo.svg', '/favicon.svg', '/js/notifications.js',
      '/js/profile.js', '/js/contact.js', '/js/page.js'])
      assert.equal((await fetch(base + asset)).status, 200, asset);
    const health = await (await fetch(base + '/api/health')).json();
    assert.equal(health.version, '4.2.1');
    for (const r of ['/privacy', '/terms', '/contact', '/profile', '/notifications', '/about'])
      assert.ok(health.routes.includes(r), `health ${r}`);
  } finally { srv.close(); }
});
