'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {simulate, assembly} = require('./physics.js');

test('the model starts with the same solid-print masses and ball position as the drop study', () => {
  const data = assembly({mass:20,height:25,width:25,kit:true,mount:0});
  assert.ok(Math.abs(data.mass - 27.228)<0.01);
  assert.ok(Math.abs(data.center[2] - 17.45)<0.08);
  assert.ok(Math.abs(data.ball[2] - 49.86)<0.01);
});
test('a powerless open claw cannot lift a centred object', () => {
  const {summary,frames}=simulate({force:0, placement:0});
  assert.equal(summary.delivered,false);
  assert.ok(summary.peakLift<1);
  assert.ok(frames.every(f=>f.p.every(Number.isFinite)));
});
test('with a fixed high stop the fingers miss a short bare cylinder', () => {
  const {summary}=simulate({kit:false,dish:false,depth:45});
  assert.equal(summary.lifted,false);
  assert.equal(summary.delivered,false);
});
test('incorrect inputs are rejected', () => {
  for(const cfg of [{force:-1},{mass:NaN},{open:12,closed:25},{height:0},{travel:0},{kit:'no'}])
    assert.throws(()=>simulate(cfg));
});

test('a blocked jaw can reach the specified radial stall force at both time steps', () => {
  const setup={kit:false,width:25,height:25,placement:0,dish:false,depth:14,closed:8,
    open:64,grip:.3,force:.9};
  for(const hz of [1200,2400]){
    const hold=simulate(setup,{hz}).frames.filter(f=>f.t>=2.18 && f.t<=2.3);
    const mean=hold.reduce((s,f)=>s+f.normal/3,0)/hold.length;
    assert.ok(Math.abs(mean-setup.force)<.01, hz+' Hz stalled at '+mean);
  }
});
