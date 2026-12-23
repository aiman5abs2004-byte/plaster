'use strict';
// The plaster workshop. Traces light through carved plaster (signed distance fields) and
// hands back finished pictures or the layers the player needs. Used while building only.
const canvas = document.createElement('canvas');
const gl = canvas.getContext('webgl2', { powerPreference:'high-performance', antialias:false });
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;\n';
function program(fragment, vertex='void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }') {
  const result = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type); gl.shaderSource(shader, HEAD+source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader)+'\n'+source.split('\n').map((l, i) => (i+4)+' '+l).slice(0, 400).join('\n').slice(0, 200));
    gl.attachShader(result, shader);
  }
  gl.linkProgram(result);
  if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(result));
  const places = {};
  return { use(){ gl.useProgram(result); }, at:name => places[name] ??= gl.getUniformLocation(result, name) };
}
const HASH = `
uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
uint seed3(ivec3 c, uint k){ return pcg(uint(c.x)+pcg(uint(c.y)+pcg(uint(c.z)+k*7919u))); }
float unit(inout uint s){ s=pcg(s); return float(s)*(1./4294967296.); }
`;
// A tile of rock: rounded lumps in two sizes, tilted fracture faces, soft noise.
const N = 160;
let volume;
function makeVolume() {
  const p = program(HASH+`
uniform float uZ; out vec4 color;
ivec3 wrap(ivec3 c, int n){ return ivec3((c.x%n+n)%n,(c.y%n+n)%n,(c.z%n+n)%n); }
float lumps(vec3 p, int n, uint k){ vec3 g=p*float(n); ivec3 i=ivec3(floor(g)); vec3 f=fract(g); float best=0.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ ivec3 d=ivec3(x,y,z); uint s=seed3(wrap(i+d,n),k); vec3 o=vec3(unit(s),unit(s),unit(s)); float r=.42+.55*unit(s); vec3 q=vec3(d)+o-f; best=max(best,sqrt(max(0.,r*r-dot(q,q)))); }
  return best; }
float facets(vec3 p, int n, uint k){ vec3 g=p*float(n); ivec3 i=ivec3(floor(g)); vec3 f=fract(g); float best=9., value=0.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ ivec3 d=ivec3(x,y,z); uint s=seed3(wrap(i+d,n),k); vec3 o=vec3(unit(s),unit(s),unit(s)); vec3 q=f-vec3(d)-o; float e=dot(q,q); if(e<best){ best=e; vec3 dir=normalize(vec3(unit(s),unit(s),unit(s))-.5); value=.5+dot(q,dir)*.75+(unit(s)-.5)*.55; } }
  return value; }
float soft(vec3 p, int n, uint k){ vec3 g=p*float(n); ivec3 i=ivec3(floor(g)); vec3 f=fract(g); vec3 u=f*f*f*(f*(f*6.-15.)+10.); float v=0.;
  for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){ ivec3 d=ivec3(x,y,z); uint s=seed3(wrap(i+d,n),k); vec3 dir=vec3(unit(s),unit(s),unit(s))*2.-1.; vec3 w=mix(1.-u,u,vec3(d)); v+=w.x*w.y*w.z*dot(dir,f-vec3(d)); }
  return v; }
void main(){ vec3 p=vec3(gl_FragCoord.xy/${N}.,uZ);
  float a=soft(p,4,11u)+.5*soft(p,8,12u)+.25*soft(p,16,13u)+.125*soft(p,32,14u);
  color=vec4(lumps(p,6,1u),lumps(p,13,2u),facets(p,6,3u),a); }`);
  volume = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, volume);
  gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA16F, N, N, N);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, N, N); p.use();
  for (let z = 0; z < N; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, volume, 0, z); gl.uniform1f(p.at('uZ'), (z+.5)/N); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.deleteFramebuffer(f);
}
function floatTarget(width, height, count=1, format=gl.RGBA32F) {
  const framebuffer = gl.createFramebuffer(), textures = [];
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  for (let i = 0; i < count; i++) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0+i, gl.TEXTURE_2D, t, 0); textures.push(t);
  }
  gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0+i));
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  return { framebuffer, textures, width, height, free(){ gl.deleteFramebuffer(framebuffer); textures.forEach(t => gl.deleteTexture(t)); } };
}
// The rock itself, in metres. `coarse` skips the finest detail for shadow and bounce rays.
const ROCK = `
uniform sampler3D uRock;
const mat3 TILT=mat3(.80,.36,-.48, -.60,.48,-.64, 0.,.80,.60);
vec4 rock(vec3 p){ return textureLod(uRock,p,0.); }
`;
// Every scene supplies: map(p, fine), surface(p, n) = (albedo, wear, spare), camera, lampRay, sky.
// Two programs: `skin` finds what each pixel sees, `lamp` lights it. The first is slow and
// runs once per sub-pixel, the second runs many times on its result.
const MARCH = `
vec3 slope(vec3 p, float e, bool fine){ vec2 k=vec2(1.,-1.); return normalize(k.xyy*map(p+k.xyy*e,fine)+k.yyx*map(p+k.yyx*e,fine)+k.yxy*map(p+k.yxy*e,fine)+k.xxx*map(p+k.xxx*e,fine)); }
float march(vec3 o, vec3 d, float near, float far, int steps, bool fine, float grow, float stride){
  float t=near, before=near;
  for(int i=0;i<steps;i++){
    float h=map(o+d*t,fine), e=uEps*(1.+t*grow);
    if(h<e){ if(h<0.&&i>0){ float a=before,b=t; for(int k=0;k<9;k++){ float m=(a+b)*.5; if(map(o+d*m,fine)<e*.5) b=m; else a=m; } t=a; } return t; }
    before=t; t+=max(h*stride,e*.7); if(t>far) return -1.; }
  return t>far?-1.:t;
}
`;

// The shards are exact convex solids, not distance fields: long beams of selenite with a
// flattened, bevelled section and ends that broke off at a slant. Short fat ones are the
// grey chunks between them. They lie in groups; a group is skipped when the ray misses it.
const GEMS = `
uniform sampler2D uGems; uniform int uClusters;
const int GEMROW=128;
vec4 gemAt(int i){ return texelFetch(uGems,ivec2(i%GEMROW,i/GEMROW),0); }
// Local frame: across the width, across the thickness, along the beam.
struct Gem { vec3 base; mat3 turn; vec3 size; vec4 cut; int id; };
Gem gem(int i){ int k=i*4+uClusters*2; vec4 a=gemAt(k), b=gemAt(k+1), c=gemAt(k+2); Gem g; g.base=a.xyz; vec3 w=b.xyz, u=normalize(c.xyz-w*dot(c.xyz,w)); g.turn=mat3(u,cross(w,u),w); g.size=vec3(a.w,a.w*c.w,b.w); g.cut=gemAt(k+3); g.id=i; return g; }
float odd(int a, int b){ return fract(sin(float(a)*12.9898+float(b)*78.233)*43758.5453)*2.-1.; }
float gemPlane(int k, Gem g, out vec3 n){
  vec3 h=g.size; int id=g.id;
  if(k<4){ float side=k<2?1.:-1.; bool wide=(k&1)==0; n=normalize(wide?vec3(side,.10*odd(id,k),.012*odd(id,k+20)):vec3(.10*odd(id,k),side,.012*odd(id,k+20))); return wide?h.x:h.y; }
  if(k<8){ int c=k-4; vec2 s=vec2((c&1)==0?1.:-1.,c<2?1.:-1.); float turn=.62+.30*odd(id,k); vec2 m=vec2(cos(turn),sin(turn))*s; n=vec3(m,0.); return (abs(m.x)*h.x+abs(m.y)*h.y)-min(h.x,h.y)*g.cut.x*(.75+.45*odd(id,k+9)); }
  if(k<10){ float end=k==8?1.:-1., tilt=k==8?g.cut.y:g.cut.z; float a=6.2831853*abs(odd(id,k+3)); n=normalize(vec3(cos(a)*tilt,sin(a)*tilt,end)); return k==8?n.z*h.z:0.; }
  // A corner knocked off each end.
  float end=k==10?1.:-1., a=6.2831853*abs(odd(id,k+31)); n=normalize(vec3(cos(a),sin(a),end*(.55+.35*odd(id,k+5)))); vec3 at=vec3(cos(a)*h.x*(.25+.35*odd(id,k+7)),sin(a)*h.y*(.25+.35*odd(id,k+8)),k==10?h.z:0.); return dot(n,at)+g.cut.w*h.x;
}
bool gemHit(Gem g, vec3 o, vec3 d, out float enter, out float leave, out vec3 nIn, out vec3 nOut){
  vec3 q=(o-g.base)*g.turn, r=d*g.turn; enter=-1e9; leave=1e9;
  for(int k=0;k<12;k++){ vec3 n; float h=gemPlane(k,g,n); float e=h-dot(n,q), f=dot(n,r); if(abs(f)<1e-7){ if(e<0.) return false; continue; } float t=e/f; if(f<0.){ if(t>enter){ enter=t; nIn=n; } } else if(t<leave){ leave=t; nOut=n; } if(enter>leave) return false; }
  nIn=g.turn*nIn; nOut=g.turn*nOut; return leave>0.;
}
// Nearest shard along a ray, or -1.
int gemMarch(vec3 o, vec3 d, inout float far, out vec3 normal){
  int found=-1;
  for(int c=0;c<uClusters;c++){ vec4 ball=gemAt(c*2); vec3 q=ball.xyz-o; float b=dot(q,d), e=dot(q,q)-ball.w*ball.w; if(e>0.&&(b<0.||b*b<e)) continue; vec4 range=gemAt(c*2+1);
    for(int i=int(range.x);i<int(range.y);i++){ Gem g=gem(i); vec3 m=g.base+g.turn[2]*g.size.z*.5-o; float l=dot(m,d), rr=g.size.z*.5+g.size.x*1.5; if(dot(m,m)-l*l>rr*rr) continue; float a,z; vec3 n,k; if(gemHit(g,o,d,a,z,n,k)&&a>1e-4&&a<far){ far=a; normal=n; found=i; } } }
  return found;
}
// Fine lines that run the whole length of a beam, and a few places where it was cleaved.
float lines(vec2 c, float id, float z){ return rock(vec3(c*.21+id,z*.0045+id)).w*.9+rock(vec3(c.yx*.62+id+.4,z*.0030)).w*.62+rock(vec3(c*1.7+id*1.7,z*.0021+.3)).w*.34; }
float fibre(Gem g, vec3 p){ vec3 q=(p-g.base)*g.turn; float id=float(g.id)*.173, z=q.z/g.size.x;
  float band=rock(vec3(id,.3,z*.026+id)).w, cloud=rock(vec3(q.xy/g.size.x*.05+id,z*.031)).w;
  return clamp(1.01+lines(q.xy/g.size.x,id,z)*.19+band*.13+cloud*.22,.78,1.20); }
// The same lines as fine grooves in the surface.
vec3 grooved(Gem g, vec3 p, vec3 n, float deep){ vec3 q=(p-g.base)*g.turn, m=n*g.turn; float id=float(g.id)*.173, z=q.z/g.size.x; vec2 c=q.xy/g.size.x, side=vec2(-m.y,m.x); if(abs(m.z)>.8) return n;
  float e=.02, slant=(lines(c+side*e,id,z)-lines(c-side*e,id,z))/(2.*e); m.xy-=side*slant*deep; return normalize(g.turn*m); }
`;
function gemTexture(clusters) {
  const texels = [], gems = clusters.flatMap(c => c.gems); let at = 0;
  for (const c of clusters) { texels.push(...c.centre, c.radius, at, at+c.gems.length, c.power ?? 1, c.layer ?? 0); at += c.gems.length; }
  for (const g of gems) texels.push(...g.base, g.radius, ...g.axis, g.length, ...g.u, g.flat, ...g.cut);
  const rows = Math.max(1, Math.ceil(texels.length/4/128)), data = new Float32Array(rows*128*4); data.set(texels);
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 128, rows, 0, gl.RGBA, gl.FLOAT, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return { texture:t, clusters:clusters.length };
}
function skinProgram(scene) {
  return program(HASH+ROCK+GEMS+`
uniform vec2 uSize, uJitter; uniform int uOnly; uniform float uStep; uniform vec4 uLamp; uniform vec3 uSky; int only=-1;
layout(location=0) out vec4 place; layout(location=1) out vec4 look;
`+scene+MARCH+`
void main(){
  vec2 pixel=gl_FragCoord.xy+uJitter; vec3 o,d; vec2 range; only=uOnly; camera(vec2(pixel.x,uSize.y-pixel.y)/uSize.y,o,d,range);
  float t=march(o,d,range.x,range.y,420,true,.0,uStep), far=t>0.?t:range.y; vec3 n; int g=gemMarch(o,d,far,n);
  if(g>=0&&(uOnly<0||gemLayer(o+d*far)==uOnly)){ place=vec4(o+d*far,fibre(gem(g),o+d*far)); look=vec4(n,2.+float(g)); return; }
  if(t<=0.){ place=vec4(0.); look=vec4(0.); return; }
  if(uOnly>0){ only=0; float f=march(o,d,range.x*.3,range.y,300,true,.0,uStep); only=uOnly; if(f>0.&&f<t){ place=vec4(0.); look=vec4(0.); return; } }
  vec3 p=o+d*t; n=slope(p,uEps*1.5,true); place=vec4(p,1.); look=vec4(n,surface(p,n).y);
}`);
}
function lampProgram(scene) {
  return program(HASH+ROCK+GEMS+`
uniform sampler2D uPlace, uLook; uniform uint uPass; uniform vec4 uLamp; uniform vec3 uSky; int only=-1; uniform vec2 uSize; uniform float uMilk;
out vec4 color;
`+scene+MARCH+`
mat3 frame(vec3 n){ float s=n.z>=0.?1.:-1.; float a=-1./(s+n.z), b=n.x*n.y*a; return mat3(1.+s*n.x*n.x*a,s*b,-s*n.x, b,s+n.y*n.y*a,-n.y, n); }
vec3 cosine(vec3 n, inout uint s){ float r=sqrt(unit(s)), a=6.2831853*unit(s); vec3 v=vec3(r*cos(a),r*sin(a),0.); v.z=sqrt(max(0.,1.-r*r)); return frame(n)*v; }
vec3 toLamp(inout uint s){ float r=sqrt(unit(s))*uLamp.w, a=6.2831853*unit(s); vec3 c=normalize(uLamp.xyz); return normalize(c+frame(c)*vec3(r*cos(a),r*sin(a),0.)); }
float open(vec3 p, vec3 l, float far){ if(march(p,l,uEps*2.,far,110,true,.02,.62)>=0.) return 0.; vec3 n; return gemMarch(p,l,far,n)>=0?.45:1.; }
float lamp(vec3 p, vec3 n, inout uint s){ vec3 l=toLamp(s); float facing=dot(n,l); return facing<=0.?0.:uSky.x*facing*open(p,l,lampRay(p,l)); }
// Light from the crystals themselves: one cluster is picked by how much it could give.
float glow(vec3 p, vec3 n, inout uint s){
  if(uClusters==0) return 0.;
  float total=0.; int chosen=0; float weight=0.;
  for(int c=0;c<uClusters;c++){ vec4 b=gemAt(c*2); vec3 l=b.xyz-p; float d2=dot(l,l)+b.w*b.w*.25, w=gemAt(c*2+1).z*b.w*b.w*max(0.,dot(n,l)/sqrt(d2)+.12)/d2; if(w<=0.) continue; total+=w; if(unit(s)*total<w){ chosen=c; weight=w; } }
  if(total<=0.) return 0.;
  vec4 range=gemAt(chosen*2+1); Gem g=gem(int(range.x)+int(unit(s)*(range.y-range.x)*.9999)); vec3 to=g.base+g.turn[2]*g.size.z*(.06+.88*unit(s))+(vec3(unit(s),unit(s),unit(s))-.5)*g.size.x-p; float far=length(to); to/=far;
  return march(p,to,uEps*2.,max(uEps*3.,far-g.size.x*1.1),70,true,.03,.72)>=0.?0.:total;
}
// What lies around a shard in one direction, without the lamp itself.
float around(vec3 o, vec3 d, inout uint s){
  float t=march(o,d,uEps*3.,uFar,80,true,.03,.72); if(t<0.) return sky(o,d);
  vec3 p=o+d*t, n=slope(p,uEps*4.,true); if(dot(n,d)>0.) n=-n; vec3 q=p+n*uEps*5.;
  return surface(p,n).x*(lamp(q,n,s)+sky(q,cosine(n,s))*.55);
}
vec3 anywhere(inout uint s){ float z=unit(s)*2.-1., a=6.2831853*unit(s), r=sqrt(max(0.,1.-z*z)); return vec3(r*cos(a),r*sin(a),z); }
// Selenite is milky: light wanders about inside and comes out somewhere else, so a beam is
// softly lit all through, brighter along its edges, and shows its fibres. Returns the
// light and how much of it went far enough through the stone to take on its colour.
vec2 shard(vec3 p, vec3 n, int id, inout uint s){
  vec3 o,d; vec2 range; vec2 uv=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)/uSize.y; camera(uv,o,d,range); d=normalize(p-o)*(dot(p-o,d)>0.?1.:-1.);
  Gem g=gem(id); vec3 e=p+n*uEps*3., smooth_=n; n=grooved(g,p,n,.045); float facing=max(0.,-dot(n,d)), f=.04+.55*pow(1.-facing,5.), pick=unit(s);
  if(pick<f){ vec3 m=normalize(reflect(d,n)+(anywhere(s))*.22); if(dot(m,n)<0.) m=reflect(d,n); return vec2(around(e,m,s)*1.1+uSky.x*3.*smoothstep(.90,.995,dot(m,normalize(uLamp.xyz)))*open(e,m,lampRay(e,m)),.10); }
  // The frosted skin turns part of the light around at once.
  if(pick<f+.30) return vec2((lamp(e,n,s)+around(e,cosine(n,s),s))*.90,.34);
  float thin=min(g.size.x,g.size.y), fog=uMilk/thin*clamp(1.+rock(vec3(((p-g.base)*g.turn).xy/g.size.x*.33+float(id)*.31,((p-g.base)*g.turn).z/g.size.x*.012)).w*2.6,.25,2.2), len=0.; vec3 dir=refract(d,smooth_,1./1.53), q=p;
  for(int i=0;i<40;i++){
    float a,z; vec3 m,k; if(!gemHit(g,q-dir*1e-4,dir,a,z,m,k)) break; z=max(0.,z-1e-4);
    float free=-log(max(1e-6,unit(s)))/fog;
    if(free<z){ q+=dir*free; len+=free; dir=anywhere(s); continue; }
    q+=dir*z; len+=z; vec3 c=q+k*uEps*3.;
    return vec2((lamp(c,k,s)+around(c,cosine(k,s),s))*exp(-len*.022/thin),1.-exp(-len/(thin*3.2)));
  }
  return vec2(uSky.y*.4,.8);
}
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy); vec4 place=texelFetch(uPlace,at,0); if(place.w<.5){ color=vec4(0.); return; }
  vec4 look=texelFetch(uLook,at,0); vec3 p=place.xyz, n=look.xyz; uint s=pcg(uint(at.x)+pcg(uint(at.y)+pcg(uPass)));
  if(look.w>1.5){ vec2 c=shard(p,n,int(look.w-1.5),s)*vec2(place.w,1.); if(!(c.x<1e4)) c.x=0.; c.x=min(c.x,6.); color=vec4(c.x,c.x*min(1.,c.y*mix(.55,1.45,smoothstep(.70,1.22,place.w))),2.2222,1.); return; }
  vec3 q=p+n*uEps*3.; for(int i=0;i<4&&map(q,true)<uEps*.6;i++) q+=n*uEps*3.; float carry=surface(p,n).x, light=carry*lamp(q,n,s), warm=carry*glow(q,n,s);
  for(int i=0;i<3;i++){
    vec3 d=cosine(n,s); float t=march(q,d,uEps*2.,uFar,i==0?90:50,true,.035,.72);
    if(t<0.){ light+=carry*sky(q,d); break; }
    p=q+d*t; n=slope(p,uEps*4.,true); if(dot(n,d)>0.) n=-n; q=p+n*uEps*5.; carry*=surface(p,n).x;
    light+=carry*lamp(q,n,s); if(i==0) warm+=carry*glow(q,n,s);
    if(i>0){ if(unit(s)>.6) break; carry/=.6; }
  }
  if(!(light<1e4)) light=0.; if(!(warm<1e4)) warm=0.;
  color=vec4(min(light,6.),min(warm,6.),look.w,1.);
}`);
}
// Whose light it is. Every crystal has one of four colours (`slot`). This finds out how much of the
// crystals' light that reaches a point comes from each colour; a crystal itself is all its own.
function tintProgram(scene) {
  return program(HASH+ROCK+GEMS+`
uniform sampler2D uPlace, uLook; uniform uint uPass; uniform vec4 uLamp; uniform vec3 uSky; int only=-1; uniform vec2 uSize; uniform int uCount, uSlots[64];
out vec4 color;
`+scene+MARCH+`
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy); vec4 place=texelFetch(uPlace,at,0), sum=vec4(0.); if(place.w<.5){ color=sum; return; }
  vec4 look=texelFetch(uLook,at,0); vec3 p=place.xyz, n=look.xyz; uint s=pcg(uint(at.x)+pcg(uint(at.y)+pcg(uPass)));
  if(look.w>1.5){ sum[uSlots[int(look.w-1.5)]]=1.; color=sum; return; }
  vec3 q=p+n*uEps*3.; for(int i=0;i<4&&map(q,true)<uEps*.6;i++) q+=n*uEps*3.;
  float raw[64], most=0.;
  for(int i=0;i<uCount;i++){ Gem g=gem(i); vec3 a=g.turn[2]*g.size.z, k=p-g.base, l=a*clamp(dot(k,a)/dot(a,a),.06,.94)-k; float d2=dot(l,l)+g.size.x*g.size.x; raw[i]=g.size.x*g.size.z/d2*max(0.,dot(n,l)/sqrt(d2)+.35); most=max(most,raw[i]);
    // What reaches a point only after many turns comes from the whole crystal, not from its nearest end.
    vec3 m=k-a*.5; sum[uSlots[i]]+=g.size.x*g.size.z/(dot(m,m)+g.size.z*g.size.z*.30)*.05; }
  for(int i=0;i<uCount;i++){
    int slot=uSlots[i]; if(raw[i]<most*.01) continue;
    Gem g=gem(i); vec3 to=g.base+g.turn[2]*g.size.z*(.06+.88*unit(s))+(vec3(unit(s),unit(s),unit(s))-.5)*g.size.x-q; float far=length(to); to/=far;
    float w=g.size.x*g.size.z/(far*far+g.size.x*g.size.x)*max(0.,dot(n,to)+.12); if(w<=0.) continue;
    if(march(q,to,uEps*2.,max(uEps*3.,far-g.size.x*1.1),70,true,.03,.72)<0.) sum[slot]+=w;
  }
  color=sum;
}`);
}
const JITTER = [[.0,.0],[-.28,.12],[.18,-.36],[.40,.22],[-.42,-.18],[.08,.44],[-.14,-.46],[.34,-.10]];
const settle = async rest => { const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), began = performance.now(); gl.flush(); while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise(r => setTimeout(r, 0)); gl.deleteSync(fence); const took = performance.now()-began; if (rest) await new Promise(r => setTimeout(r, Math.min(50, took*rest))); return took; };
let spent = 0;
async function tiles(p, out, blend, tile, rest, set) {
  for (let y = 0; y < out.height; y += tile) for (let x = 0; x < out.width; x += tile) {
    p.use(); gl.bindFramebuffer(gl.FRAMEBUFFER, out.framebuffer); gl.viewport(0, 0, out.width, out.height); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, tile, tile);
    if (blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, volume); gl.uniform1i(p.at('uRock'), 0); gl.uniform2f(p.at('uSize'), out.width, out.height); set(p);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); spent += await settle(rest);
  }
}
// Returns { light: sum of (direct, bounced, wear, cover), place, count }.
let noGems;
async function trace(scene, width, height, { calmer=null, subs=4, lights=4, set, only=-1, tile=384, rest=.6, gems=noGems ??= gemTexture([]), milk=1.5 }={}) {
  const common = p => { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, gems.texture); gl.uniform1i(p.at('uGems'), 3); gl.uniform1i(p.at('uClusters'), gems.clusters); gl.uniform1f(p.at('uMilk'), milk); set?.(p); };
  const skin = scene.skin ??= skinProgram(scene.code), lamp = scene.lamp ??= lampProgram(scene.code);
  const light = floatTarget(width, height), look = floatTarget(width, height, 2); let firstPlace = null; const times = { skin:0, lamp:0 };
  for (let k = 0; k < subs; k++) {
    spent = 0; await tiles(skin, look, false, tile, rest, p => { common(p); gl.uniform1i(p.at('uOnly'), only); gl.uniform2f(p.at('uJitter'), ...JITTER[k%8]); }); times.skin += spent; spent = 0;
    if (!k) firstPlace = [read(look, 0), read(look, 1)];
    for (let i = 0; i < lights; i++) await tiles(lamp, light, true, tile, rest, p => { common(p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, look.textures[0]); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, look.textures[1]);
      gl.uniform1i(p.at('uPlace'), 1); gl.uniform1i(p.at('uLook'), 2); gl.uniform1ui(p.at('uPass'), (k*64+i)*131+7); }); times.lamp += spent;
  }
  let data = read(light); look.free(); light.free(); if (calmer && lights) data = calm(data, ...firstPlace, width, height, ...calmer);
  return { light:data, place:firstPlace[0], look:firstPlace[1], count:subs*lights, width, height, times };
}
// `fine`: the crystals alone in full size, one byte a point: 0 nothing, 1 plaster, 2-5 a crystal's slot.
async function traceTints(scene, width, height, fine, { gems, slots, set, only=-1, rounds=10, tile=384, rest=.6 }) {
  const common = p => { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, gems.texture); gl.uniform1i(p.at('uGems'), 3); gl.uniform1i(p.at('uClusters'), gems.clusters); set(p); };
  const skin = scene.skin ??= skinProgram(scene.code), tint = scene.tint ??= tintProgram(scene.code), see = (look, jitter=[0, 0]) => tiles(skin, look, false, tile, rest, p => { common(p); gl.uniform1i(p.at('uOnly'), only); gl.uniform2f(p.at('uJitter'), ...jitter); });
  const look = floatTarget(width, height, 2), sum = floatTarget(width, height); await see(look);
  for (let i = 0; i < rounds; i++) await tiles(tint, sum, true, tile, rest, p => { common(p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, look.textures[0]); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, look.textures[1]);
    gl.uniform1i(p.at('uPlace'), 1); gl.uniform1i(p.at('uLook'), 2); gl.uniform1ui(p.at('uPass'), i*131+7); gl.uniform1i(p.at('uCount'), slots.length); gl.uniform1iv(p.at('uSlots'), slots); });
  const shares = read(sum); look.free(); sum.free();
  const large = floatTarget(fine[0], fine[1], 2); await see(large); const seen = read(large, 1), kinds = new Uint8Array(fine[0]*fine[1]); large.free();
  for (let y = 0; y < fine[1]; y++) for (let x = 0; x < fine[0]; x++) { const w = seen[((fine[1]-1-y)*fine[0]+x)*4+3], n = seen[((fine[1]-1-y)*fine[0]+x)*4+2]; kinds[y*fine[0]+x] = w > 1.5 ? 2+slots[Math.round(w-2)] : n !== 0 || w > 0 ? 1 : 0; }
  return { shares, kinds, width, height };
}
function read(target, index=0) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer); gl.readBuffer(gl.COLOR_ATTACHMENT0+index);
  const data = new Float32Array(target.width*target.height*4); gl.readPixels(0, 0, target.width, target.height, gl.RGBA, gl.FLOAT, data); return data;
}
function picture(width, height, paint) {
  const c = document.createElement('canvas'); c.width = width; c.height = height; const g = c.getContext('2d'), image = g.createImageData(width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const at = (y*width+x)*4; paint(x, y, ((height-1-y)*width+x)*4, image.data, at); }
  g.putImageData(image, 0, 0); return c;
}
const calmProgram = () => program(`
uniform sampler2D uLight, uPlace, uLook; uniform int uStepSize; uniform float uLoose, uScale; uniform vec2 uSize; out vec4 color;
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy), edge=ivec2(uSize)-1; vec4 c=texelFetch(uLight,at,0), p=texelFetch(uPlace,at,0), k=texelFetch(uLook,at,0);
  if(p.w<.5||c.w<=0.){ color=c; return; }
  float gem=step(1.5,k.w); vec2 base=sqrt(max(c.xy/c.w/p.w,0.)); vec3 sum=vec3(0.); float total=0.;
  const float K[3]=float[3](.375,.25,.0625);
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    ivec2 b=clamp(at+ivec2(x,y)*uStepSize,ivec2(0),edge); vec4 d=texelFetch(uLight,b,0), q=texelFetch(uPlace,b,0), m=texelFetch(uLook,b,0);
    if(q.w<.5||d.w<=0.||abs(step(1.5,m.w)-gem)>.5||(gem>.5&&abs(m.w-k.w)>.5)) continue;
    vec2 v=sqrt(max(d.xy/d.w/q.w,0.)), e=(v-base)/uLoose; float w=K[abs(x)]*K[abs(y)];
    w*=pow(max(0.,dot(k.xyz,m.xyz)),gem>.5?200.:28.)*exp(-abs(dot(k.xyz,q.xyz-p.xyz))/(uScale*float(uStepSize)))*exp(-min(60.,dot(e,e)));
    sum+=vec3(d.xy/d.w/q.w,1.)*w; total+=w; }
  color=vec4(total>0.?sum.xy/total*c.w*p.w:c.xy,c.z,c.w);
}`);
let calmShader;
// `loose` is how much brightness (as its square root) may differ and still be averaged.
function calm(light, place, look, width, height, scale, loose, rounds) {
  const p = calmShader ??= calmProgram(), upload = data => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
  const textures = [upload(light), upload(place), upload(look)]; let from = textures[0], last = null; p.use(); gl.disable(gl.BLEND);
  for (let i = 0; i < rounds; i++) {
    const to = floatTarget(width, height); gl.bindFramebuffer(gl.FRAMEBUFFER, to.framebuffer); gl.viewport(0, 0, width, height);
    [from, textures[1], textures[2]].forEach((t, k) => { gl.activeTexture(gl.TEXTURE0+k); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.uniform1i(p.at('uLight'), 0); gl.uniform1i(p.at('uPlace'), 1); gl.uniform1i(p.at('uLook'), 2);
    gl.uniform1i(p.at('uStepSize'), 1<<i); gl.uniform1f(p.at('uLoose'), loose*Math.pow(.78, i)); gl.uniform1f(p.at('uScale'), scale); gl.uniform2f(p.at('uSize'), width, height); gl.drawArrays(gl.TRIANGLES, 0, 3);
    last?.free(); last = to; from = to.textures[0];
  }
  const data = read(last); last.free(); textures.forEach(t => gl.deleteTexture(t)); return data;
}
const base64 = (c, type='image/png', quality) => c.toDataURL(type, quality).split(',')[1];
makeVolume();
