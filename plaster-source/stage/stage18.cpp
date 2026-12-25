// stage18.cpp : the main stage of 2018, a seahorse between six windows onto the sea.
// stage18 <width> <height> <rays> <out> [x y z focal cx cy], see main.h
#include "p_wings.h"
#include "main.h"
void light18() {
  put = Place{}; auto up = [&](int g, float X, float Y, float z, float tx, float ty, float tz, float p, float a) { spot(g, spotAt(X, Y, z), spotAt(tx, ty, tz), p, a); };
  // the windows onto the sea and the side screens
  glowing(SCREENS, -14.6f, -3.1f, 11.6f, 20.2f, -14.3f, 1); glowing(SCREENS, 5.2f, 14.6f, 10.3f, 17.8f, -14.3f, 1); glowing(LOWER, -30.f, -19.4f, 10.6f, 16.4f, -14.3f, 1); glowing(LOWER, 17.f, 30.4f, 10.2f, 17.2f, -14.3f, 1); glowing(LOWER, -44.f, -34.8f, 11.9f, 15.3f, -14.3f, 1); glowing(LOWER, 36.5f, 43.5f, 8.8f, 12.8f, -14.3f, 1);
  for (auto& b : BLOCKS) glowing(LOWER, b.s0, b.s1, SCREEN_LOW, SCREEN_TOP, -1.7f, 1, 2); for (P2 k : { P2(-12.6f,-10.9f), P2(-8.7f,-7.1f), P2(5.4f,8.3f), P2(10.7f,12.2f) }) glowing(LOWER, k.first, k.second, 5.f, 7.6f, -8.3f, 1, 1);
  // the wave, two groups that take turns
  struct W { float X, tx, ty, p, a; }; static const W WASH[] = { {-46.f,-46.5f,13.2f,170,34}, {-38.5f,-38.5f,16.6f,240,32}, {-33.f,-32.6f,15.6f,260,30}, {-26.f,-26.5f,18.7f,380,27}, {-21.f,-20.5f,17.6f,330,28}, {-17.2f,-17.f,18.8f,360,26}, {-12.6f,-13.4f,20.8f,460,24}, {-7.f,-8.f,22.7f,560,22}, {4.2f,4.f,17.f,330,27}, {7.f,6.6f,21.3f,480,23}, {12.4f,12.f,20.4f,440,24}, {16.f,15.7f,17.6f,330,27}, {21.f,21.5f,19.7f,410,25}, {27.f,27.6f,18.9f,380,27}, {32.f,31.8f,15.8f,270,30}, {36.f,35.6f,13.2f,170,34}, {41.f,41.4f,14.4f,190,33}, {46.6f,46.8f,11.f,130,36} };
  int i = 0; for (auto& w : WASH) up(i++&1 ? ARCHES2 : ARCHES, w.X, 9.4f, -6.8f, w.tx, w.ty, -12.6f, w.p, w.a); for (auto& s : SHELLS) { float c = (s.x0+s.x1)*.5f; up(i++&1 ? ARCHES2 : ARCHES, c, s.low-1.3f, -6.9f, c, s.low+1.f, -10.6f, 30, 48); }
  for (float X : { -19.8f,-15.f,-13.f,-9.6f,9.f,12.8f,15.f,19.6f }) up(i++&1 ? ARCHES2 : ARCHES, X, 1.3f, -1.4f, X, 6.6f, -8.6f, 62, 34); for (float X : { -53.f,-49.f,-46.8f,-40.2f,-31.9f,31.9f,48.2f,52.f,56.f }) up(i++&1 ? ARCHES2 : ARCHES, X, .5f, 1.6f, X, 5.f, -5.f, 80, 42);
  // the seahorse, from both sides and from below
  up(FACES, -10.f, 8.f, 2.5f, -.2f, 21.6f, -7.f, 820, 30); up(FACES, 10.f, 12.f, 2.5f, .6f, 22.4f, -7.f, 330, 30); up(FACES, .2f, 11.6f, -4.6f, .4f, 18.f, -7.4f, 90, 42); up(FACES, -4.2f, 17.6f, -4.f, -2.4f, 25.4f, -8.f, 150, 34);
  struct F { float X, Y, z, tx, ty, tz, p, a; }; static const F HOUSES[] = { {-21.4f,6.6f,.4f,-18.2f,14.7f,-4.f,330,36}, {-12.4f,6.6f,.4f,-16.4f,14.4f,-4.f,230,36}, {-15.4f,1.4f,3.6f,-17.2f,8.f,-4.f,120,34}, {21.8f,7.4f,.4f,18.6f,15.8f,-4.f,330,36}, {13.f,7.4f,.4f,16.8f,15.5f,-4.f,230,36}, {15.4f,1.4f,3.6f,17.1f,8.6f,-4.f,120,34},
    {6.4f,9.2f,-3.4f,3.2f,12.9f,-6.4f,70,40}, {.2f,9.9f,-3.8f,2.4f,12.9f,-6.4f,40,42}, {-8.6f,3.4f,2.2f,-5.2f,8.2f,-2.4f,130,34}, {-3.f,5.9f,1.2f,-4.6f,8.8f,-2.4f,44,40}, {7.f,3.8f,2.2f,3.5f,9.f,-2.4f,130,34}, {1.1f,6.2f,1.2f,2.7f,9.2f,-2.4f,44,40}, {-1.2f,6.6f,.6f,-1.2f,9.2f,-3.f,42,46}, {-54.4f,7.6f,1.6f,-50.6f,11.6f,-5.6f,220,40}, {-45.6f,6.2f,2.6f,-49.4f,11.4f,-5.6f,230,38}, {-38.8f,6.f,1.4f,-36.4f,8.8f,-4.2f,80,44}, {-33.2f,6.f,1.4f,-35.4f,9.f,-4.2f,80,44},
    {43.4f,7.9f,.6f,46.6f,14.f,-4.f,240,30}, {50.4f,6.f,2.4f,46.8f,19.4f,-4.f,430,24}, {49.8f,.9f,2.6f,48.8f,6.4f,-4.f,100,40}, {35.f,8.4f,-1.4f,32.8f,14.2f,-6.8f,140,32}, {37.6f,7.9f,-1.f,35.6f,10.6f,-6.f,76,46}, {43.2f,8.f,-1.6f,42.f,11.f,-6.2f,34,46}, {56.4f,.9f,.4f,54.2f,10.2f,-6.4f,190,38}, {50.8f,1.6f,.4f,53.2f,9.6f,-6.4f,120,38}, {35.f,.4f,3.f,35.8f,5.6f,-3.f,66,46}, {43.6f,.4f,3.f,42.8f,5.6f,-3.f,66,46}, {39.2f,.3f,5.f,39.2f,6.7f,-3.f,66,40} }; for (auto& f : HOUSES) up(HEADS, f.X, f.Y, f.z, f.tx, f.ty, f.tz, f.p, f.a);
  // small warm lamps: under the bridges, between the corals, in the gates
  for (float X : { -13.6f,-9.8f,-6.5f,4.9f,9.5f,13.1f }) up(TERRACE, X, 4.6f, -4.4f, X, 8.3f, -6.8f, 28, 48); for (float X = -30; X < 31; X += 3.4f) if (fabsf(X-.4f) > 3.2f) up(TERRACE, X, 9.6f, -8.2f, X+.5f, 10.7f, -11.4f, 15, 56); for (float X : { -43.f,-40.8f,34.4f,41.2f }) up(TERRACE, X, 7.7f, -3.2f, X, 8.9f, -6.6f, 13, 56); for (float X : { -26.f,-22.3f,22.6f,24.4f,26.5f }) up(TERRACE, X, 6.3f, -3.4f, X, 7.8f, -6.2f, 11, 56);
  up(TERRACE, -43.2f, .4f, -3.6f, -43.2f, 5.f, -7.f, 20, 62); up(TERRACE, -36.f, .4f, -3.6f, -36.f, 5.2f, -7.f, 28, 62); up(TERRACE, 39.2f, .4f, -4.6f, 39.2f, 6.f, -6.6f, 36, 62);
  // the booth and the edge
  for (int s = -1; s <= 1; s += 2) { up(BOOTH, s*2.3f, .5f, 6.4f, s*1.2f, 1.9f, 3.f, 26, 50); up(BOOTH, s*6.4f, 1.4f, 4.4f, s*4.4f, 4.7f, 1.f, 58, 42); up(BOOTH, s*7.8f, 1.3f, 4.4f, s*7.6f, 2.9f, .4f, 20, 50); up(BOOTH, s*12.f, 1.2f, 1.8f, s*12.f, 3.8f, -2.f, 36, 52); up(BOOTH, s*1.9f, 2.9f, 1.9f, s*.5f, 3.8f, -.4f, 26, 56); }
  for (float X : { -31.f,-20.8f,20.6f,30.6f }) up(BOOTH, X, .5f, 5.f, X, 3.6f, -1.f, 46, 50); for (float X = -17; X < 18; X += 4.25f) up(BOOTH, X, .9f, 5.2f, X, 1.7f, .8f, 9, 56);
}
int main(int n, char** v) {
  UP = 6.25f; FLOOR = 0; light_[ROCK] = .46f; light_[REEF] = .44f; light_[COPPER] = .46f; light_[LEAF] = .34f; light_[TRIM] = .66f; light_[SHELL] = .82f;
  return run(n, v, { {"wave",rockWave}, {"cliffs",cliffs18}, {"sealife",sealife}, {"lamps",shellLamps}, {"towers",noTowers}, {"horse",seahorse}, {"houses",houses18}, {"booth",booth18}, {"left",leftWing}, {"right",rightWing}, {"projectors",projectors} }, light18, -18);
}
