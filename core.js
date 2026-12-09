/* ============================================================
   core.js — LTL freight class logic (no DOM)
   NMFC 13-subprovision density scale, effective 19 July 2025
   (NMFTA Docket 2025-1, Disposition Bulletin 1371).

   Bands are half-open: each band includes its lower density and
   excludes its upper density, so exactly 15.00 lb/ft3 is Class 70.
   The scale runs Class 400 (under 1 lb/ft3) to Class 50 (50+).
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LTLCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SCALE_VERSION = 'NMFC 13-subprovision density scale · Docket 2025-1 · effective 2025-07-19';

  /* sub, lower bound (inclusive), upper bound (exclusive), published wording, class */
  var SCALE = [
    { sub: 1,  min: 0,    max: 1,    wording: 'Less than 1',        cls: '400',  example: 'bagged insulation, loose foam' },
    { sub: 2,  min: 1,    max: 2,    wording: '1 but less than 2',  cls: '300',  example: 'empty containers, inflatables' },
    { sub: 3,  min: 2,    max: 4,    wording: '2 but less than 4',  cls: '250',  example: 'mattresses, light fixtures' },
    { sub: 4,  min: 4,    max: 6,    wording: '4 but less than 6',  cls: '175',  example: 'assembled furniture, garments on hangers' },
    { sub: 5,  min: 6,    max: 8,    wording: '6 but less than 8',  cls: '125',  example: 'boxed clothing, small household goods' },
    { sub: 6,  min: 8,    max: 10,   wording: '8 but less than 10', cls: '100',  example: 'cabinets, boxed tools' },
    { sub: 7,  min: 10,   max: 12,   wording: '10 but less than 12', cls: '92.5', example: 'assembled furniture parts, computers' },
    { sub: 8,  min: 12,   max: 15,   wording: '12 but less than 15', cls: '85',  example: 'crated machinery, boxed hardware' },
    { sub: 9,  min: 15,   max: 22.5, wording: '15 but less than 22.5', cls: '70', example: 'machined parts, small appliances' },
    { sub: 10, min: 22.5, max: 30,   wording: '22.5 but less than 30', cls: '65', example: 'packaged food, car parts' },
    { sub: 11, min: 30,   max: 35,   wording: '30 but less than 35', cls: '60',  example: 'hardwood flooring, batteries' },
    { sub: 12, min: 35,   max: 50,   wording: '35 but less than 50', cls: '55',  example: 'tile, cement bags' },
    { sub: 13, min: 50,   max: Infinity, wording: '50 or greater',   cls: '50',  example: 'steel bar, dense castings' }
  ];

  /* Class numbers that exist in the NMFC but are never produced by the
     density scale. A calculator that returns one of these for a density
     is reading the wrong table. */
  var OFF_SCALE_CLASSES = ['77.5', '110', '150', '200', '500'];

  var IN_PER_CM = 0.3937007874015748;      /* 1 cm = 0.3937 in */
  var LB_PER_KG = 2.2046226218487757;      /* 1 kg = 2.2046 lb */
  var CUFT_PER_CUM = 35.31466672106483;    /* 1 m3 = 35.3147 ft3 */
  var PCF_PER_KG_M3 = 0.0624279605761;     /* 1 kg/m3 = 0.06243 lb/ft3 */

  function num(v) {
    if (v === null || v === undefined) return NaN;
    if (typeof v === 'number') return v;
    var s = String(v).trim().replace(/,/g, '').replace(/\s/g, '');
    if (!s) return NaN;
    return Number(s);
  }

  function isPositive(n) { return typeof n === 'number' && isFinite(n) && n > 0; }

  /* one dimension in the chosen unit, returned in inches */
  function toInches(v, unit) {
    unit = unit === 'cm' ? 'cm' : 'in';
    var n = num(v);
    if (!isPositive(n)) return null;
    return unit === 'cm' ? n * IN_PER_CM : n;
  }

  /* weight in the chosen unit, returned in pounds */
  function toPounds(v, unit) {
    unit = unit === 'kg' ? 'kg' : 'lb';
    var n = num(v);
    if (!isPositive(n)) return null;
    return unit === 'kg' ? n * LB_PER_KG : n;
  }

  /* cubic feet from three inch measurements */
  function cubicFeetFromInches(lIn, wIn, hIn) {
    if (!isPositive(lIn) || !isPositive(wIn) || !isPositive(hIn)) return null;
    return (lIn * wIn * hIn) / 1728;
  }

  /* convenience: dims in a display unit to cubic feet */
  function cubicFeet(l, w, h, unit) {
    var L = unit === 'cm' ? num(l) * IN_PER_CM : num(l);
    var W = unit === 'cm' ? num(w) * IN_PER_CM : num(w);
    var H = unit === 'cm' ? num(h) * IN_PER_CM : num(h);
    if (!isPositive(L) || !isPositive(W) || !isPositive(H)) return null;
    return (L * W * H) / 1728;
  }

  /* lb per cubic foot */
  function density(pounds, cuft) {
    if (!isPositive(pounds) || !isPositive(cuft)) return null;
    return pounds / cuft;
  }

  /* main lookup. Returns the band object, or null when the density is unusable. */
  function classifyBand(pcf) {
    var n = num(pcf);
    if (!isFinite(n) || n < 0) return null;
    if (n === 0) return null;
    /* compare at 3 decimals so 15.0000001 and 14.9999999 behave like the wording says */
    var p = Math.round(n * 1000) / 1000;
    for (var i = 0; i < SCALE.length; i++) {
      var b = SCALE[i];
      if (p >= b.min && p < b.max) return b;
    }
    return SCALE[SCALE.length - 1]; /* 50 or greater */
  }

  function classify(pcf) {
    var b = classifyBand(pcf);
    return b ? b.cls : null;
  }

  function bandLabel(pcf) {
    var b = classifyBand(pcf);
    if (!b) return '';
    return 'Sub ' + b.sub + ' · ' + b.wording + ' lb/ft³';
  }

  /* Weight and cube at which the next lower (cheaper) class starts,
     holding the other variable fixed. Returns null for the top band. */
  function nextClassAt(pcf, pounds, cuft) {
    var b = classifyBand(pcf);
    if (!b || b.max === Infinity) return null;
    var next = classifyBand(b.max);
    return {
      threshold: b.max,
      class: next ? next.cls : null,
      sub: next ? next.sub : null,
      wording: next ? next.wording : '',
      poundsNeeded: isPositive(cuft) ? b.max * cuft : null,
      cubeNeeded: isPositive(pounds) ? pounds / b.max : null
    };
  }

  /* meta for a class number, for display */
  function bandForClass(cls) {
    for (var i = 0; i < SCALE.length; i++) if (SCALE[i].cls === String(cls)) return SCALE[i];
    return null;
  }

  function toCubicMetres(cuft) { return isPositive(cuft) ? cuft / CUFT_PER_CUM : null; }
  function toKilograms(pounds) { return isPositive(pounds) ? pounds / LB_PER_KG : null; }
  function toKgPerCubicMetre(pcf) { return isPositive(pcf) ? pcf / PCF_PER_KG_M3 : null; }

  /* formatting helpers shared by the calculator and the BOL sheet */
  function fmt(n, dp) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    var d = dp === undefined ? 2 : dp;
    return Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function fmtInt(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
  }

  return {
    SCALE: SCALE,
    SCALE_VERSION: SCALE_VERSION,
    OFF_SCALE_CLASSES: OFF_SCALE_CLASSES,
    num: num,
    isPositive: isPositive,
    toInches: toInches,
    toPounds: toPounds,
    toKilograms: toKilograms,
    cubicFeet: cubicFeet,
    cubicFeetFromInches: cubicFeetFromInches,
    toCubicMetres: toCubicMetres,
    density: density,
    toKgPerCubicMetre: toKgPerCubicMetre,
    classifyBand: classifyBand,
    classify: classify,
    bandLabel: bandLabel,
    bandForClass: bandForClass,
    nextClassAt: nextClassAt,
    fmt: fmt,
    fmtInt: fmtInt
  };
});
