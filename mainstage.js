'use strict';
// The stages of the DJ set: the player's room as a festival stage.
//
// A whole stage, cast in one piece of plaster, and on its screens the album cover. Each was modelled and rendered
// ahead of time, one grey picture for every group of its lamps (plaster/dj-*.jpg, made in plaster-source/stage).
// Here the lamps are switched on in the colours of the cover. The beams, the haze, the mirror in the floor and the
// people before the stage are made live. What differs from stage to stage stands in PLANS.
//
// Lengths in the picture are metres as a photograph from the middle would show them at the front of the
// screen wall: x from the middle axis, y above the ground. On the window everything is in window heights.
(() => {
const rows = (x, z, ...ys) => ys.map(y => [x, y, z]), along = (y, z, ...xs) => xs.map(x => [x, y, z]);
const hung = (kind, ...groups) => groups.flat().map(at => ({ at, kind }));
const PLANS = {
// Lengths in metres. The picture: how high and wide it is at the front of the stage, `focal` of the lens, the `eye` above the
// ground, the `least` height a window shows and the width (`span`) that should fit in; how high the stage's own ground is
// and how far away from the eye the crowd ends. Then where the cover lies on the screens (the first one, unless a point lies
// `when` another one says), and, where there are several, the place of the one large soft cover that all other light has its
// colours from (`spread`); the haze behind the stage (width, middle, height), and the moving lamps: from the middle,
// above the ground, in front of the wall. Where a group has many, each is a little weaker (`soft`). The `lasers` stand beside
// the desk, and cold smoke comes out of the floor before the stage (`jets`). `skyline` is how high the stage reaches, from the
// left end of the picture to the right one: above it the sky is open for the fireworks (plaster-source/stage/skyline.py).
'dj-2026':{ high:72, wide:146.963, focal:130, eye:9, least:62, span:127, ground:.9, front:108, cover:[{ left:-11.6, low:18.4, size:23.1 }], halo:[52, 17, 27], soft:{ wall:0.69, wing:0.71 }, lasers:[[-14.5, 11, 1], [14.5, 11, 1]], jets:along(2.6, 4, -33, -23, -14.5, -7, 7, 14.5, 23, 33),
  skyline:[1.2, 1.2, 15.2, 12.9, 14.6, 15.2, 20.1, 22.2, 22.2, 22.7, 21.7, 20.5, 26.6, 27.2, 27.9, 33.6, 33.9, 35.3, 35.9, 34.9, 38.9, 38.6, 39.9, 42.1, 42.7, 41.8, 39.6, 39.6, 37.1, 37.2, 38.6, 35.7, 37.2, 35.5, 34, 27.9, 22.1, 22.2, 22.1, 23.4, 23.9, 23.8, 25.5, 24.1, 13.9, 11.7, 11.2, 11.2, 11.2], lamps:[
    ...hung('wall', rows(-16.5, -13.2, 32.85, 30.49, 29.25, 28.02, 26.17), rows(-15.63, -13.2, 29.77, 27.25, 25.24), rows(-10.23, -13.2, 36.45, 34.91, 33.37), rows(-5.55, -13.2, 36.45, 35.11, 33.88, 32.65, 31.41, 30.18, 28.95, 27.71, 26.48), rows(4.21, -13.2, 38.92, 37.63, 36.3), rows(16.14, -13.2, 31.67, 30.49, 29.25), rows(15.32, -13.2, 34.6, 32.85, 30.69, 28.74), rows(20.97, -13.2, 32.95, 31.72, 30.38), rows(23.3, -12.9, 34.74, 33.25, 31.76), rows(-9.54, -6.8, 17.02, 15.07, 13.21), rows(23.08, -5.4, 15.68, 14.37, 13.16), [[3.36, 30.78, -11.9], [4.63, 29.76, -11.9], [5.34, 28.95, -11.9]]),
    ...hung('wing', rows(-22.22, -9, 23.23, 21.99, 20.75), rows(-41.9, -7.9, 19.36, 18.18, 16.99, 15.61), rows(41.96, -7.8, 19.45, 18.27, 17.09, 15.9), rows(42.95, -7.8, 19.55, 18.27, 16.99)),
    ...hung('sharp', along(19.05, -8, -9.75, -8.86, -7.98, -7.09), along(19.05, -8, 6.6, 7.53, 8.47, 9.4), rows(-30.23, -6.57, 17.4, 16.03, 14.67, 13.3), rows(29.92, -7.77, 17.48, 16.1, 14.72, 13.34)),
    ...hung('edge', along(2.81, 2.3, -27.57, -26.66, -25.8, -19.47, -18.52, -17.61, -11.23, -10.37, -9.51, 9.23, 10.1, 10.96, 17.34, 18.2, 19.06, 25.49, 26.35, 27.25)),
  ] },
'dj-2018':{ high:60, wide:122.47, focal:130, eye:6.25, least:50, span:106.7, ground:0, front:112.4, halo:[50, 13, 22], spread:{ left:-12.5, low:2, size:25 }, lasers:[[-9.13, 9.09, -6.12], [9.13, 9.03, -6.12]], jets:along(1.1, 4, -27, -19.4, -11.8, -5.6, 5.6, 11.8, 19.4, 27),
  skyline:[0.3, 10.5, 14.1, 15.7, 15, 14.9, 16.1, 16.9, 16.5, 16.8, 19.5, 19.2, 19.8, 20.1, 19.4, 21.4, 22.8, 23.9, 24.1, 25.5, 27.7, 25.6, 23.9, 22.8, 22.5, 20.2, 20.4, 20.8, 20.7, 19.9, 18.5, 16.2, 14.3, 14.9, 14.3, 20.8, 21.5, 12.2, 13.2, 12.5, 1],
  cover:[{ left:4.9, low:9.4, size:10 }, { left:-15.5, low:9.8, size:12.9, when:'x<0.' }, { left:-27.705, low:1.355, size:3.85, when:'x<-20.&&y<6.5' }, { left:23.705, low:1.355, size:3.85, when:'x>20.&&y<6.5' }], lamps:[
    ...hung('wall', along(17, -9.3, -29.6, -28.7, -27.8), along(18.1, -9, -22.9, -22, -21.1), along(18.9, -9.4, -15.6, -14.75, -13.9), along(20.3, -9.5, -12.4, -11), along(21.5, -9.3, -9.4, -8.5, -7.6), along(20.9, -9.6, -4.6, -3.3), along(21.4, -9.4, 5.1, 6, 6.85), along(20.3, -9, 9.4, 10.3, 11.2), along(18.7, -9.4, 5.5, 6.4, 7.2), along(18.6, -9.5, 11.9, 13.4), along(17.6, -9.4, 16.4, 17.3, 18.1), along(18.2, -9, 21.2, 22.1, 23), along(17.9, -9.9, 26.2, 27.6)),
    ...hung('wing', along(17.06, -9.84, -27.09), along(18.98, -9.88, -13.22), along(20.33, -9.39, -11.68), along(20.89, -9.45, -3.96), along(21.44, -9.87, 4.43), along(20.35, -9.5, 8.7), along(18.73, -9.88, 4.82, 7.9), along(18.57, -9.33, 12.68), along(18.24, -9.51, 20.52), along(4.57, 2.25, -2.23, 2.23), along(11.05, -4.55, -18.54, -14.79), along(11.05, -3.15, -16.66), along(12.11, -4.55, 14.74, 18.49), along(12.11, -3.15, 16.61), along(14.8, -3.5, 43.1, 44.7, 46.3)),
    ...hung('sharp', along(17.06, -9.84, -30.32), along(18.14, -9.52, -23.56, -20.46), along(18.98, -9.88, -16.29), along(21.59, -9.84, -10.11, -6.88), along(21.44, -9.87, 7.54), along(20.35, -9.5, 11.86), along(17.68, -9.89, 15.77, 18.82), along(18.24, -9.51, 23.65), along(17.9, -9.74, 26.89)),
    ...hung('edge', along(.75, 3.1, -33.4, -31.9, -18.6), along(1.3, 3.1, -12.6, -10.6, -8.7, -6.2, 6.2, 8.7, 10.6, 12.6), along(.75, 3.1, 18.6, 31.8, 33.2)),
  ] },
};

// ---- Where the words stand -------------------------------------------------------
// Two walls of letters run through the middle of the people, from beside the viewer inwards to the stage: large and near
// at the edges of the window, half as large where they end. They have their own lengths (gallery-lyrics.js), in which the
// eye is EYES high; `unit` is how many metres of the crowd one of them is, and `reach` how far away the distance 1 is.
// The letters begin where the heads end, so their feet are hidden by those who stand before them.
const showing = (plan, aspect) => Math.max(plan.least, Math.min(plan.high, plan.span/aspect));
// The eye is well above the ground, and people of their true size would be a carpet of dots from there. Those in front are
// larger, as if seen from a few metres above, and those at the stage have the size the stage was built for.
const sizeAt = (plan, far, from) => { const big = plan.eye/4.5; return big+(1.04-big)*Math.max(0, Math.min(1, (far-from)/(plan.front-from))); };
const groundOf = (name, aspect, { LENS, EYE:EYES }) => {
  const plan = PLANS[name], unit = plan.eye/EYES, reach = unit*plan.focal/showing(plan, aspect)/LENS, from = 4.6*reach, last = .94*plan.front/reach;
  const heads = z => 1.80*sizeAt(plan, z*reach, from)/unit+.30, ground = { unit, reach, from, inner:0, outer:0, near:[0, 0], walls:[] };
  const outer = aspect*.405, inner = Math.max(.20, Math.min(.40, aspect*.168)), z0 = 5.5, z1 = Math.min(last, z0*Math.max(1.25, Math.min(1.9, 1.30+(aspect-1.333)*.50)));
  if (outer-inner < .30) {
    // A window that is higher than wide has no room beside the stage: there it is one wall across.
    const z = 6.6, width = Math.min((aspect-.16)/LENS*z, 1.5/LENS*z);
    return Object.assign(ground, { inner:0, outer:width*LENS/z/2, near:[1/(z*reach), 0], walls:width > 1.2 ? [{ side:0, width, height:1.5, base:heads(z), origin:[-width/2, 0, z], along:[1, 0, 0], normal:[0, 0, -1] }] : [] });
  }
  const far = [outer/LENS*z0, z0, heads(z0)], near = [inner/LENS*z1, z1, heads(z1)], width = Math.hypot(near[0]-far[0], near[1]-far[1]);
  ground.walls = [-1, 1].map(side => {
    const [a, b] = side < 0 ? [[-far[0], far[1], far[2]], [-near[0], near[1], near[2]]] : [near, far], along = [(b[0]-a[0])/width, (b[2]-a[2])/width, (b[1]-a[1])/width];
    return { side, width, height:2.4, alike:1.45, gap:.20, deep:1.2, base:a[2], origin:[a[0], 0, a[1]], along, normal:[along[2], 0, -along[0]] };
  });
  // Seen from the eye, one over the distance of a wall changes evenly from its one end to the other.
  const rise = (1/z0-1/z1)/(outer-inner);
  return Object.assign(ground, { inner, outer, near:[(1/z1-rise*inner)/reach, rise/reach] });
};

// ---- The crowd -----------------------------------------------------------------
// Everybody is a small picture on one sheet (plaster/dj-crowd.jpg, sculpted and rendered like the stages). The list
// of people is written once; how they jump, sway and lower their hands is worked out by the graphics card alone. Those
// in front are drawn first, so that whoever is hidden behind them costs next to nothing.
const CAST = { across:8, rows:5, dancing:24, reach:20/256, high:[1.75, 2.42], riders:[22, 23], phones:[7, 17],
  // for each picture: its left edge, lowest point and height in metres; the part that is not empty, from, to, and its top
  show:[
    [-.6,.75,1.6,-.397,.322,2.247], [-.6,.75,1.6,-.269,.344,2.084], [-.6,.75,1.6,-.406,.388,2.138], [-.675,.73,1.8,-.566,.499,2.08],
    [-.6,.75,1.6,-.409,.328,2.253], [-.6,.75,1.6,-.494,.516,2.056], [-.6,.75,1.6,-.35,.303,2.041], [-.6,.75,1.6,-.328,.366,2.169],
    [-.6,.75,1.6,-.359,.356,2.006], [-.6,.75,1.6,-.35,.316,2.231], [-.6,.75,1.6,-.319,.35,2.144], [-.6,.75,1.6,-.347,.478,2.128],
    [-.6,.75,1.6,-.328,.381,2.222], [-.6,.75,1.6,-.6,.316,2.25], [-.6,.75,1.6,-.478,.281,2.153], [-.675,.73,1.8,-.496,.323,2.08],
    [-.6,.75,1.6,-.412,.434,2.128], [-.6,.75,1.6,-.325,.275,2.106], [-.675,.73,1.8,-.643,.337,2.252], [-.6,.75,1.6,-.272,.334,2.144],
    [-.6,.75,1.6,-.312,.322,2.209], [-.735,.73,1.8,-.552,.464,2.164], [-.8,.86,2.12,-.589,.376,2.752], [-.8,.86,2.12,-.378,.376,2.752],
    [-.6,.75,1.6,-.303,.291,1.819], [-.6,.75,1.6,-.384,.366,1.762], [-.6,.75,1.6,-.362,.353,1.841], [-.6,.75,1.6,-.397,.381,1.809],
    [-.6,.75,1.6,-.306,.322,1.853], [-.6,.75,1.6,-.425,.25,1.759], [-.6,.75,1.6,-.287,.306,1.819], [-.6,.75,1.6,-.341,.353,1.816],
    [-.6,.75,1.6,-.306,.291,1.762], [-.6,.75,1.6,-.262,.381,1.766], [-.6,.75,1.6,-.441,.316,1.822], [-.6,.75,1.6,-.306,.322,1.8],
    [-.6,.75,1.6,-.275,.4,1.753], [-.6,.75,1.6,-.3,.269,1.809], [-.81,.74,1.72,-.545,.48,1.828], [-.6,.75,1.6,-.362,.372,1.912] ] };
const chance = seed => () => { seed = seed+0x6D2B79F5|0; let t = Math.imul(seed^seed>>>15, 1|seed); t = t+Math.imul(t^t>>>7, 61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };

// ---- What every stage needs -----------------------------------------------------
const SEEN = `
uniform sampler2D uCover, uLast; uniform vec4 uArt;      // how far the new one has come, whether there is one, points of both
vec3 seen(vec2 k, float level, float part) {
  vec2 m=abs(mod(k+1.,2.)-1.); vec3 a=textureLod(uCover,m,level+log2(uArt.z/512.)).rgb; if (part<1.) a=mix(textureLod(uLast,m,level+log2(uArt.w/512.)).rgb,a,part); return pow(a,vec3(2.2));
}`;
// Drawn only where nobody stands.
const behindOf = gl => (output, paint) => {
  gl.bindFramebuffer(gl.FRAMEBUFFER, output.framebuffer);
  gl.viewport(0, 0, output.width, output.height);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.depthMask(false);
  gl.depthRange(1, 1);
  paint();
  gl.depthRange(0, 1);
  gl.depthMask(true);
  gl.depthFunc(gl.LESS);
};
// The pictures of a stage come as sheets of four grey tiles. `add` makes the sheet number `i` a layer of `next.texture`, and
// `cutOut` a picture of its own.
function createSheets(gl, { program, bind, clampTexture, screenVertex, fullScreen }, LAYERS) {
const tiles = program(screenVertex, `
uniform sampler2D uTiles; uniform int uHeight; out vec4 color;
void main() { ivec2 at=ivec2(gl_FragCoord.xy), down=ivec2(0,uHeight); color=vec4(texelFetch(uTiles,at,0).r,texelFetch(uTiles,at+down,0).r,texelFetch(uTiles,at+down*2,0).r,texelFetch(uTiles,at+down*3,0).r); }`);
// Four grey tiles become the four parts of one picture.
function unpack(image, attach) {
  const { width } = image, height = image.height/4, sheet = gl.createTexture(), frame = gl.createFramebuffer();
  bind(0, sheet);
  for (const [name, value] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE]]) gl.pixelStorei(name, value);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image);
  for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  attach();
  tiles.use();
  gl.uniform1i(tiles.at('uTiles'), 0);
  gl.uniform1i(tiles.at('uHeight'), height);
  fullScreen({ framebuffer:frame, width, height });
  gl.deleteFramebuffer(frame);
  gl.deleteTexture(sheet);
}
function add(next, image, i) {
  const { width } = image, height = image.height/4;
  if (!i) {
    Object.assign(next, { width, height, texture:gl.createTexture() });
    bind(0, next.texture, gl.TEXTURE_2D_ARRAY);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1+Math.floor(Math.log2(Math.max(width, height))), gl.RGBA8, width, height, LAYERS);
  }
  unpack(image, () => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, next.texture, 0, i));
}
function cutOut(image) {
  const texture = gl.createTexture(), sizes = 4;      // smaller ones would mix neighbours
  bind(0, texture);
  gl.texStorage2D(gl.TEXTURE_2D, sizes, gl.RGBA8, image.width, image.height/4);
  unpack(image, () => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0));
  bind(0, texture);
  gl.generateMipmap(gl.TEXTURE_2D);
  clampTexture(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR);
  return texture;
}
return { add, cutOut };
}
// The cover. Two pictures, so that the next one fades in over the last one.
function createArt(gl, { bind, clampTexture, wake }) {
const FADE = .9, SIZE = 1024, art = { image:null, now:null, last:null, part:1, there:0, wanted:0 };
function blank() {
  const texture = gl.createTexture();
  bind(0, texture);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([150, 156, 164, 255]));
  clampTexture();
  return { texture, size:1 };
}
function setCover(image) {
  if (!image) return;
  const surface = document.createElement('canvas'), wide = image.naturalWidth || image.width, high = image.naturalHeight || image.height, side = Math.min(wide, high);
  if (!side) return;
  surface.width = surface.height = Math.min(SIZE, Math.max(64, 2**Math.round(Math.log2(side))));
  const context = surface.getContext('2d');
  context.imageSmoothingQuality = 'high';
  try { context.drawImage(image, (wide-side)/2, (high-side)/2, side, side, 0, 0, surface.width, surface.width); } catch { return; }
  const next = { texture:gl.createTexture(), size:surface.width };
  bind(0, next.texture);
  for (const [name, value] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false]]) gl.pixelStorei(name, value);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, surface);
  gl.generateMipmap(gl.TEXTURE_2D);
  clampTexture(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR);
  if (art.last) gl.deleteTexture(art.last.texture);
  Object.assign(art, { image, last:art.now ?? blank(), now:next, part:0, wanted:1 });
  wake();
}
// The next one comes in, or all of it goes when there is none.
function step(dt) {
  if (art.part < 1) { art.part = Math.min(1, art.part+dt/FADE); wake(); }
  if (art.there !== art.wanted) { art.there += Math.sign(art.wanted-art.there)*Math.min(Math.abs(art.wanted-art.there), dt/.9); wake(); }
}
function free() { for (const one of [art.now, art.last]) if (one) gl.deleteTexture(one.texture); Object.assign(art, { image:null, now:null, last:null, part:1, there:0 }); }
return { art, blank, setCover, step, free, empty(on) { art.wanted = on || !art.now ? 0 : 1; wake(); } };
}

function createCrowd(gl, kit, plan, { HIGH, FOCAL, TOP, zoomOf, seenCode }) {
  const { program, bind, clampTexture, HORIZON } = kit, EYE = plan.eye, COUNT = CAST.show.length, ROWS = 6;
  const MOVE = `
layout(location=0) in vec4 aPlace; layout(location=1) in vec4 aKind;      // across, distance, size, own number | dancing, waiting, how high they jump, which way round
uniform vec4 uShow[${COUNT}]; uniform vec2 uBox[${COUNT}]; uniform float uAspect, uZoom, uBeat, uRate, uPlay, uMove, uTime, uReach, uJump, uSoft, uWave; uniform vec2 uHead; uniform vec3 uLeft, uRight;
out vec2 vAt; out vec3 vLeft, vRight, vBack; out vec4 vMore; flat out vec4 vOwn;${seenCode}
void main() {
  float own=aPlace.w, far=aPlace.y, size=aPlace.z, three=fract(own*19.7);
  // Music starts and stops: everybody follows in their own time, and the picture changes while the hands are down.
  float part=smoothstep(three*.62,three*.62+.38,uPlay); bool dancing=part>.5; int k=int(dancing?aKind.x:aKind.y); vec4 show=uShow[k];
  float tip=max(uBox[k].y,1.80), head=k==${CAST.riders[0]}||k==${CAST.riders[1]}?${CAST.high[1].toFixed(2)}:1.80, row=float(gl_VertexID>>1); tip=max(tip,head);
  float y=row<.5?show.y+.03:row<1.5?1.24:row<2.5?1.50:row<3.5?head:row<4.5?mix(head,tip,.5):tip, x=(gl_VertexID&1)==0?show.w:uBox[k].x;
  vAt=vec2((float(k%${CAST.across})+(x-show.x)/(show.z*.75))/${CAST.across}.,(float(k/${CAST.across})+1.-(y-show.y)/show.z)/${CAST.rows}.);
  // The sound reaches those further back later, and nobody is quite exact.
  float beat=uBeat-far/343.*uRate-(own-.5)*.17, t=fract(beat), air=min(t/.64,1.), hop=4.*air*(1.-air), land=t>.64?sin((t-.64)/.36*3.14159):0., lively=dancing?part*uMove:0.;
  // In a quiet part nobody jumps: all sway together, the arms up, half as fast.
  float lean=mix(sin(beat*3.14159+floor(own*8.)*.785),1.9*sin(beat*1.5708+own*.9),uSoft)*lively, above=max(0.,y-1.42);
  if (y>head) y=head+(y-head)*(dancing?mix(.08,1.,smoothstep(.5,1.,part)):1.)*(1.+.13*hop*lively*min(uJump,1.2));
  x=x*aKind.w+above*lean*.15+lean*.035+y*.010*sin(uTime*.7+own*40.)*uMove;
  float up=(y+(hop*aKind.z*uJump-land*.05*min(uJump,1.))*lively-.12*(1.-abs(part*2.-1.)))*size;
  float k1=uZoom*FOCAL/far, slip=FOCAL*uZoom*(1./far-1./125.); vec2 s=vec2((aPlace.x+x*size)*k1-uHead.x*slip,HORIZON+(EYE-up)*k1-uHead.y*slip);
  float at=.5+s.x/uAspect*.92; vec3 l=seen(vec2(at-.24,.5),7.,uArt.x)*uArt.y*1.15+uLeft, r=seen(vec2(at+.24,.5),7.,uArt.x)*uArt.y*1.15+uRight; vLeft=aKind.w>0.?l:r; vRight=aKind.w>0.?r:l;
  // The light of the wall behind the stage falls on them from the front: seen from here it runs along their edges.
  vBack=seen(vec2(at,.45),6.,uArt.x)*uArt.y*1.3+(uLeft+uRight)*.55;
  // The lamps wander, so patches of light drift over the heads, and with every beat a wave of it runs from the stage to the back.
  float drift=.86+.17*sin(aPlace.x*.23+uTime*.31)+.17*sin(aPlace.x*.11-far*.16-uTime*.23+1.7); drift*=1.+uWave*(1.5*exp(-3.4*fract(uBeat-(118.-far)*.0085-abs(aPlace.x)*.004))-.42); vLeft*=drift; vRight*=drift; vBack*=drift;
  vMore=vec4(y,s,far); vOwn=vec4(own,.84+.32*fract(own*5.3),${CAST.reach.toFixed(5)}*show.z*size*k1,aKind.w);
  // The letters stand among them, so both have the same depth (viewMatrix in gallery.js).
  gl_Position=vec4(s.x/uAspect*2.,1.-s.y*2.,1.0003334-2.0003334*uReach/far,1.);
}`.replaceAll('HORIZON', HORIZON.toFixed(4)).replaceAll('FOCAL', FOCAL.toFixed(5)).replaceAll('EYE', EYE.toFixed(3));
  // Where the title and the controls are written, the people are quieter.
  const CUT = `
in vec2 vAt; in vec3 vLeft, vRight, vBack; in vec4 vMore; flat in vec4 vOwn; uniform sampler2D uCast; uniform float uNight; uniform vec3 uHud; out vec4 color;
float quiet(vec2 s) { vec2 q=vec2(s.x/uHud.x,(s.y-uHud.y)/uHud.z); return exp(-dot(q,q)*.9)*mix(.82,.78,uNight)+.18*smoothstep(.90,1.,s.y)*(1.-exp(-dot(q,q)*.9)); }
`;
  const people = program(MOVE, CUT+`
uniform vec3 uPale, uDeep, uShade, uBurst; uniform vec2 uSize; uniform float uHeight; uniform sampler2D uBeams;
void main() {
  vec4 t=texture(uCast,vAt); float soft_=max(fwidth(t.a)*.80,.006), there=smoothstep(.5-soft_,.5+soft_,t.a)*smoothstep(.80,1.12,vMore.x); if (there<.08) discard;
  float phone=step(.975,min(t.g,t.b)); t.rgb*=t.rgb; float day=t.r*1.2*vOwn.y, free_=smoothstep(.84,mix(1.74,1.46,uNight),vMore.x), far=vMore.w;
  vec3 rim=(vLeft*t.g+vRight*t.b)*1.6, dye=mix(uPale,mix(vec3(1.),uDeep/max(uDeep.r,max(uDeep.g,uDeep.b)),.45),uNight); float most=max(rim.r,max(rim.g,rim.b));
  vec3 pale=uPale*day*.93; pale=pale*mix(vec3(1.),rim/max(most,1e-4),.60*most/(most+.45))+rim*.07;
  // At night: dark shapes against the stage, with its light on their edges, and more of it the nearer they are to it.
  float px=1./uHeight, away=(t.a-.5)*vOwn.z, edge=1.-smoothstep(px*.4,px*1.6+vOwn.z*.06,away), lit=mix(.62,1.05,smoothstep(50.,110.,far))*vOwn.y*vOwn.y; vec2 out_=-vec2(dFdx(t.a),dFdy(t.a)); edge*=smoothstep(-.35,.80,out_.y/max(length(out_),1e-5));
  vec3 light=(rim*1.05+vBack*(edge*.56+day*day*.14))*dye*lit; light/=1.+1.35*max(light.r,max(light.g,light.b));
  vec3 dark=uDeep*(day*.27+.02)+light+uBurst*day*.07, c=mix(pale,dark,uNight);
  c=mix(c,(vLeft+vRight)*.30+.15,phone*mix(.35,1.,uNight));
  c=mix(c,mix(uPale*.82,uDeep*.42+(vLeft+vRight)*.012,uNight),smoothstep(46.,118.,far)*mix(.30,.22,uNight));
  c=mix(uShade,c,mix(.03,1.,free_)); c=mix(c,uShade,.60*uNight*smoothstep(.86,1.03,vMore.z));
  // The beams that come out over the people pass before those further back.
  vec3 beam=texture(uBeams,gl_FragCoord.xy/uSize).rgb; float ray=max(beam.r,max(beam.g,beam.b)), over_=smoothstep(34.,92.,far)*mix(.55,.70,uNight); c=mix(c*mix(vec3(1.),beam/max(ray,1e-4),min(.66,ray*1.7)*over_)+beam*.05*over_,c+beam*over_,uNight);
  color=vec4(mix(c,mix(uPale*.90,uShade,uNight),quiet(vMore.yz)),there);
}`);
  const store = gl.createBuffer(), array = gl.createVertexArray();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, store);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i*16); gl.vertexAttribDivisor(i, 1); }
  gl.bindVertexArray(null);
  const crowd = { sheet:null, held:null, count:0, key:'', play:0, beat:0, rate:2.1 };

  // Who stands where: one crowd from the lower edge of the window to the stage.
  function gather(aspect, share, ground) {
    const key = [aspect.toFixed(3), share].join();
    if (key === crowd.key) return;
    const zoom = zoomOf(aspect)*1.03, F = FOCAL*zoom, dice = chance(2018), list = [], half = far => aspect/2*far/F+1.9*(1-far/125)+.6;
    const near = (EYE-2.15*EYE/4.5)*F/(1.02-HORIZON), scale = far => sizeAt(plan, far, ground.from); let last = [];
    const pick = (from, to) => { let k; do k = from+Math.floor(dice()*(to-from)); while (last.includes(k) || (CAST.phones.includes(k) && dice() > .3)); last = [k, ...last].slice(0, 5); return k; };
    const fill = (from, to, across, deep) => {
      for (let row = from; row < to; row += deep*scale(row)) for (let big = scale(row), x = -half(row)+dice()*across*big; x < half(row); x += across*big) {
        const [a, b, c, d, e, f, g, own] = Array.from({ length:8 }, dice); let dancing = pick(0, 22), waiting = CAST.dancing+Math.floor(a*(COUNT-CAST.dancing));
        if (c > share) continue;
        const far = row+(d-.5)*deep*.9*big, at = Math.abs(x)*F/far, before = (1/far)/(ground.near[0]+ground.near[1]*at), edge = at > ground.inner-.03 && at < ground.outer+.05;
        // Somebody sits on shoulders now and then, but not in front of the words nor of the music.
        if (b < .012 && far > 60 && Math.abs(x) > 7 && !(edge && before > 1)) dancing = CAST.riders[b < .006 ? 0 : 1];
        // Most of those right before a wall only nod along, so that few hands lie over the words.
        const calm = edge && before > 1 && before < 1.36 && dice() < .82; if (calm) dancing = CAST.dancing+Math.floor(own*(COUNT-CAST.dancing));
        list.push([x+(e-.5)*across*.62*big, far, (.94+.13*f)*big, own, dancing, waiting, calm ? .02+.04*g : g < .68 ? .15+.20*g : g < .92 ? .06+.05*b : .02, d < .5 ? -1 : 1]);
      }
    };
    fill(near, plan.front, .76, .78);
    list.sort((a, b) => a[1]-b[1]);
    gl.bindBuffer(gl.ARRAY_BUFFER, store);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list.flat()), gl.STATIC_DRAW);
    Object.assign(crowd, { key, count:list.length });
  }
  function step({ dt, playing, still, beat }) {
    const to = playing ? 1 : 0;
    crowd.moving = crowd.play !== to;
    crowd.play = still ? to : crowd.play+Math.sign(to-crowd.play)*Math.min(Math.abs(to-crowd.play), dt/(to ? 1.1 : 1.5));
    // They jump on the beat. Where that is too fast for anybody's legs, on every other one.
    const slow = beat.rate > 2.62 ? 2 : 1;
    Object.assign(crowd, { beat:beat.beat/slow, rate:beat.rate/slow });
  }
  function draw(output, state, coat) {
    if (!crowd.sheet) return;
    gather(state.aspect, state.share, state.ground);
    const shader = people, { colours:g, desk } = state, { beat, play } = crowd, time = state.time, lamp = (i, white, power) => [0, 1, 2].map(c => (g[i*3+c]*(1-white)+white)*power), slow = at => state.still ? 1 : .80+.20*Math.sin(state.time*.50+at);
    shader.use();
    bind(0, crowd.sheet);
    bind(1, state.cover.texture);
    bind(2, state.last.texture);
    bind(3, state.beams.texture);
    for (const [i, name] of ['uCast', 'uCover', 'uLast', 'uBeams'].entries()) gl.uniform1i(shader.at(name), i);
    gl.uniform4fv(shader.at('uShow[0]'), crowd.show);
    gl.uniform2f(shader.at('uSize'), output.width, output.height);
    gl.uniform2fv(shader.at('uBox[0]'), crowd.box);
    gl.uniform4f(shader.at('uArt'), ...state.art);
    for (const [name, value] of [['uAspect', state.aspect], ['uZoom', state.zoom], ['uBeat', beat%4096], ['uRate', crowd.rate], ['uPlay', play], ['uMove', state.still ? 0 : 1], ['uTime', state.still ? 0 : time%4096], ['uHeight', output.height], ['uReach', state.ground.reach], ['uNight', coat.night], ['uJump', desk.jump], ['uSoft', desk.sway], ['uWave', desk.wave]]) gl.uniform1f(shader.at(name), value);
    gl.uniform2f(shader.at('uHead'), ...state.sway);
    gl.uniform3f(shader.at('uHud'), ...state.hud);
    const on = (.55+.45*crowd.play)*(1-.55*desk.hush);
    gl.uniform3fv(shader.at('uLeft'), lamp(0, .06, .42*on*slow(0)));
    gl.uniform3fv(shader.at('uRight'), lamp(1, .06, .42*on*slow(2.6)));
    gl.uniform3fv(shader.at('uPale'), coat.pale);
    gl.uniform3fv(shader.at('uDeep'), coat.deep);
    gl.uniform3fv(shader.at('uShade'), coat.shade);
    gl.uniform3fv(shader.at('uBurst'), state.burst);
    // Their edges are smoothed by the samples of the picture.
    gl.bindFramebuffer(gl.FRAMEBUFFER, output.framebuffer);
    gl.viewport(0, 0, output.width, output.height);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.colorMask(true, true, true, false);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.bindVertexArray(array);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, ROWS*2, crowd.count);
    gl.bindVertexArray(null);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.colorMask(true, true, true, true);
  }
  crowd.show = CAST.show.flatMap(([left, low, high, from]) => [left, low, high, from]);
  crowd.box = CAST.show.flatMap(([, , , , to, top]) => [to, top]);
  return { state:crowd, step, draw, setSheet(texture) { if (crowd.sheet) gl.deleteTexture(crowd.sheet); crowd.sheet = texture; }, free() { if (crowd.sheet) gl.deleteTexture(crowd.sheet); crowd.sheet = null; } };
}
window.createMainStage = Object.assign((gl, kit, name) => {
const plan = PLANS[name];
const { program, bind, clampTexture, screenVertex, HORIZON, wake } = kit;
const { high:HIGH, wide:WIDE, focal, eye:EYE, least, span, cover:COVER, halo, skyline, ground:GROUND, spread:SPREAD = COVER[0] } = plan, ASPECT = WIDE/HIGH, FOCAL = focal/HIGH, TOP = EYE+HORIZON*HIGH;
// How much of it a window shows: the whole stage where there is room, and never so little that its top is cut.
const shows = aspect => showing(plan, aspect), SHORE = HORIZON+EYE*.8444/HIGH, WIDEST = Math.max(...COVER.map(one => one.size));      // SHORE: no ground is higher up in the picture
const LAYERS = 4;

// ---- Pictures ------------------------------------------------------------------
const { add, cutOut } = createSheets(gl, kit, LAYERS), { art, blank, setCover, ...sleeve } = createArt(gl, kit), behind = behindOf(gl);
let built = null, wanted = null;
const drop = one => { if (one?.texture) gl.deleteTexture(one.texture); };
async function load(small) {
  if (wanted && (small || !wanted.small)) return wanted.done;
  const mine = wanted = { small };
  return mine.done = (async () => {
    const next = {}, folk = kit.picture('dj-crowd'+(small ? '-small' : '')).catch(() => null), get = i => kit.picture(name+'-'+i+(small ? '-small' : '')), all = small ? null : Array.from({ length:LAYERS }, (_, i) => get(i));
    all?.forEach(one => one.catch(() => {}));
    for (let i = 0; i < LAYERS; i++) {
      const image = await (all ? all[i] : get(i));
      if (wanted !== mine || gl.isContextLost()) { image.close(); drop(next); all?.slice(i+1).forEach(one => one.then(rest => rest.close(), () => {})); return; }
      add(next, image, i);
      image.close();
    }
    bind(0, next.texture, gl.TEXTURE_2D_ARRAY);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    clampTexture(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR);
    drop(built);
    built = next;
    const cast = await folk;
    if (cast && built === next && !gl.isContextLost()) crowd.setSheet(cutOut(cast));
    cast?.close();
    wake();
  })().catch(error => { if (wanted === mine) wanted = null; throw error; });
}
// ---- Shaders -------------------------------------------------------------------
const PLACE = `
uniform sampler2DArray uStage; uniform float uAspect, uZoom, uFine; uniform vec2 uSway;
vec4 look(float layer, vec2 p) { return textureLod(uStage,vec3(p,layer),uFine); }
// Where a point of the window lies in the picture. When the head moves, what is near moves further.
vec2 place(vec2 s) {
  vec2 q=vec2(s.x,s.y-HORIZON)/uZoom, p=vec2(q.x/ASPECT+.5,q.y+HORIZON);
  for (int i=0;i<2;i++) { float far=40.+110.*textureLod(uStage,vec3(p,3.),uFine+1.).g; vec2 o=q+uSway*FOCAL*(1./far-1./125.); p=vec2(o.x/ASPECT+.5,o.y+HORIZON); }
  return vec2(clamp(p.x,.0006,.9994),p.y);
}
// The screens: the cover as one picture behind all arches, or whole on each of them, and beside it only its colours.${SEEN}
vec3 colours(vec2 k) { return (seen(k+vec2(.09,.05),6.,uArt.x)+seen(k+vec2(-.05,.09),6.,uArt.x)+seen(k+vec2(-.09,-.05),6.,uArt.x)+seen(k+vec2(.05,-.09),6.,uArt.x))*.25; }
float less=0.;      // how much smaller this screen is than the largest
vec2 spread(vec2 p) { return vec2(((p.x-.5)*WIDE-(SPREAD_X))/SPREAD_S,1.-(TOP-p.y*HIGH-(SPREAD_Y))/SPREAD_S); }
vec2 onCover(vec2 p) { float x=(p.x-.5)*WIDE, y=TOP-p.y*HIGH; vec3 on=SCREENS less=log2(LARGEST/on.z); return vec2((x-on.x)/on.z,1.-(y-on.y)/on.z); }
uniform vec3 uDrift; uniform float uPitch;
// The last picture says by its grey what is there: the stage, the ground, or the open sky.
float ground(float g, float y) { return smoothstep(.22,.36,g)*(1.-smoothstep(.62,.76,g))*step(SHORE,y); }
float open(float g, float y) { return y<SHORE?g:smoothstep(.62,.90,g); }
vec3 screens(vec2 p) {
  vec2 k=onCover(p), w=spread(p); float out_=max(max(abs(k.x-.5)-.5,0.),max(k.y-1.,0.)), inside=1.-smoothstep(0.,.10,out_);
  // A screen is never dark, not even beside a cover that is.
  vec3 side=colours(vec2(.5+(w.x-.5)*.62,w.y))*.78; side=max(mix(vec3(dot(side,vec3(.25,.60,.15))),side,1.7),side*.3); side*=clamp(.36/max(max(side.r,max(side.g,side.b)),.02),1.,2.8); if (inside<=0.) return side;
  // The next cover comes in from the middle, as if the wall were switched over panel by panel.
  vec2 panel=floor(k*vec2(24.,24.)); float when=length((panel+.5)/24.-.5)*.9+fract(sin(dot(panel,vec2(12.98,78.23)))*43758.5)*.22;
  return mix(side,seen((k-.5)*uDrift.z+.5+uDrift.xy,uPitch+less,smoothstep(when,when+.10,uArt.x*1.02)),inside);
}`.replaceAll('SHORE', SHORE.toFixed(4)).replaceAll('HORIZON', HORIZON.toFixed(4)).replaceAll('ASPECT', ASPECT.toFixed(5)).replaceAll('FOCAL', FOCAL.toFixed(5)).replaceAll('WIDE', WIDE.toFixed(3)).replaceAll('SPREAD_X', SPREAD.left.toFixed(3)).replaceAll('SPREAD_Y', SPREAD.low.toFixed(3)).replaceAll('SPREAD_S', SPREAD.size.toFixed(3)).replaceAll('SCREENS', COVER.map(({ left, low, size, when }) => (when ? `if (${when}) on=` : '')+`vec3(${[left, low, size].map(v => v.toFixed(3))});`).join(' ')).replaceAll('TOP', TOP.toFixed(4)).replaceAll('HIGH', HIGH.toFixed(1)).replaceAll('LARGEST', WIDEST.toFixed(3));

const litShader = program(screenVertex, `
in vec2 vUv; out vec4 color;
uniform sampler2D uBeams, uNoise; uniform vec3 uPale, uDeep, uShade, uLamp[7], uVein, uBurst; uniform float uNight, uTime, uPower, uCrowd, uWave, uSwing;${PLACE}
float cloud(vec2 p) { return texture(uNoise,p).r*.5+texture(uNoise,p*2.03+.37).r*.3+texture(uNoise,p*4.1+.11).r*.2; }
void main() {
  vec2 s=vec2((vUv.x-.5)*uAspect,1.-vUv.y), p=place(s); vec4 a=look(0.,p), b=look(1.,p), e=look(2.,p), t=look(3.,p); a*=a; b*=b; vec2 f=e.rg*e.rg;
  float sky=a.r*.8, sun=a.g, floor_=ground(t.r,p.y), open_=open(t.r,p.y), up=TOP-p.y*HIGH, far=40.+110.*t.g;
  // Plaster in plain light. The dark one is evened out a little, so that no crack sinks into black.
  float day=sky*1.10+sun*.98, dusk=sky+sun*.42; vec3 c=mix(uPale*day,uDeep*(pow(max(dusk,.0008)*1.75,.92)*.46),uNight);
  // The lamps, each group in a colour of the cover. The light of the screens has the colours that are shown near by.
  // The ground has those of the wall above it, upside down.
  vec2 wall=vec2(p.x,mix(p.y,2.*BASE-p.y,floor_)), k=spread(wall); vec3 spill=colours(vec2(.5+(k.x-.5)*.62,k.y))*uArt.y;
  vec3 lamp=uLamp[0]*b.r+uLamp[1]*b.g+uLamp[2]*b.b+uLamp[3]*b.a+uLamp[4]*f.r+uLamp[5]*f.g+spill*(a.b+a.a)*uLamp[6];
  // With every beat a wave of light runs over the stage, from its middle to the ends.
  lamp*=1.+uWave*(1.30*exp(-3.6*fract(uSwing-length(vec2((p.x-.5)*WIDE,up-22.))*.0085))-.44); float most=max(lamp.r,max(lamp.g,lamp.b));
  vec3 dye=mix(uPale,mix(vec3(1.),uDeep/max(uDeep.r,max(uDeep.g,uDeep.b)),.45),uNight);
  // On white plaster light alone would only be white: there the colour lies on it like a glaze.
  vec3 glaze=c*mix(vec3(1.),lamp/max(most,1e-4),.66*most/(most+.40))+lamp*.13; c=mix(glaze,c+lamp*dye*1.18+uBurst*sky*.30,uNight);
  // Air: what stands further back is a little paler, and haze drifts low over the ground.
  vec3 air=mix(uPale*.80,uDeep*.26+spill*.012,uNight); c=mix(c,air,smoothstep(116.,142.,far)*mix(.16,.13,uNight)*(1.-open_));
  // The haze behind the stage takes the colours of the screens, and fades towards the open sky.
  float halo=exp(-pow(length(vec2((p.x-.5)*WIDE/HALO_WIDE,(up-HALO_UP)/HALO_HIGH)),2.)*.9); vec3 back=mix(uPale*mix(.80,.90,smoothstep(40.,2.,up))*mix(vec3(1.),spill/max(max(spill.r,max(spill.g,spill.b)),.05),halo*.10),uDeep*mix(.17,.40,smoothstep(46.,1.,up))+spill*.050*halo,uNight);
  c=mix(c,back,open_);
  // Between the people there is little light.
  float under=uCrowd*floor_*smoothstep(FRONT+1.5,FRONT-3.,far); c=mix(c,uShade,under*.94);
  float mist=(1.-under)*smoothstep(9.,.6,up)*smoothstep(-9.,-.5,up)*smoothstep(.30,.85,cloud(vec2(s.x*.10+uTime*.0016,p.y*.34-uTime*.0006))+.12);
  c=mix(c,mix(uPale*.86,uDeep*1.05,uNight)+spill*mix(.05,.10,uNight)+lamp*.10,mist*mix(.20,.20,uNight));
  // The gold in the cracks of the great face.
  float vein=e.b*e.b*(1.-floor_); c=mix(c,uVein*mix(.92,1.25,uNight),vein*mix(.80,.92,uNight)); c+=uVein*e.b*e.b*floor_*.5*uNight;
  // The screens, and upside down and soft in the ground concrete.
  float led=e.a*(1.-floor_); vec3 show=mix(mix(uPale*.55,uDeep*.9,uNight),screens(p)*uPower,uArt.y); c=mix(c,show,led);
  c+=colours(k)*uArt.y*e.a*e.a*floor_*(1.-under*.9)*mix(.50,1.5,uNight);
  vec3 beam=texture(uBeams,vUv).rgb; float ray=max(beam.r,max(beam.g,beam.b)); beam*=mix(1.,.35,led);
  c=mix(c*mix(vec3(1.),beam/max(ray,1e-4),min(.66,ray*1.7))+beam*.05,c+beam,uNight);
  color=vec4(c,1.);
}`.replaceAll('BASE', ((TOP-GROUND)/HIGH).toFixed(5)).replaceAll('FRONT', plan.front.toFixed(1)).replaceAll('HALO_WIDE', halo[0].toFixed(1)).replaceAll('HALO_UP', halo[1].toFixed(1)).replaceAll('HALO_HIGH', halo[2].toFixed(1)).replaceAll('TOP', TOP.toFixed(4)).replaceAll('WIDE', WIDE.toFixed(3)).replaceAll('HIGH', HIGH.toFixed(1)));

// A beam is a long cone that fades away from its lamp, drawn as the flat shape it has on the window. Its width says how
// the graphics card has to spread what lies between its two ends, or a narrow lamp and a wide end would bend it.
const HEAD = `
layout(location=0) in vec4 aFrom; layout(location=1) in vec4 aShape; layout(location=2) in vec4 aColour; layout(location=3) in vec3 aMore;
uniform float uAspect, uPoint;
`;      // both ends | half the width at each, how much nearer the far end is, thin or not | colour, how much it looks at us | how much of its way is free, its haze, its glow
const beamShader = program(HEAD+`
out vec2 vAt; out vec3 vColour; flat out vec4 vBeam; flat out vec2 vMore;
void main() {
  float side=gl_VertexID%2==0?-1.:1., t=gl_VertexID/2==0?0.:1.; vec2 way=aFrom.zw-aFrom.xy; float far=length(way); vec2 along=far>1e-4?way/far:vec2(0.,-1.), across=vec2(-along.y,along.x);
  vec2 seen=max(aShape.xy,vec2(1.25*uPoint)); float wide=mix(seen.x,seen.y,t);
  vec2 s=mix(aFrom.xy,aFrom.zw,t)+across*side*wide; vAt=vec2(side,t); vColour=aColour.rgb*mix(aShape.x/seen.x,aShape.y/seen.y,t); vBeam=vec4(seen,aShape.zw); vMore=aMore.xy;
  gl_Position=vec4(vec2(s.x/uAspect*2.,1.-s.y*2.)*wide,0.,wide);
}`, `
in vec2 vAt; in vec3 vColour; flat in vec4 vBeam; flat in vec2 vMore; uniform sampler2D uNoise; uniform float uTime, uPoint; out vec4 color;
void main() {
  // How far along it this is: first on the window, then in the room.
  float thin=vBeam.w, s=vAt.y*vBeam.y/mix(vBeam.x,vBeam.y,vAt.y), way=s/mix(vBeam.z,1.,s), t=way*vMore.x; vec2 h=gl_FragCoord.xy*uPoint*vec2(.09,.13)+vMore.y;
  float edge=max(0.,1.-vAt.x*vAt.x), haze=texture(uNoise,h+vec2(uTime*.0046,-uTime*.0029)).r*.6+texture(uNoise,h*2.7-vec2(uTime*.0037,uTime*.0021)).r*.4;
  float fade=mix(1./(1.+5.*t),1.-.35*t,thin)*mix(smoothstep(1.,.97,way),smoothstep(1.,.45,t),step(.999,vMore.x))*smoothstep(0.,.010,t), body=mix(edge*edge*(.55+.45*edge),edge,thin);
  color=vec4(vColour*(body*fade*mix(.46+1.08*haze,.80+.40*haze,thin)),1.);
}`);
// The lens of each lamp. It is small, and flares up when the head swings past the viewer.
const flareShader = program(HEAD+`
out vec2 vAt; flat out vec3 vColour; flat out float vEye;
void main() {
  vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.; float big=aColour.w*.034+.0062; if (aMore.z<.004) big=0.; vec2 s=aFrom.xy+q*max(big,3.*uPoint); vAt=q; vColour=aColour.rgb*aMore.z; vEye=aColour.w;
  gl_Position=vec4(s.x/uAspect*2.,1.-s.y*2.,0.,1.);
}`, `
in vec2 vAt; flat in vec3 vColour; flat in float vEye; out vec4 color;
void main() { float r=dot(vAt,vAt); if (r>1.) discard; float soft_=exp(-r*5.)*(1.-r); color=vec4(vColour*soft_*(.30+.9*vEye)+(vColour*.4+.6*max(vColour.r,max(vColour.g,vColour.b)))*exp(-r*mix(14.,46.,vEye))*(.55+.9*vEye),1.); }`);
const lights = window.createLights(plan.lamps, plan), { heads, rays, jets, shells, confetti } = lights.desk;
const FLOATS = 15, BEAMS = heads.length+rays.length, data = new Float32Array(BEAMS*FLOATS), store = gl.createBuffer(), array = gl.createVertexArray();
gl.bindVertexArray(array);
gl.bindBuffer(gl.ARRAY_BUFFER, store);
gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
for (const [i, size, at] of [[0, 4, 0], [1, 4, 4], [2, 4, 8], [3, 3, 12]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS*4, at*4); gl.vertexAttribDivisor(i, 1); }
gl.bindVertexArray(null);
// How far each kind reaches in metres, how strong it is, how wide at its lens and how fast it widens.
const REACH = { wall:64, wing:64, sharp:110, edge:52 }, POWER = { wall:.44, wing:.44, sharp:.66, edge:.24 }, LEAST = 15;
function aim(state) {
  const { zoom, sway:[sx, sy], strength, desk } = state, spot = (x, y, far, i) => { const slip = 1/far-1/125; data[i] = FOCAL*(x/far-sx*slip)*zoom; data[i+1] = HORIZON-FOCAL*((y-EYE)/far+sy*slip)*zoom; };
  heads.forEach((l, n) => {
    const i = n*FLOATS, thin = l.kind === 'sharp', from = 120-l.z, dx = Math.sin(l.lean)*Math.cos(l.front), dy = Math.cos(l.lean)*Math.cos(l.front), dz = Math.sin(l.front), reach = REACH[l.kind];
    // It ends in the air, on the heads of the people, or right before the viewer.
    const long = Math.min(reach, dy < 0 ? (l.y-GROUND-1.6)/-dy : reach, dz > 0 ? (from-LEAST)/dz : reach), to = from-dz*long, open = thin ? .0042 : .056*l.wide;
    spot(l.x, l.y, from, i); spot(l.x+dx*long, l.y+dy*long, to, i+2);
    const eye = Math.hypot(l.x, EYE-l.y, from), facing = Math.max(0, (-l.x*dx+(EYE-l.y)*dy+from*dz)/eye)**14, soft = plan.soft?.[l.kind] ?? 1, power = strength*desk.power*POWER[l.kind]*soft*l.dim*(thin ? 1 : l.wide**-.55);
    data[i+4] = (thin ? .10 : .31)*FOCAL/from*zoom; data[i+5] = ((thin ? .10 : .31)+open*long)*FOCAL/to*zoom; data[i+6] = to/from; data[i+7] = thin ? 1 : 0;
    for (let k = 0; k < 3; k++) data[i+8+k] = l.colour[k]*power;
    data[i+11] = facing; data[i+12] = long/reach; data[i+13] = n*.137; data[i+14] = power > 1e-5 ? strength*Math.min(1, desk.power)*l.dim/power*(l.kind === 'edge' ? .45 : .8) : 0;
  });
  rays.forEach((l, n) => {
    const i = (heads.length+n)*FLOATS, from = 120-l.z, dx = Math.sin(l.across)*Math.cos(l.up), dy = Math.sin(l.up), dz = Math.cos(l.across)*Math.cos(l.up), long = Math.min(150, dz > 0 ? (from-LEAST)/dz : 150), to = from-dz*long, power = strength*desk.power*.62*l.dim;
    spot(l.x, l.y, from, i); spot(l.x+dx*long, l.y+dy*long, to, i+2);
    data[i+4] = data[i+5] = .00105*zoom; data[i+6] = to/from; data[i+7] = 1;
    for (let k = 0; k < 3; k++) data[i+8+k] = l.colour[k]*power;
    data[i+11] = 0; data[i+12] = 1; data[i+13] = n*.211; data[i+14] = 0;
  });
}
function drawBeams(output, state) {
  aim(state);
  gl.bindFramebuffer(gl.FRAMEBUFFER, output.framebuffer);
  gl.viewport(0, 0, output.width, output.height);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, store);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
  for (const [shader, count] of [[beamShader, BEAMS], [flareShader, heads.length]]) {
    shader.use();
    gl.uniform1f(shader.at('uAspect'), state.aspect);
    gl.uniform1f(shader.at('uPoint'), 1/output.height);
    if (shader === beamShader) gl.uniform1f(shader.at('uTime'), state.still ? 0 : state.time%4096);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }
  gl.bindVertexArray(null);
  gl.disable(gl.BLEND);
}

// ---- Cold smoke and confetti --------------------------------------------------------
// Smoke shoots up out of the floor, stands for a moment, and drifts apart from below. The lamps give it their colour.
// Only where nobody stands. The people are drawn first, so the graphics card skips everything of the stage they hide.
const SMOKE = 13, smokeShader = program(`
uniform vec4 uJet[${jets.length}]; uniform float uAspect; out vec2 vAt; flat out vec2 vOwn; flat out float vHigh;
void main() {
  vec4 j=uJet[gl_InstanceID]; float side=gl_VertexID%2==0?-1.:1., t=float(gl_VertexID/2); vec2 s=j.xy+vec2(side*j.z*.36,-t*j.z); vAt=vec2(side,t); vOwn=vec2(j.w,float(gl_InstanceID)*1.73); vHigh=j.z;
  gl_Position=vec4(s.x/uAspect*2.,1.-s.y*2.,0.,j.w>0.&&j.w<2.6?1.:0.);
}`, `
in vec2 vAt; flat in vec2 vOwn; flat in float vHigh; uniform sampler2D uNoise; uniform vec3 uTone, uGlow; out vec4 color;
float puff(vec2 p) { vec2 i=floor(p), f=fract(p); return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).r; }
void main() {
  float age=vOwn.x, v=vAt.y, w=.15+.62*pow(v,.62)+.14*smoothstep(.5,2.2,age), x=vAt.x/w;
  // Clouds that roll over each other while they shoot up.
  vec2 q=vec2(vAt.x*2.3,v*5.6-age*6.4)+vOwn.y*17.; q+=(vec2(puff(q*.8+3.),puff(q*.8+31.))-.5)*1.4;
  float n=puff(q)*.50+puff(q*2.1+vec2(7.,-age*3.))*.28+puff(q*4.6+vec2(3.,-age*5.))*.14+puff(q*9.7)*.08, rough=(n-.5)*2.;
  float top=1.02*(1.-exp(-age*6.5)), gone=max(0.,age-.80)*.85, d=smoothstep(top+.04,top-.24,v+rough*.14)*smoothstep(gone-.25,gone+.25,v+rough*.26)*smoothstep(1.02,.12,abs(x)+rough*.46)*(1.-smoothstep(1.2,2.5,age))*mix(1.,.45,v*v);
  if (d<.004) discard;
  // White where it billows towards the light, in its folds it takes the colour of the cover.
  float fold=smoothstep(.30,.70,n); color=vec4(uTone*(.58+.60*fold)*(1.14-.34*v)+uGlow*(1.30-.85*fold),d*(.58+.40*fold));
}`);
function drawJets(output, state, coat) {
  if (!jets.some(jet => jet.since > 0 && jet.since < 2.6)) return;
  const { zoom, sway:[sx, sy], colours:g } = state;
  smokeShader.use();
  gl.uniform4fv(smokeShader.at('uJet[0]'), jets.flatMap(jet => { const far = 120-jet.z, slip = 1/far-1/125; return [FOCAL*(jet.x/far-sx*slip)*zoom, HORIZON-FOCAL*((jet.y-EYE)/far+sy*slip)*zoom, SMOKE*(.75+.35*jet.power)*FOCAL/far*zoom, state.still ? 0 : jet.since]; }));
  gl.uniform1f(smokeShader.at('uAspect'), state.aspect);
  gl.uniform3fv(smokeShader.at('uTone'), [0, 1, 2].map(k => coat.pale[k]*.93*(1-coat.night)+(coat.deep[k]*1.2+.44)*coat.night));
  gl.uniform3fv(smokeShader.at('uGlow'), [0, 1, 2].map(k => (g[k]*.6+g[3+k]*.4)*(.06+.24*coat.night)));
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
  behind(output, () => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, jets.length));
  gl.disable(gl.BLEND);
}
// Paper in the colours of the cover: shot up from the stage and out of the crowd, then it tumbles down for some seconds.
const PIECES = 760, LASTS = 13, paperShader = program(`
uniform float uAspect, uZoom, uSince, uSeed, uReach; uniform vec2 uHead; uniform vec3 uHud, uInk[5]; flat out vec3 vColour;
void main() {
  float id=float(gl_InstanceID); vec4 h=fract(sin(vec4(id*12.9898,id*78.233,id*37.719,id*93.17)+uSeed*vec4(3.1,5.3,7.7,1.9))*43758.5453), g=fract(h.wxyz*vec4(17.3,31.7,11.9,23.1)+h.yzwx);
  float t=uSince-h.x*.9-step(.66,g.w)*.25; vec3 from=g.w<.66?vec3((floor(g.x*8.)-3.5)*9.,2.5,3.):vec3((floor(g.x*6.)-2.5)*13.,2.,38.+34.*g.y);
  // Paper is light: the air stops it at once, and it sinks at its own pace.
  float k=1.15, gone=1.-exp(-k*max(t,0.)), sink=1.35+1.1*h.w; vec3 v=vec3((h.y-.5)*17.,19.+13.*g.z,(h.z-.25)*20.), p=from+v*gone/k; p.y-=sink*(t-gone/k); p.x+=.5*sin(t*2.3+h.y*6.28)+.10*t*sin(h.z*9.);
  float far=120.-p.z, turn=t*(3.+5.*h.y)+h.x*6.28, flat_=cos(t*(5.+6.*h.z)+h.w*6.28), size=mix(1.,2.1,smoothstep(95.,30.,far)); vec2 q=(vec2(gl_VertexID%2,gl_VertexID/2)-.5)*vec2(.26,.15*max(abs(flat_),.12))*size; q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q;
  float k1=uZoom*FOCAL/far, slip=FOCAL*uZoom*(1./far-1./125.); vec2 mid=vec2(p.x*k1-uHead.x*slip,HORIZON+(EYE-p.y)*k1-uHead.y*slip), hud=vec2(mid.x/uHud.x,(mid.y-uHud.y)/uHud.z);
  float there=step(0.,t)*step(1.2,p.y)*step(16.,far)*smoothstep(1.2,2.0,dot(hud,hud)); vec2 s=mid+vec2(q.x,-q.y)*k1*there;
  vColour=uInk[int(g.y*4.999)]*(.62+.55*abs(flat_)); gl_Position=vec4(s.x/uAspect*2.,1.-s.y*2.,1.0003334-2.0003334*uReach/far,1.);
}`.replaceAll('HORIZON', HORIZON.toFixed(4)).replaceAll('FOCAL', FOCAL.toFixed(5)).replaceAll('EYE', EYE.toFixed(3)), `
flat in vec3 vColour; out vec4 color; void main() { color=vec4(vColour,1.); }`);
function drawConfetti(output, state, coat) {
  if (state.still || confetti.since > LASTS || confetti.since < 0) return;
  const { colours:g } = state, lit = 1-coat.night;
  paperShader.use();
  for (const [name, value] of [['uAspect', state.aspect], ['uZoom', state.zoom], ['uSince', confetti.since], ['uSeed', confetti.seed%50], ['uReach', state.ground.reach]]) gl.uniform1f(paperShader.at(name), value);
  gl.uniform2f(paperShader.at('uHead'), ...state.sway);
  gl.uniform3f(paperShader.at('uHud'), ...state.hud);
  gl.uniform3fv(paperShader.at('uInk[0]'), [0, 1, 2, 3, 4].flatMap(i => [0, 1, 2].map(k => { const c = i < 4 ? g[i*3+k] : .9; return (c*.72+.05)*lit*coat.pale[k]*1.05+(c*.50+.04)*coat.night; })));
  gl.bindFramebuffer(gl.FRAMEBUFFER, output.framebuffer);
  gl.viewport(0, 0, output.width, output.height);
  gl.disable(gl.BLEND);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LESS);
  gl.depthMask(true);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(PIECES*confetti.power*state.share));
}

// ---- Fireworks -----------------------------------------------------------------------
// Shells burst in the open sky behind the stage. lights.js says when and how, and here each one finds its place: where most
// of it is seen, and so far from the edges of the window that all its sparks stay inside. How far they fly is known
// beforehand, because the air stops them: a spark never gets further from the middle than `big`. On every picture the place
// is held to the edges again (`hold`), so that this is still true when the window changes while one burns.
const EMPTY = .028, LARGEST = .205;      // in window heights: what stays empty along the edges, and how far the sparks of the largest fly
const KINDS = {      // sparks, shape, seconds of its trail, how fast the air stops it, how fast it sinks, half the width of a line, whether it glitters
  bloom:{ many:190, form:0, trail:1.25, drag:2.5, fall:.12, wide:.0015, glitter:.5 },
  peony:{ many:190, form:0, trail:.24, drag:2.7, fall:.12, wide:.0020, glitter:0 },
  ring:{ many:130, form:1, trail:.28, drag:2.6, fall:.10, wide:.0019, glitter:0 },
  palm:{ many:84, form:2, trail:.80, drag:2.0, fall:.16, wide:.0019, glitter:0 },
  willow:{ many:150, form:0, trail:1.5, drag:1.9, fall:.25, wide:.0013, glitter:1 },
};
// How far down the window the sky is open at this place.
const outline = (u, zoom) => { const at = Math.max(0, Math.min(skyline.length-1, (u/zoom/ASPECT+.5)*skyline.length-.5)), i = Math.floor(at), high = skyline[i]+((skyline[i+1] ?? skyline[i])-skyline[i])*(at-i); return HORIZON+((TOP-high)/HIGH-HORIZON)*zoom; };
const RIM = Array.from({ length:24 }, (_, i) => { const r = i%2 ? .95 : .55, a = i/12*Math.PI; return [Math.cos(a)*r, Math.sin(a)*r]; });
function seat(shell, { aspect, zoom, sway }) {
  const { twin } = shell, dice = chance(shell.seed*977+13), half = aspect/2-EMPTY, others = shells.filter(s => s !== shell && s !== twin && s.big && s.since < 1.4 && s.kind !== 'comet');
  let best = null;
  if (shell.kind === 'comet') for (let i = 0; i < 12; i++) { const u = half*(.24+.70*dice()), v = EMPTY+.02+.10*(1-shell.size)+.05*dice(), worth = Math.min(outline(u, zoom), outline(-u, zoom))-v+.10*dice(); if (!best || worth > best.worth) best = { worth, u, v, big:.01 }; }
  else for (let big = Math.min(LARGEST*shell.size, half*(twin ? .48 : .9)), round = 0; round < 5; round++, big *= .84) for (let i = 0; i < 36; i++) {
    const reach = half-big, u = twin ? big*1.04+(reach-big*1.04)*dice() : reach*(dice()*2-1), v = EMPTY+big+.09*dice()*dice();
    let seen = 1, worth = .08*dice();
    for (const s of twin ? [u, -u] : [u]) {
      seen = Math.min(seen, RIM.reduce((n, [x, y]) => n+(v+y*big < outline(s+x*big, zoom) ? 1 : 0), 0)/RIM.length);
      for (const o of others) worth -= .45*Math.max(0, 1-Math.hypot(s-o.u, v-o.v)/(big+o.big));
    }
    // Rather a smaller one that is seen than a larger one behind the arches.
    worth += Math.min(seen, .9)*(big/LARGEST)**.4;
    if (!best || worth > best.worth) best = { worth, u, v, big, seen };
  }
  const lean = .05*(dice()-.5);
  for (const [one, side] of twin ? [[shell, shell.side], [twin, twin.side]] : [[shell, 1]]) Object.assign(one, best, { u:best.u*side, lean:lean*side, view:{ aspect, zoom, sway:[...sway] }, fresh:false });
}
// Where it is now, held inside the window.
function hold(shell, { aspect, zoom, sway }) {
  const was = shell.view, near = zoom/was.zoom, slip = FOCAL*zoom*(1/125-1/210), big = Math.min(shell.big*near, aspect/2-EMPTY, .5-EMPTY), side = aspect/2-EMPTY-big;
  const u = shell.u*near*aspect/was.aspect+slip*(sway[0]-was.sway[0]), v = HORIZON+(shell.v-HORIZON)*near+slip*(sway[1]-was.sway[1]);
  return { u:Math.max(-side, Math.min(side, u)), v:Math.max(EMPTY+big, Math.min(1-EMPTY-big, v)), big };
}
const fireShader = program(`
uniform float uAspect, uPoint, uAge, uLead, uBig, uMany, uSeed, uTrail, uDrag, uFall, uBurn, uForm, uWide, uGlitter, uPower; uniform vec2 uMid, uFrom; uniform vec3 uInk[3];
out vec2 vSpot; out float vSide; out vec3 vDye; out vec2 vHeat; const float STEPS=6.;
vec2 rise(float t) { float x=1.-clamp(t/uLead,0.,1.); return mix(uFrom,uMid,1.-x*x); }
void main() {
  float id=float(gl_InstanceID), t=max(0.,float(gl_VertexID/2)-1.)/STEPS, tip=gl_VertexID<2?1.:0., side=gl_VertexID%2==0?-1.:1.; vec4 h=fract(sin(vec4(id*12.9898,id*78.233,id*37.719,id*93.17)+uSeed*vec4(3.1,5.3,7.7,1.9))*43758.5453);
  vec2 at, way; float wide=uWide*mix(1.,.35,t)*mix(.75,1.25,h.w), warm, hot;
  if (uForm>2.5) {
    // Going up: a head, and the glitter it loses, which hangs in the air and sinks.
    float born=id<.5?uAge-t*.09:h.x*uLead, old=uAge-born, back=t*min(max(old,0.),.05); vec2 a=rise(born), b=rise(born+.02)-rise(born-.02);
    vec2 drift=id<.5?vec2(0.):vec2((h.y-.5)*.020,.010+.05*(old-back))*(old-back); at=a+drift; way=id<.5?b+vec2(0.,1e-5):vec2((h.y-.5)*.02,.03);
    float up=1.-smoothstep(uLead*.96,uLead+.04,born); warm=id<.5?(1.-t)*(1.-t)*up*1.7:step(0.,old)*exp(-old*mix(5.,1.7,h.z))*step(.25,fract(h.w*9.+uAge*8.)); hot=id<.5?.30:.12; vDye=uInk[2]; wide*=id<.5?1.4:1.;
  } else {
    // Evenly over a ball, and the air stops them: far=1-exp(-drag*t) never gets to one.
    float hoop=uForm>.5&&uForm<1.5?floor(uMany*.46):0., z=1.-2.*(max(id-hoop,0.)+.5)/(uMany-hoop), a=id*2.399963+(h.x-.5)*.7, r=sqrt(max(0.,1.-z*z)), fast=1.-.24*h.y*h.y; vec3 d=vec3(r*cos(a),r*sin(a),z); float s=uSeed*1.7, c=cos(s), k=sin(s); d.xz=mat2(c,k,-k,c)*d.xz; d.yz=mat2(c,-k,k,c)*d.yz;
    float inner=0.; if (uForm>.5) {
      if (uForm<1.5) { if (id<hoop) { a=6.2832*id/hoop; d=vec3(cos(a),sin(a)*(.30+.25*abs(k)),0.); float w=.55*sin(s*2.3); d.xy=mat2(cos(w),sin(w),-sin(w),cos(w))*d.xy; fast=.98+.02*h.y; } else { fast*=.46; inner=1.; } }
      else { float arm=mod(id,14.); a=6.2832*(arm+.30*sin(arm*5.+uSeed))/14.+(h.x-.5)*.10; d=vec3(cos(a),sin(a),0.); fast=mix(.80,1.,fract(arm*.618+uSeed*.31))*mix(.90,1.,h.y); }
    }
    float burn=uBurn*mix(.76,1.,h.z), last=min(uAge,burn), e=last-t*min(uTrail,last), g=1.-exp(-uDrag*e), old=uAge-e;
    at=uMid+uBig*(vec2(d.x,-d.y)*fast*g+vec2(0.,uFall*(e-g/uDrag)+.04*old)); way=vec2(d.x,-d.y)*fast*uDrag*exp(-uDrag*e)+vec2(1e-5,uFall*g+1e-5);
    warm=(1.-smoothstep(.58,1.,e/burn))*exp(-old*2.6/uTrail)*smoothstep(-.01,.03,uAge-t*.02); hot=exp(-e*5.5);
    warm*=mix(1.,.30+1.7*step(.60,fract(h.x*7.+uAge*(6.+5.*h.y))),uGlitter*smoothstep(.35,.60,uAge/burn)); vDye=mix(mix(inner>.5?uInk[1]:uInk[0],inner>.5?uInk[0]:uInk[1],smoothstep(.40,.60,e/burn)),uInk[2],t*.45);
  }
  float seen=max(wide,1.15*uPoint); vec2 along=way/max(length(way),1e-6); vSpot=at+vec2(-along.y,along.x)*side*seen+along*seen*(tip*1.6-t); vSide=side; vHeat=vec2(warm*uPower*wide/seen*(1.-tip),hot);
  gl_Position=vec4(vSpot.x/uAspect*2.,1.-vSpot.y*2.,0.,1.);
}`, `
in vec2 vSpot; in float vSide; in vec3 vDye; in vec2 vHeat; uniform float uNight; out vec4 color;${PLACE}
void main() {
  vec2 p=place(vSpot); float body=(1.-vSide*vSide)*open(look(3.,p).r,p.y), a=min(1.,vHeat.x*1.25)*body*(1.-uNight);
  // Light at night. On white plaster it is coloured powder instead: more light would not show there.
  color=vec4(vDye*a+(vDye*1.45+vHeat.y*3.6)*vHeat.x*body*uNight,a);
}`);
// What a burst does to the air around it: a breath of light, and then its smoke, which drifts away.
const puffShader = program(`
uniform float uAspect, uBig; uniform vec2 uMid; out vec2 vAt; out vec2 vSpot;
void main() { vAt=(vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.)*1.5; vSpot=uMid+vAt*uBig; gl_Position=vec4(vSpot.x/uAspect*2.,1.-vSpot.y*2.,0.,1.); }`, `
in vec2 vAt, vSpot; uniform sampler2D uNoise; uniform float uNight, uAge, uSeed, uPower; uniform vec3 uInk[3]; out vec4 color;${PLACE}
float puff(vec2 p) { vec2 i=floor(p), f=fract(p); return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).r; }
void main() {
  vec2 q=vSpot-vec2(0.,HORIZON_Y), p=vec2(q.x/uZoom/ASPECT_+.5,q.y/uZoom+HORIZON_Y); float r=length(vAt), round_=smoothstep(1.5,.2,r), free_=open(look(3.,p).r,p.y)*smoothstep(0.,.06,min(uAspect*.5-abs(vSpot.x),vSpot.y));
  float light=exp(-r*r*2.6)*round_*(exp(-uAge*4.2)+.25*exp(-uAge*1.3)), wide=.45+.75*(1.-exp(-uAge*2.)); vec2 w=vAt*3.1+vec2(uSeed*3.7,uAge*.12);
  float n=puff(w)*.55+puff(w*2.2+7.)*.30+puff(w*4.7+3.)*.15, smoke=smoothstep(wide,wide*.25,r+(n-.5)*.7)*smoothstep(.0,.25,uAge)*exp(-uAge*.75)*(.35+.9*n);
  float a=smoke*.30*uPower*free_*(1.-uNight); color=vec4(uInk[0]*a+uInk[0]*(light*.115+smoke*.020)*uPower*free_*uNight,a);
}`.replaceAll('HORIZON_Y', HORIZON.toFixed(4)).replaceAll('ASPECT_', ASPECT.toFixed(5)));
const GOLD = [1, .56, .20];
// A colour of the cover as a burning one: its strongest part full, and a little further from grey.
function burning(colours, i, night) {
  const c = [0, 1, 2].map(k => colours[(i%4)*3+k]), most = Math.max(...c, .02), grey = (c[0]+c[1]+c[2])/3/most, full = c.map(v => Math.max(0, grey+(v/most-grey)*1.25)), top = Math.max(...full, .02);
  return full.map((v, k) => (v/top*.62*.6+Math.min(1, c[k]*.9)*.4)*(1-night)+v/top*night);
}
const flying = () => shells.some(s => s.since < (lights.burns[s.kind] ?? 0));
// How much light they throw on the stage and on the people.
function burstLight(state, coat) {
  const sum = [0, 0, 0];
  for (const s of shells) if (s.kind && s.kind !== 'comet' && s.since >= 0 && s.since < 2) { const c = s.kind === 'willow' ? GOLD : burning(state.colours, s.dye, 1), power = s.power*(s.big ?? 0)/LARGEST*.5*Math.exp(-s.since*3); for (let k = 0; k < 3; k++) sum[k] += c[k]*power; }
  return sum.map(v => Math.min(.8, v)*coat.night);
}
function drawFireworks(output, state, coat) {
  if (state.still || !flying()) return;
  const { night } = coat, share = .45+.55*state.share, all = [];
  for (const s of shells) if (s.kind && s.big && s.since < lights.burns[s.kind]) {
    const place = hold(s, state), side = state.aspect/2-EMPTY, foot = Math.max(-side, Math.min(side, place.u+s.lean)), from = [foot, Math.max(place.v+.05, outline(foot, state.zoom)+.03)], own = burning(state.colours, s.dye, night), next = burning(state.colours, s.dye+1, night), gold = GOLD.map(v => v*(.72+.28*night));
    all.push({ s, ...place, from, ink:s.kind === 'willow' ? [gold, own.map((v, k) => v*.35+gold[k]*.65), gold] : [own, next, gold] });
  }
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
  behind(output, () => {
    shared(puffShader, state, output.height);
    gl.uniform1f(puffShader.at('uNight'), night);
    for (const { s, u, v, big, ink } of all) if (s.kind !== 'comet' && s.since > 0) {
      for (const [name, value] of [['uBig', big], ['uAge', s.since], ['uSeed', s.seed%31], ['uPower', s.power]]) gl.uniform1f(puffShader.at(name), value);
      gl.uniform2f(puffShader.at('uMid'), u, v);
      gl.uniform3fv(puffShader.at('uInk[0]'), ink.flat());
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    shared(fireShader, state, output.height);
    gl.uniform1f(fireShader.at('uNight'), night);
    gl.uniform1f(fireShader.at('uPoint'), 1/output.height);
    const fly = (one, { many, form, trail, drag, fall, wide, glitter }, age, burn, power) => {
      for (const [name, value] of [['uAge', age], ['uLead', one.s.lead || .01], ['uBig', one.big], ['uMany', many], ['uSeed', one.s.seed%31], ['uTrail', trail], ['uDrag', drag], ['uFall', fall], ['uBurn', burn], ['uForm', form], ['uWide', wide*(1+.7*(1-night))], ['uGlitter', glitter], ['uPower', power]]) gl.uniform1f(fireShader.at(name), value);
      gl.uniform2f(fireShader.at('uMid'), one.u, one.v);
      gl.uniform2f(fireShader.at('uFrom'), ...one.from);
      gl.uniform3fv(fireShader.at('uInk[0]'), one.ink.flat());
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 16, many);
    };
    for (const one of all) {
      const { s } = one, comet = s.kind === 'comet';
      if (s.lead && s.since < .5) fly(one, { many:Math.round((comet ? 170 : 44)*share), form:3, trail:1, drag:1, fall:0, wide:comet ? .0024 : .0013, glitter:0 }, s.since+s.lead, 1, comet ? 1.3 : .55);
      if (!comet && s.since >= 0) { const kind = KINDS[s.kind]; fly(one, { ...kind, many:Math.round(kind.many*share) }, s.since, lights.burns[s.kind]-kind.trail*.9, s.power); }
    }
  });
  gl.disable(gl.BLEND);
}

const crowd = createCrowd(gl, kit, plan, { HIGH, FOCAL, TOP, zoomOf:aspect => HIGH/shows(aspect), seenCode:SEEN });

// ---- Drawing -------------------------------------------------------------------
// The head sways, and very slowly the stage comes nearer and goes back again.
function view(time, still, aspect) {
  const near = still ? 0 : .5-.5*Math.cos(time*.045), zoom = HIGH/shows(aspect)*(1+.04*near);
  return { zoom, sway:still ? [0, 0] : [Math.sin(time*.11)*1.15+Math.sin(time*.043+1.3)*.6, Math.sin(time*.083+.6)*.35], aspect };
}
function shared(shader, state, height) {
  shader.use();
  bind(0, built.texture, gl.TEXTURE_2D_ARRAY);
  art.now ??= blank(); art.last ??= blank();
  bind(1, art.now.texture);
  bind(2, art.last.texture);
  for (const [i, name] of ['uStage', 'uCover', 'uLast', 'uBeams'].entries()) gl.uniform1i(shader.at(name), i);
  bind(3, state.beams.texture);
  gl.uniform1f(shader.at('uAspect'), state.aspect);
  gl.uniform1f(shader.at('uZoom'), state.zoom);
  gl.uniform2f(shader.at('uSway'), -state.sway[0], state.sway[1]);
  gl.uniform1f(shader.at('uFine'), Math.max(0, Math.log2(built.height/(height*state.zoom))));
  gl.uniform4f(shader.at('uArt'), art.part, art.there, art.now.size, art.last.size);
  const drift = state.still ? [0, 0, 1] : [Math.sin(state.time*.071)*.006, Math.cos(state.time*.057)*.006, .985-.012*Math.sin(state.time*.09)-.040*state.desk.punch];
  gl.uniform3f(shader.at('uDrift'), ...drift);
  gl.uniform1f(shader.at('uPitch'), Math.max(0, Math.log2(512/(height*state.zoom*WIDEST/HIGH))));
}
function draw(output, state, coat) {
  const { colours:g, desk } = state, pulse = desk.punch, mix = (i, white, power) => [0, 1, 2].map(c => (g[i*3+c]*(1-white)+white)*power), on = (.62+.38*Math.min(1, desk.power))*(1-.60*desk.hush)*(1+.35*desk.white), slow = (rate, at) => state.still ? 1 : .86+.14*Math.sin(state.time*rate+at);
  shared(litShader, state, output.height);
  gl.uniform3fv(litShader.at('uPale'), coat.pale);
  gl.uniform3fv(litShader.at('uDeep'), coat.deep);
  gl.uniform3fv(litShader.at('uShade'), coat.shade);
  gl.uniform3fv(litShader.at('uBurst'), state.burst);
  gl.uniform1f(litShader.at('uCrowd'), crowd.state.sheet ? 1 : 0);
  gl.uniform1f(litShader.at('uNight'), coat.night);
  gl.uniform1f(litShader.at('uTime'), state.still ? 0 : state.time%4096);
  gl.uniform1f(litShader.at('uPower'), (.92+.06*pulse)*(1-.35*desk.hush));
  gl.uniform1f(litShader.at('uWave'), desk.wave);
  gl.uniform1f(litShader.at('uSwing'), desk.swing%4096);
  gl.uniform3fv(litShader.at('uVein'), mix(0, .16, 1.05+.25*pulse));
  gl.uniform3fv(litShader.at('uLamp[0]'), [mix(0, .03, 1.10*on*slow(.50, 0)), mix(1, .03, 1.10*on*slow(.50, 2.6)), mix(2, .42, (.86+.12*pulse)*on), mix(3, .14, .95*on*slow(.31, 1)), mix(2, .06, 1.05*on), mix(0, .22, .55*on), [2.6, 2.6, 2.6]].flat());
  gl.disable(gl.BLEND);
  behind(output, () => kit.fullScreen(output));
}
// From the front to the back: the people, the stage, the fireworks in the sky behind it, the smoke right before it, and at last
// what flies about.
function show(output, state, coat) {
  art.now ??= blank(); art.last ??= blank();
  for (const shell of shells) if (shell.fresh) seat(shell, state);
  state = { ...state, burst:state.still ? [0, 0, 0] : burstLight(state, coat) };
  crowd.draw(output, { ...state, cover:art.now, last:art.last, art:[art.part, art.there, art.now.size, art.last.size] }, coat);
  draw(output, state, coat);
  drawFireworks(output, state, coat);
  drawJets(output, state, coat);
  drawConfetti(output, state, coat);
}
function step(dt, state) {
  lights.step(state.now, dt, state);
  crowd.step({ dt, ...state });
  if (crowd.state.moving || (!state.still && flying())) wake();
  sleeve.step(dt);
}
return { load, setCover, view, step, drawBeams, show, lights, desk:lights.desk, crowd:crowd.state, ready:() => Boolean(built), empty:sleeve.empty,
  // How the words are seen from the same place as the crowd: the eye's step aside, and the turn of the head after it.
  words({ zoom, sway, aspect }, { unit }) { const F = FOCAL*zoom/125; return { x:sway[0]/unit, y:-sway[1]/unit, near:zoom*shows(aspect)/HIGH, turn:[sway[0]*F/aspect*2, -sway[1]*F*2] }; },
  free() { drop(built); crowd.free(); built = wanted = null; sleeve.free(); }, lamps:heads.length, art };
}, { groundOf, parts:{ createSheets, createArt, createCrowd, behindOf, chance, SEEN, CAST } });
})();
