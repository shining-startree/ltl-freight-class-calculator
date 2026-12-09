/* ============================================================
   cubic.js — cubic feet / density calculator (single unit)
   Uses window.LTLCore for conversions and class lookup.
   ============================================================ */
(function () {
  'use strict';
  var C = window.LTLCore;
  var state = { units: 'imp' };
  var form = document.getElementById('cf-form');
  if (!form) return;

  var L = document.getElementById('cf-l');
  var W = document.getElementById('cf-w');
  var H = document.getElementById('cf-h');
  var QTY = document.getElementById('cf-qty');
  var WT = document.getElementById('cf-wt');
  var RESULTS = document.getElementById('cf-results');
  var GAUGE = document.getElementById('cf-gauge');
  var LINK = document.getElementById('cf-send');
  var UNIT_LABELS = document.querySelectorAll('[data-dim-unit]');
  var WT_LABELS = document.querySelectorAll('[data-wt-unit]');

  function numOrNull(el) {
    var n = C.num(el.value);
    return C.isPositive(n) ? n : null;
  }

  function setUnits(u) {
    if (u === state.units) return;
    var from = state.units;
    state.units = u;
    [L, W, H].forEach(function (el) {
      var n = C.num(el.value);
      if (C.isPositive(n)) el.value = String(Math.round(n * (u === 'metric' ? 2.54 : 0.39370079) * 100) / 100);
    });
    var w = C.num(WT.value);
    if (C.isPositive(w)) WT.value = String(Math.round(w * (u === 'metric' ? 0.45359237 : 2.20462262) * 100) / 100);
    Array.prototype.forEach.call(UNIT_LABELS, function (el) { el.textContent = u === 'metric' ? 'cm' : 'in'; });
    Array.prototype.forEach.call(WT_LABELS, function (el) { el.textContent = u === 'metric' ? 'kg' : 'lb'; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-units]'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-units') === u ? 'true' : 'false');
    });
    void from;
    update();
  }

  function metric(label, big, small) {
    return '<div class="metric"><span>' + label + '</span><b>' + big + '</b><small>' + small + '</small></div>';
  }

  function update() {
    var unitIn = state.units === 'metric' ? 'cm' : 'in';
    var unitWt = state.units === 'metric' ? 'kg' : 'lb';
    var l = numOrNull(L), w = numOrNull(W), h = numOrNull(H);
    var qty = numOrNull(QTY) || 1;
    var wt = numOrNull(WT);
    var cuft = C.cubicFeet(l, w, h, unitIn);

    if (!cuft) {
      RESULTS.innerHTML = '<p class="help" style="margin:0">Enter length, width and height to see the volume.</p>';
      LINK.setAttribute('href', '../');
      LINK.classList.add('is-disabled');
      if (window.FCL && window.FCL.gauge) window.FCL.gauge(GAUGE, null, null);
      return;
    }
    var total = cuft * qty;
    var lb = wt ? C.toPounds(wt, unitWt) : null;
    var pcf = lb ? C.density(lb * qty, total) : null;
    var band = pcf ? C.classifyBand(pcf) : null;

    var html = metric('Volume per unit', C.fmt(cuft) + ' ft³', C.fmt(C.toCubicMetres(cuft)) + ' m³');
    if (qty > 1) html += metric('Volume × ' + C.fmtInt(qty), C.fmt(total) + ' ft³', C.fmt(C.toCubicMetres(total)) + ' m³');
    if (pcf) {
      html += metric('Density', C.fmt(pcf) + ' pcf', C.fmt(C.toKgPerCubicMetre(pcf), 1) + ' kg/m³');
      html += metric('Density-based class', String(band.cls), 'Sub ' + band.sub + ' · ' + band.wording + ' pcf');
    }
    if (qty > 1 && lb) html += metric('Total weight', C.fmtInt(lb * qty) + ' lb', C.fmtInt(C.toKilograms(lb * qty)) + ' kg');
    RESULTS.innerHTML = html;
    if (window.FCL && window.FCL.gauge) window.FCL.gauge(GAUGE, pcf, band);

    var q = '?l=' + encodeURIComponent(L.value) + '&w=' + encodeURIComponent(W.value) + '&h=' + encodeURIComponent(H.value) +
      '&qty=' + encodeURIComponent(qty) + '&u=' + (state.units === 'metric' ? 'cm' : 'in') + (wt ? '&wt=' + encodeURIComponent(WT.value) + '&wu=' + unitWt : '');
    LINK.setAttribute('href', '../' + q);
    LINK.classList.remove('is-disabled');
  }

  form.addEventListener('input', update);
  form.addEventListener('submit', function (e) { e.preventDefault(); update(); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-units]'), function (b) {
    b.addEventListener('click', function () { setUnits(b.getAttribute('data-units')); });
  });
  update();
})();
