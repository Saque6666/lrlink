import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { createApp, VERSION } from '../src/server.mjs';

// install-core.js is a browser script (also CommonJS-exporting); load
// it in a VM with a module stub since this package is type:module.
const IC = (() => {
  const sandbox = { module: { exports: {} }, console };
  vm.runInNewContext(
    readFileSync(new URL('../public/js/install-core.js', import.meta.url), 'utf8'),
    sandbox);
  return sandbox.module.exports;
})();
const pub = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
const pngSize = (f) => {
  const b = readFileSync(new URL(`../public/${f}`, import.meta.url));
  assert.deepEqual([...b.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], f);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};
const DAY = 24 * 60 * 60 * 1000;
const base = { now: 1_800_000_000_000, standalone: false, installed: false,
  dismissedAt: null, dismissCount: 0, hasPrompt: true, platform: 'android',
  engaged: true, isDriverTrip: false, dialogOpen: false, path: '/dashboard' };

test('install decision: engaged Chromium user gets the native-prompt popup', () => {
  const d = IC.decideInstall(base);
  assert.deepEqual([d.show, d.variant, d.reason], [true, 'prompt', 'engaged']);
});

test('install decision: no nagging — engagement, cooldown, standalone, driver', () => {
  assert.equal(IC.decideInstall({ ...base, engaged: false }).reason, 'not-engaged-yet');
  assert.equal(IC.decideInstall({ ...base, standalone: true }).show, false);
  assert.equal(IC.decideInstall({ ...base, installed: true }).show, false);
  assert.equal(IC.decideInstall({ ...base, isDriverTrip: true }).show, false);
  assert.equal(IC.decideInstall({ ...base, dialogOpen: true }).show, false);
  assert.equal(IC.decideInstall({ ...base, path: '/settings' }).show, false);
  // dismissed yesterday -> silent; dismissed 15 days ago -> may ask again
  assert.equal(IC.decideInstall({ ...base, dismissedAt: base.now - DAY, dismissCount: 1 }).reason,
    'dismissal-cooldown');
  assert.equal(IC.decideInstall({ ...base, dismissedAt: base.now - 15 * DAY, dismissCount: 1 }).show, true);
  // third dismissal earns the long 60-day cooldown
  assert.equal(IC.decideInstall({ ...base, dismissedAt: base.now - 30 * DAY, dismissCount: 3 }).show, false);
  assert.equal(IC.decideInstall({ ...base, dismissedAt: base.now - 61 * DAY, dismissCount: 3 }).show, true);
  assert.equal(IC.COOLDOWN_MS, 14 * DAY);
  assert.equal(IC.LONG_COOLDOWN_MS, 60 * DAY);
});

test('install decision: iOS variants, and silence where install is impossible', () => {
  assert.equal(IC.decideInstall({ ...base, hasPrompt: false, platform: 'ios-safari' }).variant, 'ios');
  assert.equal(IC.decideInstall({ ...base, hasPrompt: false, platform: 'ios-other' }).variant, 'ios-other');
  assert.equal(IC.decideInstall({ ...base, hasPrompt: false, platform: 'desktop' }).reason, 'no-install-api');
});

test('platform detection: Safari vs iOS shells vs Android vs desktop', () => {
  const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
  const crios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0 Mobile/15E148 Safari/604.1';
  const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
  assert.equal(IC.platform(safari, 5), 'ios-safari');
  assert.equal(IC.platform(crios, 5), 'ios-other');
  assert.equal(IC.platform(ipad, 5), 'ios-safari'); // iPadOS desktop UA + touch
  assert.equal(IC.platform(ipad, 0), 'desktop');    // real Mac, no touch
  assert.match(IC.platform('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/124 Mobile Safari/537.36', 5), /android/);
});

test('standalone detection: display-mode and iOS navigator.standalone', () => {
  assert.equal(IC.isStandalone({ navigator: { standalone: true } }), true);
  assert.equal(IC.isStandalone({ navigator: {},
    matchMedia: () => ({ matches: true }) }), true);
  assert.equal(IC.isStandalone({ navigator: {},
    matchMedia: () => ({ matches: false }) }), false);
  assert.equal(IC.isStandalone(null), false);
});

test('shared.js wiring: capture, prompt(), userChoice, appinstalled, iOS steps', () => {
  const s = pub('js/shared.js');
  assert.match(s, /addEventListener\('beforeinstallprompt'/);
  assert.match(s, /e\.preventDefault\(\)/);            // defer to our popup
  assert.match(s, /deferred\.prompt\(\)/);
  assert.match(s, /deferred\.userChoice/);
  assert.match(s, /addEventListener\('appinstalled'/);
  assert.match(s, /Add to Home Screen/);               // iOS instructions
  assert.match(s, /lrlink-install-dismissed-at/);      // cooldown persisted
  assert.match(s, /markInstallEngaged/);               // engagement gate
  assert.match(s, /role', 'dialog'/);                  // popup is a dialog
  assert.match(s, /aria-label="Dismiss install prompt"/);
  // SW update toast must not fire on first install
  assert.match(s, /hadController/);
});

test('manifest: real icon/screenshot dimensions, installability fields', () => {
  const m = JSON.parse(pub('manifest.webmanifest'));
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, '/dashboard');
  assert.equal(m.scope, '/');
  assert.equal(m.theme_color, '#0b1f3a');
  assert.equal(m.background_color, '#0b1f3a');
  for (const icon of m.icons) {
    const [w, h] = pngSize(icon.src.slice(1));
    assert.equal(`${w}x${h}`, icon.sizes, icon.src);
  }
  assert.ok(m.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any'));
  assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
  assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
  assert.ok(m.screenshots.length >= 2);
  for (const shot of m.screenshots) {
    assert.ok(existsSync(new URL(`../public${shot.src}`, import.meta.url)), shot.src);
    const [w, h] = pngSize(shot.src.slice(1));
    assert.equal(`${w}x${h}`, shot.sizes, shot.src);
  }
  assert.ok(m.screenshots.some((s) => s.form_factor === 'narrow'));
  assert.ok(m.screenshots.some((s) => s.form_factor === 'wide'));
});

test('responsive CSS contract: breakpoints audited in DEVICE-VERIFICATION.md', () => {
  const css = pub('styles.css');
  const phone = css.slice(css.lastIndexOf('@media(max-width:700px)'));
  assert.match(phone, /\.top-search\{display:none\}/); // phone header one row
  assert.match(phone, /\.crumbs\{display:none\}/);
  assert.match(css, /@media\(min-width:701px\) and \(max-width:900px\)/);            // tablet real table
  assert.match(css, /\.bottomnav a\{flex:1 1 0;min-width:0/);                        // no sideways nav scroll
  assert.match(css, /\.install-pop\{position:fixed/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\s*\*,\*::before,\*::after\{animation:none/);
  assert.match(css, /\.rowbtns button,\.rowbtns \.rowlink\{min-height:44px/);        // tap targets
});

test('HTTP: install-core + screenshots served, version consistent everywhere', async () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.version, VERSION);
  assert.match(pub('sw.js'), new RegExp(`lrlink-shell-v${VERSION.replaceAll('.', '\\.')}`));
  assert.match(pub('sw.js'), /\/js\/install-core\.js/); // precached for offline
  const srv = createApp({ dataFile: null });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;
  try {
    for (const p of ['/js/install-core.js', '/screenshots/dashboard-phone.png',
      '/screenshots/dashboard-desktop.png', '/manifest.webmanifest', '/sw.js'])
      assert.equal((await fetch(baseUrl + p)).status, 200, p);
    const dash = await (await fetch(baseUrl + '/dashboard')).text();
    assert.ok(dash.indexOf('/js/install-core.js') < dash.indexOf('/js/shared.js'),
      'install-core loads before shared.js');
    const health = await (await fetch(baseUrl + '/api/health')).json();
    assert.equal(health.version, '4.1.1');
  } finally { srv.close(); }
});
