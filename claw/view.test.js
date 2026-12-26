'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ClawView = require('./view.js');

const kit = { kit: true, dish: true, width: 25, height: 25, mount: 0, chute: 72 };
const frame = { p: [0,0,2], q: [1,0,0,0], head: [0,0,125], jaws: [36,36,36] };

function mock() {
  let pixels;
  const fake = {
    width: 648, height: 360,
    getContext() {
      return {
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: image => { pixels = new Uint8ClampedArray(image.data); },
      };
    },
  };
  const view = ClawView.create(fake);
  return (...args) => {
    view.draw(...args);
    return pixels;
  };
}

test('uses supplied transforms, preserves each frame and does not animate on its own', () => {
  const draw = mock();
  const before = JSON.stringify([frame, kit]);
  const front = draw(frame, kit);
  assert.ok(front.length > 300000);
  assert.ok(new Set(front).size > 120);
  assert.deepEqual(draw({ ...frame, t: 900 }, kit), front);
  for (const change of [
    { p: [56,0,30] }, { q: [0.924,0,0.383,0] }, { head: [80,4,40] }, { jaws: [30,17,16] },
  ]) assert.ok(!Buffer.from(front).equals(Buffer.from(draw({...frame, ...change}, kit))));
  assert.equal(JSON.stringify([frame, kit]), before);
});

test('camera and geometry changes invalidate cached surfaces', () => {
  const draw = mock();
  const image = (...args) => Buffer.from(draw(...args));
  const front = image(frame, kit);
  for (const angle of ['top', 'side']) assert.ok(!front.equals(image(frame, kit, angle)));
  for (const change of [{ kit:false }, { dish:false }, { width:40 }, { chute:52 }, { mount:3 }]) {
    assert.ok(!front.equals(image(frame, { ...kit, ...change })));
  }
  assert.deepEqual(image(frame, kit), front);
});

test('the deck hides an object below it from the front', () => {
  const draw = mock();
  const deep = {...frame, p: [180,0,-110]};
  assert.deepEqual(draw(deep, kit), draw({...deep, p:[180,0,-400]}, kit));
});

test('classic scripts resize with the CSS box, with a cap on sample count', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const browser = vm.createContext({});
  for (const name of ['dynamics', 'physics', 'view']) {
    vm.runInContext(fs.readFileSync(require.resolve('./' + name + '.js'), 'utf8'), browser);
  }
  let size;
  const canvas = {
    clientWidth: 320, clientHeight: 180,
    getContext(name) {
      assert.equal(name, '2d');
      return {
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: image => { size = image.data.length; },
      };
    },
  };
  const view = browser.ClawView.create(canvas);
  view.draw(frame, kit);
  assert.equal(size,640*360*4);
  canvas.clientWidth = 900;
  canvas.clientHeight = 504;
  view.draw(frame, kit);
  assert.equal(size,1500*840*4);
});

test('a prize clears the chute because of its simulated position, independent of the outcome flag', () => {
  const {config,frames} = require('./physics.js').simulate();
  const draw = mock();
  const near = frames.find(f => f.p[2] < -10);
  const end = frames.at(-1);
  assert.ok(near && end.p[2] < -150);
  for (const camera of ['angle','side','top']) {
    const image = f => Buffer.from(draw(f,config,camera));
    const visible = image(near);
    assert.ok(visible.equals(image({...near, delivered:true})));
    assert.ok(!visible.equals(image({...near, p:[180,0,-400]})));
    assert.ok(image(end).equals(image({...end, p:[180,0,-400]})));
  }
});


test('each example differs from a plain cylinder of the same width and follows the supplied rotation', () => {
  const draw = mock();
  const pose = {...frame,p:[90,0,65]};
  const tilted = {...pose,q:[Math.cos(0.35),Math.sin(0.35),0,0]};
  const image = (f,c) => Buffer.from(draw(f,c));
  const shapes = [['die',16,16],['eraser',30,12],['spool',24,22],['cap',28,15]];
  for (const [object,width,height] of shapes) for (const fitted of [true,false]) {
    const plain = {...kit,kit:fitted,width,height,mass:5};
    const cfg = {...plain,object};
    const upright = image(pose,cfg);
    assert.ok(!upright.equals(image(pose,plain)), object);
    assert.ok(!upright.equals(image(tilted,cfg)), object);
    if (fitted) assert.ok(!upright.equals(image(pose,{...cfg,mount:3})), object);
    assert.ok(upright.equals(image(pose,cfg)), object);
  }
});

test('bare eraser uses the wider dish even when switching from a 30 mm cylinder', () => {
  const draw = mock();
  const empty = {...frame,p:[180,0,-400]};
  const dish = settings => Buffer.from(draw(empty,{...kit,kit:false,width:30,height:12,mass:7,...settings}));
  const narrow = dish({});
  const eraser = dish({object:'eraser'});
  assert.ok(!narrow.equals(eraser));
  assert.ok(eraser.equals(dish({width:40})));
  assert.ok(narrow.equals(dish({object:'die',width:16,height:16})));
});


test('grip camera follows the same grasp across the rail and keeps the low stop visible', () => {
  const draw = mock();
  const shot = (x,z) => draw({...frame,p:[x,0,z-33],head:[x,0,z],jaws:[14,14,14]},kit,'grip');
  const a = shot(0,109);
  const b = shot(180,109);
  const low = shot(0,35);
  let changes=0, orange=0;
  for (let y=110;y<255;y++) for (let x=235;x<410;x++) {
    const k=4*(y*648+x);
    if (Math.abs(a[k]-b[k])>5) changes++;
    if (low[k]>175 && low[k+1]<145 && low[k+2]<85) orange++;
  }
  assert.ok(changes<30);
  assert.ok(orange>500);
});
