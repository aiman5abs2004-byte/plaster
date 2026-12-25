// cars.cpp : what drives down the avenue, as nets of triangles for the player. cars.exe > out/cars.bin (packlife.py makes a picture of it)
// Every one three times: first all of them for close by, then with fewer triangles, then for far away.
// For every kind: a list of corners (place in 1/4096 m, normal, colour, what it is) and a list of triangles.
#include "c_street.h"
#include <map>
#include <array>
enum { PAINTED, MATT, PANES, LAMP_, SHINY };
int main() {
  looks(); FILE* f = fopen("out/cars.bin", "wb"); struct Kind { const char* name; float coarse; std::function<void()> make; }; vector<Kind> kinds{
    { "saloon", 1, [] { cab(0, 0, 0, 0, false); } }, { "tall cab", 1, [] { cab(0, 0, 0, 1, false); } }, { "tall car", 1, [] { cab(0, 0, 0, 2, false); } }, { "van", 1, [] { van(0, 0, 0); } }, { "bus", 1, [] { bus(0, 0, 0, false); } }, { "open bus", 1, [] { bus(0, 0, 0, true); } } };
  int32_t head[2] = { 0x43415253, (int32_t)kinds.size()*3 }; fwrite(head, 4, 2, f);
  for (float level : { 1.f, 2.0f, 3.6f }) for (auto& k : kinds) { world = World(); put = Place{}; mat = CAST; obj = 0; coarse = level*k.coarse; k.make(); std::map<std::array<uint8_t,12>, u32> known; vector<std::array<uint8_t,12>> corners; vector<u32> list; size_t n = world.tris();
    for (size_t t = 0; t < n; t++) { const u32* c = &world.t[t*3]; int m = world.mat[t]; u32 o = world.obj[t]; V3 a = world.p[c[0]], b = world.p[c[1]], d = world.p[c[2]], g = cross(b-a, d-a); if (len(g) < 1e-9f) continue; g = unit(g);
      int kind = m == ENAMEL ? PAINTED : m == GLASS ? PANES : m == LIGHT ? LAMP_ : m == STEEL || m == CHROME ? SHINY : MATT; V3 hue = m == LIGHT ? room[o].hue*min(1.f, room[o].lit/3.2f) : colourOf(m, o); if (m == GLASS) hue = room[o].lit > .3f ? V3(1.f,.9f,.75f)*room[o].lit : V3(.02f,.02f,.022f);
      for (int i = 0; i < 3; i++) { V3 p = world.p[c[i]], q = world.n[c[i]*2] == 32767 ? g : unit(openNormal(&world.n[c[i]*2])); if (dot(q, g) < 0) q = -q; std::array<uint8_t,12> e; int16_t s[3] = { (int16_t)lroundf(clampf(p.x*4096, -32767, 32767)), (int16_t)lroundf(clampf(p.y*4096, -32767, 32767)), (int16_t)lroundf(clampf(p.z*4096, -32767, 32767)) }; memcpy(&e[0], s, 6);
        float l = fabsf(q.x)+fabsf(q.y)+fabsf(q.z), u = q.x/l, v = q.z/l; if (q.y < 0) { float x = u; u = (1-fabsf(v))*(x < 0 ? -1.f : 1.f); v = (1-fabsf(x))*(v < 0 ? -1.f : 1.f); } int8_t w[2] = { (int8_t)lroundf(clampf(u, -1, 1)*127), (int8_t)lroundf(clampf(v, -1, 1)*127) }; memcpy(&e[6], w, 2);
        for (int j = 0; j < 3; j++) { float x = j == 0 ? hue.x : j == 1 ? hue.y : hue.z; e[8+j] = (uint8_t)lroundf(powf(clampf(x, 0, 1), 1/2.2f)*255); } e[11] = (uint8_t)kind; auto r = known.emplace(e, (u32)corners.size()); if (r.second) corners.push_back(e); list.push_back(r.first->second); } }
    int32_t size[2] = { (int32_t)corners.size(), (int32_t)list.size() }; fwrite(size, 4, 2, f); fwrite(corners.data(), 12, corners.size(), f); if (corners.size() > 65535) { printf("too many corners\n"); return 1; } for (u32 i : list) { uint16_t s = (uint16_t)i; fwrite(&s, 2, 1, f); } printf("%-10s %6zu corners %6zu triangles\n", k.name, corners.size(), list.size()/3); }
  fclose(f); return 0;
}
