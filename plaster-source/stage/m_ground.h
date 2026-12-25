// m_ground.h : asphalt, paving, road paint: their relief, their wear, where they are wet. Included by city.h.
#pragma once
// Seventh Avenue leans a little to the right, the cross streets fall to the left: kerbs as lines.
inline float L7(float d) { return 3+.108f*(d+45); } inline float R7(float d) { return 20+.108f*(d+45); }
inline float N44(float x) { return -113.2f-.11f*x; } inline float S44(float x) { return -103.2f-.11f*x; } inline float N43(float x) { return -33.7f-.11f*x; } inline float S43(float x) { return -23.7f-.11f*x; } inline float N42(float x) { return 50.5f-.11f*x; } inline float S42(float x) { return 67.5f-.11f*x; } inline float N41(float x) { return 137.5f-.11f*x; } inline float S41(float x) { return 146.f-.11f*x; }
inline float BL(float d) { return -37.f-.17f*(d-77); } inline float BR(float d) { return -23.5f-.17f*(d-77); }      // Broadway, south of 42nd Street
// North of 44th Street: the cross streets, and Broadway again, which comes down as far as 47th Street.
inline float N45(float x) { return -192.9f-.11f*x; } inline float S45(float x) { return -182.9f-.11f*x; } inline float N46(float x) { return -272.6f-.11f*x; } inline float S46(float x) { return -262.6f-.11f*x; } inline float N47(float x) { return -353.f-.11f*x; } inline float S47(float x) { return -343.f-.11f*x; } inline float N48(float x) { return -433.f-.11f*x; } inline float S48(float x) { return -423.f-.11f*x; } inline float N49(float x) { return -513.f-.11f*x; } inline float S49(float x) { return -503.f-.11f*x; }
inline float BE(float d) { return 17-.080f*(d+370); } inline float BW(float d) { return 33-.100f*(d+370); }
const float KERB = .15f;
inline float kept(float size, float seen) { return 1-smooth(size*.35f, size*.9f, seen); }      // what is finer than a point of the picture fades out
// Where on the road a point lies: how far across from the left kerb, how wide the road is, how far along, how far the next kerb is.
struct Road { float across, wide, along, edge, track, oil; };
inline Road roadAt(V3 p) {
  const float x = p.x, d = -p.z, q = d+.11f*x; static const float st[9][2] = { {-513,-503}, {-433,-423}, {-353,-343}, {-272.6f,-262.6f}, {-192.9f,-182.9f}, {-113.2f,-103.2f}, {-33.7f,-23.7f}, {50.5f,67.5f}, {137.5f,146} };
  int c = -1; for (int i = 0; i < 9; i++) if (q > st[i][0] && q < st[i][1]) c = i; const float l = L7(d), r = R7(d); const bool av = x > l && x < r, bw = d > 67 && x > BL(d) && x < BR(d), bn = d < -366 && x > BE(d) && x < BW(d);
  Road o{ x+200, 400, d, 99, 0, 0 };
  if (av) { o.across = x-l; o.wide = r-l; } else if (c >= 0) { o.across = q-st[c][0]; o.wide = st[c][1]-st[c][0]; o.along = x; } else if (bw) { o.across = x-BL(d); o.wide = BR(d)-BL(d); } else if (bn) { o.across = x-BE(d); o.wide = BW(d)-BE(d); }
  if (o.wide < 100) { if (!(av && c >= 0)) o.edge = min(o.across, o.wide-o.across); float n = max(1.f, roundf(o.wide/3.4f)), w = o.wide/n, f = (fract(o.across/w)-.5f)*w; o.track = expf(-sq((fabsf(f)-.86f)/.27f)); o.oil = expf(-sq(f/.34f)); }
  return o; }
// The distance from a point of the pavement to the kerb of it, roughly: for the dirt that lies along it.
inline float kerbNear(V3 p) { const float x = p.x, d = -p.z, q = d+.11f*x; float e = min(fabsf(x-L7(d)), fabsf(x-R7(d))); for (float k : { -513.f, -503.f, -433.f, -423.f, -353.f, -343.f, -272.6f, -262.6f, -192.9f, -182.9f, -113.2f, -103.2f, -33.7f, -23.7f, 50.5f, 67.5f, 137.5f, 146.f }) e = min(e, fabsf(q-k)); if (d > 67) e = min(e, min(fabsf(x-BL(d)), fabsf(x-BR(d)))); return e; }
// How low the ground is there: water stands only where this is high, and is damp around it.
inline float lowness(V3 p, int m) {
  float h = fbm(V3(p.x*.34f, 0, p.z*.23f), 4)+.35f*noise(V3(p.x*1.3f, 3, p.z*1.1f))*.3f;
  if (m == PAVING) { float e = kerbNear(p); return h-.09f+.08f*smooth(.6f, .05f, e); }
  const Road r = roadAt(p); return h-.04f+.28f*smooth(.75f, .12f, r.edge)+.11f*r.track+.10f*smooth(.15f, .42f, noise(V3(p.x*.11f, 7, p.z*.09f))); }
inline float wetness(V3 p, int m) { const float h = lowness(p, m); return .14f*smooth(.10f, .20f, h)+.86f*smooth(.19f, .235f, h); }      // 0 dry, 1 a puddle
// Iron set flush into the road: covers of the shafts (round) and the grates of the drains (by the kerb). Returns how much of it is here, and its own tone.
inline float iron(V3 p, const Road& r, float seen, float* tone) {
  const float x = p.x, d = -p.z; float c = -1;
  static const float set[7][2] = { {8,-41}, {14,-24}, {10,-6}, {21,8}, {17,33}, {-3,-28}, {-15,58} };
  for (auto& s : set) if (fabsf(x-s[0]) < .5f && fabsf(d-s[1]) < .5f) c = hypotf(x-s[0], d-s[1]);
  if (r.wide < 100) { int i = (int)floorf(r.along/11.3f), j = (int)floorf(r.across/3.4f); if (hash1(i, j, 91) > .72f) { float u = r.along-(i+.2f+.6f*hash1(i, j, 92))*11.3f, v = r.across-(j+.25f+.5f*hash1(i, j, 93))*3.4f; if (fabsf(u) < .5f && fabsf(v) < .5f) c = hypotf(u, v); } }
  if (c >= 0 && c < .46f) { float ring = smooth(.035f, .012f, fabsf(c-.36f)), lip = smooth(.04f, .015f, fabsf(c-.43f)), pat = .5f+.5f*sinf(x*38)*sinf(d*38); *tone = .72f+.18f*pat*kept(.16f, seen)+.75f*ring-.45f*lip; return smooth(.455f+seen*.3f, .435f, c); }
  if (r.edge < .50f && r.wide < 100) { float i = floorf(r.along/23), u = r.along-(i+.5f)*23; if (fabsf(u) < .5f) { float slot = smooth(.35f, .60f, fabsf(fract(u/.11f)-.5f)*2); *tone = mixf(.75f, mixf(1.25f, .18f, slot), kept(.11f, seen)); return smooth(.47f+seen*.3f, .44f, r.edge)*smooth(.47f+seen*.3f, .45f, fabsf(u))*smooth(.04f, .07f, r.edge); } }
  return 0; }
inline float groundRelief(int m, V3 p, float seen) {
  if (m == PAVING) { const float d = -p.z, x = p.x; const bool plaza = x < L7(d) && x > -30 && d > -104 && d < 50; float t, e = plaza ? grout(x*.985f+d*.17f, d*.985f-x*.17f, 1.6f, .55f, &t, 9) : grout(x-.108f*d, d+.11f*x, 1.52f, 1.52f, &t, 9); return .010f*smooth(.003f, .022f, e)*kept(.09f, seen)+.004f*t*kept(.3f, seen)+.004f*fbm(p*2.2f, 3); }
  return .011f*fbm(p*1.3f, 3)+.006f*noise(p*13.f)*kept(.09f, seen)+.012f*smooth(.1f, .5f, noise(p*.55f)); }
// Dirt that gathers where something stands on the ground: a short look to one side, as far as chance says.
inline float footDirt(V3 p) { const int i = (int)floorf(p.x*911), j = (int)floorf(p.z*877); const float a = 6.2832f*hash1(i, j, 71), far_ = .12f+.85f*sq(hash1(i, j, 72)); return blocked(p+V3(0,.05f,0), unit(V3(cosf(a), .22f, sinf(a))), far_) ? 1.f : 0.f; }
inline void groundTone(Skin& s, int m, V3 p, float seen) {
  const float x = p.x, d = -p.z, h = lowness(p, m), damp = smooth(.085f, .19f, h); float t;
  const float big = fbm(p*.085f+V3(2.3f), 3), mid = fbm(p*.55f+V3(11), 3), grit = noise(p*22.f)*kept(.07f, seen)+.6f*noise(p*7.f)*kept(.2f, seen);
  if (m == PAVING) {
    const bool plaza = x < L7(d) && x > -30 && d > -104 && d < 50; const float u = plaza ? x*.985f+d*.17f : x-.108f*d, v = plaza ? d*.985f-x*.17f : d+.11f*x, pw = plaza ? 1.6f : 1.52f, ph = plaza ? .55f : 1.52f;
    const float e = grout(u, v, pw, ph, &t, 9); const float row = floorf(v/ph), col = floorf(u/pw+(fmodf(fabsf(row), 2) > .5f ? .5f : 0)); const float t2 = hash1((int)row, (int)col, 41), t3 = hash1((int)row, (int)col, 42);
    float a = plaza ? .46f : .64f;
    a *= 1+(plaza ? .36f : .26f)*(t-.5f); a *= 1+.22f*noise(p*31.f)*kept(.05f, seen)+.14f*noise(p*4.3f); if (t2 > .93f) a *= plaza ? 1.45f : 1.28f; else if (t2 < .045f) a *= .58f;      // pieces that were replaced: pale new ones, dark fills
    if (plaza) { float row4 = floorf(v/3.3f); if (hash1((int)row4, 5, 43) > .55f) a *= 1+.16f*smooth(.3f, -.3f, noise(V3(u*.13f, row4, 0))); }
    a *= 1+.44f*big+.20f*mid;
    a *= 1+.16f*smooth(-.05f, .35f, noise(V3(u*.45f+3*noise(V3(v*.04f, 1, 0)), v*.055f, 5)));      // where the feet go, polished paler
    a *= 1-.42f*smooth(.10f, .46f, fbm(p*.33f+V3(31), 4));      // old grime in wide clouds
    if (const float k = kept(.7f, seen)) { u32 id; float c; cells(p*.62f+V3(5), 33, &id, &c); c /= .62f; c += .22f*noise(p*3.4f)+.09f*noise(p*11.f); const float R = .14f+.55f*((id>>8&255)/255.f); if ((id&15) < 3) a *= 1-k*(.34f*smooth(R, R*.6f, c)+.20f*smooth(.035f+seen, .0f, fabsf(c-R*.86f))); }      // spills, dried with a rim
    if (const float k = kept(.085f, seen)) { u32 id; float c; const float dens = smooth(-.3f, .4f, noise(p*.21f+V3(8))); cells(V3(x*3.3f, 0, d*3.3f), 57, &id, &c); c /= 3.3f; const float R = .022f+.026f*((id>>7&255)/255.f); if ((id&255) < 30+110*dens) a = mixf(a, (id&256) ? a*.34f : a*1.55f, k*smooth(R+seen*.5f, R*.6f, c)*.85f); }      // chewing gum
    const float line = max(plaza ? .006f : .008f, seen*.45f); a *= 1-(plaza ? .48f : .42f)*smooth(line*1.5f, line*.5f, e)*kept(.22f, seen); a *= 1-.12f*smooth(.09f, 0, e+.03f*mid);      // joints, and dirt in them
    if (!plaza) { const float g = fabsf(fract(v/6.08f+.5f)-.5f)*6.08f; a *= 1-.55f*smooth(.012f+seen*.45f, .006f, g)*kept(.3f, seen); }      // joints that give in summer
    if (t3 > .94f) a *= 1-.34f*kept(.12f, seen)*smooth(.006f+seen*.25f, .001f, cracks(p+V3(noise(p*7.f), 0, noise(p*7.f+V3(5)))*.07f, .55f, 14));      // a cracked one
    const float kn = kerbNear(p); a *= 1-.36f*smooth(.55f, .05f, kn+.20f*mid+.08f*noise(p*4.f));      // the grey line along the kerb
    if (kn < .5f) if (const float k = kept(.07f, seen*.7f)) { u32 id; float c; cells(V3(x*7.f, 0, d*7.f), 77, &id, &c); if ((id&31) < 3) a = mixf(a, (id&32) ? 2.0f : .28f, k*smooth(.30f, .16f, c)); }      // ends of cigarettes, scraps
    a *= 1+.13f*grit;
    a *= 1-.48f*footDirt(p);
    a *= 1-.30f*damp;
    const float warm = .045f*(t3-.5f)+.05f*smooth(.0f, .4f, big)-(plaza ? .015f : 0); s.hue = s.hue*V3(1+warm, 1, 1-warm*1.3f); s.a = clampf(s.a*a, .02f, .42f); return; }
  const Road r = roadAt(p); const float u = r.across, v = r.along;
  // the patches and the cuts, which paint lies over as well
  float a = 1+.62f*big+.30f*mid, sealed = 0;
  { const int i = (int)floorf(v/7.4f), j = (int)floorf(u/3.4f); if (hash1(i, j, 61) > .52f) { const float hu = 3.4f*(.20f+.30f*hash1(i, j, 62)), hv = 7.4f*(.10f+.38f*hash1(i, j, 63)), du = fabsf(u-(j+.5f)*3.4f-(hash1(i, j, 64)-.5f)*(3.4f-2*hu))-hu, dv = fabsf(v-(i+.5f)*7.4f-(hash1(i, j, 65)-.5f)*(7.4f-2*min(hv, 3.6f)))-min(hv, 3.6f), e = max(du, dv)+.025f*noise(p*4.f);
      const float in = smooth(.02f+seen*.5f, -.02f, e), tone = hash1(i, j, 66); a *= mixf(1, tone > .62f ? 1.55f : tone > .25f ? .62f : 1.22f, in); sealed = smooth(.035f+seen*.5f, .012f, fabsf(e))*kept(.3f, seen); } }
  { const float i = floorf(v/17.f); if (hash1((int)i, 3, 67) > .45f) { const float c = (i+.2f+.6f*hash1((int)i, 3, 68))*17.f+.10f*noise(V3(u*.7f, i, 0)), half = .22f+.30f*hash1((int)i, 3, 69), e = fabsf(v-c)-half; a *= mixf(1, hash1((int)i, 3, 70) > .5f ? 1.42f : .68f, smooth(.015f+seen*.5f, -.015f, e)); sealed = max(sealed, smooth(.03f+seen*.5f, .01f, fabsf(e))*kept(.3f, seen)); } }      // a trench across for a pipe
  a *= 1-.55f*sealed;
  { const float wob = smooth(-.35f, .15f, noise(p*.06f+V3(13))); const float c = cracks(p+V3(noise(p*5.f), 0, noise(p*5.f+V3(5)))*.06f, .17f, 11); a *= 1-.55f*wob*smooth(.016f+seen*.45f, .005f, c)*kept(.28f, seen); }      // cracks run full of tar
  if (const float k = kept(.09f, seen)) { const float where = smooth(.22f, .45f, noise(p*.23f+V3(29))+.20f*r.track); if (where > 0) a *= 1-.36f*k*where*smooth(-.3f, .2f, noise(p*2.7f))*smooth(.007f+seen*.2f, .001f, cracks(p+V3(noise(p*11.f), 0, noise(p*11.f+V3(5)))*.045f, 3.1f, 12)); }      // nets of fine ones
  const bool crossing = [&]{ const float q = d+.11f*x; for (float k : { -513.f, -433.f, -353.f, -272.6f, -192.9f, -113.2f, -33.7f, 50.5f, 137.5f }) if ((q > k-8 && q < k) || (q > k+10 && q < k+17)) return true; return false; }();
  const float run = .5f+.5f*smooth(-.3f, .3f, noise(V3(u*.4f, v*.05f, 9)));
  if (m == ASPHALT) {
    a *= 1-.36f*r.track*run; a *= 1+.42f*(1-r.track)*(1-r.oil)*(.6f+.4f*smooth(-.2f, .3f, mid));
    a *= 1-.46f*r.oil*smooth(-.10f, .35f, fbm(V3(u*1.9f, v*.23f, 2), 3)+(crossing ? .12f : 0));      // what drips from engines
    if (const float k = kept(.45f, seen)) { u32 id; float c; cells(p*1.1f+V3(3), 35, &id, &c); c = c/1.1f+.12f*noise(p*5.f); if ((id&15) < 3 && r.oil > .3f) a *= 1-.45f*k*smooth(.26f, .08f, c); }
    if (crossing) a *= 1+.24f*smooth(-.25f, .35f, noise(V3(u*.8f, v*.35f, 4)));      // polished by all who cross
    if (r.wide < 100) { const float n = max(1.f, roundf(r.wide/3.4f)), w = r.wide/n, g = fabsf(fract(u/w-.11f+.5f)-.5f)*w; a *= 1+.55f*smooth(.085f+seen*.4f, .055f, g)*smooth(.05f, .30f, noise(V3(v*.07f, floorf(u/w-.11f+.5f), 21)))*smooth(-.45f, .1f, noise(p*3.3f))*kept(.3f, seen); }      // a line that was burnt off, still there
    { const float g = fabsf(fract(d/.9f+.2f*noise(V3(x*.3f, 0, 0)))-.5f); if (crossing) a *= 1+.14f*smooth(.30f, .20f, g)*smooth(.0f, .4f, noise(V3(x*.25f, d*.06f, 44)))*kept(.4f, seen); }
    a *= 1-.42f*smooth(.55f, .05f, r.edge+.15f*mid);      // the dirt in the gutter
    a *= 1-.6f*smooth(.035f+seen*.4f, .012f, fabsf(r.edge-.06f))*kept(.2f, seen);      // the seam of tar beside the kerb
    if (r.edge < .7f) if (const float k = kept(.09f, seen*.7f)) { u32 id; float c; cells(V3(x*6.f, 0, d*6.f), 79, &id, &c); if ((id&31) < 4) a = mixf(a, (id&64) ? 4.5f : (id&32) ? 2.6f : .3f, k*smooth(.34f, .18f, c)); }      // paper, grit, crown caps
    a *= 1.10f*(1+.42f*grit);
    float tone; if (const float in = iron(p, r, seen, &tone)) { a = mixf(a, 1.25f*tone, in); s.hue = mix(s.hue, V3(1.07f,.98f,.90f), in*.8f); }
    a *= 1-.22f*footDirt(p); a *= 1-.34f*damp;
    const float warm = .05f*smooth(-.1f, .4f, big)+.10f*smooth(.6f, .05f, r.edge); s.hue = s.hue*V3(1+warm, 1, 1-warm*1.3f); s.a = clampf(s.a*a, .012f, .30f); return; }
  // road paint: worn through by the wheels, broken at its edges, dirty
  float wear = fbm(p*2.3f+V3(5), 4)+.55f*fbm(p*.5f+V3(19), 3)+.34f*r.track*run+(crossing ? .04f : 0); const float gone = smooth(.04f, .30f, wear+.20f*noise(p*13.f)*kept(.12f, seen));
  float pa = .76f*(1+.22f*mid+.25f*big)*(1-.35f*r.oil*smooth(-.1f, .3f, fbm(V3(u*1.9f, v*.23f, 2), 3)));
  pa *= 1-.40f*smooth(.012f+seen*.3f, .003f, cracks(p, 1.6f, 12))*kept(.09f, seen); pa *= 1-.45f*sealed; pa *= 1+.20f*grit;
  float tar = .066f*a; const float own = s.a; s.a = clampf(mixf(own*pa, tar, gone*.93f)*(1-.25f*damp), .02f, .55f); s.hue = mix(s.hue, V3(1,1,1), min(1.f, gone+.18f));
}
