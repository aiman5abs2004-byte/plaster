// city.h : a square in a city instead of a stage: fronts, boards, lit rooms, glass, wet ground, and what the picture keeps of them.
// Places are written x (to the right), y (up), d (away from the eye), in metres; the foot of the tower's north front is 0 0 0.
#pragma once
#define PART_T uint32_t
#include "kit.h"
#include <string>
#include <map>
#include <array>
#include "surfaces.h"
enum City : uint8_t { CAST = 32, ASHLAR, BRICK, STEEL, GLASS, ASPHALT, PAVING, PAINT, GRANITE, RUBBER, LIGHT, PRINT, CLOTH, COPPERY, ENAMEL, CHROME, CITYMATS };
// What a point of the picture keeps: light of the sky and the sun, light of each group of boards, lit rooms, small lamps, how much of a board is
// seen, how strongly glass mirrors one, and how wet the ground is.
enum Shine { SKY, SUN, MID, LEFT, RIGHT, FAR_, STREET, NORTH, ROOMS, GLOWS, BOARDS, GLOSS, WET, SHINES };
// The boards of the northern half have groups of their own; which light of the picture each of them feeds is settled for every shot (see share).
enum { N_MID = SHINES, N_WEST, N_EAST, N_STREET, GROUPS };
static const char* NAMES[] = { "sky", "sun", "mid", "left", "right", "far", "street", "north", "rooms", "glows", "boards", "gloss", "wet" };
inline V3 at(float x, float y, float d) { return V3(x, y, -d); }

// ---- boards and rooms: both are known by the number of their part
const u32 ROOM0 = 40000, BOARD0 = 0x40000000u;
// A lamp has a colour; `neon` ones take one of the four strongest colours of the cover instead (0 to 3).
struct Room { float floor = 0, high = 3.6f, lit = 0, blind = 0; V3 hue{1.f,.80f,.56f}; int neon = -1; }; vector<Room> room(ROOM0);
// kind: m the middle board, c printed (the cover), w digital (the words), r a running line of words
struct Board { std::string name; char kind; int group; bool round; V3 o, u, v; float r, a0, a1; }; vector<Board> boards;
struct Lamp { V3 at, way, u, v; float power, in, out, size; int kind; }; vector<Lamp> stock[GROUPS], lamps[SHINES];      // kind 0 spot, 1 plane
// Looking down the square the northern boards are one light, looking up it they are three and the southern ones are the far light.
int feeds[GROUPS]; inline void share(bool up) { for (int g = 0; g < GROUPS; g++) feeds[g] = g < SHINES ? (up && g >= MID && g <= FAR_ ? (int)FAR_ : g) : !up ? (g == N_STREET ? (int)STREET : (int)NORTH) : g == N_MID ? (int)MID : g == N_WEST ? (int)LEFT : g == N_EAST ? (int)RIGHT : (int)STREET; for (auto& l : lamps) l.clear(); for (int g = 0; g < GROUPS; g++) lamps[feeds[g]].insert(lamps[feeds[g]].end(), stock[g].begin(), stock[g].end()); }
struct Part { u32 old; Part(u32 n) : old(obj) { obj = n; } ~Part() { obj = old; } };
inline u32 newRoom(float floor, float high, float lit, float blind) { room.push_back({ floor, high, lit, blind }); return (u32)room.size()-1; }
// a lamp that is a plane shining to its front; corner and sides in the frame of the moment
inline void plane(int g, V3 o, V3 u, V3 v, float power = 1) { Lamp l; l.at = put.at(o); l.u = put.at(o+u)-l.at; l.v = put.at(o+v)-l.at; l.way = unit(cross(l.u, l.v)); l.power = power; l.kind = 1; l.in = l.out = l.size = 0; stock[g].push_back(l); }
inline void spot(int g, V3 from, V3 to, float power, float angle = 60, float size = .15f) { Lamp l; l.at = put.at(from); l.way = unit(put.at(to)-l.at); l.power = power; l.out = cosf(angle*PI/180); l.in = cosf(angle*.4f*PI/180); l.size = size; l.kind = 0; stock[g].push_back(l); }

// ---- the look of things: how much of red, green and blue light a material gives back, how much it mirrors looked at straight, how rough that is
struct Stuff { V3 c{.5f,.5f,.5f}; float shine = 0, rough = 0; } stuff[CITYMATS];
inline float lum(V3 c) { return .25f*c.x+.60f*c.y+.15f*c.z; }
inline void looks() { auto set = [](int m, V3 c, float shine = 0, float rough = 0) { stuff[m] = { c, shine, rough }; };
  set(CAST, V3(.42f,.40f,.37f)); set(ASHLAR, V3(.50f,.455f,.385f)); set(BRICK, V3(.36f,.25f,.185f)); set(STEEL, V3(.155f,.160f,.168f), .07f, .22f); set(GLASS, V3(.030f,.034f,.036f)); set(ASPHALT, V3(.062f,.062f,.064f)); set(PAVING, V3(.235f,.228f,.215f)); set(PAINT, V3(.62f,.61f,.57f)); set(GRANITE, V3(.205f,.195f,.185f), .045f, .10f);
  set(RUBBER, V3(.026f,.026f,.027f)); set(PRINT, V3(.6f,.6f,.6f)); set(CLOTH, V3(.52f,.06f,.045f)); set(COPPERY, V3(.20f,.36f,.29f)); set(ENAMEL, V3(.62f,.62f,.62f), .05f, .015f); set(CHROME, V3(.36f,.365f,.37f), .45f, .09f); set(DARK, V3(.014f,.014f,.015f)); set(LEAF, V3(.055f,.115f,.030f)); set(PLASTER, V3(.45f,.44f,.42f)); set(WOOD, V3(.20f,.135f,.085f)); set(LIGHT, V3(.6f,.6f,.6f)); set(LED, V3(.02f,.02f,.022f)); }
// Things of one material may have a colour and a surface of their own.
struct Dyed { uint8_t m; V3 c; uint8_t surface = USUAL; Cut cut; }; vector<Dyed> dyed{ { 0, V3() } };
inline uint8_t usual(int m) { return m == ASHLAR ? LIMESTONE : m == BRICK ? REDBRICK : m == CAST ? PRECAST : USUAL; }
inline u32 dyeOf(int m, V3 c, uint8_t surface = USUAL, Cut k = {}) { if (!surface) surface = usual(m); static std::map<std::array<int,16>, u32> known; auto q = [](float x) { return (int)roundf(x*1000); }; const std::array<int,16> key{ m*100+surface, q(c.x), q(c.y), q(c.z), q(k.w), q(k.h), q(k.u), q(k.v), q(k.bay), q(k.storey), q(k.bu), q(k.bv), q(k.half), q(k.sill), q(k.high), q(k.ac) }; auto it = known.find(key); if (it != known.end()) return it->second;
  if (dyed.size() >= ROOM0) { printf("too many colours\n"); exit(1); } dyed.push_back({ (uint8_t)m, c, surface, k }); return known[key] = (u32)dyed.size()-1; }
struct Dye : Part { Dye(int m, V3 c, uint8_t surface = USUAL, Cut k = {}) : Part(dyeOf(m, c, surface, k)) {} };
inline bool owns(int m, u32 o) { return o && o < dyed.size() && dyed[o].m == m; }
inline V3 colourOf(int m, u32 o) { return owns(m, o) ? dyed[o].c : stuff[m].c; }
inline uint8_t surfaceOf(int m, u32 o) { return owns(m, o) ? dyed[o].surface : usual(m); }
inline Cut cutOf(int m, u32 o) { return owns(m, o) ? dyed[o].cut : Cut{}; }
inline bool isWall(int m) { return m == CAST || m == ASHLAR || m == BRICK || m == PLASTER; }
inline float grout(float u, float v, float w, float h, float* t, int seed) { float row = floorf(v/h), off = fmodf(fabsf(row), 2) > .5f ? .5f : 0; float c = floorf(u/w+off), fu = (u/w+off-c)*w, fv = (v/h-row)*h; if (t) *t = hash1((int)row, (int)c, seed); return min(min(fu, w-fu), min(fv, h-fv)); }
inline void flatOn(V3 p, V3 n, float& u, float& v) { if (fabsf(n.y) > .75f) { u = p.x; v = p.z; } else { V3 a = unit(cross(V3(0,1,0), n)); u = dot(p, a); v = p.y; } }
struct Skin { V3 n; float a; V3 hue; };      // hue: the colour, a: how light it is
inline float cracks(V3 p, float scale, int seed);
#include "m_ground.h"
#include "m_things.h"
inline float relief(int m, V3 p, V3 g, u32 o = 0, float seen = .01f) {
  float u, v; if (isWall(m)) { flatOn(p, g, u, v); const int k = surfaceOf(m, o); return bumps(FACES[k], k, cutOf(m, o), p, u, v, seen); } if (m == GRANITE) { flatOn(p, g, u, v); const int k = owns(m, o) ? surfaceOf(m, o) : 0; if (k) return bumps(FACES[k], k, cutOf(m, o), p, u, v, seen); }
  switch (m) {
    case GRANITE: { flatOn(p, g, u, v); float t, e = grout(u, v, 1.5f, .75f, &t, 5); return .014f*smooth(.003f, .018f, e)+.003f*noise(p*11.f); }
    case PAVING: case ASPHALT: case PAINT: return groundRelief(m, p, seen);
    case ENAMEL: case CLOTH: case RUBBER: case CHROME: return thingRelief(m, p, o, seen);
    case STEEL: return .004f*noise(p*2.f)+.010f*noise(p*.8f+V3(5.f));
    case COPPERY: return .010f*fbm(p*2.f, 3);
    case LEAF: return .06f*noise(p*9.f);
  } return 0;
}
// Painted or galvanised steel: plates with seams between them, each a little askew, chalked and scratched paint, rust that runs, dust on what lies flat.
inline V3 steelTone(Skin& s, V3 p, V3 g, float seen) {
  float u, v; flatOn(p, g, u, v); const bool upright = fabsf(g.y) < .75f; const bool painted = s.a < .10f; V3 askew(0, 0, 0);
  if (painted) { s.a = s.a*1.7f+.030f; s.hue = s.hue*V3(1.03f, 1, .96f); }
  const float pw = painted ? 1.75f : 1.2f, ph = painted ? 1.38f : 2.05f; const int i = (int)floorf(u/pw), j = (int)floorf(v/ph); const float a = u-i*pw, b = v-j*ph, e = min(min(a, pw-a), min(b, ph-b));
  const float there = smooth(1.2f, 3.5f, pw/max(seen, 1e-4f)), line = max(.009f, seen*.40f), h = hash1(i, j, 61);
  s.a *= 1+.55f*(h-.5f)*there; if (h > .92f) s.a *= 1+.45f*there;      // one plate painted over
  s.a *= 1-.55f*there*smooth(line*1.5f, line*.5f, e);
  s.a *= 1+.55f*there*smooth(line*2.f, line*.3f, fabsf(b-(ph-2.6f*line)));      // the lit lip under each seam
  askew = V3(hash1(i, j, 62)-.5f, hash1(i, j, 63)-.5f, hash1(i, j, 64)-.5f)*(.07f*there);
  s.a *= 1+.28f*noise(p*.23f+V3(13.f))+.17f*noise(p*.9f)*smooth(.6f, .2f, seen);
  if (!painted && seen < .12f) s.a *= 1+.22f*noise(p*3.7f)*smooth(.12f, .04f, seen);
  // bolt heads in rows along the seams; pale runs of dirt washed down from each of them
  { const float bu = a-.21f*floorf(a/.21f)-.105f, bv = min(fabsf(b-.09f), fabsf(ph-b-.09f)), r = max(.022f, seen*.5f); s.a *= 1+.9f*smooth(r, r*.4f, sqrtf(bu*bu+bv*bv))*smooth(.07f, .025f, seen); }
  if (upright) { s.a *= 1+.45f*noise(V3(p.x*2.7f, p.y*.14f, p.z*2.7f))*smooth(.35f, .1f, seen); s.a *= 1+.9f*smooth(.15f, .7f, noise(V3(u*5.f, v*.45f, (float)j)))*smooth(.9f, 0, ph-b)*smooth(.2f, .06f, seen); if (seen < .05f) s.a *= 1+1.1f*smooth(.52f, .80f, noise(V3(u*31.f, v*4.f+u*9.f, 0)))*smooth(.05f, .012f, seen);
    float rust = smooth(.22f, .62f, noise(V3(p.x*.55f, p.y*.33f, p.z*.55f)+V3(41.f))); if (rust > 0) rust *= smooth(-.15f, .5f, noise(V3(p.x*4.f, p.y*.3f, p.z*4.f)))*smooth(ph*.95f, .05f, ph-b);
    if (rust > 0) { s.hue = s.hue*V3(1+.85f*rust, 1-.06f*rust, 1-.42f*rust); s.a *= 1+.25f*rust; }
    s.a *= 1-.30f*smooth(6.f, .2f, p.y); }
  else if (g.y > 0) { const float dust = clampf(.55f+.6f*noise(p*1.4f), 0, 1); s.a = mixf(s.a, .17f, .65f*dust); s.hue = s.hue*V3(1+.14f*dust, 1, 1-.16f*dust); }
  s.a = clampf(s.a, .02f, .75f); s.hue = s.hue/max(lum(s.hue), .1f); return askew; }
inline float cracks(V3 p, float scale, int seed) { V3 q = p*scale+V3(noise(p*scale*1.7f), noise(p*scale*1.7f+V3(9.f)), noise(p*scale*1.7f+V3(23.f)))*.55f; return cells(q, seed)/scale; }
inline Skin skin(int m, V3 p, V3 g, V3 n, u32 o, bool fine, float seen = .01f, float under = 0) {      // seen: how wide a point of the picture is there; under: whether something juts out above
  Skin s; s.n = n; V3 own = colourOf(m, o); s.a = lum(own); s.hue = own/s.a; static const bool plain = getenv("PLAIN") != nullptr; if (plain || !fine) return s; float u, v, t;
  V3 askew; if (const int k = isWall(m) || (m == GRANITE && owns(m, o)) ? surfaceOf(m, o) : 0) {
    const Face& f = FACES[k]; flatOn(p, g, u, v); const Joint j = jointAt(f, cutOf(m, o), u, v); const bool upright = fabsf(g.y) < .75f;
    if (f.h > 0) { const float far_ = smooth(1.1f, 3.f, j.dh/max(seen, 1e-4f)), line = max(f.joint, seen*.42f); s.a *= 1-f.dark*(1+.6f*noise(p*.55f+V3(11.f)))*far_*(1-smooth(line*.55f, line*1.45f, j.e)); { const float course = smooth(.9f, 2.2f, j.dh/max(seen, 1e-4f)); s.a *= 1+f.tone*.55f*(hash1((int)floorf((v-cutOf(m, o).v)/j.dh), 7)-.5f)*course; if (j.t2 > .5f && j.t > .955f) s.a *= 1+.34f*course; } s.a *= 1+f.tone*(.7f*(j.t-.5f)*(.35f+.65f*far_)+.55f*(j.t2-.5f)); s.hue = s.hue*V3(1+f.warm*(j.t-.5f), 1, 1-f.warm*(j.t-.5f)); askew = V3(hash1((int)(j.t*9999), 1)-.5f, hash1((int)(j.t*9999), 2)-.5f, hash1((int)(j.t*9999), 3)-.5f)*(2*f.tilt*far_);
      if ((k == REDBRICK || k == OLDBRICK) && j.t > .93f) s.a *= 1-.35f*far_; }      // here and there one burnt too long
    if (k == STRIPED) { float q = u/1.3f; s.a *= 1-.26f*smooth(.30f, .27f, fabsf(q-floorf(q)-.5f)); }      // stripes of darker brick that make the flat wall look folded
    if (k == CARVED) s.a *= .50f+.62f*carving(u, v);
    if (f.speck > 0) { const float near_ = smooth(.09f, .015f, seen); s.a *= 1+f.speck*(near_*1.1f*noise(p*42.f)+.55f*noise(p*9.f)+.30f*noise(p*3.1f)); }
    if (f.bands > 0) s.a *= 1+f.bands*(.8f*noise(V3(p.x*.5f, p.y*7.f, p.z*.5f))+.5f*noise(V3(p.x*.9f, p.y*19.f, p.z*.9f))*smooth(.08f, .02f, seen));
    if (upright && f.streak > 0) { s.a *= 1-f.streak*smooth(-.02f, .42f, fbm(V3(p.x*1.5f, p.y*.10f, p.z*1.5f), 4)); s.a *= 1-f.streak*.45f*smooth(.05f, .45f, fbm(p*.22f, 3)); if (m != GRANITE) s.a *= 1-f.streak*.5f*smooth(9.f, 0.f, p.y); }      // rain; the breath of the street
    if (under > 0) s.a *= 1-min(.8f, f.soot*1.45f+.14f)*under*(.62f+.75f*max(0.f, noise(V3(p.x*2.6f, p.y*.35f, p.z*2.6f))+.25f));
    { V3 tint; s.a *= weathered(cutOf(m, o), p, u, v, seen, upright, tint); s.hue = s.hue*tint; }
    if (k == PRECAST && noise(p*.21f+V3(4.f)) > .10f) s.a *= mixf(.74f, 1, smooth(.003f, .022f+seen*.3f, cracks(p, .33f, 5)));
    const float e = max(k == CARVED ? .012f : .008f, seen*.35f), h = relief(m, p, g, o, seen); V3 grad(relief(m, p+V3(e,0,0), g, o, seen)-h, relief(m, p+V3(0,e,0), g, o, seen)-h, relief(m, p+V3(0,0,e), g, o, seen)-h); grad = grad/e; grad = grad-n*dot(grad, n); s.n = unit(n-grad*.9f+askew); s.a = clampf(s.a, .02f, .75f); s.hue = s.hue/max(lum(s.hue), .1f); return s; }
  if (m == GRANITE) { flatOn(p, g, u, v); float e = grout(u, v, 1.5f, .75f, &t, 5); s.a *= (.74f+.26f*smooth(.003f, .018f, e))*(.92f+.14f*t); }
  if (m == PAVING || m == ASPHALT || m == PAINT) groundTone(s, m, p, seen);
  if (m == ENAMEL || m == CLOTH || m == RUBBER || m == CHROME) thingTone(s, m, p, g, o, seen);
  if (m == COPPERY) s.a *= 1-.30f*smooth(-.1f, .45f, fbm(V3(p.x*1.7f, p.y*.5f, p.z*1.7f), 4));
  V3 plate(0, 0, 0); if (m == STEEL) plate = steelTone(s, p, g, seen);
  const float e = .016f; float h = relief(m, p, g, o, seen); V3 grad(relief(m, p+V3(e,0,0), g, o, seen)-h, relief(m, p+V3(0,e,0), g, o, seen)-h, relief(m, p+V3(0,0,e), g, o, seen)-h); grad = grad/e; grad = grad-n*dot(grad, n); s.n = unit(n-grad*.8f+plate); return s;
}

// ---- the camera: shifted instead of tilted where it can be. u and v of the picture are sideways and upwards for one metre ahead.
struct Camera { V3 at; float u0, u1, v1, k; V3 r{1,0,0}, up{0,1,0}, f{0,0,-1}; vector<V3> spots; void aim(float right, float high) { f = V3(sinf(right)*cosf(high), sinf(high), -cosf(right)*cosf(high)); r = V3(cosf(right), 0, sinf(right)); up = cross(r, f); } } cam;      // k: points for each unit; aim: how far it is turned to the right and tilted up; spots: if there are any, the picture shows all that is around each of them, side by side
V3 sunWay = unit(V3(-.17f, .55f, -1.f)); float sunSoft = .012f; int bounces = 3;      // Times Square looks south: at noon in winter the sun stands low behind the tower
inline V3 around(V3 n, float r1, float r2) { float a = 2*PI*r1, r = sqrtf(r2); V3 t = unit(fabsf(n.x) > .6f ? cross(V3(0,1,0), n) : cross(V3(1,0,0), n)), b = cross(n, t); return unit(t*(cosf(a)*r)+b*(sinf(a)*r)+n*sqrtf(max(0.f, 1-r2))); }
inline float skyLight(V3 d) { return .60f+.30f*max(d.y, 0.f)+.55f*powf(max(0.f, dot(d, sunWay)), 5.f); }
struct Mirrored { u32 id; float w, u, v; };
struct Pixel { float c[2][SHINES], s[2][SHINES]; V3 n, hue; float a, gone, air; Mirrored in[5]; int ins;      // c: the light in two halves, so that their difference tells how rough it still is; s: the part that is mirrored
  void mirror(u32 id, float w, float u, float v) { for (int i = 0; i < ins; i++) if (in[i].id == id) { in[i].w += w; in[i].u += u*w; in[i].v += v*w; return; } if (ins < 5) in[ins++] = { id, w, u*w, v*w }; } };
inline V3 softNormal(const Hit& h, V3 g) { const u32* t = &world.t[h.tri*3]; if (world.n[t[0]*2] == 32767) return g; return unit(openNormal(&world.n[t[0]*2])*(1-h.u-h.v)+openNormal(&world.n[t[1]*2])*h.u+openNormal(&world.n[t[2]*2])*h.v); }
// A shop behind its window: figures and tables with goods right behind the glass, shelves full of things at the back, spots in the ceiling.
#include "m_glass.h"
// Where on its board a look lands: from the left edge to the right one, from the lower edge to the upper one.
inline void onBoard(const Board& b, V3 p, float& u, float& v) { V3 q = p-b.o; if (b.round) { u = (atan2f(q.x, q.z)-b.a0)/(b.a1-b.a0); v = q.y/b.v.y; } else { u = dot(q, b.u)/dot(b.u, b.u); v = dot(q, b.v)/dot(b.v, b.v); } u = clampf(u, 0, 1); v = clampf(v, 0, 1); }
// Light that comes straight from the sun and from the boards and lamps of every group.
inline void shone(V3 from, V3 p, V3 g, V3 sn, float through, int tries_, Rng& r, float* c) {
  { V3 w = unit(sunWay+V3(r()-.5f, r()-.5f, r()-.5f)*(sunSoft*2)); float k = dot(w, sn); if (k > 0 && dot(w, g) > 0 && !blocked(from, w, 1500)) c[SUN] += through*k; }
  for (int q = MID; q <= NORTH; q++) { auto& all = lamps[q]; int n = (int)all.size(); if (!n) continue; int tries = min(n, tries_); float sum = 0, best = 0; V3 to;
    for (int i = 0; i < tries; i++) { const Lamp& l = all[min(n-1, (int)(r()*n))]; V3 x; float e; if (l.kind) { x = l.at+l.u*r()+l.v*r(); V3 w = x-p; float dd = dot(w, w); w = w/sqrtf(dd); float cl = -dot(w, l.way), cs = dot(w, sn); if (cl <= 0 || cs <= 0) continue; e = l.power*cl*cs/dd*len(cross(l.u, l.v)); } else { x = l.at+V3(r()-.5f, r()-.5f, r()-.5f)*(l.size*2); V3 w = x-p; float dd = dot(w, w); w = w/sqrtf(dd); float cs = dot(w, sn), cl = -dot(w, l.way); if (cs <= 0 || cl <= l.out) continue; e = l.power*cs/max(dd, .3f)*smooth(l.out, l.in, cl); } if (e <= 0) continue; sum += e; if (r()*sum < e) { to = x; best = e; } }
    if (sum <= 0) continue; V3 w = to-from; float dist = len(w); w = w/dist; if (dot(w, g) <= 0 || blocked(from, w, dist-.15f)) continue; c[q] += through*sum*n/tries/PI; }
}
inline float fresnel(float c, float f0) { return f0+(1-f0)*powf(1-c, 5.f); }
inline V3 lobe(V3 d, V3 n, float rough, Rng& r) { V3 w = n; if (rough > 0) { float an = 2*PI*r(), e = rough*sqrtf(-logf(max(1e-4f, r()))); V3 t = unit(fabsf(n.x) > .6f ? cross(V3(0,1,0), n) : cross(V3(1,0,0), n)); w = unit(n+t*(cosf(an)*e)+cross(n, t)*(sinf(an)*e)); } return unit(d-w*(2*dot(d, w))); }
struct Spot { Hit h; V3 p, g, n; int m; u32 ob; bool back; };
inline bool meet(V3 o, V3 d, Spot& s) { if (!nearest(o, d, s.h)) return false; const u32* t = &world.t[s.h.tri*3]; V3 a = world.p[t[0]]; s.g = unit(cross(world.p[t[1]]-a, world.p[t[2]]-a)); s.m = world.mat[s.h.tri]; s.ob = world.obj[s.h.tri]; s.p = o+d*s.h.t; s.back = dot(s.g, d) > 0; s.n = softNormal(s.h, s.g); if (s.back) s.g = -s.g; if (dot(s.n, s.g) < 0) s.n = -s.n; if (dot(s.n, d) > -.02f) s.n = unit(s.n-d*(dot(s.n, d)+.02f)); if (s.m == LED && s.back) s.m = STEEL; return true; }
// A pane is never quite flat, and no two hang quite the same way.
// The large flat panes of the shops are the straightest: letters of neon stay letters in them.
// A way of light after the first point: `mirrored` says that it came over something smooth, so boards are seen and not only felt.
inline void walk(V3 o, V3 d, Rng& r, float through, int k, bool mirrored, float* c) {
  for (; k <= bounces; k++) { Spot s; if (!meet(o, d, s)) { c[SKY] += through*skyLight(d); return; }
    if (s.m == LED) { if (mirrored) c[feeds[boards[s.ob-BOARD0].group]] += through; return; }
    if (s.m == LIGHT) { if (mirrored) c[STREET] += through*min(room[s.ob].lit, 4.f); return; }
    if (s.m == GLASS) { float f = glassShine(max(0.f, -dot(d, s.n))); if (r() < f) { V3 w = waved(s.n, s.p, s.ob); d = unit(d-w*(2*dot(d, w))); if (dot(d, s.g) <= .001f) d = unit(d+s.g*(.002f-dot(d, s.g))); o = s.p+s.g*.004f; mirrored = true; continue; } c[ROOMS] += through*lum(inside(s.p, d, s.g, s.ob)); return; }
    Skin q = skin(s.m, s.p, s.g, s.n, s.ob, false); through *= q.a; V3 from = s.p+s.g*.004f; mirrored = false; shone(from, s.p, s.g, q.n, through, 2, r, c); if (k == bounces) return;
    d = around(q.n, r(), r()); if (dot(d, s.g) <= 0) return; o = from; }
}
inline bool isGround(int m, V3 g) { return (m == ASPHALT || m == PAVING || m == PAINT) && g.y > .9f; }
inline void trace(V3 o, V3 d, Rng& r, Pixel& out, int half) {
  Spot s; if (!meet(o, d, s)) { out.gone += 1; out.air += 1; return; } float* c = out.c[half]; out.n += s.n; out.air += 1-expf(-dot(s.p-cam.at, cam.f)/520.f); V3 from = s.p+s.g*.004f;
  if (s.m == LED) { out.c[0][BOARDS] += 1; return; }
  if (s.m == LIGHT) { const Room& l = room[s.ob]; out.c[0][GLOWS] += l.lit; out.hue += l.hue/lum(l.hue)*(l.lit*3); return; }
  if (s.m == GLASS) { float f = glassShine(max(0.f, -dot(d, s.n))); V3 w = waved(s.n, s.p, s.ob), q = unit(d-w*(2*dot(d, w))); if (dot(q, s.g) <= .001f) q = unit(q+s.g*(.002f-dot(q, s.g))); out.hue += V3(.93f,1.02f,1.04f)*.06f; Spot m; 
    if (!meet(from, q, m)) out.s[half][SKY] += f*skyLight(q); else if (m.m == LED) { float u, v; onBoard(boards[m.ob-BOARD0], m.p, u, v); out.mirror(m.ob-BOARD0+1, f, u, v); } else walk(from, q, r, f, 1, true, out.s[half]);
    V3 in = inside(s.p, d, s.g, s.ob)*(1-f); out.c[0][ROOMS] += lum(in); out.hue += in*.5f; return; }
  const float seen = dot(s.p-o, cam.f)/max(cam.k, 1.f); float under = 0; if (isWall(s.m) || s.m == GRANITE || s.m == STEEL) { if (fabsf(s.g.y) < .75f && blocked(from, unit(V3(0,1,0)+s.g*.30f), .10f+1.7f*r()*r())) under = 1; }      // the shorter the way up to a ledge, the more dirt
  Skin q = skin(s.m, s.p, s.g, s.n, s.ob, true, max(.004f, fabsf(seen)), under); if (dot(q.n, d) > -.02f) q.n = unit(q.n-d*(dot(q.n, d)+.02f));
  if (isGround(s.m, s.g)) { float w = wetness(s.p, s.m); out.c[0][WET] += mixf(.26f, 1.f, w); q.a *= mixf(.94f, .72f, w); }      // water makes it darker
  Stuff u = stuff[s.m]; if (isWall(s.m) || (s.m == GRANITE && owns(s.m, s.ob))) { const Face& f = FACES[surfaceOf(s.m, s.ob)]; u.shine = f.shine; u.rough = f.blur; } if (u.shine > 0) { float f = fresnel(max(0.f, -dot(d, q.n)), u.shine)*(u.rough > .12f ? .7f : 1.f); V3 w = lobe(d, u.rough < .05f ? s.n : q.n, u.rough, r); if (dot(w, s.g) > .001f) walk(from, w, r, f, 1, true, out.s[half]); }
  out.a += q.a; out.hue += q.hue*q.a; shone(from, s.p, s.g, q.n, q.a, 6, r, c); V3 w = around(q.n, r(), r()); if (dot(w, s.g) > 0) walk(from, w, r, q.a, 1, false, c);
}
// Channels one after the other: the shines, normal, how light the surface is, open sky, haze, the colour (parts of red and blue), which board
// glass mirrors and where on it, then of the middle of each point: distance, board, room, kind.
enum { NX = SHINES, NY, NZ, TONE, GONE, AIR, HUER, HUEB, MIRROR, MIRRORU, MIRRORV, FARNESS, BOARD, ROOM, KIND, CHANNELS };
struct Picture { int w, h; vector<float> c; };
// All around on a square: the upper half of the world is a diamond in its middle, the lower half lies folded out in the corners.
inline V3 octa(float u, float v) { u = u*2-1; v = v*2-1; float y = 1-fabsf(u)-fabsf(v); if (y < 0) { float a = u; u = (1-fabsf(v))*(a < 0 ? -1.f : 1.f); v = (1-fabsf(a))*(v < 0 ? -1.f : 1.f); } return unit(V3(u, y, v)); }
inline V3 look(float px, float py) { return unit(cam.r*(cam.u0+px/cam.k)+cam.up*(cam.v1-py/cam.k)+cam.f); }
// What is left of the grain: neighbours of the same surface share their light, as long as it does not differ more than chance would have it.
inline void clean(int w, int h, vector<float>& light, vector<float>& rough, const vector<float>& im, const vector<float>& solid, int levels = 5) {
  const size_t N = (size_t)w*h; enum { G = 8, T = 24 }; vector<float> a(light), b(light.size()), va(rough), vb(rough.size()); auto P = [&](int c) { return &im[c*N]; }; const float *nx = P(NX), *ny = P(NY), *nz = P(NZ), *far_ = P(FARNESS);
  { vector<float> t(rough.size()); parallel(h, 8, [&](int y) { for (int x = 0; x < w; x++) { size_t i = (size_t)y*w+x; float s[G] = {}, n = 0; for (int v = -2; v <= 2; v++) for (int u = -2; u <= 2; u++) { int X = x+u, Y = y+v; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; size_t j = (size_t)Y*w+X; if (solid[j] <= .02f) continue; n++; for (int g = 0; g < G; g++) s[g] += rough[j*G+g]; } for (int g = 0; g < G; g++) t[i*G+g] = n ? s[g]/n : 0; } }); va.swap(t); }
  for (int level = 0; level < levels; level++) { const int step = 1<<level; parallel((h+T-1)/T, 1, [&](int q) { for (int y = q*T; y < min(h, q*T+T); y++) for (int x = 0; x < w; x++) { size_t i = (size_t)y*w+x; if (solid[i] <= .02f) { for (int g = 0; g < G; g++) { b[i*G+g] = a[i*G+g]; vb[i*G+g] = va[i*G+g]; } continue; }
      float sum[G], var[G], all[G], scale[G]; static const float K[3] = { .375f, .25f, .0625f }; for (int g = 0; g < G; g++) { sum[g] = a[i*G+g]*.1406f; var[g] = va[i*G+g]*.01977f; all[g] = .1406f; scale[g] = 1/(3.2f*sqrtf(max(0.f, va[i*G+g]))+1e-5f); }
      for (int v = -2; v <= 2; v++) for (int u = -2; u <= 2; u++) { if (!u && !v) continue; int X = x+u*step, Y = y+v*step; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; size_t j = (size_t)Y*w+X; if (solid[j] <= .02f) continue; float dx = nx[i]-nx[j], dy = ny[i]-ny[j], dz = nz[i]-nz[j], e = (dx*dx+dy*dy+dz*dz)*22+fabsf(far_[i]-far_[j])/(.012f*far_[i]*step+.05f); if (e > 7) continue; float k = K[abs(u)]*K[abs(v)]*expf(-e);
        for (int g = 0; g < G; g++) { float t = fabsf(a[i*G+g]-a[j*G+g])*scale[g], m = t > 6 ? 0 : k*expf(-t); sum[g] += a[j*G+g]*m; var[g] += va[j*G+g]*m*m; all[g] += m; } }
      for (int g = 0; g < G; g++) { b[i*G+g] = sum[g]/all[g]; vb[i*G+g] = var[g]/(all[g]*all[g]); } } }); a.swap(b); va.swap(vb); }
  light.swap(a);
}
// `under`: what a wet street mirrors. The eye lies as far below the street as it stands above it, and every look begins on the street.
inline Picture shoot(int w, int h, int spp, bool under = false) {
  Picture im{ w, h, vector<float>((size_t)CHANNELS*w*h) }; enum { T = 32, G = 8 }; int tx = (w+T-1)/T, ty = (h+T-1)/T; double t0 = seconds(); size_t N = (size_t)w*h; int side = max(1, (int)sqrtf((float)spp)); vector<float> light(N*G), rough(N*G), solid(N), shiny(N*G), glint(N*G), all(N, 1.f);
  const int cells = (int)cam.spots.size(), each = cells ? w/cells : w; auto way = [&](float x, float y) { return cells ? octa(fract(x/each), y/h) : look(x, y); };
  auto start = [&](V3 d, int x) { return cells ? cam.spots[x/each] : under && d.y > 1e-5f ? cam.at+d*((.17f-cam.at.y)/d.y) : cam.at; };
  parallel(tx*ty, 1, [&](int q) { int X = q%tx*T, Y = q/tx*T; for (int y = Y; y < min(h, Y+T); y++) for (int x = X; x < min(w, X+T); x++) { Rng r(hashu(y*w+x)+977u); Pixel p; memset(&p, 0, sizeof p); size_t i = (size_t)y*w+x;
    for (int s = 0; s < spp; s++) { float jx = ((s%side)+r())/side, jy = ((s/side%side)+r())/side; V3 d = way(x+min(jx, .999f), y+jy); trace(start(d, x), d, r, p, (s+s/side)&1); }
    float k = 1.f/spp, a = p.a*k; for (int g = SKY; g <= NORTH; g++) { float one = p.c[0][g]*2*k, two = p.c[1][g]*2*k, e = 1/max(a, .004f); light[i*G+g] = (one+two)*.5f*e; rough[i*G+g] = sq((one-two)*.5f*e); float three = p.s[0][g]*2*k, four = p.s[1][g]*2*k; shiny[i*G+g] = (three+four)*.5f; glint[i*G+g] = sq((three-four)*.5f); } solid[i] = a;
    for (int g : { ROOMS, GLOWS, BOARDS, WET }) im.c[g*N+i] = (p.c[0][g]+p.c[1][g]+p.s[0][g]+p.s[1][g])*k; im.c[NX*N+i] = p.n.x*k; im.c[NY*N+i] = p.n.y*k; im.c[NZ*N+i] = p.n.z*k; im.c[TONE*N+i] = a; im.c[GONE*N+i] = p.gone*k; im.c[AIR*N+i] = p.air*k; float t = p.hue.x+p.hue.y+p.hue.z; im.c[HUER*N+i] = t > 0 ? p.hue.x/t : 1/3.f; im.c[HUEB*N+i] = t > 0 ? p.hue.z/t : 1/3.f;
    if (p.ins) { int best = 0; for (int s = 1; s < p.ins; s++) if (p.in[s].w > p.in[best].w) best = s; for (int s = 0; s < p.ins; s++) if (s != best) shiny[i*G+feeds[boards[p.in[s].id-1].group]] += p.in[s].w*k; auto& m = p.in[best]; im.c[GLOSS*N+i] = m.w*k; im.c[MIRROR*N+i] = m.id; im.c[MIRRORU*N+i] = m.u/m.w; im.c[MIRRORV*N+i] = m.v/m.w; }
    V3 d = way(x+.5f, y+.5f); Hit hit; V3 o = start(d, x); if (nearest(o, d, hit)) { int m = world.mat[hit.tri]; u32 b = world.obj[hit.tri]; V3 at_ = o+d*hit.t; im.c[FARNESS*N+i] = cells ? hit.t : dot(at_-cam.at, cam.f); if (m == LED) im.c[BOARD*N+i] = b-BOARD0+1; else if (m == GLASS || m == LIGHT) im.c[ROOM*N+i] = room[b].neon >= 0 ? 241+room[b].neon : 1+hashu(b)%240; im.c[KIND*N+i] = at_.y < .22f && (m == ASPHALT || m == PAVING || m == PAINT) ? 1 : 0; } else { im.c[FARNESS*N+i] = 1e4f; im.c[KIND*N+i] = 2; } } });
  double t1 = seconds(); if (!getenv("RAW")) { clean(w, h, light, rough, im.c, solid); clean(w, h, shiny, glint, im.c, all, 3); } for (int g = SKY; g <= NORTH; g++) for (size_t i = 0; i < N; i++) im.c[g*N+i] = light[i*G+g]*max(solid[i], .004f)+shiny[i*G+g];
  printf("picture %dx%d, %d rays a point: %.1f s, and %.1f s for the grain\n", w, h, spp, t1-t0, seconds()-t1); return im;
}
inline void keep(Picture& im, const char* file) { FILE* f = fopen(file, "wb"); int head[3] = { im.w, im.h, CHANNELS }; fwrite(head, 4, 3, f); fwrite(im.c.data(), 4, im.c.size(), f); fclose(f); }
// Light for all that moves: at the places of a grid, as high as somebody's chest, what a white thing gets that looks to one of the six sides
// (+x -x up down +z -z), from each group. Places inside of something take what their neighbours have.
struct Grid { float x0, d0, step; int nx, nd; };
inline void probes(const Grid& g, float y, int rays, const char* file) {
  enum { S = 6, G = 8 }; const int N = g.nx*g.nd; vector<float> v((size_t)N*S*G); vector<uint8_t> free_(N); double t0 = seconds(); static const V3 side[S] = { {1,0,0}, {-1,0,0}, {0,1,0}, {0,-1,0}, {0,0,1}, {0,0,-1} };
  parallel(N, 2, [&](int i) { Rng r(hashu(i)+4711u); V3 p = at(g.x0+(i%g.nx)*g.step, y, g.d0+(i/g.nx)*g.step); int in = 0, close_ = 0; for (int k = 0; k < 48; k++) { V3 d = octa(r(), r()); Spot s; if (meet(p, d, s)) { in += s.back; close_ += s.h.t < .35f; } } free_[i] = in < 14 && close_ < 24; if (!free_[i]) return;
    for (int a = 0; a < S; a++) { float c[SHINES] = {}; for (int k = 0; k < rays; k++) { shone(p, p, side[a], side[a], 1, 4, r, c); walk(p, around(side[a], (k%8+r())/8, (k/8%8+r())/8), r, 1, 1, false, c); } for (int q = 0; q < G; q++) v[((size_t)i*S+a)*G+q] = c[SKY+q]/rays; } });
  for (int round = 0; round < 40; round++) { vector<uint8_t> next(free_); int left = 0; for (int i = 0; i < N; i++) if (!free_[i]) { int x = i%g.nx, z = i/g.nx, n = 0; float sum[S*G] = {}; for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) { int X = x+a, Z = z+b; if (X < 0 || Z < 0 || X >= g.nx || Z >= g.nd || !free_[Z*g.nx+X]) continue; n++; for (int q = 0; q < S*G; q++) sum[q] += v[(size_t)(Z*g.nx+X)*S*G+q]; } if (!n) { left++; continue; } for (int q = 0; q < S*G; q++) v[(size_t)i*S*G+q] = sum[q]/n; next[i] = 1; } free_ = next; if (!left) break; }
  FILE* f = fopen(file, "wb"); int32_t head[3] = { g.nx, g.nd, S*G }; float from[4] = { g.x0, g.d0, g.step, y }; fwrite(head, 4, 3, f); fwrite(from, 4, 4, f); fwrite(v.data(), 4, v.size(), f); fclose(f); printf("light at %d places: %.1f s\n", N, seconds()-t0);
}
// Where somebody can walk: a drawing of the ground, a quarter of a metre for each point. 0 something stands there, 1 pavement, 2 street.
inline void freeGround(float x0, float d0, int nx, int nd, float cell, const char* file) {
  vector<uint8_t> v((size_t)nx*nd), in((size_t)((nx+3)/4)*((nd+3)/4)); int bx = (nx+3)/4, bd = (nd+3)/4;
  parallel(bd, 2, [&](int j) { for (int i = 0; i < bx; i++) { Rng r(hashu(j*bx+i)+5u); V3 p = at(x0+(i*4+2)*cell, 1.25f, d0+(j*4+2)*cell); int n = 0; for (int k = 0; k < 32; k++) { V3 d = octa(r(), r()); d.y = fabsf(d.y); Spot s; if (meet(p, unit(d), s) && s.back) n++; } in[(size_t)j*bx+i] = n > 9; } });
  parallel(nd, 4, [&](int j) { for (int i = 0; i < nx; i++) { if (in[(size_t)(j/4)*bx+i/4]) continue; int kind = 0; for (int k = 0; k < 5; k++) { Spot s; float a = k ? .25f : 0; V3 p = at(x0+(i+.5f+(k == 1 ? a : k == 2 ? -a : 0))*cell, 2.2f, d0+(j+.5f+(k == 3 ? a : k == 4 ? -a : 0))*cell); if (!meet(p, V3(0,-1,0), s) || !(s.m == ASPHALT || s.m == PAVING || s.m == PAINT || s.m == GRANITE || s.m == STEEL) || s.p.y > .19f) { kind = 0; break; } kind = s.p.y > .08f ? 1 : 2; } v[(size_t)j*nx+i] = (uint8_t)kind; } });
  FILE* f = fopen(file, "wb"); int32_t h[2] = { nx, nd }; float g[3] = { x0, d0, cell }; fwrite(h, 4, 2, f); fwrite(g, 4, 3, f); fwrite(v.data(), 1, v.size(), f); fclose(f);
}
