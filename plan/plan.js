'use strict';

// A paper schedule has no results. It can be regenerated from the same inputs.
const Planner = (() => {
  const studies = {
    short: { count: 10, rounds: 1, test: 'towel' },
    long: { count: 20, rounds: 2, test: 'towel' },
    handle: { count: 20, test: 'handle' },
  };
  const sample = [
    'Bottle cap', 'Sharpener', 'Thread spool', 'Die', 'Eraser', 'Wrapped sweet',
    'Wooden bead', 'Toy brick', 'Cork', 'Bobbin', 'Lid', 'Game token', 'Cube',
    'Glue cap', 'Toy mushroom', 'Rubber foot', 'Craft bell', 'Bead', 'Button', 'Clip',
  ];

  // Park–Miller generator and Fisher–Yates shuffle. The seed fixes every draw.
  function drawFrom(seed) {
    let state = seed;
    return size => {
      state = state * 48271 % 2147483647;
      return Math.floor((state - 1) * size / 2147483646);
    };
  }

  function shuffled(items, draw) {
    const array = [...items];
    for (let end = array.length - 1; end > 0; end--) {
      const i = draw(end + 1);
      [array[end], array[i]] = [array[i], array[end]];
    }
    return array;
  }

  // Compare labels the same way in the planner, schedule reader and manual scores.
  // Keep the original spelling in CSV files. Uppercasing also expands ß to SS.
  function objectKey(name) {
    if (typeof name !== 'string' || !name.trim() || /[\p{Cc}\p{Cf}\p{Cs}]/u.test(name)) return null;
    return name.normalize('NFKC').toLowerCase().toUpperCase();
  }

  function readNames(text, count) {
    const names = (text || '').split(/\r?\n/).map(line => line.replace(/[\s\p{Cc}]+/gu, ' ').trim()).filter(Boolean);
    if (names.length !== count) throw Error(`Enter ${count} different objects. You have ${names.length}.`);
    const seen = new Set();
    for (const [i, name] of names.entries()) {
      if (Array.from(name).length > 60) throw Error(`Shorten object ${i + 1} to 60 characters or fewer.`);
      const key = objectKey(name);
      if (!key) throw Error('Remove hidden characters from object ' + (i + 1) + '.');
      if (seen.has(key)) throw Error(`You used “${name}” twice. Give each object a unique name.`);
      seen.add(key);
    }
    return names;
  }

  function readPoints(text) {
    const lines = (text || '').trim().split(/\r?\n/);
    if (lines.length !== 100) throw Error('Paste all 100 measured X,Y pairs, one per line.');
    return lines.map((line, i) => {
      const fields = line.split(/[,\t]/).map(v => v.trim());
      if (fields.length !== 2 || fields.some(v => !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v) || !Number.isFinite(Number(v)))) {
        throw Error(`Check measurement line ${i + 1}. Enter two numbers separated by a comma or tab.`);
      }
      const [x, y] = fields.map(Number);
      return { source: i + 1, x, y };
    }).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  }

  function towel(names, rounds, draw) {
    const rows = [];
    for (let round = 1; round <= rounds; round++) {
      for (const object of shuffled(names, draw)) {
        const directionDie = 1 + draw(6);
        const distanceDie = 1 + draw(6);
        const first = draw(2) === 1;
        const roll = { directionDie, distanceDie, coin: first ? 'Heads' : 'Tails',
          line: Math.ceil(directionDie / 2), mm: 4 * Math.ceil(distanceDie / 2) };
        for (const group of first ? ['CDGH', 'ABEF'] : ['ABEF', 'CDGH']) {
          for (const setup of shuffled(group, draw)) rows.push({ object, round, setup, ...roll });
        }
      }
    }
    return rows;
  }

  function handle(names, points, draw) {
    const rows = [];
    let assisted = 0;
    for (const object of shuffled(names, draw)) {
      const block = [];
      for (let i = 0; i < 4; i++) {
        const point = points ? points[i * 25 + draw(25)] : {};
        for (const setup of 'ABCDEF') {
          block.push({ object, setup, start: i + 1, ...point });
        }
      }
      for (const row of shuffled(block, draw)) {
        if ('EF'.includes(row.setup)) row.helper = 1 + assisted++ % 2;
        rows.push(row);
      }
    }
    return rows;
  }

  function build({ study, seed, names, measurements, example = false }) {
    if (!Object.hasOwn(studies, study)) throw Error('Choose a study.');
    if (!/^[1-9]\d{0,8}$/.test(String(seed))) throw Error('Use a whole number from 1 to 999999999 for the seed.');
    const { count, test, rounds } = studies[study];
    const draw = drawFrom(Number(seed));
    const objects = example ? sample.slice(0, count) : readNames(names, count);
    const rows = test === 'towel' ? towel(objects, rounds, draw)
      : handle(objects, example ? null : readPoints(measurements), draw);
    return { test, seed: Number(seed), example, count, rows };
  }

  function cell(value) {
    const s = String(value ?? '');
    const safe = /^'*[=+@-]/.test(s) && typeof value === 'string' ? "'" + s : s;
    return /[",\r\n]/.test(safe) ? '"' + safe.replaceAll('"', '""') + '"' : safe;
  }

  function toCsv(plan) {
    const headers = ['kind', 'test', 'try', 'setup', 'object', 'seed', 'round', 'direction_die',
      'distance_die', 'coin', 'line', 'miss_mm', 'start', 'measurement_row', 'x_mm', 'y_mm',
      'helper', 'setup_seconds', 'attachment', 'reset', 'notes'];
    const lines = plan.rows.map((r, i) => [
      plan.example ? 'rehearsal' : 'schedule', plan.test, i + 1, r.setup, r.object, plan.seed,
      r.round, r.directionDie, r.distanceDie, r.coin, r.line, r.mm, r.start, r.source, r.x, r.y, r.helper,
      '', '', '', '',
    ]);
    return [headers, ...lines].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
  }

  return { build, toCsv, studies, objectKey };
})();

if (typeof module !== 'undefined') module.exports = Planner;
