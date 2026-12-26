'use strict';

const Claw = (() => {
  const D=typeof module!=='undefined' ? require('./dynamics.js') : Dynamics;
  const {dot,sub,add,mul,clamp,local,world}=D;
  const defaults={kit:true,dish:true,width:25,height:25,mass:20,mount:0,
    placement:8,bearing:0,aim:0,aimAngle:0,open:64,closed:18,depth:37,
    force:0.22,grip:0.35,surface:0.3,travel:0.85,release:0,chute:72,hold:1};
  const limits={width:[10,40],height:[10,25],mass:[1,40],mount:[0,5],
    placement:[0,16],bearing:[0,360],aim:[0,15],aimAngle:[0,360],open:[38,76],
    closed:[8,38],depth:[6,64],force:[0,0.9],grip:[0,1],surface:[0,0.8],
    travel:[0.28,2],release:[-40,40],chute:[32,96],hold:[0,1]};
  // Example sizes are illustrative. Depth here means the front-to-back size
  // of the object. The separate command c.depth controls the claw's descent.
  const examples=Object.freeze({
    die:Object.freeze({width:16,depth:16,height:16,mass:4,footprint:Math.hypot(16,16)}),
    eraser:Object.freeze({width:30,depth:16,height:12,mass:7,footprint:34}),
    spool:Object.freeze({width:24,depth:24,height:22,mass:8,footprint:24}),
    cap:Object.freeze({width:28,depth:28,height:15,mass:3,footprint:28}),
  });
  const TIP=3.5, RANGE=180, MARGIN=0.16;
  const shafts=[[0,0],[4,3],[7,8],[10,16],[10,26],[9,36],[6,46],[0,56]];
  const horizontal=(angle,r=1)=>[r*Math.cos(angle*Math.PI/180),r*Math.sin(angle*Math.PI/180),0];
  const radial=p=>Math.sqrt(p[0]*p[0]+p[1]*p[1]);
  const circle=Array.from({length:24},(_,i)=>horizontal(i*15));

  function dimensions(opts) {
    if(!opts || !Object.hasOwn(opts,'object')) return opts;
    if(typeof opts.object!=='string' || !Object.hasOwn(examples,opts.object))
      throw Error('Unknown example object');
    const shape=examples[opts.object];
    return {...defaults,mass:shape.mass,...opts,width:shape.width,height:shape.height};
  }

  function setup(opts) {
    const c={...defaults,...dimensions(opts)};
    for(const [name,value] of Object.entries(c)) {
      if(name==='object') continue;
      if(!Object.hasOwn(defaults,name)) throw Error('Unknown setting '+name);
      if(name==='kit'||name==='dish') {
        if(typeof value!=='boolean') throw Error('Expected a switch for '+name);
      } else {
        const [min,max]=limits[name];
        if(!Number.isFinite(value)||value<min||value>max) throw Error('Out of range: '+name);
      }
    }
    if(c.closed>=c.open) throw Error('The closed gap must be smaller than the opening.');
    return c;
  }

  function assembly(c) {
    c=dimensions(c);
    const x=c.kit?c.mount:0, bottom=c.kit?2:0, top=bottom+c.height;
    const boxes=[], cylinders=[];
    const footprint=examples[c.object]?.footprint ?? c.width;
    if(c.object==='die' || c.object==='eraser') {
      boxes.push({x,w:c.width,d:examples[c.object].depth,low:bottom,high:top,m:c.mass});
    } else if(c.object==='spool') {
      // Solid spool with uniform density, 3 mm flanges and a 14 mm core.
      const flange=3, core=7, r=c.width/2;
      const rimMass=c.mass*(r*r*flange)/(2*r*r*flange+core*core*(c.height-2*flange));
      cylinders.push({x,r,low:bottom,high:bottom+flange,m:rimMass},
        {x,r:core,low:bottom+flange,high:top-flange,m:c.mass-2*rimMass},
        {x,r,low:top-flange,high:top,m:rimMass});
    } else {
      // Existing cylinders and a simple solid proxy for the cap.
      cylinders.push({x,r:c.width/2,low:bottom,high:top,m:c.mass});
    }
    const ball=c.kit?[x,0,top+5+Math.sqrt(400-81)]:null;
    if(c.kit) cylinders.push({x:0,r:22,low:0,high:2,m:3.1085},
      {x,r:10,low:top,high:top+5,m:1.1194});
    // The kit always appends the foot and thin ring in that order.
    const pieces=cylinders.map(({x,r,low,high,m},i)=>{
      const radius2=r*r*(c.kit && i===cylinders.length-1?2:1);
      return {x,z:(low+high)/2,m,transverse:m*(3*radius2+(high-low)**2)/12,axial:m*radius2/2};
    });
    for(const {x,w,d,low,high,m} of boxes) {
      const h=high-low;
      pieces.unshift({x,z:(low+high)/2,m,transverse:m*(d*d+h*h)/12,
        transverseY:m*(w*w+h*h)/12,axial:m*(w*w+d*d)/12});
    }
    if(ball) pieces.push({x,z:ball[2],m:3,transverse:800,axial:800});
    const mass=pieces.reduce((s,a)=>s+a.m,0);
    const mean=axis=>pieces.reduce((s,p)=>s+p.m*p[axis],0)/mass;
    const center=[mean('x'),0,mean('z')];
    const inertia=[0,0,0,0];
    for(const p of pieces) {
      const dx=p.x-center[0],dz=p.z-center[2];
      inertia[0]+=p.transverse+p.m*dz*dz;
      inertia[1]+=(p.transverseY ?? p.transverse)+p.m*(dx*dx+dz*dz);
      inertia[2]+=p.axial+p.m*dx*dx;
      inertia[3]-=p.m*dx*dz;
    }
    return {cylinders,boxes,footprint,mass,center,inertia,ball};
  }

  // Radial cross section of the source disc or dish, including the outer edge.
  function profile(c) {
    c=dimensions(c);
    const small=!c.kit&&(examples[c.object]?.footprint ?? c.width)<=33;
    const floor=small?16.5:23, lip=small?25.5:22.2598;
    const outline=c.dish ? [[0,2],[floor,2],[40,lip],[42,lip],[42,0]] : [[0,2],[42,2],[42,0]];
    return outline.slice(1).map(([r,z],i)=>{
      const [a,b]=outline[i], dr=r-a,dz=z-b,len=Math.hypot(dr,dz);
      return {a,b,r,z,dr,dz,len,nr:-dz/len,nz:dr/len};
    });
  }

  // Height of the centre of a sphere just touching the upper envelope.
  function above(segments,r,radius) {
    let z=radius;
    for(const s of segments) {
      if(s.r<r-radius || s.a>r+radius || !s.dr) continue;
      const at=clamp(r-radius*s.nr,s.a,s.r), d=at-r;
      z=Math.max(z,s.b+(at-s.a)*s.dz/s.dr+Math.sqrt(Math.max(0,radius*radius-d*d)));
    }
    return z;
  }

  function terrain(segments,hole,p,radius,margin,visit) {
    const [x,y,z]=p;
    if(z>26+radius+margin) return;
    const r=Math.sqrt(x*x+y*y);
    if(r<42+radius+margin) {
      let best=Infinity,hit;
      for(const s of segments) {
        const u=clamp(((r-s.a)*s.dr+(z-s.b)*s.dz)/(s.len*s.len),0,1);
        const dr=r-s.a-u*s.dr,dz=z-s.b-u*s.dz, d2=dr*dr+dz*dz;
        if(d2>=best) continue;
        best=d2;
        const dist=Math.sqrt(d2), sign=dr*s.nr+dz*s.nz<0?-1:1;
        const nr=dist>1e-8 ? dr*sign/dist : s.nr, nz=dist>1e-8 ? dz*sign/dist : s.nz;
        hit=[dist*sign-radius,nr,nz];
      }
      if(hit[0]<margin) {
        const k=hit[1]/(r||1);
        visit([k*x,k*y,hit[2]],hit[0]);
      }
      if(r<42) return;
    }
    // Floor region outside the circular opening, with a vertical chute wall.
    if(z>radius+margin) return;
    const dx=x-RANGE, d=Math.sqrt(dx*dx+y*y), inward=hole-d;
    if(inward>radius+margin) return;
    if(inward<=0 && z>=inward) visit([0,0,1],z-radius);
    else if(z<=0) visit([-dx/d,-y/d,0],inward-radius);
    else {
      const dist=Math.hypot(inward,z);
      visit([-dx*inward/(dist*d),-y*inward/(dist*d),z/dist],dist-radius);
    }
  }

  function seatContacts(b,spec,base,segments,c,contacts,dt) {
    let top=-Infinity, bottom=Infinity;
    const margin=MARGIN+dt*(Math.sqrt(dot(b.v,b.v))+80*Math.sqrt(dot(b.omega,b.omega)));
    function sample(p,radius) {
      top=Math.max(top,p[2]+radius);
      bottom=Math.min(bottom,p[2]-radius);
      terrain(segments,c.chute/2,p,radius,margin,(n,gap)=>{
        if(gap<margin) contacts.push(D.constraint(b,null,null,add(p,n,-radius),n,gap,c.surface,dt));
      });
    }
    for(const part of spec.cylinders) {
      const mid=add(base,b.axes[0],part.x);
      for(const z of [part.low,part.high]) {
        const centre=add(mid,b.axes[2],z);
        const extent=part.r*Math.sqrt(b.axes[0][2]**2+b.axes[1][2]**2);
        top=Math.max(top,centre[2]+extent);
        bottom=Math.min(bottom,centre[2]-extent);
        if(centre[2]-extent>26+margin) continue;
        for(const v of circle) sample(add(add(centre,b.axes[0],v[0]*part.r),b.axes[1],v[1]*part.r),0);
      }
    }
    // All eight transformed corners give exact extrema even for a tilted box.
    // At the cabinet opening also sample the edges that can straddle the lip.
    for(const part of spec.boxes) {
      const mid=add(base,b.axes[0],part.x);
      const reach=Math.hypot(Math.abs(part.x)+part.w/2,part.d/2,part.high);
      const crossing=base[2]<=reach+margin && Math.hypot(base[0]-RANGE,base[1])<=c.chute/2+reach+margin;
      for(const side of [-1,1]) {
        for(const end of [-1,1]) {
          const edge=add(add(mid,b.axes[0],side*part.w/2),b.axes[1],end*part.d/2);
          for(const z of [part.low,part.high]) {
            const corner=add(edge,b.axes[2],z);
            sample(corner,0);
            if(!crossing) continue;
            if(side===-1) for(let u=3;u<part.w;u+=3) sample(add(corner,b.axes[0],u),0);
            if(end===-1) for(let v=3;v<part.d;v+=3) sample(add(corner,b.axes[1],v),0);
          }
          if(crossing) for(let z=part.low+3;z<part.high;z+=3) sample(add(edge,b.axes[2],z),0);
        }
      }
    }
    if(spec.ball) sample(add(base,world(b.axes,spec.ball)),20);
    return {top,bottom};
  }

  function cylinderDistance(p,part) {
    const x=p[0]-part.x, y=p[1], radial=Math.sqrt(x*x+y*y);
    const side=radial-part.r, up=p[2]-part.high, down=part.low-p[2];
    const end=Math.max(up,down), zSign=up>down?1:-1;
    if(side>0 && end>0) {
      const len=Math.hypot(side,end), k=side/(radial*len);
      return {distance:len,out:[k*x,k*y,zSign*end/len]};
    }
    if(end>=side) return {distance:end,out:[0,0,zSign]};
    return {distance:side,out:radial>0?[x/radial,y/radial,0]:[1,0,0]};
  }

  // Signed distance and outward direction at a face, edge or corner in the
  // box's own coordinates. An interior sample uses the nearest exit face.
  function boxDistance(p,part) {
    const x=p[0]-part.x,y=p[1],z=p[2]-(part.high+part.low)/2;
    const dx=Math.abs(x)-part.w/2,dy=Math.abs(y)-part.d/2,dz=Math.abs(z)-(part.high-part.low)/2;
    const sx=x<0?-1:1,sy=y<0?-1:1,sz=z<0?-1:1;
    const nearest=Math.max(dx,dy,dz);
    if(nearest<=0) return {distance:nearest,
      out:nearest===dx?[sx,0,0]:nearest===dy?[0,sy,0]:[0,0,sz]};
    const delta=[sx*Math.max(dx,0),sy*Math.max(dy,0),sz*Math.max(dz,0)];
    const distance=Math.sqrt(dot(delta,delta));
    return {distance,out:mul(delta,1/distance)};
  }

  // Exact closest point on each straight finger segment to the ball.
  // Sample the rounded fingers at intervals <= 2 mm for boxes and cylinders.
  const beads=[];
  for(let i=1;i<shafts.length;i++) {
    const [r,z]=shafts[i-1], dr=shafts[i][0]-r,dz=shafts[i][1]-z;
    const steps=Math.ceil(Math.hypot(dr,dz)/2);
    for(let j=0;j<steps;j++) beads.push([r+dr*j/steps,z+dz*j/steps]);
  }
  beads.push(shafts.at(-1));
  // Minimum tip-centre height for the whole rounded finger. If opened
  // outside the rim, leave room for the inward sweep across its top too.
  function jawFloor(segments,head,j) {
    let floor=0;
    for(const [out,up] of beads) {
      if(up>26+TIP) break;
      const r=radial(add(head,j.axis,j.r+out));
      floor=Math.max(floor,above(segments,Math.min(40,r),TIP)-up);
    }
    return floor;
  }

  function jawContact(b,spec,base,j,head) {
    const tip=add(head,j.axis,j.r);
    const point=local(b.axes,sub(tip,base));
    const radial=local(b.axes,j.axis), up=local(b.axes,[0,0,1]);
    const along=([r,z])=>add(add(point,radial,r),up,z);
    let best=TIP+MARGIN, result=null;
    function candidate(p,d,out,part) {
      if(d>=best) return;
      best=d;
      const n=world(b.axes,mul(out,-1));
      result={n,gap:d-TIP,p:add(add(base,world(b.axes,p)),n,TIP),part};
    }
    if(spec.ball) {
      let a=point;
      for(let i=1;i<shafts.length;i++) {
        const next=along(shafts[i]), segment=sub(next,a);
        const fraction=clamp(dot(segment,sub(spec.ball,a))/dot(segment,segment),0,1);
        const centre=add(a,segment,fraction);
        const diff=sub(centre,spec.ball),dist=Math.sqrt(dot(diff,diff));
        if(dist-20<best) candidate(centre,dist-20,mul(diff,1/(dist||1)),'ball');
        a=next;
      }
    }
    for(const bead of beads) {
      const p=along(bead);
      for(const part of spec.cylinders) {
        if(p[2]<part.low-TIP-MARGIN || p[2]>part.high+TIP+MARGIN) continue;
        const {distance,out}=cylinderDistance(p,part);
        if(distance<best) candidate(p,distance,out,'body');
      }
      for(const part of spec.boxes) {
        if(p[2]<part.low-TIP-MARGIN || p[2]>part.high+TIP+MARGIN) continue;
        const {distance,out}=boxDistance(p,part);
        if(distance<best) candidate(p,distance,out,'body');
      }
    }
    return result;
  }

  const phases=['Settle','Lower','Close','Lift','Carry','Open','Check'];
  const ease=t=>0.5-0.5*Math.cos(Math.PI*clamp(t,0,1));
  function timeline(c) {
    const end=2.95+c.travel;
    return [0,1,1.85,2.35,2.95,end+0.10,end+0.54,end+1.10];
  }
  function command(c,t,times,stop) {
    const a=horizontal(c.aimAngle,c.aim);
    const f=ease((t-times[4])/c.travel);
    const down=ease((t-times[1])/(times[2]-times[1]));
    const lift=ease((t-times[3])/(times[4]-times[3]));
    return [a[0]+(RANGE+c.release-a[0])*f, a[1]*(1-f), 122+(stop-122)*down+Math.min(72,122-stop)*lift];
  }

  function simulate(opts={}, {record=true,hz=1200,iterations=12}={}) {
    if(![600,1200,2400].includes(hz) || !Number.isInteger(iterations) || iterations<1 || iterations>80)
      throw Error('Unsupported solver settings');
    const c=setup(opts), spec=assembly(c), segments=profile(c), times=timeline(c);
    const dt=1/hz, end=Math.round(times[7]*hz);
    const base=horizontal(c.bearing,c.placement);
    const box=!c.kit && spec.boxes[0];
    const outer=box ? Math.hypot(Math.abs(base[0])+box.w/2,Math.abs(base[1])+box.d/2)
      : c.placement+(c.kit?22:c.width/2);
    base[2]=above(segments,Math.min(40,outer),0)+3;
    const b=D.body(spec,base);
    const jaws=[90,210,330].map(a=>({axis:horizontal(a),r:c.open/2+TIP,v:0,mass:5}));
    const frames=[], cm=spec.center;
    let stop=c.depth, head=command(c,0,times,stop), phase=0, halted=false;
    let settledError=0, ballError=null, settledZ=base[2], peakLift=0, peakForce=0;
    let carried=false, lifted=false, delivered=false, releaseError=null;
    let rim=false, blocked=false, touched=false, maxContact=0, maxOverlap=0, clearedAt=null;
    let bottom=base[2], top=bottom+c.height, rise=0;
    const bottomPoint=()=>sub(b.p,world(b.axes,cm));
    function save(t,normal=0,fingers=0) {
      frames.push({t,phase:phases[phase],p:bottomPoint(),q:b.q.slice(),head:head.slice(),
        jaws:jaws.map(j=>j.r),normal,fingers,lift:rise,delivered});
    }
    if(record) save(0);
    for(let i=1;i<=end;i++) {
      const t=i*dt, origin=bottomPoint();
      if(phase<6 && t>=times[phase+1]) {
        phase++;
        if(phase===1) {
          settledZ=origin[2];
          settledError=radial(origin);
          if(spec.ball) ballError=radial(add(origin,world(b.axes,spec.ball)));
        }
        if(phase===5) {
          releaseError=Math.hypot(origin[0]-RANGE,origin[1]);
          carried=lifted && bottom>25 && Math.hypot(b.p[0]-head[0],b.p[1]-head[1])<45;
        }
      }
      const target=command(c,t,times,stop);
      // A descending claw stops on the first obstruction. This is a vertical
      // travel limit. It cannot steer towards or latch onto the object.
      if(halted && phase<=2) target[2]=stop;
      if(phase<=2 && !halted && target[2]<30) {
        for(const j of jaws) {
          const floor=jawFloor(segments,target,j);
          if(target[2]<floor) { target[2]=floor; rim=true; halted=true; }
        }
      }
      if(phase<=2 && !halted) {
        if(phase===1 && target[2]<top+TIP+MARGIN) {
          for(const j of jaws) {
            const touch=jawContact(b,spec,origin,j,target);
            if(touch && touch.gap<0 && touch.n[2]<-0.05) {
              target[2]=head[2]; blocked=true; halted=true; break;
            }
          }
        }
      }
      if(halted && phase<=2) { stop=Math.max(head[2],target[2]); target[2]=stop; }
      const velocity=mul(sub(target,head),hz);
      const closed=phase>=2&&phase<5;
      const goal=TIP+(closed?c.closed:c.open)/2;
      const force=closed?c.force*(phase>=4?c.hold:1):0.45;
      for(const j of jaws) {
        j.target=clamp((goal-j.r)*150,-115,115);
        j.impulse=0;
        j.cap=force*1e6*dt;
      }
      let normal=0,fingers=0;
      if(!delivered) {
        D.start(b,dt);
        const contacts=[];
        const bounds=seatContacts(b,spec,origin,segments,c,contacts,dt);
        top=bounds.top; bottom=bounds.bottom;
        if(head[2]<top+TIP+1 && Math.abs(head[0]-b.p[0])<120) {
          for(const j of jaws) {
            const touch=jawContact(b,spec,origin,j,head);
            if(touch) contacts.push(D.constraint(b,j,velocity,touch.p,touch.n,touch.gap,c.grip,dt));
          }
        }
        D.solve(b,contacts,iterations,jaws);
        for(const contact of contacts) {
          maxOverlap=Math.max(maxOverlap,-contact.gap);
          if(contact.jaw && contact.normal>0) {
            normal+=contact.normal*hz/1e6;
            fingers++;
          }
        }
        if(fingers) touched=true;
        peakForce=Math.max(peakForce,normal);
        maxContact=Math.max(maxContact,fingers);
        D.advance(b,dt);
        if(phase>=3) {
          rise=origin[2]-settledZ;
          if(phase<=4) peakLift=Math.max(peakLift,rise);
          if(phase===3 && rise>=10 && bottom>25) lifted=true;
          if(top<0 && radial(sub(b.p,[RANGE,0,0]))<c.chute/2) {
            delivered=true; clearedAt=t;
          }
        }
        if(!Number.isFinite(b.p[2])) throw Error('Unstable contact solution');
      } else {
        D.solve(b,[],1,jaws);
        if(b.p[2]>-190) {
          // Once clear, let the prize fall out of the view below the cabinet.
          D.start(b,dt);
          D.advance(b,dt);
        }
      }
      head=target;
      for(const j of jaws) {
        j.r+=j.v*dt;
        if(j.r<TIP+c.closed/2 || j.r>TIP+c.open/2) {
          j.r=clamp(j.r,TIP+c.closed/2,TIP+c.open/2);
          j.v=0;
        }
      }
      if(record && (i%(hz/60)===0 || i===end)) save(t,normal,fingers);
    }
    if(!carried) releaseError=null;
    const outcome=delivered?'delivered':carried?'chute miss':lifted?'dropped':
      rim?'rim blocked':blocked?'blocked descent':touched?'lost grip':'missed';
    const summary={outcome,settledError,ballError,peakLift,lifted,carried,delivered,
      peakForce,releaseError,totalMass:spec.mass,stop,rim,blocked,maxContact,maxOverlap,clearedAt};
    return {config:c,frames,summary,times};
  }
  return {simulate,defaults,limits,phases,assembly,shafts,TIP,profile,examples};
})();
if(typeof module!=='undefined') module.exports=Claw;
