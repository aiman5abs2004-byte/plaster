// p_rock.h : the rock wave with its six windows onto the screens, the cliffs below it, and what grows on the ledges.
#pragma once
#include "p_kit.h"
static const Line WAVE = { {-57.2f,10.4f},{-55.8f,11.6f},{-52.f,12.7f},{-46.5f,14.1f},{-41.5f,16.35f},{-40.f,17.2f},{-37.5f,16.85f},{-35.f,16.1f},{-33.f,16.7f},{-31.75f,18.6f},{-30.5f,19.5f},{-26.5f,19.1f},{-24.5f,18.85f},{-18.25f,18.85f},{-17.f,20.85f},{-13.25f,21.85f},{-11.f,23.35f},{-8.f,23.95f},{-4.75f,24.2f},{-1.f,24.9f},{2.5f,25.1f},{4.5f,24.35f},{9.25f,22.85f},{12.5f,21.85f},{14.5f,19.9f},{17.f,20.35f},{22.5f,21.f},{25.5f,20.35f},{28.5f,19.5f},{30.45f,18.1f},{32.35f,16.35f},{33.35f,13.8f},{34.1f,13.3f},{36.85f,14.5f},{40.1f,15.1f},{42.35f,14.4f},{44.35f,13.3f},{47.85f,11.3f},{49.35f,9.8f},{50.4f,7.6f},{51.f,5.f} };
static const vector<Line> SEA = {      // the windows: wing, one, two, three, four, wing
  { {-45.25f,13.5f},{-42.25f,15.35f},{-40.f,16.1f},{-38.f,16.1f},{-35.25f,15.35f},{-34.25f,14.1f},{-34.9f,11.6f},{-43.5f,11.5f} },
  { {-30.95f,17.15f},{-26.25f,17.15f},{-23.5f,16.6f},{-21.75f,15.5f},{-20.f,15.f},{-18.9f,11.85f},{-18.75f,10.05f},{-27.f,10.05f},{-30.f,10.6f} },
  { {-15.5f,17.35f},{-12.25f,19.5f},{-10.25f,20.85f},{-8.25f,21.4f},{-6.f,21.2f},{-4.25f,19.6f},{-3.25f,17.35f},{-3.f,15.1f},{-2.6f,13.6f},{-3.f,11.1f},{-14.1f,11.1f},{-14.4f,12.85f},{-15.5f,15.6f} },
  { {4.95f,18.1f},{6.f,18.8f},{8.5f,19.f},{10.5f,18.35f},{12.5f,17.5f},{13.5f,16.6f},{14.5f,16.1f},{14.9f,14.1f},{14.9f,11.6f},{14.75f,9.85f},{4.95f,10.f} },
  { {18.5f,16.85f},{20.f,18.f},{22.25f,18.35f},{25.5f,18.1f},{27.25f,17.35f},{29.25f,16.35f},{30.45f,15.6f},{30.7f,9.7f},{16.2f,9.7f},{16.4f,12.f},{17.2f,15.3f} },
  { {36.1f,8.3f},{36.2f,10.6f},{37.f,12.3f},{38.4f,13.5f},{40.f,13.85f},{41.6f,13.5f},{43.f,12.2f},{43.8f,10.4f},{43.85f,8.3f} } };
// The cliffs: how high they stand, and the passages through them (left end, right end, where they stand, how high).
static const Line CLIFF = { {-56.4f,6.9f},{-44.f,7.0f},{-43.5f,7.1f},{-32.5f,7.1f},{-31.8f,8.4f},{-29.f,9.1f},{-20.f,9.2f},{-14.f,9.3f},{-8.f,9.1f},{8.f,9.1f},{14.f,9.2f},{22.f,9.2f},{30.f,9.1f},{31.5f,8.2f},{33.f,7.7f},{38.f,7.7f},{44.f,7.7f},{46.5f,7.3f},{49.f,5.2f},{52.f,2.9f},{54.f,1.7f},{59.1f,1.3f},{59.6f,-.4f} };
struct Passage { float x0, x1, y0, top; }; static const Passage GATES[] = { {-45.25f,-41.25f,-.4f,4.85f}, {-39.1f,-32.75f,-.4f,5.1f}, {33.2f,45.2f,-.4f,5.55f} };

inline float boulder(V3 q) { float c = web(q, .46f, 41, .55f); return .26f-.46f*smooth(0, .72f, c)+.46f*fbm(q*.40f, 4)+.07f*ridged(q*1.7f, 3); }      // great worn lumps with cracks between them
inline float slate(V3 q) { float y = q.y+.20f*noise(q*.37f)+.05f*noise(q*1.9f), h = .25f, row = floorf(y/h), f = fract(y/h), lay = noise(V3(q.x*.30f, row*5.1f, q.z*.30f))+.55f*noise(V3(q.x*1.2f, row*9.1f, q.z*1.2f)); return -.50f*lay+.09f*powf(fabsf(f*2-1), 4.f)+.12f*fbm(q*.9f, 3); }      // thin plates lying on each other
inline void led(const Line& w, float grow) {      // a screen behind a window, a little larger than it
  With m((uint8_t)LED); float a, b, y0, y1; bounds(w, a, b, y0, y1); const int n = 60; float X0 = a-grow, X1 = b+grow; vector<float> lo(n+1, 1e9f), hi(n+1, -1e9f);
  for (int i = 0; i <= n; i++) { for (int k = -4; k <= 4; k++) { float x = clampf(mixf(X0, X1, (float)i/n)+grow*k/4, a+.01f, b-.01f); for (size_t e = 0; e < w.size(); e++) { P2 p = w[e], q = w[(e+1)%w.size()]; if ((p.first <= x) == (q.first <= x)) continue; float y = mixf(p.second, q.second, (x-p.first)/(q.first-p.first)); lo[i] = min(lo[i], y); hi[i] = max(hi[i], y); } } lo[i] -= grow; hi[i] += grow; }
  for (int i = 0; i < n; i++) { float p = mixf(X0, X1, (float)i/n), q = mixf(X0, X1, (i+1.f)/n); quad(V3(p, lo[i], 0), V3(q, lo[i+1], 0), V3(q, hi[i+1], 0), V3(p, hi[i], 0)); }
}
inline void glowing(int g, float X0, float X1, float Y0, float Y1, float z, float power, int n = 0) { V3 a = spotAt(X0, Y0, z), b = spotAt(X1, Y1, z); if (!n) n = max(1, (int)((b.x-a.x)/4)); for (int i = 0; i < n; i++) { float w = (b.x-a.x)/n; screen(g, V3(a.x+w*i, a.y, z+.03f), V3(w, 0, 0), V3(0, b.y-a.y, 0), power); } }      // the light a screen gives

void rockWave() {
  part(); vector<Line> sea; for (auto& w : SEA) sea.push_back(softly(w, 2)); Line out = softly(WAVE, 1, false); out.push_back({ 51.f, 3.f }); out.push_back({ -57.2f, 3.f }); With q(layer(-13.f));
  Field edge(-60, 2, 53, 27, .1f, [&](float x, float y) { float d = within(out, x, y); for (auto& w : sea) d = max(d, -within(w, x, y)); return d; });
  size_t first = world.tris(); { With m((uint8_t)ROCK); for (int half = 0; half < 2; half++) net([&](V3 p) { float e = edge(p.x, p.y), d = smax(e, fabsf(p.z+1.f)-1.55f, 1.5f); if (d > 1.4f || d < -1.5f) return d*.6f; float s = clampf(smooth(13.4f, 11.6f, p.y)+.9f*noise(V3(p.x*.13f, p.y*.10f, 3.f))-.05f, 0, 1); return (d+mixf(boulder(p), slate(p), s))*.6f; }, V3(half ? -3.f : -59.5f, 5.f, -3.4f), V3(half ? 52.f : -3.f, 26.2f, 1.6f), .10f); }
  for (size_t i = first; i < world.tris(); i++) if (world.p[world.t[i*3]].y > 12.6f+1.2f*noise(world.p[world.t[i*3]]*.3f)) world.mat[i] = REEF;      // above it is worn round
  { With z(move(V3(0, 0, -1.35f))); for (auto& w : sea) led(w, .55f); }
}
void cliffs18() {      // three masses: the wings stand nearer to the crowd than the middle
  struct Part { float x0, x1, z, deep; }; for (auto k : { Part{-56.8f,-31.2f,-5.0f,3.6f}, Part{-32.6f,32.4f,-9.0f,2.3f}, Part{31.0f,60.2f,-4.6f,3.8f} }) {
    part(); With q(layer(k.z)); Field edge(k.x0-.6f, -1.2f, k.x1+.6f, 11, .08f, [&](float x, float y) { float d = max(y-heightAt(CLIFF, x), max(k.x0-x, x-k.x1)); for (auto& g : GATES) { float c = (g.x0+g.x1)*.5f, a = (g.x1-g.x0)*.5f+.18f, h = g.top-g.y0+.15f, e = len(V3((x-c)/a, max(0.f, y-g.y0)/h, 0)); d = max(d, (1-e)*min(a, h)*.8f); } return d; });
    With m((uint8_t)ROCK); net([&](V3 p) { float e = edge(p.x, p.y), d = smax(e, fabsf(p.z+k.deep)-k.deep+.25f, .55f); if (d > 1.3f || d < -1.3f) return d*.6f; float s = clampf(.55f+1.5f*noise(V3(p.x*.16f, p.y*.22f, k.z)), 0, 1); return (d+mixf(boulder(p*1.25f)*.8f, slate(p), s))*.6f; }, V3(k.x0-.5f, -.3f, -k.deep*2-.2f), V3(k.x1+.5f, 10.f, .9f), .095f);
  }
}
void sealife() {      // corals, berries, glass bells, stones and plants
  struct Ledge { float x0, x1, y, z, deep; int n; }; for (auto k : { Ledge{-31.f,-18.4f,9.2f,-9.6f,1.8f,15}, Ledge{-16.2f,-3.f,9.25f,-9.6f,1.8f,16}, Ledge{3.6f,15.2f,9.25f,-9.6f,1.8f,14}, Ledge{19.f,31.f,9.2f,-9.6f,1.8f,15}, Ledge{-44.f,-40.2f,7.2f,-5.8f,2.f,5}, Ledge{40.4f,46.2f,7.75f,-5.6f,2.4f,9}, Ledge{-32.4f,-31.f,8.1f,-6.f,1.6f,3} }) {
    part(); for (int i = 0; i < k.n; i++) { float X = mixf(k.x0, k.x1, (i+.5f)/k.n)+dice.in(-.25f, .25f), z = k.z-dice()*k.deep; V3 p = spotAt(X, k.y, z); float what = dice();
      if (what < .24f) corals(p, dice.in(1.f, 1.9f), 7+(int)(dice()*5), .42f); else if (what < .42f) jar(p-V3(0,.12f,0), dice.in(.30f, .44f), dice.in(.85f, 1.35f)); else if (what < .60f) { pebble(p, V3(.5f,.36f,.45f)); berries(p+V3(0,.28f,.15f), V3(.42f,.26f,.36f), 34, .095f); } else if (what < .78f) tuft(p-V3(0,.1f,0), dice.in(.9f, 1.4f), 16); else pebble(p, V3(dice.in(.45f, .85f), dice.in(.35f, .7f), dice.in(.4f, .6f)));
      pebble(spotAt(X+dice.in(-.5f, .5f), k.y-.05f, k.z+dice.in(-.3f, .2f)), V3(dice.in(.25f, .5f), dice.in(.2f, .36f), .3f)); if (dice() < .5f) leaves(spotAt(X+dice.in(-.5f, .5f), k.y-.15f, k.z+.25f), V3(.55f,.24f,.22f), 90, .16f); }
  }
  // what hangs over the cliffs
  part(); struct Spot { float X, Y, z; }; static const Spot HANG[] = { {-31.2f,6.1f,-4.4f}, {-19.0f,6.6f,-8.5f}, {-18.9f,4.1f,-8.4f}, {-15.6f,7.6f,-8.5f}, {-14.9f,5.6f,-8.4f}, {-5.7f,8.3f,-8.4f}, {14.9f,7.2f,-8.5f}, {13.4f,5.4f,-8.4f}, {18.9f,7.0f,-8.5f}, {19.0f,4.3f,-8.4f}, {31.8f,6.6f,-4.2f}, {32.1f,4.6f,-4.1f}, {46.6f,6.4f,-4.1f}, {48.2f,4.6f,-4.0f}, {50.3f,3.0f,-4.0f}, {-46.6f,3.4f,-4.4f}, {-52.f,2.8f,-4.4f}, {-40.2f,5.7f,-4.4f}, {-40.1f,3.2f,-4.4f}, {-55.8f,3.6f,-4.4f} }; for (auto& s : HANG) {
    V3 p = spotAt(s.X, s.Y, s.z); float w = dice(); if (w < .45f) { pebble(p-V3(0,0,.2f), V3(.6f,.55f,.35f)); berries(p, V3(.58f,.55f,.34f), 80, .10f); } leaves(p+V3(dice.in(-.7f, .7f), .5f, .05f), V3(.8f,.42f,.24f), 240, .20f, true); if (w > .7f) corals(p+V3(.6f,.3f,0), .9f, 6, .3f); }
}
