// cars.cpp : what drives down the avenue, as nets of triangles for the player. cars.exe > out/cars.bin (packlife.py makes a picture of it)
// Every one three times: first all of them for close by, then with fewer triangles, then for far away.
// For every kind: a list of corners (place in 1/4096 m, normal, colour, what it is) and a list of triangles.
#include "c_street.h"
#include <map>
#include <array>
enum { PAINTED, MATT, PANES, LAMP_, SHINY };
// The wear of one corner of a car (in the car's own frame, on the road at y 0): the wear of m_things.h, dirt thrown back behind the wheels,
// shade in the wheel wells, brake dust on the rims, and in the panes a hint of seats (read only if the page adds the corner's colour there).
struct Under { float front, rear, r, half; bool car; };
static float wear(V3& hue, int m, V3 p, V3 q, u32 o, const Under& u) {
  if (m == LIGHT) return 0;
  if (m == GLASS) { float seat = 0; for (float z : { -.45f, .55f }) seat = max(seat, smooth(1.0f, .6f, sq((p.z-z)/.20f)+sq((p.y-1.08f-(u.r > .35f ? .2f : 0))/.20f))); hue = u.car ? V3(.012f+.040f*seat) : hue; return 0; }
  float near_ = 1e9f, behind = 0; for (float w : { u.front, u.rear }) { const float dz = p.z-w, dy = p.y-u.r; near_ = min(near_, sqrtf(dz*dz+dy*dy)); behind = max(behind, smooth(.05f, .30f, dz-u.r*.7f)*smooth(1.0f, .35f, dz-u.r)*smooth(1.02f, .35f, p.y+.18f*noise(p*6.f))); }
  Skin s; s.a = max(lum(hue), 1e-4f); s.hue = hue/s.a; const int as = m == STEEL || m == CHROME ? CHROME : m == RUBBER || (m == DARK && !owns(m, o)) ? RUBBER : ENAMEL; thingTone(s, as, p, q, o, .012f); V3 c = s.hue*s.a;
  const float spray = behind*clampf(.60f+.25f*noise(p*6.f)+.3f*noise(p*2.f), 0, 1); c = mix(c, V3(.115f,.096f,.074f), .45f*spray);
  if (m == STEEL && near_ < u.r*.7f) c = mix(c, V3(.060f,.040f,.028f), clampf(.35f+.5f*noise(p*14.f), 0, .7f));
  if (near_ < u.r*1.45f && fabsf(p.x) < u.half-.14f) c = c*mixf(.25f, 1.f, smooth(u.r*1.05f, u.r*1.45f, near_));
  hue = c; return max(roadDirt(p), .9f*spray); }
int main() {
  looks(); FILE* f = fopen("out/cars.bin", "wb"); struct Kind { const char* name; float coarse; std::function<void()> make; }; vector<Kind> kinds{
    { "saloon", 1, [] { cab(0, 0, 0, 0, false); } }, { "tall cab", 1, [] { cab(0, 0, 0, 1, false); } }, { "tall car", 1, [] { cab(0, 0, 0, 2, false); } }, { "van", 1, [] { van(0, 0, 0); } }, { "bus", 1, [] { bus(0, 0, 0, false); } }, { "open bus", 1, [] { bus(0, 0, 0, true); } } };
  int32_t head[2] = { 0x43415253, (int32_t)kinds.size()*3 }; fwrite(head, 4, 2, f);
  for (float level : { 1.f, 2.0f, 3.6f }) for (auto& k : kinds) { const int which = (int)(&k-kinds.data()); const Under under[6] = { {-1.46f,1.40f,.340f,.92f,true}, {-1.40f,1.30f,.355f,.93f,true}, {-1.40f,1.30f,.355f,.93f,true}, {-2.18f,1.86f,.37f,1.03f,false}, {-3.45f,2.95f,.49f,1.275f,false}, {-3.45f,2.95f,.49f,1.275f,false} }; world = World(); put = Place{}; mat = CAST; obj = 0; coarse = level*k.coarse; k.make(); std::map<std::array<uint8_t,12>, u32> known; vector<std::array<uint8_t,12>> corners; vector<u32> list; size_t n = world.tris();
    for (size_t t = 0; t < n; t++) { const u32* c = &world.t[t*3]; int m = world.mat[t]; u32 o = world.obj[t]; V3 a = world.p[c[0]], b = world.p[c[1]], d = world.p[c[2]], g = cross(b-a, d-a); if (len(g) < 1e-9f) continue; g = unit(g);
      int kind = m == ENAMEL ? PAINTED : m == GLASS ? PANES : m == LIGHT ? LAMP_ : m == STEEL || m == CHROME ? SHINY : MATT; V3 hue = m == LIGHT ? room[o].hue*min(1.f, room[o].lit/3.2f) : colourOf(m, o); if (m == GLASS) hue = room[o].lit > .3f ? V3(1.f,.9f,.75f)*room[o].lit : V3(.02f,.02f,.022f);
      for (int i = 0; i < 3; i++) { V3 p = world.p[c[i]], q = world.n[c[i]*2] == 32767 ? g : unit(openNormal(&world.n[c[i]*2])); if (dot(q, g) < 0) q = -q; V3 col = hue; const float dirt = wear(col, m, p, q, o, under[which]); const int sort = kind == PAINTED && dirt > .50f ? MATT : kind; if (sort != kind) col = mix(col, V3(.13f,.112f,.090f), .4f); /* grime stays when the page paints the car anew */ std::array<uint8_t,12> e; int16_t s[3] = { (int16_t)lroundf(clampf(p.x*4096, -32767, 32767)), (int16_t)lroundf(clampf(p.y*4096, -32767, 32767)), (int16_t)lroundf(clampf(p.z*4096, -32767, 32767)) }; memcpy(&e[0], s, 6);
        float l = fabsf(q.x)+fabsf(q.y)+fabsf(q.z), u = q.x/l, v = q.z/l; if (q.y < 0) { float x = u; u = (1-fabsf(v))*(x < 0 ? -1.f : 1.f); v = (1-fabsf(x))*(v < 0 ? -1.f : 1.f); } int8_t w[2] = { (int8_t)lroundf(clampf(u, -1, 1)*127), (int8_t)lroundf(clampf(v, -1, 1)*127) }; memcpy(&e[6], w, 2);
        for (int j = 0; j < 3; j++) { float x = j == 0 ? col.x : j == 1 ? col.y : col.z; e[8+j] = (uint8_t)lroundf(powf(clampf(x, 0, 1), 1/2.2f)*255); } e[11] = (uint8_t)sort; auto r = known.emplace(e, (u32)corners.size()); if (r.second) corners.push_back(e); list.push_back(r.first->second); } }
    int32_t size[2] = { (int32_t)corners.size(), (int32_t)list.size() }; fwrite(size, 4, 2, f); fwrite(corners.data(), 12, corners.size(), f); if (corners.size() > 65535) { printf("too many corners\n"); return 1; } for (u32 i : list) { uint16_t s = (uint16_t)i; fwrite(&s, 2, 1, f); } printf("%-10s %6zu corners %6zu triangles\n", k.name, corners.size(), list.size()/3); }
  fclose(f); return 0;
}
