'use strict';
// The gallery: stage of the Full-Screen Player.
//
// Three plaster walls stand behind one another, each dug open around the record, with
// crystals of selenite set inside a few breaks. That room was rendered ahead of time with
// real light, one picture per wall (plaster/*.jpg). Here the walls are put together again
// with a little parallax, and the crystals take on the album's colour. The lyrics
// (gallery-lyrics.js) stand in front of them as solid letters of plain white plaster. The
// record keeps its own canvas (scene.js) and floats in the opening; its shadow lies here.
//
// Sizes are in metres with the viewer at the origin looking along +z. The lens is shifted
// instead of tilted, so every vertical edge stays vertical on screen.
(() => {
const canvas = document.getElementById('stage');
const model = document.getElementById('scene');
const host = window.chrome?.webview ?? window.frameElement?.studioHost;      // Apple Music's window, or Spotify's page around this one
const record = window.player3D;
record?.setGround(false);   // its shadow is part of the room
const warming = new URLSearchParams(location.search).has('warm');
const gl = canvas?.getContext('webgl2', { alpha:false, antialias:false, depth:false, stencil:false,
  powerPreference:'high-performance' });
if (!gl || !gl.getExtension('EXT_color_buffer_float')) {
  host?.postMessage('stage-unavailable');
  return;
}
gl.getExtension('OES_texture_float_linear');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// ---- The plaster ----------------------------------------------------------------
// The room is cast in one of the plasters of colours.js. In the light ones the drawings of the edit are
// pencil and ink on paper, in the dark ones they are chalk on black. Until somebody chooses, it is white
// or dark grey, as Windows is set. Apple Music keeps the choice for all of its pages and says it in
// the address, so the room is right from its first picture.
const plasters = window.plasterColours, MODE_KEY = 'studio-mode', darkWindows = matchMedia('(prefers-color-scheme: dark)');
const isMode = plasters.has;
const chosenMode = () => { try { const kept = localStorage.getItem(MODE_KEY); return isMode(kept) ? kept : null; } catch { return null; } };
const toldMode = new URLSearchParams(location.search).get('mode');
let mode = isMode(toldMode) ? toldMode : chosenMode() || (darkWindows.matches ? 'dark' : 'light');
document.documentElement.dataset.mode = mode;
// The bare wall in front of the room is of the same plaster.
const paintWall = () => { const wall = document.getElementById('wall'); if (wall) wall.style.background = `rgb(${plasters.tint(mode, plasters.dark(mode) ? [76, 74, 72] : [238, 237, 234])})`; };
paintWall();
// The theme says which room it is: the walls with the shards, or one of the stages (mainstage.js), where the
// cover is on the screens. It is kept in the same way.
const THEME_KEY = 'studio-theme', isTheme = id => plasters.rooms.includes(id), chosenTheme = () => { try { const kept = localStorage.getItem(THEME_KEY); return isTheme(kept) ? kept : null; } catch { return null; } };
const toldTheme = new URLSearchParams(location.search).get('theme');
let theme = isTheme(toldTheme) ? toldTheme : chosenTheme() || 'shards', wantedTheme = theme;
document.documentElement.dataset.theme = theme;
// As light: the white of the paper, dark grey plaster in full light, and letters of it, which are paler so that
// they can be read. White plaster is simply 1.
const PAPER = [1.10, 1.093, 1.074], DARK = [.0730, .0716, .0692], PALE = [.367, .360, .348];
const each = (a, b, f) => a.map((c, i) => f(c, b[i])), between = (a, b, part) => part <= 0 ? a : part >= 1 ? b : each(a, b, (c, d) => c+(d-c)*part);
// What a plaster is made of. `pale`: what is left of white light on it. `deep`: the dark plaster of the walls.
// `words`: the letters. `wash`: how it differs from its grey. `floor`: the black under the chalk.
function coatOf(id) {
  const dark = plasters.dark(id), linear = rgb => rgb.map(c => c/255 <= .04045 ? c/255/12.92 : ((c/255+.055)/1.055)**2.4);
  const washed = grey => each(linear(plasters.tint(id, grey)), linear(grey), (c, g) => c/g), wash = washed(dark ? [76, 74, 72] : [238, 237, 234]);
  return { dark, wash, pale:dark ? null : wash, deep:dark ? each(DARK, wash, (c, w) => c*w) : null, words:dark ? each(PALE, washed([162, 160, 158]), (c, w) => c*w) : between([1, 1, 1], wash, .35),
    sheet:each(PAPER, wash, (c, w) => c*w), floor:plasters.tint(id, [13, 13, 13]).map(c => c/13*.051) };
}

const LENS = 1.1;       // focal length, in window heights
const HORIZON = .593;   // from the top of the window
const EYE = 2;          // eye height

// ---- Quality ------------------------------------------------------------------
// Level 0 is the full picture. Every further level takes away what is noticed least: first
// points that are smoothed anyway, then size, softness and pace. A PC without a graphics card
// gets the last one. While it plays the page watches how long its pictures really take and
// moves one way or the other (watch, further down). A window of few points has less to lose.
//   points   of the stage at most          samples  smoothing of its edges
//   glow     its first size and its steps  rate     pictures a second at most
//   record   size, points and smoothing of the record, which is drawn every `turn` pictures
//   parts    the shadows of the letters take turns       small  half-size pictures of the walls
//   crowd    how many of the people before a stage come
const LEVELS = [
  { points:Infinity, samples:4, glow:[1, 6], rate:125, turn:1, crowd:1,   record:{ scale:1,   pixels:8e6,   samples:4 } },
  { points:3.7e6,    samples:4, glow:[1, 6], rate:76,  turn:1, crowd:1,   record:{ scale:.75, pixels:2.2e6, samples:4 } },
  { points:2.1e6,    samples:2, glow:[1, 6], rate:76,  turn:1, crowd:.85, record:{ scale:.6,  pixels:1.2e6, samples:4 }, parts:true },
  { points:1.3e6,    samples:2, glow:[1, 5], rate:76,  turn:1, crowd:.68, record:{ scale:.5,  pixels:.7e6,  samples:2 }, parts:true, small:true },
  { points:.85e6,    samples:2, glow:[2, 4], rate:38,  turn:1, crowd:.52, record:{ scale:.5,  pixels:.45e6, samples:2 }, parts:true, small:true },
  { points:.42e6,    samples:2, glow:[2, 4], rate:31,  turn:2, crowd:.40, record:{ scale:.5,  pixels:.28e6, samples:2 }, parts:true, small:true },
];
const graphics = (info => String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''))(gl.getExtension('WEBGL_debug_renderer_info'));
// A first guess from the name of the graphics card, until there is something to measure.
function guess() {
  if (/swiftshader|basic render|llvmpipe|software/i.test(graphics)) return 5;
  const least = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 2 ? 3 : 0;
  if (/intel/i.test(graphics) && !/\barc\b.*\d{3}/i.test(graphics)) return Math.max(least, /iris|\bxe\b|\barc\b/i.test(graphics) ? 2 : 3);
  if (/radeon\(tm\) (vega|r\d|graphics)|radeon graphics|radeon (hd|r[2-7])|adreno|mali/i.test(graphics)) return Math.max(least, 2);
  if (/geforce.*(\b[2-9]\d0m?\b|gt \d|gtx? (7[0-5]0|8\d0m|9[1-5]0)|mx ?\d)|quadro (k|m)\d/i.test(graphics)) return Math.max(least, 1);
  return least;
}
//   able   the best this card has shown: milliseconds for one point (weight, further down)
//   ease   how long it has to go well before a halved pace is tried in full again
const quality = { level:0, fixed:false, last:0, sum:0, count:0, late:0, calm:0, settle:0, raised:-1e9, place:'', heavy:9, able:Infinity, slow:false, ease:15000, kept:'' };
const told = new URLSearchParams(location.search).get('quality');
if (told !== null) Object.assign(quality, { level:Math.max(0, Math.min(LEVELS.length-1, Number(told) || 0)), fixed:true });
else {
  quality.level = guess();
  try {
    // What was found out last time still holds, as long as it is the same PC.
    const known = JSON.parse(localStorage.getItem('studio-quality') || 'null');
    if (known?.graphics === graphics && known.rules === 2 && LEVELS[known.level]) {
      quality.level = known.level;
      if (Date.now()-known.at < 3*864e5) quality.heavy = known.heavy ?? 9;
      quality.able = known.able || Infinity;
      quality.slow = Boolean(known.slow);
    }
  } catch {}
}
// Until a strong card has been measured, its name speaks for it.
if (quality.able === Infinity && /\brtx\b|\bgtx 1[06]|radeon rx|\barc\b.*\d{3}/i.test(graphics)) quality.able = 1.2e-6;
record?.setQuality?.(LEVELS[quality.level].record);

// ---- Small WebGL helpers ------------------------------------------------------
function program(vertex, fragment) {
  const result = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, '#version 300 es\nprecision highp float;\nprecision highp sampler2D;\nprecision highp sampler2DArray;\n'+source);
    gl.compileShader(shader);
    gl.attachShader(result, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(result);
  const uniforms = {};
  return {
    use() {
      if (!result.checked) {
        result.checked = true;
        if (!gl.getProgramParameter(result, gl.LINK_STATUS) && !gl.isContextLost()) {
          const logs = gl.getAttachedShaders(result).map(shader => gl.getShaderInfoLog(shader)).join('\n');
          throw new Error(gl.getProgramInfoLog(result)+'\n'+logs);
        }
        gl.useProgram(result);
        const noise = gl.getUniformLocation(result, 'uNoise');
        if (noise) gl.uniform1i(noise, NOISE_UNIT);
      }
      gl.useProgram(result);
    },
    at(name) { return name in uniforms ? uniforms[name] : uniforms[name] = gl.getUniformLocation(result, name); },
  };
}
// Random numbers for everything that is drawn by hand. They are always the same ones, and they
// keep a texture unit to themselves.
const NOISE_UNIT = 7;
{
  let seed = 20261;
  const values = Uint8Array.from({ length:256*256*2 }, () => (seed = seed*48271%2147483647)>>>8&255);
  gl.activeTexture(gl.TEXTURE0+NOISE_UNIT);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 256, 256, 0, gl.RG, gl.UNSIGNED_BYTE, values);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  gl.activeTexture(gl.TEXTURE0);
}
function clampTexture(kind=gl.TEXTURE_2D, small=gl.LINEAR) {
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, small], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(kind, name, value);
}
function target(width, height, { depth=false, samples=0, kind=gl.RGBA16F }={}) {
  const result = { width, height, framebuffer: gl.createFramebuffer() };
  gl.bindFramebuffer(gl.FRAMEBUFFER, result.framebuffer);
  if (samples) {
    result.color = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, result.color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, kind, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, result.color);
  } else {
    result.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, result.texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, kind, width, height);
    clampTexture();
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, result.texture, 0);
  }
  if (depth) {
    result.depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, result.depth);
    if (samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, width, height);
    else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, result.depth);
  }
  result.free = () => {
    gl.deleteFramebuffer(result.framebuffer);
    if (result.texture) gl.deleteTexture(result.texture);
    if (result.color) gl.deleteRenderbuffer(result.color);
    if (result.depth) gl.deleteRenderbuffer(result.depth);
  };
  return result;
}

// ---- The baked pictures -------------------------------------------------------
// Four grey tiles per picture: root of the light | for plaster the light that the crystals
// throw on it, for a crystal how much of its colour shows | worn plaster up to .45, crystal
// above | cover. They become the four channels of one texture layer. The last picture has a
// fifth tile, the room as a line drawing in four parts of half the size: how far it is to the
// nearest bold line | to the nearest fine line | chalk rubbed on up to .45, crystal above |
// what is there: the floor or one of the walls.
const LAYERS = 5;
const ROOMS = [{ name:'wide', aspect:64/27 }, { name:'screen', aspect:16/9 }];
const picture = async (name, kind='jpg', how={}) => {
  const response = await fetch('plaster/'+name+'.'+kind);
  if (!response.ok) throw new Error('missing picture '+name);
  return createImageBitmap(await response.blob(), { premultiplyAlpha:'none', colorSpaceConversion:'none', ...how });
};
let room = null, wantedRoom = null;
function chooseRoom() {
  const aspect = stage.width/stage.height, small = Boolean(LEVELS[quality.level].small);
  const best = ROOMS.reduce((a, b) => Math.abs(Math.log(aspect/b.aspect)) < Math.abs(Math.log(aspect/a.aspect)) ? b : a);
  // Pictures that are larger than needed may stay.
  if (wantedRoom?.best === best && (small || !wantedRoom.small)) return;
  const wanted = wantedRoom = { best, small };
  loadRoom(wanted).catch(error => {
    console.warn(error.message);
    if (wantedRoom !== wanted) return;
    wantedRoom = null;
    // Without the small copies the large ones do.
    if (small) loadRoom(wantedRoom = { best, small:false }).catch(() => { wantedRoom = null; });
  });
}
const freeRoom = one => { gl.deleteTexture(one.texture); gl.deleteTexture(one.tint); one.lines?.free(); one.map.free(); };
async function loadRoom(wanted) {
  const { best, small } = wanted, load = i => picture(best.name+'-'+i+(small ? '-small' : ''));
  // A strong PC unpacks them all at once, a weak one never holds more than one.
  const all = small ? null : Array.from({ length:LAYERS }, (_, i) => load(i));
  all?.forEach(one => one.catch(() => {}));
  const next = { aspect:best.aspect }, tint = picture(best.name+'-tint').catch(() => null);
  for (let i = 0; i < LAYERS; i++) {
    const image = await (all ? all[i] : load(i));
    if (wantedRoom !== wanted || gl.isContextLost()) {
      image.close();
      if (next.texture) gl.deleteTexture(next.texture);
      next.lines?.free();
      all?.slice(i+1).forEach(one => one.then(rest => rest.close(), () => {}));
      tint.then(rest => rest?.close());
      return;
    }
    addWall(next, image, i);
    image.close();
  }
  // Without it, as in an older copy of the pictures, every crystal has the first colour.
  const shares = await tint;
  if (wantedRoom !== wanted || gl.isContextLost()) { shares?.close(); gl.deleteTexture(next.texture); next.lines?.free(); return; }
  next.tint = gl.createTexture();
  bind(0, next.tint);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  if (shares) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, shares); shares.close(); }
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 0, 0]));
  clampTexture();
  const { texture, width, height } = next;
  bind(0, texture, gl.TEXTURE_2D_ARRAY);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  clampTexture(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  next.map = target(MAP.width, MAP.height, { kind:gl.RGBA8 });
  bind(0, texture, gl.TEXTURE_2D_ARRAY);
  mapShader.use();
  gl.uniform1i(mapShader.at('uRoom'), 0);
  fullScreen(next.map);
  bind(0, next.map.texture);
  for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST);
  if (room) freeRoom(room);
  room = next;
  sketched = -1;
  wake();
}
function addWall(next, image, i) {
  const tiles = gl.createTexture(), frame = gl.createFramebuffer();
  if (!i) Object.assign(next, { width:image.width, height:image.height/4 });
  const { width, height } = next;
  if (!i) {
    next.texture = gl.createTexture();
    bind(0, next.texture, gl.TEXTURE_2D_ARRAY);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1+Math.floor(Math.log2(Math.max(width, height))), gl.RGBA8, width, height, LAYERS);
  }
  bind(0, tiles);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image);
  for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, next.texture, 0, i);
  tileShader.use();
  gl.uniform1i(tileShader.at('uTiles'), 0);
  gl.uniform1i(tileShader.at('uHeight'), height);
  fullScreen({ framebuffer:frame, width, height });
  // The last picture also holds the room as a drawing, its four parts in a square or, in a small
  // picture, below one another. An older copy of it does not: then black stays plain.
  if (i === LAYERS-1 && image.height >= height*5) {
    const pile = image.height >= height*8, w = pile ? width : width/2, h = pile ? height : height/2;
    next.lines = target(w, h, { kind:gl.RGBA8 });
    bind(0, tiles);
    linesShader.use();
    gl.uniform1i(linesShader.at('uTiles'), 0);
    gl.uniform2iv(linesShader.at('uParts'), pile ? [0, height*4, 0, height*4+h, 0, height*4+h*2, 0, height*4+h*3] : [0, height*4, w, height*4, 0, height*4+h, w, height*4+h]);
    fullScreen(next.lines);
  }
  gl.deleteFramebuffer(frame);
  gl.deleteTexture(tiles);
}
// ---- Shaders -----------------------------------------------------------------
const screenVertex = `out vec2 vUv; void main() { vUv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.); gl_Position=vec4(vUv*2.-1.,0.,1.); }`;
const tileShader = program(screenVertex, `
uniform sampler2D uTiles; uniform int uHeight; out vec4 color;
void main() { ivec2 at=ivec2(gl_FragCoord.xy), down=ivec2(0,uHeight); color=vec4(texelFetch(uTiles,at,0).r,texelFetch(uTiles,at+down,0).r,texelFetch(uTiles,at+down*2,0).r,smoothstep(.03,.97,texelFetch(uTiles,at+down*3,0).r)); }`);
const linesShader = program(screenVertex, `
uniform sampler2D uTiles; uniform ivec2 uParts[4]; out vec4 color;
void main() { ivec2 at=ivec2(gl_FragCoord.xy); color=vec4(texelFetch(uTiles,at+uParts[0],0).r,texelFetch(uTiles,at+uParts[1],0).r,texelFetch(uTiles,at+uParts[2],0).r,texelFetch(uTiles,at+uParts[3],0).r); }`);
// The middle of a picture keeps its shape, so the circle around the record stays round; only
// the sides stretch to the window, and a little further: that far the nearest wall drifts.
const BEND = `float bend(float s) {
  float a=abs(s), keep=.60, wide=uAspect*.5+.016;
  return a<=keep||wide<=keep+.02?s:sign(s)*(keep+(a-keep)*(uBaked*.5-keep)/(wide-keep));
}`;
// Every crystal has one of the cover's four colours. The small picture says whose light falls on a
// place: the shares of the first three, the fourth has the rest. For light the four mix; the matrix
// holds how far the first three are from the fourth, and then the fourth, so one step does it. On a
// crystal only its own colour counts, sharp up to the edge.
const WHOSE = `
uniform mat4x3 uGem; uniform sampler2D uTint;
vec4 whose(float layer, vec2 at) { return vec4(textureLod(uTint,vec2(at.x,(layer+clamp(at.y,.0016,.9984))*.2),0.).rgb,1.); }
vec3 own(vec4 w) { w.w=max(0.,1.-w.x-w.y-w.z); w*=w; w*=w; float sum=dot(w,vec4(1.)); w.w=sum; return uGem*(w/sum); }`;
const gemMatrix = colours => colours.map((v, i) => i < 9 ? v-colours[9+i%3] : v);
// How low each wall reaches (in window heights from the top): below that there is only floor.
const LOW = [1, .725, .684, .661, .643];
// Everything that shades the floor: the record in front of the lamp and the letters standing on
// it. It is soft everywhere, so a quarter of the size is enough.
const floorShader = program(screenVertex, `
in vec2 vUv; out vec4 color;
uniform sampler2D uFoot, uCast, uRecord; uniform float uAspect;
uniform vec4 uRecordAt; uniform float uThere, uLooks;   // the record's outline, where it is (window heights), and whether it is
void main() {
  vec2 s=vec2((vUv.x-.5)*uAspect,1.-vUv.y); float z=EYES/max(s.y-HORIZONS,.01), c=1.;
  // The record floats HANG metres away: look from this point of the floor towards the lamp
  // and see how much of it is in the way. The shadow gets softer with the distance.
  vec3 at=vec3(s.x*z/LENSES,0.,z); float back=max(z-HANG,0.);
  vec2 on=vec2(at.x-back*.42,back*1.26); vec2 q=vec2(on.x*LENSES/HANG,HORIZONS-(on.y-EYEH)*LENSES/HANG);
  vec2 r=(q-uRecordAt.xy)/uRecordAt.zw; float dark=0.;
  if (z>HANG-1.2&&r.x>-.4&&r.x<1.4&&r.y>-.4&&r.y<1.4) {
    float size=(.035+.030*back)/uRecordAt.w;
    for (float k=0.;k<uLooks;k++) { float a=k*2.39996, w=sqrt((k+.5)/uLooks)*size; dark+=textureLod(uRecord,vec2(r.x+cos(a)*w,1.-r.y+sin(a)*w),clamp(log2(size*128./3.),0.,5.)).a; }
    dark/=uLooks;
  }
  // Its underside also keeps the light of the ceiling off the floor right below.
  vec2 under=vec2(s.x-uRecordAt.x-uRecordAt.z*.5,(z-HANG-.5)*.085)/vec2(uRecordAt.z*.40,.16);
  c*=1.-.62*dark*smoothstep(HANG-1.2,HANG+.4,z); c*=1.-.30*uThere*exp(-dot(under,under)*1.5);
  c*=(1.-.60*texture(uFoot,vUv).r)*(1.-.52*texture(uCast,vUv).r);
  color=vec4(c);
}`.replaceAll('EYES', (EYE*LENS).toFixed(2)).replaceAll('HANG', '10.').replaceAll('LENSES', LENS.toFixed(2)).replaceAll('HORIZONS', HORIZON.toFixed(3)).replaceAll('EYEH', EYE.toFixed(1)));
const FAR = [0, 17, 25, 34, 47], GAIN = [.64, 1, 1.24, 1.36, 1.40];
// The strokes of the trowel, made once. White plaster swallows them in its own light; on dark plaster a
// smooth wall without them would only be a grey area. Every stroke lies a little askew, so it catches the
// lamp in its own way, and the last one covers those before it. The picture repeats without a seam.
const SKIN = 1024;
const skinShader = program(screenVertex, `
in vec2 vUv; uniform sampler2D uNoise; out vec4 color;
vec3 some(vec2 cell, float k) { vec2 c=mod(cell,7.); vec3 q=fract(vec3(c.xyx+k*17.3)*vec3(.1031,.1030,.0973)+.13); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float soft(vec2 p) { return texture(uNoise,p/256.).r; }
void main() {
  vec2 p=vUv*7.; float top=-1., tone=0.;
  for (int j=-2;j<=2;j++) for (int i=-2;i<=2;i++) for (int k=0;k<4;k++) {
    vec2 cell=floor(p)+vec2(i,j); vec3 a=some(cell,float(k)), b=some(cell,float(k)+9.); if (b.x<=top) continue;
    float lean=(b.y-.5)*2.6+(k==3?1.5:0.); vec2 q=p-cell-a.xy; q=vec2(q.x*cos(lean)+q.y*sin(lean),q.y*cos(lean)-q.x*sin(lean)); q.y+=(a.z-.5)*.34*q.x*q.x;
    float wide=.20+.22*a.z, rough=(soft(vec2(q.x*23.+b.z*200.,k*31))-.5)*.07; vec2 far=vec2(abs(q.x)/(1.05+.5*b.z),(abs(q.y)+rough)/wide);
    if (far.x>=1.||far.y>=1.) continue;
    top=b.x; float end=smoothstep(1.,.55,far.x)*smoothstep(1.,.80,far.y);
    tone=((b.z-.5)*1.1+q.y/wide*(a.x-.5)*.9+(soft(vec2(q.x*5.+b.y*90.,q.y*150.+b.x*70.))-.5)*.75)*end+smoothstep(.87,1.,far.y)*sign(q.y)*.30*smoothstep(1.,.7,far.x);
  }
  color=vec4(.5+.30*tone);
}`);
let skin = null;
function trowel() {
  if (skin) return;
  skin = { texture:gl.createTexture(), framebuffer:gl.createFramebuffer(), width:SKIN, height:SKIN };
  bind(0, skin.texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1+Math.log2(SKIN), gl.R8, SKIN, SKIN);
  gl.bindFramebuffer(gl.FRAMEBUFFER, skin.framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, skin.texture, 0);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  skinShader.use();
  fullScreen(skin);
  bind(0, skin.texture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
}
// A small map of the room, made once: the first wall that has anything at a place, and the
// first one that hides everything behind it. It looks far enough around for the parallax.
const MAP = { width:160, height:90 };
const mapShader = program(screenVertex, `
in vec2 vUv; out vec4 color; uniform sampler2DArray uRoom;
void main() {
  float first=5., last=5.;
  for (int i=4;i>0;i--) {
    float most=0., least=1.;
    for (int x=-6;x<=6;x++) for (int y=-4;y<=4;y++) { float a=textureLod(uRoom,vec3(vUv+vec2(x,y)*vec2(.5)/vec2(${MAP.width}.,${MAP.height}.),float(i)),3.).a; most=max(most,a); least=min(least,a); }
    if (most>.0015) first=float(i);
    if (least>.998) last=float(i);
  }
  color=vec4(first/8.,last/8.,0.,1.);
}`);
const roomShader = program(screenVertex, `
in vec2 vUv; out vec4 color;
uniform sampler2DArray uRoom; uniform sampler2D uFloor, uShade, uMap;
uniform vec2 uCamera, uFine; uniform float uAspect, uBaked, uPower, uNight, uSkinFine; uniform vec3 uPale, uDeep; uniform sampler2D uSkin;
${BEND}${WHOSE}
vec3 on(float layer, vec2 s) { return vec3(bend(s.x)/uBaked+.5,s.y,layer); }
// Milky stone with a light inside, in a colour of the album. Its cut faces stay apart: the one turned
// away is deep in colour, the one towards the lamp nearly white along its edges, and the fine grain
// of the stone runs through all of them. Some of its light falls on the broken plaster around it.
// face: how dark and how light a facet can be on this wall. hold: on the dark walls further back the
// light beside a crystal must stay well below the crystal itself.
float beam;   // how much of this point is crystal
// The same room in dark plaster. Like the white one it has a single colour, and only the light makes a
// difference. In real dark plaster the depth of the room would sink into black, so the light is evened
// out from wall to wall, but not from crumb to crumb: every crack and joint stays as clear as it was.
vec3 night(vec4 t, vec3 at, float gain, float fine, float skin) {
  float broken=smoothstep(.37,.45,t.b); vec4 m=textureLod(uRoom,at,fine+mix(2.5,5.,broken)); float mean=m.r/max(m.a,.06);
  float wide=mean*mean*2.*gain, crumb=clamp((t.r*t.r*2.*gain+.0008)/(wide+.0008),.15,2.5);
  return uDeep*pow(max(wide,.0010),.50)*pow(crumb,mix(.85,1.15,broken))*(1.+skin*(1.-broken));
}
// skin: the strokes of the trowel here, seen only on dark plaster.
vec3 light(vec4 t, vec3 at, float gain, float power, vec2 face, float hold, float fine, float skin) {
  beam=smoothstep(.03,.97,(t.b-.45)/.55); float worn=min(1.,t.b/.45), lamp=t.r*t.r*2.*gain, spill=t.g*t.g*4.*(1.-beam)*(1.-beam);
  spill*=spill/(spill+.035); spill/=1.+hold*spill;
  vec3 plaster=lamp*vec3(1.,1.-.006*worn,1.-.022*worn)*uPale;
  if (uNight>0.) { plaster=mix(plaster,night(t,at,gain,fine,skin),uNight); spill*=1.-.66*uNight; }
  // Most of the plaster is far from every crystal.
  if (beam<=0.&&spill<.0010) return plaster;
  vec4 w=whose(at.z,at.xy); vec3 gem=uGem*w;
  // On the plaster the colour lies like light: every crumb keeps its own shade under it.
  plaster=plaster*mix(vec3(1.),gem/max(gem.r,max(gem.g,gem.b)),.62*spill/(spill+.55))+gem*spill*power*(.16+1.00*min(lamp,1.));
  if (beam<=0.) return plaster;
  float facet=clamp((t.r-face.x)/(face.y-face.x),0.,1.15), deep=smoothstep(.40,.85,t.g), edge=facet*facet*facet;
  // The longer the way through the stone, the fuller the colour: yellow turns to amber, not to olive.
  gem=own(w); gem*=mix(vec3(1.),gem,.50*max(0.,1.-facet));
  return mix(plaster,(gem*(.25+.72*facet+.12*deep)+vec3(.008+.38*edge))*(.55+.80*power),beam);
}
void main() {
  vec2 s=vec2((vUv.x-.5)*uAspect,1.-vUv.y), eye=vec2(uCamera.x,-uCamera.y)*LENSES; vec3 c=vec3(0.); float left=1., stone=0.;
  // How finely the picture has to be read here: the sides are stretched.
  float fine=abs(s.x)>.60?uFine.y:uFine.x;
  // The nearest wall comes first. What it hides is never looked at, and neither is a wall that
  // has nothing here.
  vec2 there=texture(uMap,vec2(bend(s.x)/uBaked+.5,s.y)).rg*8.; float first=floor(there.x+.02), last=ceil(there.y-.02);
  ${[1, 2, 3, 4].map(i => `if (first<=${i}.&&last>=${i}.&&left>=.002&&s.y<${(LOW[i]+.002).toFixed(4)}) {
    vec3 at=on(${i}.,s+eye*${(1/FAR[i]).toFixed(6)}); vec4 t=textureLod(uRoom,at,fine);
    if (t.a>.003) {
      float skin=uNight>0.?textureLod(uSkin,vec2(at.x*uBaked,at.y)*${(1.15*FAR[i]/17).toFixed(3)}+${(i*.37).toFixed(2)},uSkinFine+${Math.log2(FAR[i]/17).toFixed(2)}).r*2.-1.:0.;
      c+=light(t,at,${GAIN[i].toFixed(2)},uPower,${i === 1 ? 'vec2(.34,.68),0.' : 'vec2(.235,.335),2.4'},fine,skin*${[0, .30, .26, .22, .18][i]})*t.a*left; if (beam>0.) stone+=beam*t.a*left; left*=1.-t.a;
    }
  }`).join('\n  ')}
  if (left>=.002&&s.y>HORIZONS) {
    // The lamp makes a pool of light around the record.
    vec2 pool=vec2(s.x*.92,(s.y-.80)*1.5);
    float far=max(s.y-HORIZONS,.012)/EYES, shaded=texture(uFloor,vUv).r, skin=0.;
    vec3 at=on(0.,s+eye*min(far,1./1.2)); vec4 t=textureLod(uRoom,at,fine);
    if (uNight>0.) {
      float z=1./far; skin=(textureLod(uSkin,vec2((s.x+eye.x*far)*z/LENSES,z)*.24,uSkinFine+log2(max(z*sqrt(z)*.052,.05))).r*2.-1.)*.24*smoothstep(26.,9.,z);
      t.b*=1.-uNight; shaded*=mix(1.,sqrt(shaded),uNight);
    }
    c+=light(t,at,${GAIN[0].toFixed(2)}*mix(mix(.62,.40,uNight),1.,exp(-dot(pool,pool))),uPower,vec2(0.,1.),5.,fine,skin)*shaded*left;
  }
  // The letters throw a soft shadow on everything behind them.
  c*=1.-.55*texture(uShade,vUv+vec2(-.0105/uAspect,.0150)).r;
  // The last step has to know where a crystal is; letters in front of it cover this up again.
  color=vec4(c,1.-stone);
}`.replaceAll('EYES', (EYE*LENS).toFixed(2)).replaceAll('LENSES', LENS.toFixed(2)).replaceAll('HORIZONS', HORIZON.toFixed(3)));
// A soft blur. Every look lies between two points and takes both.
const blurShader = program(screenVertex, `
in vec2 vUv; uniform sampler2D uImage; uniform vec2 uStep; out vec4 color;
void main() {
  float sum=texture(uImage,vUv).r;
  sum+=(texture(uImage,vUv+uStep*1.444).r+texture(uImage,vUv-uStep*1.444).r)*1.6685;
  sum+=(texture(uImage,vUv+uStep*3.3717).r+texture(uImage,vUv-uStep*3.3717).r)*.8104;
  sum+=(texture(uImage,vUv+uStep*5.3046).r+texture(uImage,vUv-uStep*5.3046).r)*.2206;
  color=vec4(sum/6.3990);
}`);
const copyShader = program(screenVertex, `
in vec2 vUv; uniform sampler2D uImage; out vec4 color; void main() { color=vec4(texture(uImage,vUv).rgb,1.); }`);
// A picture as if its plaster were grey. The colour of the plaster, and every paler one between it and white,
// leaves no trace; what is left are the crystals (stone), their light and the cover. uWash is that colour.
const PLAIN = `
uniform vec3 uWash;
vec3 plain(vec3 c, float stone) {
  const vec3 eye=vec3(.25,.60,.15); float grey=dot(uWash,eye), l=dot(c,eye); vec3 p=uWash-grey; float far=dot(p,p);
  return far<1e-5?c:c-p*clamp(dot(c-l,p)/far,0.,1.15*l/grey)*(1.-stone);
}`;
const downShader = program(screenVertex, `
in vec2 vUv; uniform sampler2D uImage; uniform vec2 uTexel; uniform float uFirst, uPaint; out vec4 color;${PLAIN}
vec3 tap(vec2 o) {
  vec4 t=texture(uImage,vUv+o*uTexel); vec3 c=min(t.rgb,vec3(12.));
  // Only colour glows: plaster never does, nor does chalk (marked in the alpha).
  if (uFirst>.5) { vec3 n=plain(c,1.-min(t.a,1.)); float peak=max(n.r,max(n.g,n.b)), low=min(n.r,min(n.g,n.b)); c*=smoothstep(mix(.10,.22,uPaint),mix(.62,1.1,uPaint),peak)*mix(smoothstep(.22,.62,(peak-low)/max(peak,1e-4)),1.,uPaint*.5)*(1.-.85*clamp(t.a-1.,0.,1.)); }
  return c;
}
void main() {
  vec3 c=tap(vec2(0.))*.25+(tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.125
    +(tap(vec2(-2.,0.))+tap(vec2(2.,0.))+tap(vec2(0.,-2.))+tap(vec2(0.,2.)))*.0625;
  color=vec4(c,1.);
}`);
const upShader = program(screenVertex, `
in vec2 vUv; uniform sampler2D uImage; uniform vec2 uTexel; uniform float uPower; out vec4 color;
void main() {
  vec3 c=texture(uImage,vUv).rgb*4.;
  for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) if (x!=0||y!=0)
    c+=texture(uImage,vUv+vec2(x,y)*uTexel).rgb*(x==0||y==0?2.:1.);
  color=vec4(c/16.*uPower,1.);
}`);
const finishShader = program(screenVertex, `
in vec2 vUv; uniform sampler2D uImage, uBloom; uniform vec2 uSize; uniform float uPunch, uBlack, uPaper, uNight; uniform vec3 uInk, uFloor; out vec4 color;${PLAIN}
void main() {
  vec4 image=texture(uImage,vUv); vec3 c=image.rgb; vec2 q=(vUv-vec2(.5,.52))*vec2(1.,.86);
  c*=1.-.10*smoothstep(.34,.86,length(q))*(1.-uBlack);
  // Paper is only paper: nothing on it glows.
  if (uPaper*uBlack<.5) {
  // What glows also colours the wall in front of it: on white plaster more light alone would not show.
  // The light lies around a crystal and not on it, where it would wash out the cut faces.
  vec3 glow=texture(uBloom,vUv).rgb; float most=max(glow.r,max(glow.g,glow.b));
  float around=1.-.90*max(1.-image.a,0.)*(1.-uBlack);
  c=c*mix(vec3(1.),glow/max(most,1e-4),min(.52,most*around*.95)*(1.-uBlack))+glow*(around*mix(.52,.62,uBlack));
  }
  // A look back at the room between two cuts: the same picture, printed much harder. Between two white
  // drawings it is bleached, and only its light is left; the ink on it stays black. Dark plaster stays dark
  // in it: its light and shade move apart, and the words turn as white as the chalk before and after them.
  if (uPunch>0.) {
    float l=dot(c,vec3(.25,.60,.15)), stone=1.-min(image.a,1.); vec3 n=plain(c,stone);
    vec3 print=mix(vec3(BLEACH)*(1.-stone*.9),vec3(1.9,1.89,1.87),smoothstep(.02,.62,l)*(1.-stone*.5))*mix(uWash,vec3(1.),stone)+(n-l)*1.6;
    if (uNight>0.) {
      float full=max(n.r,max(n.g,n.b)), dye=smoothstep(.15,.45,(full-min(n.r,min(n.g,n.b)))/max(full,1e-4));
      print=mix(print,mix(mix(mix(uInk*.002+.008,vec3(.112,.110,.106)*uWash,smoothstep(.014,.084,l)),vec3(1.5,1.49,1.46),smoothstep(.12,.31,l))+(n-l)*1.4,c*1.3,max(stone,dye)),uNight);
    }
    print=mix(print,c,clamp(image.a-1.,0.,1.));
    c=mix(c,max(print,0.),uPunch*.86);
  }
  float peak=max(c.r,max(c.g,max(c.b,1e-5))), level=peak<.7?peak:.7+.3*(1.-exp((.7-peak)/.3));
  c=mix(c/peak*level,vec3(level),.75*smoothstep(1.6,5.,peak));
  c=pow(c,vec3(1./2.2));
  c=mix(c,max(c,uFloor),uBlack*(1.-uPaper));
  // Half a step of fixed ordered dither keeps soft shadows free of bands.
  float d=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  color=vec4(c+d/255.,1.);
}`.replace('BLEACH', '.64,.635,.62'));
const HAND = `
float hash(vec2 p) { vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
uniform sampler2D uNoise;   // random numbers, made once (gallery.js)
float soft(vec2 p) { vec2 i=floor(p), f=fract(p); return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).r; }
vec2 pair(vec2 p) { vec2 i=floor(p), f=fract(p); return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).rg; }`;
// Chalk on black, or pencil on paper. A line has the same strength for the eye on both: what
// it adds to the black it takes from the white. `over` lays a stroke on what is there already.
const SHEET = `
uniform float uPaper; uniform vec3 uSheet;
vec3 pencil(float x) { return uSheet*pow(vec3(1.-.90*pow(clamp(x,0.,1.),.58)),vec3(2.2,2.2,2.17)); }
vec3 crayon(vec3 ink, float thick) { return uSheet*pow(clamp(ink,.015,1.),vec3(thick)); }
vec3 over(vec3 c, float x) { return uPaper>.5?min(c,pencil(x)):max(c,vec3(.92,.90,.84)*x); }`;
// The room as a drawing, for the pictures of the edit between the lit ones: loose lines along every
// broken edge, thinner and fainter with the distance, strokes hatched on where the plaster is
// worn, and the crystals in the album's colours. It lies exactly on the lit room.
const sketchShader = program(screenVertex, `
in vec2 vUv; uniform sampler2D uLines, uRecord; uniform vec4 uRecordAt, uHand; uniform vec2 uCamera; uniform float uAspect, uBaked, uHeight, uSeed, uRun, uGrown; out vec4 color;
${BEND}${WHOSE}${HAND}${SHEET}
vec4 lines(vec2 s) { return textureLod(uLines,vec2(bend(s.x)/uBaked+.5,s.y),0.); }
vec2 shake(vec2 p, float seed, float size) { return ((pair(p*11.+seed)-.5)+(pair(p*37.+seed)-.5)*.40)*size; }
float record(vec2 p, float level) { vec2 r=(p-uRecordAt.xy)/uRecordAt.zw, o=abs(r-.5); return textureLod(uRecord,vec2(r.x,1.-r.y),level).a*(1.-smoothstep(.5,.62,max(o.x,o.y))); }
void main() {
  vec2 s=vec2((vUv.x-.5)*uAspect,1.-vUv.y), eye=vec2(uCamera.x,-uCamera.y)*${LENS.toFixed(2)}; float px=1./uHeight;
  // What is there, from the back wall (1) to the front wall (4), and how far that moves when the head does.
  float at=lines(s+eye*.047).a*5., near=clamp((at-1.)/3.,0.,1.); bool ground=at<.5;
  vec2 q=s+eye*(ground?max(s.y-HORIZON,.012)/EYES:.0213+.0081*clamp(at-1.,0.,1.)+.0106*clamp(at-2.,0.,1.)+.0188*clamp(at-3.,0.,1.));
  vec4 here=lines(q); float strong=ground?.60:mix(.42,1.,near), shard=smoothstep(.465,.49,here.b);
  bool paper=uPaper>.5; vec3 c=vec3(0.);
  // On paper the pencil has rubbed a soft tone over the walls behind the opening, more with every one.
  if (paper) c=uSheet*(1.-(ground?0.:1.-near)*SHADE*(.80+.40*soft(vec2(dot(s,vec2(.83,-.56))*5.,dot(s,vec2(.56,.83))*46.)+uRun)));
  vec3 bare=c;
  // Most of the paper stays empty, so every step first looks whether anything is near.
  // Hatching: short fine strokes, brightest along the broken edge, in a direction of its own on
  // every wall. The hand gets further with every drawing.
  if (here.b>.01||here.g<.25||here.r<.15) {
    float blue=lines(q+shake(s,uSeed,.005)).b, gem=smoothstep(.49,.56,blue), facet=clamp((blue-.55)/.45,0.,1.), worn=smoothstep(.12,.32,blue)*(1.-gem);
    float lean=.76+.20*sin((floor(at+.5)+shard)*2.1)+.26*(hash(vec2(uRun,2.))-.5)+.04*hash(vec2(uSeed,5.)), down=dot(s,vec2(cos(lean),-sin(lean))), across=dot(s,vec2(sin(lean),cos(lean)));
    float line=across*122.+(soft(vec2(down*4.,across*11.)+uSeed*3.1)-.5)*1.7+uSeed, id=floor(line), dry=soft(vec2(down*17.+hash(vec2(id,uSeed))*40.,id*3.7));
    float stroke=(1.-smoothstep(.10,.27,abs(fract(line)-.5)+(dry-.5)*.26))*smoothstep(.20,.42,dry)*step(hash(vec2(id,uRun)),uGrown);
    c=over(c,worn*strong*stroke*uHand.y*mix(1.35,.55,smoothstep(0.,1.,here.r)));
    if (gem>0.) {
      vec3 stone=own(whose(ground?0.:5.-floor(at+.5),vec2(bend(q.x)/uBaked+.5,q.y)));
      // On paper it is crayon: thick where the crystal is dark, thinner on its bright facets.
      c=mix(c,paper?crayon(stone,mix(1.45,.62,facet*facet)*(.62+.38*stroke)):(stone*(.18+1.35*facet*facet)+.10*facet*facet*facet)*(.66+.50*stroke),gem);
    }
  }
  // Loose strokes along the edges, drawn two or three times over.
  if (here.r<.6) for (int i=0;i<3;i++) {
    float k=float(i); if (k*.42>uGrown) break;
    if (here.r*.050>(i==0?.0066:i==1?.0172:.0204)*uHand.w+.0018+px*2.) continue;
    vec2 slip=(i==0?vec2(0.):i==1?vec2(.0046,-.0030):vec2(-.0034,-.0052))*uHand.w;
    float away=lines(q+slip+shake(s,uSeed+11.+k*23.,(.0062+.0036*k)*uHand.w)).r*.050; if (away>.0016+px*2.) continue;
    float wide=max(px*.55,.00060*(.55+.50*strong+.95*soft(s*17.+uSeed+k*5.))), gaps=smoothstep(k==0.?.14:.40,k==0.?.22:.48,soft(s*7.+uRun*1.3+k*9.));
    c=over(c,strong*.72*(1.-smoothstep(wide,wide+px*1.2,away))*gaps*(k==0.?1.:uHand.x)*(.66+.50*soft(s*21.+uSeed*1.7+k*3.)));
  }
  // Joints, holes, rubble and the edges of the crystals are thin.
  if (here.g<.35) {
    float away=lines(q+shake(s,uSeed+83.,mix(.0046,.0022,shard))).g*.030, slim=max(px*.42,.00040);
    c=over(c,(1.-smoothstep(slim,slim+px*1.15,away))*mix(smoothstep(.26,.36,soft(s*11.+uRun*2.1+5.)),1.,shard)*mix(strong*.36,.86,shard)*(.70+.45*soft(s*19.+uSeed*1.9)));
  }
  // The shadow of the record on the floor, in flat strokes.
  if (s.y>HORIZON) {
    float z=EYES/max(s.y-HORIZON,.01), back=max(z-HANG,0.); vec2 on=vec2(s.x*z/LENSES-back*.42,back*1.26);
    float dark=record(vec2(on.x*LENSES/HANG,HORIZON-(on.y-EYEH)*LENSES/HANG),2.6)*smoothstep(HANG-1.2,HANG+.4,z);
    if (dark>.25) {
      float row=s.y*105.+(soft(vec2(s.x*3.,s.y*24.)+uSeed)-.5)*1.5+uSeed; row=1.-smoothstep(.08,.24,abs(fract(row)-.5)+(soft(vec2(s.x*11.,floor(row)*3.1)+uSeed)-.5)*.46);
      c=over(c,row*smoothstep(.25,.75,dark)*uHand.z);
    }
  }
  // The drawing keeps clear of the record.
  c=mix(c,bare,.94*smoothstep(.03,.42,record(s,3.4)));
  color=vec4(c,1.);
}`.replace('SHADE', '.22').replaceAll('EYES', (EYE*LENS).toFixed(2)).replaceAll('HANG', '10.').replaceAll('LENSES', LENS.toFixed(2)).replaceAll('HORIZON', HORIZON.toFixed(3)).replaceAll('EYEH', EYE.toFixed(1)));
// The record as a drawing, for the same pictures.
const drawnShader = program(`
uniform vec4 uPlace; out vec2 vUv; void main() { vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vUv=q; gl_Position=vec4(uPlace.xy+q*uPlace.zw,0.,1.); }`, `
in vec2 vUv; uniform sampler2D uImage; uniform vec2 uTexel; uniform vec3 uInk, uSecond; uniform float uSeed, uRun; uniform vec3 uLook; uniform vec2 uCast; out vec4 color;${HAND}${SHEET}
// uCast: a record of dark plaster is read as if it were the white one.
float tone(vec2 p) { vec4 t=texture(uImage,p); return pow(clamp(dot(t.rgb,vec3(.3,.55,.15)),0.,1.),.62)*uCast.x+t.a*(.55+uCast.y); }
void main() {
  vec2 q=vUv*9.; vec2 p=vUv+(pair(q+uSeed)-.5)*.013+(pair(q*4.+uSeed)-.5)*.004;
  vec4 t=texture(uImage,p); float a=t.a, l=clamp(pow(clamp(dot(t.rgb,vec3(.3,.55,.15))/max(a,.05),0.,1.),.62)*uCast.x+uCast.y,0.,1.);
  vec2 e=uTexel*(1.7+1.1*uPaper); float gx=tone(p+vec2(e.x,0.))-tone(p-vec2(e.x,0.)), gy=tone(p+vec2(0.,e.y))-tone(p-vec2(0.,e.y));
  float edge=smoothstep(.10,.30,length(vec2(gx,gy)));
  float lean=mix(.3,1.2,hash(vec2(uSeed,2.))); vec2 along=vec2(cos(lean),sin(lean)); float across=dot(vUv,vec2(-along.y,along.x)), down=dot(vUv,along), dry=soft(vec2(down*24.,across*130.)+uSeed);
  float lit=smoothstep(.24,.50,l+(dry-.5)*.20), high=smoothstep(.58,.76,l+(dry-.5)*.16);
  // The pale plaster is hatched with chalk, never a solid patch of light: many fine strokes
  // that waver and break off, so that every place stays as bright as it was.
  float stroke=across*84.+(soft(vec2(down*6.,across*17.)+uSeed*3.1)-.5)*1.1+uSeed;
  float chalk=1.-smoothstep(.20,.40,abs(fract(stroke)-.5)+(soft(vec2(down*24.,floor(stroke)*3.7)+uSeed)-.5)*.42);
  float fill=smoothstep(.45,.75,a)*uLook.x*mix(1.,lit,uLook.z), broken=step(uLook.y,soft(q*2.1+uRun*1.7)), pen=edge*broken;
  if (uPaper>.5) {
    // On paper the plaster is the paper itself, with a few pencil strokes on it, and the record is crayon.
    float rubbed=soft(vec2(down*7.,across*150.)+uSeed*2.3)*.62+soft(vec2(down*31.,across*310.)+uSeed)*.38;
    vec3 c=crayon(mix(uSecond,uInk,lit),fill*mix(1.25,.95,lit)*(.30+.80*smoothstep(.20,.66,rubbed)));
    c=mix(c,pencil(chalk*fill*(.045+.10*smoothstep(.95,.70,l))),high); c=mix(c,pencil(.90),pen);
    float whole=max(max(fill,pen),smoothstep(.10,.60,a)); color=vec4(c*whole,whole); return;
  }
  const vec3 LINE=vec3(.92,.90,.84); vec3 c=mix(uSecond*.55,uInk,lit)*(.72+.45*dry); c=mix(c,LINE*(.05+.80*chalk),high);
  c*=fill; c=mix(c,LINE,pen); fill=max(fill,pen);
  // Nothing of the room shows through it.
  color=vec4(c,max(fill,smoothstep(.10,.60,a)));
}`);

// The record's outline, much smaller: sixteen looks at the picture for every point of it.
const outlineShader = program(screenVertex, `
in vec2 vUv; uniform sampler2D uImage; uniform float uThere; out vec4 color;
void main() { float a=0.; for (int x=0;x<4;x++) for (int y=0;y<4;y++) a+=texture(uImage,vUv+(vec2(x,y)-1.5)/512.).a; color=vec4(0.,0.,0.,smoothstep(.05,.7,a/16.)*uThere); }`);
const easeInOut = t => t*t*(3-2*t);
// ---- Stage state -------------------------------------------------------------
// The art rectangle is where Apple's player puts the cover, in CSS pixels.
const stage = { width:0, height:0, dpr:1, art:null, focus:0, focusTarget:0 };
const FOCUS_TIME = .62; // seconds from one mode to the other
const camera = { x:0, y:0 };
// The four colours of the crystals one after another, as light; the first is the cover's strongest.
// Covers without colour leave them clear.
const CLEAR = [.60, .68, .76], four = one => [...one, ...one, ...one, ...one];
const gem = { now:four(CLEAR), from:four(CLEAR), to:four(CLEAR), start:-1e9 };
let targets, pulse = 0, power = 0;
// night: how far the room has turned dark, from 0 to 1. paper: whether the drawings are on paper.
const DUSK = .95;       // seconds from one plaster to the other
let last = mode, next = mode, way = 1, night, paper = !plasters.dark(mode);        // what the room was, what it turns into, and how far
const coat = {};        // what it is made of now
function mix() {
  const from = coatOf(last), to = coatOf(next), part = easeInOut(way), of = name => between(from[name] || to[name] || (name === 'deep' ? DARK : [1, 1, 1]), to[name] || from[name] || (name === 'deep' ? DARK : [1, 1, 1]), part);
  night = +from.dark+(to.dark-from.dark)*part;
  Object.assign(coat, { pale:of('pale'), deep:of('deep'), words:of('words'), sheet:to.sheet, floor:to.floor });
  coat.wash = between(coat.pale, each(coat.deep, DARK, (c, d) => c/d), night);
}
mix();
// The words on the main stage: where they stand and how high they are at most, in window heights, and what stays free
// beside them. Title, timeline and buttons take the same room at the lower edge of every window (in Spotify a little
// more), so in a low one the words stand further back.
const HUD = window.parent !== window ? 196 : 160;
// In the square the screens say the words, so none are built.
const groundNow = () => theme === 'building' ? { silent:true, walls:[] } : theme === 'globe' ? window.createGlobe.groundOf(Math.max(innerWidth, 1)/Math.max(innerHeight, 1), { LENS, EYE, HORIZON }) : window.createMainStage.groundOf(theme, Math.max(innerWidth, 1)/Math.max(innerHeight, 1), { LENS, EYE });
const mains = {};      // the stages that were opened, by name
let main = null, closing = 0;
const onStage = () => theme !== 'shards';
stage.ground = onStage() ? groundNow() : null;
const lyrics = window.createGalleryLyrics(gl, { program, LENS, HORIZON, EYE, stage, reducedMotion });

function artRect() {
  const { width:w, height:h, art } = stage;
  if (art) return art;
  // Same proportions as Apple's own layout, for a page opened by itself.
  const size = Math.min(800/1080*h, w*.62);
  return { x:(w-size)/2, y:80/1080*h, width:size, height:size*786/800 };
}
let modelPlace = null;
function placeModel() {
  const art = artRect(), width = art.width*1.04, height = art.height*1.04, focus = easeInOut(stage.focus);
  const left = art.x+art.width/2-width/2, top = art.y+art.height/2-height/2, down = stage.height*(.02+.028*focus), grow = 1+.17*focus;
  Object.assign(model.style, { left:left+'px', top:top+'px', width:width+'px', height:height+'px',
    transform:`translateY(${down.toFixed(2)}px) scale(${grow.toFixed(4)})` });
  modelPlace = { x:left+width/2-width*grow/2, y:top+down+height/2-height*grow/2, width:width*grow, height:height*grow };
}
function resize() {
  const width = innerWidth, height = innerHeight, dpr = Math.min(devicePixelRatio||1, 2);
  if (!width || !height) return false;
  if (width === stage.width && height === stage.height && dpr === stage.dpr && stage.level === quality.level && stage.theme === theme && targets) return true;
  Object.assign(stage, { width, height, dpr, level:quality.level, theme, ground:onStage() ? groundNow() : null });
  const { points, samples, glow:[start, steps] } = LEVELS[quality.level], fine = Math.min(dpr, Math.sqrt(points/(width*height)));
  canvas.width = Math.round(width*fine);
  canvas.height = Math.round(height*fine);
  if (targets) for (const item of Object.values(targets).flat()) item.free();
  const w = canvas.width, h = canvas.height, half = [Math.ceil(w/2), Math.ceil(h/2)], quarter = [Math.ceil(w/4), Math.ceil(h/4)];
  // The square has pictures of its own (square.js).
  targets = theme === 'building' || theme === 'globe' ? {} : {
    scene: target(w, h, { depth:true, samples:Math.min(samples, gl.getParameter(gl.MAX_SAMPLES)) }),
    flat: target(w, h),
    // Only the room with the shards has shadows of the words, a bare floor and drawings of itself. Only a stage has beams of light.
    ...(onStage() ? { beams:target(...half, { kind:gl.R11F_G11F_B10F }) } : {
      sketch: target(w, h, { kind:gl.R11F_G11F_B10F }),
      under: target(...half, { kind:gl.R8 }), spare: target(...quarter, { kind:gl.R8 }),
      foot: target(...quarter, { kind:gl.R8 }), cast: target(...quarter, { kind:gl.R8 }), shade: target(...quarter, { kind:gl.R8 }),
      floor: target(...quarter, { kind:gl.R16F }),
    }),
    bloom: Array.from({ length:steps }, (_, i) => target(Math.max(2, w>>(i+start)), Math.max(2, h>>(i+start)), { kind:gl.R11F_G11F_B10F })),
  };
  sketched = -1;
  if (onStage()) openStage(theme).catch(() => {}); else chooseRoom();
  placeModel();
  lyrics.resize?.();
  return true;
}
// The other room is fetched first. Then the wall closes for a moment, as when the player opens, and behind it
// one room takes the place of the other.
async function openStage(name) {
  const one = mains[name] ??= ({ building:window.createSquare, globe:window.createGlobe }[name] ?? window.createMainStage)(gl, { program, bind, clampTexture, screenVertex, LENS, HORIZON, EYE, fullScreen, picture, wake, target, NOISE:NOISE_UNIT, font:lyrics.font }, name);
  if (name === theme) main = one;
  if (accent?.image && one.art.image !== accent.image) one.setCover(accent.image);
  one.empty(!accent?.image || window.gallery?.empty);
  return one.load(Boolean(LEVELS[quality.level].small));
}
function dress() {
  document.documentElement.dataset.theme = theme;
  record?.setSuspended(onStage());
  if (onStage()) record?.finishHandoff();
  drawnPicture = sketched = -1;
  tellHint();
}
const CLOSE = 440;      // milliseconds that the wall takes
// The wall that closes and the one that opens are a turn of the light each. So the cuts rest from the wish until the
// new room stands open, and the wall waits until the last cuts are long enough ago: at most a second.
let leaving = 0, opened = -Infinity;
const mayTurn = now => lyrics.turnRoom(now, CLOSE) || now-leaving > 3000;
function changeTheme(now) {
  if (theme === wantedTheme && !closing) { leaving = 0; return; }
  wake();
  const shards = wantedTheme === 'shards', there = shards ? room : mains[wantedTheme]?.ready();
  if (!there) { if (shards) chooseRoom(); else { const name = wantedTheme; openStage(name).catch(() => { if (wantedTheme === name) wantedTheme = theme; }); } return; }
  leaving ||= now;
  if (!closing) { if (mayTurn(now)) { leaving = closing = now; document.body.classList.remove('open'); } return; }
  if (theme !== wantedTheme) {
    if (now-closing < CLOSE) return;
    theme = wantedTheme;
    closing = now;
    main = mains[theme] ?? null;
    dress();
    // Only the room that is seen is kept.
    if (onStage()) { if (room) freeRoom(room); room = wantedRoom = null; }
    for (const one of Object.values(mains)) if (one !== main) one.free();
  } else if (now-closing > 90 && mayTurn(now)) { leaving = closing = 0; opened = now; openRoom(); }
}
function viewMatrix(mirrored, lens=LENS, turn=[0, 0]) {
  const { width:w, height:h } = stage, near = 1, far = 6000;
  const fx = 2*lens*h/w, fy = 2*lens, sy = 1-2*HORIZON, side = mirrored ? -1 : 1;
  const a = (far+near)/(far-near), b = -2*far*near/(far-near);
  return new Float32Array([fx,0,0,0, 0,fy*side,0,0, turn[0],sy+turn[1],a,1, -camera.x*fx, -(EYE+camera.y)*fy, b, 0]);
}
function gemNow(now) {
  const e = easeInOut(Math.max(0, Math.min(1, (now-gem.start)/1400)));
  for (let i = 0; i < 12; i++) gem.now[i] = gem.from[i]+(gem.to[i]-gem.from[i])*e;
  return gem.now;
}
function setAccent(rgb, now=performance.now(), grey=false, colours=null) {
  gem.from = [...gemNow(now)];
  // Equally strong whatever the hue, and clear quartz for covers without colour.
  const light = colour => { const linear = colour.map(c => Math.pow(Math.max(0, Math.min(1, c)), 2.2)), peak = Math.max(...linear, .001); return linear.map(c => c/peak*.95+.012); };
  gem.to = grey ? four(CLEAR) : colours?.length === 4 ? colours.flatMap(light) : four(light(rgb));
  gem.start = now;
}
const inks = (scale, lift, from=0, to=12) => gem.now.slice(from, to).map(c => c*scale+lift);

const nothing = gl.createVertexArray();
function fullScreen(output) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, output ? output.framebuffer : null);
  gl.viewport(0, 0, output ? output.width : canvas.width, output ? output.height : canvas.height);
  gl.bindVertexArray(nothing);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function bind(unit, texture, kind=gl.TEXTURE_2D) {
  gl.activeTexture(gl.TEXTURE0+unit);
  gl.bindTexture(kind, texture);
}
function begin(output, color=true, depth=false, ground=[0, 0, 0, 0]) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, output.framebuffer);
  gl.viewport(0, 0, output.width, output.height);
  gl.disable(gl.BLEND);
  gl.depthMask(true);
  gl.clearDepth(1);
  gl.clearColor(...ground);
  if (color || depth) gl.clear((color ? gl.COLOR_BUFFER_BIT : 0) | (depth ? gl.DEPTH_BUFFER_BIT : 0));
}
function blur(from, to, x, y) {
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  blurShader.use();
  gl.uniform1i(blurShader.at('uImage'), 0);
  for (const [a, b, u, v] of [[from, targets.spare, x/from.width, 0], [targets.spare, to, 0, y/from.height]]) {
    bind(0, a.texture);
    gl.uniform2f(blurShader.at('uStep'), u, v);
    fullScreen(b);
  }
}
const mirrorView = { mirrored:true }, frontView = { mirrored:false }, floorView = { mirrored:false };
// Flattens everything onto the floor along the light of the lamp (scenes.js: -.26, .78, -.62).
function onFloor(view) {
  const flat = [1,0,0,0, .333,0,.795,0, 0,0,1,0, 0,0,0,1], out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c*4+r] += view[k*4+r]*flat[c*4+k];
  return out;
}
// What the letters do to the room: where they stand on the floor, the shadow they cast on
// it, and the shadow on the walls behind them.
let shadowTurn = 0;
function drawShadows() {
  const { under, foot, cast, shade } = targets, turn = LEVELS[quality.level].parts ? shadowTurn++%3 : -1;
  for (const [i, [view, mode, to, x, y]] of [[mirrorView, 1, foot, .7, .6], [floorView, 2, cast, 1.7, 1.2], [frontView, 2, shade, 2.3, 2.3]].entries()) {
    if (turn >= 0 && turn !== i) continue;
    begin(under);
    lyrics.draw(view, camera, mode);
    blur(under, to, x*canvas.height/1080, y*canvas.height/1080);
  }
}
// A small picture of the record, for its shadow. It is taken from the record's own canvas.
// Without a song there is no record yet, and its shadow comes in together with it.
const outline = { texture:null, seen:-1, there:0 };
function takeOutline(now, fresh=false) {
  if (!outline.texture) {
    outline.texture = gl.createTexture();
    outline.frame = gl.createFramebuffer();
    bind(0, outline.texture);
    gl.texStorage2D(gl.TEXTURE_2D, 8, gl.RGBA8, 128, 128);
    clampTexture(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, outline.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, outline.texture, 0);
  }
  // The record's canvas only holds its picture until the browser has shown it.
  if (!manual && pace.record !== now) return;
  if ((!fresh && now-outline.seen < 30) || !model.width || !model.height) return;
  outline.seen = now;
  copyRecord();
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  if (outline.there < 1) outline.there = Number(getComputedStyle(model).opacity);
  outlineShader.use();
  gl.uniform1i(outlineShader.at('uImage'), 0);
  gl.uniform1f(outlineShader.at('uThere'), outline.there);
  fullScreen({ framebuffer:outline.frame, width:128, height:128 });
  bind(0, outline.texture);
  gl.generateMipmap(gl.TEXTURE_2D);
}
function drawFloor() {
  const { width:w, height:h } = stage, at = modelPlace, { floor, foot, cast } = targets;
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  floorShader.use();
  bind(0, foot.texture);
  bind(1, cast.texture);
  bind(2, onStage() ? null : outline.texture);
  gl.uniform1i(floorShader.at('uFoot'), 0);
  gl.uniform1i(floorShader.at('uCast'), 1);
  gl.uniform1i(floorShader.at('uRecord'), 2);
  gl.uniform1f(floorShader.at('uAspect'), w/h);
  gl.uniform4f(floorShader.at('uRecordAt'), onStage() ? 99 : (at.x-w/2)/h, at.y/h, at.width/h, at.height/h);
  gl.uniform1f(floorShader.at('uThere'), onStage() ? 0 : outline.there);
  gl.uniform1f(floorShader.at('uLooks'), LEVELS[quality.level].small ? 9 : 20);
  // Only the floor: everything above the horizon stays as it is.
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, 0, floor.width, Math.ceil(floor.height*(1-HORIZON))+2);
  fullScreen(floor);
  gl.disable(gl.SCISSOR_TEST);
}
function drawRoom(output) {
  const { width:w, height:h } = stage;
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  if (night) trowel();
  roomShader.use();
  bind(0, room.texture, gl.TEXTURE_2D_ARRAY);
  bind(1, targets.floor.texture);
  bind(2, targets.shade.texture);
  gl.uniform1i(roomShader.at('uRoom'), 0);
  gl.uniform1i(roomShader.at('uFloor'), 1);
  gl.uniform1i(roomShader.at('uShade'), 2);
  gl.uniformMatrix4x3fv(roomShader.at('uGem'), false, gemMatrix(gem.now));
  bind(4, room.tint);
  gl.uniform1i(roomShader.at('uTint'), 4);
  gl.uniform2f(roomShader.at('uCamera'), camera.x, camera.y);
  gl.uniform1f(roomShader.at('uAspect'), w/h);
  gl.uniform1f(roomShader.at('uBaked'), room.aspect);
  gl.uniform1f(roomShader.at('uPower'), power);
  gl.uniform1f(roomShader.at('uNight'), night);
  gl.uniform3fv(roomShader.at('uPale'), coat.pale);
  gl.uniform3fv(roomShader.at('uDeep'), coat.deep);
  bind(5, (skin || targets.shade).texture);
  gl.uniform1i(roomShader.at('uSkin'), 5);
  gl.uniform1f(roomShader.at('uSkinFine'), Math.log2(1.15*SKIN/canvas.height));
  bind(3, room.map.texture);
  gl.uniform1i(roomShader.at('uMap'), 3);
  const wide = w/h*.5+.016, fine = Math.log2(room.height/canvas.height);
  gl.uniform2f(roomShader.at('uFine'), Math.max(0, fine), Math.max(0, fine+(wide > .62 ? Math.max(0, Math.log2((room.aspect*.5-.60)/(wide-.60))) : 0)));
  fullScreen(output);
}
// The record keeps its own canvas. On the black pictures of the edit that canvas is
// hidden, and what it last showed is drawn here by hand instead, like the words.
let drawnRecord = null, drawnPicture = -1;
function copyRecord() {
  if (!drawnRecord) { drawnRecord = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, drawnRecord); clampTexture(); }
  bind(0, drawnRecord);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, model);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
}
// Fill, how much of the outline is missing, only where the light falls.
const RECORD_LOOKS = [[0, .44, 0], [.95, .20, 1], [0, .22, 0], [1, .16, 0]], test = {};
function drawRecord(cut) {
  if (!modelPlace || !model.width || !drawnRecord) return;
  bind(0, drawnRecord);
  // One black run shows it either in outline or hatched. The strokes jump, the light stays:
  // see the ways of drawing in gallery-lyrics.js.
  const step = drawnPicture+cut.index*5, look = test.look ?? RECORD_LOOKS[cut.index%RECORD_LOOKS.length], { x, y, width, height } = modelPlace;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  drawnShader.use();
  gl.uniform1i(drawnShader.at('uImage'), 0);
  // The edge is looked for over the same distance, however finely the record is drawn, but
  // never over less than the stage itself can show.
  const finest = Math.min(2000, model.clientWidth*Math.min(Math.max(devicePixelRatio||1, 2), 2.5), width*canvas.width/stage.width*2) || 1;
  gl.uniform2f(drawnShader.at('uTexel'), 1/finest, model.width/model.height/finest);
  gl.uniform4f(drawnShader.at('uPlace'), x/stage.width*2-1, 1-(y+height)/stage.height*2, width/stage.width*2, height/stage.height*2);
  gl.uniform3fv(drawnShader.at('uInk'), paper ? inks(1, 0, 0, 3) : inks(.80, .06, 0, 3));
  gl.uniform3fv(drawnShader.at('uSecond'), paper ? inks(1, 0, 3, 6) : inks(.42, .03, 3, 6));
  gl.uniform1f(drawnShader.at('uPaper'), paper ? 1 : 0);
  gl.uniform3fv(drawnShader.at('uSheet'), coat.sheet);
  gl.uniform2f(drawnShader.at('uCast'), 1+1.42*night, -.265*night);
  gl.uniform1f(drawnShader.at('uSeed'), step%53*1.7);
  gl.uniform1f(drawnShader.at('uRun'), cut.index%37*2.3);      // what the pen left out stays the same until the next cut
  gl.uniform3f(drawnShader.at('uLook'), ...look);
  gl.bindVertexArray(nothing);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.disable(gl.BLEND);
}
let sketched = -1;
function showSketch() {
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  copyShader.use();
  bind(0, targets.sketch.texture);
  gl.uniform1i(copyShader.at('uImage'), 0);
  fullScreen(targets.scene);
}
// The room behind it: second strokes, hatching, shadow of the record, how loose the hand is.
const ROOM_LOOKS = [[.62, .20, .20, 1], [.80, .34, .24, 1.35], [.50, .15, .16, .8], [.72, .27, .22, 1.2]];
function drawSketch(output, cut) {
  const { width:w, height:h } = stage, at = modelPlace;
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  sketchShader.use();
  bind(0, room.lines.texture);
  bind(1, outline.texture);
  gl.uniform1i(sketchShader.at('uLines'), 0);
  gl.uniform1i(sketchShader.at('uRecord'), 1);
  gl.uniform4f(sketchShader.at('uRecordAt'), (at.x-w/2)/h, at.y/h, at.width/h, at.height/h);
  gl.uniform2f(sketchShader.at('uCamera'), camera.x, camera.y);
  gl.uniform1f(sketchShader.at('uAspect'), w/h);
  gl.uniform1f(sketchShader.at('uBaked'), room.aspect);
  gl.uniform1f(sketchShader.at('uHeight'), canvas.height);
  gl.uniform1f(sketchShader.at('uSeed'), drawnPicture%61*1.3);
  gl.uniform1f(sketchShader.at('uRun'), cut.index%41*2.9);
  gl.uniform1f(sketchShader.at('uGrown'), Math.min(1, (paper ? .78 : .55)+Math.floor(cut.picture/2)*.15));
  gl.uniform4f(sketchShader.at('uHand'), ...ROOM_LOOKS[cut.index%ROOM_LOOKS.length]);
  gl.uniformMatrix4x3fv(sketchShader.at('uGem'), false, gemMatrix(paper ? inks(1, 0) : inks(.80, .06)));
  gl.uniform1f(sketchShader.at('uPaper'), paper ? 1 : 0);
  gl.uniform3fv(sketchShader.at('uSheet'), coat.sheet);
  bind(4, room.tint);
  gl.uniform1i(sketchShader.at('uTint'), 4);
  fullScreen(output);
}
function resolve(from, to) {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.framebuffer);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.framebuffer);
  gl.blitFramebuffer(0, 0, from.width, from.height, 0, 0, to.width, to.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
}
function finish(now, cut) {
  const { scene, flat, bloom } = targets;
  resolve(scene, flat);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  if (!cut.black || !paper) spread(flat, bloom, cut.black);       // nothing glows on paper
  finishShader.use();
  bind(0, flat.texture);
  bind(1, bloom[0].texture);
  gl.uniform1i(finishShader.at('uImage'), 0);
  gl.uniform1i(finishShader.at('uBloom'), 1);
  gl.uniform2f(finishShader.at('uSize'), canvas.width, canvas.height);
  gl.uniform1f(finishShader.at('uBlack'), cut.black ? 1 : 0);
  gl.uniform1f(finishShader.at('uPaper'), paper ? 1 : 0);
  gl.uniform1f(finishShader.at('uNight'), night);
  gl.uniform3fv(finishShader.at('uWash'), coat.wash);
  gl.uniform3fv(finishShader.at('uFloor'), coat.floor);
  gl.uniform1f(finishShader.at('uPunch'), cut.punch);
  gl.uniform3fv(finishShader.at('uInk'), inks(1, 0, 0, 3));
  fullScreen(null);
}
// The glow: ever smaller pictures of what is bright, added up again.
function spread(flat, bloom, painted) {
  downShader.use();
  gl.uniform1i(downShader.at('uImage'), 0);
  gl.uniform1f(downShader.at('uPaint'), painted ? 1 : 0);
  gl.uniform3fv(downShader.at('uWash'), painted ? [1, 1, 1] : coat.wash);
  let from = flat;
  bloom.forEach((level, i) => {
    bind(0, from.texture);
    gl.uniform2f(downShader.at('uTexel'), 1/from.width, 1/from.height);
    gl.uniform1f(downShader.at('uFirst'), i ? 0 : 1);
    fullScreen(level);
    from = level;
  });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  upShader.use();
  gl.uniform1i(upShader.at('uImage'), 0);
  for (let i = bloom.length-1; i > 0; i--) {
    bind(0, bloom[i].texture);
    gl.uniform2f(upShader.at('uTexel'), 1/bloom[i].width, 1/bloom[i].height);
    gl.uniform1f(upShader.at('uPower'), .80);
    fullScreen(bloom[i-1]);
  }
  gl.disable(gl.BLEND);
}

// The stage of the DJ set and the words before it. Its lights follow the beat, which the helper hears for this page as long
// as a stage is seen (beat.js). In Spotify the helper has no address of its own, only a name among the page's files.
const beat = window.createBeat(), EAR = location.protocol === 'http:' ? 'ws://'+location.host+'/sound' : 'sound';
let listened = -1e9;
function listen() {
  const now = performance.now();
  if (pace.playing) listened = now;
  beat.connect(onStage() && !manual && !document.hidden && now-listened < 60000 ? EAR : null);
}
if (!warming) setInterval(listen, 700);
function drawStage(now, dt, still) {
  const aspect = stage.width/stage.height;
  const state = { ...main.view(now/1000, still, aspect), now, time:now/1000, dt, still, playing:pace.playing, share:LEVELS[quality.level].crowd, ground:stage.ground, hud:[400/stage.height, 1-HUD*.50/stage.height, HUD*.62/stage.height], colours:gem.now, strength:.80+.20*night, beams:targets.beams,
    beat:beat.step(now, dt, { playing:pace.playing, words:lyrics.onsets(), song:lyrics.songTime(now) }), desk:main.desk };
  if (main.whole) {
    // The square is drawn as a whole, from its own light to the last curve, and each colour of the menu is a time of the day there.
    Object.assign(state, { song:lyrics.words(), moment:lyrics.songTime(now)/1000, ...named, inks:lyrics.inks(gem.now), night, from:last, to:next, part:easeInOut(way) });
    if (window.gallery.empty) state.title = '';
    if (main.chalk) {
      // The eye hangs still, so the words do too. There it is always dark behind them.
      Object.assign(camera, { x:0, y:0 }); frontView.matrix = viewMatrix(false);
      state.write = () => lyrics.chalked(frontView, camera, { colours:gem.now, rim:[0, 0, 0, .50], jerk:still ? 0 : main.desk.punch, pale:true });
    }
    main.step(dt, state);
    main.show(state, { width:canvas.width, height:canvas.height, samples:LEVELS[quality.level].samples });
    return;
  }
  const shade = [0, 1, 2].map(i => coat.pale[i]*.44*(1-night)+coat.deep[i]*.15*night), tone = { pale:coat.pale, deep:coat.deep, night, shade };
  main.step(dt, state);
  // The words stand on the same ground as the people, seen by the same eye.
  const seen = main.words(state, stage.ground);
  Object.assign(camera, { x:seen.x, y:seen.y });
  frontView.matrix = viewMatrix(false, LENS*seen.near, seen.turn);
  main.drawBeams(targets.beams, state);
  begin(targets.scene, true, true, [0, 0, 0, 1]);
  main.show(targets.scene, state, tone);
  // Right behind the lines lies a breath of shade on a dark stage and of light on a white one.
  lyrics.chalked(frontView, camera, { colours:gem.now, rim:[...between([1, 1, 1], coat.deep.map(c => c*.12), night), .56-.02*night], jerk:still ? 0 : main.desk.punch });
  finish(now, WHOLE);
}
// Nothing on a stage is cut to a drawing: there the light makes the show.
const WHOLE = { black:false, punch:0, picture:0, index:0 };

let lastFrame = 0, drawn = 0, wasBlack = false, written = 'light';
function render(now) {
  changeTheme(now);
  if (!resize() || gl.isContextLost()) return false;
  if (onStage() ? !main?.ready() : !room) return false;
  const time = now/1000, dt = lastFrame ? Math.max(0, Math.min(.1, (now-lastFrame)/1000)) : 0;
  lastFrame = now;
  const still = reducedMotion.matches;
  camera.x = still ? 0 : Math.sin(time*.11)*.16+Math.sin(time*.043+1.3)*.08;
  camera.y = still ? 0 : Math.sin(time*.083+.6)*.030;
  if (stage.focus !== stage.focusTarget) {
    const step = still ? 1 : dt/FOCUS_TIME, way = stage.focusTarget-stage.focus;
    stage.focus += Math.sign(way)*Math.min(Math.abs(way), step);
    placeModel();
  }
  gemNow(now);
  pulse = lyrics.update(now, dt) || 0;
  power = .62+.30*pulse+(still ? 0 : .05*Math.sin(time*.9));
  const cut = onStage() ? WHOLE : lyrics.cut();
  // The room turns into another plaster slowly, and always the whole way before it turns again. The cuts
  // rest meanwhile, and the turn counts for their limit. So even somebody who keeps pressing adds no flash.
  if (way === 1 && next !== mode && lyrics.turnRoom(now, DUSK*1000)) { last = next; next = mode; way = 0; mix(); sketched = drawnPicture = -1; }
  lyrics.holdCuts(onStage() || way < 1 || next !== mode || leaving > 0 || closing > 0 || now-opened < CLOSE);
  if (way < 1) { way = Math.min(1, way+dt/DUSK); mix(); wake(); }
  if (!cut.black) paper = !plasters.dark(next);
  record?.setNight?.(night, coat.deep, coat.pale);
  lyrics.setMode(night, paper, coat.words, coat.sheet);
  // The player's own writing is dark on the light rooms and pale on the dark ones. It takes a quarter of a
  // second to turn, and starts so that it is half-way when the floor behind it is middle grey.
  const dark = plasters.dark(next), ink = (dark === plasters.dark(last) ? way < .5 : dark ? night <= .45 : night > .94) ? last : next;
  // A theme that is drawn as a whole is dark where that writing stands, at every time of the day.
  const hand = onStage() && main?.whole ? 'dark' : ink;
  if (hand !== written) { written = hand; host?.postMessage((plasters.dark(hand) ? 'stage-ink:pale' : 'stage-ink:dark')+(plasters.of(hand).ramp ? ':'+hand : '')); }
  if (cut.black !== wasBlack) {
    model.classList.toggle('cut', cut.black);
    wasBlack = cut.black;
  }
  mirrorView.matrix = viewMatrix(true);
  frontView.matrix = viewMatrix(false);
  floorView.matrix = onFloor(frontView.matrix);
  if (onStage()) { drawStage(now, dt, still); return true; }
  if (cut.black) {
    // Every drawing is held for two pictures.
    const drawing = cut.index*1000+Math.floor(cut.picture/2);
    if (drawnPicture !== drawing) { takeOutline(now, true); drawnPicture = drawing; }
    if (room.lines && sketched !== drawing) { gl.disable(gl.BLEND); drawSketch(targets.sketch, cut); sketched = drawing; }
    begin(targets.scene, !room.lines, false, paper ? [...coat.sheet, 1] : undefined);
    if (room.lines) showSketch();
    lyrics.paint(frontView, camera, true);
    drawRecord(cut);
  } else {
    drawShadows();
    takeOutline(now);
    drawFloor();
    begin(targets.scene, false, true);
    drawRoom(targets.scene);
    lyrics.draw(frontView, camera);
  }
  lyrics.paint(frontView, camera);
  finish(now, cut);
  return true;
}

// ---- Pace ----------------------------------------------------------------------
// The stage and the record always draw on the same frames. A very fast display is divided
// by a whole number, which keeps the pace even, and everything slows down when the music
// is paused and nothing moves.
const pace = { at:-1, on:true, count:0, period:0, best:Infinity, steady:false, recent:[], every:1, slow:quality.slow ? 2 : 1, busyUntil:0, playing:true, drawn:0, record:-1 };
const everyAt = level => Math.max(1, Math.ceil(1000/Math.min(pace.period || 16.7, pace.best, 16.9)/LEVELS[level].rate-.05));
function due(now) {
  if (now === pace.at) return pace.on;
  const delta = now-pace.at;
  pace.at = now;
  if (delta > 1.5 && delta < 60) pace.recent.push(delta);
  if (pace.recent.length >= 45) {
    const sorted = pace.recent.sort((a, b) => a-b);
    pace.period = sorted[22];
    pace.best = Math.min(pace.best, sorted[11]);
    pace.steady = sorted[36] < sorted[8]*1.2;
    pace.recent = [];
    pace.every = everyAt(quality.level)*pace.slow*(reducedMotion.matches || (!pace.playing && now > pace.busyUntil) ? 2 : 1);
  }
  pace.count++;
  if (pace.on = pace.count%pace.every === 0) pace.drawn++;
  return pace.on;
}
// The record may take every other turn, but not while it is being moved.
function recordDue(now, version, swapping, moving) {
  if (!due(now) || !(moving || swapping || pace.drawn%LEVELS[quality.level].turn === 0)) return false;
  pace.record = now;
  return true;
}
// How long the graphics card works on a picture of the stage, looked at now and then. The middle
// one of the last few counts, so a single slow one means nothing. The black pictures are lighter
// and say nothing about the room.
const meter = { tool:gl.getExtension('EXT_disjoint_timer_query_webgl2'), waiting:null, count:0, recent:[], cost:0 };
function measured(draw) {
  const { tool } = meter;
  if (meter.waiting && gl.getQueryParameter(meter.waiting, gl.QUERY_RESULT_AVAILABLE)) {
    const cost = gl.getQueryParameter(meter.waiting, gl.QUERY_RESULT)/1e6;
    if (!gl.getParameter(tool.GPU_DISJOINT_EXT) && cost > 0) {
      meter.recent = [...meter.recent.slice(-6), cost];
      meter.cost = [...meter.recent].sort((a, b) => a-b)[meter.recent.length>>1];
    }
    gl.deleteQuery(meter.waiting);
    meter.waiting = null;
  }
  if (!tool || meter.waiting || quality.fixed || wasBlack || ++meter.count%7) return draw();
  meter.waiting = gl.createQuery();
  gl.beginQuery(tool.TIME_ELAPSED_EXT, meter.waiting);
  try { return draw(); }
  finally { gl.endQuery(tool.TIME_ELAPSED_EXT); }
}
// Roughly how much there is to draw at a level: the points of the stage and of the record.
function weight(level) {
  const { points, samples, record:{ scale, pixels }, turn } = LEVELS[level], place = modelPlace || { width:1, height:1 };
  return Math.min(points, stage.width*stage.height*stage.dpr**2)*(.7+.075*samples)
    +(onStage() ? 0 : 1)*Math.min(pixels, place.width*place.height*(Math.max(stage.dpr, 2)*scale)**2)/turn;
}
function setLevel(level, now=performance.now()) {
  level = Math.max(0, Math.min(LEVELS.length-1, level));
  if (level === quality.level) return;
  Object.assign(quality, { level, sum:0, count:0, late:0, calm:0, settle:now+900 });
  Object.assign(meter, { recent:[], cost:0 });
  pace.every = everyAt(level)*pace.slow;
  record?.setQuality?.(LEVELS[level].record);
  if (!quality.fixed) host?.postMessage('stage-quality:'+level);
}
// For the next time the player opens.
function keep() {
  const { level, heavy, able } = quality, slow = pace.slow > 1, note = [level, heavy, slow].join();
  if (note === quality.kept) return;
  quality.kept = note;
  try { localStorage.setItem('studio-quality', JSON.stringify({ graphics, rules:2, level, heavy, able:able < Infinity ? able : 0, slow, at:Date.now() })); } catch {}
}
// Called for every picture. About once a second it compares how long the pictures took with
// how long they may take. Late pictures lower the level, as far as it takes. But a card that has
// already drawn this level in half the time is only being held up, by another program or by its
// own power saving: it gets several seconds before anything is taken away. With time to spare
// the level goes back up, straight to the finest one that fits.
function watch(now) {
  if (quality.fixed || warming) return;
  const gap = now-quality.last, screenNow = [screen.width, screen.height, screenX, screenY].join(), size = [stage.width, stage.height].join(), place = [screenNow, size, pace.every, pace.playing].join();
  quality.last = now;
  if (place !== quality.place || gap > 2500 || now < quality.settle) {
    if (!quality.place.startsWith(screenNow)) pace.best = Infinity;
    // A window that changes its size keeps everything busy for a moment.
    if (quality.place && quality.size !== size) quality.settle = Math.max(quality.settle, now+1500);
    Object.assign(quality, { place, size, sum:0, count:0 });
    return;
  }
  quality.sum += gap;
  if (++quality.count < 5 || quality.sum < 1100) return;
  const { level } = quality, long = quality.sum, got = long/quality.count, plan = pace.every*Math.min(pace.best, 16.9), strain = got/plan;
  quality.sum = quality.count = 0;
  const cost = meter.cost ? meter.cost+(onStage() ? 0 : record?.cost?.() || 0)/LEVELS[level].turn : 0, load = cost ? cost/plan : null;
  // How much of its time a level would take from the card at its best.
  const atBest = to => quality.able*weight(to)/(plan*everyAt(to)/everyAt(level));
  // Only pictures that came in time prove anything.
  if (cost && strain < 1.22) quality.able = Math.min(quality.able, cost/weight(level));
  const heldUp = atBest(level) < .5;
  Object.assign(quality, { strain, load });
  if (strain > 1.22) {
    quality.calm = 0;
    quality.late += strain > 1.8 && !heldUp ? 2 : 1;
    if (quality.late < 2) return;
    // The display itself may be slower now.
    if (load !== null && load < .5 && pace.steady) { pace.best = pace.period; quality.late = 0; return; }
    if (heldUp && quality.late < 7 && now-quality.raised > 15000) return;
    quality.late = 0;
    if (load !== null && load < .5) {
      // The graphics card has time left, so it is the processor that cannot keep up. Then
      // fewer pictures help more than smaller ones.
      if (pace.slow < 2 && pace.every*pace.best < 25) { pace.slow = 2; pace.every *= 2; quality.settle = now+900; }
      return;
    }
    if (level === LEVELS.length-1) return;
    // A level that was tried and turned out too heavy is not tried again so soon.
    if (!heldUp && now-quality.raised < 20000) quality.heavy = level;
    // It has lasted, so this is what the card can do now.
    if (heldUp) quality.able = cost ? cost/weight(level) : Infinity;
    const heavy = Math.max(load ?? 0, Math.min(strain, 6)*(load === null ? .8 : .6));
    let to = level+1;
    while (to < LEVELS.length-1 && heavy*weight(to)/weight(level)*everyAt(level)/everyAt(to) > .85) to++;
    setLevel(to, now);
    if (!heldUp) keep();
    return;
  }
  quality.late = 0;
  quality.calm += long;
  if (quality.calm > 20000) keep();
  if (pace.slow > 1 && quality.calm > quality.ease) {
    pace.slow = 1;
    pace.every = everyAt(level);
    Object.assign(quality, { calm:0, raised:now, settle:now+900, ease:Math.min(quality.ease*2, 3e5) });
    return;
  }
  let to = level;
  if (load === null) { if (level && quality.calm > 12000 && strain < 1.05 && !(quality.heavy < 9 && level-1 <= quality.heavy)) to--; }
  else while (to) {
    const next = to-1, share = load*weight(next)/weight(level)*everyAt(level)/everyAt(next);
    if (share > .62 || quality.calm < (share < .35 ? 2000 : 9000) || (quality.heavy < 9 && next <= quality.heavy && atBest(next) > .5)) break;
    to = next;
  }
  if (to === level) return;
  quality.raised = now;
  setLevel(to, now);
  keep();
}
const wake = () => { pace.busyUntil = performance.now()+4000; };
record?.setRenderLimit(2000);
record?.setFrameSink(null, recordDue);

// ---- Clock and messages -------------------------------------------------------
let manual = false, frames = 0, countedAt = 0;
function tick(now) {
  if (manual) return;
  requestAnimationFrame(tick);
  if (document.hidden) { lastFrame = countedAt = 0; quality.settle = now+1500; return; }
  if (!due(now) || !measured(() => render(now))) return;
  if (++drawn === 2) announce();
  watch(now);
  frames++;
  if (now-countedAt >= 3000) {
    if (countedAt) host?.postMessage('stage-fps:'+(frames*1000/(now-countedAt)).toFixed(1));
    countedAt = now;
    frames = 0;
  }
}
// Windows blends a fading web view over black, so the page itself takes the wall away once
// the native side shows it (or on its own when nobody answers).
const openRoom = () => document.body.classList.add('open');
function announce() {
  if (warming) {
    // The shaders, the typeface and the pictures are in the cache now: the player opens faster.
    manual = true;
    record?.setSuspended(true);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    host?.postMessage('stage-warm');
    return;
  }
  host?.postMessage('stage-ready');
  setTimeout(openRoom, host ? 900 : 0);
}
const numbers = text => text.split(',').map(Number);
// Where the native player keeps its cover, measured in its own window.
let nativeLayout = null;
function followNative() {
  if (!nativeLayout) return;
  const [width, height, x, y, w, h] = nativeLayout;
  if (!(width > 0 && height > 0 && w > 40 && h > 40)) return;
  const kx = innerWidth/width, ky = innerHeight/height;
  window.gallery.setArt({ x:x*kx, y:y*ky, width:w*kx, height:h*ky });
  wake();
}
window.addEventListener('resize', followNative);
host?.addEventListener('message', event => {
  const message = event.data;
  if (typeof message !== 'string' || !message.startsWith('stage-')) return;
  const split = message.indexOf(':'), kind = message.slice(6, split), body = message.slice(split+1);
  if (kind === 'layout') {
    nativeLayout = numbers(body);
    followNative();
  } else if (kind === 'clock') {
    const position = Number(body);
    if (position >= 0) lyrics.setClock(position, pace.playing);
    if (!pace.playing) wake();
  } else if (kind === 'sheet') {
    try {
      const { key, lines } = JSON.parse(body);
      lyrics.setSheet(lines.map(([start, end, text, instrumental, words]) => ({ start, end, text, instrumental,
        words:words?.map(([text, begin, end, space]) => ({ text, begin, end, space })) })), key);
    } catch { lyrics.setSheet([], ''); }
    wake();
  } else if (kind === 'lyrics') lyrics.show(body !== '0');
  else if (kind === 'shown') requestAnimationFrame(() => requestAnimationFrame(openRoom));
  else if (kind === 'flash') lyrics.setFlash(body !== '0');
  else if (kind === 'face') { lyrics.setFace(body); wake(); }
  else if (kind === 'focus') { window.gallery.setFocus(Number(body)); wake(); }
  else if (kind === 'record') setRecord(body !== '0');
  else if (kind === 'theme') setTheme(body);
  else if (kind === 'mode') setMode(body === 'other' ? plasters.dark(mode) ? 'light' : 'dark' : body);
});
if (!warming) host?.postMessage('stage-listening');
// The app around this page shows a button for the plasters, and a wall in the same colour while the
// player opens. So it hears which one it is, also from the page that only warms everything up.
const tellMode = () => host?.postMessage('studio-mode:'+mode);
function setMode(next, chosen=!isMode(toldMode)) {
  if (!isMode(next)) return;
  if (chosen) try { localStorage.setItem(MODE_KEY, next); } catch {}
  if (next !== mode) {
    mode = next;
    document.documentElement.dataset.mode = mode;
    paintWall();
    wake();
  }
  tellMode();
}
if (!isMode(toldMode)) tellMode();
function setTheme(next, chosen=!isTheme(toldTheme)) {
  if (!isTheme(next)) return;
  if (chosen) try { localStorage.setItem(THEME_KEY, next); } catch {}
  wantedTheme = next;
  wake();
}
darkWindows.addEventListener('change', () => { if (!isMode(toldMode) && !chosenMode()) setMode(darkWindows.matches ? 'dark' : 'light', false); });
window.addEventListener('studio-playing', event => {
  if (pace.playing !== event.detail) wake();
  pace.playing = event.detail;
  lyrics.setPlaying(event.detail);
});
window.addEventListener('studio-format', wake);

// The native player keeps a clear pad over the cover (fullscreen-input.html). What the
// mouse, touch and keyboard do there arrives here and is played back on the record.
const pad = 'BroadcastChannel' in window ? new BroadcastChannel('studio-input') : null;
function playInput(data) {
  if (!data || typeof data.type !== 'string' || onStage()) return;      // there is no record to play with
  wake();
  const base = { bubbles:true, cancelable:true, clientX:data.x, clientY:data.y, button:data.button, buttons:data.buttons, detail:data.detail };
  if (data.type.startsWith('pointer') || data.type === 'lostpointercapture')
    model.dispatchEvent(new PointerEvent(data.type, { ...base, pointerId:data.id, pointerType:data.pointer }));
  else if (data.type === 'wheel') model.dispatchEvent(new WheelEvent('wheel', { ...base, deltaY:data.delta, deltaMode:data.mode }));
  else if (data.type === 'keydown') model.dispatchEvent(new KeyboardEvent('keydown', { key:data.key, bubbles:true, cancelable:true }));
  else if (data.type === 'blur') window.dispatchEvent(new Event('blur'));
  else if (data.type === 'click' || data.type === 'dblclick') model.dispatchEvent(new MouseEvent(data.type, base));
}
let hint = '';
function tellHint() { hint = onStage() ? '' : artworkSurface.title; pad?.postMessage({ hint }); }
if (pad && !warming) {
  pad.onmessage = event => { if (event.data?.type === 'hello') tellHint(); else playInput(event.data); };
  setInterval(() => { if ((onStage() ? '' : artworkSurface.title) !== hint) tellHint(); }, 400);
}
// With nothing to play the room is empty: the record fades and the crystals turn clear. It
// comes back with the next song.
let accent = null, comeBack = 0;
const named = { title:'', artist:'' };      // what the song is called
const tint = () => setAccent(accent.accent, performance.now(), Boolean(accent.palette?.grey), accent.gems);
const showRecord = () => requestAnimationFrame(() => requestAnimationFrame(() => {
  if (!window.gallery.empty) model.classList.add('ready');
}));
function setRecord(there) {
  if (window.gallery.empty === !there) return;
  window.gallery.empty = !there;
  clearTimeout(comeBack);
  wake();
  if (there) {
    // The same song again brings no new cover.
    if (accent) comeBack = setTimeout(() => { tint(); showRecord(); main?.empty(false); }, 1300);
    return;
  }
  main?.empty(true);
  outline.there = Math.min(outline.there, .999);
  model.classList.remove('ready');
  setAccent([1, 1, 1], performance.now(), true);
}
window.addEventListener('studio-palette', event => {
  if (window.gallery.empty) return;
  clearTimeout(comeBack);
  if (event.detail.image !== accent?.image) beat.fresh();
  accent = event.detail;
  tint();
  if (main) { main.setCover(accent.image); main.empty(!accent.image); }
  showRecord();
});
canvas.addEventListener('webglcontextlost', event => {
  // The graphics driver was restarted: start the stage again.
  event.preventDefault();
  if (!warming) setTimeout(() => location.reload(), 1200);
});
window.gallery = {
  stage, pace, gem, setAccent, lyrics, setRecord, quality, setLevel, LEVELS, meter,
  empty:false,
  ready:() => Boolean(onStage() ? main?.ready() : room && (!record || record.ready())),
  setArt(rect) { stage.art = rect; placeModel(); lyrics.resize?.(); },
  setFocus(value) { stage.focusTarget = value >= .5 ? 1 : 0; },
  setTitle(title, artist='') { Object.assign(named, { title, artist }); wake(); },
  setMode,
  mode:() => mode,
  setTheme,
  theme:() => theme,
  main:() => main,
  beat,
  // Tests drive the clock themselves.
  test,
  hold() { manual = true; document.getElementById('wall')?.remove(); },
  renderAt(now) { const done = render(now); gl.finish(); return done; },
};
if (onStage()) dress();
quality.settle = performance.now()+2500;
lyrics.ready.then(() => requestAnimationFrame(tick), () => host?.postMessage('stage-unavailable'));
})();
