// core.h : vectors, noise, the triangle store, a wide tree over it for fast rays, and threads.
#pragma once
#define NOMINMAX
#include <windows.h>
#undef small
#undef near
#undef far
#include <immintrin.h>
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <string>
#include <thread>
#include <vector>
#include <chrono>
using std::vector; using std::max; using std::min;
typedef uint32_t u32;
#ifndef PART_T      // how a part is numbered: a city has more of them than a stage
#define PART_T uint16_t
#endif
const float PI = 3.14159265f, INF = 1e30f;
struct V3 { float x, y, z; V3() : x(0), y(0), z(0) {} V3(float a, float b, float c) : x(a), y(b), z(c) {} explicit V3(float a) : x(a), y(a), z(a) {} float operator[](int i) const { return (&x)[i]; } float& operator[](int i) { return (&x)[i]; } };
inline V3 operator+(V3 a, V3 b) { return V3(a.x+b.x, a.y+b.y, a.z+b.z); } inline V3 operator-(V3 a, V3 b) { return V3(a.x-b.x, a.y-b.y, a.z-b.z); } inline V3 operator-(V3 a) { return V3(-a.x, -a.y, -a.z); }
inline V3 operator*(V3 a, float s) { return V3(a.x*s, a.y*s, a.z*s); } inline V3 operator*(float s, V3 a) { return a*s; } inline V3 operator*(V3 a, V3 b) { return V3(a.x*b.x, a.y*b.y, a.z*b.z); } inline V3 operator/(V3 a, float s) { return a*(1/s); } inline V3 operator/(V3 a, V3 b) { return V3(a.x/b.x, a.y/b.y, a.z/b.z); }
inline V3& operator+=(V3& a, V3 b) { a = a+b; return a; }
inline float dot(V3 a, V3 b) { return a.x*b.x+a.y*b.y+a.z*b.z; } inline V3 cross(V3 a, V3 b) { return V3(a.y*b.z-a.z*b.y, a.z*b.x-a.x*b.z, a.x*b.y-a.y*b.x); }
inline float len(V3 a) { return sqrtf(dot(a, a)); } inline V3 unit(V3 a) { float l = len(a); return l > 1e-20f ? a/l : V3(0, 1, 0); }
inline V3 vmin(V3 a, V3 b) { return V3(min(a.x,b.x), min(a.y,b.y), min(a.z,b.z)); } inline V3 vmax(V3 a, V3 b) { return V3(max(a.x,b.x), max(a.y,b.y), max(a.z,b.z)); } inline V3 vabs(V3 a) { return V3(fabsf(a.x), fabsf(a.y), fabsf(a.z)); }
inline float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; } inline float mixf(float a, float b, float t) { return a+(b-a)*t; } inline V3 mix(V3 a, V3 b, float t) { return a+(b-a)*t; }
inline float smooth(float a, float b, float x) { float t = clampf((x-a)/(b-a), 0, 1); return t*t*(3-2*t); } inline float fract(float x) { return x-floorf(x); } inline float sq(float x) { return x*x; }
inline V3 rotY(V3 p, float a) { float c = cosf(a), s = sinf(a); return V3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z); } inline V3 rotX(V3 p, float a) { float c = cosf(a), s = sinf(a); return V3(p.x, c*p.y-s*p.z, s*p.y+c*p.z); } inline V3 rotZ(V3 p, float a) { float c = cosf(a), s = sinf(a); return V3(c*p.x-s*p.y, s*p.x+c*p.y, p.z); }

// ---- chance and noise
inline u32 hashu(u32 x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
inline float hash1(int x, int y = 0, int z = 0, int s = 0) { return (hashu((u32)x*73856093u ^ hashu((u32)y*19349663u ^ hashu((u32)z*83492791u ^ (u32)s*2654435761u))) >> 8)*(1/16777216.f); }
struct Rng { u32 s; Rng(u32 seed = 1) : s(hashu(seed)|1) {} float operator()() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (s >> 8)*(1/16777216.f); } float in(float a, float b) { return a+(b-a)*(*this)(); } };
inline float noise(V3 p) {      // values, smooth, -1 to 1
  int x = (int)floorf(p.x), y = (int)floorf(p.y), z = (int)floorf(p.z); float fx = p.x-x, fy = p.y-y, fz = p.z-z;
  auto g = [&](int i, int j, int k) { u32 h = hashu((u32)(x+i)*73856093u ^ (u32)(y+j)*19349663u ^ (u32)(z+k)*83492791u)&15; float u = fx-i, v = fy-j, w = fz-k; float a = h < 8 ? u : v, b = h < 4 ? v : h == 12 || h == 14 ? u : w; return ((h&1) ? -a : a)+((h&2) ? -b : b); };
  auto f = [](float t) { return t*t*t*(t*(t*6-15)+10); }; float u = f(fx), v = f(fy), w = f(fz);
  return mixf(mixf(mixf(g(0,0,0), g(1,0,0), u), mixf(g(0,1,0), g(1,1,0), u), v), mixf(mixf(g(0,0,1), g(1,0,1), u), mixf(g(0,1,1), g(1,1,1), u), v), w);
}
inline float fbm(V3 p, int oct = 4) { float s = 0, a = .5f; for (int i = 0; i < oct; i++) { s += a*noise(p); p = p*2.03f+V3(17.1f, 9.2f, 5.7f); a *= .5f; } return s; }
inline float ridged(V3 p, int oct = 4) { float s = 0, a = .5f; for (int i = 0; i < oct; i++) { s += a*(1-2*fabsf(noise(p))); p = p*2.07f+V3(7.1f, 19.2f, 3.7f); a *= .5f; } return s; }
// Cells: the distance to the nearest border between two of them, and which cell it is.
inline float cells(V3 p, int seed, u32* id = nullptr, float* centre = nullptr) {
  int X = (int)floorf(p.x), Y = (int)floorf(p.y), Z = (int)floorf(p.z); V3 best; float d1 = 1e9f; u32 name = 0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int x = X+i, y = Y+j, z = Z+k; V3 c(x+hash1(x,y,z,seed), y+hash1(x,y,z,seed+1), z+hash1(x,y,z,seed+2)); V3 r = c-p; float d = dot(r, r); if (d < d1) { d1 = d; best = r; name = hashu((u32)x*31u ^ hashu((u32)y*17u ^ (u32)z*101u)); } }
  float e = 1e9f;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int x = X+i, y = Y+j, z = Z+k; V3 c(x+hash1(x,y,z,seed), y+hash1(x,y,z,seed+1), z+hash1(x,y,z,seed+2)); V3 r = c-p, w = r-best; float l = dot(w, w); if (l > 1e-6f) e = min(e, dot((best+r)*.5f, w/sqrtf(l))); }
  if (id) *id = name; if (centre) *centre = sqrtf(d1); return e;
}

// ---- threads: below normal, so the PC stays usable
inline int workers() { static int n = getenv("THREADS") ? atoi(getenv("THREADS")) : max(2, (int)std::thread::hardware_concurrency()-3); return n; }
template<class F> void parallel(int count, int grain, F f) {
  std::atomic<int> next{0}; vector<std::thread> all; int n = min(workers(), (count+grain-1)/grain);
  auto work = [&] { SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_BELOW_NORMAL); for (;;) { int a = next.fetch_add(grain); if (a >= count) break; for (int i = a; i < min(count, a+grain); i++) f(i); } };
  if (n <= 1) { for (int i = 0; i < count; i++) f(i); return; } for (int i = 0; i < n; i++) all.emplace_back(work); for (auto& t : all) t.join();
}
inline double seconds() { static auto t0 = std::chrono::steady_clock::now(); return std::chrono::duration<double>(std::chrono::steady_clock::now()-t0).count(); }

// ---- the triangles
struct World { vector<V3> p; vector<int16_t> n; vector<u32> t; vector<uint8_t> mat; vector<PART_T> obj; size_t tris() const { return mat.size(); } } world;      // n: two numbers for each point, the soft normal; 32767,32767 = flat
inline void packNormal(V3 n, int16_t* o) { float s = fabsf(n.x)+fabsf(n.y)+fabsf(n.z); float x = n.x/s, y = n.y/s; if (n.z < 0) { float a = (1-fabsf(y))*(x >= 0 ? 1 : -1), b = (1-fabsf(x))*(y >= 0 ? 1 : -1); x = a; y = b; } o[0] = (int16_t)(clampf(x,-1,1)*32000); o[1] = (int16_t)(clampf(y,-1,1)*32000); }
inline V3 openNormal(const int16_t* o) { float x = o[0]/32000.f, y = o[1]/32000.f, z = 1-fabsf(x)-fabsf(y); if (z < 0) { float a = (1-fabsf(y))*(x >= 0 ? 1 : -1), b = (1-fabsf(x))*(y >= 0 ? 1 : -1); x = a; y = b; } return unit(V3(x, y, z)); }

// ---- the tree: eight children side by side, triangles eight at a time
struct alignas(32) Node { float lo[3][8], hi[3][8]; u32 child[8]; };      // child: 0 = none, top bit = leaf (27 bits first pack, 4 bits packs)
struct alignas(32) Pack { float v[3][8], e1[3][8], e2[3][8]; u32 id[8]; };
struct Hit { float t = INF, u = 0, v = 0; u32 tri = ~0u; };
struct Tree {
  vector<Node> nodes; vector<Pack> packs; struct Ref { V3 lo, hi; u32 id; };
  struct Two { V3 lo, hi; int a, b; int first, count; }; vector<Two> two;
  static float area(V3 lo, V3 hi) { V3 d = hi-lo; return d.x*d.y+d.y*d.z+d.z*d.x; }
  int split(vector<Ref>& r, int first, int count) {
    int me = (int)two.size(); two.emplace_back(); V3 lo(INF), hi(-INF), clo(INF), chi(-INF); for (int i = first; i < first+count; i++) { lo = vmin(lo, r[i].lo); hi = vmax(hi, r[i].hi); V3 c = r[i].lo+r[i].hi; clo = vmin(clo, c); chi = vmax(chi, c); }
    two[me].lo = lo; two[me].hi = hi; two[me].first = first; two[me].count = count; two[me].a = -1; if (count <= 8) return me;
    const int B = 16; float best = INF; int axis = -1, cut = 0;
    for (int a = 0; a < 3; a++) { float w = chi[a]-clo[a]; if (w < 1e-7f) continue; V3 bl[B], bh[B]; int bn[B] = {}; for (int b = 0; b < B; b++) { bl[b] = V3(INF); bh[b] = V3(-INF); }
      for (int i = first; i < first+count; i++) { int b = min(B-1, (int)((r[i].lo[a]+r[i].hi[a]-clo[a])/w*B)); bn[b]++; bl[b] = vmin(bl[b], r[i].lo); bh[b] = vmax(bh[b], r[i].hi); }
      float right[B]; V3 l(INF), h(-INF); int n = 0; for (int b = B-1; b > 0; b--) { l = vmin(l, bl[b]); h = vmax(h, bh[b]); n += bn[b]; right[b] = n ? area(l, h)*n : 0; }
      l = V3(INF); h = V3(-INF); n = 0; for (int b = 0; b < B-1; b++) { l = vmin(l, bl[b]); h = vmax(h, bh[b]); n += bn[b]; if (!n || n == count) continue; float c = area(l, h)*n+right[b+1]; if (c < best) { best = c; axis = a; cut = b; } } }
    int mid; if (axis < 0) mid = first+count/2; else { float w = chi[axis]-clo[axis]; mid = (int)(std::partition(r.begin()+first, r.begin()+first+count, [&](const Ref& x) { return min(B-1, (int)((x.lo[axis]+x.hi[axis]-clo[axis])/w*B)) <= cut; })-r.begin()); if (mid == first || mid == first+count) mid = first+count/2; }
    int a = split(r, first, mid-first), b = split(r, mid, first+count-mid); two[me].a = a; two[me].b = b; return me;
  }
  u32 flat(vector<Ref>& r, int at) {
    Two& t = two[at]; if (t.a < 0) { u32 first = (u32)packs.size(); Pack k; memset(&k, 0, sizeof k); for (int i = 0; i < 8; i++) k.id[i] = ~0u; for (int i = 0; i < t.count; i++) { u32 id = r[t.first+i].id; V3 v = world.p[world.t[id*3]], e1 = world.p[world.t[id*3+1]]-v, e2 = world.p[world.t[id*3+2]]-v; for (int a = 0; a < 3; a++) { k.v[a][i] = v[a]; k.e1[a][i] = e1[a]; k.e2[a][i] = e2[a]; } k.id[i] = id; } packs.push_back(k); return 0x80000000u|first; }
    vector<int> open{t.a, t.b}; while (open.size() < 8) { int big = -1; float most = -1; for (int i = 0; i < (int)open.size(); i++) if (two[open[i]].a >= 0) { float a = area(two[open[i]].lo, two[open[i]].hi); if (a > most) { most = a; big = i; } } if (big < 0) break; int n = open[big]; open[big] = two[n].a; open.push_back(two[n].b); }
    u32 me = (u32)nodes.size(); nodes.emplace_back(); Node n; memset(&n, 0, sizeof n); for (int i = 0; i < 8; i++) for (int a = 0; a < 3; a++) { n.lo[a][i] = i < (int)open.size() ? two[open[i]].lo[a] : INF; n.hi[a][i] = i < (int)open.size() ? two[open[i]].hi[a] : -INF; }
    for (int i = 0; i < (int)open.size(); i++) n.child[i] = flat(r, open[i]); nodes[me] = n; return me;
  }
  void build() { size_t n = world.tris(); vector<Ref> r(n); for (size_t i = 0; i < n; i++) { V3 a = world.p[world.t[i*3]], b = world.p[world.t[i*3+1]], c = world.p[world.t[i*3+2]]; r[i].lo = vmin(a, vmin(b, c)); r[i].hi = vmax(a, vmax(b, c)); r[i].id = (u32)i; } two.reserve(n/2); nodes.reserve(n/16); packs.reserve(n/4); split(r, 0, (int)n); flat(r, 0); two = {}; }
  template<bool any> bool cast(V3 o, V3 d, float tmax, Hit& h) const {
    V3 inv(1/(fabsf(d.x) < 1e-12f ? 1e-12f : d.x), 1/(fabsf(d.y) < 1e-12f ? 1e-12f : d.y), 1/(fabsf(d.z) < 1e-12f ? 1e-12f : d.z)); __m256 ox = _mm256_set1_ps(o.x), oy = _mm256_set1_ps(o.y), oz = _mm256_set1_ps(o.z), ix = _mm256_set1_ps(inv.x), iy = _mm256_set1_ps(inv.y), iz = _mm256_set1_ps(inv.z), dx = _mm256_set1_ps(d.x), dy = _mm256_set1_ps(d.y), dz = _mm256_set1_ps(d.z);
    struct Todo { u32 n; float t; } stack[256]; int top = 0; stack[top++] = { 0, 0 }; float limit = tmax; bool found = false; const int sx = d.x < 0, sy = d.y < 0, sz = d.z < 0;
    while (top) { Todo now = stack[--top]; if (now.t > limit) continue;
      if (now.n&0x80000000u) { const Pack& k = packs[now.n&0x7fffffffu]; __m256 e1x = _mm256_load_ps(k.e1[0]), e1y = _mm256_load_ps(k.e1[1]), e1z = _mm256_load_ps(k.e1[2]), e2x = _mm256_load_ps(k.e2[0]), e2y = _mm256_load_ps(k.e2[1]), e2z = _mm256_load_ps(k.e2[2]);
        __m256 px = _mm256_fmsub_ps(dy, e2z, _mm256_mul_ps(dz, e2y)), py = _mm256_fmsub_ps(dz, e2x, _mm256_mul_ps(dx, e2z)), pz = _mm256_fmsub_ps(dx, e2y, _mm256_mul_ps(dy, e2x)); __m256 det = _mm256_fmadd_ps(e1x, px, _mm256_fmadd_ps(e1y, py, _mm256_mul_ps(e1z, pz))); __m256 id = _mm256_div_ps(_mm256_set1_ps(1), det);
        __m256 tx = _mm256_sub_ps(ox, _mm256_load_ps(k.v[0])), ty = _mm256_sub_ps(oy, _mm256_load_ps(k.v[1])), tz = _mm256_sub_ps(oz, _mm256_load_ps(k.v[2])); __m256 u = _mm256_mul_ps(_mm256_fmadd_ps(tx, px, _mm256_fmadd_ps(ty, py, _mm256_mul_ps(tz, pz))), id);
        __m256 qx = _mm256_fmsub_ps(ty, e1z, _mm256_mul_ps(tz, e1y)), qy = _mm256_fmsub_ps(tz, e1x, _mm256_mul_ps(tx, e1z)), qz = _mm256_fmsub_ps(tx, e1y, _mm256_mul_ps(ty, e1x)); __m256 v = _mm256_mul_ps(_mm256_fmadd_ps(dx, qx, _mm256_fmadd_ps(dy, qy, _mm256_mul_ps(dz, qz))), id); __m256 t = _mm256_mul_ps(_mm256_fmadd_ps(e2x, qx, _mm256_fmadd_ps(e2y, qy, _mm256_mul_ps(e2z, qz))), id);
        __m256 zero = _mm256_setzero_ps(), ok = _mm256_and_ps(_mm256_and_ps(_mm256_cmp_ps(u, zero, _CMP_GE_OQ), _mm256_cmp_ps(v, zero, _CMP_GE_OQ)), _mm256_and_ps(_mm256_cmp_ps(_mm256_add_ps(u, v), _mm256_set1_ps(1), _CMP_LE_OQ), _mm256_and_ps(_mm256_cmp_ps(t, _mm256_set1_ps(1e-4f), _CMP_GT_OQ), _mm256_cmp_ps(t, _mm256_set1_ps(limit), _CMP_LT_OQ))));
        int m = _mm256_movemask_ps(ok); if (!m) continue; alignas(32) float T[8], U[8], W[8]; _mm256_store_ps(T, t); if (any) { for (int i = 0; i < 8; i++) if (m>>i&1 && k.id[i] != ~0u) return true; continue; } _mm256_store_ps(U, u); _mm256_store_ps(W, v);
        for (int i = 0; i < 8; i++) if (m>>i&1 && k.id[i] != ~0u && T[i] < limit) { limit = T[i]; h.t = T[i]; h.u = U[i]; h.v = W[i]; h.tri = k.id[i]; found = true; } continue; }
      const Node& n = nodes[now.n]; __m256 a = _mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(sx ? n.hi[0] : n.lo[0]), ox), ix), b = _mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(sx ? n.lo[0] : n.hi[0]), ox), ix); a = _mm256_max_ps(a, _mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(sy ? n.hi[1] : n.lo[1]), oy), iy)); b = _mm256_min_ps(b, _mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(sy ? n.lo[1] : n.hi[1]), oy), iy)); a = _mm256_max_ps(a, _mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(sz ? n.hi[2] : n.lo[2]), oz), iz)); b = _mm256_min_ps(b, _mm256_mul_ps(_mm256_sub_ps(_mm256_load_ps(sz ? n.lo[2] : n.hi[2]), oz), iz));
      a = _mm256_max_ps(a, _mm256_setzero_ps()); b = _mm256_min_ps(b, _mm256_set1_ps(limit)); int m = _mm256_movemask_ps(_mm256_cmp_ps(a, _mm256_mul_ps(b, _mm256_set1_ps(1.0000005f)), _CMP_LE_OQ)); if (!m) continue; alignas(32) float A[8]; _mm256_store_ps(A, a);
      int from = top; while (m) { unsigned long i; _BitScanForward(&i, m); m &= m-1; Todo x = { n.child[i], A[i] }; if (any) { stack[top++] = x; continue; } int j = top++; while (j > from && stack[j-1].t < x.t) { stack[j] = stack[j-1]; j--; } stack[j] = x; } }
    return found; }
} tree;
inline bool nearest(V3 o, V3 d, Hit& h, float tmax = INF) { return tree.cast<false>(o, d, tmax, h); } inline bool blocked(V3 o, V3 d, float tmax) { Hit h; return tree.cast<true>(o, d, tmax, h); }
