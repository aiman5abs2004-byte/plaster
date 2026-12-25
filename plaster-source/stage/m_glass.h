// m_glass.h : the panes, and what stands behind them: rooms, blinds, shops. Included by city.h.
#pragma once
inline float paneSeen(V3 p) { return max(.002f, fabsf(dot(p-cam.at, cam.f))/max(cam.k, 1.f)); }      // how wide a point of the picture is there
inline V3 waved(V3 n, V3 p, u32 ob) {      // float glass: every pane a hair out of line and slightly bowed, old glass high up more so
  const float k = .22f+.78f*min(1.f, max(0.f, (p.y-7)/5)), old = .7f+.9f*sq(hash1(ob, 4)), fine = smooth(.20f, .05f, paneSeen(p));
  return unit(n+V3(noise(p*.9f+V3(ob*.71f)), noise(p*.9f+V3(ob*.37f+7)), noise(p*.9f+V3(ob*.53f+13)))*(.0052f*k*old)+V3(noise(p*2.3f+V3(ob*.29f)), noise(p*V3(2.3f,1.1f,2.3f)+V3(ob*.17f+5)), noise(p*2.3f+V3(ob*.41f+11)))*(.0026f*k*old*fine)+V3(hash1(ob, 1)-.5f, hash1(ob, 2)-.5f, hash1(ob, 3)-.5f)*(.012f+.010f*k)); }
inline float glassShine(float c) { return min(.94f, .115f+.885f*powf(1-c, 4.6f)); }
// Muted things: cloth, leather, card. Nothing pure.
inline V3 goods(float n, float m) { const V3 all[] = { {.62f,.59f,.54f}, {.36f,.14f,.11f}, {.50f,.35f,.16f}, {.12f,.17f,.27f}, {.20f,.29f,.23f}, {.09f,.09f,.10f}, {.46f,.30f,.29f}, {.38f,.27f,.17f} }; return all[(int)(n*8)&7]*(.55f+.45f*m); }
inline V3 whiteOf(float h) { return h < .5f ? mix(V3(1.f,.83f,.65f), V3(1.f,.93f,.83f), h*2) : mix(V3(1.f,.93f,.83f), V3(.93f,.97f,1.02f), h*2-1); }      // 2700 to 5000 K
#include "m_shop.h"
#include "m_office.h"
inline V3 inside(V3 p, V3 d, V3 g, u32 o) {
  const Room& r = room[o]; V3 ax = unit(cross(V3(0,1,0), g)); float s = dot(p, ax), y = p.y-r.floor, ds = dot(d, ax), dn = max(.05f, -dot(d, g)); const float seen = paneSeen(p);
  if (r.high < 1.5f) return V3(.90f,.95f,1.f)*(max(r.lit, .06f)*(.20f+.22f*smooth(.9f, 1.9f, p.y)+.10f*noise(p*3.4f+V3(o*.3f))));      // the inside of a car or bus
  if (r.floor < 1.3f && r.high > 2.8f && r.lit > .2f) return shop(s, y, ds, d.y, dn, r, o, seen);
  V3 c = officeLook(s, y, ds, d.y, dn, r, o, seen);
  // dust, and rain that has dried in streaks; the glass itself a little green
  const float rain = max(0.f, noise(V3(s*9.f, p.y*.8f, o*.53f)))*smooth(.10f, .025f, seen), dust = max(0.f, .35f+noise(V3(s*1.7f, p.y*2.3f, o*.71f)))*smooth(1.9f, .7f, y);
  return c*V3(.94f,1.f,.97f)*(1-.16f*rain-.10f*dust)+V3(.0035f,.0037f,.0037f)*(dust+rain); }
