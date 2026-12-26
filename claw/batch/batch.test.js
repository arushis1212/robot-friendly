'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { cases } = require('./plan.js');
const { run, csv, report } = require('./run.js');

test('the fixed comparison crosses three published cylinders, four set-ups and ten starts exactly once', () => {
  const all = cases();
  const fixed = all.filter(c => c.group === 'matched');
  assert.equal(all.length, 216);
  assert.equal(new Set(all.map(c => c.id)).size, all.length);
  assert.equal(fixed.length, 120);
  for (const [width,height,mass] of [[20,12,5],[25,25,20],[40,20,20]]) {
    for (const placement of [0,4,8,12]) {
      for (const bearing of placement ? [0,45,90] : [0]) {
        const four = fixed.filter(({ options: o }) =>
          o.width === width && o.height === height && o.mass === mass &&
          o.placement === placement && o.bearing === bearing);
        assert.equal(four.map(r => r.setup).sort().join(''), 'ABCD');
        for (const { setup, options: o } of four) {
          assert.equal(o.kit, 'CD'.includes(setup));
          assert.equal(o.dish, 'BD'.includes(setup));
          assert.deepEqual([o.mount,o.chute,o.aim,o.aimAngle,o.open,o.closed,o.depth,o.force,o.grip,o.surface,o.travel,o.release],
            [0,72,3,0,64,18,37,0.22,0.35,0.3,0.85,0]);
        }
      }
    }
  }
});

test('each diagnostic differs from its fixed reference only in the named setting', () => {
  const all = cases();
  const d = all.filter(r => r.group === 'sensitivity');
  assert.equal(d.length, 72);
  assert.equal(new Set(d.map(row => row.reference)).size, 9);
  for (const row of all.filter(r => r.group !== 'matched')) {
    const base = all.find(r => r.id === row.reference);
    assert.equal(base.group, 'matched');
    assert.equal(row.setup, base.setup);
    assert.deepEqual(Object.keys(row.options).filter(k => row.options[k] !== base.options[k]), [row.factor]);
    assert.equal(row.options.bearing, row.options.placement ? 45 : 0);
  }
  for (const [key,values] of Object.entries({force:[0.11,0.44],grip:[0.15,0.60],depth:[31,43],travel:[0.50,1.20]})) {
    for (const value of values) {
      const set = d.filter(r => r.factor === key && r.options[key] === value);
      assert.equal(set.length, 9);
      assert.ok(set.every(r => r.setup === 'D' && [0,8,12].includes(r.options.placement)));
      assert.equal(new Set(set.map(r => r.reference)).size, 9);
    }
  }
});

test('the separate depth control covers exactly A and B at cylinder mid-height', () => {
  const control = cases().filter(r => r.group === 'bare-depth');
  assert.equal(control.length,24);
  assert.equal(new Set(control.map(r => r.reference)).size,24);
  for (const row of control) {
    assert.ok('AB'.includes(row.setup));
    assert.equal(row.options.depth, 2 + row.options.height / 2);
  }
});

function fake(config, settings) {
  assert.deepEqual(settings, { record: false });
  return { config, summary: {
    outcome: 'no lift', lifted: false, carried: false, delivered: false, peakForce: 0,
    peakLift: 0, settledError: 1, ballError: config.kit ? 1 : null, releaseError: null,
    totalMass: config.mass, maxContact: 0, stop: config.depth, maxOverlap: 0.01,
    rim: false, blocked: false, clearedAt: null,
  }};
}

test('rows include controls, settings and unsuccessful runs, and the CSV quotes text', () => {
  const rows = run((options, settings) => {
    const response = fake(options, settings);
    response.summary.outcome = 'no, "grip"';
    return response;
  });
  const lines = csv(rows).trim().split(/\r?\n/);
  assert.equal(lines.length, 217);
  assert.match(lines[0], /setup/);
  assert.match(lines[0], /peakForce/);
  assert.match(lines[1], /"no, ""grip"""/);
  assert.doesNotMatch(lines[1], /null|undefined/);
  assert.match(report(rows), /0 \/ 30/);
});

test('malformed results, changed inputs and incomplete outputs fail visibly', () => {
  for (const change of [r => {r.config.depth = 0;}, r => {r.summary.peakLift = NaN;},
    r => {r.summary.maxOverlap = Infinity;},r => {r.summary.clearedAt = 1;},
    r => {r.summary.carried = true;}, r => {r.summary.maxContact = 4;},
    r => {r.summary.delivered = 'false';}, r => {delete r.summary.lifted;}]) {
    assert.throws(() => run((o, settings) => {
      const response = fake(o, settings);
      change(response);
      return response;
    }));
  }
  const rows = run(fake);
  assert.throws(() => report(rows.slice(1)));
  assert.throws(() => report([...rows.slice(1),rows[1]]));
});

test('matched gain and loss counts do not cancel even when totals match', () => {
  const rows = run(fake);
  // Alternate the two endpoints for one original and one changed case.
  const changed = rows.filter(r => r.group === 'sensitivity' && r.options.force === 0.11);
  rows.find(r => r.id === changed[0].reference).summary.delivered = true;
  changed[1].summary.delivered = true;
  const line = report(rows).split('\n').find(s => s.includes('0.22 → 0.11'));
  assert.ok(line.endsWith('| 1 / 9 | 1 / 9 | 1 | 1 |'));
});

test('the fixed table separates centred starts and the three misses', () => {
  const rows = run(fake);
  for (const row of rows) {
    row.summary.delivered = row.options.placement > 0 && row.setup === 'C';
  }
  const markdown = report(rows);
  assert.match(markdown, /\| 0 mm \| 0 \/ 3 \| 0 \/ 3 \| 0 \/ 3 \| 0 \/ 3 \|/);
  for (const mm of [4,8,12]) assert.ok(markdown.includes('| ' + mm + ' mm | 0 / 9 | 0 / 9 | 9 / 9 | 0 / 9 |'));
});

test('the CSV captures model defaults beyond the options under study', () => {
  const rows = run((options, settings) => fake({ ...options, hold: 1 }, settings));
  const header = csv(rows).split('\n')[0].split(',');
  assert.ok(header.includes('hold'));
  assert.equal(new Set(header).size, header.length);
});

test('diagnostics isolate off-centre runs, distinguish blocked requests and report the worst contact', () => {
  const rows = run(fake);
  const changed = rows.find(r => r.group === 'bare-depth' && r.setup === 'B');
  Object.assign(changed.summary, { rim: true, stop: 26, maxOverlap: 0.1234 });
  for (const row of rows) {
    if (row.setup === 'C') row.summary.ballError = row.options.placement || 45;
    if (row.setup === 'D' && row.group === 'sensitivity') row.summary.ballError = 80;
  }
  const text = report(rows);
  assert.match(text, /median.*8.00 mm.*1.00 mm/);
  assert.ok(text.includes('1 of 12') && text.includes('26.0 mm'));
  assert.ok(text.includes('0.123 mm') && text.includes(changed.id));
});
