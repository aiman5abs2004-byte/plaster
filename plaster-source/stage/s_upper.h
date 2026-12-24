// s_upper.h : the wall with the seven great arches, the broken tower on it, the carved clouds, what stands on the heights.
#pragma once
#include "town.h"
struct Arch { float x0, x1, crown, top, bottom; };
static const Arch ARCHES_[] = { {-21.3f,-16.5f,34.8f,35.95f,18.5f}, {-14.83f,-10.2f,33.9f,35.0f,18.5f}, {-9.27f,-5.7f,37.9f,39.0f,18.5f}, {-3.72f,3.57f,41.1f,42.75f,18.5f}, {5.62f,8.33f,33.f,34.0f,18.5f}, {9.62f,14.58f,35.9f,37.1f,18.5f}, {16.2f,19.9f,34.1f,35.15f,18.5f} };
inline float upperTop(float x, int = 0) {
    float t = 18.5f;
    for (auto& k : ARCHES_) { float c = (k.x0+k.x1)*.5f, r = (k.x1-k.x0)*.5f, w = k.top-k.crown, d = fabsf(x-c); if (d < r+w) t = max(t, k.crown-r+sqrtf(max(0.f, sq(r+w)-d*d))); if (d < r+w+.02f) t = max(t, k.crown-r+.2f); }
    if (x > 4.6f && x < 9.62f) t = max(t, 39.35f); if (x > 19.f && x < 21.2f) t = max(t, 32.6f); return t;
}
const float WING = 3.f;      // the arches of the wings are flatter than round, with soft corners
inline float softArch(float x, float x0, float x1, float ys, float rise) { float t = fabsf((x-(x0+x1)*.5f)/((x1-x0)*.5f)); return t >= 1 ? -99.f : ys+rise*powf(1-powf(t, WING), 1/WING); }
inline float leftWingTop(float x, int = 0) { return max(max(softArch(x, -48.9f, -41.7f, 19.5f, 3.2f), softArch(x, -42.6f, -37.4f, 17.7f, 2.85f)), 18.4f); }
inline float rightWingTop(float x, int = 0) { return max(max(softArch(x, 37.3f, 42.95f, 19.5f, 2.6f), softArch(x, 42.9f, 49.4f, 20.4f, 3.05f)), 19.4f); }

void upper() {
  const Arch* a = ARCHES_;
  part(); const float z = -14.5f, back = -3.0f; With q(layer(z));
  vector<Opening> o; for (auto& k : ARCHES_) o.push_back({ k.x0, k.x1, k.bottom, k.crown-(k.x1-k.x0)*.5f });
  Opening slot{ 5.0f, 6.36f, 34.75f, 37.7f }; vector<Opening> all = o; all.push_back(slot);
  all.push_back({ -10.2f, -9.27f, 18.5f, 31.3f, .02f });      // the pier that hangs, broken off
  all.push_back({ 8.33f, 9.62f, 18.5f, 26.7f, .02f });
  vector<float> marks = marksIn(-22.4f, 21.1f, .14f); for (float x : { 4.6f, 9.62f, 19.f }) { marks.push_back(x-.002f); marks.push_back(x+.002f); }
  std::sort(marks.begin(), marks.end());
  { With m((uint8_t)STONE); wall(-22.45f, 21.15f, level(18.4f), upperTop, all, 0, back, straight, .3f, marks); }
  { With m((uint8_t)TRIM);
    for (int i = 0; i < 7; i++) { float w = a[i].top-a[i].crown; if (i == 4) brickArch(o[i], w, .30f, -.9f, 26.7f, false, true); brickArch(o[i], w, .30f, -.9f, i == 2 ? 31.3f : 18.5f, true, i != 4 && i != 1); }
    ring(slot, .34f, .16f, -.4f, 34.8f, true, true, .4f);
    for (auto& b : { V3(3.3f,5.1f,37.85f), V3(6.35f,8.3f,36.45f), V3(8.35f,9.75f,31.5f), V3(-10.55f,-9.2f,36.35f), V3(-5.95f,-4.75f,36.3f), V3(4.9f,6.6f,39.36f) }) box(V3(b.x, b.z-.1f, -.3f), V3(b.y, b.z+.1f, .55f)); }
  auto lampsAt = [&](float X, vector<float> ys) { Free f_; lampColumn(X, ys, z+.85f); }; lampsAt(-16.05f, { 32.2f, 29.9f, 28.7f, 27.5f, 25.7f }); lampsAt(-15.2f, { 29.2f, 26.75f, 24.8f }); lampsAt(-9.95f, { 35.7f, 34.2f, 32.7f }); lampsAt(-5.4f, { 35.7f, 34.4f, 33.2f, 32.0f, 30.8f, 29.6f, 28.4f, 27.2f, 26.f }); lampsAt(4.1f, { 38.1f, 36.85f, 35.55f }); lampsAt(15.7f, { 31.05f, 29.9f, 28.7f }); lampsAt(14.9f, { 33.9f, 32.2f, 30.1f, 28.2f }); lampsAt(20.4f, { 32.3f, 31.1f, 29.8f });
  { With m((uint8_t)STONE); for (int i = 0; i < 4; i++) { float w = .60f-.13f*i; stone(V3(-9.86f-w, 31.02f-i*.30f, -.9f), V3(-9.86f+w, 31.31f-i*.30f, .34f-.20f*i), .012f, .04f); } }
  { part(); Free f_; With q(layer(z+.5f)); scroll(-10.92f, 35.42f, .60f, 0, -1, 2.4f, 1.6f, .30f); }
  // the deep barrel of the great arch ends in a smaller one
  { part(); Free f_; With l(layer(z-2.5f), (uint8_t)PLASTER); tone[obj] = .72f; Opening in{ -3.32f, 2.95f, 18.5f, 35.65f }; wall(-4.1f, 3.9f, level(18.5f), [](float x, int) { return 37.6f+sqrtf(max(0.f, sq(4.0f)-sq(x+.1f))); }, { in }, 0, -.6f, straight, .2f); }
}
void heights() {      // on the wall and beside it
  { part(); At t(8.92f, -14.9f); storey({ .72f, 35.8f, 39.4f, 6, .14f, 38.7f, 39.15f }); turned(TRIM, { {.01f,39.62f}, {.74f,39.62f}, {.74f,39.42f} }); posts(.42f, 39.6f, 40.45f, 4, .09f, PI/4); { With m((uint8_t)TRIM); lathe({ {.33f,40.45f}, {.56f,40.45f}, {.60f,40.62f}, {.48f,40.78f}, {.01f,40.8f} }, 20); for (int k = 0; k < 4; k++) { float e = PI/4+k*PI/2; tube({ V3(sinf(e)*.5f,40.6f,cosf(e)*.5f), V3(sinf(e)*.66f,40.78f,cosf(e)*.66f), V3(sinf(e)*.72f,40.98f,cosf(e)*.72f) }, { .07f, .06f, .02f }, 6); } } arcade(.46f, 40.2f, 4, PI/4, .24f, .07f); { With m((uint8_t)TILE); lathe({ {.24f,39.62f}, {.22f,40.0f}, {.01f,40.35f} }, 14); } turned(TILE, { {.40f,40.78f}, {.34f,40.92f}, {.18f,41.02f}, {.01f,41.05f} }); finial(41.02f, 41.4f); }
  { part(); crag({ { 8.6f, 34.6f, -14.3f, V3(.85f,.95f,.5f) }, { 8.95f, 33.4f, -14.3f, V3(.42f,.95f,.42f) }, { 8.3f, 35.3f, -14.3f, V3(.6f,.5f,.4f) } }, .1f, .3f); }
  // the house with the round dome, its slim tower, the small arch
  { part(); At t(17.65f, -16.1f); storey({ 1.38f, 34.5f, 36.95f, 15, .28f, 35.9f, 36.75f, .1f }); lip(1.40f, 37.12f, .1f, .2f); lip(1.36f, 37.45f, .08f, .16f); melon({ 1.25f, 37.55f, .95f, 10, .03f, .75f }); finial(38.42f, 39.25f); }
  { part(); At t(19.05f, -16.5f); storey({ .43f, 34.4f, 38.3f, 7, .13f, 37.4f, 38.05f }); lip(.45f, 38.42f, .07f); turned(TILE, { {.46f,38.5f}, {.36f,38.72f}, {.2f,38.86f}, {.01f,38.92f} }); finial(38.88f, 39.3f); }
  { part(); With q(layer(-14.6f)); With m((uint8_t)STONE); cutout({ {19.8f,34.6f},{20.0f,35.15f},{20.35f,35.55f},{20.85f,35.78f},{21.35f,35.65f},{21.75f,35.25f},{21.97f,34.6f},{21.97f,31.f},{21.33f,31.f},{21.3f,34.0f},{21.13f,34.6f},{20.8f,34.95f},{20.45f,34.85f},{20.2f,34.5f} }, 0, -.8f); }
  { part(); tone[obj] = .84f; With q(layer(-14.9f)); With m((uint8_t)PLASTER); cutout(with({ {20.7f,17.f},{24.6f,17.f},{24.6f,29.f},{23.9f,34.5f},{21.95f,34.5f},{21.9f,30.6f} }, zigzag({21.9f,30.6f}, {20.7f,32.6f}, .3f)), 0, -2.f); }
  { part(); tone[obj] = .84f; At t(22.85f, -14.6f); With m((uint8_t)PLASTER); lathe({ {1.04f,26.f}, {1.02f,34.6f} }, 30); }
  { part(); At t(22.85f, -14.6f); storey({ 1.08f, 34.55f, 35.95f }); lip(1.1f, 36.05f, .1f, .2f); storey({ 1.0f, 36.1f, 37.05f, 10, .17f, 36.3f, 36.85f, .1f }); lip(1.02f, 37.15f, .1f, .16f); turned(TILE, { {.98f,37.2f}, {.8f,37.38f}, {.45f,37.52f}, {.01f,37.6f} }); finial(37.55f, 38.15f); }
  { part(); At t(25.5f, -14.8f); storey({ .60f, 30.f, 34.8f, 10, .13f, 34.2f, 34.6f }); lip(.62f, 34.86f, .1f, .16f); melon({ .72f, 34.98f, .5f, 8, .15f, 1.1f }); finial(35.44f, 36.05f); }
  slitLamps({ V3(22.72f,34.1f,0), V3(22.72f,32.65f,0), V3(22.7f,31.2f,0) }, -13.3f);
  // the arm of plaster that carries a cloud, and the balloon over it
  { part(); With q(layer(-13.4f)); { With m((uint8_t)PLASTER); cutout({ {26.0f,30.6f},{26.3f,32.3f},{26.8f,32.85f},{27.4f,33.3f},{28.1f,33.75f},{28.9f,33.8f},{28.9f,33.1f},{28.2f,32.98f},{27.75f,32.6f},{27.45f,32.1f},{27.2f,31.2f},{27.1f,30.4f} }, 0, -.7f); box(V3(26.35f,29.3f,-.9f), V3(27.65f,30.0f,.1f)); } }
  { part(); With b(layer(-13.4f).in(move(V3(28.35f, 36.6f, 0))), (uint8_t)FLESH); vector<P2> c; for (int i = 0; i <= 20; i++) { float t = i/20.f, e = mixf(-PI/2, PI/2, t); c.push_back({ e > 0 ? cosf(e)*1.17f : max(.17f, 1.17f*powf(max(0.f, 1-powf(-sinf(e), 1.5f)), .8f)), sinf(e)*(e > 0 ? 1.12f : 1.5f) }); }
    lathe(c, 60, 0, 2*PI, [](float e, float) { return 1+.05f*fabsf(cosf(e*6)); }); for (int i = 0; i < 6; i++) { float e = i*PI/3; rod(V3(sinf(e)*.2f,-1.5f,cosf(e)*.2f), V3(sinf(e)*.16f,-1.85f,cosf(e)*.16f), .02f, 4); } box(V3(-.18f,-2.15f,-.18f), V3(.18f,-1.83f,.18f)); }
}
void rocksHigh() {
  { part(); crag({ { -26.7f, 31.75f, -12.3f, V3(1.0f,.75f,.7f) }, { -25.1f, 31.95f, -12.5f, V3(1.4f,.85f,.7f) }, { -23.5f, 32.0f, -12.8f, V3(1.1f,.9f,.6f) } }, .11f, 0, 1.1f, ROCK, 1.0f); }
  { part(); crag({ { 25.0f, 32.4f, -13.4f, V3(1.7f,2.3f,1.4f) }, { 26.3f, 30.9f, -13.5f, V3(.95f,1.9f,1.1f) }, { 24.3f, 30.2f, -13.2f, V3(1.1f,1.7f,1.1f) }, { 25.2f, 27.4f, -12.8f, V3(1.5f,2.4f,1.3f) }, { 24.2f, 34.0f, -13.5f, V3(.95f,.9f,.8f) }, { 23.9f, 28.4f, -12.6f, V3(.8f,1.3f,.8f) } }, .13f, .3f); }
  { part(); crag({ { 25.3f, 25.3f, -11.2f, V3(1.0f,.9f,.8f) }, { 23.4f, 22.8f, -10.4f, V3(1.7f,1.1f,1.2f) }, { 22.6f, 21.6f, -10.2f, V3(1.2f,1.1f,1.1f) }, { 24.4f, 22.0f, -10.4f, V3(1.0f,1.1f,1.0f) }, { 25.0f, 20.6f, -9.8f, V3(1.6f,1.0f,.9f) }, { 28.3f, 21.4f, -10.4f, V3(1.5f,2.6f,1.1f) } }, .13f, .7f); }
  { part(); crag({ { 20.6f, 20.0f, -9.6f, V3(1.3f,.75f,1.1f) }, { 21.4f, 19.0f, -9.4f, V3(1.7f,.9f,1.2f) }, { 20.2f, 18.6f, -9.4f, V3(1.0f,.9f,1.0f) }, { 22.0f, 17.6f, -9.2f, V3(1.4f,.8f,1.0f) } }, .12f, .9f); }
  // the ruin at the left: rock, a block of wall with the start of an arch, a tower fallen on its side
  { part(); crag({ { -26.2f, 31.2f, -13.0f, V3(.85f,.75f,.8f) }, { -25.0f, 30.4f, -13.2f, V3(1.2f,1.7f,.9f) }, { -23.9f, 30.9f, -13.4f, V3(1.3f,1.3f,.8f) }, { -23.0f, 31.6f, -13.6f, V3(.7f,1.7f,.7f) }, { -24.2f, 28.8f, -13.2f, V3(2.2f,1.2f,.9f) } }, .12f, .25f); }
  { part(); With q(layer(-12.8f)); With m((uint8_t)STONE); cutout({ {-26.05f,34.65f},{-26.05f,33.35f},{-25.35f,33.4f},{-24.95f,33.15f},{-24.6f,32.8f},{-24.35f,32.35f},{-24.15f,31.6f},{-22.9f,31.6f},{-22.9f,32.6f},{-22.6f,33.3f},{-22.9f,33.45f},{-23.35f,33.4f},{-23.6f,33.7f},{-24.0f,33.95f},{-24.5f,33.9f},{-24.55f,34.1f},{-24.75f,34.15f},{-24.8f,34.3f},{-24.95f,34.35f},{-25.0f,34.65f} }, .1f, -1.1f); }
  { part(); With q(layer(-12.4f)); With t(move(V3(-26.2f, 32.92f, 0)).in(turnZ(PI/2+.02f))); storey({ .57f, -1.5f, 0 }); storey({ .67f, .02f, .86f, 18, .11f, .18f, .7f }); lip(.68f, .9f, .08f); melon({ .56f, .95f, .55f, 8, .05f, .7f }); finial(1.46f, 1.95f); }
  // the stump of an arch at its left, with a small landing
  { part(); With q(layer(-12.7f)); With m((uint8_t)STONE); cutout({ {-26.95f,26.6f},{-26.95f,30.9f},{-27.25f,31.4f},{-27.7f,31.75f},{-28.3f,31.85f},{-28.9f,31.6f},{-28.98f,31.0f},{-28.4f,30.8f},{-27.95f,30.4f},{-27.7f,29.7f},{-27.65f,28.35f},{-28.75f,28.32f},{-28.75f,28.12f},{-28.2f,27.6f},{-27.9f,27.1f},{-27.9f,26.6f} }, 0, -.9f); }
}
void clouds() {
  { part(); With q(layer(-13.7f));      // left and right of the great arch
    ribbon({ {-8.6f,38.9f},{-7.9f,39.45f},{-7.0f,39.55f},{-6.3f,39.1f} }, { .1f, .5f, .7f, .4f }, -.15f, 1); scroll(-7.05f, 39.2f, .62f, -.1f, 1, .4f, 1.5f); scroll(-5.4f, 40.05f, .5f, -.2f, -1, 2.f, 1.4f); ribbon({ {-5.4f,39.75f},{-4.7f,39.2f},{-4.45f,38.3f},{-4.9f,37.5f},{-4.6f,36.8f} }, { .5f, .75f, .7f, .6f, .4f }, .05f, 1); scroll(-5.5f, 38.75f, 1.05f, .15f, 1, .9f, 1.7f); scroll(-4.35f, 37.2f, .78f, .25f, 1, 2.4f, 1.7f);
    scroll(7.95f, 38.65f, .62f, -.05f, 1, 3.6f, 1.6f); scroll(7.4f, 37.95f, .58f, .05f, -1, .4f, 1.6f); scroll(7.9f, 37.3f, .84f, .15f, 1, .2f, 1.6f); scroll(9.98f, 37.15f, .72f, -.05f, 1, .5f, 1.6f); scroll(9.15f, 37.4f, .46f, .1f, -1, 2.6f, 1.6f); scroll(8.65f, 36.42f, .92f, .3f, 1, .1f, 1.7f); scroll(9.5f, 35.65f, .47f, .42f, -1, 2.8f, 1.6f); scroll(12.6f, 37.2f, .34f, -.1f, 1, .5f, 1.4f); }
  { part(); With q(layer(-13.7f)); scroll(14.3f, 36.95f, .42f, -.2f, 1, .5f, 1.4f); ribbon({ {13.6f,35.7f},{14.3f,35.0f},{15.3f,34.8f},{16.2f,35.2f} }, { .5f, .7f, .7f, .4f }, -.1f, 1); scroll(13.75f, 36.25f, .6f, .1f, -1, .2f, 1.7f); scroll(15.15f, 36.0f, 1.12f, .2f, 1, 3.6f, 2.0f); ribbon({ {15.9f,35.4f},{16.6f,35.9f},{17.5f,35.8f},{18.3f,35.2f} }, { .6f, .95f, .85f, .5f }, .1f, 2); scroll(18.35f, 35.35f, .42f, .25f, 1, .4f, 1.5f); scroll(15.5f, 34.35f, .48f, .2f, -1, 3.f, 1.6f); }
  { part(); With q(layer(-13.75f));      // over the gable, right of the dove
    ribbon({ {16.2f,27.0f},{16.9f,26.75f},{17.7f,26.95f},{18.4f,27.6f},{19.2f,27.85f} }, { .5f, .8f, .8f, .6f, .4f }, -.1f, 1); scroll(16.1f, 27.2f, .5f, 0, 1, .3f, 1.5f); scroll(17.25f, 27.6f, .85f, .15f, 1, .4f, 1.8f); scroll(16.95f, 26.4f, .5f, .05f, -1, 2.f, 1.5f); scroll(17.7f, 26.15f, .56f, .15f, 1, 1.f, 1.6f); scroll(19.72f, 27.35f, .72f, .1f, -1, .6f, 1.7f); scroll(19.25f, 26.1f, 1.0f, .3f, 1, .8f, 2.0f); scroll(18.6f, 25.25f, .64f, .42f, -1, .3f, 1.6f); }
  { part(); With q(layer(-13.7f)); scroll(21.5f, 26.75f, 1.32f, 0, 1, .2f, 1.7f); scroll(21.45f, 26.05f, 1.2f, .25f, -1, 2.9f, 1.8f); }
  { part(); With q(layer(-10.9f)); ribbon({ {10.6f,22.7f},{9.9f,22.1f},{9.4f,21.4f},{8.6f,21.0f} }, { .7f, .8f, .7f, .4f }, -.05f, 1); scroll(9.65f, 23.25f, .74f, .1f, 1, 0.f, 1.6f); scroll(11.0f, 23.35f, .92f, .15f, -1, 1.7f, 1.7f); scroll(8.55f, 20.85f, .38f, .05f, 1, .5f, 1.4f); }
  { part(); With q(layer(-11.f)); scroll(25.65f, 28.85f, .62f, .1f, 1, .3f, 1.8f); scroll(26.45f, 28.95f, .46f, 0, -1, .8f, 1.6f); scroll(26.3f, 27.85f, .66f, .2f, 1, 1.2f, 1.7f); scroll(27.45f, 28.35f, .88f, .3f, -1, .2f, 1.9f); scroll(29.0f, 27.6f, 1.02f, .15f, 1, .9f, 1.9f); }
  { part(); With q(layer(-12.9f)); scroll(27.72f, 33.5f, .44f, .1f, 1, .4f, 1.5f); scroll(28.25f, 34.15f, .38f, 0, -1, .4f, 1.4f); scroll(28.45f, 33.45f, .45f, .2f, 1, 2.f, 1.5f); scroll(29.05f, 33.6f, .60f, .3f, -1, .6f, 1.7f); scroll(29.7f, 33.55f, .42f, .15f, 1, .5f, 1.5f); scroll(28.75f, 34.15f, .38f, .1f, 1, 2.f, 1.4f); }
}
