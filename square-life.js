'use strict';
// What moves in the theme Building: the traffic of Seventh Avenue and Broadway, the signals it waits for, and the people of the square.
//
// All of it is real geometry that stands in the rendered picture at its true place, in metres (x to the right, y up, z towards the viewer; `d`
// is how far south something is, d = -z). The picture's map knows how far away each point is, so a lamp post hides what drives behind it.
// The light on people and cars was measured in the square beforehand, on a grid, for six directions and each group of boards
// (plaster-source/stage/city.h, probes): the colours that the boards show right now are put into it for every picture.
(() => {
const KERB = .15, LEAN = .108, west = d => 20+LEAN*(d+45), east = d => 3+LEAN*(d+45), westB = d => 33-.100*(d+370), eastB = d => 17-.080*(d+370), clamp = (x, a=0, b=1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a+(b-a)*t, length = Math.hypot;
// The side streets: their two kerbs at x = 0 (they fall by .11 for each metre to the right), and where the cars of the avenue wait for them.
const STREETS = [[-513, -503], [-433, -423], [-353, -343], [-272.6, -262.6], [-192.9, -182.9], [-113.2, -103.2], [-33.7, -23.7], [50.5, 67.5], [137.5, 146]].map(([n, s]) => ({ n, s, stop:n-.11*12-8.4 }));
const CYCLE = 50, GREEN = 26, AMBER = 3;      // seconds; the green runs down the avenue as fast as the cars do
const COATS = [[.012,.012,.014], [.014,.014,.016], [.020,.026,.050], [.050,.052,.056], [.28,.17,.075], [.016,.030,.075], [.055,.060,.030], [.36,.025,.022], [.42,.40,.36], [.10,.018,.026], [.62,.36,.020], [.030,.075,.070]];
const TROUSERS = [[.020,.030,.062], [.045,.065,.115], [.012,.012,.014], [.012,.012,.014], [.055,.055,.058], [.16,.12,.075]];
const PAINTS = [[.012,.012,.014], [.46,.46,.45], [.022,.024,.028], [.16,.17,.18], [.012,.024,.085], [.15,.010,.012], [.33,.33,.34]];
const random = seed => () => (seed = seed*48271%2147483647)/2147483647;

// ---- Shaders ---------------------------------------------------------------------
// One corner of somebody or something: where it is, which way it looks, and whose colour it has. Legs and arms swing while their owner walks.
const BODY = `
layout(location=0) in vec3 aPlace; layout(location=1) in vec2 aNormal; layout(location=2) in vec3 aHue; layout(location=3) in float aKind;
layout(location=4) in vec4 iPlace; layout(location=5) in vec4 iMove; layout(location=6) in vec4 iCoat; layout(location=7) in vec4 iLegs;      // where and turned how | size, phase, how far the legs swing or how hard it brakes, how much of it is there (cars: less than 0) | colours
uniform mat3 uTurn; uniform vec3 uEye; uniform vec4 uFrame; uniform vec2 uBand;
void bend(inout vec3 p, inout vec3 n, float high, float a) { float c=cos(a), s=sin(a); p.y-=high; p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z); p.y+=high; n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); }
void body(out vec3 p, out vec3 n, out float kind) {
  p=aPlace/4096.; n=vec3(aNormal.x,1.-abs(aNormal.x)-abs(aNormal.y),aNormal.y); if (n.y<0.) n.xz=(1.-abs(n.zx))*vec2(n.x<0.?-1.:1.,n.z<0.?-1.:1.); n=normalize(n);
  float limb=floor(aKind/16.+.01), far=iMove.z; kind=aKind-16.*limb;
  if (iMove.w>0.&&far>0.) {
    float f=iMove.y+(limb==2.||limb==3.?3.14159:0.);
    if (limb==1.||limb==2.) { if (p.y<.5) bend(p,n,.5,-1.9*far*max(0.,cos(f-.35))); bend(p,n,.93,far*sin(f)); } else if (limb>2.) bend(p,n,1.425,.75*far*sin(f));
    p.y-=.9*(1.-cos(far*sin(iMove.y)));
  }
  float c=cos(iPlace.w), s=sin(iPlace.w); p*=iMove.x; p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z); n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z); p+=iPlace.xyz;
}
// The eye's own frame: to the right, up, and away. A window is a cut-out of what it sees; uBand is the part of its height that is drawn.
vec3 seenFrom(vec3 p) { return (p-uEye)*uTurn; }
vec4 onScreen(vec3 e) { vec2 q=vec2((e.x-uFrame.x*e.z)/(uFrame.z*uFrame.w)*2.,((e.y-uFrame.y*e.z)/uFrame.z+e.z)/uBand.x*2.-e.z); return vec4(q,e.z*1.0004-1.,e.z); }`;
// Whether something of the picture stands before a place: the four points of the map around it are asked.
const BEFORE = `
uniform sampler2D uMap; uniform ivec4 uGrid; uniform vec4 uPicture; uniform vec2 uSway;
float nearAt(ivec2 m) { return texelFetch(uMap,clamp(m,ivec2(0),uGrid.zw-1)+uGrid.xy,0).r; }
float isOpen(vec2 q, float far, float room) {
  vec2 uv=q, at; for (int i=0;i<2;i++) { at=vec2(uv.x-uPicture.x,uPicture.y-uv.y)/uPicture.zw*vec2(uGrid.zw); uv=q+uSway*nearAt(ivec2(at))*.125; }
  at=vec2(uv.x-uPicture.x,uPicture.y-uv.y)/uPicture.zw*vec2(uGrid.zw)-.5; ivec2 m=ivec2(floor(at)); vec2 f=at-vec2(m); float most=8./far+room*(8./far)+.010; vec4 s=step(vec4(nearAt(m),nearAt(m+ivec2(1,0)),nearAt(m+ivec2(0,1)),nearAt(m+1)),vec4(most));
  return mix(mix(s.x,s.y,f.x),mix(s.z,s.w,f.x),f.y);
}`;
const LIT = `
uniform sampler2D uGlow; uniform vec4 uField; uniform vec2 uFieldSize;
// Light from six sides, in the colours of the moment.
vec3 lit(vec3 p, vec3 n) {
  vec2 g=clamp((vec2(p.x,-p.z)-uField.xy)/uField.z,vec2(0.),uFieldSize-1.)+.5; vec3 w=n*n; vec3 s=vec3(n.x<0.?1.:0.,n.y<0.?3.:2.,n.z<0.?5.:4.), sum=vec3(0.);
  for (int i=0;i<3;i++) sum+=w[i]*textureLod(uGlow,vec2((s[i]*uFieldSize.x+g.x)/(6.*uFieldSize.x),g.y/uFieldSize.y),0.).rgb; return sum;
}`;
const ACTOR = BODY+LIT+`
out vec3 vSeen, vNormal, vHue, vLit; flat out vec4 vWhat; out vec3 vAt;
vec3 skin(float t) { return t<.5?mix(vec3(.62,.36,.25),vec3(.42,.22,.13),t*2.):mix(vec3(.30,.145,.080),vec3(.075,.035,.022),t*2.-1.); }
vec3 locks(float t) { return t<.4?vec3(.010,.008,.007):t<.75?vec3(.050,.026,.014):t<.88?vec3(.26,.155,.065):t<.95?vec3(.30,.29,.28):vec3(.17,.045,.016); }
void main() {
  vec3 p, n; float kind; body(p,n,kind); vec3 own=pow(aHue,vec3(2.2)); bool person=iMove.w>0.;
  if (person) own=kind==0.?iCoat.rgb*own*2.:kind==5.?iLegs.rgb*own*2.:kind==6.?skin(iLegs.w)*own*2.:kind==7.?locks(iCoat.w)*own*2.:own; else if (iCoat.w>.5&&(kind==0.||iCoat.w>1.5)) own=iCoat.rgb;
  float glow=1.; if (kind==3.&&!person&&iCoat.w<1.5&&own.r>own.g*3.) glow=mix(.22,1.,iMove.z);
  // Nearer to the ground it is darker: the others and the things around take light away there.
  float low=person?mix(.66,1.,smoothstep(0.,.80,p.y-iPlace.y)):mix(.34,1.,smoothstep(.15,.95,p.y-iPlace.y));
  vHue=own; vLit=lit(p,n)*low; vNormal=n; vAt=p; vWhat=vec4(kind,glow,abs(iMove.w),person?1.:0.); vSeen=seenFrom(p); gl_Position=onScreen(vSeen);
}`;
const PAINT = `
in vec3 vSeen, vNormal, vHue, vLit, vAt; flat in vec4 vWhat; out vec4 color;${BEFORE}
uniform sampler2D uAround; uniform vec3 uEye, uHaze; uniform float uFar, uNight, uCells, uRoomLight;
const vec3 LUM=vec3(.25,.60,.15);
// What is around a place of the avenue, drawn for every picture: six of them stand side by side.
vec3 around(vec3 r, float d, float blur) {
  r/=abs(r.x)+abs(r.y)+abs(r.z); vec2 e=r.y<0.?(1.-abs(r.zx))*vec2(r.x<0.?-1.:1.,r.z<0.?-1.:1.):r.xz; float edge=.5*exp2(blur)/uCells; e=clamp(e*.5+.5,edge,1.-edge);
  float s=clamp(d<-330.?(d+470.)/140.:d<-200.?1.+(d+330.)/130.:d<-52.?2.+(d+200.)/148.:d<-14.?3.+(d+52.)/38.:4.+(d+14.)/44.,0.,5.), i=min(floor(s),4.); return mix(textureLod(uAround,vec2((i+e.x)/6.,e.y),blur).rgb,textureLod(uAround,vec2((i+1.+e.x)/6.,e.y),blur).rgb,s-i);
}
void main() {
  float there=isOpen(vSeen.xy/vSeen.z,vSeen.z,.012)*vWhat.z; if (there<.004) discard; float kind=vWhat.x; vec3 c, n=normalize(vNormal);
  if (kind==3.) c=vHue/max(dot(vHue,LUM),.05)*mix(5.2,3.6,uNight)*vWhat.y*max(vHue.r,max(vHue.g,vHue.b));
  else {
    c=vHue*vLit;
    if (vWhat.w<.5&&kind!=1.) {
      vec3 look=normalize(vAt-uEye); if (dot(n,look)>-.03) n=normalize(n-look*(dot(n,look)+.03)); float f=pow(1.-max(-dot(n,look),0.),5.); vec3 r=reflect(look,n);
      if (kind==2.) {
        // Lit from the ceiling, and at the lower edge the seats and those who sit there.
        float along=dot(vAt.xz,vec2(-n.z,n.x))*1.35, seat=smoothstep(.0,.10,vAt.y-1.70-.26*smoothstep(.62,.30,abs(fract(along)-.5)*2.)*step(.45,fract(sin(floor(along)*78.2)*437.5)));
        c=vHue*uRoomLight*mix(.10,1.,uNight)*step(.2,vHue.r)*mix(.10,1.,seat)*mix(.45,1.25,smoothstep(1.6,2.55,vAt.y))+vHue*vLit*(1.-step(.2,vHue.r))+around(r,-vAt.z,.3)*(.10+.90*f);
      } else if (kind==4.) c=c*.5+around(r,-vAt.z,2.2)*(.42+.58*f); else c+=around(r,-vAt.z,.7)*(.042+.80*f);
    }
  }
  c=mix(c,uHaze,1.-exp(-max(vSeen.z-45.,0.)/uFar)); color=vec4(min(c,vec3(30.))*there,there);
}`;
// What they take from the ground and give to it, one kind in each colour of a picture: shadow of the sun, less light close to them, the
// light of the headlamps on the road, and that of the red ones.
const SPOT = `
layout(location=0) in vec2 aCorner; layout(location=4) in vec4 iPlace; layout(location=5) in vec4 iShape;      // where and turned how | half its width and length, what it is, how strong
uniform mat3 uTurn; uniform vec3 uEye; uniform vec4 uFrame; uniform vec2 uBand; out vec3 vSeen; out vec2 vHere; flat out vec4 vShape;
void main() {
  vec2 grow=iShape.z<.5?vec2(1.1):vec2(0.), q=aCorner*(iShape.xy+grow); vHere=q; vShape=iShape; float c=cos(iPlace.w), s=sin(iPlace.w); vec3 e=(vec3(c*q.x+s*q.y,0.,-s*q.x+c*q.y)+iPlace.xyz-uEye)*uTurn; vSeen=e;
  gl_Position=vec4((e.x-uFrame.x*e.z)/(uFrame.z*uFrame.w)*2.,((e.y-uFrame.y*e.z)/uFrame.z+e.z)/uBand.x*2.-e.z,0.,e.z);
}`;
const DARKEN = `
in vec3 vSeen; in vec2 vHere; flat in vec4 vShape; out vec4 color;${BEFORE}
void main() {
  float there=isOpen(vSeen.xy/vSeen.z,vSeen.z,.03)*vShape.w; if (there<.004) discard; vec4 c=vec4(0.);
  if (vShape.z<.5) { vec2 k=abs(vHere)-vShape.xy+.25; float away=length(max(k,0.))+min(max(k.x,k.y),0.); c.g=.95*exp(-max(away,0.)*3.2); }
  else if (vShape.z<1.5) c.g=.62*exp(-dot(vHere,vHere)/(vShape.x*vShape.x*.34));
  else if (vShape.z<2.5) { float z=vHere.y+vShape.y, wide=.55+.16*z; c.b=exp(-vHere.x*vHere.x/(wide*wide))*z/(1.+z*z*.09)*smoothstep(2.*vShape.y,vShape.y*.9,z)*.8; }
  else c.a=exp(-vHere.x*vHere.x/.9-vHere.y*vHere.y/1.2);
  color=c*there;
}`;
const SHADOW = BODY+`
uniform vec3 uSunAt; out vec3 vSeen; flat out float vThere;
void main() { vec3 p, n; float kind; body(p,n,kind); p-=uSunAt*((p.y-iPlace.y-.01)/uSunAt.y); vSeen=seenFrom(p); vThere=abs(iMove.w); gl_Position=onScreen(vSeen); }`;
const CASTS = `
in vec3 vSeen; flat in float vThere; out vec4 color;${BEFORE}
void main() { color=vec4(isOpen(vSeen.xy/vSeen.z,vSeen.z,.03)*vThere,0.,0.,0.); }`;

// Steam from under the street comes out of the striped chimneys, day and night. Each is a row of soft puffs that rise, grow, and thin out.
const PUFFS = 22, STEAMS = [[28.6, 3.3, -17.5, 1], [12, 3.3, -69.5, .9]], STEAM = LIT+`
uniform mat3 uTurn; uniform vec3 uEye; uniform vec4 uFrame, uFrom[${STEAMS.length}]; uniform vec2 uBand; uniform float uTime; out vec3 vSeen, vLit; out vec2 vHere; flat out vec3 vOwn;
void main() {
  int puff=gl_InstanceID%${PUFFS}; vec4 from=uFrom[gl_InstanceID/${PUFFS}]; float own=fract(float(gl_InstanceID)*.61803+.1), run=uTime/4.6+float(puff)/float(${PUFFS}), age=fract(run), t=age*4.6; own=fract(own+floor(run)*.381966);
  vec3 p=from.xyz+vec3(.16*t*t*.5+.30*t*sin(t*1.1+own*6.28)*.35,1.75*t-.16*t*t,-.10*t+.26*t*cos(t*.9+own*17.)*.35); float size=(.34+.46*pow(t,.85))*from.w; vHere=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vOwn=vec3(own,age,smoothstep(0.,.08,age)*pow(1.-age,1.4)*.46);
  vLit=(lit(p,vec3(.577))+lit(p,vec3(-.577,.577,.577)))*.62; vec3 e=(p-uEye)*uTurn; e.xy+=vHere*size; vSeen=e; gl_Position=vec4((e.x-uFrame.x*e.z)/(uFrame.z*uFrame.w)*2.,((e.y-uFrame.y*e.z)/uFrame.z+e.z)/uBand.x*2.-e.z,e.z*1.0004-1.,e.z);
}`, CLOUD = `
in vec3 vSeen, vLit; in vec2 vHere; flat in vec3 vOwn; out vec4 color; uniform sampler2D uNoise; uniform vec3 uHaze; uniform float uFar;${BEFORE}
float soft(vec2 p) { vec2 i=floor(p), f=fract(p); return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).r; }
void main() {
  float a=vOwn.x*6.28+vOwn.y*.9, c=cos(a), s=sin(a); vec2 q=mat2(c,s,-s,c)*vHere*1.7+vOwn.x*71.; float n=soft(q)*.55+soft(q*2.3+9.)*.29+soft(q*5.1+4.)*.16, d=smoothstep(1.,.10,length(vHere)+(n-.5)*1.15)*vOwn.z; if (d<.004) discard;
  d*=isOpen(vSeen.xy/vSeen.z,vSeen.z,.10); vec3 light=mix(vLit*mix(.55,1.05,n),uHaze,1.-exp(-max(vSeen.z-45.,0.)/uFar)); color=vec4(light*d,d);
}`;

// ---- The file --------------------------------------------------------------------
// building-life.png is no picture but a parcel: a table and long rows of numbers (plaster-source/stage/packlife.py).
async function unpack(kit) {
  const image = await kit.picture('building-life', 'png'), { width, height } = image, canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const pen = canvas.getContext('2d', { willReadFrequently:true });
  pen.drawImage(image, 0, 0);
  image.close();
  const points = pen.getImageData(0, 0, width, height).data, bytes = new Uint8Array(width*height*3);
  for (let i = 0, j = 0; i < points.length; i += 4) { bytes[j++] = points[i]; bytes[j++] = points[i+1]; bytes[j++] = points[i+2]; }
  const head = bytes[0]|bytes[1]<<8|bytes[2]<<16|bytes[3]<<24, table = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4+head))), all = bytes.subarray(4+head);
  // The numbers of a model have 16 bits. The ways are longer than that: 327 m to the north they would come back in from the south.
  const steps = (at, n, first, put, far) => { let v = first; for (let i = 0; i < n; i++) { const z = all[at+i]|all[at+n+i]<<8; v += (z>>>1)^-(z&1); if (!far) v = v<<16>>16; put(i, v); } return at+2*n; };
  const models = table.models.map(({ set, far, corners:n, points:m, at, low, high }) => {
    const data = new ArrayBuffer(n*12), short = new Int16Array(data), byte = new Uint8Array(data), list = new Uint16Array(m); let from = at;
    for (let k = 0; k < 3; k++) from = steps(from, n, 0, (i, v) => { short[i*6+k] = v; });
    for (let k = 6; k < 12; k++) { let v = 0; for (let i = 0; i < n; i++) { v = v+all[from+i]&255; byte[i*12+k] = v; } from += n; }
    for (let i = 0, top = -1; i < m; i++) { const v = top+1-(all[from+i]|all[from+m+i]<<8); list[i] = v; if (v > top) top = v; }
    return { set, far, data, list, low, high };
  });
  // The lamp of a signal: a small round plate that looks to the front.
  { const n = 12, data = new ArrayBuffer((n+1)*12), short = new Int16Array(data), byte = new Uint8Array(data), list = new Uint16Array(n*3); for (let i = 0; i <= n; i++) { const a = i*2*Math.PI/n, r = i < n ? .115*4096 : 0; short[i*6] = Math.sin(a)*r; short[i*6+1] = -Math.cos(a)*r; byte.set([0, 127, 255, 255, 255, 3], i*12+6); if (i < n) list.set([i, (i+1)%n, n], i*3); } models.push({ set:'lamp', far:0, data, list, low:[0, 0, 0], high:[0, .12, 0] }); }
  const { wide, deep, at } = table.light, light = new Uint8Array(wide*deep*4*12);      // six sides, each with two layers of four groups
  for (let side = 0, from = at; side < 6; side++) for (let group = 0; group < 8; group++) for (let row = 0; row < deep; row++) for (let i = 0, v = 0; i < wide; i++) { v = v+all[from++]&255; light[(((side*2+(group>>2))*deep+row)*wide+i)*4+(group&3)] = v; }
  const ways = table.ways.map(([n, from, x, d]) => { const p = new Float32Array(n*2); steps(steps(from, n, x, (i, v) => { p[i*2] = v/100; }, true), n, d, (i, v) => { p[i*2+1] = v/100; }, true); return p; });
  return { models, light, field:table.light, scale:table.scale, ways, stand:table.stand, chairs:table.chairs, signals:table.signals || [] };
}

// ---- Traffic -----------------------------------------------------------------------
// Which light a street shows to the avenue, and for how long it has: cars keep to it, and so do those who walk.
function lightAt(k, time) { const t = ((time-(STREETS[k].stop+123)/9.5)%CYCLE+CYCLE)%CYCLE; return { t, go:t < GREEN, slow:t >= GREEN && t < GREEN+AMBER, stop:t >= GREEN+AMBER }; }
const KINDS = [      // which model (saloon, tall cab, tall car, van, bus, open bus), how often, how long, whether it has a paint of its own
  { model:1, often:.34, long:4.75 }, { model:0, often:.14, long:4.9 }, { model:0, often:.12, long:4.9, paint:true }, { model:2, often:.30, long:4.75, paint:true }, { model:3, often:.06, long:7.1 }, { model:4, often:.02, long:12.2 }, { model:5, often:.02, long:11.2 } ];
function createTraffic(from, to) {
  const chance = random(4711), lanes = [];
  // The five lanes of the avenue, then the side streets: 43rd Street goes west, 42nd Street both ways.
  for (let n = 0; n < 5; n++) lanes.push({ from, to, x:s => { const e = east(s); return e+(west(s)-e)*(n+.5)/5; }, d:s => s, turn:-Math.atan(LEAN), stops:STREETS.map(({ n, s, stop }, k) => [stop, k, true, stop+8.4+s-n+7]), bus:n === 4, every:3.6, cars:[] });
  const side = (k, share, way, stop, every) => { const { n, s } = STREETS[k], at = n+(s-n)*share; lanes.push({ from:-150, to:150, x:q => q*way, d:q => at-.11*q*way, turn:way > 0 ? -Math.PI/2-.11 : Math.PI/2-.11, stops:[[stop, k, false]], every, cars:[] }); };
  side(6, .52, 1, -28, 9); side(7, .14, 1, -26, 6); side(7, .36, 1, -26, 7); side(7, .64, -1, -41, 7); side(7, .86, -1, -41, 6);
  side(4, .5, 1, -21.5, 10); side(3, .5, -1, -24.5, 9); side(2, .5, 1, -37, 10); side(1, .5, -1, -50, 9); side(0, .5, 1, -54, 9);
  // Broadway comes down as far as 47th Street, where the square is closed to cars: there they turn to the west.
  for (const [share, over, r] of [[.30, .80, 7.5], [.66, .22, 5]]) {
    const { n, s } = STREETS[2], line = x => n+(s-n)*over-.11*x, straight = d => eastB(d)+(westB(d)-eastB(d))*share, corner = straight(line(30)-r), begin = line(corner)-r, bow = r*Math.PI/2, heading = Math.PI/2, first = Math.atan(.09);
    const at = q => { if (q < begin) return [straight(q), q, first]; const a = Math.min((q-begin)/bow, 1), x = corner+r*(1-Math.cos(a*heading)), d = begin+r*Math.sin(a*heading), rest = Math.max(0, q-begin-bow); return [x+rest, d-.11*(x-corner+rest)*a, mix(first, -Math.PI/2-.11, a)]; };
    lanes.push({ from, to:-190, x:q => at(q)[0], d:q => at(q)[1], turn:0, way:q => at(q)[2], stops:[0, 1, 2].map(k => [STREETS[k].n-.11*37-8.4, k, true, k < 2 ? STREETS[k].s-.11*24+7.5 : 0, k === 2]), every:5.2, cars:[] });
  }
  const make = (lane, s) => { let r = chance(), kind = KINDS[0]; if (lane.bus && r < .30) kind = KINDS[r < .20 ? 5 : 6]; else { r = chance(); for (const one of KINDS) { if (one.often > r) { kind = one; break; } r -= one.often; } } return { s, v:8, a:0, brake:0, kind, long:kind.long, fast:8.6+3.4*chance(), paint:kind.paint ? PAINTS[Math.floor(chance()*PAINTS.length)] : null }; };
  for (const lane of lanes) for (let s = lane.to-20; s > lane.from; s -= 13+chance()*32) lane.cars.push(make(lane, s));
  // `road`: everybody who is on the road just now. Cars wait for them, whatever the light says.
  const bodies = [];      // where each car is that moves, for those who walk
  function step(dt, time, road=[]) {
    bodies.length = 0;
    // Who turns into 47th Street waits before it as long as somebody crosses it there.
    const turning = road.some(({ x, d }) => x > 31 && d > STREETS[2].n-.11*x && d < STREETS[2].s-.11*x);
    for (const lane of lanes) {
      const { cars } = lane; let before = null;
      for (let i = 0; i < cars.length; i++) {
        const car = cars[i];
        // Everybody keeps a second's distance from the one in front, or from the line where the street is closed.
        let gap = before ? before.s-before.long/2-car.s-car.long/2 : 400, ahead = before ? before.v : car.fast;
        for (const [line, k, avenue, exit, turns] of lane.stops) {
          const way = line-car.s-car.long/2; if (way < -.6) continue;
          const light = lightAt(k, time), closed = (avenue ? !light.go : !(light.stop && light.t > GREEN+AMBER+2 && light.t < CYCLE-8)) || (turns && turning) || (exit && way < 30 && full(cars, i, exit));
          if (closed && way > car.v*car.v/9-1 && way < gap) { gap = Math.max(way, .1); ahead = 0; }
          break;
        }
        const x = lane.x(car.s), d = lane.d(car.s), turn = lane.way ? lane.way(car.s) : lane.turn, fx = -Math.sin(turn), fd = Math.cos(turn); if (car.v > .4) bodies.push(x, d, fx, fd, car.long/2);
        if (road.length) {
          const sight = car.long/2+4+car.v*car.v/6;
          for (const one of road) { if (!lane.way && one.over < 10 === (lane.stops[0][2])) continue; const px = one.x-x, pd = one.d-d; if (Math.abs(px) > sight || Math.abs(pd) > sight) continue; const way = px*fx+pd*fd-car.long/2, side = px*fd-pd*fx; if (way > -.3 && way < sight-car.long/2 && Math.abs(side) < 1.5 && way-1.2 < gap) { gap = Math.max(way-1.2, .1); ahead = 0; } }
        }
        const want = 1.9+Math.max(0, car.v*1.05+car.v*(car.v-ahead)/4.9); car.a = clamp(2*(1-(car.v/car.fast)**4-(want/Math.max(gap, .3))**2), -7, 2);
        car.v = Math.max(0, car.v+car.a*dt); car.s += car.v*dt; car.brake += ((car.a < -.5 || car.v < .35 ? 1 : 0)-car.brake)*Math.min(1, dt*9);
        before = car;
      }
      while (cars.length && cars[0].s > lane.to) cars.shift();
      const last = cars[cars.length-1]; lane.wait = (lane.wait ?? 0)-dt;
      if (lane.wait <= 0 && (!last || last.s-last.long/2 > lane.from+13)) { cars.push(make(lane, lane.from)); lane.wait = lane.every*(.45+1.1*chance()); }
    }
  }
  return { lanes, step, bodies };
}
// Whether a car would have to stop in the middle of the crossing: the first one beyond it stands, and all between need their place too.
function full(cars, i, exit) {
  let need = cars[i].long+2.4;
  for (let j = i-1; j >= 0; j--) { const other = cars[j], rear = other.s-other.long/2; if (rear >= exit) return other.v < 3 && rear-exit < need; need += other.long+2.2; }
  return false;
}
// ---- People ------------------------------------------------------------------------
function createPeople({ ways, stand, chairs }) {
  const chance = random(99), pick = list => list[Math.floor(chance()*list.length)], look = () => ({ size:.94+.13*chance(), coat:pick(COATS), legs:pick(TROUSERS), skin:chance(), hair:chance(), phase:chance()*6.28, seed:chance() });
  const lines = ways.map(points => {
    const n = points.length/2, at = new Float32Array(n), gates = [];
    for (let i = 1; i < n; i++) at[i] = at[i-1]+length(points[i*2]-points[i*2-2], points[i*2+1]-points[i*2-1]);
    // Where a way crosses a street: from there to there, which light it needs, and whether it goes over the avenue.
    let open = null;
    for (let i = 0; i < n; i++) {
      const x = points[i*2], d = points[i*2+1], avenue = x > east(d)+.05 && x < west(d)-.05 || d < -349 && x > eastB(d)+.05 && x < westB(d)-.05, k = STREETS.findIndex(({ n, s }) => d > n-.11*x+.1 && d < s-.11*x-.1), over = avenue && k < 0 ? 10+STREETS.reduce((best, { n, s }, j) => Math.min(Math.abs(d-n+.11*x), Math.abs(d-s+.11*x)) < Math.min(Math.abs(d-STREETS[best].n+.11*x), Math.abs(d-STREETS[best].s+.11*x)) ? j : best, 0) : k;
      if (over >= 0) { if (!open || open.over !== over) { if (open) gates.push(open); open = { over, from:at[Math.max(0, i-1)], to:at[i] }; } open.to = at[Math.min(n-1, i+1)]; } else if (open) { gates.push(open); open = null; }
    }
    if (open) gates.push(open);
    // Between two of them there has to be room to wait, else they are one, and the longer decides about the light.
    for (let i = gates.length-1; i > 0; i--) if (gates[i].from-gates[i-1].to < 2.5) { const [a, b] = gates.splice(i-1, 2); gates.splice(i-1, 0, { over:b.to-b.from > a.to-a.from ? b.over : a.over, from:a.from, to:b.to }); }
    return { points, at, n, long:at[n-1], gates, all:[] };
  });
  const total = lines.reduce((sum, { long }) => sum+long, 0), count = 1250;
  for (const line of lines) { const many = Math.max(1, Math.round(count*line.long/total)); for (let i = 0; i < many; i++) line.all.push({ ...look(), s:line.long*(1-(i+.2+.6*chance())/many), v:1.2, fast:1.12+.42*chance(), model:Math.floor(chance()*6), back:.25+1.3*chance(), x:0, d:0, turn:0, y:KERB }); }
  const still = [ ...stand.map(([x, d, turn, film]) => ({ ...look(), x, d, turn, y:KERB, model:film ? 6+(chance() < .5 ? 1 : 0) : 8 })), ...chairs.filter(() => chance() < .74).map(([x, d, turn, y=KERB]) => ({ ...look(), x, d, turn, y, sits:true, model:9+(chance() < .5 ? 1 : 0) })) ];
  const walkers = lines.flatMap(({ all }) => all);
  walkers.forEach((one, i) => { one.order = (i*.61803)%1; });
  still.forEach((one, i) => { one.order = (i*.61803)%1; });
  const place = (line, one) => {
    const { points, at, n } = line; let a = 0, b = n-1; while (b-a > 1) { const m = a+b>>1; if (at[m] > one.s) b = m; else a = m; }
    const t = clamp((one.s-at[a])/Math.max(at[b]-at[a], 1e-3)), dx = points[b*2]-points[a*2], dd = points[b*2+1]-points[a*2+1], turn = Math.atan2(-dx, dd);
    one.x = points[a*2]+dx*t; one.d = points[a*2+1]+dd*t; let by = turn-one.turn; by -= Math.round(by/6.28318)*6.28318; one.turn += by*(one.set ? .12 : 1); one.set = true;
    one.there = clamp(Math.min(one.s, line.long-one.s)/1.2);
    const gate = line.gates.find(g => one.s > g.from+.6 && one.s < g.to-.6), street = Boolean(gate); one.over = gate ? gate.over : -1; one.y += ((street ? 0 : KERB)-one.y)*.25; one.street = street; if (street) road.push(one);
  };
  // Whether a car drives where somebody on the road would be with the next step or two.
  const blocked = (one, bodies) => {
    const x = one.x-Math.sin(one.turn)*.75, d = one.d+Math.cos(one.turn)*.75;
    for (let i = 0; i < bodies.length; i += 5) { const px = x-bodies[i], pd = d-bodies[i+1]; if (Math.abs(px) > 7.5 || Math.abs(pd) > 7.5) continue; const fx = bodies[i+2], fd = bodies[i+3]; if (Math.abs(px*fx+pd*fd) < bodies[i+4]+.3 && Math.abs(px*fd-pd*fx) < 1.15) { const qx = one.x-bodies[i], qd = one.d-bodies[i+1]; if (Math.abs(px*fd-pd*fx) < Math.abs(qx*fd-qd*fx)) return true; } }
    return false;
  };
  const road = []; let round = 0;
  function step(dt, time, bodies=[]) {
    round++; road.length = 0;
    for (const line of lines) {
      let before = null;
      for (const one of line.all) {
        let to = one.street ? Math.max(one.fast, 1.3)*1.15 : one.fast*(one.slow ?? 1); if (before && !(one.street && before.s-one.s > .5) && before.s-one.s < 1.5) to = Math.min(to, before.s-one.s < .85 ? 0 : before.v);
        for (const { over, from, to:end } of line.gates) {
          const way = from-one.s-one.back; if (way < -one.back-.2) continue; if (way > 1.2) break;
          // Nobody sets out who would not be across before the cars may go.
          const { t, go, stop } = lightAt(over%10, time), needs = (end-from+1)/1.5+1.5, free = over < 10 ? go && t > (over === 2 && one.x > 31 ? 0 : 3) && !(over === 2 && one.x > 31 && t > 7) && t+needs < GREEN+AMBER+2 : stop && t > GREEN+AMBER+1 && t+needs < CYCLE; if (!free && way < .35) to = 0; break;
        }
        if (one.street && blocked(one, bodies)) to = 0;
        one.v += (to-one.v)*Math.min(1, dt*(one.street && !to ? 14 : 5)); if (one.v < .03 && !to) one.v = 0; one.s += one.v*dt; one.phase += one.v*dt/(.74*one.size)*Math.PI;
        before = one;
      }
      // Who has come to the end begins again.
      const first = line.all[0], last = line.all[line.all.length-1];
      if (first && first.s > line.long && (line.all.length < 2 || last.s > .9)) { Object.assign(first, look(), { s:0, set:false }); line.all.push(line.all.shift()); }
      for (const one of line.all) place(line, one);
    }
    // Whoever has somebody right before them slows down. A sixth of them look up at a time.
    // Only those of the same few metres of the square are asked: they lie sorted into strips.
    const strips = new Map(); for (const one of walkers) { const key = Math.floor(one.d/3); strips.get(key)?.push(one) ?? strips.set(key, [one]); }
    for (let i = round%6; i < walkers.length; i += 6) { const one = walkers[i], fx = -Math.sin(one.turn), fd = Math.cos(one.turn), key = Math.floor(one.d/3); let slow = 1; search: for (let k = key-1; k < key+2; k++) for (const other of strips.get(k) ?? []) { if (other === one) continue; const x = other.x-one.x, d = other.d-one.d, ahead = x*fx+d*fd; if (ahead > 0 && ahead < 1.1 && Math.abs(x*fd-d*fx) < .42) { slow = other.order < one.order ? .25 : .8; break search; } } one.slow = slow; }
  }
  return { walkers, still, road, step };
}

// ---- All of it -----------------------------------------------------------------------
window.createSquareLife = (gl, kit, { VIEW, SUN, put, textures }) => {
const { program, bind, clampTexture, target } = kit;
// The light of the grid in the colours of this moment, one side after the other.
const TINT = `
flat in vec3 vLight[5], vNeon[4]; out vec4 color; uniform sampler2DArray uField; uniform vec3 uSky, uSun; uniform vec4 uScale[2]; uniform vec2 uFieldSize; uniform vec3 uFrom; uniform float uPower, uWave, uSwing, uLamps;
void main() {
  ivec2 p=ivec2(gl_FragCoord.xy), size=ivec2(uFieldSize); int side=p.x/size.x; p.x-=side*size.x; vec4 a=texelFetch(uField,ivec3(p,side*2),0), b=texelFetch(uField,ivec3(p,side*2+1),0); a*=a*uScale[0]; b*=b*uScale[1];
  float wave=1.+uWave*(.80*exp(-3.2*fract(uSwing-length(uFrom.xy+vec2(p)*uFrom.z)*.012))-.28);
  color=vec4(uSky*a.r+uSun*a.g+((vLight[0]*a.b+vLight[1]*a.a+vLight[2]*b.r+vLight[3]*b.g)*wave*uPower+vec3(1.,.80,.56)*b.b*1.1+vLight[4]*b.a*2.*uPower)*uLamps,1.);
}`;
const tint = program(VIEW, TINT), actor = program(ACTOR, PAINT), spot = program(SPOT, DARKEN), shadow = program(SHADOW, CASTS), steam = program(STEAM, CLOUD), bare = gl.createVertexArray();
let parcel = null, wanted = null, traffic = null, people = null, models = [], field = null, glow = null, spots = null, time = 60, drawn = 0;
const INSTANCE = 16, spotList = new Float32Array(8*1600);
async function load() {
  return wanted ??= (async () => {
    const got = await unpack(kit);
    if (gl.isContextLost()) return;
    parcel = got;
    models = got.models.map(({ set, data, list, low, high }) => {
      const array = gl.createVertexArray(), corners = gl.createBuffer(), points = gl.createBuffer(), crowd = gl.createBuffer(), room = new Float32Array(INSTANCE*64);
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.vertexAttribPointer(0, 3, gl.SHORT, false, 12, 0); gl.vertexAttribPointer(1, 2, gl.BYTE, true, 12, 6); gl.vertexAttribPointer(2, 3, gl.UNSIGNED_BYTE, true, 12, 8); gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, false, 12, 11);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, points); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, list, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, crowd); gl.bufferData(gl.ARRAY_BUFFER, room.byteLength, gl.DYNAMIC_DRAW);
      for (let i = 0; i < 4; i++) { gl.vertexAttribPointer(4+i, 4, gl.FLOAT, false, INSTANCE*4, i*16); gl.vertexAttribDivisor(4+i, 1); }
      for (let i = 0; i < 8; i++) gl.enableVertexAttribArray(i);
      gl.bindVertexArray(null);
      return { set, array, corners, points, crowd, room, count:0, size:list.length, high:high[1] };
    });
    const { wide, deep } = got.field; field = gl.createTexture(); bind(0, field, gl.TEXTURE_2D_ARRAY);
    for (const key of [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL]) gl.pixelStorei(key, false);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, wide, deep, 12, 0, gl.RGBA, gl.UNSIGNED_BYTE, got.light);
    clampTexture(gl.TEXTURE_2D_ARRAY, gl.NEAREST);
    glow = target(wide*6, deep, { kind:gl.R11F_G11F_B10F });
    const quad = gl.createBuffer(), list = gl.createBuffer(), array = gl.createVertexArray(); gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(0);
    gl.bindBuffer(gl.ARRAY_BUFFER, list); gl.bufferData(gl.ARRAY_BUFFER, spotList.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 2; i++) { gl.vertexAttribPointer(4+i, 4, gl.FLOAT, false, 32, i*16); gl.vertexAttribDivisor(4+i, 1); gl.enableVertexAttribArray(4+i); }
    gl.bindVertexArray(null); spots = { array, quad, list, count:0 };
    traffic = createTraffic(-620, 186); people = createPeople(got);
    // The square has been busy long before somebody looks.
    for (let i = 0; i < 700; i++) { time += .1; traffic.step(.1, time); }
    for (let i = 0; i < 260; i++) people.step(.12, time-31+i*.12);
    kit.wake();
  })().catch(error => { wanted = null; console.warn(error.message); });
}
let steaming = 0;
function step(dt, still) {
  if (!parcel || still) return; steaming = (steaming+dt)%4600;
  for (let rest = Math.min(dt, .1); rest > 0; rest -= .05) { const now = Math.min(rest, .05); time += now; traffic.step(now, time, people.road); people.step(now, time, traffic.bodies); }
}
// Everybody who can be seen from an eye is written down: the first of five parts of the models is for those close by, the last for far away.
// `view`: how many metres of it the window shows to one side, a metre ahead.
function gather({ eye, turn, share, beat, night, view=2.6 }) {
  for (const model of models) model.count = 0;
  const cars = models.filter(({ set }) => set === 'cars').length/5, folk = models.filter(({ set }) => set === 'folk').length/5, level = (away, ...steps) => { let i = 0; while (i < 4 && away >= steps[i]) i++; return i; }, [ex, ey, ez] = eye, ahead = [turn[6], turn[7], turn[8]], right = [turn[0], turn[1], turn[2]]; let n = 0;
  const put = (model, values) => { if (model.count*INSTANCE >= model.room.length) { const more = new Float32Array(model.room.length*2); more.set(model.room); model.room = more; model.grown = true; } model.room.set(values, model.count++*INSTANCE); };
  const mark = (...values) => { if (n < 1600) spotList.set(values, n++*8); };
  const far = (x, y, z) => (x-ex)*ahead[0]+(y-ey)*ahead[1]+(z-ez)*ahead[2], aside = (x, z) => Math.abs((x-ex)*right[0]+(z-ez)*right[2]);
  for (const { lanes } of [traffic]) for (const lane of lanes) for (const car of lane.cars) {
    const x = lane.x(car.s), z = -lane.d(car.s), away = far(x, 1, z), turn = lane.way ? lane.way(car.s) : lane.turn; if (away < 1 || aside(x, z) > away*view+9) continue;
    const ghost = clamp(Math.min(car.s-lane.from, lane.to-car.s)/6);
    put(models[level(away, 24, 46, 66, 125)*cars+car.kind.model], [x, 0, z, turn, 1, 0, car.brake, -Math.max(ghost, .001), ...(car.paint ?? [0, 0, 0]), car.paint ? 1 : 0, 0, 0, 0, 0]);
    const half = car.long/2, fx = -Math.sin(turn), fz = -Math.cos(turn), wide = car.long > 7 ? 1.25 : .92; mark(x, .012, z, turn, wide, half, 0, ghost);
    if (night > .02 && away < 130) { mark(x+fx*(half+6), .012, z+fz*(half+6), turn+Math.PI, 3.6, 6, 2, night*ghost); mark(x-fx*(half+.9), .012, z-fz*(half+.9), turn, 1.6, 1.6, 3, night*ghost*(.25+.75*car.brake)); }
  }
  const base = cars*5, person = (one, swing, sink, there) => {
    if (one.order > share) return; const z = -one.d, away = far(one.x, 1, z); if (away < 1.2 || aside(one.x, z) > away*view+2) return;
    put(models[base+level(away, 9, 24, 48, 90)*folk+one.model], [one.x, one.y+sink, z, one.turn, one.size, one.phase, swing, there, ...one.coat, one.hair, ...one.legs, one.skin]);
    if (away < 70) mark(one.x, one.y+.012, z, 0, .62, .62, 1, there);
  };
  for (const one of people.walkers) if (one.there > .01) person(one, .43*Math.min(1, one.v/1.2), 0, one.there);
  // Those who stand look about a little, and some nod to the music.
  for (const one of people.still) { const slow = Math.sin(time*(.21+.2*one.seed)+one.seed*40); one.turn0 ??= one.turn; one.turn = one.turn0+(one.sits ? .10 : .22)*slow; person(one, 0, !one.sits && one.seed > .55 ? -.03*beat : 0, 1); }
  // The signals.
  const lamp = models.findIndex(({ set }) => set === 'lamp');
  if (lamp >= 0) for (const [x, y, z, turn, k, which] of parcel.signals) { const { go, slow } = lightAt(k, time); if ((go ? 0 : slow ? 1 : 2) === which) put(models[lamp], [x, y, z, turn, 1, 0, 1, -1, ...[[.05, 1, .50], [1, .50, .05], [1, .06, .03]][which], 2, 0, 0, 0, 0]); }
  for (const model of models) if (model.count) { gl.bindBuffer(gl.ARRAY_BUFFER, model.crowd); if (model.grown) { gl.bufferData(gl.ARRAY_BUFFER, model.room, gl.DYNAMIC_DRAW); model.grown = false; } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, model.room, 0, model.count*INSTANCE); }
  gl.bindBuffer(gl.ARRAY_BUFFER, spots.list); gl.bufferSubData(gl.ARRAY_BUFFER, 0, spotList, 0, n*8); spots.count = n; drawn = models.reduce((sum, { count, size }) => sum+count*size/3, 0);
}
function each(draw) { for (const model of models) if (model.count) { gl.bindVertexArray(model.array); draw(model); gl.drawElementsInstanced(gl.TRIANGLES, model.size, gl.UNSIGNED_SHORT, 0, model.count); } gl.bindVertexArray(null); }
const inField = shader => { const { wide, deep, x, d, step } = parcel.field; put(shader, { uField:[x, d, step, 0], uFieldSize:[wide, deep] }); };
const seenBy = (shader, { eye, turn, frame, band, map, picture, grid, sway }) => { gl.uniformMatrix3fv(shader.at('uTurn'), false, turn); gl.uniform4iv(shader.at('uGrid'), grid); put(shader, { uEye:eye, uFrame:frame, uBand:[band, 0], uPicture:picture, uSway:sway }); textures(shader, [['uMap', map]]); };
return {
  load, step, gather, ready:() => Boolean(parcel), glow:() => glow, drawn:() => drawn, time:() => time,
  // The light they stand in, for this moment.
  light(colours, values) { tint.use(); textures(tint, [['uCover', colours.now], ['uLast', colours.last], ['uField', field, gl.TEXTURE_2D_ARRAY]]); colours.put(tint); gl.uniform4fv(tint.at('uScale[0]'), parcel.scale); const { wide, deep, x, d, step } = parcel.field; put(tint, { ...values, uFieldSize:[wide, deep], uFrom:[x, d, step] }); gl.disable(gl.BLEND); kit.fullScreen(glow); },
  // Everybody, into the picture that is bound; its depth must be empty.
  actors(view, { around, cells, haze, far, night, rooms }) {
    actor.use(); seenBy(actor, view); textures(actor, [['uMap', view.map], ['uGlow', glow.texture], ['uAround', around]]); inField(actor);
    put(actor, { uHaze:haze, uFar:far, uNight:night, uCells:cells, uRoomLight:rooms });
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); each(() => {});
    // The steam behind and before them.
    gl.depthMask(false); steam.use(); seenBy(steam, view); inField(steam); textures(steam, [['uMap', view.map], ['uGlow', glow.texture]]); gl.uniform4fv(steam.at('uFrom[0]'), STEAMS.flat()); put(steam, { uTime:steaming, uHaze:haze, uFar:far });
    gl.bindVertexArray(bare); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, PUFFS*STEAMS.length); gl.bindVertexArray(null); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  },
  // What they take from the ground's light and add to it.
  ground(view, sun) {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    if (sun) { shadow.use(); seenBy(shadow, view); put(shadow, { uSunAt:SUN }); each(() => {}); }
    spot.use(); seenBy(spot, view); gl.bindVertexArray(spots.array); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, spots.count); gl.bindVertexArray(null); gl.disable(gl.BLEND);
  },
  free() { for (const model of models) { gl.deleteVertexArray(model.array); for (const buffer of [model.corners, model.points, model.crowd]) gl.deleteBuffer(buffer); } models = []; if (field) gl.deleteTexture(field); glow?.free(); if (spots) { gl.deleteVertexArray(spots.array); gl.deleteBuffer(spots.quad); gl.deleteBuffer(spots.list); } field = glow = spots = parcel = wanted = null; },
};
};
})();
