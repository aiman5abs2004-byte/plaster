// surfaces.h : what every wall is made of, seen from close by: how big its pieces are, how deep the joints between them, how one piece differs from the next,
// where rain and soot have left their marks. One line of the table for each kind of surface; a house says which one is its own (see Dye).
#pragma once
enum Surface : uint8_t { USUAL, LIMESTONE, SMOOTHSTONE, TRAVERTINE, BROWNSTONE, SPECKLED, POLISHED, PRECAST, REDBRICK, OLDBRICK, ROMAN, STRIPED, ALU, BLACKMETAL, TERRACOTTA, CARVED, SURFACES };
struct Face {
  float w, h; bool bond;               // one piece: wide, high (0: no joints that way); laid with an offset from row to row?
  float joint, sunk, dark;             // the joint: half its width, its depth, how much darker it is
  float tone, warm, tilt;              // from piece to piece: lightness, colour, how far one stands askew
  float rough_, size;                  // bumps: how high, how many to the metre
  float speck, grain;                  // crystals in the stone; small pits
  float bands;                         // layers lying in the stone
  float streak, soot;                  // rain that ran down; dirt under everything that juts out
  float shine, blur;                   // how much it mirrors looked at straight, how blurred
};
static const Face FACES[SURFACES] = {
  { 0,0,false,         0,0,0,               0,0,0,             .010f,1.1f,  0,.05f,     0,     .16f,.30f, 0,0 },
  /* limestone */    { 1.10f,.50f,true,  .010f,.024f,.42f,  .28f,.12f,.012f,  .012f,3.f,    .05f,.10f,  .03f,  .22f,.50f, 0,0 },
  /* smooth stone */ { 1.35f,.68f,true,  .005f,.010f,.34f,  .18f,.08f,.006f,  .005f,2.2f,   .04f,.05f,  .06f,  .16f,.42f, .020f,.16f },
  /* travertine */   { 1.40f,.70f,false, .006f,.010f,.36f,  .13f,.08f,.006f,  .006f,2.6f,   .03f,.12f,  .26f,  .12f,.36f, .015f,.18f },
  /* brown stone */  { 1.90f,.95f,false, .008f,.014f,.42f,  .17f,.10f,.008f,  .005f,3.f,    .12f,.06f,  .05f,  .16f,.38f, .030f,.14f },
  /* speckled */     { 1.45f,.72f,false, .011f,.018f,.55f,  .14f,.08f,.006f,  .004f,6.f,    .30f,.08f,  0,     .10f,.38f, .035f,.13f },
  /* polished */     { 1.60f,.80f,false, .007f,.012f,.50f,  .16f,.05f,.007f,  .001f,4.f,    .22f,0,     0,     .06f,.25f, .055f,.05f },
  /* precast */      { 1.85f,1.48f,false,.012f,.022f,.48f,  .13f,.05f,.008f,  .010f,1.6f,   .10f,.16f,  .04f,  .34f,.50f, 0,0 },
  /* red brick */    { .42f,.14f,true,   .006f,.011f,.40f,  .46f,.26f,.030f,  .006f,7.f,    .04f,.14f,  0,     .16f,.48f, 0,0 },
  /* old brick */    { .42f,.14f,true,   .007f,.013f,.46f,  .54f,.20f,.040f,  .009f,6.f,    .04f,.20f,  0,     .30f,.60f, 0,0 },
  /* roman brick */  { .60f,.105f,true,  .006f,.014f,.44f,  .34f,.12f,.040f,  .006f,7.f,    .03f,.14f,  0,     .24f,.56f, 0,0 },
  /* striped */      { .42f,.14f,true,   .006f,.011f,.40f,  .40f,.18f,.030f,  .006f,7.f,    .04f,.14f,  0,     .24f,.54f, 0,0 },
  /* aluminium */    { 0,0,false,        0,0,0,             0,0,0,            .020f,.85f,   0,0,        .03f,  .07f,.30f, .30f,.17f },
  /* black metal */  { 0,0,false,        0,0,0,             0,0,0,            .014f,.9f,    0,0,        0,     .07f,.24f, .13f,.12f },
  /* terracotta */   { .62f,.42f,true,   .006f,.014f,.44f,  .16f,.10f,.016f,  .006f,3.f,    .03f,.10f,  0,     .22f,.58f, .025f,.14f },
  /* carved */       { 0,0,false,        0,0,0,             0,0,0,            .004f,4.f,    0,.08f,     0,     .20f,.62f, .015f,.16f },
};
// Where the joints of one wall run: size of a piece and where the first one begins, so that they meet the windows. 0: as in the table.
// Behind them: the windows of that wall (bay, storey, where the first begins, half an opening, sill, height of the glass, share of them with a cooler), so that
// rain can run down from the very sills.
struct Cut { float w = 0, h = 0, u = 0, v = 0, bay = 0, storey = 0, bu = 0, bv = 0, half = 0, sill = 0, high = 0, ac = 0; };
// Whether a cooler hangs in this window: the builder and the painter of stains ask the same.
inline bool cooler(const Cut& c, int i, int j) { return c.ac > 0 && hash1(i, j, (int)floorf(c.bu*4+.5f)+(int)floorf(c.bv*4+.5f)*977) < c.ac; }
// What weather did to a wall, as a factor on its lightness; `tint` takes the change of colour. Three sizes: bays, pieces, stains; each fades before it could glitter.
inline float weathered(const Cut& c, V3 p, float u, float v, float seen, bool upright, V3& tint) {
  float a = 1; const float fine = smooth(.16f, .05f, seen);
  // whole bays washed lighter or darker, with ragged edges
  const float big = noise(V3(p.x*.13f, p.y*.075f, p.z*.13f)+V3(31.f)), mid = noise(V3(p.x*.42f, p.y*.30f, p.z*.42f)+V3(7.f));
  a *= 1+.30f*big+.15f*mid; if (seen < .7f) a *= 1+.09f*noise(p*1.1f+V3(2.f))*smooth(.7f, .2f, seen);
  tint = V3(1+.07f*big, 1, 1-.09f*big);
  if (!upright) return a*(.80f+.20f*noise(p*1.7f));      // ledges and tops gather dust
  // broad dark tongues where water comes down year after year
  const float run = noise(V3(p.x*.62f, p.y*.045f, p.z*.62f)+V3(3.f)); a *= 1-.30f*smooth(.08f, .62f, run+.25f*mid);
  if (seen < .30f) a *= 1-.20f*smooth(.15f, .7f, noise(V3(p.x*3.4f, p.y*.16f, p.z*3.4f)))*smooth(.30f, .10f, seen);
  // areas mended with other stone
  { const float wu = u+.6f*noise(V3(0, v*.23f, 5.f)); const int i = (int)floorf(wu/3.4f), j = (int)floorf(v/2.7f); const float h = hash1(i, j, 91); if (h > .945f) { const float other = hash1(i, j, 92) < .6f ? 1.24f : .76f; a *= other; tint = tint*V3(1+.05f*(other-1), 1, 1-.08f*(other-1)); } }
  // down from the sills
  if (c.bay > 0) { const int i = (int)floorf((u-c.bu)/c.bay), j = (int)floorf((v-c.bv)/c.storey); const float fu = u-c.bu-i*c.bay-c.bay/2, fv = v-c.bv-j*c.storey;
    const float d = fv < c.sill ? c.sill-fv : fv > c.sill+c.high ? c.storey-fv+c.sill : -1; const int jj = fv < c.sill ? j : j+1; const float ax = fabsf(fu);
    if (d >= 0) { const float how = hash1(i, jj, 53), len_ = .5f+2.2f*how*how, fall = smooth(len_, 0, d), side = max(.035f, seen*.6f);
      const float in = smooth(c.half+side+.10f, c.half-side, ax), end = smooth(.14f+side, .02f, fabsf(ax-c.half)); const float strand = mixf(.5f, smooth(-.35f, .55f, noise(V3(u*8.5f, jj*5.7f+v*.3f, i*3.1f))), fine);
      a *= 1-fall*(in*(.10f+.42f*strand*how)+end*.34f*(.4f+how));
      if (cooler(c, i, jj)) { const float drip = smooth(2.8f, .1f, d)*smooth(.30f+side, .06f, fabsf(fu-.12f+.05f*noise(V3(v*3.f, (float)i, (float)jj)))); a *= 1-.55f*drip; tint = tint*V3(1+.25f*drip, 1, 1-.25f*drip); } } }
  // the foot: splashed, sooty, a dirt line where it meets the pavement
  if (p.y < 7.5f) { const float low = smooth(6.5f, .3f, p.y+.9f*noise(V3(p.x*.8f, p.y*.4f, p.z*.8f))); a *= 1-.34f*low; if (p.y < 1.f) a *= 1-.30f*smooth(.75f, .15f, p.y+.25f*noise(p*2.3f)); }
  return a; }
// Leaves and shells in a row, as pressed into burnt clay: how high the relief is there, 0 to 1.
inline float carving(float u, float v) {
  float a = u/1.10f, x = (a-floorf(a)-.5f)*1.10f, b = v/.66f, y = (b-floorf(b))*.66f-.10f, r = sqrtf(x*x+y*y), w = atan2f(x, y+.02f);
  float fan = r < .44f ? (.5f+.5f*cosf(w*11))*smooth(.05f, .12f, r)*smooth(.44f, .39f, r) : 0, ring = smooth(.035f, .012f, fabsf(r-.475f)), eye = smooth(.075f, .05f, r);
  float c = (fabsf(x)-.47f), d = y-.40f, q = sqrtf(c*c+d*d), curl = smooth(-.1f, .5f, sinf(q*62+atan2f(c, d)*1.f))*smooth(.17f, .12f, q), rim = max(smooth(.02f, .008f, fabsf(y+.085f)), smooth(.02f, .008f, fabsf(y-.545f)));
  return max(max(fan, ring), max(max(eye, curl), rim)); }
struct Joint { float e, t, t2, dw, dh; };      // how far the next joint is, two numbers of this piece and of its neighbourhood
inline Joint jointAt(const Face& f, const Cut& c, float u, float v) {
  float w = c.w > 0 ? c.w : f.w, h = c.h > 0 ? c.h : f.h; Joint j{ 9, .5f, .5f, w, h }; if (h <= 0) return j; u -= c.u; v -= c.v; float row = floorf(v/h), off = f.bond && fmodf(fabsf(row), 2) > .5f ? .5f : 0, col = floorf(u/w+off), a = (u/w+off-col)*w, b = (v/h-row)*h;
  j.e = min(min(a, w-a), min(b, h-b)); j.t = hash1((int)row, (int)col, 3+(int)(w*100)); j.t2 = hash1((int)floorf(row/5), (int)floorf(col/3), 17); return j; }
inline float bumps(const Face& f, int s, const Cut& c, V3 p, float u, float v, float seen) {      // the height of the wall over its plane; seen: how wide one point of the picture is there
  float h = f.rough_*fbm(p*f.size, 3); if (f.grain > 0) h += f.grain*.03f*noise(p*15.f)*smooth(.10f, .02f, seen); if (s == CARVED) return h+.045f*carving(u, v); if (f.h <= 0) return h;
  Joint j = jointAt(f, c, u, v); float far_ = smooth(1.1f, 3.f, j.dh/max(seen, 1e-4f)); return h+far_*(f.sunk*smooth(f.joint*.4f, f.joint*1.6f+.004f, j.e)+f.sunk*.5f*j.t); }
