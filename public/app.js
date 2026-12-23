'use strict';
/* LRLink v3 legacy shim. v2 was a single page at /#view; v3 is a
   multi-page app (see /help). A cached v2 shell loads this file, so
   send it to the matching module route. New pages load /js/shared.js
   plus their own /js/<module>.js — never this file. */
(function () {
  var LEGACY = { dashboard: '/dashboard', consignments: '/consignments', create: '/consignments/new',
    tracking: '/tracking', pod: '/pod', payments: '/payments', customers: '/customers',
    reports: '/reports', settings: '/settings' };
  var hash = (location.hash || '').slice(1);
  location.replace(LEGACY[hash] || '/dashboard');
})();
