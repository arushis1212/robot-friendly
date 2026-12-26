'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const make = (tag, text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  const labels = {
    towel: {
      A: ['Bare', 'Flat'], B: ['Bare', 'Best dish'], C: ['Foot + ball', 'Flat'], D: ['Foot + ball', 'Main dish'],
      E: ['Bare', 'Flat'], F: ['Bare', 'Best dish'], G: ['Foot + ball', 'Flat'], H: ['Foot + ball', 'Main dish'],
    },
    handle: {
      A: ['Bare', 'Outline'], B: ['Stand', 'Outline'], C: ['Bare', 'Corners'],
      D: ['Stand', 'Dish'], E: ['Bare', 'Outline'], F: ['Stand', 'Dish'],
    },
  };
  let plan, index;
  const arm = () => plan.test === 'handle';
  const size = () => arm() ? 24 : 8;
  const item = row => labels[plan.test][row.setup];
  function player(row) {
    if (arm()) return row.helper ? 'Helper ' + row.helper : 'Fixed';
    return 'ABCD'.includes(row.setup) ? 'Towel on' : 'By eye';
  }

  function placement(row) {
    if (!arm()) return `Line ${row.line} · ${row.mm} mm`;
    if (plan.example) return `Start ${row.start} · practice only`;
    return `Row ${row.source} · X ${row.x}, Y ${row.y} mm`;
  }

  function guide() {
    if (arm()) return (plan.example ? 'Starts 1–4 are placeholders. ' : 'X is right and Y is away from you. ') +
      'E and F only. Allow one minute to align with the arm stopped and a second grab after a miss. Supervise every move. Isolate power before reaching in.';
    return 'Point the target arrow towards the far corner. For B and F use the small dish if the entire footprint fits inside a 33 mm circle. Otherwise use the main dish.';
  }

  function setup(row) {
    return row.setup + ' · ' + item(row)[0];
  }

  function show(i) {
    if (!plan || !Number.isInteger(i) || i < 0 || i >= plan.rows.length) return;
    index = i;
    const row = plan.rows[i];
    const start = i - i % size();
    $('progress').textContent = `Try ${i + 1} of ${plan.rows.length}`;
    $('round').textContent = arm() ? 'Start ' + row.start + ' of 4' : 'Round ' + row.round;
    $('object').textContent = row.object;
    $('detail').textContent = `${setup(row)} · ${item(row)[1]} · ${player(row)}`;
    $('where').textContent = placement(row);
    $('prev').disabled = i === 0;
    $('next').disabled = i === plan.rows.length - 1;
    $('jump').value = i + 1;
    $('jump').max = plan.rows.length;
    $('blockTitle').textContent = arm() ? 'All four starts' : `Dice ${row.directionDie}, ${row.distanceDie} · ${row.coin}`;
    $('range').textContent = `Tries ${start + 1}–${start + size()}`;
    $('list').replaceChildren();
    plan.rows.slice(start, start + size()).forEach((r, j) => {
      const tr = make('tr', '');
      if (start + j === i) tr.setAttribute('aria-current', 'step');
      const place = item(r)[1] + (arm() ? ' · ' + r.start : '');
      for (const text of [start + j + 1, setup(r), place, player(r)]) tr.append(make('td', text));
      $('list').append(tr);
    });
  }

  function printBlock(start) {
    const first = plan.rows[start];
    const table = make('table', '');
    const title = first.object + (arm() ? '' :
      `   /   Round ${first.round}   /   Dice ${first.directionDie}, ${first.distanceDie}   /   ${first.coin}`);
    table.append(make('caption', title));
    const tr = make('tr', '');
    for (const label of ['Try', 'Set-up', 'Place', 'Player', 'Start', 'Sec.', 'Attachment / reset / notes']) {
      tr.append(make('th', label));
    }
    table.append(tr);
    plan.rows.slice(start, start + size()).forEach((r, j) => {
      const line = make('tr', '');
      const pos = arm() && plan.example ? 'Start ' + r.start : placement(r);
      for (const text of [start + j + 1, setup(r), item(r)[1], player(r), pos, '', '']) {
        line.append(make('td', text));
      }
      table.append(line);
    });
    return table;
  }

  function printPages() {
    if (!plan) return;
    $('paper').replaceChildren();
    const perPage = arm() ? 24 : 16;
    for (let start = 0; start < plan.rows.length; start += perPage) {
      const page = make('section', '');
      const title = plan.example ? 'REHEARSAL ONLY' : 'Trial checklist';
      page.append(make('h2', `${title} · ${arm() ? 'Arm' : 'Towel'} · Seed ${plan.seed} · Page ${1 + start / perPage} of ${plan.rows.length / perPage}`));
      page.append(make('p', guide()));
      page.append(printBlock(start));
      if (!arm()) page.append(printBlock(start + 8));
      const footer = plan.example ? 'Example only. Do not score.' : 'Record real outcomes on the score page.';
      page.append(make('p', 'Tick completed steps. Write setup seconds, slips, resets and observations. ' + footer));
      $('paper').append(page);
    }
  }

  function invalidate() {
    plan = null;
    $('output').hidden = true;
    $('empty').hidden = false;
    $('error').hidden = true;
    $('paper').replaceChildren();
    const study = Planner.studies[$('study').value];
    const example = $('example').checked;
    const measured = study.test === 'handle';
    $('inputs').hidden = example;
    $('measured').hidden = !measured;
    $('count').textContent = '· ' + study.count + ' needed';
    $('build').textContent = example ? 'Build rehearsal' : 'Build schedule';
    $('modeNote').textContent = example
      ? 'Walk through a sample without hardware. No results or measurements are generated.'
      : measured
        ? 'We sort your measured starts by distance and draw one from each quarter for each object. Each start repeats across A to F.'
        : 'We roll two dice and flip a coin per object each round. All eight tries use the same placement. The four cards are shuffled separately for each form.';
  }

  function generate() {
    invalidate();
    try {
      plan = Planner.build({ study: $('study').value, seed: $('seed').value,
        names: $('names').value, measurements: $('points').value, example: $('example').checked });
    } catch (err) {
      $('error').textContent = err.message;
      $('error').hidden = false;
      return;
    }
    $('empty').hidden = true;
    $('output').hidden = false;
    $('title').textContent = arm() ? 'Arm test' : 'Towel test';
    $('badge').textContent = plan.example ? 'Rehearsal only' : 'Your schedule';
    $('summary').textContent = `${plan.count} objects · ${plan.rows.length} tries · Seed ${plan.seed}`;
    $('hint').textContent = guide();
    $('csv').textContent = plan.example ? 'Save rehearsal CSV' : 'Save schedule CSV';
    show(0);
  }

  function download() {
    const link = document.createElement('a');
    link.download = `${plan.example ? 'rehearsal' : 'schedule'}-${plan.test}-${plan.count}-${plan.seed}.csv`;
    const blob = new Blob(['\uFEFF', Planner.toCsv(plan)], { type: 'text/csv;charset=utf-8' });
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  $('form').addEventListener('input', invalidate);
  $('form').addEventListener('submit', e => {
    e.preventDefault();
    generate();
    if (plan && matchMedia('(max-width: 50rem)').matches) $('preview').scrollIntoView();
  });
  $('study').onchange = () => { if ($('example').checked) generate(); };
  $('example').onchange = generate;
  // Rehearsal starts with a fixed example. Draw once for a real study unless
  // the player has already selected a seed or entered one for a replay.
  let seedChosen = false;
  function newSeed() {
    $('seed').value = 1 + Math.floor(Math.random() * 999999999);
    seedChosen = true;
  }
  $('seed').oninput = () => { seedChosen = true; };
  $('mine').onchange = () => { if (!seedChosen) newSeed(); };
  $('new').onclick = () => {
    newSeed();
    if ($('example').checked) generate();
    else invalidate();
  };
  $('prev').onclick = () => show(index - 1);
  $('next').onclick = () => show(index + 1);
  $('jump').onchange = () => {
    show($('jump').valueAsNumber - 1);
    $('jump').value = index + 1;
  };
  $('jump').onkeydown = e => { if (e.key === 'Enter') $('jump').blur(); };
  $('csv').onclick = download;
  $('print').onclick = () => window.print();
  window.addEventListener('beforeprint', printPages);
  generate();
})();
