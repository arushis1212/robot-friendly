'use strict';

// Analytic checks of individual contacts in grams, millimetres and seconds.
// No motion script, display frame or trial outcome enters these tests.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('./dynamics.js');

const dt = 1 / 1200;
const still = [0, 0, 0];
const up = [0, 0, 1];
const block = (mass = 10, inertia = [200, 200, 200, 0]) =>
  D.body({ mass, inertia, center: still }, still);
function near(actual, expected, tolerance = 1e-7) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${expected}, got ${actual}`);
}
function vector(actual, expected, tolerance) {
  expected.forEach((value, i) => near(actual[i], value, tolerance));
}

test('free fall retains lateral speed and follows gravity independently of mass', () => {
  for (const mass of [5, 30]) {
    const b = block(mass);
    b.v = [200, -50, 0];
    const duration = 0.2;
    for (let i = 0; i < 240; i++) {
      D.start(b, dt);
      D.solve(b, [], 12);
      D.advance(b, dt);
    }
    vector(b.v, [200, -50, -9810 * duration]);
    near(b.p[0], 40);
    near(b.p[1], -10);
    // Semi-implicit Euler's position can differ by half a final step.
    near(b.p[2], -0.5 * 9810 * duration ** 2, 0.5 * 9810 * duration * dt + 1e-8);
    vector(b.omega, still);
  }
});

test('a freely rotating asymmetric load keeps world angular momentum', () => {
  const b = block(10, [150, 180, 100, -20]);
  b.spin = [110, -540, 180]; // tensor times angular velocity [1, -3, 2]
  D.start(b, dt);
  vector(b.omega, [1, -3, 2]);
  for (let i = 0; i < 240; i++) {
    D.advance(b, dt);
    D.start(b, dt);
  }
  vector(b.spin, [110, -540, 180]);
  near(Math.hypot(...b.q), 1);
  vector(D.local(b.axes, D.world(b.axes, [1, 2, -3])), [1, 2, -3]);
});

test('a stationary support cancels weight once, without bounce or accumulated sinking', () => {
  const b = block();
  for (let i = 0; i < 240; i++) {
    D.start(b, dt);
    const floor = D.constraint(b, null, null, [0, 0, -5], up, 0, 0.3, dt);
    D.solve(b, [floor], 12);
    near(floor.normal / dt / 1e6, 0.0981); // 10 grams on Earth
    D.advance(b, dt);
  }
  vector(b.v, still);
  vector(b.p, still);
  vector(b.omega, still);
});

test('separating surfaces and a gap too wide to close exert no force or drag', () => {
  for (const [gap, vz] of [[0, 15], [0.1, -60]]) {
    const b = block();
    b.v = [100, -30, vz];
    const floor = D.constraint(b, null, null, [0, 0, -5], up, gap, 1, dt);
    D.solve(b, [floor], 12);
    vector([floor.normal, floor.tx, floor.ty], still);
    vector(b.v, [100, -30, vz]);
    vector(b.omega, still);
  }
});

test('an off-centre frictionless impulse stops the contact point and gives the expected torque', () => {
  const b = block();
  b.v = [0, 0, -90];
  const floor = D.constraint(b, null, null, [4, 0, -5], up, 0, 0, dt);
  D.solve(b, [floor], 12);
  // J = 90 / (1/10 + 4²/200) = 500. Angular impulse about Y is -4J.
  near(floor.normal, 500);
  vector(b.v, [0, 0, -40]);
  vector(b.omega, [0, -10, 0]);
  near(b.v[2] - 4 * b.omega[1], 0);
  D.advance(b, dt);
  vector(b.spin, [0, -2000, 0]);
});

test('a sliding finger conserves normal momentum in the moving head frame', () => {
  const b = block();
  const jaw = { axis: [1, 0, 0], mass: 5, v: -120 };
  const head = [60, 0, 0];
  const hit = D.constraint(b, jaw, head, [5, 0, 0], [-1, 0, 0], 0, 0, dt);
  D.solve(b, [hit], 12);
  // The 5 g fingertip approaches at -60 mm/s in the lab. After an inelastic
  // collision both it and the 10 g load must move at -20 mm/s in the lab.
  near(hit.normal, 200);
  near(jaw.v + head[0], -20);
  vector(b.v, [-20, 0, 0]);
  vector(b.omega, still);
});

test('a moving contact sticks or slips according to a single circular friction limit', () => {
  for (const [mu, share] of [[0, 0], [0.05, 0.2], [0.30, 1]]) {
    const b = block();
    const jaw = { axis: [1, 0, 0], mass: 5, v: -120 };
    const hit = D.constraint(b, jaw, [0, 6, 8], still, [-1, 0, 0], 0, mu, dt);
    D.solve(b, [hit], 64);
    // Normal impulse 400. Sticking in both tangential directions needs
    // 10 g × hypot(6,8) mm/s = 100. At μ=0.05 only 20 is available.
    near(hit.normal, 400);
    near(Math.hypot(hit.tx, hit.ty), share * 100);
    vector(b.v, [-40, 6 * share, 8 * share]);
  }
});

test('oblique sliding resistance rotates with the experiment and opposes the final slip', () => {
  function slide(angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const b = block(27, [7400, 7400, 3200, 0]);
    b.v = [80 * (c - s), 80 * (c + s), -150];
    const corner = [22 * c, 22 * s, -17];
    const hit = D.constraint(b, null, null, corner, up, 0, 0.3, dt);
    const before = b.v.slice();
    D.solve(b, [hit], 80);
    const impulse = D.mul(D.sub(b.v, before), b.mass);
    const slip = D.add(b.v, D.cross(b.omega, corner));
    near(slip[2], 0);
    const speed = Math.hypot(slip[0], slip[1]);
    assert.ok(speed > 1);
    near(impulse[0], -0.3 * impulse[2] * slip[0] / speed, 1e-5);
    near(impulse[1], -0.3 * impulse[2] * slip[1] / speed, 1e-5);
    return [c * impulse[0] + s * impulse[1], c * impulse[1] - s * impulse[0], impulse[2]];
  }
  vector(slide(Math.PI / 4), slide(0), 1e-5);
});

test('three equal equatorial contacts cannot lift by squeezing without friction', () => {
  for (const mu of [0, 0.2]) {
    const b = block(20, [1600, 1600, 1600, 0]);
    b.v = [0, 0, -40];
    const contacts = [0, 1, 2].map(i => {
      const angle = 2 * Math.PI * i / 3;
      const axis = [Math.cos(angle), Math.sin(angle), 0];
      const jaw = { axis, mass: 5, v: -120 };
      return D.constraint(b, jaw, still, D.mul(axis, 10), D.mul(axis, -1), 0, mu, dt);
    });
    D.solve(b, contacts, 64);
    // By symmetry each finger gives up 5 × 120 units of radial momentum.
    // Sliding friction can arrest only 3 × μ × 600 / 20 of the falling speed.
    for (const c of contacts) {
      near(c.normal, 600);
      near(Math.hypot(c.tx, c.ty), mu * 600);
    }
    vector(b.v, [0, 0, -40 + 90 * mu]);
    vector(b.omega, still);
  }
});

test('frictionless fingers below the equator can support a sphere by shape alone', () => {
  const b = block(20, [3200, 3200, 3200, 0]);
  D.start(b, dt);
  // At 30° below the equator half of each normal impulse acts upwards.
  // A radial slider supplies the horizontal component, not the full normal.
  const normal = b.mass * 9810 * dt / (3 * 0.5);
  const horizontal = Math.sqrt(3) / 2;
  const contacts = [0, 1, 2].map(i => {
    const angle = 2 * Math.PI * i / 3;
    const axis = [Math.cos(angle), Math.sin(angle), 0];
    const jaw = { axis, mass: 5, v: -normal * horizontal / 5 };
    const n = [-axis[0] * horizontal, -axis[1] * horizontal, 0.5];
    return D.constraint(b, jaw, still, D.mul(n, -20), n, 0, 0, dt);
  });
  D.solve(b, contacts, 64);
  for (const c of contacts) {
    near(c.normal, normal);
    near(c.jaw.v, 0);
    near(Math.hypot(c.tx, c.ty), 0);
  }
  vector(b.v, still);
  vector(b.omega, still);
});
