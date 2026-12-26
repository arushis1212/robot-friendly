'use strict';

// Fixed before running the batch. See PLAN.md for units, controls and comparisons.
const baseline = {
  mount: 0, chute: 72, aim: 3, aimAngle: 0,
  open: 64, closed: 18, depth: 37, force: 0.22,
  grip: 0.35, surface: 0.3, travel: 0.85, release: 0,
};
const cylinders = [
  { width: 20, height: 12, mass: 5 },
  { width: 25, height: 25, mass: 20 },
  { width: 40, height: 20, mass: 20 },
];
const alternatives = {
  force: [0.11, 0.44], grip: [0.15, 0.60], depth: [31, 43], travel: [0.50, 1.20],
};

function fixed() {
  const rows = [];
  for (const cylinder of cylinders) {
    for (const placement of [0, 4, 8, 12]) {
      for (const bearing of placement === 0 ? [0] : [0, 45, 90]) {
        const pair = `${cylinder.width}x${cylinder.height}-${placement}-${bearing}`;
        for (const setup of 'ABCD') {
          const kit = 'CD'.includes(setup), dish = 'BD'.includes(setup);
          const options = { ...baseline, ...cylinder, kit, dish, placement, bearing };
          rows.push({ id: pair + '-' + setup, group: 'matched', setup, reference: '', factor: '', options });
        }
      }
    }
  }
  return rows;
}

function varied(base, group, factor, value) {
  const reference = base.id;
  const id = `${reference}-${factor}-${value}`;
  const options = { ...base.options, [factor]: value };
  return { id, group, setup: base.setup, reference, factor, options };
}

function cases() {
  const rows = fixed();
  const sensitivity = [], depth = [];
  for (const row of rows) {
    const { bearing, placement, height } = row.options;
    if (placement && bearing !== 45) continue;
    if ('AB'.includes(row.setup)) depth.push(varied(row, 'bare-depth', 'depth', 2 + height / 2));
    if (row.setup !== 'D' || placement === 4) continue;
    for (const [factor, values] of Object.entries(alternatives)) {
      for (const value of values) sensitivity.push(varied(row, 'sensitivity', factor, value));
    }
  }
  return [...rows, ...sensitivity, ...depth];
}

module.exports = { cases, baseline, alternatives, cylinders };
