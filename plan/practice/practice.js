'use strict';

const Practice = (() => {
  const missing = value => value == null || String(value).trim() === '';
  const decimal = value => /^(?:\d+\.?\d*|\.\d+)$/.test(String(value).trim()) && Number(value) < 1e8;
  const count = (value, max) => /^\d+$/.test(String(value).trim()) && Number(value) <= max;
  const state = (status, text, props) => ({ status, text, ...props });
  const invalid = text => state('invalid', text);
  const wait = text => state('wait', text);
  const fmt = n => Number(n.toFixed(3));

  // A minimum enclosing circle is fixed by one point, a diameter or three
  // boundary points. For ten marks we can try every candidate directly.
  function circle(points) {
    let best = { radius: Infinity };
    function tryCentre(x, y) {
      const radius = Math.max(...points.map(([u,v]) => Math.hypot(x-u, y-v)));
      if (radius < best.radius) best = { x, y, radius };
    }
    points.forEach(([x, y], i) => {
      tryCentre(x, y);
      for (let j = 0; j < i; j++) {
        const dx = points[j][0] - x, dy = points[j][1] - y;
        tryCentre(x + dx/2, y + dy/2);
        for (let k = 0; k < j; k++) {
          const ex = points[k][0] - x, ey = points[k][1] - y;
          const determinant = 2 * (dx*ey - dy*ex);
          if (determinant === 0) continue;
          const d2 = dx*dx + dy*dy, e2 = ex*ex + ey*ey;
          tryCentre(x + (ey*d2 - dy*e2)/determinant, y + (dx*e2 - ex*d2)/determinant);
        }
      }
    });
    return best;
  }

  function spot(width, depth, marks) {
    const values = [width, depth, ...marks.flat()];
    if (values.some(v => !missing(v) && !decimal(v))) return invalid('Use millimetres, zero or more, with a decimal point if needed.');
    if (values.some(missing) || marks.length !== 10 || marks.some(pair => pair.length !== 2)) {
      return wait('Enter both inside dimensions and ten pairs of marks.');
    }
    const w = Number(width), h = Number(depth);
    if (!w || !h) return invalid('Both inside dimensions must be positive.');
    const points = marks.map(pair => pair.map(Number));
    const outside = points.findIndex(([x,y]) => x > w || y > h);
    if (outside !== -1) return invalid(`Mark ${outside + 1} falls outside the floor. Check the distances.`);
    const { x,y,radius } = circle(points);
    const clearance = Math.min(x, y, w-x, h-y);
    const diameter = 2 * radius;
    const reasons = [];
    if (diameter > 10 + 1e-9) reasons.push('The marks span more than 10 mm.');
    if (clearance < 42 - 1e-9) reasons.push('The target is too close to a wall.');
    const report = `Centre at X ${fmt(x)}, Y ${fmt(y)} mm. Circle diameter ${fmt(diameter)} mm. Nearest wall ${fmt(clearance)} mm.`;
    return state(reasons.length ? 'stop' : 'go', [report, ...reasons].join(' '), { x,y,diameter,clearance,points });
  }

  function grip(values) {
    if (values.some(v => !missing(v) && !count(v, 5))) return invalid('Enter whole numbers from 0 to 5.');
    if (values.length !== 4 || values.some(missing)) return wait('Enter all four counts, including any zeros.');
    const wins = Number(values[0]) + Number(values[1]);
    const summary = `${wins} of 10 wins at 0 and 4 mm combined.`;
    return wins >= 9 ? state('go', summary)
      : state('stop', summary + ' Try a 25–30 mm bead or the printed knob, then another machine. Keep changed grips separate.');
  }

  function limit(load, extras) {
    const estimate = missing(extras);
    if ((!missing(load) && (!decimal(load) || Number(load) <= 0)) ||
        (!estimate && (!decimal(extras) || Number(extras) <= 0))) return invalid('Use positive weights in grams.');
    if (missing(load)) return wait('Enter the heaviest load carried 10 times out of 10.');
    const hardware = estimate ? 10 : Number(extras);
    const net = (2 * Number(load) - 3 * hardware) / 3;
    const note = estimate ? 'Using the 10 g estimate. Weigh the additions before testing.' : 'Using your measured additions.';
    if (net <= 0) return state('stop', 'No weight remains for the object. ' + note, { grams: 0, estimate });
    const grams = Math.min(net, 20);
    const safe = Math.floor((grams + 1e-10) * 100) / 100;
    const advice = safe > 0 ? `Bare object limit ${safe} g, rounded down.` : 'Less than 0.01 g remains. Recheck your weights.';
    return state('go', advice + ' ' + note, { grams, estimate });
  }

  function gap(values) {
    const [covered, sighted, ...rest] = values;
    const extra = count(covered, 10) && Number(covered) >= 9;
    const active = extra ? values : [covered, sighted];
    if (active.some(v => !missing(v) && !count(v, 10))) return invalid('Enter whole numbers from 0 to 10.');
    if (missing(covered) || missing(sighted)) return wait('Enter both counts from the first object.');
    if (!extra) return state('go', 'The covered player won fewer than nine. There is room to improve.');
    if (rest.length !== 4 || rest.some(missing)) return state('more', 'Try four other objects another evening. Enter all four covered counts.');
    const easy = [covered, ...rest].filter(n => Number(n) >= 9).length;
    return state(easy >= 3 ? 'stop' : 'go', `${easy} of 5 objects were easy. ` +
      (easy >= 3 ? 'There is little room to improve. Share the finding.' : 'Most left room to improve.'));
  }

  return { spot, grip, limit, gap };
})();

if (typeof module !== 'undefined') module.exports = Practice;
