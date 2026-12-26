'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {defaults,limits}=require('./physics.js');
const {compare,stress,changed}=require('./trials.js');

test('comparison keeps every input except surface and attachment',()=>{
  for(const kit of [true,false]) for(const dish of [true,false]) {
    const cfg={...defaults,kit,dish,object:'die',mass:4};
    const rows=compare(cfg);
    assert.equal(new Set(rows.map(r=>[r.config.kit,r.config.dish].join())).size,4);
    assert.deepEqual(rows.filter(r=>r.selected).map(r=>r.config),[cfg]);
    for(const {config} of rows) assert.deepEqual({...config,kit,dish},cfg);
  }
});
test('one change per trial with no duplicates or illegal settings at the limits',()=>{
  assert.equal(stress(defaults).length,8);
  for(const value of [0,1]) {
    const cfg={...defaults,...Object.fromEntries(Object.entries(limits).map(([k,v])=>[k,v[value]]))};
    const rows=stress(cfg);
    assert.deepEqual(rows[0].config,cfg);
    const seen=new Set();
    for(const {config} of rows.slice(1)) {
      const keys=Object.keys(config).filter(k=>config[k]!==cfg[k]);
      assert.equal(keys.length,1);
      const [k]=keys;
      assert.ok(config[k]>=limits[k][0]&&config[k]<=limits[k][1]);
      assert.ok(!seen.has(JSON.stringify(config)));
      seen.add(JSON.stringify(config));
    }
  }
});
test('a delivery can agree when a carry does not',()=>{
  const summary={outcome:'delivered',lifted:true,carried:true,delivered:true};
  assert.deepEqual(changed({summary,refined:{...summary,carried:false}}),['carried']);
  assert.deepEqual(changed({summary,refined:{...summary}}),[]);
});

test('an early animation callback cannot index before the first frame or rewind a scrub',()=>{
  const {playbackTime}=require('./trials.js');
  assert.equal(playbackTime(0,130,100,1),0);
  assert.equal(playbackTime(2,130,100,.25),2);
  assert.equal(playbackTime(2,130,330,.25),2.05);
});
