'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { simulate, assembly, profile, defaults, examples } = require('./physics.js');
const near = (x, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(x - expected) < tolerance, 'expected ' + expected + ', got ' + x);

test('named examples are optional and cannot change ordinary cylinder settings', () => {
  assert.equal(Object.hasOwn(defaults, 'object'), false);
  for (const object of ['cylinder', 'constructor', '__proto__', '', undefined, null, ['die']]) {
    assert.throws(() => simulate({ object }), /object/i);
  }
  assert.throws(() => simulate({ object: 'spool', mass: 0 }), /mass/i);
  const custom = { width: 28, height: 15, mass: 3, dish: true, kit: false, placement: 4 };
  const cylinder = simulate(custom);
  const cap = simulate({ ...custom, object: 'cap' });
  assert.equal(Object.hasOwn(cylinder.config, 'object'), false);
  assert.deepEqual(cap.summary, cylinder.summary);
  assert.deepEqual(cap.frames, cylinder.frames);
});

test('bare shapes have fixed dimensions, default mass and the correct circumscribed dish', () => {
  for (const [object, w, d, h, m, footprint] of [
    ['die', 16, 16, 16, 4, Math.sqrt(512)], ['eraser', 30, 16, 12, 7, 34],
    ['spool', 24, 24, 22, 8, 24], ['cap', 28, 28, 15, 3, 28],
  ]) {
    const options = { object, kit: false, dish: true, width: 40, height: 25 };
    const body = assembly(options);
    const shape = examples[object];
    assert.deepEqual([shape.width, shape.depth, shape.height, shape.mass], [w, d, h, m]);
    near(body.footprint, footprint);
    near(body.mass, m);
    near(body.center[2], h / 2);
    near(profile(options)[0].r, footprint > 33 ? 23 : 16.5);
    near(profile({ ...options, kit: true })[0].r, 23);
    const changed = assembly({ ...options, mass: 12 });
    near(changed.mass, 12);
    for (let i = 0; i < 3; i++) near(changed.inertia[i], body.inertia[i] * 12 / m);
  }
});

test('the die and eraser have rectangular faces and independent moments about all three axes', () => {
  for (const [object, w, d, h, m] of [['die', 16, 16, 16, 4], ['eraser', 30, 16, 12, 7]]) {
    const body = assembly({ object, kit: false });
    assert.deepEqual(body.cylinders, []);
    assert.deepEqual(body.boxes, [{ x: 0, w, d, low: 0, high: h, m }]);
    near(body.inertia[0], m * (d*d + h*h) / 12);
    near(body.inertia[1], m * (w*w + h*h) / 12);
    near(body.inertia[2], m * (w*w + d*d) / 12);
    near(body.inertia[3], 0);
  }
});

test('the spool has a narrow core between two flanges and uniform mass per unit volume', () => {
  const body = assembly({ object: 'spool', kit: false });
  assert.deepEqual(body.cylinders.map(p => [p.r, p.low, p.high]), [[12, 0, 3], [7, 3, 19], [12, 19, 22]]);
  const [lower, core, upper] = body.cylinders;
  near(lower.m, upper.m);
  near(core.m / lower.m, (7*7*16) / (12*12*3));
  near(body.inertia[2], (2 * lower.m * 144 + core.m * 49) / 2);
  near(body.inertia[0], 2 * lower.m * ((3*144 + 9) / 12 + 9.5**2) + core.m * (3*49 + 256) / 12);
});

test('mount offsets move the example and ring together while the foot stays centred', () => {
  for (const [object, height, mass] of [['die', 16, 4], ['eraser', 12, 7], ['spool', 22, 8], ['cap', 15, 3]]) {
    const body = assembly({ object, kit: true, mount: 3 });
    const [foot, ring] = body.cylinders.slice(-2);
    assert.deepEqual([foot.x, foot.r, foot.low, foot.high], [0, 22, 0, 2]);
    assert.deepEqual([ring.x, ring.r, ring.low, ring.high], [3, 10, height+2, height+7]);
    assert.ok([...body.boxes, ...body.cylinders.slice(0, -2)].every(p => p.x === 3));
    near(body.mass, mass + 7.2279);
    near(body.ball[0], 3);
    near(body.ball[2], height + 7 + Math.sqrt(319));
    near(body.center[0], 3 * (body.mass - foot.m) / body.mass);
    assert.ok(body.inertia[3] < 0);
  }
});

test('bare boxes start 3 mm above the slope at the furthest corner and settle on the floor', () => {
  for (const [object, w, h, floor, slope] of [['die', 16, 16, 16.5, 45], ['eraser', 30, 12, 23, 50]]) {
    const { config, frames } = simulate({ object, width: 40, height: 25, mass: 9, kit: false,
      placement: 8, bearing: 0, dish: true, depth: 37 });
    assert.deepEqual([config.width, config.height, config.mass, config.depth], [w, h, 9, 37]);
    const corner = Math.hypot(8 + w / 2, 8);
    near(frames[0].p[2], 2 + (corner - floor) * Math.tan(slope * Math.PI / 180) + 3, 0.001);
    const settled = frames.find(f => f.phase === 'Lower');
    near(settled.p[2], 2, 0.1);
    assert.ok(frames.some(f => Math.hypot(f.q[1], f.q[2]) > 0.01));
  }
});

test('three rounded fingers close against box faces and the last corner must clear the lip', () => {
  for (const [object, height] of [['die', 16], ['eraser', 12]]) {
    const options = { object, kit: false, dish: false, placement: 0, closed: 8, depth: 2 + height / 2 };
    const { frames, summary } = simulate(options);
    assert.equal(summary.maxContact, 3);
    const closed = frames.filter(f => f.phase === 'Close').at(-1).jaws;
    assert.ok(Math.max(...closed) - Math.min(...closed) > 2);
    assert.ok(summary.lifted && summary.carried && summary.delivered);
    const cleared = frames.find(f => f.delivered);
    const [w, x, y, z] = cleared.q;
    const zx = 2 * (x*z - w*y), zy = 2 * (y*z + w*x), zz = 1 - 2 * (x*x + y*y);
    const highest = cleared.p[2] + Math.abs(zx) * examples[object].width / 2 +
      Math.abs(zy) * 8 + Math.max(0, zz * height);
    assert.ok(highest < 0);
    const smooth = simulate({ ...options, grip: 0 }, { record: false }).summary;
    assert.ok(smooth.maxContact > 0 && !smooth.lifted);
  }
});

test('a spool flange can catch frictionless fingers that slip off a solid cylinder', () => {
  const options = { width: 24, height: 22, mass: 8, kit: false, dish: false,
    placement: 0, closed: 8, depth: 13, grip: 0 };
  const spool = simulate({ ...options, object: 'spool' }, { record: false }).summary;
  const solid = simulate(options, { record: false }).summary;
  assert.ok(spool.lifted && spool.carried && spool.delivered);
  assert.ok(solid.maxContact > 0 && !solid.lifted);
});
