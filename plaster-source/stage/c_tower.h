// c_tower.h : One Times Square, 110.6 m high, with the ball on its pole; its boards, the ribbons and the steel they hang on.
#pragma once
#include "build.h"
inline void icoBall(V3 c, float r) {      // the ball: small lit triangles in a net of steel
  const float t = 1.618f; vector<V3> v{ {-1,t,0},{1,t,0},{-1,-t,0},{1,-t,0},{0,-1,t},{0,1,t},{0,-1,-t},{0,1,-t},{t,0,-1},{t,0,1},{-t,0,-1},{-t,0,1} }; const int f[20][3] = {{0,11,5},{0,5,1},{0,1,7},{0,7,10},{0,10,11},{1,5,9},{5,11,4},{11,10,2},{10,7,6},{7,1,8},{3,9,4},{3,4,2},{3,2,6},{3,6,8},{3,8,9},{4,9,5},{2,4,11},{6,2,10},{8,6,7},{9,8,1}};
  std::function<void(V3,V3,V3,int)> cut = [&](V3 a, V3 b, V3 d, int n) { if (n) { V3 x = unit(a+b), y = unit(b+d), z = unit(d+a); cut(a, x, z, n-1); cut(b, y, x, n-1); cut(d, z, y, n-1); cut(x, y, z, n-1); return; } V3 m = (a+b+d)/3; auto in = [&](V3 q) { return c+(m+(q-m)*.84f)*r; }; { With l((uint8_t)LIGHT); Part p(neonOf(dice.in(.6f, 2.6f), (int)(dice()*4))); u32 i = point(in(a)), j = point(in(b)), k = point(in(d)); tri(i, j, k); } };
  for (auto& q : f) cut(unit(v[q[0]]), unit(v[q[1]]), unit(v[q[2]]), 2); With m((uint8_t)STEEL); ball(c, r*.975f, 24);
}
inline void tower() {
  Dye dye(STEEL, V3(.235f,.24f,.245f));
  const Outline whole{{-9.6f,44.1f},{9.3f,41.8f},{6.1f,22.8f},{3.3f,-.4f},{-3.3f,.4f},{-6.6f,23.3f}};
  sides(whole, [&](float w, int) { Curtain base; base.bay = 2.3f; base.storey = 4.5f; base.band = .45f; base.fin = .18f; base.busy = .8f; base.frame = STEEL; base.thick = .12f; glassy(w, 0, 9, base); { With m((uint8_t)STEEL); lump(0, 8.9f, -.3f, w, 10.9f, .12f); }
    Curtain c; c.bay = 1.6f; c.storey = 4.05f; c.band = .85f; c.fin = .20f; c.busy = .34f; c.frame = STEEL; c.wide = 2; c.thick = .10f; glassy(w, 10.9f, 95.4f, c); });
  { With m((uint8_t)STEEL); lump(-5.35f, 8.6f, -3.4f, 5.35f, 95.4f, -.55f); }
  // the north side: the column, the display above it, the frame of ribbons round the lookout
  board("column", 'm', MID, -5.25f, 9.2f, 10.5f, 59.1f, .85f, 1.0f, .16f, 1);
  board("upper display", 'w', MID, -5.25f, 73.6f, 10.5f, 12.4f, .85f, 1.0f, .14f);
  board("ribbon left", 'r', MID, -5.25f, 86.6f, .95f, 4.3f, .85f, .8f, .06f); board("ribbon right", 'r', MID, 4.3f, 86.6f, .95f, 4.3f, .85f, .8f, .06f); board("ribbon top", 'r', MID, -5.25f, 91.f, 10.5f, 2.5f, .85f, .8f, .06f);
  { With at_(move(V3(-4.2f, 0, .35f))); Curtain c; c.bay = 1.4f; c.storey = 4.3f; c.band = 0; c.busy = 1; c.frame = STEEL; glassy(8.4f, 86.7f, 91, c); }
  lattice(-8.15f, -5.55f, 9.3f, 92.f, -2.7f, .15f, 2, 3.28f, .17f, true); lattice(5.55f, 6.55f, 9.3f, 92.f, -2.7f, -.1f, 1, 3.28f, .16f);
  { With m((uint8_t)STEEL); for (int i = 0; i < 26; i++) { float y = 9.3f+i*3.18f; beam(V3(6.5f,y,-.4f), V3(7.35f,y,-.4f), .15f); beam(V3(7.35f,y,-.4f), V3(6.5f,y+.8f,-.4f), .08f); } for (float y : { 68.9f, 70.6f, 72.6f }) { beam(V3(-5.3f,y,.4f), V3(5.3f,y,.4f), .22f); } for (int i = 0; i <= 8; i++) beam(V3(-5.25f+i*1.31f,68.4f,.3f), V3(-5.25f+i*1.31f,73.5f,.3f), .12f); catwalk(-5.3f, 5.3f, 69.f, -.4f, 1.1f); }
  { With m((uint8_t)STEEL); Dye zinc(STEEL, V3(.30f,.305f,.31f)); for (float x : { -7.95f, -7.45f }) beam(V3(x,9.3f,.34f), V3(x,92,.34f), .06f); for (float y = 9.6f; y < 92; y += .36f) beam(V3(-7.95f,y,.34f), V3(-7.45f,y,.34f), .035f); for (float y = 13; y < 90; y += 6.56f) { beam(V3(-7.95f,y,.15f), V3(-7.95f,y,.34f), .05f); box(V3(-6.45f, y-.4f, .2f), V3(-5.8f, y+.55f, .5f)); } }
  { With m((uint8_t)DARK); for (float x : { -5.68f, -5.60f, 5.72f }) rod(V3(x,9.3f,.28f), V3(x,88,.28f), .04f, 4); for (float y = 15.6f; y < 86; y += 9.84f) tube({ V3(-8.05f,y,.3f), V3(-7.0f,y-.55f,.42f), V3(-5.65f,y,.3f) }, { .035f,.035f,.035f }, 4); }
  // the sides: the running line all round, one tall display to Broadway and one to Seventh Avenue
  { float w = span(3.3f,-.4f,6.1f,22.8f); With at_(front(6.1f, 22.8f, 3.3f, -.4f)); (void)w; }
  auto west1 = front(3.3f, -.4f, 6.1f, 22.8f), west2 = front(6.1f, 22.8f, 9.3f, 41.8f), east1 = front(-6.6f, 23.3f, -3.3f, .4f), east2 = front(-9.6f, 44.1f, -6.6f, 23.3f), south = front(9.3f, 41.8f, -9.6f, 44.1f);
  auto ribbon = [&](Place p, const char* n, float w, float y, float h, float x = .1f) { With at_(p); board(n, 'r', MID, x, y, w-x-.1f, h, .55f, .4f, .06f); };
  ribbon(west1, "ticker west 1", 23.3f, 9.3f, 1.3f, 1.4f); ribbon(west2, "ticker west 2", 19.2f, 9.3f, 1.3f); ribbon(east1, "ticker east 1", 21.6f, 9.3f, 1.3f); ribbon(east2, "ticker east 2", 21.f, 9.3f, 1.3f); ribbon(south, "ticker south", 19.f, 9.3f, 1.3f); ribbon(west2, "lower ticker west", 19.2f, 5.7f, .9f); ribbon(east2, "lower ticker east", 21.f, 5.7f, .9f);
  { With at_(west2); board("west display", 'w', MID, 3.4f, 11.3f, 14.2f, 33.8f, 1.25f, .7f); With m((uint8_t)STEEL); for (int i = 0; i < 11; i++) for (float x : { 4.f, 10.5f, 17.f }) beam(V3(x, 12+i*3.2f, 0), V3(x, 12+i*3.2f, .8f), .14f); }
  { With at_(east1); board("east display", 'w', MID, 7.3f, 11.3f, 13.5f, 45.4f, 1.15f, .7f); }
  // the foot: a canopy with a lit edge, a glass lift with a banner, posters
  { With m((uint8_t)STEEL); lump(-6.6f, 4.55f, 0, 3.6f, 4.9f, 2.6f); } glow(V3(-6.6f, 4.92f, 2.45f), V3(3.6f, 5.0f, 2.62f), 1.5f); shopSign("TICKETS", -4.3f, 5.15f, .75f, 2.45f, .035f, 2.2f); { With m((uint8_t)STEEL); lump(-2.1f, 7.35f, -.2f, 2.1f, 8.4f, .35f); }
  { Outline lift{{-9.f,5.f},{-6.2f,5.f},{-6.2f,1.4f},{-9.f,1.4f}}; sides(lift, [&](float w, int) { Curtain c; c.bay = 1.4f; c.storey = 3.3f; c.band = .12f; c.busy = .9f; c.frame = STEEL; glassy(w, 0, 13.2f, c); }); roof(lift, 13.2f); board("lift banner", 'c', MID, -8.3f, 4.6f, 1.3f, 7.2f, -1.25f, .1f, .05f); }
  { With at_(west1); for (int i = 0; i < 3; i++) board((std::string("poster ")+char('1'+i)).c_str(), 'c', MID, 3.f+i*3.1f, .9f, 1.7f, 2.5f, .30f, .2f, .07f, .7f); }
  // the roof: a terrace behind tall glass, the raised end with the pole, the ball
  { With m((uint8_t)CAST); Outline deck{{-8.6f,24.f},{-8.6f,-1.9f},{7.6f,-1.9f},{7.6f,24.f}}; sides(deck, [&](float w, int) { face(0, 95.2f, w, 96.3f, 0); }); roof(deck, 96.3f); }
  { With at_(move(V3(-8.5f, 96.3f, 1.8f))); for (int i = 0; i < 11; i++) pane(i*1.46f, .1f, i*1.46f+1.4f, 3.1f, 0, newRoom(0, 3, 0, 0)); With m((uint8_t)STEEL); for (int i = 0; i <= 11; i++) beam(V3(i*1.46f,0,0), V3(i*1.46f,3.2f,0), .07f); beam(V3(0,3.15f,0), V3(16.1f,3.15f,0), .07f); }
  { Outline up{{-8.8f,43.9f},{8.5f,41.8f},{5.9f,25.f},{-6.2f,25.f}}; sides(up, [&](float w, int) { Look l; l.wall = STEEL; l.bay = 2.4f; l.storey = 4; l.open = 1.3f; l.high = 1.7f; l.sink = .1f; l.rib = .25f; masonry(w, 95.4f, 110.6f, l); }); With m((uint8_t)CAST); roof(up, 110.6f); }
  { With at_(move(at(.1f, 110.6f, 32.8f))); With m((uint8_t)STEEL); for (float a : { -.45f, .45f }) for (float b : { -.45f, .45f }) beam(V3(a,0,b), V3(a*.5f,21.5f,b*.5f), .10f); for (int i = 0; i < 14; i++) { float y = i*1.5f, s = .45f*(1-.5f*y/21.5f), n = .45f*(1-.5f*(y+1.5f)/21.5f); beam(V3(-s,y,s), V3(n,y+1.5f,n), .05f); beam(V3(s,y,s), V3(-n,y+1.5f,n), .05f); beam(V3(-s,y,s), V3(s,y,s), .05f); beam(V3(-s,y,-s), V3(-n,y+1.5f,n), .05f); } lathe({ {1.7f,0}, {1.7f,.5f}, {.6f,.9f}, {.5f,1.4f} }, 20); }
  icoBall(at(.1f, 131.2f, 32.8f), 1.95f);
}
