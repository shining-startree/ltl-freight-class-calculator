/* ============================================================
   app.js — freight class & density calculator UI
   All maths lives in core.js (window.LTLCore).
   ============================================================ */
(function () {
  'use strict';
  var C = window.LTLCore;
  var STORE_KEY = 'fcl.calc.v1';
  var state = { units: 'imp', rows: [] };

  var FORM = document.getElementById('calc-form');
  if (!FORM) return;

  var ROWS = document.getElementById('hu-list');
  var BADGE = document.getElementById('res-badge');
  var CLS = document.getElementById('res-class');
  var BAND = document.getElementById('res-band');
  var METRICS = document.getElementById('res-metrics');
  var NEXT = document.getElementById('res-next');
  var LINES = document.getElementById('res-lines');
  var LINES_WRAP = document.getElementById('res-lines-wrap');
  var STATUS = document.getElementById('calc-status');
  var GAUGE = document.getElementById('res-gauge');
  var lastClass = '';
  var BOL = document.getElementById('bol-preview');
  var SHEET = document.getElementById('print-sheet');
  var dateStamp = new Date();

  /* -------------------------------------------------- helpers */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function blankRow(desc, l, w, h, wt, qty) {
    return { desc: desc || '', qty: qty || '1', l: l || '', w: w || '', h: h || '', wt: wt || '' };
  }
  function dimUnit() { return state.units === 'metric' ? 'cm' : 'in'; }
  function wtUnit() { return state.units === 'metric' ? 'kg' : 'lb'; }

  function convertValue(v, from, to, field) {
    var n = C.num(v);
    if (!isFinite(n)) return v;
    if (field === 'qty') return v;
    if (from === to) return v;
    if (field === 'wt') return String(Math.round(n * 100) / 100 * (to === 'metric' ? 0.45359237 : 2.20462262)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    return String(Math.round(n * 100) / 100 * (to === 'metric' ? 2.54 : 0.39370079)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  }

  /* -------------------------------------------------- row markup */
  function rowHTML(row, i) {
    var du = dimUnit(), wu = wtUnit();
    var multi = state.rows.length > 1;
    return '' +
      '<div class="hu" data-i="' + i + '">' +
        '<div class="hu-head">' +
          '<span class="hu-label">Handling unit ' + (i + 1) + '</span>' +
          '<div class="hu-actions">' +
            '<button type="button" data-act="dup">Duplicate</button>' +
            '<button type="button" data-act="del"' + (multi ? '' : ' disabled') + '>Remove</button>' +
          '</div>' +
        '</div>' +
        '<div class="hu-grid">' +
          '<label class="wide"><span>Description <em>optional</em></span>' +
            '<input type="text" data-f="desc" value="' + esc(row.desc) + '" placeholder="Pallet of boxed hardware" maxlength="60"></label>' +
          '<label><span>Qty</span>' +
            '<input type="text" inputmode="numeric" data-f="qty" value="' + esc(row.qty) + '" placeholder="1"></label>' +
          '<label><span>Length <em>' + du + '</em></span>' +
            '<input type="text" inputmode="decimal" data-f="l" value="' + esc(row.l) + '" placeholder="48"></label>' +
          '<label><span>Width <em>' + du + '</em></span>' +
            '<input type="text" inputmode="decimal" data-f="w" value="' + esc(row.w) + '" placeholder="40"></label>' +
          '<label><span>Height <em>' + du + '</em></span>' +
            '<input type="text" inputmode="decimal" data-f="h" value="' + esc(row.h) + '" placeholder="45"></label>' +
          '<label><span>Weight <em>' + wu + '</em></span>' +
            '<input type="text" inputmode="decimal" data-f="wt" value="' + esc(row.wt) + '" placeholder="450"></label>' +
        '</div>' +
        '<div class="hu-out" data-out><span>Add length, width, height and weight to see this unit.</span></div>' +
      '</div>';
  }

  function renderRows() {
    var html = '';
    for (var i = 0; i < state.rows.length; i++) html += rowHTML(state.rows[i], i);
    ROWS.innerHTML = html;
    update();
  }

  /* -------------------------------------------------- compute */
  function computeRow(row) {
    var u = state.units;
    var qty = C.num(row.qty);
    if (!isFinite(qty) || qty <= 0) qty = 1;
    var unitCuft = C.cubicFeet(row.l, row.w, row.h, dimUnit());
    var unitLb = C.toPounds(row.wt, wtUnit());
    var complete = C.isPositive(unitCuft) && C.isPositive(unitLb);
    var lineCuft = complete ? unitCuft * qty : null;
    var lineLb = complete ? unitLb * qty : null;
    var pcf = complete ? C.density(lineLb, lineCuft) : null;
    return {
      qty: qty,
      unitCuft: unitCuft,
      unitLb: unitLb,
      cuft: lineCuft,
      lb: lineLb,
      pcf: pcf,
      band: pcf ? C.classifyBand(pcf) : null,
      complete: complete,
      touched: !!(row.l || row.w || row.h || row.wt)
    };
  }

  function totals() {
    var t = { cuft: 0, lb: 0, count: 0, lines: [], qty: 0 };
    for (var i = 0; i < state.rows.length; i++) {
      var r = computeRow(state.rows[i]);
      t.lines.push(r);
      if (r.complete) { t.cuft += r.cuft; t.lb += r.lb; t.count += 1; t.qty += r.qty; }
    }
    t.pcf = t.cuft > 0 ? t.lb / t.cuft : null;
    t.band = t.pcf ? C.classifyBand(t.pcf) : null;
    return t;
  }

  /* -------------------------------------------------- update */
  function update() {
    var t = totals();
    var du = dimUnit(), wu = wtUnit();
    var i;

    /* per-row chips */
    var rowEls = ROWS.querySelectorAll('.hu');
    for (i = 0; i < rowEls.length; i++) {
      var r = t.lines[i];
      var out = rowEls[i].querySelector('[data-out]');
      var inputs = rowEls[i].querySelectorAll('input[data-f]');
      for (var k = 0; k < inputs.length; k++) {
        var f = inputs[k].getAttribute('data-f');
        var v = inputs[k].value.trim();
        var bad = false;
        if (v && f !== 'desc') {
          var n = C.num(v);
          bad = !isFinite(n) || n <= 0 || (f === 'qty' && n !== Math.round(n));
        }
        inputs[k].classList.toggle('is-invalid', bad);
      }
      if (r.complete) {
        out.innerHTML = '<span>Unit:</span> <b>' + C.fmt(r.unitCuft) + ' ft³</b> <span>·</span> <b>' + C.fmtInt(r.unitLb) + ' lb</b>' +
          '<span>·</span> <span>Line (' + C.fmtInt(r.qty) + '&times;):</span> <b>' + C.fmt(r.cuft) + ' ft³</b> <span>·</span> <b>' + C.fmtInt(r.lb) + ' lb</b>' +
          '<span>·</span> <b>' + C.fmt(r.pcf) + ' pcf</b> <span>·</span> <b style="color:var(--teal)">Class ' + r.band.cls + '</b>';
      } else if (r.touched) {
        out.innerHTML = '<span style="color:var(--warn)">Fill in length, width, height and weight for this unit.</span>';
      } else {
        out.innerHTML = '<span>Add length, width, height and weight to see this unit.</span>';
      }
    }

    /* headline */
    if (t.band) {
      BADGE.classList.remove('is-empty');
      CLS.textContent = t.band.cls;
      BAND.innerHTML = '<b>Class ' + t.band.cls + '</b> for the whole shipment · Sub ' + t.band.sub + ' (' + t.band.wording + ' lb/ft³)';
      if (lastClass !== t.band.cls) {
        lastClass = t.band.cls;
        if (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          BADGE.classList.remove('is-pop');
          void BADGE.offsetWidth;
          BADGE.classList.add('is-pop');
        }
      }
    } else {
      BADGE.classList.add('is-empty');
      CLS.textContent = '—';
      BAND.textContent = t.count ? 'Add the missing dimensions or weight.' : 'Add a handling unit to see its density and freight class.';
      lastClass = '';
    }

    /* where the shipment sits on the 13-band scale */
    if (window.FCL && window.FCL.gauge) window.FCL.gauge(GAUGE, t.pcf, t.band);

    /* metrics */
    var cuft = t.cuft || null;
    var pcf = t.pcf;
    METRICS.innerHTML = '' +
      metric('Total cube', cuft ? C.fmt(cuft) + ' ft³' : '—', cuft ? C.fmt(C.toCubicMetres(cuft)) + ' m³' : 'cubic feet') +
      metric('Total weight', t.lb ? C.fmtInt(t.lb) + ' lb' : '—', t.lb ? C.fmtInt(C.toKilograms(t.lb)) + ' kg' : 'pounds') +
      metric('Density', pcf ? C.fmt(pcf) + ' pcf' : '—', pcf ? C.fmt(C.toKgPerCubicMetre(pcf), 1) + ' kg/m³' : 'lb per ft³') +
      metric('Handling units', String(t.qty || 0), t.count + (t.count === 1 ? ' line complete' : ' lines complete'));

    /* next band down */
    var nx = pcf ? C.nextClassAt(pcf, t.lb, t.cuft) : null;
    if (nx) {
      NEXT.hidden = false;
      NEXT.innerHTML = 'Class <b>' + nx.class + '</b> starts at <b>' + C.fmt(nx.threshold, 1) + ' pcf</b> (' + nx.wording + '). ' +
        'At this cube (<b>' + C.fmt(t.cuft) + ' ft³</b>) that is <b>' + C.fmtInt(nx.poundsNeeded) + ' lb</b>, ' +
        C.fmtInt(Math.max(0, nx.poundsNeeded - t.lb)) + ' lb more than now; or keep ' + C.fmtInt(t.lb) + ' lb and cut the cube to <b>' +
        C.fmt(nx.cubeNeeded) + ' ft³</b>.';
    } else if (pcf) {
      NEXT.hidden = false;
      NEXT.innerHTML = 'This shipment is in the densest band on the scale, <b>Class 50</b>. No further density gain lowers the class.';
    } else {
      NEXT.hidden = true;
    }

    /* per-line table */
    if (t.count > 1) {
      LINES_WRAP.hidden = false;
      var rows = '';
      for (i = 0; i < t.lines.length; i++) {
        var ln = t.lines[i];
        if (!ln.complete) continue;
        rows += '<tr><td class="desc-cell">' + esc(state.rows[i].desc || 'Unit ' + (i + 1)) + '</td>' +
          '<td>' + C.fmtInt(ln.qty) + '</td><td>' + C.fmt(ln.cuft) + '</td><td>' + C.fmtInt(ln.lb) + '</td>' +
          '<td>' + C.fmt(ln.pcf) + '</td><td class="cls">' + ln.band.cls + '</td></tr>';
      }
      LINES.innerHTML = rows;
    } else {
      LINES_WRAP.hidden = true;
    }

    renderBOL(t, du, wu);
    save();
  }

  function metric(label, big, small) {
    return '<div class="metric"><span>' + esc(label) + '</span><b>' + big + '</b><small>' + esc(small) + '</small></div>';
  }

  /* -------------------------------------------------- BOL preview + sheet */
  function isoDate(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function readableDate(d) {
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  function lineRowsHTML(t) {
    var out = '';
    for (var i = 0; i < t.lines.length; i++) {
      var ln = t.lines[i];
      if (!ln.complete) continue;
      var r = state.rows[i];
      out += '<tr><td>' + esc(r.desc || 'Handling unit ' + (i + 1)) + '</td>' +
        '<td data-label="Dimensions">' + esc([r.l, r.w, r.h].join(' × ')) + ' ' + dimUnit() + '</td>' +
        '<td data-label="Qty">' + C.fmtInt(ln.qty) + '</td>' +
        '<td data-label="Cube ft³">' + C.fmt(ln.cuft) + '</td>' +
        '<td data-label="Weight lb">' + C.fmtInt(ln.lb) + '</td>' +
        '<td data-label="Density pcf">' + C.fmt(ln.pcf) + '</td>' +
        '<td class="cls" data-label="Class">' + ln.band.cls + '</td></tr>';
    }
    return out;
  }

  function renderBOL(t, du, wu) {
    if (!t.count) {
      BOL.innerHTML = '<p class="bol-empty">Add a handling unit above and the density worksheet fills in here.</p>';
      return;
    }
    BOL.innerHTML = '<table class="bol-table bol-table-cards"><thead><tr>' +
      '<th scope="col">Handling unit</th><th scope="col">Dimensions</th><th scope="col">Qty</th>' +
      '<th scope="col">ft³</th><th scope="col">lb</th><th scope="col">pcf</th><th scope="col">Class</th>' +
      '</tr></thead><tbody>' + lineRowsHTML(t) + '</tbody>' +
      '<tfoot><tr><td>Shipment total</td><td class="empty"></td><td data-label="Qty">' + C.fmtInt(t.qty) + '</td>' +
      '<td data-label="Cube ft³">' + C.fmt(t.cuft) + '</td><td data-label="Weight lb">' + C.fmtInt(t.lb) + '</td>' +
      '<td data-label="Density pcf">' + C.fmt(t.pcf) + '</td><td class="cls" data-label="Class">' + (t.band ? t.band.cls : '—') + '</td></tr></tfoot></table>' +
      '<p class="help" style="margin-top:10px">Estimated from density only · ' + esc(C.SCALE_VERSION) + ' · verify the commodity\'s NMFC item in ClassIT+ before the BOL is signed.</p>';
  }

  function buildSheet(t) {
    if (!t.count) {
      SHEET.innerHTML = '<h1>Density &amp; freight class worksheet</h1><p>No complete handling unit was entered.</p>';
      return;
    }
    SHEET.innerHTML = '' +
      '<h1>Density &amp; freight class worksheet</h1>' +
      '<p class="ps-sub">Estimated from density on the ' + esc(C.SCALE_VERSION) + '</p>' +
      '<div class="ps-meta"><span><b>Date:</b> ' + esc(readableDate(dateStamp)) + '</span>' +
        '<span><b>Prepared with:</b> Freight Class Lab · ' + esc(location.host + location.pathname) + '</span>' +
        '<span><b>Shipment:</b> ' + C.fmtInt(t.qty) + ' handling unit(s)</span></div>' +
      '<table><thead><tr><th>Handling unit</th><th>Dimensions</th><th>Qty</th><th>Cube (ft³)</th>' +
        '<th>Weight (lb)</th><th>Density (pcf)</th><th>Class</th></tr></thead>' +
      '<tbody>' + lineRowsHTML(t) + '</tbody>' +
      '<tfoot><tr><td colspan="2">Total</td><td>' + C.fmtInt(t.qty) + '</td><td>' + C.fmt(t.cuft) + '</td><td>' +
        C.fmtInt(t.lb) + '</td><td>' + C.fmt(t.pcf) + '</td><td>' + (t.band ? t.band.cls : '—') + '</td></tr></tfoot></table>' +
      '<div class="ps-total"><span>Total cube <b>' + C.fmt(t.cuft) + ' ft³</b> (' + C.fmt(C.toCubicMetres(t.cuft)) + ' m³)</span>' +
        '<span>Total weight <b>' + C.fmtInt(t.lb) + ' lb</b> (' + C.fmtInt(C.toKilograms(t.lb)) + ' kg)</span>' +
        '<span>Density <b>' + C.fmt(t.pcf) + ' pcf</b></span>' +
        '<span>Density-based class <b>' + (t.band ? t.band.cls : '—') + '</b></span></div>' +
      '<div class="ps-box"><strong>Carrier / PRO number / reference</strong><span class="ps-lines"></span>' +
        '<span class="ps-lines"></span></div>' +
      '<div class="ps-box"><strong>Notes for the carrier</strong><span class="ps-lines"></span><span class="ps-lines"></span></div>' +
      '<p class="ps-fine">Basis: density = gross weight ÷ cube, with the pallet, packaging and void fill included in both figures, and the class read from the 13-subband scale above. This worksheet is an estimate calculated from the dimensions and weights entered. Freight class is set by the NMFC item that applies to the commodity, not by density alone; handling, stowability and liability characteristics can change it, and the carrier may reweigh or reclassify the shipment. Confirm the item and class in NMFTA ClassIT+ and on the bill of lading. Not a bill of lading.</p>' +
      '<p class="ps-foot">Freight Class Lab · freight class &amp; density tools · estimates only, no data leaves your browser.</p>';
  }

  /* -------------------------------------------------- persistence */
  var saveTimer = null;
  function save() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
    }, 400);
  }
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return false;
      var s = JSON.parse(raw);
      if (!s || !Array.isArray(s.rows) || !s.rows.length) return false;
      state.units = s.units === 'metric' ? 'metric' : 'imp';
      state.rows = s.rows.map(function (r) {
        return blankRow(r.desc, r.l, r.w, r.h, r.wt, r.qty);
      });
      return true;
    } catch (e) { return false; }
  }

  /* -------------------------------------------------- events */
  ROWS.addEventListener('input', function (e) {
    var input = e.target.closest('input[data-f]');
    if (!input) return;
    var hu = input.closest('.hu');
    var i = Number(hu.getAttribute('data-i'));
    if (!state.rows[i]) return;
    state.rows[i][input.getAttribute('data-f')] = input.value;
    update();
  });

  ROWS.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-act]');
    if (!btn) return;
    var hu = btn.closest('.hu');
    var i = Number(hu.getAttribute('data-i'));
    var act = btn.getAttribute('data-act');
    if (act === 'dup') {
      var copy = blankRow(state.rows[i].desc, state.rows[i].l, state.rows[i].w, state.rows[i].h, state.rows[i].wt, state.rows[i].qty);
      state.rows.splice(i + 1, 0, copy);
      renderRows();
      focusRow(i + 1, 'l');
    } else if (act === 'del' && state.rows.length > 1) {
      state.rows.splice(i, 1);
      renderRows();
    }
  });

  function focusRow(i, field) {
    var el = ROWS.querySelector('.hu[data-i="' + i + '"] input[data-f="' + field + '"]');
    if (el) { el.focus(); el.select(); }
  }

  document.getElementById('add-unit').addEventListener('click', function () {
    state.rows.push(blankRow());
    renderRows();
    focusRow(state.rows.length - 1, 'l');
  });

  var unitButtons = document.querySelectorAll('[data-units]');
  Array.prototype.forEach.call(unitButtons, function (btn) {
    btn.addEventListener('click', function () {
      var to = btn.getAttribute('data-units');
      if (to === state.units) return;
      var from = state.units;
      state.rows.forEach(function (r) {
        r.l = convertValue(r.l, from, to, 'l');
        r.w = convertValue(r.w, from, to, 'w');
        r.h = convertValue(r.h, from, to, 'h');
        r.wt = convertValue(r.wt, from, to, 'wt');
      });
      state.units = to;
      Array.prototype.forEach.call(unitButtons, function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-units') === to ? 'true' : 'false');
      });
      renderRows();
      flash(from === 'imp' ? 'Switched to centimetres and kilograms. Your measurements were converted.' : 'Switched to inches and pounds. Your measurements were converted.');
    });
  });

  document.getElementById('example-btn').addEventListener('click', function () {
    state.units = 'imp';
    Array.prototype.forEach.call(unitButtons, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-units') === 'imp' ? 'true' : 'false');
    });
    state.rows = [
      blankRow('Boxed hardware, pallet A', '48', '40', '45', '450', '1'),
      blankRow('Boxed hardware, pallet B', '48', '40', '38', '610', '1'),
      blankRow('Loose cartons', '24', '18', '18', '95', '4')
    ];
    renderRows();
    flash('Example loaded: two pallets and four cartons.');
  });

  document.getElementById('clear-btn').addEventListener('click', function () {
    state.rows = [blankRow()];
    state.units = 'imp';
    Array.prototype.forEach.call(unitButtons, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-units') === 'imp' ? 'true' : 'false');
    });
    renderRows();
    flash('Cleared.');
  });

  function flash(msg, isError) {
    if (!STATUS) return;
    STATUS.textContent = msg || '';
    STATUS.classList.toggle('is-error', !!isError);
    clearTimeout(flash._t);
    flash._t = setTimeout(function () { STATUS.textContent = ''; }, 5000);
  }

  document.getElementById('print-btn').addEventListener('click', function () {
    var t = totals();
    if (!t.count) { flash('Add a complete handling unit before printing.', true); return; }
    buildSheet(t);
    window.print();
  });

  document.getElementById('copy-btn').addEventListener('click', function () {
    var t = totals();
    if (!t.count) { flash('Add a complete handling unit before copying.', true); return; }
    var lines = ['Freight class & density summary — ' + isoDate(dateStamp)];
    for (var i = 0; i < t.lines.length; i++) {
      var ln = t.lines[i];
      if (!ln.complete) continue;
      var r = state.rows[i];
      lines.push((r.desc || 'Unit ' + (i + 1)) + ': ' + [r.l, r.w, r.h].join('×') + ' ' + dimUnit() + ' × ' + C.fmtInt(ln.qty) +
        ' = ' + C.fmt(ln.cuft) + ' ft³, ' + C.fmtInt(ln.lb) + ' lb, ' + C.fmt(ln.pcf) + ' pcf, Class ' + ln.band.cls);
    }
    lines.push('Total: ' + C.fmt(t.cuft) + ' ft³ | ' + C.fmtInt(t.lb) + ' lb | ' + C.fmt(t.pcf) + ' pcf → Class ' + t.band.cls);
    lines.push(C.SCALE_VERSION + '. Estimate only — the commodity\'s NMFC item sets the class.');
    var text = lines.join('\n');
    var done = function (ok) {
      var btn = document.getElementById('copy-btn');
      var old = btn.textContent;
      btn.textContent = ok ? 'Copied' : 'Copy failed';
      btn.classList.add('copied');
      setTimeout(function () { btn.textContent = old; btn.classList.remove('copied'); }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallback(text, done); });
    } else {
      fallback(text, done);
    }
  });

  function fallback(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    done(ok);
  }

  /* -------------------------------------------------- start */
  function fromQuery() {
    try {
      var p = new URLSearchParams(location.search);
      if (!p.get('l') && !p.get('wt')) return false;
      state.units = p.get('u') === 'cm' ? 'metric' : 'imp';
      state.rows = [blankRow('', p.get('l') || '', p.get('w') || '', p.get('h') || '', p.get('wt') || '', p.get('qty') || '1')];
      return true;
    } catch (e) { return false; }
  }

  if (!fromQuery() && !load()) state.rows = [blankRow()];
  if (state.units === 'metric') {
    Array.prototype.forEach.call(unitButtons, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-units') === 'metric' ? 'true' : 'false');
    });
  }
  renderRows();
})();
