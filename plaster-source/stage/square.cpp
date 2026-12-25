// square.cpp : Times Square, looking south to One Times Square. square.exe <width> <height> <rays> <shots...>; a shot is name:x:y:d:right:tilt:u0:u1:v1[:width:height:rays]
#include "c_tower.h"
#include "c_right.h"
#include "c_back.h"
#include "c_street.h"
#include "c_north.h"
#include "speed.h"
struct Step { const char* name; void (*make)(); };
int main(int n, char** v) {
  allCores(); setvbuf(stdout, nullptr, _IONBF, 0); if (n < 5) { printf("square <width> <height> <rays> <name:x:y:d:right:tilt:u0:u1:v1> ...\n"); return 1; } looks(); seconds();
  const Step steps[] = { {"tower", tower}, {"condo", condo}, {"north1500", north1500}, {"three", three}, {"paramount", paramount}, {"five", five}, {"southTower", southTower}, {"knickerbocker", knickerbocker}, {"stepped", stepped}, {"crystal", crystal}, {"houses", houses}, {"beyond", beyond}, {"street", street}, {"northern", northern} }; const char* only = getenv("ONLY");
  for (auto& s : steps) { if (only && !strstr(only, s.name)) continue; size_t b = world.tris(); double t = seconds(); put = Place{}; mat = CAST; obj = 0; s.make(); printf("%-14s %8zu triangles %.1f s\n", s.name, world.tris()-b, seconds()-t); }
  for (size_t i = 0; i < world.p.size(); i++) { uint32_t w[3]; memcpy(w, &world.p[i], 12); for (int k = 0; k < 3; k++) if ((w[k]>>23&255) == 255) { printf("point %zu lies nowhere\n", i); return 1; } }
  share(false); double t = seconds(); tree.build(); printf("%zu triangles, %zu boards, %zu rooms, tree %.1f s\n", world.tris(), boards.size(), room.size(), seconds()-t); if (getenv("BOUNCES")) bounces = atoi(getenv("BOUNCES")); if (const char* z = getenv("SUNWAY")) { V3 s; if (sscanf(z, "%f %f %f", &s.x, &s.y, &s.z) == 3) sunWay = unit(s); }
  FILE* f = fopen("out/boards.json", "w"); fprintf(f, "[\n"); const char* groups[] = { "sky","sun","mid","left","right","far","street","north","rooms","glows","boards","gloss","wet","n-mid","n-west","n-east","n-street" }; for (size_t i = 0; i < boards.size(); i++) { auto& b = boards[i]; fprintf(f, "{\"name\":\"%s\",\"kind\":\"%c\",\"group\":\"%s\",\"round\":%s,\"o\":[%.4f,%.4f,%.4f],\"u\":[%.4f,%.4f,%.4f],\"v\":[%.4f,%.4f,%.4f],\"r\":%.4f,\"a0\":%.4f,\"a1\":%.4f}%s\n", b.name.c_str(), b.kind, groups[b.group], b.round ? "true" : "false", b.o.x, b.o.y, b.o.z, b.u.x, b.u.y, b.u.z, b.v.x, b.v.y, b.v.z, b.r, b.a0, b.a1, i+1 < boards.size() ? "," : ""); } fprintf(f, "]\n"); fclose(f);
  if (FILE* g = fopen("out/chairs.txt", "w")) { for (auto& c : chairs()) fprintf(g, "%.3f %.3f %.3f %.3f\n", c.x, c.d, c.turn, c.y); fclose(g); }
  if (FILE* g = fopen("out/signals.txt", "w")) { for (auto& l : signalLamps()) fprintf(g, "%.3f %.3f %.3f %.4f %d\n", l.p.x, l.p.y, l.p.z, atan2f(l.way.x, l.way.z), l.which); fclose(g); }
  // Every shot may have a size of its own. One whose name begins with `under-` is what the wet street mirrors for the same eye.
  // `light` measures the light in the street for people and cars; `around:<size>` shows what is around six places of the avenue, for their paint.
  // A shot whose own name begins with `n` looks up the square: there the northern boards are the three lights and the southern ones the far one.
  for (int i = 4; i < n; i++) { share(false); if (!strcmp(v[i], "light")) { probes({ -64, -560, 3, 46, 247 }, 1.15f, atoi(v[3])*16, "out/light.raw"); continue; }
    if (!strcmp(v[i], "free")) { double t1 = seconds(); freeGround(-64, -560, 544, 3024, .25f, "out/free.raw"); printf("ground: %.1f s\n", seconds()-t1); continue; }
    if (!strncmp(v[i], "around", 6)) { int size = v[i][6] ? atoi(v[i]+7) : 256; cam.spots.clear(); for (float d : { -470.f, -330.f, -200.f, -52.f, -14.f, 30.f }) cam.spots.push_back(at((L7(d)+R7(d))/2, 1.3f, d)); auto im = shoot(size*6, size, atoi(v[3])*4); keep(im, "out/around.raw"); FILE* g = fopen("out/around.txt", "w"); for (V3 p : cam.spots) fprintf(g, "%.3f %.3f %.3f\n", p.x, p.y, p.z); fclose(g); cam.spots.clear(); continue; }
    char name[64]; float x, y, d, right, tilt, u0, u1, v1; int w = atoi(v[1]), h = atoi(v[2]), spp = atoi(v[3]); if (sscanf(v[i], "%63[^:]:%f:%f:%f:%f:%f:%f:%f:%f:%d:%d:%d", name, &x, &y, &d, &right, &tilt, &u0, &u1, &v1, &w, &h, &spp) < 9) { printf("not a shot: %s\n", v[i]); return 1; } const bool under = !strncmp(name, "under-", 6); share(name[under ? 6 : 0] == 'n'); cam.at = at(x, under ? -y : y, d); cam.aim(right*PI/180, (under ? -tilt : tilt)*PI/180); cam.u0 = u0; cam.u1 = u1; cam.v1 = v1; cam.k = w/(u1-u0); auto im = shoot(w, h, spp, under); keep(im, (std::string("out/")+name+".raw").c_str());
    // how much of the picture each board has
    vector<int> seen(boards.size()+1); size_t N = (size_t)w*h; for (size_t q = 0; q < N; q++) seen[(int)im.c[BOARD*N+q]]++; FILE* g = fopen((std::string("out/")+name+"-boards.txt").c_str(), "w"); for (size_t q = 0; q < boards.size(); q++) fprintf(g, "%8.1f %c %s\n", seen[q+1]*1e4/N, boards[q].kind, boards[q].name.c_str()); fclose(g); }
  return 0;
}
