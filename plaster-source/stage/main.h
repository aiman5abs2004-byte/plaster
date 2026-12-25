// main.h : builds a stage from its parts, stands where the photographer stood, takes the picture. The same for every stage.
#pragma once
#include <map>
#include "floating.h"
#include "place.h"
struct Step { const char* name; void (*make)(); };
inline int run(int n, char** v, const vector<Step>& steps, void (*light)(), float back = -14) {
  if (n < 5) { printf("<width> <height> <rays> <out> [x y z focal cx cy]\n"); return 1; }
  setvbuf(stdout, nullptr, _IONBF, 0);
  int w = atoi(v[1]), h = atoi(v[2]), spp = atoi(v[3]); seconds(); const char* only = getenv("ONLY");
  std::map<int,const char*> of; for (auto s : steps) { if (only && !strstr(only, s.name)) continue; size_t b = world.tris(); double t = seconds(); put = Place{}; mat = PLASTER; int first = next_; s.make(); for (int i = first; i < next_; i++) of[i] = s.name; printf("%-13s %8zu triangles %.1f s\n", s.name, world.tris()-b, seconds()-t); }
  put = Place{}; { part(); With m((uint8_t)GROUND); quad(V3(-400,FLOOR,200), V3(400,FLOOR,200), V3(400,FLOOR,back), V3(-400,FLOOR,back)); } light(); if (settles) settle();
  // a drawing with a side of no length gives places that are no numbers: name the part instead of losing the way in the tree (looked at as bits: fast arithmetic takes every number for a real one)
  { std::map<int,int> bad; for (size_t i = 0; i < world.tris(); i++) for (int k = 0; k < 3; k++) { V3 p = world.p[world.t[i*3+k]]; uint32_t w[3]; memcpy(w, &p, 12); if ((w[0]>>23&255) == 255 || (w[1]>>23&255) == 255 || (w[2]>>23&255) == 255) { bad[world.obj[i]]++; break; } } for (auto& b : bad) printf("part %d, %s: %d triangles lie nowhere\n", b.first, of.count(b.first) ? of[b.first] : "a later one", b.second); if (bad.size()) return 1; }
  sweep(); double t = seconds(); tree.build(); printf("%zu triangles, %d parts, tree %.1f s\n", world.tris(), next_, seconds()-t);
  if (getenv("FLOATS")) { findFloating(atof(getenv("FLOATS"))); return 0; }
  // LAMPS=1: names the lamps that stand inside or right behind something, because their light does not get far.
  if (getenv("LAMPS")) for (int g = SCREENS; g <= BOOTH; g++) for (auto& l : lamps[g]) { if (l.kind) continue; Rng r(7); vector<float> far_; for (int i = 0; i < 160; i++) { float e = .7f*tanf(acosf(l.out)); V3 x = l.at+V3(r()-.5f, r()-.5f, r()-.5f)*(l.size*2), d = unit(l.way+V3(r()-.5f, r()-.5f, r()-.5f)*(2*e)); Hit h; far_.push_back(nearest(x, d, h) ? h.t : 99.f); } std::sort(far_.begin(), far_.end()); float X = l.at.x/K(l.at.z), Y = UP+(l.at.y-UP)/K(l.at.z); if (far_[40] < 1.2f || far_[80] < 2.4f) printf("lamp of group %d at %.1f %.1f, %.1f deep: a quarter of its light ends after %.2f m, half after %.2f m\n", g, X, Y, l.at.z, far_[40], far_[80]); }
  if (n > 10) { cam.at = V3(atof(v[5]), atof(v[6]), atof(v[7])); cam.focal = atof(v[8]); cam.cx = atof(v[9]); cam.cy = atof(v[10]); } else { cam.at = V3(0, UP, EYE); cam.focal = 36*REF/4096; cam.cx = 2050/4096.f; cam.cy = (1894-UP*36)/4096.f; }
  // FRAME="left width top" in metres as in the photograph: the picture the player shows
  if (const char* z = getenv("FRAME")) { float x, wide, y; if (sscanf(z, "%f %f %f", &x, &wide, &y) == 3) { cam.focal = REF/wide; cam.cx = -x/wide; cam.cy = (y-UP)/wide; FILE* f = fopen("out/frame.txt", "w"); fprintf(f, "%f %f %f", x, wide, y); fclose(f); } }
  if (getenv("BOUNCES")) bounces = atoi(getenv("BOUNCES"));
  // SHOTS="name left top width; ..." : several parts of the picture from one build. Shares of the picture, or metres with METRES=1.
  if (const char* z = getenv("SHOTS")) { Camera whole = cam; char name[64]; float u, y, f; int used; while (sscanf(z, " %63s %f %f %f%n", name, &u, &y, &f, &used) == 4) { z += used; if (*z == ';') z++; cam = whole; if (getenv("METRES")) { cam.focal = REF/f; cam.cx = -u/f; cam.cy = (y-UP)/f; } else { cam.focal /= f; cam.cx = (cam.cx-u)/f; cam.cy = (cam.cy-y)/f; } auto im = shoot(w, h, spp); keep(im, (std::string("out/")+name+".raw").c_str()); } }
  else { auto im = shoot(w, h, spp); keep(im, v[4]); }
  FILE* f = fopen("out/beams.txt", "w"); for (auto& b : beams) fprintf(f, "%.3f %.3f %.3f\n", b.x, b.y, b.z); fclose(f); return 0;
}
