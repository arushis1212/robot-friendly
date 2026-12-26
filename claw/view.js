/* Orthographic 3D view of the claw rig, in millimetres. Each frame is supplied
 * by the simulation. The depth buffer also works in browsers without WebGL. */
(function (root) {
  'use strict';

  const TAU = 2 * Math.PI;
  const mint = [14, 168, 145], teal = [14, 142, 136], ocean = [16, 91, 90], ink = [34, 63, 68];
  const rubber = [47, 65, 67], steel = [157, 180, 186], white = [252, 252, 248];
  const pearl = [225, 237, 235], orange = [248, 125, 41], amber = [240, 160, 61];
  const ivory = [253,241,209], pip = [28,31,34], pink = [252,125,150], cherry = [211,46,76];
  const blue = [32,98,188], ridge = [62,142,228], thread = [234,81,38];
  const prizeColours = new Set([orange,white,mint,amber,ivory,pip,pink,cherry,blue,ridge,thread]);
  const rig = typeof module !== 'undefined' ? require('./physics.js') : Claw;
  const D = typeof module !== 'undefined' ? require('./dynamics.js') : Dynamics;
  const {unit,sub,cross} = D;

  // Interpolate depth and three colour channels between projected vertices.
  // Only the closest surface at each sample is visible.
  function raster(width, height, pixels, depth) {
    return function triangle(a, b, c) {
      if (a[1] > b[1]) { const swap = a; a = b; b = swap; }
      if (b[1] > c[1]) { const swap = b; b = c; c = swap; }
      if (a[1] > b[1]) { const swap = a; a = b; b = swap; }
      const first = Math.max(0, Math.ceil(a[1])), last = Math.min(height, Math.ceil(c[1]));
      if (last <= first) return;
      const h = c[1] - a[1], v = b[1] - a[1], t = v / h;
      const base = b[0] - a[0] - (c[0] - a[0]) * t;
      if (Math.abs(base) < 0.000001) return;
      const dz = (b[2]-a[2] - (c[2]-a[2])*t) / base;
      const dr = (b[3]-a[3] - (c[3]-a[3])*t) / base;
      const dg = (b[4]-a[4] - (c[4]-a[4])*t) / base;
      const db = (b[5]-a[5] - (c[5]-a[5])*t) / base;
      for (let y = first; y < last; y++) {
        const u = (y-a[1]) / h;
        const edge = a[0] + u * (c[0]-a[0]);
        const short = y < b[1] ? a[0] + (y-a[1]) / v * (b[0]-a[0])
          : b[0] + (y-b[1]) / (h-v) * (c[0]-b[0]);
        const left = Math.max(0, Math.ceil(Math.min(edge, short)));
        const right = Math.min(width, Math.ceil(Math.max(edge, short)));
        let z = a[2] + u*(c[2]-a[2]) + (left-edge)*dz;
        let r = a[3] + u*(c[3]-a[3]) + (left-edge)*dr;
        let g = a[4] + u*(c[4]-a[4]) + (left-edge)*dg;
        let blue = a[5] + u*(c[5]-a[5]) + (left-edge)*db;
        for (let x = left, i = width*y+left; x < right; x++, i++, z+=dz, r+=dr, g+=dg, blue+=db) {
          if (z <= depth[i]) continue;
          depth[i] = z;
          pixels[4*i] = r;
          pixels[4*i+1] = g;
          pixels[4*i+2] = blue;
        }
      }
    };
  }

  function scene(ctx, width, height, camera, cfg) {
    const overhead = camera === 'top', tracking = camera === 'grip';
    const angle = tracking ? 0.23 : camera === 'angle' ? 0.14 : 0;
    const tilt = overhead ? Math.PI / 2 : camera === 'side' ? 0.045 : tracking ? 0.56 : 0.49;
    const ca = Math.cos(angle), sa = Math.sin(angle), ct = Math.cos(tilt), st = Math.sin(tilt);
    const zoom = tracking ? Math.min(width/160, height/100) : Math.min(width/415, height/(overhead ? 152 : camera === 'side' ? 241 : 266));
    let centreX = 101, centreY = 0, centre = overhead ? 0 : 104;
    const image = ctx.createImageData(width, height);
    const depth = new Float32Array(width*height).fill(-Infinity);
    const triangle = raster(width, height, image.data, depth);
    const quad = (a,b,c,d) => { triangle(a,b,c); triangle(c,d,a); };
    const halfLight = unit([-0.46 - sa*ct, -0.54 - ca*ct, 0.73 + st]);

    function project(x,y,z,r,g,b) {
      const along = (x-centreX)*sa + (y-centreY)*ca;
      return [width/2 + ((x-centreX)*ca-(y-centreY)*sa)*zoom, height/2 - (along*st+(z-centre)*ct)*zoom,
        z*st-along*ct, r,g,b];
    }

    function point(x,y,z,nx,ny,nz,colour,ao=1) {
      // Recessed surfaces lose skylight as they pass below the opening.
      if (z<0 && prizeColours.has(colour)) {
        ao *= Math.exp(z/9);
      }
      const diffuse = Math.max(0, -0.46*nx - 0.54*ny + 0.70*nz);
      const normal = Math.max(0, nx*halfLight[0] + ny*halfLight[1] + nz*halfLight[2]);
      const n2 = normal*normal, n4 = n2*n2, n8 = n4*n4;
      const glint = n4*n8*n8*n8;
      const metal = colour === steel;
      const rim = Math.max(0, 0.88*nx - 0.2*ny + 0.43*nz);
      const rim2 = rim*rim, rim4 = rim2*rim2;
      const light = ao * (metal ? 0.49 + 0.11*nz + 0.62*diffuse + 0.29*rim4*rim2
        : 0.6 + 0.13*nz + 0.39*diffuse + 0.14*rim4);
      const gloss = (metal ? 88 : colour === white ? 12 : 30) * glint * ao;
      return project(x,y,z,colour[0]*light + gloss,colour[1]*light + gloss,
        colour[2]*light + gloss + 5*(1-diffuse));
    }

    function box(x,y,z,w,d,h,colour) {
      const X = w/2, Y = d/2, Z = h/2;
      function face(nx,ny,nz,dirs) {
        const corners = dirs.map(([i,j,k]) => point(x+i*X,y+j*Y,z+k*Z,nx,ny,nz,colour));
        quad(...corners);
      }
      face(0,0,1,[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]);
      face(0,-1,0,[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]);
      face(-1,0,0,[[-1,-1,-1],[-1,1,-1],[-1,1,1],[-1,-1,1]]);
    }

    // Spin a cross-section. Optional vertex normals keep curved parts smooth.
    function spin(origin, profile, colour, count=56, basis=null) {
      const [x,y,z] = origin;
      const [a,b,c] = basis || [[1,0,0],[0,1,0],[0,0,1]];
      let prev = null;
      for (let i=0; i<=count; i++) {
        const angle = (i % count) * TAU / count, co = Math.cos(angle), si = Math.sin(angle);
        const rx = co*a[0] + si*b[0], ry = co*a[1] + si*b[1], rz = co*a[2] + si*b[2];
        const ring = [];
        for (let j=1; j<profile.length; j++) {
          const p = profile[j-1], q = profile[j];
          const dr = p[0]-q[0], dz = q[1]-p[1], len = Math.hypot(dr,dz) || 1;
          for (const [r,h,shade,nr=dz/len,nh=dr/len] of [p,q]) {
            ring.push(point(x+r*rx+h*c[0],y+r*ry+h*c[1],z+r*rz+h*c[2],
              rx*nr+c[0]*nh,ry*nr+c[1]*nh,rz*nr+c[2]*nh,colour,shade));
          }
          const k = ring.length - 2;
          if (prev) quad(prev[k], ring[k], ring[k+1], prev[k+1]);
        }
        prev = ring;
      }
    }

    function rod(start,end,r,material,steps=16) {
      const d = sub(end,start);
      if (d[0]===0 && d[1]===0 && d[2]===0) return;
      const axis = unit(d);
      const a = unit(cross(axis, Math.abs(axis[2]) < 0.95 ? [0,0,1] : [1,0,0]));
      const length = Math.hypot(...d);
      spin(start, [[0,0],[r,0],[r,length],[0,length]], material, steps, [a,cross(axis,a),axis]);
    }

    function sphere([x,y,z], r, material, steps, occluders=[]) {
      const n = 2*steps;
      let prev;
      for (let j=0; j<=steps; j++) {
        const a = Math.PI*(j/steps-0.5);
        const co = Math.cos(a), dz = Math.sin(a);
        const ring = [];
        for (let i=0; i<n; i++) {
          const dx=co*Math.cos(i*TAU/n), dy=co*Math.sin(i*TAU/n);
          const u=x+r*dx, v=y+r*dy, w=z+r*dz;
          // Local darkening close to the fingers, using the three actual paths.
          let distance2 = 144;
          for (const p of occluders) {
            distance2 = Math.min(distance2,(p[0]-u)**2+(p[1]-v)**2+(p[2]-w)**2);
          }
          ring.push(point(u,v,w,dx,dy,dz,material,0.66+0.34*distance2/144));
        }
        if (prev) for (let i=0; i<n; i++) {
          const k=(i+1)%n;
          quad(prev[i], ring[i], ring[k], prev[k]);
        }
        prev = ring;
      }
    }

    // Horizontal contact shadows use the same depth test as solid surfaces.
    // A floor shadow never covers a hole, a raised part or the falling prize.
    function shadow(x,y,z,r,strength) {
      const [cx,cy,bottom] = project(x,y,z);
      const radius = r * zoom;
      for (let j=Math.max(0,Math.floor(cy-radius*st)); j<Math.min(height,cy+radius*st); j++) {
        const dy = (j-cy)/(radius*st);
        const base = bottom + (j-cy)*ct/(zoom*st);
        for (let i=Math.max(0,Math.floor(cx-radius)); i<Math.min(width,cx+radius); i++) {
          const k = j*width+i;
          if (Math.abs(base-depth[k]) > 0.035) continue;
          const dx = (i-cx)/radius;
          const d = 1 - dx*dx - dy*dy;
          if (d <= 0) continue;
          const multiplier = 1 - strength*d*d;
          image.data[4*k] *= multiplier;
          image.data[4*k+1] *= multiplier;
          image.data[4*k+2] *= multiplier;
        }
      }
    }

    function backgroundGradient() {
      const pixels = image.data;
      for (let y=0; y<height; y++) {
        const fade = 1 - (y/height)**2;
        for (let k=y*width*4; k<(y+1)*width*4; k+=4) {
          pixels[k] = 177 + 66*fade;
          pixels[k+1] = 204 + 44*fade;
          pixels[k+2] = 204 + 42*fade;
          pixels[k+3] = 255;
        }
      }
    }

    function bench() {
      // A rectangular deck with a real opening. Connect radial samples at
      // the hole's lip to the perimeter, including the four exact corners.
      const r = cfg.chute/2;
      const angles = Array.from({length:128}, (_,i) => TAU*i/128);
      for (const dx of [-270,118]) for (const dy of [-62,62]) {
        angles.push((Math.atan2(dy,dx)+TAU)%TAU);
      }
      angles.sort((a,b) => a-b);
      let previous;
      for (const a of [...angles, 0]) {
        const co=Math.cos(a), si=Math.sin(a);
        const end = Math.min((co<0 ? -270 : 118)/co, 62/Math.abs(si));
        const sample = (radius,c,s=1) => point(180+co*radius,si*radius,0,0,0,1,c,s);
        const strip = [
          sample(r,ink), sample(r+1.5,ink),
          sample(r+1.5,orange), sample(r+4,orange),
          sample(r+4,pearl,0.91), sample(r+9,pearl),
          sample(r+9,pearl), sample(end,pearl,0.94),
        ];
        if (previous) for (let j=0; j<strip.length; j+=2) {
          quad(previous[j],strip[j],strip[j+1],previous[j+1]);
        }
        previous = strip;
      }
      // Chute liner fades into the shadow under the deck.
      spin([180,0,0],[[r,0],[r,-6,0.8],[r,-24,0.36],[r,-85,0.1],[0,-85,0.1]],ink,128);
      if (!overhead) {
        box(104,-62,-61,388,0.1,122,ink);
        box(-90,0,-61,0.1,124,122,ink);
        box(104,-62.2,-1.2,388,0.35,2.4,steel);
        box(104,-62.2,-5,388,0.35,4.6,ocean);
      }
      for (const x of [-79,287]) {
        for (const y of [-51,51]) {
          spin([x,y,0],[[3,0],[2.5,0.2],[1.2,0.2]],steel,20);
          spin([x,y,0],[[1.2,0],[1.2,0.2],[0,0.2]],ink,6);
        }
      }

      shadow(0,0,0,55,0.53);
      const dish = rig.profile(cfg).slice().reverse().map(({r,z}) => [r,z,z===0?0.68:z===2 && cfg.dish?0.76:1]);
      spin([0,0,0],[...dish,[0,2,0.94]],teal,112);
    }

    function gantry() {
      for (const x of [-80,288]) {
        shadow(x,35,0,25,0.36);
        box(x,35,2,19,23,4,steel);
        box(x,35,103,12,12,201,pearl);
        box(x,28.95,103,6,0.2,200,steel);
        box(x,28.8,103,2,0.2,200,ink);
        box(x,35,7,14,15,8,ink);
        box(x,17,203,15,48,12,steel);
        box(x,0,204,16,16,16,ink);
        rod([x,-8,204],[x,-9,204],3.5,steel);
        rod([x,-9,204],[x,-9.4,204],1.8,ink,6);
      }
      box(104,0,204,368,12,10,pearl);
      box(104,-6,204,368,0.5,4,ink);
      box(104,-6.3,204,368,0.4,1.1,steel);
      box(104,0,198,368,8,2,steel);
    }

    function carriage([x,y,z]) {
      const cap = z+60;
      box(x,0,204,34,17,16,ocean);
      box(x,-8.5,204,29,1,12,teal);
      for (const offset of [-3,0,3]) box(x+offset,-9.2,204,1.45,0.6,6,ink);
      for (const i of [-1,1]) {
        rod([x+i*10,-9,204],[x+i*10,-10,204],2.6,steel);
        rod([x+i*10,-10,204],[x+i*10,-10.4,204],1.3,ink,6);
      }
      box(x,0,195,27,46,3,ink);
      spin([x,y,192.5], [[0,0],[6,0],[8,1]],steel);
      rod([x,y,193],[x,y,cap+6],3,rubber);
      spin([x,y,cap],[[0,-4],[10,-4],[13,-2],[13,4],[11,6],[0,6]],teal,40);
      spin([x,y,cap],[[9,6],[9,7],[7,9],[4,9],[4,11],[0,11]],steel,32);
      spin([x,y,cap],[[13.1,0],[13.1,1.5]],ink,40);
    }

    // Sweep a round tube along the very same centreline as the contact model.
    function fingerPath([x,y,z], opening, angle) {
      const co = Math.cos(angle), si = Math.sin(angle);
      const path = rig.shafts.map(([r,h]) => [x+(r+opening)*co,y+(r+opening)*si,z+h]);
      return {path,co,si};
    }

    function jaw([x,y,z], {path,co,si}) {
      let prev;
      for (let k=0; k<path.length; k++) {
        const [u,v,w] = path[k];
        const tangent = unit(sub(path[Math.min(k+1,path.length-1)],path[Math.max(0,k-1)]));
        const inside = cross(tangent,[-si,co,0]);
        const next = [], seam = [];
        const colour = k<2 ? rubber : steel;
        for (let i=0; i<20; i++) {
          const a = Math.cos(i*TAU/20), b = Math.sin(i*TAU/20);
          const dx = a*inside[0] - b*si, dy = a*inside[1] + b*co, dz = a*inside[2];
          const vertex = c => point(u+rig.TIP*dx,v+rig.TIP*dy,w+rig.TIP*dz,dx,dy,dz,c);
          next.push(vertex(colour));
          if (k===1) seam.push(vertex(steel));
        }
        if (k>0) for (let i=0; i<20; i++) {
          const j = (i+1)%20;
          quad(prev[i],prev[j],next[j],next[i]);
        }
        prev = k===1 ? seam : next;
      }
      sphere(path[0],rig.TIP,rubber,7);
      const end = path[path.length-1];
      if (overhead) {
        sphere(end,rig.TIP,ocean,7);
        return;
      }
      const hinge = [end[0],end[1],z+60];
      rod(end,hinge,3.5,ink);
      rod([x,y,z+60],hinge,3.2,ink);
      const pin = offset => [end[0]-si*offset,end[1]+co*offset,end[2]+0.8];
      rod(pin(-4),pin(4),4.3,ocean);
      rod(pin(-4.5),pin(4.5),2.4,steel);
    }

    // Sample all six faces in object space so a tumbling block reveals the
    // correct reverse faces. The narrow outside cells round off its edges.
    function block({x,w,d,low,high}, basis, local, die) {
      const half = [w/2,d/2,(high-low)/2], round = die ? 1.3 : 0.85;
      const centre = local([x,0,(high+low)/2]);
      const grid = half.map((h,i) => [-h,-h+round,...(!die && !i ? [-6,3,5,6] : []),h-round,h]);
      const at = v => D.add(centre,D.world(basis,v));
      for (let side=0;side<3;side++) for (const sign of [-1,1]) {
        const u = (side+1)%3, v = (side+2)%3;
        const facePoint = (a,b) => {
          const p = [0,0,0];
          p[side] = sign*half[side];
          p[u] = a;
          p[v] = b;
          return p;
        };
        for (let i=1;i<grid[u].length;i++) for (let j=1;j<grid[v].length;j++) {
          const left=grid[u][i-1],right=grid[u][i],bottom=grid[v][j-1],top=grid[v][j];
          const stripe = facePoint((left+right)/2,(bottom+top)/2)[0];
          const colour = die ? ivory : Math.abs(stripe)>6 ? pink : stripe>3 && stripe<5 ? cherry : white;
          const corner = (a,b) => {
            const p = facePoint(a,b);
            const inner = p.map((value,k) => D.clamp(value,round-half[k],half[k]-round));
            const normal = unit(sub(p,inner));
            return point(...at(D.add(inner,normal,round)),...D.world(basis,normal),colour);
          };
          quad(corner(left,bottom),corner(right,bottom),corner(right,top),corner(left,top));
        }
        if (!die) continue;
        const value = sign>0 ? [4,2,1][side] : [3,5,6][side];
        const axes = [basis[u],basis[v],D.mul(basis[side],sign)];
        const dots = [];
        if (value%2) dots.push([0,0]);
        if (value>=2) dots.push([-1,-1],[1,1]);
        if (value>=4) dots.push([-1,1],[1,-1]);
        if (value===6) dots.push([0,1],[0,-1]);
        for (const [a,b] of dots) {
          const pos = D.add(at(facePoint(4*a,4*b)),axes[2],0.02);
          spin(pos,[[1.42,0],[0,0]],value===1 ? cherry : pip,14,axes);
        }
      }
    }

    function bottleCap({r,low,high}, origin, basis) {
      spin(origin,[[0,low],[r-0.4,low],[r-0.4,high-1],[r-1.3,high],[r-2,high],
        [r-2.5,high-0.25],[0,high-0.25]],blue,72,basis);
      for (let i=0;i<32;i++) {
        const a=i*TAU/32;
        const edge=D.world(basis,[(r-0.44)*Math.cos(a),(r-0.44)*Math.sin(a),0]);
        const at=z => D.add(D.add(origin,edge),basis[2],z);
        rod(at(low+0.6),at(high-1.3),0.44,ridge,6);
      }
    }

    function spool({r,low,high}, i, origin, basis) {
      if (i===1) {
        const windings = [[r-0.22,low]];
        for (let j=1;j<=12;j++) {
          const z = low+(high-low)*j/12;
          windings.push([r,z-(high-low)/24],[r-0.22,z]);
        }
        spin(origin,windings,thread,40,basis);
      } else {
        spin(origin,[[0,low],[r-0.5,low],[r,low+0.5],[r,high-0.5],[r-0.5,high],[0,high]],ivory,48,basis);
        const face = i===0 ? low-0.02 : high+0.02;
        spin(origin,[[r-1.8,face],[r-2.6,face]],amber,48,basis);
        spin(origin,[[2.7,face],[0,face]],pip,28,basis);
      }
    }

    function prize(frame, settings, fingers, {boxes,cylinders,ball}) {
      const basis = D.basis(frame.q);
      const local = xyz => D.add(frame.p,D.world(basis,xyz));
      for (const shape of boxes) block(shape,basis,local,settings.object==='die');
      // The optional kit appends a foot and ring after all body cylinders.
      const bodyCount = cylinders.length-(ball ? 2 : 0);
      cylinders.forEach((shape,i) => {
        const {x,r,low,high} = shape;
        const origin = local([x,0,0]);
        const body = i<bodyCount;
        if (body && settings.object==='cap') return bottleCap(shape,origin,basis);
        if (body && settings.object==='spool') return spool(shape,i,origin,basis);
        const bevel = body ? 0.8 : 0.33;
        const hole = i===bodyCount+1 ? 6 : 0;
        const profile = [[hole,low],[r-bevel,low],[r,low+bevel],[r,high-bevel],
          [r-bevel,high],[hole,high],[hole,low]];
        spin(origin,profile,body ? orange : mint,52,basis);
        if (body) {
          for (const z of [low+1.3, high-2]) {
            spin(origin,[[r+0.025,z],[r+0.025,z+0.7]],amber,52,basis);
          }
        }
      });
      if (ball) sphere(local(ball),20,white,22,fingers.flatMap(f => f.path));
    }

    // Fixed views cache the lit stage. The close-up reprojects it as the claw
    // moves, while retaining the same frame and depth buffers.
    backgroundGradient();
    if (!tracking) {
      bench();
      if (!overhead) gantry();
    }
    const background = image.data.slice(), backdropDepth = tracking ? null : depth.slice();
    return function draw(frame, settings, spec) {
      image.data.set(background);
      if (tracking) {
        [centreX,centreY] = frame.head;
        // Leave room for the ball above the fingertips on fitted objects.
        centre = Math.max(28,frame.head[2]-(settings.kit ? 8 : 15));
        depth.fill(-Infinity);
        bench();
        gantry();
      } else depth.set(backdropDepth);
      const [x,y,z] = frame.p;
      const [hx,hy,hz] = frame.head;
      shadow(hx+hz*0.05,hy,0,53+hz/4,0.15/(1+hz/80));
      if (z>=-2) {
        const radius = (settings.kit ? 32 : spec.footprint/2+8) + Math.max(z,0)/4;
        const dark = 0.48/(1+Math.max(0,z)/14);
        shadow(x+z*0.12,y+z*0.12,0,radius,dark);
        shadow(x+z*0.12,y+z*0.12,2,radius,dark);
      }
      const fingers = frame.jaws.map((r,i) => fingerPath(frame.head,r,Math.PI/2+i*TAU/3));
      prize(frame,settings,fingers,spec);
      if (!overhead) carriage(frame.head);
      fingers.forEach(f => jaw(frame.head,f));
      ctx.putImageData(image,0,0);
    };
  }

  function create(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    let cachedKey, render;
    return {
      draw(frame, cfg, camera='angle') {
        // Render above CSS resolution for smoother contours, even on 1x displays.
        if (canvas.clientWidth && canvas.clientHeight) {
          const scale = Math.min(2,1500/canvas.clientWidth);
          const w = Math.round(canvas.clientWidth*scale), h = Math.round(canvas.clientHeight*scale);
          if (canvas.width!==w) canvas.width=w;
          if (canvas.height!==h) canvas.height=h;
        }
        const {width,height} = canvas;
        if (!width || !height) return;
        const spec = rig.assembly(cfg);
        const small = !cfg.kit && spec.footprint <= 33;
        const key = [width,height,camera,cfg.chute,cfg.dish,small].join('/');
        if (key !== cachedKey) {
          render = scene(ctx,width,height,camera,cfg);
          cachedKey = key;
        }
        render(frame,cfg,spec);
      },
    };
  }
  if (typeof module !== 'undefined') module.exports = {create};
  else root.ClawView = {create};
})(globalThis);
