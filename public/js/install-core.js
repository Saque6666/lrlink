'use strict';
/* LRLink v4.1 install decision core — pure logic, no DOM.
   Loaded before shared.js on every page; also unit-tested in Node
   (test/install.test.mjs). shared.js owns the popup UI and the
   beforeinstallprompt event; this file only decides WHETHER and
   WHICH variant to show, so the anti-nagging rules are testable.

   Rules (no nagging):
   - Never when already installed / running standalone.
   - Never on the driver trip page (trip-scoped, no operator chrome).
   - Never while the first-run onboarding dialog is open.
   - Only after real engagement: a second page view, a successful
     write (e.g. first consignment / sample data), or 25s on page.
   - Dismissal starts a 14-day cooldown; after 3 dismissals, 60 days.
   - Chromium (beforeinstallprompt captured): native prompt variant.
   - iOS Safari: Share -> Add to Home Screen instructions variant
     (iOS has no install prompt API). Other iOS browsers cannot
     install at all, so they get "open in Safari" guidance.
   - Anything else (e.g. Firefox desktop): no auto popup; the
     Settings install card still explains the manual route. */
(function (root) {
  const DAY = 24 * 60 * 60 * 1000;
  const COOLDOWN_MS = 14 * DAY;
  const LONG_COOLDOWN_MS = 60 * DAY;
  const ENGAGE_DELAY_MS = 25000; // time-on-page that counts as engagement
  const MIN_DELAY_MS = 4000;     // never pop up instantly on page load

  function isStandalone(win) {
    if (!win) return false;
    if (win.navigator && win.navigator.standalone === true) return true; // iOS
    return typeof win.matchMedia === 'function' &&
      win.matchMedia('(display-mode: standalone)').matches;
  }

  // 'ios-safari' | 'ios-other' | 'android' | 'desktop'
  function platform(ua, maxTouchPoints) {
    const s = String(ua || '');
    const iOS = /iPhone|iPad|iPod/.test(s) ||
      (/Macintosh/.test(s) && (maxTouchPoints || 0) > 1); // iPadOS desktop UA
    if (iOS) {
      // CriOS/FxiOS/EdgiOS/OPiOS are WebKit shells without install;
      // real Safari carries "Version/x ... Safari" and no shell tag.
      const shell = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\//.test(s);
      return !shell && /Safari/.test(s) ? 'ios-safari' : 'ios-other';
    }
    if (/Android/.test(s)) return 'android';
    return 'desktop';
  }

  function cooldownMs(dismissCount) {
    return (dismissCount || 0) >= 3 ? LONG_COOLDOWN_MS : COOLDOWN_MS;
  }

  /* input: { now, standalone, installed, dismissedAt, dismissCount,
              hasPrompt, platform, engaged, isDriverTrip, dialogOpen,
              path } -> { show, variant: 'prompt'|'ios'|'ios-other'|'none',
              reason } */
  function decideInstall(input) {
    const no = (reason) => ({ show: false, variant: 'none', reason });
    if (input.standalone) return no('standalone');
    if (input.installed) return no('already-installed');
    if (input.isDriverTrip) return no('driver-trip');
    if (input.dialogOpen) return no('dialog-open');
    if (input.path === '/settings') return no('settings-has-install-card');
    if (!input.engaged) return no('not-engaged-yet');
    if (input.dismissedAt &&
        input.now - input.dismissedAt < cooldownMs(input.dismissCount))
      return no('dismissal-cooldown');
    if (input.hasPrompt) return { show: true, variant: 'prompt', reason: 'engaged' };
    if (input.platform === 'ios-safari')
      return { show: true, variant: 'ios', reason: 'engaged-ios' };
    if (input.platform === 'ios-other')
      return { show: true, variant: 'ios-other', reason: 'engaged-ios-other' };
    return no('no-install-api');
  }

  const api = { COOLDOWN_MS, LONG_COOLDOWN_MS, ENGAGE_DELAY_MS, MIN_DELAY_MS,
    isStandalone, platform, cooldownMs, decideInstall };
  root.LRInstallCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
