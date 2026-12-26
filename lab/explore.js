'use strict';

(() => {
  const byId = id => document.getElementById(id);
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const object = byId('object');
  for (const item of Lab.objects) object.add(new Option(item.name, item.id));
  const selected = name => Number(byId(name).querySelector('input:checked').value);

  function choices(id, values, at) {
    byId(id).replaceChildren(...values.map((value, index) => {
      const label = make('label');
      const input = make('input');
      input.type = 'radio';
      input.name = id;
      input.value = value;
      input.checked = index === at;
      label.append(input, make('span', value));
      return label;
    }));
  }

  function rawTable(rows) {
    const table = make('table');
    const header = table.createTHead().insertRow();
    for (const text of ['Direction', 'Start lean', 'Base mm', 'End lean', 'Height mm', 'Ball mm', 'Moving', 'Landed']) {
      const th = make('th', text);
      th.scope = 'col';
      header.append(th);
    }
    const body = table.createTBody();
    rows.forEach(([base, lean, height, ball, moving, landed], i) => {
      const [angle, start] = Lab.pose(i);
      const tr = body.insertRow();
      for (const value of [angle + '°', start + '°', base, lean + '°', height, ball ?? '—',
                           moving ? 'Yes' : 'No', landed ? 'Yes' : 'No']) {
        tr.insertCell().textContent = value;
      }
    });
    const scroller = make('div', undefined, 'scroll');
    scroller.tabIndex = 0;
    scroller.setAttribute('role','region');
    scroller.setAttribute('aria-label','Measurements for all 24 releases');
    scroller.append(table);
    return scroller;
  }

  function distance(text, value) {
    const cell = make('span', undefined, 'length');
    cell.append(make('span',text,'small-label'), value === null ? '—' : value.toFixed(2) + ' mm');
    return cell;
  }

  function panel({title, rows, totals}) {
    const box = make('details');
    const summary = make('summary', undefined, 'columns');
    const tally = make('span', undefined, 'tally');
    const strip = make('span', undefined, 'strip');
    strip.setAttribute('aria-hidden','true');
    for (const row of rows) strip.append(make('i', undefined, row[5] ? 'hit' : 'miss'));
    const count = make('strong', totals.wins + ' / 24');
    count.append(make('span', ' landed', 'small-label'));
    tally.append(count, strip);
    summary.append(make('span',title,'title'), tally, distance('Farthest base',totals.base), distance('Farthest ball',totals.ball));
    box.append(summary);
    const message = totals.tipped + ' tipped past 30°. ' + totals.moving + ' still moved at two seconds. ' +
      'Each group of eight marks runs from 0° to 315° in 45° steps. Starting leans are 0°, +5° out and −5° in. Heights refer to the base.';
    box.append(make('p', message, 'explain'), rawTable(rows));
    return box;
  }

  function describe(id, groups, friction, offset) {
    const first = groups[0].totals.wins;
    const starts = offset === 0 ? 'Centred' : offset + ' mm off centre';
    const prefix = starts + ' at friction ' + friction + '. ';
    if (id === '25x40') return prefix + first + ' of 24 landed. This tall object exceeds the size limit.';
    const flat = groups[1].totals.wins;
    const surface = id.endsWith('box') ? 'stand' : 'foot';
    const result = 'With the same ' + surface + ', ' + first + ' landed in the dish and ' + flat + ' on the flat surface.';
    if (id.endsWith('box')) return prefix + result;
    const crooked = groups.at(-1).rows.filter(row => row[3] > 2).length;
    return prefix + result + ' With a 3 mm mounting error, the ball finished more than 2 mm off target in ' + crooked + ' of 24 drops.';
  }

  function refresh() {
    const id = object.value;
    const friction = selected('friction');
    const offset = selected('offset');
    const arm = id.endsWith('box');
    const groups = Lab.conditions(id, friction, offset).map(({title, key}) => {
      const rows = DROPS[key];
      if (rows?.length !== 24) throw Error('Missing cases for ' + key);
      return { title, rows, totals: Lab.summarise(rows) };
    });
    let context = 'The base must settle within ' + (arm ? 2 : 5) + ' mm of centre, lean at most 3° and move at most 0.05 mm in the last 0.1 s.';
    if (offset > (arm ? 10 : 12) || id === '25x40') context += ' This is outside the planned test range.';
    if (id === '20x12') context += ' We ran this size only with a foot.';
    byId('limits').textContent = context;
    byId('results').replaceChildren(...groups.map(panel));
    byId('reading').textContent = describe(id, groups, friction, offset);
    byId('explorer').hidden = false;
    byId('fallback').hidden = true;
  }

  choices('friction', [0.2, 0.3, 0.45], 1);
  choices('offset', Lab.offsets(object.value), 3);
  object.addEventListener('change', () => {
    const at = [...byId('offset').querySelectorAll('input')].findIndex(input => input.checked);
    choices('offset', Lab.offsets(object.value), at);
  });
  byId('explorer').addEventListener('change', refresh);
  refresh();
})();
