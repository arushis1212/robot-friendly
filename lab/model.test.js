'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const model = require('./model.js');

test('simulation summary counts all cases including tilted and moving failures', () => {
  const rows = [[1,0,0,2,0,1], [1,43,12,38,1,0], [4,0,2,7,1,0]];
  assert.deepEqual(model.summarise(rows), {wins:1, moving:2, tipped:1, base:4, ball:38});
  assert.equal(model.summarise([[1,0,0,null,0,1]]).ball, null);
  assert.equal(model.summarise([[0,0,0,0,0,1]]).ball, 0);
});

test('all controls together expose every case exactly once', () => {
  const file = fs.readFileSync(path.join(__dirname,'drops.js'),'utf8');
  const data = JSON.parse(file.split(' = ')[1].trim().slice(0,-1));
  const seen = new Set();
  for (const shape of model.objects) {
    for (const friction of [0.2,0.3,0.45]) {
      for (const offset of model.offsets(shape.id)) {
        for (const {key} of model.conditions(shape.id, friction, offset)) {
          assert.equal(data[key]?.length,24,key);
          assert.equal(seen.has(key),false,key);
          seen.add(key);
        }
      }
    }
  }
  assert.equal(seen.size,270);
  assert.equal(Object.keys(data).length,seen.size);
});

test('every offset has three sets of eight starts', () => {
  const poses = Array.from({length:24}, (_,i) => model.pose(i));
  assert.deepEqual(poses[0], [0,0]);
  assert.deepEqual(poses[8], [0,5]);
  assert.deepEqual(poses[23], [315,-5]);
  assert.equal(new Set(poses.map(String)).size,24);
});
