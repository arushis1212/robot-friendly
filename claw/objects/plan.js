'use strict';

// Fixed before running the household study. Keep separate from the cylinder plan.
const shapes = {
  die:    { width:16, frontToBack:16, height:16, mass:4 },
  eraser: { width:30, frontToBack:16, height:12, mass:7 },
  spool:  { width:24, frontToBack:24, height:22, mass:8 },
  cap:    { width:28, frontToBack:28, height:15, mass:3 },
};
const settings = {
  aim:3, aimAngle:0, mount:0, open:64, closed:18, force:0.22, grip:0.35,
  surface:0.3, travel:0.85, chute:72, release:0, depth:37, hold:1,
};
const rates = [1200,2400];

function cases() {
  const rows = [];
  for (const [object,shape] of Object.entries(shapes)) {
    for (const placement of [0,4,8,12]) {
      for (const setup of 'ABCD') {
        const id = `${object}-${placement}-${setup}`;
        const options = { object, ...settings, placement, bearing:placement ? 45 : 0,
          kit:'CD'.includes(setup), dish:'BD'.includes(setup) };
        rows.push({ id, group:'fixed', setup, reference:'', options });
        if (setup === 'C') continue;
        const group = setup === 'D' ? 'weak' : 'mid';
        const change = group === 'weak' ? { hold:0.25 } : { depth:2+shape.height/2 };
        rows.push({ id:id+'-'+group, group, setup, reference:id, options:{ ...options,...change } });
      }
    }
  }
  return rows;
}

module.exports = { cases, rates, shapes };
