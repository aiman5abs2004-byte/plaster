'use strict';
// The theme Building: Times Square in New York as it is, measured house by house, with everything that shines there made live.
//
// The square was modelled and rendered ahead of time, one set of pictures for every place somebody stands to look at it: grey light for each
// group of its billboards, for the sky and for the sun, what colour the things are, how strongly glass mirrors and how wet the street is
// (plaster/building-*.avif), and a map that says how far away a point is, on which board it lies, behind which window, and which board a pane of
// glass mirrors (plaster/building-*-map.png). Where every board is stands in square-plan.js, in metres.
//
// What hangs there is made here, for every single board:
//  - printed boards show the album cover, and in the middle it stands on the tower;
//  - digital ones show the line that is sung right now, one word in each screen, from left to right (square-words.js);
//  - behind the windows of the offices it is as light as the cover is at that place: all of them together are the cover.
// Then comes what makes it real: the wet street mirrors all of it, the lamps bloom, their light stands in the air as rays, and every colour
// of the menu is a time of the day.
(() => {
const { boards:BOARDS, shots:SHOTS, around:AROUND, ring:RING } = window.SQUARE, { createSheets, createArt, SEEN } = window.createMainStage.parts, { CODE } = window.createSquareWords;
const COVER = 0, TOWER = 1, ROUND = 8, ROWS = 5;
const SINGING = 'a';                              // the view in which the words are sung: the tower stands in the middle of it
// Where else somebody stands while nobody sings, one after the other: every board of the square can be seen well from at least one of these places.
const TOUR = ['a', 'n1', 's1', 'n5', 'n3', 's2', 'n4', 'n6', 's4', 'n2', 's5', 'n7', 's3', 'n8', 's6', 'n9', 'n10'].filter(name => SHOTS[name]);
const STAY = 13, HOME = 2.6, FREE = 9, AFTER = 3.5, SOFT = 1.4;      // seconds: how long a view stays; back before the next word; how long a break has to be; how long after the last word; from one view to the next
const length = v => Math.hypot(...v), clamp = (x, a=0, b=1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a+(b-a)*t, ease = t => t*t*(3-2*t);

// ---- Times of the day ---------------------------------------------------------------
// What each colour of the menu is out here. Light is as strong as a camera would see it: `sky` is what the open sky gives to the things, `sun`
// the sun; `above` and `low` are the colours of the sky up there and near the ground, `air` the haze and how far one sees in it (metres);
// `lamps` how much light the boards throw, `rooms` how bright the offices are, `wet` how wet the street is, `cloud` how much of the sky they cover
// and how bright they are, `bloom` and `rays` how much the light spreads.
const TIMES = {
  dark:     { sky:[.030,.037,.058], sun:[0,0,0], above:[.009,.012,.024], low:[.052,.046,.054], air:[.040,.038,.046, 600], lamps:6.48, rooms:1.16, wet:1.81, cloud:[.60,.060], bloom:.16, rays:.95 },
  crimson:  { sky:[.060,.026,.034], sun:[0,0,0], above:[.018,.005,.010], low:[.110,.030,.030], air:[.075,.024,.028, 560], lamps:6.21, rooms:1.16, wet:1.81, cloud:[.65,.070], bloom:.17, rays:1.0 },
  malachite:{ sky:[.022,.048,.044], sun:[0,0,0], above:[.004,.013,.014], low:[.026,.062,.052], air:[.024,.058,.050, 300], lamps:6.21, rooms:1.16, wet:1.81, cloud:[.70,.060], bloom:.20, rays:1.3 },
  lapis:    { sky:[.120,.185,.360], sun:[0,0,0], above:[.022,.052,.170], low:[.200,.250,.400], air:[.090,.130,.240, 720], lamps:5.94, rooms:1.26, wet:1.67, cloud:[.46,.10], bloom:.15, rays:.8 },
  umber:    { sky:[.070,.046,.028], sun:[0,0,0], above:[.016,.011,.010], low:[.115,.066,.032], air:[.085,.052,.028, 480], lamps:6.21, rooms:1.47, wet:1.59, cloud:[.60,.070], bloom:.17, rays:1.0 },
  light:    { sky:[1.36,1.56,1.90], sun:[6.0,5.5,4.7], above:[.055,.150,.420], low:[.40,.52,.68], air:[.42,.52,.66, 1050], lamps:.42, rooms:.52, wet:.62, cloud:[.46,.95], bloom:.060, rays:.24 },
  sandstone:{ sky:[1.02,.86,.82], sun:[7.4,4.3,1.9], above:[.10,.14,.25], low:[.95,.50,.22], air:[.70,.40,.21, 700], lamps:.85, rooms:1.04, wet:.75, cloud:[.55,.80], bloom:.085, rays:.45 },
  rose:     { sky:[.72,.58,.78], sun:[4.6,2.7,2.7], above:[.13,.13,.27], low:[.74,.39,.42], air:[.52,.32,.38, 560], lamps:1.15, rooms:1.17, wet:.85, cloud:[.62,.66], bloom:.095, rays:.42 },
};
function timeOf(from, to, part) {
  const a = TIMES[from] ?? TIMES.dark, b = TIMES[to] ?? TIMES.dark;
  return Object.fromEntries(Object.keys(a).map(key => [key, Array.isArray(a[key]) ? a[key].map((v, i) => mix(v, b[key][i], part)) : mix(a[key], b[key], part)]));
}
const SUN = (v => v.map(c => c/length(v)))([-.17, .55, -1]);      // as in plaster-source/stage/city.h

// ---- How a shot fills the window ---------------------------------------------------
// The picture was taken with a shifted lens, so a window is a cut-out of it: `middle` is what stands in the middle of the
// window, `high` how much of the picture it is high, `top` its upper edge.
const FRAMES = {
  // The screens on both sides have to be seen whole. The lower edge leaves room for the title and the buttons.
  a(aspect, { v:[low, top] }) { const high = Math.min(top-low, Math.max(.97, 1.87/aspect)); return { middle:-.019, high, top:Math.max(low, -.185-(high-.97)*.302)+high }; },
};
// Everywhere else the street with its people stays in the picture: a wide window shows less of the sky.
const street = ({ u:[u0, u1], v:[v0, v1] }, aspect) => { const high = Math.min(v1-v0, (u1-u0)*.985/aspect); return { middle:(u0+u1)/2, high, top:Math.min(v1, Math.max(v0, -.17)+high) }; };
function frameOf(name, aspect) {
  const shot = SHOTS[name], { u:[u0, u1], v:[v0, v1] } = shot, frame = FRAMES[name]?.(aspect, shot) ?? street(shot, aspect);
  // Never beyond the picture, with a little room for the breath of the view.
  const high = Math.min(frame.high, (v1-v0)*.985, (u1-u0)*.985/aspect), half = high*aspect/2;
  return { middle:clamp(frame.middle, u0+half, u1-half), high, top:clamp(frame.top, v0+high, v1), steady:.34, cover:.305 };
}

// ---- The numbers of all boards for one or more eyes ---------------------------------------
// Five rows of four numbers for each: three that turn a look into a place on the board, and with them what it is, how wide it is for its
// height, and a number of its own; how its cover lies on it; how wide and high it is (metres), and which way its lower edge runs. Below them
// the same for the next eye: for a shot that is the one that looks up out of the wet street.
const inverse = ([a, b, c, d, e, f, g, h, i]) => { const A = e*i-f*h, B = f*g-d*i, C = d*h-e*g, det = a*A+b*B+c*C; return [A, c*h-b*i, b*f-c*e, B, a*i-c*g, c*d-a*f, C, b*g-a*h, a*e-b*d].map(v => v/det); };
function tableOf(eyes) {
  const count = BOARDS.length+1, data = new Float32Array(count*ROWS*4*eyes.length);
  eyes.forEach((eye, one) => BOARDS.forEach((board, k) => {
    const n = k+1, [kind, x, y, z, ...rest] = board, own = (n*.61803)%1, up = eye[1], put = (row, ...v) => data.set(v, ((row+one*ROWS)*count+n)*4); let wide, high, along = [0, 0];
    if (rest.length < 6) {
      const [r, a0, a1, h] = rest; wide = r*(a1-a0); high = h;
      put(0, x-eye[0], z-eye[2], r, kind+ROUND); put(1, a0, a1, y-up, wide/high); put(2, h, 0, 0, own);
    } else {
      const U = rest.slice(0, 3), V = rest.slice(3), O = [x-eye[0], y-up, z-eye[2]], M = inverse([U[0], V[0], O[0], U[1], V[1], O[1], U[2], V[2], O[2]]); wide = length(U); high = length(V); along = [U[0]/wide, U[2]/wide];
      put(0, ...M.slice(0, 3), kind); put(1, ...M.slice(3, 6), wide/high); put(2, ...M.slice(6), own);
    }
    const aspect = wide/high;
    if (kind === TOWER) put(3, 1, 1, aspect, 1/aspect);
    // A long board has the cover on it several times, side by side or one above the other, each nearly whole.
    else if (kind === COVER) { const x = Math.max(1, Math.round(aspect)), y = Math.max(1, Math.round(1/aspect)), one = aspect*y/x; put(3, x, y, Math.min(1, one), Math.min(1, 1/one)); }
    put(4, wide, high, ...along);
  }));
  return { data, count };
}
// ---- Shaders ---------------------------------------------------------------------
// The curve of a film: soft in the dark and in the light. What a screen shows goes through its opposite first, so that a cover comes out in
// its own colours although its lamps are far brighter than the street.
const FILM = `
const vec3 LUM=vec3(.25,.60,.15);
vec3 film(vec3 x) { return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 lamps(vec3 y) { y=clamp(y,0.,.965); vec3 b=.03-.59*y; return (sqrt(b*b+.56*(2.51-2.43*y)*y)-b)/(2.*(2.51-2.43*y)); }`;
const HAZARD = `
uniform sampler2D uNoise;   // random numbers, made once (gallery.js)
float soft(vec2 p) { vec2 i=floor(p), f=fract(p); return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).r; }
vec2 pair(vec2 p) { vec2 i=floor(p), f=fract(p); return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).rg; }`;
const VIEW = `
out vec2 vUv; flat out vec3 vLight[5], vNeon[4];${SEEN}
// Light that comes from a board has the colours it shows, a little purer, and is never dark.
vec3 glow(vec2 k, float level) { vec3 c=mix(vec3(.62,.66,.72),seen(k,level,uArt.x),uArt.y); c=max(mix(vec3(dot(c,vec3(.25,.60,.15))),c,1.05),c*.3); return c*clamp(.62/max(max(c.r,max(c.g,c.b)),.02),1.,6.); }
uniform vec3 uGem[4];
void main() {
  vUv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.); gl_Position=vec4(vUv*2.-1.,0.,1.);
  vLight[0]=glow(vec2(.5,.5),7.6); vLight[1]=glow(vec2(.22,.40),7.); vLight[2]=glow(vec2(.78,.60),7.); vLight[3]=glow(vec2(.45,.80),6.8); vLight[4]=glow(vec2(.60,.18),6.8);
  for (int i=0;i<5;i++) vLight[i]=mix(vec3(1.04,1.,.92)*dot(vLight[i],vec3(.25,.60,.15)),vLight[i],.14);      // the houses keep their own colours: of the cover's only a breath, as big screens leave on stone
  // Neon has a colour of the cover, but always a clear one.
  for (int i=0;i<4;i++) { vec3 c=uGem[i]; float most=max(c.r,max(c.g,c.b)), least=min(c.r,min(c.g,c.b)); c=most-least<.12*most?vec3(1.,.74,.42):(c-least*.72)/max(most-least*.72,1e-3); c=mix(c,vec3(1.,.95,.88)*dot(c,vec3(.25,.60,.15)),.12); vNeon[i]=c/max(dot(c,vec3(.25,.60,.15)),.22); }
}`;
const LOOK = `
in vec2 vUv; flat in vec3 vLight[5], vNeon[4]; out vec4 color;${SEEN}${FILM}${HAZARD}
uniform sampler2DArray uStage; uniform sampler2D uMap, uBoard, uMirror, uLife, uShade, uClouds, uCloudsLast;
uniform vec4 uPicture, uPart, uFrame, uInk[4], uS0, uS1; uniform ivec4 uGrid; uniform vec2 uSway; uniform mat3 uTurn;      // picture: left, top, width, height of what was rendered | part: where that lies in the sheet | frame: middle, top, how high the window is, its shape | s0, s1, s2: how strongly each light was written
uniform vec3 uSky, uSun, uAbove, uLow, uSunAt; uniform vec4 uAir, uCloud; uniform vec2 uS2; uniform float uNight, uTime, uPower, uWave, uSwing, uFine, uPixel, uCoverAt, uLamps, uRooms, uWet, uDense, uEye, uBand;
#ifdef AROUND
int gEye=0; vec3 gWay;      // which of the eyes looks, and where to
vec4 of(int id, int row) { return texelFetch(uBoard,ivec2(id,row+gEye),0); }
vec3 wayOf(vec2 uv) { return gWay; }
#else
vec4 of(int id, int row) { return texelFetch(uBoard,ivec2(id,row+LOWER),0); }
vec3 wayOf(vec2 uv) { return uTurn*vec3(uv,1.); }
#endif
// The cover, very soft and without steps between its points.
vec3 cloth(vec2 k, float level) {
  float n=512./exp2(level); vec2 p=k*n-.5, f=fract(p); p=floor(p)+.5; vec2 a=(1.-f)*(1.-f)*(1.-f)/6., b=(4.-6.*f*f+3.*f*f*f)/6., d=f*f*f/6., c=1.-a-b-d, g=a+b, h=c+d, u=(p-1.+b/g)/n, v=(p+1.+d/h)/n;
  return (seen(u,level,uArt.x)*g.x+seen(vec2(v.x,u.y),level,uArt.x)*h.x)*g.y+(seen(vec2(u.x,v.y),level,uArt.x)*g.x+seen(v,level,uArt.x)*h.x)*h.y;
}
${CODE}
// Where on a board a look lands: from its left edge to the right one, from the lower edge to the upper one.
vec2 onBoard(vec4 r0, vec4 r1, vec4 r2, vec2 uv) {
  vec3 d=wayOf(uv);
  if (r0.w>7.5) { float a=d.x*d.x+d.z*d.z, b=d.x*r0.x+d.z*r0.y, c=r0.x*r0.x+r0.y*r0.y-r0.z*r0.z, t=(b-sqrt(max(0.,b*b-a*c)))/a; return vec2((atan(t*d.x-r0.x,t*d.z-r0.y)-r1.x)/(r1.y-r1.x),(t*d.y-r1.z)/r2.x); }
  vec3 q=vec3(dot(r0.xyz,d),dot(r1.xyz,d),dot(r2.xyz,d)); return q.xy/q.z;
}
// What a board shows at one place; kx and ky say how much of it one point of the window covers.
vec3 shown(int id, vec2 k, vec2 kx, vec2 ky) {
  vec4 r0=of(id,0), r1=of(id,1), r2=of(id,2), r3=of(id,3), r4=of(id,4); float kind=mod(r0.w,8.), own=r2.w;
  if (kind<.5) {
    // Printed: the cover on paper or cloth, in the light of its lamps.
    vec2 size=r3.xy*r3.zw, c=(fract(clamp(k,.0005,.9995)*r3.xy)-.5)*r3.zw+.5; float level=log2(512.*max(max(length(kx*size),length(ky*size)),1e-6))-.35;
    return seen(vec2(c.x,1.-c.y),level,uArt.x)*mix(.86,.78,uNight)*mix(1.06,.90,k.y);
  }
  if (kind<1.5) {
    // The tower: the whole cover, and behind it once more, as high as the tower and out of focus.
    float level=log2(512.*max(max(length(kx),length(ky)*r3.w),1e-6))-.35; vec2 c=vec2(k.x,(uCoverAt-k.y)*r3.w+.5); float away=abs(c.y-.5)-.5, edge=max(length(ky)*r3.w,1e-4); vec3 whole=seen(c,max(level,0.),uArt.x);
    if (away<=0.) return whole;
    vec2 b=vec2(.5+(k.x-.5)*r3.z*1.5+.05*sin(uTime*.06),mix(.96,.04,k.y)+.02*sin(uTime*.047)); vec3 run=cloth(b,5.4); run=max(mix(vec3(dot(run,LUM)),run,1.22),0.)*mix(.72,.60,uNight);
    // The cover throws a soft shadow on it. With every beat a brighter place starts there and travels to the ends.
    run*=mix(.42,1.,smoothstep(-.03,.42,away)); float f=fract(uSwing*.5-away*.21); run*=1.+uWave*(1.3*smoothstep(0.,.14,f)*exp(-4.2*max(f-.14,0.))-.36);
    return mix(whole,run,min(away/edge,1.));
  }
  // Digital: a part of the cover that drifts slowly, darker than it is, and before it a word.
  float wide=r1.w; vec2 crop=vec2(min(1.,wide),min(1.,1./wide))*.74, w=.5+(k-.5)*crop+(1.-crop)*.46*vec2(sin(own*37.+uTime*.055),cos(own*53.+uTime*.043)); float level=max(log2(512.*max(max(length(kx*crop),length(ky*crop)),1e-6))-.35,.6); vec3 wash=mix(uLow*1.6+.02,seen(vec2(w.x,1.-w.y),level,uArt.x),uArt.y);      // a part of the cover itself, as large as the screen
  float most=max(wash.r,max(wash.g,wash.b)); vec3 pure=max(mix(vec3(dot(wash,LUM)),wash,1.02),0.);
  vec3 ground=pure*mix(mix(.66,.54,k.y),mix(.86,.70,k.y),uNight)+.010; vec4 a=texelFetch(uSpell,ivec2(id,0),0);
  return a.z<-.5?banded(id,k,kx,ky,r4.xy,ground*.6,a):spelled(id,k,kx,ky,r4.xy,ground,own);
}
// The rows of lamps a screen is made of. They stand closer than a window can show from here, so the finest spacing that still has four points to a row is taken,
// and from one spacing to the next it goes over softly. It is as much brighter on the lamps as it is darker between them: the screen as a whole stays as bright as it was.
float lampRow(float at, float finest) { float n=exp2(floor(finest)); return -mix(cos(6.2831853*at*n),cos(12.5663706*at*n),smoothstep(.45,1.,fract(finest))); }
vec3 board(int id, vec2 uv) {
  vec4 r0=of(id,0), r1=of(id,1), r2=of(id,2), r4=of(id,4); vec2 k=onBoard(r0,r1,r2,uv), kx=onBoard(r0,r1,r2,uv+vec2(uPixel,0.))-k, ky=onBoard(r0,r1,r2,uv+vec2(0.,uPixel))-k;
  // How the look goes on behind the glass.
  vec3 d=wayOf(uv); float a=r1.x+k.x*(r1.y-r1.x); vec2 s=r0.w>7.5?vec2(cos(a),-sin(a)):r4.zw; gLean=vec2(d.x*s.x+d.z*s.y,d.y)/max(d.x*s.y-d.z*s.x,.02);
  vec3 c=lamps(shown(id,k,kx,ky));
  if (mod(r0.w,8.)>.5) {
    // Close by one sees that a screen is put together from squares of a metre.
    vec2 size=r4.xy, m=k*size/.96, px=vec2(length(vec2(kx.x,ky.x)),length(vec2(kx.y,ky.y)))*size/.96, seam=smoothstep(.5-px*1.3,vec2(.5),abs(fract(m)-.5)); float close_=smoothstep(.16,.05,max(px.x,px.y)); c*=1.-max(seam.x,seam.y)*.16*close_;
    // No two of them are equally bright, and by day the sky lies on their black fronts.
    vec2 cell=floor(m); c*=1.+.075*close_*(texelFetch(uNoise,ivec2(mod(cell+float(id)*17.,256.)),0).r-.5); c+=(uSky*.012+uSun*.0022)*(1.-uNight)*(.8+.4*soft(m*.31+float(id)));
    vec2 fine=min(-log2(max(px*4.,1e-5)),5.), there=smoothstep(1.,2.2,fine); c*=(1.+.34*there.y*lampRow(m.y,max(fine.y,0.)))*(1.+.17*there.x*lampRow(m.x,max(fine.x,0.)));
  }
  return c;
}
// The sky over the square: clear up there and full of light near the ground; clouds that the town or the sun shine on.
vec3 sky(vec3 d) {
  float up=max(d.y,0.), s=max(dot(d,uSunAt),0.); vec3 c=mix(uLow,uAbove,pow(smoothstep(0.,.80,up),.62));
  c+=uSun*(.016*pow(s,5.)+.050*pow(s,42.)+.22*pow(s,900.)+40.*smoothstep(.999978,.999992,s));
  // The clouds, worked out beforehand (CLOUDS): what of them the sun reaches, the sky, and the light of the town below, and how dense they are.
  vec2 at=d.xz/(1.+up)*.5+.5; at+=(pair(at*620.)-.5)*.0019+(pair(at*1700.)-.5)*.0010; vec4 k=mix(textureLod(uCloudsLast,at,0.),textureLod(uClouds,at,0.),uCloud.z)*smoothstep(.02,.17,up);
  vec3 white=mix(vec3(1.),uSun/max(max(uSun.r,uSun.g),1e-3),.55), day=white*uCloud.y*1.15*k.r+mix(uAbove*1.2+uLow*.34,vec3(uCloud.y*.34),.40)*k.g+uSun*(.20*pow(s,10.)+.5*pow(s,90.))*k.r;
  vec3 night=uLow*(.55*k.g+1.5*k.r)+(uLow*1.25+(vLight[0]*.6+vLight[3]*.4)*uCloud.y*.95)*k.b;
  return c*(1.-k.a*mix(.96,.90,uNight))+mix(day,night,uNight);
}
#ifndef UNDER
// The wet street: a mirror, clear in its puddles and rough where the stones show. Seen so flat, a rough one draws every light out into a
// long upright streak.
vec3 mirrored(vec2 uv, float wet) {
  float v=-uv.y, far=uEye/max(v,.004); vec2 at=vec2(uv.x*far,far), near=vec2(1.)/(1.+far*vec2(.05,.10)); float calm_=smoothstep(.42,.92,wet), rough=mix(.080,.0040,calm_);
  vec2 n=((pair(at*2.3)-.5)*.6*near.x+(pair(at*7.1+3.)-.5)*.4*near.y)*mix(.030,.0045,calm_); n+=(pair(at*.9+uTime*vec2(.05,.09))-.5)*.0030*calm_;
  vec2 c=vec2(uv.x+2.*v*n.x*3.,v-2.*n.y); float gap=rough*1.15, level=clamp(log2(gap*uDense),0.,5.); vec3 sum=vec3(0.); float all=0.;
  for (int i=-5;i<=6;i++) { float x=float(i)*.46, w=exp(-.42*x*x); vec2 q=vec2(c.x,c.y+x*gap*1.8); w*=smoothstep(-.02,.012,q.y); q.y=abs(q.y); sum+=textureLod(uMirror,vec2((q.x-uFrame.x)/(uFrame.z*uFrame.w)/MARGIN+.5,q.y/DEEP),level).rgb*w; all+=w; }
  return sum/max(all,.6);
}
#endif
#ifdef AROUND
// All that is around some places of the avenue, side by side, each folded onto a square: what the paint and the windows of the cars mirror.
void main() {
  float cell=min(floor(vUv.x*PLACES),PLACES-1.); gEye=int(cell)*5; vec2 e=vec2(fract(vUv.x*PLACES),vUv.y)*2.-1.; vec3 d=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); if (d.y<0.) d.xz=(1.-abs(d.zx))*vec2(d.x<0.?-1.:1.,d.z<0.?-1.:1.); gWay=d=normalize(d);
  vec4 map=texelFetch(uMap,ivec2(vUv*vec2(uGrid.zw)),0), a=textureLod(uStage,vec3(vUv,0.),0.), b=textureLod(uStage,vec3(vUv,1.),0.), k=textureLod(uStage,vec3(vUv,2.),0.), h=textureLod(uStage,vec3(vUv,3.),0.); int id=int(map.g*255.+.5), number=int(map.b*255.+.5); a*=a*uS0; b*=b*uS1;
  vec3 hue=vec3(h.r,max(1.-h.r-h.g,0.),h.g); hue/=max(dot(hue,LUM),.05);
  vec3 c=hue*(uSky*a.r+uSun*a.g+((vLight[0]*a.b+vLight[1]*a.a+vLight[2]*b.r+vLight[3]*b.g)*uPower+vec3(1.,.80,.56)*b.b*1.1+vLight[4]*b.a*2.*uPower)*uLamps);
  if (number>0&&number<241) c+=vec3(1.,.84,.64)*k.r*k.r*uS2.x*uRooms*2.; else if (number>240) c+=vNeon[min(number-241,3)]*k.g*k.g*uS2.y*1.25; else c+=hue*k.g*k.g*uS2.y*1.25;
  c+=sky(d)*k.a; if (k.b>.003&&id>0) c+=lamps(shown(id,onBoard(of(id,0),of(id,1),of(id,2),vec2(0.)),vec2(.03,0.),vec2(0.,.02)))*uPower*k.b;
  color=vec4(min(c,vec3(40.)),1.);
}
#else
void main() {
  // Where a point of the window lies in the picture. When the head moves, what is near moves further.
  vec2 q=vec2(uFrame.x+(vUv.x-.5)*uFrame.z*uFrame.w,uFrame.y+(vUv.y-1.)*uFrame.z), uv=q, at; ivec2 m; vec4 map;
  for (int i=0;i<3;i++) { at=vec2(uv.x-uPicture.x,uPicture.y-uv.y)/uPicture.zw; m=clamp(ivec2(at*vec2(uGrid.zw)),ivec2(0),uGrid.zw-1)+uGrid.xy; map=texelFetch(uMap,m,0); if (i<2) uv=q+uSway*map.r*.125; }
  vec2 p=uPart.xy+clamp(at,.0005,.9995)*uPart.zw; vec4 a=textureLod(uStage,vec3(p,0.),uFine), b=textureLod(uStage,vec3(p,1.),uFine), e=textureLod(uStage,vec3(p,2.),uFine), h=textureLod(uStage,vec3(p,3.),uFine);
  int id=int(map.g*255.+.5), number=int(map.b*255.+.5); float gone=e.a, led=e.b, far=8./max(map.r,.004); vec3 d=uTurn*vec3(uv,1.);
  // The things in the light of the sky, of the sun, and of the boards, each group in the colours it shows. With every beat a wave of it runs
  // from the tower through the square.
  float wave=1.+uWave*(.80*exp(-3.2*fract(uSwing-length(vec2(uv.x,(uv.y-.35)*.8))*.62))-.28); a*=a*uS0; b*=b*uS1;
  vec3 hue=vec3(h.r,max(1.-h.r-h.g,0.),h.g); hue/=max(dot(hue,LUM),.05); vec4 shade=vec4(0.);
#ifndef UNDER
  // What people and cars take from the ground, and what their lamps give to it.
  if (vUv.y<uBand&&h.a>.01) { vec2 s=vec2(vUv.x,vUv.y/uBand), o=.75/vec2(textureSize(uShade,0)); for (int i=0;i<4;i++) shade+=texture(uShade,s+(vec2(i&1,i>>1)*2.-1.)*o)*.25; }
#endif
  a.rg*=vec2(1.-.82*shade.g,(1.-shade.r)*(1.-.82*shade.g)); a.ba*=1.-.74*shade.g; b*=1.-.74*shade.g;
  vec3 lamp=(vLight[0]*a.b+vLight[1]*a.a+vLight[2]*b.r+vLight[3]*b.g)*wave*uPower+vec3(1.,.80,.56)*b.b*1.1+vLight[4]*b.a*2.*uPower, c; c=hue*(uSky*a.r+uSun*a.g+lamp*uLamps)+hue*(vec3(1.,.92,.78)*shade.b*.20+vec3(1.,.035,.02)*shade.a*.16)*uNight;
  if (number>0&&number<241) {
    // Offices and shops have the light of real rooms: most of it warm, some of it neutral or like cold tubes, and every room a little different.
    // Now and then somebody switches one off.
    float n=float(number), r=fract(n*.7548777), kind=fract(n*.3819660), slow=smoothstep(.25,.45,.5+.5*sin(uTime*mix(.02,.06,fract(n*.5698403))+n*2.39))*.75+.25, light=e.r*e.r*uS2.x*mix(1.,slow,step(.80,r))*mix(.72,1.18,fract(n*.6180340));
    vec3 pane=kind<.52?mix(vec3(1.12,.86,.58),vec3(1.08,.92,.72),kind/.52):kind<.84?vec3(1.02,.98,.90):vec3(.90,1.,1.10);
    c+=pane*mix(vec3(1.),hue,.92)*light*uRooms*2.6;
  }
  // Lamps and letters: with a colour of their own, or like neon with one of the cover's.
  float bright=e.g*e.g*uS2.y; c+=(number>240?vNeon[min(number-241,3)]*(.86+.14*uPower):hue)*bright*mix(1.9,1.25,uNight);
  // What the glass of the windows mirrors is just as live as the board itself.
  if (h.b>.03) { vec3 g=texelFetch(uMap,ivec2(m.x/2,m.y/2+textureSize(uMap,0).y*2/3),0).rgb; int other=int(g.r*255.+.5); if (other>0) c+=lamps(shown(other,g.gb,vec2(.055,0.),vec2(0.,.045)))*h.b*h.b*uPower; }
#ifndef UNDER
  if (h.a>.01&&uv.y<-.006) { float v=-uv.y, face=v/sqrt(1.+uv.x*uv.x+v*v), f=.02+.98*pow(1.-face,5.), wet=h.a; c=c*mix(1.,.66,uWet*wet)+mirrored(uv,wet)*f*mix(.55,1.,wet)*wet*uWet;
    // The sun on it.
    vec3 k=normalize(uSunAt-normalize(d)); float n=max(k.y,0.), r=.055; c+=uSun*min(a.g*14.,1.)*wet*uWet*f*.9*r/(3.14*pow(n*n*(r-1.)+1.,2.)); }
#endif
  // Air: the avenues fade away in it, and it takes on the light of the square.
  float air=1.-exp(-max(far-45.,0.)/uAir.w); vec3 haze=uAir.rgb+(vLight[0]+vLight[3])*.012*uNight+uSun*.030*pow(max(dot(normalize(d),uSunAt),0.),6.); c=mix(c,haze*(1.-gone-led),air*(1.-gone));
  if (gone>.004) c+=sky(normalize(d))*gone;
  if (led>.003&&id>0) c+=mix(board(id,uv)*uPower,haze,air*.45)*led;
  float share=gone-led;
#ifndef UNDER
  if (vUv.y<uBand) { vec4 life=texture(uLife,vec2(vUv.x,vUv.y/uBand)); c=c*(1.-life.a)+life.rgb; share*=1.-life.a; }
#endif
  color=vec4(min(c,vec3(40.)),share);
}
#endif`;
// From one size to the next smaller one: thirteen points in five groups, and at first those with a single very bright one count less.
const DOWN = `
in vec2 vUv; uniform sampler2D uImage; uniform vec2 uTexel; uniform float uFirst; out vec4 color;
vec3 at(float x, float y) { return texture(uImage,vUv+vec2(x,y)*uTexel).rgb; }
float weigh(vec3 c) { return uFirst>.5?1./(1.+dot(c,vec3(.25,.60,.15))*.5):1.; }
void main() {
  vec3 a=at(-2.,2.), b=at(0.,2.), c=at(2.,2.), d=at(-2.,0.), e=at(0.,0.), f=at(2.,0.), g=at(-2.,-2.), h=at(0.,-2.), i=at(2.,-2.), j=at(-1.,1.), k=at(1.,1.), l=at(-1.,-1.), m=at(1.,-1.);
  vec3 q[5]; q[0]=(j+k+l+m)*.25; q[1]=(a+b+d+e)*.25; q[2]=(b+c+e+f)*.25; q[3]=(d+e+g+h)*.25; q[4]=(e+f+h+i)*.25; vec3 sum=vec3(0.); float all=0.;
  for (int n=0;n<5;n++) { float w=weigh(q[n])*(n==0?.5:.125); sum+=q[n]*w; all+=w; } color=vec4(sum/all,1.);
}`;
const UP = `
in vec2 vUv; uniform sampler2D uImage; uniform vec2 uTexel; out vec4 color; vec3 at(float x, float y) { return texture(uImage,vUv+vec2(x,y)*uTexel).rgb; }
void main() { color=vec4((at(-1.,1.)+at(1.,1.)+at(-1.,-1.)+at(1.,-1.)+2.*(at(0.,1.)+at(-1.,0.)+at(1.,0.)+at(0.,-1.))+4.*at(0.,0.))/16.,1.); }`;
// Rays: the light of the three great screens, or of the sun, drawn away from its middle. What stands before it leaves its shadow in them.
const SOURCE = `
in vec2 vUv; uniform sampler2D uImage; uniform vec4 uRect[3], uFrame; uniform vec2 uTexel, uSunPlace; uniform float uNight; out vec4 color;
void main() {
  vec4 c=vec4(0.); for (int i=0;i<4;i++) c+=texture(uImage,vUv+(vec2(i&1,i>>1)-.5)*2.*uTexel)*.25; float light=min(dot(c.rgb,vec3(.25,.60,.15)),6.)*max(-c.a,0.);
  vec2 q=vec2(uFrame.x+(vUv.x-.5)*uFrame.z*uFrame.w,uFrame.y+(vUv.y-1.)*uFrame.z); vec3 s; for (int i=0;i<3;i++) { vec2 lo=smoothstep(uRect[i].xy-.012,uRect[i].xy+.004,q), hi=1.-smoothstep(uRect[i].zw-.004,uRect[i].zw+.012,q); s[i]=light*lo.x*lo.y*hi.x*hi.y; }
  vec2 o=q-uSunPlace; float sun=max(c.a,0.)*(6.*exp(-dot(o,o)*90.)+1.2*exp(-dot(o,o)*9.)); color=vec4(mix(vec3(sun,s.g*.25,s.b*.25),s,uNight),1.);
}`;
const CAST = `
in vec2 vUv; uniform sampler2D uImage; uniform vec2 uCentre[3]; uniform vec4 uRect[3], uFrame; uniform float uReach, uAspect, uTime, uLast; out vec4 color;${HAZARD}
void main() {
  // A step of its own for every point hides that they are steps; the second round smooths it.
  vec3 sum=vec3(0.); float all=0., own=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); for (int i=0;i<16;i++) { float t=(float(i)+own)/16., w=1.-t*.75; for (int k=0;k<3;k++) sum[k]+=texture(uImage,mix(vUv,uCentre[k],t*uReach))[k]*w; all+=w; } sum/=all;
  if (uLast>.5) {
    // The haze is not the same everywhere: light stands in it as shafts, and they wander slowly. A screen has none before itself.
    vec2 q=vec2(uFrame.x+(vUv.x-.5)*uFrame.z*uFrame.w,uFrame.y+(vUv.y-1.)*uFrame.z);
    for (int k=0;k<3;k++) { vec2 o=(vUv-uCentre[k])*vec2(uAspect,1.); float a=atan(o.y,o.x)*6.+float(k)*31., n=soft(vec2(a*1.7+40.,uTime*.05+float(k)))*.62+soft(vec2(a*4.9+90.,uTime*.08+float(k)*3.))*.38; sum[k]*=mix(.30,1.75,smoothstep(.18,.82,n)); vec2 lo=smoothstep(uRect[k].xy-.030,uRect[k].xy+.004,q), hi=1.-smoothstep(uRect[k].zw-.004,uRect[k].zw+.030,q); sum[k]*=1.-.86*lo.x*lo.y*hi.x*hi.y; }
  }
  color=vec4(sum,1.);
}`;
const FINISH = `
in vec2 vUv; flat in vec3 vLight[5], vNeon[4]; uniform sampler2D uImage, uBloom, uRays; uniform vec3 uHud, uSunLight; uniform vec2 uMore; uniform float uAspect, uNight; out vec4 color;${FILM}
void main() {
  vec4 image=texture(uImage,vUv); vec3 c=mix(image.rgb,texture(uBloom,vUv).rgb,uMore.x), r=texture(uRays,vUv).rgb*uMore.y*(1.-.88*max(-image.a,0.));
  c+=mix(uSunLight*r.r*.060+(vLight[1]*r.g+vLight[2]*r.b)*.3,vLight[0]*r.r+vLight[1]*r.g+vLight[2]*r.b,uNight);
  // Where the title and the buttons are it is quieter, and towards the corners a little darker, as in every lens.
  vec2 s=vec2((vUv.x-.5)*uAspect,1.-vUv.y), k=vec2(s.x/uHud.x,(s.y-uHud.y)/uHud.z), e=(vUv-.5)*vec2(1.,.8); float side_=k.x*k.x, calm_=exp(-(side_*side_*.34+k.y*k.y)*.9); c=mix(c,c/(1.+c*4.),calm_); c*=(1.-mix(.86,.82,uNight)*calm_)*(1.-.34*smoothstep(.80,1.,s.y))*(1.-.62*dot(e,e));
  c=pow(film(c),vec3(1./2.2));
  // Half a step of fixed ordered dither keeps soft shadows free of bands.
  color=vec4(c+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.,1.);
}`;

// ---- The clouds -----------------------------------------------------------------
// Real ones: a layer of air with dense and thin places, through which each look goes step by step, and from each step on towards the sun, so
// that they have a bright side, a dark one, and shadows on themselves. That is far too much for every point of every picture, so it goes into a
// map of the whole sky, a few rows with each picture; when one map is done, the next one is begun, and what is seen fades from one to the other.
const CLOUDS = `
in vec2 vUv; out vec4 color;${HAZARD}
uniform vec3 uSunAt; uniform vec4 uWeather;      // how much of the sky they cover, how far the wind has blown them, how much they have changed
const float LOW=1., HIGH=1.80;
float solid(vec3 p) { float i=floor(p.y), f=p.y-i; return mix(soft(p.xz+i*vec2(37.,17.)),soft(p.xz+(i+1.)*vec2(37.,17.)),f*f*(3.-2.*f)); }
float dense(vec3 p, bool fine) {
  float h=(p.y-LOW)/(HIGH-LOW); if (h<0.||h>1.) return 0.; p.xz+=uWeather.yz; p.y+=uWeather.w;
  float wide=soft(p.xz*.55+11.), n=solid(p*vec3(2.5,2.6,2.5))*.54+solid(p*5.6+5.)*.27; n+=fine?solid(p*12.7+2.)*.13+solid(p*27.)*.06:.095;
  // Flat below, heaped above, and of different height.
  float form=smoothstep(0.,.10,h)*(1.-smoothstep(.22+.62*wide,.50+.62*wide,h)); return clamp((n+(wide-.5)*.26-mix(.71,.49,uWeather.x)-(1.-form)*.30)*8.,0.,1.);
}
void main() {
  color=vec4(0.); vec2 q=vUv*2.-1.; float r=dot(q,q); if (r>1.02) return;
  vec3 d=vec3(2.*q.x,1.-r,2.*q.y)/(1.+r); vec2 slope=d.xz/(max(d.y,0.)+.11); const int STEPS=40; float dh=(HIGH-LOW)/float(STEPS), len=dh*min(sqrt(1.+dot(slope,slope)),3.2), clear=1., own=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 sum=vec3(0.); float s=dot(d,uSunAt), glow=mix(.85,1.25,pow(max(s,0.),6.));
  for (int i=0;i<STEPS&&clear>.02;i++) {
    float y=LOW+(float(i)+.38+.24*own)*dh, h=(y-LOW)/(HIGH-LOW); vec3 p=vec3(slope.x*y,y,slope.y*y); float n=dense(p,true); if (n<=.004) continue;
    float deep=0., far=.05; for (int j=0;j<5;j++) { deep+=dense(p+uSunAt*far,j<2)*(j<1?.05:far*.42); far*=1.75; }
    float below=dense(p-vec3(0.,.09,0.),false)*.09+dense(p-vec3(0.,.24,0.),false)*.16, sunny=(exp(-deep*24.)+.16*exp(-deep*4.5))*(1.-.45*exp(-n*5.))*glow, part=1.-exp(-n*len*34.);
    sum+=clear*part*vec3(sunny,(.22+.78*h)*(.30+.70*exp(-deep*5.)),exp(-below*16.)*(1.-.80*h)*(.35+.65*exp(-n*1.6))); clear*=1.-part;
  }
  color=vec4(sum*.8,1.-clear);
}`;

// The view before, laid over the new one, ever thinner.
const OVER = `
in vec2 vUv; uniform sampler2D uImage; uniform float uThere; out vec4 color; void main() { color=vec4(texture(uImage,vUv).rgb,uThere); }`;

window.createSquare = (gl, kit) => {
const { program, bind, clampTexture, screenVertex, wake, target, NOISE } = kit;
const life = window.createSquareLife(gl, kit, { VIEW, SUN, put:(...args) => put(...args), textures:(...args) => textures(...args) }), { add } = createSheets(gl, kit, 4), { art, blank, setCover, ...sleeve } = createArt(gl, kit), lights = window.createLights([], {}), { desk } = lights;
// The sheets with the words are given back when another theme is chosen, and made anew when the square comes back.
let letters = null;
// The mirror of the street is a little wider than the window, and so high.
const DEEP = .40, MARGIN = 1.12, terms = { PLACES:AROUND.length+'.', DEEP:DEEP.toFixed(3), MARGIN:MARGIN.toFixed(3) }, filled = code => Object.entries(terms).reduce((text, [name, value]) => text.replaceAll(name, value), code);
const look = program(VIEW, filled(LOOK.replaceAll('LOWER', '0'))), roundabout = program(VIEW, '#define AROUND\n#define FLATTER\n'+filled(LOOK)), below = program(VIEW, '#define UNDER\n#define FLATTER\n'+filled(LOOK.replaceAll('LOWER', String(ROWS)))), down = program(screenVertex, DOWN), up = program(screenVertex, UP), source = program(screenVertex, SOURCE), cast = program(screenVertex, CAST), finish = program(VIEW, FINISH), over = program(screenVertex, OVER), weather = program(screenVertex, CLOUDS);

// Three maps of the sky: the last one, the one it turns into, and the one that is being made, `done` rows of it.
const HEAVEN = 1024, STRIPS = 160; let heavens = null;
function clouds(state, time) {
  const paint = (to, from, rows, how) => { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, from, HEAVEN, rows); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); weather.use(); put(weather, { uSunAt:SUN, uWeather:how }); kit.fullScreen(to); gl.disable(gl.SCISSOR_TEST); };
  const how = () => { const t = state.still ? 0 : state.time%40000; return [time.cloud[0], t*.0060, t*.0021, t*.0045]; };
  if (!heavens) { heavens = { maps:[0, 1, 2].map(() => Object.assign(target(HEAVEN, HEAVEN, { kind:gl.RGBA8 }), { cover:time.cloud[0] })), done:0, how:how() }; paint(heavens.maps[1], 0, HEAVEN, heavens.how); paint(heavens.maps[0], 0, HEAVEN, heavens.how); }
  // Nothing moves: only another time of day brings new ones, and they too come slowly.
  if (state.still) { if (!heavens.done && heavens.maps.slice(0, 2).every(map => Math.abs(map.cover-time.cloud[0]) < .01)) return 1; wake(); }
  if (!heavens.done) { heavens.how = how(); heavens.maps[2].cover = time.cloud[0]; }
  const rows = Math.ceil(HEAVEN/STRIPS); paint(heavens.maps[2], heavens.done, rows, heavens.how); heavens.done += rows;
  const part = Math.min(1, heavens.done/HEAVEN);
  if (part === 1) { heavens.maps.push(heavens.maps.shift()); heavens.done = 0; return 0; }
  return part;
}

// ---- Pictures ------------------------------------------------------------------
const built = {};      // the shots that are loaded, by name
let wanted = null;
const dropShot = shot => { for (const texture of [shot?.texture, shot?.map, shot?.board]) if (texture) gl.deleteTexture(texture); };
async function fetchShot(name, small, gently=false) {
  // On a small computer everything is half as large.
  const { size:[wide, main, strip], light } = SHOTS[name] ?? RING, tall = main+strip, share = small ? 2 : 1, next = { name, small, light }, half = (w, h, resizeQuality) => small ? { resizeWidth:w>>1, resizeHeight:h>>1, resizeQuality } : {};
  const get = i => kit.picture('building-'+name+'-'+i, 'avif', half(wide, tall*4, 'medium')), all = [get(0), get(1), get(2), get(3), kit.picture('building-'+name+'-map', 'png', half(wide, tall+(tall>>1), 'pixelated'))];
  all.forEach(one => one.catch(() => {}));
  try {
    for (let i = 0; i < 4; i++) { const image = await all[i]; if (gently) await new Promise(done => setTimeout(done, 60)); if (gl.isContextLost()) throw new Error('no graphics'); add(next, image, i); image.close(); }
    const map = await all[4]; if (gently) await new Promise(done => setTimeout(done, 60)); next.map = gl.createTexture(); bind(0, next.map);
    for (const [key, value] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE]]) gl.pixelStorei(key, value);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, map); map.close();
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
  } catch (error) { dropShot(next); all.forEach(one => one.then(image => image.close?.(), () => {})); throw error; }
  bind(0, next.texture, gl.TEXTURE_2D_ARRAY);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  clampTexture(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR);
  const eye = SHOTS[name]?.eye, eyes = eye ? [eye, [eye[0], -eye[1], eye[2]]] : AROUND, { data, count } = tableOf(eyes); next.board = gl.createTexture(); bind(0, next.board);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, count, ROWS*eyes.length, 0, gl.RGBA, gl.FLOAT, data);
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
  // The picture itself, and below it what the street mirrors: as high as `DEEP` and a little more, at half the size.
  const w = wide/share, h = main/share, low = strip/share, all_ = h+low;
  if (!eye) { next.parts = [{ picture:[0, 0, 1, 1], part:[0, 0, 1, 1], grid:[0, 0, w, h], points:1 }]; return next; }
  const { u:[u0, u1], v:[v0, v1] } = SHOTS[name], broad = u1-u0;
  next.parts = [{ picture:[u0, v1, broad, v1-v0], part:[0, 0, 1, h/all_], grid:[0, 0, w, h], points:w/broad }, { picture:[u0, DEEP, broad, low*broad*2/w], part:[0, h/all_, .5, low/all_], grid:[0, h, w/2, low], points:w/2/broad }];
  return next;
}
async function load(small) {
  if (wanted && (small || !wanted.small)) return wanted.done;
  const mine = wanted = { small }; letters ??= window.createSquareWords(gl, kit, { boards:BOARDS, shots:SHOTS });
  return mine.done = (async () => {
    const [next] = await Promise.all([fetchShot(SINGING, small), ...[0, 1].map(narrow => document.fonts.load(kit.font(100, narrow), 'A').catch(() => {}))]);
    if (wanted !== mine) { dropShot(next); return; }
    dropShot(built[SINGING]);
    built[SINGING] = next;
    wake();
    // The square is there. People and cars come when they are ready, and what their paint mirrors.
    if (!life.ready()) await life.load();
    if (!built.around && wanted === mine) { const around = await fetchShot('around', small).catch(() => null); if (around) { if (wanted === mine && !built.around) { built.around = around; wake(); } else dropShot(around); } }
  })().catch(error => { if (wanted === mine) wanted = null; throw error; });
}

// ---- What it is drawn into -------------------------------------------------------
// A picture with all its smaller sizes.
function layered(width, height, kind, deep=false) {
  const texture = gl.createTexture(), framebuffer = gl.createFramebuffer(), depth = deep ? gl.createRenderbuffer() : null, finer = gl.getExtension('EXT_texture_filter_anisotropic');
  bind(0, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1+Math.floor(Math.log2(Math.max(width, height))), kind, width, height);
  clampTexture(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR);
  if (finer) gl.texParameteri(gl.TEXTURE_2D, finer.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  if (deep) { gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); }
  return { width, height, texture, framebuffer, sizes() { bind(0, texture); gl.generateMipmap(gl.TEXTURE_2D); }, free() { gl.deleteTexture(texture); gl.deleteFramebuffer(framebuffer); if (depth) gl.deleteRenderbuffer(depth); } };
}
let surfaces = null, sized = '';
const ALIVE = name => SHOTS[name]?.alive ?? .115, AROUND_SIZE = 192;      // no person, no car and no steam reaches higher than this in the picture (`alive`: except in this view)
function room(width, height, high, top, samples) {
  const alive = ALIVE(shot), key = [width, height, high.toFixed(3), samples, alive, top.toFixed(3)].join();
  if (key === sized) return surfaces;
  sized = key;
  dropRoom();
  const light = { kind:gl.R11F_G11F_B10F }, least = v => Math.max(2, Math.round(v)), low = Math.min(height, Math.ceil(clamp((alive-top+high)/high)*height)), most = Math.min(samples, gl.getParameter(gl.MAX_SAMPLES));
  return surfaces = { scene:target(width, height), mirror:layered(least(width*.55), least(height*DEEP/high*.55), gl.R11F_G11F_B10F, true),
    // The lower part of the window, where people and cars are: drawn with smooth edges, and what they do to the light on the ground.
    band:low/height, crowd:low > 1 ? target(width, low, { depth:true, samples:most }) : null, life:low > 1 ? target(width, low) : null, shade:low > 1 ? target(least(width/(samples > 2 ? 1 : 2)), least(low/(samples > 2 ? 1 : 2)), { kind:gl.RGBA8 }) : null, around:layered(AROUND.length*AROUND_SIZE, AROUND_SIZE, gl.R11F_G11F_B10F),
    bloom:Array.from({ length:7 }, (_, i) => target(least(width/2**(i+1)), least(height/2**(i+1)), light)), rays:[0, 1, 2].map(() => target(least(width/4), least(height/4), light)) };
}
function dropRoom() { if (surfaces) for (const item of Object.values(surfaces).flat()) item?.free?.(); surfaces = null; }

// ---- Drawing -------------------------------------------------------------------
// The head sways a hand's breadth, and very slowly the square comes nearer and goes back again.
let shot = SINGING, since = 0, coming = null, fetching = null, kept = null, fade = 0, turned = 0;
// Which view is next, and when. The words are always sung where the tower stands in the middle; only in a long break somebody walks about.
function goTo(name) { if (built[name] && name !== shot) coming = name; }
function wander(dt, state) {
  since += dt; fade = Math.max(0, fade-dt/SOFT);
  const small = wanted?.small ?? false, following = TOUR[(TOUR.indexOf(shot === SINGING ? TOUR[turned] : shot)+1)%TOUR.length];
  if (state.still || TOUR.length < 2) { if (shot !== SINGING) goTo(SINGING); return; }
  const now = state.moment, words = state.song?.words ?? []; let next = Infinity, last = -Infinity;
  for (const { begin, end } of words) { if (end > now && begin < next) next = Math.max(begin, now); if (begin <= now) last = Math.max(last, Math.min(end, now)); }
  const sung = next-now < HOME || now-last < AFTER, free = !sung && next-now > FREE;
  // The next view is fetched while this one stands, and those that are over are given back.
  const wish = built[following] || following === SINGING ? null : following;
  if (wish && !fetching && life.ready() && built.around && (words.length === 0 || next-now > 2 || shot !== SINGING)) fetching = fetchShot(wish, small, true).then(got => { if (wanted?.small === small && !built[wish]) built[wish] = got; else dropShot(got); }).catch(() => {}).finally(() => { fetching = null; });
  for (const name of Object.keys(built)) if (![SINGING, 'around', shot, following, coming].includes(name) && fade === 0) { dropShot(built[name]); delete built[name]; }
  if (sung && shot !== SINGING) { goTo(SINGING); return; }
  const bar = Math.floor(desk.swing/4), fresh = bar !== wander.bar; wander.bar = bar;
  if (free && fade === 0 && since > (shot === SINGING ? (words.length ? 3 : 18) : STAY) && (fresh || since > STAY+9)) goTo(built[following] ? following : shot);
}
function view(time, still, aspect) {
  const { middle, high, top, steady, cover } = frameOf(shot, aspect), near = still ? 0 : .5-.5*Math.cos(time*.045), now = high/(1+.035*near);
  return { shot, cover, middle, high:now, whole:high, top0:top, top:steady+(top-steady)*now/high, sway:still ? [0, 0] : [Math.sin(time*.11)*.10+Math.sin(time*.043+1.3)*.05, Math.sin(time*.083+.6)*.05], aspect };
}
const turnOf = ({ right=0, tilt=0 }, flip) => { const a = right*Math.PI/180, b = (flip ? -tilt : tilt)*Math.PI/180, r = [Math.cos(a), 0, Math.sin(a)], f = [Math.sin(a)*Math.cos(b), Math.sin(b), -Math.cos(a)*Math.cos(b)], up = [r[1]*f[2]-r[2]*f[1], r[2]*f[0]-r[0]*f[2], r[0]*f[1]-r[1]*f[0]]; return [...r, ...up, ...f]; };
const put = (shader, values) => { for (const [name, value] of Object.entries(values)) { const at = shader.at(name); if (at !== null) typeof value === 'number' ? gl.uniform1f(at, value) : gl['uniform'+value.length+'fv'](at, value); } };
const textures = (shader, list) => list.forEach(([name, texture, kind], i) => { const unit = i < NOISE ? i : i+1; bind(unit, texture, kind); gl.uniform1i(shader.at(name), unit); });
function colours(shader, state) { put(shader, { uArt:[art.part, art.there, art.now.size, art.last.size] }); gl.uniform3fv(shader.at('uGem[0]'), state.colours.slice(0, 12)); }
const powerNow = () => (.92+.10*desk.punch)*(.78+.22*Math.min(1, desk.power*1.4))*(1-.26*desk.hush);
const living = () => life.ready() && Boolean(built.around) && Boolean(surfaces?.life);
// The whole square for one eye: the one of the viewer, or the one below the street.
function draw(output, shader, part, frame, state, time) {
  const one = built[state.shot], { eye, ...place } = SHOTS[state.shot] ?? {}, alive = living(), { light } = one, { picture, part:where, grid, points } = one.parts[part];
  shader.use();
  textures(shader, [['uCover', art.now.texture], ['uLast', art.last.texture], ['uStage', one.texture, gl.TEXTURE_2D_ARRAY], ['uMap', one.map], ['uBoard', one.board], ['uGlyphs', letters.texture], ['uLetters', letters.small], ['uSpell', letters.numbers], ['uCloudsLast', heavens.maps[0].texture], ['uClouds', heavens.maps[1].texture], ...(part || !eye ? [] : [['uMirror', surfaces.mirror.texture], ...(alive ? [['uLife', surfaces.life.texture], ['uShade', surfaces.shade.texture]] : [])])]);
  colours(shader, state);
  gl.uniform4iv(shader.at('uGrid'), grid);
  gl.uniformMatrix3fv(shader.at('uTurn'), false, turnOf(place, part));
  gl.uniform4fv(shader.at('uInk[0]'), state.inks.flatMap(ink => [...ink, 1]));
  const pixel = frame[2]/output.height;
  put(shader, { uPicture:picture, uPart:where, uFrame:frame, uSway:[state.sway[0], part ? -state.sway[1] : state.sway[1]], uS0:light.slice(0, 4), uS1:light.slice(4, 8), uS2:light.slice(8), uSaid:[letters.said, letters.TURN, .13*(.4+.6*desk.punch), state.still ? 1 : 0],
    uSky:time.sky, uSun:time.sun, uAbove:time.above, uLow:time.low, uAir:time.air, uCloud:[...time.cloud, heavens.part, 0], uSunAt:SUN, uNight:state.night, uTime:state.still ? 0 : state.time%4096,
    uPower:powerNow(), uWave:desk.wave, uSwing:desk.swing%4096, uFine:Math.max(0, Math.log2(points*pixel)), uPixel:pixel, uCoverAt:state.cover,
    uLamps:time.lamps, uRooms:time.rooms, uWet:time.wet, uDense:part ? 0 : surfaces.mirror.height/DEEP, uEye:eye?.[1] ?? 1, uBand:alive && !part ? surfaces.band : 0 });
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  kit.fullScreen(output);
}
function show(state, { width, height, samples=4 }) {
  art.now ??= blank(); art.last ??= blank();
  const { scene, mirror, bloom, rays, crowd, life:shown, shade, band, around } = room(width, height, state.whole, state.top0, samples), time = timeOf(state.from, state.to, state.part), frame = [state.middle, state.top, state.high, state.aspect];
  const covered = clouds(state, time); heavens.part = covered;
  const alive = living(), low = [state.middle, DEEP, DEEP, state.high*state.aspect*MARGIN/DEEP]; let views = null;
  if (alive) {
    // People and cars first get the light of the moment, and what their paint mirrors.
    const { eye, ...place } = SHOTS[state.shot], one = built[state.shot], turn = turnOf(place), power = powerNow(), [sx, sy] = state.sway;
    life.gather({ eye, turn, view:Math.min(2.6, Math.abs(state.middle)+state.high*state.aspect/2+.12), share:state.share ?? 1, beat:state.still ? 0 : desk.punch, night:state.night });
    life.light({ now:art.now.texture, last:art.last.texture, put:shader => colours(shader, state) }, { uSky:time.sky, uSun:time.sun, uPower:power, uWave:desk.wave, uSwing:desk.swing%4096, uLamps:time.lamps });
    draw(around, roundabout, 0, [0, 1, 1, 1], { ...state, shot:'around' }, time);
    around.sizes();
    views = [0, 1].map(part => { const { picture, grid } = one.parts[part], up = part ? -1 : 1, look = turnOf(place, part), at = [0, 1, 2].map(i => eye[i]*(i === 1 ? up : 1)+look[i]*sx+look[3+i]*sy*up); return { eye:at, turn:look, frame:part ? low : frame, band:part ? 1 : band, map:one.map, picture, grid, sway:[sx, sy*up] }; });
    views.how = { around:around.texture, cells:AROUND_SIZE, haze:time.air.slice(0, 3), far:time.air[3], night:state.night, rooms:time.rooms*1.0 };
  }
  draw(mirror, below, 1, low, state, time);
  if (alive) { gl.clear(gl.DEPTH_BUFFER_BIT); life.actors(views[1], views.how); }
  mirror.sizes();
  if (alive) {
    const begin = (to, clear) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.framebuffer); gl.viewport(0, 0, to.width, to.height); gl.clearColor(0, 0, 0, 0); gl.clear(clear); };
    begin(shade, gl.COLOR_BUFFER_BIT); life.ground(views[0], state.night < .98);
    begin(crowd, gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); life.actors(views[0], views.how);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, crowd.framebuffer); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, shown.framebuffer);
    gl.blitFramebuffer(0, 0, crowd.width, crowd.height, 0, 0, shown.width, shown.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  }
  draw(scene, look, 0, frame, state, time);
  // Bloom: ever smaller pictures of everything, and added up again from the smallest one, each a share of the next.
  down.use(); let from = scene;
  bloom.forEach((to, i) => { textures(down, [['uImage', from.texture]]); put(down, { uTexel:[1/from.width, 1/from.height], uFirst:i ? 0 : 1 }); kit.fullScreen(to); from = to; });
  // Rays, from the light of the screens a quarter as large.
  const inWindow = ([u, v]) => [(u-state.middle)/state.high/state.aspect+.5, 1+(v-state.top)/state.high], { rays:rects, ...how } = SHOTS[state.shot];
  // The sun, if it stands before the viewer.
  const across = turnOf(how), [sx, sy, sz] = [0, 1, 2].map(i => SUN[0]*across[i*3]+SUN[1]*across[i*3+1]+SUN[2]*across[i*3+2]), sun = sz > .05 ? [sx/sz, sy/sz] : [99, 99], day = 1-state.night, centres = rects.map(([a, b, c, d]) => [(a+c)/2, (b+d)/2]); if (day > .5) centres[0] = sun;
  source.use(); textures(source, [['uImage', scene.texture]]); gl.uniform4fv(source.at('uRect[0]'), rects.flat()); put(source, { uFrame:frame, uTexel:[1/width, 1/height], uSunPlace:sun, uNight:state.night }); kit.fullScreen(rays[0]);
  cast.use(); gl.uniform2fv(cast.at('uCentre[0]'), centres.flatMap(inWindow)); gl.uniform4fv(cast.at('uRect[0]'), (day > .5 ? [[9, 9, 9, 9], ...rects.slice(1)] : rects).flat()); put(cast, { uFrame:frame, uAspect:state.aspect, uTime:state.still ? 0 : state.time%4096 });
  for (const [i, reach] of [[0, .62], [1, .62/16]]) { textures(cast, [['uImage', rays[i].texture]]); put(cast, { uReach:reach, uLast:i }); kit.fullScreen(rays[i+1]); }
  up.use();
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
  gl.blendColor(0, 0, 0, .62);
  for (let i = bloom.length-1; i > 0; i--) { textures(up, [['uImage', bloom[i].texture]]); put(up, { uTexel:[1/bloom[i].width, 1/bloom[i].height] }); kit.fullScreen(bloom[i-1]); }
  gl.disable(gl.BLEND);
  if (coming && (kept?.width !== width || kept?.height !== height)) { kept?.free(); kept = target(width, height, { kind:gl.RGBA8 }); }
  finish.use();
  textures(finish, [['uImage', scene.texture], ['uBloom', bloom[0].texture], ['uRays', rays[2].texture], ['uCover', art.now.texture], ['uLast', art.last.texture]]);
  colours(finish, state);
  put(finish, { uHud:state.hud, uMore:[time.bloom*(1+.18*desk.punch), time.rays*(.85+.35*desk.punch)], uAspect:state.aspect, uNight:state.night, uSunLight:time.sun });
  // Before the view changes, its last picture is kept; the new one comes through it.
  if (coming) {
    kit.fullScreen(kept); if (coming !== SINGING) turned = TOUR.indexOf(coming); shot = coming; coming = null; since = 0; fade = 1;
  }
  kit.fullScreen(null);
  if (fade > 0 && kept && state.shot === shot) { over.use(); textures(over, [['uImage', kept.texture]]); put(over, { uThere:ease(fade) }); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); kit.fullScreen(null); gl.disable(gl.BLEND); }
}
function step(dt, state) {
  lights.step(state.now, dt, state);
  life.step(dt, state.still);
  const { middle, high, top, steady } = frameOf(shot, state.aspect), near = 1/1.035;
  wander(dt, state);
  letters.step({ ...state, name:shot, frame:{ middle, high:high*near, top:steady+(top-steady)*near } });
  sleeve.step(dt);
}
return { whole:true, load, setCover, view, step, show, lights, desk, crowd:{ count:0 }, ready:() => Boolean(built[SINGING]), empty:sleeve.empty,
  free() { for (const name of Object.keys(built)) { dropShot(built[name]); delete built[name]; } wanted = null; shot = SINGING; coming = null; fade = 0; kept?.free(); kept = null; sized = ''; dropRoom(); sleeve.free(); life.free(); heavens?.maps.forEach(map => map.free()); heavens = null; letters?.free(); letters = null; }, life, lamps:0, art, get letters() { return letters; }, goTo, tour:TOUR, get shot() { return shot; }, visit:async name => { built[name] ??= await fetchShot(name, wanted?.small ?? false); goTo(name); } };
};
window.createSquare.parts = { FILM, HAZARD, DOWN, UP, CLOUDS };
})();
