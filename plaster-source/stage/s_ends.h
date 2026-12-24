// s_ends.h : the two outer ends of the stage. Read off a photograph taken further back, straightened to the same metres.
#pragma once
#include "s_wings.h"
// A solid between four points of a front and the same four further back.
inline void prism(V3 a, V3 b, V3 c, V3 d, V3 back) { V3 v[8] = { a, b, c, d, a+back, b+back, c+back, d+back }; hexa(v); }
// A tower sunk to one side: a face of brick between pale corner posts, open at its top. `bar`: where its upper beam lies.
inline void sunken(float x0, float y0, float x1, float y1, float r, float z, float bar, bool corbels) {
  part(); stones_[obj] = .58f; float dx = x1-x0, dy = y1-y0, l = hypotf(dx, dy), b = l*bar; With q(layer(z).in(move(V3(x0, y0, 0))).in(turnZ(atan2f(-dx, dy))));
  { With m((uint8_t)STONE); wall(-r+.08f, r-.08f, level(-.9f), level(b), {}, r-.1f, r-.4f, straight, .2f); wall(-r+.08f, r-.08f, level(-.9f), level(b), {}, -r+.4f, -r+.1f, straight, .2f); box(V3(-r+.06f,-.9f,-r+.1f), V3(-r+.3f,b,r-.12f)); box(V3(r-.3f,-.9f,-r+.1f), V3(r-.06f,b,r-.12f)); }
  With m((uint8_t)TRIM); for (float sx : { -1.f, 1.f }) for (float sz : { -1.f, 1.f }) stone(V3(sx*r-.12f, -.9f, sz*r-.12f), V3(sx*r+.12f, l+dice.in(-.12f, .06f), sz*r+.12f), .012f, .03f);
  for (float sz : { -1.f, 1.f }) box(V3(-r, b, sz*r-.1f), V3(r, b+.15f, sz*r+.1f)); for (float sx : { -1.f, 1.f }) box(V3(sx*r-.1f, b, -r), V3(sx*r+.1f, b+.15f, r));
  if (corbels) { With d((uint8_t)DARK); With c(move(V3(0, l*.30f, r-.085f))); wall(-.11f, .11f, level(0), [](float x, int) { return .42f+.11f*sqrtf(max(0.f, 1-x*x/.0121f)); }, {}, 0, -.01f, straight, .03f); }
  if (corbels) for (int i = 0; i < 8; i++) { float x = -r+.2f+(2*r-.4f)*(i+.5f)/8; box(V3(x-.055f, b-.22f, r-.08f), V3(x+.055f, b, r+.08f)); } else box(V3(-r,-.05f,r-.08f), V3(r,.1f,r+.1f));
}
// A slab of rock that sticks out of the ground, given by its outline; its upper edge is a lit facet.
inline void shard(Line rim, float z, float thick, float soft, float lean = 0) {
  part(); With q(layer(z)); rim = curve(rim, true, 4); Box2 b = boxOf(rim, .3f); With m((uint8_t)ROCK); float sd = dice.in(0, 40);
  net([&](V3 p) { float r = toRim(rim, p.x, p.y), in = clampf(-r/soft, 0, 1); V3 w(p.x*.9f+sd, p.y*.9f, p.z*.9f); u32 id = 0; float edge = cells(V3((p.x+p.y*.6f)*.75f+sd, (p.y-p.x*.9f)*1.35f, 0)/1.5f, 91, &id), lift = (hashu(id^9u)>>8)/16777216.f;
    float zz = thick*(in*.9f+.1f*sqrtf(in))+lean*(p.y-b.y0)-.16f*(1-smooth(0, .09f, edge))*in+.20f*(lift-.5f)*in; return max(max(r+.05f*noise(w*2.2f), p.z-zz), -p.z-1.1f)*.55f+.075f*fbm(w*1.3f, 3)+.035f*ridged(w*2.6f, 2); }, V3(b.x0, b.y0, -1.4f), V3(b.x1, b.y1, thick+fabsf(lean)*6+.5f), .085f);
}
inline void plank(P2 a, P2 b, float z, float r) { With q(layer(z)); With m((uint8_t)FLESH); tube({ V3(a.first,a.second,0), V3((a.first+b.first)*.5f,(a.second+b.second)*.5f+.03f,.05f), V3(b.first,b.second,0) }, { r*.8f, r, r*.5f }, 6, .6f); }
void endLeft() {
  // the wall that comes down in steps, with its blind arch
  { part(); stones_[obj] = .6f; With q(layer(-8.8f)); Opening o = { -66.14f, -63.66f, -.6f, 10.46f, 1.24f }; vector<P2> p = { {-67.4f,-.6f}, {o.x0,-.6f}, {o.x0,o.ys} }; for (int i = 1; i < 18; i++) { float x = -64.9f-cosf(PI*i/18)*1.24f; p.push_back({ x, o.top(x) }); } p = with(p, { {o.x1,o.ys}, {o.x1,-.6f}, {-63.1f,-.6f}, {-63.1f,11.85f}, {-62.3f,11.85f} });
    p = with(p, zigzag({ -62.3f, 12.0f }, { -63.6f, 12.75f }, .15f)); p = with(p, zigzag({ -63.6f, 12.75f }, { -67.4f, 15.75f }, .17f)); { With m((uint8_t)STONE); cutout(p, 0, -1.3f); } With m((uint8_t)PLASTER); box(V3(-66.4f,-.6f,-.7f), V3(-63.4f,11.9f,-.32f)); box(V3(-63.62f,-.6f,-.5f), V3(-63.06f,11.7f,.07f));
    With t((uint8_t)TRIM); vector<V3> c; for (int i = 0; i <= 18; i++) { float x = -64.9f-cosf(PI*i/18)*1.24f; c.push_back(V3(x, o.top(x), .02f)); } c.insert(c.begin(), V3(o.x0, 4, .02f)); c.push_back(V3(o.x1, 4, .02f)); tube(c, vector<float>(c.size(), .055f), 6); }
  // flat rocks against its foot, and the pointed slabs behind the tower
  { part(); crag({ { -61.7f, 11.6f, -8.2f, V3(1.75f,.42f,1.0f) }, { -62.0f, 10.6f, -8.4f, V3(1.5f,1.0f,1.0f) }, { -61.6f, 8.0f, -8.2f, V3(2.1f,2.2f,1.2f) }, { -61.8f, 4.0f, -8.0f, V3(2.3f,3.2f,1.3f) }, { -63.6f, 1.5f, -7.4f, V3(2.6f,1.3f,1.3f) } }, .13f, 1.f); }
  shard({ {-62.05f,11.6f},{-61.93f,12.08f},{-61.52f,12.72f},{-61.02f,13.26f},{-60.56f,13.9f},{-60.06f,14.63f},{-59.56f,15.08f},{-59.06f,15.26f},{-58.75f,15.22f},{-58.7f,14.76f},{-58.93f,14.26f},{-59.06f,13.76f},{-59.2f,13.2f},{-59.0f,12.3f},{-59.2f,11.f},{-61.6f,10.8f} }, -8.6f, 1.0f, .9f);
  shard({ {-59.3f,11.4f},{-59.2f,12.63f},{-58.65f,13.4f},{-58.38f,14.0f},{-58.25f,14.45f},{-57.65f,14.76f},{-57.1f,15.17f},{-56.5f,15.63f},{-55.93f,15.93f},{-55.56f,15.96f},{-55.5f,15.67f},{-55.75f,15.04f},{-55.93f,14.5f},{-56.1f,13.95f},{-56.65f,13.4f},{-56.8f,12.6f},{-56.9f,11.2f} }, -8.0f, 1.0f, .8f);
  shard({ {-59.15f,14.05f},{-58.55f,14.52f},{-58.1f,14.78f},{-58.2f,14.5f},{-58.6f,14.1f},{-58.9f,13.8f} }, -8.9f, .3f, .3f);
  shard({ {-57.99f,11.6f},{-57.9f,12.3f},{-57.5f,13.05f},{-57.0f,13.6f},{-56.66f,13.85f},{-56.85f,13.45f},{-57.2f,12.95f},{-57.45f,12.4f},{-57.5f,11.6f} }, -6.9f, .4f, .3f);
  shard({ {-57.4f,10.6f},{-57.3f,12.3f},{-56.95f,13.1f},{-56.4f,13.45f},{-55.62f,13.55f},{-55.8f,13.1f},{-56.25f,12.75f},{-56.5f,12.2f},{-56.55f,11.4f},{-56.6f,10.6f} }, -7.1f, .7f, .5f);
  shard({ {-55.8f,13.9f},{-55.75f,14.5f},{-55.55f,15.05f},{-55.2f,14.7f},{-55.15f,14.1f},{-55.4f,13.7f} }, -8.2f, .5f, .4f);
  { part(); plank({-60.93f,12.1f}, {-60.72f,12.46f}, -6.9f, .07f); plank({-60.74f,12.44f}, {-59.8f,12.78f}, -6.9f, .08f); plank({-59.86f,11.44f}, {-58.8f,11.74f}, -6.6f, .09f); plank({-59.2f,12.38f}, {-57.9f,12.78f}, -6.7f, .08f); }
  { part(); tone[obj] = .62f; crag({ { -55.9f, 12.7f, -9.6f, V3(1.4f,1.5f,.7f) }, { -58.0f, 12.2f, -9.4f, V3(2.2f,1.3f,.7f) } }, .13f, .3f); }
  { part(); With q(layer(-5.7f)); mound({ {-57.0f,7.9f},{-56.55f,8.7f},{-55.75f,9.8f},{-55.15f,10.9f},{-54.75f,11.6f},{-54.2f,11.2f},{-54.5f,9.6f},{-54.6f,7.9f} }, 1.1f, .9f, SAND, .05f, .10f); }
  // the domed tower before them
  { part(); const float T = .09f; At t(-60.24f, -4.4f); { With m((uint8_t)PLASTER); lathe({ {2.16f,-.6f}, {2.14f,8.6f}, {2.26f,8.72f}, {2.26f,8.85f}, {2.2f,8.95f}, {2.2f,9.32f}, {2.3f,9.42f}, {2.3f,9.55f}, {1.9f,9.6f}, {.01f,9.6f} }, 48); } arcade(2.2f, 6.6f, 8, T, .9f, .06f); { With m((uint8_t)PLASTER); for (int i = 0; i < 8; i++) { float e = T+2*PI*i/8; With p(move(V3(sinf(e)*2.24f, 0, cosf(e)*2.24f))); lathe({ {.12f,5.f}, {.12f,9.5f}, {.15f,9.56f}, {.15f,9.66f}, {.09f,9.74f}, {.1f,9.86f}, {.01f,9.98f} }, 10); } }
    arcade(2.24f, 9.56f, 8, T, .36f, .075f); { With d((uint8_t)DARK); for (int i = 0; i < 8; i++) { float e = T+2*PI*(i+.5f)/8; V3 c(sinf(e)*2.17f, 7.4f, cosf(e)*2.17f), s(cosf(e)*.1f, 0, -sinf(e)*.1f), u(0, .42f, 0); quad(c-s-u, c+s-u, c+s+u, c-s+u); } }
    melon({ 1.86f, 9.62f, 1.36f, 8, .10f, .62f, T }); { With m((uint8_t)FLESH); lathe({ {.80f,10.86f}, {.76f,10.98f}, {.46f,11.16f}, {.27f,11.38f}, {.17f,11.62f}, {.2f,11.66f}, {.01f,11.7f} }, 24); } finial(11.68f, 12.2f); }
  // stairs up to the head, seen from their foot, sand beside them, the sunken towers
  { part(); int n = 16; tone[obj] = .88f; With m((uint8_t)FLESH); for (int i = 0; i < n; i++) { float f = (i+.5f)/n, y = 12.0f-3.9f*i/n, z = -6.9f+2.5f*f; With q(layer(z)); stone(V3(mixf(-56.3f,-58.4f,f), y-.27f, -1.6f), V3(mixf(-55.0f,-56.3f,powf(f,1.2f)), y, 0), .012f, .035f); } }
  sunken(-58.13f, 10.55f, -57.82f, 12.45f, .74f, -5.6f, .80f, false); sunken(-53.88f, 9.25f, -53.25f, 12.33f, .87f, -4.9f, .69f, true);
  { part(); crag({ { -54.4f, 8.62f, -3.9f, V3(1.35f,.42f,.6f) }, { -52.9f, 8.75f, -3.8f, V3(.6f,.55f,.5f) } }, .09f, .5f, .9f, ROCK, .55f); }
}
// A small open temple on four corners with a blue dome. `half`: half its side, `turn`: how far it is turned (seen from
// the middle of the field the far end already shows its left side).
struct Kiosk { float X, z, turn, half, y0, y1, open, arch, domeR, domeY, domeTop, top; };
inline void kiosk(Kiosk k) {
  part(); bare_[obj] = 0; At t(k.X, k.z, k.turn); float s = k.half; Opening o = { -k.open, k.open, k.y0-.02f, k.arch-k.open*.95f, k.open*.95f };
  for (int f = 0; f < 4; f++) { With q(turnY(f*PI/2)); { With m((uint8_t)PLASTER); wall(-s, s, level(k.y0-.5f), level(k.y1), { o }, s, s-.26f, straight, .4f); }
    With m((uint8_t)TRIM); for (float e : { -1.f, 1.f }) { float a = e*(s-.15f); box(V3(a-.12f, k.y0-.5f, s-.05f), V3(a+.12f, k.y1-.05f, s+.07f)); box(V3(a-.16f, o.ys-.05f, s-.05f), V3(a+.16f, o.ys+.09f, s+.11f)); box(V3(a-.16f, k.y0, s-.05f), V3(a+.16f, k.y0+.16f, s+.11f)); }
    ring(o, .10f, s+.045f, s-.04f, 99, true, true, .5f); float w = s+.10f; wall(-w, w, level(k.y1-.06f), [w,&k](float x, int) { float c = cosf(x/w*PI/2); return k.y1+.13f+.24f*c*c-.07f*powf(fabsf(x/w), 8.f); }, {}, w, s-.3f, straight, .12f); vector<V3> l; for (int i = 0; i <= 18; i++) { float x = -w+2*w*i/18, c = cosf(x/w*PI/2); l.push_back(V3(x, k.y1+.13f+.24f*c*c, w+.02f)); } tube(l, vector<float>(19, .055f), 6);
    { With c(move(V3(w-.05f, k.y1+.08f, w-.05f))); lathe({ {.12f,0}, {.15f,.1f}, {.08f,.22f}, {.10f,.30f}, {.05f,.42f}, {.01f,.52f} }, 8); } }
  { With m((uint8_t)PLASTER); box(V3(-s,k.y1-.1f,-s), V3(s,k.y1+.12f,s)); box(V3(-s,k.y0-.6f,-s), V3(s,k.y0,s)); lathe({ {k.domeR*.97f,k.y1}, {k.domeR*.97f,k.domeY+.02f} }, 32); }
  melon({ k.domeR, k.domeY, k.domeTop-k.domeY, 8, .05f, .72f, PI/8-k.turn }); { With m((uint8_t)FLESH); lathe({ {.30f,k.domeTop-.06f}, {.30f,k.domeTop+.06f}, {.21f,k.domeTop+.12f}, {.19f,k.domeTop+.30f}, {.24f,k.domeTop+.34f}, {.01f,k.domeTop+.36f} }, 16); } finial(k.domeTop+.34f, k.top);
}
// A parapet with carved panels from one place to the next; the places are of its upper edge.
inline void parapet(vector<V3> at, float h, float wide = .95f) {
  part(); bare_[obj] = 0; Free f_; for (size_t i = 0; i+1 < at.size(); i++) { V3 a = spotAt(at[i].x, at[i].y, at[i].z), b = spotAt(at[i+1].x, at[i+1].y, at[i+1].z), d = b-a, u(0, h, 0), n = unit(V3(-d.z, 0, d.x)); if (n.z < 0) n = n*-1.f; { With m((uint8_t)PLASTER); prism(a-u, b-u, b, a, n*-.26f); }
    With m((uint8_t)TRIM); V3 o = n*.07f, r(0,.13f,0), s(0,.02f,0); prism(a-r+o, b-r+o, b+s+o, a+s+o, n*-.40f); prism(a-u-r+o, b-u-r+o, b-u+s+o, a-u+s+o, n*-.40f); int c = max(1, (int)roundf(len(d)/wide)); for (int k = 0; k <= c; k++) { V3 p = a+d*((float)k/c), e = unit(d)*.08f; prism(p-u-e+o, p-u+e+o, p+e+o, p-e+o, n*-.3f); }
    for (int k = 0; k < c; k++) { V3 p = a+d*((k+.5f)/c)-u*.52f, e = d*(.5f/c), v(0,h*.27f,0), w = e*.62f; V3 g = n*.015f; if ((k+i)&1) { vector<V3> l; for (int j = 0; j <= 20; j++) l.push_back(p+w*cosf(2*PI*j/20)+v*sinf(2*PI*j/20)+g); tube(l, vector<float>(21, .035f), 5); } else { tube({ p-w-v+g, p+w+v+g }, { .035f, .035f }, 5); tube({ p-w+v+g, p+w-v+g }, { .035f, .035f }, 5); } } }
}
void endRight() {
  // the stair that comes round behind the hand
  { part(); const float T[][3] = { {13.95f,59.2f,60.1f},{13.5f,59.4f,60.9f},{13.f,59.9f,61.8f},{12.5f,60.2f,62.4f},{12.f,60.6f,62.9f},{11.5f,61.0f,63.05f},{11.f,61.0f,63.05f},{10.5f,60.6f,62.9f},{10.f,60.2f,62.4f},{9.5f,59.7f,61.75f},{9.f,59.f,61.15f},{8.5f,58.1f,60.7f},{8.f,57.9f,60.2f},{7.5f,57.4f,59.5f},{6.95f,57.0f,59.0f} }; const int N = 15; tone[obj] = .84f; bare_[obj] = 0; With m((uint8_t)FLESH);
    for (float y = 13.95f; y > 7.f; y -= .205f) { int i = 0; while (i+2 < N && T[i+1][0] > y) i++; float f = clampf((T[i][0]-y)/(T[i][0]-T[i+1][0]), 0, 1), l = mixf(T[i][1], T[i+1][1], f), r = mixf(T[i][2], T[i+1][2], f), z = mixf(-10.2f, -6.6f, (13.95f-y)/7); With q(layer(z)); stone(V3(l, y-.23f, -1.9f), V3(r+dice.in(-.04f, .04f), y, 0), .012f, .035f); }
    { With q(layer(-10.4f)); With p((uint8_t)PLASTER); cutout({ {59.1f,-.6f},{62.95f,-.6f},{62.95f,11.0f},{62.5f,12.1f},{61.7f,12.9f},{60.8f,13.4f},{60.0f,13.7f},{59.1f,13.7f} }, 0, -1.f); }
    for (int i = 0; i < 7; i++) { float y = 6.9f-.2f*i, z = -5.4f+.32f*i; With q(layer(z)); stone(V3(57.05f, y-.22f, -2.4f), V3(58.85f+.02f*i, y, 0), .008f, .03f); } { With q(layer(-3.3f)); With p((uint8_t)PLASTER); box(V3(57.15f,-.6f,-3.f), V3(58.95f,5.45f,-.1f)); With t((uint8_t)TRIM); box(V3(57.05f,5.28f,-.2f), V3(59.05f,5.5f,.02f)); } }
  { part(); Free f_; for (auto& q : { V3(59.5f,12.95f,.34f), V3(60.0f,12.4f,.42f), V3(60.55f,11.85f,.46f), V3(61.1f,11.4f,.44f), V3(61.6f,11.05f,.36f), V3(61.55f,8.5f,.34f), V3(61.6f,7.95f,.30f), V3(60.45f,8.6f,.32f), V3(60.15f,7.95f,.34f), V3(60.5f,7.55f,.28f) }) leaves(spotAt(q.x, q.y, q.y > 10 ? -7.9f : -6.2f), V3(q.z*1.1f, q.z, q.z*.8f), (int)(230*q.z), .19f); }
  { part(); crag({ { 63.5f, 10.7f, -9.2f, V3(.80f,1.0f,.8f) }, { 63.3f, 9.4f, -9.0f, V3(1.0f,1.0f,.9f) }, { 63.4f, 7.6f, -9.0f, V3(1.2f,1.6f,.9f) } }, .11f, .25f, .6f); }
  // the round temple at the back
  { part(); bare_[obj] = 0; At t(65.27f, -9.6f, .28f); { With m((uint8_t)PLASTER); lathe({ {1.72f,-.6f}, {1.72f,7.9f}, {1.86f,7.98f}, {1.86f,8.12f}, {.01f,8.13f} }, 40); lathe({ {1.26f,10.18f}, {1.54f,10.18f}, {1.54f,10.42f}, {.01f,10.42f} }, 36); lathe({ {.5f,8.1f}, {.5f,10.2f} }, 20); } posts(1.42f, 8.12f, 10.22f, 6, .13f); arcade(1.55f, 10.08f, 6, 0, .30f, .085f); melon({ 1.62f, 10.42f, .78f, 6, .22f, .42f }); { With m((uint8_t)FLESH); lathe({ {.26f,11.16f}, {.24f,11.3f}, {.14f,11.36f}, {.12f,11.44f} }, 14); } finial(11.42f, 11.75f); }
  // the bridge that breaks off
  { part(); bare_[obj] = 0; With q(layer(-9.8f)); auto under = [](float x, int) { return x > 71.68f ? 9.26f : .95f+sqrtf(max(.1f, 84.6f-(75.1f-x)*(75.1f-x))); }; Opening o = { 67.3f, 68.42f, 8.1f, 9.58f, .56f }; { With m((uint8_t)PLASTER); wall(66.25f, 71.98f, under, level(11.12f), { o }, 0, -1.7f, straight, .3f, marksIn(66.3f, 71.95f, .14f)); }
    With t((uint8_t)TRIM); box(V3(66.2f,10.88f,-1.85f), V3(72.06f,11.15f,.16f)); box(V3(66.2f,10.48f,-1.75f), V3(72.02f,10.56f,.08f)); box(V3(71.66f,9.24f,-1.75f), V3(72.02f,10.9f,.10f)); box(V3(71.6f,9.18f,-1.8f), V3(72.08f,9.42f,.15f)); ring(o, .12f, .06f, -.05f, 99, true, true, .5f); vector<V3> c; for (float x = 66.4f; x < 71.7f; x += .2f) c.push_back(V3(x, under(x, 0)+.12f, .02f)); tube(c, vector<float>(c.size(), .13f), 6); With d((uint8_t)DARK); box(V3(70.4f,11.15f,-.8f), V3(71.2f,11.45f,-.4f)); }
  { part(); Free f_; for (auto& q : { V3(67.75f,8.9f,.5f), V3(68.2f,8.4f,.6f), V3(68.7f,8.6f,.5f), V3(67.8f,7.9f,.6f), V3(68.6f,7.7f,.6f), V3(69.1f,8.1f,.35f) }) leaves(spotAt(q.x, q.y, -8.6f), V3(q.z, q.z, q.z*.7f), (int)(300*q.z), .2f); }
  // the terrace with its two temples
  kiosk({ 62.98f, -6.2f, .04f, .90f, 7.0f, 9.12f, .50f, 8.89f, .95f, 9.49f, 10.05f, 11.03f }); kiosk({ 66.93f, -4.6f, .10f, .99f, 5.5f, 8.38f, .46f, 8.18f, 1.03f, 8.72f, 9.38f, 10.46f });
  parapet({ V3(60.45f,7.40f,-6.0f), V3(61.95f,7.28f,-5.4f), V3(62.75f,7.16f,-4.9f), V3(63.66f,6.95f,-4.3f), V3(64.55f,6.62f,-3.6f) }, .98f); parapet({ V3(64.6f,6.36f,-3.3f), V3(66.05f,6.28f,-3.1f) }, .82f, .75f); parapet({ V3(68.3f,6.48f,-3.4f), V3(69.68f,6.38f,-3.9f) }, .95f, .7f);
  { part(); bare_[obj] = 0; With m((uint8_t)PLASTER); { With q(layer(-7.0f)); cutout({ {64.25f,-.6f},{65.7f,-.6f},{65.7f,7.0f},{64.33f,7.5f},{64.25f,7.6f} }, 0, -1.2f); } { With q(layer(-6.3f)); lathe({ {.01f,0}, {.01f,.01f} }, 3); With c(move(V3(60.35f, 0, 0))); lathe({ {1.42f,-.6f}, {1.38f,5.9f}, {1.48f,6.02f}, {1.48f,6.2f}, {.01f,6.22f} }, 40, -PI*.6f, PI*.6f); } { With q(layer(-6.2f)); box(V3(59.45f,5.f,-1.4f), V3(60.02f,7.55f,0)); } }
  { part(); bare_[obj] = 0; Free f_; vector<V3> w = { V3(60.6f,6.35f,-6.2f), V3(61.95f,6.28f,-5.6f), V3(63.66f,5.95f,-4.5f), V3(64.7f,5.62f,-3.7f), V3(66.05f,5.45f,-3.3f), V3(68.3f,5.45f,-3.6f), V3(69.7f,5.4f,-4.1f) }; With m((uint8_t)PLASTER); for (size_t i = 0; i+1 < w.size(); i++) { V3 a = spotAt(w[i].x, w[i].y, w[i].z), b = spotAt(w[i+1].x, w[i+1].y, w[i+1].z), a0(a.x, -.3f, a.z), b0(b.x, -.3f, b.z); prism(a0, b0, b, a, V3(0, 0, -2.2f)); if (i > 0 && i < 4) { With t((uint8_t)TRIM); V3 u(0,.16f,0), o(0,0,.12f), s(0,-.45f,0); prism(a-u+o+s, b-u+o+s, b+o+s, a+o+s, V3(0,0,-.2f)); } } }
  { part(); With q(layer(-3.6f)); { With m((uint8_t)TRIM); vector<V3> c; for (int i = 0; i <= 20; i++) { float e = PI*i/20; c.push_back(V3(64.2f-cosf(e)*.86f, 3.55f+sinf(e)*.86f, .16f)); } c.insert(c.begin(), V3(63.34f,-.6f,.16f)); c.push_back(V3(65.06f,-.6f,.16f)); tube(c, vector<float>(c.size(), .13f), 7); } With d((uint8_t)DARK); wall(63.45f, 64.95f, level(-.6f), [](float x, int) { float t = (x-64.2f)/.75f; return 3.55f+.75f*sqrtf(max(0.f, 1-t*t)); }, {}, .12f, .0f, straight, .08f); }
  { part(); bare_[obj] = 0; With q(layer(-2.9f)); { With m((uint8_t)PLASTER); cutout({ {65.24f,-.6f},{66.5f,-.6f},{66.5f,5.68f},{65.24f,5.13f} }, .1f, -1.f); With t((uint8_t)TRIM); prism(V3(65.18f,5.05f,.16f), V3(66.55f,5.62f,.16f), V3(66.55f,5.76f,.16f), V3(65.18f,5.19f,.16f), V3(0,0,-1.2f)); } With s((uint8_t)FLESH); for (int i = 0; i < 22; i++) stone(V3(64.9f-.012f*i, 5.45f-.27f*(i+1), -1.2f), V3(65.26f, 5.45f-.27f*i, .02f+.03f*i), .006f, .03f); }
  { part(); Free f_; for (auto& q : { V3(62.88f,4.65f,.42f), V3(62.86f,5.15f,.34f), V3(62.86f,5.72f,.24f), V3(64.05f,4.95f,.32f), V3(64.05f,5.3f,.24f) }) leaves(spotAt(q.x, q.y, -3.3f), V3(q.z, q.z*.32f, q.z*.8f), (int)(420*q.z), .13f); With m((uint8_t)WOOD); for (auto& q : { V3(62.88f,4.4f,5.8f), V3(64.05f,4.6f,5.4f) }) { V3 a = spotAt(q.x, q.y, -3.3f), b = spotAt(q.x, q.z, -3.3f); tube({ a, b }, { .06f, .035f }, 6); a.y -= .32f; With p((uint8_t)PLASTER); With c(move(a)); lathe({ {.14f,0}, {.2f,.3f}, {.23f,.34f}, {.01f,.33f} }, 14); } }
  { part(); crag({ { 69.9f, 5.2f, -6.4f, V3(.95f,1.7f,1.1f) }, { 69.7f, 2.4f, -5.6f, V3(1.3f,2.4f,1.4f) }, { 68.9f, 6.3f, -7.0f, V3(.8f,.7f,.8f) } }, .13f, .5f); }
  { part(); crag({ { 60.3f, .9f, -3.6f, V3(1.6f,.8f,1.0f) }, { 67.6f, .8f, -1.9f, V3(1.7f,.8f,1.0f) }, { 71.0f, .9f, -5.f, V3(1.0f,.8f,1.0f) } }, .13f, .6f); }
}
