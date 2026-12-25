// m_things.h : car paint, cloth, rubber, chrome: their relief and their wear. Included by city.h; cars.cpp bakes the same wear into the
// corners of the cars that drive. Each size fades with `seen` (metres per point of the picture).
#pragma once
inline float keepOf(float size, float seen) { return 1-smooth(size*.35f, size*.9f, seen); }
// What the road throws up: thick up to the sills, ragged, gone above some 60 cm. 0 to 1.
inline float roadDirt(V3 p) { return smooth(.66f, .22f, p.y+.13f*noise(p*4.3f)+.06f*noise(p*13.f))*clampf(.72f+.45f*noise(p*1.7f+V3(5.f)), 0, 1); }
inline float thingRelief(int m, V3 p, u32 o, float seen) {
  switch (m) {
    case ENAMEL: return .0022f*noise(p*3.4f)*keepOf(.25f, seen)+.0006f*noise(p*11.f)*keepOf(.08f, seen);      // small dents
    case CHROME: return .0018f*noise(p*4.5f)*keepOf(.2f, seen);
    case RUBBER: return .0022f*noise(p*55.f)*keepOf(.02f, seen)+.003f*noise(p*9.f)*keepOf(.1f, seen);
    case CLOTH: return .022f*noise(V3(p.x*5.5f, p.y*2.f, p.z*5.5f))*keepOf(.18f, seen)+.007f*noise(p*14.f)*keepOf(.07f, seen)+.0009f*noise(p*380.f)*keepOf(.004f, seen);      // folds, creases, weave
  }
  return 0; }
inline void thingTone(Skin& s, int m, V3 p, V3 g, u32 o, float seen) {
  V3 c = s.hue*s.a; const V3 dust(.20f,.180f,.150f), mud(.105f,.088f,.068f); const float big = noise(p*.85f+V3(3.f)), mid = noise(p*3.1f+V3(11.f)), up = smooth(.45f, .92f, g.y), side = 1-smooth(.35f, .75f, fabsf(g.y));
  if (m == ENAMEL) {
    { const float hi = max(c.x, max(c.y, c.z)), lo = min(c.x, min(c.y, c.z)); if (lo < .16f*hi && c.x > 2.6f*c.y) c = mix(c, V3(lum(c)+.012f), .22f); }      // signal red and toy red have faded
    c = c*(1+.07f*big+.05f*mid*keepOf(.3f, seen));
    c = mix(c, dust, up*clampf(.17f+.20f*big+.14f*mid, 0, 1));      // dust where it can lie
    c = c*(1+.07f*noise(V3(p.x*17.f, p.y*1.3f, p.z*17.f))*side*keepOf(.09f, seen));      // what the rain left
    const float scratch = smooth(.42f, .62f, noise(V3(p.x*2.5f, p.y*46.f, p.z*2.5f)))*smooth(.15f, .4f, noise(p*2.2f+V3(31.f))); c = mix(c, V3(.30f,.30f,.29f), .45f*scratch*side*keepOf(.04f, seen));
    const float spot = smooth(.45f, .7f, noise(p*24.f))*smooth(1.0f, .25f, p.y); c = mix(c, mud, .6f*spot*keepOf(.05f, seen));
    c = mix(c, mud*(1+.25f*mid), .82f*roadDirt(p));
  } else if (m == CHROME) {
    c = c*(.86f+.20f*big+.12f*mid*keepOf(.2f, seen)); c = mix(c, dust, .25f*up); c = mix(c, mud, .7f*roadDirt(p));
  } else if (m == RUBBER) {
    c = mix(c, V3(.072f,.062f,.050f), clampf(.34f+.30f*big+.30f*mid*keepOf(.2f, seen), 0, .8f)); c = c*(1+.20f*noise(p*19.f)*keepOf(.06f, seen)); c = V3(max(c.x,.024f), max(c.y,.023f), max(c.z,.022f));
  } else if (m == CLOTH) {
    const float grey = lum(c); c = mix(c, V3(grey), .24f); c = V3(min(c.x,.55f), max(c.y,.040f+.1f*grey), max(c.z,.036f+.1f*grey));      // dyes that have stood in the sun
    c = mix(c, V3(.62f,.57f,.50f)*(grey*1.6f+.06f), up*clampf(.30f+.35f*big+.15f*mid, 0, .75f));      // faded on top
    const float w = noise(p*2.3f+V3(7.f))+.35f*noise(p*6.f); c = c*(1-.22f*(1-smooth(.02f, .09f, fabsf(w-.28f)))*keepOf(.12f, seen)-.09f*smooth(.28f, .5f, w));      // water marks with their edges
    c = c*(1+.13f*noise(V3(p.x*5.5f, p.y*2.f, p.z*5.5f))*keepOf(.18f, seen));      // the folds
    c = c*(1+.14f*noise(p*260.f)*keepOf(.006f, seen)); c = mix(c, dust, .12f*smooth(.1f, .6f, noise(p*1.6f+V3(19.f))));
    if (g.y < -.2f) c = c*.82f;
  }
  s.a = max(lum(c), 1e-4f); s.hue = c/s.a; }
