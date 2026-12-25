'use strict';
// The theme Globe: the great ball of Las Vegas and the town around it, seen by a drone that hangs still in the air.
//
// The town was modelled from the map, metre by metre, and rendered ahead of time: grey light for the sky, the sun, each of the four sides of the
// ball, the street lamps and the floodlights of the hotels, and what colour the things are (plaster/globe-*.avif). Here it all gets its colours:
//  - the album cover is wrapped around the whole ball, like the map around a globe, and turns slowly, as the earth does;
//  - what the ball shines on takes the colours of the side that looks at it, so the light on the town turns as well, and glass mirrors it;
//  - behind the windows it is as light as the cover;
//  - left and right the words are drawn in chalk, exactly as before the stages of the DJ set (chalk.js).
// Every colour of the menu is a time of the day.
(() => {
const { createSheets, createArt, SEEN } = window.createMainStage.parts, { FILM, HAZARD, DOWN, UP, CLOUDS } = window.createSquare.parts, TOWN = window.GLOBE;
const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a+(b-a)*t, unit = v => v.map(c => c/Math.hypot(...v));
const SUN = unit([-.55, .52, .65]);      // as in vegas.cpp
// `sky` is what the open sky gives to the things, `sun` the sun; `above` and `low` the colours of the sky up there and at the horizon, `air` how far one sees
// (metres); `ball` how bright the ball is, `shine` what it gives to the town; `lamps` street lamps, `wash` floodlights, `rooms`, `dots` small lamps;
// `cloud` how much of the sky they cover and how bright they are; `veil` how dark it is behind the words.
const TIMES = {
  dark:     { sky:[.020,.026,.048], sun:[0,0,0], above:[.006,.010,.024], low:[.060,.048,.068], air:13000, ball:1.15, shine:3.4, lamps:.95, wash:1.2, rooms:.72, dots:1.6, cloud:[.40,.05], bloom:.15, halo:[.10, .15], veil:.62, light:2.0 },
  crimson:  { sky:[.060,.024,.036], sun:[0,0,0], above:[.024,.006,.016], low:[.240,.052,.044], air:11000, ball:1.15, shine:3.3, lamps:.90, wash:1.0, rooms:.68, dots:1.4, cloud:[.55,.07], bloom:.16, halo:[.10, .17], veil:.62, light:1.9 },
  malachite:{ sky:[.018,.044,.042], sun:[0,0,0], above:[.004,.016,.018], low:[.036,.092,.074], air:8000, ball:1.15, shine:3.3, lamps:.90, wash:1.0, rooms:.66, dots:1.4, cloud:[.58,.06], bloom:.18, halo:[.12, .24], veil:.62, light:1.9 },
  lapis:    { sky:[.075,.110,.225], sun:[0,0,0], above:[.026,.056,.170], low:[.330,.250,.290], air:14000, ball:1.05, shine:2.8, lamps:.80, wash:1.0, rooms:.62, dots:1.3, cloud:[.42,.10], bloom:.14, halo:[.08, .12], veil:.66, light:1.9 },
  umber:    { sky:[.120,.078,.056], sun:[0,0,0], above:[.040,.034,.052], low:[.560,.230,.080], air:11000, ball:1.05, shine:2.8, lamps:.80, wash:1.0, rooms:.66, dots:1.3, cloud:[.52,.12], bloom:.15, halo:[.09, .15], veil:.68, light:1.8 },
  light:    { sky:[.36,.46,.66], sun:[2.6,2.35,2.0], above:[.095,.23,.54], low:[.60,.71,.84], air:17000, ball:.52, shine:.35, lamps:0, wash:0, rooms:.05, dots:.1, cloud:[.36,.95], bloom:.05, halo:[0, 0], veil:.86, light:1.0 },
  sandstone:{ sky:[.34,.31,.36], sun:[3.0,1.75,.82], above:[.13,.21,.40], low:[1.05,.66,.34], air:12000, ball:.62, shine:.60, lamps:.10, wash:.1, rooms:.16, dots:.4, cloud:[.46,.85], bloom:.07, halo:[.015, .02], veil:.84, light:1.05 },
  rose:     { sky:[.30,.27,.38], sun:[1.7,1.0,.98], above:[.15,.17,.36], low:[.95,.55,.56], air:10000, ball:.70, shine:.85, lamps:.25, wash:.25, rooms:.22, dots:.6, cloud:[.55,.70], bloom:.08, halo:[.025, .04], veil:.80, light:1.1 },
};
function timeOf(from, to, part) {
  const a = TIMES[from] ?? TIMES.dark, b = TIMES[to] ?? TIMES.dark;
  return Object.fromEntries(Object.keys(a).map(key => [key, Array.isArray(a[key]) ? a[key].map((v, i) => mix(v, b[key][i], part)) : mix(a[key], b[key], part)]));
}
// A window is a cut-out of the picture: the ball in its middle, the hotels and some sky above, the title and the buttons below the foot of the ball.
function frameOf(aspect) {
  const [u0, v1, wide, tall] = TOWN.picture, high = Math.min(tall*.998, wide*.998/aspect), top = Math.min(v1-.001, Math.max(v1-tall+high+.001, .365+(high-.776)*.42));
  return [u0+wide/2, top, high, aspect];
}
// The cover around the ball: COPIES times side by side, so that a whole one always looks at the drone, from the foot of the ball to near its crown. Where the
// right edge of one meets the left edge of the next they melt into each other, and at the crown, where all lines of a map meet, only their colours are left.
const COPIES = 2, ROUND = 150;      // ROUND: seconds for one turn
const WRAP = `
uniform float uTurned; const float FOOT=-.4327, CROWN=1.52;      // latitudes of its lower and upper edge
vec2 onMap(float lon, float lat) { return vec2((lon-uTurned)*float(COPIES)/6.2831853+.5,1.-(lat-FOOT)/(CROWN-FOOT)); }
vec2 onMap(vec2 at) { return onMap(at.x,at.y); }
vec3 wrapped(vec2 k, float level) {
  const float W=.018; float x=fract(k.x), y=clamp(k.y,.002,.998), e=min(x,1.-x); vec3 c=seen(vec2(x,y),level,uArt.x);
  return e<W?mix(seen(vec2(1.-x,y),level,uArt.x),c,.5+.5*smoothstep(0.,W,e)):c;
}
// The same, sharp: gx and gy say how far the place on the cover moves from one point of the window to the next. Towards its edge and its crown the ball is
// seen at a slant, and there the graphics card takes many samples along the long direction instead of blurring both (anisotropic filtering).
vec3 finely(vec2 k, vec2 gx, vec2 gy) { vec3 a=textureGrad(uCover,k,gx,gy).rgb; if (uArt.x<1.) a=mix(textureGrad(uLast,k,gx,gy).rgb,a,uArt.x); return pow(a,vec3(2.2)); }
vec3 wrapped(vec2 k, vec2 gx, vec2 gy) {
  const float W=.018; float x=fract(k.x), y=clamp(k.y,.002,.998), e=min(x,1.-x); vec3 c=finely(vec2(x,y),gx,gy);
  return e<W?mix(finely(vec2(1.-x,y),gx,gy),c,.5+.5*smoothstep(0.,W,e)):c;
}
`.replaceAll('float(COPIES)', COPIES.toFixed(1));
// Where the ball stands in the window: its middle, and half its width and height, all in parts of the window.
function discOf([middle, top, high, aspect]) {
  const { eye, turn, ball } = TOWN, o = [0, 1, 2].map(i => ball[i]-eye[i]), [x, y, z] = [0, 3, 6].map(k => o[0]*turn[k]+o[1]*turn[k+1]+o[2]*turn[k+2]), r = ball[3], u = x/z, v = y/z, k = r/Math.sqrt(z*z-r*r);
  return [(u-middle)/high/aspect+.5, 1+(v-top)/high, k/high/aspect, k/high*1.04];
}
const VIEW = `
out vec2 vUv; flat out vec3 vLight[4];${SEEN}${WRAP}
// What a side of the ball gives to the town: the colours it shows there, a little purer.
vec3 glow(float from, float to) {
  vec3 c=vec3(0.); for (int i=0;i<9;i++) c+=wrapped(onMap(mix(from,to,(float(i)+.5)/9.),.42),6.4)/9.;
  c=mix(vec3(.62,.66,.72),c,uArt.y); c=max(mix(vec3(dot(c,vec3(.25,.60,.15))),c,1.35),c*.3); return c*clamp(.40/max(max(c.r,max(c.g,c.b)),.02),1.,4.); }
void main() {
  vUv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.); gl_Position=vec4(vUv*2.-1.,0.,1.);
  // The four sides of the ball as the renderer cut them (partOfBall in city.h).
  vLight[0]=glow(-.56,.56); vLight[1]=glow(-1.75,-.56); vLight[2]=glow(.56,1.75); vLight[3]=glow(1.75,4.5332);
}`;
const LOOK = `
in vec2 vUv; flat in vec3 vLight[4]; out vec4 color;${SEEN}${WRAP}${FILM}${HAZARD}
uniform sampler2DArray uStage; uniform sampler2D uMap, uClouds, uCloudsLast;
uniform mat3 uTurn; uniform vec4 uFrame, uPicture, uS0, uS1, uBall, uCloud, uGive; uniform vec2 uS2; uniform vec3 uEye, uSky, uSun, uAbove, uLow, uSunAt; uniform float uAir, uShow, uRooms, uDots, uNight, uTime, uPower, uWave, uSwing, uFine, uWay, uPixel;
const float PI=3.14159265, COPIES_=${COPIES.toFixed(1)};
// What the ball shows at a place on it (longitude from the one that looks at the drone, latitude); \`grain\`: how much of it a point of the window covers.
vec3 crown(vec3 c, float lat) {
  float cap=smoothstep(1.24,CROWN,lat); if (cap>0.) { vec3 all=vec3(0.); for (int i=0;i<4;i++) all+=seen(vec2(.125+.25*float(i),.10),6.6,uArt.x)*.25; c=mix(c,all,smoothstep(.55,1.,cap)); }
  return mix(vec3(.60,.64,.70)*.4,c,uArt.y);
}
vec3 skin(float lon, float lat, float grain) { return crown(wrapped(onMap(lon,lat),max(log2(512.*grain/(CROWN-FOOT))-.35,0.)),lat); }
// Where a look meets the ball.
vec3 meets(vec3 d) { vec3 o=uEye-uBall.xyz; float t=-dot(d,o), q=t*t-dot(o,o)+uBall.w*uBall.w; return normalize(o+d*(t-sqrt(max(q,0.)))); }
vec2 placeOf(vec3 n) { return vec2(mod(atan(n.x,n.z)-uWay+PI,2.*PI)-PI,asin(clamp(n.y,-1.,1.))); }
vec3 sky(vec3 d) {
  float up=max(d.y,0.), s=max(dot(d,uSunAt),0.); vec3 c=mix(uLow,uAbove,1.-exp(-up*mix(5.,8.,uNight)));
  c+=uSun*(.012*pow(s,5.)+.05*pow(s,42.)); c+=(vLight[0]*.5+vLight[3]*.5)*.05*uNight*exp(-up*7.);
  vec2 at=d.xz/(1.+up)*.5+.5; at+=(pair(at*620.)-.5)*.0019+(pair(at*1700.)-.5)*.0010; vec4 k=mix(textureLod(uCloudsLast,at,0.),textureLod(uClouds,at,0.),uCloud.z)*smoothstep(.03,.22,up);
  vec3 white=mix(vec3(1.),uSun/max(max(uSun.r,uSun.g),1e-3),.55), day=white*uCloud.y*1.1*k.r+mix(uAbove*1.2+uLow*.34,vec3(uCloud.y*.34),.40)*k.g, night=uLow*(.40*k.g+.9*k.r)+(uLow*.8+(vLight[0]*.6+vLight[3]*.4)*uCloud.y*.9)*k.b;
  return c*(1.-k.a*.9)+mix(day,night,uNight);
}
void main() {
  vec2 uv=vec2(uFrame.x+(vUv.x-.5)*uFrame.z*uFrame.w,uFrame.y+(vUv.y-1.)*uFrame.z), p=clamp(vec2(uv.x-uPicture.x,uPicture.y-uv.y)/uPicture.zw,.0004,.9996); vec3 d=normalize(uTurn*vec3(uv,1.));
  vec4 a=textureLod(uStage,vec3(p,0.),uFine), b=textureLod(uStage,vec3(p,1.),uFine), e=textureLod(uStage,vec3(p,2.),uFine), h=textureLod(uStage,vec3(p,3.),uFine); a*=a*uS0; b*=b*uS1;
  ivec2 size=textureSize(uMap,0); size.y=size.y*2/3; ivec2 m=ivec2(p*vec2(size)); float gone=e.a, led=e.b, far=-3500.*log(max(1.-h.a,1e-3)); int number=int(texelFetch(uMap,m,0).r*255.+.5);
  vec3 hue=vec3(h.r,max(1.-h.r-h.g,0.),h.g); hue/=max(dot(hue,LUM),.05);
  // With every beat a wave of light leaves the ball and runs out over the town.
  vec3 place=uEye+d*far; float off=max(length(place.xz-uBall.xz)-uBall.w,0.), wave=1.+uWave*(.70*exp(-3.2*fract(uSwing*.5-off/900.))-.24);
  vec3 ball=(vLight[0]*a.b+vLight[1]*a.a+vLight[2]*b.r+vLight[3]*b.g)*wave*uPower*uGive.x, top=mix(vec3(1.),vLight[0]/max(dot(vLight[0],LUM),.05),uArt.y);
  vec3 c=hue*(uSky*a.r+uSun*a.g+ball+vec3(1.,.86,.68)*b.b*uGive.y+mix(vec3(1.,.62,.26),top*.7,.34)*b.a*uGive.z);
  if (number>0&&number<241) {
    // Hotel rooms: warm lamps, and the colours of the cover drawn over all the houses. Some go on and off.
    float n=float(number), r=fract(n*.7548777), slow=smoothstep(.25,.45,.5+.5*sin(uTime*mix(.06,.2,fract(n*.5698403))+n*2.39))*.75+.25; vec3 pane=seen(vec2(.5+uv.x*.5,.75-uv.y),4.6,uArt.x); float most=max(pane.r,max(pane.g,pane.b));
    pane=mix(vec3(1.,.80,.54),max(mix(vec3(dot(pane,LUM)),pane,1.4),0.)/max(most,.03)*mix(.5,1.,smoothstep(0.,.5,most)),uArt.y*.55); c+=pane*e.r*e.r*uS2.x*mix(1.,slow,step(.6,r))*(.8+.2*uPower)*uRooms;
  }
  c+=hue*e.g*e.g*uS2.y*uDots;
  // What glass mirrors of the ball is as live as the ball.
  if (h.b>.03) { vec2 g=texelFetch(uMap,ivec2(m.x/2,m.y/2+size.y),0).gb; c+=skin((g.x-.5)*2.*PI,(g.y-.5)*PI,.05)*h.b*h.b*uShow*uPower*1.3; }
  float air=1.-exp(-far/uAir); vec3 haze=uLow*mix(.95,.62,uNight)+(vLight[0]+vLight[3])*.006*uNight; c=mix(c,haze*(1.-gone-led),air*(1.-gone)*(1.-led));
  if (gone>.004) c+=sky(d)*gone;
  if (led>.003) {
    vec3 n=meets(d); float face=max(-dot(n,d),0.); vec2 at=placeOf(n), k=onMap(at.x,at.y), gx=onMap(placeOf(meets(normalize(uTurn*vec3(uv+vec2(uPixel,0.),1.)))))-k, gy=onMap(placeOf(meets(normalize(uTurn*vec3(uv+vec2(0.,uPixel),1.)))))-k;
    // Round the back of the map the step from one point to the next is not a whole turn, and near the crown not half of one.
    gx.x-=COPIES_*round(gx.x/COPIES_); gy.x-=COPIES_*round(gy.x/COPIES_); gx=clamp(gx,-.12,.12)*.78; gy=clamp(gy,-.12,.12)*.78;
    vec3 s=crown(wrapped(k,gx,gy),at.y)*uPower*(.60+.40*face)*uShow; s=lamps(film(s*1.05));
    // The dark skin between its lamps, in the light of the sky and the sun, and the leaning seams of its panels.
    float up=n.y*.5+.5, mirror=pow(1.-face,4.); s+=vec3(.030,.034,.042)*(uSky*mix(.35,1.,up)*2.+uSun*max(dot(n,uSunAt),0.)*1.5)+mirror*mix(uLow,uAbove,.4)*.35;
    c+=s*led;
  }
  color=vec4(min(c*uGive.w,vec3(40.)),1.);
}`;
// From the light of the picture to what a screen shows, still without its curve. Behind the words it is darker: `uVeil` is where they stood a moment ago.
// Light of the ball in the haze: what it shows, drawn out from its middle. Shafts that wander slowly, and none before the ball itself.
const SHAFTS = `
in vec2 vUv; uniform sampler2D uImage; uniform vec4 uDisc; uniform float uReach, uTime, uAspect, uLast; out vec4 color;${HAZARD}
float inside(vec2 p) { vec2 q=(p-uDisc.xy)/uDisc.zw; return 1.-smoothstep(.93,1.,length(q)); }
void main() {
  vec3 sum=vec3(0.); float all=0., own=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  for (int i=0;i<18;i++) { float t=(float(i)+own)/18., w=1.-t*.7; vec2 p=mix(vUv,uDisc.xy,t*uReach); vec3 c=texture(uImage,p).rgb; sum+=(uLast>.5?c:min(c,vec3(3.))*inside(p))*w; all+=w; } sum/=all;
  if (uLast>.5) { vec2 o=(vUv-uDisc.xy)*vec2(uAspect,1.); float a=atan(o.y,o.x)*3., n=soft(vec2(a*1.5+40.,uTime*.030))*.7+soft(vec2(a*3.7+90.,uTime*.05))*.3, q=length((vUv-uDisc.xy)/uDisc.zw); sum*=mix(.60,1.40,smoothstep(.15,.85,n))*smoothstep(.96,1.02,q)*exp(-max(q-1.,0.)*.55); }
  color=vec4(sum,1.);
}`;
const TONE = `
in vec2 vUv; uniform sampler2D uImage, uBloom, uVeil, uHalo, uShafts; uniform vec3 uHud; uniform vec4 uMore; uniform float uAspect; out vec4 color;${FILM}
void main() {
  vec3 c=mix(texture(uImage,vUv).rgb,texture(uBloom,vUv).rgb,uMore.x)+texture(uHalo,vUv).rgb*uMore.z+texture(uShafts,vUv).rgb*uMore.w; float dark=min(texture(uVeil,vUv).r*3.4,1.); dark=dark*dark*(3.-2.*dark)*uMore.y; c*=1.-dark;
  vec2 s=vec2((vUv.x-.5)*uAspect,1.-vUv.y), k=vec2(s.x/uHud.x,(s.y-uHud.y)/uHud.z), e=(vUv-.5)*vec2(1.,.8); float side_=k.x*k.x, calm_=exp(-(side_*side_*.34+k.y*k.y)*.9); c=mix(c,c/(1.+c*3.),calm_); c*=(1.-.60*calm_)*(1.-.52*smoothstep(.70,1.,s.y))*(1.-.55*dot(e,e));
  color=vec4(film(c),0.);
}`;
// Where the chalk is, small and soft; it comes and goes slowly.
const VEIL = `
in vec2 vUv; uniform sampler2D uImage; uniform vec2 uStep; uniform float uMark, uKeep; out vec4 color;
void main() { float sum=0., all=0.; for (int i=-6;i<=6;i++) { float w=exp(-float(i*i)*.075); vec4 t=texture(uImage,vUv+uStep*float(i)); sum+=min(uMark>.5?t.a:t.r,1.)*w; all+=w; } color=vec4(vec3(sum/all),uKeep); }`;
const LAST = `
in vec2 vUv; uniform sampler2D uImage; out vec4 color;
void main() { color=vec4(pow(clamp(texture(uImage,vUv).rgb,0.,1.),vec3(1./2.2))+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.,1.); }`;

window.createGlobe = (gl, kit) => {
const { program, bind, clampTexture, screenVertex, wake, target, NOISE } = kit;
const { add } = createSheets(gl, kit, 4), { art, blank, setCover, ...sleeve } = createArt(gl, kit), lights = window.createLights([], {}), { desk } = lights;
const look = program(VIEW, LOOK), down = program(screenVertex, DOWN), up = program(screenVertex, UP), tone = program(screenVertex, TONE), veil = program(screenVertex, VEIL), last = program(screenVertex, LAST), shafts = program(screenVertex, SHAFTS), weather = program(screenVertex, CLOUDS);
const life = window.createGlobeLife(gl, kit, { SEEN, WRAP });
const put = (shader, values) => { for (const [name, value] of Object.entries(values)) { const at = shader.at(name); if (at !== null) typeof value === 'number' ? gl.uniform1f(at, value) : gl['uniform'+value.length+'fv'](at, value); } };
const textures = (shader, list) => list.forEach(([name, texture, kind], i) => { const unit = i < NOISE ? i : i+1; bind(unit, texture, kind); gl.uniform1i(shader.at(name), unit); });

// ---- The sky: three maps of its clouds, as over the square (square.js) ------------------
const HEAVEN = 1024, STRIPS = 160; let heavens = null;
function clouds(state, time) {
  const paint = (to, from, rows, how) => { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, from, HEAVEN, rows); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); weather.use(); put(weather, { uSunAt:SUN, uWeather:how }); kit.fullScreen(to); gl.disable(gl.SCISSOR_TEST); };
  const how = () => { const t = state.still ? 0 : state.time%40000; return [time.cloud[0], t*.0040, t*.0014, t*.0030]; };
  if (!heavens) { heavens = { maps:[0, 1, 2].map(() => Object.assign(target(HEAVEN, HEAVEN, { kind:gl.RGBA8 }), { cover:time.cloud[0] })), done:0, how:how() }; paint(heavens.maps[1], 0, HEAVEN, heavens.how); paint(heavens.maps[0], 0, HEAVEN, heavens.how); }
  if (state.still) { if (!heavens.done && heavens.maps.slice(0, 2).every(map => Math.abs(map.cover-time.cloud[0]) < .01)) return 1; wake(); }
  if (!heavens.done) { heavens.how = how(); heavens.maps[2].cover = time.cloud[0]; }
  const rows = Math.ceil(HEAVEN/STRIPS); paint(heavens.maps[2], heavens.done, rows, heavens.how); heavens.done += rows;
  const part = Math.min(1, heavens.done/HEAVEN);
  if (part === 1) { heavens.maps.push(heavens.maps.shift()); heavens.done = 0; return 0; }
  return part;
}

// ---- Pictures ------------------------------------------------------------------
let built = null, wanted = null;
const drop = one => { for (const texture of [one?.texture, one?.map]) if (texture) gl.deleteTexture(texture); };
async function load(small) {
  life.load();
  if (wanted && (small || !wanted.small)) return wanted.done;
  const mine = wanted = { small };
  return mine.done = (async () => {
    const [w, h] = TOWN.size, next = {}, half = (width, height, resizeQuality) => small ? { resizeWidth:width>>1, resizeHeight:height>>1, resizeQuality } : {};
    const all = [0, 1, 2, 3].map(i => kit.picture('globe-'+i, 'avif', half(w, h*4, 'medium'))).concat(kit.picture('globe-map', 'png', half(w, h+(h>>1), 'pixelated'))); all.forEach(one => one.catch(() => {}));
    try {
      for (let i = 0; i < 4; i++) { const image = await all[i]; if (gl.isContextLost()) throw new Error('no graphics'); add(next, image, i); image.close(); }
      const map = await all[4]; next.map = gl.createTexture(); bind(0, next.map);
      for (const [key, value] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE]]) gl.pixelStorei(key, value);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, map); map.close();
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
    } catch (error) { drop(next); all.forEach(one => one.then(image => image.close?.(), () => {})); throw error; }
    bind(0, next.texture, gl.TEXTURE_2D_ARRAY); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); clampTexture(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR);
    if (wanted !== mine) { drop(next); return; }
    drop(built); built = Object.assign(next, { points:w/(small ? 2 : 1)/TOWN.picture[2] }); wake();
  })().catch(error => { if (wanted === mine) wanted = null; throw error; });
}

// ---- Drawing -------------------------------------------------------------------
let surfaces = null, sized = '';
function room(width, height) {
  const key = width+'x'+height; if (key === sized) return surfaces;
  dropRoom(); sized = key; const light = { kind:gl.R11F_G11F_B10F }, least = v => Math.max(2, Math.round(v));
  surfaces = { scene:target(width, height, light), flat:target(width, height), bloom:Array.from({ length:7 }, (_, i) => target(least(width/2**(i+1)), least(height/2**(i+1)), light)), rays:[0, 1].map(() => target(least(width/4), least(height/4), light)), marks:[0, 1, 2].map(() => target(least(width/12), least(height/12), { kind:gl.R16F })) };
  for (const one of surfaces.marks) { gl.bindFramebuffer(gl.FRAMEBUFFER, one.framebuffer); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  return surfaces;
}
function dropRoom() { if (surfaces) for (const item of Object.values(surfaces).flat()) item?.free?.(); surfaces = null; sized = ''; }
const powerNow = () => (.93+.09*desk.punch)*(.80+.20*Math.min(1, desk.power*1.4))*(1-.22*desk.hush);
const view = (time, still, aspect) => ({ frame:frameOf(aspect), aspect });
const finer = gl.getExtension('EXT_texture_filter_anisotropic'), FINE = finer ? Math.min(16, gl.getParameter(finer.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1, tuned = new WeakSet();
function show(state, { width, height }) {
  art.now ??= blank(); art.last ??= blank();
  if (finer) for (const one of [art.now, art.last]) if (!tuned.has(one)) { bind(0, one.texture); gl.texParameteri(gl.TEXTURE_2D, finer.TEXTURE_MAX_ANISOTROPY_EXT, FINE); tuned.add(one); }
  const { scene, flat, bloom, rays, marks } = room(width, height), time = timeOf(state.from, state.to, state.part), { frame } = state, pixel = frame[2]/height, { light } = TOWN, part = clouds(state, time);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  look.use();
  textures(look, [['uCover', art.now.texture], ['uLast', art.last.texture], ['uStage', built.texture, gl.TEXTURE_2D_ARRAY], ['uMap', built.map], ['uCloudsLast', heavens.maps[0].texture], ['uClouds', heavens.maps[1].texture]]);
  gl.uniformMatrix3fv(look.at('uTurn'), false, TOWN.turn);
  put(look, { uArt:[art.part, art.there, art.now.size, art.last.size], uFrame:frame, uPicture:TOWN.picture, uS0:light.slice(0, 4), uS1:light.slice(4, 8), uS2:light.slice(8), uBall:TOWN.ball, uEye:TOWN.eye, uWay:TOWN.way, uCloud:[...time.cloud, part, 0], uSunAt:SUN,
    uSky:time.sky, uSun:time.sun, uAbove:time.above, uLow:time.low, uAir:time.air, uShow:time.ball, uGive:[time.shine, time.lamps*.55, time.wash, time.light], uRooms:time.rooms, uDots:time.dots, uNight:state.night, uTime:state.still ? 0 : state.time%4096, uTurned:state.still ? 0 : state.time/ROUND%1*2*Math.PI,
    uPower:powerNow(), uWave:state.still ? 0 : desk.wave, uSwing:desk.swing%4096, uFine:Math.max(0, Math.log2(built.points*pixel)), uPixel:pixel });
  kit.fullScreen(scene);
  life.draw(scene, { frame, stage:built.texture, light, art:[art.now.texture, art.last.texture, [art.part, art.there, art.now.size, art.last.size]], turned:state.still ? 0 : state.time/ROUND%1*2*Math.PI, time, night:state.night, still:state.still, power:powerNow(), haze:time.low.map(c => c*mix(.95, .62, state.night)), blur:2.5, sunAt:SUN });
  down.use(); let from = scene;
  bloom.forEach((to, i) => { textures(down, [['uImage', from.texture]]); put(down, { uTexel:[1/from.width, 1/from.height], uFirst:i ? 0 : 1 }); kit.fullScreen(to); from = to; });
  up.use(); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, .60);
  for (let i = bloom.length-1; i > 0; i--) { textures(up, [['uImage', bloom[i].texture]]); put(up, { uTexel:[1/bloom[i].width, 1/bloom[i].height] }); kit.fullScreen(bloom[i-1]); }
  gl.disable(gl.BLEND);
  const disc = discOf(frame); shafts.use();
  for (const [i, reach] of [[0, .66], [1, .66/18]]) { textures(shafts, [['uImage', i ? rays[0].texture : bloom[1].texture]]); put(shafts, { uDisc:disc, uReach:reach, uLast:i, uTime:state.still ? 0 : state.time%4096, uAspect:state.aspect }); kit.fullScreen(rays[i]); }
  tone.use(); textures(tone, [['uImage', scene.texture], ['uBloom', bloom[0].texture], ['uVeil', marks[2].texture], ['uHalo', bloom[4].texture], ['uShafts', rays[1].texture]]); put(tone, { uHud:state.hud, uMore:[time.bloom*(1+.15*desk.punch), time.veil, time.halo[0]*(1+.15*desk.punch), time.halo[1]*(.85+.3*desk.punch)], uAspect:state.aspect }); kit.fullScreen(flat);
  // The words, by the same hand as before the stages; then where they are, soft, for the next picture.
  gl.bindFramebuffer(gl.FRAMEBUFFER, flat.framebuffer); gl.viewport(0, 0, width, height); state.write?.();
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); veil.use(); const { width:w, height:h } = marks[0];
  textures(veil, [['uImage', flat.texture]]); put(veil, { uStep:[.9/w, 0], uMark:1, uKeep:1 }); kit.fullScreen(marks[0]);
  textures(veil, [['uImage', marks[0].texture]]); put(veil, { uStep:[0, .9/h], uMark:0 }); kit.fullScreen(marks[1]);
  const keep = state.still ? 1 : 1-Math.exp(-state.dt*7); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, keep); textures(veil, [['uImage', marks[1].texture]]); put(veil, { uStep:[.9/w, 0] }); kit.fullScreen(marks[2]); gl.disable(gl.BLEND);
  last.use(); textures(last, [['uImage', flat.texture]]); kit.fullScreen(null);
}
function step(dt, state) { lights.step(state.now, dt, state); sleeve.step(dt); life.step(dt, state.still); }
return { whole:true, chalk:true, load, setCover, view, step, show, lights, desk, crowd:{ count:0 }, ready:() => Boolean(built), empty:sleeve.empty, art, lamps:0,
  free() { life.free(); drop(built); built = wanted = null; dropRoom(); sleeve.free(); heavens?.maps.forEach(map => map.free()); heavens = null; } };
};
// Two walls of words, left and right of the ball, as before the stages: large at the edges of the window, smaller where they end.
window.createGlobe.groundOf = (aspect, { LENS, EYE, HORIZON }) => {
  const outer = aspect*.47, inner = Math.max(.30, .36+(aspect-2.37)*.05), z0 = 5.15, z1 = z0*Math.max(1.25, Math.min(1.9, 1.30+(aspect-1.333)*.50)), base = (z, line) => EYE+(HORIZON-line)*z/LENS;      // turned into the picture just as far as the concert's walls
  if (outer-inner < .28) { const z = 6.6, width = Math.min((aspect-.10)/LENS*z, 1.5/LENS*z), low = EYE+(HORIZON-.855)*z/LENS; return { inner:0, outer:0, near:[0, 0], walls:[{ side:0, width, height:.8, base:low, origin:[-width/2, 0, z], along:[1, 0, 0], normal:[0, 0, -1] }] }; }
  const far = [outer/LENS*z0, z0, base(z0, .775)], near = [inner/LENS*z1, z1, base(z1, .715)], width = Math.hypot(near[0]-far[0], near[1]-far[1]);
  return { inner:0, outer:0, near:[0, 0], walls:[-1, 1].map(side => {
    const [a, b] = side < 0 ? [[-far[0], far[1], far[2]], [-near[0], near[1], near[2]]] : [near, far], along = [(b[0]-a[0])/width, (b[2]-a[2])/width, (b[1]-a[1])/width];
    return { side, width, height:2.7, alike:1.45, gap:.20, deep:1.2, base:a[2], origin:[a[0], 0, a[1]], along, normal:[along[2], 0, -along[0]] }; }) };
};
})();
