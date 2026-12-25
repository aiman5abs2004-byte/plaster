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
inline u32 dyeOf(int m, V3 c, uint8_t surface = USUAL, Cut k = {}) { if (!surface) surface = usual(m); static std::map<std::array<int,8>, u32> known; auto q = [](float x) { return (int)roundf(x*1000); }; const std::array<int,8> key{ m*100+surface, q(c.x), q(c.y), q(c.z), q(k.w), q(k.h), q(k.u), q(k.v) }; auto it = known.find(key); if (it != known.end()) return it->second;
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
inline float relief(int m, V3 p, V3 g, u32 o = 0, float seen = .01f) {
  float u, v; if (isWall(m)) { flatOn(p, g, u, v); const int k = surfaceOf(m, o); return bumps(FACES[k], k, cutOf(m, o), p, u, v, seen); } if (m == GRANITE) { flatOn(p, g, u, v); const int k = owns(m, o) ? surfaceOf(m, o) : 0; if (k) return bumps(FACES[k], k, cutOf(m, o), p, u, v, seen); }
  switch (m) {
    case GRANITE: { flatOn(p, g, u, v); float t, e = grout(u, v, 1.5f, .75f, &t, 5); return .014f*smooth(.003f, .018f, e)+.003f*noise(p*11.f); }
    case PAVING: { float t, e = grout(p.x, p.z, .92f, .46f, &t, 9); return .012f*smooth(.003f, .022f, e)+.004f*t+.005f*fbm(p*2.2f, 3); }
    case ASPHALT: case PAINT: return .012f*fbm(p*1.3f, 4)+.006f*noise(p*13.f);
    case STEEL: return .004f*noise(p*2.f);
    case COPPERY: return .010f*fbm(p*2.f, 3);
    case LEAF: return .06f*noise(p*9.f);
  } return 0;
}
inline float cracks(V3 p, float scale, int seed) { V3 q = p*scale+V3(noise(p*scale*1.7f), noise(p*scale*1.7f+V3(9.f)), noise(p*scale*1.7f+V3(23.f)))*.55f; return cells(q, seed)/scale; }
inline Skin skin(int m, V3 p, V3 g, V3 n, u32 o, bool fine, float seen = .01f, float under = 0) {      // seen: how wide a point of the picture is there; under: whether something juts out above
  Skin s; s.n = n; V3 own = colourOf(m, o); s.a = lum(own); s.hue = own/s.a; static const bool plain = getenv("PLAIN") != nullptr; if (plain || !fine) return s; float u, v, t;
  V3 askew; if (const int k = isWall(m) || (m == GRANITE && owns(m, o)) ? surfaceOf(m, o) : 0) {
    const Face& f = FACES[k]; flatOn(p, g, u, v); const Joint j = jointAt(f, cutOf(m, o), u, v); const bool upright = fabsf(g.y) < .75f;
    if (f.h > 0) { const float far_ = smooth(1.1f, 3.f, j.dh/max(seen, 1e-4f)), line = max(f.joint, seen*.42f); s.a *= 1-f.dark*far_*(1-smooth(line*.55f, line*1.45f, j.e)); s.a *= 1+f.tone*(.7f*(j.t-.5f)*(.35f+.65f*far_)+.55f*(j.t2-.5f)); s.hue = s.hue*V3(1+f.warm*(j.t-.5f), 1, 1-f.warm*(j.t-.5f)); askew = V3(hash1((int)(j.t*9999), 1)-.5f, hash1((int)(j.t*9999), 2)-.5f, hash1((int)(j.t*9999), 3)-.5f)*(2*f.tilt*far_);
      if ((k == REDBRICK || k == OLDBRICK) && j.t > .93f) s.a *= 1-.35f*far_; }      // here and there one burnt too long
    if (k == STRIPED) { float q = u/1.3f; s.a *= 1-.26f*smooth(.30f, .27f, fabsf(q-floorf(q)-.5f)); }      // stripes of darker brick that make the flat wall look folded
    if (k == CARVED) s.a *= .50f+.62f*carving(u, v);
    if (f.speck > 0) { const float near_ = smooth(.09f, .015f, seen); s.a *= 1+f.speck*(near_*1.1f*noise(p*42.f)+.55f*noise(p*9.f)+.30f*noise(p*3.1f)); }
    if (f.bands > 0) s.a *= 1+f.bands*(.8f*noise(V3(p.x*.5f, p.y*7.f, p.z*.5f))+.5f*noise(V3(p.x*.9f, p.y*19.f, p.z*.9f))*smooth(.08f, .02f, seen));
    if (upright && f.streak > 0) { s.a *= 1-f.streak*smooth(-.02f, .42f, fbm(V3(p.x*1.5f, p.y*.10f, p.z*1.5f), 4)); s.a *= 1-f.streak*.45f*smooth(.05f, .45f, fbm(p*.22f, 3)); if (m != GRANITE) s.a *= 1-f.streak*.5f*smooth(9.f, 0.f, p.y); }      // rain; the breath of the street
    if (under > 0) s.a *= 1-f.soot*under*(.62f+.75f*max(0.f, noise(V3(p.x*2.6f, p.y*.35f, p.z*2.6f))+.25f));
    if (k == PRECAST && noise(p*.21f+V3(4.f)) > .10f) s.a *= mixf(.74f, 1, smooth(.003f, .022f+seen*.3f, cracks(p, .33f, 5)));
    const float e = max(k == CARVED ? .012f : .008f, seen*.35f), h = relief(m, p, g, o, seen); V3 grad(relief(m, p+V3(e,0,0), g, o, seen)-h, relief(m, p+V3(0,e,0), g, o, seen)-h, relief(m, p+V3(0,0,e), g, o, seen)-h); grad = grad/e; grad = grad-n*dot(grad, n); s.n = unit(n-grad*.9f+askew); s.a = clampf(s.a, .008f, .92f); return s; }
  if (m == GRANITE) { flatOn(p, g, u, v); float e = grout(u, v, 1.5f, .75f, &t, 5); s.a *= (.74f+.26f*smooth(.003f, .018f, e))*(.92f+.14f*t); }
  if (m == PAVING) { float e = grout(p.x, p.z, .92f, .46f, &t, 9); float band = hash1((int)floorf(p.x/3.7f+p.z*.02f), 4); s.a *= (.70f+.30f*smooth(.003f, .020f, e))*(.84f+.26f*t)*(.86f+.24f*band)*(1-.22f*smooth(.05f, .45f, fbm(p*.45f, 4))); }
  if (m == ASPHALT || m == PAINT) { float w = fbm(p*.32f, 4); s.a *= 1-.25f*smooth(.0f, .5f, w); s.a *= mixf(.66f, 1, smooth(.004f, .030f, cracks(p, .22f, 11))); if (m == PAINT) s.a *= mixf(.62f, 1, smooth(-.22f, .05f, fbm(p*3.1f, 3))); float r = fmodf(fabsf(p.x)+100, 3.1f)-1.55f; s.a *= 1-.10f*exp(-sq(fabsf(r)-.75f)*9); }
  if (m == COPPERY) s.a *= 1-.30f*smooth(-.1f, .45f, fbm(V3(p.x*1.7f, p.y*.5f, p.z*1.7f), 4));
  if (m == STEEL) s.a *= .92f+.16f*noise(p*.7f);
  const float e = .016f; float h = relief(m, p, g); V3 grad(relief(m, p+V3(e,0,0), g)-h, relief(m, p+V3(0,e,0), g)-h, relief(m, p+V3(0,0,e), g)-h); grad = grad/e; grad = grad-n*dot(grad, n); s.n = unit(n-grad*.8f); return s;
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
inline V3 goods(float n, float m) { const V3 all[] = { {.92f,.90f,.86f}, {.85f,.12f,.10f}, {.95f,.70f,.12f}, {.12f,.35f,.78f}, {.10f,.55f,.38f}, {.16f,.16f,.18f}, {.90f,.45f,.55f}, {.62f,.42f,.24f} }; return all[(int)(n*8)&7]*(.55f+.45f*m); }
// What lies and hangs in a shop, all of it soft: nothing here has a hard corner. Things that belong together are of one family of colours.
inline float softBox(float x, float y, float w, float h, float r) { float a = fabsf(x)-w+r, b = fabsf(y)-h+r; return sqrtf(sq(max(a, 0.f))+sq(max(b, 0.f)))+min(max(a, b), 0.f)-r; }
inline V3 family(V3 base, int k, int s) { const float v = hash1(k, s, 91), g = lum(base), m = .55f+.75f*hash1(k, s, 92); return mix(base, V3(g, g*.97f, g*.92f)*1.15f, v < .45f ? .85f : .30f)*m; }
// Shirts and jumpers in piles: every one a cushion with round edges, a little out of line.
inline bool folded(float x, float y, float wide, int most, int seed, V3 base, V3& out) { const float n = floorf(x/wide), u = x-(n+.5f)*wide, thick = .052f; const int l = (int)floorf(y/thick), layers = 1+(int)(hash1((int)n, seed, 3)*most); if (y < 0 || l >= layers) return false; const float v = y-(l+.5f)*thick, d = softBox(u-.010f*(hash1(l, (int)n, seed)-.5f), v, wide*.43f, thick*.49f, thick*.47f); if (d > 0) return false; out = family(base, (int)n*7+l/2, seed)*(.62f+.48f*smooth(-thick*.5f, thick*.4f, v))*(1-.22f*sq(u/(wide*.43f))); return true; }
inline V3 ware(float x, float y, float one, int bay, int o) {
  const float side = .5f+.5f*smooth(.93f, .80f, fabsf(x)); const V3 wall = V3(.90f,.86f,.80f)*(.46f*side), base = goods(hash1(bay, o, 21), hash1(bay, o, 22)); if (y > 2.75f) return wall*1.3f;
  if (one < .56f) {      // clothes on two rails
    for (int tier = 0; tier < 2; tier++) { const float rail = tier ? 2.18f : 1.12f; if (fabsf(y-rail) < .011f && fabsf(x) < .86f) return V3(.62f,.60f,.56f); const float each = .088f, n = floorf(x/each), u = x/each-n-.5f; if (fabsf(x) > .82f) continue; const int id = (int)n+40; if (hash1(id/5, bay, 31+tier) < .16f) continue; const float drop = rail-y, lowest = .62f+.24f*hash1(id/4, bay, 33+tier)+.02f*hash1(id, bay, 34); if (drop > .02f && drop < .07f && fabsf(u) < .07f) return V3(.5f,.48f,.45f); if (drop > .062f+.030f*u*u*4 && drop < lowest-.012f*u*u*4) return family(base, id/4+tier*9, bay+o)*(.52f+.50f*cosf(u*2.7f))*(1-.25f*drop)*(1+.10f*sinf(drop*21+id)*smooth(.1f, .5f, drop)); }
    return wall*(1-.35f*smooth(.3f, 0, y)); }
  const float pitch = .455f, row = floorf(y/pitch), h = y-row*pitch; if (h < .028f) return V3(.80f,.74f,.64f)*.95f; const float shade = 1-.38f*smooth(.30f, pitch, h), kind = hash1((int)row, bay, o+41), up = h-.028f; V3 w; const int seed = bay*13+(int)row*5+o;
  if (fabsf(x) < .90f) { if (kind < .42f) { if (folded(x+1.8f, up, .30f, 5, seed, base, w)) return w*(.7f+.3f*shade); }
    else if (kind < .62f) { const float each = .125f, n = floorf(x/each), u = x-(n+.5f)*each, tall = .20f+.09f*hash1((int)n/3, seed, 5), r = up < tall*.62f ? .040f : mixf(.040f, .014f, smooth(tall*.62f, tall*.80f, up)); if (up < tall && fabsf(u) < r*min(1.f, sqrtf((tall-up)/.012f))) return family(base, (int)n/3, seed)*(.45f+.75f*sqrtf(max(0.f, 1-sq(u/r))))+V3(.35f,.35f,.35f)*expf(-sq((u/r+.45f)/.12f)); }      // bottles, with a light on each
    else if (kind < .82f) { const float each = .36f, n = floorf(x/each), u = x-(n+.5f)*each, body = sqrtf(sq(u/(.135f-.12f*up))+sq((up-.085f)/.095f)); if (up < .19f && (body < 1 || (up < .10f && fabsf(u) < .125f-.05f*sq(up/.10f)))) return family(base, (int)n, seed)*(.55f+.55f*sqrtf(max(0.f, 1-sq(u/.15f)))); const float grip = fabsf(sqrtf(sq(u/.062f)+sq((up-.17f)/.105f))-1); if (up > .15f && grip < .11f) return family(base, (int)n, seed)*.55f; }      // bags
    else { const float each = .30f, n = floorf(x/each), u = x-(n+.5f)*each; if (up < .022f && fabsf(u) < .132f) return family(base, (int)n, seed)*.75f; if (up < .13f && sq(u/.085f)+sq(up/.13f) < 1) return family(base, (int)n, seed)*(.50f+.60f*sqrtf(max(0.f, 1-sq(u/.085f)))); } }      // hats
  return wall*shade; }
inline V3 shop(float s, float y, float ds, float dy, float dn, const Room& r, u32 o) {
  const V3 warm(1.f,.90f,.76f); const float lit = r.lit*1.25f;
  for (int k = 0; k < 2; k++) { float deep = k ? 2.3f : .95f, t = deep/dn, qs = s+ds*t+k*.77f, qy = y+dy*t, c = floorf(qs/1.55f), x = (qs/1.55f-c-.5f)*1.55f, one = hash1((int)c, (int)o, 31+k), two = hash1((int)c, (int)o, 47+k); if (qy < 0 || qy > 2.4f) continue; float up = clampf(qy/2.3f, 0, 1); V3 tint = goods(hash1((int)c, k, 5+(int)o), two)*warm*lit*(.35f+.75f*up);
    if (one < .34f) {      // a figure on a plinth
      float h = qy-.22f; if (qy < .22f && fabsf(x) < .34f) return V3(.80f,.78f,.74f)*lit*.55f; // smooth from head to foot, one arm a little bent
      const float X = x-.02f*sinf(two*40), sx = fabsf(X); auto limb = [&](float ax, float ay, float bx, float by, float ra, float rb, float px) { float dx = bx-ax, dy2 = by-ay, u = clampf(((px-ax)*dx+(h-ay)*dy2)/(dx*dx+dy2*dy2), 0, 1); return sqrtf(sq(px-ax-dx*u)+sq(h-ay-dy2*u))-mixf(ra, rb, u); };
      const float bend_ = X > 0 ? .10f*two : 0, legs = limb(.080f, .86f, .100f, .06f, .088f, .046f, sx), trunk = smin(smin(limb(0, 1.20f, .085f, 1.36f, .115f, .085f, sx), limb(0, 1.04f, 0, 1.20f, .108f, .120f, sx), .08f), limb(0, .90f, .045f, .88f, .110f, .110f, sx), .07f), arm = min(limb(.185f, 1.37f, .235f-.02f*bend_, 1.10f, .048f, .038f, sx), limb(.235f-.02f*bend_, 1.10f, .225f-bend_*1.6f, .86f+bend_*1.1f, .038f, .028f, sx)), coat = min(smin(trunk, limb(.05f, 1.43f, .185f, 1.38f, .045f, .050f, sx), .06f), arm), head = sqrtf(sq(X/.082f)+sq((h-1.66f)/.115f))-1, neck = limb(0, 1.40f, 0, 1.60f, .045f, .040f, sx);
      const float round_ = .55f+.55f*smooth(0, -.075f, coat), leg_ = .55f+.5f*smooth(0, -.05f, legs); if (h > -.02f) { if (coat < 0) return tint*round_; if (legs < 0) return family(goods(two, .5f), (int)c, k)*warm*lit*(.3f+.6f*up)*leg_; if (head < 0 || neck < 0) return V3(.86f,.82f,.76f)*lit*(.62f+.30f*smooth(.1f, -.5f, head)); }
    } else if (one < .62f) {      // a table with folded things on it
      if (qy < .78f && qy > .73f && fabsf(x) < .64f) return V3(.80f,.70f,.56f)*lit*.8f; if (qy < .73f && fabsf(fabsf(x)-.55f+.05f*(.73f-qy)) < .022f) return V3(.4f,.35f,.3f)*lit*.4f;
      if (qy >= .78f && fabsf(x) < .60f) { V3 w; if (folded(x+.60f, qy-.78f, .30f, 2+(int)(3.9f*two), (int)c*5+(int)o+k, tint, w)) return w; }
    } }
  const float deep = 5.6f, tb = deep/dn, tc = dy > 1e-4f ? (r.high-.2f-y)/dy : dy < -1e-4f ? -y/dy : 1e9f, t = max(0.f, min(tb, tc)), qs = s+ds*t, qy = y+dy*t, qn = dn*t, fall = 1/(1+.022f*qn*qn);
  if (t == tc && dy > 0) { float a = fract(qs/1.25f)-.5f, b = fract(qn/1.4f)-.5f, d = sqrtf(a*a*1.56f+b*b*1.96f); return warm*lit*((d < .11f ? 3.2f : .42f+.25f*expf(-d*5))*fall); }
  if (t == tc) return V3(.62f,.52f,.42f)*lit*(.52f*fall);
  float bay = floorf(qs/1.9f), x = fract(qs/1.9f), one = hash1((int)bay, (int)o, 61); if (x < .035f || x > .965f) return warm*lit*(.34f*fall); if (one < .22f && qy > .4f && qy < 2.7f) return goods(hash1((int)bay, 8, (int)o), .9f)*warm*lit*(1.05f*fall);
  return ware((x-.5f)*1.9f, qy, one, (int)bay, (int)o)*warm*lit*fall;
}
// A look through a window: a room with a lit ceiling, a back wall with things before it, a floor; a blind may hang in it.
inline V3 inside(V3 p, V3 d, V3 g, u32 o) {
  const Room& r = room[o]; if (r.lit <= 0) return V3(); V3 ax = unit(cross(V3(0,1,0), g)); float s = dot(p, ax), y = p.y-r.floor, ds = dot(d, ax), dn = max(.05f, -dot(d, g)); float up = y/max(.1f, r.high); const V3 white = hash1(o, 71) < .5f ? V3(1.f,.93f,.82f) : V3(.96f,1.f,1.02f);
  if (r.floor < 1.3f && r.high > 2.8f && r.lit > .2f) return shop(s, y, ds, d.y, dn, r, o);
  if (up > 1-r.blind) { float f = fract(p.y/.05f); return white*(r.lit*(.40f+.16f*f)*(.9f+.1f*hash1((int)floorf(s*2), o))); }
  const float deep = 5.5f, wide = 4.8f; float tb = deep/dn, tc = d.y > 1e-4f ? (r.high-.25f-y)/d.y : d.y < -1e-4f ? -y/d.y : 1e9f; float cell = floorf(s/wide), ls = s-cell*wide; float tw = ds > 1e-4f ? (wide-ls)/ds : ds < -1e-4f ? -ls/ds : 1e9f; float t = max(0.f, min(tb, min(tc, tw))); float qs = ls+ds*t, qy = y+d.y*t, qn = dn*t; float fall = 1/(1+.03f*qn*qn);
  if (t == tc && d.y > 0) { float a = fract(qs/1.6f), b = fract(qn/1.8f); return white*(r.lit*((a > .2f && a < .8f && b > .35f && b < .62f) ? 1.75f : .56f)*fall); }
  if (t == tc) return white*(r.lit*.24f*fall); if (t == tw) return white*(r.lit*(.44f+.1f*qy/r.high)*fall);
  // the back wall of a room: a cupboard, a picture or a plant, somebody's lamp
  { const float kind = hash1((int)cell, (int)o, 81), px = qs-1.2f-1.8f*hash1((int)cell, (int)o, 82); float tone = .50f+.10f*smooth(1.0f, 2.6f, qy); if (qy < .86f) tone = .24f+.05f*sinf(qs*3.1f+cell); if (kind < .35f) { float d = softBox(px, qy-1.65f, .52f, .36f, .03f); if (d < 0) tone = d > -.035f ? .22f : .34f+.22f*noise(V3(px*3.1f, qy*3.7f, cell)); } else if (kind < .62f) { float leaf = len(V3(px/.42f, (qy-1.42f)/.55f, 0))+.34f*noise(V3(px*8, qy*8, cell)); if (qy > .80f && leaf < .8f) tone = .17f+.12f*(1-leaf); } else if (kind < .80f) { tone += .55f*expf(-(sq(px/.34f)+sq((qy-1.30f)/.40f))); if (softBox(px, qy-1.28f, .15f+.05f*(1.40f-qy), .11f, .05f) < 0) tone = 1.25f; } return white*(r.lit*tone*fall); }
}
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
inline V3 waved(V3 n, V3 p, u32 ob) { const float k = .22f+.78f*min(1.f, max(0.f, (p.y-7)/5)); return unit(n+V3(noise(p*.9f+V3(ob*.71f)), noise(p*.9f+V3(ob*.37f+7)), noise(p*.9f+V3(ob*.53f+13)))*(.0075f*k)+V3(noise(p*2.3f+V3(ob*.29f)), noise(p*V3(2.3f,1.1f,2.3f)+V3(ob*.17f+5)), noise(p*2.3f+V3(ob*.41f+11)))*(.0060f*k)+V3(hash1(ob, 1)-.5f, hash1(ob, 2)-.5f, hash1(ob, 3)-.5f)*.011f); }
inline float glassShine(float c) { return min(.94f, .115f+.885f*powf(1-c, 4.6f)); }
// A way of light after the first point: `mirrored` says that it came over something smooth, so boards are seen and not only felt.
inline void walk(V3 o, V3 d, Rng& r, float through, int k, bool mirrored, float* c) {
  for (; k <= bounces; k++) { Spot s; if (!meet(o, d, s)) { c[SKY] += through*skyLight(d); return; }
    if (s.m == LED) { if (mirrored) c[feeds[boards[s.ob-BOARD0].group]] += through; return; }
    if (s.m == LIGHT) { if (mirrored) c[STREET] += through*min(room[s.ob].lit, 4.f); return; }
    if (s.m == GLASS) { float f = glassShine(max(0.f, -dot(d, s.n))); if (r() < f) { V3 w = waved(s.n, s.p, s.ob); d = unit(d-w*(2*dot(d, w))); if (dot(d, s.g) <= .001f) d = unit(d+s.g*(.002f-dot(d, s.g))); o = s.p+s.g*.004f; mirrored = true; continue; } c[ROOMS] += through*lum(inside(s.p, d, s.g, s.ob)); return; }
    Skin q = skin(s.m, s.p, s.g, s.n, s.ob, false); through *= q.a; V3 from = s.p+s.g*.004f; mirrored = false; shone(from, s.p, s.g, q.n, through, 2, r, c); if (k == bounces) return;
    d = around(q.n, r(), r()); if (dot(d, s.g) <= 0) return; o = from; }
}
inline float wetness(V3 p, int m) { return smooth(-.07f, .15f, fbm(V3(p.x*.23f, 0, p.z*.16f), 4)+(m == ASPHALT ? .07f : m == PAINT ? .05f : -.03f)); }
inline bool isGround(int m, V3 g) { return (m == ASPHALT || m == PAVING || m == PAINT) && g.y > .9f; }
inline void trace(V3 o, V3 d, Rng& r, Pixel& out, int half) {
  Spot s; if (!meet(o, d, s)) { out.gone += 1; out.air += 1; return; } float* c = out.c[half]; out.n += s.n; out.air += 1-expf(-dot(s.p-cam.at, cam.f)/520.f); V3 from = s.p+s.g*.004f;
  if (s.m == LED) { out.c[0][BOARDS] += 1; return; }
  if (s.m == LIGHT) { const Room& l = room[s.ob]; out.c[0][GLOWS] += l.lit; out.hue += l.hue/lum(l.hue)*(l.lit*3); return; }
  if (s.m == GLASS) { float f = glassShine(max(0.f, -dot(d, s.n))); V3 w = waved(s.n, s.p, s.ob), q = unit(d-w*(2*dot(d, w))); if (dot(q, s.g) <= .001f) q = unit(q+s.g*(.002f-dot(q, s.g))); out.hue += V3(.93f,1.02f,1.04f)*.06f; Spot m; 
    if (!meet(from, q, m)) out.s[half][SKY] += f*skyLight(q); else if (m.m == LED) { float u, v; onBoard(boards[m.ob-BOARD0], m.p, u, v); out.mirror(m.ob-BOARD0+1, f, u, v); } else walk(from, q, r, f, 1, true, out.s[half]);
    V3 in = inside(s.p, d, s.g, s.ob)*(1-f); out.c[0][ROOMS] += lum(in); out.hue += in*.5f; return; }
  const float seen = dot(s.p-o, cam.f)/max(cam.k, 1.f); float under = 0; if (isWall(s.m) || s.m == GRANITE) { if (fabsf(s.g.y) < .75f && blocked(from, unit(V3(0,1,0)+s.g*.30f), .10f+1.7f*r()*r())) under = 1; }      // the shorter the way up to a ledge, the more dirt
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
