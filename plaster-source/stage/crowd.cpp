// crowd.cpp : the people before the stage, cast in the same plaster, seen from behind and a little from above.
// Each stands alone in a picture of its own; crowd.py puts all of them on one sheet for the player.
// crowd <height of a picture> <rays> [first last]
#include "p_kit.h"
enum { FIST, OPEN_, POINTER, PHONE, CUP, LOOSE, HORNS, NO_HAND };                  // what a hand does
enum { CROPPED, LONGHAIR, TAIL, BUN, BUNS, CURLS, CAP, BUCKET, STRAW, BOB, BANDANA, BRAIDS, SHAVED };      // hair and hats
enum { TEE, TANK, BARE, HOOD, CROP, LOOSE_, CAPE, BAG };                     // what they wear
struct Arm { V3 up, fore; int hand; };                                      // which way both parts of an arm point, outwards is +x
struct Who { Arm l, r; int hair, top; float broad, tall, tilt, turn, nod; float shirt, dye; };      // how light shirt and hair are
struct Frame { float left, low, high; };                                    // metres that its picture shows, three wide to four high
static const Shape NOTHING = [](V3) { return 1e3f; };

float fold(V3 p, float sd) { return .012f*fbm(V3(p.x*8.f+p.y*2.f, p.y*4.2f, p.z*8.f)+V3(sd), 3)+.010f*ridged(V3(p.x*3.4f-p.y*1.8f, p.y*2.1f+p.x, p.z*3.f)+V3(sd*1.7f), 2); }
void hand(V3 w, V3 d, int kind, float side, float s) {      // w: wrist, d: which way it points; the palm faces the stage
  if (kind == NO_HAND) return; V3 n = unit(V3(0, 0, -1)-d*dot(V3(0, 0, -1), d)); if (len(V3(0,0,-1)-d*dot(V3(0,0,-1), d)) < .2f) n = unit(V3(0,1,0)-d*d.y); V3 a = cross(d, n)*side; bool wide = kind == OPEN_;
  net([=](V3 p) { V3 q = p-w; q = V3(dot(q, a), dot(q, d), dot(q, n))/s; float r;
    if (kind == OPEN_ || kind == LOOSE) { r = slab(q-V3(0,.048f,0), V3(.040f,.050f,.015f), .014f); for (int i = 0; i < 4; i++) { float x = -.030f+i*.020f, l = i == 0 || i == 3 ? .062f : .078f, k = wide ? 2.1f : 1.05f; r = smin(r, cap(q, V3(x,.092f,0), V3(x*k,.095f+l,wide ? .004f : .02f), .0105f, .0085f), .010f); } r = smin(r, cap(q, V3(-.034f,.030f,.004f), V3(wide ? -.085f : -.055f,wide ? .085f : .095f,.014f), .013f, .010f), .012f); }
    else { r = smin(ell(q-V3(0,.052f,.012f), V3(.043f,.050f,.036f)), slab(q-V3(0,.066f,.014f), V3(.041f,.030f,.030f), .014f), .02f); if (kind == POINTER || kind == HORNS) r = smin(r, cap(q, V3(-.028f,.085f,0), V3(-.030f,.168f,-.004f), .0115f, .009f), .008f); if (kind == HORNS) r = smin(r, cap(q, V3(.030f,.085f,0), V3(.034f,.150f,-.004f), .010f, .008f), .008f); r = smin(r, cap(q, V3(-.036f,.03f,.02f), V3(-.030f,.075f,.045f), .012f, .010f), .010f); }
    return smin(r, cap(q, V3(0,-.03f,0), V3(0,.02f,0), .026f, .030f), .02f)*s; }, w-V3(.24f)*s, w+V3(.24f)*s, .0072f);
  if (kind == PHONE) { V3 c = w+d*(.115f*s)-n*.03f, u = d*.078f, v = a*.038f; { With m((uint8_t)DARK); V3 k = n*.005f; quad(c-u-v+k, c-u+v+k, c+u+v+k, c+u-v+k); quad(c-u-v-k*.6f, c-u+v-k*.6f, c+u+v-k*.6f, c+u-v-k*.6f); } With g((uint8_t)GLOW); V3 b = c-n*.0052f; u = u*.92f; v = v*.90f; quad(b-u-v, b-u+v, b+u+v, b+u-v); }
  if (kind == CUP) { V3 c = w+d*(.06f*s)-n*.0f; With m(move(c), (uint8_t)TRIM); lathe({ {.001f,-.05f}, {.030f,-.05f}, {.040f,.075f}, {.036f,.075f}, {.030f,-.02f}, {.001f,-.02f} }, 14); }
}
void hair(int kind, V3 c, float sd) {      // c: middle of the head
  With m((uint8_t)COPPER); auto strands = [=](V3 p, float k) { return k*sinf(p.x*170+9*noise(V3(p.x*9.f, p.y*3.f, p.z*9.f)+V3(sd)))+.004f*fbm(p*14.f+V3(sd), 2); }; const V3 R(.077f,.108f,.096f); auto skull = [=](V3 p, float more) { return ell(p-c-V3(0,.004f,.004f), R+V3(more)); };
  Shape f = NOTHING; V3 lo = c-V3(.17f,.30f,.17f), hi = c+V3(.17f,.24f,.22f); float cut = c.y-.066f;
  switch (kind) {
    case CROPPED: f = [=](V3 p) { return smax(skull(p, .013f)-.006f*fbm(p*26.f+V3(sd), 2), cut+.012f*noise(p*30.f)-p.y-.35f*max(0.f, -p.z+c.z), .02f); }; break;
    case SHAVED: f = [=](V3 p) { return smax(skull(p, .004f), cut+.02f-p.y-.4f*max(0.f, -p.z+c.z), .01f); }; break;
    case LONGHAIR: f = [=](V3 p) { float d = skull(p, .017f), y = c.y-p.y; V3 q = p-c; float w = .082f+.022f*smooth(0, .22f, y); d = smin(d, smax(slab(V3(q.x, q.y+.15f, q.z-.052f-.020f*smooth(.0f,.2f,y)), V3(w,.215f,.046f), .044f), -1.f, .01f), .05f); return smax(d+strands(p, .0035f), c.y-.345f+.03f*noise(V3(p.x*22, 0, 3+sd))-p.y, .02f); }; lo.y = c.y-.42f; break;
    case BOB: f = [=](V3 p) { V3 q = p-c; float d = smin(skull(p, .019f), ell(q-V3(0,-.045f,.012f), V3(.108f,.095f,.100f)), .03f); return smax(d+strands(p, .003f), c.y-.125f-p.y, .015f); }; break;
    case TAIL: f = [=](V3 p) { float d = smax(skull(p, .009f)+strands(p, .0015f), cut-p.y, .02f); V3 r = c+V3(0,.055f,.088f); d = smin(d, ell(p-r, V3(.028f,.026f,.024f)), .012f); d = smin(d, smin(cap(p, r+V3(0,.004f,.018f), r+V3(.012f,-.075f,.062f), .026f, .037f), cap(p, r+V3(.012f,-.075f,.062f), r+V3(.030f,-.255f,.045f), .037f, .012f), .03f)+strands(p, .003f), .008f); return d; }; hi.z += .06f; break;
    case BUN: f = [=](V3 p) { float d = smax(skull(p, .009f)+strands(p, .0015f), cut-p.y, .02f); return smin(d, ell(p-c-V3(0,.128f,.030f), V3(.052f,.044f,.050f))-.006f*sinf(26*atan2f(p.x, p.z-c.z)+p.y*60), .010f); }; break;
    case BUNS: f = [=](V3 p) { float d = smax(skull(p, .009f)+.004f*smooth(.006f, 0, fabsf(p.x)), cut-p.y, .02f); V3 q(fabsf(p.x), p.y, p.z); return smin(d, ell(q-V3(.066f,c.y+.098f,c.z+.02f), V3(.042f,.040f,.040f))-.005f*sinf(q.y*140), .008f); }; break;
    case CURLS: f = [=](V3 p) { return smax(ell(p-c-V3(0,.028f,.012f), V3(.128f,.142f,.132f))-.028f*fbm(p*15.f+V3(sd), 3)-.012f*ridged(p*24.f+V3(sd), 2), c.y-.115f-p.y, .03f); }; hi = hi+V3(.03f,.03f,.02f); lo.x -= .03f; break;
    case CAP: f = [=](V3 p) { float h = smax(skull(p, .010f), cut+.004f-p.y, .02f); float d = smax(ell(p-c-V3(0,.016f,.004f), V3(.093f,.112f,.110f)), c.y+.020f-p.y, .006f); V3 q = p-c-V3(0,.018f,.115f); q.y += .5f*q.z*q.z*3+.9f*q.x*q.x; d = smin(d, slab(q, V3(.072f,.0055f,.062f), .0055f), .010f); d = min(d, len(p-c-V3(0,.130f,.004f))-.010f); return min(h, d); }; break;
    case BUCKET: f = [=](V3 p) { float h = smax(skull(p, .010f), cut-p.y, .02f); V3 q = p-c; float r = sqrtf(q.x*q.x+q.z*q.z*.9f), y = q.y; float top = smax(smax(r-.098f-.12f*(.12f-y)*.5f, y-.128f, .02f), .035f-y, .004f), brim = fabsf(r-mixf(.150f, .104f, clampf((y+.025f)/.06f, 0, 1)))-.006f; brim = smax(brim, max(y-.045f, -.028f-y), .006f); return min(h, smin(top, brim, .008f)); }; break;
    case STRAW: f = [=](V3 p) { float h = smax(skull(p, .010f), cut-p.y, .02f); V3 q = p-c; float r = sqrtf(q.x*q.x+q.z*q.z); float top = smax(smax(r-.094f+.10f*max(0.f,q.y-.06f), q.y-.150f-.02f*cosf(q.x*24), .015f), .03f-q.y, .004f); float y = q.y-.036f-.20f*sq(max(0.f, r-.09f))*5+.010f*sinf(atan2f(q.x, q.z)*2+sd); float brim = smax(fabsf(y)-.006f, r-.205f, .006f); return min(h, smin(top, brim, .010f)+.0012f*sinf(r*520)); }; lo = lo-V3(.08f,0,.08f); hi = hi+V3(.08f,0,.06f); break;
    case BANDANA: f = [=](V3 p) { float d = smax(skull(p, .015f)-.010f*fbm(p*18.f+V3(sd), 3), cut-.03f-p.y, .02f); V3 q = p-c-V3(0,.030f,.004f); q.y -= .12f*q.z; float r = sqrtf(sq(q.x/.096f)+sq(q.z/.118f)); d = min(d, smax(fabsf(r-1)*.10f-.007f, fabsf(q.y)-.020f, .005f)); d = min(d, min(cap(p, c+V3(.004f,.042f,.124f), c+V3(.034f,-.055f,.128f), .013f, .009f), cap(p, c+V3(-.004f,.042f,.124f), c+V3(-.028f,-.075f,.126f), .013f, .009f))); return d; }; break;
    case BRAIDS: f = [=](V3 p) { float d = smax(skull(p, .010f)+.005f*smooth(.007f, 0, fabsf(p.x)), cut-p.y, .02f); V3 q(fabsf(p.x), p.y, p.z); float y = c.y-.05f-p.y, t = clampf(y/.30f, 0, 1); V3 a(.058f+.030f*t, p.y, c.z+.070f+.030f*t); float k = .021f*(1-.35f*t)*(1+.22f*fabsf(sinf(p.y*82))); return smin(d, smax(len(V3(q.x-a.x, 0, q.z-a.z))-k, max(-y-.02f, y-.30f), .010f), .010f); }; lo.y = c.y-.42f; break;
  }
  net(f, lo, hi, .0085f);
}
void figure(const Who& w, bool legs = true, bool sits = false) {
  With all(move(V3(0, .9f, 0)).in(turnZ(w.tilt)).in(turnY(w.turn)).in(size(w.tall)).in(move(V3(0, -.9f, 0)))); const float B = w.broad, sd = dice.in(0, 60); V3 S[2], E[2], W[2], U[2], F[2]; int H[2]; float lift = 0;
  for (int i = 0; i < 2; i++) { float s = i ? 1 : -1; const Arm& a = i ? w.r : w.l; U[i] = unit(V3(a.up.x*s, a.up.y, a.up.z)); F[i] = unit(V3(a.fore.x*s, a.fore.y, a.fore.z)); float high = max(U[i].y, 0.f); lift = max(lift, high); S[i] = V3(s*(.176f*B-.024f*high), 1.425f+.058f*high, 0); E[i] = S[i]+U[i]*.285f; W[i] = E[i]+F[i]*.258f; H[i] = a.hand; }
  V3 S0 = S[0], S1 = S[1], E0 = E[0], E1 = E[1], W0 = W[0], W1 = W[1], U0 = U[0], U1 = U[1]; const V3 C(w.nod*.4f, 1.655f, -.012f); const int top = w.top; const bool girl = B < .93f; const float hipW = girl ? 1.06f : .98f;
  auto torso = [=](V3 p) { V3 q(fabsf(p.x), p.y, p.z); float d = ell(p-V3(0,1.285f,0), V3(.163f*B,.190f,.106f)); d = smin(d, ell(p-V3(0,1.075f,-.004f), V3(girl ? .118f : .134f,.180f,.090f)), .07f); d = smin(d, ell(p-V3(0,.930f,.006f), V3(.158f*hipW,.128f,.114f)), .06f); d = smin(d, cap(q, V3(.02f,1.505f,.012f), V3(.150f*B,1.452f+.03f*lift,.004f), .046f, .040f), .05f); d = smin(d, ell(q-V3(.080f*B,1.345f+.03f*lift,.070f), V3(.056f,.080f,.034f)), .05f); d = smin(d, min(ell(p-S0, V3(.060f,.062f,.056f)*(.75f+.25f*B)), ell(p-S1, V3(.060f,.062f,.056f)*(.75f+.25f*B))), .05f); d = smin(d, ell(q-V3(.060f,.880f,.036f), V3(.092f*hipW,.092f,.070f)), .07f); return d+.010f*smooth(.020f, 0, q.x)*smooth(1.5f, 1.4f, p.y)*smooth(.95f, 1.05f, p.y)*(p.z > 0 ? 1 : 0); };
  auto arms = [=](V3 p) { float b = .80f+.20f*B; float d = 1e3f; for (int i = 0; i < 2; i++) { V3 s = i ? S1 : S0, e = i ? E1 : E0, h = i ? W1 : W0; float a = smin(cap(p, s, e, .049f*b, .041f*b), cap(p, e, h, .041f*b, .026f*b), .016f); a = smin(a, cap(p, mix(e, h, .10f), mix(e, h, .46f), .044f*b, .038f*b), .03f); a = smin(a, cap(p, mix(s, e, .25f), mix(s, e, .70f), .051f*b, .047f*b), .03f); d = min(d, a); } return d; };
  auto skin_ = [=](V3 p) { float d = ell(p-C, V3(.077f,.108f,.096f)); d = smin(d, ell(p-C-V3(0,-.058f,-.034f), V3(.056f,.060f,.056f)), .03f); d = smin(d, min(ell(p-C-V3(.079f,-.008f,.006f), V3(.012f,.030f,.019f)), ell(p-C-V3(-.079f,-.008f,.006f), V3(.012f,.030f,.019f))), .008f); d = smin(d, cap(p, V3(0,1.455f,.014f), C+V3(0,-.075f,.012f), .058f*(.8f+.2f*B), .052f*(.8f+.2f*B)), .035f); return smin(d, arms(p), .03f); };
  const bool shows = top == TANK || top == BARE || top == CROP; Shape body = [=](V3 p) { float d = skin_(p); return shows ? smin(d, torso(p), .035f) : d; }; V3 lo = vmin(V3(-.30f,.70f,-.24f), vmin(vmin(E0, E1), vmin(W0, W1))-V3(.08f)), hi = vmax(V3(.30f,1.80f,.26f), vmax(vmax(E0, E1), vmax(W0, W1))+V3(.08f)); { With m((uint8_t)FLESH); net(body, lo, hi, .0125f); for (int i = 0; i < 2; i++) hand(W[i], F[i], H[i], i ? 1.f : -1.f, .92f+.10f*B); }
  // clothes
  light_[SHELL] = w.shirt; light_[COPPER] = w.dye; { With m((uint8_t)SHELL); float hem = top == CROP ? 1.16f : top == TANK ? .95f : .90f+.05f*lift, loose = top == HOOD ? .030f : top == LOOSE_ ? .030f : top == TANK ? .019f : .017f, sleeve = top == HOOD ? 1.f : .60f; bool sleeves = top != TANK && top != CROP;
    if (top != BARE) net([=](V3 p) { float d = torso(p)-loose; if (top == LOOSE_ || top == HOOD || top == TEE) d = smin(d, ell(p-V3(0,1.04f,0), V3(.165f*B,.20f,.120f)), .06f); if (sleeves) for (int i = 0; i < 2; i++) { V3 s = i ? S1 : S0, e = i ? E1 : E0, h = i ? W1 : W0, u = i ? U1 : U0; float a = cap(p, s, e, .054f+loose*.55f, .052f+loose*(top == HOOD ? .5f : .95f)); if (sleeve > .9f) a = smin(a, cap(p, e, mix(e, h, .92f), .050f+loose*.4f, .036f+loose*.35f), .03f); else a = smax(a, dot(p-mix(s, e, sleeve), u), .010f); d = smin(d, a, .040f); }
      d -= fold(p, sd)*(top == TANK || top == CROP ? .7f : top == LOOSE_ ? 2.2f : 1.7f); d = smax(d, hem+.012f*noise(V3(p.x*14, sd, p.z*14))-p.y, .012f); if (!sleeves) { V3 q(fabsf(p.x), p.y, p.z); float arm_ = .115f*B-.25f*max(0.f, 1.36f-p.y); d = smax(d, min(q.x-max(.105f*B, arm_+.02f), p.y-1.315f), .01f); d = smax(d, -(ell(p-V3(0,1.52f,.03f), V3(.070f,.165f,.16f))), .01f); } else d = smax(d, -(ell(p-V3(0,1.555f,.0f), V3(.082f,.070f,.088f))), .010f); return d; }, vmin(V3(-.32f,.84f,-.24f), vmin(E0, E1)-V3(.10f)), vmax(V3(.32f,1.62f,.28f), vmax(vmax(E0, E1), sleeve > .9f ? vmax(W0, W1) : V3(-9))+V3(.10f)), .0125f);
    if (top == HOOD) net([=](V3 p) { V3 q = p-V3(0,1.475f,.085f); float d = ell(q, V3(.120f,.085f,.062f)); d = smax(d, -ell(q-V3(0,.050f,-.012f), V3(.085f,.062f,.038f)), .02f); return d-fold(p, sd+9)*.8f; }, V3(-.2f,1.34f,-.02f), V3(.2f,1.62f,.2f), .011f);
    if (top == BAG) { With t((uint8_t)TRIM); net([=](V3 p) { V3 q = p-V3(0,1.235f,.165f); float d = slab(q, V3(.125f+.02f*q.y,.165f,.062f), .055f)-fold(p, sd+4)*.7f; d = smin(d, slab(q-V3(0,-.055f,.058f), V3(.085f,.070f,.022f), .022f), .010f); V3 r(fabsf(p.x), p.y, p.z); d = min(d, cap(r, V3(.075f,1.39f,.150f), V3(.105f,1.50f,.02f), .014f, .014f)); return d; }, V3(-.2f,1.02f,-.04f), V3(.2f,1.56f,.28f), .011f); }
    if (top == CAPE) sheet(70, 46, [=](float u, float v) { float a = (u-.5f)*2, y = mixf(1.485f, .74f, v)-.045f*a*a*(1-v)-.035f*sq(fabsf(a))*v, wide = mixf(.215f*B, .30f, powf(v, .7f)), wave = .030f*sinf(a*9+sd+v*1.5f)*(.25f+v)+.014f*sinf(a*21+sd*2)*v; return V3(a*wide, y+.012f*sinf(a*7+sd), .118f+.050f*v-.105f*a*a*(1-.35f*v)+wave); }); }
  if (legs) { With m((uint8_t)WOOD); light_[WOOD] = .30f+.34f*fract(sd*3.1f); net([=](V3 p) { V3 q(fabsf(p.x), p.y, p.z); float d = smin(ell(p-V3(0,.93f,.006f), V3(.158f*hipW,.128f,.114f)), ell(q-V3(.060f,.880f,.036f), V3(.092f*hipW,.092f,.070f)), .07f); d = smin(d, sits ? cap(q, V3(.09f,.88f,0), V3(.105f,.80f,-.34f), .080f, .062f) : cap(q, V3(.082f,.90f,0), V3(.095f,.42f,.0f), .086f, .062f), .05f); d -= .012f+fold(p, sd+20)*.6f; return smax(d, p.y-1.0f, .01f); }, V3(-.27f,sits ? .66f : .40f,sits ? -.46f : -.2f), V3(.27f,1.03f,.22f), .0135f); }
  hair(w.hair, C, sd);
}
// ---- who is there. The first ones dance, the last ones wait for the music.
static const Arm HIGH_{ {.28f,.92f,-.22f}, {.02f,.98f,-.18f}, OPEN_ }, UPFIST{ {.42f,.84f,-.26f}, {-.12f,.97f,-.16f}, FIST }, WIDE{ {.62f,.76f,-.14f}, {.40f,.90f,-.12f}, OPEN_ }, BENT{ {.86f,.46f,-.20f}, {-.05f,.98f,-.16f}, OPEN_ }, CLAP_{ {.52f,.80f,-.26f}, {-.62f,.76f,-.16f}, LOOSE }, HEART_{ {.62f,.76f,-.14f}, {-.66f,.72f,-.08f}, LOOSE }, SKY_{ {.22f,.95f,-.20f}, {-.05f,.99f,-.08f}, POINTER }, FILM{ {.42f,.62f,-.62f}, {-.10f,.96f,-.26f}, PHONE }, ROCKS{ {.36f,.88f,-.30f}, {.04f,.98f,-.16f}, HORNS }, CHEERS{ {.40f,.84f,-.36f}, {.02f,.98f,-.16f}, CUP },
  DOWN_{ {.16f,-.98f,.02f}, {.02f,-.97f,-.22f}, LOOSE }, PUMP{ {.50f,-.60f,-.55f}, {-.10f,.80f,-.58f}, FIST }, CHEST{ {.34f,-.90f,-.22f}, {-.66f,.36f,-.66f}, LOOSE }, HIP{ {.62f,-.76f,.14f}, {-.78f,-.56f,-.22f}, LOOSE }, POCKET{ {.36f,-.92f,.10f}, {-.42f,-.88f,-.18f}, NO_HAND }, CROSS_{ {.36f,-.88f,-.28f}, {-.88f,.10f,-.44f}, NO_HAND }, SIP{ {.36f,-.84f,-.36f}, {-.34f,.70f,-.62f}, CUP }, NECK{ {.74f,.46f,-.18f}, {-.86f,.34f,.36f}, LOOSE }, TEXT_{ {.30f,-.88f,-.32f}, {-.52f,.40f,-.74f}, NO_HAND }, LOW{ {.70f,-.36f,-.40f}, {.12f,.96f,-.22f}, OPEN_ }, OVER{ {.90f,.18f,.24f}, {.40f,-.88f,.18f}, LOOSE }, HOLD_{ {.40f,-.62f,-.62f}, {-.36f,.80f,-.40f}, FIST };
struct Cell { const char* name; vector<Who> who; Frame show; };
static const Frame PLAIN_{ -.6f, .75f, 1.6f }, ROOMY{ -.675f, .73f, 1.8f };
static const vector<Cell> CAST = {      //        left   right  hair    top     broad tall  tilt   turn   nod   shirt dye
  { "up",      { { HIGH_, HIGH_, CROPPED, TEE,          1.f, 1.02f, .02f, .10f, .0f, .72f, .36f } }, PLAIN_ },
  { "hop",     { { UPFIST, UPFIST, CURLS, TANK, .88f, .97f, -.03f, -.16f, .02f, .78f, .34f } }, PLAIN_ },
  { "fist",    { { PUMP, UPFIST, CAP, TEE,      1.04f, 1.03f, -.05f, .12f, .02f, .50f, .44f } }, PLAIN_ },
  { "wide",    { { WIDE, WIDE, LONGHAIR, CROP,      .85f, .95f, .03f, .0f, -.02f, .80f, .40f } }, ROOMY },
  { "point",   { { HIP, SKY_, SHAVED, BARE,     1.06f, 1.03f, -.05f, .18f, .02f, .70f, .50f } }, PLAIN_ },
  { "bent",    { { BENT, BENT, BUCKET, TEE,     1.f, 1.0f, .0f, -.08f, .0f, .62f, .66f } }, PLAIN_ },
  { "clap",    { { CLAP_, CLAP_, BUN, TANK,       .86f, .96f, .02f, .10f, .0f, .74f, .32f } }, PLAIN_ },
  { "film",    { { DOWN_, FILM, CROPPED, LOOSE_,   1.02f, 1.02f, .02f, -.14f, .01f, .68f, .30f } }, PLAIN_ },
  { "heart",   { { HEART_, HEART_, TAIL, TEE,     .87f, .96f, .0f, .06f, .0f, .82f, .46f } }, PLAIN_ },
  { "horns",   { { CHEST, ROCKS, BANDANA, TANK,   1.04f, 1.02f, .04f, -.10f, -.02f, .44f, .34f } }, PLAIN_ },
  { "cheers",  { { UPFIST, CHEERS, STRAW, LOOSE_, .98f, 1.0f, -.03f, .10f, .0f, .76f, .70f } }, PLAIN_ },
  { "buns",    { { HIGH_, LOW, BUNS, CROP,         .84f, .94f, .05f, -.10f, .02f, .64f, .36f } }, PLAIN_ },
  { "cape",    { { UPFIST, HIGH_, CROPPED, CAPE,     1.f, 1.01f, -.02f, .0f, .0f, .80f, .28f } }, PLAIN_ },
  { "bag",     { { LOW, HIGH_, CAP, BAG,           1.02f, 1.02f, .03f, .08f, .0f, .60f, .52f } }, PLAIN_ },
  { "bob",     { { BENT, HIGH_, BOB, TEE,          .87f, .95f, .04f, -.12f, .02f, .70f, .30f } }, PLAIN_ },
  { "braids",  { { WIDE, UPFIST, BRAIDS, TANK,  .85f, .95f, -.04f, .10f, .0f, .82f, .44f } }, ROOMY },
  { "hood",    { { UPFIST, PUMP, CROPPED, HOOD,   1.05f, 1.02f, .04f, -.06f, -.01f, .58f, .32f } }, PLAIN_ },
  { "both",    { { FILM, DOWN_, LONGHAIR, LOOSE_,    .88f, .97f, -.02f, .16f, .0f, .74f, .36f } }, PLAIN_ },
  { "bare",    { { WIDE, HIGH_, CURLS, BARE,       1.05f, 1.02f, .03f, .0f, .0f, .70f, .28f } }, ROOMY },
  { "reach",   { { DOWN_, HIGH_, TAIL, CROP,        .85f, .95f, -.05f, .20f, .02f, .70f, .52f } }, PLAIN_ },
  { "bucket",  { { SKY_, CHEST, BUCKET, TANK,   .98f, 1.0f, .05f, -.10f, -.02f, .56f, .72f } }, PLAIN_ },
  { "pair",    {}, { -.735f, .73f, 1.80f } },      // arm in arm, the free ones up
  { "rider",   {}, { -.80f, .86f, 2.12f } },      // on somebody's shoulders
  { "rider2",  {}, { -.80f, .86f, 2.12f } },
  { "wait",    { { DOWN_, DOWN_, CROPPED, TEE,      1.f, 1.02f, .0f, .12f, .0f, .72f, .36f } }, PLAIN_ },
  { "hips",    { { HIP, HIP, TAIL, TANK,        .87f, .96f, .02f, -.10f, .0f, .78f, .42f } }, PLAIN_ },
  { "cross",   { { CROSS_, CROSS_, CAP, TEE,      1.05f, 1.03f, .0f, .06f, .0f, .52f, .46f } }, PLAIN_ },
  { "pocket",  { { POCKET, POCKET, SHAVED, HOOD, 1.05f, 1.02f, .01f, -.10f, .01f, .60f, .44f } }, PLAIN_ },
  { "sip",     { { DOWN_, SIP, STRAW, LOOSE_,    .98f, 1.0f, .01f, .14f, .0f, .76f, .70f } }, PLAIN_ },
  { "neck",    { { NECK, DOWN_, LONGHAIR, CROP,      .85f, .95f, .02f, .0f, .02f, .80f, .40f } }, PLAIN_ },
  { "text",    { { TEXT_, TEXT_, CURLS, TEE,      .90f, .97f, .0f, -.12f, .0f, .66f, .30f } }, PLAIN_ },
  { "bucket2", { { POCKET, SIP, BUCKET, TEE,    1.f, 1.0f, -.01f, -.08f, .0f, .62f, .66f } }, PLAIN_ },
  { "buns2",   { { CROSS_, CROSS_, BUNS, BAG,     .86f, .95f, .0f, .10f, .0f, .70f, .36f } }, PLAIN_ },
  { "bob2",    { { DOWN_, HIP, BOB, TEE,         .87f, .95f, -.02f, .10f, .0f, .74f, .30f } }, PLAIN_ },
  { "band",    { { HIP, DOWN_, BANDANA, TANK,      1.04f, 1.02f, .02f, -.12f, .0f, .46f, .34f } }, PLAIN_ },
  { "cape2",   { { DOWN_, DOWN_, CROPPED, CAPE,     1.f, 1.0f, .0f, .08f, .0f, .80f, .28f } }, PLAIN_ },
  { "braids2", { { DOWN_, NECK, BRAIDS, LOOSE_,  .86f, .95f, .02f, .0f, .0f, .72f, .44f } }, PLAIN_ },
  { "bun2",    { { TEXT_, TEXT_, BUN, TANK,       .86f, .96f, .0f, .16f, .0f, .74f, .32f } }, PLAIN_ },
  { "pair2",   {}, { -.81f, .74f, 1.72f } },
  { "tall",    { { CROSS_, CROSS_, CURLS, LOOSE_, 1.04f, 1.06f, .0f, -.06f, .0f, .64f, .28f } }, PLAIN_ },
};
void special(const std::string& n) {
  if (n == "pair" || n == "pair2") { bool up = n == "pair"; { With a(move(V3(-.245f, 0, .02f))); figure({ up ? UPFIST : DOWN_, OVER, CAP, TEE, 1.02f, 1.02f, -.05f, -.04f, .03f, .58f, .48f }); } part(); { With a(move(V3(.225f, 0, -.02f))); figure({ OVER, up ? HIGH_ : HIP, LONGHAIR, CROP, .86f, .95f, .06f, .04f, -.03f, .80f, .38f }); } }
  if (n == "rider" || n == "rider2") { bool one = n == "rider"; { figure({ HOLD_, HOLD_, one ? CROPPED : CAP, TEE, 1.05f, 1.02f, .0f, .0f, .0f, .60f, .34f }); } part(); With a(move(V3(.0f, .600f, .055f))); figure({ one ? WIDE : HIGH_, one ? HIGH_ : CHEERS, one ? LONGHAIR : TAIL, one ? CROP : TANK, .85f, .95f, one ? .05f : -.04f, .0f, one ? .02f : -.02f, .82f, one ? .40f : .48f }, true, true); }
}
int main(int n, char** v) {
  if (n < 3) { printf("crowd <height> <rays> [first last]\n"); return 1; } const int h = atoi(v[1]), w = h*3/4, spp = atoi(v[2]), first = n > 3 ? atoi(v[3]) : 0, last = min((int)CAST.size()-1, n > 4 ? atoi(v[4]) : 999); seconds(); light_[FLESH] = .70f; light_[TRIM] = .66f; bounces = 3;
  FILE* list = fopen("out/crowd.txt", "w"); for (auto& c : CAST) fprintf(list, "%s %.4f %.4f %.4f\n", c.name, c.show.left, c.show.low, c.show.high); fclose(list);
  // The stage lights them from the front and from both sides, over their heads: seen from behind that is a bright edge.
  for (int s = -1; s <= 1; s += 2) for (int i = 0; i < 5; i++) spot(s < 0 ? ARCHES : ARCHES2, i == 4 ? V3(s*4.5f, 21, -16) : V3(s*(12.f+i*3.4f), 6.5f+3.f*(i%3), -16.f+i*3.4f), V3(0, 1.6f, 0), i == 4 ? 520 : 240, 20, 1.6f);
  for (int i = first; i <= last; i++) {
    const Cell& c = CAST[i]; world = World{}; tree = Tree{}; next_ = 1+i*3; put = Place{}; mat = FLESH; part(); if (c.who.empty()) special(c.name); else figure(c.who[0]); double t = seconds(); tree.build();
    float wide = c.show.high*.75f; const float D = 30, eye = 1.55f+D*tanf(8.5f*PI/180); cam.at = V3(0, eye, D); cam.focal = D/wide; cam.cx = -c.show.left/wide; cam.cy = (c.show.low+c.show.high-eye)/wide; auto im = shoot(w, h, spp); keep(im, ("out/crowd-"+std::to_string(i)+".raw").c_str()); printf("%s %zu triangles %.1f s\n", c.name, world.tris(), seconds()-t); }
}
