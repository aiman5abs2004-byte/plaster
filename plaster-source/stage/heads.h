// heads.h : the sculpted heads. A head is 2 high (chin at -1, crown at 1), looks along +z.
// First the plain shape (skull, jaw, cheeks), then everything that makes a face, laid on from the front like strokes.
#pragma once
#include "render.h"
struct Face { float brow = 0, smile = 0, open = 0, shut = 1, lips = 1, nose = 1, jaw = 1, age = 0, eyes = 1, ears = 1, wide = 1, socket = 1, mouth = 1, dent = 1, drop = 0; };
inline float bell(float t) { return expf(-t*t); }
inline float along(const float (*k)[2], int n, float t) { if (t <= k[0][0]) return k[0][1]; for (int i = 0; i+1 < n; i++) if (t <= k[i+1][0]) { float u = (t-k[i][0])/(k[i+1][0]-k[i][0]), m0 = i ? (k[i+1][1]-k[i-1][1])/(k[i+1][0]-k[i-1][0]) : 0, m1 = i+2 < n ? (k[i+2][1]-k[i][1])/(k[i+2][0]-k[i][0]) : 0, w = k[i+1][0]-k[i][0]; float a = 2*u*u*u-3*u*u+1, b = u*u*u-2*u*u+u, c = -2*u*u*u+3*u*u, d = u*u*u-u*u; return a*k[i][1]+b*w*m0+c*k[i+1][1]+d*w*m1; } return k[n-1][1]; }
// How far the surface comes forward at x, y.
inline float strokes(float X, float y, const Face& f) {
  float x = fabsf(X), h = 0;
  // the hollow of the eye under the bone of the brow, deepest beside the nose
  h -= f.socket*(.060f*bell((x-.150f)/.085f)*bell((y-.085f)/.080f)+.044f*bell((x-.275f)/.150f)*bell((y-.070f)/.095f));
  { float by = .195f+.055f*smooth(.05f,.28f,x)-.10f*smooth(.30f,.52f,x)-.11f*f.brow*smooth(.30f,.05f,x)+.03f*f.brow*smooth(.2f,.4f,x), over = y > by ? .105f : .046f; h += (.026f+.034f*f.brow)*bell((y-by)/over)*smooth(.56f,.34f,x)*smooth(-.04f,.12f,x);
    if (f.brow > 0) { h -= .040f*f.brow*bell((x-.045f)/.016f)*bell((y-.22f)/.075f); h -= .016f*f.brow*(bell((y-.36f-.03f*cosf(x*5))/.018f)+bell((y-.47f-.03f*cosf(x*5))/.018f))*smooth(.40f,.2f,x); } }
  // nose: height and half width from the root down to the tip, then the ball of the tip and the wings
  { static const float H[][2] = {{-.430f,0},{-.405f,.018f},{-.375f,.074f},{-.340f,.150f},{-.300f,.186f},{-.25f,.176f},{-.14f,.134f},{-.02f,.090f},{.08f,.052f},{.18f,.020f},{.28f,0}}; static const float W[][2] = {{-.42f,.060f},{-.32f,.078f},{-.26f,.070f},{-.15f,.054f},{-.02f,.048f},{.12f,.062f},{.28f,.10f}}; const float was_ = y; y += f.drop*bell((y+.335f)/.085f); float n = along(H, 11, y)*f.nose, w = along(W, 7, y)*f.wide; float t = x/(w*1.35f); h += n/(1+t*t*sqrtf(t+.02f)*1.25f)*smooth(.34f, .12f, x);
    h += .020f*f.nose*bell(x/.060f)*bell((y+.305f)/.050f);
    float ax = (x-.118f*f.wide)/(.060f*f.wide), ay = (y+.330f)/.056f, r = ax*ax+ay*ay; h += .098f*f.nose*expf(-r*.85f)*(1-.55f*smooth(.10f,.02f,x)); h -= min(1.f, f.nose)*(.020f*bell((x-.186f*f.wide)/.020f)*bell((y+.330f)/.050f)+.012f*bell((x-.080f*f.wide)/.018f)*bell((y+.285f)/.040f));
    h -= .105f*min(1.f, f.nose)*bell((x-.062f*f.wide)/.034f)*bell((y+.388f)/.020f); y = was_; }
  // eyes: the ball under the lids, the line where the lids meet, the fold above
  if (f.eyes <= 0) { h -= .050f*f.socket*bell((x-.255f)/.150f)*bell((y-.030f)/.085f); }
  else { float cx = x-.258f, cy = y-.008f, r = sq(cx/.148f)+sq(cy/.092f); h += .056f*expf(-r*r*.55f-r*.35f); float in = smooth(.158f,.120f,fabsf(cx));
    if (f.shut > .5f) { float ly = -.036f+.85f*cx*cx-.05f*cx; h -= .020f*bell((cy-ly)/.0085f)*in; h -= .011f*smooth(.0f,.022f,ly-cy)*bell((cy-ly)/.055f)*in; h += .007f*bell((cy-ly-.018f)/.012f)*in; }
    else { float up = .050f-2.1f*cx*cx+.04f*cx, lo = -.042f+1.5f*cx*cx+.04f*cx; float hole = smooth(up+.004f, up-.012f, cy)*smooth(lo-.004f, lo+.012f, cy); h -= .022f*hole; h += .013f*bell((cy-up-.012f)/.011f)*in+.008f*bell((cy-lo+.012f)/.011f)*in; h -= .010f*hole*bell(len(V3(cx, cy-.004f, 0))/.026f); }
    float fold = .072f-1.5f*sq(cx-.01f)+.05f*cx; h -= .012f*bell((cy-fold)/.013f)*smooth(.165f,.09f,fabsf(cx)); h -= (.007f+.010f*f.age)*bell((cy+.110f-.8f*cx*cx+.22f*cx)/.026f)*smooth(.18f,.06f,fabsf(cx)); }
  // mouth
  { float s = f.smile*.075f, L = f.lips, half = .255f, u = clampf(x/half, 0, 1); float seam = -.583f+.010f*bell((x-.060f)/.050f)-.004f*bell(x/.025f)-.004f*smooth(.12f,.25f,x)+s*sq(x/.22f);
    float top = seam+.010f+(.078f*L)*powf(max(0.f, 1-powf(u, 1.6f)), .85f)-.016f*bell(x/.026f), low = seam-.010f-(.098f*L)*powf(max(0.f, 1-powf(u, 2.1f)), .85f), body = powf(max(0.f, 1-u*u), .7f);
    float was = h; h += .040f*bell(x/.27f)*bell((y+.565f)/.15f);
    if (y > seam) { float t = (y-seam)/max(1e-4f, top-seam); h += .046f*L*body*(t < 1 ? 1-.52f*powf(fabsf(t-.10f)/.90f, 1.7f) : .48f*bell((t-1)*max(1e-4f, top-seam)/.030f)); } else { float t = (seam-y)/max(1e-4f, seam-low); h += .054f*L*body*(t < 1 ? 1-.60f*powf(fabsf(t-.36f)/.64f, 2.f) : .40f*bell((t-1)*max(1e-4f, seam-low)/.032f)); }
    float gap = f.open*.045f*(1-u*u); h -= (.040f*bell((y-seam)/(.0095f+gap)))*smooth(half+.01f, half-.05f, x); h -= .018f*bell((x-half-.010f)/.030f)*bell((y-seam+.004f)/.030f);
    h -= .008f*bell(x/.022f)*smooth(-.41f,-.45f,y)*smooth(top-.005f, top+.03f, y); h += .005f*bell((x-.040f)/.018f)*smooth(-.41f,-.45f,y)*smooth(top-.005f, top+.03f, y);
    h -= .026f*bell((y+.735f-.30f*x*x)/.040f)*smooth(.26f,.04f,x); h = was+(h-was)*f.mouth; }
  // folds, cheeks, chin
  { float t = clampf((-.30f-y)/.30f, 0, 1), fx = .205f+.125f*t+.02f*sinf(t*3); h -= (.004f+.016f*f.smile+.018f*f.age)*bell((x-fx)/.034f)*smooth(-.27f,-.36f,y)*smooth(-.70f,-.54f,y); h += (.004f+.016f*f.smile)*bell((x-fx-.08f)/.07f)*bell((y+.40f)/.13f); h += .030f*bell((x-.37f)/.14f)*bell((y+.15f-.04f*f.smile)/.11f); h += .030f*bell(x/.15f)*bell((y+.885f)/.080f); h -= .008f*bell(x/.02f)*bell((y+.88f)/.05f)*f.age; }
  if (f.age > 0) h -= .010f*f.age*(bell((y-.40f+.02f*cosf(x*9))/.014f)+bell((y-.50f+.02f*cosf(x*8))/.014f))*smooth(.42f,.2f,x);
  return h;
}
inline float face(V3 p, const Face& f) {
  V3 q(fabsf(p.x), p.y, p.z); float j = f.jaw;
  float d = ell(p-V3(0,.31f,-.13f), V3(.665f,.69f,.84f));
  d = smin(d, ell(p-V3(0,.02f,.09f), V3(.622f,.80f,.660f)), .25f);
  d = smin(d, ell(p-V3(0,-.36f,.17f), V3(.515f*j,.60f,.545f)), .25f);
  d = smin(d, cap(q, V3(.355f*j,-.50f,.05f), V3(.02f*j,-.835f,.50f), .185f, .165f), .25f); d = smin(d, ell(p-V3(0,-.80f,.49f), V3(.23f,.18f,.20f)), .16f);
  d = smin(d, ell(q-V3(.375f,-.12f,.35f), V3(.185f,.15f,.20f)), .28f);
  if (f.dent > 0) d = smax(d, -ell(q-V3(.66f,-.45f,.58f), V3(.18f,.26f,.24f)), .34f);
  if (f.ears > 0) { V3 e = rotY(rotZ(q-V3(.640f,-.06f,-.10f), .12f), .42f); float ear = ell(e, V3(.050f,.195f,.120f)); ear = smax(ear, -ell(e-V3(.045f,.015f,.012f), V3(.036f,.135f,.072f)), .03f); ear = smin(ear, cap(e, V3(.012f,.07f,-.03f), V3(.012f,-.08f,.0f), .020f, .016f), .03f); d = smin(d, ear, .05f); }
  float front = smooth(.06f, .40f, p.z); if (front > 0 && d < .35f && d > -.35f) d -= strokes(p.x, p.y, f)*front;
  return d*.8f;
}
inline float neck(V3 p) { V3 q(fabsf(p.x), p.y, p.z); float d = cap(p, V3(0,-.55f,-.20f), V3(0,-1.8f,-.32f), .36f, .40f); return smin(d, cap(q, V3(.42f,-.30f,-.14f), V3(.10f,-1.5f,.16f), .05f, .06f), .22f); }
