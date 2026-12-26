'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { cases, shapes, rates } = require('./plan.js');
const { simulate, examples } = require('../physics.js');

const flags = ['lifted','carried','delivered','rim','blocked'];

function validate(r) {
  const numbers = ['peakLift','maxOverlap','totalMass','peakForce','settledError','stop','opensAt'];
  const optional = { ballError:r.kit, clearedAt:r.delivered, releaseError:r.carried };
  const valid = k => Number.isFinite(r[k]) && r[k] >= 0;
  const outcome = r.delivered ? 'delivered' : r.carried ? 'chute miss' : r.lifted ? 'dropped' :
    r.rim ? 'rim blocked' : r.blocked ? 'blocked descent' : r.maxContact ? 'lost grip' : 'missed';
  if (r.outcome !== outcome || (r.carried && !r.lifted) || !flags.every(k => typeof r[k] === 'boolean') ||
      !numbers.every(valid) || ![0,1,2,3].includes(r.maxContact) ||
      !Object.entries(optional).every(([k,on]) => on ? valid(k) : r[k] === null)) {
    throw Error('Invalid simulation result for ' + r.id);
  }
}

function collect(model = simulate) {
  const rows = [];
  for (const { options, ...labels } of cases()) {
    const { width, height, mass, frontToBack } = shapes[options.object];
    const expected = { ...options, width, height, mass };
    for (const hz of rates) {
      const iterations = 12;
      const { config, summary, times } = model({ ...options }, { hz, iterations, record:false });
      if (examples[options.object].depth !== frontToBack ||
          Object.entries(expected).some(([key,value]) => config[key] !== value)) {
        throw Error('Unexpected simulation input for ' + labels.id);
      }
      const row = { ...labels, hz, iterations, ...config, frontToBack, opensAt:times?.[5], ...summary };
      validate(row);
      rows.push(row);
    }
  }
  return rows;
}

function csv(rows) {
  const keys = Object.keys(rows[0]);
  const lines = rows.map(row => keys.map(k => {
    if (row[k] === undefined || /[",\r\n]/.test(String(row[k]))) throw Error('Unexpected field ' + k);
    return row[k];
  }).join(','));
  return [keys.join(','), ...lines, ''].join('\n');
}

const count = (rows,key) => rows.filter(r => r[key]).length;
const commands = [
  ['fixed','A','A · Bare, flat'], ['fixed','B','B · Bare, dish'],
  ['fixed','C','C · Kit, flat'], ['fixed','D','D · Kit, dish'],
  ['mid','A','A · Mid-height, flat'], ['mid','B','B · Mid-height, dish'],
  ['weak','D','D · 25% hold, dish'],
];

function report(rows) {
  const plan = cases();
  const index = new Map(rows.map(row => [row.id+'-'+row.hz,row]));
  if (rows.length !== plan.length*rates.length || index.size !== rows.length) throw Error('Incomplete or duplicate cases');
  const get = (id,hz) => {
    const row = index.get(id+'-'+hz);
    if (!row) throw Error('Missing case ' + id);
    return row;
  };
  const changes = [];
  for (const {id} of plan) {
    const [a,b] = rates.map(hz => get(id,hz));
    const diff = flags.filter(k => a[k] !== b[k]).map(k => `${k} ${a[k] ? 'yes → no' : 'no → yes'}`);
    if (a.outcome !== b.outcome || diff.length) {
      changes.push(`| \`${id}\` | ${a.outcome} | ${b.outcome} | ${diff.join(', ') || 'None'} |`);
    }
  }
  const results = commands.map(([group, setup, title]) => {
    const selected = rows.filter(r => r.group === group && r.setup === setup);
    const scores = (subset,key) => rates.map(hz => count(subset.filter(r => r.hz === hz),key)).join(' → ');
    const byObject = Object.keys(shapes).map(object => scores(selected.filter(r => r.object === object),'delivered'));
    const stages = ['lifted','carried','delivered'].map(k => scores(selected,k));
    return `| ${title} | ${[...byObject,...stages].join(' | ')} |`;
  });
  const paired = commands.filter(([group]) => group !== 'fixed').map(([group,setup,title]) => {
    const options = rows.filter(r => r.group === group && r.setup === setup);
    const score = gain => rates.map(hz => options.filter(r => r.hz === hz && r.delivered === gain &&
      get(r.reference,hz).delivered !== gain).length).join(' → ');
    return `| ${title} | ${score(true)} | ${score(false)} |`;
  });
  const rims = rates.map(hz => count(rows.filter(r => r.hz === hz && r.group === 'mid' && r.setup === 'B'),'rim'));
  const early = rates.map(hz => rows.filter(r => r.hz === hz && r.group === 'weak' && r.delivered &&
    r.clearedAt < r.opensAt).length);
  const overlap = rates.map(hz => Math.max(...rows.filter(r => r.hz === hz).map(r => r.maxOverlap)).toFixed(3));

  return `# Four household objects in a virtual claw

**These are simulations with assumed shapes, masses and friction.** The [fixed plan](PLAN.md) gives each object four starts, centred and 4, 8 or 12 mm away along one diagonal. Each start gets seven commands. The [CSV](runs.csv) includes all 112 cases at both time steps, including failures.

## What reached the chute?

Read each pair as **1,200 → 2,400 steps per second**. Each object column counts deliveries out of four starts at each resolution. The last three columns count each stage across all 16 starts. A delivery counts when the entire assembly passes below the floor through the chute. Lift and carry are separate checks.

| Command | Die | Eraser | Spool | Cap | Lifted | Carried | Delivered |
|---|---:|---:|---:|---:|---:|---:|---:|
${results.join('\n')}

The first four rows use the same 37 mm fingertip height, above every upright bare object on a level surface. The kit adds a foot, ring and ball. Comparing C with D keeps that kit and changes the surface.

## What changes at the same start?

We asked A and B to reach the middle of the bare object instead. The dish rim stopped B early on **${rims.join(' → ')}** of the 16 requests. In D we kept the original height and reduced the force limit per actuator from 0.22 N to 0.055 N during transport only.

**Why can deliveries exceed carries?** With the weaker hold, **${early.join(' → ')}** objects cleared the opening before the claw began to open. The carry check happens at opening. An object that falls early can still land in the chute.

A gain means only the changed command delivered. A loss means only its original delivered. Each comparison uses 16 matched starts per resolution.

| Change from the fixed command | Gains | Losses |
|---|---:|---:|
${paired.join('\n')}

## Where did the time steps disagree?

${changes.length ? ['| Case ID | Outcome at 1,200 | Outcome at 2,400 | Changed flags |','|---|---|---|---|',...changes].join('\n') : 'Every outcome label and all five flags agreed.'}

We checked the outcome and the lift, carry, delivery, rim and blocked-descent flags. Continuous measurements can differ too. Maximum simulated contact overlap was ${overlap[0]} mm at 1,200 steps per second and ${overlap[1]} mm at 2,400.

## Limits and reproduction

The [model](../physics.js) uses rigid boxes for the die and eraser, a solid spool with a narrow core and a solid cylinder for the cap. The kit stays attached. The tests use one orientation and one aim error. These counts cannot predict performance with real objects or machines. Keep them separate from the [cylinder study](../batch/README.md) and physical results.

In the CSV, \`hz\` is steps per second, \`frontToBack\` is an object dimension, \`depth\` is requested fingertip height and \`stop\` is actual height. Lengths are in mm, angles in degrees, times in seconds, masses in g and forces in N. \`hold\` is the fraction of actuator force during transport. Compare \`clearedAt\` with \`opensAt\` for early arrivals. \`reference\` points to the matching fixed case at the same resolution. See the [field definitions](../batch/README.md#read-the-csvs) for stage checks and blank fields.

From this folder run \`node --test\` to verify the data. Run \`node run.js\` to simulate both resolutions and print the summary, or \`node run.js --write\` to overwrite this page and the CSV. No packages are needed.
`;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--write')) throw Error('Use node run.js [--write]');
  const rows = collect(), text = report(rows);
  if (args.length) {
    fs.writeFileSync(path.join(__dirname,'runs.csv'),csv(rows));
    fs.writeFileSync(path.join(__dirname,'README.md'),text);
  }
  process.stdout.write(text);
}

module.exports = { collect, report, csv };
