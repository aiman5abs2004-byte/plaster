// floating.h : everything stands on something. `settle` sets each loose piece against what is behind it, seen from the
// eye, so that its place in the picture stays the same; what has nothing behind it gets a stem or a rod, as on the real
// stage. FLOATS=<metres> only looks, and names whatever is still not joined with the ground.
#pragma once
#include "place.h"
#include <map>
#include <mutex>
uint8_t hold[4096];      // for each part: 0 = may be moved back, 1 = grows on a stem, 2 = is left as it is
bool settles = false;
struct Joined { vector<u32> up; Joined(size_t n) : up(n) { for (size_t i = 0; i < n; i++) up[i] = (u32)i; } u32 root(u32 a) { while (up[a] != a) { up[a] = up[up[a]]; a = up[a]; } return a; } void join(u32 a, u32 b) { a = root(a); b = root(b); if (a != b) up[max(a, b)] = min(a, b); } };
// Joins the points of all pieces that touch or lie closer than `gap`. Needs the tree.
inline Joined touching(float gap, u32& ground) {
  size_t T = world.tris(); Joined j(world.p.size()); for (size_t i = 0; i < T; i++) { j.join(world.t[i*3], world.t[i*3+1]); j.join(world.t[i*3], world.t[i*3+2]); }
  vector<u32> piece(T), count(world.p.size()), seen(world.p.size()), pick; for (size_t i = 0; i < T; i++) count[piece[i] = j.root(world.t[i*3])]++;
  for (size_t i = 0; i < T; i++) { u32 a = piece[i], step = max(1u, count[a]/900); if (seen[a]++%step == 0) pick.push_back((u32)i); }
  vector<std::pair<u32,u32>> touch; std::mutex lock; parallel(((int)pick.size()+255)/256, 1, [&](int b) { vector<std::pair<u32,u32>> mine; for (int q = b*256; q < min((int)pick.size(), b*256+256); q++) { u32 i = pick[q], me = piece[i]; V3 v[3] = { world.p[world.t[i*3]], world.p[world.t[i*3+1]], world.p[world.t[i*3+2]] };
      auto go = [&](V3 o, V3 d, float far_) { V3 at = o-d*.002f; float left = far_+.002f; for (int k = 0; k < 7 && left > 0; k++) { Hit h; if (!nearest(at, d, h, left)) return; if (piece[h.tri] != me) mine.push_back({ me, piece[h.tri] }); at = at+d*(h.t+.0005f); left -= h.t+.0005f; } };
      for (int k = 0; k < 3; k++) { V3 e = v[(k+1)%3]-v[k]; float l = len(e); if (l > 1e-4f) go(v[k], e/l, l); } V3 m = (v[0]+v[1]+v[2])/3.f; for (V3 o : { v[0], m }) for (int a = 0; a < 6; a++) { float s = a&1 ? 1.f : -1.f; go(o, V3(a/2 == 0 ? s : 0, a/2 == 1 ? s : 0, a/2 == 2 ? s : 0), gap); } }
    std::sort(mine.begin(), mine.end()); mine.erase(std::unique(mine.begin(), mine.end()), mine.end()); std::lock_guard<std::mutex> hold_(lock); touch.insert(touch.end(), mine.begin(), mine.end()); });
  for (auto& q : touch) j.join(q.first, q.second);
  ground = 0; for (size_t i = 0; i < T; i++) if (world.mat[i] == GROUND) ground = j.root(world.t[i*3]); return j;
}
struct Loose { V3 lo = V3(INF), hi = V3(-INF), sum; int n = 0, leaf = 0; uint16_t o = 0; uint8_t m = 0; V3 middle() const { return sum/(float)(3*n); } bool light() const { return m == LED || m == GLOW || m == VOID_; } };
inline std::map<u32, Loose> looseOnes(Joined& j, u32 ground) { std::map<u32, Loose> all; for (size_t i = 0; i < world.tris(); i++) { u32 a = j.root(world.t[i*3]); if (a == ground) continue; auto& l = all[a]; for (int k = 0; k < 3; k++) { V3 p = world.p[world.t[i*3+k]]; l.lo = vmin(l.lo, p); l.hi = vmax(l.hi, p); l.sum = l.sum+p; } l.n++; l.o = world.obj[i]; l.m = world.mat[i]; if (l.m == LEAF) l.leaf++; } return all; }
// The way from here to the first thing that is joined with the ground.
inline float toFirm(Joined& j, u32 ground, V3 at, V3 d, float far_) { float gone = 0; for (int k = 0; k < 60; k++) { Hit h; if (!nearest(at, d, h, far_-gone)) return INF; gone += h.t+.0005f; if (j.root(world.t[h.tri*3]) == ground) return gone; at = at+d*(h.t+.0005f); } return INF; }
inline void settle() {
  double t0 = seconds(); int crumbs = 0, moved = 0, tied = 0, lost = 0; float most = 0; const V3 eye(0, UP, EYE);
  for (int round = 0; round < 3; round++) {
    tree = Tree{}; tree.build(); u32 ground; Joined j = touching(.10f, ground); auto loose = looseOnes(j, ground); size_t T = world.tris();
    { std::map<u32, float> far_; std::map<u32, bool> drop; for (auto& q : loose) { auto& l = q.second; if (l.light() || l.leaf == l.n || hold[l.o] == 2) continue; if (l.n <= 2 || (l.n < 150 && len(l.hi-l.lo) < .8f && l.m != LAMP && l.m != DARK)) drop[q.first] = true; else if (hold[l.o] == 0 && round < 2) far_[q.first] = INF; }
      vector<u32> own(world.p.size()); for (size_t i = 0; i < own.size(); i++) own[i] = j.root((u32)i);
      for (size_t i = 0; i < T; i++) { auto f = far_.find(own[world.t[i*3]]); if (f == far_.end()) continue; for (int k = 0; k < 3; k++) { V3 p = world.p[world.t[i*3+k]], d = p-eye; float l = len(d), g = toFirm(j, ground, p, d/l, min(3.2f, f->second*l)); if (g < INF) f->second = min(f->second, g/l); } }
      for (auto& f : far_) if (f.second < INF) { moved++; most = max(most, f.second*EYE); }
      for (size_t i = 0; i < own.size(); i++) { auto f = far_.find(own[i]); if (f != far_.end() && f->second < INF) world.p[i] = eye+(world.p[i]-eye)*(1+f->second+.0003f); }
      if (drop.size()) { size_t o = 0; for (size_t i = 0; i < T; i++) { if (drop.count(own[world.t[i*3]])) continue; for (int k = 0; k < 3; k++) world.t[o*3+k] = world.t[i*3+k]; world.mat[o] = world.mat[i]; world.obj[o] = world.obj[i]; o++; } world.t.resize(o*3); world.mat.resize(o); world.obj.resize(o); crumbs += (int)drop.size(); for (auto& q : drop) loose.erase(q.first); }
      if (round < 2) continue; if (drop.size()) { tree = Tree{}; tree.build(); } }
    vector<V3> ways; for (int i = 0; i < 1400; i++) { float z = 1-2*(i+.5f)/1400, a = i*2.39996323f, r = sqrtf(1-z*z); V3 d(cosf(a)*r, sinf(a)*r, z); if (d.z < .3f) ways.push_back(d); }
    auto nearestFirm = [&](V3 c, V3& way) { float best = 14; for (auto& d : ways) { float g = toFirm(j, ground, c, d, best); if (g < best) { best = g; way = d; } } return best; };
    vector<std::pair<float, u32>> order; for (auto& q : loose) { auto& l = q.second; if (l.light() || l.leaf == l.n || hold[l.o] == 2) continue; V3 w; order.push_back({ nearestFirm(l.middle(), w), q.first }); } std::sort(order.begin(), order.end());
    put = Place{}; part(); vector<u32> own(world.p.size()); for (size_t i = 0; i < own.size(); i++) own[i] = j.root((u32)i); T = world.tris();
    for (auto& q : order) { auto& l = loose[q.second]; V3 mid = l.middle(), c = mid, w; float near_ = INF; for (size_t i = 0; i < T; i++) { u32 a = world.t[i*3]; if (own[a] == q.second && len(world.p[a]-mid) < near_) { near_ = len(world.p[a]-mid); c = world.p[a]; } } float g = nearestFirm(c, w); if (g >= 14) { lost++; continue; } bool stem = hold[l.o] == 1; V3 e = c+w*(g+.07f); With m((uint8_t)(stem ? WOOD : DARK)); if (stem) { V3 a = c+w*(g*.35f)+V3(0,-.10f*g,-.05f*g), b = c+w*(g*.7f)+V3(0,-.11f*g,-.04f*g); tube({ c, a, b, e }, { .035f, .045f, .05f, .055f }, 6); } else rod(c, e, .032f, 5); j.join(q.second, ground); if (j.root(q.second) != ground) ground = j.root(q.second); tied++; }
  }
  tree = Tree{}; printf("settled: %d crumbs taken away, %d pieces moved back (at most %.2f m), %d on stems and rods, %d without anything near, %.1f s\n", crumbs, moved, most, tied, lost, seconds()-t0);
}
// Takes the crumbs away: bits of a hand's size that touch nothing, as the nets of the rocks leave them.
inline void sweep() {
  double t0 = seconds(); tree = Tree{}; tree.build(); u32 ground; Joined j = touching(.10f, ground); auto loose = looseOnes(j, ground); std::map<u32, bool> drop; size_t o = 0, T = world.tris();
  for (auto& q : loose) { auto& l = q.second; if (!l.light() && l.leaf != l.n && l.m != LAMP && l.m != DARK && hold[l.o] != 2 && (l.n <= 2 || (l.n < 150 && len(l.hi-l.lo) < .8f))) drop[q.first] = true; }
  for (size_t i = 0; i < T; i++) { if (drop.count(j.root(world.t[i*3]))) continue; for (int k = 0; k < 3; k++) world.t[o*3+k] = world.t[i*3+k]; world.mat[o] = world.mat[i]; world.obj[o] = world.obj[i]; o++; }
  world.t.resize(o*3); world.mat.resize(o); world.obj.resize(o); tree = Tree{}; printf("swept: %zu crumbs with %zu triangles, %.1f s\n", drop.size(), T-o, seconds()-t0);
}
inline void findFloating(float gap) {
  double t0 = seconds(); u32 ground; Joined j = touching(gap, ground); auto loose = looseOnes(j, ground); int leaves_ = 0, lights = 0, left = 0; size_t all = 0; for (auto& q : loose) { auto& l = q.second; if (l.leaf == l.n) { leaves_++; continue; } if (l.light()) { lights++; continue; } left++; all += l.n; float a = K(l.lo.z), b = K(l.hi.z), k = (a+b)*.5f; printf("  part %3d  X %6.2f..%6.2f  Y %5.2f..%5.2f  z %6.2f..%6.2f  %5d triangles\n", l.o, l.lo.x/k, l.hi.x/k, UP+(l.lo.y-UP)/k, UP+(l.hi.y-UP)/k, l.lo.z, l.hi.z, l.n); }
  printf("floating: %d pieces with %zu of %zu triangles (besides %d leaves and %d lights), gap %.2f m, %.1f s\n", left, all, world.tris(), leaves_, lights, gap, seconds()-t0);
}
