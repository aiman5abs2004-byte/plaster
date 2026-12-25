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
  /* limestone */    { 1.10f,.50f,true,  .010f,.024f,.42f,  .20f,.10f,.012f,  .012f,3.f,    .05f,.10f,  .03f,  .22f,.50f, 0,0 },
  /* smooth stone */ { 1.35f,.68f,true,  .005f,.010f,.34f,  .11f,.06f,.006f,  .005f,2.2f,   .04f,.05f,  .06f,  .16f,.42f, .020f,.16f },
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
struct Cut { float w = 0, h = 0, u = 0, v = 0; };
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
