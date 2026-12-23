'use strict';
const tests = {};
const mix = (a, b, t) => a+(b-a)*t;
const random = seed => () => (seed = (seed*48271)%2147483647)/2147483647;
const add = (a, b, k=1) => a.map((v, i) => v+b[i]*k), length = v => Math.hypot(...v), unit = v => { const l = length(v) || 1; return v.map(c => c/l); };
// ---- Broken places in a white wall -------------------------------------------------
// The outline of every break is drawn first, as a map: how far a point is inside the rim,
// and how deep the wall is dug there. The floor of a break rises gently towards its lower
// edge, where it crumbles out, and ends in a cliff at the top, where the shadow sits.
function noise2(seed) {
  const angle = (x, y) => { let h = (Math.imul(x, 374761393)+Math.imul(y, 668265263)+Math.imul(seed, 1274126177))|0; h = Math.imul(h^(h>>>13), 1274126177); h ^= h>>>16; return (h>>>0)/4294967296*6.2831853; };
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x-i, v = y-j, s = u*u*u*(u*(u*6-15)+10), t = v*v*v*(v*(v*6-15)+10);
    const dot = (a, b) => { const r = angle(i+a, j+b); return Math.cos(r)*(u-a)+Math.sin(r)*(v-b); };
    const low = dot(0, 0)+(dot(1, 0)-dot(0, 0))*s, high = dot(0, 1)+(dot(1, 1)-dot(0, 1))*s; return (low+(high-low)*t)*1.45;
  };
}
// Exact distances on a grid: rows, then columns.
function spread(grid, W, H) {
  const n = Math.max(W, H), line = new Float64Array(n), at = new Int32Array(n), edge = new Float64Array(n+1);
  const pass = (from, step, count) => {
    for (let i = 0; i < count; i++) line[i] = grid[from+i*step];
    let k = 0; at[0] = 0; edge[0] = -Infinity; edge[1] = Infinity;
    for (let q = 1; q < count; q++) { let s; do { const r = at[k]; s = (line[q]-line[r]+q*q-r*r)/(q-r)/2; } while (s <= edge[k] && --k > -1); at[++k] = q; edge[k] = s; edge[k+1] = Infinity; }
    for (let q = 0, j = 0; q < count; q++) { while (edge[j+1] < q) j++; const r = at[j]; grid[from+q*step] = (q-r)**2+line[r]; }
  };
  for (let y = 0; y < H; y++) pass(y*W, 1, W);
  for (let x = 0; x < W; x++) pass(x, W, H);
}
// pits: { x, y, a, b (half sizes), turn, deep, seed }. Row 0 of the map is the bottom.
function digPits({ width, height, cell=.02, pits, x0=0, y0=0, opening=null }) {
  const W = Math.round(width/cell), H = Math.round(height/cell), field = new Float32Array(W*H).fill(-1), owner = new Int16Array(W*H).fill(-1), D = new Float32Array(W*H);
  pits.forEach((pit, k) => {
    const n = noise2(pit.seed), s = Math.sqrt(pit.a*pit.b), c = Math.cos(pit.turn || 0), q = Math.sin(pit.turn || 0), reach = 1.9*Math.max(pit.a, pit.b), rough = pit.rough ?? 1;
    const from = (v, o) => Math.max(0, Math.floor((v-o-reach)/cell)), to = (v, o, m) => Math.min(m, Math.ceil((v-o+reach)/cell));
    for (let j = from(pit.y, y0), J = to(pit.y, y0, H); j < J; j++) for (let i = from(pit.x, x0), I = to(pit.x, x0, W); i < I; i++) {
      const dx = x0+(i+.5)*cell-pit.x, dy = y0+(j+.5)*cell-pit.y, r = Math.hypot((dx*c+dy*q)/pit.a, (-dx*q+dy*c)/pit.b);
      if (r > 1.75) continue;
      const u = (dx*.956+dy*.292)/s, v = (-dx*.292+dy*.956)/s;   // the layers in the plaster run up to the right
      const lobes = n(u*.95+7, v*1.25+3)*.92+n(u*2.0+31, v*2.7+5)*.62+n(u*4.2+3, v*5.6+17)*.27+n(u*9+5, v*13+9)*.12+n(u*22, v*30)*.05;
      const f = .84-r**1.7+lobes*rough*(.55+.55*Math.min(1.25, r)), at = j*W+i;
      if (f > field[at]) { field[at] = f; owner[at] = k; D[at] = pit.deep; }
    }
  });
  // An opening: opening.field(x, y) is about the distance inside it, in metres.
  const hole = new Uint8Array(W*H);
  if (opening) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const at = j*W+i; if (opening.field(x0+(i+.5)*cell, y0+(j+.5)*cell) > 0) { field[at] = 1; hole[at] = 1; owner[at] = -2; D[at] = 1e3; } }
  const inside = new Float64Array(W*H), outside = new Float64Array(W*H), rim = new Float32Array(W*H), raw = new Float32Array(W*H);
  for (let i = 0; i < W*H; i++) { const on = field[i] > 0; inside[i] = on ? 1e9 : 0; outside[i] = on ? 0 : 1e9; raw[i] = on ? 1e6 : 0; }
  spread(inside, W, H); spread(outside, W, H);
  for (let i = 0; i < W*H; i++) rim[i] = (Math.sqrt(inside[i])-Math.sqrt(outside[i])+(field[i] > 0 ? -.5 : .5))*cell;
  // How steep the floor may be: gentle from below, steep from the sides, a cliff from above.
  const UP = .50*cell, SIDE = 1.7*cell, DOWN = 8*cell, UP2 = Math.hypot(UP, SIDE*.62), DOWN2 = 5*cell;
  for (let round = 0; round < 3; round++) {
    for (let j = 1; j < H; j++) { for (let i = 1; i < W-1; i++) { const at = j*W+i; if (raw[at]) raw[at] = Math.min(raw[at], raw[at-W]+UP, raw[at-W-1]+UP2, raw[at-W+1]+UP2, raw[at-1]+SIDE); } for (let i = W-2; i > 0; i--) { const at = j*W+i; if (raw[at]) raw[at] = Math.min(raw[at], raw[at+1]+SIDE); } }
    for (let j = H-2; j >= 0; j--) { for (let i = 1; i < W-1; i++) { const at = j*W+i; if (raw[at]) raw[at] = Math.min(raw[at], raw[at+W]+DOWN, raw[at+W-1]+DOWN2, raw[at+W+1]+DOWN2, raw[at-1]+SIDE); } for (let i = W-2; i > 0; i--) { const at = j*W+i; if (raw[at]) raw[at] = Math.min(raw[at], raw[at+1]+SIDE); } }
  }
  const depth = new Float32Array(W*H); for (let i = 0; i < W*H; i++) depth[i] = raw[i] > 0 && raw[i] < 1e5 ? D[i]*(1-Math.exp(-raw[i]/D[i])) : 0;
  // Around an opening the wall is broken back evenly, in terraces.
  if (opening) for (let i = 0; i < W*H; i++) if (hole[i]) { const g = Math.max(0, rim[i])*opening.slope/opening.thick*3, f = g-Math.floor(g), t = Math.max(0, Math.min(1, (f-.42)/.5)), step = (Math.floor(g)+t*t*(3-2*t))/3; depth[i] = Math.max(depth[i] < 900 && pits.length ? 0 : 0, opening.thick*(g/3*.25+step*.75)); }
  const map = { W, H, cell, x0, y0, width, height, rim, depth, owner, pits };
  map.read = (grid, x, y) => { const i = Math.max(0, Math.min(W-1, Math.floor((x-x0)/cell))), j = Math.max(0, Math.min(H-1, Math.floor((y-y0)/cell))); return grid[j*W+i]; };
  return map;
}
function pitTexture(map) {
  const data = new Float32Array(map.W*map.H*4); for (let i = 0; i < map.W*map.H; i++) { data[i*4] = map.rim[i]; data[i*4+1] = map.depth[i]; }
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, map.W, map.H, 0, gl.RGBA, gl.FLOAT, data);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// One beam from a to b. half: half its width; flat: thickness against width.
function beam(a, b, half, flat, next, { blunt=.5, turn }={}) {
  const along = add(b, a, -1), long = length(along), axis = unit(along), side = unit(cross(axis, [0, 0, 1])), face = cross(axis, side), r = turn ?? (next()-.5)*1.1;
  return { base:a, radius:half, axis, length:long, u:side.map((v, i) => v*Math.cos(r)+face[i]*Math.sin(r)), flat, cut:[.55+.5*next(), blunt*(.15+.9*next()), blunt*(.15+.9*next()), .25+.5*next()] };
}
function bundle(a, b, half, flat, next, { blunt=.5, strands=3 }={}) {
  const main = beam(a, b, half, flat, next, { blunt }), out = [main], face = cross(main.axis, main.u), sides = [...Array(strands).keys()].map(i => i*6.2831853/strands+next()*1.3);
  for (const angle of sides) {
    const r = half*(.40+.34*next()), x = Math.cos(angle)*(half*.98-r*.42), y = Math.sin(angle)*(half*flat*.98-r*.42), long = main.length, from = long*(-.035+.24*next()**2), to = long*(1.035-.26*next()**2);
    const shift = (at, wobble) => add(add(add(main.base, main.axis, at), main.u, x+(next()-.5)*wobble), face, y+(next()-.5)*wobble), p = shift(from, half*.10), q = shift(to, half*.10);
    out.push({ ...beam(p, q, r, .62+.36*next(), next, { blunt:blunt*1.4 }), u:main.u.map((v, i) => v*Math.cos(angle*.5)+face[i]*Math.sin(angle*.5)) });
  }
  return out;
}
function group(gems, more={}) {
  const ends = gems.flatMap(g => [g.base, add(g.base, g.axis, g.length)]), low = [0, 1, 2].map(i => Math.min(...ends.map(e => e[i]))), high = [0, 1, 2].map(i => Math.max(...ends.map(e => e[i]))), centre = low.map((v, i) => (v+high[i])/2);
  return { centre, radius:Math.max(...gems.map(g => Math.max(length(add(g.base, centre, -1)), length(add(add(g.base, g.axis, g.length), centre, -1)))+g.radius*1.6)), gems, power:.12, layer:0, ...more };
}
// Lays the shards of one break: one that spans most of it, others that cross it, a few
// small ones, and fat grey chunks half buried between them.
function layShards(map, k, next, { size=1, big=3, small=3, chunks=2, thick=1 }={}) {
  const pit = map.pits[k], s = Math.sqrt(pit.a*pit.b), cells = [], gems = [], laid = [];
  for (let i = 0; i < map.W*map.H; i++) if (map.owner[i] === k && map.rim[i] > 0) cells.push(i);
  if (cells.length < 40) return null;
  const spot = i => [map.x0+(i%map.W+.5)*map.cell, map.y0+(Math.floor(i/map.W)+.5)*map.cell], any = () => cells[Math.floor(next()*cells.length)];
  const deepest = cells.reduce((m, i) => Math.max(m, map.depth[i]), 0);
  const place = (want, half, flat, blunt, near) => {
    let best = null, score = -1e9;
    for (let tries = 0; tries < 1500; tries++) {
      const a = spot(any()), angle = next()*Math.PI*2, long = want*(.86+.28*next()), b = [a[0]+Math.cos(angle)*long, a[1]+Math.sin(angle)*long];
      let within = 0, deep = 0, clear = 0; const steps = 14, ends = [map.read(map.depth, ...a), map.read(map.depth, ...b)];
      for (let i = 0; i <= steps; i++) { const t = i/steps, x = a[0]+(b[0]-a[0])*t, y = a[1]+(b[1]-a[1])*t, d = map.read(map.depth, x, y); if (map.read(map.rim, x, y) > -.02) within++; deep += d; if (d > ends[0]*(1-t)+ends[1]*t) clear++; }
      const lean = Math.atan2(b[1]-a[1], b[0]-a[0]); let crossed = 0, crowd = 0;
      for (const other of laid) {
        const d = Math.abs(((lean-other.lean)%Math.PI+Math.PI*1.5)%Math.PI-Math.PI/2); crossed += Math.min(d, .9)*.55;   // not parallel
        const m = [(a[0]+b[0])/2-other.m[0], (a[1]+b[1])/2-other.m[1]]; crowd += Math.max(0, .42*s-Math.hypot(...m))*1.4/s;
      }
      const value = within/steps*2.6+deep/steps/deepest*1.1+clear/steps*.7+crossed-crowd+next()*.35;
      if (value > score) { score = value; best = { a, b, ends, lean }; }
    }
    // Both ends rest in the rubble; the middle bridges the hole.
    let { a, b, ends, lean } = best, za = ends[0]-half*flat*.5, zb = ends[1]-half*flat*.5, push = 0;
    for (let i = 1; i < 12; i++) { const t = i/12, d = map.read(map.depth, a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t); push = Math.max(push, za+(zb-za)*t-(d-half*flat*.15)); }
    if (near) push += half*near;
    push = Math.min(push, Math.max(za, zb)*.9+half);
    let from = [...a, za-push], to = [...b, zb-push];
    // Where two beams cross, the later one goes behind or in front.
    for (const other of laid) {
      const [ax, ay, az] = from, [bx, by, bz] = to, [cx, cy, cz] = other.from, [dx, dy, dz] = other.to, den = (bx-ax)*(dy-cy)-(by-ay)*(dx-cx); if (Math.abs(den) < 1e-6) continue;
      const t = ((cx-ax)*(dy-cy)-(cy-ay)*(dx-cx))/den, u = ((cx-ax)*(by-ay)-(cy-ay)*(bx-ax))/den; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const gap = (az+(bz-az)*t)-(cz+(dz-cz)*u), need = (half+other.half)*.92; if (Math.abs(gap) >= need) continue;
      const move = gap >= 0 ? need-gap : -need-gap; from[2] += move; to[2] += move;
    }
    laid.push({ m:[(a[0]+b[0])/2, (a[1]+b[1])/2], lean, from, to, half }); gems.push(...bundle(from, to, half, flat, next, { blunt, strands:half > s*.034 ? 4 : 2 }));
  };
  const spans = [1.62, 1.28, 1.02, .86, .74, .66];
  for (let i = 0; i < big; i++) { const long = s*spans[Math.min(i, 5)]*size*(.94+.14*next()); place(long, long*.058*thick*(.86+.32*next()), .62+.22*next(), .45, i === 0 ? .9 : .2); }
  for (let i = 0; i < small; i++) { const long = s*(.30+.30*next())*size; place(long, long*.072*thick*(.8+.4*next()), .55+.3*next(), .8); }
  for (let i = 0; i < chunks; i++) {
    const half = s*(.085+.055*next())*size, c = spot(any()), d = map.read(map.depth, ...c); if (d < .22*pit.deep) { if (next() < .8) i -= .5; continue; }
    for (let k = 0, first = next()*6.28; k < 3; k++) { const a = first+k*(.5+.6*next()), l = half*(1.7+1.2*next()), r = half*(1-.24*k), m = [c[0]+(next()-.5)*half*1.3, c[1]+(next()-.5)*half*1.3], z = d+half*(.35+.3*k); gems.push(beam([m[0]-Math.cos(a)*l*.5, m[1]-Math.sin(a)*l*.5, z+half*.3], [m[0]+Math.cos(a)*l*.5, m[1]+Math.sin(a)*l*.5, z-half*(.2+.5*next())], r, .75+.25*next(), next, { blunt:1. })); }
  }
  return group(gems);
}
// Crystals set into a break: every one lies wholly behind the face of the wall, bridges the
// hole and disappears into the plaster with both ends. `under` is how far the wall is
// undercut (see the scenes), `scale` the size of the plaster's own detail.
function nest(map, k, next, { big=2, small=2, face=.08, thick=1, scale=1, under=[-.08, .55], wants=null }={}) {
  const pit = map.pits[k], s = Math.sqrt(pit.a*pit.b), cells = [], laid = [], gems = [];
  for (let i = 0; i < map.W*map.H; i++) if (map.owner[i] === k && map.depth[i] > pit.deep*.45) cells.push(i);
  if (cells.length < 40) return null;
  const spot = i => [map.x0+(i%map.W+.5)*map.cell, map.y0+(Math.floor(i/map.W)+.5)*map.cell];
  const room = (x, y, z) => { const u = x-under[0]*z, v = y-under[1]*z; return map.read(map.rim, u, v) > 0 ? map.read(map.depth, u, v)-z-.05*scale : -1; };
  // Whether the plaster surely hides a point: well below the floor of the break, or behind whole wall.
  const buried = (x, y, z) => { const u = x-under[0]*z, v = y-under[1]*z; return map.read(map.rim, u, v) < -.05*scale || map.read(map.depth, u, v)-z < -.13*scale; };
  const foreign = (x, y) => { const o = map.read(map.owner, x, y); return o !== k && o !== -1; };
  const lay = (long, half, flat, lift, lean=null) => {
    const reach = half*Math.max(flat, .72)*1.12, near = face*s+reach; let best = null, score = -1e9;
    for (let tries = 0; tries < 2600; tries++) {
      const c = spot(cells[Math.floor(next()*cells.length)]), angle = lean === null ? next()*Math.PI : lean+(next()-.5)*.5, dx = Math.cos(angle), dy = Math.sin(angle), tilt = (next()-.5)*.5;
      const deep = map.read(map.depth, c[0]-under[0]*near, c[1]-under[1]*near); if (deep < near+reach*.35) continue;
      const z = near+(deep-near-reach*.35)*Math.min(1, Math.max(0, lift+(next()-.5)*.35)), step = s*.02, ends = [];
      if (room(...c, z) <= 0) continue;
      // Walk out both ways: first to where the plaster begins, then on until the whole end is inside it.
      let good = true; const inside = [];
      for (const way of [-1, 1]) {
        const at = d => [c[0]+dx*d*way, c[1]+dy*d*way, Math.max(near, z+tilt*d*way)];
        let d = 0; while (d < 2.6*s && room(...at(d)) > 0) d += step;
        ends.push(d); let e = d, deepEnough = 0;
        while (e < d+2.2*s && deepEnough < half*1.1) {
          e += step; const [x, y, w] = at(e), front = w-reach; if (foreign(x, y)) { good = false; break; }
          deepEnough = buried(x, y, front) && buried(x-dy*half, y+dx*half, front) && buried(x+dy*half, y-dx*half, front) ? deepEnough+step : 0;
        }
        if (deepEnough < half*1.1) good = false;
        inside.push(e); if (!good) break;
      }
      if (!good) continue;
      const seen = ends[0]+ends[1]; if (ends[0] > 2.5*s || ends[1] > 2.5*s || seen < long*.62) continue;
      const from = [c[0]-dx*inside[0], c[1]-dy*inside[0], Math.max(near, z-tilt*inside[0])], to = [c[0]+dx*inside[1], c[1]+dy*inside[1], Math.max(near, z+tilt*inside[1])];
      let value = -Math.abs(seen-long)/long*2.2-Math.hypot(c[0]-pit.x, c[1]-pit.y)/s*.25+next()*.3, clash = false;
      for (const o of laid) {
        const turn = Math.abs(((angle-o.angle)%Math.PI+Math.PI*1.5)%Math.PI-Math.PI/2); value += Math.min(turn, 1)*.9;
        const den = (to[0]-from[0])*(o.to[1]-o.from[1])-(to[1]-from[1])*(o.to[0]-o.from[0]), t = ((o.from[0]-from[0])*(o.to[1]-o.from[1])-(o.from[1]-from[1])*(o.to[0]-o.from[0]))/den, u = ((o.from[0]-from[0])*(to[1]-from[1])-(o.from[1]-from[1])*(to[0]-from[0]))/den;
        if (t > -.05 && t < 1.05 && u > -.05 && u < 1.05) { const gap = Math.abs(from[2]+(to[2]-from[2])*t-o.from[2]-(o.to[2]-o.from[2])*u); if (gap < (reach+o.reach)*.92) clash = true; else value += .35; if (Math.min(t, u) < .12 || Math.max(t, u) > .88) value -= .4; }
        else { const m = Math.hypot((from[0]+to[0]-o.from[0]-o.to[0])/2, (from[1]+to[1]-o.from[1]-o.to[1])/2); if (m < half+o.half+s*.10) clash = true; }
        for (const e of [from, to]) for (const g of [o.from, o.to]) value -= .8*Math.max(0, 1-Math.hypot(e[0]-g[0], e[1]-g[1])/(s*.35));
      }
      if (clash) continue;
      if (value > score) { score = value; best = { from, to, angle, half, reach, flat }; }
    }
    if (!best) return;
    laid.push(best); gems.push(beam(best.from, best.to, half, flat, next, { blunt:.3, turn:(next()-.5)*.5 }));
  };
  const list = wants ?? [[1.75, .098, .05], [1.35, .080, .55], [1.05, .070, .30], [.85, .062, .75]].slice(0, big).concat([...Array(small)].map(() => [.42+.25*next(), .040+.016*next(), .4+.5*next()]));
  for (const [long, half, lift, lean] of list) lay(long*s, half*s*thick*(.94+.12*next()), .66+.16*next(), lift, lean ?? null);
  return gems.length ? group(gems) : null;
}
const CRUMBS = `
// The broken plaster: lumps, ledges along its layers, crumbs, grit. Metres; more is more solid.
float crumbs(vec3 p, bool fine){
  vec3 q=vec3(p.x*.956+p.y*.292,-p.x*.292+p.y*.956,p.z);
  vec4 a=rock(TILT*p*.72+.13), b=rock(vec3(q.x*.46,q.y*1.35,q.z*1.0)*.98+.37), c=rock(TILT*p.zxy*2.1+.71);
  float v=(a.x-.45)*.105+(b.x-.45)*.085+(b.z-.5)*.050+(c.x-.45)*.040+a.w*.10;
  if(fine){ vec4 d=rock(TILT*p*5.6+.29); v+=(c.y-.5)*.020+(d.x-.45)*.013+(d.z-.5)*.008+(d.y-.5)*.005; }
  return v;
}
`;
const wallScene = { code:`
const float uEps=.0016, uFar=14.;
uniform sampler2D uPits; uniform vec4 uWall; uniform vec4 uEyeAt; uniform float uAspect;
`+CRUMBS+`
float map(vec3 p, bool fine){
  if(p.z<-.42) return -p.z-.36;
  float depth=p.z; vec2 at=p.xy-vec2(-.08,.55)*max(depth,0.);
  vec2 m=textureLod(uPits,at/uWall.xy,0.).xy;
  if(m.x<-.35) return -depth*.58;
  float rough=smoothstep(0.,.22,m.y), r=crumbs(p,fine);
  float air=min(m.x*.85+.012,(m.y-depth)*.80)-r*mix(.30,1.,rough);
  return max(-depth,air)*.58;
}
vec3 surface(vec3 p, vec3 n){ float worn=smoothstep(.004,.03,p.z); return vec3(mix(.88,.80,worn),worn,0.); }
int gemLayer(vec3 p){ return 0; }
void camera(vec2 uv, out vec3 o, out vec3 d, out vec2 range){ o=uEyeAt.xyz; vec3 to=vec3(uv.x/uAspect*uWall.x,(1.-uv.y)*uWall.y,0.); d=to-o; float l=length(d); d/=l; range=vec2(l*.93,l*1.4); }
float lampRay(vec3 p, vec3 l){ return 3.; }
// A white room lit from above: bright ceiling, paler floor.
float sky(vec3 p, vec3 d){ return uSky.y*mix(.40,1.12,smoothstep(-.6,.8,d.y))*smoothstep(.10,-.50,d.z); }
` };
Object.assign(tests, {
  // Islands of broken plaster in a white wall, to compare with the picture.
  async wall(w=1600, h=900, subs=2, lights=4, metres=13.3, seed=5) {
    const height = metres*h/w, pits = [
      { x:6.0, y:3.75, a:1.35, b:1.0, turn:.42, deep:.78, seed:seed+1, shards:{ big:3, small:4, chunks:2 } }, { x:2.35, y:3.55, a:1.05, b:.52, turn:-.08, deep:.62, seed:seed+2, shards:{ big:3, small:2, chunks:2 } },
      { x:7.75, y:2.0, a:.62, b:.78, turn:.1, deep:.68, seed:seed+3, shards:{ big:3, small:1, chunks:2 } }, { x:9.6, y:4.9, a:1.0, b:.62, turn:.45, deep:.62, seed:seed+4, shards:{ big:3, small:3, chunks:2 } },
      { x:12.1, y:2.7, a:.86, b:.86, turn:0, deep:.76, seed:seed+5, shards:{ big:4, small:1, chunks:2 } }, { x:3.85, y:5.15, a:.34, b:.42, turn:0, deep:.40, seed:seed+6, shards:{ big:2, small:0, chunks:1 } }, { x:.72, y:2.0, a:.42, b:.28, turn:0, deep:.34, seed:seed+7, shards:{ big:1, small:0, chunks:1 } }, { x:.42, y:4.9, a:.17, b:.15, turn:0, deep:.18, seed:seed+8, shards:null },
    ];
    const map = digPits({ width:metres, height, pits }), next = random(4711+seed), clusters = pits.map((p, k) => p.shards && nest(map, k, next, p.shards)).filter(Boolean), texture = pitTexture(map);
    const setup = q => { gl.uniform4f(q.at('uLamp'), -.20, .74, -.64, .30); gl.uniform3f(q.at('uSky'), .46, .80, 0); gl.uniform1f(q.at('uStep'), .75); gl.uniform1f(q.at('uAspect'), w/h); gl.uniform4f(q.at('uWall'), metres, height, 0, 0); gl.uniform4f(q.at('uEyeAt'), metres/2, height*.42, -9.5, 0); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, texture); gl.uniform1i(q.at('uPits'), 4); };
    const r = await trace(wallScene, w, h, { subs, lights, gems:gemTexture(clusters), set:setup, calmer:[.012, .8/Math.sqrt(subs*lights), 3] });
    console.log(JSON.stringify(r.times), clusters.length+' groups'); return show(r, -1.05, [.9, .92, .95], 0);
  },
  // One break from close by.
  async pit(w=1400, h=1100, subs=2, lights=6, metres=4.2, seed=5, pit={}) {
    const height = metres*h/w, pits = [{ x:metres*.5, y:height*.5, a:1.35, b:1.0, turn:.42, deep:.75, seed:seed+1, ...pit }];
    const map = digPits({ width:metres, height, pits, cell:.012 }), next = random(4711+seed), clusters = pits.map((p, k) => nest(map, k, next, { big:3, small:2, ...pit.shards })).filter(Boolean), texture = pitTexture(map);
    const setup = q => { gl.uniform4f(q.at('uLamp'), -.20, .74, -.64, .30); gl.uniform3f(q.at('uSky'), .46, .80, 0); gl.uniform1f(q.at('uStep'), .75); gl.uniform1f(q.at('uAspect'), w/h); gl.uniform4f(q.at('uWall'), metres, height, 0, 0); gl.uniform4f(q.at('uEyeAt'), metres/2, height*.42, -9.5, 0); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, texture); gl.uniform1i(q.at('uPits'), 4); };
    const r = await trace(wallScene, w, h, { subs, lights, gems:gemTexture(clusters), set:setup, calmer:[.012, .8/Math.sqrt(subs*lights), 3] });
    console.log(JSON.stringify(r.times)); return show(r, -1.05, [.9, .92, .95], 0);
  },
});
