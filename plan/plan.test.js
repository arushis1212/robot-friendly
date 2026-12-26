'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { build, toCsv } = require('./plan.js');
const list = n => Array.from({ length: n }, (_, i) => 'Cap ' + (i + 1)).join('\n');
const points = Array.from({ length: 100 }, (_, i) => (-i / 10) + ', ' + (i / 20)).join('\n');
const short = { study: 'short', seed: 1729, names: list(10) };
const long = { study: 'long', seed: 1729, names: list(20) };
const arm = { ...long, study: 'handle', measurements: points };
const same = (rows, field) => new Set(rows.map(r => r[field])).size === 1;
const codes = rows => rows.map(r => r.setup).sort().join('');

test('same inputs reproduce the full schedule, changing the seed changes the order', () => {
  for (const options of [short, long, arm]) {
    const csv = toCsv(build(options));
    assert.equal(toCsv(build({ ...options })), csv);
    assert.notEqual(codesInOrder(options), codesInOrder({ ...options, seed: 1730 }));
  }
  function codesInOrder(options) {
    return build(options).rows.map(r => r.object + r.setup).join('/');
  }
});

for (const options of [short, long]) {
  test(options.study + ' towel study matches eight tries per roll, in two shuffled blocks', () => {
    const { rows } = build(options);
    const rounds = options.study === 'long' ? 2 : 1;
    assert.equal(rows.length, rounds === 1 ? 80 : 320);
    const rolls = new Map();
    for (let i = 0; i < rows.length; i += 8) {
      const eight = rows.slice(i, i + 8);
      const row = rows[i];
      assert.equal(codes(eight), 'ABCDEFGH');
      for (const key of ['object', 'round', 'directionDie', 'distanceDie', 'coin', 'line', 'mm']) assert.ok(same(eight, key));
      assert.equal(row.round, Math.floor(i / (rows.length / rounds)) + 1);
      assert.ok(row.directionDie >= 1 && row.directionDie <= 6);
      assert.ok(row.distanceDie >= 1 && row.distanceDie <= 6);
      assert.equal(row.line, Math.ceil(row.directionDie / 2));
      assert.equal(row.mm, 4 * Math.ceil(row.distanceDie / 2));
      assert.equal(codes(eight.slice(0, 4)), row.coin === 'Heads' ? 'CDGH' : 'ABEF');
      assert.equal(codes(eight.slice(4)), row.coin === 'Heads' ? 'ABEF' : 'CDGH');
      rolls.set(row.object + '/' + row.round, row.directionDie + ':' + row.distanceDie);
    }
    assert.equal(rolls.size, rows.length / 8);
    if (rounds === 2) assert.ok(list(20).split('\n').some(n => rolls.get(n + '/1') !== rolls.get(n + '/2')));
  });
}

test('arm uses four actual starts per object, each matched across A to F', () => {
  const { rows } = build(arm);
  assert.equal(rows.length, 480);
  for (const name of list(20).split('\n')) {
    const block = rows.filter(r => r.object === name);
    assert.equal(block.length, 24);
    const starts = [...new Set(block.map(r => r.source))];
    assert.equal(starts.length, 4);
    assert.equal(new Set(starts.map(id => Math.floor((id - 1) / 25))).size, 4);
    for (const id of starts) {
      const six = block.filter(r => r.source === id);
      assert.equal(codes(six), 'ABCDEF');
      assert.ok(six.every(r => r.x === -(id - 1) / 10 && r.y === (id - 1) / 20));
    }
  }
  const helpers = rows.filter(r => 'EF'.includes(r.setup));
  assert.ok(helpers.every((r, i) => r.helper === 1 + i % 2));
  assert.ok(rows.filter(r => !'EF'.includes(r.setup)).every(r => !r.helper));
});

test('selection uses distance, retains original line numbers, and accepts tab-separated signed values', () => {
  const reversed = points.split('\n').reverse().join('\n').replaceAll(', ', '\t');
  const rows = build({ ...arm, measurements: reversed }).rows;
  assert.ok(rows.every(r => r.x === -(100 - r.source) / 10 && r.y === (100 - r.source) / 20));
});

test('rehearsal uses no measured arm coordinates, is clearly marked and cannot be scored', () => {
  for (const study of ['short', 'long', 'handle']) {
    const plan = build({ study, seed: 1, example: true });
    assert.ok(plan.rows.every(r => r.x == null && r.y == null && r.source == null));
    assert.ok(plan.rows.every(r => r.result == null));
    const csv = toCsv(plan).trim().split('\r\n');
    assert.equal(csv.length, plan.rows.length + 1);
    assert.ok(csv.slice(1).every(r => r.startsWith('rehearsal,')));
    assert.doesNotMatch(csv[0], /result/);
  }
});

test('the schedule carries the side log, uses score-compatible names, and protects spreadsheet cells', () => {
  const names = short.names.replace('Cap 1\n', '=5+5\n').replace('Cap 2\n', '  Tall   "jar", green \n');
  const plan = build({ ...short, names });
  const csv = toCsv(plan);
  assert.match(csv, /^kind,test,try,setup,object,seed,/);
  assert.match(csv, /setup_seconds,attachment,reset,notes\r\n/);
  assert.match(csv, /schedule,towel,1,/);
  assert.match(csv, /,'=5\+5,/);
  assert.match(csv, /"Tall ""jar"", green"/);
  assert.ok(csv.trim().split('\r\n').slice(1).every(r => r.endsWith(',,,,')));
});

test('missing, malformed or duplicate inputs cannot produce a live schedule', () => {
  for (const seed of [0, '', '1e2', 1.5, 1_000_000_000, '2.0']) assert.throws(() => build({ ...short, seed }), /seed/i);
  assert.throws(() => build({ ...short, study: 'other' }), /study/i);
  for (const names of ['',list(9),list(11)]) assert.throws(() => build({ ...short, names }), /10/);
  assert.throws(() => build({ ...short, names: list(9) + '\n CAP   1' }), /duplicate|twice/i);
  assert.throws(() => build({ ...short, names: list(9) + '\n' + 'a'.repeat(61) }), /60/);
  for (const measurements of [undefined,'',points.slice(5),points + '\n1,2',points.replace('0, 0','1,'),points.replace('0, 0', 'a, b'),points.replace('0, 0','1,2,3')]) {
    assert.throws(() => build({ ...arm, measurements }), /100|line|pair/i);
  }
});

test('live names cannot hide duplicates with Unicode spelling or invisible characters', () => {
  for (const [a, b] of [['cap', 'ＣＡＰ'], ['café', 'CAFE\u0301'], ['Maße', 'MASSE'], ['cap', 'box\u200b']]) {
    assert.throws(() => build({ ...short, names: list(8) + '\n' + a + '\n' + b }), /twice|hidden/i);
  }
});

test('the first real schedule gets its own seed, preserved on return or explicit replay', () => {
  function page() {
    const elements = {};
    const element = () => ({ addEventListener(type, fn) { this['on' + type] = fn; },
      append() {}, replaceChildren() {}, setAttribute() {} });
    const document = { createElement: element, getElementById: id => elements[id] ??= element() };
    const get = document.getElementById;
    get('study').value = 'short';
    get('seed').value = '1729';
    get('example').checked = true;
    let draws = 0;
    const math = Object.create(Math);
    math.random = () => ++draws / 10;
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'),
      { Planner: require('./plan.js'), document, window: element(), Math: math });
    return get;
  }
  function real(get) {
    get('example').checked = false;
    get('mine').checked = true;
    get('form').oninput();
    get('mine').onchange();
    return Number(get('seed').value);
  }
  const first = page();
  const generated = real(first);
  assert.equal(generated, 100000000);
  first('example').checked = true;
  first('example').onchange();
  assert.equal(real(first), generated);
  const replay = page();
  replay('seed').value = '1729';
  replay('seed').oninput();
  assert.equal(real(replay), 1729);
});

test('the offline page cannot send or read results and offers accessible controls', () => {
  const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
  const page = read('index.html');
  const code = page + read('plan.js') + read('app.js') + read('plan.css');
  assert.doesNotMatch(code, /https?:|localStorage|innerHTML|XMLHttpRequest|fetch\(|WebSocket|sendBeacon/);
  assert.match(page, /role="alert"/);
  assert.match(read('plan.css'), /@media print/);
});
