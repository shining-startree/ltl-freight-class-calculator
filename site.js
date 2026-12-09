/* ============================================================
   Freight Class Lab — site.js (v1)
   Shared, dependency-free interaction layer for every page.
   No network calls, no storage writes, no tracking: this file only
   draws what the page already knows. Reads band data from core.js
   (window.LTLCore) so the scale is never duplicated here.
   Every effect checks prefers-reduced-motion before it starts.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMedia = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var hoverMedia = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };
  var reduce = function () { return !!reduceMedia.matches; };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  var FCL = window.FCL || (window.FCL = {});

  /* ---------------------------------------------------------- band data */
  function bands() {
    var C = window.LTLCore;
    if (C && C.SCALE && C.SCALE.length) return C.SCALE;
    return null;
  }

  /* Where a density sits inside its band, 0..1, on a log axis so that
     1–2 pcf and 35–50 pcf are equally readable. */
  function fracInBand(pcf, band) {
    if (!band) return 0.5;
    var lo = band.min > 0 ? band.min : 0.5;
    var hi = isFinite(band.max) ? band.max : lo * 2;
    if (!(pcf > 0) || hi <= lo) return 0.5;
    var f = (Math.log(pcf) - Math.log(lo)) / (Math.log(hi) - Math.log(lo));
    if (!isFinite(f)) return 0.5;
    return Math.max(0.08, Math.min(0.92, f));
  }

  /* ---------------------------------------------------------- 1. live density gauge */
  function buildGauge(root) {
    if (root.dataset.built) return;
    var list = bands();
    var n = list ? list.length : 13;
    var html = '';
    for (var i = 0; i < n; i++) {
      var label = list ? 'Sub ' + list[i].sub + ' · Class ' + list[i].cls + ' · ' + list[i].wording + ' lb/ft³' : '';
      html += '<span class="gauge-seg" data-i="' + i + '" title="' + esc(label) + '"></span>';
    }
    html += '<span class="gauge-marker" aria-hidden="true"></span>';
    root.innerHTML =
      '<div class="gauge-head"><span class="gauge-title">Position on the 13-band scale</span>' +
      '<b class="gauge-read" data-read>—</b></div>' +
      '<div class="gauge-track" data-track role="img" aria-label="Density position on the 13-band freight class scale">' + html + '</div>' +
      '<div class="gauge-axis"><span><b>Light</b> · Class 400 · higher rate</span><span><b>Dense</b> · Class 50 · lower rate</span></div>' +
      '<p class="gauge-note" data-note></p>';
    root.dataset.built = '1';
  }

  /* paint(root, pcf, band) — called by app.js and cubic.js on every update */
  FCL.gauge = function (root, pcf, band) {
    if (!root) return;
    if (!pcf || !band) {
      root.hidden = true;
      return;
    }
    buildGauge(root);
    var track = $('[data-track]', root);
    var read = $('[data-read]', root);
    var note = $('[data-note]', root);
    var list = bands();
    var n = list ? list.length : 13;
    var idx = Math.max(0, Math.min(n - 1, band.sub - 1));

    $$('.gauge-seg', track).forEach(function (seg, i) {
      seg.classList.toggle('is-on', i === idx);
    });
    var gp = ((idx + fracInBand(pcf, band)) / n) * 100;
    track.style.setProperty('--gp', gp.toFixed(2));
    read.innerHTML = 'Class <em>' + band.cls + '</em> · sub ' + band.sub + ' of ' + n;
    track.setAttribute('aria-label',
      'Density ' + (Math.round(pcf * 100) / 100) + ' pounds per cubic foot sits in sub ' + band.sub +
      ' of ' + n + ', class ' + band.cls + ', the band ' + band.wording + ' pounds per cubic foot.');
    note.innerHTML = 'Bands are half-open: <b>' + esc(band.wording) + ' lb/ft³</b> includes the lower figure and excludes the upper one' +
      (isFinite(band.max) ? ', so ' + esc(String(band.max)) + ' pcf already belongs to the next band.' : '.');
    root.hidden = false;
  };

  /* ---------------------------------------------------------- 2. 13-band explorer */
  function initExplorer(root) {
    var list = bands();
    if (!list || !list.length) return;
    var bar = $('[data-ex-bar]', root);
    var range = $('[data-ex-range]', root);
    var axis = $('[data-ex-axis]', root);
    var elClass = $('[data-ex-class]', root);
    var elSub = $('[data-ex-sub]', root);
    var elWord = $('[data-ex-wording]', root);
    var elTyp = $('[data-ex-typical]', root);
    var elEra = $('[data-ex-era]', root);
    var elClassLab = $('[data-ex-class-label]', root);
    if (!bar || !range) return;

    var movedFrom = 10;      /* first band that moved: 30 pcf, index 10 */
    var beforeClass = '60';  /* before Docket 2025-1, 30 pcf and up was Class 60 */
    var era = 'now';
    var current = 8;         /* Sub 9 · Class 70 — the boundary worth remembering */

    var segs = '';
    for (var i = 0; i < list.length; i++) {
      segs += '<span class="ex-seg' + (i >= movedFrom ? ' is-moved' : '') + '" data-cls="' + esc(list[i].cls) + '"></span>';
    }
    bar.innerHTML = segs;

    /* axis labels at the classes a freight person actually looks for */
    var marks = [0, 2, 5, 7, 8, 10, 12];
    var ax = '';
    for (var m = 0; m < marks.length; m++) {
      var k = marks[m];
      ax += '<span data-axis="' + k + '" style="left:' + (((k + 0.5) / list.length) * 100).toFixed(2) + '%">' +
        esc(list[k].cls) + '</span>';
    }
    axis.innerHTML = ax;

    range.min = '1';
    range.max = String(list.length);
    range.step = '1';
    range.value = String(current + 1);

    function paint() {
      var b = list[current];
      var shown = (era === 'before' && current >= movedFrom) ? beforeClass : b.cls;
      $$('.ex-seg', bar).forEach(function (seg, i) { seg.classList.toggle('is-on', i === current); });
      $$('[data-axis]', axis).forEach(function (sp) { sp.classList.toggle('is-on', Number(sp.getAttribute('data-axis')) === current); });
      if (elClass) elClass.textContent = shown;
      if (elClassLab) elClassLab.textContent = era === 'before' && current >= movedFrom ? 'Freight class before 19 Jul 2025' : 'Freight class';
      if (elSub) elSub.textContent = 'Sub ' + b.sub + ' of ' + list.length;
      if (elWord) elWord.innerHTML = '<b>' + esc(b.wording) + ' lb/ft³</b>';
      if (elTyp) elTyp.innerHTML = 'Typical freight for this band: <b>' + esc(b.example) + '</b>';
      if (elEra) {
        if (current >= movedFrom) {
          elEra.classList.add('is-changed');
          elEra.innerHTML = era === 'before'
            ? 'Before 19 July 2025 the scale had 11 subprovisions and everything at 30 pcf or more rated <b>Class 60</b>. Docket 2025-1 split that range into 60, 55 and 50.'
            : 'Docket 2025-1 moved this range: before 19 July 2025 it was <b>Class 60</b>, now 30–35 is 60, 35–50 is 55 and 50+ is 50.';
        } else {
          elEra.classList.remove('is-changed');
          elEra.innerHTML = 'Unchanged by Docket 2025-1 — the bands below 30 pcf did not move.';
        }
      }
      range.setAttribute('aria-valuetext',
        'Sub ' + b.sub + ', class ' + shown + ', ' + b.wording + ' pounds per cubic foot');
    }

    range.addEventListener('input', function () {
      current = Math.max(0, Math.min(list.length - 1, Number(range.value) - 1));
      paint();
    });

    $$('[data-era]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-era');
        if (next === era) return;
        era = next;
        $$('[data-era]', root).forEach(function (b2) {
          b2.setAttribute('aria-pressed', b2.getAttribute('data-era') === era ? 'true' : 'false');
        });
        paint();
      });
    });

    paint();
    root.classList.add('is-ready');
  }

  /* ---------------------------------------------------------- 3. decoration: header, spotlight, reveal */
  function headerScroll() {
    var head = $('.site-header');
    if (!head) return;
    var apply = function () {
      head.classList.toggle('is-scrolled', window.scrollY > 6);
    };
    window.addEventListener('scroll', apply, { passive: true });
    apply();
  }

  function spotlight() {
    if (!hoverMedia.matches) return;
    var cards = $$('.card, .hub-card, .mini-card, .aside-card').filter(function (el) {
      return !el.classList.contains('output-card') && !el.closest('#print-sheet');
    });
    if (!cards.length) return;
    var frame = 0, active = null, px = 0, py = 0;
    function paint() {
      frame = 0;
      if (!active) return;
      var r = active.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < 0 || r.top > window.innerHeight) return;
      active.style.setProperty('--mx', ((px - r.left) / r.width * 100).toFixed(1) + '%');
      active.style.setProperty('--my', ((py - r.top) / r.height * 100).toFixed(1) + '%');
    }
    cards.forEach(function (el) {
      el.classList.add('spotlight');
      el.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        active = el; px = e.clientX; py = e.clientY;
        if (!frame) frame = requestAnimationFrame(paint);
      }, { passive: true });
      el.addEventListener('pointerleave', function () { active = null; });
    });
  }

  function reveal() {
    if (reduce()) return;
    var groups = [
      ['.mini-card', 0],
      ['.faq-item', 0],
      ['.hub-card', 1],
      ['.flow-step', 1],
      ['[data-reveal]', 1]
    ];
    var seen = [];
    groups.forEach(function (g) {
      $$(g[0]).forEach(function (el, i) {
        if (seen.indexOf(el) !== -1 || el.closest('#print-sheet')) return;
        seen.push(el);
        el.classList.add('reveal');
        if (g[1]) el.style.setProperty('--i', String(Math.min(i, 5)));
      });
    });
    if (!seen.length) return;
    if (!('IntersectionObserver' in window)) {
      seen.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    seen.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.92) { el.classList.add('is-in'); return; }
      io.observe(el);
    });
  }

  function start() {
    headerScroll();
    spotlight();
    reveal();
    $$('[data-explorer]').forEach(initExplorer);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
