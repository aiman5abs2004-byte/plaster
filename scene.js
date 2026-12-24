/* Small, dependency-free WebGL renderer. The record, disc and cassette are solid plaster
   casts: exact shapes, broken corners carved from real depth fields (plaster/*.bin), and
   crystals set inside the breaks. */
(()=>{'use strict';const canvas=document.getElementById('scene'),gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,powerPreference:document.getElementById('stage')?'high-performance':'default'});if(!gl){const e=document.getElementById('render-error');if(e){e.hidden=false;e.textContent='3D rendering needs WebGL 2. Enable hardware acceleration and reload.'}return}
const hardwareLimit=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
// How finely it is drawn. The full-screen player lowers this on a PC that cannot keep up.
const quality={scale:1,samples:4,pixels:8e6};
// The picture is drawn into buffers of its own, where the edges are smoothed, and then copied
// to the canvas. That way the smoothing can change while it runs.
const buffers={frame:null,color:null,depth:null,width:0,height:0,samples:-1};
function drawInto(width,height) {
  const samples=Math.min(quality.samples,gl.getParameter(gl.MAX_SAMPLES));
  if (!buffers.frame) {buffers.frame=gl.createFramebuffer();buffers.color=gl.createRenderbuffer();buffers.depth=gl.createRenderbuffer()}
  gl.bindFramebuffer(gl.FRAMEBUFFER,buffers.frame);
  if (buffers.width!==width || buffers.height!==height || buffers.samples!==samples) {
    for (const [buffer,format,place] of [[buffers.color,gl.RGBA8,gl.COLOR_ATTACHMENT0],[buffers.depth,gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT]]) {
      gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,format,width,height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,place,gl.RENDERBUFFER,buffer);
    }
    Object.assign(buffers,{width,height,samples});
  }
}
// How long the graphics card works on it, looked at now and then.
const meter={tool:gl.getExtension('EXT_disjoint_timer_query_webgl2'),waiting:null,running:false,count:0,cost:0,wanted:false};
function startMeter() {
  const {tool}=meter;
  if (!tool || !meter.wanted) return;
  if (meter.waiting && gl.getQueryParameter(meter.waiting,gl.QUERY_RESULT_AVAILABLE)) {
    const cost=gl.getQueryParameter(meter.waiting,gl.QUERY_RESULT)/1e6;
    if (!gl.getParameter(tool.GPU_DISJOINT_EXT) && cost>0) meter.cost=meter.cost?meter.cost*.7+cost*.3:cost;
    gl.deleteQuery(meter.waiting);
    meter.waiting=null;
  }
  if (meter.waiting || ++meter.count%5) return;
  meter.waiting=gl.createQuery();
  meter.running=true;
  gl.beginQuery(tool.TIME_ELAPSED_EXT,meter.waiting);
}
function stopMeter() {
  if (meter.running) gl.endQuery(meter.tool.TIME_ELAPSED_EXT);
  meter.running=false;
}
function showDrawing() {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,buffers.frame);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
  gl.blitFramebuffer(0,0,buffers.width,buffers.height,0,0,buffers.width,buffers.height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
}
const I=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function mul(a,b) {
  const out=new Array(16);
  for (let column=0;column<16;column+=4) {
    for (let row=0;row<4;row++) {
      out[column+row]=a[row]*b[column]+a[row+4]*b[column+1]+
        a[row+8]*b[column+2]+a[row+12]*b[column+3];
    }
  }
  return out;
}
const T=(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1],S=(x,y,z)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1];
function R(x,y,z){const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);return mul(mul([1,0,0,0,0,a,b,0,0,-b,a,0,0,0,0,1],[c,0,-d,0,0,1,0,0,d,0,c,0,0,0,0,1]),[e,f,0,0,-f,e,0,0,0,0,1,0,0,0,0,1])}
// The inverse of a rotation (or mirror) with one size for all directions.
function inverseSimilar(m) {
  const k=1/(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]), x=m[12], y=m[13], z=m[14];
  const r=[m[0]*k,m[4]*k,m[8]*k,0,m[1]*k,m[5]*k,m[9]*k,0,m[2]*k,m[6]*k,m[10]*k,0];
  return [...r,-(r[0]*x+r[4]*y+r[8]*z),-(r[1]*x+r[5]*y+r[9]*z),-(r[2]*x+r[6]*y+r[10]*z),1];
}
const VERSION='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;\n';
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,VERSION+src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
function linked(vertex,fragment) {
  const p=gl.createProgram();
  gl.attachShader(p,shader(gl.VERTEX_SHADER,vertex));
  gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const places={};
  return {program:p,at:name=>name in places?places[name]:places[name]=gl.getUniformLocation(p,name)};
}
const VERTEX=`
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in vec2 aUV;
uniform mat4 uModel, uProjection;
uniform float uDistance;
uniform vec3 uPresentation;
out vec3 vPos, vNormal, vTangent, vBitangent;
out vec2 vUV;
void main() {
  vec4 p=uModel*vec4(aPos,1.);
  vec3 x=uModel[0].xyz, y=uModel[1].xyz, z=uModel[2].xyz;
  vTangent=normalize(x); vBitangent=normalize(y);
  vNormal=normalize(x*aNormal.x/dot(x,x)+y*aNormal.y/dot(y,y)+z*aNormal.z/dot(z,z));
  vPos=p.xyz; vUV=aUV;
  p.z-=uDistance; gl_Position=uProjection*p;
  gl_Position.xy=gl_Position.xy*uPresentation.x+uPresentation.yz*gl_Position.w;
}`;
const LAMP=[-.2525,.7575,.6021], SKY=[0,.4229,.9062], LAMP_SOFT=.24, SKY_SOFT=.95;
// The light of the room (gallery.js): one broad lamp high on the left, in front, and a
// bright, white space all around that is brightest towards the viewer.
const LIGHT=`
in vec3 vPos;in vec3 vNormal;in vec2 vUV;in vec3 vTangent;in vec3 vBitangent;
out vec4 color;
uniform vec4 uColor;uniform vec3 uAlbedo;uniform float uKind,uDistance,uNight;uniform sampler2D uArt;uniform vec2 uEtchStep;
const int PARTS=10;
uniform int uLamps,uSkies;uniform vec4 uLampShade[PARTS*6],uSkyShade[PARTS*6];
const vec3 LAMP=vec3(LAMP_AT), SKY=vec3(SKY_AT);
const float LAMPLIGHT=.50, EVERYWHERE=.455, FRONT=.36;
float box2(vec2 q, vec2 h, float r){vec2 d=abs(q)-h+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
// How much of a broad light is left behind the other parts of the model. Every part is a
// flat plate, with or without a hole, or a rod. Their shadows are worked out exactly, so
// they stay smooth however soft the light is. On the way from a point to the light, how far
// the plate is and where it is crossed are straight-line functions of the point: aimed()
// works them out once for every picture.
${['Lamp','Sky'].map(name=>`
float open${name}(vec3 p) {
  float left=1.; vec4 at=vec4(p,1.);
  for(int i=0;i<${name==='Lamp'?'uLamps':'uSkies'};i++) {
    vec4 a=u${name}Shade[i*6], e=u${name}Shade[i*6+5], z=u${name}Shade[i*6+3];
    if(z.y<0.) {
      vec4 u=u${name}Shade[i*6+1], g=u${name}Shade[i*6+2]; vec3 w=p-a.xyz;
      float wu=dot(w,u.xyz), wl=dot(w,g.xyz), t=u.w*clamp((wu-u.w*wl)*e.w,0.,1.)-wl;
      if(t<=e.y) continue;
      float x=length(w+g.xyz*t-u.xyz*clamp((wu+u.w*t)*g.w,0.,1.)), k=t*z.w+.004;
      left*=1.-(smoothstep(-k,k,x+a.w)-smoothstep(-k,k,x-a.w))*e.z;
      continue;
    }
    float t=dot(a,at);
    if(t<=e.y) continue;
    vec2 q=vec2(dot(u${name}Shade[i*6+1],at),dot(u${name}Shade[i*6+2],at));
    float k=t*z.w+.003, d=box2(q,z.xy,z.z);
    if(d>=k) continue;
    float cover=smoothstep(-k,k,-d);
    vec4 h=u${name}Shade[i*6+4];
    if(h.z>0.) cover-=smoothstep(-k,k,-box2(q-h.xy,h.zw,e.x));
    left*=1.-max(cover,0.)*e.z;
  }
  return left;
}`).join('')}
// The lamp stands close by, so its light fades a little across the model.
float near(vec3 p){return clamp(1.02+dot(p,vec3(-.055,.075,.03)),.70,1.30);}
// Plaster: perfectly matt. White plaster throws light back into its own corners.
vec3 matte(vec3 albedo, vec3 p, vec3 n, float cave) {
  float key=clamp((dot(n,LAMP)+.10)/1.10,0.,1.);
  if(key>0.) key*=openLamp(p)*near(p);
  float sky=mix(.22,1.,openSky(p))*cave;
  float around=EVERYWHERE+FRONT*.667*dot(n,SKY)+.07*max(0.,-n.y);
  return albedo*(key*LAMPLIGHT+around*sky+albedo*(1.-sky)*.20);
}
vec3 ink(vec3 c){return pow(c,vec3(2.2));}
// The same curve as the room: straight, then a short shoulder.
vec3 seen(vec3 c) {
  float peak=max(c.r,max(c.g,max(c.b,1e-5))), level=peak<.7?peak:.7+.3*(1.-exp((.7-peak)/.3));
  return pow(clamp(c/peak*level,0.,1.),vec3(1./2.2));
}
float wave(float phase){return sin(phase)*(1.-smoothstep(.9,2.4,fwidth(phase)));}
`.replace('LAMP_AT',LAMP).replace('SKY_AT',SKY);
const BREAK=`
uniform sampler3D uBreak,uOpen;
uniform mat4 uPlace,uProjection;
uniform vec3 uLow,uSpan;
uniform vec4 uBody;       // half the width (0 for a corner), from where to where it reaches, width of a frame
uniform float uScale,uSolid;
uniform vec2 uFar;        // the body's size along x and y
uniform int uBeams;
uniform vec4 uBeam[15];
// The crystals take the cover's four colours in turn. How strongly the nearest one shines on a
// place, and in which colour where several do.
uniform mat4x3 uGem;
vec3 shine(vec3 q, out float most) {
  vec4 w=vec4(1e-9,0.,0.,0.); most=0.;
  for(int i=0;i<uBeams;i++) {vec4 e=uBeam[i*3], g=uBeam[i*3+1];vec3 k=q-e.xyz;float s=clamp(dot(k,g.xyz),0.,g.w), f=exp(-max(0.,length(k-g.xyz*s)-e.w)/.055);most=max(most,f);w[i&3]+=f*f;}
  return uGem*(w/dot(w,vec4(1.)));
}
float plaster(vec3 w) {
  vec3 t=(w-uLow)/uSpan;
  float d=any(lessThan(t,vec3(0.)))||any(greaterThan(t,vec3(1.)))?.3:textureLod(uBreak,t,0.).r;
  // A frame is solid only along its four sides.
  return uBody.w>0.?min(d,uBody.w-min(min(w.x,w.y),min(uFar.x-w.x,uFar.y-w.y))):d;
}
vec3 towards(vec3 w, float e) {
  return vec3(plaster(w+vec3(e,0,0))-plaster(w-vec3(e,0,0)),plaster(w+vec3(0,e,0))-plaster(w-vec3(0,e,0)),plaster(w+vec3(0,0,e))-plaster(w-vec3(0,0,e)));
}
void limits(out vec3 low, out vec3 high) {
  low=vec3(uBody.x>0.?-uBody.x:0.,0.,uBody.z);
  high=vec3(uBody.x>0.?uBody.x:uFar.x,uFar.y,uBody.y);
}
float leaving(vec3 o, vec3 d) {
  vec3 low,high; limits(low,high);
  vec3 m=max((low-o)/d,(high-o)/d);
  return min(m.x,min(m.y,m.z));
}
// One crystal: a long, straight prism with bevelled edges. Its ends lie in the plaster.
bool prism(int i, vec3 o, vec3 d, out float enter, out float leave, out vec3 side) {
  vec4 a=uBeam[i*3], b=uBeam[i*3+1], c=uBeam[i*3+2];
  vec3 w=b.xyz, u=normalize(c.xyz-w*dot(c.xyz,w)), v=cross(w,u), q=o-a.xyz;
  q=vec3(dot(q,u),dot(q,v),dot(q,w));
  vec3 r=vec3(dot(d,u),dot(d,v),dot(d,w));
  vec2 h=vec2(a.w,a.w*c.w);
  enter=-1e9; leave=1e9; vec3 best=vec3(0.);
  float turn=.70+.22*sin(float(i)*2.7+a.x*5.);
  for(int k=0;k<5;k++) {
    vec3 m=k==0?vec3(1,0,0):k==1?vec3(0,1,0):k==2?vec3(cos(turn),sin(turn),0):k==3?vec3(cos(turn+.12),-sin(turn+.12),0):vec3(0,0,1);
    float reach=k==0?h.x:k==1?h.y:k<4?abs(m.x)*h.x+abs(m.y)*h.y-h.y*(k==2?.46:.62):b.w*.5;
    float e=dot(m,r), f=dot(m,q)-(k==4?b.w*.5:0.);
    if(abs(e)<1e-6) e=1e-6;
    float t0=(-reach-f)/e, t1=(reach-f)/e, s=-1.;
    if(t0>t1){float x=t0;t0=t1;t1=x;s=1.;}
    if(t0>enter){enter=t0;best=m*s;}
    leave=min(leave,t1);
  }
  side=u*best.x+v*best.y+w*best.z;
  return leave>enter;
}
// The sky as a place in the break sees it (wounds.js worked this out beforehand).
float skyAt(vec3 w, vec3 n) {
  vec4 g=textureLod(uOpen,(w-uLow)/uSpan,0.);
  vec3 v=(g.xyz-.5)*2.5, s=normalize(mat3(uPlace)*SKY);
  return max(0.,EVERYWHERE*(g.w+.667*dot(v,n))+FRONT*(.667*g.w*dot(s,n)+.333*dot(s,v)));
}
float lampAt(vec3 w, float soft) {
  vec3 l=normalize(mat3(uPlace)*LAMP); float far=min(leaving(w,l),1.4), t=.012, q=1.;
  for(int i=0;i<30;i++) {
    if(t>far) break;
    float h=-plaster(w+l*t); q=min(q,h*soft/t+.5);
    if(q<=0.) return 0.;
    t+=clamp(h*.8,.010,.07);
  }
  for(int i=0;i<uBeams;i++){float a,b;vec3 n;if(prism(i,w,l,a,b,n)&&a>.004) q*=.45;}
  return clamp(q,0.,1.);
}
vec3 outward(vec3 n){return normalize(n*mat3(uPlace));}
`;
const SURFACE=`
vec4 surface(vec3 p, vec3 n, vec3 view) {
  if(abs(uKind-4.)<.25) {float r=length((vUV-.5)*2.);return vec4(uColor.rgb,pow(max(0.,1.-r*r),3.)*uColor.a);}
  if(abs(uKind-5.)<.25) {
    // A clear sheet: nothing but the light it mirrors.
    vec3 r=reflect(-view,n);
    float glance=.04+.96*pow(1.-max(0.,dot(n,view)),5.), lamp=smoothstep(.62,.97,dot(r,LAMP));
    return vec4(vec3(.97,.985,1.),clamp((.018+glance*.42+lamp*.085)*uColor.a*(1.-.45*uNight),0.,.8));
  }
  vec3 albedo=uAlbedo;
  if(abs(uKind-12.)<.25) {float a=texture(uArt,vUV).a;if(a<.02)discard;return vec4(seen(matte(albedo,p,n,1.)),a*uColor.a);}
  vec2 radial=vUV-.5;
  float radius=length(radial), cave=1.;
  vec2 away=radial/max(radius,.001);
  vec3 along=normalize(vTangent*away.x+vBitangent*away.y+vec3(.0001,0.,0.));
  bool paper=abs(uKind+1.)<.25;
  if(paper||abs(uKind-1.)<.25||abs(uKind-6.)<.25) {
    // The cover is printed straight onto the plaster, in full colour and without gloss.
    vec4 art=texture(uArt,vUV);
    if(uKind>5.&&art.a<.5) discard;
    albedo=ink(art.rgb)*.93+.010;
    if(paper) {float press=smoothstep(.350,.362,radius)*(1.-smoothstep(.372,.384,radius));n=normalize(n+along*(smoothstep(.350,.358,radius)*(1.-smoothstep(.358,.366,radius))-smoothstep(.370,.377,radius)*(1.-smoothstep(.377,.384,radius)))*.42);cave=1.-.10*press;}
  } else if(abs(uKind-3.)<.25) {
    // The grooves of a cast record are a little coarser than real ones, in bands.
    float band=smoothstep(.186,.192,radius)*(1.-smoothstep(.476,.481,radius));
    float gap=smoothstep(.955,.985,sin(radius*98.+sin(radius*37.)*.82))*band;
    float rings=wave(radius*860.)*(1.-gap)*band;
    float rim=smoothstep(.480,.485,radius)*(1.-smoothstep(.492,.497,radius));
    float step_=smoothstep(.186,.190,radius)*(1.-smoothstep(.190,.196,radius))-smoothstep(.474,.478,radius)*(1.-smoothstep(.478,.483,radius));
    n=normalize(n+along*(rings*.30+rim*.12+step_*.25));
    cave=1.-.13*band*(1.-gap)*(.55-.45*rings);
  } else if(abs(uKind-8.)<.25) {
    n=normalize(n+along*wave(radius*620.)*.10);
  } else if(abs(uKind-9.)<.25) {
    // Letters pressed into the plaster: walls that catch the lamp and a shaded floor.
    float cut=texture(uArt,vUV).a;
    vec2 dx=vec2(uEtchStep.x,0.), dy=vec2(0.,uEtchStep.y);
    vec2 slope=vec2(texture(uArt,vUV+dx).a-texture(uArt,vUV-dx).a,texture(uArt,vUV+dy).a-texture(uArt,vUV-dy).a);
    n=normalize(n+(vTangent*slope.x+vBitangent*slope.y)*.85);
    cave=1.-.52*cut;
    albedo*=1.-.30*cut;
  }
  return vec4(seen(matte(albedo,p,n,cave)),uColor.a);
}
`;
const plain=linked(VERTEX,LIGHT+SURFACE+`
void main() {
  vec3 n=normalize(vNormal), view=normalize(vec3(0.,0.,uDistance)-vPos);
  if(dot(n,view)<0.) n=-n;
  color=surface(vPos,n,view);
}`);
// A shader that says itself how far away its points are is worked out for everything, also for
// what is hidden behind something nearer. So the broken casts are drawn in two steps: first
// all of their faces, without the hollows, and then only the hollows (drawHollow).
const breaking=hollow=>linked(VERTEX,LIGHT+BREAK+SURFACE+`
void main() {
  vec3 n=normalize(vNormal), ray=normalize(vPos-vec3(0.,0.,uDistance)), w=(uPlace*vec4(vPos,1.)).xyz;
  float whole=plaster(w);
  // Labels and paint have flaked off a little further than the plaster under them.
  if(uSolid<.5) whole-=.020;
  if(whole${hollow?'>=':'<'}0.) discard;
${hollow?`
    // Here the cast is broken away: look on into the hollow, until the plaster behind it,
    // a crystal, or out again on the other side.
    if(uSolid<.5||dot(n,ray)>0.) discard;
    vec3 d=normalize(mat3(uPlace)*ray), side=vec3(0.), m; float far=leaving(w,d), near=1e9, back=0., a, b; int which=0;
    for(int i=0;i<uBeams;i++) if(prism(i,w,d,a,b,m)&&a>-1e-3&&a<near) {near=a;back=b;side=m;which=i;}
    float end=min(far,near), t=.0008, before=0.; bool hit=false;
    for(int i=0;i<80;i++) {
      float h=plaster(w+d*t);
      if(h>=0.) {hit=true;break;}
      before=t; t+=max(-h*.9,.0032);
      if(t>end) break;
    }
    if(hit) for(int i=0;i<6;i++) {float c=(before+t)*.5;if(plaster(w+d*c)>=0.) t=c;else before=c;}
    if(!hit&&near>far) discard;
    float at=hit?t:near;
    vec3 q=w+d*at, p=vPos+ray*at*uScale, albedo=uAlbedo, c;
    float z=p.z-uDistance;
    gl_FragDepth=clamp(.5*(uProjection[2][2]*z+uProjection[3][2])/-z+.5,0.,1.);
    if(hit) {
      m=-normalize(towards(q,.0075)+1e-6);
      vec3 o=outward(m);
      float sky=skyAt(q+m*.012,m), key=max(0.,dot(o,LAMP)); if(key>0.) key*=lampAt(q+m*.010,9.);
      c=albedo*.97*(key*LAMPLIGHT+sky+albedo*.24*max(0.,1.-sky/.55));
      // The stones glow, and their light falls on the plaster beside them.
      float stain; vec3 gem=shine(q,stain);
      c=c*mix(vec3(1.),gem*1.04,stain*.46)+albedo*gem*stain*stain*(.14+.40*min(1.,max(c.r,max(c.g,c.b))));
    } else {
      // A clear, milky crystal. Fine lines run along it.
      vec4 e=uBeam[which*3], g=uBeam[which*3+1], u=uBeam[which*3+2];
      vec3 k=w+d*back, o=outward(side), rr=reflect(ray,o), rw=reflect(d,side), x=normalize(u.xyz-g.xyz*dot(u.xyz,g.xyz)), y=cross(g.xyz,x), l=q-e.xyz;
      vec2 at2=vec2(dot(l,x),dot(l,y))/e.w; float along=dot(l,g.xyz)/e.w;
      float len=max(0.,back-near)/e.w, deep=1.-exp(-len*.62);
      float lines=sin(at2.x*13.+at2.y*7.+sin(along*.55)*.5)*.5+sin(at2.x*29.-at2.y*17.+1.7+sin(along*.31+2.)*.7)*.3+sin(at2.x*53.+at2.y*41.)*.2;
      float cloud=.5+.5*sin(along*.9+sin(at2.x*2.1+along*.37)*1.3);
      float here=skyAt(q+side*.015,side), key=clamp((dot(o,LAMP)+.25)/1.25,0.,1.)*lampAt(q+side*.012,6.);
      float behind=skyAt(k,d)*.75+textureLod(uOpen,(k-uLow)/uSpan,0.).a*.34;
      // It is lit from within like the stones in the room: the cut faces stay apart, and the longer the
      // way through the stone, the fuller its colour.
      float facet=clamp((mix(here*.80+key*.55,behind,.22+.20*deep)-.16)/.74,0.,1.15);
      vec3 gem=uGem[which&3]; gem*=mix(vec3(1.),gem,.50*max(0.,1.-facet));
      c=(gem*(.25+.72*facet+.12*deep*(.80+.20*cloud))+.008+.38*facet*facet*facet)*1.15*(1.+.11*lines);
      float glance=.045+.85*pow(1.-max(0.,-dot(d,side)),5.);
      c=mix(c,vec3(max(.08,skyAt(q+side*.02,rw)*1.35)),glance);
      c+=smoothstep(.90,.995,dot(rr,LAMP))*.45*min(1.,key*1.6);
    }
    color=vec4(seen(c),1.);`:`
  if(dot(n,ray)>0.) {if(uSolid>.5) discard;n=-n;}
  // The skin rounds off a little where it broke.
  if(whole<.026&&abs(uKind)<.25) n=normalize(n-outward(normalize(towards(w,.009)+1e-6))*.62*(1.-smoothstep(0.,.024,whole)));
  color=surface(vPos,n,-ray);
  // The glow reaches a little way out of the hollow, over the skin around it.
  if(uBeams>0&&whole<.20) {
    float s=exp(-max(whole,0.)/.050), stain; vec3 c=pow(color.rgb,vec3(2.2)), gem=shine(w,stain);
    color.rgb=seen(c*mix(vec3(1.),gem*1.04,s*.42)+gem*s*s*mix(.10,.045,uNight));
  }`}
}`);
const broken=breaking(false), hollow=breaking(true);
const programs=[plain,broken,hollow];
let activeProgram=null;
function use(p) {if(activeProgram!==p){gl.useProgram(p.program);activeProgram=p;}}
function everywhere(set) {for(const p of programs){use(p);set(p);}}
everywhere(p=>gl.uniform1i(p.at('uArt'),0));
for (const p of [broken,hollow]) {use(p);gl.uniform1i(p.at('uBreak'),2);gl.uniform1i(p.at('uOpen'),3)}
const attrs=[0,1,2];
// The breaks: a depth field and the light in it. Until they are loaded nothing is drawn.
let relics=null, relicsReady=false;
function volume(size,internal,format,type,data) {
  const t=gl.createTexture();
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_3D,t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage3D(gl.TEXTURE_3D,0,internal,...size,0,format,type,data);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
  for(const [key,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D,key,value);
  gl.activeTexture(gl.TEXTURE0);
  return t;
}
(async()=>{
  const load=async (name,how)=>{const r=await fetch('plaster/'+name);if(!r.ok)throw Error(name+' '+r.status);return r[how]()};
  try {
    const list=await load('breaks.json','json');
    await Promise.all(Object.entries(list).map(async([name,b])=>{
      const bytes=await load('break-'+name+'.bin','arrayBuffer'), count=b.size[0]*b.size[1]*b.size[2];
      b.field=volume(b.size,gl.R16F,gl.RED,gl.HALF_FLOAT,new Uint16Array(bytes,0,count));
      b.light=volume(b.half,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(bytes,count*2));
    }));
    relics=list;
  } catch(error) {console.warn('The casts stay whole:',error.message)}
  relicsReady=true;
  artworkVersion++;
})();
let gemColor=[1,1,1,1].flatMap(()=>[.60,.68,.76]), gemTarget=gemColor, gemFrom=gemColor, gemStart=-1e9;
function geometry(data) {
  const buffer=gl.createBuffer(), low=[1e9,1e9,1e9], high=[-1e9,-1e9,-1e9];
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  for (let i=0;i<data.length;i+=8) for (let k=0;k<3;k++) {low[k]=Math.min(low[k],data[i+k]);high[k]=Math.max(high[k],data[i+k])}
  return {buffer,count:data.length/8,middle:low.map((v,k)=>(v+high[k])/2),half:low.map((v,k)=>(high[k]-v)/2)};
}
// ---- Cast shapes: an outline, perhaps with a hole, given a thickness and soft edges.
const rectangle=(w,h,x=0,y=0)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]];
function outline(points,radius,steps=9) {
  const out=[], count=points.length;
  for(let i=0;i<count;i++) {
    const [ax,ay]=points[(i+count-1)%count], [x,y]=points[i], [bx,by]=points[(i+1)%count];
    const l1=Math.hypot(x-ax,y-ay), l2=Math.hypot(bx-x,by-y), d1=[(x-ax)/l1,(y-ay)/l1], d2=[(bx-x)/l2,(by-y)/l2];
    const turn=Math.atan2(d1[0]*d2[1]-d1[1]*d2[0],d1[0]*d2[0]+d1[1]*d2[1]), back=radius*Math.tan(turn/2);
    const cx=x-d1[0]*back-d1[1]*radius, cy=y-d1[1]*back+d1[0]*radius, from=Math.atan2(-d1[0],d1[1]);
    for(let k=0;k<=steps;k++) {const a=from+turn*k/steps;out.push([cx+Math.cos(a)*radius,cy+Math.sin(a)*radius,Math.cos(a),Math.sin(a)])}
  }
  return out;
}
const round=(radius,x=0,y=0,steps=168)=>Array.from({length:steps},(_,i)=>{const a=i/steps*Math.PI*2;return[x+Math.cos(a)*radius,y+Math.sin(a)*radius,Math.cos(a),Math.sin(a)]});
// Long straight edges get points in between, so that a face can be stitched to its hole.
function finer(ring,step=.10) {
  return ring.flatMap((p,i)=>{
    const q=ring[(i+1)%ring.length], n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/step);
    return Array.from({length:Math.max(1,n)},(_,k)=>p.map((v,j)=>v+(q[j]-v)*k/Math.max(1,n)));
  });
}
function slab(outer,hole,bottom,top,{bevel=.014,deep=0,width=1,height=1}={}) {
  if(hole) {outer=finer(outer);hole=finer(hole)}
  const data=[], arc=[...Array(5).keys()].map(k=>{const a=k/4*Math.PI/2;return[bevel*(1-Math.cos(a)),bevel*(1-Math.sin(a)),Math.cos(a),Math.sin(a)]});
  const put=(x,y,z,a,b,c)=>data.push(x,y,z,a,b,c,x/width+.5,y/height+.5);
  const band=(ring,sign,lines)=>{
    for(let i=0;i<ring.length;i++) {
      const a=ring[i], b=ring[(i+1)%ring.length], v=(p,[inset,z,side,up])=>put(p[0]-p[2]*inset*sign,p[1]-p[3]*inset*sign,z,p[2]*side*sign,p[3]*side*sign,up);
      for(let k=0;k+1<lines.length;k++) {const p=lines[k], q=lines[k+1];v(a,p);v(b,p);v(b,q);v(a,p);v(b,q);v(a,q)}
    }
  };
  const over=arc.map(([i,z,s,u])=>[i,top-z,s,u]).reverse(), under=arc.map(([i,z,s,u])=>[i,bottom+z,s,-u]);
  band(outer,1,[...over,...under]);
  if(hole) {
    if(deep) {band(hole,-1,[...over,[0,top-deep,1,0]]);band(hole,-1,[[0,bottom+deep,1,0],...under])}
    else band(hole,-1,[...over,...under]);
  }
  for(const [z,up] of [[top,1],[bottom,-1]]) {
    const A=outer.map(p=>[p[0]-p[2]*bevel,p[1]-p[3]*bevel]), v=p=>put(p[0],p[1],z,0,0,up);
    if(!hole) {const c=[A.reduce((s,p)=>s+p[0],0)/A.length,A.reduce((s,p)=>s+p[1],0)/A.length];A.forEach((p,i)=>{v(c);v(p);v(A[(i+1)%A.length])});continue}
    const H=hole.map(p=>[p[0]+p[2]*bevel,p[1]+p[3]*bevel]), c=[H.reduce((s,p)=>s+p[0],0)/H.length,H.reduce((s,p)=>s+p[1],0)/H.length];
    const angle=p=>Math.atan2(p[1]-c[1],p[0]-c[0]), sorted=list=>{const k=list.reduce((m,p,i)=>angle(p)<angle(list[m])?i:m,0);return[...list.slice(k),...list.slice(0,k)]};
    const P=sorted(A), Q=sorted(H), at=(list,i)=>angle(list[i%list.length])+Math.floor(i/list.length)*Math.PI*2;
    for(let i=0,j=0;i<P.length||j<Q.length;) {
      if(j>=Q.length||(i<P.length&&at(P,i+1)<=at(Q,j+1))) {v(P[i%P.length]);v(P[(i+1)%P.length]);v(Q[j%Q.length]);i++}
      else {v(Q[j%Q.length]);v(P[i%P.length]);v(Q[(j+1)%Q.length]);j++}
    }
  }
  return geometry(data);
}
function radialProfileGeometry(face, segments=160) {
  const data=[];
  const outline=face.concat(face.slice().reverse().map(([r,z]) => [r,-z]));
  function vertex(index, angle, radial, depth) {
    const [r,z]=outline[index], x=Math.cos(angle), y=Math.sin(angle);
    data.push(r*x,r*y,z,radial*x,radial*y,depth,.5+.5*r*x,.5+.5*r*y);
  }
  for (let i=0; i<outline.length; ++i) {
    const j=(i+1)%outline.length;
    const [r,z]=outline[i], [nextR,nextZ]=outline[j];
    const length=Math.hypot(nextR-r,nextZ-z);
    const radial=(z-nextZ)/length, depth=(nextR-r)/length;
    for (let step=0; step<segments; ++step) {
      const a=step/segments*Math.PI*2, b=(step+1)/segments*Math.PI*2;
      vertex(i,a,radial,depth); vertex(j,a,radial,depth); vertex(j,b,radial,depth);
      vertex(i,a,radial,depth); vertex(j,b,radial,depth); vertex(i,b,radial,depth);
    }
  }
  return geometry(data);
}
const vinylPressing = radialProfileGeometry([
  [.024,.28],[.25,.30],[.312,.37],[.343,.43],[.37,.29],
  [.956,.32],[.979,.39],[.994,.28],[1,.10],
]);
const opticalSubstrate = radialProfileGeometry([
  [.09,.36],[.103,.46],[.945,.46],[.986,.43],[.998,.27],[1,.09],
]);
function boxGeo(){const data=[];const faces=[[[1,0,0],[[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]]],[[-1,0,0],[[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]]],[[0,1,0],[[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]]],[[0,-1,0],[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]]],[[0,0,1],[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]]],[[0,0,-1],[[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]]]];for(const[n,ps]of faces)for(const j of [0,1,2,0,2,3])data.push(...ps[j],...n,...[[0,0],[1,0],[1,1],[0,1]][j]);return geometry(data)}
function ringGeo(inner,segments=256){const data=[];function vertex(r,a,z,n){data.push(r*Math.cos(a),r*Math.sin(a),z,...n,.5+.5*r*Math.cos(a),.5+.5*r*Math.sin(a))}for(let i=0;i<segments;i++){const a=i/segments*Math.PI*2,b=(i+1)/segments*Math.PI*2;for(const z of [-.5,.5]){const n=[0,0,Math.sign(z)];for(const [r,t]of [[inner,a],[1,a],[1,b],[inner,a],[1,b],[inner,b]])vertex(r,t,z,n)}for(const r of [inner,1]){const sign=r===inner?-1:1;for(const[t,z]of [[a,-.5],[b,-.5],[b,.5],[a,-.5],[b,.5],[a,.5]])vertex(r,t,z,[Math.cos(t)*sign,Math.sin(t)*sign,0])}}return geometry(data)}
function roundedBoxGeo(){const data=[],outline=[],r=.065;for(let corner=0;corner<4;corner++){const cx=corner===0||corner===3?.5-r:-.5+r,cy=corner<2?.5-r:-.5+r;for(let j=0;j<=8;j++){const a=corner*Math.PI/2+j/8*Math.PI/2;outline.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])}}function v(p,z,n){data.push(p[0],p[1],z,...n,p[0]+.5,p[1]+.5)}for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length];for(const z of [-.5,.5]){v([0,0],z,[0,0,Math.sign(z)]);v(a,z,[0,0,Math.sign(z)]);v(b,z,[0,0,Math.sign(z)])}const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,n=[dy/len,-dx/len,0];for(const[p,z]of [[a,-.5],[b,-.5],[b,.5],[a,-.5],[b,.5],[a,.5]])v(p,z,n)}return geometry(data)}
function frameGeo(width, height, radius, wall, depth) {
  const data = [];
  const bevel = Math.min(wall*.24, depth*.22);
  const halfDepth = depth/2;
  // The bevel gives the molded edges their own reflection at grazing angles.
  const profile = [
    [bevel, halfDepth, 0, 1], [wall-bevel, halfDepth, 0, 1],
    [wall-bevel, halfDepth, -.707, .707], [wall, halfDepth-bevel, -.707, .707],
    [wall, halfDepth-bevel, -1, 0], [wall, -halfDepth+bevel, -1, 0],
    [wall, -halfDepth+bevel, -.707, -.707], [wall-bevel, -halfDepth, -.707, -.707],
    [wall-bevel, -halfDepth, 0, -1], [bevel, -halfDepth, 0, -1],
    [bevel, -halfDepth, .707, -.707], [0, -halfDepth+bevel, .707, -.707],
    [0, -halfDepth+bevel, 1, 0], [0, halfDepth-bevel, 1, 0],
    [0, halfDepth-bevel, .707, .707], [bevel, halfDepth, .707, .707],
  ];
  const outline = [];
  for (let corner=0; corner<4; corner++) {
    const cx = (corner===0 || corner===3 ? 1 : -1)*(width/2-radius);
    const cy = (corner<2 ? 1 : -1)*(height/2-radius);
    for (let segment=0; segment<=12; segment++) {
      const angle = (corner+segment/12)*Math.PI/2;
      outline.push([cx,cy,Math.cos(angle),Math.sin(angle)]);
    }
  }
  function vertex([cx,cy,nx,ny], [inset,z,side,face]) {
    const x = cx+nx*(radius-inset), y = cy+ny*(radius-inset);
    data.push(x,y,z,nx*side,ny*side,face,x/width+.5,y/height+.5);
  }
  for (let i=0; i<outline.length; i++) {
    const a = outline[i], b = outline[(i+1)%outline.length];
    for (let j=0; j<profile.length; j+=2) {
      const front = profile[j], back = profile[j+1];
      vertex(a,front); vertex(b,front); vertex(b,back);
      vertex(a,front); vertex(b,back); vertex(a,back);
    }
  }
  return geometry(data);
}
const labelPlane=geometry([-.5,-.5,0,0,0,1,0,0,.5,-.5,0,0,0,1,1,0,.5,.5,0,0,0,1,1,1,-.5,-.5,0,0,0,1,0,0,.5,.5,0,0,0,1,1,1,-.5,.5,0,0,0,1,0,1]);const cassetteGlint=frameGeo(3.73,2.36,.15,.009,.012);const cassetteFrame=frameGeo(3.75,2.38,.16,.052,.40),cassetteLip=frameGeo(3.66,2.29,.13,.018,.016),caseFrame=frameGeo(3.72,3.37,.075,.032,.06),spool=ringGeo(.40,192),spoolLip=ringGeo(.94,128);
const etchedCollar = ringGeo(.84);
function etching(width, height, paint, radial = false) {
  const mask = document.createElement('canvas');
  mask.width = width; mask.height = height;
  const ctx = mask.getContext('2d');
  const tex = gl.createTexture();
  const upload = draw => {
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    draw(ctx);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mask);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  upload(paint);
  return {tex, step:[3.1/width,3.1/height], radial, upload};
}
const cutText = (ctx, text, size, x, y, maxWidth) => {
  ctx.font = `700 ${size}px "Bahnschrift", "Arial", sans-serif`;
  ctx.fillText(text, x, y, maxWidth);
};
const discMark = etching(1024,256,ctx => {cutText(ctx,'DIGITAL AUDIO',92,512,84,960);cutText(ctx,'16 BIT   ·   44.1 KHZ',70,512,186,960)});

const recordMark = etching(1024,1024,ctx => {
  const arc = (label, top) => {
    const pitch = .066;
    Array.from(label).forEach((letter,i) => {
      const angle = (i-(label.length-1)/2)*pitch;
      ctx.save();
      ctx.translate(512+Math.sin(angle)*473,512+(top?-1:1)*Math.cos(angle)*473);
      ctx.rotate(top?angle:-angle);
      cutText(ctx,letter,48,0,2,34);
      ctx.restore();
    });
  };
  arc('STEREO',true);
  arc('33⅓ RPM · SIDE A',false);
},true);
const rounded=roundedBoxGeo(), box=boxGeo();
const cdPrint=ringGeo(.248,160), cdData=ringGeo(.282,160), cdMatrix=ringGeo(.344,96);
const recordPaper=ringGeo(.073,160), spindleCore=ringGeo(.52,48);
const hub=ringGeo(.45,96), circle=ringGeo(0,96), reel=ringGeo(.50,48);
const hingeBarrel=ringGeo(.48,48), hingePin=ringGeo(0,40);
const trayLip=frameGeo(3.35,3.18,.10,.034,.039), lidLip=frameGeo(3.53,3.17,.077,.019,.030);
const platter=ringGeo(0,144), platterRing=ringGeo(.94,144);
// Scene scale is based on a 300 mm record at a radius of 1.82.
const deckSpecs={
  pp2:{width:4.247,depth:4.247,record:[0,0,.112]},
  lp70:{width:4.853,depth:4.004,record:[-.485,-.055,.255]},
  e12:{width:5.035,depth:3.883,record:[-.562,-.013,.222]},
};
const e1Plinth=frameGeo(5.035,3.883,.036,.028,.192);
const e1Rim=radialProfileGeometry([[.977,.46],[.990,.45],[1,.35],[1,.16],[.998,.12]],144);
const e1Face=ringGeo(.334/1.85,144);
const e1SlotWall=ringGeo(.955,40);
const coverEdge=frameGeo(4.78,3.96,.13,.017,.23);
const lpChassisLip=frameGeo(4.83,3.98,.30,.032,.042);
const ppMark=etching(1024,128,ctx=>cutText(ctx,'WAITING FOR IDEAS',76,512,64,960));
const lpMark=etching(1024,256,ctx=>cutText(ctx,'AT–LP70XBT',96,512,128,860));
const lpBrand=etching(1024,128,ctx=>cutText(ctx,'audio-technica',88,512,64,960));
const lpControls=etching(1024,256,ctx=>{
  cutText(ctx,'33  45',44,194,39,220);
  cutText(ctx,'SPEED',51,194,215,220);
  cutText(ctx,'STOP',51,512,215,220);
  cutText(ctx,'START',51,830,215,220);
});

function deckWellGeometry() {
  const data=[];
  const half=deckSpecs.pp2.width*.5, rim=1.908, cut=.185;
  const alpha=Math.asin(cut/rim);
  function vertex(point,normal) {
    const length=Math.hypot(...normal)||1;
    data.push(...point,...normal.map(value=>value/length),.5+point[0]/(half*2),.5+point[1]/(half*2));
  }
  function triangle(a,b,c) {
    const u=b.map((value,i)=>value-a[i]),v=c.map((value,i)=>value-a[i]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    for (const point of [a,b,c]) vertex(point,n);
  }
  function quad(a,b,c,d) {
    triangle(a,b,c);
    triangle(a,c,d);
  }
  function wellBand(a,b,c,d,z) {
    for (const point of [a,b,c,a,c,d]) {
      const radius=Math.hypot(point[0],point[1]);
      vertex(point,[-point[0]/radius,-point[1]/radius,z]);
    }
  }
  for (const side of [0,1]) {
    const angles=[alpha,Math.PI/4,Math.PI*.75,Math.PI-alpha]
      .flatMap((start,i,breaks)=>i===3?[start]:
        Array.from({length:40},(_,step)=>start+(breaks[i+1]-start)*step/40))
      .map(angle=>angle+side*Math.PI);
    let previous;
    for (const [i,angle] of angles.entries()) {
      const x=Math.cos(angle), y=Math.sin(angle);
      const outer=half/Math.max(Math.abs(x),Math.abs(y));
      const yOuter=i===0||i===angles.length-1?(side?-cut:cut):y*outer;
      const wallX=x*outer;
      const insetX=wallX*(half-.028)/half;
      const insetY=Math.abs(yOuter)<.20?yOuter:yOuter*(half-.028)/half;
      const points=[[insetX,insetY,.234],[x*rim,y*rim,.234],
        [x*(rim-.021),y*(rim-.021),.207],[x*(rim-.032),y*(rim-.032),.061],
        [wallX,yOuter,.202]];
      if (previous) {
        quad(previous[0],points[0],points[1],previous[1]);
        wellBand(previous[1],points[1],points[2],previous[2],.79);
        wellBand(previous[2],points[2],points[3],previous[3],.075);
        const old=previous[4],next=points[4];
        quad(old,next,points[0],previous[0]);
        quad([old[0],old[1],-.636],[next[0],next[1],-.636],next,old);
      }
      if (i===0||i===angles.length-1) {
        const [inset,lip,,floor,wall]=points;
        quad(inset,lip,floor,[inset[0],inset[1],.061]);
        quad(wall,inset,[inset[0],inset[1],.061],[wall[0],wall[1],.061]);
      }
      previous=points;
    }
  }
  return geometry(data);
}
const ppWell=deckWellGeometry();

function tonearmGeometry() {
  const data=[];
  const points=[[0,0,.360],[.100,-.74,.359],[.218,-1.62,.322],[-.135,-2.26,.283]];
  function center(t) {
    return points[0].map((_,i)=>(1-t)**3*points[0][i]+3*(1-t)**2*t*points[1][i]+
      3*(1-t)*t*t*points[2][i]+t**3*points[3][i]);
  }
  function vertex(i,j) {
    const t=i/42, u=j/22;
    const p=center(t), ahead=center(Math.min(1,t+.002)), behind=center(Math.max(0,t-.002));
    const dx=ahead[0]-behind[0],dy=ahead[1]-behind[1], length=Math.hypot(dx,dy);
    const angle=u*Math.PI*2;
    const n=[-dy/length*Math.cos(angle),dx/length*Math.cos(angle),Math.sin(angle)];
    const radius=.053-.012*t;
    data.push(...p.map((value,k)=>value+n[k]*radius),...n,u,t);
  }
  for (let i=0;i<42;i++) for (let j=0;j<22;j++) {
    vertex(i,j);vertex(i+1,j);vertex(i+1,j+1);
    vertex(i,j);vertex(i+1,j+1);vertex(i,j+1);
  }
  return geometry(data);
}
const lpArm=tonearmGeometry();
const anisotropy=gl.getExtension("EXT_texture_filter_anisotropic");
function createArtworkTexture() {
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  if (anisotropy) gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
    Math.min(8,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return texture;
}
let trackArt={cover:createArtworkTexture()}, spareTrackArt;
let trackTitle="SLOW CURRENT", artworkVersion=0;
let cassetteLabel=true;let recordAlpha=1;let recordColor=[.345,.352,.365];let format='cd',tint=[.905,.90,.89],dark=false,playing=false,openTarget=0,lidAngle=0,rx=.24,ry=-.25,rz=-.08,zoom=1,spin=0,aim={rx:.24,ry:-.25,inspectX:.14,inspectY:-.19,zoom:1,inspectZoom:1.30},sway=0,flipAngle=0,flipJob=null,artId='',drag=false,vx=0,vy=0,frame=0,lastTime=0;
const fallbackArtwork = new Map();
function artwork(id,url) {
  artId=id;
  const variation=id.includes('2')?1:id.includes('3')?2:0;
  let cached=fallbackArtwork.get(variation);
  if (!cached) {
    // A smooth placeholder: 256² upscales cleanly and paints 16× faster than 1024².
    const size=256, half=size/2;
    const surface=document.createElement('canvas');
    surface.width=surface.height=size;
    const context=surface.getContext('2d');
    const pixels=context.createImageData(size,size);
    const data=pixels.data;
    const palette=variation===1
      ? [[8,4,12],[100,3,22],[230,12,36],[249,170,159],[35,8,18],[8,4,12]]
      : [[4,5,12],[14,19,95],[40,67,235],[160,190,250],[245,238,216],[246,97,13],[169,12,23],[15,5,22],[4,5,12]];
    for (let y=0;y<size;y++) {
      const v=(y-half)/half;
      const wave=Math.sin(v*5)*1.8;
      for (let x=0;x<size;x++) {
        const u=(x-half)/half;
        const radius=Math.sqrt(u*u+v*v);
        const pixel=(y*size+x)*4;
        if (variation===2) {
          const shine=.5+.4*Math.sin(Math.atan2(v,u)*2+radius*.4);
          data[pixel]=190+60*shine;
          data[pixel+1]=151+68*shine;
          data[pixel+2]=67+80*shine;
        } else {
          const value=Math.sin(u*4+wave)+Math.cos(v*4+Math.sin(u*4)*2);
          const phase=value*2.8+radius*2+variation*2;
          const band=Math.pow(.5+.5*Math.sin(phase*2.2),9)*35;
          const t=(.5+.5*Math.sin(phase))*(palette.length-1);
          const k=Math.min(palette.length-2,Math.floor(t)), q=t-k;
          for (let channel=0;channel<3;channel++)
            data[pixel+channel]=palette[k][channel]*(1-q)+palette[k+1][channel]*q+band;
        }
        data[pixel+3]=255;
      }
    }
    context.putImageData(pixels,0,0);
    cached=surface;
    fallbackArtwork.set(variation,cached);
  }
  upload(cached);
  if (url) {
    const image=new Image();
    image.crossOrigin='anonymous';
    image.onload=()=>{if(artId===id)upload(image)};
    image.src=url;
  }
}
function upload(img, slot=trackArt) {
  if (slot===trackArt) artworkVersion++;
  slot.image=img;
  if (format==="tape") refreshTapeArtwork(slot);
  gl.bindTexture(gl.TEXTURE_2D,slot.cover);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
}
function refreshTapeArtwork(slot=trackArt) {
  if (!slot.image || slot.tapeImage===slot.image) return;
  slot.label ??= createArtworkTexture();
  makeLabel(slot.image,slot.label);
  slot.tapeImage=slot.image;
}
function makeLabel(img, label) {
  // The cover across the whole label, with the window for the reels cut out of it.
  const c=document.createElement('canvas');
  c.width=1536; c.height=768;
  const x=c.getContext('2d'), scale=1536/3.36;
  x.beginPath();
  x.roundRect(0,0,1536,768,34);
  x.clip();
  const width=img.naturalWidth||img.width, height=img.naturalHeight||img.height;
  const cropWidth=Math.min(width,height*2), cropHeight=Math.min(height,width/2);
  x.drawImage(img,(width-cropWidth)/2,(height-cropHeight)/2,cropWidth,cropHeight,0,0,1536,768);
  x.globalCompositeOperation='destination-out';
  x.beginPath();
  x.roundRect(768-1.37*scale,384+(.17-.37)*scale,2.74*scale,.74*scale,.37*scale);
  x.fill();
  gl.bindTexture(gl.TEXTURE_2D,label);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
}
function setTapeEngraving(title, slot=trackArt) {
  if (slot.labelTitle === title) return;
  slot.labelTitle = title;
  const inscription = Array.from(title.toUpperCase()).slice(0,48).join('');
  const paint = ctx => {
    cutText(ctx,inscription,102,512,96,914);
    cutText(ctx,'SIDE A   ·   TYPE I   ·   90 MIN',46,512,190,840);
  };
  if (slot.mark) slot.mark.upload(paint);
  else slot.mark=etching(1024,256,paint);
  if (slot===trackArt) artworkVersion++;
}

function prepareTrackArtwork(track) {
  if (!track.artworkImage || trackArt.image===track.artworkImage) return;
  const next=spareTrackArt??= {cover:createArtworkTexture()};
  if (next.image!==track.artworkImage) upload(track.artworkImage,next);
  if (format==='tape') {
    refreshTapeArtwork(next);
    setTapeEngraving(track.title,next);
  }
  return () => {
    spareTrackArt=trackArt;
    trackArt=next;
    artId=track.id;
    trackTitle=track.title;
    if (format==='tape') {
      refreshTapeArtwork();
      setTapeEngraving(trackTitle);
    }
    artworkVersion++;
  };
}
artwork('demo-1');
const opaque=[], transparent=[], meshPool=[];
let cutNow=null, solidNow=false;
let usedMeshes=0;
function mesh(g,m,color,kind=0,mark=null) {
  const image=mark?.tex||(kind===6?trackArt.label:trackArt.cover);
  const entry=meshPool[usedMeshes] ?? (meshPool[usedMeshes]={});
  usedMeshes++;
  entry.g=g;
  entry.m=m;
  entry.color=color;
  entry.kind=kind;
  entry.mark=mark;
  entry.cut=cutNow;
  entry.solid=solidNow;
  entry.image=image;
  (color[3]<1?transparent:opaque).push(entry);
}
function B(parent,x,y,z,w,h,d,color,kind=0){mesh(box,mul(parent,mul(T(x,y,z),S(w,h,d))),color,kind)}
function C(parent,x,y,z,r,d,g,color,kind=0,angle=0){mesh(g,mul(parent,mul(T(x,y,z),mul(R(0,0,angle),S(r,r,d)))),color,kind)}
function plate(root,x,y,z,width,height,mark,back=false,color=tint4()) {
  const p=mul(root,mul(T(x,y,z),R(0,back?Math.PI:0,0)));
  mesh(rounded,mul(p,S(width,height,.026)),color,0);
  mesh(labelPlane,mul(p,mul(T(0,0,.0138),S(width*.97,height*.92,1))),color,9,mark);
}
function cdLid(root) {
  return mul(root,mul(T(-1.86,0,.16),mul(R(0,-lidAngle,0),T(1.86,0,0))));
}

function turntablePose(root) {
  return mul(root,R(-.91,0,0));
}

function dustCoverPose(deck, angle=coverAngle) {
  return mul(deck,mul(T(0,1.92,.425),mul(R(-angle,0,0),T(0,-1.98,.02))));
}

function holderBounds(root) {
  const bounds = format === 'cd' ?
    [[root, 2, 1.72, .19], [cdLid(root), 1.88, 1.70, .13]] :
    [[root, 1.89, format === 'vinyl' ? 1.89 : 1.19, .28]];
  if (format==='vinyl' && withTurntable) {
    const deck=turntablePose(root);
    const spec=deckSpecs[turntableModel];
    bounds.splice(0,1,[mul(deck,T(0,0,-.12)),spec.width*.5,spec.depth*.5,turntableModel==='e12'?.64:.57]);
    if (turntableModel==='lp70') {
      bounds.push([dustCoverPose(deck,0),2.39,1.98,.17],
        [dustCoverPose(deck,LP70_OPEN),2.39,1.98,.17]);
    }
  }
  return bounds;
}

function fitModel(root, focalX, focalY, preferredDistance) {
  const bounds=holderBounds(root);
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for (const [matrix, halfWidth, halfHeight, halfDepth] of bounds) {
    const radiusX=Math.abs(matrix[0])*halfWidth+Math.abs(matrix[4])*halfHeight+Math.abs(matrix[8])*halfDepth;
    const radiusY=Math.abs(matrix[1])*halfWidth+Math.abs(matrix[5])*halfHeight+Math.abs(matrix[9])*halfDepth;
    minX=Math.min(minX,matrix[12]-radiusX);
    maxX=Math.max(maxX,matrix[12]+radiusX);
    minY=Math.min(minY,matrix[13]-radiusY);
    maxY=Math.max(maxY,matrix[13]+radiusY);
  }
  const shiftX=-(minX+maxX)/2;
  const shiftY=(miniFraming?.11:.18)-(minY+maxY)/2;
  const margin=miniFraming?.81:.92;
  let distance = preferredDistance;
  for (const [m,halfWidth,halfHeight,halfDepth] of bounds) {
    // Project each signed side of the view frustum directly against the oriented box.
    for (const sign of [-1,1]) {
      const horizontal=sign*focalX/margin, vertical=sign*focalY/margin;
      const side=m[14]+horizontal*(m[12]+shiftX)+
        Math.abs(m[2]+horizontal*m[0])*halfWidth+
        Math.abs(m[6]+horizontal*m[4])*halfHeight+
        Math.abs(m[10]+horizontal*m[8])*halfDepth;
      const top=m[14]+vertical*(m[13]+shiftY)+
        Math.abs(m[2]+vertical*m[1])*halfWidth+
        Math.abs(m[6]+vertical*m[5])*halfHeight+
        Math.abs(m[10]+vertical*m[9])*halfDepth;
      distance=Math.max(distance,side,top);
    }
  }
  root[12] += shiftX;
  root[13] += shiftY;
  return distance;
}

const WHITE=[.905,.90,.89,1], ASH=[.345,.352,.365,1];
const tint4=()=>[...tint,1];
const mixed=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// ---- Where the casts are broken ----------------------------------------------------------
function within(cut,solid,paint) {
  const before=[cutNow,solidNow];
  cutNow=cut; solidNow=solid;
  paint();
  [cutNow,solidNow]=before;
}
// A body's break, for the body as it stands now. `reach` may narrow it to one part of the
// body: from and to along its depth, and `band` for the width of a frame.
function brokenAt(body,r,at,x,y,scale,far,reach,crystals=[]) {
  const z=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];
  const world=mul(body,[...x.map(v=>v*scale),0,...y.map(v=>v*scale),0,...z.map(v=>v*scale),0,...at,1]);
  const deep=v=>(v-at[2])/scale;
  return {kind:r,world,place:inverseSimilar(world),scale:Math.hypot(world[0],world[1],world[2]),
    far:[far[0]/scale,far[1]/scale],body:[r.edge?far[0]/scale/2:0,deep(reach.from),deep(reach.to),(reach.band||0)/scale],
    beams:crystals.length?new Float32Array(crystals.flat()):null,count:crystals.length};
}
function breakOf(name,body,reach={}) {
  const r=relics?.[name];
  return r?brokenAt(body,r,r.at,r.x,r.y,r.scale,r.body,{from:r.from,to:r.to,...reach},reach.bare?[]:r.crystals):null;
}
// A small chip in the rim of a disc.
function chip(disc,radius,thick,angle,scale) {
  const c=Math.cos(angle), s=Math.sin(angle), r=relics?.chip;
  return r?brokenAt(disc,r,[c*radius,s*radius,thick/2],[-s,c,0],[-c,-s,0],scale,[radius*1.2,radius*1.2],{from:thick/2,to:-thick/2}):null;
}
// ---- What shades what --------------------------------------------------------------------
const shades=[];
function plateShade(m,x,y,z,halfWidth,halfHeight,radius,hole=null,strength=1,least=.006) {
  const s=Math.hypot(m[0],m[1],m[2]), c=positionOnModel(m,x,y,z);
  shades.push(...c,halfWidth*s,m[0]/s,m[1]/s,m[2]/s,halfHeight*s,m[4]/s,m[5]/s,m[6]/s,radius*s,
    ...(hole?[hole[0]*s,hole[1]*s,hole[2]*s,hole[3]*s]:[0,0,0,0]),hole?hole[4]*s:0,least,strength,0);
}
function rodShade(m,a,b,radius,strength=1,least=.02) {
  const s=Math.hypot(m[0],m[1],m[2]);
  shades.push(...positionOnModel(m,...a),radius*s,...positionOnModel(m,...b),-1,0,0,0,0,0,0,0,0,0,least,strength,0);
}
// Six numbers of four for every shape and light: see open… in the shader. For a plate how far
// it is, where it is crossed (x and y), its size and softness, its hole, and the rest.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function aimed(s,light,soft) {
  const a=s.slice(0,3), b=s.slice(4,7), [holeRound,least,strength]=s.slice(16,19);
  if (s[7]<0) {
    const u=b.map((v,k)=>v-a[k]), uu=dot(u,u), ul=dot(u,light);
    return [...a,s[3], ...u,ul, ...light,1/uu, 0,-1,0,soft, 0,0,0,0, 0,least,strength,1/Math.max(uu-ul*ul,1e-5)];
  }
  const v=s.slice(8,11), n=[b[1]*v[2]-b[2]*v[1],b[2]*v[0]-b[0]*v[2],b[0]*v[1]-b[1]*v[0]], ln=dot(light,n), d=Math.abs(ln)<1e-3?1e-3:ln;
  const far=[...n.map(c=>-c/d),dot(a,n)/d], cross=side=>{const along=dot(light,side);return [side[0],side[1],side[2],-dot(a,side)].map((c,k)=>c+along*far[k])};
  return [...far, ...cross(b), ...cross(v), s[3],s[7],s[11],soft/Math.max(.4,Math.abs(ln)), ...s.slice(12,16), holeRound,least,strength,0];
}
// Can this shape shade any point of a part of the model at all? The part is a box: its middle
// (x, y, z) and its matrix m with half its size along every axis.
function touches(shape,x,y,z,m,half) {
  if (shape[13]<0) return true;
  let most=0, soft=0;
  for (let at=0;at<12;at+=4) {
    const a=shape[at], b=shape[at+1], c=shape[at+2], middle=a*x+b*y+c*z+shape[at+3];
    const reach=Math.abs(a*m[0]+b*m[1]+c*m[2])*half[0]+Math.abs(a*m[4]+b*m[5]+c*m[6])*half[1]+Math.abs(a*m[8]+b*m[9]+c*m[10])*half[2];
    if (at===0) {
      most=middle+reach;
      if (most<=shape[21]) return false;
      soft=most*shape[15]+.003;
    } else if (Math.abs(middle)-reach>=shape[at===4?12:13]+soft) return false;
  }
  return true;
}
let lampShapes=[], skyShapes=[];
const picked=new Float32Array(240);
function pick(p,shapes,kept,count,data,m,g) {
  const [a,b,c]=g.middle, x=m[0]*a+m[4]*b+m[8]*c+m[12], y=m[1]*a+m[5]*b+m[9]*c+m[13], z=m[2]*a+m[6]*b+m[10]*c+m[14];
  let mask=0, n=0;
  for (let i=0;i<shapes.length;i++) if (touches(shapes[i],x,y,z,m,g.half)) {mask|=1<<i;n++}
  if (p[kept]===mask) return;
  p[kept]=mask;
  gl.uniform1i(p.at(count),n);
  if (!n) return;
  for (let i=0,k=0;i<shapes.length;i++) if (mask>>i&1) picked.set(shapes[i],24*k++);
  gl.uniform4fv(p.at(data),picked,0,n*24);
}
function shadeObject(p,object) {
  pick(p,lampShapes,'lamps','uLamps','uLampShade',object.m,object.g);
  pick(p,skyShapes,'skies','uSkies','uSkyShade',object.m,object.g);
}
const cdTray=slab(outline(rectangle(3.70,3.34),.06),round(1.572,.068,0),-.164,.112,{bevel:.018,deep:.142});
const cdLidFrame=slab(outline(rectangle(3.70,3.34),.06),outline(rectangle(3.40,3.04),.04),.128,.190,{bevel:.014});
function cdCase(root) {
  // A thick tray with a round well for the disc. The lid is a plaster frame around a clear sheet.
  const body=tint4(), seam=[...mixed(tint,[0,0,0],.42),1], tray=breakOf('cd',root);
  within(tray,true,()=>mesh(cdTray,root,body,0));
  within(tray,false,()=>{
    C(root,.068,0,-.0325,1.60,.004,platter,body,0);
    B(root,-1.652,0,.1121,.013,3.28,.0016,seam,0);
  });
  mesh(labelPlane,mul(root,mul(T(-1.37,-1.50,.1126),S(.44,.11,1))),body,9,discMark);
  const retainer=mul(root,T(.068,0,.030));
  C(retainer,0,0,0,.214,.044,spindleCore,body,0);
  for(let i=0;i<6;i++) {
    const finger=mul(retainer,R(0,0,i*Math.PI/3));
    mesh(rounded,mul(finger,mul(T(.157,0,.014),S(.092,.061,.056))),body,0);
  }
  const lid=cdLid(root);
  within(breakOf('cd',lid,{from:.190,to:.128,band:.158,bare:true}),true,()=>mesh(cdLidFrame,lid,body,0));
  within(breakOf('cd',lid,{bare:true}),false,()=>B(lid,0,0,.160,3.41,3.05,.006,[1,1,1,.99],5));
  for(const side of [-1,1]) {
    const hinge=mul(root,mul(T(-1.86,side*1.31,.158),R(Math.PI/2,0,0)));
    C(hinge,0,0,0,.072,.285,hingePin,body,0);
  }
  plateShade(lid,0,0,.128,1.85,1.67,.06,[0,0,1.70,1.52,.04]);
  plateShade(root,0,0,.112,1.85,1.67,.06,[.068,0,1.572,1.572,1.572]);
}

function cdDisc(root, angle) {
  const disc=mul(root,R(0,0,angle)), bite=chip(disc,1.535,.052,-2.25,.40);
  within(bite,true,()=>C(disc,0,0,0,1.535,.052,opticalSubstrate,WHITE,0));
  within(bite,false,()=>{
    C(disc,0,0,.0265,1.478,.005,cdPrint,[1,1,1,1],1);
    C(disc,0,0,-.0265,1.500,.004,cdData,WHITE,8);
  });
  C(disc,0,0,.026,.352,.014,hub,WHITE,0);
  C(disc,0,0,.030,.300,.012,spoolLip,WHITE,0);
  plateShade(root,0,0,0,1.535,1.535,1.535,[0,0,.16,.16,.16]);
}

function deckControl(deck, x, y, radius, color) {
  C(deck,x,y,.060,radius,.075,hingePin,color,0);
}

function tonearmPose(deck,x,y,pivotHeight) {
  return mul(deck,mul(T(x,y,pivotHeight),mul(R(0,0,armYaw),R(armPitch,0,0))));
}

function pp2Deck(deck) {
  // One block of plaster with a round well and a joint sawn through it.
  const body=WHITE, dark=ASH, {width,depth}=deckSpecs.pp2, cut=breakOf('pp2',deck);
  within(cut,true,()=>{
    B(deck,0,0,-.288,width-.003,depth-.003,.696,body,0);
    mesh(ppWell,deck,body,0);
  });
  C(deck,0,0,.081,.575,.052,platter,dark,0);
  C(deck,0,0,.117,.0415,.10,hingePin,body,0);
  for (const [x,radius] of [[1.49,.066],[1.79,.092]]) {
    C(deck,x,-1.70,.237,radius+.013,.012,hingePin,mixed(body,dark,.35),0);
    C(deck,x,-1.70,.268,radius,.070,hingePin,body,0);
    rodShade(deck,[x,-1.70,.20],[x,-1.70,.29],radius,1,.03);
  }
  B(deck,1.49,-1.70,.304,.009,.099,.006,dark,0);
  const rear=mul(deck,mul(T(0,depth*.5,-.34),R(-Math.PI/2,0,0)));
  for (const x of [.58,1.02]) {
    C(rear,x,0,.002,.141,.009,hingePin,mixed(body,dark,.35),0);
    C(rear,x,0,.012,.076,.020,hub,dark,0);
  }
  C(rear,1.39,0,.004,.037,.008,hingePin,dark,0);
  mesh(rounded,mul(rear,mul(T(1.76,0,.004),S(.143,.040,.011))),dark,0);
  plateShade(deck,0,0,.234,width/2,depth/2,.02,[0,0,1.908,1.908,1.908]);
}

function e1Deck(deck) {
  const body=WHITE, dark=ASH, middle=mixed(WHITE,ASH,.55);
  const {width,depth,record:[x,y]}=deckSpecs.e12, cut=breakOf('e12',deck);
  within(cut,true,()=>{
    mesh(e1Plinth,mul(deck,T(0,0,-.097)),body,0);
    B(deck,0,0,-.101,width-.040,depth-.040,.196,body,0);
  });
  within(cut,false,()=>{
    for (const [fx,fy] of [[1.94,-1.46],[.10,1.40],...(cut?[]:[[-1.92,-1.46]])]) {
      C(deck,fx,fy,-.216,.197,.074,hingePin,middle,0);
      C(deck,fx,fy,-.271,.201,.065,hingePin,dark,0);
    }
  });
  C(deck,x,y,.062,.69,.126,platter,dark,0);
  const surface=mul(deck,mul(T(x,y,0),R(0,0,spin)));
  C(surface,0,0,.095,1.828,.039,platterRing,dark,0);
  C(surface,0,0,.130,1.854,.168,e1Rim,middle,0);
  C(surface,0,0,.207,1.85,.006,platter,middle,0);
  C(deck,x,y,.228,.039,.117,hingePin,body,0);

  const mount=mul(deck,T(1.80,1.37,0));
  C(mount,0,0,.038,.263,.064,hingePin,middle,0);
  C(mount,0,0,.104,.203,.094,hingePin,body,0);
  C(mount,0,0,.242,.121,.226,hingePin,body,0);
  const arm=tonearmPose(deck,1.80,1.37,.343);
  const spindle=mul(arm,R(Math.PI/2,0,0));
  C(spindle,0,0,1.16,.046,2.37,hingePin,body,0);
  C(spindle,0,0,-.169,.090,.251,hingePin,body,0);
  C(spindle,0,0,-.348,.148,.237,hingePin,dark,0);
  const gimbal=mul(mount,mul(T(0,0,.343),R(0,Math.PI/2,0)));
  C(gimbal,0,0,0,.150,.241,hingePin,body,0);
  const cartridge=mul(arm,mul(T(0,-2.40,-.018),R(0,0,-.14)));
  mesh(rounded,mul(cartridge,S(.168,.269,.072)),body,0);
  B(cartridge,0,-.046,-.053,.126,.149,.053,dark,0);
  B(cartridge,.121,.020,.004,.130,.027,.022,body,0);
  B(cartridge,0,-.105,-.084,.008,.041,.013,dark,0);
  B(mount,.120,-.77,.111,.062,.092,.205,body,0);
  plateShade(deck,x,y,.21,1.852,1.852,1.852);
  rodShade(arm,[0,.40,0],[0,-2.36,0],.046);
  rodShade(cartridge,[0,.13,-.02],[0,-.13,-.02],.085);
  rodShade(mount,[0,0,.06],[0,0,.46],.15,1,.05);
}

function turntable(root) {
  const deck=turntablePose(root);
  if (turntableModel==='pp2') {
    pp2Deck(deck);
    return;
  }
  if (turntableModel==='e12') {
    e1Deck(deck);
    return;
  }
  const {width,depth,record:[platterX,platterY]}=deckSpecs.lp70;
  const body=WHITE, dark=ASH, middle=mixed(WHITE,ASH,.55), cut=breakOf('lp70',deck);
  within(cut,true,()=>{
    mesh(lpBody,deck,body,0);
  });
  within(cut,false,()=>{
    for (const x of [-width*.38,width*.38]) for (const y of [-depth*.37,depth*.37]) if (!cut || x>0 || y>0)
      C(deck,x,y,-.375,.229,.150,hingePin,dark,0);
  });
  C(deck,platterX,platterY,.083,1.889,.056,platterRing,middle,0);
  C(deck,platterX,platterY,.132,1.860,.090,platter,body,0);
  C(deck,platterX,platterY,.186,1.806,.032,platter,dark,0);
  C(deck,platterX,platterY,.244,.0415,.158,hingePin,body,0);

  const cover=dustCoverPose(deck);
  mesh(rounded,mul(cover,mul(T(0,0,.102),S(4.78,3.96,.026))),[1,1,1,.99],5);
  mesh(coverEdge,cover,[1,1,1,.99],5);
  for (const x of [-1.61,1.61]) mesh(rounded,mul(deck,mul(T(x,1.91,.21),S(.34,.23,.40))),body,0);
  const armX=1.64, armY=1.31;
  C(deck,armX,armY,.087,.30,.10,hingePin,middle,0);
  C(deck,armX,armY,.154,.253,.126,hingePin,body,0);
  C(deck,armX,armY,.266,.131,.165,hingePin,body,0);
  const base=mul(deck,T(armX,armY,0));
  const arm=mul(tonearmPose(deck,armX,armY,.36),T(0,0,-.36));
  mesh(lpArm,arm,body,0);
  const pivotAxle=mul(base,mul(T(0,0,.285),R(0,Math.PI/2,0)));
  for (const side of [-1,1]) C(pivotAxle,0,0,side*.15,.051,.038,hingePin,middle,0);
  B(base,.10,-1.04,.166,.106,.102,.27,body,0);
  B(base,.10,-1.04,.293,.177,.087,.053,body,0);
  const headshell=mul(arm,mul(T(-.152,-2.28,.282),R(0,0,-.47)));
  mesh(rounded,mul(headshell,S(.194,.292,.092)),body,0);
  mesh(rounded,mul(headshell,mul(T(0,-.057,-.058),S(.136,.166,.044))),dark,0);
  B(headshell,.098,-.005,.011,.183,.024,.023,body,0);
  B(headshell,0,-.113,-.093,.012,.045,.012,dark,0);
  for (const [x,color] of [[1.32,body],[1.72,body],[2.12,body]]) deckControl(deck,x,-1.60,.085,color);
  mesh(labelPlane,mul(deck,mul(T(1.72,-1.61,.0372),S(1.28,.32,1))),[...ASH.slice(0,3),.94],12,lpControls);
  const rear=mul(deck,mul(T(0,depth*.5+.002,-.13),R(-Math.PI/2,0,0)));
  for (const x of [.76,1.02]) C(rear,x,0,.014,.070,.026,hub,dark,0);
  B(rear,1.40,0,.014,.16,.052,.031,dark,0);
  C(rear,1.79,0,.017,.067,.029,hub,dark,0);
  plateShade(deck,platterX,platterY,.20,1.87,1.87,1.87);
  rodShade(arm,[0,.06,.36],[.150,-1.18,.342],.050);
  rodShade(arm,[.150,-1.18,.342],[-.135,-2.26,.283],.044);
  rodShade(headshell,[0,.12,-.01],[0,-.14,-.03],.095);
  rodShade(base,[0,0,.05],[0,0,.36],.15,1,.05);
  for (const x of [1.32,1.72,2.12]) rodShade(deck,[x,-1.60,.03],[x,-1.60,.09],.085,1,.03);
}
const lpBody=slab(outline(rectangle(deckSpecs.lp70.width,deckSpecs.lp70.depth),.10),null,-.31,.0365,{bevel:.022});

function vinyl(root, angle) {
  const pressing=mul(root,R(0,0,angle)), color=[...recordColor,1], bite=chip(pressing,1.82,.033,-2.05,.50);
  within(bite,true,()=>C(pressing,0,0,0,1.82,.033,vinylPressing,color,3));
  for(const side of [-1,1]) {
    const face=mul(pressing,mul(T(0,0,side*.017),R(0,side<0?Math.PI:0,0)));
    C(face,0,0,0,.608,.004,recordPaper,[1,1,1,1],-1);
    // The writing in the runout, between the label and the recording.
    mesh(etchedCollar,mul(face,mul(T(0,0,-.0035),S(.765,.765,.004))),color,9,recordMark);
  }
  plateShade(root,0,0,0,1.82,1.82,1.82);
}
const reelAngles=[0,0], reelRadii=[.69,.52];
const tapeStocks={oxide:[.42,.31,.25,1],graphite:[.30,.31,.33,1],copper:[.66,.43,.31,1]};
let tapeOxide=tapeStocks.oxide;
const tapeShell=slab(outline(rectangle(3.75,2.38),.15),outline(rectangle(2.62,.62),.3099,24),-.212,.212,{bevel:.024,deep:.075});
const tapeFoot=slab(outline([[-1.29,-1.10],[1.29,-1.10],[1.15,-.715],[-1.15,-.715]],.05),null,.205,.246,{bevel:.014});

function cassette(root, radii, angles) {
  // A solid cassette. The window is cut right through, so the reels are seen turning.
  const body=tint4(), sunk=[...mixed(tint,[0,0,0],.45),1], cut=breakOf('tape',root), bare=breakOf('tape',root,{bare:true});
  within(cut,true,()=>mesh(tapeShell,root,body,0));
  within(bare,false,()=>{
    B(root,0,0,0,3.40,1.90,.008,[...mixed(tint,[0,0,0],.10),1],0);
    for(const side of [-1,1]) {
      const face=mul(root,R(0,side<0?Math.PI:0,0));
      if(cassetteLabel) {
        mesh(labelPlane,mul(face,mul(T(0,.17,.2128),S(3.36,1.68,1))),[1,1,1,1],6);
        plate(root,0,.812,.222*side,2.74,.205,trackArt.mark,side<0);
      }
      mesh(tapeFoot,face,body,0);
      for(const [x,y,r] of [[-.80,-.93,.062],[.80,-.93,.062],[-.42,-.965,.038],[.42,-.965,.038]]) C(face,x,y,.2462,r,.0014,hingePin,sunk,0);
      for(const x of [-1.68,1.68]) for(const y of [-1.01,1.01]) {
        C(face,x,y,.2125,.078,.012,hingePin,body,0);
        const slot=mul(face,mul(T(x,y,.2192),R(0,0,x*y*.29)));
        B(slot,0,0,0,.086,.013,.002,sunk,0);
        B(slot,0,0,0,.013,.086,.002,sunk,0);
      }
      plateShade(face,0,0,.165,1.875,1.19,.15,[0,0,1.31,.31,.31]);
    }
  });
  for(const [i,x] of [-.82,.82].entries()) {
    const radius=radii[i], angle=angles[i];
    within(bare,false,()=>C(root,x,0,0,radius,.150,circle,tapeOxide,8,angle));
    for(const side of [-1,1]) {
      const z=side*.083;
      C(root,x,0,z,.400,.022,reel,body,0,angle);
      C(root,x,0,z*1.50,.300,.052,reel,body,0,angle);
      for(let k=0;k<6;k++) {
        const finger=mul(root,mul(T(x,0,z*1.52),R(0,0,k*Math.PI/3+angle)));
        mesh(rounded,mul(finger,mul(T(.178,0,0),S(.105,.060,.046))),body,0);
      }
      plateShade(root,x,0,side*.075,radius,radius,radius,null,.9,.01);
    }
  }
}
let boundGeometry, boundTexture, boundCut;
// Where a break is on the canvas: the box around it, as a rectangle of points.
function placeOf(cut) {
  const {low,span}=cut.kind, {projection:P,distance,presentation:[size,x0,y0],width,height}=view;
  let left=1e9, right=-1e9, bottom=1e9, top=-1e9;
  for (let i=0;i<8;i++) {
    const [x,y,z]=positionOnModel(cut.world,low[0]+span[0]*(i&1),low[1]+span[1]*(i>>1&1),low[2]+span[2]*(i>>2)), w=distance-z;
    if (w<.2) return [0,0,width,height];
    const u=((P[0]*x/w)*size+x0)*.5+.5, v=((P[5]*y/w)*size+y0)*.5+.5;
    left=Math.min(left,u); right=Math.max(right,u); bottom=Math.min(bottom,v); top=Math.max(top,v);
  }
  const x=Math.max(0,Math.floor(left*width)-2), y=Math.max(0,Math.floor(bottom*height)-2);
  return [x,y,Math.max(0,Math.min(width,Math.ceil(right*width)+2)-x),Math.max(0,Math.min(height,Math.ceil(top*height)+2)-y)];
}
function drawHollow(object) {
  gl.scissor(...placeOf(object.cut));
  drawMesh(object,hollow);
}
function drawMesh(object,p=object.cut?broken:plain) {
  const {image,cut}=object;
  use(p);
  if (boundTexture!==image) {
    gl.bindTexture(gl.TEXTURE_2D,image);
    boundTexture=image;
  }
  if (object.mark) gl.uniform2fv(p.at('uEtchStep'),object.mark.step);
  if (cut) {
    if (boundCut!==cut) {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_3D,cut.kind.field);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_3D,cut.kind.light);
      gl.activeTexture(gl.TEXTURE0);
      boundCut=cut;
    }
    if (p.cut!==cut) {
      gl.uniformMatrix4fv(p.at('uPlace'),false,cut.place);
      gl.uniform3fv(p.at('uLow'),cut.kind.low);
      gl.uniform3fv(p.at('uSpan'),cut.kind.span);
      gl.uniform4fv(p.at('uBody'),cut.body);
      gl.uniform2fv(p.at('uFar'),cut.far);
      gl.uniform1f(p.at('uScale'),cut.scale);
      gl.uniform1i(p.at('uBeams'),cut.count);
      if (cut.beams) gl.uniform4fv(p.at('uBeam'),cut.beams);
      p.cut=cut;
    }
    gl.uniform1f(p.at('uSolid'),object.solid?1:0);
  }
  if (boundGeometry!==object.g.buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER,object.g.buffer);
    for (let i=0;i<attrs.length;i++) {
      gl.enableVertexAttribArray(attrs[i]);
      gl.vertexAttribPointer(attrs[i],i===2?2:3,gl.FLOAT,false,32,i===0?0:i===1?12:24);
    }
    boundGeometry=object.g.buffer;
  }
  gl.uniformMatrix4fv(p.at('uModel'),false,object.m);
  gl.uniform4fv(p.at('uColor'),object.color);
  gl.uniform3fv(p.at('uAlbedo'),plasterOf(object));
  gl.uniform1f(p.at('uKind'),object.kind);
  if (object.kind!==4 && object.kind!==5) shadeObject(p,object);
  gl.drawArrays(gl.TRIANGLES,0,object.g.count);
}
// In the dark rooms everything is cast in the plaster of their walls (gallery.js): dark all over, what was
// paler than the rest still a little paler, and a dyed cast keeps its dye. Only the lettering on the
// casts turns the other way round, so that it can be read. In the light rooms it takes their pigment.
let night=0, deepPlaster=[.0730,.0716,.0692], palePlaster=[1,1,1];
function plasterOf({color,kind}) {
  const day=color.slice(0,3).map(c=>Math.pow(c,2.2));
  if (palePlaster[0]!==1&&kind!==12) { const own=Math.min(1,Math.max(0,1-Math.min(...day)/Math.max(...day,1e-4)-.14)/.2); day.forEach((c,i)=>{day[i]=c*(1+(palePlaster[i]-1)*(1-own));}); }
  if (!night) return day;
  const bright=Math.max(.25*day[0]+.65*day[1]+.10*day[2],1e-4), deep=Math.pow(bright/.785,.6);
  const dye=1.7*Math.min(1,Math.max(0,1-Math.min(...day)/Math.max(...day,1e-4)-.14)/.2);     // a grey one has none
  return day.map((c,i)=>c+((kind===12?.30:deepPlaster[i]*deep*Math.pow(c/bright,dye))-c)*night);
}
let frameSink, canPresent, view=null;
let minimumRenderSize = 0;
let maximumRenderSize = hardwareLimit;
let suspended=false;
let groundShadow=true;
let miniFraming = false;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function createFrame(size, supersampled) {
  // Resolve supersampling and swizzle to top-down, premultiplied BGRA before readback.
  const vertex = shader(gl.VERTEX_SHADER, `
    in vec2 position;
    out vec2 uv;
    void main() { uv = position*.5+.5; gl_Position = vec4(position,0.,1.); }
  `);
  const fragment = shader(gl.FRAGMENT_SHADER, `
    in vec2 uv;
    out vec4 color;
    uniform sampler2D model;
    uniform float texel, stageHeight;
    void main() {
      if (uv.y>stageHeight) { color=vec4(0.); return; }
      vec2 p = vec2(uv.x, 1.-uv.y/stageHeight);
      ${supersampled ? `
        vec4 sum = vec4(0.);
        for (int y=-1; y<=1; ++y)
          for (int x=-1; x<=1; ++x)
            sum += texture(model, p+vec2(float(x),float(y))*texel);
        color = (sum/9.).bgra;
      ` : 'color = texture(model,p).bgra;'}
    }
  `);
  const blit = gl.createProgram();
  gl.attachShader(blit, vertex);
  gl.attachShader(blit, fragment);
  gl.linkProgram(blit);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(blit, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(blit));
  const position = gl.getAttribLocation(blit, 'position');
  const uniform = Object.fromEntries(['model', 'texel', 'stageHeight']
    .map(name => [name, gl.getUniformLocation(blit, name)]));
  const triangle = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  function makeTexture(width, height) {
    const target = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return target;
  }
  const model = makeTexture(1, 1);
  const output = makeTexture(size, size);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,output,0);
  const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!complete) throw new Error('Incomplete artwork framebuffer');

  let width = 0, height = 0, pixels;
  return {
    present(destination, stageHeight) {
      gl.bindTexture(gl.TEXTURE_2D, model);
      if (width !== canvas.width || height !== canvas.height) {
        width = canvas.width;
        height = canvas.height;
        gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGBA,0,0,width,height,0);
      } else {
        gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,width,height);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.viewport(0,0,size,size);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(blit);
      gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
      gl.uniform1i(uniform.model,0);
      gl.uniform1f(uniform.texel,1/(size*3));
      gl.uniform1f(uniform.stageHeight,stageHeight);
      gl.drawArrays(gl.TRIANGLES,0,3);
      if (!attrs.includes(position)) gl.disableVertexAttribArray(position);
      try {
        gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels || destination);
      } catch {
        pixels = new Uint8Array(size*size*4);
        gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      } finally {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        activeProgram=null;
      }
      if (pixels) destination.set(pixels);
    },
  };
}

let handoff, queuedHandoff, playbackTimeline;
let appearance, queuedAppearance;
const DEFAULT_INSPECT_ZOOM=1.30;
let inspectionEnabled=false, inspecting=false, inspection=0, inspectX=.14, inspectY=-.19, inspectZoom=DEFAULT_INSPECT_ZOOM;
let alignInspection=false, inspectionAlignment=0;
let turntableModel="pp2", withTurntable=false;
const LP70_OPEN=1.17;
let coverOpen=true, coverAngle=LP70_OPEN;
const caseHinge={speed:0}, dustHinge={speed:0};
let armCue=0, armYaw=0, armPitch=0, armProgress=0, armEngaged=false;
// The finishes are dyed plaster, named after the stones they look like.
const shellTints={crystal:[.905,.90,.89],smoke:[.345,.352,.365],rose:[.86,.69,.69],
  ice:[.62,.76,.83],amber:[.86,.72,.52],jade:[.60,.75,.67],violet:[.71,.65,.80]};
let finishTarget, finishFrom, finishElapsed=0;

function setPreferences(p, {animate=false}={}) {
  if (!animate || reducedMotion.matches) {
    appearance=queuedAppearance=undefined;
    applyPreferences(p,false);
    return;
  }
  // A rapid selection replaces the destination until the model has passed the midpoint.
  if (appearance && !appearance.incoming) appearance.next=p;
  else queuedAppearance=p;
}

function applyPreferences(p, animate) {
  const nextDeck=Object.hasOwn(deckSpecs,p.turntable)?p.turntable:'pp2';
  const newHolder=p.format!==format || (p.format==='vinyl'&&nextDeck!==turntableModel);
  cassetteLabel=p.cassetteLabel!==false;
  coverBeforeClick=undefined;
  turntableModel=nextDeck;
  const nextRecord=p.vinylColor&&/^#[0-9a-f]{6}$/i.test(p.vinylColor)?
    [1,3,5].map(i=>parseInt(p.vinylColor.slice(i,i+2),16)/255):
    shellTints.smoke;
  const nextAlpha=1;
  const nextTint=shellTints[p.color]||shellTints.crystal;
  const nextOxide=tapeStocks[p.ribbonColor]||tapeStocks.oxide;
  finishTarget=[...nextRecord,nextAlpha,...nextTint,...nextOxide.slice(0,3)];
  finishFrom=[...recordColor,recordAlpha,...tint,...tapeOxide.slice(0,3)];
  finishElapsed=animate&&!newHolder?0:.18;
  applyFinish(finishElapsed);
  if (newHolder) {
    inspecting=false;
    inspection=0;
    alignInspection=false;
    inspectionAlignment=0;
    if (p.format!==format) {
      openTarget=0;
      lidAngle=0;
      caseHinge.speed=0;
      resetPose(p.format);
    }
    coverAngle=nextDeck==='lp70'&&coverOpen?LP70_OPEN:0;
    dustHinge.speed=0;
    armCue=0;
    armEngaged=false;
  }
  format=p.format;
  if (format==='tape') {
    refreshTapeArtwork();
    setTapeEngraving(trackTitle);
  }
  dark=p.ambient||p.bg==='midnight';
  artworkVersion++;
}

function applyFinish(elapsed) {
  const fraction=smoothRange(0,.18,elapsed);
  const values=finishFrom.map((value,index)=>value+(finishTarget[index]-value)*fraction);
  recordColor=values.slice(0,3);
  recordAlpha=values[3];
  tint=values.slice(4,7);
  tapeOxide=[...values.slice(7,10),1];
}

function resetPose(nextFormat=format) {
  rx=.24; ry=-.25; rz=-.08;
  inspectX=.14; inspectY=-.19; inspectZoom=DEFAULT_INSPECT_ZOOM;
  zoom=nextFormat==='vinyl'&&!withTurntable?1.23:1;
  syncAim();
  vx=vy=0;
}

function advanceAppearance(dt, swapping) {
  if (!appearance && queuedAppearance && !swapping) {
    const next=queuedAppearance;
    queuedAppearance=undefined;
    if (next.format!==format || (format==='vinyl'&&next.turntable!==turntableModel))
      appearance={next,time:0,incoming:false};
    else applyPreferences(next,true);
  }
  if (!appearance) return;
  appearance.time+=dt;
  if (!appearance.incoming && appearance.time>=.17) {
    appearance.time=.17;
    applyPreferences(appearance.next,false);
    appearance.incoming=true;
  }
  if (appearance.time>=.43) appearance=undefined;
}

function easeHinge(hinge,current,target,limit,dt) {
  const frequency=16, offset=current-target;
  if (reducedMotion.matches || (Math.abs(offset)<.0004 && Math.abs(hinge.speed)<.005)) {
    hinge.speed=0;
    return target;
  }
  const decay=Math.exp(-frequency*dt);
  const momentum=hinge.speed+frequency*offset;
  hinge.speed=(hinge.speed-frequency*momentum*dt)*decay;
  const angle=target+(offset+momentum*dt)*decay;
  const clamped=Math.max(0,Math.min(limit,angle));
  if (clamped!==angle) hinge.speed=0;
  return clamped;
}

function hasDustCover() {
  return format==='vinyl' && withTurntable && turntableModel==='lp70';
}
function setPlaybackTimeline(position, duration) {
  playbackTimeline = Number.isFinite(position) && Number.isFinite(duration) && duration > 0 ?
    { position, duration, sampled:performance.now() } : undefined;
}

function playbackPosition(now) {
  const {position,duration,sampled}=playbackTimeline;
  const advance=playing?Math.min(.75,Math.max(0,(now-sampled)/1000)):0;
  return Math.max(0,Math.min(duration,position+advance));
}

function smoothRange(start, end, value) {
  const t=Math.max(0,Math.min(1,(value-start)/(end-start)));
  return t*t*(3-2*t);
}

function advanceTonearm(now, dt, clearing) {
  if (format!=='vinyl' || !withTurntable || turntableModel==='pp2') return;
  if (playing && !clearing) armEngaged=true;
  const cueTarget=armEngaged&&!clearing?1:0;
  const delta=dt*(cueTarget?1.15:2.65);
  armCue=reducedMotion.matches?cueTarget:
    armCue+Math.max(-delta,Math.min(delta,cueTarget-armCue));
  if (playbackTimeline) {
    const target=playbackPosition(now)/playbackTimeline.duration;
    armProgress+=(target-armProgress)*(1-Math.exp(-dt*10));
    if (Math.abs(target-armProgress)<.0002) armProgress=target;
  }
  const swing=smoothRange(.20,.71,armCue);
  const lift=smoothRange(0,.20,armCue)*(1-smoothRange(.71,1,armCue));
  const settle=smoothRange(.71,1,armCue);
  const bounce=Math.sin(settle*Math.PI*4)*Math.exp(-settle*4.5)*settle*(1-settle)*.012;
  const e12=turntableModel==='e12';
  const parked=e12?-.23:0;
  const groove=e12?-.38-.41*armProgress:-.19-.46*armProgress;
  armYaw=parked+(groove-parked)*swing;
  armPitch=(e12?.004:-.033)*settle-.060*lift-bounce;
}

function beginHandoff(id) {
  // A record that rests, as on the main stage, changes at once.
  if (reducedMotion.matches || suspended) return false;
  const outgoing=handoff&&!handoff.incoming?handoff.time:0;
  const next={id,time:outgoing,lastFrame:0};
  if (handoff?.incoming) queuedHandoff=next;
  else handoff=next;
  return true;
}

function resolveHandoff(id, commit) {
  const next=queuedHandoff?.id===id?queuedHandoff:handoff;
  if (next?.id!==id || next.incoming) return false;
  next.commit=commit;
  return true;
}

function finishHandoff() {
  const commit=queuedHandoff?.commit??handoff?.commit;
  handoff=undefined;
  queuedHandoff=undefined;
  commit?.();
}

function advanceHandoff(now) {
  if (!handoff) return;
  const dt=handoff.lastFrame?Math.min(.15,(now-handoff.lastFrame)/1000):0;
  handoff.lastFrame=now;
  if (!handoff.incoming && !handoff.commit) return;
  handoff.time+=dt;
  if (!handoff.incoming && handoff.time>=.47) {
    handoff.time=.47;
    handoff.incoming=true;
    if (!playing) armEngaged=false;
    const commit=handoff.commit;
    handoff.commit=undefined;
    commit();
  }
  if (handoff.time>=1.03) {
    handoff=queuedHandoff;
    queuedHandoff=undefined;
  }
}

function positionOnModel(root,x,y,z) {
  return [
    root[0]*x+root[4]*y+root[8]*z+root[12],
    root[1]*x+root[5]*y+root[9]*z+root[13],
    root[2]*x+root[6]*y+root[10]*z+root[14],
  ];
}

function inverseRigid(m) {
  const x=m[12], y=m[13], z=m[14];
  return [m[0],m[4],m[8],0,m[1],m[5],m[9],0,m[2],m[6],m[10],0,
    -(m[0]*x+m[1]*y+m[2]*z),-(m[4]*x+m[5]*y+m[6]*z),-(m[8]*x+m[9]*y+m[10]*z),1];
}

function rotationQuaternion(m) {
  const candidates=[1+m[0]+m[5]+m[10],1+m[0]-m[5]-m[10],
    1-m[0]+m[5]-m[10],1-m[0]-m[5]+m[10]];
  const index=candidates.indexOf(Math.max(...candidates));
  const major=Math.sqrt(candidates[index])*.5, scale=.25/major;
  const xy=(m[4]+m[1])*scale, xz=(m[8]+m[2])*scale, yz=(m[9]+m[6])*scale;
  const x=(m[6]-m[9])*scale, y=(m[8]-m[2])*scale, z=(m[1]-m[4])*scale;
  return [[major,x,y,z],[x,major,xy,xz],[y,xy,major,yz],[z,xz,yz,major]][index];
}

function interpolateRotation(from, to, fraction) {
  const a=rotationQuaternion(from), b=rotationQuaternion(to);
  const sign=a.reduce((sum,value,i)=>sum+value*b[i],0)<0?-1:1;
  const blend=a.map((value,i)=>value*(1-fraction)+b[i]*sign*fraction);
  const length=Math.hypot(...blend);
  const [w,x,y,z]=blend.map(value=>value/length);
  return [
    1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,
    2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,
    2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,
    0,0,0,1,
  ];
}

function discPose(root, deck, distance, focalX, focalY) {
  const cd=format==="cd";
  const seat=cd?mul(root,T(.068,0,.006)):
    deck?mul(deck,T(...deckSpecs[turntableModel].record)):root;
  if (inspection<=0) return seat;
  const radius=cd?1.535:1.82;
  const front=Math.max(...holderBounds(root).map(([m,x,y,z]) =>
    m[14]+Math.abs(m[2])*x+Math.abs(m[6])*y+Math.abs(m[10])*z));
  const framing=Math.min(radius*inspectZoom/(distance-seat[14]),.74/focalX,.74/focalY);
  // Solve for a projected size whose entire rotation envelope is in front of the holder.
  const depth=(distance-front-.16)/(1+framing);
  const focusZ=distance-depth;
  const focusY=.19;
  const focusScale=framing*depth/radius;
  const unseat=smoothRange(0,.28,inspection);
  const travel=smoothRange(.16,.83,inspection);
  const turnAmount=smoothRange(.84,1,inspection);
  const start=positionOnModel(seat,0,0,.27*unseat);
  const translation=T(start[0]*(1-travel),start[1]*(1-travel)+focusY*travel,
    start[2]*(1-travel)+focusZ*travel);
  const zoomFactor=1+(focusScale-1)*travel;
  const turn=R(inspectX,inspectY,-.05);
  return mul(translation,mul(interpolateRotation(seat,turn,turnAmount),S(zoomFactor,zoomFactor,zoomFactor)));
}

function drawHandoff(root, support, distance, focalX, focalY) {
  const cd=format==="cd";
  const hasDeck=format==="vinyl"&&withTurntable;
  if (hasDeck) turntable(support);
  if (cd) cdCase(support);
  const deck=hasDeck?turntablePose(root):null;
  const seat=discPose(root,deck,distance,focalX,focalY);
  let pose=seat;
  if (handoff && (handoff.incoming || handoff.commit || handoff.time>0)) {
    const incoming=handoff.incoming;
    const amount=incoming?1-smoothRange(.47,.99,handoff.time):smoothRange(.12,.47,handoff.time);
    const release=cd||deck?
      (incoming?1-smoothRange(.84,1.01,handoff.time):smoothRange(.035,.20,handoff.time)):amount;
    const side=incoming?1:-1;
    const lift=release*(cd?.67:deck?.54:.25)*(1-inspection)+Math.sin(amount*Math.PI)*.22;
    const size=1-.986*smoothRange(.69,1,amount);
    // Keep the record within the fullscreen artwork safe area during its flip.
    pose=mul(T(side*amount*.48,lift,release*.36*(1-inspection)),
      mul(seat,mul(R(.19*amount,side*1.56*amount,-.36*side*amount),S(size,size,size))));
  }
  if (cd) cdDisc(pose,spin);
  else if (format==="vinyl") vinyl(pose,spin);
  else cassette(pose,reelRadii,reelAngles);
}

// Input moves a target pose; the rendered pose follows it every frame. Pointer
// events arrive out of step with the display, so writing them straight into the
// pose made dragging and zooming visibly uneven.
function syncAim() {
  aim.rx=rx; aim.ry=ry; aim.inspectX=inspectX; aim.inspectY=inspectY;
  aim.zoom=zoom; aim.inspectZoom=inspectZoom;
}
function rotateBy(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
  if (inspecting || inspection>0) {
    aim.inspectY+=dx*.007;
    aim.inspectX+=dy*.007;
  } else {
    aim.ry+=dx*.007;
    aim.rx+=dy*.007;
  }
}
function followAim(dt) {
  if (reducedMotion.matches) {
    rx=aim.rx; ry=aim.ry; inspectX=aim.inspectX; inspectY=aim.inspectY;
    zoom=aim.zoom; inspectZoom=aim.inspectZoom;
    return;
  }
  // Exponential followers: frame-rate independent and free of overshoot.
  const turn=1-Math.exp(-dt*(drag?26:18)), scale=1-Math.exp(-dt*14);
  const settle=(value,target,rate)=>Math.abs(target-value)<1e-5?target:value+(target-value)*rate;
  rx=settle(rx,aim.rx,turn); ry=settle(ry,aim.ry,turn);
  inspectX=settle(inspectX,aim.inspectX,turn); inspectY=settle(inspectY,aim.inspectY,turn);
  zoom=settle(zoom,aim.zoom,scale); inspectZoom=settle(inspectZoom,aim.inspectZoom,scale);
}
function tick(now) {
  requestAnimationFrame(tick);
  if (document.hidden || suspended) {
    lastTime=0;
    return;
  }
  const dt=lastTime?Math.min(.15,(now-lastTime)/1000):.016;
  lastTime=now;
  const moving=playing&&!reducedMotion.matches;
  if (moving) spin=(spin+dt*.38)%(Math.PI*2);
  if (format==='tape') {
    if (!handoff || handoff.incoming) {
      const progress=playbackTimeline?playbackPosition(now)/playbackTimeline.duration:.42;
      const fullPack=.76**2-.405**2;
      reelRadii[0]=Math.sqrt(.405**2+fullPack*(1-progress));
      reelRadii[1]=Math.sqrt(.405**2+fullPack*progress);
    }
    const feed=dt*.27;
    if (moving) for (let i=0;i<reelAngles.length;i++)
      reelAngles[i]=(reelAngles[i]+feed/reelRadii[i])%(Math.PI*2);
  }
  followAim(dt);
  // A slow, small sway while music plays makes the object feel suspended in the room.
  const swayTarget=moving&&!drag&&!inspecting&&inspection===0?1:0;
  sway+=(swayTarget-sway)*(1-Math.exp(-dt*1.6));
  if (!drag) {
    const damping=8.2;
    const decay=Math.exp(-damping*dt);
    rotateBy(vx*(1-decay)/damping,vy*(1-decay)/damping);
    vx*=decay;
    vy*=decay;
    if (Math.abs(vx)<.75) vx=0;
    if (Math.abs(vy)<.75) vy=0;
  }
  const trackSwap=Boolean(handoff?.commit || handoff?.incoming || handoff?.time>0);
  advanceAppearance(dt,trackSwap);
  const swapping=trackSwap&&!appearance;
  const clearingRecord=inspecting||inspection>0||swapping;
  advanceTonearm(now,dt,clearingRecord);
  if (finishElapsed<.18 && finishTarget) {
    finishElapsed=Math.min(.18,finishElapsed+dt);
    applyFinish(finishElapsed);
    artworkVersion++;
  }
  const dustCover=hasDustCover();
  const coverTarget=dustCover&&(coverOpen || inspecting || inspection>0 || swapping)?LP70_OPEN:0;
  coverAngle=easeHinge(dustHinge,coverAngle,coverTarget,LP70_OPEN,dt);
  if (!inspecting && inspection===0) alignInspection=false;
  const alignTarget=alignInspection?1:0;
  inspectionAlignment=reducedMotion.matches?alignTarget:
    inspectionAlignment+(alignTarget-inspectionAlignment)*(1-Math.exp(-dt*12));
  if (Math.abs(inspectionAlignment-alignTarget)<.001) inspectionAlignment=alignTarget;
  const autoLid=format==="cd"&&(inspecting || inspection>0 || swapping)?2.55:0;
  lidAngle=easeHinge(caseHinge,lidAngle,Math.max(openTarget,autoLid),2.55,dt);
  const lidReady=format==='cd'?lidAngle>2.39:!dustCover||coverAngle>1.10;
  const inspectTarget=inspecting&&lidReady&&armCue<=.38&&(!alignInspection||inspectionAlignment>=.99)?1:0;
  inspection=reducedMotion.matches?inspectTarget:inspection+(inspectTarget-inspection)*(1-Math.exp(-dt*10));
  if (Math.abs(inspection-inspectTarget)<.0005) inspection=inspectTarget;
  if (flipJob) {
    const t=Math.min(1,(now-flipJob.start)/1100);
    flipAngle=t*t*t*(t*(t*6-15)+10)*Math.PI*2;
    if (t>=.5&&!flipJob.changed) {
      flipJob.changed=true;
      flipJob.apply();
    }
    if (t===1) {
      flipAngle=0;
      const resolve=flipJob.resolve;
      flipJob=null;
      resolve();
    }
  }
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const sceneVersion=frameSink?[format,artworkVersion,rx.toFixed(4),ry.toFixed(4),rz.toFixed(4),
    zoom.toFixed(4),spin.toFixed(4),lidAngle.toFixed(4),flipAngle.toFixed(4),
    coverAngle.toFixed(4),inspection.toFixed(4),inspectionAlignment.toFixed(4),
    inspectX.toFixed(4),inspectY.toFixed(4),inspectZoom.toFixed(4),appearance?.time.toFixed(4),
    armYaw.toFixed(4),armPitch.toFixed(4),
    format==='tape'?reelRadii[0].toFixed(4):'',now-gemStart<900?now.toFixed(0):''].join(':'):null;
  if (!relicsReady||!w||!h||(canPresent&&!canPresent(now,sceneVersion,swapping,Boolean(appearance)||drag||vx!==0||vy!==0||Math.abs(aim.ry-ry)+Math.abs(aim.rx-rx)>1e-4))) return;
  if (swapping && armCue<=.38) advanceHandoff(now);
  frame++;
  const largest=Math.max(w,h);
  const dpr=Math.min(Math.max(Math.min(Math.max(devicePixelRatio||1,2),2.5)*quality.scale,minimumRenderSize/largest),
    Math.sqrt(quality.pixels/Math.max(1,w*h)),maximumRenderSize/largest);
  const width=Math.round(w*dpr),height=Math.round(h*dpr);
  if (canvas.width!==width||canvas.height!==height) {
    canvas.width=width;
    canvas.height=height;
    canvas.dataset.renderResolution=width+' × '+height;
  }
  startMeter();
  drawInto(width,height);
  gl.viewport(0,0,width,height);
  gl.clearColor(0,0,0,0);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const aspect=w/h, f=1/Math.tan(.58/2),near=.1,far=100;
  const projection=[f/aspect,0,0,0,0,f,0,0,0,0,
    (far+near)/(near-far),-1,0,0,2*far*near/(near-far),0];
  const retreatAmount=appearance?
    (appearance.incoming?1-smoothRange(.17,.43,appearance.time):smoothRange(0,.17,appearance.time)):0;
  const presentation=[1-.985*retreatAmount,
    retreatAmount*(appearance?.incoming?.15:-.15),-.055*retreatAmount];
  const drift=.001*now;
  const angle=R(rx+Math.sin(drift*.71)*.022*sway,ry+flipAngle+Math.sin(drift*.53+1.3)*.034*sway,
    rz+Math.sin(drift*.37+.4)*.012*sway);
  const supportAngle=inspectionAlignment>0?
    interpolateRotation(angle,R(.24,-.25,-.08),inspectionAlignment):angle;
  const root=mul(T(0,.18,0),supportAngle);
  const preferredDistance=(miniFraming?Math.max(8.7,8.7/aspect):Math.max(9.35,8/aspect))/zoom;
  const distance=miniFraming||format==='cd'||(format==='vinyl'&&withTurntable)?
    fitModel(root,f/aspect,f,preferredDistance):preferredDistance;
  const retreat=smoothRange(.49,.86,inspection);
  const support=retreat?mul(T(0,-.47*retreat,-.72*retreat),root):root;
  const deckSupport=format==='vinyl'&&withTurntable?turntablePose(support):null;
  opaque.length=0;
  transparent.length=0;
  usedMeshes=0;
  boundGeometry=boundTexture=boundCut=null;
  shades.length=0;
  if (groundShadow) {
    const shadowY=format==='tape'?-1.38:-1.91;
    const turnWidth=.72+.28*Math.abs(Math.cos(ry+flipAngle));
    const shadowX=.14+Math.sin(ry+flipAngle)*.12;
    const lidSpread=format==='cd'?lidAngle*.13:0;
    if (deckSupport) {
      const [x,y,z]=positionOnModel(deckSupport,0,-1.13,-.52);
      mesh(labelPlane,mul(T(x+.20,y-.27,z-1.12),S(5.55*turnWidth,1.71,1)),[.012,.017,.023,.40],4);
      mesh(labelPlane,mul(T(x+.06,y-.21,z-.96),S(4.40*turnWidth,.78,1)),[.009,.012,.016,.42],4);
    } else {
      mesh(circle,mul(T(shadowX,shadowY,-.82),S((format==='tape'?2.35:2.15)*turnWidth+lidSpread,.43,1)),
        [.10,.13,.11,.16],4);
      mesh(circle,mul(T(shadowX-.04,shadowY+.035,-.81),S((format==='tape'?1.62:1.48)*turnWidth+lidSpread,.155,1)),
        [.08,.10,.085,.21],4);
    }
  }
  drawHandoff(root,support,distance,f/aspect,f);
  const fade=smoothRange(0,900,now-gemStart);
  gemColor=gemFrom.map((v,i)=>v+(gemTarget[i]-v)*fade);
  const shapes=Array.from({length:Math.min(10,shades.length/20)},(_,i)=>shades.slice(i*20,i*20+20));
  lampShapes=shapes.map(shape=>aimed(shape,LAMP,LAMP_SOFT));
  skyShapes=shapes.map(shape=>aimed(shape,SKY,SKY_SOFT));
  activeProgram=null;
  everywhere(p=>{
    gl.uniformMatrix4fv(p.at('uProjection'),false,projection);
    gl.uniform3fv(p.at('uPresentation'),presentation);
    gl.uniform1f(p.at('uDistance'),distance);
    gl.uniform1f(p.at('uNight'),night);
    gl.uniformMatrix4x3fv(p.at('uGem'),false,gemColor);
    p.lamps=p.skies=-1; p.cut=null;
  });
  gl.depthMask(true);
  // The nearest parts come first: what they hide is never shaded.
  opaque.sort((a,b)=>b.m[14]-a.m[14]);
  for (const object of opaque) drawMesh(object);
  view={projection,distance,presentation,width,height};
  gl.enable(gl.SCISSOR_TEST);
  for (const object of opaque) if (object.cut&&object.solid) drawHollow(object);
  gl.disable(gl.SCISSOR_TEST);
  transparent.sort((a,b)=>a.m[14]-b.m[14]);
  gl.depthMask(false);
  for (const object of transparent) drawMesh(object);
  gl.depthMask(true);
  showDrawing();
  stopMeter();
  canvas.dataset.format=format;
  canvas.dataset.open=String(openTarget>0);
  canvas.dataset.meshes=String(opaque.length+transparent.length);
  canvas.dataset.rotation=ry.toFixed(2);
  frameSink?.(now,sceneVersion);
}
requestAnimationFrame(tick);
function toggleCase(){if(format!=='cd')return;openTarget=openTarget>0?0:2.55;window.dispatchEvent(new CustomEvent('lucent-case-changed',{detail:openTarget>0}))}
function setInspectionEnabled(enabled) {
  inspectionEnabled=enabled;
}
function setTurntableEnabled(enabled) {
  withTurntable=enabled;
}

function toggleInspection() {
  if (!inspectionEnabled || format==='tape') return;
  if (!inspecting && inspection===0) {
    inspectX=.14;
    inspectY=-.19;
    inspectZoom=DEFAULT_INSPECT_ZOOM;
    syncAim();
    const angle=R(rx,ry,rz);
    alignInspection=(format==='vinyl'&&withTurntable?turntablePose(angle):angle)[10]<.32;
  }
  inspecting=!inspecting;
  vx=vy=0;
}

const interaction = document.getElementById('artwork-surface') || canvas;
const pointers = new Map();
let moved = 0;
let pinch = 0;
let lastDragMove = 0;
interaction.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  // A WebView can miss the release when a drag crosses into native UI.
  if (event.pointerType==='mouse') pointers.clear();
  if (!pointers.size) moved = 0;
  pointers.set(event.pointerId, [event.clientX, event.clientY]);
  // A pointer that was passed on from another page cannot be captured here.
  try { interaction.setPointerCapture(event.pointerId); } catch {}
  drag = true;
  vx = vy = 0;
  lastDragMove=event.timeStamp;
  if (pointers.size === 2) {
    const [first, second] = pointers.values();
    pinch = Math.hypot(first[0] - second[0], first[1] - second[1]);
    moved = Infinity;
  }
});
window.addEventListener('pointermove', event => {
  const previous = pointers.get(event.pointerId);
  if (!previous) return;
  if (event.pointerType==='mouse' && !(event.buttons&1)) {
    endPointer(event);
    return;
  }
  pointers.set(event.pointerId, [event.clientX, event.clientY]);
  if (pointers.size === 2) {
    const [first, second] = pointers.values();
    const distance = Math.hypot(first[0] - second[0], first[1] - second[1]);
    const ratio=distance/(pinch || distance || 1);
    if (inspecting) aim.inspectZoom=Math.max(.70,Math.min(1.55,aim.inspectZoom*ratio));
    else aim.zoom=Math.max(.65,Math.min(1.5,aim.zoom*ratio));
    pinch = distance;
    return;
  }
  const dx = event.clientX - previous[0];
  const dy = event.clientY - previous[1];
  moved += Math.abs(dx) + Math.abs(dy);
  if (moved < 9) return;
  rotateBy(dx, dy);
  const elapsed=Math.max(.008,(event.timeStamp-lastDragMove)/1000);
  lastDragMove=event.timeStamp;
  const blend=1-Math.exp(-elapsed*30);
  const velocity=delta=>Math.max(-540,Math.min(540,delta/elapsed));
  vx+=(velocity(dx)-vx)*blend;
  vy+=(velocity(dy)-vy)*blend;
});
function endPointer(event) {
  if (!pointers.delete(event.pointerId)) return;
  if (event.type === 'pointercancel') moved = Infinity;
  if (event.type!=='pointerup' || event.timeStamp-lastDragMove>85 || reducedMotion.matches) vx=vy=0;
  drag = pointers.size > 0;
}
window.addEventListener('pointerup', endPointer);
window.addEventListener('pointercancel', endPointer);
interaction.addEventListener('lostpointercapture', endPointer);
window.addEventListener('blur', () => {
  pointers.clear();
  drag = false;
  vx=vy=0;
});
let coverBeforeClick;
function toggleArtworkCover() {
  if (format==='cd') toggleCase();
  else if (hasDustCover()) {
    coverOpen=!coverOpen;
    window.dispatchEvent(new CustomEvent('lucent-dust-cover-changed',{detail:coverOpen}));
  }
}
interaction.addEventListener('click', event => {
  if (event.button!==0 || moved>=9 || (format!=='cd' && !hasDustCover())) return;
  if (!inspecting && event.detail<=1) {
    coverBeforeClick=event.detail===1?{format,turntableModel}:undefined;
    toggleArtworkCover();
  }
});
interaction.addEventListener('dblclick', event => {
  if (!inspectionEnabled || event.button!==0 || moved>=9) return;
  if (coverBeforeClick?.format===format && coverBeforeClick.turntableModel===turntableModel)
    toggleArtworkCover();
  coverBeforeClick=undefined;
  toggleInspection();
});
interaction.addEventListener('wheel',event => {
  event.preventDefault();
  // Normalise line and page wheel deltas so every device zooms at a similar pace.
  const delta=event.deltaY*(event.deltaMode===1?18:event.deltaMode===2?240:1);
  if (inspecting) aim.inspectZoom=Math.max(.70,Math.min(1.55,aim.inspectZoom-delta*.001));
  else aim.zoom=Math.max(.65,Math.min(1.5,aim.zoom-delta*.001));
},{passive:false});
interaction.addEventListener('keydown',event => {
  const arrow={ArrowLeft:[-21,0],ArrowRight:[21,0],ArrowUp:[0,-21],ArrowDown:[0,21]}[event.key];
  if (arrow) {
    event.preventDefault();
    rotateBy(...arrow);
  } else if (event.key==='Enter'||event.key===' ') {
    event.preventDefault();
    if (!inspecting) toggleArtworkCover();
  }
});
window.player3D={prepareTrackArtwork,rotateBy,toggleCase,createFrame,beginHandoff,resolveHandoff,finishHandoff,setPlaybackTimeline,setInspectionEnabled,setTurntableEnabled,setSuspended(value){suspended=value},toggleInspection,setRenderSize(size,fit=false){minimumRenderSize=size;miniFraming=fit},setRenderLimit(size){maximumRenderSize=Math.min(size,hardwareLimit)},setQuality(wanted){Object.assign(quality,wanted);meter.cost=0},cost(){meter.wanted=true;return meter.cost},setChromeAccent(color,grey=false,colors=[color,color,color,color]){const next=colors.flatMap(one=>{const peak=Math.max(...one,1e-4);return grey?[.60,.68,.76]:one.map(c=>c/peak*.95+.012);});if(next.some((c,i)=>Math.abs(c-gemTarget[i])>.002)){gemFrom=gemColor;gemTarget=next;gemStart=reducedMotion.matches?-1e9:performance.now();artworkVersion++;}},setGround(value){groundShadow=value;},setNight(value,deep=deepPlaster,pale=palePlaster){if(night!==value||deep.some((c,i)=>c!==deepPlaster[i])||pale.some((c,i)=>c!==palePlaster[i])){night=value;deepPlaster=deep;palePlaster=pale;artworkVersion++;}},ready(){return relicsReady},setFrameSink(sink,ready){frameSink=sink;canPresent=ready},setPreferences,setTrack(track){trackTitle=track.title||'LUCENT SESSIONS';if(format==='tape')setTapeEngraving(trackTitle);if(track.id!==artId){if(track.artworkImage){artId=track.id;if(trackArt.image!==track.artworkImage)upload(track.artworkImage)}else{const match=track.art?.match(/^url\("(.*)"\)$/);artwork(track.id,match?.[1])}}},setPlaying(v){playing=v},open(v){openTarget=v?2.55:0},reset:resetPose,flip(apply){if(matchMedia('(prefers-reduced-motion: reduce)').matches){apply();return Promise.resolve()}return new Promise(resolve=>{flipJob={start:performance.now(),apply,resolve,changed:false}})},getState(){return{format,open:openTarget>0,rotation:[rx,ry,rz],meshes:opaque.length+transparent.length,frame,inspecting,discRotation:[inspectX,inspectY],inspection,inspectionAlignment,coverOpen,coverAngle,turntable:turntableModel,tonearm:{cue:armCue,yaw:armYaw,pitch:armPitch}}}};
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();document.getElementById('render-error').hidden=false;document.getElementById('render-error').textContent='The 3D display was interrupted. Reload to restore it.'});
})();
