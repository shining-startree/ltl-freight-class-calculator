/* Freight Class Lab — LTL landed cost.
 *
 * The class and the density come from core.js (LTLCore), the same table the
 * calculator uses. The duty and CBP fee constants are repeated here because
 * this is a separate static site that cannot call the Tariff Desk's core.js;
 * they are the FY2027 figures (CBP Dec. 26-14, 91 FR 48398, effective
 * 2026-10-01) and the date below says when they were read.
 */
(function () {
  'use strict';
  var C = window.LTLCore;
  if (!C) return;

  var $ = function (id) { return document.getElementById(id); };

  var FEES = {
    date: '2026-12-10',
    mpfRate: 0.003464,
    mpfMin: 34.58,
    mpfMax: 670.86,
    mpfMinThreshold: 9984,
    mpfMaxThreshold: 193665,
    informal: 2.77,
    fiscalYear: 'FY2027',
    informalCeiling: 2500
  };

  function num(v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }
  function money(n, d) {
    var dec = d == null ? 2 : d;
    if (!isFinite(n)) n = 0;
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }
  function pct(n, d) {
    if (!isFinite(n)) n = 0;
    return n.toLocaleString('en-US', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }) + '%';
  }

  function mpfFor(value) {
    var raw = value * FEES.mpfRate;
    if (value >= FEES.mpfMaxThreshold || raw >= FEES.mpfMax) return { amount: FEES.mpfMax, bound: 'max' };
    if (value <= FEES.mpfMinThreshold || raw <= FEES.mpfMin) return { amount: FEES.mpfMin, bound: 'min' };
    return { amount: raw, bound: 'rate' };
  }

  function read() {
    return {
      cube: num($('cube').value),
      weight: num($('weight').value),
      pieces: Math.max(0, Math.round(num($('pieces').value))),
      freight: num($('freight').value),
      accessorials: num($('accessorials').value),
      fsc: num($('fsc').value),
      units: Math.max(0, Math.round(num($('units').value))),
      unitCost: num($('unit-cost').value),
      mfn: num($('mfn').value),
      extra: num($('extra-duty').value),
      insurance: num($('insurance').value),
      broker: num($('broker').value)
    };
  }

  function compute() {
    var i = read();
    var pcf = i.cube > 0 && i.weight > 0 ? i.weight / i.cube : null;
    var band = pcf ? C.classifyBand(pcf) : null;

    var value = i.units * i.unitCost;
    var mfnDuty = value * i.mfn / 100;
    var extraDuty = value * i.extra / 100;
    var duty = mfnDuty + extraDuty;

    var entry = value <= FEES.informalCeiling ? 'informal' : 'formal';
    var mpf = entry === 'formal' ? mpfFor(value) : { amount: FEES.informal, bound: 'informal' };

    var linehaul = i.freight;
    var fuel = i.freight * i.fsc / 100;
    var freightTotal = linehaul + fuel + i.accessorials;

    var extras = mpf.amount + freightTotal + i.insurance + i.broker + duty;
    var landed = value + extras;
    var perUnit = i.units > 0 ? landed / i.units : 0;
    var freightPerUnit = i.units > 0 ? freightTotal / i.units : 0;

    return {
      input: i,
      value: value,
      mfnDuty: mfnDuty,
      extraDuty: extraDuty,
      duty: duty,
      effectivePct: value > 0 ? (duty / value) * 100 : 0,
      entry: entry,
      mpf: mpf,
      linehaul: linehaul,
      fuel: fuel,
      freightTotal: freightTotal,
      freightPerUnit: freightPerUnit,
      insurance: i.insurance,
      broker: i.broker,
      extras: extras,
      landed: landed,
      perUnit: perUnit,
      pcf: pcf,
      band: band,
      class: band ? band.cls : null,
      ratePerCwt: i.weight > 0 && i.freight > 0 ? (i.freight / (i.weight / 100)) : null
    };
  }

  function render() {
    var r = compute();

    $('cls').textContent = r.class ? r.class : '—';
    $('badge').classList.toggle('is-empty', !r.class);
    $('band').textContent = r.class
      ? 'Sub ' + r.band.sub + ' · ' + r.band.wording + ' lb/ft³ · ' + C.fmt(r.pcf) + ' pcf'
      : r.input.cube > 0 || r.input.weight > 0
        ? 'Add both cube and weight to read the density class.'
        : 'Add cube and weight to see the density class.';

    $('per-unit').textContent = r.perUnit > 0 ? money(r.perUnit) : '—';
    $('per-unit-sub').textContent = r.perUnit > 0
      ? money(r.landed) + ' for ' + r.input.units.toLocaleString('en-US') + ' units · duty ' + pct(r.effectivePct, 1) + ' of goods value'
      : '';

    var rows = [
      { label: 'Goods', amount: r.value, note: r.input.units + ' units × ' + money(r.input.unitCost) },
      { label: 'MFN duty', amount: r.mfnDuty, note: pct(r.input.mfn, r.input.mfn % 1 ? 1 : 0) + ' of value' },
      { label: 'Additional duty (301 / 232 / FL)', amount: r.extraDuty, note: pct(r.input.extra, r.input.extra % 1 ? 1 : 0) + ' of value' },
      { label: 'Merchandise Processing Fee', amount: r.mpf.amount, note: r.entry === 'informal' ? 'informal entry, flat fee' : pct(FEES.mpfRate * 100, 4) + ', ' + r.mpf.bound + ' bound' },
      { label: 'LTL linehaul', amount: r.linehaul, note: r.ratePerCwt ? money(r.ratePerCwt) + ' / cwt' : '' },
      { label: 'Fuel surcharge', amount: r.fuel, note: pct(r.input.fsc, 1) + ' of the linehaul' },
      { label: 'Accessorials', amount: r.input.accessorials, note: r.input.accessorials > 0 ? 'liftgate, residential, inside, appointment' : '' },
      { label: 'Cargo insurance', amount: r.insurance, note: '' },
      { label: 'Brokerage', amount: r.broker, note: 'per entry' }
    ].filter(function (row) { return row.amount > 0.004 || row.label === 'Merchandise Processing Fee'; });

    $('stack').innerHTML = rows.map(function (row) {
      return '<tr><td>' + row.label + (row.note ? '<small>' + row.note + '</small>' : '') + '</td>' +
        '<td class="n">' + money(row.amount) + '</td></tr>';
    }).join('') +
      '<tr class="total"><td>Landed cost</td><td class="n">' + money(r.landed) + '</td></tr>';

    $('metrics').innerHTML =
      '<div><span>Freight / unit</span><b>' + (r.freightPerUnit > 0 ? money(r.freightPerUnit) : '—') + '</b></div>' +
      '<div><span>Freight share</span><b>' + (r.landed > 0 ? pct((r.freightTotal / r.landed) * 100, 1) : '—') + '</b></div>' +
      '<div><span>Duty share</span><b>' + (r.landed > 0 ? pct((r.duty / r.landed) * 100, 1) : '—') + '</b></div>' +
      '<div><span>Cost multiple</span><b>' + (r.value > 0 ? (r.landed / r.value).toFixed(2) + '×' : '—') + '</b></div>';

    var tariff = 'https://tariff.starlightweblab.com/shipment/#f=' + encodeURIComponent(r.freightPerUnit.toFixed(2)) +
      '&u=' + encodeURIComponent(r.input.units) + '&c=' + encodeURIComponent((r.value / Math.max(1, r.input.units)).toFixed(2)) +
      (r.class ? '&class=' + encodeURIComponent(r.class) : '');
    $('to-tariff').href = tariff;

    buildSheet(r);
    return r;
  }

  function buildSheet(r) {
    var d = new Date();
    var today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    $('print-sheet').innerHTML =
      '<h1>LTL landed cost quote</h1>' +
      '<p class="ps-meta">' + today + ' · ' + (r.input.pieces || 0) + ' handling unit(s) · ' +
        C.fmtInt(r.input.weight) + ' lb · ' + C.fmt(r.input.cube) + ' ft³ · density ' + (r.pcf ? C.fmt(r.pcf) : '—') +
        ' pcf · Class ' + (r.class || '—') + ' · CBP fees ' + FEES.fiscalYear + ' (read ' + FEES.date + ')</p>' +
      '<table><thead><tr><th>Item</th><th class="n">Amount</th><th class="n">Per unit</th></tr></thead><tbody>' +
        row('Goods (' + r.input.units + ' × ' + money(r.input.unitCost) + ')', r.value, r) +
        row('MFN duty ' + pct(r.input.mfn, 1), r.mfnDuty, r) +
        row('Additional duty ' + pct(r.input.extra, 1), r.extraDuty, r) +
        row('Merchandise Processing Fee (' + r.entry + ')', r.mpf.amount, r) +
        row('LTL linehaul', r.linehaul, r) +
        row('Fuel surcharge ' + pct(r.input.fsc, 1), r.fuel, r) +
        row('Accessorials', r.input.accessorials, r) +
        row('Cargo insurance', r.insurance, r) +
        row('Brokerage', r.broker, r) +
        '<tr class="total"><td>Landed cost</td><td class="n">' + money(r.landed) + '</td><td class="n">' + money(r.perUnit) + '</td></tr>' +
      '</tbody></table>' +
      '<p class="ps-note">Freight class from the ' + C.SCALE_VERSION + ', by density only; the commodity NMFC item governs and the carrier may reweigh or reclassify. ' +
        'Duty is entered by the shipper and decided by CBP on entry. Prepared with Freight Class Lab (LTL landed cost) by Starlight Web Lab — ltl.starlightweblab.com/landed-cost/.</p>';

    function row(label, amount, r0) {
      return '<tr><td>' + label + '</td><td class="n">' + money(amount) + '</td><td class="n">' +
        (r0.input.units > 0 ? money(amount / r0.input.units) : '—') + '</td></tr>';
    }
  }

  function csvText(r) {
    var lines = [
      'field,value',
      'date,' + new Date().toISOString().slice(0, 10),
      'pieces,' + r.input.pieces,
      'weight_lb,' + r.input.weight,
      'cube_ft3,' + r.input.cube,
      'density_pcf,' + (r.pcf ? r.pcf.toFixed(2) : ''),
      'freight_class,' + (r.class || ''),
      'units,' + r.input.units,
      'unit_cost_usd,' + r.input.unitCost.toFixed(2),
      'goods_value_usd,' + r.value.toFixed(2),
      'mfn_pct,' + r.input.mfn,
      'additional_duty_pct,' + r.input.extra,
      'duty_usd,' + r.duty.toFixed(2),
      'mpf_usd,' + r.mpf.amount.toFixed(2),
      'ltl_linehaul_usd,' + r.linehaul.toFixed(2),
      'fuel_surcharge_usd,' + r.fuel.toFixed(2),
      'accessorials_usd,' + r.input.accessorials.toFixed(2),
      'insurance_usd,' + r.insurance.toFixed(2),
      'brokerage_usd,' + r.broker.toFixed(2),
      'freight_per_unit_usd,' + r.freightPerUnit.toFixed(2),
      'landed_total_usd,' + r.landed.toFixed(2),
      'landed_per_unit_usd,' + r.perUnit.toFixed(2),
      'cbp_fee_year,' + FEES.fiscalYear
    ];
    return lines.join('\r\n');
  }

  function download(name, text) {
    var blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function loadExample() {
    $('cube').value = '180';
    $('weight').value = '2400';
    $('pieces').value = '4';
    $('freight').value = '980';
    $('accessorials').value = '150';
    $('fsc').value = '32';
    $('units').value = '240';
    $('unit-cost').value = '11.5';
    $('mfn').value = '6.5';
    $('extra-duty').value = '25';
    $('insurance').value = '40';
    $('broker').value = '175';
    render();
    $('status').textContent = 'Example loaded: 2,400 lb on 180 ft³, a $980 LTL quote plus liftgate, 24% duty on $2,760 of goods.';
  }

  function fromQuery() {
    if (!location.hash && !location.search) return false;
    var params = new URLSearchParams(location.hash ? location.hash.slice(1) : location.search);
    /* both spellings: the long names for a hand-written link, and the short
       ones the Tariff Desk's whole-shipment page sends (f/u/c/class) */
    var map = {
      cube: 'cube', weight: 'weight', freight: 'freight', units: 'units', cost: 'unit-cost',
      f: 'freight', u: 'units', c: 'unit-cost', w: 'weight', v: 'cube'
    };
    var used = false;
    Object.keys(map).forEach(function (k) {
      if (params.has(k)) {
        $(map[k]).value = params.get(k);
        used = true;
      }
    });
    if (params.has('class')) {
      $('status').textContent = 'Arrived with freight class ' + params.get('class') + ' from the Tariff Desk. Add the cube and weight to recheck it.';
    }
    return used;
  }

  function boot() {
    var fromLink = fromQuery();
    if (!fromLink) loadExample();
    else render();

    ['cube', 'weight', 'pieces', 'freight', 'accessorials', 'fsc', 'units', 'unit-cost', 'mfn', 'extra-duty', 'insurance', 'broker'].forEach(function (id) {
      $(id).addEventListener('input', render);
    });
    $('example-btn').addEventListener('click', loadExample);
    $('reset-btn').addEventListener('click', function () {
      ['cube', 'weight', 'pieces', 'freight', 'accessorials', 'fsc', 'units', 'unit-cost', 'mfn', 'extra-duty', 'insurance', 'broker'].forEach(function (id) {
        $(id).value = '';
      });
      render();
      $('status').textContent = 'Cleared.';
    });
    $('print-btn').addEventListener('click', function () { window.print(); });
    $('csv-btn').addEventListener('click', function () {
      var r = render();
      download('ltl-landed-cost-' + new Date().toISOString().slice(0, 10) + '.csv', csvText(r));
      $('status').textContent = 'CSV downloaded.';
    });

    document.documentElement.dataset.landedReady = '1';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.LC = { compute: compute, render: render, csv: function () { return csvText(compute()); }, loadExample: loadExample };
})();
