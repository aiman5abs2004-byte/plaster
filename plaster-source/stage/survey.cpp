// survey.cpp : from which places, and looking which way, is each board of the square seen? Used to choose the shots (cover.py).
// survey.exe <from d> <to d> <file> : for every place where somebody could stand on a grid, and 36 directions, what a window of 2560 x 1080 points
// that shows 1.2 m to either side for one metre ahead would show. The file holds for every view four floats (x, y, d, direction) and then for
// every board two bytes: how much of it is in the window (255 is all of it), and how many points it covers there (the root, 255 is 65025).
#include <mutex>
#include "c_tower.h"
#include "c_right.h"
#include "c_back.h"
#include "c_street.h"
#include "c_north.h"
#include "speed.h"
int main(int n, char** v) {
  allCores(); looks(); seconds(); for (auto f : { tower, condo, north1500, three, paramount, five, southTower, knickerbocker, stepped, crystal, houses, beyond, street, northern }) { put = Place{}; mat = CAST; obj = 0; f(); } tree.build(); printf("built %.1f s, %zu boards\n", seconds(), boards.size());
  const float from = n > 2 ? atof(v[1]) : -430, to = n > 2 ? atof(v[2]) : 130; const char* name = n > 3 ? v[3] : "out/survey.bin"; const size_t B = boards.size(); vector<float> area(B);
  for (size_t b = 0; b < B; b++) area[b] = boards[b].round ? boards[b].r*(boards[b].a1-boards[b].a0)*boards[b].v.y : sqrtf(dot(boards[b].u, boards[b].u)*dot(boards[b].v, boards[b].v));
  // Is a board turned to a wall, or does something of the model stand right before it?
  for (size_t b = 0; b < B; b++) { int open = 0, all = 0; for (int i = 0; i < 8; i++) for (int j = 0; j < 8; j++) { const Board& o = boards[b]; const float s = (i+.5f)/8, t = (j+.5f)/8; V3 p, q; if (o.round) { const float a = mixf(o.a0, o.a1, s); q = V3(sinf(a), 0, cosf(a)); p = o.o+q*(o.r+.02f)+V3(0, o.v.y*t, 0); } else { q = unit(cross(o.u, o.v)); p = o.o+o.u*s+o.v*t+q*.02f; } Hit h; all++; if (!nearest(p, q, h) || h.t > 3) open++; else if (n > 4) printf("  %zu %d %d %.2f %d\n", b+1, i, j, h.t, world.mat[h.tri]); } if (open < all*.7f) printf("board %zu %s: only %d of %d open\n", b+1, boards[b].name.c_str(), open, all); }
  vector<V3> places; for (float y : { 3.f, 7.f }) for (float d = from; d <= to; d += y < 10 ? 6 : 12) for (float x = -40; x <= 44; x += y < 10 ? 4 : 8) places.push_back(at(x, y, d));
  std::mutex lock; FILE* f = fopen(name, "wb"); int kept = 0; const int W = 720, H = 144; const float LOW = -.17f, HIGH = 1.f, DENSE = 2560/2.4f; std::atomic<size_t> next{ 0 }; vector<std::thread> all;
  auto work = [&] { vector<float> free_(36*B), points(36*B); vector<unsigned char> out(36*(16+2*B)); for (size_t k; (k = next++) < places.size(); ) {
    const V3 e = places[k]; Hit h; if (nearest(e, V3(0,1,0), h) || !nearest(e, V3(0,-1,0), h) || (e.y-h.t > .6f)) continue; bool close = false; for (int i = 0; i < 16; i++) if (nearest(e, V3(sinf(i*PI/8), 0, cosf(i*PI/8)), h) && h.t < 1.3f) close = true; if (close) continue;
    std::fill(free_.begin(), free_.end(), 0.f); std::fill(points.begin(), points.end(), 0.f);
    for (int j = 0; j < H; j++) { const float t = LOW+(HIGH-LOW)*(j+.5f)/H, c = 1/sqrtf(1+t*t); for (int i = 0; i < W; i++) { const float a = 2*PI*(i+.5f)/W; const V3 q(sinf(a)*c, t*c, -cosf(a)*c); Hit g; if (!nearest(e, q, g) || world.mat[g.tri] != LED) continue; const u32* t3 = &world.t[g.tri*3]; const V3 A = world.p[t3[0]], N = cross(world.p[t3[1]]-A, world.p[t3[2]]-A); if (dot(N, q) > 0) continue; const size_t b = world.obj[g.tri]-BOARD0;
      const float w = c*c*c*(2*PI/W)*((HIGH-LOW)/H), m2 = w*g.t*g.t/max(.02f, fabsf(dot(unit(N), q))); for (int s = -5; s <= 5; s++) { const int yaw = ((int)lroundf(a*18/PI)+s+72)%36; float da = a-yaw*PI/18; da = atan2f(sinf(da), cosf(da)); if (fabsf(da) > .88f) continue; const float cd = cosf(da), u = tanf(da), up = t/cd; if (fabsf(u) > 1.18f || up > .86f || up < -.14f) continue; const float z = c*cd; free_[yaw*B+b] += m2; points[yaw*B+b] += w/(z*z*z)*DENSE*DENSE; } } }
    for (int yaw = 0; yaw < 36; yaw++) { unsigned char* o = &out[yaw*(16+2*B)]; float head[4] = { e.x, e.y, -e.z, yaw*10.f }; memcpy(o, head, 16); for (size_t b = 0; b < B; b++) { o[16+2*b] = (unsigned char)(min(1.f, free_[yaw*B+b]/area[b])*255+.5f); o[17+2*b] = (unsigned char)min(255.f, sqrtf(points[yaw*B+b])); } }
    std::lock_guard<std::mutex> g(lock); fwrite(out.data(), 1, out.size(), f); kept++; } };
  for (int i = 0; i < 15; i++) all.emplace_back(work); for (auto& t : all) t.join(); fclose(f); printf("%d places of %zu, %.1f s\n", kept, places.size(), seconds()); }
