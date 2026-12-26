'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spot, grip, limit, gap } = require('./practice.js');
const ten = (...points) => Array.from({ length: 10 }, (_, i) => points[i % points.length]);
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.000001, a + ' differs from ' + b);

test('the tightest circle is independent of order and duplicate marks', () => {
  for (const p of [ten([46, 45], [54, 45], [50, 45]), ten([54, 45], [46, 45]).reverse()]) {
    const s = spot(120, 100, p);
    assert.equal(s.status, 'go');
    near(s.x, 50);
    near(s.y, 45);
    near(s.diameter, 8);
    near(s.clearance, 45);
  }
  near(spot(90, 90, ten([45, 45])).diameter, 0);
});

test('a three-point circle catches marks a pairwise diameter test would miss', () => {
  const s = spot(120, 120, ten([45, 45], [55, 45], [50, 53]));
  near(s.x, 50);
  near(s.y, 47.4375);
  near(s.diameter, 11.125);
  assert.equal(s.status, 'stop');
});

test('exact 10 mm diameter and 42 mm clearance pass, but just over size or too close fails', () => {
  assert.equal(spot(84, 84, ten([42, 37], [42, 47])).status, 'go');
  assert.equal(spot(84, 84, ten([42, 37], [42, 47.01])).status, 'stop');
  for (const point of [[35,50],[65,50],[50,35],[50,65]]) {
    assert.equal(spot(100, 100, ten(point)).status, 'stop');
  }
  assert.equal(spot(83.99, 90, ten([42, 45])).status, 'stop');
});

test('missing, outside or invalid coordinates and dimensions cannot pass', () => {
  for (const [width, points] of [[null,ten([50,50])],[120,ten([null,50])],[120,[]]]) {
    assert.equal(spot(width, 120, points).status, 'wait');
  }
  for (const [width, points] of [[100,ten([101,50])],[120,ten([42,-1])],[0,ten([1,2])],[120,ten(['x',40])],[Infinity,ten([40,40])]]) {
    assert.equal(spot(width, 120, points).status, 'invalid');
  }
});

test('all four sets of five are required but only 0 and 4 mm determine grip', () => {
  assert.equal(grip([5,4,0,0]).status, 'go');
  assert.equal(grip([4,4,5,5]).status, 'stop');
  assert.equal(grip([5,5,'',0]).status, 'wait');
  for (const n of [-1,6,2.5,'x','1e0']) assert.equal(grip([5,5,n,0]).status, 'invalid');
});

test('reliable load minus hardware, capped at 20 g, with an explicit estimate if missing', () => {
  assert.equal(limit('','').status, 'wait');
  assert.equal(limit(24, '').grams, 6);
  assert.equal(limit(24, '').estimate, true);
  assert.equal(limit(24, 12.5).grams, 3.5);
  assert.equal(limit(24, 12.5).estimate, false);
  assert.equal(limit(200, 9).grams, 20);
  assert.equal(limit(15, '').status, 'stop');
  assert.equal(limit(14, 11).status, 'stop');
  for (const value of [-1,0,'x','1e2']) assert.equal(limit(24, value).status,'invalid');
});

test('easy covered grabs lead to four follow-ups, with a majority of the five stopping', () => {
  assert.equal(gap([8,10]).status, 'go');
  assert.equal(gap([8,'']).status, 'wait');
  assert.equal(gap([9,5]).status, 'more');
  assert.equal(gap([9,10,9,9,'',6]).status, 'more');
  assert.equal(gap([9,5,10,9,2,3]).status, 'stop');
  assert.equal(gap([9,5,10,8,2,3]).status, 'go');
  assert.equal(gap([9,11]).status, 'invalid');
  assert.equal(gap([10,0,10,-1,5,5]).status,'invalid');
});

test('the worksheet never stores data, calls a service, or loads score scripts', () => {
  const source = ['index.html', 'app.js', 'practice.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('');
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|sendBeacon|fetch\(|XMLHttpRequest|WebSocket|https?:|score\.js/);
  assert.match(source, /aria-live/);
});
