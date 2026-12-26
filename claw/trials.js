'use strict';

const ClawTrials = (() => {
  const machine=typeof module!=='undefined'?require('./physics.js'):Claw;
  function compare(c) {
    return ['A · Bare, flat','B · Bare, dish','C · Kit, flat','D · Kit, dish'].map((label,i)=>
      ({label,config:{...c,kit:i>=2,dish:i%2===1},selected:c.kit===(i>=2)&&c.dish===(i%2===1)}));
  }
  function stress(c) {
    const rows=[{label:'Your settings',config:{...c},selected:true}];
    const change=(key,value,label,unit)=>{
      const [lo,hi]=machine.limits[key];
      const x=Number(Math.min(hi,Math.max(lo,value)).toFixed(2));
      if(x===c[key]) return;
      rows.push({label:label+' '+(unit==='%'?Math.round(x*100):x)+unit,config:{...c,[key]:x}});
    };
    change('force',Math.round(50*c.force)/100,'Force',' N');
    change('hold',c.hold/4,'Carry force','%');
    change('grip',Math.round(50*c.grip)/100,'Friction','');
    change('depth',c.depth-6,'Height',' mm');
    change('depth',c.depth+6,'Height',' mm');
    change('aim',c.aim+8,'Aim error',' mm');
    change('release',c.release+Math.sign(c.release||1)*Math.ceil(c.chute/2),'Release',' mm');
    return rows;
  }
  function changed(r) {
    return ['outcome','lifted','carried','delivered'].filter(k=>r.summary[k]!==r.refined[k]);
  }
  function playbackTime(elapsed,last,now,speed) {
    // The first animation timestamp may predate play(), especially when
    // simulating synchronously from disk. Never step behind the initial pose.
    return elapsed+Math.max(0,now-last)*speed/1000;
  }
  return {compare,stress,changed,playbackTime};
})();
if(typeof module!=='undefined') module.exports=ClawTrials;
