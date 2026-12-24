// render.h : what the surfaces are like, where the lamps are, and the light in every point of the picture.
#pragma once
#include "kit.h"
enum Group { SKY, SUN, SCREENS, LOWER, ARCHES, ARCHES2, FACES, HEADS, TERRACE, BOOTH, VEINS, LEDMASK, GROUPS };      // ARCHES and ARCHES2 take turns along the wall
static const char* NAMES[] = { "sky", "sun", "screens", "lower", "arches", "arches2", "faces", "heads", "terrace", "booth", "veins", "ledmask" };
struct Lamp { V3 at, way; float power, in, out, size; V3 u, v; int kind; };      // kind 0 spot, 1 screen (at = corner, u v = sides)
vector<Lamp> lamps[GROUPS]; V3 sunWay = unit(V3(-.55f, .75f, .62f)); float sunSoft = .035f; vector<V3> middle(65536);
inline void spot(int g, V3 at, V3 to, float power, float angle = 24, float size = .18f) { Lamp l; l.at = put.at(at); l.way = unit(put.at(to)-l.at); l.power = power; l.out = cosf(angle*PI/180); l.in = cosf(angle*.45f*PI/180); l.size = size; l.kind = 0; lamps[g].push_back(l); }
inline void screen(int g, V3 corner, V3 u, V3 v, float power) { Lamp l; l.at = corner; l.u = u; l.v = v; l.way = unit(cross(u, v)); l.power = power; l.kind = 1; lamps[g].push_back(l); }

inline float joints(V3 p, V3 n, float h, float w, float* tone) {      // blocks in courses: 0 in the joint, 1 on the stone
  float u, v; if (fabsf(n.y) > .75f) { u = p.x; v = p.z; } else { u = fabsf(n.x) > fabsf(n.z) ? p.z : p.x; v = p.y; } v += .05f*noise(p*.4f); float row = floorf(v/h); float ww = w*(.75f+.6f*hash1((int)row, 3)); u += hash1((int)row, 5)*ww; float col = floorf(u/ww); float fu = (u/ww-col)*ww, fv = (v/h-row)*h; float d = min(min(fu, ww-fu), min(fv, h-fv)); d += .012f*noise(p*9.f); if (tone) *tone = hash1((int)row, (int)col, 11); return smooth(.008f, .05f, d);
}
vector<float> tone(65536, 1.f), bare_(65536, 1.f), stones_(65536, 1.f); float course_[2] = { .56f, 1.05f };      // how light a single part is beside the rest, how much of its plaster has come off, how large its stones are; the size of a wall's stones
float ripple = .035f;      // how deep the waves in the sand are
float light_[] = { .76f, .70f, .64f, .84f, .60f, .74f, .13f, .03f, .30f, .40f, .42f, .52f, .74f, .72f, .16f, .05f, .55f, .80f, .30f, .62f };      // how light each material is; a stage may change it
struct Skin { V3 n; float a = .7f, vein = 0; };
inline float relief(int m, V3 p, V3 n, u32 o) {
  switch (m) {
    case PLASTER: { float bare = bare_[o]*smooth(.10f, .17f, fbm(p*.33f+V3(o*.37f, 0, 0), 4)); float h = .05f*fbm(p*.8f, 3)+.016f*fbm(p*5.f, 3); if (bare > 0) { float t; float j = joints(p, n, .3f, .62f, &t); h -= bare*(.05f+.035f*(1-j)-.02f*t); } return h; }
    case STONE: { float t; float j = joints(p, n, course_[0]*stones_[o], course_[1]*stones_[o], &t); return .05f*j+.035f*t+.03f*fbm(p*3.f, 3)+.012f*noise(p*14.f); }
    case TRIM: return .035f*fbm(p*2.6f, 4)+.01f*noise(p*15.f);
    case ROCK: return .16f*fbm(V3(p.x*.9f, p.y*2.6f, p.z*.9f), 4)+.04f*ridged(p*2.8f, 3);
    case SAND: { float w = sinf((p.y*3.1f+p.x*1.1f+2.2f*fbm(p*.35f, 2))*3.2f); return ripple*w*w+.05f*fbm(p*.8f, 3); }
    case FLESH: return .03f*fbm(p*1.4f, 4)+.009f*noise(p*11.f);
    case MARBLE: return .012f*fbm(p*1.6f, 3);
    case SHELL: return .012f*fbm(p*1.5f, 3)+.003f*noise(p*9.f);
    case REEF: return .15f*fbm(p*1.1f, 4)+.05f*ridged(p*2.4f, 3);
    case COPPER: return .018f*fbm(p*3.f, 3)+.006f*noise(p*17.f);
    case GROUND: { float fx = fract(p.x/4.f), fz = fract(p.z/4.f); float d = min(min(fx, 1-fx), min(fz, 1-fz))*4; return .02f*smooth(.01f, .05f, d)+.012f*fbm(p*2.f, 3); }
    case TILE: { V3 c = middle[o]; float a = atan2f(p.x-c.x, p.z-c.z), r = max(.3f, sqrtf(sq(p.x-c.x)+sq(p.z-c.z))); float row = floorf(p.y/.2f), k = max(6.f, floorf(PI*2*r/.36f)); float u = fract(a/(2*PI)*k+(fmodf(fabsf(row), 2) > .5f ? .5f : 0))-.5f, v = fract(p.y/.2f); return .035f*(1-v)*sqrtf(max(0.f, 1-4*u*u*.8f)); }
  } return 0;
}
inline float web(V3 p, float scale, int seed, float bend) { V3 q = p*scale+V3(noise(p*scale*1.7f), noise(p*scale*1.7f+V3(9.f)), noise(p*scale*1.7f+V3(23.f)))*bend; return cells(q, seed)/scale; }
std::function<float(V3)> veinsAt;      // how far a point of the marble is from its nearest gold vein; without it the veins are left to chance
inline float bigVein(V3 p) { return veinsAt ? veinsAt(p) : web(p, .17f, 21, .62f); }
inline Skin skin(int m, V3 p, V3 g, V3 n, u32 o, bool fine) {
  Skin s; s.n = n;  s.a = light_[m]*tone[o]; if (m == PANE) s.vein = .85f;
  static const bool plain = getenv("PLAIN") != nullptr; if (plain || !fine) return s;
  if (m == PLASTER || m == STONE || m == TRIM || m == ROCK || m == REEF) { s.a *= 1-.13f*smooth(.0f, .5f, fbm(V3(p.x*1.6f, p.y*.22f, p.z*1.6f), 4)+.12f)-.1f*smooth(.1f, .5f, fbm(p*.5f, 3)); if (m == STONE) { float t; float j = joints(p, g, course_[0]*stones_[o], course_[1]*stones_[o], &t); s.a *= (.62f+.38f*j)*(.88f+.2f*t); } if (m == PLASTER) { float bare = bare_[o]*smooth(.10f, .17f, fbm(p*.33f+V3(o*.37f, 0, 0), 4)); if (bare > 0) { float t; float j = joints(p, g, .3f, .62f, &t); s.a *= mixf(1, (.66f+.34f*j)*(.84f+.2f*t), bare); } float c = web(p, .42f, 5, .5f); if (noise(p*.3f+V3(4.f)) > -.05f) s.a *= mixf(.62f, 1, smooth(.004f, .03f, c)); } if (m == TRIM) s.a *= .86f+.22f*hash1((int)o, (int)floorf(p.x*1.3f), (int)floorf(p.y*1.7f)); }
  if (m == MARBLE) { float big = bigVein(p), w = .066f+.050f*noise(p*.9f)+.022f*noise(p*4.1f); s.vein = 1-smooth(w*.55f, w, big); float small = web(p, .62f, 33, .7f); float where = smooth(-.12f, .12f, noise(p*.42f+V3(7.f))); s.a *= mixf(1, .55f, (1-smooth(.006f, .028f, small))*where); s.a *= 1-.12f*smooth(-.1f, .5f, fbm(p*.6f, 4)); }
  if (m == FLESH) { float c = web(p, .85f, 14, .8f); s.a *= mixf(1, .72f, (1-smooth(.004f, .018f, c))*smooth(-.05f, .22f, noise(p*.5f+V3(3.f)))); s.a *= 1-.14f*smooth(-.1f, .5f, fbm(p*.7f, 4)); }
  if (m == SHELL) { float c = web(p, .55f, 19, .9f); s.a *= mixf(1, .76f, (1-smooth(.004f, .022f, c))*smooth(-.04f, .2f, noise(p*.4f+V3(5.f)))); s.a *= 1-.11f*smooth(-.1f, .5f, fbm(p*.7f, 4)); }
  if (m == COPPER) s.a *= 1-.26f*smooth(-.1f, .45f, fbm(V3(p.x*2.2f, p.y*.7f, p.z*2.2f), 4));
  if (m == GROUND) { float d = fbm(p*.25f, 4); s.a *= .92f+.16f*d; }
  const float e = .02f; float h = relief(m, p, g, o); V3 grad(relief(m, p+V3(e,0,0), g, o)-h, relief(m, p+V3(0,e,0), g, o)-h, relief(m, p+V3(0,0,e), g, o)-h); if (m == MARBLE) { auto d = [&](V3 q) { return -.05f*(1-smooth(.02f, .11f, bigVein(q))); }; float c = d(p); grad += V3(d(p+V3(e,0,0))-c, d(p+V3(0,e,0))-c, d(p+V3(0,0,e))-c); } grad = grad/e; grad = grad-n*dot(grad, n); s.n = unit(n-grad*.85f); return s;
}
// ---- camera: looks along -z, shifted instead of tilted
struct Camera { V3 at; float focal; float cx, cy; } cam;      // focal: pixels at the picture's width of 1; cx, cy: where straight ahead lies, in widths
inline V3 look(float px, float py, int w, int h) { return unit(V3((px/w-cam.cx)/cam.focal, -(py/w-cam.cy)/cam.focal, -1)); }

inline V3 around(V3 n, float r1, float r2) { float a = 2*PI*r1, r = sqrtf(r2); V3 t = unit(fabsf(n.x) > .6f ? cross(V3(0,1,0), n) : cross(V3(1,0,0), n)), b = cross(n, t); return unit(t*(cosf(a)*r)+b*(sinf(a)*r)+n*sqrtf(max(0.f, 1-r2))); }
inline float skyLight(V3 d) { return .72f+.34f*max(d.y, 0.f)+.1f*d.z; }
struct Pixel { float c[GROUPS]; V3 n; float z, a; float gone, skin; };
inline V3 softNormal(const Hit& h, V3 g) { const u32* t = &world.t[h.tri*3]; if (world.n[t[0]*2] == 32767) return g; V3 n = openNormal(&world.n[t[0]*2])*(1-h.u-h.v)+openNormal(&world.n[t[1]*2])*h.u+openNormal(&world.n[t[2]*2])*h.v; n = unit(n); return n; }
int bounces = 3;
inline void trace(V3 o, V3 d, Rng& r, Pixel& out) {
  float through = 1; bool mirror = false; for (int k = 0; k <= bounces; k++) { Hit h; if (!nearest(o, d, h)) { if (!k) out.gone += 1; else out.c[SKY] += through*skyLight(d); return; }
    const u32* t = &world.t[h.tri*3]; V3 a = world.p[t[0]], g = unit(cross(world.p[t[1]]-a, world.p[t[2]]-a)); int m = world.mat[h.tri]; u32 ob = world.obj[h.tri]; V3 p = o+d*h.t; V3 n = softNormal(h, g); if (dot(g, d) > 0) g = -g; if (dot(n, g) < 0) n = -n; if (dot(n, d) > -.02f) n = unit(n-d*(dot(n, d)+.02f));
    if (!k) out.z += h.t*-d.z; if (m == LED) { if (!k) { out.c[LEDMASK] += 1; out.a += .03f; out.n += n; return; } if (mirror) { out.c[LEDMASK] += through; return; } } if (m == GLOW) { out.c[TERRACE] += through*(k ? 1.5f : .95f); if (!k) { out.a += .5f; out.n += n; } return; }
    Skin s = skin(m, p, g, n, ob, k == 0 || m == MARBLE); if (dot(s.n, d) > -.02f) s.n = unit(s.n-d*(dot(s.n, d)+.02f)); if (!k) { out.a += s.a; out.n += s.n; if (m == FLESH) out.skin += 1; } if (s.vein > 0) { out.c[VEINS] += through*s.vein*(k ? 2.2f : 1); }
    // The floor is ground concrete: seen this flat it mirrors a good part of the stage, softly.
    if (!k && m == GROUND) { float c = max(0.f, -dot(d, s.n)), f = .03f+.52f*powf(1-c, 5.f); if (r() < f) { V3 q = d-s.n*(2*dot(d, s.n)); float a = 2*PI*r(), e = .085f*sqrtf(-logf(max(1e-4f, r()))); q = unit(q+V3(cosf(a)*e*.45f, sinf(a)*e, 0)); if (q.y < .002f) q.y = .002f; d = unit(q); o = p+g*.004f; mirror = true; through *= .82f; continue; } }
    mirror = false;
    through *= s.a; V3 from = p+g*.004f; if (k == bounces) return;
    { V3 w = unit(sunWay+V3(r()-.5f, r()-.5f, r()-.5f)*(sunSoft*2)); float c = dot(w, s.n); if (c > 0 && dot(w, g) > 0 && !blocked(from, w, 500)) out.c[SUN] += through*c; }
    for (int q = SCREENS; q <= BOOTH; q++) { auto& all = lamps[q]; int n = (int)all.size(); if (!n) continue; int tries = min(n, k ? 2 : 5); float sum = 0, best = 0; V3 to; float away = 0;
      for (int i = 0; i < tries; i++) { const Lamp& l = all[min(n-1, (int)(r()*n))]; V3 x; float e; if (l.kind) { x = l.at+l.u*r()+l.v*r(); V3 w = x-p; float dd = dot(w, w); w = w/sqrtf(dd); float cl = -dot(w, l.way), cs = dot(w, s.n); if (cl <= 0 || cs <= 0) continue; e = l.power*cl*cs/dd*len(cross(l.u, l.v)); } else { x = l.at+V3(r()-.5f, r()-.5f, r()-.5f)*(l.size*2); V3 w = x-p; float dd = dot(w, w); w = w/sqrtf(dd); float cs = dot(w, s.n), cl = -dot(w, l.way); if (cs <= 0 || cl <= l.out) continue; e = l.power*cs/max(dd, .5f)*smooth(l.out, l.in, cl); } if (e <= 0) continue; sum += e; if (r()*sum < e) { to = x; best = e; } }
      if (sum <= 0) continue; V3 w = to-from; float dist = len(w); w = w/dist; if (dot(w, g) <= 0 || blocked(from, w, dist-.12f)) continue; out.c[q] += through*sum*n/tries/PI; }
    if (k == bounces-1) { }      // the last step only looks for the sky
    d = around(s.n, r(), r()); if (dot(d, g) <= 0) return; o = from; }
}
struct Picture { int w, h; vector<float> c; float* at(int g) { return c.data()+(size_t)g*w*h; } };      // channels one after the other: groups, then normal, depth, tone, gone
enum { NX = GROUPS, NY, NZ, DEPTH, TONE, GONE, SKIN, CHANNELS };
inline Picture shoot(int w, int h, int spp) {
  Picture im{ w, h, vector<float>((size_t)CHANNELS*w*h) }; const int T = 32; int tx = (w+T-1)/T, ty = (h+T-1)/T; double t0 = seconds();
  parallel(tx*ty, 1, [&](int q) { int X = q%tx*T, Y = q/tx*T; for (int y = Y; y < min(h, Y+T); y++) for (int x = X; x < min(w, X+T); x++) { Rng r(hashu(y*w+x)+977u); Pixel p; memset(&p, 0, sizeof p); int side = max(1, (int)sqrtf((float)spp)); for (int s = 0; s < spp; s++) { float jx = ((s%side)+r())/side, jy = ((s/side%side)+r())/side; trace(cam.at, look(x+jx, y+jy, w, h), r, p); } size_t i = (size_t)y*w+x, N = (size_t)w*h; float k = 1.f/spp; for (int g = 0; g < GROUPS; g++) im.c[g*N+i] = p.c[g]*k; im.c[NX*N+i] = p.n.x*k; im.c[NY*N+i] = p.n.y*k; im.c[NZ*N+i] = p.n.z*k; float seen = spp-p.gone; im.c[DEPTH*N+i] = seen > 0 ? p.z/seen : 0; im.c[TONE*N+i] = seen > 0 ? p.a/seen : 0; im.c[GONE*N+i] = p.gone*k; im.c[SKIN*N+i] = p.skin*k; } });
  printf("picture %dx%d, %d rays a point: %.1f s\n", w, h, spp, seconds()-t0); return im;
}
inline void keep(Picture& im, const char* file) { FILE* f = fopen(file, "wb"); int head[3] = { im.w, im.h, CHANNELS }; fwrite(head, 4, 3, f); fwrite(im.c.data(), 4, im.c.size(), f); fclose(f); }
