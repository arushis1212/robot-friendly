'use strict';
importScripts('dynamics.js','physics.js');
self.onmessage=({data})=>{
  try {
    const result=Claw.simulate(data);
    result.refined=Claw.simulate(data,{record:false,hz:2400}).summary;
    self.postMessage(result);
  } catch(error) {
    self.postMessage({error:error.message});
  }
};
