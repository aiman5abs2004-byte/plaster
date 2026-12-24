// town.h : the houses of the town as they are on the photographs: storeys, wavy roofs with ribs, open lanterns, carved clouds,
// crags made of blocks, broken walls. Heights are the heights read off the photograph.
#pragma once
#include "feathers.h"
struct At : With { At(float X, float z, float turn = 0) : With(layer(z).in(move(V3(X, 0, 0))).in(turnY(turn))) {} };      // stands on the middle line of a tower
inline void finial(float y, float top) { With m((uint8_t)TRIM); float s = (top-y)/7; lathe({ {s*1.7f,y-.06f}, {s*1.2f,y+s*.8f}, {s*.5f,y+s*1.2f}, {s*1.05f,y+s*2.1f}, {s*1.f,y+s*2.7f}, {s*.35f,y+s*3.4f}, {s*.5f,y+s*3.9f}, {s*.16f,y+s*4.6f}, {.012f,top} }, 9); }
inline void lip(float r, float y, float out = .08f, float h = .14f, uint8_t m_ = TRIM) { With m(m_); lathe({ {r,y-h}, {r+out*.5f,y-h*.6f}, {r+out,y-h*.2f}, {r+out,y+h*.35f}, {r+out*.4f,y+h*.45f}, {r*.9f,y+h*.5f} }, 32); }
inline void turned(uint8_t m_, vector<P2> c, int seg = 32) { With m(m_); if (m_ == TILE) middle[obj] = put.at(V3(0, c[0].second, 0)); lathe(c, seg); }
// A roof of n lobes: between its ribs it bulges, at the ribs its hem hangs down.
struct Roof { float r, y, tall; int n; float hem = .14f, full = 1, turn = 0; bool ribs = true; uint8_t skin = TILE; };
inline void melon(Roof f) {
  const int P = 8, U = 8; int seg = f.n*P; auto at = [&](int j, int i, float out) { float a = f.turn+2*PI*j/seg, l = fabsf(sinf(PI*j/P)), t = max(0, i-1)/(float)U, R = f.r*powf(max(0.f, cosf(t*PI/2)), f.full)*(1+.07f*l*(1-t)), Y = f.y+f.tall*sinf(t*PI/2); if (!i) { R *= 1.05f; Y -= f.hem*(1-l)+.03f; } return V3(sinf(a)*(R+out), Y+out*.4f, cosf(a)*(R+out)); };
  { With m(f.skin); middle[obj] = put.at(V3(0, f.y, 0)); vector<u32> id((seg+1)*(U+2)); for (int j = 0; j <= seg; j++) for (int i = 0; i < U+2; i++) id[j*(U+2)+i] = point(at(j, i, 0)); for (int j = 0; j < seg; j++) for (int i = 0; i <= U; i++) { u32 a = id[j*(U+2)+i], b = id[(j+1)*(U+2)+i], c = id[(j+1)*(U+2)+i+1], d = id[j*(U+2)+i+1]; tri(a, b, c); tri(a, c, d); } }
  With m((uint8_t)TRIM); vector<V3> e; for (int j = 0; j <= seg; j++) e.push_back(at(j, 0, .02f)); tube(e, vector<float>(e.size(), .028f+.018f*f.r), 5); if (f.ribs) for (int k = 0; k < f.n; k++) { vector<V3> c; for (int i = 0; i < U+2; i++) c.push_back(at(k*P, i, .01f)); tube(c, vector<float>(c.size(), .018f+.02f*f.r), 5); }
}
struct Storey { float r, y0, y1; int n = 0; float w = .2f, wb = 0, wt = 0, turn = 0; uint8_t skin = PLASTER; };
inline void storey(Storey s) { With t(move(V3(0, s.y0, 0)).in(turnY(s.turn))); drum(s.r, s.y1-s.y0, s.n, s.w, s.wb-s.y0, s.wt-s.y0, s.skin); }
inline float windowTurn(int n) { return 0; }
inline void posts(float r, float y0, float y1, int n, float thick, float turn = 0) { for (int i = 0; i < n; i++) { float a = turn+2*PI*i/n; With t(move(V3(sinf(a)*r, y0, cosf(a)*r))); column(thick, y1-y0); } }
inline void arcade(float r, float y, int n, float turn, float rise, float thick) { With m((uint8_t)TRIM); for (int k = 0; k < n; k++) { vector<V3> c; for (int i = 0; i <= 8; i++) { float t = i/8.f, a = turn+2*PI*(k+.04f+.92f*t)/n; c.push_back(V3(sinf(a)*r, y+rise*powf(max(0.f, sinf(PI*t)), .7f), cosf(a)*r)); } tube(c, vector<float>(9, thick), 5); } }
// A piece of wall of any outline.
inline void cutout(vector<P2> p, float zf, float zb) {
  float area = 0; int n = (int)p.size(); for (int i = 0; i < n; i++) { P2 a = p[i], b = p[(i+1)%n]; area += a.first*b.second-b.first*a.second; } if (area < 0) std::reverse(p.begin(), p.end());
  vector<u32> f, b; for (auto& q : p) f.push_back(point(V3(q.first, q.second, zf))); for (auto& q : p) b.push_back(point(V3(q.first, q.second, zb))); vector<int> id(n); for (int i = 0; i < n; i++) id[i] = i;
  auto turn = [&](int a, int b, int c) { return (p[b].first-p[a].first)*(p[c].second-p[a].second)-(p[c].first-p[a].first)*(p[b].second-p[a].second); };
  for (int guard = 0; id.size() > 2 && guard < 4000; guard++) { bool cut = false; int m = (int)id.size(); for (int i = 0; i < m && !cut; i++) { int x = id[(i+m-1)%m], y = id[i], z = id[(i+1)%m]; if (turn(x, y, z) <= 1e-7f) continue; bool clear = true; for (int k : id) if (k != x && k != y && k != z && turn(x, y, k) >= 0 && turn(y, z, k) >= 0 && turn(z, x, k) >= 0) { clear = false; break; } if (!clear) continue; tri(f[x], f[y], f[z]); tri(b[x], b[z], b[y]); id.erase(id.begin()+i); cut = true; } if (!cut) id.erase(id.begin()); }
  for (int i = 0; i < n; i++) { int j = (i+1)%n; quad(V3(p[j].first,p[j].second,zf), V3(p[i].first,p[i].second,zf), V3(p[i].first,p[i].second,zb), V3(p[j].first,p[j].second,zb)); }
}
inline vector<P2> with(vector<P2> a, const vector<P2>& b) { a.insert(a.end(), b.begin(), b.end()); return a; }
inline vector<P2> zigzag(P2 a, P2 b, float rise = .3f) { vector<P2> o; int n = max(2, (int)roundf(fabsf(b.second-a.second)/rise)); for (int i = 0; i < n; i++) { float x0 = mixf(a.first, b.first, (float)i/n), x1 = mixf(a.first, b.first, (float)(i+1)/n), y0 = mixf(a.second, b.second, (float)i/n), y1 = mixf(a.second, b.second, (float)(i+1)/n); if (b.second > a.second) { o.push_back({ x0, y1 }); o.push_back({ x1, y1 }); } else { o.push_back({ x0, y0 }); o.push_back({ x1, y0 }); } } return o; }
// A volute of a carved cloud: a flat disc with a dark groove that winds to its middle.
inline void scroll(float X, float Y, float r, float z, int hand = 1, float start = 0, float turns = 1.9f, float thick = .34f) {
  With q(move(V3(X, Y, z))); const int A = 52, R = 11; auto h = [&](float u, float a) { float f = fract(turns*(1-powf(u, 1.18f))-hand*(a-start)/(2*PI)+8); return thick*(.45f+.55f*sqrtf(max(0.f, 1-powf(u, 7.f))))+.17f*r*powf(max(0.f, sinf(PI*f)), .55f)*smooth(1.f, .9f, u); };
  { With m((uint8_t)FLESH); vector<u32> id((A+1)*(R+2)); for (int j = 0; j <= A; j++) for (int i = 0; i < R+2; i++) { float a = 2*PI*j/A, u = min(1.f, powf((float)i/R, .8f)); id[j*(R+2)+i] = point(i > R ? V3(cosf(a)*r, sinf(a)*r, -.45f) : V3(cosf(a)*r*u, sinf(a)*r*u, h(u, a))); } for (int j = 0; j < A; j++) for (int i = 0; i <= R; i++) { u32 a = id[j*(R+2)+i], b = id[j*(R+2)+i+1], c = id[(j+1)*(R+2)+i+1], d = id[(j+1)*(R+2)+i]; tri(a, b, c); tri(a, c, d); } }
  With m((uint8_t)DARK); vector<V3> c; vector<float> w; int n = (int)(34*turns); for (int i = 0; i <= n; i++) { float f = .94f*turns*i/n, u = powf(1-f/turns, 1/1.18f), a = start+hand*2*PI*f; c.push_back(V3(cosf(a)*r*u, sinf(a)*r*u, h(u, a)+.030f*r)); w.push_back((.026f+.036f*r)*mixf(1.15f, .7f, (float)i/n)); } tube(c, w, 5); vector<V3> e; for (int j = 0; j <= A; j++) e.push_back(V3(cosf(2*PI*j/A)*r, sinf(2*PI*j/A)*r, thick*.16f)); tube(e, vector<float>(e.size(), .02f+.012f*r), 5);
}
// A band of a carved cloud along a line, with grooves along it.
inline void ribbon(Line line, vector<float> wide, float z, int grooves = 1, float thick = .30f) {
  line = curve(line); const int N = 34, M = 12; auto width = [&](float t) { float u = t*(wide.size()-1); int i = min((int)u, (int)wide.size()-1), j = min(i+1, (int)wide.size()-1); return mixf(wide[i], wide[j], u-i); };
  auto at = [&](float t, float v, float up) { P2 a = on(line, max(0.f, t-.02f)), b = on(line, min(1.f, t+.02f)), c = on(line, t); float dx = b.first-a.first, dy = b.second-a.second, l = max(1e-5f, hypotf(dx, dy)), w = width(t)*.5f; float f = fract((v+1)*.5f*(grooves+1)*.9999f), hh = thick*(.45f+.55f*sqrtf(max(0.f, 1-powf(fabsf(v), 7.f))))+.22f*w*powf(max(0.f, sinf(PI*f)), .55f); return V3(c.first-dy/l*w*v, c.second+dx/l*w*v, z+(up > -9 ? hh+up : -.4f)); };
  { With m((uint8_t)FLESH); vector<u32> id((N+1)*(M+3)); for (int i = 0; i <= N; i++) for (int j = 0; j < M+3; j++) id[i*(M+3)+j] = point(at((float)i/N, clampf((j-1)/(float)M*2-1, -1, 1), j == 0 || j == M+2 ? -10.f : 0.f)); for (int i = 0; i < N; i++) for (int j = 0; j < M+2; j++) { u32 a = id[i*(M+3)+j], b = id[i*(M+3)+j+1], c = id[(i+1)*(M+3)+j+1], d = id[(i+1)*(M+3)+j]; tri(a, b, c); tri(a, c, d); } }
  With m((uint8_t)DARK); for (int k = 0; k <= grooves+1; k++) { float v = -1+2.f*k/(grooves+1); vector<V3> c; vector<float> w; for (int i = 0; i <= N; i++) { c.push_back(at((float)i/N, v, k == 0 || k == grooves+1 ? -.08f : -.004f)); w.push_back(.042f*min(1.f, width((float)i/N)*2.5f)+.004f); } tube(c, w, 5); }
}
// A crag: lumps of rock broken into blocks, a little layered. `lumps`: middle on the photograph and depth, half its size.
struct Lump { float X, Y, z; V3 r; };
inline void crag(vector<Lump> lumps, float cell = .13f, float strata = .5f, float blocks = 1, uint8_t m_ = ROCK, float big = 1.45f) {
  Free f_; vector<std::pair<V3,V3>> l; V3 lo(INF), hi(-INF); for (auto& q : lumps) { V3 c = spotAt(q.X, q.Y, q.z); l.push_back({ c, q.r }); lo = vmin(lo, c-q.r*1.12f); hi = vmax(hi, c+q.r*1.12f); } float sd = dice.in(0, 60); With m(m_);
  net([&](V3 p) { float d = 1e9f; for (auto& q : l) { V3 e = p-q.first; d = smin(d, mixf(ell(e, q.second), slab(e, q.second*.94f, .45f*min(q.second.x, min(q.second.y, q.second.z))), .5f), .3f); } if (fabsf(d) > 1.1f) return d*.6f;
    V3 w = p+V3(sd)+V3(noise(p*.5f), noise(p*.5f+V3(7.f)), noise(p*.5f+V3(13.f)))*.55f; u32 id = 0; float edge = cells(V3(w.x*.62f, w.y*1.0f, w.z*.62f)/big, 77, &id), lift = (hashu(id^5u)>>8)/16777216.f; d += blocks*(.22f*(1-smooth(.0f, .075f, edge))+.36f*(lift-.5f)*smooth(0, .12f, edge));
    float y = p.y+.3f*noise(w*.3f), step = floorf(y/.40f), f = fract(y/.40f); d += strata*(.26f*noise(V3(w.x*.35f, step*4.7f, w.z*.35f))+.07f*powf(fabsf(f*2-1), 5.f)); d += .17f*fbm(w*.6f, 3)+.045f*ridged(w*2.3f, 2); return d*.58f; }, lo-V3(.4f), hi+V3(.4f), cell);
}
inline void brickArch(const Opening& o, float wide, float zf, float zb, float postTo, bool left = true, bool right = true, float block = .44f) {      // two courses of stones round an arch
  float w = wide*.48f; ring(o, w, zf, zb, postTo, left, right, block); Opening p = o; p.x0 -= w+.02f; p.x1 += w+.02f; if (p.rise >= 0) p.rise += w+.02f; ring(p, wide-w-.02f, zf-.05f, zb, postTo, left, right, block*1.15f);
}
inline void slitLamps(vector<V3> at, float z) { Place keep_ = put; put = Place{}; for (auto& q : at) { V3 p = spotAt(q.x, q.y, z); movingHead(p, p+V3(q.z, -.25f, 1), 1.0f); beams.push_back(p+V3(0,0,.4f)); } put = keep_; }
// A mound of sand or rock inside an outline, highest in its middle.
inline void mound(Line rim, float thick, float soft, uint8_t m_ = SAND, float rough = .1f, float cell = .12f) {
  rim = curve(rim, true, 5); Box2 b = boxOf(rim, .3f); With m(m_); float sd = dice.in(0, 40); net([&](V3 p) { float r = toRim(rim, p.x, p.y); float zz = thick*sqrtf(clampf(-r/soft, 0, 1)); return max(max(r, p.z-zz), -p.z-.7f)*.55f+rough*fbm(V3(p.x*.7f+sd, p.y*.7f, p.z*.7f), 3); }, V3(b.x0, b.y0, -.9f), V3(b.x1, b.y1, thick+.4f), cell);
}
// Steps seen from their front, as they are on the photograph: for some heights, from the lowest up, where a step begins and
// where it ends. `z0`: how deep the lowest one lies, `z1`: the highest.
inline void flight(vector<V3> at, float z0, float z1, float rise = .18f, float deep = 1.2f, uint8_t m_ = FLESH) {
  With m(m_); float lo = at.front().x, hi = at.back().x; int n = max(2, (int)roundf((hi-lo)/rise)); float h = (hi-lo)/n; auto end = [&](float y, int k) { size_t i = 0; while (i+2 < at.size() && y > at[i+1].x) i++; return mixf(at[i][k], at[i+1][k], clampf((y-at[i].x)/(at[i+1].x-at[i].x), 0, 1)); };
  for (int i = 0; i < n; i++) { float y = lo+h*(i+1), l = end(y, 1)+dice.in(-.04f,.04f), r = end(y, 2)+dice.in(-.04f,.04f); With q(layer(mixf(z0, z1, (i+.5f)/n))); stone(V3(l, y-h*.42f, -deep), V3(r, y+dice.in(-.012f,.012f), .05f), .008f, .016f); box(V3(l+.03f, y-h*1.3f, -deep), V3(r-.03f, y-h*.42f, 0)); }
}
