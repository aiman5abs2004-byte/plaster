// m_office.h : what one sees through the window of an office or a flat above the street. Captain Offices.
// A real small room in metres behind the glass: X along the front from its left wall, Y above the floor, Z into the house. Ceiling with its lamps,
// walls, and a handful of solid things (boxes and soft round shapes); blinds or curtains hang just behind the pane.
#include <mutex>
struct OfficeSpan { float a = 1e9f, b = -1e9f; };
inline float offSoft(float x, float y, float w, float h, float r) { const float a = fabsf(x)-w+r, b = fabsf(y)-h+r; return sqrtf(sq(max(a, 0.f))+sq(max(b, 0.f)))+min(max(a, b), 0.f)-r; }
// how far along its front the panes of every room reach: found once, from the glass itself
inline const vector<OfficeSpan>& officeSpans() {
  static vector<OfficeSpan> v; static std::once_flag once;
  std::call_once(once, [] { v.assign(room.size(), OfficeSpan());
    for (size_t i = 0; i < world.tris(); i++) { if (world.mat[i] != GLASS) continue; const u32 ob = (u32)world.obj[i]; if (ob >= v.size()) continue; const u32* t = &world.t[i*3]; const V3 a = world.p[t[0]], g = cross(world.p[t[1]]-a, world.p[t[2]]-a); if (g.x*g.x+g.z*g.z < 1e-8f) continue; const V3 ax = unit(cross(V3(0,1,0), g));
      for (int k = 0; k < 3; k++) { const float s = dot(world.p[t[k]], ax); v[ob].a = min(v[ob].a, s); v[ob].b = max(v[ob].b, s); } } });
  return v; }
// the nearest thing a look meets
struct OfficeLook {
  V3 o, d, inv; float t = 1e9f; int id = 0, axis = 2; V3 col, lo, hi;
  void box(float x0, float y0, float z0, float x1, float y1, float z1, int what, V3 c) {
    float a = (x0-o.x)*inv.x, b = (x1-o.x)*inv.x; float n = min(a, b), f = max(a, b); int ax = 0; a = (y0-o.y)*inv.y; b = (y1-o.y)*inv.y; if (min(a, b) > n) { n = min(a, b); ax = 1; } f = min(f, max(a, b)); a = (z0-o.z)*inv.z; b = (z1-o.z)*inv.z; if (min(a, b) > n) { n = min(a, b); ax = 2; } f = min(f, max(a, b));
    if (n > 0 && n < f && n < t) { t = n; id = what; axis = ax; col = c; lo = V3(x0, y0, z0); hi = V3(x1, y1, z1); } }
  void ball(float x, float y, float z, float rx, float ry, float rz, int what, V3 c) {
    const V3 p((o.x-x)/rx, (o.y-y)/ry, (o.z-z)/rz), q(d.x/rx, d.y/ry, d.z/rz); const float A = dot(q, q), B = dot(p, q), C = dot(p, p)-1, D = B*B-A*C; if (D <= 0) return; const float n = (-B-sqrtf(D))/A;
    if (n > 0 && n < t) { t = n; id = what; axis = 3; col = c; lo = V3(x, y, z); hi = V3(rx, ry, rz); } }
};
enum { OFF_MATT = 1, OFF_SCREEN, OFF_GLOW, OFF_FILES, OFF_LEAF, OFF_DOOR, OFF_PICTURE, OFF_SHADE, OFF_WOOD, OFF_BOARD };
inline V3 officeLook(float s, float y, float ds, float dy, float dn, const Room& r, u32 o, float seen) {
  const float near_ = smooth(.07f, .02f, seen);
  float s0 = s-1.6f, s1 = s+1.6f; { const vector<OfficeSpan>& v = officeSpans(); if (o < v.size() && v[o].b > v[o].a) { const float a = v[o].a, b = v[o].b; if (s > a-.05f && s < b+.05f) { s0 = a; s1 = b; } else if (-s > a-.05f && -s < b+.05f) { s0 = -b; s1 = -a; } } }
  const float win = max(.8f, s1-s0), wx = s-s0, high = max(2.4f, r.high);
  // neighbours on one storey belong together: the same lamps, the same kind of house
  const int storey = (int)floorf(r.floor*3.f+.5f), grp = (int)(o/7);
  const bool home = win < 2.5f && high < 3.75f && hash1(storey/11, grp/6, 201) < .85f;
  const float gh = hash1(storey, grp, 202), u0 = hash1(o, 75);
  const float k = min(2.6f, (home ? 1.f : 1.4f)*r.lit*(u0 < .48f ? .30f+.55f*u0 : u0 < .86f ? .65f+1.1f*(u0-.48f) : 1.3f+5.f*(u0-.86f)));
  const bool dark = k < .02f;
  const int kind = home ? 4 : (hash1(o, 203) < .7f ? (gh < .50f ? 0 : gh < .64f ? 1 : gh < .76f ? 2 : 3) : (int)(hash1(o, 204)*3.99f));      // open plan, meeting, corridor, own office, home
  const bool cleaner = !home && !dark && hash1(o, 205) < .09f, screens = dark && hash1(o, 206) < (home ? .14f : .38f);
  const V3 white = whiteOf(home ? .02f+.3f*hash1(o, 207) : .52f+.40f*hash1(storey, grp, 208)+.06f*hash1(o, 71));
  const float H = high-(home ? .28f : .48f), D = home ? 3.6f+1.6f*hash1(o, 83) : kind == 0 ? 8.5f+3.f*hash1(o, 83) : kind == 2 ? 2.4f+hash1(o, 83) : 4.4f+2.f*hash1(o, 83);
  const float ml = home ? .25f+1.3f*hash1(o, 84) : kind == 0 ? 5.f : .1f+.8f*hash1(o, 84), mr = home ? .25f+1.3f*hash1(o, 85) : kind == 0 ? 5.f : .1f+.8f*hash1(o, 85), W = win+ml+mr;
  const float X0 = wx+ml, mid = ml+win*.5f;
  // ---- lamps: a grid in the ceiling of an office; a lamp on a table, sometimes one above, in a home
  const float lk = hash1(storey, grp, 210); const int lamps = lk < .68f ? 0 : lk < .80f ? 1 : lk < .90f ? 2 : 3;      // oblong panels, long lines across, small round ones, lines along
  const float px = lamps == 0 ? 1.7f : lamps == 1 ? 2.4f : lamps == 2 ? 1.25f : 1.5f, pz = lamps == 0 ? 2.0f : lamps == 1 ? 1.7f : lamps == 2 ? 1.3f : 2.6f;
  const float hx = home ? ml+win*(hash1(o, 211) < .5f ? .12f : .88f) : 0, hz = .7f+(D-1.2f)*sq(hash1(o, 212)), hy = hash1(o, 213) < .6f ? 1.25f : 1.65f; const bool over = home && hash1(o, 214) < .3f;
  auto on = [&](float x, float z) { float v = 1; if (cleaner) v = (x-mid)*(hash1(o, 215) < .5f ? 1.f : -1.f) < -.2f ? 1.f : .04f; if (hash1((int)floorf((s0-ml+x)/px), (int)floorf(z/pz), storey, 98) < .07f) v *= .15f; return v; };
  const float Zg = !home && (kind == 0 || kind == 3) && hash1(o, 250) < .65f ? min(D-1.6f, 3.0f+1.6f*hash1(storey, grp, 251)) : 1e9f, beyond = hash1(o, 252) < .25f ? .35f : 1.2f;      // a glass partition and the room behind it
  const float boost = home ? 1.25f : 1.6f;
  // how much light falls on a point that faces n
  auto light = [&](V3 p, V3 n) { const float fall = 1/(1+(home ? .03f : .018f)*p.z*p.z);
    if (home) { const V3 a(hx-p.x, hy-p.y, hz-p.z); const float d2 = dot(a, a)+.05f, c = max(0.f, dot(n, a)/sqrtf(d2)); float e = (.25f+.75f*c)*1.5f/(1+.9f*d2);
        if (p.y > hy) e += .9f*expf(-(sq(p.x-hx)+sq(p.z-hz))/(.10f+.5f*sq(p.y-hy)));      // light thrown upwards out of the shade
        if (over) { const V3 b(mid-p.x, H-.25f-p.y, D*.5f-p.z); const float q = dot(b, b)+.05f; e += (.3f+.7f*max(0.f, dot(n, b)/sqrtf(q)))*1.2f/(1+.6f*q); } return k*(e*1.35f+.22f)+.04f; }
    const float ax = (fract((s0-ml+p.x)/px)-.5f)*px, az = (fract(p.z/pz)-.5f)*pz, v = H-p.y, d2 = ax*ax+az*az+v*v+.05f, c = max(0.f, (-n.x*ax-n.z*az+n.y*v)/sqrtf(d2));
    return k*(cleaner ? on(p.x, p.z) : 1.f)*(.55f+(.25f+.75f*c)*1.5f/(1+.35f*d2))*fall+.04f; };
  const V3 sky(.55f,.66f,.90f);      // the little light the street throws into a dark room
  auto lit = [&](V3 refl, V3 p, V3 n) { V3 c = refl*white*(light(p, n)*(dark ? 1.f : boost*(p.z > Zg ? beyond : 1.f))); if (dark) c = c+refl*sky*(.17f/(1+.25f*p.z*p.z)); if (screens) c = c+refl*V3(.35f,.55f,1.f)*(.55f/(1+1.3f*(sq(p.x-mid)+sq(p.y-1.3f)+sq(p.z-1.6f)))); return c; };

  // ---- what hangs just behind the pane
  float cover = 0; V3 hang(0,0,0); const int np = max(1, (int)roundf(win/1.55f)); const float pw = win/np; const int b = min(np-1, max(0, (int)floorf(wx/pw))); const float u = wx/pw-b;
  { const float t = .11f/dn, qx = X0+ds*t, qy = y+dy*t, w = qx-ml; const float h2 = hash1(o, 78), h1 = hash1(b, (int)o, 77), jit = hash1(storey, grp, 216);
    const V3 cloth = h2 < .3f ? V3(.66f,.62f,.53f) : h2 < .55f ? V3(.62f,.63f,.63f) : h2 < .75f ? V3(.52f,.47f,.38f) : V3(.70f,.69f,.64f);
    const float room_ = home ? hy : H-.4f; const float behind = k*(.30f+.45f*smooth(.6f, room_+.4f, qy))*(home ? .55f+.75f*expf(-sq(qx-hx)*.8f) : 1.f)+(dark ? .055f : .05f);
    if (!home) { float drawn = r.blind > .05f ? clampf(r.blind+(h1-.5f)*(jit < .5f ? .12f : .45f), 0, .97f) : h1 < .18f ? .08f+h1 : .04f;
      const float hem = (high-.45f)-drawn*(high-1.05f);
      if (qy > high-.33f) { cover = 1; hang = V3(.20f,.20f,.19f)*white*(k*.16f+.06f)*(qy > high-.12f ? .4f : 1.f); }      // the box the blind rolls into
      else if (qy > hem && h2 > .42f && h2 < .80f) { const float pitch = .085f, f = fract(qy/pitch), open_ = .25f+.45f*hash1(o, 217); const float slat = f > open_ ? 1.f : 0.f; cover = mixf(1-open_, slat, near_);
          hang = cloth*white*(behind*(.55f+near_*(.75f*(f-open_)/(1-open_)-.2f))); if (near_ > .5f && fabsf(fabsf(u-.5f)-.33f) < .006f/pw) { cover = .9f; hang = hang*.5f; } }
      else if (qy > hem && h2 >= .80f) { const float f = fract(w/.095f+.15f*noise(V3(w*3.f, 0, (float)o))), turn = .12f+.4f*hash1(o, 218); cover = mixf(1-turn, f > turn ? 1.f : 0.f, near_); hang = cloth*white*(behind*(.62f+.38f*f*near_)); }
      else if (qy > hem) { cover = .96f; hang = cloth*white*(behind*(1+.10f*noise(V3(w*2.3f, qy*.7f, b+o*.1f))+.04f*noise(V3(w*30.f, qy*30.f, 1.f))*near_)*(.86f+.14f*smooth(0, .12f, min(u, 1-u)))); if (qy < hem+.05f) { cover = 1; hang = hang*.35f; } }
      if (qy < hem && qy > hem-.45f && drawn > .2f && fabsf(u-.92f)*pw < .006f) { cover = .7f*near_; hang = V3(.1f,.1f,.1f)*(k*.3f+.05f); }      // the cord
    } else {
      const float lw = win*(.07f+.30f*sq(hash1(o, 219))), rw = win*(.07f+.30f*sq(hash1(o, 220))), sway = .045f*sinf(qy*1.7f+o)*smooth(high*.8f, .9f, qy);
      const float c3 = hash1(o, 221); const V3 drape = c3 < .22f ? V3(.34f,.10f,.08f) : c3 < .44f ? V3(.62f,.52f,.36f) : c3 < .62f ? V3(.20f,.24f,.17f) : c3 < .78f ? V3(.16f,.21f,.30f) : V3(.55f,.50f,.45f);
      const bool left = w < lw+sway, right = w > win-rw+sway; const float hr = hash1(o, 222);
      if (qy > high-.34f) { cover = 1; hang = drape*white*(k*.20f+.04f); }
      else if (hr < .34f && qy > high-.45f-(high-1.2f)*(.12f+.75f*sq(h1))) { const float hem = high-.45f-(high-1.2f)*(.12f+.75f*sq(h1)); cover = 1; hang = cloth*white*(behind*.85f*(qy < hem+.04f ? .4f : 1.f)); }      // a roller blind
      if (left || right) { const float in = left ? lw+sway-w : w-(win-rw+sway), f = cosf(in*34.f+2.f*sinf(in*11.f+o)+qy*.5f); cover = 1; hang = drape*white*(behind*(.68f+.38f*f)*(in < .05f ? 1.35f : 1.f)); }
      else if (cover < .5f && hr > .66f) { const float f = sinf(w*27.f+2*sinf(w*7.f)); cover = .42f+.16f*f; hang = V3(.78f,.76f,.70f)*white*(behind*(.85f+.2f*f)); }      // a thin white curtain
    } }
  auto done = [&](V3 c) { return c*(1-cover)+hang*cover; };
  if (cover > .995f) return hang;

  // ---- the room and what stands in it
  OfficeLook L; L.o = V3(X0, y, 0); L.d = V3(ds, dy, dn); L.inv = V3(1/(fabsf(ds) < 1e-5f ? 1e-5f : ds), 1/(fabsf(dy) < 1e-5f ? 1e-5f : dy), 1/dn);
  const float tb = D/dn, tc = dy > 1e-5f ? (H-y)/dy : dy < -1e-5f ? -y/dy : 1e9f, tw = ds > 1e-5f ? (W-X0)/ds : ds < -1e-5f ? -X0/ds : 1e9f;
  // above the ceiling at the pane: the edge of the slab and the dark gap over the ceiling
  if (y >= H) { if (dy >= 0 || (y-H)/-dy*dn > .22f) return done(V3(.09f,.085f,.08f)*white*(k*.20f+.05f)*(1-.5f*smooth(H, high, y))); const float q = (H-y)/dy; L.o = V3(X0+ds*q, H-.001f, 0); }
  auto rnd = [&](int i) { return hash1((int)o, i, 230); };
  auto plant = [&](float x, float z, float tall, float base) { L.box(x-.17f, base, z-.17f, x+.17f, base+.36f, z+.17f, OFF_MATT, V3(.30f,.25f,.20f)); L.box(x-.012f, base+.36f, z-.012f, x+.012f, base+.36f+tall*.6f, z+.012f, OFF_MATT, V3(.14f,.10f,.06f));
    for (int i = 0; i < 6; i++) { const float a = rnd(120+i)*6.28f, q = tall*(.10f+.22f*rnd(126+i)); L.ball(x+cosf(a)*q, base+.36f+tall*(.35f+.11f*i), z+sinf(a)*q*.7f, tall*.15f, tall*.11f, tall*.13f, OFF_LEAF, V3(.13f,.21f,.09f)); } };
  auto person = [&](float x, float z, float sit, V3 c) { const float h = 1.0f-sit*.42f; L.box(x-.14f, 0, z-.08f, x+.14f, h-.1f, z+.08f, OFF_MATT, V3(.05f,.055f,.07f)); L.ball(x, h+.22f, z, .23f, .36f, .14f, OFF_MATT, c); L.ball(x, h+.68f, z, .095f, .125f, .10f, OFF_MATT, V3(.30f,.19f,.13f)); L.ball(x, h+.73f, z+.02f, .11f, .10f, .115f, OFF_MATT, V3(.06f,.045f,.035f)); };
  auto desk = [&](float x, float z, int i) { L.box(x-.75f, .70f, z, x+.75f, .75f, z+.75f, OFF_WOOD, rnd(i+40) < .5f ? V3(.55f,.53f,.49f) : V3(.34f,.23f,.14f)); L.box(x-.72f, 0, z+.05f, x-.66f, .70f, z+.7f, OFF_MATT, V3(.14f,.14f,.15f)); L.box(x+.66f, 0, z+.05f, x+.72f, .70f, z+.7f, OFF_MATT, V3(.14f,.14f,.15f));
    const float m = x+(rnd(i+41)-.5f)*.5f; const bool face = rnd(i+42) < .55f, alive = dark ? screens && rnd(i+43) < .6f : rnd(i+43) < .7f; L.box(m-.29f, .90f, z+.36f, m+.29f, 1.25f, z+.40f, face && alive ? OFF_SCREEN : OFF_MATT, V3(.035f,.035f,.04f)); L.box(m-.025f, .75f, z+.38f, m+.025f, .92f, z+.41f, OFF_MATT, V3(.05f,.05f,.055f));
    if (rnd(i+44) < .7f) { const float cx = x+(rnd(i+45)-.5f)*.6f, cz = face ? z-.25f : z+.95f; L.box(cx-.23f, .55f, cz-.03f, cx+.23f, 1.10f+.14f*rnd(i+46), cz+.04f, OFF_MATT, V3(.045f,.047f,.055f)); } };
  const float deepx = mid+(rnd(1)-.5f)*win;
  if (home) {
    const bool bed = rnd(2) < .5f;      // a room of a hotel or of a flat
    L.box(hx-.015f, .6f, hz-.015f, hx+.015f, hy, hz+.015f, OFF_MATT, V3(.16f,.13f,.08f)); if (hy < 1.4f) L.box(hx-.28f, 0, hz-.28f, hx+.28f, .62f, hz+.28f, OFF_WOOD, V3(.20f,.12f,.07f));
    L.ball(hx, hy+.06f, hz, .19f, .17f, .19f, OFF_SHADE, V3(.90f,.72f,.45f)); if (over) L.ball(mid, H-.28f, D*.5f, .20f, .12f, .20f, OFF_GLOW, V3(.95f,.85f,.65f));
    if (bed) { const float bx = hx < mid ? W-1.9f : .1f; L.box(bx, .25f, D-2.1f, bx+1.8f, .58f, D-.15f, OFF_MATT, V3(.64f,.62f,.58f)); L.box(bx-.05f, .2f, D-.16f, bx+1.85f, 1.25f, D-.02f, OFF_WOOD, V3(.22f,.13f,.075f)); L.box(bx+.2f, .58f, D-.6f, bx+.8f, .76f, D-.2f, OFF_MATT, V3(.70f,.68f,.63f)); L.box(bx+1.0f, .58f, D-.6f, bx+1.6f, .76f, D-.2f, OFF_MATT, V3(.70f,.68f,.63f)); }
    else { L.box(mid-.95f, 0, D-.95f, mid+.95f, .45f, D-.1f, OFF_MATT, V3(.24f,.16f,.12f)); L.box(mid-.95f, .45f, D-.35f, mid+.95f, .92f, D-.1f, OFF_MATT, V3(.28f,.19f,.14f)); }
    if (rnd(3) < .6f) { const float x = rnd(4) < .5f ? 0.f : W-.55f; L.box(x, 0, D*.35f, x+.55f, 1.6f+.6f*rnd(5), D*.35f+.9f, rnd(6) < .45f ? OFF_FILES : OFF_WOOD, V3(.24f,.15f,.085f)); }
    L.box(deepx-.42f, 1.45f, D-.04f, deepx+.42f, 2.05f+.2f*rnd(7), D, OFF_PICTURE, V3(.30f,.24f,.15f)); if (rnd(8) < .5f) L.box(deepx+.75f, 1.55f, D-.04f, deepx+1.15f, 2.05f, D, OFF_PICTURE, V3(.20f,.26f,.30f));
    if (rnd(9) < .3f) L.box(W-.9f, 0, D-.06f, W-.05f, 2.15f, D, OFF_DOOR, V3(.45f,.36f,.26f));
    if (rnd(10) < .28f) plant(ml+win*(.2f+.6f*rnd(11)), .35f+.3f*rnd(12), .28f+.3f*rnd(13), .75f);
    if (rnd(14) < .08f && !dark) person(ml+win*(.3f+.4f*rnd(15)), .6f+rnd(16), 0, goods(rnd(17), rnd(18))*.8f);
    if (screens || rnd(19) < .06f) L.box(W-.09f, .95f, D*.3f, W-.03f, 1.6f, D*.3f+1.1f, OFF_SCREEN, V3(.04f,.04f,.05f));
  } else if (kind == 0) {      // open plan: desks in rows, low screens between them, columns, cabinets
    const float first = floorf((s0-ml+X0)/1.9f);
    for (int i = 0; i < 3; i++) { const float z = .75f+i*1.9f, c = floorf((s0-ml+X0+ds*(z/dn))/1.9f), x = (c+.5f)*1.9f-(s0-ml); const int id = (int)c*3+i; if (hash1((int)c, i, storey, 231) < .85f) desk(x, z, (id&255)*8);
      if (hash1((int)c, i, storey, 232) < .5f) L.box(x-.9f, .75f, z+.78f, x+.9f, 1.32f, z+.83f, OFF_MATT, hash1(storey, grp, 233) < .5f ? V3(.20f,.27f,.33f) : V3(.36f,.35f,.32f));
      if (i < 2 && !dark && hash1((int)c, i, (int)o, 234) < .13f) person(x+.2f, z-.2f, hash1((int)c, i, (int)o, 235) < .75f ? 1.f : 0.f, goods(hash1((int)c, i, 236), hash1((int)c, i, 237))*.85f); }
    (void)first;
    { const float c = floorf((s0-ml+X0+ds*(3.3f/dn))/6.2f), x = (c+.5f)*6.2f-(s0-ml); L.box(x-.24f, 0, 3.3f, x+.24f, H, 3.8f, OFF_MATT, V3(.56f,.54f,.50f)); }
    if (rnd(20) < .6f) { const float x = ml+win*rnd(21)*.7f; L.box(x, 0, D-.5f, x+1.6f+rnd(22), 1.3f+.8f*rnd(23), D, OFF_FILES, V3(.34f,.33f,.30f)); }
    if (rnd(24) < .55f) { const float z = 4.6f, x = ml+win*rnd(25); for (int i = -1; i <= 1; i++) L.box(x+i*1.3f-.025f, 0, z, x+i*1.3f+.025f, 2.3f, z+.05f, OFF_MATT, V3(.10f,.10f,.11f)); L.box(x-1.35f, 2.27f, z, x+1.35f, 2.33f, z+.05f, OFF_MATT, V3(.10f,.10f,.11f)); }      // a glass partition, its frame
    if (rnd(26) < .55f) plant(ml+win*rnd(27), .28f+.3f*rnd(28), .55f+.5f*rnd(29), rnd(30) < .3f ? .0f : .75f);
    // what reaches high enough to be seen from the pavement
    const float high_ = rnd(90); if (high_ < .22f) { const float x = ml+win*(rnd(91)-.2f); L.box(x, 0, 2.4f, x+.9f+rnd(92), 2.05f+.35f*rnd(93), 2.85f, OFF_FILES, V3(.36f,.30f,.22f)); }
    else if (high_ < .40f) { for (int i = 0; i < 3; i++) { const float x = ml+win*(.15f+.35f*i); L.box(x-.006f, H-.55f, 1.5f, x+.006f, H, 1.512f, OFF_MATT, V3(.05f,.05f,.05f)); L.ball(x, H-.66f, 1.5f, .20f, .13f, .20f, dark ? OFF_MATT : OFF_GLOW, dark ? V3(.1f,.1f,.1f) : V3(1.f,.88f,.66f)); } }      // lamps on cords
    else if (high_ < .55f) { const float z = 1.2f+2.f*rnd(94); L.box(-1.f, H-.42f, z, W+1.f, H-.14f, z+.45f, OFF_MATT, V3(.40f,.41f,.42f)); }      // an air duct under the ceiling
    else if (high_ < .70f) { const float x = ml+win*rnd(95); L.box(x-.65f, 1.55f, 2.2f, x+.65f, 2.30f, 2.26f, dark && !screens ? OFF_MATT : OFF_SCREEN, V3(.04f,.04f,.05f)); L.box(x-.03f, 2.30f, 2.22f, x+.03f, H, 2.25f, OFF_MATT, V3(.08f,.08f,.09f)); }      // a screen hung up
  } else if (kind == 1) {      // a meeting room
    L.box(mid-.65f, .70f, 1.0f, mid+.65f, .76f, D-1.1f, OFF_WOOD, V3(.30f,.18f,.10f)); L.box(mid-.25f, 0, 1.4f, mid+.25f, .70f, D-1.5f, OFF_MATT, V3(.08f,.08f,.085f));
    for (int i = 0; i < 3; i++) { const float z = 1.15f+i*.85f; if (z > D-1.2f) break; for (int q = -1; q <= 1; q += 2) { const float x = mid+q*(.95f+.15f*rnd(50+i*2+q)); L.box(x-.04f, .5f, z, x+.04f, 1.12f, z+.48f, OFF_MATT, V3(.05f,.052f,.06f)); if (!dark && rnd(60+i*2+q) < .08f) person(x-q*.2f, z+.25f, 1, goods(rnd(70+i+q), .6f)); } }
    L.box(mid-.8f, 1.15f, D-.07f, mid+.8f, 2.07f, D, rnd(31) < .5f ? OFF_SCREEN : OFF_BOARD, V3(.04f,.04f,.05f)); if (!dark) L.box(mid-.06f, H-.55f, 1.3f, mid+.06f, H-.49f, D-1.4f, OFF_GLOW, white);
    L.box(mid-.008f, H-.50f, 1.5f, mid+.008f, H, 1.52f, OFF_MATT, V3(.05f,.05f,.05f)); if (rnd(32) < .5f) plant(rnd(33) < .5f ? .35f : W-.35f, D-.4f, .8f, 0);
  } else if (kind == 2) {      // a corridor: doors in a row, a sign light, something left by the wall
    for (float x = .3f+rnd(34), i = 0; x < W-1 && i < 4; x += 1.7f+rnd(35), i++) { const bool open_ = hash1((int)o, (int)i, 238) < .22f; L.box(x-.06f, 0, D-.07f, x+1.0f, 2.22f, D, OFF_MATT, V3(.14f,.13f,.12f)); L.box(x, 0, D-.09f, x+.94f, 2.15f, D-.06f, open_ && !dark ? OFF_GLOW : OFF_DOOR, open_ && !dark ? V3(.34f,.30f,.24f) : hash1(storey, grp, 239) < .5f ? V3(.40f,.28f,.17f) : V3(.30f,.33f,.34f)); }
    if (rnd(36) < .6f) L.box(rnd(37)*(W-1), 0, D-.55f, rnd(37)*(W-1)+.8f, .9f+.5f*rnd(38), D-.05f, OFF_FILES, V3(.40f,.39f,.36f));
    if (rnd(39) < .3f) plant(ml+win*rnd(27), .6f, .7f, 0);
  } else {      // one person's office: shelves of files, a desk, a lamp
    desk(ml+win*(.25f+.5f*rnd(2)), 1.0f+rnd(3), 80);
    { const float x = rnd(4) < .5f ? 0.f : W-.4f; L.box(x, 0, 1.3f, x+.4f, 2.2f, D-.6f, OFF_FILES, V3(.30f,.22f,.14f)); }
    if (rnd(5) < .7f) { const float x = ml+win*rnd(6)*.6f; L.box(x, 0, D-.4f, x+1.4f, 1.9f+.3f*rnd(7), D, OFF_FILES, V3(.40f,.39f,.36f)); }
    L.box(deepx+.5f, 1.4f, D-.04f, deepx+1.2f, 2.0f, D, OFF_PICTURE, V3(.22f,.25f,.28f)); if (rnd(8) < .25f) L.box(.08f, 0, D-.06f, 1.0f, 2.15f, D, OFF_DOOR, V3(.36f,.26f,.17f));
    if (rnd(9) < .4f) plant(ml+win*rnd(10), .4f, .4f+.4f*rnd(11), rnd(12) < .5f ? 0.f : .75f);
    if (!dark && rnd(13) < .14f) person(ml+win*(.2f+.6f*rnd(14)), .5f+rnd(15), 0, goods(rnd(16), rnd(17))*.8f);
  }

  if (!home && (kind == 0 || kind == 3)) {      // right at the window, high enough to be seen from the pavement
    if (rnd(100) < .45f) { const float x = ml+win*(.1f+.8f*rnd(101)); L.box(x-.30f, 1.05f, .45f, x+.30f, 1.47f, .49f, OFF_MATT, V3(.04f,.042f,.048f)); L.box(x-.03f, .75f, .47f, x+.03f, 1.06f, .50f, OFF_MATT, V3(.12f,.12f,.13f)); }      // the back of a monitor
    if (rnd(102) < .45f) { const float x = ml+win*(.1f+.8f*rnd(103)); L.box(x-.23f, .9f, .70f, x+.23f, 1.36f, .78f, OFF_MATT, V3(.06f,.065f,.08f)); L.box(x-.13f, 1.40f, .71f, x+.13f, 1.56f, .77f, OFF_MATT, V3(.06f,.065f,.08f)); }      // the top of a chair
    if (rnd(104) < .25f) { const float x = rnd(105) < .5f ? ml : ml+win-.75f; L.box(x, 0, .30f, x+.75f, 1.75f+.4f*rnd(106), .68f, OFF_FILES, V3(.50f,.48f,.43f)); }
    if (!dark && rnd(107) < .08f) person(ml+win*(.2f+.6f*rnd(108)), .5f+.5f*rnd(109), 0, goods(rnd(110), rnd(111)));
  }
  const float twall = min(tb, tw), troom = max(0.f, min(twall, tc));
  float glaze = 0;
  if (Zg < 1e8f && min(L.t, troom)*dn > Zg) { const float q = Zg/dn, gx = X0+ds*q, gy = y+dy*q; if (gy > 0 && gy < H) { const float post = fract((s0-ml+gx)/1.15f);
        if (post < .05f || fabsf(gy-2.3f) < .035f || gy < .12f || gy > H-.05f) return done(lit(V3(.11f,.11f,.12f), V3(gx, gy, Zg-.02f), V3(0,0,-1)));
        glaze = (gy > 1.05f && gy < 1.55f && hash1(storey, grp, 253) < .4f) ? .38f : .06f+(post > .55f && post < .7f ? .05f : 0.f); } }
  const V3 film_ = white*(dark ? .006f : k*.55f);
  auto through = [&](V3 c) { return done(mix(c*V3(.93f,.99f,.97f), film_, glaze)); };
  if (L.t < troom) {      // a thing
    const V3 p = L.o+L.d*L.t; V3 n(0,0,-1);
    if (L.axis == 0) n = V3(ds > 0 ? -1.f : 1.f, 0, 0); else if (L.axis == 1) n = V3(0, dy > 0 ? -1.f : 1.f, 0); else if (L.axis == 3) n = unit(V3((p.x-L.lo.x)/sq(L.hi.x), (p.y-L.lo.y)/sq(L.hi.y), (p.z-L.lo.z)/sq(L.hi.z)));
    V3 c = L.col; float ao = .72f+.28f*smooth(0, .7f, p.y);
    if (L.id == OFF_SCREEN) { const float v = hash1((int)o, (int)(p.x*1.7f), 240); const float line = near_ > .3f ? (fract(p.y/.055f) < .45f && noise(V3(p.x*14.f, p.y*18.f, v*9)) > -.1f ? .6f : 1.f) : .85f; return through((v < .65f ? V3(.34f,.46f,.66f) : V3(.62f,.66f,.70f))*((.45f+.3f*v)*line)); }
    if (L.id == OFF_GLOW) return through(c*(L.axis == 3 ? k*1.7f+.1f : k*.95f+.08f));
    if (L.id == OFF_SHADE) return through(dark ? c*sky*.07f : c*white*(k*(.95f+.55f*smooth(hy+.2f, hy-.08f, p.y))));
    if (L.id == OFF_LEAF) { const float f = noise(p*17.f)*near_; if (noise(p*9.f+V3(o*.1f)) < -.42f) c = c*.35f; c = c*(1+.7f*f); }
    else if (L.id == OFF_FILES) { const float across = L.axis == 0 ? p.z : p.x, row = floorf(p.y/.36f), hh = p.y-row*.36f, item = floorf(across/.075f), h = hash1((int)item, (int)row, (int)o);
        if (hh < .035f || p.y > L.hi.y-.04f) c = c*1.25f; else if (hh > .30f || hash1((int)floorf(across/.42f), (int)row, (int)o, 241) < .16f) c = c*.22f; else { const V3 spine = h < .3f ? V3(.62f,.60f,.54f) : h < .5f ? V3(.16f,.22f,.34f) : h < .66f ? V3(.38f,.12f,.10f) : h < .82f ? V3(.14f,.14f,.15f) : V3(.42f,.34f,.22f); c = mix(V3(.28f,.25f,.21f), spine, near_)*(fract(across/.075f) < .12f && near_ > .5f ? .4f : 1.f); } }
    else if (L.id == OFF_DOOR) { if (p.x-L.lo.x < .07f || L.hi.x-p.x < .07f || L.hi.y-p.y < .08f) c = c*.6f; else if (fabsf(p.x-L.hi.x+.16f) < .04f && fabsf(p.y-1.02f) < .02f) c = V3(.7f,.66f,.55f); }
    else if (L.id == OFF_PICTURE) { if (min(min(p.x-L.lo.x, L.hi.x-p.x), min(p.y-L.lo.y, L.hi.y-p.y)) > .055f) c = mix(V3(.60f,.57f,.48f), c, smooth(-.3f, .3f, noise(V3(p.x*3.f, p.y*3.6f, (float)o)))); else c = V3(.07f,.05f,.035f); }
    else if (L.id == OFF_BOARD) { c = V3(.70f,.71f,.70f); if (min(min(p.x-L.lo.x, L.hi.x-p.x), min(p.y-L.lo.y, L.hi.y-p.y)) < .035f) c = V3(.22f,.22f,.23f); else if (noise(V3(p.x*9.f, p.y*13.f, (float)o)) > .45f && near_ > .5f) c = c*.6f; }
    else if (L.id == OFF_WOOD) c = c*(1+.16f*noise(V3(p.x*2.f, p.y*25.f, p.z*9.f)));
    else c = c*(1+.07f*noise(p*6.f));
    if (L.id == OFF_MATT && L.axis == 3) ao *= .9f;
    return through(lit(c, p, n)*ao);
  }
  const V3 p = L.o+L.d*troom; const float sabs = s0-ml+p.x;
  const float paint = hash1(storey, grp, 242);
  const V3 wall = home ? (paint < .3f ? V3(.64f,.56f,.42f) : paint < .5f ? V3(.56f,.38f,.30f) : paint < .68f ? V3(.50f,.55f,.47f) : V3(.70f,.68f,.62f)) : (paint < .45f ? V3(.72f,.72f,.71f) : paint < .70f ? V3(.62f,.64f,.66f) : paint < .85f ? V3(.46f,.53f,.60f) : V3(.68f,.67f,.63f));
  if (tc <= twall && dy > 0) {      // the ceiling
    const V3 down(0,-1,0); const float ex = min(p.x, W-p.x), ez = D-p.z, edge = 1-.30f*expf(-min(ex, ez)/.22f);
    if (home) { float m = 1; if (min(ex, ez) < .09f) m = 1.18f; if (p.z < .16f) m = .55f; return through(lit(V3(.68f,.66f,.60f), p, down)*(edge*m)); }
    const float ax = (fract(sabs/px)-.5f)*px, az = (fract(p.z/pz)-.5f)*pz; float d;
    if (lamps == 0) d = offSoft(ax, az, .32f, .60f, .02f); else if (lamps == 1) d = offSoft(ax, az, .78f, .11f, .04f); else if (lamps == 2) d = sqrtf(ax*ax+az*az)-.095f; else d = offSoft(ax, az, .10f, 1.05f, .03f);
    const float lamp = on(p.x, p.z), soft = max(.012f, seen*.5f), inlamp = p.z > .25f && p.z < D-.2f && p.x > .12f && p.x < W-.12f ? smooth(soft, -soft, d) : 0;
    const float tx = fract(sabs/.6f), tz = fract(p.z/.6f); float tile = 1; if (hash1(storey, grp, 243) < .9f) { if (tx < .045f || tz < .045f) tile = 1-.30f*near_; tile *= 1+.09f*(hash1((int)floorf(sabs/.6f), (int)floorf(p.z/.6f), storey, 244)-.5f); }
    V3 c = lit(V3(.70f,.69f,.65f)*tile, p, down)*edge*(1+.45f*expf(-max(0.f, d)*6)*lamp*(dark ? 0 : 1));
    if (fabsf(p.z-(1.4f+D*.45f*hash1(o, 245))) < .22f && hash1(o, 246) < .35f && !inlamp) { const float f = fract(p.z/.09f); c = c*(f < .5f ? .45f : .8f); }      // a duct or a vent
    if (inlamp > 0) { V3 g = dark ? V3(.035f,.037f,.040f) : white*(k*(lamps == 2 ? 4.2f : 3.4f)*(p.z > Zg ? beyond : 1.f)*lamp/(1+.012f*p.z*p.z)+.06f)*(1-.18f*smooth(-.10f, 0, d)); c = mix(c, g, inlamp); }
    return through(c);
  }
  if (tc < twall) return through(lit(home ? V3(.20f,.11f,.065f) : V3(.20f,.19f,.18f)*(1+.2f*noise(V3(p.x*2.f, 0, p.z*2.f))), p, V3(0,1,0)));
  const bool back = tb <= tw; const V3 n = back ? V3(0,0,-1) : V3(ds > 0 ? -1.f : 1.f, 0, 0); const float along = back ? p.x : p.z, corner = back ? min(p.x, W-p.x) : D-p.z;
  V3 c = wall*(1+.05f*noise(V3(along*1.3f, p.y*1.3f, (float)o)));
  if (home) { if (paint > .5f && near_ > .5f && fract(along/.22f) < .3f) c = c*.90f; if (p.y > H-.09f) c = V3(.70f,.67f,.60f); else if (p.y < .11f) c = V3(.60f,.57f,.50f); }
  else {
    if (kind == 0 && back) { const float v = hash1((int)floorf(sabs/3.1f), storey, grp, 247), f = fract(sabs/3.1f)*3.1f;      // the far side of the floor: rooms with glass fronts, doors, cupboards
      if (v < .30f) { if (p.y < 2.35f && f > .2f) c = fract(f/.95f) < .05f ? V3(.09f,.09f,.10f) : V3(.20f,.24f,.26f)*(.8f+.45f*smooth(.6f, 2.3f, p.y+.3f*f)); }
      else if (v < .45f) { if (p.y < 2.15f && f > 1.f && f < 1.95f) c = V3(.26f,.20f,.14f); }
      else if (v < .62f) { if (p.y < 2.0f) c = fract(sabs/.62f) < .04f || fabsf(p.y-1.0f) < .012f ? V3(.12f,.12f,.12f) : V3(.36f,.35f,.32f); }
      else if (v < .82f) { if (p.y > .9f && p.y < 2.75f) { if (fract(sabs/1.05f) < .05f || fabsf(p.y-2.2f) < .025f) c = V3(.60f,.60f,.58f); else return through(V3(.035f,.045f,.065f)+V3(.55f,.42f,.22f)*(hash1((int)floorf(sabs/.21f), (int)floorf(p.y/.19f), storey, 254) < .06f ? .7f : 0.f)); } }      // windows of the far side, the town beyond
      else if (p.y < 2.3f && f > .15f) { const float row = floorf(p.y/.38f), hh = p.y-row*.38f, item = floorf(sabs/.08f), h = hash1((int)item, (int)row, storey, 255); c = hh < .035f ? V3(.55f,.53f,.48f) : hh > .31f ? V3(.08f,.08f,.08f) : h < .35f ? V3(.62f,.60f,.55f) : h < .5f ? V3(.16f,.22f,.34f) : h < .62f ? V3(.36f,.13f,.10f) : h < .75f ? V3(.13f,.13f,.14f) : V3(.40f,.34f,.24f); } }      // open shelves
    else if (p.y > 1.25f && p.y < 2.05f && fabsf(along-1.9f) < .65f && hash1(o, back ? 256 : 257) < .5f) c = fabsf(along-1.9f) > .61f || p.y > 2.01f || p.y < 1.29f ? V3(.20f,.20f,.21f) : V3(.78f,.79f,.78f)*(noise(V3(along*9.f, p.y*14.f, (float)o)) > .42f ? .6f : 1.f);      // a board on the wall
    else if (fabsf(along-3.4f) < .14f && fabsf(p.y-2.3f) < .14f && sq(along-3.4f)+sq(p.y-2.3f) < .0196f) c = sq(along-3.4f)+sq(p.y-2.3f) > .015f ? V3(.06f,.06f,.07f) : V3(.75f,.75f,.73f);      // a clock
    if (p.y < .10f) c = c*.35f;
    if (kind == 2 && back && fabsf(p.x-mid) < .17f && fabsf(p.y-2.36f) < .07f) return through(V3(.20f,.55f,.30f)*.55f); }
  const float ao = 1-.34f*expf(-max(0.f, corner)/.20f)-.28f*expf(-(H-p.y)/.16f);
  return through(lit(c, p, n)*ao);
}
