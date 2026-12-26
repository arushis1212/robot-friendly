/*
 * The sums behind the score page.
 *
 * Every function here is pure: same input, same answer, and inputs are never changed.
 * SETTINGS holds the set-ups and the pass lines, in one place.
 * Works from a plain script tag (window.Score) and from node (require), with no build step.
 */
(function (root) {
  'use strict';

  const planner = typeof module === 'object' && module.exports
    ? require('../plan/plan.js') : typeof Planner === 'undefined' ? null : Planner;

  function freezeAll(value) {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(freezeAll);
      Object.freeze(value);
    }
    return value;
  }

  /*
   * Pass lines come in three kinds.
   *   share:       `setup` must win at least `atLeast` percent.
   *   gap:         `better` minus `worse`, in percentage points, must meet one of
   *                atLeast    the measured gap is this big or bigger
   *                rangeAbove the whole 95 percent range is above this
   *                rangeBelow the whole 95 percent range is below this
   *   gap-to-best: like gap, but `better` is compared with whichever set-up
   *                in `bestOf` won the bigger share of its tries.
   * Lines marked `headline` decide the overall verdict.
   * No line is judged until every object has its planned tries in each set-up.
   */
  const SETTINGS = freezeAll({
    maxTries: 5000,
    maxObjectName: 60,
    tests: {
      towel: {
        id: 'towel',
        name: 'Towel test',
        question: 'Can a covered claw machine that sees nothing win almost every time, once the object and its place are made for it?',
        plannedTries: 40,
        winMeans: 'the object ends up in or across the prize opening with all pieces attached.',
        groups: [
          {
            name: 'Towel on: nobody can see',
            setups: [
              { id: 'A', name: 'Bare object, flat floor' },
              { id: 'B', name: 'Bare object, the dish that fits it best' },
              { id: 'C', name: 'Foot and ball, flat floor' },
              { id: 'D', name: 'Foot and ball, main dish' },
            ],
          },
          {
            name: 'Towel off: a person plays by eye',
            setups: [
              { id: 'E', name: 'Bare object, flat floor' },
              { id: 'F', name: 'Bare object, the dish that fits it best' },
              { id: 'G', name: 'Foot and ball, flat floor' },
              { id: 'H', name: 'Foot and ball, main dish' },
            ],
          },
        ],
        passLines: [
          {
            id: '1', headline: true, kind: 'share', setup: 'D', atLeast: 95,
            text: 'With the towel on, the foot and ball in the main dish (D) wins at least 95 percent.',
            ifFails: 'The design was not shown to be reliable enough.',
          },
          {
            id: '2', headline: true, kind: 'gap', better: 'D', worse: 'A', atLeast: 40,
            text: 'D beats the bare object on the flat floor (A) by at least 40 points.',
            ifFails: 'Designing both the object and its place was not shown to help enough.',
          },
          {
            id: '3', headline: false, kind: 'gap-to-best', better: 'D', bestOf: ['A', 'B'], atLeast: 10,
            text: 'D beats the better bare set-up (A or B) by at least 10 points. Confirm this across many homes.',
            ifFails: 'The product half of the idea was not shown. The place may do most of the work.',
          },
        ],
        alsoShown: [
          {
            id: 'eyes-friendly', kind: 'gap', better: 'H', worse: 'D',
            text: 'Does seeing still help once everything is designed? (H minus D)',
          },
          {
            id: 'eyes-bare', kind: 'gap', better: 'E', worse: 'A',
            text: 'Does seeing help when nothing is designed? (E minus A)',
          },
        ],
        notes: [
          'One evening at home gives about 10 tries per set-up. That is enough for counts and ranges, but not for a verdict.',
          'Line 3 is a hint only when it comes from one home. Forty tries cannot settle a gap as small as 10 points.',
          'Whether seeing still helps needs results from about 50 homes, so this page shows that gap but does not judge it.',
        ],
      },
      handle: {
        id: 'handle',
        name: 'Handle test',
        question: 'Can a robot arm with no camera keep up with one helped by a person’s eyes, once the object has a stand and its place slopes?',
        plannedTries: 80,
        winMeans: 'the object is held the whole time and set down the same way up.',
        groups: [
          {
            name: 'No visual guidance',
            setups: [
              { id: 'A', name: 'Ordinary object, outline' },
              { id: 'B', name: 'On the stand, outline' },
              { id: 'C', name: 'Ordinary object, sloping corners' },
              { id: 'D', name: 'On the stand, sloping dish' },
            ],
          },
          {
            name: 'A person’s eyes help',
            setups: [
              { id: 'E', name: 'Ordinary object, outline', allowsSecondGrab: true },
              { id: 'F', name: 'On the stand, sloping dish', allowsSecondGrab: true },
            ],
          },
        ],
        passLines: [
          {
            id: '1', headline: true, kind: 'share', setup: 'D', atLeast: 95,
            text: 'Without visual guidance, the stand in the dish (D) wins at least 95 percent, which is 76 of 80.',
            ifFails: 'The design was not shown to be reliable enough.',
          },
          {
            id: '2', headline: true, kind: 'gap', better: 'E', worse: 'A', rangeAbove: 0,
            text: 'Eyes help with ordinary objects: E beats A on first grabs, with the whole range above zero.',
            ifFails: 'Eyes were not shown to matter for ordinary objects either, so this test cannot support the idea.',
          },
          {
            id: '3', headline: true, kind: 'gap', better: 'F', worse: 'D', rangeBelow: 10,
            text: 'Eyes add little with the stand: F beats D by less than 10 points on first grabs, even at the top of the range.',
            ifFails: 'Eyes may still help with friendly objects.',
          },
          {
            id: '4', headline: true, kind: 'gap', better: 'D', worse: 'E', rangeAbove: -10, countSecondGrabs: true,
            text: 'D is less than 10 points behind E, even at the bottom of the range and with second grabs counted for E.',
            ifFails: 'The robot that sees nothing was not shown to keep up.',
          },
          {
            id: '5', headline: false, kind: 'gap', better: 'D', worse: 'C', rangeAbove: 0,
            text: 'The stand matters: D beats C, with the whole range above zero.',
            ifFails: 'The product half of the idea was not shown. It is not disproved.',
          },
          {
            id: '6', headline: false, kind: 'gap', better: 'D', worse: 'B', rangeAbove: 0,
            text: 'The sloping place matters: D beats B, with the whole range above zero.',
            ifFails: 'The place half of the idea was not shown. It is not disproved.',
          },
        ],
        alsoShown: [],
        notes: [
          'The overall verdict needs lines 1 to 4. Lines 5 and 6 are extra, and line 6 will probably miss.',
          'Use the same unique object name for all 24 tries on one object. With 20 objects and four tries per set-up per object, lines 2 to 6 use paired scores.',
        ],
      },
    },
  });

  const Z_95 = 1.959963984540054;
  const RESULTS = Object.freeze(['win', 'lose']);
  const SECOND_WIN = 'second-win';
  const CSV_COLUMNS = Object.freeze(['test', 'try', 'setup', 'object', 'result']);
  const ROUNDING_SLACK = 1e-9;

  /* ---------- set-ups ---------- */

  function setupsOf(test) {
    return test.groups.flatMap((group) => group.setups);
  }

  function setupsInLine(line) {
    if (line.kind === 'share') return [line.setup];
    return line.kind === 'gap-to-best' ? [line.better, ...line.bestOf] : [line.better, line.worse];
  }

  function resultsAllowed(setup) {
    return setup.allowsSecondGrab ? [...RESULTS, SECOND_WIN] : [...RESULTS];
  }

  /* ---------- counting and ranges ---------- */

  /** Wins and tries for one set-up. A second-grab win only counts as a win when asked. */
  function tally(tries, setupId, countSecondGrabs = false) {
    const mine = tries.filter((entry) => entry.setup === setupId);
    const wins = mine.filter(
      (entry) => entry.result === 'win' || (countSecondGrabs && entry.result === SECOND_WIN)
    );
    return { wins: wins.length, tries: mine.length };
  }

  function requireCounts(wins, tries) {
    const isSensible = Number.isInteger(wins) && Number.isInteger(tries) && wins >= 0 && wins <= tries;
    if (!isSensible) throw new RangeError('wins and tries must be whole numbers, with wins no larger than tries');
  }

  /** The Wilson 95 percent range for the true win rate, as fractions from 0 to 1. */
  function wilsonRange(wins, tries) {
    requireCounts(wins, tries);
    if (tries === 0) return { low: 0, high: 1 };
    const rate = wins / tries;
    const zz = Z_95 * Z_95;
    const scale = 1 + zz / tries;
    const centre = (rate + zz / (2 * tries)) / scale;
    const half = (Z_95 * Math.sqrt((rate * (1 - rate)) / tries + zz / (4 * tries * tries))) / scale;
    return {
      low: wins === 0 ? 0 : centre - half,
      high: wins === tries ? 1 : centre + half,
    };
  }

  /**
   * How many wins in a row, with no loss, show a given reliability at 95 percent confidence.
   * This asks only "is it at least this good?", so it is slightly easier to reach
   * than the low end of the two-sided Wilson range.
   */
  function perfectRunsNeeded(reliability) {
    const isFraction = typeof reliability === 'number' && reliability > 0 && reliability < 1;
    if (!isFraction) throw new RangeError('reliability must be between 0 and 1');
    return Math.ceil(Math.log(0.05) / Math.log(reliability));
  }

  /**
   * First set-up minus second, in percentage points, with Newcombe's 95 percent range
   * built from the two Wilson ranges. Gives null when either side has no tries.
   */
  function compareSetups(first, second) {
    const a = wilsonRange(first.wins, first.tries);
    const b = wilsonRange(second.wins, second.tries);
    if (first.tries === 0 || second.tries === 0) return null;
    const rateA = first.wins / first.tries;
    const rateB = second.wins / second.tries;
    // Whole-number sums keep a gap of exactly 40 points at exactly 40.
    const gap =
      (100 * (first.wins * second.tries - second.wins * first.tries)) / (first.tries * second.tries);
    return {
      gap,
      low: gap - 100 * Math.hypot(rateA - a.low, b.high - rateB),
      high: gap + 100 * Math.hypot(a.high - rateA, rateB - b.low),
    };
  }

  /* ---------- pass lines ---------- */

  /**
   * Which set-up a gap line compares against. For gap-to-best it is the one with the
   * bigger share of wins, or null until all of them have a try. A level score keeps the first.
   */
  function pickRival(tries, line) {
    if (line.kind === 'gap') return { setup: line.worse, isLevel: false };
    const rivals = line.bestOf.map((setup) => ({ setup, ...tally(tries, setup, line.countSecondGrabs) }));
    if (rivals.some((rival) => rival.tries === 0)) return { setup: null, isLevel: false };
    // Whole-number sums, so equal shares are exactly equal.
    const lead = (a, b) => a.wins * b.tries - b.wins * a.tries;
    const best = rivals.reduce((top, rival) => (lead(rival, top) > 0 ? rival : top));
    return {
      setup: best.setup,
      isLevel: rivals.some((rival) => rival.setup !== best.setup && lead(rival, best) === 0),
    };
  }

  /**
   * The measured value of a line and its range, in percent or in points.
   * For gaps, `comparedWith` is the set-up used and `isLevel` says another did just as well.
   */
  function measureLine(tries, line) {
    const nothing = { value: null, low: null, high: null, comparedWith: null, isLevel: false };
    if (line.kind === 'share') {
      const count = tally(tries, line.setup, line.countSecondGrabs);
      if (count.tries === 0) return nothing;
      const range = wilsonRange(count.wins, count.tries);
      return {
        ...nothing,
        value: (100 * count.wins) / count.tries,
        low: 100 * range.low,
        high: 100 * range.high,
      };
    }
    const rival = pickRival(tries, line);
    if (rival.setup === null) return nothing;
    const compared = compareSetups(
      tally(tries, line.better, line.countSecondGrabs),
      tally(tries, rival.setup, line.countSecondGrabs)
    );
    if (!compared) return nothing;
    return {
      value: compared.gap,
      low: compared.low,
      high: compared.high,
      comparedWith: rival.setup,
      isLevel: rival.isLevel,
    };
  }

  function meetsLine(line, measured) {
    if (line.atLeast !== undefined) return measured.value >= line.atLeast;
    if (line.rangeAbove !== undefined) return measured.low > line.rangeAbove;
    return measured.high < line.rangeBelow;
  }

  // The full studies require the same 20 names in every set-up. Never infer
  // identities from row order or silently combine two spellings of one label.
  function matchedObjects(tries, test) {
    const setups = setupsOf(test);
    if (!planner || tries.length !== setups.length * test.plannedTries) return null;
    const groups = new Map();
    for (const entry of tries) {
      if (!groups.has(entry.object)) groups.set(entry.object, []);
      groups.get(entry.object).push(entry);
    }
    if (groups.size !== 20) return null;
    const keys = new Set([...groups.keys()].map(planner.objectKey));
    if (keys.has(null) || keys.size !== groups.size) return null;
    const repeats = test.plannedTries / groups.size;
    const objects = [...groups.values()];
    return objects.every((rows) => setups.every(({ id }) => tally(rows, id).tries === repeats))
      ? objects : null;
  }

  function pairedGap(objects, line) {
    const gaps = objects.map((rows) => {
      const wins = (id) => tally(rows, id, line.countSecondGrabs).wins;
      return 25 * (wins(line.better) - wins(line.worse));
    });
    const n = gaps.length;
    const value = gaps.reduce((sum, gap) => sum + gap, 0) / n;
    const squares = gaps.reduce((sum, gap) => sum + (gap - value) ** 2, 0);
    // Two-sided 95% Student t interval for the mean of 20 differences (19 df).
    const halfWidth = 2.093 * Math.sqrt(squares / ((n - 1) * n));
    return { value, low: Math.max(-100, value - halfWidth), high: Math.min(100, value + halfWidth),
      comparedWith: line.worse, isLevel: false };
  }

  function judgeLine(tries, line, test, objects) {
    const measured = objects && test.id === 'handle' && line.kind === 'gap'
      ? pairedGap(objects, line) : measureLine(tries, line);
    const stillNeeded = setupsInLine(line)
      .map((setup) => ({ setup, tries: test.plannedTries - tally(tries, setup).tries }))
      .filter((need) => need.tries > 0);
    if (!objects) {
      return { id: line.id, status: 'waiting', ...measured, stillNeeded, isRangeClear: false };
    }
    const isMet = meetsLine(line, measured);
    return {
      id: line.id,
      status: isMet ? 'pass' : 'fail',
      ...measured,
      stillNeeded,
      isRangeClear: isMet && (line.atLeast === undefined || measured.low >= line.atLeast),
    };
  }

  /** Judges every pass line. The overall answer uses only the headline lines. */
  function verdict(tries, test) {
    const objects = matchedObjects(tries, test);
    const paired = test.id === 'handle' && objects !== null;
    const lines = test.passLines.map((line) => judgeLine(tries, line, test, objects));
    if (!objects) return { overall: 'waiting', lines, paired };
    const failed = lines.some((line, i) => test.passLines[i].headline && line.status === 'fail');
    return { overall: failed ? 'fail' : 'pass', lines, paired };
  }

  /* ---------- words ---------- */

  /** Whole numbers, rounded away from the middle so a range never looks better than it is. */
  function roundOutward(low, high) {
    return {
      low: Math.floor(low + ROUNDING_SLACK) + 0,
      high: Math.ceil(high - ROUNDING_SLACK) + 0,
    };
  }

  function rangeInWords(wins, tries) {
    if (tries === 0) return 'No tries yet.';
    const range = wilsonRange(wins, tries);
    const { low, high } = roundOutward(100 * range.low, 100 * range.high);
    return `Approximate 95% range of ${low} to ${high} percent.`;
  }

  /** Says which set-up a gap-to-best line used, and why. Empty when there was no choice. */
  function comparisonInWords(line, measured) {
    if (line.kind !== 'gap-to-best' || measured.comparedWith === null) return '';
    const used = measured.comparedWith;
    if (measured.isLevel) return `${line.bestOf.join(' and ')} won the same share, so ${used} is used.`;
    const others = line.bestOf.filter((setup) => setup !== used).join(' and ');
    return `${used} is used because it won a bigger share than ${others}.`;
  }

  function cleanObjectName(text) {
    if (typeof text !== 'string') return '';
    const tidy = text.replace(/[\s\p{Cc}]+/gu, ' ').trim();
    return Array.from(tidy).slice(0, SETTINGS.maxObjectName).join('').trim();
  }

  // Apply new-entry checks separately so older CSVs and browser data, even
  // unnamed or ambiguous entries, can still be read, backed up and counted.
  function manualNameProblem(tries, name) {
    if (!name) return 'Enter the object name first. Use the same spelling on every try.';
    if (!planner) return '';
    const key = planner.objectKey(name);
    if (!key) return 'Remove hidden characters from the object name.';
    const existing = tries.find(row => row.object !== name && planner.objectKey(row.object) === key);
    return existing ? 'Use the saved spelling “' + existing.object + '” or give a different object a unique name.' : '';
  }

  function provisionalText(test) {
    if (!planner) return 'Preliminary counts only. Restore the plan folder beside score to check object names.';
    const repeats = test.id === 'handle' ? 'four tries in each of A to F' : 'two tries in each of A to H';
    return 'Preliminary counts only. Check for exactly 20 distinct object names with ' + repeats + ' per object.';
  }

  /* ---------- checking and CSV ---------- */

  /** What is wrong with one try, in plain words, or an empty string. */
  function problemWithTry(entry, test) {
    if (!entry || typeof entry !== 'object') return 'this is not a try';
    const setup = setupsOf(test).find((candidate) => candidate.id === entry.setup);
    if (!setup) return `the ${test.name.toLowerCase()} has no set-up "${entry.setup}"`;
    const allowed = resultsAllowed(setup);
    if (!allowed.includes(entry.result)) return `the result must be ${allowed.join(' or ')}`;
    if (typeof entry.object !== 'string' || cleanObjectName(entry.object) !== entry.object) {
      return `the object name must be plain text of up to ${SETTINGS.maxObjectName} letters`;
    }
    return '';
  }

  /** Problems found in a list of tries. An empty list means all is well. */
  function checkTries(tries, test) {
    if (!Array.isArray(tries)) return ['The saved results are not a list.'];
    if (tries.length > SETTINGS.maxTries) return ['There are too many tries.'];
    return tries.flatMap((entry, i) => {
      const problem = problemWithTry(entry, test);
      return problem ? [`Try ${i + 1}: ${problem}.`] : [];
    });
  }

  // Spreadsheets run cells that start with = + - or @. A leading ' makes them plain text.
  const LOOKS_LIKE_FORMULA = /^'*[=+\-@]/;

  function toCell(value) {
    const text = String(value);
    const safe = LOOKS_LIKE_FORMULA.test(text) ? `'${text}` : text;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  }

  function fromCell(text) {
    return text.startsWith("'") && LOOKS_LIKE_FORMULA.test(text) ? text.slice(1) : text;
  }

  function toCsv(tries, test) {
    const rows = tries.map((entry, i) => [test.id, i + 1, entry.setup, entry.object, entry.result]);
    return [CSV_COLUMNS, ...rows].map((row) => `${row.map(toCell).join(',')}\r\n`).join('');
  }

  /** Splits CSV text into rows of cells. Reject quotes outside field boundaries. */
  function splitCsv(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let isQuoted = false;
    for (let i = 0; i < text.length; i += 1) {
      const letter = text[i];
      if (isQuoted && letter === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (letter === '"') {
        if (!isQuoted && cell !== '') return null;
        if (isQuoted && i + 1 < text.length && ![',', '\n'].includes(text[i + 1])) return null;
        isQuoted = !isQuoted;
      } else if (isQuoted) {
        cell += letter;
      } else if (letter === ',') {
        row.push(cell);
        cell = '';
      } else if (letter === '\n') {
        rows.push([...row, cell]);
        row = [];
        cell = '';
      } else {
        cell += letter;
      }
    }
    if (isQuoted) return null;
    return [...rows, [...row, cell]];
  }

  function readRow(cells, index, testId) {
    if (cells.length !== CSV_COLUMNS.length) {
      return { problem: `there should be ${CSV_COLUMNS.length} columns, not ${cells.length}` };
    }
    const [rowTest, number, setup, object, result] = cells;
    if (!Object.hasOwn(SETTINGS.tests, rowTest)) return { problem: `there is no test called "${rowTest}"` };
    if (rowTest !== testId) return { problem: 'every row must be from the same test' };
    if (number !== String(index + 1)) {
      return { problem: `this should be try ${index + 1}. Tries must run 1, 2, 3 with no gaps` };
    }
    const entry = { setup, object: fromCell(object), result };
    return { entry, problem: problemWithTry(entry, SETTINGS.tests[testId]) };
  }

  /** Reads a saved file. Any problem means no tries are loaded, never half a file. */
  function fromCsv(text) {
    const refuse = (...errors) => ({ testId: null, tries: [], errors });
    if (typeof text !== 'string' || text.trim() === '') return refuse('The file is empty.');
    const split = splitCsv(text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'));
    if (!split) return refuse('The file has a quote mark that never closes.');

    const [header, ...body] = split;
    if (header.map((cell) => cell.trim().toLowerCase()).join() !== CSV_COLUMNS.join()) {
      return refuse(`The first line of the file must be: ${CSV_COLUMNS.join(',')}`);
    }
    const rows = body
      .map((cells, i) => ({ cells: cells.map((cell) => cell.trim()), lineNumber: i + 2 }))
      .filter(({ cells }) => cells.some((cell) => cell !== ''));
    if (rows.length === 0) return refuse('The file has no tries in it.');
    if (rows.length > SETTINGS.maxTries) return refuse('The file has too many rows.');

    const testId = rows[0].cells[0];
    const read = rows.map(({ cells, lineNumber }, i) => ({ ...readRow(cells, i, testId), lineNumber }));
    const errors = read.filter((row) => row.problem).map((row) => `Line ${row.lineNumber}: ${row.problem}.`);
    return errors.length > 0 ? refuse(...errors) : { testId, tries: read.map((row) => row.entry), errors: [] };
  }

  const Score = Object.freeze({
    SETTINGS,
    setupsOf,
    setupsInLine,
    tally,
    wilsonRange,
    perfectRunsNeeded,
    compareSetups,
    measureLine,
    verdict,
    roundOutward,
    rangeInWords,
    comparisonInWords,
    cleanObjectName,
    manualNameProblem,
    provisionalText,
    checkTries,
    splitCsv,
    fromCell,
    toCsv,
    fromCsv,
  });

  if (typeof module === 'object' && module.exports) module.exports = Score;
  else root.Score = Score;
})(typeof globalThis === 'undefined' ? this : globalThis);
