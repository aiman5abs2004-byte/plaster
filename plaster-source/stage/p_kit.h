// p_kit.h : what the 2018 stage is made of: soft outlines, thin sheets, scales, windows and nets of bars laid over
// curved shells, wheels, sea plants. Drawings are in metres, x to the right and y up.
#pragma once
#include "place.h"
typedef vector<P2> Line; typedef std::function<V3(float,float)> Sheet; typedef std::function<V3(float,float,float)> Map;

// ---- lines
inline Line softly(Line a, int times = 2, bool closed = true) {      // corners cut off, again and again
  while (times--) { Line b; int n = (int)a.size(); if (!closed) b.push_back(a[0]); for (int i = 0; i < (closed ? n : n-1); i++) { P2 p = a[i], q = a[(i+1)%n]; b.push_back({ p.first*.75f+q.first*.25f, p.second*.75f+q.second*.25f }); b.push_back({ p.first*.25f+q.first*.75f, p.second*.25f+q.second*.75f }); } if (!closed) b.push_back(a[n-1]); a = b; }
  return a;
}
inline float within(const Line& k, float x, float y) {      // distance to a closed line, less than 0 inside
  float d = 1e9f; bool in = false; int n = (int)k.size(); for (int i = 0, j = n-1; i < n; j = i++) { float ex = k[j].first-k[i].first, ey = k[j].second-k[i].second, wx = x-k[i].first, wy = y-k[i].second, t = clampf((wx*ex+wy*ey)/max(1e-9f, ex*ex+ey*ey), 0, 1); d = min(d, sq(wx-ex*t)+sq(wy-ey*t)); if ((k[i].second > y) != (k[j].second > y) && x < k[i].first+(y-k[i].second)*ex/ey) in = !in; }
  return in ? -sqrtf(d) : sqrtf(d);
}
inline void bounds(const Line& o, float& x0, float& x1, float& y0, float& y1) { x0 = y0 = 1e9f; x1 = y1 = -1e9f; for (auto& p : o) { x0 = min(x0, p.first); x1 = max(x1, p.first); y0 = min(y0, p.second); y1 = max(y1, p.second); } }
inline float heightAt(const Line& k, float x) { if (x <= k[0].first) return k[0].second; for (size_t i = 0; i+1 < k.size(); i++) if (x < k[i+1].first) return mixf(k[i].second, k[i+1].second, (x-k[i].first)/max(1e-6f, k[i+1].first-k[i].first)); return k.back().second; }
struct Field {      // a drawing of distances, worked out once and then only looked up
  float x0, y0, c; int w, h; vector<float> d;
  Field(float X0, float Y0, float X1, float Y1, float cell, const std::function<float(float,float)>& f) : x0(X0), y0(Y0), c(cell) { w = (int)((X1-X0)/c)+2; h = (int)((Y1-Y0)/c)+2; d.resize((size_t)w*h); parallel(h, 4, [&](int j) { for (int i = 0; i < w; i++) d[(size_t)j*w+i] = f(x0+i*c, y0+j*c); }); }
  float operator()(float x, float y) const { float u = clampf((x-x0)/c, 0, w-1.001f), v = clampf((y-y0)/c, 0, h-1.001f); int i = (int)u, j = (int)v; u -= i; v -= j; const float* q = &d[(size_t)j*w+i]; return (q[0]*(1-u)+q[1]*u)*(1-v)+(q[w]*(1-u)+q[w+1]*u)*v; }
};
template<class T> inline T smoothly(const T& a, const T& b, const T& c, const T& d, float t) { return (b*2.f+(c-a)*t+(a*2.f-b*5.f+c*4.f-d)*(t*t)+(b*3.f-a-c*3.f+d)*(t*t*t))*.5f; }
inline V3 along(const vector<V3>& c, float t) { int n = (int)c.size(); float x = clampf(t, 0, 1)*(n-1); int i = min((int)x, n-2); auto g = [&](int k) { return k < 0 ? c[0]*2.f-c[1] : k >= n ? c[n-1]*2.f-c[n-2] : c[k]; }; return smoothly(g(i-1), g(i), g(i+1), g(i+2), x-i); }
inline P2 along(const Line& c, float t) { int n = (int)c.size(); float x = clampf(t, 0, 1)*(n-1); int i = min((int)x, n-2); auto g = [&](int k) { P2 p = k < 0 ? P2{ c[0].first*2-c[1].first, c[0].second*2-c[1].second } : k >= n ? P2{ c[n-1].first*2-c[n-2].first, c[n-1].second*2-c[n-2].second } : c[k]; return V3(p.first, p.second, 0); }; V3 p = smoothly(g(i-1), g(i), g(i+1), g(i+2), x-i); return { p.x, p.y }; }
inline float along(const vector<float>& c, float t) { int n = (int)c.size(); float x = clampf(t, 0, 1)*(n-1); int i = min((int)x, n-2); return mixf(c[i], c[i+1], x-i); }

// ---- sheets: a surface drawn by a function of u and v (0 to 1), seen from both sides
inline void sheet(int nu, int nv, const Sheet& f, const std::function<int(float,float)>& kind = nullptr, bool round_ = false) {
  int W = nu+1; vector<V3> P((size_t)W*(nv+1)), N(P.size()); float eu = .4f/nu, ev = .4f/nv;
  parallel(nv+1, 2, [&](int j) { for (int i = 0; i <= nu; i++) { float u = (float)i/nu, v = (float)j/nv; auto n = [&](float a, float b) { V3 du = f(round_ ? a+eu : min(a+eu, 1.f), b)-f(round_ ? a-eu : max(a-eu, 0.f), b), dv = f(a, min(b+ev, 1.f))-f(a, max(b-ev, 0.f)); return cross(du, dv); }; V3 m = n(u, v); if (dot(m, m) < 1e-14f) m = n(u, v < .5f ? v+ev*2 : v-ev*2); if (dot(m, m) < 1e-14f) m = V3(0, 1, 0); P[(size_t)j*W+i] = f(u, v); N[(size_t)j*W+i] = unit(m); } });
  u32 b = (u32)world.p.size(); for (size_t i = 0; i < P.size(); i++) point(P[i], N[i]); uint8_t was = mat;
  for (int j = 0; j < nv; j++) for (int i = 0; i < nu; i++) { if (kind) mat = (uint8_t)kind((i+.5f)/nu, (j+.5f)/nv); u32 a = b+j*W+i; tri(a, a+1, a+W+1); tri(a, a+W+1, a+W); } mat = was;
}
// A drawing laid over a sheet: x and y in metres from the point (u0, v0), h above the surface on the side of `out`.
inline Map on(Sheet f, float u0, float v0, V3 out, float turn = 0) {
  const float e = .004f; V3 a = (f(u0+e, v0)-f(u0-e, v0))/(2*e), b = (f(u0, v0+e)-f(u0, v0-e))/(2*e); float su = (a.x < 0 ? -1 : 1)/max(1e-4f, len(a)), sv = (b.y < 0 ? -1 : 1)/max(1e-4f, len(b)), s = dot(cross(a, b), out) < 0 ? -1.f : 1.f, ct = cosf(turn), st = sinf(turn);
  return [=](float x, float y, float h) { float u = u0+(x*ct-y*st)*su, v = v0+(x*st+y*ct)*sv; V3 n = unit(cross(f(u+e, v)-f(u-e, v), f(u, v+e)-f(u, v-e)))*s; return f(u, v)+n*h; };
}
inline Map flat(V3 at, float yaw = 0, float pitch = 0, float roll = 0) { Place p = move(at).in(turnY(yaw)).in(turnX(pitch)).in(turnZ(roll)); return [p](float x, float y, float h) { return p.at(V3(x, y, h)); }; }

// ---- outlines
inline Line oval(float x, float y, float a, float b, float turn = 0, int n = 24, float square = 1) { Line o; for (int i = 0; i < n; i++) { float w = 2*PI*i/n, c = cosf(w), s = sinf(w), X = a*(c < 0 ? -1 : 1)*powf(fabsf(c), square), Y = b*(s < 0 ? -1 : 1)*powf(fabsf(s), square); o.push_back({ x+X*cosf(turn)-Y*sinf(turn), y+X*sinf(turn)+Y*cosf(turn) }); } return o; }
inline Line pointed(float x, float y, float a, float b, float turn = 0, int n = 12) { Line o; for (int s = 0; s < 2; s++) for (int i = 0; i < n; i++) { float t = (float)i/n*2-1; if (s) t = -t; float X = (s ? -1 : 1)*a*(1-t*t), Y = b*t; o.push_back({ x+X*cosf(turn)-Y*sinf(turn), y+X*sinf(turn)+Y*cosf(turn) }); } return o; }
inline Line arched(float x, float y, float w, float h, float rise = -1, int n = 16) { if (rise < 0) rise = min(h, w*.5f); Line o; for (int i = 0; i <= n; i++) { float a = PI*i/n; o.push_back({ x+cosf(a)*w*.5f, y+h-rise+sinf(a)*rise }); } o.push_back({ x-w*.5f, y }); o.push_back({ x+w*.5f, y }); return o; }
inline Line gothic(float x, float y, float w, float h, int n = 9) { Line o; o.push_back({ x+w*.5f, y }); for (int s = 0; s < 2; s++) for (int i = 0; i <= n; i++) { float t = (float)i/n; if (s) t = 1-t; float X = w*.5f*cosf(t*PI*.5f), Y = y+h*(.45f+.55f*powf(sinf(t*PI*.5f), .8f)); if (s && !i) continue; o.push_back({ s ? x-X : x+X, Y }); } o.push_back({ x-w*.5f, y }); return o; }

// ---- windows and nets that follow the surface they lie on
inline void beadOn(const Map& m, const Line& o, float r, float h, uint8_t k = COPPER, int seg = 6) { With w(k); vector<V3> c; vector<float> t; int n = (int)o.size(); for (int i = 0; i <= n; i++) { c.push_back(m(o[i%n].first, o[i%n].second, h)); t.push_back(r); } tube(c, t, seg); }
inline void lineOn(const Map& m, const Line& o, float r, float h, uint8_t k = COPPER, int seg = 5) { With w(k); vector<V3> c; vector<float> t; for (auto& p : o) { c.push_back(m(p.first, p.second, h)); t.push_back(r); } tube(c, t, seg); }
inline void barOn(const Map& m, P2 a, P2 b, float r, float h, uint8_t k = COPPER, int n = 4) { Line o; for (int i = 0; i <= n; i++) { float t = (float)i/n; o.push_back({ mixf(a.first, b.first, t), mixf(a.second, b.second, t) }); } lineOn(m, o, r, h, k, 4); }
inline void paneOn(const Map& m, const Line& o, float h, uint8_t k = PANE, int rings = 3) {
  With w(k); float cx = 0, cy = 0; int n = (int)o.size(); for (auto& p : o) { cx += p.first/n; cy += p.second/n; } u32 b = (u32)world.p.size(); point(m(cx, cy, h)); for (int r = 1; r <= rings; r++) for (auto& p : o) { float t = (float)r/rings; point(m(mixf(cx, p.first, t), mixf(cy, p.second, t), h)); }
  for (int i = 0; i < n; i++) { int j = (i+1)%n; tri(b, b+1+i, b+1+j); for (int r = 1; r < rings; r++) { u32 p = b+1+(r-1)*n, q = p+n; tri(p+i, q+i, q+j); tri(p+i, q+j, p+j); } }
}
inline void plate(const Map& m, const Line& o, float h, float back, uint8_t k) { paneOn(m, o, h, k); With w(k); int n = (int)o.size(); for (int i = 0; i < n; i++) { P2 p = o[i], q = o[(i+1)%n]; quad(m(p.first, p.second, h), m(p.first, p.second, back), m(q.first, q.second, back), m(q.first, q.second, h)); } }      // the same with an edge
inline void bent(size_t from, const Map& m, Place old) { for (size_t i = from; i < world.p.size(); i++) { V3 p = world.p[i]; world.p[i] = old.at(m(p.x, p.y, p.z)); world.n[i*2] = world.n[i*2+1] = 32767; } }
typedef std::function<V3(float,float)> Grain;      // where the drawing of the net is stretched
inline void netOn(const Map& m, const Line& o, float size_, float bar, float thick, float rim, uint8_t k = COPPER, int seed = 3, float cell = .04f, Grain g = nullptr) {      // a net of soft bars, as grown, inside an outline
  float x0, x1, y0, y1; bounds(o, x0, x1, y0, y1); Field d(x0-.2f, y0-.2f, x1+.2f, y1+.2f, .03f, [&](float x, float y) { return within(o, x, y); });
  size_t from = world.p.size(); Place old = put; put = Place{}; { With w(k); net([&](V3 p) { float e = d(p.x, p.y); if (e > .12f) return e; V3 q = g ? g(p.x, p.y) : V3(p.x, p.y, 0); q.z += seed*3.17f; float b = web(q, 1/size_, seed, .30f)-bar*.5f; if (rim > 0) b = smin(b, -e-rim, bar); return max(max(b, e), fabsf(p.z)-thick*.5f)*.8f; }, V3(x0-.05f, y0-.05f, -thick*.5f-.03f), V3(x1+.05f, y1+.05f, thick*.5f+.03f), cell, false); } put = old; bent(from, m, old);
}
inline void fanWindow(const Map& m, float w, float h, float r = .05f, int rays = 5) {      // half round, with a small half round in it
  Line o = arched(0, 0, w, h, h), in = arched(0, 0, w*.5f, h*.55f, h*.55f); paneOn(m, o, .02f); beadOn(m, o, r, .04f); beadOn(m, in, r*.55f, .04f); for (int i = 1; i <= rays; i++) { float a = PI*i/(rays+1); barOn(m, { cosf(a)*w*.25f, sinf(a)*h*.55f }, { cosf(a)*w*.5f, sinf(a)*h }, r*.5f, .04f, COPPER, 2); }
}
inline void wheelWindow(const Map& m, float r, float frame = .08f, int spokes = 12, bool fine = true) {
  paneOn(m, oval(0, 0, r, r, 0, 36), .03f); beadOn(m, oval(0, 0, r, r, 0, 36), frame, .05f, COPPER, 8); if (fine) { beadOn(m, oval(0, 0, r*.80f, r*.80f, 0, 32), frame*.4f, .05f); beadOn(m, oval(0, 0, r*.55f, r*.55f, 0, 28), frame*.4f, .05f); } beadOn(m, oval(0, 0, r*.27f, r*.27f, 0, 18), frame*.5f, .06f);
  for (int i = 0; i < spokes; i++) { float a = 2*PI*(i+.5f)/spokes; barOn(m, { cosf(a)*r*.1f, sinf(a)*r*.1f }, { cosf(a)*r, sinf(a)*r }, frame*.42f, .05f, COPPER, 2); } { With w((uint8_t)COPPER); ball(m(0, 0, .06f), r*.12f, 10); }
}
inline void gem(const Map& m, float w, float h, float r = .045f) { Line o = pointed(0, 0, w*.5f, h*.5f); paneOn(m, o, .035f, PANE, 1); beadOn(m, o, r, .035f, COPPER, 5); }      // a small pointed window

// Scales over a sheet, tip along +v; u goes round. They lie over each other like tiles.
inline void scales(const Sheet& f, int rows, int across, float u0, float u1, float longer, float lift, V3 out, float tip = 1) {
  const int A = 5, B = 4; const float e = .003f; for (int r = 0; r < rows; r++) for (int c = 0; c <= across; c++) { float u = u0+(u1-u0)*(c+(r&1)*.5f)/across, v = max(0.f, (r-.35f)/rows); if (u > u1+.0001f) continue; float du = (u1-u0)/across; V3 p = f(u, v), t = unit(f(u, min(v+e, 1.f))-f(u, max(v-e, 0.f))), s = unit(f(u+e, v)-f(u-e, v)), n = unit(cross(s, t)); if (dot(n, p-f(u+.5f, v)) < 0) n = -n; (void)out;
    float w = len(f(u+du*.5f, v)-f(u-du*.5f, v))*.56f, L = len(f(u, min(v+1.f/rows, 1.f))-f(u, v))*longer; if (v > .97f) L = w*2; float turn_ = dice.in(-.05f, .05f), high = lift*dice.in(.8f, 1.2f); u32 b = (u32)world.p.size();
    for (int i = 0; i <= A; i++) for (int j = 0; j <= B; j++) { float a = (float)i/A, q = (float)j/B*2-1, wide = w*(a < .45f ? 1 : powf(max(0.f, 1-powf((a-.45f)/.55f, 1.6f*tip+.4f)), .62f)); V3 k = p+s*(q*wide+turn_*a*L)+t*((a-.12f)*L)+n*(high*(.25f+a*.9f)+w*.42f*(1-q*q)*sinf(PI*clampf(a*.86f+.10f, 0, 1))-.04f); point(k); }
    for (int i = 0; i < A; i++) for (int j = 0; j < B; j++) { u32 a = b+i*(B+1)+j; tri(a, a+1, a+B+2); tri(a, a+B+2, a+B+1); } }
}
// ---- small things
inline void pinwheel(V3 c, float r, int n = 10, int hand = 1) {      // a copper wheel of bent blades
  With q(move(c), (uint8_t)COPPER); for (int k = 0; k < n; k++) { float a0 = 2*PI*k/n; sheet(4, 9, [=](float u, float v) { float R = r*(.16f+.84f*v), a = a0+hand*1.0f*v*v, w = r*.23f*powf(max(0.f, sinf(PI*clampf(.10f+v*.90f, 0, 1))), .7f), s = u*2-1; V3 d(cosf(a), sinf(a), 0), l(-sinf(a), cosf(a), 0); return d*R+l*(s*w*hand)+V3(0, 0, r*(.10f+.26f*(1-s*s*.8f+s*.35f)*sinf(PI*(.12f+v*.86f)))); }); } ball(V3(0, 0, r*.16f), r*.20f, 12); for (int k = 0; k < 8; k++) ball(V3(cosf(k*PI/4)*r*.17f, sinf(k*PI/4)*r*.17f, r*.30f), r*.05f, 6);
}
inline void corals(V3 at, float h, int n, float spread = .4f) { With m((uint8_t)TRIM); for (int i = 0; i < n; i++) { float a = dice()*2*PI, r = spread*sqrtf(dice()), t = h*dice.in(.45f, 1.f)*(1-.35f*r/spread), k = dice.in(.055f, .085f); V3 p = at+V3(cosf(a)*r, -.1f, sinf(a)*r*.7f), e = p+V3(cosf(a)*r*.55f, t+.1f, sinf(a)*r*.3f); tube({ p, mix(p, e, .5f)+V3(cosf(a)*.03f, 0, 0), e, e+V3(0, .02f, 0) }, { k*.8f, k*.9f, k*1.15f, k*.7f }, 7); } }
inline void berries(V3 at, V3 r, int n, float s = .10f) { With m((uint8_t)FLESH); for (int i = 0; i < n; i++) { V3 d = unit(V3(dice.in(-1, 1), dice.in(-1, 1), dice.in(-.35f, 1))); ball(at+d*r, s*dice.in(.7f, 1.2f), 6); } }
inline void jar(V3 at, float r, float h) { With q(move(at), (uint8_t)SHELL); lathe({ {.01f,0}, {r*1.14f,0}, {r*1.14f,.09f}, {r*1.0f,.10f}, {r,h-r*.9f}, {r*.93f,h-r*.45f}, {r*.72f,h-r*.16f}, {r*.40f,h-.02f}, {.01f,h} }, 18); With b((uint8_t)COPPER); lathe({ {r*1.16f,-.02f}, {r*1.2f,.05f}, {r*1.16f,.12f} }, 18); }
inline void pebble(V3 c, V3 r) { float sd = dice.in(0, 90); With m((uint8_t)ROCK); sheet(12, 8, [=](float u, float v) { float a = u*2*PI, b = (v-.5f)*PI; V3 d(cosf(a)*cosf(b), sinf(b), sinf(a)*cosf(b)); return c+d*r*(1+.55f*noise(d*1.3f+V3(sd))+.22f*noise(d*3.1f+V3(sd))); }, nullptr, true); }
inline void tuft(V3 at, float s, int n) { With m((uint8_t)LEAF); for (int i = 0; i < n; i++) { float a = dice()*2*PI, e = dice.in(.25f, 1.25f), l = s*dice.in(.6f, 1.1f), w = l*.12f; V3 d(cosf(a)*cosf(e), sinf(e), sinf(a)*cosf(e)), b = unit(cross(d, V3(dice.in(-.3f, .3f), 1, 0)))*w, m1 = at+d*(l*.6f)+V3(0, .06f*l, 0), t = at+d*l-V3(0, .12f*l, 0); quad(at-b*.4f, at+b*.4f, m1+b, m1-b); tri(point(m1-b), point(m1+b), point(t)); } }      // a plant with long leaves
// ---- a body drawn by rings: the left and the right point as seen from the front, how deep it is, how far its front hangs
struct Loop { float lx, ly, rx, ry, deep, sag = 0; };
struct Loft {
  vector<V3> l, r, s; Loft() {} Loft(const vector<Loop>& c) { for (auto& k : c) { l.push_back(V3(k.lx, k.ly, 0)); r.push_back(V3(k.rx, k.ry, 0)); s.push_back(V3(k.deep, k.sag, 0)); } }
  V3 at(float a, float t, float out = 0) const { V3 A = along(l, t), B = along(r, t), S = along(s, t), m = (A+B)*.5f, h = (B-A)*.5f; float k = 1+out/max(.15f, (len(h)+S.x)*.5f); return m+h*(sinf(a)*k)+V3(0, S.y*cosf(a), S.x*cosf(a)*k); }      // a: angle from the front
  Sheet sheet(float grow = 0) const { Loft me = *this; return [me, grow](float u, float v) { return me.at(u*2*PI, clampf(v, 0, 1), grow); }; }
  void find(float X, float Y, float& a, float& t) const { float best = 1e9f; for (int i = 0; i <= 100; i++) for (int j = -45; j <= 45; j++) { V3 p = at(j*PI/2/45, i/100.f); float d = sq(p.x-X)+sq(p.y-Y); if (d < best) { best = d; a = j*PI/2/45; t = i/100.f; } } }
  Map map(float X, float Y, float turn = 0, float grow = 0) const { float a = 0, t = 0; find(X, Y, a, t); return on(sheet(grow), a/(2*PI), clampf(t, .01f, .99f), V3(sinf(a), 0, cosf(a)), turn); }      // for a drawing around the point seen at X, Y
};
