'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { cases } = require('./batch/plan.js');
const { csv, report } = require('./batch/run.js');
const { assembly } = require('./physics.js');
const { pair, compare } = require('./compare.js');

const read = file => fs.readFileSync(path.join(__dirname,file), 'utf8').replaceAll('\r\n','\n');
const original = read('batch/all.csv');
const repeat = read('resolution.csv');

test('both saved batches cover the entire plan and use consistent inputs and outcomes', () => {
  const pairs = pair(original, repeat);
  assert.deepEqual(pairs.map(p => p.id), cases().map(c => c.id));
  for (const { id, options, summary: s } of pairs) {
    assert.equal(s.totalMass, assembly(options).mass, id);
    assert.equal(s.maxContact > 0, s.peakForce > 0, id);
    assert.equal(s.rim || s.blocked, s.stop > options.depth, id);
    assert.ok(s.stop >= options.depth, id);
    if (s.delivered) assert.ok(s.clearedAt > 0, id);
    if (!s.lifted && !s.delivered) {
      const failure = s.rim ? 'rim blocked' : s.blocked ? 'blocked descent' : s.maxContact ? 'lost grip' : 'missed';
      assert.equal(s.outcome, failure, id);
    }
  }
});

test('all three subsets and both Markdown reports regenerate from the saved rows', () => {
  const rows = pair(original, repeat).map(({ half, ...row }) => row);
  assert.equal(csv(rows), original);
  for (const name of new Set(cases().map(c => c.group))) {
    assert.equal(csv(rows.filter(r => r.group === name)), read('batch/' + name + '.csv'));
  }
  assert.equal(report(rows), read('batch/README.md'));
  assert.equal(compare(pair(original,repeat)), read('resolution.md'));
});

test('pair by case ID, reject missing, duplicated and malformed rows or changed inputs', () => {
  const [header,...lines] = repeat.trimEnd().split('\n');
  const file = rows => [header,...rows,''].join('\n');
  assert.deepEqual(pair(original,file([...lines].reverse())), pair(original,repeat));
  assert.throws(() => pair(original,file(lines.slice(1))));
  assert.throws(() => pair(original,file([lines[1],...lines.slice(1)])));
  for (const [key,value] of [['peak_lift_mm',''],['overlap_mm','NaN'],['lifted','yes'],['outcome_2400','unknown']]) {
    const first = lines[0].split(',');
    first[header.split(',').indexOf(key)] = value;
    assert.throws(() => pair(original,file([first.join(','),...lines.slice(1)])));
  }
  const full = original.split('\n');
  const inputs = full[1].split(',');
  inputs[full[0].split(',').indexOf('aim')] = '0.001';
  full[1] = inputs.join(',');
  assert.throws(() => pair(full.join('\n'),repeat));
});

test('the comparison shows even a changed lift with the same delivery outcome', () => {
  const rows = pair(original, repeat);
  for (const row of rows) row.half = { ...row.summary };
  const row = rows[0];
  Object.assign(row.summary, { outcome:'delivered', lifted:true, carried:true, delivered:true });
  Object.assign(row.half, { outcome:'delivered', lifted:false, carried:false, delivered:true });
  const text = compare(rows);
  const line = text.split('\n').find(line => line.includes(row.id));
  assert.match(line, /delivered.*delivered/);
  assert.match(line, /lifted/);
  assert.match(line, /carried/);
  row.half = { ...row.summary, outcome:'chute miss', delivered:false };
  assert.match(compare(rows).split('\n').find(line => line.includes(row.id)), /delivered.*chute miss/);
});
