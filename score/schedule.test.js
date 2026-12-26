'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Planner = require('../plan/plan.js');
const Score = require('./score.js');
const Schedule = require('./schedule.js');

function plan(study, extras = {}) {
  const names = Array.from({ length: Planner.studies[study].count }, (_, i) => 'Sample ' + i);
  const points = Array.from({ length: 100 }, (_, i) => [9 - i / 9, i % 3 - 1].join(','));
  return Planner.build({ study, names: names.join('\n'), measurements: points.join('\n'), seed: 1729, ...extras });
}
const read = (study, extras) => Schedule.read(Planner.toCsv(plan(study, extras)));
const scores = list => list.map(({ setup, object }) => ({ setup, object, result: 'lose' }));

for (const [study, count] of [['short', 80], ['long', 320], ['handle', 480]]) {
  test(study + ' loads the original order, resumes at any try, and never scores past the end', () => {
    const original = plan(study);
    const loaded = Schedule.read('\uFEFF' + Planner.toCsv(original));
    assert.equal(loaded.testId, original.test);
    assert.equal(loaded.seed, 1729);
    assert.deepEqual(loaded.rows, original.rows);
    const tries = scores(loaded.rows);
    const current = Schedule.next(loaded, tries.slice(0, count - 1));
    assert.deepEqual(current.row, loaded.rows.at(-1));
    assert.equal(Schedule.next(loaded, tries).complete, true);
    assert.ok(Schedule.next(loaded, tries.concat(tries[0])).error);
    assert.deepEqual(Schedule.next(loaded, tries.slice(0, -1)), current);
    assert.throws(() => read(study, { example: true }), /rehearsal/i);
  });
}

test('awkward names and quoted notes survive without promoting notes to results', () => {
  const names = ['"Cap", hot', '=4*4', "'=4*4", '<b>Test</b>', '-1', '@me', 'spool', 'Crème', 'wax', 'a'.repeat(60)].join('\n');
  const original = plan('short', { names });
  const csv = Planner.toCsv(original).replace(',,,,\r\n', ',12,ok,no,"one, two"\r\n');
  const loaded = Schedule.read(csv);
  assert.deepEqual(loaded.rows, original.rows);
  assert.ok(!loaded.rows.some(r => r.notes || r.result));
  assert.deepEqual(Score.fromCsv(Score.toCsv(scores(loaded.rows), Score.SETTINGS.tests.towel)).tries, scores(loaded.rows));
});

test('rejects wrong format, missing rows, mixed tests, wrong dice, shuffled groups or duplicate names', () => {
  const csv = Planner.toCsv(plan('short'));
  const rows = csv.trim().split('\r\n');
  for (const bad of ['', null, 'test,try,setup,object,result', csv.replace(/,notes/, ',result'),
    rows.slice(0, -1).join('\n'), csv + rows[1], csv.replace('schedule', 'rehearsal'),
    csv.replace('schedule', 'sched"ule"'), csv.replace('schedule', '"schedule'),
    csv.replace('Sample 1,', 'Sample 2,'), csv.replaceAll('Sample 1,', 'sAmPlE 2,'),
    csv.replaceAll('Sample 1,', 'ＳＡＭＰＬＥ 2,'), csv.replaceAll('Sample 1,', 'Sample\u200b 1,'),
    csv.replace('Sample 1,', 'a'.repeat(61) + ','), csv.replace('Sample 1,', ','),
    csv.replace('towel,1,', 'handle,1,'), csv.replace('towel,2,', 'towel,4,'),
    csv.replace('1729', '0'), csv.replaceAll('1729', '98765'), csv.replace('1729,1,', '1729,2,'),
    csv.replace(/,1,\d,\d,/, ',1,7,1,'), csv.replace(/Heads|Tails/, 'Maybe'),
    csv.replace('schedule,towel,1,', 'schedule,towel,1,extra,')]) {
    assert.throws(() => Schedule.read(bad), /schedule|row|rehearsal|seed|object|CSV|planner/i);
  }
});

test('arm requires valid coordinates, measurement IDs, matching repeats and correct helpers', () => {
  const csv = Planner.toCsv(plan('handle'));
  const rows = csv.split('\r\n').map(line => line.split(','));
  for (const [column, wrong] of [[12,'5'], [13,'101'], [14,'NaN'], [15,''], [15,'Infinity'], [14,'0x10'], [14,'93'], [16,'3']]) {
    const changed = rows.map(row => row.slice());
    changed[1][column] = wrong;
    assert.throws(() => Schedule.read(changed.map(line => line.join(',')).join('\n')));
  }
  const same = rows.map(row => row.slice());
  for (const row of same.slice(1,-1)) row[13]='9';
  assert.throws(() => Schedule.read(same.map(row => row.join(',')).join('\n')));
  const flat = Array(100).fill('0,0').join('\n');
  assert.equal(read('handle', { measurements: flat }).rows.length, 480);
});

test('the saved scores must be an exact prefix, and a rejected file never alters them', () => {
  const file = read('long');
  for (const change of [{ setup: 'X' }, { object: 'other' }]) {
    const previous = scores(file.rows.slice(0, 3));
    Object.assign(previous[1], change);
    const stored = JSON.stringify(previous);
    assert.match(Schedule.next(file, previous).error, /try 2/i);
    assert.equal(JSON.stringify(previous), stored);
  }
});

test('directions name the placement, player and retry rule', () => {
  for (const study of ['long','handle']) {
    const file = read(study);
    for (const row of file.rows) {
      const text = Schedule.instructions(file.testId, row);
      if (study === 'long') {
        assert.match(text, new RegExp('Line ' + row.line + '.*' + row.mm + ' mm'));
        assert.match(text, 'ABCD'.includes(row.setup) ? /towel on.*fixed/i : /towel off.*40 seconds/i);
      } else {
        assert.ok(text.includes('X ' + row.x) && text.includes('Y ' + row.y));
        assert.match(text, row.helper ? new RegExp('Helper ' + row.helper + '.*second') : /fixed.*one grab/i);
        if (row.helper) {
          assert.match(text, /one minute|60 seconds/);
          assert.match(text, /arm (is )?stopped/);
        }
      }
    }
  }
});

test('wait for every planned set-up even after refresh, and keep 80 trials a preview', () => {
  for (const study of ['short','long','handle']) {
    const file = read(study);
    const test = Score.SETTINGS.tests[file.testId];
    const tries = scores(file.rows);
    assert.match(Schedule.waiting(test, tries.slice(0,-1), file), /preview|remain/i);
    assert.match(Schedule.waiting(test, tries.slice(0,-1)), /remain/i);
    if (study === 'short') assert.match(Schedule.waiting(test, tries, file), /preview/i);
    else {
      assert.equal(Schedule.waiting(test, tries, file), '');
      assert.match(Schedule.waiting(test, tries.map(r => ({ ...r, object: 'cap' }))), /preliminary.*20/i);
      assert.match(Schedule.waiting(test, [...tries, tries[0]]), /preliminary.*20/i);
    }
  }
});

test('runs from local scripts without module globals or network access', () => {
  const context = vm.createContext({});
  for (const name of ['../plan/plan.js', 'score.js', 'schedule.js']) {
    const source = fs.readFileSync(path.join(__dirname, name), 'utf8');
    assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|sendBeacon|innerHTML|document\.write/);
    vm.runInContext(source, context);
  }
  context.csv = Planner.toCsv(plan('short'));
  assert.equal(vm.runInContext('Schedule.read(csv).rows.length', context), 80);
});

test('the page separates scheduled and manual scoring and links both offline tools', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.match(html, /href="\.\.\/plan\/index\.html"/);
  assert.match(html, /href="\.\.\/index\.html"/);
  assert.match(html, /src="\.\.\/plan\/plan\.js"/);
  assert.match(html, /src="schedule\.js"/);
  assert.match(html, /Load schedule CSV/);
  assert.match(html, /id="schedule-load"[^>]*disabled/);
  assert.match(html, /planPicker\.addEventListener\('change'[\s\S]*panels\[test\.id\]\.update\(\);?\)[\s\S]*planButton\.disabled = false;/);
  assert.match(html, /Return to manual/);
  assert.match(html, /Schedule\.next/);
  assert.match(html, /Schedule\.waiting/);
});
