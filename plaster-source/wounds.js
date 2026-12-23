'use strict';
// Broken corners and edges for the records. Every break is a field in a small box: more
// than 0 is plaster, less is air. The solid lies at x>0, y>0, z<0 (a corner) or y>0, z<0
// (an edge), its untouched faces on the planes through the origin. Beside the field: how
// much of the sky every place can see, and from where.
const WOUND = CRUMBS+`
uniform vec3 uLow, uSpan; uniform int uType; uniform float uSeed, uRough;
float veins(vec3 p){ return rock(TILT*p*.55+uSeed).w*.9+rock(p.zxy*1.15+uSeed*1.7).w*.55; }
// Broken plaster at the size of a record: slanted fracture faces in three sizes, a few
// lumps between them, and grit.
float rubble(vec3 p){
  vec4 a=rock(TILT*p*.62+uSeed), b=rock(TILT*p.yzx*1.25+uSeed*2.3), c=rock(TILT*p.zxy*2.6+uSeed*.7), d=rock(TILT*p*5.4+uSeed*1.9);
  return (a.z-.5)*.165+(b.z-.5)*.100+(b.x-.45)*.034+(c.z-.5)*.042+(c.y-.5)*.010+(d.z-.5)*.015+(d.x-.45)*.007+a.w*.10;
}
float wound(vec3 p){
  // The outline: a lopsided hollow that starts behind the corner, so the plaster hangs over
  // its rim. The rim stays sharp and the floor steps down.
  float lobes=veins(vec3(p.xy,p.z*.5)), away;
  if(uType==0){ vec3 e=(p-vec3(.17,.13,-.17))/vec3(.94+.20*lobes,.74+.20*lobes,.60); away=(pow(dot(pow(abs(e),vec3(2.5)),vec3(1.)),.4)-1.)*.70; }
  else { vec3 e=(p-vec3(.03,.02,-.06))/vec3(.74+.20*lobes,.46+.16*lobes,.50); away=(length(e)-1.)*.46; }
  away+=lobes*.20;
  float deep=smoothstep(.0,.26,-p.z)*smoothstep(-.05,.22,min(uType==0?p.x:9.,p.y));
  return away+rubble(p*1.12)*mix(.42,1.05,deep)*uRough;
}
`;
const WOUNDS = { corner:{ type:0, low:[-.04,-.04,-1.06], span:[1.60,1.40,1.10], size:[160,140,110], seed:.12 }, edge:{ type:1, low:[-1.0,-.04,-.76], span:[2.0,.90,.80], size:[160,72,64], seed:.61 } };
function sliceTarget(size, format) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, 1, format, ...size);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  return t;
}
async function slices(p, texture, size, set) {
  const f = gl.createFramebuffer(), data = new Float32Array(size[0]*size[1]*size[2]*4);
  for (let z = 0; z < size[2]; z++) {
    p.use(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, 0, z); gl.viewport(0, 0, size[0], size[1]); gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, volume); gl.uniform1i(p.at('uRock'), 0); set(p); gl.uniform1f(p.at('uZ'), (z+.5)/size[2]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, size[0], size[1], gl.RGBA, gl.FLOAT, data.subarray(z*size[0]*size[1]*4, (z+1)*size[0]*size[1]*4)); if (z%8 === 7) await settle(.3);
  }
  gl.deleteFramebuffer(f); return data;
}
let fieldShader, skyShader;
async function carve(kind, more={}) {
  const w = { ...WOUNDS[kind], ...more }, box = p => { gl.uniform3f(p.at('uLow'), ...w.low); gl.uniform3f(p.at('uSpan'), ...w.span); gl.uniform1i(p.at('uType'), w.type); gl.uniform1f(p.at('uSeed'), w.seed); gl.uniform1f(p.at('uRough'), w.rough ?? 1); };
  fieldShader ??= program(ROCK+WOUND+`uniform float uZ; uniform vec2 uCells; out vec4 color; void main(){ vec3 p=uLow+uSpan*vec3(gl_FragCoord.xy/uCells,uZ); color=vec4(wound(p),0.,0.,1.); }`);
  const [X, Y, Z] = w.size, t = sliceTarget(w.size, gl.RGBA32F), raw = await slices(fieldShader, t, w.size, p => { box(p); gl.uniform2f(p.at('uCells'), X, Y); });
  // True distances from the surface, so that light rays can take long steps.
  const n = X*Y*Z, cell = w.span[0]/X, air = new Float64Array(n), full = new Float64Array(n), f = new Float32Array(n);
  const lines = (grid, from, step, count, line, at, edge) => { for (let i = 0; i < count; i++) line[i] = grid[from+i*step]; let k = 0; at[0] = 0; edge[0] = -Infinity; edge[1] = Infinity;
    for (let q = 1; q < count; q++) { let s; do { const r = at[k]; s = (line[q]-line[r]+q*q-r*r)/(q-r)/2; } while (s <= edge[k] && --k > -1); at[++k] = q; edge[k] = s; edge[k+1] = Infinity; }
    for (let q = 0, j = 0; q < count; q++) { while (edge[j+1] < q) j++; const r = at[j]; grid[from+q*step] = (q-r)**2+line[r]; } };
  const m = Math.max(X, Y, Z), a = [new Float64Array(m), new Int32Array(m), new Float64Array(m+1)];
  const measure = grid => { for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) lines(grid, (z*Y+y)*X, 1, X, ...a); for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) lines(grid, z*Y*X+x, X, Y, ...a); for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) lines(grid, y*X+x, X*Y, Z, ...a); };
  const thin = w.thin ?? .020; for (let i = 0; i < n; i++) full[i] = raw[i*4] < 0 ? 0 : 1e9; measure(full);
  for (let i = 0; i < n; i++) air[i] = Math.sqrt(full[i])*cell > thin ? 0 : 1e9; measure(air);
  for (let i = 0; i < n; i++) { const kept = thin-(Math.sqrt(air[i])-.5)*cell; f[i] = Math.min(raw[i*4], kept*.9); }
  // Crumbs that hang in the air go: only what is joined to the solid block stays.
  { const solid = new Uint8Array(n), layer = z => Math.max(0, Math.min(Z-1, Math.round((z-w.low[2])/w.span[2]*Z-.5))), under = layer(w.bottom ?? -9), over = layer(w.top ?? 0), stack = [((under+over>>1)*Y+Y-2)*X+X-2]; solid[stack[0]] = 1;
    while (stack.length) { const i = stack.pop(), x = i%X, y = Math.floor(i/X)%Y, z = Math.floor(i/X/Y); for (const [ok, j] of [[x > 0, i-1], [x < X-1, i+1], [y > 0, i-X], [y < Y-1, i+X], [z > under, i-X*Y], [z < over, i+X*Y]]) if (ok && !solid[j] && f[j] > 0) { solid[j] = 1; stack.push(j); } }
    for (let i = under*X*Y; i < (over+1)*X*Y; i++) if (f[i] > 0 && !solid[i]) f[i] = -.02;
    // And bubbles deep inside the plaster are filled, so nothing shows as a black speck.
    const open = new Uint8Array(n), from = []; for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const i = ((Z-1)*Y+y)*X+x; if (f[i] <= 0) { open[i] = 1; from.push(i); } } if (w.bottom !== undefined) for (let i = 0; i < X*Y; i++) if (f[under*X*Y+i] <= 0) { open[under*X*Y+i] = 1; from.push(under*X*Y+i); }
    while (from.length) { const i = from.pop(), x = i%X, y = Math.floor(i/X)%Y, z = Math.floor(i/X/Y); for (const [ok, j] of [[x > 0, i-1], [x < X-1, i+1], [y > 0, i-X], [y < Y-1, i+X], [z > 0, i-X*Y], [z < Z-1, i+X*Y]]) if (ok && !open[j] && f[j] <= 0) { open[j] = 1; from.push(j); } }
    for (let i = 0; i < n; i++) if (f[i] <= 0 && !open[i]) f[i] = .02; }
  for (let i = 0; i < n; i++) { const out = f[i] < 0; air[i] = out ? 1e9 : 0; full[i] = out ? 0 : 1e9; } measure(air); measure(full);
  // Near the surface the smooth field itself, further away the distance.
  const D = new Float32Array(n), slope = new Float32Array(n);
  for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const i = (z*Y+y)*X+x, g = (d, step, c, e) => { const lo = c > 0 ? i-step : i, hi = c < e-1 ? i+step : i; return (f[hi]-f[lo])/((hi-lo)/step*cell); }; slope[i] = Math.hypot(g(0, 1, x, X), g(1, X, y, Y), g(2, X*Y, z, Z)); }
  for (let i = 0; i < n; i++) { const far = (Math.sqrt(full[i])-Math.sqrt(air[i])+(f[i] < 0 ? .5 : -.5))*cell, near = f[i]/Math.max(.55, slope[i]), k = Math.min(1, Math.max(0, (Math.abs(far)-cell*1.2)/(cell*2))); D[i] = near*(1-k)+far*k; }
  const solid = sliceTarget(w.size, gl.R32F); gl.bindTexture(gl.TEXTURE_3D, solid); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, X, Y, Z, gl.RED, gl.FLOAT, D);
  // Light: from every place in the open, how much of the sky is seen in each direction.
  const half = w.size.map(v => v/2), L = sliceTarget(half, gl.RGBA32F);
  skyShader ??= program(HASH+`uniform sampler3D uField; uniform vec3 uLow, uSpan; uniform int uType; uniform float uZ, uDeep; uniform vec2 uCells; out vec4 color;
float at(vec3 p){ return textureLod(uField,(p-uLow)/uSpan,0.).r; }
bool outside(vec3 p){ return p.z>0.||p.y<0.||(uType==0&&p.x<0.)||p.z<-uDeep; }
void main(){ vec3 p=uLow+uSpan*vec3(gl_FragCoord.xy/uCells,uZ); float d=at(p), e=uSpan.x/uCells.x*.5; vec4 sum=vec4(0.);
  if(d>e*3.){ color=vec4(0.,0.,0.,-1.); return; }
  if(d>-e*.7){ vec3 g=vec3(at(p+vec3(e,0,0))-at(p-vec3(e,0,0)),at(p+vec3(0,e,0))-at(p-vec3(0,e,0)),at(p+vec3(0,0,e))-at(p-vec3(0,0,e))); p-=normalize(g+1e-6)*(d+e*.8); }
  const int RAYS=192; for(int i=0;i<RAYS;i++){ float z=1.-(float(i)+.5)*2./float(RAYS), a=float(i)*2.3999632, r=sqrt(1.-z*z); vec3 v=vec3(r*cos(a),r*sin(a),z); float t=e*.5, open=0.;
    for(int k=0;k<56;k++){ vec3 q=p+v*t; if(outside(q)){ open=1.; break; } float h=-at(q); if(h<e*.12) break; t+=max(h*.85,e*.35); if(t>3.) { open=1.; break; } }
    sum+=vec4(v,1.)*open; }
  color=vec4(sum.xyz*3.,sum.w)/float(RAYS); }`);
  const light = await slices(skyShader, L, half, p => { box(p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, solid); gl.uniform1i(p.at('uField'), 1); gl.uniform1f(p.at('uDeep'), w.bottom === undefined ? 9 : -w.bottom); gl.uniform2f(p.at('uCells'), half[0], half[1]); });
  // Fill the unlit places inside the plaster from their neighbours.
  const [hx, hy, hz] = half; let left = light; for (let round = 0; round < 6; round++) { const next = left.slice(); for (let z = 0; z < hz; z++) for (let y = 0; y < hy; y++) for (let x = 0; x < hx; x++) { const i = ((z*hy+y)*hx+x)*4; if (left[i+3] >= 0) continue; let c = 0, s = [0, 0, 0, 0]; for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let h = -1; h <= 1; h++) { const u = x+h, v = y+j, o = z+k; if (u < 0 || v < 0 || o < 0 || u >= hx || v >= hy || o >= hz) continue; const q = ((o*hy+v)*hx+u)*4; if (left[q+3] < 0) continue; const g = 1/(1+h*h+j*j+k*k); c += g; for (let e = 0; e < 4; e++) s[e] += left[q+e]*g; } if (c) for (let e = 0; e < 4; e++) next[i+e] = s[e]/c; } left = next; }
  for (let i = 3; i < left.length; i += 4) if (left[i] < 0) left[i-3] = left[i-2] = left[i-1] = left[i] = 0;
  gl.deleteTexture(t); gl.deleteTexture(L);
  return { ...w, kind, D, light:left, half, solid };
}
const halfFloat = v => { const s = v < 0 ? 0x8000 : 0; v = Math.abs(v); if (v < 6e-8) return s; if (v >= 65504) return s|0x7bff; const e = Math.floor(Math.log2(v)); if (e < -14) return s|Math.round(v/2**-24); const m = Math.round((v/2**e-1)*1024); return m === 1024 ? s|((e+16)<<10) : s|((e+15)<<10)|m; };
function packWound(w) {
  const n = w.D.length, m = w.light.length, bytes = new Uint8Array(n*2+m), field = new Uint16Array(bytes.buffer, 0, n);
  for (let i = 0; i < n; i++) field[i] = halfFloat(Math.max(-.6, Math.min(.6, w.D[i])));
  for (let i = 0; i < m; i++) bytes[n*2+i] = i%4 === 3 ? Math.round(Math.min(1, w.light[i])*255) : Math.round(Math.max(0, Math.min(1, w.light[i]*.4+.5))*255);
  let text = ''; for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i+32768)); return btoa(text);
}
// A quick look at a break from one side: plain shading with the lamp and the open sky.
let lookShader;
function lookAt(w, width, height, eye, body, crystals=[], gem=[.75,.80,.86]) {
  lookShader ??= program(`uniform sampler3D uField, uLight; uniform vec3 uLow, uSpan, uEye, uBody, uGem; uniform int uType, uCount; uniform vec4 uBeams[48]; uniform vec2 uSize; out vec4 color;
float at(vec3 p){ return textureLod(uField,(p-uLow)/uSpan,0.).r; }
void main(){ vec2 uv=(gl_FragCoord.xy-uSize*.5)/uSize.y; vec3 low=vec3(uType==0?0.:-uBody.x*.5,0.,-uBody.z), high=low+uBody, mid=vec3(uType==0?.62:0.,.55,-.30), f=normalize(mid-uEye), r=normalize(cross(f,vec3(0.,1.,0.))), u=cross(r,f), d=normalize(f*2.6+r*uv.x+u*uv.y), o=uEye, l=normalize(vec3(-.26,.78,.62));
  vec3 a=(low-o)/d, b=(high-o)/d, s=min(a,b), e=max(a,b); float t=max(s.x,max(s.y,s.z)), far=min(e.x,min(e.y,e.z)); vec3 c=vec3(.93); if(t<far){ vec3 p=o+d*t, n=-sign(d)*vec3(step(max(s.y,s.z),s.x),step(max(s.x,s.z),s.y),step(max(s.x,s.y),s.z)); float h=0.; bool hit=at(p)>0.;
      if(!hit){ for(int i=0;i<160;i++){ h=-at(o+d*t); if(h<.0015){ hit=true; break; } t+=max(h*.8,.0015); if(t>far) break; } if(hit){ p=o+d*t; float k=.009; n=-normalize(vec3(at(p+vec3(k,0,0))-at(p-vec3(k,0,0)),at(p+vec3(0,k,0))-at(p-vec3(0,k,0)),at(p+vec3(0,0,k))-at(p-vec3(0,0,k)))); } }
      if(hit){ vec4 g=textureLod(uLight,(p+n*.012-uLow)/uSpan,0.); bool face=h==0.; vec3 v=(g.xyz-.5)*2.5; float sky=face?1.:clamp(g.w*2.*.5+dot(v,n)*.55,0.,1.4), lit=max(0.,dot(n,l)), q=1.; if(!face){ float w=.02; for(int i=0;i<40;i++){ vec3 z=p+n*.006+l*w; if(any(lessThan(z,low))||any(greaterThan(z,high))) break; float m=-at(z); q=min(q,m*9./w+.35); w+=clamp(m*.8,.006,.08); if(q<0.) break; } q=clamp(q,0.,1.); }
        c=vec3(.90)*(lit*q*.56+sky*.62*(.72+.28*n.z)); } }
  color=vec4(pow(c,vec3(1./2.2)),1.); }`);
  const p = lookShader, target = floatTarget(width, height), tex = gl.createTexture(), data = new Uint8Array(w.light.length); for (let i = 0; i < data.length; i++) data[i] = i%4 === 3 ? Math.min(1, w.light[i])*255 : Math.max(0, Math.min(1, w.light[i]*.4+.5))*255;
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, tex); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, ...w.half, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  p.use(); gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer); gl.viewport(0, 0, width, height); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, w.solid); gl.uniform1i(p.at('uField'), 1); gl.uniform1i(p.at('uLight'), 2);
  gl.uniform3f(p.at('uLow'), ...w.low); gl.uniform3f(p.at('uSpan'), ...w.span); gl.uniform3f(p.at('uEye'), ...eye); gl.uniform3f(p.at('uBody'), ...body); gl.uniform1i(p.at('uType'), w.type); gl.uniform2f(p.at('uSize'), width, height); gl.drawArrays(gl.TRIANGLES, 0, 3);
  const pixels = read(target); target.free(); gl.deleteTexture(tex);
  return picture(width, height, (x, y, from, out, to) => { for (let i = 0; i < 3; i++) out[to+i] = pixels[from+i]*255; out[to+3] = 255; });
}
tests.wounds = async (list) => {
  const W = 620, H = 460, cols = 4, sheet = document.createElement('canvas'), views = list.length; sheet.width = W*cols; sheet.height = H*Math.ceil(views*2/cols); const g = sheet.getContext('2d'); let k = 0;
  for (const [kind, more, body] of list) { const w = await carve(kind, more); for (const eye of kind === 'corner' ? [[-1.6,-2.2,3.6],[-.2,-3.2,2.2]] : [[-.3,-2.4,3.4],[1.2,-3.0,2.0]]) { g.drawImage(lookAt(w, W, H, eye, body), k%cols*W, Math.floor(k/cols)*H); g.fillStyle = '#c00'; g.font = '18px sans-serif'; g.fillText(kind+' '+JSON.stringify(more), k%cols*W+8, Math.floor(k/cols)*H+22); k++; } gl.deleteTexture(w.solid); }
  return base64(sheet, 'image/jpeg', .9);
};

// Crystals for one break in one body: each lies wholly inside the body's own outline,
// bridges the hollow and disappears into the plaster with both ends.
function setCrystals(w, body, eye, wants, seed) {
  const next = random(seed), [X, Y, Z] = w.size, cell = w.span[0]/X, laid = [], corner = w.type === 0;
  const at = (x, y, z) => { const i = Math.round((x-w.low[0])/w.span[0]*X-.5), j = Math.round((y-w.low[1])/w.span[1]*Y-.5), k = Math.round((z-w.low[2])/w.span[2]*Z-.5); return i < 0 || j < 0 || k < 0 || i >= X || j >= Y || k >= Z ? .3 : w.D[(k*Y+j)*X+i]; };
  const [top, bottom] = body.slice(2), inside = ([x, y, z], m) => (corner ? x > m : Math.abs(x) < body[0]/2-m) && y > m && z < top-m && z > bottom+m;
  const seen = p => { for (let t = .02; t < 3; t += .025) { const q = add(p, eye, t); if (q[2] > 0 || q[1] < 0 || (corner && q[0] < 0) || q[2] < bottom) return 1; if (at(...q) > 0) return 0; } return 1; };
  for (const [long, half, flat] of wants) {
    let best = null, score = -1e9; const margin = half*1.12+.015;
    for (let tries = 0; tries < 16000; tries++) {
      const c = [w.low[0]+next()*w.span[0], w.low[1]+next()*w.span[1], mix(Math.max(w.low[2], bottom)+margin, top-margin, next())]; if (!inside(c, margin) || at(...c) > -half*.7) continue;
      const turn = next()*Math.PI, d = unit([Math.cos(turn), Math.sin(turn), (next()-.5)*Math.min(.9, (top-bottom)*1.1)]), air = [], ends = []; let good = true;
      for (const way of [-1, 1]) {
        let t = 0; while (t < 2 && at(...add(c, d, t*way)) < 0) { if (!inside(add(c, d, t*way), margin)) { good = false; break; } t += .012; } if (!good || t >= 2) { good = false; break; } air.push(t);
        let e = t, hold = 0; while (e < t+.6) { const q = add(c, d, e*way); if (!inside(q, margin)) { good = false; break; } hold = at(...q) > half*1.25 ? hold+.012 : 0; if (hold > half*.5) break; e += .012; } if (hold <= half*.5) good = false; if (!good) break; ends.push(e);
      }
      if (!good) continue; const span = air[0]+air[1]; if (span < long*.6 || span > long*1.5) continue;
      let open = 0, room = 0; for (let i = 0; i < 9; i++) { const q = add(c, d, -air[0]+span*(i+.5)/9); open += seen(q)/9; room += Math.min(1, -at(...q)/half)/9; }
      let value = open*2.4+room*.7-Math.abs(span-long)/long*1.3+next()*.2, clash = false; const from = add(c, d, -ends[0]), to = add(c, d, ends[1]);
      for (const o of laid) {
        // The nearest approach of the two axes.
        const u = add(to, from, -1), v = add(o.to, o.from, -1), r = add(from, o.from, -1), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, r), E = dot(v, r), den = A*C-B*B; let s = den > 1e-9 ? Math.max(0, Math.min(1, (B*E-C*D)/den)) : .5, q = Math.max(0, Math.min(1, (B*s+E)/C)); s = Math.max(0, Math.min(1, (B*q-D)/A));
        const gap = length(add(add(from, u, s), add(o.from, v, q), -1)), need = (half+o.half)*.94; if (gap < need) clash = true; else value += Math.max(0, .5-(gap-need)*2.5);
        value += Math.min(1, Math.acos(Math.min(1, Math.abs(B)/Math.sqrt(A*C)))*1.1)*.55;
      }
      if (clash) continue; if (value > score) { score = value; best = { from, to, half, flat, open }; }
    }
    if (best) laid.push(best);
  }
  return laid.map(o => { const b = beam(o.from, o.to, o.half, o.flat, next, { blunt:.2 }); return { seen:+o.open.toFixed(2), data:[...b.base, b.radius, ...b.axis, b.length, ...b.u, b.flat].map(v => +v.toFixed(4)) }; });
}
// What the player loads: the two breaks and, for every body, where its breaks go.
const turned = (x, y, z) => { const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)], X = [[1,0,0],[0,a,-b],[0,b,a]], Y = [[c,0,d],[0,1,0],[-d,0,c]], Z = [[e,-f,0],[f,e,0],[0,0,1]], m = (p, q) => p.map(r => [0,1,2].map(j => r[0]*q[0][j]+r[1]*q[1][j]+r[2]*q[2][j])); return m(m(X, Y), Z); };
const BODIES = {   // the corner itself, the directions of the break's x and y in the body, and from where to where the body reaches
  pp2:{ at:[-2.1235,-2.1235,.234], x:[1,0,0], y:[0,1,0], scale:.98, body:[4.247,4.247], from:.234, to:-.636, deck:true, look:.12, seed:11, wants:[[1.05,.088,.72],[.85,.070,.66],[.62,.056,.74],[.46,.044,.7]] },
  lp70:{ at:[-2.4265,-2.002,.0365], x:[1,0,0], y:[0,1,0], scale:.74, body:[4.853,4.004], from:.0365, to:-.31, deck:true, look:.81, rough:.70, seed:12, wants:[[1.0,.074,.68],[.75,.060,.7],[.5,.046,.7]] },
  e12:{ at:[-2.5175,-1.9415,-.001], x:[1,0,0], y:[0,1,0], scale:.70, body:[5.035,3.883], from:-.001, to:-.201, deck:true, look:.37, rough:.62, seed:13, wants:[[.95,.058,.66],[.7,.050,.66],[.45,.040,.7]] },
  cd:{ at:[1.85,1.67,.19], x:[-1,0,0], y:[0,-1,0], scale:.70, body:[3.70,3.34], from:.190, to:-.164, inside:[.112,-.164], look:.81, rough:.66, seed:14, wants:[[1.0,.072,.68],[.75,.058,.7],[.5,.046,.7]] },
  tape:{ at:[1.875,1.19,.212], x:[-1,0,0], y:[0,-1,0], scale:.68, body:[3.75,2.38], from:.212, to:-.212, look:.12, rough:.72, seed:15, wants:[[1.0,.082,.68],[.75,.064,.7],[.5,.050,.7]] },
  chip:{ edge:true, at:[0,0,0], x:[1,0,0], y:[0,1,0], scale:1, body:[2,1], from:0, to:-.13, look:.61, rough:.75, seed:16, wants:[] },
};
tests.relics = async (only=null) => {
  const out = {}, list = {};
  for (const [name, b] of Object.entries(BODIES)) {
    if (only && !only.includes(name)) continue;
    const bottom = (b.to-b.from)/b.scale, base = WOUNDS[b.edge ? 'edge' : 'corner'], cell = base.span[0]/base.size[0], deep = Math.min(-base.low[2], -bottom+.03), Z = Math.ceil((deep+.04)/cell/2)*2;
    const w = await carve(b.edge ? 'edge' : 'corner', { seed:b.look, low:[base.low[0], base.low[1], .04-Z*cell], span:[base.span[0], base.span[1], Z*cell], size:[base.size[0], base.size[1], Z], bottom, top:0, rough:b.rough ?? 1, thin:b.thin });
    // Which way the viewer is, in the break's own directions.
    let r = turned(.24, -.25, -.08); if (b.deck) { const t = turned(-.91, 0, 0); r = r.map(q => [0,1,2].map(j => q[0]*t[0][j]+q[1]*t[1][j]+q[2]*t[2][j])); }
    const z = cross(b.x, b.y), view = r[2], eye = [dot(b.x, view), dot(b.y, view), dot(z, view)], within = (b.inside || [b.from, b.to]).map(v => (v-b.at[2])/b.scale);
    const crystals = setCrystals(w, [...b.body.map(v => v/b.scale), ...within], eye, b.wants, b.seed*7919+1);
    list[name] = { edge:Boolean(b.edge), low:w.low, span:w.span, size:w.size, half:w.half, at:b.at, x:b.x, y:b.y, scale:b.scale, body:b.body, from:b.from, to:b.to, crystals:crystals.map(c => c.data) };
    out['break-'+name+'.bin'] = packWound(w); gl.deleteTexture(w.solid); console.log(name, w.size.join('x'), crystals.map(c => c.seen).join(' '));
  }
  out['breaks.json'] = list; return out;
};
