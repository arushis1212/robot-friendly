'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { cases, rates, shapes } = require('./plan.js');
const { examples, assembly } = require('../physics.js');
const { collect, csv, report } = require('./run.js');

test('the same sixteen starts each receive four fixed and three single-change commands', () => {
  const plan = cases();
  assert.deepEqual(rates,[1200,2400]);
  assert.equal(plan.length,112);
  assert.equal(new Set(plan.map(row => row.id)).size,plan.length);
  for (const object of ['die','eraser','spool','cap']) {
    const { width,depth,height,mass } = examples[object];
    assert.deepEqual(shapes[object],{ width,frontToBack:depth,height,mass });
    for (const placement of [0,4,8,12]) {
      const rows = plan.filter(({ options:o }) => o.object === object && o.placement === placement);
      const setups = group => rows.filter(row => row.group === group).map(row => row.setup).sort().join('');
      assert.deepEqual([setups('fixed'),setups('mid'),setups('weak')],['ABCD','AB','D']);
      for (const { setup, group, reference, options:o } of rows) {
        assert.equal(o.bearing, placement === 0 ? 0 : 45);
        assert.equal(o.kit,'CD'.includes(setup));
        assert.equal(o.dish,'BD'.includes(setup));
        assert.deepEqual([o.depth,o.hold,o.force,o.aim,o.aimAngle], [group==='mid'?2+height/2:37, group==='weak'?0.25:1,0.22,3,0]);
        if (group === 'fixed') continue;
        const base = rows.find(r => r.id === reference);
        assert.equal(base.group,'fixed');
        assert.equal(base.setup,setup);
        assert.deepEqual(Object.keys(o).filter(k => o[k] !== base.options[k]),[group==='mid'?'depth':'hold']);
      }
    }
  }
});

function savedRows() {
  // All identifiers, outcome labels and scalar fields in this study are unquoted.
  const text = fs.readFileSync(path.join(__dirname,'runs.csv'),'utf8').replaceAll('\r\n','\n');
  const [header,...lines] = text.trimEnd().split('\n');
  const keys = header.split(',');
  const value = cell => {
    if (cell === '') return null;
    if (cell === 'true' || cell === 'false') return cell === 'true';
    return Number.isFinite(+cell) ? +cell : cell;
  };
  const rows = lines.map(line => {
    const fields = line.split(',');
    assert.equal(fields.length,keys.length);
    return Object.fromEntries(keys.map((key,i) => [key,value(fields[i])]));
  });
  assert.equal(csv(rows),text);
  return rows;
}

test('both resolutions match the planned inputs and reproduce the report including failures', () => {
  const rows = savedRows();
  const byId = new Map(rows.map(row => [row.id+'-'+row.hz,row]));
  assert.equal(byId.size, rows.length);
  assert.equal(rows.length,cases().length*rates.length);
  for (const { options,...labels } of cases()) {
    for (const hz of rates) {
      const row = byId.get(labels.id+'-'+hz);
      const expected = { ...labels, hz, iterations:12, ...options, ...shapes[options.object] };
      for (const [key,value] of Object.entries(expected)) {
        assert.equal(row[key],value==='' ? null : value,labels.id+' '+key);
      }
      assert.equal(row.totalMass,assembly(options).mass);
      assert.equal(row.delivered,row.outcome==='delivered');
      assert.equal(row.rim || row.blocked,row.stop > row.depth);
      assert.ok(!row.carried || row.lifted);
      assert.equal(row.maxContact > 0,row.peakForce > 0);
      assert.equal(row.ballError !== null,row.kit);
      assert.equal(row.clearedAt !== null,row.delivered);
      assert.equal(row.releaseError !== null,row.carried);
      assert.ok(row.opensAt > row.travel);
      if (row.delivered && row.clearedAt < row.opensAt) assert.equal(row.carried,false);
    }
  }
  // Replay the saved summaries through the same checks that guard report generation.
  let i = 0;
  collect((options, settings) => {
    const saved = rows[i++];
    assert.deepEqual(settings,{ hz:saved.hz, iterations:saved.iterations, record:false });
    for (const [key,val] of Object.entries(options)) assert.equal(val,saved[key]);
    const { opensAt, ...summary } = saved;
    return { config:{ ...options,...shapes[options.object] }, summary, times:{ 5:opensAt } };
  });
  assert.equal(i,rows.length);
  assert.equal(report(rows),fs.readFileSync(path.join(__dirname,'README.md'),'utf8').replaceAll('\r\n','\n'));
});

test('report detects stage changes with the same outcome and rejects missing or duplicate cases', () => {
  const rows = savedRows();
  assert.throws(() => report(rows.slice(1)));
  assert.throws(() => report([rows[1], ...rows.slice(1)]));
  const [a,b] = rows.filter(r => r.id === rows[0].id);
  Object.assign(a,{ outcome:'delivered', delivered:true, lifted:true, carried:false });
  Object.assign(b,{ outcome:'delivered', delivered:true, lifted:true, carried:true });
  const line = report(rows).split('\n').find(line => line.includes(a.id));
  assert.match(line,/delivered.*delivered.*carried/);
});

test('the runner rejects unexpected settings or invalid simulation outputs', () => {
  assert.throws(() => collect(() => ({ config:{}, summary:{} })),/input/i);
  assert.throws(() => collect(options => {
    const {width,height,mass} = examples[options.object];
    return { config:{ ...options,width,height,mass }, summary:{peakLift:NaN} };
  }),/result/i);
});
