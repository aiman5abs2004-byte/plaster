'use strict';
// What moves in the town of the theme Globe: the cars on its streets, and the slow red lamps on its towers. The drone hangs still, so all else stands.
//
// The streets are those of the map, lane by lane, in metres (x east, y up, z south), with the true heights of the ground (plaster-source/stage/vegas/routes_globe.py).
// What stands before a car is known from globe-road.png: how high the picture is wherever a car can be. On a look that goes down, whatever is higher is nearer.
// How light it is where a car drives is read from the picture of the street under it, in the colours of the moment.
(() => {
const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a+(b-a)*t;
const random = seed => () => (seed = seed*48271%2147483647)/2147483647;
const PAINTS = [[.62, .62, .60], [.62, .62, .60], [.50, .51, .50], [.30, .31, .32], [.16, .17, .18], [.045, .048, .052], [.016, .016, .018], [.016, .016, .018], [.020, .045, .14], [.055, .11, .17], [.26, .018, .018], [.17, .15, .12]];
const VANS = [[.66, .66, .64], [.66, .66, .64], [.60, .60, .57], [.12, .13, .15]], BUSES = [[.55, .56, .56], [.05, .10, .24], [.42, .33, .16]];
const KINDS = [{ model:0, often:.44 }, { model:1, often:.43 }, { model:2, often:.10 }, { model:3, often:.03 }], AMBER = 3.5, CLEAR = 5;

// ---- The file: a picture that is a parcel ----------------------------------------------
function open(points) {
  const bytes = new Uint8Array(points.length/4*3); for (let i = 0, j = 0; i < points.length; i += 4) { bytes[j++] = points[i]; bytes[j++] = points[i+1]; bytes[j++] = points[i+2]; }
  const head = bytes[0]|bytes[1]<<8|bytes[2]<<16|bytes[3]<<24, table = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4+head))), all = bytes.subarray(4+head);
  const steps = (at, n, put) => { let v = 0; for (let i = 0; i < n; i++) { const z = all[at+i]|all[at+n+i]<<8; v = (v+((z>>>1)^-(z&1)))<<16>>16; put(i, v); } return at+2*n; };
  const models = table.models.map(({ corners:n, points:m, at, long }) => {
    const data = new ArrayBuffer(n*12), short = new Int16Array(data), byte = new Uint8Array(data), list = new Uint16Array(m); let from = at;
    for (let k = 0; k < 3; k++) from = steps(from, n, (i, v) => { short[i*6+k] = v; });
    for (let k = 6; k < 12; k++) { let v = 0; for (let i = 0; i < n; i++) { v = v+all[from+i]&255; byte[i*12+k] = v; } from += n; }
    for (let i = 0, top = -1; i < m; i++) { const v = top+1-(all[from+i]|all[from+m+i]<<8); list[i] = v; if (v > top) top = v; }
    return { data, list, long };
  });
  const line = ([n, at, every]) => { const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n); steps(steps(steps(at, n, (i, v) => { x[i] = v/20; }), n, (i, v) => { z[i] = v/20; }), n, (i, v) => { y[i] = v/50; }); return lineOf(x, y, z, every); };
  return { ...table, models, ways:table.ways.map(way => ({ ...way, line:line(way.line) })), turns:table.turns.map(turn => ({ ...turn, line:line(turn.line) })) };
}
// A line through places the same way apart: where it goes at each of them, and how fast one may drive there.
function lineOf(x, y, z, every) {
  const n = x.length, dx = new Float32Array(n), dz = new Float32Array(n), limit = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.max(0, i-1), b = Math.min(n-1, i+1), h = Math.hypot(x[b]-x[a], z[b]-z[a]) || 1; dx[i] = (x[b]-x[a])/h; dz[i] = (z[b]-z[a])/h; }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i-1), b = Math.min(n-1, i+1), bend = Math.abs(dx[a]*dz[b]-dz[a]*dx[b])/((b-a)*every); limit[i] = Math.min(40, Math.sqrt(2.3/Math.max(bend, 1e-4))); }
  for (let i = n-2; i >= 0; i--) limit[i] = Math.min(limit[i], Math.sqrt(limit[i+1]**2+2*1.6*every));
  return { n, every, long:(n-1)*every, x, y, z, dx, dz, limit };
}
// The place on it `off` metres to the left, into `out`: x, y, z, and the way it goes (x, z), and how it rises.
function placeOn(line, s, off, out) {
  const q = clamp(s/line.every, 0, line.n-1.0001), i = Math.floor(q), t = q-i, { x, y, z, dx, dz } = line; let fx = dx[i]+(dx[i+1]-dx[i])*t, fz = dz[i]+(dz[i+1]-dz[i])*t; const h = Math.hypot(fx, fz); fx /= h; fz /= h;
  out[0] = x[i]+(x[i+1]-x[i])*t+fz*off; out[1] = y[i]+(y[i+1]-y[i])*t; out[2] = z[i]+(z[i+1]-z[i])*t-fx*off; out[3] = fx; out[4] = fz; out[5] = (y[i+1]-y[i])/line.every; return out;
}

// ---- Traffic ---------------------------------------------------------------------------
// Each lane is a row of cars, the first one ahead. A turn is driven as a part of the lane it leaves until its own tail is out of the way, and from the line where a
// car waits for a gap it already counts in the lane it comes to: so nobody ever has to look into two lanes.
function createTraffic({ ways, turns, signals, cycle }, seed=4711) {
  const chance = random(seed), lanes = [], phase = signals.map(({ at }) => ((at[0]*.37+at[1]*.61)%cycle+cycle)%cycle); let time = 0;
  const roads = ways.map(way => { const own = []; for (let j = 0; j < way.lanes; j++) { const lane = { way, line:way.line, off:(j-(way.lanes-1)/2)*way.wide, right:j === 0, to:way.line.long, cars:[], every:way.every, wait:0, leave:[], stops:way.stops.map(([line, number, other, exit]) => ({ line, number, other, exit })) }; own.push(lane); lanes.push(lane); } return own; });
  for (const turn of turns) { const one = { ...turn, from:roads[turn.a][0], goal:roads[turn.b][0] }; turn.share === 1 ? one.from.end = one : one.from.leave.push(one); }
  // Which light a crossing shows to one of its two streets.
  function lightAt(number, other) {
    const both = signals[number].both, t = (time+phase[number])%cycle, first = both ? cycle*.56 : cycle*.72, begin = other ? first : 0, end = (other ? cycle : first)-CLEAR; return { go:t >= begin && t < end-AMBER, amber:t >= end-AMBER && t < end, left:end-t };
  }
  function make(lane, s) {
    let r = chance(), kind = KINDS[0]; for (const one of KINDS) { if (one.often > r) { kind = one; break; } r -= one.often; }
    if (kind.model === 3 && (!lane.right || lane.way.lanes < 2)) kind = KINDS[1];
    const colours = kind.model === 3 ? BUSES : kind.model === 2 ? VANS : PAINTS;
    return { s, v:lane.way.fast*.8, a:0, brake:0, kind:kind.model, long:LONG[kind.model], fast:lane.way.fast*(.86+.28*chance()), paint:colours[Math.floor(chance()*colours.length)], turn:null, leave:choose(lane, s), calm:.9+.5*chance(), wait:0 };
  }
  const choose = (lane, s) => { for (const one of lane.leave) if (s < one.out-30 && chance() < one.share) return one; return null; };
  for (const lane of lanes) if (lane.every) for (let s = lane.to-20; s > 0; s -= lane.way.fast*lane.every*(.45+1.1*chance())+7) lane.cars.push(make(lane, s));
  // Whether there is room in the lane a turn leads to: nobody beside, and nobody who would have to brake hard.
  function room({ goal, into, long }, car) {
    for (const other of goal.cars) { const way = other.s-into; if (way > car.long+12) continue; if (way > -long-car.long/2-other.long/2-4-Math.max(0, other.v-2)*3.2) return false; if (way < -90) break; }
    return true;
  }
  function insert(lane, car) { let i = 0; while (i < lane.cars.length && lane.cars[i].s > car.s) i++; lane.cars.splice(i, 0, car); }
  function step(dt) {
    time += dt;
    for (const lane of lanes) {
      const { cars, stops, line, way } = lane; let before = null;
      for (let i = 0; i < cars.length; i++) {
        const car = cars[i], front = car.s+car.long/2; let gap = 500, ahead = car.fast, want = Math.min(car.fast, line.limit[clamp(Math.floor(car.s/line.every)+1, 0, line.n-1)]);
        if (before) { gap = before.s-before.long/2-front; ahead = before.v; }
        for (const stop of stops) {
          const far = stop.line-front; if (far < -.8) continue; if (far > 160) break;
          const light = lightAt(stop.number, stop.other); let closed = !light.go; if (light.amber && far < car.v*car.v/5) closed = false; else if (closed && far < car.v*car.v/13-1) closed = false;
          if (!closed && far < 25 && full(cars, i, stop.exit)) closed = true;
          if (closed && far < gap) { gap = Math.max(far, .05); ahead = 0; } break;
        }
        const leave = car.leave || (lane.end ?? null);
        if (car.turn) { const q = car.goal ? car.goal.long+car.s-car.goal.into : car.s-car.turn.out, l = car.turn.line; if (q < l.long) want = Math.min(want, l.limit[clamp(Math.floor(q/l.every), 0, l.n-1)]); }
        else if (leave) {
          const far = leave.out-car.s; want = Math.min(want, Math.sqrt(leave.line.limit[0]**2+2*1.7*Math.max(0, far)));
          // Who joins another street waits at its edge for a gap.
          if (leave === lane.end) { const line_ = leave.out-3.5-front; if (line_ < 1.2 && car.v < 4.5 && room(leave, car)) { cars.splice(i--, 1); car.goal = car.turn = leave; car.s = leave.into-leave.long-far; car.leave = null; insert(leave.goal, car); continue; } if (line_ < gap) { gap = Math.max(line_, .05); ahead = 0; } }
        }
        const space = 2+Math.max(0, car.v*car.calm+car.v*(car.v-ahead)/4.6); car.a = clamp(1.9*(1-(car.v/Math.max(want, .5))**4-(space/Math.max(gap, .3))**2), -7, 1.9);
        const v = Math.max(0, car.v+car.a*dt); car.s += Math.min((car.v+v)/2*dt, Math.max(0, gap-.3)); car.v = v; car.brake += ((car.a < -.55 || v < .3 ? 1 : 0)-car.brake)*Math.min(1, dt*8);
        if (car.goal) { if (car.s >= car.goal.into) car.goal = car.turn = null; }
        else if (car.leave && car.s >= car.leave.out) car.turn = car.leave;
        before = car;
      }
      // Who has turned off goes over into the new lane as soon as the next one has the old lane for itself.
      for (let i = 0; i < cars.length; i++) { const car = cars[i]; if (car.turn && !car.goal && car.s-car.turn.out > Math.min(car.turn.long-.5, 8+car.long/2)) { const turn = car.turn, s = turn.into-turn.long+(car.s-turn.out); cars.splice(i--, 1); car.goal = turn; car.s = s; car.leave = null; insert(turn.goal, car); car.leave = choose(turn.goal, s); } }
      while (cars.length && cars[0].s-cars[0].long/2 > lane.to) cars.shift();
      if (lane.every) { const last = cars[cars.length-1]; lane.wait -= dt; if (lane.wait <= 0 && (!last || last.s-last.long/2 > 20+last.long)) { const car = make(lane, 0); if (last) car.v = Math.min(car.v, last.v+2); cars.push(car); lane.wait = lane.every*(.35+1.3*chance()); } }
    }
  }
  // A crossing is only entered when there is room for the car behind it.
  function full(cars, i, exit) { let need = cars[i].long+3; for (let j = i-1; j >= 0; j--) { const other = cars[j], rear = other.s-other.long/2; if (rear >= exit) return other.v < 3 && rear-exit < need; need += other.long+2.5; } return false; }
  // Where a car is: x, y, z, the way it looks (x, z), how the street rises, how much of it is there.
  function place(lane, car, out) {
    if (car.turn) { const q = car.goal ? car.goal.long+car.s-car.goal.into : car.s-car.turn.out; if (q >= 0 && q <= car.turn.line.long) { placeOn(car.turn.line, q, 0, out); out[6] = 1; return out; } }
    placeOn(lane.line, car.s, lane.off, out); out[6] = lane.every || car.goal ? clamp(Math.min(car.s/6, (lane.to-car.s)/6)) : clamp((lane.to-car.s)/6); return out;
  }
  return { lanes, step, place, lightAt, time:() => time, signals, turns };
}
const LONG = [4.92, 4.64, 6.62, 12.22];

// ---- Shaders ---------------------------------------------------------------------------
// The window is a cut-out of what the drone sees: uFrame is its middle, top, height and shape in the picture's own measure. The cars are drawn into a layer of
// their own that covers only the lower uBand rows of the window (above them no street can be seen).
const SEEN_FROM = `
uniform mat3 uTurn; uniform vec3 uEye; uniform vec4 uFrame, uPicture; uniform vec2 uWindow; uniform float uRows;
vec3 seenFrom(vec3 p) { return (p-uEye)*uTurn; }      // to the right, up, away
vec4 onScreen(vec3 e) { float x=2.*(e.x-uFrame.x*e.z)/(uFrame.z*uFrame.w), y=((e.y-uFrame.y*e.z)/uFrame.z+e.z)*uWindow.y/uRows*2.-e.z; return vec4(x,y,e.z*1.0004-1.,e.z); }
vec2 inPicture(vec3 e) { vec2 q=e.xy/e.z; return clamp(vec2(q.x-uPicture.x,uPicture.y-q.y)/uPicture.zw,.0005,.9995); }`;
// Whether something of the picture stands before a place: how high the picture is there and at the three points beside it (globe-road.png).
const OPEN = `
uniform sampler2D uRoad; uniform float uLowest, uStep;
float isOpen(float high, float room) {
  vec2 q=gl_FragCoord.xy/uWindow, uv=vec2(uFrame.x+(q.x-.5)*uFrame.z*uFrame.w,uFrame.y+(q.y-1.)*uFrame.z), at=vec2(uv.x-uPicture.x,uPicture.y-uv.y)/uPicture.zw*vec2(textureSize(uRoad,0))-.5;
  ivec2 m=ivec2(floor(at)), most=textureSize(uRoad,0)-1; vec2 f=at-vec2(m); vec4 s;
  for (int i=0;i<4;i++) s[i]=step(uLowest+texelFetch(uRoad,clamp(m+ivec2(i&1,i>>1),ivec2(0),most),0).r*255.*uStep,high+room);
  return mix(mix(s.x,s.y,f.x),mix(s.z,s.w,f.x),f.y);
}`;
// What falls on a place of the street, read from the light of the rendered town there, in the colours of the moment: the same sum as in globe.js. `up` is the
// light on the street itself; the sun, the ball and the lamps are kept apart, so that a side of a car takes more or less of each as it is turned.
const LIGHT = `
uniform sampler2DArray uStage; uniform sampler2D uBall4; uniform vec4 uS0, uS1; uniform vec3 uSky, uSun, uGive; uniform float uBlur;
void lightAt(vec2 p, out vec3 sky, out vec3 sun, out vec3 ball, out vec3 lamps) {
  vec4 a=textureLod(uStage,vec3(p,0.),uBlur), b=textureLod(uStage,vec3(p,1.),uBlur); a*=a*uS0; b*=b*uS1;
  vec3 side[4]; for (int i=0;i<4;i++) side[i]=texelFetch(uBall4,ivec2(i,0),0).rgb;
  sky=uSky*a.r; sun=uSun*a.g; ball=(side[0]*a.b+side[1]*a.a+side[2]*b.r+side[3]*b.g)*uGive.x; lamps=vec3(1.,.86,.68)*b.b*uGive.y+vec3(1.,.66,.36)*b.a*uGive.z;
}`;
const HAZE = `
uniform vec3 uHaze; uniform float uAir;
vec3 hazed(vec3 c, float far) { return mix(c,uHaze,1.-exp(-far/uAir)); }`;
// The light of the ball to four sides, four points of a picture: the same as `glow` in globe.js.
const BALL_FRAGMENT = (SEEN_, WRAP) => `
in vec2 vUv; out vec4 color;${SEEN_}${WRAP}
vec3 glow(float from, float to) {
  vec3 c=vec3(0.); for (int i=0;i<9;i++) c+=wrapped(onMap(mix(from,to,(float(i)+.5)/9.),.42),6.4)/9.;
  c=mix(vec3(.62,.66,.72),c,uArt.y); c=max(mix(vec3(dot(c,vec3(.25,.60,.15))),c,1.35),c*.3); return c*clamp(.40/max(max(c.r,max(c.g,c.b)),.02),1.,4.); }
void main() { int i=int(gl_FragCoord.x); color=vec4(i==0?glow(-.56,.56):i==1?glow(-1.75,-.56):i==2?glow(.56,1.75):glow(1.75,4.5332),1.); }`;
const CAR = `
layout(location=0) in vec3 aPlace; layout(location=1) in vec2 aNormal; layout(location=2) in vec3 aHue; layout(location=3) in float aKind;
layout(location=4) in vec4 iPlace; layout(location=5) in vec4 iState; layout(location=6) in vec4 iPaint;      // where and turned how | how the street rises, how hard it brakes, how much of it is there | colour
out vec3 vAt, vNormal, vHue, vSky, vSun, vBall, vLamps; flat out float vKind, vThere, vBrake;${SEEN_FROM}${LIGHT}
void main() {
  vec3 p=aPlace/4096., n=vec3(aNormal.x,1.-abs(aNormal.x)-abs(aNormal.y),aNormal.y); if (n.y<0.) n.xz=(1.-abs(n.zx))*vec2(n.x<0.?-1.:1.,n.z<0.?-1.:1.);
  p.y-=p.z*iState.x;      // the nose is at -z
  float c=cos(iPlace.w), s=sin(iPlace.w); p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z); n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z); vNormal=normalize(n);
  lightAt(inPicture(seenFrom(iPlace.xyz+vec3(0.,.02,0.))),vSky,vSun,vBall,vLamps);
  vAt=p+iPlace.xyz; vKind=aKind; vBrake=iState.y; vThere=iState.z; vHue=pow(aHue,vec3(2.2)); if (aKind<.5) vHue=iPaint.rgb;
  gl_Position=onScreen(seenFrom(vAt));
}`;
const PAINTED = `
in vec3 vAt, vNormal, vHue, vSky, vSun, vBall, vLamps; flat in float vKind, vThere, vBrake; out vec4 color;

uniform vec3 uEye; uniform vec4 uFrame, uPicture; uniform vec2 uWindow; uniform float uNight;${OPEN}${HAZE}
uniform vec3 uSunAt, uAbove, uLow;
void main() {
  float there=isOpen(vAt.y,.28)*vThere; if (there<.01) discard;
  vec3 n=normalize(vNormal), look=normalize(vAt-uEye), c; if (dot(n,look)>0.) n=-n;
  if (vKind>2.5&&vKind<3.5) {      // lamps: white at the front, red at the back; by day only dull glass
    bool red=vHue.r>vHue.g*3.; c=vHue*(vSky+vLamps)*3.+vHue/max(max(vHue.r,max(vHue.g,vHue.b)),.05)*(red?mix(.12,1.,vBrake)*mix(.6,2.4,uNight):uNight*7.);
  } else {
    float high=clamp(n.y,0.,1.), flat_=clamp(dot(n,uSunAt),0.,1.)/.52; vec3 toBall=normalize(vec3(-vAt.x,40.,-vAt.z));
    vec3 light=vSky*(.45+.55*n.y)+vSun*min(flat_,1.7)+vBall*(.35+1.1*max(dot(n,toBall),0.))+vLamps*(.45+.55*high);
    // The light of the street holds the colour of its asphalt, which is dark: the paint takes its place.
    c=vHue*light*7.;
    float f=pow(1.-max(-dot(n,look),0.),4.); vec3 r=reflect(look,n), around=r.y>0.?mix(uLow,uAbove,clamp(r.y*1.6,0.,1.)):(vSky+vSun+vBall+vLamps)*.8;
    c+=around*(vKind>1.5&&vKind<2.5?.16+.6*f:vKind>3.5?.35+.4*f:.035+.5*f);
  }
  c=hazed(c,length(vAt-uEye)); color=vec4(min(c,vec3(30.))*there,there);
}`;
// What the cars do to the street and what shines: flat pieces on the ground (kind 0 the shadow under a car, 1 the light of its headlamps, 2 of its rear lamps),
// and small soft points that look at the drone (3 a lamp of a car, 4 the lamp on a tower).
const SPOT = `
layout(location=0) in vec2 aCorner; layout(location=4) in vec4 iPlace; layout(location=5) in vec4 iShape; layout(location=6) in vec4 iTint;      // where, turned how | half width, half length, kind, strength | colour
out vec3 vAt, vLight; out vec2 vHere; flat out vec4 vShape, vTint;${SEEN_FROM}
void main() {
  vShape=iShape; vTint=iTint; vHere=aCorner;
  if (iShape.z<2.5) { vec2 q=aCorner*iShape.xy; float c=cos(iPlace.w), s=sin(iPlace.w); vAt=iPlace.xyz+vec3(c*q.x+s*q.y,0.,-s*q.x+c*q.y); gl_Position=onScreen(seenFrom(vAt)); }
  else { vAt=iPlace.xyz; vec3 e=seenFrom(vAt); float far=max(e.z,1.), one=uFrame.z/uWindow.y*far, size=max(iShape.x,one*iShape.y); e.xy+=aCorner*size; gl_Position=onScreen(e); }
}`;
const SPOTTED = `
in vec3 vAt; in vec2 vHere; flat in vec4 vShape, vTint; out vec4 color;
uniform vec3 uEye; uniform vec4 uFrame, uPicture; uniform vec2 uWindow;${OPEN}${HAZE}
void main() {
  float r=length(vHere), k=vShape.z, far=length(vAt-uEye), keep=exp(-far/uAir);
  if (k<.5) { float d=(1.-smoothstep(.55,1.05,max(abs(vHere.x),abs(vHere.y))))*vShape.w*keep; if (d<.01) discard; d*=isOpen(vAt.y,.3); color=vec4(0.,0.,0.,d); }
  else if (k<2.5) { float d=k<1.5?smoothstep(-1.,-.55,vHere.y)*(1.-smoothstep(.1,1.,vHere.y))*(1.-smoothstep(.25,1.,abs(vHere.x))):max(1.-r,0.); d*=d*vShape.w*keep; if (d<.002) discard; color=vec4(vTint.rgb*d*isOpen(vAt.y,.3),0.); }
  else { float d=exp(-r*r*5.)*(1.-smoothstep(.8,1.,r))*vShape.w*keep; if (d<.004) discard; if (k<3.5) d*=isOpen(vAt.y,.3); color=vec4(vTint.rgb*d,0.); }
}`;
const LAID = `
uniform sampler2D uImage; out vec4 color;
void main() { color=texelFetch(uImage,ivec2(gl_FragCoord.xy),0); if (color.a+color.r+color.g+color.b<=0.) discard; }`;

// ---- What globe.js holds ---------------------------------------------------------------
// life = createGlobeLife(gl, kit, { SEEN, WRAP }); life.load(); life.step(dt, still); after the town is in `scene`, and before the bloom:
// life.draw(scene, view) with view = { frame, stage, light, art:[now, last, uArt], turned, time (of the day), night, still, power }; life.free().
window.createGlobeLife = (gl, kit, { SEEN, WRAP }) => {
const { program, bind, screenVertex, target, fullScreen, picture, wake } = kit, TOWN = window.GLOBE;
let seenIn = '', turnOf = 0, glsl = null, data = null, wanted = null, layer = null, sized = '', clock = 0;
const MOST = 1400, spots = new Float32Array(MOST*12);
const make = () => glsl ??= { car:program(CAR, PAINTED), spot:program(SPOT, SPOTTED), laid:program(screenVertex, LAID), ball:program(screenVertex, BALL_FRAGMENT(SEEN, WRAP)) };
const put = (shader, values) => { for (const [name, value] of Object.entries(values)) { const at = shader.at(name); if (at !== null) typeof value === 'number' ? gl.uniform1f(at, value) : gl['uniform'+value.length+'fv'](at, value); } };
const samplers = (shader, list) => list.forEach(([name, unit, texture, kind]) => { bind(unit, texture, kind); gl.uniform1i(shader.at(name), unit); });
async function load() {
  if (wanted) return wanted;
  const mine = wanted = (async () => {
    const [parcel, high] = await Promise.all([picture('globe-life', 'png'), picture('globe-road', 'png')]);
    if (wanted !== mine) { parcel.close?.(); high.close?.(); return; }
    const canvas = document.createElement('canvas'); canvas.width = parcel.width; canvas.height = parcel.height;
    const pen = canvas.getContext('2d', { willReadFrequently:true }); pen.drawImage(parcel, 0, 0); parcel.close?.();
    const got = open(pen.getImageData(0, 0, canvas.width, canvas.height).data);
    const road = gl.createTexture(); bind(0, road);
    for (const [key, value] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE]]) gl.pixelStorei(key, value);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, high);
    // The same heights on this side, to leave out cars that nobody can see.
    canvas.width = high.width; canvas.height = high.height; pen.drawImage(high, 0, 0); high.close?.();
    const tall = new Uint8Array(canvas.width*canvas.height), all = pen.getImageData(0, 0, canvas.width, canvas.height).data, wide = canvas.width, deep = canvas.height; for (let i = 0; i < tall.length; i++) tall[i] = all[i*4];
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
    const attribute = (i, size, kind, normal, stride, from, each=0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, kind, normal, stride, from); gl.vertexAttribDivisor(i, each); };
    const models = got.models.map(({ data:corners, list }) => {
      const array = gl.createVertexArray(), a = gl.createBuffer(), b = gl.createBuffer(), many = gl.createBuffer(), room = new Float32Array(12*400);
      gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, a); gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
      attribute(0, 3, gl.SHORT, false, 12, 0); attribute(1, 2, gl.BYTE, true, 12, 6); attribute(2, 3, gl.UNSIGNED_BYTE, true, 12, 8); attribute(3, 1, gl.UNSIGNED_BYTE, false, 12, 11);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, list, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, many); gl.bufferData(gl.ARRAY_BUFFER, room.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) attribute(4+i, 4, gl.FLOAT, false, 48, i*16, 1);
      gl.bindVertexArray(null); return { array, buffers:[a, b, many], many, room, count:0, size:list.length };
    });
    const array = gl.createVertexArray(), quad = gl.createBuffer(), many = gl.createBuffer(); gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); attribute(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, many); gl.bufferData(gl.ARRAY_BUFFER, spots.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) attribute(4+i, 4, gl.FLOAT, false, 48, i*16, 1);
    gl.bindVertexArray(null);
    const traffic = createTraffic(got);
    for (let i = 0; i < 1200; i++) traffic.step(.1);      // the town has been busy long before somebody looks
    data = { got, models, road, traffic, tall, wide, deep, flat:{ array, quad, many, count:0 }, ball:target(4, 1, { kind:gl.R11F_G11F_B10F }) };
    wake();
  })().catch(error => { if (wanted === mine) wanted = null; console.warn('globe life: '+error.message); });
  return mine;
}
function step(dt, still) {
  if (!data || still) return; clock = (clock+Math.min(dt, .25))%3600;
  for (let rest = Math.min(dt, .1); rest > 1e-4; rest -= .05) data.traffic.step(Math.min(rest, .05));
}
// Everybody is written down: the cars, then the flat pieces in the order they are laid (shadows, light on the street), then what shines.
// Whether a car at this place can be seen: in the window, and nothing of the town before its middle, its front or its back.
function seen(x, y, z, fx, fz, half, frame) {
  const { turn:k, eye, picture:[u0, v1, across, down] } = TOWN, { tall, wide, deep, got } = data;
  for (const along of [0, half, -half]) {
    const a = x+fx*along-eye[0], b = y+1.1-eye[1], c = z+fz*along-eye[2], far = a*k[6]+b*k[7]+c*k[8], u = (a*k[0]+b*k[1]+c*k[2])/far, v = (a*k[3]+b*k[4]+c*k[5])/far;
    if (far < 1 || Math.abs(u-frame[0]) > frame[2]*frame[3]/2+.005 || v > frame[1]+.005 || v < frame[1]-frame[2]-.005) continue;
    const i = Math.floor((u-u0)/across*wide), j = Math.floor((v1-v)/down*deep); if (i >= 0 && j >= 0 && i < wide && j < deep && got.low+tall[j*wide+i]*got.step <= y+1.4) return true;
  }
  return false;
}
function gather(night, still, frame) {
  const { traffic, models, got, flat } = data, at = new Float64Array(8), [ex, , ez] = TOWN.eye; let n = 0;
  for (const model of models) model.count = 0;
  // Whether a car can be seen is asked again only every eighth picture, and whenever the window changes.
  const view = frame.join(), again = view !== seenIn; seenIn = view; turnOf = (turnOf+1)%8; let number = 0;
  const spot = (x, y, z, turn, w, l, kind, strong, r, g, b) => { if (n < MOST) spots.set([x, y, z, turn, w, l, kind, strong, r, g, b, 0], n++*12); };
  const cars = [];
  for (const lane of traffic.lanes) for (const car of lane.cars) {
    if (car.s < 0 || car.s > lane.to) continue; traffic.place(lane, car, at); const [x, y, z, fx, fz, rise, there] = at; if (there < .02) continue;
    if (again || car.seen === undefined || (number++&7) === turnOf) car.seen = seen(x, y, z, fx, fz, car.long/2, frame); if (!car.seen) continue;
    const turn = Math.atan2(-fx, -fz), away = Math.hypot(x-ex, z-ez), which = car.kind+(away > 230 ? 4 : 0), model = models[which];
    if (model.count < 400) model.room.set([x, y, z, turn, rise, car.brake, there, 0, ...car.paint, 0], model.count++*12);
    cars.push([x, y, z, turn, fx, fz, car.long, there, car.brake]);
  }
  for (const [x, y, z, turn, , , long, there] of cars) spot(x, y+.03, z, turn, long > 7 ? 1.6 : 1.25, long/2+.35, 0, .62*there, 0, 0, 0);
  if (night > .03) {
    for (const [x, y, z, turn, fx, fz, long, there, brake] of cars) {
      const half = long/2; spot(x+fx*(half+8), y+.05, z+fz*(half+8), turn, 3.4, 8.5, 1, night*there, .11, .10, .082);
      spot(x-fx*(half+.8), y+.05, z-fz*(half+.8), turn, 1.8, 1.8, 2, night*there*(.35+.65*brake), .10, .006, .003);
    }
    for (const [x, y, z, , fx, fz, long, there, brake] of cars) {
      const half = long/2+.05, away = [ex-x, ez-z], front = (away[0]*fx+away[1]*fz)/Math.hypot(...away);      // lamps are seen from their own side
      if (front > -.2) spot(x+fx*half, y+.72, z+fz*half, 0, .35, 2.2, 3, night*there*clamp(front+.35), 4.2, 3.8, 3.0);
      if (front < .2) spot(x-fx*half, y+.85, z-fz*half, 0, .30, 1.8, 3, night*there*clamp(.35-front)*(.6+.8*brake), 2.2, .08, .04);
    }
  }
  // The warning lamps of the towers: all together, a soft swell of red every three seconds.
  const swell = still ? .6 : .10+.90*Math.pow(Math.max(0, Math.sin(clock*2*Math.PI/3)), 2), strong = swell*(.25+.75*night);
  for (const [x, y, z] of got.towers) { spot(x, y, z, 0, .9, 2.6, 4, strong, 5.5, .16, .08); spot(x, y, z, 0, 3.0, 7, 4, strong*.14*night, 4, .10, .05); }
  for (const model of models) if (model.count) { gl.bindBuffer(gl.ARRAY_BUFFER, model.many); gl.bufferSubData(gl.ARRAY_BUFFER, 0, model.room, 0, model.count*12); }
  gl.bindBuffer(gl.ARRAY_BUFFER, flat.many); gl.bufferSubData(gl.ARRAY_BUFFER, 0, spots, 0, n*12); flat.count = n;
}
function draw(scene, view) {
  if (!data) { load(); return; }
  const { road, models, flat, ball, got } = data, shaders = make(), { frame, time, night } = view, { width, height } = scene;
  const rows = Math.max(2, Math.min(height, Math.ceil((got.top-(frame[1]-frame[2]))/frame[2]*height))), key = width+'x'+rows;
  if (key !== sized) { layer?.many.free(); layer?.one.free(); sized = key; layer = { many:target(width, rows, { depth:true, samples:2 }), one:target(width, rows) }; }
  gather(night, view.still, frame);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  const [now, last, art] = view.art; shaders.ball.use(); samplers(shaders.ball, [['uCover', 0, now], ['uLast', 1, last]]); put(shaders.ball, { uArt:art, uTurned:view.turned }); fullScreen(ball);
  const eye = shader => { gl.uniformMatrix3fv(shader.at('uTurn'), false, TOWN.turn); put(shader, { uEye:TOWN.eye, uFrame:frame, uPicture:TOWN.picture, uWindow:[width, height], uRows:rows, uLowest:got.low, uStep:got.step, uHaze:view.haze, uAir:time.air }); };
  gl.bindFramebuffer(gl.FRAMEBUFFER, layer.many.framebuffer); gl.viewport(0, 0, width, rows); gl.depthMask(true); gl.clearDepth(1); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  // The cars.
  shaders.car.use(); eye(shaders.car); samplers(shaders.car, [['uStage', 2, view.stage, gl.TEXTURE_2D_ARRAY], ['uBall4', 3, ball.texture], ['uRoad', 4, road]]);
  put(shaders.car, { uS0:view.light.slice(0, 4), uS1:view.light.slice(4, 8), uSky:time.sky, uSun:time.sun, uGive:[time.shine*view.power, time.lamps*.55, time.wash], uBlur:view.blur, uNight:night, uSunAt:view.sunAt, uAbove:time.above, uLow:time.low });
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  for (const model of models) if (model.count) { gl.bindVertexArray(model.array); gl.drawElementsInstanced(gl.TRIANGLES, model.size, gl.UNSIGNED_SHORT, 0, model.count); }
  // Shadows, light on the street and the lamps: behind nobody's back, and they hide nothing.
  gl.depthMask(false); shaders.spot.use(); eye(shaders.spot); samplers(shaders.spot, [['uRoad', 4, road]]); gl.bindVertexArray(flat.array); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, flat.count); gl.bindVertexArray(null);
  gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, layer.many.framebuffer); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, layer.one.framebuffer); gl.blitFramebuffer(0, 0, width, rows, 0, 0, width, rows, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  // Onto the town.
  shaders.laid.use(); samplers(shaders.laid, [['uImage', 0, layer.one.texture]]); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, width, rows); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); fullScreen(scene); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
}
function free() {
  wanted = null; layer?.many.free(); layer?.one.free(); layer = null; sized = '';
  if (data) { for (const model of data.models) { gl.deleteVertexArray(model.array); model.buffers.forEach(one => gl.deleteBuffer(one)); } gl.deleteVertexArray(data.flat.array); gl.deleteBuffer(data.flat.quad); gl.deleteBuffer(data.flat.many); gl.deleteTexture(data.road); data.ball.free(); data = null; }
}
return { load, step, draw, free, ready:() => Boolean(data), traffic:() => data?.traffic, drawn:() => data ? data.models.reduce((sum, one) => [sum[0]+one.count, sum[1]+one.count*one.size/3], [0, 0]) : [0, 0] };
};
})();
