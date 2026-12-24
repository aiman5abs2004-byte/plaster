// h_mask.h : the great broken mask in the middle, as measured: its outline, the gold in its cracks, the broken ear side, the horn.
#pragma once
#include "feathers.h"
#include "marks.h"
static const vector<Line> GOLD = {
  { {-1.61f,19.04f},{-1.36f,19.36f},{-1.07f,19.61f},{-.79f,19.63f},{-.5f,19.89f},{-.21f,20.29f},{.06f,20.65f},{.33f,20.96f} },
  { {-.17f,21.5f},{.33f,20.96f},{.68f,20.62f},{1.06f,20.12f},{1.25f,20.06f},{1.48f,19.81f},{1.9f,19.79f},{2.37f,19.79f},{2.98f,19.85f},{3.25f,20.08f},{3.68f,20.31f},{3.75f,20.54f},{3.52f,20.92f},{3.25f,21.27f} },
  { {3.75f,20.55f},{4.2f,20.69f},{4.6f,20.8f} },
  { {1.52f,21.58f},{1.9f,21.5f},{2.25f,21.42f},{2.68f,21.3f},{3.25f,21.3f},{3.6f,21.07f},{3.98f,21.38f},{4.37f,21.58f},{4.75f,21.8f},{5.02f,22.1f},{5.2f,22.6f},{5.18f,23.07f},{4.98f,23.46f},{4.75f,23.96f} },
  { {2.25f,21.42f},{2.14f,21.77f},{2.14f,22.2f},{2.33f,22.5f},{2.25f,23.f},{2.52f,23.4f},{2.7f,23.77f},{2.68f,24.15f},{2.52f,24.35f},{2.33f,24.48f} },
  { {3.2f,25.2f},{3.52f,24.85f},{3.7f,24.54f},{4.02f,24.42f},{4.29f,24.6f},{4.75f,24.7f},{5.02f,25.f},{5.3f,25.15f},{5.75f,25.1f} },
  { {4.02f,24.42f},{4.37f,24.1f},{4.75f,23.96f},{4.79f,24.3f},{4.75f,24.7f} },
  { {2.98f,19.85f},{3.43f,19.57f},{3.64f,19.2f},{3.93f,18.8f},{3.93f,18.36f},{3.68f,17.93f},{3.36f,17.5f},{3.18f,17.14f},{3.29f,16.7f},{3.6f,16.5f},{3.93f,16.44f},{4.18f,16.7f} },
  { {3.43f,17.46f},{3.71f,17.36f},{3.93f,17.04f},{4.2f,16.96f},{4.57f,17.29f},{4.8f,17.8f},{4.93f,18.14f} },
  { {3.93f,16.44f},{3.93f,15.93f},{3.79f,15.57f},{3.43f,15.18f},{3.04f,14.64f},{2.64f,14.21f},{2.14f,13.9f},{1.71f,13.5f},{1.32f,13.29f} },
  { {1.32f,13.29f},{1.25f,12.93f},{1.f,12.5f},{.71f,12.21f},{.07f,11.84f} },
  { {.57f,15.4f},{.68f,14.93f},{.71f,14.5f},{.46f,14.14f},{.25f,13.96f},{-.14f,13.64f},{-.5f,13.32f},{-.86f,13.11f},{-1.29f,13.04f},{-1.79f,13.f},{-2.14f,13.2f},{-2.57f,13.43f},{-3.f,13.64f},{-3.25f,13.86f} },
  { {.25f,13.96f},{.71f,13.82f},{1.07f,13.57f},{1.32f,13.29f} },
  { {-1.64f,17.f},{-1.43f,16.64f},{-1.07f,16.2f},{-.86f,15.7f} } };
static const Line EAR = { {4.9f,22.f},{4.56f,20.65f},{4.5f,19.8f},{4.18f,19.14f},{3.93f,18.8f},{3.93f,18.36f},{3.68f,17.93f},{3.36f,17.5f},{3.18f,17.14f},{3.29f,16.7f},{3.6f,16.5f},{3.93f,16.44f},{4.18f,16.7f},{4.57f,17.3f},{4.93f,18.1f},{5.f,18.4f},{5.29f,19.2f},{5.7f,19.8f},{5.87f,20.3f},{5.75f,20.9f},{5.3f,22.5f} };
const float MASK_Z = -8.6f;
void greatFace() {
  part(); static Likeness& l = maskFace(); static const Field rim = rimField(curve(MASK_RIM, true, 3), 3.f, .04f), ear = rimField(EAR, 1.6f, .03f); static vector<Line> gold; for (auto& g : GOLD) gold.push_back(curve(g)); static const Field vein = lineField(gold, boxOf(MASK_RIM, 1.f), .025f);
  veinsAt = [](V3 p) { float k = K(p.z), X = p.x/k, Y = UP+(p.y-UP)/k, v = vein(X, Y); if (ear(X, Y) < .02f) { float n = fbm(V3(X*1.25f, Y*.8f, 3.f), 3)+.35f*ridged(V3(X*1.6f, Y*1.1f, 9.f), 2); v = min(v, max(0.f, .30f-n)*.9f); } return v; };
  // lips, seam and the groove under them lie where they were measured
  static const Field drawnOn = strokeField({ { { {-2.62f,15.47f},{-2.f,15.41f},{-1.f,15.39f},{0,15.37f},{.57f,15.44f},{1.71f,15.47f},{2.42f,15.48f} }, .065f, .26f, .25f }, { { {-3.f,16.f},{-1.8f,16.f},{-.8f,15.95f},{.2f,15.88f},{1.3f,15.78f},{2.3f,15.6f} }, .42f, -.36f, .5f }, { { {-3.f,14.98f},{-1.5f,14.92f},{-.5f,14.90f},{.5f,14.92f},{1.4f,15.f},{2.4f,15.25f} }, .36f, -.36f, .5f },
    { { {-2.4f,14.35f},{-1.2f,14.16f},{0,14.10f},{1.f,14.25f},{2.1f,14.7f} }, .24f, .13f, .5f }, { { {.95f,19.9f},{1.32f,19.2f},{1.5f,18.6f},{1.58f,18.1f},{1.42f,17.6f} }, .15f, .09f, .4f } }, boxOf(MASK_RIM, 1.f));
  // right of this line the side of the jaw turns away
  static const Field side = rimField({ {3.93f,16.44f},{3.93f,15.93f},{3.79f,15.57f},{3.43f,15.18f},{3.04f,14.64f},{2.64f,14.21f},{2.14f,13.9f},{1.71f,13.5f},{1.32f,13.29f},{1.25f,12.93f},{1.f,12.5f},{.71f,12.21f},{.07f,11.84f},{0,10.f},{9.f,10.f},{9.f,23.f},{5.3f,22.5f},{5.75f,20.9f},{5.87f,20.3f},{5.7f,19.8f},{5.29f,19.2f},{5.f,18.4f},{4.93f,18.1f},{4.57f,17.3f},{4.18f,16.7f} }, .2f, .04f);
  static auto full = [](V3 q) { if (q.y > 22.6f) q.y = 22.6f+(q.y-22.6f)*.52f; float up = 0; return l.at(V3(q.x, q.y, q.z+up)); };
  static const Field inner = rimField({ {4.6f,26.4f},{5.0f,27.5f},{5.3f,28.4f},{5.82f,29.2f},{6.02f,28.4f},{5.98f,27.95f},{5.74f,27.42f},{5.90f,27.03f},{5.3f,26.78f},{4.98f,26.64f} }, 1.f, .03f);      // the horn's inner side, paler, seen past its edge
  static auto shape = [](V3 q) {
    float in = -inner(q.x, q.y), off = (in > 0 ? (.22f+.55f*max(0.f, 6.f-q.x))*smooth(0,.12f,in) : 0)+max(0.f, -side(q.x, q.y))*1.0f; V3 p(q.x, q.y, q.z+off); float d = full(p)*.72f; if (d > 2.5f || d < -3) return d;
    float nose = cap(p, V3(.50f,21.3f,6.0f), V3(-.50f,18.75f,7.45f), .42f, 1.10f); nose = smin(nose, ell(p-V3(-.42f,18.42f,7.30f), V3(1.34f,.98f,1.30f)), .7f); nose = smin(nose, ell(p-V3(.70f,18.10f,7.00f), V3(.86f,.70f,1.15f)), .75f); nose = smin(nose, ell(p-V3(-.25f,17.74f,7.35f), V3(.62f,.40f,.95f)), .55f); d = smin(d, nose*.8f, .75f);
    d = smax(d, -cap(p, V3(.16f,17.42f,8.0f), V3(1.0f,17.62f,7.5f), .17f, .10f), .10f); d = smax(d, -cap(p, V3(-1.45f,17.66f,7.7f), V3(-.68f,17.46f,8.1f), .19f, .16f), .12f);
    d = smin(d, ell(p-V3(-2.5f,13.75f,5.9f), V3(1.05f,.85f,1.3f)), .7f); d = smax(d, -ell(p-V3(3.0f,22.2f,6.95f), V3(2.1f,.80f,.80f)), .85f);
    return d+drawnOn(q.x, q.y)*.75f; };
  float u = l.p[2]; V3 lo(-4.2f, 11.2f, -3.2f), hi(6.9f, 29.4f, 9.4f);
  { With m((uint8_t)MARBLE); drawn([](V3 q) { float d = shape(q); if (d > .9f || d < -1.8f) return max(d, -(d+1.5f)); float n = .03f*noise(q*3.f)+.015f*noise(q*9.f), cut = rim(q.x, q.y)+n, hole = ear(q.x, q.y)+.05f*noise(q*5.f); return max(max(d, -(d+1.5f)), max(cut*.9f, -hole*.85f)); }, lo, hi, .055f, MASK_Z); }
  { With m((uint8_t)MARBLE); drawn([](V3 q) { float d = shape(q); if (d > .9f || d < -2.f) return max(d+.3f, -d-1.4f); float e = ear(q.x, q.y), deep = min(1.f, max(0.f, -e)/.30f), n = ridged(V3(q.x*1.1f+q.y*.35f, q.y*.75f-q.x*.3f, q.z), 3); return max(max(d+.05f+deep*(.10f+.42f*n)+.05f*fbm(q*2.6f, 3), -d-1.2f), max(e-.12f, rim(q.x, q.y)+.04f))*.6f; }, V3(2.8f,16.f,-3.2f), V3(6.4f,22.9f,8.4f), .05f, MASK_Z); }
  // the shell of the ear: two smooth hollows that overlap, the rim over them
  { With m((uint8_t)SHELL); struct S { float x, y, a, b, turn, up; }; static const S s[] = { {4.30f,17.60f,.36f,.60f,-.62f,-.42f},{3.58f,17.02f,.24f,.40f,.40f,-.40f} }; for (auto& q : s) { float w = l.front(q.x, q.y)-max(0.f, -side(q.x, q.y))+q.up; drawn([&](V3 p) { V3 r = rotZ(p-V3(q.x, q.y, w), -q.turn); return max(ell(r, V3(q.a, q.b, .34f)), -ell(r-V3(.03f,.05f,.30f), V3(q.a*.70f, q.b*.76f, .30f)))+.02f*noise(p*4.f); }, V3(q.x-.7f, q.y-.7f, w-.5f), V3(q.x+.7f, q.y+.7f, w+.5f), .04f, MASK_Z); } }
}
