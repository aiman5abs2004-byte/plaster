// ---- The room behind the player ---------------------------------------------------
// Three walls behind one another, each dug open; the openings turn from a wide arch into
// a circle around the record. Layer 0 is the floor, 4 the end wall.
'use strict';
const roomScene = { code:`
const float uEps=.0040, uFar=70.;
uniform float uAspect;
const int WALLS=3;
const vec3 WALL[3]=vec3[3](vec3(17.,1.15,1.65),vec3(25.,1.35,2.2),vec3(34.,1.6,2.8)); // z, thickness, size of the plaster's own detail
// Half the width of each opening at the floor, in window heights.
float mouth(int i){ float w=uAspect*.5; return i==0?w-.055:i==1?mix(.45,w,.46):.456; }
int gemLayer(vec3 p){ for(int i=0;i<WALLS;i++) if(p.z<WALL[i].x+3.2) return p.z<14.6?0:i+1; return 4; }
`+CRUMBS+`
// Joints and tie holes of the formwork.
float formwork(vec2 q, float w, float h){ vec2 c=vec2(q.x/w,q.y/h), f=abs(fract(c+.5)-.5)*vec2(w,h); float seam=1.-smoothstep(.014,.034,min(f.x,f.y)); vec2 t=abs(fract(c)-.5)*vec2(w,h)-vec2(w*.25,h*.25); float hole=1.-smoothstep(.060,.082,length(t)); return max(seam*.05,hole*.11); }
uniform mediump sampler2DArray uWalls; uniform vec4 uWallAt[3]; // where each wall's map starts, one over its size
float wallAt(vec3 p, int i, bool fine){
  vec3 w=WALL[i]; float depth=p.z-w.x, slab=max(-depth,depth-w.y);
  if(slab>.45) return slab-.05;
  vec2 at=p.xy-vec2(-.08,.55)*clamp(depth,0.,w.y), m=textureLod(uWalls,vec3((at-uWallAt[i].xy)*uWallAt[i].zw,float(i)),0.).xy;
  float face=fine&&i>0&&depth<.2?-depth+formwork(p.xy+vec2(0.,.4),4.8,3.2)*(i==1?1.2:1.5):-depth;
  if(m.x<-.35*w.z) return max(face,depth-w.y)*.6;
  float r=crumbs(vec3(p.xy,depth)/w.z+float(i)*7.3,fine)*w.z, air=min(m.x*.85+.012*w.z,(m.y-depth)*.80)-r*mix(.30,1.,smoothstep(0.,.22*w.z,m.y));
  return max(max(face,air),depth-w.y)*.6;
}
// A few lumps that fell to the floor at the feet of the walls.
float debris(vec3 p, bool fine){
  if(p.y>1.3) return p.y-1.;
  float zone=9.; for(int i=0;i<WALLS;i++) zone=min(zone,abs(p.z-WALL[i].x-.3)); if(zone>2.4) return zone-1.8;
  float best=9.; vec2 cell=vec2(1.25);
  for(int x=-1;x<=1;x++)for(int z=-1;z<=1;z++){
    vec2 id=floor(p.xz/cell)+vec2(x,z); uint s=seed3(ivec3(int(id.x),int(id.y),5),77u);
    vec2 at=(id+.5+(vec2(unit(s),unit(s))-.5)*.7)*cell; float pick=unit(s), size=unit(s);
    float near=0.; for(int i=0;i<WALLS;i++){ float edge=mouth(i)*WALL[i].x/1.1; float dx=abs(abs(at.x)-edge+.5); float dz=abs(at.y-WALL[i].x-.3); near=max(near,exp(-dx*dx*.45-dz*dz*.5)); }
    if(pick>near*.62||at.y<15.4) continue;
    float r=.06+.42*size*size*size*(.35+near); vec3 q=p-vec3(at.x,r*.42,at.y); q.y*=1.25;
    best=min(best,length(q)-r);
  }
  if(best<.35) { vec4 b=rock(p*.5+.2), c=rock(p*1.31); best+=(b.z-.5)*.20-(b.x-.45)*.16-(c.x-.45)*.07; best*=.6; }
  return best;
}
float map(vec3 p, bool fine){
  float d=1e5;
  if(only<=0) { d=p.y; if(fine){ float f=abs(fract((p.x-3.2)/6.4+.5)-.5)*6.4; d+=.02*(1.-smoothstep(.010,.028,f)); } d=min(d,debris(p,fine)); }
  for(int i=0;i<WALLS;i++) if(only<0||only==i+1) d=min(d,wallAt(p,i,fine));
  if(only<0||only==4) d=min(d,47.-p.z);
  if(only<0&&p.z>17.6) d=min(d,min(mix(17.,27.,smoothstep(24.,40.,p.z))-p.y,38.-abs(p.x)));
  return d;
}
vec3 surface(vec3 p, vec3 n){
  float worn=0.; for(int i=0;i<WALLS;i++){ float depth=p.z-WALL[i].x; if(depth>-.4&&depth<WALL[i].y+.1) worn=smoothstep(.03,.10,depth)*(1.-smoothstep(WALL[i].y-.05,WALL[i].y+.02,depth)); }
  if(p.y<1.2&&p.y>.03) worn=max(worn,.8*smoothstep(.03,.07,p.y)*step(worn,.5));
  return vec3(mix(.86,.79,worn),worn,0.); }
void camera(vec2 uv, out vec3 o, out vec3 d, out vec2 range){ o=vec3(0.,2.,0.); d=vec3((uv.x-uAspect*.5)/1.1,(.593-uv.y)/1.1,1.); float l=length(d); d/=l; range=vec2(9.*l,60.*l); if(only==0) range.x=1.2*l; }
float lampRay(vec3 p, vec3 l){ return p.z>18.?(p.z-8.)/max(-l.z,.05):p.z/max(-l.z,.05); }
float sky(vec3 p, vec3 d){ return uSky.y*mix(.40,1.12,smoothstep(-.6,.8,d.y))*mix(1.,smoothstep(.10,-.50,d.z),.85); }
` };
const roomLight = q => { gl.uniform4f(q.at('uLamp'), -.26, .78, -.62, .26); gl.uniform3f(q.at('uSky'), .56, .84, 0); gl.uniform1f(q.at('uStep'), .5); };
// One cluster growing out of the break at `at`, leaning along `out`.
function cluster(at, out, size, count, next, { flat=.86, slim=.105, spread=.80, power=1, layer=0 }={}) {
  const gems = [], side = unit(Math.abs(out[1]) < .9 ? [out[2], 0, -out[0]] : [1, 0, 0]), up = [out[1]*side[2]-out[2]*side[1], out[2]*side[0]-out[0]*side[2], out[0]*side[1]-out[1]*side[0]];
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt((i+.3*next())/count), a = i*2.39996+next()*.6, x = Math.cos(a)*r, y = Math.sin(a)*r;
    const axis = unit(add(add(out, side, x*spread+(next()-.5)*.35), up, y*spread+(next()-.5)*.35));
    const long = size*(1.10-.66*r)*(.50+.62*next()), radius = Math.max(size*.030, long*slim*(.60+.85*next()));
    gems.push({ base:add(add(add(at, side, x*size*.34), up, y*size*.34), out, -size*.10), radius, axis, length:long, u:unit([next()-.5, next()-.5, next()-.5]), flat:flat*(.7+.5*next()) });
  }
  return { centre:add(at, out, size*.42), radius:size*1.02, gems, power, layer };
}
// Finds broken places in a picture of the scene and grows clusters there.
function grow(r, wants, next, size) {
  const taken = [], clusters = [];
  for (const want of wants) {
    let best = null, score = -1e9;
    for (let tries = 0; tries < 900; tries++) {
      const x = Math.floor(next()*r.width), y = Math.floor(next()*r.height), i = ((r.height-1-y)*r.width+x)*4;
      if (r.place[i+3] < .5 || r.look[i+3] < .75 || r.look[i+3] > 1.5) continue;
      const u = x/r.height, v = y/r.height, p = [r.place[i], r.place[i+1], r.place[i+2]], n = [r.look[i], r.look[i+1], r.look[i+2]];
      const far = Math.hypot(u-want.x, v-want.y); if (far > (want.reach ?? .12) || (want.z && (p[2] < want.z[0] || p[2] > want.z[1]))) continue;
      const crowd = Math.min(...taken.map(t => Math.hypot(u-t[0], v-t[1])), 9);
      const s = -far*4-Math.max(0, .055-crowd)*60-n[2]*1.2+next()*.3; if (s > score) { score = s; best = { u, v, p, n }; }
    }
    if (!best) continue;
    taken.push([best.u, best.v]);
    const out = unit(add(add(best.n, [0, 0, -1], .55), want.lean ?? [0, 0, 0]));
    clusters.push(cluster(best.p, out, size(best.p)*(want.size ?? 1), want.count ?? 14, next, want));
  }
  return clusters;
}
// `gain` below zero: like a photograph, with a short shoulder instead of a long one.
const tone = (v, gain) => { if (gain > 0) return 1-Math.exp(-v*gain); const x = -v*gain; return x < .7 ? x : .7+.3*(1-Math.exp(-(x-.7)/.3)); };
const show = (r, gain=1.5, tint=[.95,.22,.16], power=1) => base64(picture(r.width, r.height, (x, y, i, data, at) => {
  const k = Math.max(1, r.light[i+3]), l = r.light[i]/k, g = r.light[i+1]/k, w = r.light[i+2]/k, gem = Math.max(0, Math.min(1, (w-1)/1.2222)), worn = Math.min(1, w);
  for (let c = 0; c < 3; c++) {
    const plaster = l*[1, 1-.02*worn, 1-.065*worn][c]+g*tint[c]*power, thick = l > 0 ? g/l : 0, body = (l-g)+g*tint[c]*1.4+tint[c]*thick*power*1.1;
    data[at+c] = Math.pow(tone(plaster*(1-gem)+body*gem, gain), 1/2.2)*255;
  }
  data[at+3] = 255; }));
// The room's three walls: a clean opening in each, and a few breaks in the smooth plaster
// around it with crystals set inside them.
const ROOM = [[17, 1.25, .40, 2.0, 1.65], [25, 1.45, .50, 2.1, 2.2], [34, 1.6, .50, 2.0, 2.8]];
// Breaks in window heights: middle, half sizes, turn, and what lies in them. The white front wall
// has them in the corners that the words leave free. The two concrete walls behind it have one on
// each side, at four different heights, each with two crystals that cross and a small one. Their
// arrangements were picked for each shape of the room, so `seed` belongs to the numbers beside it.
const mouthOf = (i, w) => i === 0 ? [w-.052, .500, .06] : i === 1 ? [mix(.45, w, .46), .466, .04] : [.456, .428, 0];
const crossed = (seed, ...lean) => ({ seed, wants:[[1.75, .120, .10, lean[0]], [1.45, .098, .60, lean[1]], [1.0, .066, .35, lean[2]]] });
const breaksOf = (i, w) => { const wide = w > 1.03, f = Math.max(0, Math.min(1, (w-.889)/.296)); return i === 0 ? [
  { s:-(w-mix(.182, .228, f)), v:.142, a:mix(.138, .182, f), b:mix(.096, .108, f), turn:.34, deep:1.22, seed:wide ? 728 : 668, rough:.88, set:{ big:3, small:2, thick:1.10, seed:wide ? 470 : 285 } },
  { s:w-mix(.150, .182, f), v:mix(.158, .152, f), a:mix(.106, .132, f), b:.098, turn:-.48, deep:1.18, seed:661, rough:.88, set:{ big:3, small:1, thick:1.12, seed:241 } },
  { s:-(w-mix(.45, .60, f)), v:mix(.036, .052, f), a:.034, b:.021, turn:.3, deep:.40, seed:671 },
  { s:w-mix(.40, .52, f), v:mix(.040, .050, f), a:.046, b:.030, turn:-.4, deep:.72, seed:690, rough:.85, set:{ big:1, small:1, thick:1.25, seed:77 } },
] : i === 1 ? wide ? [
  { s:-.935, v:.390, a:.104, b:.088, turn:.42, deep:1.45, seed:7126, rough:.78, set:crossed(21522, .62, -.50, 1.25) },
  { s:.955, v:.530, a:.102, b:.092, turn:-.36, deep:1.45, seed:5105, rough:.78, set:crossed(15435, -.60, .55, 1.30) },
] : [
  { s:-.742, v:.485, a:.070, b:.096, turn:.42, deep:1.45, seed:7077, rough:.74, set:{ seed:21319, wants:[[1.60, .110, .10, 1.15], [1.30, .090, .55, .30], [.9, .060, .35, -1.1]] } },
  { s:.745, v:.560, a:.064, b:.090, turn:-.36, deep:1.45, seed:6056, rough:.78, set:crossed(18232, -.60, .55, 1.30) },
] : wide ? [
  { s:-.620, v:.545, a:.088, b:.080, turn:-.30, deep:1.50, seed:1035, rough:.78, set:crossed(3145, -.70, .45, 1.20) },
  { s:.575, v:.350, a:.080, b:.074, turn:.38, deep:1.50, seed:6056, rough:.78, set:crossed(18232, .80, -.35, .10) },
] : [
  { s:-.540, v:.560, a:.064, b:.076, turn:-.30, deep:1.50, seed:8056, rough:.78, set:crossed(24232, -.70, .45, 1.20) },
  { s:.505, v:.355, a:.064, b:.068, turn:.38, deep:1.50, seed:6056, rough:.78, set:crossed(18232, .80, -.35, .10) },
]; };
const MAPW = 1536, MAPH = 512;
function roomWalls(aspect, other={}) {
  const c = aspect/2, next = random(other.seed ?? 991), clusters = [], places = [], data = new Float32Array(MAPW*MAPH*3*4);
  ROOM.forEach(([z, thick, band, square, detail], i) => {
    const k = z/1.1, cell = Math.max((aspect*k+4)/MAPW, (2+.593*k+2.2)/MAPH), x0 = -MAPW*cell/2, y0 = -1.2, m = mouthOf(i, c).map(v => v*k), n = noise2(40+i*13);
    const field = (x, y) => {
      const u = Math.abs(x)/m[0], v = Math.max(y-2-m[2], 0)/(m[1]-m[2]), o = (1-Math.pow(Math.pow(u, square)+Math.pow(v, square), 1/square))*Math.min(m[0], m[1]), q = 1/detail;
      return o+band*.7+(n(x*.42*q+3, y*.46*q)*(i === 2 ? .30 : .52)+n(x*1.0*q, y*1.15*q+9)*(i === 2 ? .26 : .40)+n(x*2.3*q+5, y*2.6*q)*.21+n(x*5.6*q, y*6*q+2)*.10)*detail*.36;
    };
    const breaks = breaksOf(i, c).map((p, j) => ({ ...p, ...other[i+'-'+j] })), map = digPits({ width:MAPW*cell, height:MAPH*cell, cell, x0, y0, opening:{ field, thick, slope:thick/band }, pits:breaks.map(p => ({ ...p, x:p.s*k, y:2+(.593-p.v)*k, a:p.a*k, b:p.b*k })) });
    breaks.forEach((p, j) => { const g = p.set && nest(map, j, p.set.seed ? random(p.set.seed) : next, { scale:detail, ...p.set }); if (g) clusters.push(shift({ ...g, gems:g.gems.map((gem, n) => ({ ...gem, slot:SLOTS[i][j][n] })), power:1 }, z, i+1)); });
    for (let q = 0; q < MAPW*MAPH; q++) { data[(i*MAPW*MAPH+q)*4] = map.rim[q]; data[(i*MAPW*MAPH+q)*4+1] = map.depth[q]; }
    places.push(x0, y0, 1/(MAPW*cell), 1/(MAPH*cell));
  });
  const texture = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA32F, MAPW, MAPH, 3, 0, gl.RGBA, gl.FLOAT, data);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
  const setup = q => { roomLight(q); gl.uniform1f(q.at('uAspect'), aspect); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture); gl.uniform1i(q.at('uWalls'), 4); gl.uniform4fv(q.at('uWallAt[0]'), new Float32Array(places)); };
  return { setup, clusters, free:() => gl.deleteTexture(texture) };
}
// Which of a cover's colours every crystal has, for each wall and each of its breaks. A cover with
// two colours uses them as 0 1 1 0, one with three as 0 1 2 0 (`COLOURS` in ../fullscreen-artwork.js), so the
// two long crystals that cross never have the same one.
const SLOTS = [[[0, 1, 2, 3, 0], [2, 0, 1, 3], [], [2, 3]], [[1, 0, 2], [3, 2, 1]], [[0, 2, 1], [1, 3, 0]]];
const shift = (g, z, layer) => ({ ...g, layer, centre:[g.centre[0], g.centre[1], g.centre[2]+z], gems:g.gems.map(gem => ({ ...gem, base:[gem.base[0], gem.base[1], gem.base[2]+z] })) });
const roomGems = async (aspect, other) => roomWalls(aspect, other);

Object.assign(tests, {
  // Part of the room, enlarged: x, y, width and height in window heights.
  async part(aspect, x, y, w, h, pixels=700, subs=2, lights=4, tint=[.2,.92,.9], power=.35) {
    const { setup, clusters } = await roomGems(aspect), gems = gemTexture(clusters), scene = roomScene.near ??= { code:roomScene.code.replace('void camera(vec2 uv,', 'uniform vec4 uPart; void camera(vec2 uv,').replace('d=vec3((uv.x-uAspect*.5)', 'uv=uPart.xy+uv*uPart.w; d=vec3((uv.x-uAspect*.5)') };
    const r = await trace(scene, Math.round(pixels*w/h), pixels, { subs, lights, gems, set:q => { setup(q); gl.uniform4f(q.at('uPart'), x, y, w, h); }, calmer:[.012, .9/Math.sqrt(subs*lights), 3] });
    console.log(clusters.length+' clusters', clusters.map(c => c.gems.length).join(' ')+' crystals'); return show(r, -.80, tint, power);
  },
  // The same part with other shapes and arrangements side by side, to choose from.
  async choose(aspect, x, y, w, h, pixels, columns, variants, subs=1, lights=4) {
    const scene = roomScene.near ??= { code:roomScene.code.replace('void camera(vec2 uv,', 'uniform vec4 uPart; void camera(vec2 uv,').replace('d=vec3((uv.x-uAspect*.5)', 'uv=uPart.xy+uv*uPart.w; d=vec3((uv.x-uAspect*.5)') };
    const W = Math.round(pixels*w/h), rows = Math.ceil(variants.length/columns), c = document.createElement('canvas'); c.width = W*columns; c.height = pixels*rows; const g = c.getContext('2d');
    for (let k = 0; k < variants.length; k++) {
      const { setup, clusters, free } = await roomGems(aspect, variants[k]), gems = gemTexture(clusters);
      const r = await trace(scene, W, pixels, { subs, lights, gems, rest:.2, set:q => { setup(q); gl.uniform4f(q.at('uPart'), x, y, w, h); }, calmer:[.012, .9/Math.sqrt(subs*lights), 3] });
      const image = new Image(); image.src = 'data:image/png;base64,'+show(r, -.80, [.86,.90,.94], 0); await image.decode(); const X = (k%columns)*W, Y = Math.floor(k/columns)*pixels; g.drawImage(image, X, Y);
      g.fillStyle = '#e00000'; g.font = '700 16px sans-serif'; g.fillText(String(k), X+8, Y+pixels-8); free(); gl.deleteTexture(gems.texture);
    }
    return base64(c);
  },
  async room(aspect=2.37, height=540, subs=2, lights=4, only=-1, tint=[.2,.92,.9], power=.35) {
    const { setup, clusters } = await roomGems(aspect), gems = gemTexture(clusters);
    const r = await trace(roomScene, Math.round(height*aspect), height, { subs, lights, only, gems, set:setup, calmer:[.02, .9/Math.sqrt(subs*lights), 4] });
    console.log(JSON.stringify(r.times), clusters.length+' clusters', clusters.map(c => c.gems.length).join(' ')+' crystals'); return show(r, -.80, tint, power);
  },
});

// ---- Finished layers --------------------------------------------------------------
// One texel: light (root of light/2) | for plaster the crystals' light (root of /4), for
// crystal how much of the colour the ray picked up | wear 0-.45, crystal 1 | cover.
// pack.py stacks the four as grey tiles of one picture, so none is blurred by the others.
function pack(r, { alpha, flip=true }={}) {
  const { width, height, light } = r, out = new Uint8Array(width*height*4), byte = v => Math.max(0, Math.min(255, Math.round(v*255))), full = r.count;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = ((flip ? height-1-y : y)*width+x)*4, at = (y*width+x)*4, k = light[i+3]; if (k <= 0) continue;
    const l = light[i]/k, g = light[i+1]/k, w = light[i+2]/k, gem = Math.max(0, Math.min(1, (w-1)/1.2222));
    out[at] = byte(Math.sqrt(l/2)); out[at+1] = byte(mix(Math.sqrt(g/4), l > 1e-5 ? g/l : 0, gem)); out[at+2] = byte(gem > 0 ? .45+.55*gem : w*.45); out[at+3] = byte(alpha ? alpha(i) : k/full);
  }
  for (let round = 0; round < 3; round++) {
    const grown = [];
    for (let y = 1; y < height-1; y++) for (let x = 1; x < width-1; x++) {
      const at = (y*width+x)*4; if (out[at] || out[at+1] || out[at+2] || out[at+3]) continue;
      let n = 0, a = 0, b = 0, c = 0; for (const d of [-4, 4, -width*4, width*4]) { const k = at+d; if (out[k] || out[k+1] || out[k+2] || out[k+3]) { n++; a += out[k]; b += out[k+1]; c += out[k+2]; } }
      if (n) grown.push(at, a/n, b/n, Math.max(1, c/n));
    }
    for (let i = 0; i < grown.length; i += 4) { out[grown[i]] = grown[i+1]; out[grown[i]+1] = grown[i+2]; out[grown[i]+2] = grown[i+3]; }
  }
  let text = ''; for (let i = 0; i < out.length; i += 32768) text += String.fromCharCode.apply(null, out.subarray(i, i+32768)); return btoa(text);
}
const bakes = {
  // Which layers are drawn: 0 floor, 1-3 walls, 4 end wall.
  async room(aspect, height, subs, lights, layers=[0, 1, 2, 3, 4]) {
    const { setup, clusters } = await roomGems(aspect), gems = gemTexture(clusters), width = Math.round(height*aspect/2)*2, files = {};
    for (const only of layers) { const r = await trace(roomScene, width, height, { subs, lights, only, gems, set:setup, calmer:[.02, .9/Math.sqrt(subs*lights), 4] }); files[`${only}-${width}x${height}.raw`] = pack(r); }
    return files;
  },
  // Whose light falls where: for every layer the shares of the four colours, and the crystals in full size.
  async tints(aspect, height=338, fine=1350, rounds=10, layers=[0, 1, 2, 3, 4]) {
    const { setup, clusters } = await roomGems(aspect), gems = gemTexture(clusters), width = Math.round(height*aspect/2)*2, size = [Math.round(fine*aspect/2)*2, fine], files = {};
    const text = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i+32768)); return btoa(s); };
    for (const only of layers) {
      const r = await traceTints(roomScene, width, height, size, { gems, slots:new Int32Array(clusters.flatMap(c => c.gems.map(gem => gem.slot))), set:setup, only, rounds }), out = new Uint8Array(width*height*4);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const i = ((height-1-y)*width+x)*4, at = (y*width+x)*4, all = r.shares[i]+r.shares[i+1]+r.shares[i+2]+r.shares[i+3]; if (all > 0) for (let c = 0; c < 4; c++) out[at+c] = Math.round(r.shares[i+c]/all*255); }
      files[`${only}-tint-${width}x${height}.raw`] = text(out); files[`${only}-kind-${size[0]}x${size[1]}.raw`] = text(r.kinds);
    }
    return files;
  },
  // A sheet of plaster with breaks and beams: every letter and the record take their
  // surface from it. Repeats in both directions. `size` in metres.
  async sheet(pixels, subs, lights, size=7.2) {
    const next = random(77123), pits = [], rest = 1.9;
    for (let tries = 0; tries < 9000 && pits.length < 14; tries++) {
      const r = pits.length < 4 ? .74+.14*next() : pits.length < 9 ? .44+.16*next() : .20+.12*next(), x = next()*size, y = next()*size;
      if (pits.every(p => { const dx = Math.abs(p.x-x), dy = Math.abs(p.y-y); return Math.hypot(Math.min(dx, size-dx), Math.min(dy, size-dy)) > (p.r+r)*1.12+.10; })) pits.push({ x, y, r, a:r*(1.05+.25*next()), b:r*(.72+.2*next()), turn:(next()-.5)*1.4, deep:r*.62+.05, seed:500+pits.length });
    }
    const all = pits.flatMap((p, k) => [-size, 0, size].flatMap(dx => [-size, 0, size].map(dy => ({ ...p, x:p.x+dx, y:p.y+dy, first:k, home:!dx && !dy })))).filter(p => p.x > -rest-1 && p.x < size+rest+1 && p.y > -rest-1 && p.y < size+rest+1);
    const map = digPits({ width:size+2*rest, height:size+2*rest, x0:-rest, y0:-rest, cell:.0115, pits:all }), texture = pitTexture(map), clusters = [];
    all.forEach((p, k) => {
      if (!p.home || (p.r < .34 && p.first%3 === 0)) return;
      const g = layShards(map, k, next, p.r > .6 ? { big:3, small:2, chunks:1, thick:1.12 } : p.r > .34 ? { big:2, small:1, chunks:1, thick:1.2 } : { big:1, small:1, chunks:0, thick:1.3 }); if (!g) return;
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) { const x = g.centre[0]+dx, y = g.centre[1]+dy; if (x < -1.3 || x > size+1.3 || y < -1.3 || y > size+1.3) continue; clusters.push({ ...g, power:.11, centre:[x, y, g.centre[2]], gems:g.gems.map(q => ({ ...q, base:[q.base[0]+dx, q.base[1]+dy, q.base[2]] })) }); }
    });
    const setup = q => { gl.uniform4f(q.at('uLamp'), -.34, .78, -.60, .16); gl.uniform3f(q.at('uSky'), 1.02, .66, 0); gl.uniform1f(q.at('uStep'), .75); gl.uniform1f(q.at('uSpan'), size); gl.uniform4f(q.at('uMapAt'), -rest, -rest, 1/(size+2*rest), 1/(size+2*rest)); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, texture); gl.uniform1i(q.at('uPits'), 4); };
    const r = await trace(sheetScene, pixels, pixels, { subs, lights, set:setup, gems:gemTexture(clusters), calmer:[.012, .8/Math.sqrt(subs*lights), 3] });
    return { 'sheet.raw':pack(r, { alpha:i => 1-Math.max(0, Math.min(1, r.place[i+2]/.62)) }), 'sheet.png':show(r, 1.35, [.95, .22, .16], .5) };
  },
};
const sheetScene = { code:`
const float uEps=.0014, uFar=8.;
uniform sampler2D uPits; uniform vec4 uMapAt; uniform float uSpan;
// Whole turns per sheet keep it seamless.
float crumbs(vec3 p, bool fine){
  vec2 q=p.xy/uSpan; float z=p.z/uSpan;
  vec4 a=rock(vec3(4.*q.x+3.*q.y,-3.*q.x+4.*q.y,5.*z+.13)), b=rock(vec3(3.*q.x+q.y,-3.*q.x+9.*q.y,7.*z+.37)), c=rock(vec3(12.*q.x+9.*q.y,-9.*q.x+12.*q.y,15.*z+.71));
  float v=(a.x-.45)*.100+(b.x-.45)*.080+(b.z-.5)*.048+(c.x-.45)*.040+a.w*.09;
  if(fine){ vec4 d=rock(vec3(32.*q.x+24.*q.y,-24.*q.x+32.*q.y,40.*z+.29)); v+=(c.y-.5)*.020+(d.x-.45)*.013+(d.z-.5)*.008+(d.y-.5)*.005; }
  return v;
}
float map(vec3 p, bool fine){
  if(p.z<-.42) return -p.z-.36;
  float depth=p.z; vec2 at=p.xy-vec2(-.06,.40)*max(depth,0.), m=textureLod(uPits,(at-uMapAt.xy)*uMapAt.zw,0.).xy;
  if(m.x<-.30) return -depth*.58;
  float air=min(m.x*.85+.012,(m.y-depth)*.80)-crumbs(p,fine)*mix(.30,.92,smoothstep(0.,.22,m.y));
  return max(-depth,air)*.58;
}
vec3 surface(vec3 p, vec3 n){ float worn=smoothstep(.006,.035,p.z); return vec3(mix(.84,.78,worn),worn,0.); }
int gemLayer(vec3 p){ return 0; }
void camera(vec2 uv, out vec3 o, out vec3 d, out vec2 range){ o=vec3(uv.x*uSpan,(1.-uv.y)*uSpan,-1.6); d=vec3(0.,0.,1.); range=vec2(.4,3.4); }
float lampRay(vec3 p, vec3 l){ return 2.4; }
float sky(vec3 p, vec3 d){ return uSky.y*mix(.42,1.05,smoothstep(-.6,.8,d.y))*smoothstep(.10,-.50,d.z); }
` };
