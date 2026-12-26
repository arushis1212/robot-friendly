'use strict';

const Lab = (() => {
  const objects = [
    {id: '25x25', name: 'Cylinder · 25 × 25 mm · 20 g'},
    {id: '40x20', name: 'Cylinder · 40 × 20 mm · 20 g'},
    {id: '20x12', name: 'Cylinder · 20 × 12 mm · 5 g'},
    {id: '25x40', name: 'Tall cylinder · 25 × 40 mm · 20 g'},
    {id: '15 g box', name: 'Arm stand · 15 g box'},
    {id: '60 g box', name: 'Arm stand · 60 g box'},
  ];

  function offsets(id) {
    return id.endsWith('box') ? [0,5,10,15,20] : [0,4,8,12,16];
  }

  function conditions(id, friction, offset) {
    const cases = [];
    function add(title, object, surface) {
      cases.push({title, key: [object, surface, friction, offset].join('|')});
    }
    if (id.endsWith('box')) {
      add('Stand · dish', id, 'dish');
      add('Stand · flat', id, 'flat');
    } else {
      const foot = 'foot ' + id;
      add('Foot & ball · main dish', foot, 'dish');
      if (id !== '25x40') {
        add('Foot & ball · flat', foot, 'flat');
        if (id !== '20x12') {
          const dish = id === '25x25' ? 'small dish' : 'dish';
          add(id === '25x25' ? 'Bare · small dish' : 'Bare · main dish', 'bare ' + id, dish);
          add('Bare · flat', 'bare ' + id, 'flat');
        }
        add('Glued 3 mm off · main dish', foot + ' off 3', 'dish');
      }
    }
    return cases;
  }

  function pose(index) {
    return [index % 8 * 45, [0,5,-5][Math.floor(index / 8)]];
  }

  function summarise(rows) {
    const ball = rows.map(r => r[3]).filter(b => b !== null);
    return {
      wins: rows.filter(r => r[5]).length,
      moving: rows.filter(r => r[4]).length,
      tipped: rows.filter(r => r[1] > 30).length,
      base: Math.max(...rows.map(r => r[0])),
      ball: ball.length ? Math.max(...ball) : null,
    };
  }

  return { objects, offsets, conditions, pose, summarise };
})();
if (typeof module !== 'undefined') module.exports = Lab;
