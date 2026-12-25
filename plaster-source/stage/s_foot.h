// s_foot.h : flights of steps as they are seen from the crowd, and what lies along the foot of the stage: rocks, rippled
// sand, black boxes, the lamps on their bars. Every place is read off the photographs.
#pragma once
#include "s_ends.h"
// The outline of an arch as a moulding, from `base` up over the arch and down again.
inline void moulding(Opening o, float grow, float base, float z, float r, uint8_t m_ = TRIM, float flat = 1) {
  With m(m_); vector<V3> c; float cx = (o.x0+o.x1)*.5f, h = (o.x1-o.x0)*.5f+grow, v = (o.rise < 0 ? (o.x1-o.x0)*.5f : o.rise)+grow; c.push_back(V3(cx-h, base, z)); for (int i = 0; i <= 24; i++) { float a = PI*i/24; c.push_back(V3(cx-cosf(a)*h, o.ys+sinf(a)*v, z)); } c.push_back(V3(cx+h, base, z)); tube(c, vector<float>(c.size(), r), 8, flat);
}
// Blocks laid in courses, for some heights where the wall begins and where it ends.
inline void courses(vector<V3> at, float z, float deep, float h0, float h1, float w0, float w1, float rough = .03f, uint8_t m_ = FLESH) {
  With q(layer(z)); With m(m_); auto end = [&](float y, int k) { size_t i = 0; while (i+2 < at.size() && y > at[i+1].x) i++; return mixf(at[i][k], at[i+1][k], clampf((y-at[i].x)/(at[i+1].x-at[i].x), 0, 1)); }; float y = at.front().x;
  while (y < at.back().x-.02f) { float h = min(dice.in(h0, h1), at.back().x-y), l = end(y+h, 1), r = min(end(y, 2), end(y+h, 2)), x = l; while (x < r-.04f) { float e = min(x+dice.in(w0, w1), r); if (r-e < w0*.45f) e = r; stone(V3(x, y, -deep), V3(e-.012f, y+h-.012f, dice.in(-rough, rough)), .010f, .02f); x = e; } y += h; }
}
void stepsLeft() {
  // up to the face with the butterflies: the flight, the wall beside it, the slab it begins on, its pillar, the coral wall
  { extra(); bare_[obj] = 0; flight({ V3(16.0f,-39.5f,-38.0f), V3(16.3f,-39.0f,-37.9f), V3(16.8f,-38.5f,-37.3f), V3(17.3f,-37.95f,-36.3f), V3(17.9f,-37.45f,-35.95f), V3(18.4f,-36.95f,-35.8f), V3(18.9f,-36.5f,-35.6f), V3(19.35f,-36.1f,-35.35f), V3(19.75f,-35.8f,-35.2f) }, -5.3f, -8.3f, .17f, 1.5f); }
  { extra(); bare_[obj] = .3f; With q(layer(-5.6f)); With m((uint8_t)PLASTER); cutout({ {-38.7f,15.4f},{-35.0f,15.4f},{-35.3f,17.2f},{-35.95f,17.7f},{-36.35f,17.2f},{-37.25f,16.85f},{-37.95f,16.2f},{-38.7f,16.0f} }, 0, -2.0f); }
  { extra(); bare_[obj] = 0; With q(layer(-4.9f)); With m((uint8_t)FLESH); cutout({ {-39.62f,16.03f},{-39.62f,15.45f},{-39.15f,15.32f},{-38.78f,15.1f},{-38.5f,14.7f},{-38.36f,14.2f},{-38.3f,13.1f},{-37.6f,13.1f},{-37.6f,16.03f} }, 0, -1.7f); }
  { extra(); bare_[obj] = 0; tone[obj] = .94f; With q(layer(-5.7f)); { With m((uint8_t)PLASTER); stone(V3(-39.12f,12.9f,-.55f), V3(-38.52f,15.2f,0), .006f, .04f); } With t((uint8_t)TRIM); stone(V3(-39.2f,15.1f,-.62f), V3(-38.45f,15.32f,.08f), .006f, .04f); }
  { extra(); bare_[obj] = 0; tone[obj] = .84f; With q(layer(-6.5f)); With m((uint8_t)PLASTER); cutout({ {-41.2f,12.7f},{-38.2f,12.7f},{-38.2f,15.4f},{-39.4f,15.05f},{-39.75f,14.8f},{-40.0f,14.45f},{-40.35f,13.9f},{-40.75f,13.35f} }, 0, -.6f); }
  // the flight below it, the ledge, the broad steps down to the rock
  { extra(); bare_[obj] = 0; flight({ V3(13.2f,-42.65f,-40.85f), V3(13.5f,-42.25f,-40.65f), V3(13.9f,-41.8f,-40.3f), V3(14.3f,-41.35f,-39.95f), V3(14.7f,-40.6f,-39.6f), V3(15.0f,-39.9f,-39.2f), V3(15.16f,-39.5f,-39.05f) }, -5.0f, -6.5f, .19f, 1.2f); }
  { extra(); bare_[obj] = 0; With q(layer(-4.3f)); With m((uint8_t)FLESH); stone(V3(-42.75f,12.93f,-1.6f), V3(-38.2f,13.2f,0), .004f, .03f); }
  { extra(); bare_[obj] = 0; flight({ V3(11.0f,-41.95f,-40.8f), V3(11.5f,-42.2f,-41.05f), V3(12.0f,-42.4f,-41.3f), V3(12.5f,-42.5f,-41.35f), V3(12.95f,-42.6f,-41.25f) }, -3.0f, -4.3f, .19f, 1.2f); }
  { extra(); crag({ { -40.3f, 11.95f, -4.3f, V3(1.0f,.98f,1.0f) }, { -38.9f, 12.0f, -4.4f, V3(.98f,1.02f,1.0f) }, { -37.4f, 11.95f, -4.6f, V3(1.15f,1.0f,1.0f) }, { -35.9f, 11.7f, -4.9f, V3(1.1f,.9f,.9f) } }, .085f, .28f, .95f, ROCK, .95f); }
  for (auto& b : { Lump{ -37.4f,14.4f,-6.3f,V3(1.02f,1.6f,.9f) }, Lump{ -35.45f,15.45f,-6.9f,V3(.98f,.9f,.7f) } }) { extra(); crag({ b }, .09f, .25f, .8f, ROCK, 1.1f); }
  { extra(); crag({ { -41.2f, 10.55f, -3.3f, V3(2.3f,.52f,1.1f) }, { -38.6f, 10.75f, -3.5f, V3(1.9f,.72f,1.1f) } }, .11f, 1.3f, .5f); }
  // the old trunk between the two arches, its roots, the fallen log
  { extra(); Free f_; With m((uint8_t)WOOD); V3 a = spotAt(-42.45f, 13.5f, -8.2f), b = spotAt(-42.6f, 16.9f, -9.0f); net([=](V3 p) { float t = clampf((p.y-a.y)/(b.y-a.y), 0, 1), dx = p.x-mixf(a.x, b.x, t), dz = (p.z-mixf(a.z, b.z, t))*1.25f, e = atan2f(dz, dx), r = mixf(.62f, .55f, t)+.85f*powf(1-t, 2.6f)*(1+.45f*sinf(e*5+1.1f+t)); return max(max(hypotf(dx, dz)-r, p.y-b.y), a.y-.6f-p.y)*.62f+.07f*ridged(V3(p.x*2.4f, p.y*.7f, p.z*2.4f), 3); }, a-V3(2.0f,.7f,1.7f), V3(b.x+2.0f, b.y+.1f, a.z+1.9f), .07f); }
  { extra(); { With m((uint8_t)ROCK); tubeAlong({ {-45.1f,12.8f},{-44.3f,13.5f},{-43.2f,13.98f},{-42.2f,14.22f},{-41.8f,14.2f} }, { .12f, .24f, .30f, .24f, .10f }, { -6.4f, -6.2f }, 10); } crag({ { -42.9f, 13.5f, -6.3f, V3(1.0f,.5f,.6f) } }, .09f, .4f, .9f, ROCK, .8f); }
}
void stepsRight() {
  // the flight that winds up behind the face with the flowers
  { extra(); bare_[obj] = 0; flight({ V3(14.6f,33.15f,34.6f), V3(15.5f,32.95f,34.4f), V3(16.1f,32.72f,34.2f), V3(16.6f,32.6f,33.95f), V3(17.1f,32.55f,33.7f), V3(17.6f,32.66f,33.6f), V3(18.1f,32.82f,33.6f), V3(18.6f,33.0f,33.75f), V3(19.1f,33.2f,34.05f), V3(19.6f,33.45f,34.45f), V3(20.1f,33.75f,34.85f), V3(20.6f,34.2f,35.2f), V3(21.1f,34.6f,35.5f), V3(21.6f,34.85f,35.7f), V3(22.1f,35.0f,35.8f) }, -6.3f, -9.4f, .155f, 1.0f); With q(layer(-6.35f)); With m((uint8_t)PLASTER); cutout({ {33.1f,12.6f},{34.8f,12.6f},{34.65f,14.66f},{33.1f,14.66f} }, 0, -2.f); }
  for (auto& b : { Lump{ 32.35f,15.75f,-5.6f,V3(.82f,.52f,.7f) }, Lump{ 33.0f,15.3f,-5.2f,V3(.55f,.52f,.6f) }, Lump{ 32.5f,14.4f,-5.3f,V3(.95f,.75f,.9f) } }) { extra(); crag({ b }, .09f, .1f, .5f, ROCK, 1.1f); }
  // beside the domed tower: the steps, the wall of pale blocks under them, the terrace the tower stands on
  { extra(); bare_[obj] = 0; flight({ V3(6.45f,52.75f,53.5f), V3(7.0f,52.35f,53.48f), V3(7.5f,52.05f,53.42f), V3(8.1f,51.75f,53.15f), V3(8.7f,51.5f,52.85f), V3(9.1f,51.35f,52.58f), V3(9.85f,51.3f,52.55f) }, .35f, -2.4f, .19f, 1.2f); }
  { extra(); courses({ V3(-.2f,51.3f,52.9f), V3(6.2f,51.3f,52.9f), V3(6.85f,51.3f,52.42f), V3(7.4f,51.3f,52.07f), V3(8.0f,51.3f,51.78f), V3(8.75f,51.3f,51.52f) }, .6f, 2.2f, .22f, .32f, .42f, .85f, .02f); }
  { extra(); bare_[obj] = .25f; With q(layer(.7f)); With m((uint8_t)PLASTER); box(V3(52.88f,-.2f,-4.4f), V3(57.05f,6.3f,0)); With t((uint8_t)TRIM); box(V3(52.84f,6.22f,-4.4f), V3(57.1f,6.36f,.06f)); }
  { extra(); bare_[obj] = 0; { With q(layer(-2.6f)); With m((uint8_t)PLASTER); box(V3(51.15f,9.5f,-1.f), V3(52.62f,10.4f,0)); } With q(layer(-1.1f)); { With m((uint8_t)PLASTER); box(V3(52.62f,8.55f,-1.2f), V3(53.12f,10.5f,0)); } With t((uint8_t)TRIM); box(V3(52.55f,10.45f,-1.4f), V3(53.7f,10.9f,.1f)); }
  for (auto& b : { Lump{ 55.0f,2.75f,1.3f,V3(1.25f,1.2f,.8f) }, Lump{ 56.6f,2.4f,1.2f,V3(1.0f,1.5f,.9f) }, Lump{ 53.6f,1.15f,1.3f,V3(1.6f,.55f,.8f) } }) { extra(); crag({ b }, .10f, .6f, .9f, ROCK, 1.1f); }
  extra(); for (auto& l : { V3(53.72f,9.6f,-.35f), V3(53.8f,8.6f,-.2f), V3(54.05f,7.7f,.05f), V3(54.6f,7.55f,.3f), V3(55.15f,8.0f,.35f), V3(55.6f,8.7f,.32f), V3(55.85f,9.3f,.3f) }) leaves(spotAt(l.x, l.y, l.z), V3(.26f,.36f,.12f), 110, .15f, true); leaves(spotAt(53.35f, 5.6f, .85f), V3(.4f,.85f,.2f), 420, .17f, true); leaves(spotAt(54.6f, 6.5f, .3f), V3(.6f,.16f,.2f), 160, .12f); leaves(spotAt(55.2f, 6.75f, .3f), V3(.18f,.18f,.18f), 90, .12f);
}
// The flights from the sand to the booth.
void stepsBooth() {
  { extra(); bare_[obj] = 0; flight({ V3(3.35f,7.45f,8.2f), V3(3.75f,7.6f,8.35f), V3(4.1f,8.2f,8.95f), V3(4.5f,8.9f,9.7f), V3(4.8f,9.5f,10.15f), V3(5.1f,10.0f,10.95f), V3(5.5f,10.4f,11.55f), V3(5.9f,10.75f,12.0f), V3(6.3f,11.1f,12.5f), V3(6.7f,11.5f,13.1f), V3(7.2f,11.85f,13.15f), V3(7.72f,12.05f,13.15f) }, -1.3f, -3.6f, .165f, 1.4f); }
  { extra(); bare_[obj] = .22f; With q(layer(-1.35f)); With m((uint8_t)PLASTER); cutout({ {7.45f,.6f},{13.2f,.6f},{13.2f,6.75f},{13.0f,6.6f},{12.45f,6.2f},{12.0f,5.8f},{11.55f,5.4f},{10.95f,5.0f},{10.15f,4.7f},{9.7f,4.4f},{8.95f,4.0f},{8.35f,3.65f},{8.2f,3.3f},{7.45f,3.3f} }, 0, -2.4f); }
  { extra(); bare_[obj] = 0; flight({ V3(3.0f,-9.3f,-7.95f), V3(3.5f,-9.9f,-8.6f), V3(3.9f,-10.5f,-9.2f), V3(4.2f,-10.9f,-9.7f), V3(4.6f,-11.35f,-10.3f), V3(5.0f,-11.9f,-10.75f), V3(5.4f,-12.35f,-11.1f), V3(5.8f,-12.9f,-11.45f), V3(6.2f,-13.35f,-11.7f), V3(6.62f,-13.42f,-11.85f) }, -1.3f, -3.4f, .165f, 1.4f); }
  { extra(); bare_[obj] = .22f; With q(layer(-1.35f)); With m((uint8_t)PLASTER); cutout({ {-13.45f,6.1f},{-13.45f,.6f},{-8.0f,.6f},{-8.0f,2.9f},{-9.3f,2.95f},{-9.9f,3.4f},{-10.5f,3.8f},{-10.9f,4.1f},{-11.35f,4.5f},{-11.9f,4.9f},{-12.35f,5.3f},{-12.9f,5.7f},{-13.3f,6.1f} }, 0, -2.4f); }
  // the flight on the terrace, right, and the wall under it
  { extra(); bare_[obj] = 0; flight({ V3(7.7f,5.4f,7.0f), V3(8.3f,5.7f,7.2f), V3(8.7f,5.85f,7.35f), V3(9.0f,6.1f,7.4f), V3(9.4f,6.4f,7.55f), V3(9.8f,6.75f,7.9f), V3(10.2f,7.1f,8.1f), V3(10.6f,7.5f,8.4f) }, -4.4f, -6.3f, .18f, 1.3f); }
  { extra(); bare_[obj] = .9f; With q(layer(-4.7f)); With m((uint8_t)PLASTER); cutout({ {5.3f,4.6f},{9.25f,4.6f},{9.25f,10.6f},{8.42f,10.6f},{8.1f,10.1f},{7.9f,9.7f},{7.55f,9.3f},{7.4f,8.9f},{7.35f,8.6f},{7.2f,8.2f},{7.0f,7.7f},{5.3f,7.7f} }, 0, -1.9f); }
  // beside it: the parapet over a hollow, a ragged lip of sandstone, rocks
  { extra(); bare_[obj] = .3f; With q(layer(-3.3f)); { With m((uint8_t)PLASTER); box(V3(5.7f,5.95f,-1.f), V3(8.66f,7.0f,0)); } { With t((uint8_t)TRIM); box(V3(5.65f,6.96f,-1.f), V3(8.72f,7.08f,.07f)); } { With s((uint8_t)FLESH); wall(5.6f, 8.66f, [](float x, int) { return 5.62f+.09f*sinf(x*3.1f)+.05f*sinf(x*7.f); }, level(5.98f), {}, .10f, -.4f, straight, .12f); } With d((uint8_t)DARK); quad(V3(5.2f,4.9f,-1.1f), V3(10.2f,4.9f,-1.1f), V3(10.2f,5.95f,-1.1f), V3(5.2f,5.95f,-1.1f)); for (int i = 0; i < 5; i++) box(V3(5.5f+i*.88f,5.12f,-.25f), V3(6.3f+i*.88f,5.3f,-.05f)); }
  { extra(); crag({ { 9.3f, 6.5f, -3.6f, V3(.48f,.9f,.5f) } }, .08f, .4f, .8f, ROCK, .9f); } { extra(); crag({ { 8.2f, 7.5f, -4.2f, V3(.52f,.5f,.4f) } }, .07f, .1f, .5f, ROCK, 1.f); }
}
// Values between the ones that are given: place, value.
inline float along(const vector<P2>& t, float x) { if (x <= t.front().first) return t.front().second; for (size_t i = 0; i+1 < t.size(); i++) if (x <= t[i+1].first) return mixf(t[i].second, t[i+1].second, (x-t[i].first)/(t[i+1].first-t[i].first)); return t.back().second; }
// Sand between two depths. `Y`: where its surface is seen on the photograph, for a place and a depth.
inline void dune(float X0, float X1, float z0, float z1, std::function<float(float,float)> Y, float cell = .08f) {
  Free f_; With m((uint8_t)SAND); int nx = (int)((X1-X0)/cell)+1, nz = (int)((z1-z0)/cell)+1; vector<u32> id(nx*nz); auto at = [&](float X, float z) { return spotAt(X, Y(X, z), z); };
  for (int j = 0; j < nz; j++) for (int i = 0; i < nx; i++) { float X = mixf(X0, X1, (float)i/(nx-1)), z = mixf(z0, z1, (float)j/(nz-1)), e = .05f; V3 u = at(X+e, z)-at(X-e, z), v = at(X, z+e)-at(X, z-e); id[j*nx+i] = point(at(X, z), unit(cross(v, u))); }
  for (int j = 0; j+1 < nz; j++) for (int i = 0; i+1 < nx; i++) { u32 a = id[j*nx+i], b = a+1, c = a+nx, d = c+1; tri(a, c, d); tri(a, d, b); }
}
// The ridges the wind has left: they climb to the right.
inline float ripples(float X, float Y) { float u = X-2.3f*Y+.35f*sinf(X*.9f+Y)+.55f*noise(V3(X*.45f, Y*.8f, 3)), f = fract(u/.80f); return f < .74f ? f/.74f : 1-smooth(.74f, 1.f, f); }
void footSand() {
  static const vector<P2> left = { {-32.8f,1.95f},{-30.7f,2.0f},{-27.1f,2.05f},{-22.9f,2.1f},{-22.f,2.9f},{-21.f,3.35f},{-19.5f,3.75f},{-17.f,3.6f},{-13.3f,3.4f},{-9.4f,3.2f},{-8.7f,2.8f},{-7.2f,2.55f},{-6.f,2.4f} };
  static const vector<P2> right = { {6.f,2.5f},{7.f,2.62f},{8.6f,2.6f},{9.2f,3.05f},{10.f,3.3f},{11.2f,3.2f},{12.f,2.85f},{12.8f,2.7f},{14.f,2.95f},{15.5f,3.15f},{16.5f,3.45f},{18.f,3.58f},{19.5f,3.5f},{21.f,3.35f},{23.f,3.35f},{24.9f,3.0f},{28.f,2.85f},{29.5f,2.3f},{31.f,1.8f},{34.f,1.6f} };
  auto bank = [](const vector<P2>& top) { return [&top](float X, float z) { float a = fabsf(X), back = mixf(-1.7f, .1f, smooth(10.f, 8.4f, a)), t = clampf((3.5f-z)/(3.5f-back), 0, 1); t = .7f*t+.3f*t*t*(3-2*t); float Y = .12f+(along(top, X)-.12f)*t; Y = mixf(Y, .15f, smooth(7.1f, 6.2f, a)*smooth(.9f, 1.5f, z)); float r = X > 0 ? smooth(12.6f, 14.f, X)*smooth(31.f, 29.f, X) : .55f*smooth(-10.f, -14.f, X); return Y+.115f*r*ripples(X, Y)*smooth(0, .25f, t)+.10f*fbm(V3(X*.45f, z*.45f, 7.f), 3)*smooth(0, .3f, t)+.02f*fbm(V3(X*2.1f, z*2.1f, 1.f), 2); }; };
  { extra(); dune(-32.9f, -6.05f, -6.4f, 3.1f, bank(left), .10f); } { extra(); dune(6.05f, 34.2f, -6.2f, 3.1f, bank(right), .085f); }
  // left: the cone of pale sand that has run down, the stones at the foot of the stairs
  { extra(); With q(layer(.35f)); mound({ {-16.5f,.9f},{-16.1f,2.2f},{-15.75f,3.2f},{-15.42f,3.62f},{-15.1f,3.45f},{-14.7f,2.5f},{-14.35f,1.6f},{-14.1f,.9f} }, .75f, .8f, SAND, .05f, .09f); With d((uint8_t)SAND); for (int i = 0; i < 6; i++) { float e = -16.2f+i*.38f; tube({ V3(-15.45f+.05f*i,3.45f,.12f), V3(mixf(-15.4f, e, .5f),2.4f,.60f), V3(e,1.0f,.66f) }, { .05f, .11f, .15f }, 7, .7f); } }
  for (auto& b : { Lump{ -13.05f,3.55f,-1.0f,V3(.42f,.42f,.45f) }, Lump{ -12.45f,3.5f,-.95f,V3(.34f,.36f,.4f) }, Lump{ -10.8f,3.22f,-.9f,V3(.37f,.30f,.34f) }, Lump{ -13.75f,5.3f,-3.2f,V3(.42f,1.2f,.6f) } }) { extra(); crag({ b }, .06f, .15f, .5f, ROCK, .8f); }
  // right: the boulders before the stairs and the face with the wings, a dark red slab, the shutter
  for (auto& b : { Lump{ 12.9f,4.2f,-2.2f,V3(1.45f,.88f,1.1f) }, Lump{ 14.6f,3.85f,-2.0f,V3(1.75f,.62f,1.0f) }, Lump{ 16.1f,3.75f,-2.3f,V3(1.1f,.42f,.8f) }, Lump{ 11.95f,3.75f,-1.9f,V3(.8f,.6f,.8f) } }) { extra(); crag({ b }, .09f, .35f, .55f, ROCK, 1.5f); }
  { extra(); crag({ { 12.3f, 2.95f, -1.1f, V3(1.15f,.40f,.9f) }, { 13.3f, 2.80f, -.9f, V3(1.05f,.50f,.9f) }, { 14.7f, 3.02f, -1.2f, V3(1.15f,.32f,.8f) } }, .085f, .5f, .6f, ROCK, 1.3f); } { extra(); crag({ { 14.5f, 5.15f, -3.0f, V3(1.25f,.34f,.7f) } }, .08f, .5f, .5f, ROCK, 1.2f); }
  { extra(); With q(layer(-3.6f)); With m((uint8_t)WOOD); for (int i = 0; i < 4; i++) box(V3(13.2f+i*.13f,4.7f,-.3f), V3(13.32f+i*.13f,6.95f,.02f*(i&1))); }
  // the terrace: a plain face, long thin layers over it, sand on top that climbs to the rocks behind; the slope beside it
  { extra(); courses({ V3(2.3f,24.95f,30.4f), V3(3.84f,25.0f,30.4f) }, -1.55f, 1.4f, .30f, .52f, .9f, 2.3f, .03f, ROCK); courses({ V3(3.84f,24.9f,30.4f), V3(4.52f,25.05f,30.4f) }, -1.45f, 1.6f, .08f, .16f, 1.5f, 3.4f, .10f, ROCK); With d((uint8_t)DARK); With q(layer(-1.2f)); for (V3 p : { V3(25.65f,3.22f,0), V3(29.0f,3.25f,0) }) { box(V3(p.x-.2f,p.y-.13f,-.3f), V3(p.x+.2f,p.y+.13f,0)); box(V3(p.x-.24f,p.y-.2f,-.3f), V3(p.x+.24f,p.y-.13f,.06f)); } }
  { extra(); dune(21.6f, 30.9f, -5.6f, -1.75f, [](float X, float z) { if (z > -1.80f) return 2.4f; float t = clampf((-1.75f-z)/3.4f, 0, 1), k = smooth(24.3f, 25.05f, X); return mixf(mixf(3.3f, 5.0f, t), mixf(4.46f, 5.74f, t), k)+.085f*ripples(X, 4+t)+.08f*fbm(V3(X*.5f, z*.5f, 4.f), 3); }, .09f); }
  // the end of the sand: boulders with sand on them, flat slabs, rock down to the edge, the brown pier under the round tower
  for (auto& b : { Lump{ 31.25f,4.35f,-2.8f,V3(1.05f,.78f,1.0f) }, Lump{ 33.65f,4.2f,-2.9f,V3(1.45f,.68f,1.0f) } }) { extra(); crag({ b }, .10f, .25f, .8f, ROCK, 1.3f); }
  { extra(); crag({ { 31.6f, 3.18f, -1.9f, V3(1.6f,.26f,1.2f) }, { 33.4f, 3.05f, -1.9f, V3(1.6f,.34f,1.2f) } }, .085f, .7f, .5f, ROCK, 1.2f); }
  for (auto& b : { Lump{ 31.4f,2.4f,-.8f,V3(1.45f,.66f,1.1f) }, Lump{ 33.7f,2.25f,-.8f,V3(1.0f,.95f,1.0f) }, Lump{ 29.2f,1.45f,.8f,V3(1.2f,.55f,.9f) }, Lump{ 31.4f,1.4f,.7f,V3(1.5f,.62f,1.0f) }, Lump{ 33.5f,1.3f,.6f,V3(1.1f,.7f,.9f) } }) { extra(); crag({ b }, .10f, .9f, .8f, ROCK, 1.2f); }
  { extra(); crag({ { 36.6f, 4.0f, -3.2f, V3(1.35f,2.3f,1.3f) }, { 36.9f, 1.4f, -2.8f, V3(1.5f,1.6f,1.3f) } }, .12f, .5f, 1.f, ROCK, 1.5f); }
  { extra(); With q(layer(-3.9f)); mound({ {31.9f,4.4f},{31.95f,5.3f},{32.5f,5.85f},{33.5f,6.0f},{34.2f,5.7f},{34.45f,4.5f} }, .9f, .8f, SAND, .05f, .10f); mound({ {30.35f,4.5f},{30.6f,5.25f},{31.2f,5.5f},{31.9f,5.4f},{32.3f,5.0f},{32.3f,4.5f} }, .8f, .5f, SAND, .05f, .10f); } { extra(); With q(layer(-3.3f)); mound({ {34.35f,4.4f},{34.5f,5.2f},{34.9f,5.65f},{35.3f,5.6f},{35.6f,5.0f},{35.55f,4.4f} }, .8f, .5f, SAND, .04f, .10f); }
  { extra(); crag({ { -32.4f, 2.2f, -.6f, V3(1.0f,.85f,.8f) }, { -33.6f, 1.6f, -.8f, V3(1.2f,1.1f,.9f) } }, .11f, 1.0f, .6f); } { extra(); tone[obj] = .9f; With q(layer(-.6f)); With m((uint8_t)FLESH); stone(V3(-22.62f,1.2f,-1.f), V3(-21.35f,3.0f,0), .02f, .05f); } { extra(); tone[obj] = .92f; With q(layer(.5f)); With m((uint8_t)SAND); stone(V3(-30.35f,.6f,-1.6f), V3(-27.45f,2.98f,0), .05f, .06f); }
  // the black edge of the stage. Loudspeakers stood on it and at its ends: their two numbers stay free.
  extra();
  { extra(); hold[obj] = 2; With m((uint8_t)DARK); With q(layer(3.4f)); for (auto& e : { V3(-32.6f,-20.2f,.92f), V3(-20.2f,-6.7f,.74f), V3(-6.7f,6.5f,.46f), V3(6.5f,21.f,.70f), V3(21.f,34.4f,.86f) }) box(V3(e.x,-.3f,-.8f), V3(e.y,e.z,0)); }
  // the moving lamps, three on each bar
  { extra(); hold[obj] = 2; for (auto& b : vector<vector<float>>{ { -30.45f,-29.45f,-28.5f }, { -21.5f,-20.45f,-19.45f }, { -12.4f,-11.45f,-10.5f }, { 10.2f,11.15f,12.1f }, { 19.15f,20.1f,21.05f }, { 28.15f,29.1f,30.1f } }) { { With q(layer(2.2f)); With m((uint8_t)WOOD); box(V3(b[0]-.25f,1.70f,-.05f), V3(b[2]+.25f,1.78f,.05f)); for (float x : { b[0]-.18f, b[2]+.18f }) box(V3(x-.035f,-.2f,-.05f), V3(x+.035f,1.72f,.04f)); }
      Free f_; for (float X : b) { V3 p = spotAt(X, 2.16f, 2.3f); { With m((uint8_t)DARK); box(V3(p.x-.17f, spotAt(X,1.76f,2.3f).y, p.z-.14f), V3(p.x+.17f, p.y-.10f, p.z+.10f)); } movingHead(p, p+V3(-X*.01f, .5f, 1), .85f); beams.push_back(p); } } }
}
