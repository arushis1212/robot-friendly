'use strict';

// Millimetres, grams and seconds. In these units 1 N = 1,000,000 g mm / s².
// One moving rigid body, three radial jaw sliders and a fixed environment.
const Dynamics = (() => {
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const add = (a,b,s=1) => [a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const mul = (a,s) => [s*a[0],s*a[1],s*a[2]];
  const unit = a => mul(a,1/Math.sqrt(dot(a,a)));
  const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
  const zero = [0,0,0];

  // The columns of the rotation matrix are the object's local axes in world space.
  function basis([w,x,y,z]) {
    return [
      [1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],
      [2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],
      [2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)],
    ];
  }
  const local = (axes,p) => [dot(axes[0],p),dot(axes[1],p),dot(axes[2],p)];
  const world = (a,p) => add(add(mul(a[0],p[0]),a[1],p[1]),a[2],p[2]);
  function turn([w,x,y,z],[a,b,c],dt) {
    const h=dt/2;
    const q=[w-h*(a*x+b*y+c*z),x+h*(a*w+b*z-c*y),y+h*(b*w+c*x-a*z),z+h*(c*w+a*y-b*x)];
    const n=Math.hypot(...q);
    return q.map(v=>v/n);
  }

  // Symmetry leaves one product of inertia (a possible X mounting offset).
  function tensor(axes, [xx,yy,zz,xz], v) {
    const [x,y,z]=local(axes,v);
    return world(axes,[xx*x+xz*z,yy*y,zz*z+xz*x]);
  }
  function body(spec, bottom) {
    const [x,y,z,a]=spec.inertia;
    const det=x*z-a*a;
    return {mass:spec.mass, inv:1/spec.mass, I:spec.inertia, inverse:[z/det,1/y,x/det,-a/det],
      axes:basis([1,0,0,0]), q:[1,0,0,0], p:add(bottom,spec.center),
      v:[0,0,0], spin:[0,0,0], omega:[0,0,0]};
  }
  function start(b,dt) {
    b.v[2]-=9810*dt;
    b.omega=tensor(b.axes,b.inverse,b.spin);
  }
  function advance(b,dt) {
    b.p=add(b.p,b.v,dt);
    b.spin=tensor(b.axes,b.I,b.omega);
    b.q=turn(b.q,b.omega,dt);
    b.axes=basis(b.q);
  }

  function axis(b,jaw,r,direction,head) {
    const torque=cross(r,direction);
    const angular=tensor(b.axes,b.inverse,torque);
    const slide=jaw ? dot(direction,jaw.axis) : 0;
    const coupled=jaw ? slide/jaw.mass : 0;
    return {direction,torque,angular,slide,coupled,head:dot(direction,head),
      effective:1/(b.inv+dot(torque,angular)+slide*coupled)};
  }
  function constraint(b,jaw,head,point,n,gap,mu,dt) {
    const r=sub(point,b.p);
    const tangent=unit(cross(n,Math.abs(n[2])<0.8?[0,0,1]:[1,0,0]));
    const project=d=>axis(b,jaw,r,d,jaw ? head : zero);
    // Separate overlapping surfaces gently. Positive gaps allow closing to contact.
    const bias=gap>=0 ? -gap/dt : Math.min(150,0.18*Math.max(0,-gap-0.003)/dt);
    const u=project(tangent), v=project(cross(n,tangent));
    // A scalar inverse-trace step keeps sliding friction independent of the
    // arbitrary choice of tangent axes, even for oblique contacts.
    const step=1/(1/u.effective+1/v.effective);
    return {jaw,mu,bias,n:project(n),u,v,step,normal:0,tx:0,ty:0,gap};
  }
  function speed(b,j,a) {
    return dot(b.v,a.direction)+dot(b.omega,a.torque)-a.head-(j ? j.v*a.slide : 0);
  }
  function apply(b,j,a,impulse) {
    const s=impulse*b.inv;
    for(let i=0;i<3;i++) {
      b.v[i]+=s*a.direction[i];
      b.omega[i]+=impulse*a.angular[i];
    }
    if(j) j.v-=impulse*a.coupled;
  }
  function solve(b,contacts,iterations,motors=[]) {
    for(let pass=0;pass<iterations;pass++) {
      // Motor and contact constraints share each sweep. Limit the total
      // impulse per timestep, not the velocity change per iteration.
      for(const jaw of motors) {
        const impulse=clamp(jaw.impulse+(jaw.target-jaw.v)*jaw.mass,-jaw.cap,jaw.cap);
        jaw.v+=(impulse-jaw.impulse)/jaw.mass;
        jaw.impulse=impulse;
      }
      // Reverse sweep order on alternate passes to reduce directional bias.
      for(let i=0;i<contacts.length;i++) {
        const c=contacts[pass%2 ? contacts.length-1-i : i],j=c.jaw;
        const y=Math.max(0,c.normal+(c.bias-speed(b,j,c.n))*c.n.effective);
        if(!y && !c.normal) continue;
        apply(b,j,c.n,y-c.normal);
        c.normal=y;
        // Project accumulated impulses onto the 2-D Coulomb friction disk.
        let u=c.tx-speed(b,j,c.u)*c.step;
        let v=c.ty-speed(b,j,c.v)*c.step;
        const mag=Math.sqrt(u*u+v*v);
        if(mag>c.mu*y) { const scale=c.mu*y/mag; u*=scale; v*=scale; }
        apply(b,j,c.u,u-c.tx);
        apply(b,j,c.v,v-c.ty);
        c.tx=u; c.ty=v;
      }
    }
  }
  return {basis,dot,sub,add,cross,mul,unit,clamp,local,world,body,start,advance,constraint,solve};
})();
if(typeof module!=='undefined') module.exports=Dynamics;
