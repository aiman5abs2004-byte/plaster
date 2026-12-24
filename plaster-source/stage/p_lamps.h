// p_lamps.h : the shell lamps along the wave and the four speaker towers.
#pragma once
#include "p_rock.h"
struct Shell { float x0, x1, top, low; int kind; };      // 0 smooth with half round windows, 1 ribbed with a ring of small ones, 2 small with one large window
static const Shell SHELLS[] = { {-31.1f,-26.f,19.5f,17.5f,1}, {-24.4f,-19.5f,20.2f,18.6f,0}, {-17.1f,-12.25f,21.2f,19.4f,0}, {-13.3f,-10.f,22.35f,20.8f,0}, {-11.f,-5.9f,23.9f,22.f,1}, {-5.5f,-2.4f,22.8f,21.35f,2}, {3.5f,8.4f,23.9f,21.85f,0}, {7.75f,12.75f,22.8f,20.8f,1}, {3.9f,8.75f,21.1f,19.15f,0}, {10.9f,14.4f,20.8f,19.05f,2}, {14.8f,19.6f,20.2f,18.1f,0}, {19.55f,24.5f,20.6f,18.7f,1}, {25.1f,28.4f,19.9f,18.35f,0} };
void shellLamp(const Shell& s, float z) {
  part(); With q(layer(z)); float a = (s.x1-s.x0)*.5f, H = s.top-s.low; const int kind = s.kind; With c(move(V3((s.x0+s.x1)*.5f, s.low, 0)).in(turnX(.15f)), (uint8_t)SHELL);
  static const Line S = { {.01f,.03f},{.30f,.0f},{.62f,.05f},{.87f,.17f},{.985f,.28f},{1.f,.36f},{.965f,.49f},{.87f,.66f},{.68f,.83f},{.40f,.95f},{.01f,1.f} };
  auto body = [=](float bumps) { return Sheet([=](float u, float v) { P2 p = along(S, clampf(v, 0, 1)); float w = u*2*PI, r = p.first*a*(1+bumps*cosf(w*18)*smooth(.42f, .62f, v)); return V3(sinf(w)*r, p.second*H, cosf(w)*r*.95f); }); };
  sheet(kind == 1 ? 180 : 72, 26, body(kind == 1 ? .030f : 0), nullptr, true); Sheet f = body(0); auto at = [&](float deg, float v) { float w = deg*PI/180; return on(f, w/(2*PI), v, V3(sinf(w), .2f, cosf(w))); };
  { vector<V3> r; vector<float> t; for (int i = 0; i <= 60; i++) { r.push_back(f(i/60.f, .43f)*V3(1.01f,1,1.01f)); t.push_back(.055f); } tube(r, t, 6); }
  if (kind == 0) { float w = a*.50f, h = H*.27f; for (int k = -2; k <= 2; k++) fanWindow(at(k*40.f+8, .515f), w, h, .055f, 5); float step = .40f; for (float v : { .72f, .79f, .86f, .93f }) { float r = along(S, v).first*a; int n = max(3, (int)(2*PI*r/step)); for (int i = 0; i < n; i++) { float d = 360.f*(i+(v > .8f ? .5f : 0))/n; if (d > 100 && d < 260) continue; ball(at(d, v)(0, 0, .01f), .06f, 6); } } }
  if (kind == 1) { for (int k = -5; k <= 5; k++) { Map m = at(k*18.f, .535f); Line o = oval(0, .02f, .20f, .23f, 0, 16, .8f); paneOn(m, o, .02f, PANE, 1); beadOn(m, o, .075f, .04f, SHELL, 6); ball(m(0, .36f, .05f), .10f, 7); ball(at(k*18.f+9, .47f)(0, 0, .04f), .085f, 7); } for (int k = -4; k <= 4; k++) { Map m = at(k*20.f, .80f); Line o = pointed(0, 0, a*.07f, H*.16f); beadOn(m, o, .035f, .02f, SHELL, 5); } }
  if (kind == 2) { Map m = at(6, .50f); fanWindow(m, a*.86f, H*.50f, .085f, 6); { With g((uint8_t)COPPER); ball(m(0, H*.12f, .05f), .13f, 9); } for (int k : { -62, 74 }) fanWindow(at((float)k, .51f), a*.40f, H*.34f, .06f, 3); for (int k : { -30, 42 }) lineOn(at((float)k, .52f), { {0,-.05f},{0,H*.2f},{0,H*.42f} }, .04f, .01f, SHELL); }
  ball(V3(0, -.02f, a*.25f), .34f, 12);      // a bowl under it, and the moving lamps
  int n = a > 2 ? 2 : 1; for (int k = -n; k <= n; k++) { float w = k*(n == 2 ? 27.f : 34.f)*PI/180; V3 p(sinf(w)*a*.78f, -.36f, cosf(w)*a*.62f); { With d((uint8_t)DARK); rod(p+V3(0,.42f,-.12f), p+V3(0,.05f,-.12f), .05f); } movingHead(p, p+V3(sinf(w)*.2f, -.55f, 1), .85f); beams.push_back(put.at(p)); }
}
void shellLamps() { int i = 0; for (auto& s : SHELLS) shellLamp(s, -10.7f+.35f*(i++&1)); for (auto& w : { V3(-19.95f,16.8f,1.f), V3(14.1f,17.5f,1.f), V3(-34.4f,15.2f,.72f), V3(-34.8f,11.85f,1.08f) }) { part(); With q(layer(-11.75f)); pinwheel(V3(w.x, w.y, 0), w.z, 10, w.x < 0 ? 1 : -1); } }
void speakerTower(float X, int side, float top, float width) {      // an array in front, a lattice mast beside it, a smaller array behind and a row of lamps
  part(); const float z = .5f; V3 p = spotAt(X, 0, z), t = spotAt(X, top, z); With m((uint8_t)DARK); float mast = p.x+side*(width*.5f+.55f);
  speakers(p.x, t.y, z, 20, width, .56f, .22f); truss(V3(mast, FLOOR, -.7f), V3(mast, t.y+2.0f, -.7f), .95f); truss(V3(p.x-side*.9f, t.y+1.45f, -.2f), V3(mast+side*1.3f, t.y+1.45f, -.2f), .42f); for (float x : { -.45f, .45f }) rod(V3(p.x+x, t.y, -.05f), V3(p.x+x, t.y+1.4f, -.2f), .035f);
  speakers(mast+side*.75f, t.y-.6f, -1.3f, 13, .85f, .50f, .10f); for (int i = 0; i < 5; i++) { V3 h(mast+side*1.15f, t.y+1.0f-i*1.28f, .05f); rod(V3(mast, h.y+.1f, -.5f), h+V3(0,.1f,-.2f), .04f); { With b((uint8_t)DARK); box(h+V3(-.42f,.22f,-.4f), h+V3(.42f,.32f,.35f)); } movingHead(h, h+V3(side*.04f, -.12f, 1), 1.25f); beams.push_back(h); }
  for (int i = 0; i < 3; i++) { V3 h(p.x-side*.7f+side*i*.8f, t.y+1.85f, -.1f); movingHead(h, h+V3(0, -.05f, 1), 1.0f); beams.push_back(h); }
}
void speakerTowers() { speakerTower(-28.75f, 1, 15.3f, 1.35f); speakerTower(-10.05f, 1, 15.4f, 1.45f); speakerTower(10.0f, 1, 15.0f, 1.45f); speakerTower(28.75f, -1, 15.1f, 1.35f); }
