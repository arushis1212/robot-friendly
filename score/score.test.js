'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const Score = require('./score.js');

const { towel, handle } = Score.SETTINGS.tests;

function near(actual, expected, tolerance = 0.0005) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected about ${expected}, got ${actual}`
  );
}

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/** Makes frozen tries: makeTries({ D: [38, 2] }) is 38 wins and 2 losses in set-up D. */
function makeTries(plan) {
  return deepFreeze(
    Object.entries(plan).flatMap(([setup, [wins, losses, secondWins = 0]]) => [
      ...Array.from({ length: wins }, () => ({ setup, object: 'cap', result: 'win' })),
      ...Array.from({ length: losses }, () => ({ setup, object: 'cap', result: 'lose' })),
      ...Array.from({ length: secondWins }, () => ({ setup, object: 'cap', result: 'second-win' })),
    ])
  );
}

/** Give each of 20 objects its planned turns, filling unrelated set-ups with losses. */
function studyTries(test, plan) {
  const perObject = test.plannedTries / 20;
  return deepFreeze(Score.setupsOf(test).flatMap(({ id }) =>
    makeTries({ [id]: plan[id] ?? [0, test.plannedTries] }).map((row, i) =>
      ({ ...row, object: 'item ' + Math.floor(i / perObject) }))));
}

function statusOf(result, lineId) {
  return result.lines.find((line) => line.id === lineId).status;
}

describe('settings', () => {
  test('towel test has eight set-ups and the three agreed pass lines', () => {
    assert.deepEqual(Score.setupsOf(towel).map((s) => s.id), [...'ABCDEFGH']);
    assert.equal(towel.plannedTries, 40);
    assert.deepEqual(
      towel.passLines.map((line) => [line.kind, line.setup || line.better, line.worse || line.bestOf, line.atLeast]),
      [['share', 'D', undefined, 95], ['gap', 'D', 'A', 40], ['gap-to-best', 'D', ['A', 'B'], 10]]
    );
  });

  test('towel test uses the version 2 set-up names, the same with the towel on and off', () => {
    const names = [
      'Bare object, flat floor',
      'Bare object, the dish that fits it best',
      'Foot and ball, flat floor',
      'Foot and ball, main dish',
    ];
    assert.deepEqual(towel.groups.map((group) => group.setups.map((s) => s.name)), [names, names]);
  });

  test('towel line 3 says what a miss means', () => {
    assert.equal(
      towel.passLines[2].ifFails,
      'The product half of the idea was not shown. The place may do most of the work.'
    );
  });

  test('handle test has six set-ups and six pass lines, four of them for the headline', () => {
    assert.deepEqual(Score.setupsOf(handle).map((s) => s.id), [...'ABCDEF']);
    assert.equal(handle.plannedTries, 80);
    assert.equal(handle.passLines.length, 6);
    assert.deepEqual(handle.passLines.filter((l) => l.headline).map((l) => l.id), ['1', '2', '3', '4']);
  });

  test('only the set-ups with a person helping allow a second grab', () => {
    const allowed = Object.values(Score.SETTINGS.tests).flatMap((t) =>
      Score.setupsOf(t).filter((s) => s.allowsSecondGrab).map((s) => t.id + s.id)
    );
    assert.deepEqual(allowed, ['handleE', 'handleF']);
  });

  test('every pass line and comparison names a real set-up', () => {
    for (const t of Object.values(Score.SETTINGS.tests)) {
      const ids = Score.setupsOf(t).map((s) => s.id);
      const named = [...t.passLines, ...t.alsoShown].flatMap((l) => Score.setupsInLine(l));
      named.forEach((id) => assert.ok(ids.includes(id), `${t.id} has no set-up ${id}`));
    }
  });

  test('settings cannot be changed by accident', () => {
    assert.throws(() => { towel.passLines[0].atLeast = 50; }, TypeError);
    assert.throws(() => { towel.passLines.push({}); }, TypeError);
  });
});

describe('tally', () => {
  const tries = makeTries({ A: [3, 2], D: [4, 0], E: [5, 1, 2] });

  test('counts only the set-up asked for', () => {
    assert.deepEqual(Score.tally(tries, 'A'), { wins: 3, tries: 5 });
    assert.deepEqual(Score.tally(tries, 'D'), { wins: 4, tries: 4 });
  });

  test('gives zeros for a set-up with no tries', () => {
    assert.deepEqual(Score.tally(tries, 'B'), { wins: 0, tries: 0 });
  });

  test('a second-grab win counts as a win only when asked', () => {
    assert.deepEqual(Score.tally(tries, 'E'), { wins: 5, tries: 8 });
    assert.deepEqual(Score.tally(tries, 'E', true), { wins: 7, tries: 8 });
  });
});

describe('wilsonRange', () => {
  test('38 of 40 gives about 83.5 to 98.6 percent', () => {
    // By hand, z = 1.96: centre (0.95 + 3.8415/80) / 1.09604 = 0.91057, half-width 0.07561
    const { low, high } = Score.wilsonRange(38, 40);
    near(low, 0.83496);
    near(high, 0.98618);
  });

  test('76 of 80 gives about 88 to 98 percent', () => {
    const { low, high } = Score.wilsonRange(76, 80);
    near(low, 0.8784);
    near(high, 0.9804);
  });

  test('10 of 10 stops exactly at 1 and starts at 10 / (10 + z squared)', () => {
    const { low, high } = Score.wilsonRange(10, 10);
    near(low, 10 / 13.8415);
    assert.equal(high, 1);
  });

  test('0 of 10 mirrors 10 of 10', () => {
    const { low, high } = Score.wilsonRange(0, 10);
    assert.equal(low, 0);
    near(high, 3.8415 / 13.8415);
  });

  test('no tries means anything is possible', () => {
    assert.deepEqual(Score.wilsonRange(0, 0), { low: 0, high: 1 });
  });

  test('refuses counts that make no sense', () => {
    for (const [wins, tries] of [[5, 4], [-1, 4], [1.5, 4], ['3', 4], [0, NaN]]) {
      assert.throws(() => Score.wilsonRange(wins, tries), RangeError);
    }
  });
});

describe('perfectRunsNeeded', () => {
  test('59 perfect runs show 95 percent, because 0.95^59 is the first below 0.05', () => {
    assert.equal(Score.perfectRunsNeeded(0.95), 59);
    assert.ok(0.95 ** 59 <= 0.05 && 0.95 ** 58 > 0.05);
  });

  test('gives the known values for 90 and 99 percent', () => {
    assert.equal(Score.perfectRunsNeeded(0.9), 29);
    assert.equal(Score.perfectRunsNeeded(0.99), 299);
  });

  test('refuses 0, 1 and anything outside', () => {
    for (const value of [0, 1, -0.5, 1.2, NaN, '0.95']) {
      assert.throws(() => Score.perfectRunsNeeded(value), RangeError);
    }
  });
});

describe('compareSetups', () => {
  test('matches the published example: 56 of 70 against 48 of 80', () => {
    // Newcombe 1998, method 10: 0.0524 to 0.3339
    const result = Score.compareSetups({ wins: 56, tries: 70 }, { wins: 48, tries: 80 });
    assert.equal(result.gap, 20);
    near(result.low, 5.24, 0.01);
    near(result.high, 33.39, 0.01);
  });

  test('10 of 10 against 0 of 10 gives 60.75 to 100 points', () => {
    const result = Score.compareSetups({ wins: 10, tries: 10 }, { wins: 0, tries: 10 });
    assert.equal(result.gap, 100);
    near(result.low, 60.75, 0.01);
    assert.equal(result.high, 100);
  });

  test('swapping the two set-ups flips the range', () => {
    const a = { wins: 30, tries: 40 };
    const b = { wins: 22, tries: 35 };
    const forward = Score.compareSetups(a, b);
    const back = Score.compareSetups(b, a);
    near(forward.gap, -back.gap, 1e-9);
    near(forward.low, -back.high, 1e-9);
    near(forward.high, -back.low, 1e-9);
  });

  test('a gap of exactly 40 points is exactly 40, with no rounding slip', () => {
    // 0.95 - 0.55 is 0.3999... in floating point
    assert.ok((0.95 - 0.55) * 100 < 40);
    assert.equal(Score.compareSetups({ wins: 38, tries: 40 }, { wins: 22, tries: 40 }).gap, 40);
  });

  test('says nothing when either side has no tries', () => {
    assert.equal(Score.compareSetups({ wins: 0, tries: 0 }, { wins: 4, tries: 5 }), null);
    assert.equal(Score.compareSetups({ wins: 4, tries: 5 }, { wins: 0, tries: 0 }), null);
  });
});

describe('verdict on the towel test', () => {
  test('waits with no tries at all', () => {
    const result = Score.verdict([], towel);
    assert.equal(result.overall, 'waiting');
    assert.ok(result.lines.every((line) => line.status === 'waiting' && line.value === null));
  });

  test('waits until every set-up in a line has its planned tries', () => {
    const result = Score.verdict(makeTries({ D: [39, 0], A: [10, 30] }), towel);
    assert.equal(statusOf(result, '1'), 'waiting');
    assert.equal(statusOf(result, '2'), 'waiting');
    assert.equal(result.lines[0].value, 100);
    assert.deepEqual(result.lines[0].stillNeeded, [{ setup: 'D', tries: 1 }]);
  });

  test('passes at exactly 95 percent, 40 points and 10 points', () => {
    const result = Score.verdict(studyTries(towel, { D: [38, 2], A: [22, 18], B: [34, 6] }), towel);
    assert.deepEqual(result.lines.map((line) => line.status), ['pass', 'pass', 'pass']);
    assert.equal(result.overall, 'pass');
  });

  test('one win fewer fails', () => {
    const result = Score.verdict(studyTries(towel, { D: [37, 3], A: [22, 18], B: [34, 6] }), towel);
    assert.deepEqual(result.lines.map((line) => line.status), ['fail', 'fail', 'fail']);
    assert.equal(result.overall, 'fail');
  });

  test('even a clear miss is provisional while other set-ups are missing', () => {
    const result = Score.verdict(makeTries({ D: [30, 10] }), towel);
    assert.equal(result.lines[0].value, 75);
    assert.equal(statusOf(result, '1'), 'waiting');
    assert.equal(statusOf(result, '2'), 'waiting');
    assert.equal(result.overall, 'waiting');
  });

  test('a pass says whether the whole honest range is past the line', () => {
    const lucky = Score.verdict(studyTries(towel, { D: [38, 2] }), towel).lines[0];
    assert.equal(lucky.status, 'pass');
    assert.equal(lucky.isRangeClear, false);
    const sure = Score.verdict(studyTries(towel, { D: [40, 0], A: [2, 38] }), towel).lines[1];
    assert.equal(sure.isRangeClear, true);
  });
});

describe('towel line 3: D against the better of A and B', () => {
  const lineThree = (plan) => Score.verdict(plan.A && plan.B && plan.D
    ? studyTries(towel, plan) : makeTries(plan), towel).lines[2];

  test('uses B when B won more, and passes at exactly 10 points', () => {
    const line = lineThree({ D: [38, 2], A: [22, 18], B: [34, 6] });
    assert.deepEqual([line.comparedWith, line.isLevel, line.value, line.status], ['B', false, 10, 'pass']);
  });

  test('uses A when A won more, even if D beats B easily', () => {
    const line = lineThree({ D: [38, 2], A: [35, 5], B: [10, 30] });
    assert.deepEqual([line.comparedWith, line.value, line.status], ['A', 7.5, 'fail']);
  });

  test('goes by share of wins, not by number of wins', () => {
    const line = lineThree({ D: [40, 0], A: [30, 10], B: [32, 28] });
    assert.deepEqual([line.comparedWith, line.value], ['A', 25]);
  });

  test('a level score uses the first one and says so', () => {
    const line = lineThree({ D: [40, 0], A: [20, 20], B: [20, 20] });
    assert.deepEqual([line.comparedWith, line.isLevel, line.value], ['A', true, 50]);
  });

  test('is not judged until A, B and D all have their planned tries', () => {
    const full = { D: [40, 0], A: [10, 30], B: [20, 20] };
    assert.equal(lineThree(full).status, 'pass');
    for (const [setup, oneShort] of [['A', [10, 29]], ['B', [20, 19]], ['D', [39, 0]]]) {
      const line = lineThree({ ...full, [setup]: oneShort });
      assert.equal(line.status, 'waiting', setup);
      assert.deepEqual(line.stillNeeded, [{ setup, tries: 1 }]);
    }
  });

  test('a clear miss against A still waits for B', () => {
    const line = lineThree({ D: [20, 20], A: [40, 0] });
    assert.equal(line.status, 'waiting');
    assert.deepEqual(line.stillNeeded, [{ setup: 'B', tries: 40 }]);
  });

  test('shows no gap until all three have a try, because the better one is not known', () => {
    const line = lineThree({ D: [5, 0], A: [2, 3] });
    assert.deepEqual([line.value, line.low, line.high, line.comparedWith], [null, null, null, null]);
    assert.equal(lineThree({ A: [2, 3], B: [1, 1] }).value, null);
  });

  test('gives the same range as comparing D with that set-up directly', () => {
    const line = lineThree({ D: [38, 2], A: [22, 18], B: [30, 10] });
    const direct = Score.compareSetups({ wins: 38, tries: 40 }, { wins: 30, tries: 40 });
    assert.deepEqual([line.low, line.high], [direct.low, direct.high]);
  });
});

describe('verdict on the handle test', () => {
  const good = { A: [52, 28], B: [64, 16], C: [56, 24], D: [79, 1], E: [72, 4, 4], F: [79, 1] };

  test('passes the four headline lines when results are strong', () => {
    const result = Score.verdict(studyTries(handle, good), handle);
    ['1', '2', '3', '4', '5', '6'].forEach((id) => assert.equal(statusOf(result, id), 'pass', `line ${id}`));
    assert.equal(result.overall, 'pass');
  });

  test('lines 5 and 6 can fail without sinking the headline', () => {
    const result = Score.verdict(studyTries(handle, { ...good, B: [78, 2], C: [78, 2] }), handle);
    assert.equal(statusOf(result, '5'), 'fail');
    assert.equal(statusOf(result, '6'), 'fail');
    assert.equal(result.overall, 'pass');
  });

  test('line 2 needs the whole range above zero, not just a better score', () => {
    const result = Score.verdict(studyTries(handle, { ...good, A: [66, 14], E: [72, 8] }), handle);
    const line = result.lines.find((l) => l.id === '2');
    assert.equal(line.value, 7.5);
    assert.ok(line.low < 0);
    assert.equal(line.status, 'fail');
  });

  test('line 3 fails when eyes could still add 10 points', () => {
    const result = Score.verdict(studyTries(handle, { ...good, D: [76, 4], F: [80, 0] }), handle);
    const line = result.lines.find((l) => l.id === '3');
    assert.ok(line.value < 10 && line.high > 10);
    assert.equal(line.status, 'fail');
  });

  test('line 3 counts first grabs only, so a second-grab win in F is not a win there', () => {
    const plan = { ...good, D: [76, 4], F: [76, 0, 4] };
    const line = Score.verdict(studyTries(handle, plan), handle).lines[2];
    assert.equal(line.value, 0); // 76 of 80 against 76 of 80
    assert.equal(line.status, 'pass');
    const withSeconds = Score.compareSetups({ wins: 80, tries: 80 }, { wins: 76, tries: 80 });
    near(withSeconds.high, 12.2, 0.05); // counting second grabs would miss the line, so the words must say which is used
  });

  test('every line about a set-up with second grabs says which grabs it counts', () => {
    const allowing = Score.setupsOf(handle).filter((s) => s.allowsSecondGrab).map((s) => s.id);
    const lines = handle.passLines.filter((l) => Score.setupsInLine(l).some((id) => allowing.includes(id)));
    assert.deepEqual(lines.map((l) => l.id), ['2', '3', '4']);
    lines.forEach((l) => assert.match(l.text, l.countSecondGrabs ? /second grabs counted/ : /on first grabs/, `line ${l.id}`));
  });

  test('line 4 counts second grabs and line 2 does not', () => {
    const lines = Score.verdict(studyTries(handle, { ...good, D: [76, 4], E: [60, 0, 20] }), handle).lines;
    assert.equal(lines[1].value, 10); // 60 of 80 against 52 of 80
    assert.equal(lines[3].value, -5); // 76 of 80 against 80 of 80
    assert.equal(lines[3].status, 'fail'); // its low end is past 10 points behind
  });
});

describe('words', () => {
  test('the range is rounded outwards, never to look better', () => {
    assert.equal(Score.rangeInWords(38, 40), 'Approximate 95% range of 83 to 99 percent.');
  });

  test('an empty set-up says so', () => {
    assert.equal(Score.rangeInWords(0, 0), 'No tries yet.');
  });

  test('gap ranges keep their signs and round outwards', () => {
    assert.equal(Score.roundOutward(-3.2, 7.1).low, -4);
    assert.equal(Score.roundOutward(-3.2, 7.1).high, 8);
    assert.ok(Object.is(Score.roundOutward(-0, -0.5).high, 0));
    assert.deepEqual(Score.roundOutward(100 * 0.07, 7.000000000000001), { low: 7, high: 7 });
  });
});

describe('comparisonInWords', () => {
  const [, lineTwo, lineThree] = towel.passLines;
  const say = (line, plan) => Score.comparisonInWords(line, Score.measureLine(makeTries(plan), line));

  test('says which of A and B was used, and why', () => {
    assert.equal(say(lineThree, { D: [9, 1], A: [2, 8], B: [5, 5] }), 'B is used because it won a bigger share than A.');
    assert.equal(say(lineThree, { D: [9, 1], A: [6, 4], B: [5, 5] }), 'A is used because it won a bigger share than B.');
    assert.equal(say(lineThree, { D: [9, 1], A: [5, 5], B: [5, 5] }), 'A and B won the same share, so A is used.');
  });

  test('says nothing when there is no choice to explain', () => {
    assert.equal(say(lineTwo, { D: [9, 1], A: [2, 8] }), '');
    assert.equal(say(lineThree, { D: [9, 1], A: [2, 8] }), '');
  });
});

describe('cleanObjectName', () => {
  test('tidies spaces, line breaks and hidden characters', () => {
    assert.equal(Score.cleanObjectName('  tea\n\tlight \u0007 '), 'tea light');
  });

  test('cuts long names without splitting a character', () => {
    const cleaned = Score.cleanObjectName('é'.repeat(100));
    assert.equal(Array.from(cleaned).length, Score.SETTINGS.maxObjectName);
  });

  test('anything that is not text becomes an empty name', () => {
    assert.equal(Score.cleanObjectName(undefined), '');
    assert.equal(Score.cleanObjectName({}), '');
  });
});

describe('toCsv and fromCsv', () => {
  const HEADER = 'test,try,setup,object,result';

  test('writes one plain row per try', () => {
    const tries = deepFreeze([
      { setup: 'D', object: 'tea light', result: 'win' },
      { setup: 'A', object: '', result: 'lose' },
    ]);
    assert.equal(
      Score.toCsv(tries, towel),
      `${HEADER}\r\ntowel,1,D,tea light,win\r\ntowel,2,A,,lose\r\n`
    );
  });

  test('awkward names survive the round trip', () => {
    const names = ['a, b', 'the "big" cap', '<img src=x onerror=alert(1)>', '=1+1', "'=1+1", '-5', '@me', "'tis", 'café'];
    const tries = deepFreeze(names.map((object) => ({ setup: 'E', object, result: 'second-win' })));
    const loaded = Score.fromCsv(Score.toCsv(tries, handle));
    assert.deepEqual(loaded.errors, []);
    assert.equal(loaded.testId, 'handle');
    assert.deepEqual(loaded.tries, tries);
  });

  test('names that look like formulas are made harmless for spreadsheets', () => {
    const csv = Score.toCsv([{ setup: 'A', object: '=HYPERLINK(1)', result: 'win' }], towel);
    assert.match(csv, /,'=HYPERLINK\(1\),/);
  });

  test('reads files with a byte mark, plain line ends, quotes and blank last lines', () => {
    const loaded = Score.fromCsv(`\uFEFF${HEADER}\n"towel","1","D","tea ""light""","win"\n\n`);
    assert.deepEqual(loaded.errors, []);
    assert.deepEqual(loaded.tries, [{ setup: 'D', object: 'tea "light"', result: 'win' }]);
  });

  const bad = [
    ['an empty file', '', /empty/],
    ['something that is not text', null, /empty/],
    ['wrong columns', 'a,b\n1,2', /first line/],
    ['only a header', HEADER, /no tries/],
    ['a missing column', `${HEADER}\ntowel,1,D,win`, /line 2.*5 columns/i],
    ['an unknown test', `${HEADER}\nsock,1,D,cap,win`, /line 2.*test/i],
    ['a built-in name used as a test', `${HEADER}\nconstructor,1,D,cap,win`, /line 2.*test/i],
    ['two tests in one file', `${HEADER}\ntowel,1,D,cap,win\nhandle,2,D,cap,win`, /line 3.*same test/i],
    ['an unknown set-up', `${HEADER}\nhandle,1,H,cap,win`, /line 2.*set-up/i],
    ['an unknown result', `${HEADER}\ntowel,1,D,cap,maybe`, /line 2.*result/i],
    ['a second grab where none is allowed', `${HEADER}\ntowel,1,D,cap,second-win`, /line 2.*result/i],
    ['a missing try', `${HEADER}\ntowel,1,D,cap,win\ntowel,3,D,cap,win`, /line 3.*2/i],
    ['a name that is too long', `${HEADER}\ntowel,1,D,${'x'.repeat(61)},win`, /line 2.*name/i],
    ['a quote that never closes', `${HEADER}\ntowel,1,D,"cap,win`, /quote/],
  ];
  for (const [label, text, message] of bad) {
    test(`refuses ${label} and loads nothing`, () => {
      const loaded = Score.fromCsv(text);
      assert.deepEqual(loaded.tries, []);
      assert.match(loaded.errors.join('\n'), message);
    });
  }

  test('refuses a file with far too many rows', () => {
    const row = { setup: 'A', object: '', result: 'win' };
    const tries = Array.from({ length: Score.SETTINGS.maxTries + 1 }, () => row);
    assert.match(Score.fromCsv(Score.toCsv(tries, towel)).errors[0], /too many/i);
  });
});

describe('checkTries, for results kept in the browser', () => {
  test('accepts good tries', () => {
    assert.deepEqual(Score.checkTries(makeTries({ A: [1, 1] }), towel), []);
  });

  test('refuses anything else', () => {
    for (const value of [null, 'x', {}, [null], [{ setup: 'A' }], [{ setup: 'Z', object: '', result: 'win' }]]) {
      assert.ok(Score.checkTries(value, towel).length > 0);
    }
  });
});

describe('results saved before version 2 of the towel test', () => {
  test('an old CSV with every towel set-up still loads', () => {
    const rows = [...'ABCDEFGH'].map((setup, i) => `towel,${i + 1},${setup},bottle cap,${i % 2 ? 'win' : 'lose'}`);
    const loaded = Score.fromCsv(['test,try,setup,object,result', ...rows, ''].join('\r\n'));
    assert.deepEqual(loaded.errors, []);
    assert.equal(loaded.tries.length, 8);
    assert.deepEqual(loaded.tries[1], { setup: 'B', object: 'bottle cap', result: 'win' });
  });

  test('old results kept in the browser are still accepted', () => {
    const saved = JSON.parse(
      '{"towel":[{"setup":"B","object":"cap","result":"win"},{"setup":"H","object":"","result":"lose"}],'
      + '"handle":[{"setup":"E","object":"cup","result":"second-win"}]}'
    );
    assert.deepEqual(Score.checkTries(saved.towel, towel), []);
    assert.deepEqual(Score.checkTries(saved.handle, handle), []);
  });

  test('the page still looks for them under the same name', () => {
    const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
    assert.match(html, /STORE_KEY = 'robot-friendly-scores-v1'/);
  });
});

describe('the files themselves', () => {
  test('score.js also works from a plain script tag, where there is no module', () => {
    const source = fs.readFileSync(path.join(__dirname, 'score.js'), 'utf8');
    const page = vm.createContext({});
    vm.runInContext(source, page);
    assert.equal(vm.runInContext('Score.perfectRunsNeeded(0.95)', page), 59);
  });

  test('the saved CSV starts with a byte mark, so spreadsheets read letters like é correctly', () => {
    const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
    assert.match(html, /new Blob\(\['\\uFEFF', Score\.toCsv\(/);
    const tries = [{ setup: 'D', object: 'café', result: 'win' }];
    assert.deepEqual(Score.fromCsv(`\uFEFF${Score.toCsv(tries, towel)}`).tries, tries);
  });

  test('a box or set-up in use keeps clear of the Win and Lose buttons stuck to the bottom', () => {
    // The button block reaches about 16rem on a 320 pixel screen once all planned tries are done.
    const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
    const rule = html.match(/input\[type="text"\], \.setup input \{ scroll-margin-bottom: (\d+)rem; \}/);
    assert.ok(rule, 'the rule is missing');
    assert.ok(Number(rule[1]) >= 17, `only ${rule[1]}rem`);
  });

  test('the page uses no outside files and never writes raw HTML', () => {
    const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
    assert.doesNotMatch(html, /https?:\/\/|@import|url\(|fetch\(|XMLHttpRequest|sendBeacon/);
    assert.doesNotMatch(html, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  });
});

describe('reading a complete handle trial by object', () => {
  // Each object appears four times in each of the six set-ups.
  function completeTrial() {
    return Array.from({ length: 20 }, (_, i) => {
      const plan = {
        A: [2, 2], B: [3, 1], C: [3, 1], D: [4, 0],
        E: [i < 10 ? 4 : 3, 0, i < 10 ? 0 : 1],
        F: [3, 0, 1],
      };
      return makeTries(plan).map((entry) => ({ ...entry, object: 'object ' + i }));
    }).flat();
  }

  test('a towel win requires delivery with everything attached', () => {
    assert.match(towel.winMeans, /attached/);
    assert.match(towel.passLines[2].text, /many homes/i);
  });

  test('uses 20 paired object differences with four tries per set-up', () => {
    const trial = deepFreeze(completeTrial().reverse());
    const { paired, lines, overall } = Score.verdict(trial, handle);
    assert.equal(paired, true);
    assert.equal(overall, 'pass');
    assert.equal(lines[0].value, 100);
    const eyes = lines[1]; // Ten 50-point differences and ten 25-point differences.
    near(eyes.value, 37.5);
    near(eyes.low, 37.5 - 2.093 * 12.5 / Math.sqrt(19));
    near(eyes.high, 37.5 + 2.093 * 12.5 / Math.sqrt(19));
    assert.equal(lines[2].value, -25); // F's second grabs are ignored.
    assert.equal(lines[3].value, 0);   // E's second grabs count on line 4.
    assert.equal(lines[3].low, 0);
    assert.equal(lines[3].high, 0);
  });

  test('a missing, blank, uneven, or extra entry leaves the analysis provisional', () => {
    const trial = completeTrial();
    for (const tries of [trial.slice(1), [...trial, trial[0]],
      [{ ...trial[0], object: '' }, ...trial.slice(1)],
      [{ ...trial[0], object: 'object 1' }, ...trial.slice(1)]]) {
      assert.equal(Score.verdict(tries, handle).paired, false);
    }
    assert.equal(Score.verdict(trial, towel).paired, false);
  });
});

test('the home verdict uses lines 1 and 2 while retaining the third comparison', () => {
  const result = Score.verdict(studyTries(towel, { D: [38, 2], A: [22, 18], B: [38, 2] }), towel);
  assert.equal(statusOf(result, '3'), 'fail');
  assert.equal(result.overall, 'pass');
  assert.deepEqual(towel.passLines.filter(l => l.headline).map(l => l.id), ['1', '2']);
});

for (const t of [towel, handle]) {
  test(t.id + ' keeps old unmatched data readable without declaring any pass or failure', () => {
    const full = studyTries(t, { D: [t.plannedTries, 0] });
    assert.notEqual(Score.verdict(full, t).overall, 'waiting');
    const rename = name => full.map(row => row.object === 'item 1' ? { ...row, object: name } : row);
    for (const rows of [full.slice(1), [...full, full[0]], full.map(row => ({ ...row, object: 'cap' })),
      rename(''), rename('ITEM 0'), rename('ｉｔｅｍ 0'), rename('box\u200b'),
      [{ ...full[0], object: 'item 1' }, ...full.slice(1)]]) {
      assert.deepEqual(Score.checkTries(rows, t), []);
      const saved = Score.fromCsv(Score.toCsv(rows, t));
      assert.deepEqual(saved.tries, rows);
      const judged = Score.verdict(saved.tries, t);
      assert.equal(judged.overall, 'waiting');
      assert.equal(judged.paired, false);
      assert.ok(judged.lines.every(line => line.status === 'waiting'));
      assert.equal(judged.lines[0].value, 100);
    }
  });
}

test('manual entry allows exact repeats but flags hidden or ambiguous labels before recording', () => {
  const tries = [{ object: 'Cap' }, { object: 'Maße' }];
  assert.equal(Score.manualNameProblem(tries, 'Cap'), '');
  assert.equal(Score.manualNameProblem(tries, 'Cap 2'), '');
  for (const name of ['', 'cap', 'ＣＡＰ', 'MASSE', 'x\u200by']) {
    assert.ok(Score.manualNameProblem(tries, name));
  }
});

test('unassisted robot runs still require supervision', () => {
  assert.doesNotMatch(JSON.stringify(handle), /nobody watching/i);
  assert.match(handle.groups[0].name, /no visual guidance/i);
});
