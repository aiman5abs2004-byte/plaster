// place.h : where things stand. Shared by all the stages.
#pragma once
#include "parts.h"
#include "floating_flags.h"
// x and y are read off a photograph taken from the middle axis, 120 m away and 9 m up, at 36 points a metre;
// `layer(z)` puts such a drawing at its depth, so seen from there it lies where it lay in the picture.
const float EYE = 120, REF = 130; float UP = 9, FLOOR = .9f;      // UP: how high the eye is, FLOOR: the ground; every stage has its own
inline float K(float z) { return (EYE-z)/REF; }
inline Place layer(float z) { float k = K(z); Place p; p.o = V3(0, UP*(1-k), z); p.x = V3(k,0,0); p.y = V3(0,k,0); return p; }
inline V3 spotAt(float X, float Y, float z) { return layer(z).at(V3(X, Y, 0)); }
int next_ = 1; inline void part() { obj = next_++; dice = Rng(next_*7919); }
inline void extra() { static int k = 0; obj = 3000+k++; dice = Rng(obj*7919); if (getenv("TRACE")) fprintf(stderr, "part %d\n", obj); }      // a part that was added later: the numbers of the others, and with them their chance, stay as they are
struct Head { float X, Y, z, unit, yaw, pitch, roll; };
inline Place headPlace(const Head& h) { return move(spotAt(h.X, h.Y, h.z)).in(turnZ(h.roll)).in(turnY(h.yaw)).in(turnX(h.pitch)).in(size(h.unit)); }
inline void lampColumn(float X, vector<float> ys, float z) {      // a row of moving lamps up a pier (world places, so the drawing's place is set aside)
  Place keep_ = put; put = Place{};
  for (float y : ys) { V3 p = spotAt(X, y, z); movingHead(p, p+V3(-p.x*.02f, -.25f, 1), 1.15f); beams.push_back(p+V3(0,0,.4f)); }
  put = keep_;
}
inline vector<float> marksIn(float a, float b, float step) { vector<float> m; for (float x = a; x < b; x += step) m.push_back(x); return m; }

