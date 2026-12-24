// h_hands.h : the face that hides behind its hand. Folds of cloth stand up like a crown; it is held up by the neck, the rock and two poles.
#pragma once
#include "feathers.h"
#include "marks.h"
inline float dug(float d, float line, float half, float deep) { return max(d, -max(line-half, -(d+deep))); }      // a gap along a line, this deep
const float HANDS_Z = -6.f;
void hidingHead() {
  part(); static Likeness& l = handsFace(); static const Line edge = { {-19.2f,14.7f},{-18.95f,15.2f},{-18.3f,15.4f},{-17.9f,15.1f},{-17.66f,14.6f},{-17.3f,15.15f},{-17.02f,15.4f},{-16.78f,15.05f},{-16.55f,14.62f},{-16.3f,14.46f},{-16.05f,14.6f},{-15.75f,15.2f},{-15.4f,15.72f},{-15.13f,16.0f},{-14.93f,15.74f},{-14.6f,16.0f},{-14.2f,16.18f},{-13.98f,16.0f},{-13.88f,15.3f},{-13.86f,14.6f},{-13.62f,13.7f},{-13.2f,12.75f},{-13.04f,12.2f},{-13.2f,11.3f},{-13.55f,10.4f},{-13.8f,9.6f},{-13.86f,8.9f},{-13.62f,7.9f},{-13.4f,7.0f},{-13.86f,6.35f},{-13.98f,4.2f},{-15.45f,4.2f},{-15.9f,5.6f},{-15.95f,6.9f},{-16.5f,7.0f},{-17.3f,7.02f},{-17.9f,7.4f},{-18.35f,8.1f},{-18.62f,9.0f},{-18.72f,9.6f},{-19.0f,9.62f},{-19.22f,10.2f},{-19.2f,11.5f},{-19.08f,12.6f},{-19.0f,13.4f} };
  static const Field rim = rimField(curve(edge, true, 4), 1.6f, .03f), folds = strokeField({
    { { {-17.42f,14.9f},{-17.62f,14.f},{-17.75f,13.1f} }, .13f, .07f }, { { {-16.62f,14.4f},{-16.6f,13.4f},{-16.45f,12.3f} }, .15f, .07f }, { { {-15.95f,14.9f},{-15.98f,13.6f},{-16.05f,12.5f} }, .13f, .06f }, { { {-15.45f,15.6f},{-15.42f,14.2f},{-15.5f,12.7f} }, .13f, .06f }, { { {-14.92f,15.7f},{-14.75f,14.6f},{-14.9f,12.8f} }, .14f, .09f }, { { {-14.42f,15.9f},{-14.35f,14.6f},{-14.35f,12.9f} }, .11f, .05f }, { { {-14.05f,14.6f},{-13.95f,13.6f},{-13.75f,12.8f} }, .11f, .05f },
    { { {-16.1f,11.86f},{-15.4f,11.68f},{-14.6f,11.60f},{-13.75f,11.74f} }, .085f, .26f, .2f }, { { {-15.6f,10.35f},{-15.0f,10.12f},{-14.3f,10.15f},{-13.8f,10.4f} }, .07f, .14f, .3f }, { { {-14.95f,9.95f},{-14.72f,9.6f},{-14.66f,9.0f},{-14.7f,8.2f} }, .06f, .13f }, { { {-14.95f,9.88f},{-14.5f,9.55f},{-14.05f,9.55f} }, .07f, .12f }, { { {-15.05f,8.2f},{-15.1f,7.4f} }, .08f, .10f }, { { {-14.35f,9.3f},{-14.25f,8.f},{-14.05f,7.f} }, .10f, .10f }, { { {-15.75f,8.58f},{-15.4f,8.54f},{-15.1f,8.6f},{-14.82f,8.75f} }, .045f, .22f } }, boxOf(edge, .5f));
  static auto shape = [](V3 q) {
    float d = l.at(q)*.9f; if (d > 4) return d;
    d = smin(d, cap(q, V3(-14.72f,10.2f,1.7f), V3(-14.62f,7.2f,1.9f), .86f, 1.02f), .5f); d = smin(d, cap(q, V3(-14.62f,7.2f,1.9f), V3(-14.75f,4.f,1.9f), 1.02f, .95f), .3f);
    float up = ell(q-V3(-15.6f,13.3f,1.35f), V3(2.75f,2.3f,2.15f)); up = smin(up, cap(q, V3(-17.2f,13.4f,2.0f), V3(-17.02f,15.3f,1.7f), .66f, .14f), .5f); up = smin(up, cap(q, V3(-15.4f,13.8f,2.4f), V3(-15.13f,15.9f,2.0f), .85f, .14f), .5f); up = smin(up, cap(q, V3(-14.45f,13.8f,1.9f), V3(-14.18f,16.1f,1.6f), .72f, .14f), .5f); d = smin(d, up, .5f);
    d = smin(d, cap(q, V3(-15.75f,12.28f,3.25f), V3(-13.6f,12.40f,2.45f), .44f, .40f), .28f);                                     // the heavy brow
    d = smin(d, cap(q, V3(-18.38f,14.5f,1.15f), V3(-18.75f,10.8f,1.25f), .80f, .42f), .14f); d = smin(d, ell(q-V3(-17.35f,11.3f,1.65f), V3(1.55f,2.3f,1.40f)), .35f); d = smin(d, ell(q-V3(-14.80f,10.92f,2.35f), V3(1.10f,.66f,.78f)), .30f);                                                          // the pale palm behind
    d = smin(d, ell(q-V3(-15.24f,9.22f,2.95f), V3(.47f,.64f,.62f)), .10f); d = smin(d, ell(q-V3(-15.28f,8.28f,2.9f), V3(.45f,.27f,.50f)), .08f);      // the lips, pushed out
    d = smin(d, cap(q, V3(-16.02f,12.f,3.2f), V3(-15.78f,9.75f,3.45f), .20f, .31f), .18f);                                        // the nose
    d += folds(q.x, q.y)*.8f;
    float h = ell(q-V3(-17.15f,8.35f,2.75f), V3(1.45f,1.38f,1.15f)); h = smax(h, -(q.y-7.05f)*.8f, .3f);                             // the back of the hand, burnt below the knuckles
    auto finger = [&](V3 a, V3 b, V3 c, V3 e, float r0, float r1, float r2, float r3) { float f = cap(q, a, b, r0, r1); f = smin(f, cap(q, b, c, r1, r2), .06f); return smin(f, cap(q, c, e, r2, r3), .10f); };
    h = smin(h, finger(V3(-18.38f,11.72f,2.35f), V3(-18.50f,10.9f,2.75f), V3(-18.42f,9.6f,3.0f), V3(-17.95f,8.3f,3.0f), .32f, .43f, .45f, .48f), .10f);
    h = smin(h, finger(V3(-17.30f,13.05f,2.75f), V3(-17.47f,12.1f,3.10f), V3(-17.50f,10.1f,3.40f), V3(-17.25f,8.5f,3.3f), .27f, .39f, .42f, .47f), .09f);
    h = smin(h, finger(V3(-16.80f,12.05f,3.25f), V3(-16.72f,10.9f,3.55f), V3(-16.42f,9.6f,3.75f), V3(-16.45f,8.2f,3.4f), .28f, .39f, .41f, .48f), .09f);
    h = smin(h, finger(V3(-18.02f,12.75f,2.2f), V3(-18.0f,11.6f,2.55f), V3(-18.0f,10.4f,2.7f), V3(-17.95f,9.4f,2.7f), .15f, .19f, .20f, .20f), .06f); h = smin(h, finger(V3(-19.02f,12.4f,1.4f), V3(-19.05f,11.4f,1.7f), V3(-19.05f,10.6f,1.8f), V3(-19.02f,9.9f,1.9f), .18f, .25f, .27f, .24f), .06f);
    h = smin(h, finger(V3(-16.22f,11.9f,2.9f), V3(-16.08f,10.9f,3.25f), V3(-15.98f,10.0f,3.45f), V3(-16.1f,9.3f,3.4f), .16f, .25f, .27f, .28f), .06f);
    if (q.y < 9.6f) h += .07f*ridged(q*1.5f, 3)*smooth(9.6f, 8.9f, q.y);
    for (float y : { 11.35f, 10.35f, 9.4f }) h += .014f*bell((q.y-y-.05f*sinf(q.x*7))/.05f);      // the joints
    h += .05f*ridged(V3(q.x*1.7f, q.y*.75f, q.z*1.7f), 3)-.02f; d = smin(d, h, .05f);
    return d+.030f*fbm(V3(q.x*1.5f, q.y*.45f, q.z*1.5f), 3)+.006f*noise(q*6.f); };
  With m((uint8_t)FLESH); drawn([](V3 q) { float d = shape(q); if (d > 1.2f || d < -2) return max(d, -1.4f-q.z); return max(max(d, (rim(q.x, q.y)+.02f*noise(q*4.f))*.9f), -1.4f-q.z)*.92f; }, V3(-19.6f,4.1f,-1.6f), V3(-12.8f,16.5f,4.9f), .045f, HANDS_Z);
  With w((uint8_t)TRIM); for (float x : { -18.66f, -16.96f }) rod(spotAt(x, x < -18 ? 9.7f : 10.2f, HANDS_Z+3.95f), spotAt(x, 3.4f, HANDS_Z+4.45f), .085f, 8); rod(spotAt(-18.55f, 9.f, HANDS_Z+4.2f), spotAt(-18.30f, 7.5f, HANDS_Z+3.8f), .04f, 6); rod(spotAt(-18.30f, 7.5f, HANDS_Z+3.8f), spotAt(-18.46f, 3.6f, HANDS_Z+3.9f), .06f, 6);
}
