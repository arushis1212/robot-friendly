'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { cases, baseline, alternatives, cylinders } = require('./plan.js');

function validate(row, output) {
  const { config, summary } = output;
  const fail = message => { throw Error(`Case ${row.id} — ${message}`); };
  for (const [key, value] of Object.entries(row.options)) {
    if (config[key] !== value) fail(`requested ${key}=${value} but model used ${config[key]}`);
  }
  for (const key of ['delivered', 'carried', 'lifted', 'rim', 'blocked']) {
    if (typeof summary[key] !== 'boolean') fail(`Invalid ${key} flag`);
  }
  const optional = { ballError: config.kit, releaseError: summary.carried, clearedAt: summary.delivered };
  for (const key of ['peakForce', 'peakLift', 'settledError', 'maxOverlap', 'totalMass', 'stop', ...Object.keys(optional)]) {
    if (optional[key] === false && summary[key] === null) continue;
    if (!Number.isFinite(summary[key]) || summary[key] < 0 || optional[key] === false) fail(`Invalid ${key} measurement`);
  }
  if (![0,1,2,3].includes(summary.maxContact)) fail('Invalid contact count');
  if (summary.carried && !summary.lifted) fail('Inconsistent stages');
  if ((summary.outcome === 'delivered') !== summary.delivered) fail('Inconsistent outcome');
  if (!summary.outcome || typeof summary.outcome !== 'string') fail('Missing outcome');
}

function run(simulate) {
  return cases().map(row => {
    const output = simulate({ ...row.options }, { record: false });
    validate(row, output);
    return { ...row, options: { ...row.options, ...output.config }, summary: output.summary };
  });
}

function cell(value) {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /[",\n\r]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

function csv(rows) {
  const values = rows.map(({ options, summary, ...keys }) => {
    const fields = { ...keys, ...options };
    for (const [key, value] of Object.entries(summary)) {
      fields[Object.hasOwn(fields, key) ? 'summary_' + key : key] = value;
    }
    return fields;
  });
  const header = [...new Set(values.flatMap(Object.keys))];
  return [header, ...values.map(r => header.map(k => r[k]))]
    .map(r => r.map(cell).join(',')).join('\n') + '\n';
}

const count = (rows, key) => rows.filter(r => r.summary[key]).length;
const ratio = (rows, key = 'delivered') => `${count(rows, key)} / ${rows.length}`;
const stage = rows => ['lifted','carried','delivered'].map(key => ratio(rows, key)).join(' | ');
const group = (rows, id) => rows.filter(r => r.group === id);
const only = (rows, setup) => rows.filter(r => r.setup === setup);

function match(changed, byId) {
  const original = changed.map(row => byId.get(row.reference));
  let gains = 0, losses = 0;
  changed.forEach((row, i) => {
    const before = original[i].summary.delivered, after = row.summary.delivered;
    if (!before && after) gains++;
    if (before && !after) losses++;
  });
  return `${ratio(original)} | ${ratio(changed)} | ${gains} | ${losses}`;
}

function mainTable(fixed) {
  const cells = rows => Array.from('ABCD', setup => ratio(only(rows,setup))).join(' | ');
  const names = ['A · Bare, flat', 'B · Bare, dish', 'C · Kit, flat', 'D · Kit, dish'];
  const stages = names.map(name => {
    const rows = only(fixed, name[0]);
    return `| ${name} | ${stage(rows)} | ${ratio(rows.filter(r => r.options.placement > 0))} |`;
  });
  const sizes = cylinders.map(({width,height}) => {
    const subset = fixed.filter(r => r.options.width === width);
    return `| ${width} × ${height} mm | ${cells(subset)} |`;
  });
  const misses = [0, 4, 8, 12].map(distance => {
    const subset = fixed.filter(r => r.options.placement === distance);
    return `| ${distance} mm | ${cells(subset)} |`;
  });
  return [
    '| Set-up | Lifted | Carried | Delivered | Delivered from off centre |',
    '|---|---:|---:|---:|---:|', ...stages, '',
    'Deliveries by cylinder, including centred starts', '',
    '| Diameter × height | A | B | C | D |', '|---|---:|---:|---:|---:|', ...sizes,
    '', 'The same deliveries grouped by starting distance', '',
    '| Starting miss | A | B | C | D |', '|---|---:|---:|---:|---:|', ...misses,
  ].join('\n');
}

function diagnostics(changes, byId) {
  const names = { force: 'Force per actuator (N)', grip: 'Grip friction', depth: 'Fingertip height (mm)', travel: 'Travel time (s)' };
  const lines = [];
  for (const [factor, values] of Object.entries(alternatives)) {
    for (const value of values) {
      const selected = changes.filter(r => r.factor === factor && r.options[factor] === value);
      lines.push(`| ${names[factor]} | ${baseline[factor]} → ${value} | ${match(selected, byId)} |`);
    }
  }
  return lines.join('\n');
}

function ballOffset(fixed, setup) {
  // Exactly 27 off-centre starts per set-up.
  const offsets = only(fixed, setup).filter(row => row.options.placement > 0)
    .map(row => row.summary.ballError).sort((a,b) => a-b);
  return offsets[Math.floor(offsets.length / 2)].toFixed(2);
}

function rimStops(controls) {
  const blocked = controls.filter(row => row.summary.rim);
  const stops = blocked.map(row => row.summary.stop);
  if (!stops.length) return 'The dish rim did not interrupt any of the lower B descents.';
  const lo = Math.min(...stops).toFixed(1), hi = Math.max(...stops).toFixed(1);
  return `The dish rim stopped ${stops.length} of ${controls.length} B descents early. The fingertip centres stopped at ${lo === hi ? lo : lo + '–' + hi} mm above the cabinet floor in those runs.`;
}

function report(rows) {
  const byId = new Map(rows.map(r => [r.id, r]));
  const expected = cases();
  if (rows.length !== expected.length || expected.some(c => !byId.has(c.id))) throw Error('Incomplete or duplicate cases');
  const fixed = group(rows, 'matched');
  const changes = group(rows, 'sensitivity');
  const depth = group(rows, 'bare-depth');
  const worst = rows.reduce((a,b) => a.summary.maxOverlap >= b.summary.maxOverlap ? a : b);
  const peak = Math.max(...rows.map(row => row.summary.peakForce));
  return `# Simulated claw trials

**These are deterministic software runs. We have no measurements or trials from a real claw.** Use the counts to compare these particular inputs. They do not estimate the odds of winning.

The [fixed plan](PLAN.md) defines the cases. Download [all 216 runs](all.csv) or open the three CSVs below. Each row in the files is one simulated attempt with its exact inputs and summary, including failures.

## One grip height for all 120 attempts

[Fixed comparison CSV](matched.csv) · Each set-up gets the same three cylinders and ten starting positions. Three starts per set-up are centred. The other 27 are 4, 8 or 12 mm away. Aim is 3 mm off at 0° for every run.

${mainTable(fixed)}

The fingertip centres aim for 37 mm above the cabinet floor. That is above the tops of the upright bare cylinders on a level surface. The kit adds both a ball and a foot. Smaller bare objects also use a different dish.

For a closer look at the dish alone, compare C and D on the 27 off-centre starts. Just before the claw descended, the median distance from the ball centre to the target in the horizontal plane was **${ballOffset(fixed,'C')} mm on the flat surface and ${ballOffset(fixed,'D')} mm in the dish**. A difference in positioning need not change the number of deliveries.

## Give the bare cylinders their own grip heights

[Depth control CSV](bare-depth.csv) · We asked the claw to reach the middle of each bare cylinder. Each row compares the same 12 starts at two requested heights. A gain means only the changed version delivered. A loss means only the original did.

| Set-up | Fixed height | Mid-height | Gains | Losses |
|---|---:|---:|---:|---:|
| A · Flat | ${match(only(depth, 'A'), byId)} |
| B · Dish | ${match(only(depth, 'B'), byId)} |

${rimStops(only(depth, 'B'))}

## Change one setting at a time

[Sensitivity CSV](sensitivity.csv) · Every row uses the same nine D starts, with the foot, ball and main dish. The three cylinders each start centred and 8 or 12 mm off on the diagonal. The original counts reuse the corresponding fixed runs. The target and chute centres are 180 mm apart. The 3 mm aim error puts the claw closer to the chute, so it travels 177 mm. Changing travel time changes both speed and acceleration.

| Input | Change | Original deliveries | Changed deliveries | Gains | Losses |
|---|---:|---:|---:|---:|---:|
${diagnostics(changes, byId)}

## Read the CSVs

The [model](../physics.js) counts a **lift** when the base centre rises at least 10 mm during lifting and the bottom clears 25 mm above the floor. A **carry** requires a lift, that same clearance at opening and a centre of mass less than 45 mm horizontally from the claw. A **delivery** is measured separately. The entire assembly must pass below the floor through the chute, with its centre of mass inside the opening.

- \`reference\` gives the original case ID for a changed setting. Distances are in mm, angles in degrees and times in seconds. \`mass\` and \`totalMass\` are the bare and assembled masses in grams.
- \`depth\` is the requested fingertip height and \`stop\` the actual height reached. \`rim\` and \`blocked\` flag descent interrupted by the surface or the object respectively.
- \`settledError\` and \`ballError\` measure horizontal distance from the target to the base and ball centres after one second. Bare objects have no ball. \`peakLift\` is the greatest base rise during lift and carry. \`releaseError\` measures the base centre’s horizontal distance from the chute centre just before opening for a carry. \`clearedAt\` records the delivery time. Blanks mean the quantity did not apply.
- \`force\` limits each radial actuator. \`peakForce\` is the largest sum of normal contact forces across the jaws, including impacts. It reached ${peak.toFixed(2)} N across these runs. \`maxContact\` counts the most fingers pressing at once.
- \`maxOverlap\` tracks the deepest overlap between simulated contact surfaces. The largest was ${worst.summary.maxOverlap.toFixed(3)} mm in \`${worst.id}\`. It measures a numerical approximation in the simulation.

## Reproduce the tables

From this folder, run \`node --test\` to check the plan and reporting logic. Run \`node run.js\` to simulate every case and print the report. Add \`--write\` to replace this page and its four CSVs. No packages are needed.

Keep these files separate from real game scores.
`;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--write')) throw Error('Use node run.js [--write]');
  const { simulate } = require('../physics.js');
  const rows = run(simulate);
  const text = report(rows);
  if (args.length) {
    const save = (name, content) => fs.writeFileSync(path.join(__dirname, name), content);
    save('all.csv', csv(rows));
    for (const name of ['matched', 'bare-depth', 'sensitivity']) save(name + '.csv', csv(group(rows, name)));
    save('README.md', text);
  }
  process.stdout.write(text);
}

module.exports = { run, csv, report };
