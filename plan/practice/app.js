'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const value = id => $(id).value.trim();
  const canvas = document.querySelector('canvas');
  const caption = document.querySelector('figcaption');
  const names = { go: 'Continue', stop: 'Stop here', wait: 'Waiting', invalid: 'Check entry', more: 'Follow up' };

  function draw(result) {
    const context = canvas.getContext('2d');
    const { width, height } = canvas;
    context.clearRect(0, 0, width, height);
    const x = width/2, y = height/2;
    const mm = (height - 36) / Math.max(result.diameter || 0, 10);
    const ink = getComputedStyle(document.body).color;
    function ring(u,v,r,fill,color) {
      context.beginPath();
      context.arc(u,v,r,0,2*Math.PI);
      context.lineWidth = 3;
      context.fillStyle = color;
      context.strokeStyle = color;
      if (fill) context.fill();
      else context.stroke();
    }
    context.setLineDash([8,8]);
    ring(x,y,5*mm,false,ink);
    context.setLineDash([]);
    if (result.points) {
      const color = getComputedStyle(document.body).getPropertyValue(result.status === 'go' ? '--accent' : '--error');
      ring(x,y,result.diameter*mm/2,false,color);
      for (const [u,v] of result.points) ring(x + (u-result.x)*mm, y + (v-result.y)*mm, 7,true,ink);
    }
    caption.textContent = result.points
      ? 'Dots show the marks. The solid circle fits them. The dashed circle is 10 mm across. Coincident marks overlap.'
      : 'The dashed circle shows the 10 mm limit. Add ten marks to see the fit.';
  }

  function update() {
    const points = Array.from({length: 10}, (_,i) => [value('x' + (i+1)), value('y' + (i+1))]);
    const covered = value('covered');
    $('more').classList.toggle('skip', !/^0*(9|10)$/.test(covered));
    const results = {
      spot: Practice.spot(value('width'),value('depth'),points),
      grip: Practice.grip([0,4,8,12].map(n => value('grip' + n))),
      limit: Practice.limit(value('load'),value('extras')),
      gap: Practice.gap([covered,value('sighted'),...[2,3,4,5].map(n => value('extra'+n))]),
    };
    for (const [id, result] of Object.entries(results)) {
      const label = document.createElement('strong');
      label.textContent = names[result.status] + '. ';
      $(id).replaceChildren(label,result.text);
      $(id).dataset.status = result.status;
    }
    draw(results.spot);
    const pending = Object.values(results).findIndex(r => r.status !== 'go');
    $('summary').textContent = pending === -1
      ? 'All four practice checks cleared. Weigh the actual additions and confirm the limit before planning the full test.'
      : `Work in order. Check ${pending+1} needs attention before the full test.`;
  }

  document.addEventListener('input', update);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', update);
  $('print').onclick = () => window.print();
  update();
})();
