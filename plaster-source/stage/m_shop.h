// m_shop.h : what one sees through the window of a shop at street level. Captain Shops.
// Behind the pane stands a small real room in metres: x along the front from the middle of the shop, y above the floor, z into the house.
inline float softBox(float x, float y, float w, float h, float r) { float a = fabsf(x)-w+r, b = fabsf(y)-h+r; return sqrtf(sq(max(a, 0.f))+sq(max(b, 0.f)))+min(max(a, b), 0.f)-r; }
namespace shp {
const float WIDE = 8.4f, DEEP_ = 6.2f;
enum { S_BOX, S_ELL, S_FRU, S_CAP, S_CARD };                      // box, ellipsoid, upright cone, rod with round ends, a thin row of things on a shelf
enum { S_MATT, S_GLOSS, S_LAMP, S_HANG, S_MENU, S_SCREEN, S_LEAF, S_WOOD, S_BODY };
struct Prim { uint8_t type, mat; V3 a, b; float r0, r1; V3 col; int seed; };
struct Group { V3 lo, hi; int first, count; bool stands; };
struct Shop { int key = 1<<30, kind = 0, np = 0, ng = 0; float high = 3.2f, depth = DEEP_; Prim p[420]; Group g[48]; V3 wall, side, floor, lamp; int floorKind = 0, ceil = 0;
  void open(bool stands = true) { if (ng < 48) g[ng++] = { V3(1e9f,1e9f,1e9f), V3(-1e9f,-1e9f,-1e9f), np, 0, stands }; }
  void add(const Prim& q, V3 lo, V3 hi) { if (np >= 420 || !ng) return; p[np++] = q; Group& G = g[ng-1]; G.count++; for (int i = 0; i < 3; i++) { G.lo[i] = min(G.lo[i], lo[i]); G.hi[i] = max(G.hi[i], hi[i]); } }
  void box(V3 lo, V3 hi, V3 c, int mat = S_MATT, int seed = 0) { add({ S_BOX, (uint8_t)mat, lo, hi, 0, 0, c, seed }, lo, hi); }
  void ell(V3 c, V3 r, V3 col, int mat = S_MATT, int seed = 0) { add({ S_ELL, (uint8_t)mat, c, r, 0, 0, col, seed }, c-r, c+r); }
  void fru(float x, float y0, float z, float y1, float r0, float r1, float squash, V3 col, int mat = S_MATT) { const float r = max(r0, r1); add({ S_FRU, (uint8_t)mat, V3(x,y0,z), V3(y1, squash, 0), r0, r1, col, 0 }, V3(x-r,y0,z-r*squash), V3(x+r,y1,z+r*squash)); }
  void cap(V3 a, V3 b, float r, V3 col, int mat = S_MATT) { add({ S_CAP, (uint8_t)mat, a, b, r, 0, col, 0 }, V3(min(a.x,b.x)-r, min(a.y,b.y)-r, min(a.z,b.z)-r), V3(max(a.x,b.x)+r, max(a.y,b.y)+r, max(a.z,b.z)+r)); }
  void card(float x0, float x1, float y0, float h, float z, int pattern, V3 col, int seed) { add({ S_CARD, (uint8_t)pattern, V3(x0,y0,z), V3(x1,y0+h,z), 0, 0, col, seed }, V3(x0,y0,z-.01f), V3(x1,y0+h,z+.01f)); }
};
inline V3 cloth(int i) { const V3 all[] = { {.55f,.52f,.46f}, {.34f,.07f,.055f}, {.045f,.085f,.20f}, {.42f,.27f,.11f}, {.07f,.17f,.12f}, {.035f,.035f,.04f}, {.45f,.22f,.22f}, {.16f,.25f,.36f}, {.50f,.36f,.06f}, {.62f,.60f,.56f}, {.20f,.12f,.08f}, {.09f,.20f,.24f} }; return all[((i%12)+12)%12]; }
// A person, or a shop window's figure with a matt head and no hair. 1.55 to 1.9 m, seven and a half heads; customers stand with their back or
// side to the street, their weight on one leg. Across: a (the body's left to right), b up, c (negative is where the face looks).
inline void person(Shop& s, float x, float y, float z, bool dummy, int k) {
  const float h0 = hash1(k, 5, 1), h1 = hash1(k, 5, 2), h2 = hash1(k, 5, 3), h3 = hash1(k, 5, 7), tall = .895f+.20f*hash1(k, 5, 6);
  const bool woman = h0 < .5f, coat = hash1(k, 5, 8) < (dummy ? .80f : .45f), skirt = woman && hash1(k, 5, 9) < (dummy ? .6f : .25f);
  const int yaw = dummy ? 0 : hash1(k, 5, 5) < .42f ? 1 : h3 < .5f ? 2 : 3;      // 0 facing the street, 1 away, 2 and 3 side on
  const V3 wear[] = { {.030f,.033f,.040f}, {.075f,.075f,.078f}, {.028f,.045f,.085f}, {.080f,.085f,.050f}, {.110f,.070f,.042f}, {.160f,.150f,.135f}, {.110f,.030f,.032f}, {.240f,.190f,.130f}, {.055f,.095f,.140f} };
  const V3 top = wear[(int)(h1*9)%9], low = skirt && h2 < .5f ? top : wear[h2 < .35f ? 0 : h2 < .6f ? 1 : h2 < .85f ? 8 : 7];
  const V3 flesh[] = { {.42f,.27f,.19f}, {.34f,.20f,.125f}, {.22f,.12f,.07f}, {.10f,.052f,.032f}, {.46f,.31f,.23f} }; const V3 skin = dummy ? (h2 < .65f ? V3(.30f,.27f,.23f) : V3(.07f,.068f,.066f)) : flesh[(int)(hash1(k, 5, 4)*5)%5];
  const V3 hairs[] = { {.018f,.014f,.012f}, {.050f,.028f,.015f}, {.130f,.080f,.035f}, {.018f,.016f,.016f}, {.170f,.165f,.160f}, {.070f,.025f,.012f} }; const V3 hair = hairs[(int)(hash1(k, 5, 11)*6)%6], shoe = h3 < .7f ? V3(.020f,.016f,.014f) : V3(.20f,.18f,.16f);
  const float free_ = h3 < .5f ? 1.f : -1.f;      // the leg that only rests; the hips tip and the shoulders answer
  auto Q = [&](float a, float b, float c) { b *= tall; return yaw == 0 ? V3(x+a, y+b, z+c) : yaw == 1 ? V3(x-a, y+b, z-c) : yaw == 2 ? V3(x-c, y+b, z+a) : V3(x+c, y+b, z-a); };
  auto P = [&](float a, float b, float c) { return Q(a-free_*.022f*smooth(.55f, .95f, b)+free_*.012f*smooth(1.1f, 1.5f, b), b, c); };
  auto E = [&](V3 c, V3 r, V3 col, int mat) { s.ell(c, yaw > 1 ? V3(r.z, r.y, r.x) : r, col, mat); };
  auto T = [&](float b0, float b1, float r0, float r1, float flat, V3 col) { const V3 m = P(0, (b0+b1)*.5f, 0); const float f = yaw > 1 ? flat : 1.f; s.fru(m.x, y+b0*tall, m.z, y+b1*tall, r0*f, r1*f, yaw > 1 ? 1/flat : flat, col, S_BODY); };
  s.open();
  const V3 leg = skirt ? (dummy ? skin : V3(.075f,.050f,.040f)) : low; const float thin = woman ? .90f : 1.f;
  for (int e = -1; e <= 1; e += 2) { const bool rests = e*free_ > 0; const V3 hip = P(e*.082f, .90f, 0), knee = P(e*(rests ? .108f : .088f), .50f, rests ? -.050f : .004f), foot = Q(e*(rests ? .140f : .092f)-free_*.01f, .075f, rests ? -.035f : .008f);
    s.cap(hip, knee, .063f*thin, leg, S_BODY); s.cap(knee, foot, (skirt ? .042f : .054f)*thin, leg, S_BODY); if (!skirt) s.cap(hip, P(e*.080f, .70f, 0), .072f*thin, leg, S_BODY); E(V3(foot.x, y+.040f, foot.z)+(Q(0,0,-.045f)-Q(0,0,0)), V3(.052f,.042f,.120f), shoe, S_BODY); }
  const float sh = woman ? .160f : .188f, waist = woman ? .118f : .140f;
  E(P(0, .93f, 0), V3(woman ? .158f : .148f,.095f,.098f), low, S_BODY); if (skirt) T(.55f, 1.00f, .215f, .122f, .66f, low);
  T(coat ? .74f : .96f, 1.16f, coat ? .180f : .146f, waist*(coat ? 1.10f : 1.f), .62f, top); T(1.16f, 1.34f, waist*(coat ? 1.10f : 1.f), sh*.96f, .58f, top); T(1.34f, 1.43f, sh*.96f, sh*.94f, .55f, top); T(1.43f, 1.50f, sh*.94f, .060f, .55f, coat ? top*.85f : top);
  // the arms hang a little away from the body; one hand may carry a bag
  const int bagged = !dummy && h2 > .45f ? (h1 < .5f ? 1 : -1) : 0;
  for (int e = -1; e <= 1; e += 2) { const float swing = (e < 0 ? h1 : h2)-.5f; const V3 shoulder = P(e*(sh-.024f), 1.390f, 0), elbow = P(e*(sh+.042f), 1.11f, .025f+swing*.04f), wrist = P(e*(sh+.048f), .855f, -.015f+swing*.09f);
    s.cap(shoulder, elbow, .042f*thin, top, S_BODY); s.cap(elbow, wrist, .036f*thin, top, S_BODY); E(P(e*(sh+.048f), .790f, -.022f+swing*.10f), V3(.023f,.058f,.034f), skin, S_BODY);
    if (e == bagged) { const V3 m = P(e*(sh+.075f), .57f, -.01f+swing*.09f); const V3 r = yaw > 1 ? V3(.14f,.13f,.055f) : V3(.055f,.13f,.14f); s.box(m-r, m+r, h3 < .5f ? V3(.30f,.23f,.14f) : wear[(int)(h0*9)%9], S_MATT); s.cap(P(e*(sh+.048f), .77f, -.02f+swing*.10f), V3(m.x, m.y+.12f, m.z), .006f, V3(.03f,.025f,.02f)); } }
  // neck, skull, jaw
  s.cap(P(0, 1.47f, .005f), P(0, 1.565f, 0), .040f, skin, S_BODY); E(P(0, 1.645f, 0), V3(.072f,.098f,.090f), skin, S_BODY); E(P(0, 1.610f, -.012f), V3(.056f,.066f,.070f), skin, S_BODY);
  if (!dummy) { const float kind = hash1(k, 5, 12); E(P(0, 1.688f, .014f), V3(.084f,.068f,.098f), hair, S_BODY); E(P(0, 1.645f, .042f), V3(.079f,.088f,.068f), hair, S_BODY);
    if (woman && kind < .55f) E(P(0, 1.55f, .065f), V3(.092f,.150f,.055f), hair, S_BODY); else if (woman && kind < .8f) E(P(0, 1.66f, .105f), V3(.045f,.050f,.045f), hair, S_BODY); }
}
inline void plant(Shop& s, float x, float z, float tall, int k) { s.open(); s.fru(x, 0, z, .42f, .14f, .21f, 1, V3(.26f,.13f,.075f), S_GLOSS); const V3 g(.040f,.105f,.030f); s.cap(V3(x,.4f,z), V3(x,tall*.7f,z), .018f, V3(.10f,.06f,.03f));
  for (int i = 0; i < 46; i++) { const float a = hash1(k, i, 7), b = hash1(k, i, 8), c = hash1(k, i, 9), h = .5f+(tall-.5f)*hash1(k, i, 10), wide = .30f*(1.f-.55f*sq((h-.5f)/(tall-.5f)-.4f)*2); const V3 m(x+(a-.5f)*2*wide, h, z+(c-.5f)*1.6f*wide); s.ell(m, b < .5f ? V3(.070f,.022f+.02f*b,.045f) : V3(.028f,.065f,.045f), g*(.6f+1.3f*c), S_LEAF, k+i); } }
// a tall open set of shelves against the back, with things standing on every board
inline void shelves(Shop& s, float x0, float x1, float z, float high, int pattern, int seed, V3 wood) {
  s.open(); const int boards = max(2, (int)((high-.3f)/.46f));
  for (float x : { x0, (x0+x1)*.5f, x1 }) s.box(V3(x-.028f, 0, z-.36f), V3(x+.028f, high, z), wood, S_WOOD);
  s.box(V3(x0, 0, z-.40f), V3(x1, .30f, z), wood*.8f, S_WOOD);
  for (int i = 0; i <= boards; i++) { const float y = .30f+i*(high-.34f)/boards; s.box(V3(x0, y, z-.36f), V3(x1, y+.038f, z), wood*1.25f, S_WOOD); if (i < boards) { s.box(V3(x0, y+(high-.34f)/boards-.028f, z-.34f), V3(x1, y+(high-.34f)/boards-.004f, z-.31f), V3(1.0f,.80f,.55f)*.50f, S_LAMP); s.card(x0+.06f, x1-.06f, y+.038f, .36f, z-.24f, pattern, cloth(seed+i), seed*11+i); } }
}
// a rail of clothes on two posts
inline void rail(Shop& s, float x0, float x1, float z, int seed) { s.open(); const V3 steel(.28f,.27f,.25f); s.cap(V3(x0, 1.58f, z), V3(x1, 1.58f, z), .016f, steel, S_GLOSS); for (float x : { x0, x1 }) { s.cap(V3(x, .03f, z), V3(x, 1.58f, z), .018f, steel, S_GLOSS); s.box(V3(x-.04f, 0, z-.28f), V3(x+.04f, .035f, z+.28f), steel*.5f); } s.box(V3(x0+.07f, .55f, z-.23f), V3(x1-.07f, 1.52f, z+.23f), cloth(seed), S_HANG, seed); }
inline void table(Shop& s, float x, float z, float w, float d, float high, V3 top, int mat = S_WOOD) { s.box(V3(x-w/2, high-.06f, z-d/2), V3(x+w/2, high, z+d/2), top, mat); for (int e = -1; e <= 1; e += 2) s.box(V3(x+e*(w/2-.09f)-.03f, 0, z-d/2+.08f), V3(x+e*(w/2-.09f)+.03f, high-.06f, z+d/2-.08f), top*.35f); }
inline void till(Shop& s, float x, float z, V3 body, int k) { s.open(); s.box(V3(x-.8f, 0, z-.3f), V3(x+.8f, 1.02f, z+.3f), body, S_WOOD); s.box(V3(x-.86f, 1.02f, z-.36f), V3(x+.86f, 1.08f, z+.34f), V3(.50f,.47f,.42f), S_GLOSS); s.box(V3(x-.35f, 1.08f, z-.05f), V3(x+.02f, 1.34f, z+.02f), V3(.02f,.022f,.026f), S_GLOSS); s.box(V3(x-.30f, 1.14f, z-.056f), V3(x-.03f, 1.30f, z-.05f), V3(.35f,.55f,.80f), S_LAMP); s.box(V3(x+.3f, 1.08f, z-.18f), V3(x+.55f, 1.28f, z+.1f), cloth(k), S_MATT); person(s, x+.15f, 0, z+.62f, false, k*31+7); }

inline void build(Shop& s, int u, float high) {
  s.np = s.ng = 0; s.high = high; const int k = u*97+13; const int kind = (((u*5+(int)(hash1(u>>3, 3, 77)*6))%6)+6)%6; s.kind = kind; s.depth = DEEP_;
  const float h1 = hash1(k, 1), h2 = hash1(k, 2), h3 = hash1(k, 3), mir = h1 < .5f ? 1.f : -1.f; const float Z = DEEP_, up = min(high-.45f, 2.75f);
  s.lamp = V3(1.f,.80f,.56f); s.floorKind = 0; s.ceil = 0; s.floor = V3(.30f,.17f,.075f);
  if (kind == 0) {          // clothes
    s.wall = h2 < .5f ? V3(.50f,.40f,.28f) : V3(.16f,.20f,.18f); s.side = V3(.34f,.22f,.13f); s.floorKind = h3 < .6f ? 0 : 3; if (s.floorKind == 3) s.floor = V3(.13f,.11f,.10f);
    s.open(); s.box(V3(-3.55f, 0, .32f), V3(-.75f, .24f, 1.28f), V3(.42f,.36f,.28f), S_WOOD);
    person(s, -2.95f, .24f, .78f, true, k+1); person(s, -2.10f, .24f, .98f, true, k+2); person(s, -1.25f, .24f, .72f, true, k+3);
    rail(s, .5f, 2.7f, 2.0f, k+4); rail(s, 1.2f, 3.7f, 3.5f, k+9); rail(s, -3.9f, -1.7f, 3.4f, k+17);
    s.open(); table(s, -.05f, 1.55f, 1.25f, .8f, .80f, V3(.30f,.17f,.08f)); s.card(-.62f, .52f, .80f, .28f, 1.40f, 4, cloth(k), k); s.card(-.55f, .45f, .80f, .20f, 1.75f, 4, cloth(k+3), k+5);
    shelves(s, -1.55f, .75f, Z, up, 4, k+2, V3(.24f,.13f,.06f)); shelves(s, 2.3f, 4.1f, Z, up, 1, k+6, V3(.24f,.13f,.06f));
    s.open(false); s.box(V3(1.1f, .15f, Z-.06f), V3(1.95f, 2.3f, Z-.02f), V3(.30f,.34f,.36f), S_SCREEN, -1);
    plant(s, 3.6f*mir, .7f, 1.5f, k+20); person(s, 1.7f*mir, 0, 2.55f, false, k+40);
  } else if (kind == 1) {   // shoes and bags
    s.wall = V3(.55f,.46f,.34f); s.side = V3(.45f,.36f,.25f); s.floorKind = 1; s.floor = V3(.40f,.36f,.29f); s.ceil = 1;
    shelves(s, -4.05f, -1.55f, Z, up, 0, k+1, V3(.34f,.21f,.10f)); shelves(s, -1.3f, 1.3f, Z, up, 1, k+2, V3(.34f,.21f,.10f)); shelves(s, 1.55f, 4.05f, Z, up, 0, k+3, V3(.34f,.21f,.10f));
    const float px[] = { -3.0f, -2.25f, -1.55f, 1.6f, 2.7f }; const float ph[] = { .55f, .90f, .42f, .70f, .48f };
    for (int i = 0; i < 5; i++) { const float z = .62f+.28f*hash1(k, i, 11); s.open(); s.fru(px[i], 0, z, ph[i], .25f, .22f, 1, V3(.55f,.50f,.42f)); s.card(px[i]-.20f, px[i]+.20f, ph[i], .34f, z, i&1 ? 1 : 0, cloth(k+i*5), k+i); }
    s.open(); s.box(V3(-.9f, 0, 2.3f), V3(.9f, .42f, 2.85f), V3(.28f,.05f,.04f)); s.box(V3(-.95f, .42f, 2.28f), V3(.95f, .52f, 2.87f), V3(.36f,.07f,.05f), S_GLOSS);
    person(s, .35f, 0, 3.4f, false, k+40); person(s, -2.2f*mir, 0, 4.4f, false, k+41); plant(s, 3.65f, .75f, 1.35f, k+20); till(s, 2.7f*mir, 3.9f, V3(.30f,.18f,.09f), k+8);
  } else if (kind == 2) {   // souvenirs
    s.wall = V3(.55f,.44f,.22f); s.side = V3(.10f,.20f,.30f); s.floorKind = 1; s.floor = V3(.36f,.33f,.28f); s.ceil = 2; s.lamp = V3(1.f,.90f,.74f);
    shelves(s, -4.1f, -2.1f, Z, up, 6, k+1, V3(.40f,.37f,.30f)); shelves(s, -1.95f, .05f, Z, up, 5, k+2, V3(.40f,.37f,.30f)); shelves(s, .2f, 2.2f, Z, up, 3, k+3, V3(.40f,.37f,.30f)); shelves(s, 2.35f, 4.1f, Z, up, 6, k+4, V3(.40f,.37f,.30f));
    for (int i = 0; i < 3; i++) { const float x = -2.6f+i*2.5f, z = .80f+.25f*hash1(k, i, 12); s.open(); table(s, x, z, 1.6f, .75f, .72f, V3(.34f,.07f,.05f), S_MATT); s.card(x-.75f, x+.75f, .72f, .30f, z-.22f, i == 1 ? 3 : 6, cloth(k+i), k+i*3); s.box(V3(x-.72f, .72f, z-.02f), V3(x+.72f, .92f, z+.30f), V3(.30f,.17f,.08f), S_WOOD); s.card(x-.70f, x+.70f, .92f, .28f, z+.10f, i == 2 ? 5 : 6, cloth(k+i+5), k+i*7); }
    for (int i = 0; i < 2; i++) { const float x = i ? 1.5f : -1.4f, z = 2.7f+i*.5f; s.open(); s.cap(V3(x,0,z), V3(x,1.75f,z), .025f, V3(.2f,.2f,.2f), S_GLOSS); for (int j = 0; j < 4; j++) { const float y = .55f+j*.34f; s.box(V3(x-.34f, y-.02f, z-.18f), V3(x+.34f, y, z+.18f), V3(.2f,.2f,.2f)); s.card(x-.33f, x+.33f, y, .26f, z-.15f, j&1 ? 5 : 3, cloth(k+j*3+i), k+i*9+j); } }
    person(s, 1.3f*mir, 0, 3.6f, false, k+43); till(s, -2.9f*mir, 3.9f, V3(.08f,.14f,.22f), k+8);
  } else if (kind == 3) {   // deli and quick food
    s.wall = h2 < .5f ? V3(.30f,.075f,.045f) : V3(.07f,.16f,.11f); s.side = V3(.55f,.47f,.34f); s.floorKind = 2; s.floor = V3(.42f,.38f,.30f); s.ceil = 2; s.lamp = V3(1.f,.76f,.46f);
    s.open(); for (int i = 0; i < 4; i++) { const float x = -3.3f+i*1.7f; s.box(V3(x, 2.02f, Z-1.02f), V3(x+1.58f, min(2.86f, high-.25f), Z-.95f), V3(.02f,.018f,.016f), S_MENU, k+i); }
    s.open(); s.box(V3(-3.4f, 0, 3.65f), V3(2.4f, .92f, 4.35f), V3(.34f,.16f,.06f), S_WOOD); s.box(V3(-3.45f, .92f, 3.55f), V3(2.45f, .97f, 4.40f), V3(.55f,.52f,.46f), S_GLOSS); s.card(-3.3f, 1.0f, .97f, .26f, 3.75f, 9, V3(.45f,.22f,.05f), k); s.card(-3.3f, 1.0f, .97f, .30f, 4.15f, 9, V3(.40f,.14f,.04f), k+3); s.box(V3(-3.4f, 1.36f, 3.60f), V3(1.1f, 1.39f, 4.2f), V3(.6f,.62f,.62f), S_GLOSS); s.box(V3(-3.35f, 1.33f, 3.66f), V3(1.05f, 1.36f, 3.72f), V3(1.f,.82f,.52f)*1.3f, S_LAMP);
    for (float x : { -3.4f, -1.2f, 1.1f }) s.box(V3(x, .97f, 3.6f), V3(x+.03f, 1.36f, 3.63f), V3(.5f,.5f,.5f), S_GLOSS);
    person(s, -1.9f, 0, 4.75f, false, k+45); person(s, .7f, 0, 4.8f, false, k+46); shelves(s, -3.9f, 3.0f, Z, 1.85f, 2, k+2, V3(.20f,.11f,.05f));
    s.open(); s.box(V3(-4.0f, 1.04f, .28f), V3(3.0f, 1.09f, .62f), V3(.34f,.18f,.07f), S_WOOD); for (float x = -3.6f; x < 3.f; x += 1.3f) s.card(x, x+.45f, 1.09f, .22f, .45f, 3, V3(.55f,.50f,.42f), k+(int)(x*7));
    for (int i = 0; i < 6; i++) { const float x = -3.55f+i*1.12f; s.open(); s.fru(x, .70f, .90f, .78f, .17f, .17f, 1, V3(.34f,.05f,.03f), S_GLOSS); s.cap(V3(x,0,.90f), V3(x,.70f,.90f), .024f, V3(.35f,.34f,.32f), S_GLOSS); s.fru(x, 0, .90f, .03f, .17f, .15f, 1, V3(.1f,.1f,.1f)); }
    for (int i = 0; i < 2; i++) { const float x = i ? 3.1f : -.3f, z = i ? 2.0f : 2.45f; s.open(); s.fru(x, .72f, z, .76f, .38f, .38f, 1, V3(.55f,.52f,.46f), S_GLOSS); s.cap(V3(x,0,z), V3(x,.72f,z), .03f, V3(.25f,.24f,.22f), S_GLOSS); s.fru(x+.1f, .76f, z, .88f, .035f, .045f, 1, V3(.45f,.06f,.04f)); for (int e = -1; e <= 1; e += 2) { s.box(V3(x+e*.62f-.2f, .42f, z-.2f), V3(x+e*.62f+.2f, .47f, z+.2f), V3(.20f,.10f,.04f), S_WOOD); s.box(V3(x+e*.82f-.025f, .47f, z-.2f), V3(x+e*.82f+.025f, .98f, z+.2f), V3(.20f,.10f,.04f), S_WOOD); } }
    person(s, 3.5f, 0, 3.0f, false, k+41);
  } else if (kind == 4) {   // cosmetics and electronics
    const bool tech = h2 < .5f; s.wall = V3(.66f,.66f,.66f); s.side = tech ? V3(.62f,.64f,.66f) : V3(.62f,.45f,.40f); s.floorKind = tech ? 0 : 1; s.floor = tech ? V3(.45f,.31f,.17f) : V3(.55f,.52f,.48f); s.ceil = 1; s.lamp = tech ? V3(.93f,.97f,1.f) : V3(1.f,.90f,.78f);
    for (int i = 0; i < 3; i++) for (int j = 0; j < 2; j++) { const float x = -2.7f+i*2.7f+(j ? .5f : 0), z = j ? 2.9f : 1.05f; s.open(); table(s, x, z, 1.75f, .8f, .86f, V3(.60f,.59f,.56f), S_GLOSS); s.box(V3(x-.85f, .775f, z-.405f), V3(x+.85f, .80f, z-.385f), V3(.85f,.93f,1.f)*1.2f, S_LAMP);
      if (tech) { for (int m = 0; m < 4; m++) { const float px = x-.66f+m*.44f; s.box(V3(px-.13f, .93f, z-.04f), V3(px+.13f, 1.12f+.05f*(m&1), z-.015f), V3(.02f,.02f,.025f), S_SCREEN, k+i*8+m+j); s.cap(V3(px, .86f, z), V3(px, .95f, z), .015f, V3(.3f,.3f,.3f), S_GLOSS); } }
      else { s.card(x-.8f, x+.8f, .86f, .24f, z-.2f, 7, cloth(6), k+i+j*5); s.box(V3(x-.7f, .86f, z), V3(x+.7f, 1.0f, z+.3f), V3(.7f,.55f,.5f), S_GLOSS); s.card(x-.68f, x+.68f, 1.0f, .24f, z+.14f, 2, cloth(1), k+i*3+j); } }
    if (tech) { s.open(false); for (int i = 0; i < 3; i++) { const float x = -3.9f+i*2.75f; s.box(V3(x, 1.25f, Z-.10f), V3(x+2.3f, min(2.65f, high-.3f), Z-.03f), V3(.015f,.015f,.018f)); s.box(V3(x+.05f, 1.30f, Z-.12f), V3(x+2.25f, min(2.60f, high-.35f), Z-.10f), V3(.5f,.6f,.8f), S_SCREEN, k+i*5); } shelves(s, -3.9f, 3.9f, Z, 1.1f, 8, k+2, V3(.45f,.44f,.42f)); }
    else { shelves(s, -4.05f, -1.45f, Z, up, 7, k+1, V3(.60f,.52f,.46f)); shelves(s, -1.25f, 1.25f, Z, up, 2, k+2, V3(.60f,.52f,.46f)); shelves(s, 1.45f, 4.05f, Z, up, 7, k+3, V3(.60f,.52f,.46f)); }
    person(s, 1.6f, 0, 3.55f, false, k+41); person(s, .2f, 0, 4.2f, false, k+42); plant(s, 3.7f*mir, .7f, 1.4f, k+20);
  } else {                  // hotel or theatre lobby
    s.wall = V3(.34f,.18f,.08f); s.side = h2 < .5f ? V3(.28f,.045f,.04f) : V3(.45f,.35f,.22f); s.floorKind = 2; s.floor = V3(.50f,.43f,.31f); s.ceil = 3; s.lamp = V3(1.f,.74f,.42f);
    for (float x : { -3.3f, 3.3f }) { s.open(); s.fru(x, 0, 1.9f, .2f, .34f, .34f, 1, V3(.3f,.24f,.16f), S_GLOSS); s.fru(x, .2f, 1.9f, high, .23f, .21f, 1, V3(.55f,.46f,.32f), S_GLOSS); }
    s.open(false); s.box(V3(-.75f, .0f, .3f), V3(.75f, .012f, Z-1.8f), V3(.30f,.025f,.025f));
    s.open(); s.box(V3(-1.9f, 0, Z-1.55f), V3(1.9f, 1.08f, Z-.95f), V3(.22f,.10f,.04f), S_WOOD); s.box(V3(-2.0f, 1.08f, Z-1.65f), V3(2.0f, 1.15f, Z-.9f), V3(.55f,.45f,.28f), S_GLOSS); s.box(V3(-1.8f, .08f, Z-1.57f), V3(1.8f, .14f, Z-1.55f), V3(1.f,.72f,.36f)*1.5f, S_LAMP);
    for (float x : { -1.25f, 1.25f }) { s.fru(x, 1.15f, Z-1.3f, 1.42f, .03f, .03f, 1, V3(.45f,.33f,.12f), S_GLOSS); s.fru(x, 1.42f, Z-1.3f, 1.64f, .19f, .11f, 1, V3(1.f,.70f,.36f)*1.6f, S_LAMP); }
    person(s, .45f, 0, Z-.6f, false, k+45); 
    s.open(false); for (float x : { -3.5f, -2.3f, 1.7f, 2.9f }) { s.box(V3(x, 1.2f, Z-.07f), V3(x+.7f, 2.3f, Z-.02f), V3(.50f,.36f,.12f), S_GLOSS); s.box(V3(x+.06f, 1.26f, Z-.09f), V3(x+.64f, 2.24f, Z-.07f), cloth(k+(int)(x*3)), S_SCREEN, -2); }
    for (int e = -1; e <= 1; e += 2) { const float x = e*2.15f; const V3 v = e*mir > 0 ? V3(.05f,.14f,.11f) : V3(.22f,.035f,.04f); s.open(); s.box(V3(x-.85f, .10f, .85f), V3(x+.85f, .44f, 1.6f), v); s.box(V3(x-.85f, .40f, 1.42f), V3(x+.85f, .92f, 1.66f), v*.9f); for (int a = -1; a <= 1; a += 2) s.cap(V3(x+a*.85f, .56f, .9f), V3(x+a*.85f, .56f, 1.55f), .11f, v); s.ell(V3(x-.45f, .60f, 1.32f), V3(.24f,.18f,.11f), V3(.55f,.42f,.2f)); }
    s.open(); table(s, 0, 1.15f, .9f, .55f, .45f, V3(.20f,.09f,.04f)); s.fru(0, .45f, 1.15f, .70f, .07f, .11f, 1, V3(.45f,.45f,.45f), S_GLOSS); for (int i = 0; i < 6; i++) s.ell(V3((hash1(k,i,21)-.5f)*.3f, .76f+.14f*hash1(k,i,22), 1.15f+(hash1(k,i,23)-.5f)*.2f), V3(.07f,.065f,.07f), i&1 ? V3(.06f,.13f,.04f) : V3(.55f,.30f,.25f), S_LEAF, k+i);
    s.open(false); { const float y = high-.62f; s.cap(V3(0, y+.2f, 2.6f), V3(0, high, 2.6f), .012f, V3(.3f,.22f,.08f)); s.fru(0, y, 2.6f, y+.05f, .52f, .52f, 1, V3(.45f,.33f,.12f), S_GLOSS); for (int i = 0; i < 9; i++) s.ell(V3(cosf(i*.698f)*.52f, y+.13f, 2.6f+sinf(i*.698f)*.52f), V3(.045f,.07f,.045f), V3(1.f,.76f,.42f)*2.6f, S_LAMP); s.ell(V3(0, y-.1f, 2.6f), V3(.13f,.14f,.13f), V3(1.f,.80f,.48f)*2.2f, S_LAMP); }
    plant(s, -3.75f, .7f, 1.9f, k+20); plant(s, 3.75f, .7f, 1.9f, k+30); person(s, 2.6f*mir, 0, 2.6f, false, k+40);
  }
  // along both side walls: boards with stacks and cartons of many sizes, or clothes on a long rail
  if (s.kind != 5) for (int e = -1; e <= 1; e += 2) { const float wx = e*WIDE*.5f, ix = wx-e*.40f; s.open();
    if (s.kind == 0) { s.cap(V3(ix, 1.75f, 1.0f), V3(ix, 1.75f, 4.9f), .016f, V3(.3f,.29f,.27f), S_GLOSS); s.box(V3(min(ix-.2f, ix+.2f), .75f, 1.1f), V3(max(ix-.2f, ix+.2f), 1.72f, 4.8f), cloth(k+e), S_HANG, k+e+5); s.box(V3(min(wx, wx-e*.5f), 2.05f, .9f), V3(max(wx, wx-e*.5f), 2.10f, 5.0f), V3(.28f,.15f,.07f), S_WOOD); }
    else for (int row = 0; row < 4; row++) { const float y = .25f+row*.52f; s.box(V3(min(wx, wx-e*.42f), y, .8f), V3(max(wx, wx-e*.42f), y+.04f, 5.0f), V3(.30f,.18f,.09f), S_WOOD);
      for (int i = 0; i < 8; i++) { const int id = k+row*17+i+(e+1)*91; const float z = .88f+i*.51f, h = .10f+.28f*hash1(id, 2), d = .22f+.22f*hash1(id, 3); if (hash1(id, 4) < .12f) continue; s.box(V3(min(wx-e*.06f, wx-e*.37f), y+.04f, z), V3(max(wx-e*.06f, wx-e*.37f), y+.04f+h, z+d), cloth((int)(hash1(id, 5)*12))*(s.kind == 4 ? 1.25f : 1.f), S_MATT); } } }
  // high up: a lit cove along the back wall, framed pictures of soft colour, hanging lamps over counter and tables
  if (s.kind != 5 && high > 3.1f) { s.open(false); s.box(V3(-4.15f, high-.62f, Z-.22f), V3(4.15f, high-.54f, Z), s.side*.8f, S_WOOD); s.box(V3(-4.1f, high-.545f, Z-.19f), V3(4.1f, high-.52f, Z-.03f), s.lamp*1.7f, S_LAMP);
    if (s.kind != 3 && high > 3.6f) for (int i = 0; i < 4; i++) { const float x = -3.5f+i*2.05f; s.box(V3(x-.04f, 2.82f, Z-.07f), V3(x+.94f, high-.72f, Z-.02f), V3(.05f,.04f,.03f)); s.box(V3(x, 2.86f, Z-.09f), V3(x+.90f, high-.76f, Z-.07f), cloth(k+i*5), S_SCREEN, -2); } }
  if (s.kind == 3 || s.kind == 0 || s.kind == 2) { s.open(false); for (int i = 0; i < 4; i++) { const float x = -3.0f+i*1.9f, z = s.kind == 3 ? 3.5f : 1.9f, y = s.kind == 3 ? 2.15f : min(2.55f, high-.6f); s.cap(V3(x, y+.2f, z), V3(x, high, z), .008f, V3(.03f,.03f,.03f)); s.fru(x, y, z, y+.2f, .21f, .05f, 1, s.kind == 3 ? V3(.30f,.05f,.03f) : V3(.05f,.05f,.05f), S_GLOSS); s.ell(V3(x, y-.005f, z), V3(.12f,.05f,.12f), s.lamp*4.f, S_LAMP); } }
  // overhead: a duct or two tracks that carry the spots
  s.open(false); if (s.ceil == 2) { s.cap(V3(-4.3f, high-.24f, 2.3f), V3(4.3f, high-.24f, 2.3f), .17f, V3(.36f,.37f,.37f), S_GLOSS); for (float x = -3.f; x < 4.f; x += 2.f) s.fru(x, high-.42f, 2.3f, high-.06f, .185f, .185f, 1, V3(.20f,.20f,.20f), S_GLOSS); }
  if (s.ceil != 3) for (float z : { .75f, 3.6f }) { s.open(false); s.box(V3(-4.1f, high-.07f, z-.025f), V3(4.1f, high-.03f, z+.025f), V3(.03f,.03f,.03f)); for (float x = -3.5f; x < 4.f; x += 1.4f) { s.cap(V3(x, high-.09f, z), V3(x, high-.19f, z+.07f), .048f, V3(.04f,.04f,.04f), S_GLOSS); s.ell(V3(x, high-.215f, z+.085f), V3(.042f,.022f,.042f), s.lamp*5.f, S_LAMP); } }
}

struct Ray { V3 o, d, inv; };
struct Near { float t = 1e9f; const Prim* q = 0; V3 n; float u = 0; V3 col; };
inline bool slab(const Ray& r, V3 lo, V3 hi, float far_, float& t, int& axis) { float a = -1e9f, b = 1e9f; for (int i = 0; i < 3; i++) { float x = (lo[i]-r.o[i])*r.inv[i], y = (hi[i]-r.o[i])*r.inv[i]; if (x > y) std::swap(x, y); if (x > a) { a = x; axis = i; } if (y < b) b = y; } t = a; return a <= b && b > 0 && a < far_; }
// The things on one board: is there something at this point of the row, what colour is it, and how is it rounded (u: -1 to 1 across it)
inline bool thing(int pattern, float x, float y, float high, int seed, V3 base, V3& col, float& u, float near_) {
  const float pitches[] = { .34f, .40f, .135f, .17f, .31f, .25f, .21f, .115f, .46f, .24f }; const float each = pitches[pattern], n = floorf(x/each), w = x-(n+.5f)*each; const int id = (int)n*13+seed; const float a = hash1(id, 1), b = hash1(id, 2), c = hash1(id, 3); if (hash1(id, 4) < .09f) return false;
  u = w/(each*.42f); int p = pattern; if (p == 6) { const int m = (int)(a*5); p = m == 0 ? 3 : m == 1 ? 2 : m == 2 ? 10 : m == 3 ? 11 : 12; }
  const V3 any = cloth((int)(b*12)+seed/7);
  col = mix(base, any, pattern == 6 ? 1.f : .55f)*(.75f+.6f*c);
  if (p == 0) { const float side = b < .5f ? w : -w; if (y < .030f && fabsf(w) < .148f) { col = c < .55f ? V3(.60f,.57f,.50f) : V3(.04f,.03f,.025f); return true; }      // side on: sole, heel with its opening, low toe
      if (y < 0) return false; const float top = side < -.02f ? .135f-.9f*sq(side+.085f) : .105f-.36f*(side+.02f); if (fabsf(side+.004f) > .142f-.55f*sq(max(0.f, y-.07f))*8 || y > top) return false; if (sq((side+.072f)/.040f)+sq((y-.132f)/.022f) < 1) col = col*.25f; else if (side > -.035f && side < .045f && fract(side/.022f) < .35f && y > top-.022f) col = V3(.55f,.53f,.48f); else col = col*(.8f+2.f*y); return true; }
  if (p == 1) { if (y < .21f && fabsf(w) < .155f-.20f*max(0.f, y-.06f) && !(y > .19f && fabsf(w) > .11f)) { if (y > .135f && y < .148f) col = col*.55f; if (fabsf(w) < .016f && fabsf(y-.14f) < .016f) col = V3(.60f,.45f,.15f); return true; } const float g = fabsf(sqrtf(sq(w/.072f)+sq((y-.20f)/.105f))-1); col = col*.6f; return y > .2f && g < .12f; }
  if (p == 2) { const float tall = .22f+.11f*hash1(id/3, 5), r = y < tall*.60f ? .048f : mixf(.048f, .017f, smooth(tall*.60f, tall*.76f, y)); u = w/r; if (y >= tall || fabsf(w) >= r) return false; if (y > tall-.035f) col = V3(.55f,.42f,.16f); else if (y > tall*.18f && y < tall*.45f) col = V3(.62f,.58f,.50f); return true; }
  if (p == 3) { u = w/.052f; if (y < .115f && fabsf(w) < .052f) { if (y > .04f && y < .075f && c < .6f) col = V3(.62f,.60f,.54f); return true; } return fabsf(sqrtf(sq(w-.058f)+sq(y-.062f))-.030f) < .009f && w > .05f; }
  if (p == 4) { const int l = (int)floorf(y/.052f); if (y < 0 || l >= 1+(int)(a*5.2f) || y >= high) return false; const float v = y-(l+.5f)*.052f; u = w/.14f; if (softBox(w-.012f*(hash1(l, id)-.5f), v, .137f, .025f, .022f) > 0) return false; col = mix(base, cloth(id+(l>>1)*5), .7f)*(.62f+.5f*smooth(-.025f, .018f, v)); return true; }
  if (p == 5) { u = w/.095f; if (y < .022f && w > -.09f && w < .122f) { col = col*.7f; return true; } if (y >= 0 && y < .125f && sq(w/.088f)+sq(y/.125f) < 1) { if (sq(w/.030f)+sq((y-.06f)/.026f) < 1) col = V3(.62f,.58f,.48f); return true; } return false; }
  if (p == 7) { const float tall = .085f+.12f*a, r = b < .5f ? .026f : .040f; u = w/r; if (y >= tall || fabsf(w) >= r) return false; col = mix(cloth(c < .5f ? 9 : c < .75f ? 6 : 3), base, .3f); if (y > tall*.74f) col = V3(.55f,.40f,.16f); return true; }
  if (p == 8) { const float tall = .18f+.16f*a, r = .17f+.04f*b; u = w/r; if (y >= tall || fabsf(w) >= r) return false; col = c < .6f ? V3(.50f,.49f,.46f) : any; if (fabsf(w) < .08f && fabsf(y-tall*.55f) < .05f) col = V3(.05f,.06f,.09f); return true; }
  if (p == 9) { const float g = sq(w/.11f)+sq((y-.03f)/(.075f+.06f*a)); u = w/.11f; if (y < .03f && fabsf(w) < .115f) { col = V3(.45f,.45f,.44f); return true; } if (g > 1) return false; col = mix(V3(.42f,.20f,.045f), V3(.55f,.36f,.10f), b)*(c < .2f ? V3(.6f,.9f,.4f) : V3(1,1,1))*(1+.3f*noise(V3(w*40, y*40, (float)seed))*near_); return true; }
  if (p == 10) { u = w/.07f; if (y < .035f && fabsf(w) < .055f) { col = V3(.06f,.04f,.03f); return true; } col = mix(V3(.35f,.50f,.62f), V3(.65f,.65f,.62f), smooth(.09f, .02f, y)); return sq(w/.068f)+sq((y-.095f)/.068f) < 1; }      // snow globe
  if (p == 11) { col = V3(.12f,.30f,.24f)*(.8f+c); u = w/.05f; if (y < .05f) return fabsf(w) < .05f; if (y < .24f && fabsf(w) < .045f-.11f*(y-.05f)) return true; if (fabsf(w-.035f) < .012f && y > .17f && y < .31f) return true; return sq(w/.022f)+sq((y-.255f)/.026f) < 1; }      // small statue
  if (p == 12) { col = V3(.55f,.36f,.03f); u = w/.09f; if (sq((fabsf(w)-.052f)/.022f)+sq((y-.022f)/.022f) < 1) { col = V3(.02f,.02f,.02f); return true; } if (y > .022f && y < .062f && fabsf(w) < .090f) return true; if (y >= .062f && y < .10f && fabsf(w-.008f) < .052f-.4f*(y-.062f)) { if (y > .068f && y < .09f) col = V3(.08f,.11f,.15f); return true; } return false; }      // toy taxi
  return false; }
inline void meet(const Ray& r, const Prim& q, Near& h, float near_) {
  if (q.type == S_BOX) { float t; int ax = 0; if (!slab(r, q.a, q.b, h.t, t, ax) || t < 0) return; V3 n(0,0,0); n[ax] = r.d[ax] > 0 ? -1.f : 1.f; h.t = t; h.q = &q; h.n = n; h.col = q.col; return; }
  if (q.type == S_ELL) { const V3 o((r.o.x-q.a.x)/q.b.x, (r.o.y-q.a.y)/q.b.y, (r.o.z-q.a.z)/q.b.z), d(r.d.x/q.b.x, r.d.y/q.b.y, r.d.z/q.b.z); const float A = dot(d, d), B = dot(o, d), C = dot(o, o)-1, D = B*B-A*C; if (D < 0) return; const float t = (-B-sqrtf(D))/A; if (t < 0 || t >= h.t) return; const V3 p = o+d*t; h.t = t; h.q = &q; h.n = unit(V3(p.x/q.b.x, p.y/q.b.y, p.z/q.b.z)); h.col = q.col; return; }
  if (q.type == S_CAP) { const V3 ba = q.b-q.a, oa = r.o-q.a; const float baba = dot(ba, ba), bard = dot(ba, r.d), baoa = dot(ba, oa), rdoa = dot(r.d, oa), oaoa = dot(oa, oa), A = baba*dot(r.d, r.d)-bard*bard; float B = baba*rdoa-baoa*bard, C = baba*oaoa-baoa*baoa-q.r0*q.r0*baba, D = B*B-A*C; if (D < 0 || A < 1e-7f) return; float t = (-B-sqrtf(D))/A; const float y = baoa+t*bard; if (!(y > 0 && y < baba)) { const V3 oc = y <= 0 ? oa : r.o-q.b; const float a2 = dot(r.d, r.d), b2 = dot(r.d, oc), c2 = dot(oc, oc)-q.r0*q.r0, D2 = b2*b2-a2*c2; if (D2 < 0) return; t = (-b2-sqrtf(D2))/a2; } if (t < 0 || t >= h.t) return; const V3 p = r.o+r.d*t-q.a; const float k = clampf(dot(p, ba)/baba, 0, 1); h.t = t; h.q = &q; h.n = unit(p-ba*k); h.col = q.col; return; }
  if (q.type == S_FRU) { const float y0 = q.a.y, y1 = q.b.x, sq_ = q.b.y, H = max(.001f, y1-y0), m = (q.r1-q.r0)/H; const float ox = r.o.x-q.a.x, oz = (r.o.z-q.a.z)/sq_, dx = r.d.x, dz = r.d.z/sq_, rr = q.r0+m*(r.o.y-y0), rd = m*r.d.y; const float A = dx*dx+dz*dz-rd*rd, B = ox*dx+oz*dz-rr*rd, C = ox*ox+oz*oz-rr*rr, D = B*B-A*C;
    if (D >= 0 && fabsf(A) > 1e-7f) { const float t = (-B-sqrtf(D))/A, y = r.o.y+r.d.y*t; if (t > 0 && t < h.t && y > y0 && y < y1) { h.t = t; h.q = &q; h.n = unit(V3((ox+dx*t), -m*(q.r0+m*(y-y0)), (oz+dz*t)/sq_)); h.col = q.col; return; } }
    if (fabsf(r.d.y) > 1e-5f) { const float end = r.d.y < 0 ? y1 : y0, rad = r.d.y < 0 ? q.r1 : q.r0, t = (end-r.o.y)/r.d.y; if (t > 0 && t < h.t && sq(ox+dx*t)+sq(oz+dz*t) < rad*rad) { h.t = t; h.q = &q; h.n = V3(0, r.d.y < 0 ? 1.f : -1.f, 0); h.col = q.col; } } return; }
  { const float t = (q.a.z-r.o.z)*r.inv.z; if (t < 0 || t >= h.t) return; const float x = r.o.x+r.d.x*t, y = r.o.y+r.d.y*t; if (x < q.a.x || x > q.b.x || y < q.a.y || y > q.b.y) return; V3 col; float u = 0; if (!thing(q.mat, x-q.a.x, y-q.a.y, q.b.y-q.a.y, q.seed, q.col, col, u, near_)) return; u = clampf(u, -1, 1); h.t = t; h.q = &q; h.n = unit(V3(u*.85f, .25f, -sqrtf(max(.05f, 1-u*u*.72f)))); h.col = col; }
}
}
inline V3 shop(float s, float y, float ds, float dy, float dn, const Room& r, u32 o, float seen) {
  using namespace shp;
  const int u = (int)floorf(s/WIDE); const float x0 = s-(u+.5f)*WIDE, high = clampf(r.high-.12f, 2.75f, 4.3f), near_ = smooth(.09f, .025f, seen);
  thread_local Shop made[64]; const int key = u*64+(int)(high*10); Shop& S = made[(u*7+(int)(high*10))&63]; if (S.key != key) { build(S, u, high); S.key = key; }
  // how brightly the shop is lit: one level for the whole shop, each pane only a little its own
  const float expo = 1.8f*(.55f+.25f*hash1(u, 74)+.22f*r.lit)*(S.kind == 4 ? 1.10f : S.kind == 5 ? .92f : S.kind == 3 ? 1.15f : 1.f);
  const Ray ray{ V3(x0, y, 0), V3(ds, dy, dn), V3(1.f/(fabsf(ds) < 1e-5f ? 1e-5f : ds), 1.f/(fabsf(dy) < 1e-5f ? 1e-5f : dy), 1.f/dn) };
  // the room itself
  float tr = S.depth*ray.inv.z; int face_ = 0;      // 0 back, 1 floor, 2 ceiling, 3 side
  if (dy < -1e-5f) { const float t = -y*ray.inv.y; if (t < tr) { tr = t; face_ = 1; } } else if (dy > 1e-5f) { const float t = (S.high-y)*ray.inv.y; if (t < tr) { tr = t; face_ = 2; } }
  if (fabsf(ds) > 1e-5f) { const float t = ((ds > 0 ? WIDE*.5f : -WIDE*.5f)-x0)*ray.inv.x; if (t > 0 && t < tr) { tr = t; face_ = 3; } }
  tr = max(tr, 0.f);
  Near h; h.t = tr;
  for (int i = 0; i < S.ng; i++) { const Group& G = S.g[i]; float t; int ax; if (!G.count || !slab(ray, G.lo, G.hi, h.t, t, ax)) continue; for (int k = 0; k < G.count; k++) meet(ray, S.p[G.first+k], h, near_); }
  const V3 p = ray.o+ray.d*h.t; V3 alb, n, emit(0,0,0); float gloss = 0, occ = 1;
  if (h.q) { alb = h.col; n = h.n; const Prim& q = *h.q; const int mat = q.type == S_CARD ? S_MATT : q.mat;
    if (mat == S_LAMP) emit = alb;
    else if (mat == S_GLOSS) gloss = 1;
    else if (mat == S_BODY) alb = alb*(1+.30f*noise(V3(p.x*16.f, p.y*7.f, p.z*16.f))*near_);      // folds in cloth
    else if (mat == S_WOOD) alb = alb*(1+.22f*noise(V3(p.x*3.f, p.y*40.f+p.z*30.f, (float)u))*near_);
    else if (mat == S_LEAF) alb = alb*(1+.9f*noise(V3(p.x*28.f, p.y*28.f, p.z*28.f+q.seed))*near_);
    else if (mat == S_HANG) { const float each = .085f, along = fabsf(n.x) > .5f ? p.z : p.x, m = floorf(along/each), w = along/each-m-.5f; const int id = (int)m+q.seed*3; const float low = q.a.y+.22f*hash1(id/3, 7)+.05f*hash1(id, 8), shoulder = q.b.y-.02f-.14f*w*w*4;
      if (p.y < low || p.y > shoulder) { alb = S.wall*.22f; occ = .7f; } else { alb = cloth(id/3+q.seed)*(.8f+.4f*hash1(id, 9))*(1+.16f*sinf(p.y*23.f+id*2.f)*near_*smooth(q.b.y-.2f, q.a.y, p.y)); n = unit(n+V3(sinf(w*3.1f)*1.1f*near_, 0, 0)); occ = mixf(.85f, 1.f-.45f*w*w*4, near_); if (p.y > shoulder-.05f) occ *= 1.15f; } }
    else if (mat == S_MENU) { const float a = (p.x-q.a.x)/(q.b.x-q.a.x), b = (p.y-q.a.y)/(q.b.y-q.a.y); V3 c(.11f,.09f,.07f); if (a > .04f && a < .96f && b > .05f && b < .95f) { if (b > .56f) { const float m = floorf(a*3), w = a*3-m-.5f, v = (b-.74f)/.19f; if (fabsf(w) < .42f && fabsf(v) < 1) { c = V3(.90f,.62f,.30f); const int what = (int)(hash1((int)m, q.seed, 9)*4); const float grain = noise(V3(w*14.f, v*7.f, m+q.seed*3.f)), food = sq(w/(.30f+.08f*(what&1)))+sq((v+(what > 1 ? .2f : 0))/(what > 1 ? .45f : .72f))+.45f*grain; if (food < 1) { const V3 dish[] = { {.48f,.12f,.03f}, {.62f,.40f,.07f}, {.24f,.10f,.035f}, {.16f,.24f,.05f} }; c = dish[what]*(1.15f-food*.4f+.6f*max(0.f, noise(V3(w*27.f, v*13.f, 2.f)))*near_); } } } else { const float row = fract(b*9.5f), word = hash1((int)(a*11), (int)(b*9.5f)+q.seed*5); if (row > .3f && row < .68f && ((a < .66f && word > .24f) || (a > .80f && a < .93f))) c = mix(V3(.11f,.09f,.07f), a > .8f ? V3(1.f,.66f,.20f) : V3(.85f,.80f,.70f), near_*.55f+.30f); } } else c = V3(.30f,.20f,.08f); emit = c*1.05f; alb = V3(.02f,.02f,.02f); }
    else if (mat == S_SCREEN) { if (n.z < -.5f) { const float a = (p.x-q.a.x)/(q.b.x-q.a.x), b = (p.y-q.a.y)/(q.b.y-q.a.y);
          if (q.seed == -1) { alb = V3(.10f,.12f,.13f)+S.wall*(.20f+.35f*smooth(.12f, .0f, fabsf(a+b*.35f-.62f))); gloss = 1; }      // a mirror
          else if (q.seed == -2) alb = mix(q.col*1.3f, V3(.50f,.40f,.26f), smooth(.62f, .15f, b+.22f*noise(V3(a*3.f, b*2.f, q.a.x))));      // a painting
          else { const float blob = .5f+.9f*noise(V3(a*2.4f+q.seed, b*2.4f, q.seed*.37f)); const V3 c1 = cloth(q.seed*5+2), c2 = cloth(q.seed*7+8); emit = mix(c1*1.5f+V3(.04f,.05f,.10f), c2*1.6f, smooth(.25f, .75f, blob))*(q.b.x-q.a.x < .5f ? 1.5f : 1.15f); alb = V3(.02f,.02f,.02f); } } else alb = V3(.02f,.02f,.022f); } }
  else if (face_ == 1) { n = V3(0,1,0); alb = S.floor; const float detail = near_;
    if (S.floorKind == 0) { const float m = floorf(p.x/.16f), seam = fract(p.x/.16f) < .05f ? .55f : 1.f; alb = alb*(1+detail*(.55f*(hash1((int)m, (int)floorf(p.z/1.1f+hash1((int)m, 2)), 5)-.5f)+.18f*noise(V3(p.x*30.f, p.z*2.5f, 0))))*mixf(.97f, seam, detail); gloss = .8f; }
    else if (S.floorKind == 1) { const float a = fract(p.x/.6f), b = fract(p.z/.6f); if ((a < .02f || b < .02f) && near_ > 0) alb = alb*(1-.35f*detail); alb = alb*(1+.14f*noise(V3(p.x*3.f, p.z*3.f, 1.f))*detail); gloss = 1; }
    else if (S.floorKind == 2) { const bool odd = (((int)floorf(p.x/.45f))+((int)floorf(p.z/.45f)))&1; alb = alb*(odd ? mixf(.62f, .28f, near_) : mixf(.62f, 1.f, near_))*(1+.22f*noise(V3(p.x*5.f, p.z*5.f, 2.f))*detail); gloss = 1; }
    else alb = alb*(1+.4f*noise(V3(p.x*22.f, p.z*22.f, 3.f))*detail); }
  else if (face_ == 2) { n = V3(0,-1,0); alb = S.ceil == 2 ? V3(.07f,.065f,.06f) : S.ceil == 3 ? V3(.34f,.24f,.14f) : V3(.34f,.33f,.31f);
    if (S.ceil == 1) { const float a = (fract((p.x+.35f)/1.9f)-.5f)*1.9f, b = (fract((p.z-.3f)/1.7f)-.5f)*1.7f; if (fabsf(a) < .32f && fabsf(b) < .32f) emit = S.lamp*1.9f; else if (fabsf(a) < .36f && fabsf(b) < .36f) alb = V3(.12f,.12f,.12f); }
    else if (S.ceil == 3) { const float a = fabsf((fract(p.x/1.4f)-.5f)*1.4f), b = fabsf((fract(p.z/1.4f)-.5f)*1.4f); if (a > .62f || b > .62f) alb = alb*.45f; else if (a*a+b*b < .006f) emit = S.lamp*2.6f; }
    else { const float a = (fract(p.x/1.4f)-.5f)*1.4f, b = (fract((p.z-.3f)/1.7f)-.5f)*1.7f; if (a*a+b*b < .0042f) emit = S.lamp*3.2f; else if (fabsf(fract(p.x/.6f)-.5f) > .48f) alb = alb*(1-.3f*near_); } }
  else if (face_ == 3) { n = V3(ds > 0 ? -1.f : 1.f, 0, 0); alb = S.side; const float a = fract(p.z/.9f); if (S.kind == 0 || S.kind == 5) alb = alb*(1+near_*((a < .04f ? -.45f : 0)+.3f*noise(V3(p.z*14.f, p.y*1.5f, 4.f))));
    else if (p.y < 1.05f) { alb = alb*.55f; if (a < .03f) alb = alb*(1-.4f*near_); } else if (p.y < 1.11f) alb = V3(.45f,.40f,.30f); }
  else { n = V3(0,0,-1); alb = S.wall*(1+.10f*noise(V3(p.x*2.f, p.y*2.f, (float)u))*near_);
    if (S.kind == 5) { const float a = fabsf(fract(p.x/.55f)-.5f); alb = alb*(1+near_*(a > .44f ? -.45f : .25f*noise(V3(p.x*25.f, p.y*1.2f, 5.f)))); const float door = fabsf(fabsf(p.x)-.0f); if (door < .7f && p.y < 2.3f) { alb = V3(.42f,.31f,.12f)*(fabsf(door) < .02f ? .3f : 1.f); gloss = 1; } }
    else if (S.kind == 3 && p.y < 1.9f) { const float row = floorf(p.y/.12f), a = fract(p.x/.24f+.5f*((int)row&1)); alb = V3(.55f,.52f,.45f)*(1-.35f*near_*(a < .06f || fract(p.y/.12f) < .12f)); } }
  V3 c = emit;
  if (lum(emit) <= 0) {
    // corners and what stands on the floor keep the light out
    occ *= 1-.30f*expf(-max(0.f, S.depth-p.z)*4.f)*(face_ != 0 || h.q ? 1.f : 0); if (!h.q && face_ != 1) occ *= 1-.35f*expf(-max(0.f, p.y)*5.f); if (!h.q && face_ != 2) occ *= 1-.25f*expf(-max(0.f, S.high-p.y)*5.f); if (!h.q && face_ != 3) occ *= 1-.3f*expf(-max(0.f, WIDE*.5f-fabsf(p.x))*5.f);
    if (p.y < .06f) for (int i = 0; i < S.ng; i++) { const Group& G = S.g[i]; if (!G.stands || !G.count || G.lo.y > .3f) continue; const float a = max(max(G.lo.x-p.x, p.x-G.hi.x), 0.f), b = max(max(G.lo.z-p.z, p.z-G.hi.z), 0.f), d2 = a*a+b*b; if (d2 < .2f) occ *= 1-.58f*expf(-d2/.025f); }
    // pools of light from the spots, nine of them near the ceiling
    float diff = 0, spec = 0; const V3 v = unit(ray.d*-1.f);
    for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) { const V3 L((i-1)*2.8f+(j == 1 ? .7f : -.35f), S.high-.12f, .35f+j*2.15f); const V3 to = L-p; const float d2 = dot(to, to), id = 1.f/sqrtf(d2+1e-4f), up_ = max(0.f, to.y*id), cone = face_ == 2 && !h.q ? .05f : .05f+.95f*up_*up_*up_*up_*up_*up_, lam = max(0.f, dot(n, to)*id*.85f+.15f), on = hash1(u, i*3+j, 41) < .82f ? 1.f : .30f;
      diff += lam*cone*on*(j == 0 ? 1.15f : j == 1 ? .95f : .80f)/(.55f+d2*.55f); if (gloss > 0) { const V3 m = unit(to*id+v); spec += powf(max(0.f, dot(n, m)), 60.f)*on/(1+d2*.35f); } }
    const float depth = 1-.35f*smooth(1.5f, S.depth, p.z);
    V3 light = S.lamp*(diff*1.75f*depth)+V3(.95f,.92f,.90f)*((.11f+.06f*n.y-.05f*n.z)*depth);
    c = V3(alb.x*light.x, alb.y*light.y, alb.z*light.z)*occ+S.lamp*(spec*.35f*gloss);
    if (h.q && h.q->type != S_CARD && h.q->mat != S_BODY) c += alb*(.10f*sq(1-fabsf(dot(n, v))));      // a soft rim, so that round things stand out from what is behind them
  }
  c = c*expo;
  // on the pane itself: a door with its frame and handle, a small blank sticker, finger marks, the low sill
  { const float bay = floorf(s/WIDE), x = s-(bay+.5f)*WIDE+(hash1((int)bay, 91)-.5f)*2.f;
    if (hash1((int)bay, 92) < .75f) { const float ax = fabsf(x); if (y < 2.50f && ((ax > .52f && ax < .57f) || (ax < .57f && (y > 2.45f || (y > 2.16f && y < 2.19f) || y < .10f)) || ax < .012f)) return V3(.030f,.031f,.033f)*(.5f+expo*.3f);
      if (fabsf(ax-.085f) < .016f && y > .85f && y < 1.32f) return V3(.40f,.37f,.30f)*(.3f+expo*.35f); }
    if (hash1((int)bay, 93) < .5f && fabsf(x+1.35f) < .055f && fabsf(y-1.18f-.3f*hash1((int)bay, 94)) < .042f) return V3(.40f,.39f,.36f)*(.35f+expo*.3f); }
  const float smear = smooth(.06f, .02f, seen)*max(0.f, noise(V3(s*7.f, y*9.f, o*.37f)))*expf(-sq((y-1.15f)/.30f)), veil = .010f*smear+.003f*smooth(.55f, .05f, y);
  return c*(1-.2f*smear)+V3(veil, veil, veil);
}
