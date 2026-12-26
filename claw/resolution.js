// Independent repeat at half the timestep. Compare outcomes, never select
// whichever of the two frequencies looks better.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {cases}=require('./batch/plan.js');
const {simulate}=require('./physics.js');

function repeat() {
  const lines=['id,outcome_2400,lifted,carried,delivered,peak_lift_mm,overlap_mm'];
  for (const {id,options} of cases()) {
    const s=simulate(options,{hz:2400,record:false}).summary;
    lines.push([id,s.outcome,s.lifted,s.carried,s.delivered,s.peakLift,s.maxOverlap].join(','));
  }
  return lines.join('\n')+'\n';
}

if(require.main===module) {
  const output=repeat();
  if(process.argv.includes('--write')) fs.writeFileSync(path.join(__dirname,'resolution.csv'),output);
  else process.stdout.write(output);
}
