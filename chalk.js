'use strict';
// The words before a stage: nothing but lines of chalk, in the colours of the album cover.
//
// While a word is sung it is drawn again and again, every time in another way: ribs, folds, echoes, strokes that stream
// off to the side. Each word has three chalks of its own, taken from the cover and made calm. Between the lines the stage
// is always to be seen, and once a word has been sung only its outline is left. The lowest row drips: beads run down from
// the feet of its letters, swell, let go and fall into the crowd, and all of that is drawn along with the letters.
//
// gallery-lyrics.js says which word stands where, when it is sung and in which way it is drawn. Lengths are in heights of
// a capital, y goes up from the foot of the letters.
window.createChalk = (gl, { program, NOISE }) => {
const MOST = 8;                    // drips of one letter
const chalk = program(`
uniform mat4 uView, uPlace; uniform vec4 uQuad; uniform float uFall; out vec2 vP;
void main() {
  vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1); vP=vec2(uQuad.x+k.x*uQuad.z,mix(uQuad.y-uFall,uQuad.y+uQuad.w,k.y));
  // As if it stood a few steps nearer, so that only those far in front of it hide its foot.
  gl_Position=uView*uPlace*vec4(vP,0.,1.); gl_Position.z=gl_Position.w*(1.0003334-2.0003334/(gl_Position.w-.90));
}`, NOISE+`
in vec2 vP; uniform sampler2D uField; uniform vec4 uQuad, uPaint, uMore, uRim, uDrip[MOST], uBead[MOST]; uniform vec2 uRest, uBack; uniform int uCount;
uniform vec3 uInk, uLine, uThird; uniform float uSeed, uItem, uShift, uFall, uWipe, uStrength, uBold, uGlow, uFine; out vec4 color;   // fine: how much coarser a small letter is drawn
// How far a point is from the letter, and from the letter with everything that runs from it.
float field(vec2 p) { vec2 q=clamp(p,uQuad.xy+.01,uQuad.xy+uQuad.zw-.01); return texture(uField,vec2((q.x-uQuad.x)/uQuad.z,1.-(q.y-uQuad.y)/uQuad.w)).r+length(p-q); }
float join(float a, float b, float k) { float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float shape(vec2 p) {
  float d=field(p); if (uCount==0||p.y>.36) return d;
  for (int i=0;i<uCount;i++) {
    // A thread that starts broad, a round head, a bead on its way down, and the drop that has let go.
    vec4 r=uDrip[i], b=uBead[i]; if (abs(p.x-r.x)>.30) continue;
    float end=r.y-r.w, y=clamp(p.y,end,r.y+.02), wide=r.z*mix(.60,1.20,smoothstep(r.y-r.z*3.4,r.y+.01,y)); d=join(d,length(p-vec2(r.x,y))-wide,.085);
    d=join(d,length((p-vec2(r.x,end))*vec2(1.,p.y>end?.72:1.))-r.z,.030);
    if (b.y>0.) d=join(d,length((p-vec2(r.x,r.y-b.x))*vec2(1.,.74))-b.y,.045);
    if (b.w>0.) { vec2 o=p-vec2(r.x,end-b.z); if (o.y>0.) o.y*=.50; d=join(d,length(o)-b.w,.028); }
  }
  return d;
}
vec2 shake(vec2 p, float seed, float size) { return ((pair(p*5.+seed)-.5)+(pair(p*16.+seed)-.5)*.30)*size; }
vec4 over(vec4 under, vec3 c, float a) { a=clamp(a,0.,1.); return vec4(c*a,a)+under*(1.-a); }
vec3 stick(float n) { return n<.44?uInk:n<.74?uLine:uThird; }
void main() {
  float px=fwidth(vP.y)*.9+1e-5, close=shape(vP), deep=length(uBack); if (close>(uMore.y>0.?.60:.30)+deep) discard;
  vec2 q=vP+vec2(uShift,0.);
  // Wiped away from the top, limb by limb.
  if (uWipe>0.&&1.12-max(vP.y,0.)*.86+(soft(vec2(q.x*2.1,q.y*4.)+uItem)-.5)*.62-hash(vec2(floor(q.x*1.4),5.))*.18<uWipe) discard;
  vec2 p=vP+shake(q,uSeed,.030); float d=shape(p), room=min(vP.x-uQuad.x,min(uQuad.x+uQuad.z-vP.x,uQuad.y+uQuad.w-vP.y)), quiet=smoothstep(0.,.10,room);
  // The tooth of the ground: chalk only stays on what sticks out of it.
  float half_=mix(1.,uFine,.55), tooth=mix(.56,1.,smoothstep(.26,.52,soft(q*58./uFine+uSeed*.37))), inside=1.-smoothstep(-px,px,d+.006+(soft(q*8.+uSeed)-.5)*.016);
  // Right behind the lines it is a little darker, or paler on a white stage, so that they can be read before anything.
  vec4 c=vec4(uRim.rgb,1.)*(uRim.a*exp(-abs(d)*mix(16.,7.,uGlow*step(d,0.)))*smoothstep(.29,.12,close));
  // The sides: everything between the letter and its back, hatched.
  if (deep>.004&&d>-.02) {
    vec2 way=uBack/deep; float swept=1e3, t=0.; for (int i=0;i<10&&t<deep;i++) { float a=field(p-way*t); swept=min(swept,a); if (a<.002) break; t+=max(a,.010); } t=min(t,deep); swept=min(swept,field(p-uBack));
    float side=smoothstep(px,-px,swept)*smoothstep(-px,px,d-.004), rows=19./uFine, row=dot(p,vec2(-way.y,way.x))*rows+(soft(q*3.+uSeed)-.5)*.6, line=(1.-smoothstep(.13,.13+px*rows,abs(fract(row)-.5)))*step(t/deep,.42+.75*hash(vec2(floor(row),uSeed)));
    c=over(c,uLine,side*line*tooth*.62*uStrength);
    c=over(c,uLine,(1.-smoothstep(.0062,.0062+px*1.4,abs(swept)))*smoothstep(-px,px*2.,d)*tooth*.80*uStrength*step(.20,soft(q*3.1+uSeed+3.)));
  }
  // Strokes of the flat chalk across the letter, all in one direction per drawing.
  if (uPaint.x>0.&&inside>0.) {
    float lit=1.; if (uMore.x>0.) { vec2 e=vec2(.03,0.), s=vec2(shape(p+e)-shape(p-e),shape(p+e.yx)-shape(p-e.yx)); lit=mix(1.,smoothstep(.05,.45,dot(s/max(length(s),1e-4),vec2(-.55,.83))+(soft(q*4.+uSeed)-.5)*.9)*smoothstep(-.17,-.07,d),uMore.x); }
    float lean=mix(.20,1.15,hash(vec2(uSeed,3.))), down=dot(q,vec2(cos(lean),sin(lean))), many=14./half_, k=dot(q,vec2(-sin(lean),cos(lean)))*many+(soft(vec2(down*1.4,uSeed))-.5)*1.4, id=floor(k), dry=soft(vec2(down*4.5+hash(vec2(id,uSeed))*40.,id*3.7));
    float stroke=1.-smoothstep(-px*many,px*many,abs(fract(k)-.5)-(.06+.30*uPaint.x)+(dry-.5)*.30); c=over(c,stick(hash(vec2(id,uItem))*.9),stroke*smoothstep(.12,.26,dry)*inside*lit*tooth*.88*uStrength);
  }
  // Folds that follow the letter like cloth.
  if (uMore.z>0.&&inside>0.) { float many=8.5/half_, k=(q.x*.55+q.y+soft(q*2.6+uSeed)*.34)*many, fold=abs(fract(k)-.5); c=over(c,stick(hash(vec2(floor(k),uItem+4.))),(1.-smoothstep(.15,.15+px*many,fold))*inside*uMore.z*tooth*step(.24,soft(q*vec2(3.,9.)+uSeed))*uStrength); }
  // Contour lines inside, like ribs, with gaps where the chalk left the ground.
  if (uPaint.z>0.&&d<=-.020) { float apart=.052*uFine, level=d/apart+soft(q*3.2+uSeed)*1.4, rib=(1.-smoothstep(0.,px*1.3,abs(fract(level)-.5)*apart-.0085*half_))*step(.25,soft(q*6.5+uSeed*2.)); c=over(c,mod(floor(level),2.)<.5?uLine:uThird,rib*uPaint.z*tooth*uStrength); }
  // What has run out of the letter is thick with colour.
  if (uCount>0) { float ran=(1.-smoothstep(-px,px,d+.012))*smoothstep(-.004,.016,field(p)); c=over(c,uThird,ran*tooth*.80*uStrength); }
  // Loose strokes along the outline, drawn two or three times over, each with another chalk.
  for (int i=0;i<3;i++) {
    float k=float(i), side=k==0.?0.:k==1.?.030:-.026; if (i==2&&uPaint.z<.5||abs(close-side)>.066+px*1.4) continue;
    float away=abs(shape(vP+shake(q,uSeed+11.+k*23.,.042))-side), wide=uBold*(k==0.?1.:.50)*(.62+.80*soft(q*6.+uSeed+k*5.));
    c=over(c,k==0.?uInk:k==1.?uLine:uThird,(1.-smoothstep(wide,wide+px*1.4,away))*smoothstep(uRest.y-.06,uRest.y+.04,soft(q*2.9+uSeed*1.3+k*9.))*uPaint.w*tooth*(k==0.?1.:.80)*uStrength);
  }
  // The outline once more, and again, beside itself.
  for (float k=1.;k<=uMore.w*2.;k++) { float away=abs(shape(vP-vec2(.064,.032)*k+shake(q,uSeed+71.*k,.050))); c=over(c,k<1.5?uThird:uLine,(1.-smoothstep(.0078,.0078+px*1.4,away))*step(.30,soft(q*3.+uSeed+4.*k))*tooth*(1.-inside*.5)*(1.15-.35*k)*quiet*uStrength); }
  // Dashes stream off to the right and break up.
  if (uMore.y>0.) {
    float row=floor(q.y/.046), r=hash(vec2(row,uSeed)), r2=hash(vec2(row+7.,uSeed)), reach=0.;
    for (int i=1;i<=11;i++) { float s=float(i)*.046; if (field(vec2(vP.x-s,(row+.5)*.046))<-.012) reach=max(reach,1.-s/(.10+.44*r*r)); }
    float dash=smoothstep(0.,.05,reach)*step(.02,d)*step(.42,r2), beat=fract((vP.x*(1.2+r)+r2*5.)*3.1), gap=mix(1.,smoothstep(.02,.06,beat)*(1.-smoothstep(.56,.62,beat)),smoothstep(.85,.35,reach));
    c=over(c,stick(r2*1.7-.72),dash*gap*(1.-smoothstep(.20,.30,abs(fract(q.y/.046)-.5)/(.45+.55*reach)))*uMore.y*tooth*quiet*uStrength);
  }
  if (uRest.x>0.) { vec2 g=q/.15, id=floor(g), f=fract(g)-.5; float r=hash(id+uSeed); vec2 dir=vec2(cos(r*40.),sin(r*40.)); f-=(vec2(hash(id+3.1),hash(id+8.7))-.5)*.5; c=over(c,stick(fract(r*37.)),(1.-smoothstep(.07,.10,length(vec2(dot(f,dir)*.45,dot(f,vec2(-dir.y,dir.x))*1.6))))*step(.72,r)*step(.03,d)*step(d,.24)*uRest.x*quiet*uStrength); }
  // Dust of the chalk around it.
  float dust=exp(-max(d,0.)*9.)*uPaint.y*(1.-inside)*(.45+.35*soft(q*3.+uSeed))*smoothstep(.30,.10,close)*quiet*uGlow;
  color=over(c,uInk,dust*.34*(1.-c.a));
}`.replaceAll('MOST', MOST));

// ---- Where paint can run from ------------------------------------------------------
// The feet of a letter. Walking along an outline with the solid on the left, its undersides are the parts that go to the
// right; only those count that stand on the line.
function feet(shape) {
  if (shape.feet) return shape.feet;
  const { loops, box } = shape, step = .02, open = [];
  for (let x = box[0]+step/2; x < box[1]; x += step) {
    let y = Infinity;
    for (const loop of loops) loop.forEach((a, i) => { const b = loop[(i+1)%loop.length]; if ((a[0] > x) !== (b[0] > x)) y = Math.min(y, a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])); });
    if (y > Math.max(box[2], -.05)+.13) continue;
    const part = open.at(-1);
    if (part && part.x1 > x-step*1.5) { part.x1 = x; part.ys.push(y); } else open.push({ x0:x, x1:x, ys:[y] });
  }
  return shape.feet = open.filter(part => part.x1-part.x0 > .07);
}
// What runs from one letter of a word; `next` are its own dice.
function runs(shape, next) {
  const list = [];
  for (const { x0, x1, ys } of feet(shape)) {
    const wide = x1-x0, count = Math.max(1, Math.min(4, Math.round(wide/.20+next()*.8-.35)));
    for (let k = 0; k < count && list.length < MOST; k++) {
      const thick = Math.min(wide/2.5, .034+.030*next()**1.5), x = x0+thick+(wide-thick*2)*(k+.18+.64*next())/count, y = ys[Math.max(0, Math.min(ys.length-1, Math.round((x-x0)/.02)))];
      list.push({ x, y:y+.012, thick, long:next() < .45 ? .48+.50*next() : .16+.28*next(), delay:90+620*next()**1.4, pace:260+300*next(), every:1150+1250*next(), late:next() });
    }
  }
  return list;
}
const clamp01 = t => t < 0 ? 0 : t > 1 ? 1 : t;
// One drip at `t` milliseconds. A bead runs down the thread, the head swells and stretches and lets go of a drop, the
// thread springs back, and the next bead is on its way. `jerk`: how hard the beat hits right now.
function flow(run, t, jerk, out) {
  const since = t-run.pace*1.3-run.late*run.every*.55, turn = since > 0 ? since/run.every%1 : 0, u = clamp01(turn/.46), swell = clamp01((turn-.40)/.20), free = Math.max(0, turn-.60)*run.every/1000;
  const spring = free > 0 ? Math.exp(-5.5*free)*Math.cos(17*free) : swell*swell*(3-2*swell);
  const long = run.long*(1-Math.exp(-t/run.pace))*(1+.10*jerk)+.075*spring, head = run.thick*Math.min(1, .45+t/420)*(1+.26*(free > 0 ? -.8*Math.exp(-5*free) : swell));
  const down = 5.2*free*free, left = clamp01((1.05-down)/.30);
  out.drip = [run.x, run.y, head, long];
  out.bead = [long*u*u*(1.5-.5*u), since > 0 && u < 1 ? run.thick*.98*Math.min(1, u*7) : 0, down, free > 0 ? run.thick*.92*left : 0];
  return long+(free > 0 ? down : 0)+run.thick*2.4;
}

// ---- The colours --------------------------------------------------------------------
// Sticks of chalk in the colours of the cover: calm, never as pure as a lamp, light enough for a dark stage or dark
// enough for a white one. Worked out in the steps the eye sees. Two that are nearly the same are parted by their light.
function calm(colour, { pure, least, most, top }) {
  const seen = colour.map(c => Math.max(0, Math.min(1, c))**.4545), high = Math.max(...seen, .02), low = Math.min(...seen), keep = Math.min(1, pure*high/Math.max(1e-3, high-low));
  const soft = seen.map(c => high-(high-c)*keep), light = .299*soft[0]+.587*soft[1]+.114*soft[2], scale = Math.min(Math.max(least, Math.min(most, light))/light, top/high);
  return soft.map(c => c*scale);
}
function sticks(colours, how) {
  const list = [0, 1, 2, 3].map(i => calm(colours.slice(i*3, i*3+3), how)), apart = (a, b) => Math.hypot(...a.map((c, k) => c-b[k]));
  return list.map((ink, i) => {
    const others = [list[(i+1)%4], list[(i+2)%4]].map((c, k) => apart(c, ink) < .14 ? c.map(v => v*(k ? 1.16 : .74)) : c);
    return [ink, ...others].map(c => c.map(v => Math.min(1, v)**2.2));
  });
}

const drip = new Float32Array(MOST*4), bead = new Float32Array(MOST*4), noArray = gl.createVertexArray(), now = {};
// Before the words of a picture: how it is seen, and what lies right behind the lines.
function begin(view, rim) {
  chalk.use();
  gl.uniformMatrix4fv(chalk.at('uView'), false, view.matrix);
  gl.uniform1i(chalk.at('uField'), 0);
  gl.uniform4fv(chalk.at('uRim'), rim);
  // Somebody may stand before them. The drawing itself hides nobody.
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(false);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  // Chalk is matt: it leaves a mark in the picture's alpha, and what is marked does not glow (gallery.js).
  gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
  gl.bindVertexArray(noArray);
  gl.activeTexture(gl.TEXTURE0);
}
// One word: its three chalks and the way it is drawn right now. `lively` is 1 while it is sung and 0 afterwards.
function word({ sticks:[ink, line, third], looks, seed, item, wiped, lively }) {
  gl.uniform3fv(chalk.at('uInk'), ink);
  gl.uniform3fv(chalk.at('uLine'), line);
  gl.uniform3fv(chalk.at('uThird'), third);
  gl.uniform4fv(chalk.at('uPaint'), looks[0]);
  gl.uniform4fv(chalk.at('uMore'), looks[1]);
  gl.uniform2fv(chalk.at('uRest'), looks[2]);
  gl.uniform1f(chalk.at('uStrength'), looks[3]);
  gl.uniform1f(chalk.at('uSeed'), seed);
  gl.uniform1f(chalk.at('uItem'), item);
  gl.uniform1f(chalk.at('uWipe'), wiped);
  gl.uniform1f(chalk.at('uGlow'), lively);
  bold = .0105+.0035*lively;
}
let bold = .0105;
// One letter. `age` in milliseconds since it was drawn, `pixels` the height of a capital on the screen. People who asked for less movement see the paint hang still.
function letter({ texture, quad, place, shift, back, list, age, jerk, still, pixels }) {
  let fall = 0, count = 0;
  for (const run of list) {
    const t = still ? run.pace*1.25 : age-run.delay;
    if (t <= 0) continue;
    fall = Math.max(fall, flow(run, t, jerk, now)-(run.y-quad[1])+.06);
    drip.set(now.drip, count*4);
    bead.set(now.bead, count++*4);
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.uniformMatrix4fv(chalk.at('uPlace'), false, place);
  gl.uniform4fv(chalk.at('uQuad'), quad);
  gl.uniform1f(chalk.at('uFall'), Math.max(0, fall));
  gl.uniform1f(chalk.at('uShift'), shift);
  gl.uniform2fv(chalk.at('uBack'), back);
  gl.uniform1i(chalk.at('uCount'), count);
  const fine = Math.max(1, Math.min(2.4, 165/pixels));
  gl.uniform1f(chalk.at('uFine'), fine);
  gl.uniform1f(chalk.at('uBold'), bold*(.45+.55*fine));
  if (count) { gl.uniform4fv(chalk.at('uDrip[0]'), drip); gl.uniform4fv(chalk.at('uBead[0]'), bead); }
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function end() {
  gl.disable(gl.BLEND);
  gl.depthMask(true);
  gl.bindVertexArray(null);
}
return { begin, word, letter, end, runs, sticks };
};
