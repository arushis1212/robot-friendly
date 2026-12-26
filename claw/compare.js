'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { cases } = require('./batch/plan.js');
const { defaults } = require('./physics.js');
const { run } = require('./batch/run.js');

const stages = ['lifted', 'carried', 'delivered'];
const groups = { matched:'Fixed comparison', 'bare-depth':'Bare depth control', sensitivity:'One setting changed' };

// The two generators write only unquoted identifiers, labels, numbers and flags.
function table(text, plan) {
  const [header,...lines] = text.trimEnd().split(/\r?\n/);
  const keys = header.split(',');
  if (new Set(keys).size !== keys.length || lines.length !== plan.length) throw Error('Invalid study table');
  const rows = new Map();
  for (const line of lines) {
    const fields = line.split(',');
    if (fields.length !== keys.length || line.includes('"')) throw Error('Unexpected CSV format');
    const row = Object.fromEntries(keys.map((key,i) => [key,fields[i]]));
    if (rows.has(row.id)) throw Error('Duplicate case ' + row.id);
    rows.set(row.id,row);
  }
  for (const { id } of plan) if (!rows.has(id)) throw Error('Missing case ' + id);
  return rows;
}

function field(text) {
  if (text === '') return null;
  if (text === 'true' || text === 'false') return text === 'true';
  const number = Number(text);
  return Number.isFinite(number) && String(number) === text ? number : text;
}

function check(id, s) {
  const valid = stages.every(k => typeof s[k] === 'boolean') &&
    [s.peakLift,s.maxOverlap].every(v => Number.isFinite(v) && v >= 0);
  const allowed = s.delivered ? ['delivered'] : s.carried ? ['chute miss'] : s.lifted ? ['dropped'] :
    ['rim blocked','blocked descent','lost grip','missed'];
  if (!valid || !allowed.includes(s.outcome) || (s.carried && !s.lifted) || (s.lifted && s.peakLift < 10)) {
    throw Error('Inconsistent result for ' + id);
  }
}

// Reuse the batch validator on stored data only. No physics runs are needed.
function pair(original, repeat) {
  const plan = cases();
  const full = table(original,plan), fine = table(repeat,plan);
  let index = 0;
  const rows = run(() => {
    const { options, ...labels } = plan[index++];
    const row = { ...full.get(labels.id) };
    const config = { ...options, ...Object.fromEntries(Object.entries(defaults).filter(([k]) => !(k in options))) };
    for (const [k,v] of Object.entries({ ...labels, ...config })) {
      if (row[k] !== String(v)) throw Error('Incorrect ' + k + ' for ' + labels.id);
      delete row[k];
    }
    const summary = Object.fromEntries(Object.entries(row).map(([key,text]) => [key,field(text)]));
    check(labels.id,summary);
    return { config, summary };
  });
  return rows.map(row => {
    const r = fine.get(row.id);
    const half = {
      outcome:r.outcome_2400, peakLift:field(r.peak_lift_mm), maxOverlap:field(r.overlap_mm),
      lifted:field(r.lifted), carried:field(r.carried), delivered:field(r.delivered),
    };
    check(row.id,half);
    return { ...row, half };
  });
}

function compare(rows) {
  const changed = (r,k) => r.summary[k] !== r.half[k];
  const differs = r => ['outcome',...stages].some(k => changed(r,k));
  const different = rows.filter(differs);
  const flips = rows.filter(r => changed(r,'delivered')).length;
  const table = Object.entries(groups).map(([name,title]) => {
    const group = rows.filter(r => r.group === name);
    const total = key => group.filter(r => r[key].delivered).length;
    const count = k => group.filter(r => changed(r,k)).length;
    return `| ${title} | ${group.length} | ${total('summary')} | ${total('half')} | ${count('delivered')} | ${count('outcome')} |`;
  });
  const detail = different.map(r => {
    const flags = stages.filter(k => changed(r,k)).map(k =>
      `${k} ${r.summary[k] ? 'yes → no' : 'no → yes'}`);
    return `| \`${r.id}\` | ${r.summary.outcome} | ${r.half.outcome} | ${flags.join(', ') || 'None'} |`;
  });
  return `# Does halving the time step change the result?

**Delivery changed in ${flips} of ${rows.length} cases.** We compared the same [planned inputs](batch/PLAN.md) at [1,200 steps per second](batch/all.csv) and [2,400 steps per second](resolution.csv). This checks how sensitive the simulation is to the size of each step. Agreement alone cannot establish accuracy on real hardware.

| Group | Cases | Delivered at 1,200 | Delivered at 2,400 | Delivery changed | Outcome label changed |
|---|---:|---:|---:|---:|---:|
${table.join('\n')}

## Cases that changed

${detail.length ? ['| Case ID | Outcome at 1,200 | Outcome at 2,400 | Changed flags |', '|---|---|---|---|', ...detail].join('\n') : 'All outcome labels and lift, carry and delivery flags agreed.'}

Delivery is scored independently of lift and carry. The comparison checks these flags and the final outcome label. Continuous values such as peak lift may still differ.

Run \`node claw/compare.js --write\` from the project root to rebuild this page from the saved CSVs. Run \`node --test claw/study.test.js\` to verify the saved tables and reports.
`;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--write')) throw Error('Use node compare.js [--write]');
  const read = name => fs.readFileSync(path.join(__dirname,name),'utf8');
  const text = compare(pair(read('batch/all.csv'),read('resolution.csv')));
  if (args.length) fs.writeFileSync(path.join(__dirname,'resolution.md'),text);
  else process.stdout.write(text);
}

module.exports = { pair, compare };
