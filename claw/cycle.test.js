'use strict';

// Exercise the full model and its recorded poses. These are virtual fixtures.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { simulate, TIP } = require('./physics.js');

const openingX = 180;
const phase = (frames, name) => frames.filter(f => f.phase === name);
const upright = ([, x, y]) => 1 - 2 * (x * x + y * y);
function near(actual, expected, tolerance) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `expected ${expected} ± ${tolerance}, got ${actual}`);
}

function run(options, outcome, lifted, carried, delivered) {
  const cycle = simulate(options);
  const { frames, summary: s, config: c } = cycle;
  assert.deepEqual([s.outcome, s.lifted, s.carried, s.delivered],
    [outcome, lifted, carried, delivered]);
  assert.deepEqual([...new Set(frames.map(f => f.phase))],
    ['Settle', 'Lower', 'Close', 'Lift', 'Carry', 'Open', 'Check']);
  assert.equal(s.releaseError !== null, carried);
  assert.equal(s.clearedAt !== null, delivered);
  assert.equal(frames.at(-1).delivered, delivered);
  let lastTime = -1;
  for (const f of frames) {
    assert.ok(f.t > lastTime);
    lastTime = f.t;
    assert.ok([...f.p, ...f.head, ...f.jaws, f.normal].every(Number.isFinite));
    near(Math.hypot(...f.q), 1, 1e-8);
    assert.ok(f.normal >= 0 && f.fingers >= 0 && f.fingers <= 3);
    assert.ok(f.jaws.every(r => r >= c.closed / 2 + TIP && r <= c.open / 2 + TIP));
    assert.equal(f.delivered, delivered && f.t >= s.clearedAt);
  }
  return cycle;
}

test('a full cycle grips, lifts, transports and releases before the entire load clears the chute', () => {
  const { frames, summary: s, config: c } = run({}, 'delivered', true, true, true);
  const close = phase(frames, 'Close').at(-1);
  const carry = phase(frames, 'Carry');
  assert.equal(close.fingers, 3);
  assert.ok(close.normal > 0);
  assert.ok(close.jaws.every(r => r < c.open / 2 + TIP));
  assert.ok(s.peakLift > 60);
  assert.ok(carry[0].p[0] < 5 && carry.at(-1).p[0] > openingX - 5);
  assert.ok(carry.every(f => f.p[2] > 50 && f.fingers > 0 && !f.delivered));
  const open = phase(frames, 'Open');
  assert.ok(open[0].t < s.clearedAt && open[0].p[2] > 50);
  assert.ok(open.at(-1).jaws.every(r => r > c.open / 2 + TIP - 0.1));

  // The foot crosses first. The 40 mm ball must also go below the lip.
  const ballTop = f => f.p[2] + (c.height + 7 + Math.sqrt(319)) * upright(f.q) + 20;
  const partlyThrough = open.find(f => f.p[2] < -5 && ballTop(f) > 5);
  assert.ok(partlyThrough && !partlyThrough.delivered);
  const cleared = frames.find(f => f.delivered);
  assert.ok(ballTop(cleared) < 0);
  assert.ok(Math.hypot(cleared.p[0] - openingX, cleared.p[1]) + 22 < c.chute / 2);

  // Independently recover acceleration from the recorded centre of mass
  // during unsupported descent. The attached load must not follow the head.
  const falling = open.filter(f => f.normal === 0 && !f.delivered).slice(-3);
  assert.equal(falling.length, 3);
  const [a, b, d] = falling;
  const z = f => f.p[2] + 17.47 * upright(f.q);
  near(d.t - b.t, b.t - a.t, 1e-8);
  near((z(d) - 2 * z(b) + z(a)) / (b.t - a.t) ** 2, -9810, 5);
});

test('a weak squeeze makes contact but leaves the prize behind', () => {
  const { frames, summary: s } = run({ force: 0.02 }, 'lost grip', false, false, false);
  assert.ok(s.maxContact > 0 && s.peakForce > 0);
  assert.ok(s.peakLift < 5);
  assert.ok(frames.at(-1).p[0] < 20);
});

test('cutting power during travel loses an already lifted prize', () => {
  const { frames } = run({ hold: 0 }, 'dropped', true, false, false);
  const carry = phase(frames, 'Carry');
  assert.ok(carry[0].p[2] > 50);
  assert.ok(carry.at(-1).p[2] < 10);
  assert.equal(carry.at(-1).fingers, 0);
  assert.ok(carry.at(-1).head[0] - carry.at(-1).p[0] > 100);
});

test('a 38 mm opening stops above the equator of a centred 40 mm ball', () => {
  const { summary: s, frames } = run({ open: 38, placement: 0 }, 'blocked descent', false, false, false);
  assert.ok(s.blocked && !s.rim);
  const ballZ = 2 + 2 + 25 + 5 + Math.sqrt(319);
  const contactZ = ballZ + Math.sqrt((20 + TIP) ** 2 - (19 + TIP) ** 2);
  near(s.stop, contactZ, 1);
  near(Math.min(...frames.map(f => f.head[2])), s.stop, 0.01);
});

test('the first bend of the rounded finger clears the main dish slope', () => {
  const { summary: s } = run({ open: 52, depth: 6 }, 'delivered', true, true, true);
  assert.ok(s.rim && !s.blocked);
  // The first bend lies 4 mm outside and 3 mm above the tip centre.
  // The slope starts 23 mm from the axis at a height of 2 mm.
  const slope = 50 * Math.PI / 180;
  const r = 26 + TIP + 4;
  const distance = (s.stop + 3 - 2) * Math.cos(slope) - (r - 23) * Math.sin(slope);
  assert.ok(distance >= TIP - 0.01 && distance < TIP + 0.25);
});

test('a short bare cylinder in a deep dish can be unreachable even with a low command', () => {
  const { summary: s } = run({ kit: false, width: 20, height: 12, depth: 6 },
    'rim blocked', false, false, false);
  assert.ok(s.rim && s.stop - TIP > 2 + 12);
  assert.equal(s.maxContact, 0);
});

test('a 32 mm chute blocks the 44 mm foot despite an accurate carry', () => {
  const { frames, summary: s } = run({ chute: 32 }, 'chute miss', true, true, false);
  assert.ok(s.releaseError < 5);
  near(frames.at(-1).p[2], 0, 1);
});

test('a wide chute can still miss when the claw releases beyond its edge', () => {
  const { summary: s, config: c } = run({ release: 40 }, 'chute miss', true, true, false);
  assert.ok(s.releaseError > c.chute / 2);
});

test('real clearance counts even when the base rose less than 50 mm', () => {
  const { summary: s } = run({ dish: false, placement: 0, depth: 6 },
    'delivered', true, true, true);
  assert.ok(s.peakLift > 25 && s.peakLift < 50);
});

test('a tilted, off-centre assembly settles and rotates during transfer', () => {
  const { frames } = run({ mount: 3, placement: 12, bearing: 45, aim: 2 },
    'delivered', true, true, true);
  const settle = phase(frames, 'Settle').map(f => upright(f.q));
  assert.ok(Math.min(...settle) < Math.cos(5 * Math.PI / 180));
  assert.ok(settle.at(-1) > Math.cos(3 * Math.PI / 180));
  const carry = phase(frames, 'Carry').map(f => upright(f.q));
  assert.ok(Math.max(...carry) - Math.min(...carry) > 1e-6);
});
