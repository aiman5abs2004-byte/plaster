// stage.cpp : puts the main stage together, hangs its lamps and takes the picture.
// stage <width> <height> <rays> <out> [x y z focal cx cy] ; without a place it stands where the photographer stood.
#include "s_front.h"
#include "s_heads.h"
#include "main.h"
void screens() {
  part(); With m((uint8_t)LED);
  auto pane = [&](int g, float X0, float X1, float Y0, float Y1, float z, float power) {
    V3 a = spotAt(X0, Y0, z), b = spotAt(X1, Y1, z); quad(a, V3(b.x, a.y, z), b, V3(a.x, b.y, z)); int n = max(1, (int)((b.x-a.x)/5));
    for (int i = 0; i < n; i++) { float w = (b.x-a.x)/n; screen(g, V3(a.x+w*i, a.y, z+.02f), V3(w,0,0), V3(0,b.y-a.y,0), power); }
    With t((uint8_t)VOID_); quad(V3(b.x, a.y, z-.3f), V3(a.x, a.y, z-.3f), V3(a.x, b.y, z-.3f), V3(b.x, b.y, z-.3f)); };
  // the upper screen and those of the wings follow the outline of their arches, a little inside it
  auto shaped = [&](int g, float X0, float X1, float Y0, float z, float (*top)(float, int), float power) {
    { With q(layer(z)); wall(X0, X1, level(Y0), [top](float x, int) { return min(top(x-.35f, 0), min(top(x, 0), top(x+.35f, 0)))-.45f; }, {}, 0, -.12f, straight, .3f, marksIn(X0+.1f, X1-.05f, .2f)); }
    int n = max(1, (int)((X1-X0)/4)); for (int i = 0; i < n; i++) { float w = (X1-X0)/n, h = 99; for (int k = 0; k <= 4; k++) h = min(h, top(X0+w*(i+k*.25f), 0)); V3 a = spotAt(X0+w*i, Y0, z), b = spotAt(X0+w*(i+1), h-.6f, z); screen(g, a+V3(0,0,.02f), V3(b.x-a.x,0,0), V3(0,b.y-a.y,0), power); } };
  shaped(SCREENS, -21.9f, 20.6f, 17.9f, -19.5f, upperTop, 1); shaped(LOWER, -48.f, -37.9f, 11.f, -13.f, leftWingTop, 1); shaped(LOWER, 37.9f, 49.2f, 10.4f, -13.f, rightWingTop, 1);
  pane(LOWER, -30.f, 29.6f, 3.2f, 18.3f, -12.6f, 1); pane(LOWER, -25.2f, -22.4f, 18.6f, 26.6f, -12.7f, 1); angryEyes();
}
void steps() { stepsLeft(); stepsRight(); stepsBooth(); }
void light() {
  put = Place{}; auto up = [&](int g, float X, float Y, float z, float tx, float ty, float tz, float p, float a) { spot(g, spotAt(X, Y, z), spotAt(tx, ty, tz), p, a); };
  { int i = 0; for (float X : { -21.9f,-15.9f,-9.8f,-5.2f,4.3f,7.2f,9.2f,15.4f,20.4f }) { int g = i++&1 ? ARCHES2 : ARCHES; float Y = X > 20 ? 20.f : 16.f, z = X > 20 ? -2.6f : -5.f, right = X == -5.2f ? .5f : 1.6f; up(g, X-1.6f, Y, z, X, 33.f, -14.f, 420, 20); up(g, X+right, Y, X == -5.2f ? -3.6f : z, X, 38.f, -14.f, 560, 15); } }
  for (float X : { -45.3f,40.f }) up(ARCHES, X, 9.f, 1.f, X, 20.f, -9.f, 240, 36); for (float X : { -40.f,46.f }) up(ARCHES2, X, 9.f, 1.f, X, 20.f, -9.f, 240, 36); for (float X : { -24.f,24.f }) up(ARCHES, X, 15.f, -1.f, X, 30.f, -12.f, 300, 28); up(ARCHES2, -27.f, 15.f, -1.f, -26.f, 31.f, -12.f, 260, 26);
  // The great face is lit from both sides, from the left stronger, and once from below.
  struct F { int g; float X, Y, z, tx, ty, tz, p, a; };
  for (auto f : { F{FACES,-11.f,7.f,3.f,1.f,19.5f,-4.f,760,34}, F{FACES,11.f,12.f,3.f,3.5f,21.f,-5.f,300,34}, F{FACES,.5f,5.6f,9.f,1.5f,15.f,-3.f,150,30},
    F{HEADS,-27.f,5.f,6.f,-15.8f,11.f,-3.f,520,30}, F{HEADS,-11.6f,9.f,3.f,-15.4f,12.f,-2.f,120,38}, F{HEADS,11.6f,7.f,4.f,19.8f,14.f,-2.f,330,34}, F{HEADS,30.f,8.f,4.f,20.4f,13.5f,-2.f,330,30},
    F{HEADS,-42.f,14.f,4.f,-35.f,24.f,-6.f,330,30}, F{HEADS,-30.6f,12.f,2.f,-34.f,24.f,-6.f,170,30}, F{HEADS,40.f,13.f,4.f,33.5f,23.4f,-6.f,360,30}, F{HEADS,30.f,12.f,2.f,32.5f,24.f,-6.f,190,30},
    F{HEADS,-60.f,9.f,8.f,-51.f,18.f,-4.f,430,32}, F{HEADS,-46.f,7.f,8.f,-51.f,18.f,-4.f,150,32}, F{HEADS,47.f,9.f,8.f,56.8f,18.2f,-4.f,430,32}, F{HEADS,62.f,8.f,8.f,56.8f,18.2f,-4.f,190,32} }) up(f.g, f.X, f.Y, f.z, f.tx, f.ty, f.tz, f.p, f.a);
  auto row = [&](int g, vector<float> xs, float Y, float z, float ty, float tz, float p, float a) { for (float X : xs) up(g, X, Y, z, X, ty, tz, p, a); };
  row(TERRACE, { -8.f,2.6f }, 6.f, -3.f, 13.f, -8.f, 46, 40); row(TERRACE, { 7.9f }, 6.0f, -2.3f, 13.f, -8.f, 46, 40); row(TERRACE, { -2.4f }, 6.2f, -1.4f, 13.f, -8.f, 46, 40); row(TERRACE, { 9.8f,12.4f,15.4f }, 8.5f, -5.4f, 14.f, -8.f, 34, 40); row(TERRACE, { -9.4f }, 9.6f, -3.2f, 15.f, -8.f, 34, 40); row(TERRACE, { -19.6f,-13.f }, 9.6f, -4.4f, 16.f, -8.f, 34, 42); row(TERRACE, { -28.f,-24.4f }, 10.2f, -2.2f, 16.5f, -8.f, 40, 42); row(TERRACE, { 18.f,22.f }, 17.4f, -6.2f, 23.f, -9.5f, 30, 45); row(TERRACE, { 26.3f }, 17.8f, -4.0f, 23.4f, -9.5f, 38, 45); row(TERRACE, { -2.7f }, 19.7f, -1.8f, 24.f, -10.f, 44, 44); row(TERRACE, { 2.4f }, 19.3f, -8.f, 24.f, -11.f, 22, 48); row(TERRACE, { -61.f, 64.5f }, 1.6f, 6.f, 10.f, -5.f, 90, 48); row(TERRACE, { -33.f,-36.f,34.f,37.f,-47.f,-40.f,41.f,48.f }, 8.8f, 1.5f, 14.f, -5.f, 70, 40);
  for (float X = -29; X < 30; X += 4.2f) up(BOOTH, X, 1.7f, 6.2f, X, 3.6f, -1.f, 26, 52); row(BOOTH, { -5.f,-1.7f,1.7f,5.f }, .7f, 6.4f, 2.4f, 1.f, 18, 48); row(BOOTH, { -2.3f, 2.2f }, 5.95f, .5f, 4.2f, -2.2f, 14, 48); row(BOOTH, { -.1f }, 4.6f, .1f, 6.6f, -1.f, 7, 60); for (float X : { -1.97f, 1.9f }) up(BOOTH, X, .55f, 1.42f, X, 2.3f, 1.08f, 5, 60); for (float X : { -4.67f, 4.73f }) up(BOOTH, X, 1.66f, 1.42f, X, 2.7f, 1.05f, 4, 60); up(BOOTH, -.06f, .5f, 1.75f, -.06f, 2.4f, 1.1f, 7, 60); row(BOOTH, { -2.95f, 2.72f }, 4.3f, -1.55f, 5.4f, -2.3f, 4, 55); row(BOOTH, { -7.72f }, 3.75f, -1.55f, 4.8f, -2.3f, 4, 55); row(BOOTH, { -11.f,10.6f }, 1.6f, 4.5f, 6.f, -4.f, 60, 40); row(BOOTH, { -52.f,-38.f,38.f }, 1.f, 4.f, 6.f, -2.f, 60, 48); row(BOOTH, { 54.f }, 1.f, 9.f, 6.f, -2.f, 120, 34);
}
int main(int n, char** v) { course_[0] = .36f; course_[1] = .66f; light_[TILE] = .42f; ripple = .012f; settles = !getenv("LOOSE"); return run(n, v, { {"upper",upper}, {"heights",heights}, {"rockshigh",rocksHigh}, {"clouds",clouds}, {"townleft",townLeft}, {"townmiddle",townMiddle}, {"middle",middleWall}, {"right",rightHouses}, {"left",leftHouses}, {"rocksleft",rocksLeft}, {"lower",rightLower}, {"wingl",wingLeft}, {"wingr",wingRight}, {"wingclouds",wingClouds}, {"endl",endLeft}, {"endr",endRight}, {"steps",steps}, {"sand",sandAndPlants}, {"booth",booth}, {"towers",noTowers}, {"heads",sculptures}, {"screens",screens}, {"strong",strongLamps} }, light); }
