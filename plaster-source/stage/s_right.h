// s_right.h : the right below the terrace: sand, stairs, the rock with the small temple, and the wall that carries the face with the flowers.
#pragma once
#include "s_left.h"
void rightLower() {
  // the stairs from the sand to the booth, right
  next_++;      // see s_foot.h
  // the slope of sand and the boulders on which the face with the wings rests
  { part(); With q(layer(-6.8f)); mound({ {13.1f,2.6f},{13.15f,5.4f},{13.6f,6.8f},{14.9f,8.0f},{16.0f,9.1f},{17.35f,10.7f},{18.5f,9.9f},{18.7f,8.2f},{18.0f,7.2f},{17.4f,5.6f},{17.0f,2.6f} }, 2.4f, 2.4f, SAND, .10f); }
  { part(); With m((uint8_t)ROCK); auto edge = [](float y) { return y > 7.4f ? mixf(17.7f, 18.4f, (y-7.4f)/1.6f) : mixf(15.2f, 17.0f, clampf((y-3.f)/4.4f, 0, 1)); }; float y = 2.6f; while (y < 9.0f) { float h = dice.in(.22f, .62f), x = edge(y)+dice.in(-.3f,.3f); while (x < 24.2f) { float w = dice.in(.6f, 2.6f), back = .16f*(y-2.6f)+dice.in(-.26f,.26f); With q(layer(-3.1f-back)); stone(V3(x, y, -2.2f), V3(min(x+w, 24.5f)-.035f, y+h-.02f, 0), .055f, .09f); x += w; } y += h; } }
  { part(); crag({ { 15.6f, 6.9f, -4.6f, V3(.75f,.6f,.7f) }, { 17.2f, 7.0f, -4.4f, V3(.8f,.55f,.7f) }, { 22.7f, 5.0f, -2.6f, V3(.95f,.8f,.8f) } }, .10f, .8f, .8f, ROCK, 1.0f); }
  { part(); With q(layer(-9.4f)); With m((uint8_t)STONE); box(V3(12.6f,2.4f,-1.f), V3(30.f,7.4f,0)); }
  // courses of brick under the big arch, dark rock, sand, brick again
  { part(); With q(layer(-3.6f)); With m((uint8_t)STONE); for (int i = 0; i < 9; i++) { float x = 23.0f+.06f*i; while (x < 29.6f) { float w = dice.in(.7f,1.5f); stone(V3(x, 7.6f+i*.27f, -3.f), V3(min(x+w, 29.9f)-.03f, 7.86f+i*.27f, 1.5f-i*.17f+dice.in(-.04f,.04f)), .008f, .03f); x += w; } } }
  { part(); crag({ { 24.6f, 6.85f, -5.6f, V3(1.9f,.95f,1.1f) }, { 27.8f, 6.85f, -5.6f, V3(2.2f,.95f,1.1f) }, { 30.4f, 7.0f, -4.6f, V3(1.4f,1.35f,1.2f) } }, .12f, .9f); }
  { part(); With q(layer(-8.6f)); With m((uint8_t)STONE); box(V3(29.2f,3.f,-1.f), V3(32.6f,18.6f,0)); }
  // the rock with the small temple
  { part(); crag({ { 33.4f, 11.6f, -5.2f, V3(1.6f,2.7f,1.7f) }, { 35.6f, 11.4f, -4.9f, V3(2.3f,1.8f,2.0f) }, { 37.2f, 11.0f, -5.2f, V3(1.4f,2.3f,1.6f) }, { 34.6f, 8.6f, -5.0f, V3(2.8f,1.7f,1.8f) }, { 33.4f, 6.8f, -4.8f, V3(1.6f,1.4f,1.6f) }, { 36.6f, 8.6f, -5.0f, V3(1.9f,1.4f,1.5f) } }, .12f, .28f, 1.15f, ROCK, 1.75f); }
  { part(); crag({ { 32.6f, 3.6f, -3.2f, V3(2.1f,1.5f,1.5f) }, { 35.0f, 3.2f, -3.0f, V3(1.6f,1.6f,1.5f) }, { 37.0f, 3.4f, -3.6f, V3(1.6f,2.4f,1.5f) } }, .13f, .8f); }
  { part(); At t(35.95f, -4.9f); { With m((uint8_t)PLASTER); lathe({ {1.7f,12.6f}, {2.15f,13.0f}, {2.2f,13.2f}, {2.2f,13.3f}, {.01f,13.35f} }, 40); } { With r((uint8_t)PLASTER); lathe({ {2.06f,13.3f}, {2.06f,14.5f} }, 40); } { With u(move(V3(0, 13.28f, 0))); With m((uint8_t)TRIM); lathe({ {2.1f,1.1f}, {2.36f,1.1f}, {2.42f,1.24f}, {2.42f,1.34f}, {2.1f,1.36f}, {.01f,1.36f} }, 40); for (int i = 0; i < 40; i++) { float e = 2*PI*i/40; With c(move(V3(sinf(e)*2.22f, 0, cosf(e)*2.22f))); lathe({ {.13f,0}, {.16f,.3f}, {.11f,.7f}, {.14f,1.12f} }, 7); } }
    posts(1.2f, 14.62f, 16.0f, 8, .125f, PI/8+.05f); { With m((uint8_t)PLASTER); lathe({ {1.0f,15.98f}, {1.34f,15.98f}, {1.36f,16.12f}, {.9f,16.14f} }, 36); } arcade(1.36f, 16.1f, 8, PI/8+.05f, .42f, .085f); melon({ 1.46f, 16.62f, .95f, 8, .34f, .62f, PI/8+.05f }); finial(17.55f, 18.35f); }
  { part(); tone[obj] = .88f; At t(35.6f, -7.2f); { With m((uint8_t)PLASTER); lathe({ {1.15f,13.f}, {1.2f,18.2f}, {1.3f,18.35f}, {.01f,18.4f} }, 32); } { With r((uint8_t)PLASTER); lathe({ {1.17f,18.4f}, {1.17f,19.1f} }, 32); } With m((uint8_t)TRIM); lathe({ {1.22f,19.05f}, {1.4f,19.05f}, {1.42f,19.22f}, {1.2f,19.24f} }, 32); for (int i = 0; i < 30; i++) { float e = 2*PI*i/30; With c(move(V3(sinf(e)*1.3f, 18.35f, cosf(e)*1.3f))); lathe({ {.08f,0}, {.10f,.2f}, {.05f,.45f}, {.08f,.72f} }, 6); } }
  { part(); At t(36.8f, -2.4f); { With m((uint8_t)PLASTER); lathe({ {.9f,5.7f}, {1.45f,6.25f}, {1.55f,6.4f}, {1.55f,7.65f}, {.01f,7.7f} }, 32); } lip(1.5f, 6.3f, .06f, .16f); }
  { part(); With q(layer(-3.4f)); With m((uint8_t)STONE); stairs(36.4f, 7.7f, 38.3f, 11.6f, -1.2f, 0, 999, .24f); }
  // the wall of brick with winding stairs: the face with the flowers grows out of it
  { part(); With q(layer(-9.6f)); With m((uint8_t)STONE); cutout({ {31.2f,13.8f},{34.7f,13.8f},{34.1f,15.4f},{33.8f,16.6f},{33.9f,17.6f},{34.5f,19.0f},{35.1f,20.4f},{35.6f,22.2f},{34.0f,23.0f},{31.4f,23.0f},{30.4f,21.6f},{29.2f,21.0f},{29.2f,13.8f} }, 0, -1.6f); }
  { part(); crag({ { 31.2f, 23.6f, -10.2f, V3(1.4f,2.8f,1.0f) }, { 33.2f, 23.4f, -10.4f, V3(1.6f,2.4f,.9f) }, { 32.4f, 20.0f, -10.0f, V3(1.2f,1.6f,.8f) } }, .13f, .5f); }
  // behind them: the coral slab beside the head's neck, the wall that shuts the view to the sky
  { part(); tone[obj] = .84f; With q(layer(-8.6f)); With m((uint8_t)PLASTER); cutout({ {34.55f,18.6f},{35.9f,18.6f},{35.75f,21.3f},{35.35f,21.6f},{35.0f,20.6f} }, 0, -.5f); }
  { part(); With q(layer(-11.4f)); With m((uint8_t)STONE); box(V3(30.6f,.4f,-1.f), V3(37.8f,19.6f,0)); }
}
