/* Optional offline import. A schedule supplies instructions, never outcomes. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const score = node ? require('./score.js') : root.Score;
  const planner = node ? require('../plan/plan.js') : typeof Planner === 'undefined' ? null : Planner;

  function requireThat(condition, message) {
    if (!condition) throw Error(message);
  }

  // Replay the planner with numbered objects and ordered points. The seed fixes
  // the order, dice, coin, helpers and ranks even without the original lists.
  function expectedPlan(count, seed) {
    const study = { 80: 'short', 320: 'long', 480: 'handle' }[count];
    requireThat(study, 'Load the complete 80, 320 or 480 row schedule.');
    const numbers = Array.from({ length: 100 }, (_, i) => i + 1);
    return planner.build({
      study, seed,
      names: numbers.slice(0, planner.studies[study].count).join('\n'),
      measurements: numbers.map(n => n + ',0').join('\n'),
    });
  }

  function coordinate(text, issue) {
    requireThat(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text) && Number.isFinite(Number(text)), issue);
    return Number(text);
  }

  function readPoint(row, rank, points, issue) {
    requireThat(/^(?:[1-9]\d?|100)$/.test(row.measurement_row), issue);
    const source = Number(row.measurement_row);
    const x = coordinate(row.x_mm, issue);
    const y = coordinate(row.y_mm, issue);
    const previous = points.get(rank);
    requireThat(!previous || (previous.source === source && previous.x === x && previous.y === y), issue);
    const distance = Math.hypot(x, y);
    requireThat(Number.isFinite(distance), issue);
    points.set(rank, { source, distance, x, y });
    return { source, x, y };
  }

  function verifyRanks(points) {
    const ordered = [...points.entries()].sort(([a], [b]) => a - b).map(([, value]) => value);
    const seen = new Set();
    for (const [i, point] of ordered.entries()) {
      const last = ordered[i - 1];
      const inOrder = !last || point.distance > last.distance ||
        (point.distance === last.distance && point.source > last.source);
      requireThat(!seen.has(point.source) && inOrder,
        'Arm measurement rows disagree with the shuffled starts. Reload the original schedule.');
      seen.add(point.source);
    }
  }

  function read(text) {
    requireThat(planner, 'Keep the planner folder beside the score folder to use a schedule.');
    requireThat(typeof text === 'string' && text.trim(), 'The schedule file is empty.');
    const csv = score.splitCsv(text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'));
    requireThat(csv, 'Check the quote marks in the schedule CSV.');
    const header = csv.shift();
    while (csv.length && csv.at(-1).length === 1 && !csv.at(-1)[0]) csv.pop();
    requireThat(!csv.some(row => row[0] === 'rehearsal'), 'Rehearsals cannot be scored. Choose My objects in the planner.');
    const template = expectedPlan(csv.length, csv[0]?.[5]);
    const [fields, ...expected] = score.splitCsv(planner.toCsv(template).replaceAll('\r\n', '\n'));
    requireThat(header.length === fields.length && header.every((field, i) => field === fields[i]),
      'Use the schedule CSV saved by the trial planner.');
    const names = new Map();
    const points = new Map();
    const arm = template.test === 'handle';
    const rows = csv.map((values, i) => {
      const issue = 'Check schedule row ' + (i + 1) + '. Use the original file from the planner.';
      requireThat(values.length === fields.length, issue);
      const row = Object.fromEntries(fields.map((field, j) => [field, values[j]]));
      for (const [j, field] of fields.entries()) {
        if (field === 'setup_seconds') break; // Side notes stay in the original file.
        if (field === 'object' || (arm && ['measurement_row', 'x_mm', 'y_mm'].includes(field))) continue;
        requireThat(values[j] === expected[i][j], issue);
      }
      const sample = template.rows[i];
      const object = score.fromCell(row.object);
      requireThat(object && object === score.cleanObjectName(object), issue);
      if (names.has(sample.object)) requireThat(names.get(sample.object) === object, issue);
      names.set(sample.object, object);
      const point = arm ? readPoint(row, sample.source, points, issue) : {};
      return { ...sample, object, ...point };
    });
    const normalized = new Set([...names.values()].map(planner.objectKey));
    requireThat(!normalized.has(null) && normalized.size === template.count,
      'Use a different name for each object in the planner and remove hidden characters.');
    verifyRanks(points);
    return { testId: template.test, seed: template.seed, rows };
  }

  function next(plan, tries) {
    if (tries.length > plan.rows.length) return { error: 'There are more saved scores than scheduled tries.' };
    const mismatch = tries.findIndex((entry, i) =>
      entry.setup !== plan.rows[i].setup || entry.object !== plan.rows[i].object);
    if (mismatch >= 0) return { error: 'Saved try ' + (mismatch + 1) + ' has a different set-up or object.' };
    return { complete: tries.length === plan.rows.length, row: plan.rows[tries.length] };
  }

  function instructions(testId, row) {
    if (testId === 'towel') {
      const player = 'ABCD'.includes(row.setup)
        ? 'Towel on. Use the fixed moves.'
        : 'Towel off. Aim by eye for up to 40 seconds or the shorter timer. One drop.';
      return 'Round ' + row.round + ' · Line ' + row.line + ' · ' + row.mm + ' mm. ' + player;
    }
    const player = row.helper ? 'Helper ' + row.helper +
      ' has up to one minute to realign with the arm stopped. Isolate power before reaching in. ' +
      'Clear the area before starting. Allow a second grab only after a miss.'
      : 'Fixed move. One grab.';
    return 'Start ' + row.start + ' · X ' + row.x + ', Y ' + row.y + ' mm. ' + player;
  }

  function waiting(test, tries, plan, judged) {
    if (plan?.rows.length === 80) return 'Preview only. The 80-try test cannot give a verdict.';
    const remaining = score.setupsOf(test).reduce((n, setup) =>
      n + Math.max(0, test.plannedTries - score.tally(tries, setup.id).tries), 0);
    if (remaining) return 'Results remain preliminary until all set-ups are complete. ' +
      remaining + (remaining === 1 ? ' try remains.' : ' tries remain.');
    return (judged || score.verdict(tries, test)).overall === 'waiting' ? score.provisionalText(test) : '';
  }

  const api = Object.freeze({ read, next, instructions, waiting });
  if (node) module.exports = api;
  else root.Schedule = api;
})(globalThis);
