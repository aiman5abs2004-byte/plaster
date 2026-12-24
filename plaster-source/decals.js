// ---- Pieces for the app's own pages ---------------------------------------------------
// The wall behind every page is one flat colour. Its breaks, the cast words and the
// concrete bar are pictures laid over it, and each one ends in exactly that colour.
'use strict';
const WHITE_GAIN = -1.22;
// Final colours. `cover(i, x, y)` gives the opacity; `tint` colours the crystals a little.
function finished(r, { gain=WHITE_GAIN, cover=null, warm=[1, .9965, .985], stone=[.955, .975, 1], milk=.22, seed=9 }={}) {
  const { width, height, light } = r, out = new Uint8Array(width*height*4), next = random(seed);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = ((height-1-y)*width+x)*4, at = (y*width+x)*4, k = Math.max(1e-6, light[i+3]), l = light[i]/k, g = light[i+1]/k, w = light[i+2]/k, gem = Math.max(0, Math.min(1, (w-1)/1.2222));
    const grain = (next()+next()-1)*.5;   // hides the steps between two greys
    for (let c = 0; c < 3; c++) {
      // Selenite is milky: never as dark as the hollow behind it.
      const body = ((l-g)+g*stone[c]*1.34)*(1-milk)+milk*stone[c], v = l*(1-gem)+body*gem;
      out[at+c] = Math.max(0, Math.min(255, Math.round(Math.pow(tone(v, gain), 1/2.2)*(warm[c]*(1-gem)+gem)*255+grain*.9)));
    }
    out[at+3] = Math.max(0, Math.min(255, Math.round((cover ? cover(i, x, y) : 1)*255)));
  }
  let text = ''; for (let i = 0; i < out.length; i += 32768) text += String.fromCharCode.apply(null, out.subarray(i, i+32768)); return btoa(text);
}
// What every point is made of, for dark.py: how much of it is letter or crystal (red), and how much of
// its plaster is broken (green).
function parts({ width, height, light }, letters=false) {
  const out = new Uint8Array(width*height*4).fill(255), part = v => Math.round(Math.max(0, Math.min(1, v))*255); let text = '';
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const i = ((height-1-y)*width+x)*4, at = (y*width+x)*4, w = light[i+2]/Math.max(1e-6, light[i+3]); out[at] = part(letters ? w : (w-1)/1.2222); out[at+1] = letters ? 0 : part(w); out[at+2] = 0; }
  for (let i = 0; i < out.length; i += 32768) text += String.fromCharCode.apply(null, out.subarray(i, i+32768)); return btoa(text);
}
const between = (a, b, v) => { const t = Math.max(0, Math.min(1, (v-a)/(b-a))); return t*t*(3-2*t); };
const wallLight = q => { gl.uniform4f(q.at('uLamp'), -.30, .74, -.60, .22); gl.uniform3f(q.at('uSky'), .62, .72, 0); gl.uniform1f(q.at('uStep'), .75); };
// Words standing out of the wall. The outline comes from the real typeface as a distance map, or from a
// drawing: `shape` is a path in a field of `field` points, as high as the letters.
function wordMap(text, { font, caps, spacing=0, margin, scale=4, smooth=3, shape='', field=18, across=field }) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently:true }); g.font = `100px ${font}`;
  const m = g.measureText('H'), size = caps*scale/(m.actualBoundingBoxAscent/100); g.font = `${size}px ${font}`; g.letterSpacing = spacing*caps*scale+'px';
  const box = g.measureText(text), wide = shape ? Math.round(caps*across/field) : Math.ceil((box.actualBoundingBoxLeft+box.actualBoundingBoxRight)/scale), W = (wide+margin*2)*scale, H = Math.round((caps+margin*2)*scale); c.width = W; c.height = H;
  g.font = `${size}px ${font}`; g.letterSpacing = spacing*caps*scale+'px';
  if (shape) { g.setTransform(caps*scale/field, 0, 0, caps*scale/field, margin*scale, margin*scale); g.fill(new Path2D(shape)); g.resetTransform(); }
  else g.fillText(text, margin*scale+box.actualBoundingBoxLeft, H-margin*scale);
  const a = g.getImageData(0, 0, W, H).data, inside = new Float64Array(W*H), outside = new Float64Array(W*H), data = new Float32Array(W*H*4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = a[(y*W+x)*4+3]/255, i = (H-1-y)*W+x; inside[i] = v > .5 ? 1e9 : v > 0 ? Math.max(0, v-.5)**2 : 0; outside[i] = v > .5 ? v < 1 ? Math.max(0, .5-v)**2 : 0 : 1e9; if (v > 0 && v < 1) { inside[i] = Math.max(0, v-.5)**2; outside[i] = Math.max(0, .5-v)**2; } }
  spread(inside, W, H); spread(outside, W, H);
  // In picture points, below zero inside a letter. The steps of the pixels are smoothed away, or slanted sides get dark specks.
  let line = new Float64Array(W*H), next = new Float64Array(W*H);
  for (let i = 0; i < W*H; i++) line[i] = (Math.sqrt(outside[i])-Math.sqrt(inside[i]))/scale;
  for (let round = 0; round < smooth; round++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) next[y*W+x] = line[y*W+x]*.5+.25*(line[Math.max(0, y-dy)*W+Math.max(0, x-dx)]+line[Math.min(H-1, y+dy)*W+Math.min(W-1, x+dx)]);
    [line, next] = [next, line];
  }
  for (let i = 0; i < W*H; i++) data[i*4] = line[i];
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, data);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return { texture:t, line, W, H, width:wide+margin*2, height:caps+margin*2, read:(x, y) => data[(Math.min(H-1, Math.floor((caps+margin*2-y)*scale))*W+Math.min(W-1, Math.floor(x*scale)))*4] };
}
// One point of the picture is one unit here. The wall is at z=0, the words reach towards the eye.
const wordScene = { code:`
const float uEps=.012, uFar=400.;
uniform sampler2D uWord; uniform vec4 uWordAt; uniform vec4 uCast; // width, height | how far the letters stand out, edge, what they are made of, wear
uniform float uAspect;
float map(vec3 p, bool fine){
  float wall=-p.z; vec2 at=p.xy/uWordAt.xy;
  float s=textureLod(uWord,at,0.).x; vec2 out_=max(vec2(0.),max(-p.xy,p.xy-uWordAt.xy)); s+=length(out_);
  if(fine&&uCast.w>0.){ vec4 a=rock(p*.021+.3), b=rock(p*.083+.7); s+=((a.x-.45)*.9+(b.x-.45)*.5)*uCast.w; }
  float r=uCast.y; vec2 q=vec2(s+r,-p.z-uCast.x+r);
  float letter=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
  return min(wall,letter)*.9;
}
vec3 surface(vec3 p, vec3 n){ float s=textureLod(uWord,p.xy/uWordAt.xy,0.).x; float own=step(p.z,-.05)*step(s,.4); return vec3(mix(.86,uCast.z,own),own,0.); }
int gemLayer(vec3 p){ return 0; }
void camera(vec2 uv, out vec3 o, out vec3 d, out vec2 range){ vec3 to=vec3(uv.x*uWordAt.y,(1.-uv.y)*uWordAt.y,0.); o=to+vec3(uWordAt.z,uWordAt.w,-300.); d=normalize(to-o); float l=length(to-o); range=vec2(l*.75,l*1.05); }
float lampRay(vec3 p, vec3 l){ return 120.; }
float sky(vec3 p, vec3 d){ return uSky.y*mix(.42,1.08,smoothstep(-.6,.8,d.y))*smoothstep(.10,-.50,d.z); }
` };
// Smooth cast concrete with the joints of its formwork, seen straight on.
const slabScene = { code:`
const float uEps=.03, uFar=300.;
uniform float uAspect, uCloud; uniform vec4 uSlab; // width, height in points | distance of the joints
float map(vec3 p, bool fine){
  float d=-p.z; vec2 q=p.xy; float seam=abs(fract(q.x/uSlab.z+.5)-.5)*uSlab.z; d+=1.5*(1.-smoothstep(.35,1.25,seam));
  if(fine){ vec3 v=TILT*vec3(q,3.); vec4 a=rock(v*.0031+.2), b=rock(v.zxy*.0113+.4), c=rock(v.yzx*.053+.8); d+=(a.x-.45)*1.1+(b.x-.45)*.42+(c.x-.45)*.10; d+=1.6*smoothstep(.80,.90,rock(v*.017+.6).x)*smoothstep(.42,.70,rock(v*.0023+.1).x); }
  return d*.8;
}
vec3 surface(vec3 p, vec3 n){ vec3 v=TILT*vec3(p.xy,3.); vec4 a=rock(v.yxz*.0019+.5), b=rock(v*.0087+.9); return vec3(clamp(uCloud*(1.+(a.x-.45)*.38+(b.x-.45)*.30),.01,.9),0.,0.); }
int gemLayer(vec3 p){ return 0; }
void camera(vec2 uv, out vec3 o, out vec3 d, out vec2 range){ vec3 to=vec3(uv.x*uSlab.y,(1.-uv.y)*uSlab.y,0.); o=to+vec3(0.,0.,-100.); d=vec3(0.,0.,1.); range=vec2(80.,115.); }
float lampRay(vec3 p, vec3 l){ return 60.; }
float sky(vec3 p, vec3 d){ return uSky.y*mix(.42,1.08,smoothstep(-.6,.8,d.y))*smoothstep(.10,-.50,d.z); }
` };
const decals = {
  async words(list, shared={}) { const files = {}; for (const [text, more] of list) Object.assign(files, await decals.word(text, { ...shared, ...more })); return files; },
  // Several walls at once, to choose from.
  async walls(shared, list) { const files = {}; for (let i = 0; i < list.length; i++) for (const [n, d] of Object.entries(await decals.wall({ ...shared, ...list[i] }))) files[`-${i}${n}`] = d; return files; },
  // Breaks in the wall, in points of the page: { x, y (from the top), a, b, … }. `scale` pixels per point.
  async wall({ width, height, scale=1, points=118, subs=2, lights=4, pits, seed=5, gain=WHITE_GAIN, fade=[-.62, -.20], flat=false }) {
    const w = width/points, h = height/points, up = 1.6, map = digPits({ width:w, height:h+up, cell:.0135, pits:pits.map(p => ({ ...p, x:p.x/points, y:h-p.y/points, a:p.a/points, b:p.b/points })) });
    const clusters = pits.map((p, k) => p.set && nest(map, k, random(p.set.seed ?? 4711+seed+k), p.set)).filter(Boolean), texture = pitTexture(map), W = Math.round(width*scale), H = Math.round(height*scale);
    const setup = q => { wallLight(q); gl.uniform1f(q.at('uAspect'), W/H); gl.uniform4f(q.at('uWall'), w, h, 0, h+up); gl.uniform4f(q.at('uEyeAt'), w*.5, h*.62, -13, 0); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, texture); gl.uniform1i(q.at('uPits'), 4); };
    const scene = wallScene.tall ??= { code:wallScene.code.replace('at/uWall.xy,0.', 'at/uWall.xw,0.') };
    const r = await trace(scene, W, H, { subs, lights, gems:gemTexture(clusters), set:setup, calmer:[.012, .8/Math.sqrt(subs*lights), 3] });
    const cover = (i, x, y) => flat ? 1 : between(fade[0], fade[1], map.read(map.rim, (x+.5)/W*w, h-(y+.5)/H*h));
    let sum = 0, n = 0; for (let y = H-40; y < H-8; y++) for (let x = 8; x < 60; x++) { const i = ((H-1-y)*W+x)*4; sum += r.light[i]/r.light[i+3]; n++; }
    console.log(JSON.stringify(r.times), clusters.map(c => c.gems.length).join(' ')+' crystals, flat wall '+(sum/n).toFixed(4)+' = '+Math.round(Math.pow(tone(sum/n, gain), 1/2.2)*255)); gl.deleteTexture(texture);
    return { [`-${W}x${H}.rgba`]:finished(r, { gain, cover }), [`-part-${W}x${H}.rgba`]:parts(r) };
  },
  async word(text, { font='"Franklin Gothic Heavy"', caps=26, spacing=.02, margin=22, stand=7, edge=.35, made=.90, wear=0, scale=2, subs=4, lights=6, look=[-26, 30], gain=WHITE_GAIN, name='', smooth=3, fine=4, shape='', field=18, across=field }={}) {
    const map = wordMap(text, { font, caps, spacing, margin, smooth, scale:fine, shape, field, across }), W = Math.round(map.width*scale), H = Math.round(map.height*scale);
    const setup = q => { wallLight(q); gl.uniform1f(q.at('uAspect'), W/H); gl.uniform4f(q.at('uWordAt'), map.width, map.height, look[0], look[1]); gl.uniform4f(q.at('uCast'), stand, edge, made, wear); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, map.texture); gl.uniform1i(q.at('uWord'), 4); };
    const r = await trace(wordScene, W, H, { subs, lights, set:setup, calmer:[.5, .8/Math.sqrt(subs*lights), 2] }), rim = margin*.62;
    const cover = (i, x, y) => { const px = (x+.5)/scale, py = (y+.5)/scale, side = Math.min(px, py, map.width-px, map.height-py); return between(0, rim, side)*(1-between(margin*.58, margin*.96, map.read(px, py))); };
    gl.deleteTexture(map.texture); const file = name || text.toLowerCase().replace(/\W+/g, '-');
    return { [`${file}-part-${W}x${H}.rgba`]:parts(r, true), [`${file}-${W}x${H}.rgba`]:finished(r, { gain, cover, warm:made < .3 ? [1, 1, 1.0] : undefined }) };
  },
  async slab({ width=2560, height=72, joint=480, scale=1, cloud=.046, subs=3, lights=5, gain=-1.0 }={}) {
    const W = width*scale, H = height*scale, setup = q => { wallLight(q); gl.uniform1f(q.at('uAspect'), W/H); gl.uniform1f(q.at('uCloud'), cloud); gl.uniform4f(q.at('uSlab'), width, height, joint, 0); };
    const r = await trace(slabScene, W, H, { subs, lights, set:setup, calmer:[1., .5/Math.sqrt(subs*lights), 2] }); return { [`-${W}x${H}.rgba`]:finished(r, { gain, warm:[1, 1, 1.01] }) };
  },
};
