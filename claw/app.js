'use strict';

(() => {
  const $=id=>document.getElementById(id);
  const node=(tag,text,cls)=>{
    const el=document.createElement(tag);
    el.textContent=text;
    if(cls) el.className=cls;
    return el;
  };
  const scene=ClawView.create($('canvas'));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const lipTest={width:24,height:22,mass:8,kit:false,dish:false,placement:0,closed:8,depth:13,grip:0};
  const eraser={object:'eraser',width:30,height:12,mass:7,placement:8,bearing:45,aim:3};
  const presets={standard:{},eraser,fade:{...eraser,hold:.25},flange:{...lipTest,object:'spool'},smooth:lipTest,
    border:{width:40,height:20,placement:0,aim:3,force:.11},weak:{force:.05},slip:{hold:0},rim:{chute:36},
    low:{kit:false,dish:false,placement:0,depth:14},block:{open:42,aim:14}};
  const shapes={20:[20,12,5],25:[25,25,20],40:[40,20,20]};
  const fields=[];
  function slider(group,id,label,unit='mm',step=1) {
    const div=node('div','','field'), name=node('label',label), input=node('input','');
    const output=node('output','');
    const [min,max]=Claw.limits[id];
    Object.assign(input,{type:'range',min,max,step,id});
    name.htmlFor=id;
    output.setAttribute('for',id);
    name.append(output);
    div.append(name,input);
    $(group).append(div);
    fields.push({id,input,output,unit,step});
  }
  slider('dimensions','width','Diameter');
  slider('dimensions','height','Height');
  slider('massInput','mass','Bare mass','g');
  slider('objectInputs','placement','Starting offset');
  slider('objectInputs','bearing','Offset direction','°',5);
  slider('objectInputs','mount','Mounting error','mm',.5);
  slider('objectInputs','surface','Surface friction','',.01);
  slider('claw','open','Open gap');
  slider('claw','closed','Closed gap');
  slider('claw','depth','Fingertip centre height','mm',.5);
  slider('claw','force','Closing force per finger','N',.01);
  slider('claw','grip','Finger friction','',.01);
  slider('claw','hold','Force kept during carry','%',.01);
  $('claw').append(node('p','Height starts at the cabinet floor. The flat disc adds 2 mm. A rim or an object can stop descent early. The gaps are diameters between the inside edges of the tips.','hint'));
  slider('motion','aim','Aim error');
  slider('motion','aimAngle','Aim direction','°',5);
  slider('motion','travel','Travel time','s',.01);
  slider('motion','release','Release offset');
  slider('motion','chute','Chute diameter');
  $('motion').append(node('p','0° points towards the chute, 90° towards the back. A positive release offset goes past the chute. Its centre is 180 mm from the pickup mark.','hint'));

  function read() {
    const c={kit:$('kit').checked,dish:$('dish').checked};
    if(Object.hasOwn(Claw.examples,$('shape').value)) c.object=$('shape').value;
    for(const {id,input} of fields) c[id]=input.valueAsNumber;
    return c;
  }
  function refresh() {
    const c=read();
    $('dimensions').hidden=$('shape').value!=='custom';
    $('massInput').hidden=$('dimensions').hidden&&!c.object;
    $('mount').disabled=!c.kit;
    for(const {id,input,output,unit,step} of fields) {
      const value=unit==='%' ? Math.round(100*c[id]) : c[id].toFixed(step>=1?0:step===.5?1:2);
      output.value=input.disabled?'Off':value+(['%','°',''].includes(unit)?'':' ')+unit;
      input.setAttribute('aria-valuetext',output.value);
    }
    $('weight').textContent='Simulated load '+Claw.assembly(c).mass.toFixed(1)+' g. '+
      (c.kit?'The 44 mm foot, ring, 40 mm ball and putty add 7.23 g. Mounting error shifts the object and ball towards the chute.':'The bare object has no ball to catch.');
    const check=1.5*(c.mass+(c.kit?10:0));
    $('fit').textContent='Allow 42 mm from the target centre to each wall for the disc. Check the open claw can surround '+(c.kit?'a 40 mm ball':'the '+Math.ceil(Claw.assembly(c).footprint)+' mm footprint')+' with room for aim error. '+
      (c.height>c.width?'This tall object falls outside the practice plan.':c.mass>20?'This object exceeds the practice plan’s 20 g limit.':
        'For this object, look for repeated carries of at least '+check+' g. That includes a 1.5× margin'+(c.kit?' and a 10 g allowance for attachments.':'.'));
  }
  function fill(c,preset='custom') {
    $('preset').value=preset;
    $('kit').checked=c.kit;
    $('dish').checked=c.dish;
    $('shape').value=c.object||Object.keys(shapes).find(k=>shapes[k].join()===[c.width,c.height,c.mass].join())||'custom';
    for(const {id,input} of fields) input.value=c[id];
    refresh();
  }
  function switches(group,select) {
    $(group).addEventListener('click',event=>{
      const button=event.target.closest('button');
      if(!button) return;
      for(const item of $(group).children) item.setAttribute('aria-pressed',String(item===button));
      select(button.value);
    });
  }
  switches('tabs',id=>{
    for(const button of $('tabs').children) $(button.value).hidden=button.value!==id;
  });

  // Playback samples the solver's recorded poses. Wall-clock time only affects
  // which pose to display, so a slower device does not change the experiment.
  let current, frameIndex=0, camera='angle', raf=0, last=0, elapsed=0;
  function paint() {
    if(!current) return;
    const f=current.frames[frameIndex];
    scene.draw(f,current.config,camera);
    $('phase').textContent=f.phase;
    $('touch').textContent=f.delivered?'Through chute':f.fingers?f.fingers+' contact'+(f.fingers===1?'':'s')+' · '+f.normal.toFixed(2)+' N':'No contact';
    $('rise').textContent=f.delivered?'':Math.max(0,f.lift).toFixed(1)+' mm rise';
    $('clock').textContent=f.t.toFixed(2)+' s';
    $('scrub').value=frameIndex;
    $('scrub').setAttribute('aria-valuetext',f.phase+' '+$('clock').textContent);
    for(const stage of $('stages').children) {
      if(stage.textContent===f.phase) stage.setAttribute('aria-current','step');
      else stage.removeAttribute('aria-current');
    }
  }
  function playState() {
    const ended=current && frameIndex===current.frames.length-1;
    $('again').hidden=!ended||Boolean(raf);
    $('playback').textContent=raf?'Ⅱ':ended?'↻':'▶';
    $('playback').setAttribute('aria-label',raf?'Pause':ended?'Replay':'Play');
  }
  function pause() {
    cancelAnimationFrame(raf);
    raf=0;
    playState();
  }
  function tick(now) {
    elapsed=ClawTrials.playbackTime(elapsed,last,now,Number($('speed').value));
    last=Math.max(now,last);
    const next=Math.min(current.frames.length-1,Math.round(elapsed*60));
    if(next!==frameIndex) { frameIndex=next; paint(); }
    if(frameIndex===current.frames.length-1) pause();
    else raf=requestAnimationFrame(tick);
  }
  function play() {
    if(frameIndex===current.frames.length-1) { frameIndex=0; paint(); }
    elapsed=current.frames[frameIndex].t;
    last=performance.now();
    raf=requestAnimationFrame(tick);
    playState();
  }
  function jump(index) {
    frameIndex=index;
    pause();
    paint();
  }
  function stageFrame(index) {
    return Math.round(30*(current.times[index]+current.times[index+1]));
  }
  Claw.phases.forEach((phase,i)=>{
    const button=node('button',phase);
    button.disabled=true;
    button.onclick=()=>jump(stageFrame(i));
    $('stages').append(button);
  });
  $('again').onclick=play;
  $('playback').onclick=()=>raf?pause():play();
  $('scrub').oninput=()=>jump($('scrub').valueAsNumber);
  switches('cameras',value=>{ camera=value; paint(); });
  window.addEventListener('resize',paint);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(); });

  const messages={
    delivered:['Delivered','The entire object cleared the chute.'],
    'chute miss':['Missed the chute','The claw carried the load, but it did not clear the opening. Check the chute size and release offset.'],
    dropped:['Dropped on the way','The object lifted clear, then slipped away before release. Try retaining more force during travel or moving more slowly.'],
    'rim blocked':['Stopped at the rim','The fingers could not reach the requested height. Try a flat disc or a different opening.'],
    'blocked descent':['Descent blocked','A finger hit the object on the way down. Widen the opening or aim closer to the centre.'],
    'lost grip':['Lost grip','The fingers touched the object without lifting it clear. Try more force or catching it lower.'],
    missed:['Missed the object','No finger made a loaded contact. Check height, closed gap and aim.']
  };
  const split=r=>ClawTrials.changed(r).length>0;
  const overlap=r=>Math.max(r.summary.maxOverlap,r.refined.maxOverlap)>.5;
  function show(r) {
    current=r;
    const s=r.summary;
    $('result').hidden=false;
    $('stale').hidden=true;
    $('result').dataset.kind=split(r)||overlap(r)?'uncertain':s.delivered?'hit':'miss';
    const [title,detail]=messages[s.outcome];
    $('title').textContent=title;
    const lip=r.config.object==='spool'&&!r.config.kit&&r.config.grip===0&&s.carried&&s.delivered;
    const early=s.delivered&&s.clearedAt<r.times[5]?
      ' It slipped through '+(r.times[5]-s.clearedAt).toFixed(2)+' s before the claw was told to open.':
      s.delivered&&!s.carried?' It fell through without passing the carry check at opening.':'';
    $('why').textContent=detail+early+(lip?' Here the fingers caught under the upper lip even with zero friction. Compare “Same size, smooth cylinder”.':'')+(s.rim||s.blocked?' The fingertip centres stopped at '+s.stop.toFixed(1)+' mm.':'');
    $('metrics').replaceChildren();
    for(const [name,value] of [['Total mass',s.totalMass.toFixed(1)+' g'],['Peak rise',s.peakLift.toFixed(1)+' mm'],
      ['Most fingers',s.maxContact+' of 3'],['Release error',s.releaseError==null?'—':s.releaseError.toFixed(1)+' mm']]) {
      const metric=node('div',name,'metric');
      metric.append(node('strong',value));
      $('metrics').append(metric);
    }
    const stages=data=>['lifted','carried','delivered'].map(k=>k[0].toUpperCase()+k.slice(1)+(data[k]?' ✓':' ✕')).join('  ·  ');
    $('milestones').textContent=stages(s);
    const playback='Playback uses 1,200 steps/s. ';
    $('repeat').textContent=(split(r)?'Uncertain result. '+playback+'At 2,400 steps/s the result was “'+r.refined.outcome+'”. '+stages(r.refined)+'.':
      'Same outcome at 1,200 and 2,400 steps/s. '+playback)+
      (overlap(r)?' Contact overlap exceeds 0.5 mm. Treat this run as unreliable.':'')+' Physical performance is unknown.';
    $('scrub').max=r.frames.length-1;
    jump(reduced.matches?stageFrame(s.lifted?4:2):0);
    if(!reduced.matches) play();
  }

  // Simulate off the main thread where possible. File downloads can run
  // directly from disk, where browsers often disallow a worker.
  let worker;
  if(location.protocol!=='file:' && window.Worker) {
    try { worker=new Worker('worker.js'); } catch { worker=null; }
  }
  function simulate(config) {
    return new Promise((resolve,reject)=>{
      function local() {
        setTimeout(()=>{
          try {
            const r=Claw.simulate(config);
            r.refined=Claw.simulate(config,{record:false,hz:2400}).summary;
            resolve(r);
          } catch(error) { reject(error); }
        },32);
      }
      if(!worker) return local();
      worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
      worker.onerror=event=>{
        event.preventDefault();
        worker.terminate();
        worker=null;
        local();
      };
      worker.postMessage(config);
    });
  }
  let busy=false;
  function lock(on) {
    busy=on;
    $('busy').hidden=!on;
    for(const element of document.querySelectorAll('#settings button,#settings input,#settings select,#compare,#stress,#comparisons button')) element.disabled=on;
    for(const element of document.querySelectorAll('#export,#again,#playback,#scrub,#stages button')) element.disabled=on||!current;
    if(!on) refresh();
  }
  function resetCompare() {
    $('comparisons').replaceChildren();
    $('progress').textContent='';
  }
  function reveal() {
    if($('viewer').getBoundingClientRect().top<0) $('viewer').scrollIntoView({block:'start'});
  }
  async function run(compare=false,initial=false) {
    if(busy) return;
    const c=read();
    pause();
    resetCompare();
    $('change').textContent='';
    lock(true);
    try {
      if(!compare) {
        const result=await simulate(c);
        if(!initial) reveal();
        show(result);
        return;
      }
      const trials=compare==='stress'?ClawTrials.stress(c):ClawTrials.compare(c);
      let original, uncertain=0, completed=0;
      for(const {config,label,selected} of trials) {
        $('progress').textContent='Simulating '+(completed+1)+' of '+trials.length+'…';
        const result=await simulate(config);
        completed++;
        if(selected) original=result;
        const s=result.summary;
        const flag=split(result)||overlap(result);
        if(flag) uncertain++;
        const button=node('button',label);
        button.disabled=true;
        button.dataset.uncertain=String(flag);
        button.dataset.failed=String(!s.delivered);
        button.append(node('span',messages[s.outcome][0]+(flag?' · uncertain':'')),
          node('span',s.peakLift.toFixed(1)+' mm rise'),node('span','Watch →'));
        button.onclick=()=>{ fill(result.config); reveal(); show(result); };
        $('comparisons').append(button);
      }
      $('progress').textContent=(compare==='stress'?'Machine settings':'Object and surface')+' · '+completed+' runs. '+
        (uncertain?uncertain+' uncertain. ':'')+'Select a run to watch it with its settings.';
      show(original);
      jump(stageFrame(original.summary.lifted?4:2));
    } catch(error) {
      resetCompare();
      $('change').textContent=error.message+' Adjust the settings.'+(current?' Playback still shows the previous run.':'');
      if(compare) $('progress').textContent=$('change').textContent;
    } finally { lock(false); }
  }
  $('settings').onsubmit=event=>{ event.preventDefault(); run(); };
  $('compare').onclick=()=>run('compare');
  $('stress').onclick=()=>run('stress');
  $('settings').oninput=event=>{
    if(event.target.id==='preset') return;
    const key=$('shape').value;
    if(event.target.id==='shape' && key!=='custom') {
      const shape=Claw.examples[key];
      const [w,h,m]=shape?[shape.width,shape.height,shape.mass]:shapes[key];
      $('width').value=w; $('height').value=h; $('mass').value=m;
    }
    resetCompare();
    $('stale').hidden=false;
    $('preset').value='custom';
    $('change').textContent='Run to apply changes. Playback shows the previous run.';
    refresh();
  };
  function preset(key,initial=false) {
    fill({...Claw.defaults,...presets[key]},key);
    run(false,initial);
  }
  $('reset').onclick=()=>preset('standard');
  $('preset').onchange=()=>preset($('preset').value);
  $('export').onclick=()=>{
    const record={kind:'virtual-claw-v1',units:'mm, g, s, N, degrees',stepsPerSecond:1200,refinedStepsPerSecond:2400,...current};
    const url=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'}));
    const link=node('a','');
    link.href=url;
    link.download='simulated-claw-'+current.summary.outcome.replaceAll(' ','-')+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  const example=new URLSearchParams(location.search).get('example');
  preset(Object.hasOwn(presets,example)&&example!=='custom'?example:'standard',true);
})();
