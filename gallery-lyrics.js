'use strict';
// The lyrics of the gallery: heavy letters cast in plain white plaster.
//
// Every word gets its own way of arriving. None of them can leave the word's cell:
// depth always runs along the line of sight, so a letter that swings, turns or comes
// from far away only ever gets smaller around its own centre on screen, and widths
// and heights that would grow while turning are scaled back.
//
// On top of that lies the edit: hard cuts at 24 pictures a second between the lit room
// and black, where only the words are left, drawn by hand and in new paint every time.
// In light plaster the drawings are ink on paper instead of chalk on black. Everything
// below that says black then means the paper; the rhythm and the limits are the same.
window.createGalleryLyrics = (gl, { program, LENS, HORIZON, EYE, stage, reducedMotion }) => {
const REST = ['Latin', 'Japanese', 'Korean', 'Chinese', 'Indic', 'Thai'].map(name => `"Rest ${name}"`);   // gallery.css
// Typefaces for the words, numbered like the sheet of samples; FIRST is the one in use. Each:
// family, how heavy, the room between words and between letters (in capital heights).
const FACES = {
  anton:    { family:'"Studio Slab"', space:.25 },                                                            // 1
  archivo:  { family:'"Studio Block"', space:.30, track:-.02 },                                               // 2
  franklin: { family:'"Franklin Gothic Heavy","Studio Block"', space:.28, track:-.01 },                       // 3
  arial:    { family:'"Arial"', weight:700, space:.30, track:-.02 },                                          // 4
  din:      { family:'"Bahnschrift"', weight:700, space:.30 },                                                // 5
  futura:   { family:'"Tw Cen MT Condensed","Studio Slab"', weight:800, space:.26, track:.01 },               // 6
  rockwell: { family:'"Rockwell","Studio Block"', weight:800, space:.30 },                                    // 7
  bodoni:   { family:'"Bodoni MT Black","Studio Block"', space:.30 },                                         // 8
  roman:    { family:'"Perpetua Titling MT","Times New Roman"', weight:700, space:.34, track:.02 },           // 9
};
const FIRST = 'franklin';
const CAP = 256;                  // height of a capital in the tracing canvas
const BEVEL = .017;               // in capital heights, like every length of a letter
const OUTER = 10.4, RATIO = .76;  // distance of the walls' outer edge, and inner/outer scale
const ROW_GAP = .17, TALLEST = 2.05, SMALLEST = .5; // metres
const gapOf = wall => wall.gap || ROW_GAP;
const LEAD = 70, LEAVE = 210;     // milliseconds
const complex = /[\u0590-\u08ff\u0900-\u0dff\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const rightToLeft = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const ideographs = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uac00-\ud7af]/;

// ---- Letter shapes -----------------------------------------------------------
// A letter is drawn large once, its outline is traced with sub-pixel accuracy, and
// the outline becomes a bevelled solid. This works for every script the PC can show.
const page = document.createElement('canvas').getContext('2d', { willReadFrequently:true });
// The typeface: its name, how heavy, and the room between words and letters.
let face, EM, SPACE, TRACK;
const fontOf = (size, narrow=false) => narrow ? `400 ${size}px "Studio Slab",${REST.join()},"Segoe UI",sans-serif` : `${face.weight} ${size}px ${face.family},${REST.join()},"Segoe UI",sans-serif`;
function setFace(wanted=FIRST) {
  const { family, weight=400, space=.28, track=0 } = typeof wanted === 'string' ? FACES[wanted] || FACES[FIRST] : wanted;
  face = { family, weight, name:typeof wanted === 'string' ? wanted : '' }; SPACE = space; TRACK = track;
  page.font = fontOf(1000);
  EM = CAP/(page.measureText('H').actualBoundingBoxAscent/1000);
  for (const kept of [shapes, plain, widths]) kept.clear();
  for (const { texture } of fields.values()) gl.deleteTexture(texture);
  fields.clear();
  for (const card of cards) { card.layout = card.search = null; }
}
function outlineOf(text) {
  page.font = fontOf(EM);
  const size = page.measureText(text), pad = 4;
  const left = Math.ceil(Math.max(0, size.actualBoundingBoxLeft))+pad, top = Math.ceil(Math.max(1, size.actualBoundingBoxAscent))+pad;
  const width = left+Math.ceil(Math.max(1, size.actualBoundingBoxRight))+pad;
  const height = top+Math.ceil(Math.max(0, size.actualBoundingBoxDescent))+pad;
  page.canvas.width = width;
  page.canvas.height = height;
  page.font = fontOf(EM);
  page.fillText(text, left, top);
  const pixels = page.getImageData(0, 0, width, height).data;
  const ink = (x, y) => pixels[(y*width+x)*4+3]-127.5;
  // Marching squares: every crossing on a grid edge links to the next one, with the
  // solid always on the left, so holes come out in the opposite direction.
  const next = new Map(), place = new Map(), vertical = width*height;
  const T = (x, y) => y*width+x, L = (x, y) => vertical+y*width+x;
  function link(from, to, ax, ay, bx, by) { next.set(from, to); put(from, ax, ay); put(to, bx, by); }
  function put(edge) {
    if (place.has(edge)) return;
    const upright = edge >= vertical, at = upright ? edge-vertical : edge, x = at%width, y = (at-x)/width;
    const a = ink(x, y), b = upright ? ink(x, y+1) : ink(x+1, y), t = a/(a-b);
    place.set(edge, upright ? [x, y+t] : [x+t, y]);
  }
  for (let y = 0; y < height-1; y++) for (let x = 0; x < width-1; x++) {
    const a = ink(x, y), b = ink(x+1, y), c = ink(x+1, y+1), d = ink(x, y+1);
    const kind = (a > 0)|(b > 0)<<1|(c > 0)<<2|(d > 0)<<3;
    if (kind === 0 || kind === 15) continue;
    const t = T(x, y), r = L(x+1, y), u = T(x, y+1), l = L(x, y), joined = a+b+c+d > 0;
    switch (kind) {
      case 1: link(l, t); break; case 2: link(t, r); break; case 3: link(l, r); break; case 4: link(r, u); break;
      case 5: if (joined) { link(r, t); link(l, u); } else { link(l, t); link(r, u); } break;
      case 6: link(t, u); break; case 7: link(l, u); break; case 8: link(u, l); break; case 9: link(u, t); break;
      case 10: if (joined) { link(t, l); link(u, r); } else { link(t, r); link(u, l); } break;
      case 11: link(u, r); break; case 12: link(r, l); break; case 13: link(r, t); break; case 14: link(t, l); break;
    }
  }
  const loops = [];
  while (next.size) {
    const loop = [], first = next.keys().next().value;
    for (let at = first; next.has(at);) { loop.push(place.get(at)); const to = next.get(at); next.delete(at); at = to; }
    const tidy = sharpen(simplify(fromCorner(loop, simplify(loop, .30)), .30));
    if (tidy.length > 2 && Math.abs(area(tidy)) > 10) loops.push(tidy.map(([x, y]) => [(x-left)/CAP, (top-y)/CAP]));
  }
  return { loops, advance:size.width/CAP };
}
function area(loop) {
  let sum = 0;
  loop.forEach(([x, y], i) => { const [u, v] = loop[(i+1)%loop.length]; sum += x*v-u*y; });
  return sum/2;
}
// Start at the sharpest corner, so that the two fixed points of the simplifier are not
// left lying next to one.
function fromCorner(loop, rough) {
  let best = 2, start = rough[0];
  rough.forEach((b, i) => {
    const a = rough[(i+rough.length-1)%rough.length], c = rough[(i+1)%rough.length];
    const ux = b[0]-a[0], uy = b[1]-a[1], vx = c[0]-b[0], vy = c[1]-b[1], size = Math.hypot(ux, uy)*Math.hypot(vx, vy);
    if (Math.hypot(ux, uy) < 6) return;
    const straight = (ux*vx+uy*vy)/size;
    if (straight < best) { best = straight; start = b; }
  });
  const at = loop.indexOf(start);
  return [...loop.slice(at), ...loop.slice(0, at)];
}
function simplify(loop, tolerance) {
  let far = 0, reach = 0;
  loop.forEach(([x, y], i) => { const d = Math.hypot(x-loop[0][0], y-loop[0][1]); if (d > reach) { reach = d; far = i; } });
  const reduce = points => {
    const keep = new Uint8Array(points.length), stack = [[0, points.length-1]];
    keep[0] = keep[points.length-1] = 1;
    while (stack.length) {
      const [from, to] = stack.pop(), [ax, ay] = points[from], [bx, by] = points[to];
      const length = Math.hypot(bx-ax, by-ay) || 1;
      let worst = tolerance, at = 0;
      for (let i = from+1; i < to; i++) {
        const d = Math.abs((points[i][0]-ax)*(by-ay)-(points[i][1]-ay)*(bx-ax))/length;
        if (d > worst) { worst = d; at = i; }
      }
      if (at) { keep[at] = 1; stack.push([from, at], [at, to]); }
    }
    return points.filter((_, i) => keep[i]);
  };
  return [...reduce(loop.slice(0, far+1)).slice(0, -1), ...reduce([...loop.slice(far), loop[0]]).slice(0, -1)];
}
// Tracing cuts sharp corners by about a pixel, and narrow ones by more. Where a few tiny
// edges lie between two straight ones, put the true corner back.
function sharpen(loop) {
  const n = loop.length, at = i => loop[i%n], size = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
  const straight = loop.map((a, i) => size(a, at(i+1)) >= 5), start = straight.indexOf(true), out = [];
  if (straight.filter(Boolean).length < 2) return loop;
  for (let step = 0; step < n;) {
    const i = start+step;
    let run = 1, length = 0;
    while (!straight[(i+run)%n]) { length += size(at(i+run), at(i+run+1)); run++; }
    const a = at(i), b = at(i+1), c = at(i+run), d = at(i+run+1);
    const ux = b[0]-a[0], uy = b[1]-a[1], vx = d[0]-c[0], vy = d[1]-c[1], cross = ux*vy-uy*vx;
    let corner = null;
    if (run > 1 && length < 6 && Math.abs(cross) > .02*size(a, b)*size(c, d)) {
      const t = ((c[0]-a[0])*vy-(c[1]-a[1])*vx)/cross;
      corner = [a[0]+ux*t, a[1]+uy*t];
      if (size(corner, b) > 14 || size(corner, c) > 14) corner = null;
    }
    if (corner) out.push(corner);
    else for (let k = 1; k <= run; k++) out.push(at(i+k));
    step += run;
  }
  return out;
}
// Ear clipping. Holes are joined to their outline by a bridge first.
function triangulate(loops) {
  const points = [], inside = (p, loop) => {
    let odd = false;
    for (let i = 0, j = loop.length-1; i < loop.length; j = i++) {
      const [ax, ay] = loop[i], [bx, by] = loop[j];
      if ((ay > p[1]) !== (by > p[1]) && p[0] < (bx-ax)*(p[1]-ay)/(by-ay)+ax) odd = !odd;
    }
    return odd;
  };
  const indexed = loops.map(loop => loop.map(p => points.push(p)-1));
  const outer = [], holes = [], result = [];
  loops.forEach((loop, i) => (area(loop) > 0 ? outer : holes).push(i));
  const turn = (a, b, c) => (points[b][0]-points[a][0])*(points[c][1]-points[a][1])-(points[b][1]-points[a][1])*(points[c][0]-points[a][0]);
  for (const o of outer) {
    let ring = [...indexed[o]];
    const mine = holes.filter(h => inside(loops[h][0], loops[o]) &&
      !outer.some(other => other !== o && Math.abs(area(loops[other])) < Math.abs(area(loops[o])) && inside(loops[h][0], loops[other])));
    mine.sort((a, b) => Math.max(...loops[b].map(p => p[0]))-Math.max(...loops[a].map(p => p[0])));
    for (const h of mine) {
      const hole = indexed[h];
      let from = 0;
      hole.forEach((p, i) => { if (points[p][0] > points[hole[from]][0]) from = i; });
      const m = points[hole[from]];
      // The nearest wall to the right of the hole, then the best visible corner on it.
      let reach = Infinity, best = -1;
      for (let i = 0; i < ring.length; i++) {
        const a = points[ring[i]], b = points[ring[(i+1)%ring.length]];
        if ((a[1] > m[1]) === (b[1] > m[1])) continue;
        const x = a[0]+(m[1]-a[1])*(b[0]-a[0])/(b[1]-a[1]);
        if (x >= m[0]-1e-9 && x < reach) { reach = x; best = a[0] > b[0] ? i : (i+1)%ring.length; }
      }
      if (best < 0) continue;
      const hit = [reach, m[1]], corner = points[ring[best]];
      let slope = Math.abs(corner[1]-m[1])/Math.max(1e-9, corner[0]-m[0]);
      for (let i = 0; i < ring.length; i++) {
        const p = points[ring[i]];
        if (p[0] < m[0] || p === corner) continue;
        const s1 = (hit[0]-m[0])*(p[1]-m[1])-(hit[1]-m[1])*(p[0]-m[0]);
        const s2 = (corner[0]-hit[0])*(p[1]-hit[1])-(corner[1]-hit[1])*(p[0]-hit[0]);
        const s3 = (m[0]-corner[0])*(p[1]-corner[1])-(m[1]-corner[1])*(p[0]-corner[0]);
        if (!((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0))) continue;
        const steep = Math.abs(p[1]-m[1])/Math.max(1e-9, p[0]-m[0]);
        if (steep < slope) { slope = steep; best = i; }
      }
      ring = [...ring.slice(0, best+1), ...hole.slice(from), ...hole.slice(0, from+1), ...ring.slice(best)];
    }
    let guard = ring.length*ring.length;
    for (let i = 0; ring.length > 3 && guard-- > 0;) {
      const n = ring.length, a = ring[(i+n-1)%n], b = ring[i%n], c = ring[(i+1)%n], size = turn(a, b, c);
      let ear = size > 1e-12;
      if (ear) for (const p of ring) {
        if (p === a || p === b || p === c) continue;
        const q = points[p];
        if ((q[0] === points[a][0] && q[1] === points[a][1]) || (q[0] === points[c][0] && q[1] === points[c][1])) continue;
        if (turn(a, b, p) >= 0 && turn(b, c, p) >= 0 && turn(c, a, p) >= 0) { ear = false; break; }
      }
      if (ear || Math.abs(size) <= 1e-12) {
        if (ear) result.push(a, b, c);
        ring.splice(i%n, 1);
        guard = ring.length*ring.length;
        i = Math.max(0, i%n-1);
      } else i = (i+1)%n;
    }
    if (ring.length === 3 && turn(...ring) > 1e-12) result.push(...ring);
  }
  return { points, triangles:result };
}
// The same area as level strips. Slower to draw, but it cannot fail: used when a tiny
// detail folds over itself on its way inwards.
function strips(loops) {
  const edges = [], levels = [], out = [];
  for (const loop of loops) loop.forEach((a, i) => { const b = loop[(i+1)%loop.length]; levels.push(a[1]); if (a[1] !== b[1]) edges.push(a[1] < b[1] ? [a, b, -1] : [b, a, 1]); });
  levels.sort((a, b) => a-b);
  for (let i = 1; i < levels.length; i++) {
    const low = levels[i-1], high = levels[i], middle = (low+high)/2;
    if (high-low < 1e-6) continue;
    const at = ([a, b], y) => a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);
    const crossed = edges.filter(([a, b]) => a[1] < middle && b[1] > middle).sort((e, f) => at(e, middle)-at(f, middle));
    let wound = 0, from = null;
    for (const edge of crossed) {
      const before = wound;
      wound += edge[2];
      if (before <= 0 && wound > 0) from = edge;
      else if (before > 0 && wound <= 0) {
        const a = [at(from, low), low], b = [at(edge, low), low], c = [at(edge, high), high], d = [at(from, high), high];
        out.push(a, b, c, a, c, d);
      }
    }
  }
  return out;
}
const covered = triangles => { let sum = 0; for (let i = 0; i < triangles.length; i += 3) sum += area(triangles.slice(i, i+3)); return sum; };
// Vertex: outline x, y, inward x, y | side normal x, y, ring (0 front, 1 rim, 2 back), face.
// The face is cut from the outline as it is drawn, moved in by the bevel. Thinner faces
// (`slim` steps) get their own cut, so hairline letters stay as clean as heavy ones.
const SLIM = 7, SLIM_STEP = .0066;
function solid(loops) {
  const points = loops.flat(), inward = [], walls = [], data = [], order = [];
  let base = 0;
  for (const loop of loops) {
    const n = loop.length, normals = loop.map((a, i) => {
      const b = loop[(i+1)%n], length = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1;
      return [(b[1]-a[1])/length, -(b[0]-a[0])/length];
    });
    for (let i = 0; i < n; i++) {
      const p = normals[(i+n-1)%n], q = normals[i], x = p[0]+q[0], y = p[1]+q[1], size = Math.max(.35, (x*x+y*y)/2);
      inward.push([-x/size, -y/size]);
    }
    for (let i = 0; i < n; i++) {
      const j = (i+1)%n, own = normals[i], blend = other => {
        if (own[0]*other[0]+own[1]*other[1] < .80) return own;
        const x = own[0]+other[0], y = own[1]+other[1], length = Math.hypot(x, y);
        return [x/length, y/length];
      };
      walls.push([base+i, base+j, blend(normals[(i+n-1)%n]), blend(normals[j])]);
    }
    base += n;
  }
  const moved = by => {
    let i = 0;
    return loops.map(loop => loop.map(([x, y]) => { const [u, v] = inward[i++]; return [x+u*by, y+v*by]; }));
  };
  const push = (i, normal, ring, face) => data.push(...points[i], ...inward[i], normal[0], normal[1], ring, face)/8-1;
  const cut = (outline, ring, face, shared) => {
    const { points:all, triangles } = triangulate(outline), want = outline.reduce((sum, loop) => sum+area(loop), 0);
    if (Math.abs(covered(triangles.map(i => all[i]))-want) < .003*Math.abs(want)) return triangles.map(i => shared[i]);
    return strips(outline).map(p => data.push(p[0], p[1], 0, 0, 0, 0, ring, face)/8-1);
  };
  const front = points.map((_, i) => push(i, [0, 0], 0, 0)), back = points.map((_, i) => push(i, [0, 0], 2, 3));
  for (const [a, b, na, nb] of walls) for (const [ring, face] of [[0, 1], [1, 2]]) {
    const first = push(a, na, ring, face);
    push(a, na, ring+1, face); push(b, nb, ring+1, face); push(b, nb, ring, face);
    order.push(first, first+1, first+2, first, first+2, first+3);
  }
  const rear = cut(loops, 2, 3, back);
  for (let i = 0; i < rear.length; i += 3) order.push(rear[i], rear[i+2], rear[i+1]);
  const ranges = [[0, order.length]];
  const face = by => { const from = order.length; order.push(...cut(moved(by), 0, 0, front)); ranges.push([from, order.length-from]); };
  face(BEVEL);
  const array = gl.createVertexArray(), store = gl.createBuffer(), elements = gl.createBuffer();
  const upload = () => {
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, store);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  };
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, store);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
  upload();
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  return { array, ranges, points, inward, count:points.length, debug:{ data, order },
    slim() { if (ranges.length > 2) return; for (let k = 1; k <= SLIM; k++) face(BEVEL+k*SLIM_STEP); upload(); },
    box: points.length ? [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] : [0, 0, 0, 0] };
}
const shapes = new Map();
function shape(text) {
  let found = shapes.get(text);
  if (!found) {
    const { loops, advance } = outlineOf(text), points = loops.flat(), xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    shapes.set(text, found = { loops, advance, text, count:points.length, box:points.length ? [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] : [0, 0, 0, 0] });
  }
  // Only the room with the shards casts them in plaster.
  if (!found.array && !stage.ground) Object.assign(found, solid(found.loops));
  return found;
}
const plain = new Map();
function boxOf(text) {
  let box = plain.get(text);
  if (!box) {
    page.font = fontOf(EM);
    const m = page.measureText(text);
    plain.set(text, box = [-m.actualBoundingBoxLeft/CAP, m.actualBoundingBoxRight/CAP, -m.actualBoundingBoxDescent/CAP, m.actualBoundingBoxAscent/CAP]);
  }
  return box;
}

const brick = solid([[[0, 0], [1, 0], [1, 1], [0, 1]]]);

// ---- Layout -------------------------------------------------------------------
function tidy(text) {
  return text.normalize('NFC').replace(/[\u2018\u2019\u02bc]/g, "'").replace(/["\u201c\u201d\u00ab\u00bb()\[\]{},;:\u3001\u3002\uff0c]/g, '')
    .replace(/^[.\u2026\s-]+|[.\u2026\s]+$/g, '').toUpperCase().trim();
}
const segmenter = new Intl.Segmenter(undefined, { granularity:'grapheme' });
const widths = new Map();
function unitsOf(text) {
  let found = widths.get(text);
  if (found) return found;
  page.font = fontOf(EM);
  const parts = complex.test(text) ? [text] : [...segmenter.segment(text)].map(s => s.segment);
  let before = '';
  const units = parts.map((part, i) => {
    before += part;
    return { text:part, x:(page.measureText(before).width-page.measureText(part).width)/CAP+i*TRACK };
  }).filter(unit => unit.text.trim());
  widths.set(text, found = { units, width:page.measureText(text).width/CAP+Math.max(0, parts.length-1)*TRACK });
  return found;
}
let walls = null;
function buildWalls() {
  const { width:w, height:h } = stage;
  if (!w || !h) return null;
  // On the main stage they run through the crowd (mainstage.js).
  if (stage.ground) return stage.ground.walls.length ? stage.ground.walls : null;
  const u = h/1080, artWidth = stage.art ? stage.art.width : Math.min(800*u, w*.62);
  const outer = 54*u-w/2, inner = -artWidth/2-20*u, focal = LENS*h;
  if (inner-outer < 150*u) return null;
  const from = [outer/focal*OUTER, OUTER], to = [inner/focal*OUTER/RATIO, OUTER/RATIO];
  const width = Math.hypot(to[0]-from[0], to[1]-from[1]), height = EYE+(HORIZON-.088)*h/focal*OUTER;
  return [-1, 1].map(side => {
    // Text always runs left to right: towards the record on the left, away on the right.
    const start = side < 0 ? from : [-to[0], to[1]], end = side < 0 ? to : [-from[0], from[1]];
    const along = [(end[0]-start[0])/width, 0, (end[1]-start[1])/width];
    return { side, width, height, origin:[start[0], 0, start[1]], along, normal:[along[2]*(side < 0 ? 1 : 1), 0, -along[0]] };
  });
}
// Break the words of one wall into rows that fill it like a poster. Every way of cutting
// them into at most five rows is tried.
function rowsFor(words, wall) {
  const n = words.length;
  if (!n) return { rows:[], score:9, sizes:[] };
  const upTo = [0], gap = [0];
  words.forEach((word, i) => { gap.push(word.space ? SPACE : .04); upTo.push(upTo[i]+word.width+(i ? gap[i+1] : 0)); });
  const wide = (from, to) => upTo[to]-upTo[from]-(from ? gap[from+1] : 0), sizeOf = (from, to) => Math.min(TALLEST, wall.width/wide(from, to));
  const cuts = [];
  let score = -Infinity, best = null;
  if (wall.alike) {
    // The walls of the main stage are low and long. Their rows are nearly the same height, few, and fill the whole length.
    const judge = () => {
      const edges = [0, ...cuts, n], count = edges.length-1, most = Math.min(...edges.slice(1).map((to, i) => sizeOf(edges[i], to)))*wall.alike;
      const tall = edges.slice(1).map((to, i) => Math.min(most, sizeOf(edges[i], to))), total = tall.reduce((sum, size) => sum+size, 0), scale = Math.min(1, (wall.height-gapOf(wall)*(count-1))/total);
      const least = Math.min(...tall)*scale, mean = total*scale/count, full = tall.reduce((sum, size, i) => sum+size*wide(edges[i], edges[i+1]), 0)*scale/count/wall.width;
      const value = least*1.9+mean*.4+full*.6-.13*(count-1);
      if (value > score) { score = value; best = { edges, sizes:tall.map(size => size*scale), least }; }
    };
    const cutUp = from => { judge(); if (cuts.length < 3) for (let to = from+1; to < n; to++) { cuts.push(to); cutUp(to); cuts.pop(); } };
    cutUp(0);
    return { rows:best.sizes.map((_, i) => words.slice(best.edges[i], best.edges[i+1])), score, sizes:best.sizes, least:best.least };
  }
  const attempt = (from, small, large, sum) => {
    // The rest of the words as one last row.
    const size = sizeOf(from, n), rows = cuts.length+1, least = Math.min(small, size), most = Math.max(large, size);
    const total = sum+size+ROW_GAP*(rows-1), scale = Math.min(1, wall.height*.90/total);
    const value = least*scale*1.15+.35*total*scale/rows+.07*total*scale-.42*(most/least-1)-.10*(rows-1);
    if (value > score) { score = value; best = { cuts:[...cuts], scale }; }
    if (rows === 5) return;
    for (let to = from+1; to < n; to++) {
      const next = sizeOf(from, to);
      cuts.push(to);
      attempt(to, Math.min(small, next), Math.max(large, next), sum+next);
      cuts.pop();
    }
  };
  attempt(0, Infinity, 0, 0);
  const edges = [0, ...best.cuts, n], rows = edges.slice(1).map((to, i) => words.slice(edges[i], to));
  return { rows, score, sizes:rows.map((_, i) => sizeOf(edges[i], edges[i+1])*best.scale) };
}
// Decide which words stand left of the record and which right. Long lines take a few
// milliseconds, so ahead of time this runs in small steps; it returns true when done.
function divide(card, budget) {
  const words = card.words, began = performance.now();
  if (!card.search || card.search.walls !== walls) {
    for (const word of words) Object.assign(word, unitsOf(word.text));
    card.search = { walls, k:1, sum:0, best:null, total:words.reduce((sum, word) => sum+word.width+SPACE, 0) };
    if (walls.length === 1) Object.assign(card.search, { k:words.length, best:{ left:words, right:[] } });
    else if (words.length === 1) card.search.best = { left:card.index%2 ? [] : words, right:card.index%2 ? words : [] };
  }
  const { search } = card;
  for (; search.k < words.length; search.k++) {
    const { k, total } = search;
    search.sum += words[k-1].width+SPACE;
    const share = search.sum/total;
    if (search.best && Math.abs(share-.5) > (words.length > 6 ? .17 : 9)) continue;
    const left = words.slice(0, k), right = words.slice(k);
    const a = rowsFor(left, walls[0]), b = rowsFor(right, walls[1]);
    const score = Math.min(a.score, b.score)*1.4+(a.score+b.score)/2-1.1*Math.abs(share-.5)+(words[k-1].pause ? .22 : 0)-(a.least ? 1.5*Math.abs(Math.log2(a.least/b.least)) : 0);
    if (!search.best || score > search.best.score) search.best = { left, right, score };
    if (performance.now()-began > budget) { search.k++; return search.k >= words.length; }
  }
  return true;
}
function arrange(card) {
  walls ??= buildWalls();
  card.items = [];
  card.layout = walls;
  if (!walls) return;
  divide(card, Infinity);
  const words = card.words, { best } = card.search;
  const mirrored = words.some(word => rightToLeft.test(word.text));
  const sides = mirrored && walls.length > 1 ? [best.right, best.left] : [best.left, best.right];
  sides.forEach((group, s) => {
    if (!walls[s] || !group.length) return;
    const wall = walls[s], { rows, sizes } = rowsFor(group, wall);
    let placed = [], fit = 1;
    for (let round = 0; round < 3; round++) {
      let y = 0;
      placed = rows.map((row, r) => ({ row, size:sizes[r]*fit })).reverse().map(({ row, size }) => {
        let low = 0, high = 1;
        for (const word of row) for (const unit of word.units) {
          const box = boxOf(unit.text);
          low = Math.min(low, box[2]); high = Math.max(high, box[3]);
        }
        const base = y-Math.min(0, low+.02)*size;
        y = base+high*size+gapOf(wall);
        return { row, size, base };
      });
      const over = (y-gapOf(wall))/(wall.height*(wall.alike ? 1 : .90));
      if (over <= 1.002) break;
      fit /= over*1.004;
    }
    placed.reverse().forEach(({ row, size, base }, r) => {
      const ordered = mirrored ? [...row].reverse() : row;
      const first = boxOf(ordered[0].units[0].text)[0], last = ordered.at(-1), end = last.units.at(-1);
      const width = ordered.reduce((sum, word, i) => sum+word.width+(i ? (ordered[mirrored ? i-1 : i].space ? SPACE : .04) : 0), 0);
      const trimmed = width-first-(last.width-end.x-boxOf(end.text)[1]);
      // Rows lean on the edge next to the record.
      let x = (s ? 0 : (wall.width-trimmed*size)*(wall.side ? 1 : .5))-first*size;
      ordered.forEach((word, i) => {
        if (i) x += (ordered[mirrored ? i-1 : i].space ? SPACE : .04)*size;
        const letters = word.units.map((unit, k) => ({ ...unit, shape:shape(unit.text) }));
        const box = [letters[0].x+letters[0].shape.box[0], letters.at(-1).x+letters.at(-1).shape.box[1]];
        card.items.push({ word, wall, row:r, rows:placed.length, x, y:base+(wall.base || 0), up:base, size, letters, box, high:Math.max(1, ...letters.map(letter => letter.shape.box[3])), low:Math.min(0, ...letters.map(letter => letter.shape.box[2])), depth:Math.min(.34, .17+.075*size)*(wall.deep || 1)/size });
        x += word.width*size;
      });
    });
  });
  card.items.sort((a, b) => a.word.begin-b.word.begin);
  chooseMotions(card);
}

// ---- Motions ------------------------------------------------------------------
// q runs from 0 to 1 for a letter (or the whole word). A motion fills in a pose; the
// pose starts at rest. Angles are radians, lengths are in capital heights, `away` is
// metres along the line of sight.
const clamp01 = t => t < 0 ? 0 : t > 1 ? 1 : t;
const span = (q, a, b) => clamp01((q-a)/(b-a));
const out3 = t => 1-(1-t)**3, out5 = t => 1-(1-t)**5, inOut = t => t*t*(3-2*t), in2 = t => t*t;
const settle = (t, amount) => 1+(amount+1)*(t-1)**3+amount*(t-1)**2; // small overshoot
const HALF = Math.PI/2, LAP = .006; // LAP: parts of a letter overlap by a hair
const motions = {
  // Letters grow out of the ground like towers.
  rise: { each:true, pose(p, q) { p.sy = settle(q, .55); p.py = 0; } },
  // Letters come down from the lintel above them.
  drop: { each:true, order:'centre', pose(p, q) { p.sy = out3(q); p.py = 1; } },
  // Blades first, then every slab turns its face to you.
  revolve: { each:true, pose(p, q, m) { p.sy = out3(span(q, 0, .34)); p.py = 0; p.turn = m.sign*HALF*.98*(1-settle(span(q, .16, 1), .7)); } },
  // The whole word is one slab turning on a post.
  billboard: { whole:true, pose(p, q, m) { p.sy = out3(span(q, 0, .22)); p.py = 0; p.turn = m.sign*HALF*.99*(1-out5(span(q, .10, 1))); } },
  // Letters open from their waist, up and down.
  unfold: { each:true, parts:2, pose(p, q, m) { const e = settle(q, .35); p.clip[2] = m.part ? .5-LAP : -9; p.clip[3] = m.part ? 9 : .5+LAP; p.py = .5; p.tip = (m.part ? -1 : 1)*HALF*(1-e); } },
  // A sign swinging in on its top edge.
  hang: { pose(p, q, m) { p.py = 1; p.pz = -m.depth; p.tip = 1.45*Math.exp(-3.4*q)*Math.abs(Math.cos(q*7.9))*(1-q*q); } },
  // Letters lie on their backs and stand up one by one.
  stand: { each:true, pose(p, q, m) { p.py = 0; p.pz = -m.depth; p.tip = -HALF*(1-settle(q, .5)); } },
  // The word shuts like a heavy door.
  door: { whole:true, pose(p, q, m) { p.px = m.sign > 0 ? m.box[0] : m.box[1]; p.pz = -m.depth; p.turn = m.sign*HALF*.98*(1-out5(q)); p.sy = out3(span(q, 0, .16)); p.py = 0; } },
  // Out of the haze between the towers.
  push: { high:true, pose(p, q) { p.away = 40*(1-out5(q)); p.fill = out3(span(q, .05, .5)); } },
  // Letters fly in from different distances.
  assemble: { high:true, each:true, order:'random', pose(p, q, m) { p.away = (9+34*m.chance)*(1-out5(q)); p.fill = out3(span(q, .05, .55)); } },
  // Up through the wet floor.
  surface: { ground:true, each:true, pose(p, q, m) { p.lift = -(1.12-m.low)*(1-out3(q)); } },
  // A bar of light draws the word.
  scan: { pose(p, q, m) { const x = m.box[0]+(m.box[1]-m.box[0])*inOut(q); p.clip[m.sign > 0 ? 1 : 0] = m.sign > 0 ? x : m.box[0]+m.box[1]-x; p.bar = m.sign > 0 ? x : m.box[0]+m.box[1]-x; p.barPower = 1-span(q, .86, 1); } },
  // A solid block slides across and leaves the word standing.
  slab: { pose(p, q, m) { const w = m.box[1]-m.box[0], a = out3(span(q, 0, .46)), b = inOut(span(q, .42, 1)); const from = m.sign > 0 ? b : 1-a, to = m.sign > 0 ? a : 1-b; p.block = [m.box[0]+w*from, m.box[0]+w*to]; p.clip[m.sign > 0 ? 1 : 0] = m.sign > 0 ? p.block[0] : p.block[1]; } },
  // Grey concrete first, then the light catches: it stutters, but never goes out again.
  ignite: { pose(p, q) { p.alpha = span(q, 0, .16); p.edge = span(q, .08, .22); p.fill = q < .22 ? .50 : q < .33 ? .74 : q < .44 ? .68 : .74+.26*out3(span(q, .44, .80)); } },
  // Lit windows gather into letters.
  blocks: { pose(p, q, m) { p.grid = [.125, q*1.04, m.seed]; } },
  // Storeys of the letter turn into line.
  twist: { each:true, parts:6, pose(p, q, m) { const e = out5(span(q, m.part*.075, .62+m.part*.075)); p.clip[2] = m.part ? m.part/6-LAP : -9; p.clip[3] = m.part < 5 ? (m.part+1)/6+LAP : 9; p.turn = m.sign*HALF*(1-e); p.common = Math.sin(HALF*(1-out5(span(q, .375, .995)))); p.hidden = q <= m.part*.075; } },
  // A line of light opens into the word.
  stretch: { pose(p, q) { const wide = out5(span(q, 0, .40)), tall = out5(span(q, .30, 1)); p.sx = Math.max(.02, wide); p.sy = .022+.978*tall; p.py = .5; p.glow = 1-span(q, .45, .9); } },
  // Opens from the middle like a gate.
  gate: { pose(p, q) { p.sx = Math.max(.01, settle(q, .25)); } },
  // Vertical blades, like shutters.
  louver: { each:true, parts:4, pose(p, q, m) { const e = out5(span(q, m.part*.09, .70+m.part*.09)), w = (m.width[1]-m.width[0])/4, x = m.width[0]+w*m.part; p.clip[0] = m.part ? x-LAP : -9; p.clip[1] = m.part < 3 ? x+w+LAP : 99; p.px = x+w/2; p.turn = m.sign*HALF*(1-e); p.hidden = q <= m.part*.09; } },
  // Hairlines that swell into heavy type.
  swell: { pose(p, q) { p.thin = SLIM*SLIM_STEP*(1-out3(span(q, .10, 1))); p.alpha = span(q, 0, .14); p.sz = .12+.88*out3(span(q, .25, 1)); p.glow = 1-span(q, .2, .8); } },
  // Letters roll over like the drums of a counter.
  drum: { each:true, order:'random', pose(p, q, m) { p.py = .5; p.tip = m.sign*HALF*(1-settle(q, .6)); p.hidden = q <= 0; } },
  // Courses of concrete, laid from alternate sides.
  courses: { parts:5, pose(p, q, m) { const e = inOut(span(q, m.part*.11, .56+m.part*.11)), w = m.box[1]-m.box[0]; p.clip[2] = m.part ? m.part/5-LAP : -9; p.clip[3] = m.part < 4 ? (m.part+1)/5+LAP : 9; if ((m.part%2 === 0) === (m.sign > 0)) p.clip[1] = m.box[0]+w*e; else p.clip[0] = m.box[1]-w*e; p.hidden = e <= 0; if (e >= 1) { p.clip[0] = -9; p.clip[1] = 99; } } },
};
const motionNames = Object.keys(motions);
// Some words choose their own entrance.
const meanings = [
  [/^(rise|rising|up|high|higher|grow|climb|sky|naik|tinggi|bangun)$/i, ['rise', 'surface']],
  [/^(fall|falling|falls|fell|down|drop|low|jatuh|turun)$/i, ['drop', 'hang']],
  [/^(light|lights|fire|burn|burning|shine|bright|neon|star|stars|sun|cahaya|api|terang|bintang)$/i, ['ignite', 'stretch', 'scan']],
  [/^(turn|turning|round|around|spin|roll|rolling|dance|dancing|pusing|putar|menari)$/i, ['revolve', 'drum', 'twist']],
  [/^(door|open|close|closed|gate|home|house|pintu|buka|tutup|rumah)$/i, ['door', 'gate', 'unfold']],
  [/^(break|breaking|broken|apart|pieces|pecah|hancur)$/i, ['blocks', 'assemble', 'courses']],
  [/^(run|running|go|gone|fast|far|away|come|coming|lari|pergi|jauh|datang)$/i, ['push', 'assemble', 'slab']],
  [/^(stand|standing|strong|wall|berdiri|kuat)$/i, ['stand', 'courses']],
  [/^(heavy|weight|big|love|heart|berat|besar|cinta|hati)$/i, ['swell', 'gate']],
];
// Near the floor nothing flies in, and a very long word would swing out of its place.
const allowed = (name, item) => (!motions[name].high || item.y >= 1.5) && (!motions[name].ground || item.up < .25) &&
  (!motions[name].whole || item.box[1]-item.box[0] < 9);
let deck = [], recent = [], reelAt = 0;
function random(seed) { let s = Math.floor(seed)%2147483647; if (s <= 0) s += 2147483646; return () => (s = s*16807%2147483647)/2147483647; }
function chooseMotions(card) {
  // Deal from a shuffled deck, so nothing repeats until every motion has been seen.
  const next = random(card.index*7919+card.words.length*131+97), used = new Set(recent.slice(-6));
  for (const item of card.items) {
    const wish = meanings.find(([pattern]) => pattern.test(item.word.text))?.[1].find(name => allowed(name, item) && !used.has(name));
    let name = card.force || wish;
    for (let round = 0; !name && round < 2; round++) {
      name = deck.find(entry => allowed(entry, item) && !used.has(entry));
      if (!name) { deck = [...motionNames].sort(() => next()-.5); if (round) used.clear(); }
    }
    name ??= 'rise';
    deck = deck.filter(entry => entry !== name);
    if (deck.length < 5) deck.push(...motionNames.filter(entry => !deck.includes(entry)).sort(() => next()-.5));
    used.add(name);
    recent.push(name);
    const count = item.letters.length, order = item.letters.map((_, i) => i);
    const kind = motions[name].order, flip = next() < .5;
    if (kind === 'random') order.sort(() => next()-.5);
    else if (kind === 'centre') order.sort((a, b) => Math.abs(a-(count-1)/2)-Math.abs(b-(count-1)/2));
    else if (flip && count > 2 && name !== 'surface') order.reverse();
    item.motion = { name, ...motions[name], sign:next() < .5 ? 1 : -1, seed:Math.floor(next()*997) };
    item.rank = order.reduce((ranks, letter, i) => (ranks[letter] = i, ranks), []);
    item.chances = item.letters.map(() => next());
    // In a very fast line a word keeps one way of drawing: changing it as well would only flicker.
    item.order = reelAt;
    item.one = card.rapid ? SUNG[reelAt%SUNG.length] : null;
    item.reel = REELS[reelAt++%REELS.length].map(([name, hold]) => [item.one || name, hold]);
    if (name === 'swell') for (const letter of item.letters) letter.shape.slim?.();
  }
  recent = recent.slice(-12);
}

// ---- Timing -------------------------------------------------------------------
// Apple's sheet gives a start and end for every line, and for many songs for every
// word. Where words are missing, they are spread over the line by their length.
let cards = [], sheetKey = '', visible = true, ghosts = [], onsets = [], spoken = null;      // onsets: when each word begins, for songs that tell
const syllables = text => Math.max(1, (text.match(/[aeiouy\u00c0-\u024f]+/gi) || []).length || Math.ceil(text.length/2));
const SHORTEST = 400;                          // milliseconds from one page to the next
function setSheet(sheet, key='') {
  if (key && key === sheetKey) return;
  sheetKey = key;
  leaveNow();
  cards = [];
  onsets = (sheet || []).flatMap(line => !line.instrumental && line.words?.length > 1 ? line.words.map(word => word.begin) : []).sort((a, b) => a-b);
  for (const line of sheet || []) {
    if (line.instrumental) continue;
    let words = [];
    if (line.words?.length) for (const part of line.words) {
      const text = tidy(part.text);
      const joins = !part.space && words.length && !ideographs.test(part.text) && !ideographs.test(words.at(-1).raw);
      if (joins) { const last = words.at(-1); last.text += text; last.raw += part.text; last.end = part.end; last.pause = /[,;:.!?]\s*$/.test(part.text); }
      else words.push({ text, raw:part.text, begin:part.begin, end:part.end, space:words.length > 0 && Boolean(part.space), pause:/[,;:.!?]\s*$/.test(part.text) });
    } else {
      const parts = (line.text || '').trim().split(/\s+/).flatMap(part => ideographs.test(part) && part.length > 2 ? part.match(/.{1,2}/gu) : [part]);
      const weights = parts.map(part => 1+syllables(part)*1.25+(/[,;:.!?]$/.test(part) ? .8 : 0)), total = weights.reduce((a, b) => a+b, 0);
      const length = Math.min((line.end-line.start)*.90, total*175);
      let at = line.start;
      parts.forEach((part, i) => { const end = at+length*weights[i]/total; words.push({ text:tidy(part), raw:part, begin:at, end, space:i > 0 && !ideographs.test(part), pause:/[,;:.!?]$/.test(part) }); at = end; });
    }
    words = words.filter(word => word.text);
    if (!words.length) continue;
    // Very long lines take two or more turns on the walls.
    const letters = words.reduce((sum, word) => sum+word.text.length+1, 0), turns = Math.ceil(letters/64), limit = letters/turns;
    let group = [], count = 0;
    const flush = () => { if (group.length) cards.push({ index:cards.length, words:group, begin:group[0].begin, end:Math.max(...group.map(word => word.end)) }); group = []; count = 0; };
    for (const word of words) { if (group.length && (count+word.text.length*.5 > limit || group.length >= 22)) flush(); group.push(word); count += word.text.length+1; }
    flush();
    cards.at(-1).end = Math.max(cards.at(-1).end, Math.min(line.end || 0, cards.at(-1).end+900));
  }
  cards.sort((a, b) => a.begin-b.begin);
  // Lines that chase each other share a page, and what no longer fits on it is left out: nobody could read it, and pages
  // that come and go that fast would flicker.
  cards = cards.reduce((pages, card) => {
    const page = pages.at(-1), size = card => card.words.reduce((sum, word) => sum+word.text.length+1, 0);
    if (!page || card.begin-page.begin >= SHORTEST || card.begin < page.words.at(-1).begin) return [...pages, card];
    if (size(page)+size(card) <= 64) { page.words.push(...card.words); page.end = Math.max(page.end, card.end); }
    return pages;
  }, []);
  cards.forEach((card, i) => {
    card.index = i;
    const following = cards[i+1];
    card.words.forEach((word, k) => {
      const until = card.words[k+1]?.begin ?? card.end;
      word.length = Math.max(270, Math.min(540, (until-word.begin)*.9+190));
    });
    const last = card.words.at(-1), settled = last.begin-LEAD+last.length*.72;
    const quiet = card.end+2600, called = following ? following.begin-LEAD-LEAVE : Infinity;
    card.outAt = Math.max(settled, Math.min(quiet, called));
    card.leave = following ? Math.max(120, Math.min(LEAVE, following.begin-LEAD-card.outAt+60)) : LEAVE;
  });
  cards.forEach((card, i) => { card.inAt = Math.max(card.begin-LEAD, i ? cards[i-1].outAt+cards[i-1].leave : -Infinity); });
  spoken = null;
  buildEdit();
}

// ---- The edit -------------------------------------------------------------------
// Black and room take turns in hard cuts at 24 pictures a second, in the rhythm of a music
// video: black 17, room 2, black 4, room 1, black 6, room 3, black 16, room 6, black 5.
// A refrain gets the whole passage, other lines only its opening.
const PICTURE = 1001/24;                       // milliseconds
const REFRAIN = [17, 2, 4, 1, 6, 3, 16, 6, 5], VERSE = [8, 2, 4, 1, 2], ACCENT = [4, 1, 2];
const MOST = 3, SECOND = 1020;                 // cuts to black in any one second, as in the video, and never more
let edit = [];
function buildEdit() {
  edit = [];
  const black = (from, to, rapid=false) => { if (to-from > PICTURE*.6) edit.push({ from, to, rapid }); };
  const said = new Map(), plainText = card => card.words.map(word => word.text).join(' ');
  for (const card of cards) said.set(plainText(card), (said.get(plainText(card)) || 0)+1);
  cards.forEach((card, i) => {
    const start = card.inAt, end = card.outAt, pictures = Math.floor((end-start)/PICTURE);
    const hits = card.words.map(word => (word.begin-LEAD-start)/PICTURE).filter(at => at > 0);
    card.refrain = said.get(plainText(card)) > 1 && card.words.length > 1;
    const pace = (card.words.at(-1).begin-card.words[0].begin)/Math.max(1, card.words.length-1);
    card.rapid = card.words.length > 1 && pace < 160;
    let at = 0, last = 0;
    const run = pattern => {
      for (let k = 0; k < pattern.length; k++) {
        let to = at+pattern[k];
        // A cut falls on a word when one is near.
        const near = hits.filter(hit => Math.abs(hit-to) <= 2 && hit > at+.8).sort((a, b) => Math.abs(a-to)-Math.abs(b-to))[0];
        if (near !== undefined && pattern[k] > 2) to = Math.round(near);
        if (to > pictures-4) { if (k%2 === 0 && pictures-4-at >= 2) black(start+at*PICTURE, start+(pictures-4)*PICTURE, card.rapid); at = pictures; return; }
        if (k%2 === 0) { black(start+at*PICTURE, start+to*PICTURE, card.rapid); last = at; }
        at = to;
      }
    };
    // Fast words flicker enough by themselves: they get one cut less, and more than eight in a second
    // get no look back at the room at all.
    if (card.rapid && pace < 125) black(start, end, true);
    else run(card.refrain ? REFRAIN : pace < 310 ? VERSE.slice(0, 3) : VERSE);
    // Words that are held, or come after a pause, get a short cut of their own.
    card.words.forEach((word, k) => {
      const hit = Math.round((word.begin-LEAD-start)/PICTURE), long = word.end-word.begin > 430, rested = k && word.begin-card.words[k-1].end > 380;
      if (hit < at+6 || hit < last+26 || hit > pictures-12 || !(long || rested)) return;
      at = hit; run(ACCENT);
    });
    // The words are wiped out drawing by drawing, and one black picture is left empty.
    black(end, end+card.leave, card.rapid);
  });
  // Neighbouring black runs into one; too many cuts in a second are joined. The light falls
  // at a cut, or before it when the flash after the last one fades. It falls and comes back
  // at most three times in any second.
  edit.sort((a, b) => a.from-b.from);
  const joined = [], falls = [], rises = [];
  const free = list => list.length >= MOST ? list.at(-MOST)+SECOND : -Infinity;
  const settle = run => { run.to = Math.max(run.to, free(rises)); run.fade = Math.max(run.to, free(falls)); };
  for (const cut of edit) {
    const before = joined.at(-1);
    if (before && cut.from-before.to < PICTURE*(cut.rapid ? 4.5 : .7)) { before.to = Math.max(before.to, cut.to); settle(before); continue; }
    if (cut.from < free(falls)) {
      if (cut.from-before.to <= PICTURE*3.2) { before.to = cut.to; settle(before); }
      continue;
    }
    if (before) { rises.push(before.to); before.short = cut.from-before.to < PICTURE*7.5; }
    falls.push(before && !before.short ? Math.min(before.fade, cut.from) : cut.from);
    const run = { from:cut.from, to:cut.to, fade:0, short:false };
    settle(run);
    joined.push(run);
  }
  edit = joined;
}
// What the edit shows at a moment of the song.
let flashes = true, resting = false;
function cutAt(moment) {
  if (!flashes || resting || reducedMotion.matches || !clock.playing || !visible || ghosts.length) return ROOM;
  let low = 0, high = edit.length-1, found = -1;
  while (low <= high) { const middle = low+high>>1; if (edit[middle].from <= moment) { found = middle; low = middle+1; } else high = middle-1; }
  const now = edit[found];
  if (!now) return ROOM;
  if (moment < now.to) return { black:true, punch:0, picture:Math.floor((moment-now.from)/PICTURE), since:moment-now.from, index:found, from:now.from };
  // Short looks back at the room between two cuts are harder and brighter all the time,
  // longer ones fade.
  const age = (moment-now.fade)/PICTURE;
  return { black:false, punch:now.short || age < 0 ? 1 : age < 3 ? 1-age/3 : 0, picture:Math.floor((moment-now.to)/PICTURE), since:moment-now.to, index:found, from:now.from, quiet:now.fade+3*PICTURE };
}
const ROOM = { black:false, punch:0, picture:0, since:1e9, index:0, quiet:-Infinity };
let cut = ROOM;

// The plan above runs in the song's time. A song can start late and its clock can jump a little,
// so the limit is kept once more on what is really shown: the light turns six times, three
// flashes, in any second and never more. A picture that would be one too many waits or stays out.
// On paper the order is the other way round, with the drawing brightest and the room darkest, and in
// the dark room only the words and the record change much. The light then turns at the same moments or
// at fewer of them, so one count holds for both modes.
const guard = { level:1, way:0, turns:[], at:0, pace:10, last:ROOM };        // level: 0 black, 1 the room, 2 its hard look between cuts
const levelOf = next => next.black ? 0 : next.punch === 1 ? 2 : 1;
function waitFor(level, now) {
  const turn = Math.sign(level-guard.level) !== guard.way;
  return turn && guard.turns.length >= 2*MOST ? guard.turns.at(-2*MOST)+SECOND-now : 0;
}
function keepLimit(moment, now) {
  // When the computer stalls, the last pictures reach the screen late and close to the next
  // ones. So they count as that much later.
  const gap = guard.at ? now-guard.at : 0, late = gap-2*guard.pace;
  if (late > 15) guard.turns = guard.turns.map(turn => Math.min(Math.max(turn, now), turn+late+guard.pace));
  if (gap > 0) guard.pace += (Math.min(gap, 120)-guard.pace)*.08;
  let next = stage.ground ? ROOM : cutAt(moment);
  for (let tries = 0; tries < 6 && next !== ROOM; tries++) {
    const level = levelOf(next), wait = level === guard.level ? 0 : waitFor(level, now), run = edit[next.index];
    // The hard look comes out of the black only, never out of the quiet room.
    if (level === 2 && guard.level === 1) { run.short = false; run.fade = moment-3*PICTURE; next = cutAt(moment); continue; }
    if (!(wait > 0)) break;
    if (level === 0) {                                   // the cut to black: later, or not at all
      const before = edit[next.index-1];
      if (run.to-moment-wait >= 4*PICTURE) run.from = moment+wait;
      else { edit.splice(next.index, 1); if (before) { before.short = false; before.fade = Math.max(before.fade, moment); } }
    } else if (guard.level === 0) { run.to = moment+wait; run.fade = Math.max(run.fade, run.to); }
    else { run.short = false; run.fade = moment+wait; }
    next = cutAt(moment);
  }
  let level = levelOf(next);
  if (next === ROOM && level !== guard.level && flashes && !reducedMotion.matches && waitFor(level, now) > 0) {
    // Paused, skipped or hidden in the middle of the cuts: the last picture stays that long.
    const since = guard.last.since+now-guard.at;
    next = { ...guard.last, since, picture:Math.floor(since/PICTURE) };
    level = guard.level;
  }
  if (level !== guard.level) {
    const way = Math.sign(level-guard.level);
    // The hard look fades, so its turn is seen a little later.
    if (way !== guard.way) { guard.turns.push(guard.level === 2 && level === 1 ? now+45 : now); guard.way = way; }
    if (guard.turns.length > 4*MOST) guard.turns.shift();
    guard.level = level;
  }
  guard.at = now;
  return guard.last = next;
}
// While the whole room turns dark or light the cuts rest. That is one more turn of the light, so it
// waits until the last cuts are long enough ago. The first cut after it counts in any case.
function holdCuts(on) { resting = on; }
function turnRoom(now, length) {
  if (guard.level !== 1 || guard.last.punch > 0 || (guard.turns.length >= 2*MOST && guard.turns.at(-2*MOST)+SECOND > now)) return false;
  guard.turns.push(now+length/2);
  guard.way = 0;
  return true;
}

// The song position arrives about once a second, never early but sometimes a little
// late, so the best estimate is the largest offset seen recently.
const clock = { offset:null, heard:-Infinity, playing:true, frozen:0, last:0 };
function setClock(position, playing, now=performance.now()) {
  const offset = position-now;
  const jump = clock.offset === null || Math.abs(offset-clock.offset) > 260;
  if (jump) clock.offset = offset;
  else clock.offset = Math.max(offset, clock.offset-Math.min(20, (now-clock.heard)*.19));
  if (playing !== undefined && playing !== clock.playing) setPlaying(playing, now);
  if (!clock.playing) clock.frozen = position;   // someone moved the timeline while the song is paused
  clock.heard = now;
}
function setPlaying(playing, now) {
  clock.frozen = songTime(now);
  if (playing) { clock.offset = clock.frozen-now; clock.heard = now; }
  clock.playing = playing;
}
function songTime(now) {
  if (clock.offset === null) return -1;
  if (!clock.playing) return clock.frozen;
  // No news for a while means the song is paused.
  return Math.min(now, clock.heard+1650)+clock.offset;
}

// ---- Poses to matrices ----------------------------------------------------------
const pose = { clip:[0, 0, 0, 0] };
function rest() {
  Object.assign(pose, { turn:0, tip:0, sx:1, sy:1, sz:1, px:null, py:0, pz:null, away:0, lift:0, thin:0, fill:1, glow:0, edge:0,
    alpha:1, common:null, bar:null, barPower:0, block:null, grid:null, hidden:false });
  pose.clip[0] = pose.clip[2] = -9; pose.clip[1] = pose.clip[3] = 99;
  return pose;
}
const placeMatrix = new Float32Array(16), turnMatrix = new Float32Array(9);
// A slab that turns shows its corner, which is wider than its face, and one side of it
// comes nearer, which looks larger. Both are taken back here: the slab shrinks to its
// cell, and steps back until nothing is nearer than it will be at rest. Returns how far
// its far side then is from where it belongs.
function contain(p, depth, pivotZ, [x0, x1, y0, y1], size) {
  const ct = Math.cos(p.turn), st = Math.sin(p.turn), cp = Math.cos(p.tip), sp = Math.sin(p.tip);
  let right = 1e-6, left = 1e-6, above = 1e-6, below = 1e-6;
  for (const z of [-pivotZ, -depth-pivotZ]) {
    for (const x of [x0, x1]) { const at = x*p.sx*ct+z*p.sz*st; right = Math.max(right, at); left = Math.max(left, -at); }
    for (const y of [y0, y1]) { const at = y*p.sy*cp-z*p.sz*sp; above = Math.max(above, at); below = Math.max(below, -at); }
  }
  const wide = Math.min(1, x1 > .001 ? x1/right : 1, x0 < -.001 ? -x0/left : 1);
  const tall = Math.min(1, y1 > .001 ? y1/above : 1, y0 < -.001 ? -y0/below : 1);
  if (p.turn) { p.sx *= wide; p.sz *= wide; }
  if (p.tip) { p.sy *= tall; p.sz *= tall; }
  let nearer = 0, farther = 0;
  for (const x of [x0, x1]) for (const y of [y0, y1]) {
    const by = y*p.sy*sp-x*p.sx*(p.common === null ? st : Math.sign(st)*p.common);
    nearer = Math.max(nearer, by); farther = Math.max(farther, -by);
  }
  p.away += nearer*size;
  return p.away+farther*size;
}
// Fills the two matrices for one letter. (cx, cy) is the centre of what is moving, in
// capital heights from the word's origin; depth leans along the line of sight through it.
// `cell` is the room it has around its pivot.
function setMatrices(item, p, letterX, pivotX, pivotY, pivotZ, cx, cy, eye, cell) {
  const { wall, size } = item, [ux, uy, uz] = wall.along, [nx, , nz] = wall.normal, o = wall.origin;
  const at = (x, y) => [o[0]+ux*(item.x+x*size), item.y+y*size+uy*(item.x+x*size), o[2]+uz*(item.x+x*size)];
  const centre = at(cx, cy), rx = eye[0]-centre[0], ry = eye[1]-centre[1], rz = eye[2]-centre[2], far = Math.hypot(rx, ry, rz);
  const r = [rx/far, ry/far, rz/far], pivot = at(pivotX, pivotY);
  const reach = cell && (p.turn || p.tip) ? contain(p, item.depth, pivotZ, cell, size) : p.away;
  // Below the eye the line of sight runs into the floor. A slab that would sink moves
  // level instead, as a real one would, and stays low enough for the row above it.
  const foot = Math.max(0, item.y+item.low*size);
  if (r[1] > 0 && reach > .001 && foot < r[1]*reach) {
    r[1] = foot/reach;
    const top = item.y+item.high*size;
    if (top < eye[1] && p.turn) {
      const room = eye[1]-(eye[1]-top)*(1+reach/far)+r[1]*reach, k = Math.max(.15, Math.min(1, (room-foot)/(top-foot)));
      p.sy *= k;
      pivot[1] = foot+(pivot[1]-foot)*k;
    }
  }
  const ct = Math.cos(p.turn), st = Math.sin(p.turn), cp = Math.cos(p.tip), sp = Math.sin(p.tip);
  // Turn about the upright axis, then tip about the level one. Depth made by the
  // movement runs along r; the letter's own thickness keeps the wall's direction.
  const X = [ux*ct-r[0]*st, uy*ct-r[1]*st, uz*ct-r[2]*st];
  const Y = [r[0]*sp, cp+r[1]*sp, r[2]*sp];
  const Z = [nx*ct*cp+ux*st, -sp, nz*ct*cp+uz*st];
  const sx = p.sx*size, sy = p.sy*size, sz = p.sz*size, dx = letterX-pivotX, dy = -pivotY, dz = -pivotZ;
  for (let i = 0; i < 3; i++) {
    placeMatrix[i] = X[i]*sx; placeMatrix[4+i] = Y[i]*sy; placeMatrix[8+i] = Z[i]*sz;
    const n = [nx, 0, nz][i];
    placeMatrix[12+i] = pivot[i]+n*pivotZ*size+X[i]*sx*dx+Y[i]*sy*dy+Z[i]*sz*dz-r[i]*p.away+(i === 1 ? p.lift*size : 0);
  }
  placeMatrix[15] = 1;
  const nX = [ux*ct-nx*st, 0, uz*ct-nz*st], nY = [nx*sp, cp, nz*sp], nZ = [nx*ct*cp+ux*st, -sp, nz*ct*cp+uz*st];
  turnMatrix.set([...nX, ...nY, ...nZ]);
}

// ---- Drawn by hand ----------------------------------------------------------------
// The drawings need to know how far every point is from the outline of a letter: for
// loose contour lines, halos, hatching and dashes. That is worked out once per letter.
const FIELD = 64, MARGIN = .56, fields = new Map();   // points per capital, room around it
function fieldOf(text) {
  let found = fields.get(text);
  if (found) return found;
  const [x0, x1, y0, y1] = boxOf(text), pad = Math.round(MARGIN*FIELD);
  const width = Math.ceil((x1-x0)*FIELD)+2*pad, height = Math.ceil((y1-y0)*FIELD)+2*pad;
  page.canvas.width = width;
  page.canvas.height = height;
  page.font = fontOf(EM*FIELD/CAP);
  page.fillText(text, pad-x0*FIELD, pad+y1*FIELD);
  const pixels = page.getImageData(0, 0, width, height).data, count = width*height, far = 1e9;
  const outside = new Float64Array(count), inside = new Float64Array(count), data = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = pixels[i*4+3]/255;
    outside[i] = a >= 1 ? 0 : a <= 0 ? far : Math.max(0, .5-a)**2;
    inside[i] = a >= 1 ? far : a <= 0 ? 0 : Math.max(0, a-.5)**2;
  }
  nearest(outside, width, height);
  nearest(inside, width, height);
  for (let i = 0; i < count; i++) data[i] = (Math.sqrt(outside[i])-Math.sqrt(inside[i]))/FIELD;
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, width, height, 0, gl.RED, gl.FLOAT, data);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  fields.set(text, found = { texture, quad:[x0-pad/FIELD, y1+pad/FIELD-height/FIELD, width/FIELD, height/FIELD] });
  return found;
}
// Squared distances to the nearest marked point: rows first, then columns.
function nearest(grid, width, height) {
  const size = Math.max(width, height), line = new Float64Array(size), out = new Float64Array(size), at = new Int32Array(size), edge = new Float64Array(size+1);
  const pass = (offset, stride, n) => {
    for (let i = 0; i < n; i++) line[i] = grid[offset+i*stride];
    let k = 0;
    at[0] = 0; edge[0] = -Infinity; edge[1] = Infinity;
    for (let q = 1; q < n; q++) {
      let s;
      do { const r = at[k]; s = (line[q]-line[r]+q*q-r*r)/(q-r)/2; } while (s <= edge[k] && --k > -1);
      at[++k] = q; edge[k] = s; edge[k+1] = Infinity;
    }
    for (let q = 0, j = 0; q < n; q++) { while (edge[j+1] < q) j++; const r = at[j]; out[q] = (q-r)**2+line[r]; }
    for (let i = 0; i < n; i++) grid[offset+i*stride] = out[i];
  };
  for (let y = 0; y < height; y++) pass(y*width, 1, width);
  for (let x = 0; x < width; x++) pass(x, width, height);
}
// Ways of drawing. fill, halo, contour lines inside, strokes along the outline |
// only the lit side, dashes trailing off, hatching, second outline | splinters, broken line |
// strength in chalk, and in ink. The first four are faint and only begin a word. All the others are equally
// bright: the strokes jump from picture to picture, but the light must not. Something
// that lights up and goes dark more than three times a second can set off a seizure.
const LOOKS = {
  edge:   [[0, 0, 0, .95], [0, 0, 0, 0], [0, .62], 1, 1],
  line:   [[0, 0, 0, 1], [0, 0, 0, 0], [0, .12], 1, 1],
  dash:   [[0, 0, 0, .5], [0, 1, 0, 0], [1, .70], 1, 1],
  lit:    [[1, .16, 0, 0], [1, 0, 0, 0], [0, 0], 1, 1],
  sketch: [[.34, 0, .96, 1], [0, 0, 0, 0], [0, .20], .85, 1],
  paint:  [[1, 0, 0, .55], [0, 0, 0, 0], [0, .30], 1.005, .98],
  glow:   [[1, .85, 0, .35], [0, 0, 0, 0], [0, .35], .98, .98],
  bones:  [[.92, .30, 1, 1], [0, 0, 0, 0], [0, .18], .835, .95],
  echo:   [[.92, 0, .7, 1], [0, 0, 0, .8], [0, .22], .845, .955],
  neon:   [[1, .85, 0, .6], [0, 0, 0, 0], [0, .10], 1.12, 1],
  run:    [[1, 0, .45, .5], [0, 1, 0, 0], [.4, .30], .96, .96],
  cloth:  [[.95, 0, 0, .9], [0, 0, 1, 0], [.8, .16], .92, .955],
};
// Every word is drawn in its own order: [way of drawing, pictures it is held].
const REELS = [
  [['edge', 2], ['line', 1], ['paint', 1], ['sketch', 1], ['bones', 2], ['glow', 1], ['bones', 1], ['echo', 3], ['glow', 1], ['neon', 1], ['bones', 2]],
  [['lit', 1], ['glow', 1], ['run', 1], ['run', 3], ['sketch', 1], ['run', 2], ['paint', 1], ['run', 2], ['neon', 1], ['glow', 2]],
  [['line', 1], ['neon', 1], ['cloth', 2], ['glow', 1], ['bones', 2], ['paint', 2], ['sketch', 2], ['echo', 2], ['neon', 1]],
  [['edge', 1], ['cloth', 2], ['neon', 1], ['cloth', 2], ['bones', 1], ['cloth', 3], ['glow', 1], ['echo', 2]],
  [['line', 2], ['sketch', 1], ['bones', 1], ['neon', 1], ['sketch', 2], ['glow', 1], ['bones', 3], ['echo', 2]],
  [['dash', 2], ['run', 1], ['neon', 1], ['run', 2], ['glow', 1], ['sketch', 1], ['echo', 2], ['paint', 2]],
  [['lit', 2], ['lit', 1], ['neon', 1], ['sketch', 2], ['glow', 1], ['run', 2], ['bones', 2], ['neon', 1]],
  [['edge', 1], ['echo', 2], ['paint', 1], ['echo', 2], ['glow', 1], ['sketch', 2], ['neon', 2], ['echo', 2]],
];
const SUNG = ['glow', 'bones', 'neon', 'echo'], EARLIER = 'line', PLAN = ['edge', 'line', 'line'];
const PAINTED = 6, BARE = 3;    // pictures of paint in the lit room; before that many the plaster is not there yet
// `loud`: the word was being sung, or still being drawn, when this black run began. It then
// stays bright to the end of the run and goes faint only behind a cut.
function drawingOf(item, picture, black, loud, quiet) {
  let at = 0;
  // In the quiet room a word is only sketched out, thin as a pencil line, before the plaster
  // stands there.
  if (quiet) { const k = Math.floor(picture/2); return picture < PAINTED ? { name:PLAN[k], step:k, from:k*2, calm:false } : null; }
  if (black && !loud) { const k = Math.floor(picture/3); return { name:EARLIER, step:k, from:k*3, calm:true }; }
  for (let k = 0; k < item.reel.length; k++) {
    const [name, hold] = item.reel[k];
    if (picture < at+hold) return !black && picture >= PAINTED ? null : { name, step:k, from:at, calm:false };
    at += hold;
  }
  if (!black) return null;
  const k = Math.floor((picture-at)/3);
  return { name:item.one || SUNG[(k+item.order)%SUNG.length], step:item.reel.length+k, from:at+k*3, calm:false };
}
// The words are drawn in chalk, as white as the plaster they become. The tone jumps a
// little from drawing to drawing, the way the paint does in the video.
const light = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i+2), 16)/255)**2.2);
const CHALK = ['#e9e7e1', '#dfe2e4', '#e4e5e4', '#dadee0', '#e8e6e0', '#dee1e3'].map(light);
const WHITE = light('#fbf9f4'), COAL = light('#121314'), ASH = light('#a3a5a6');
// On paper it is ink that jumps a little, with a darker pen, and a pencil for what has been sung.
const INK = ['#262523', '#22252a', '#262627', '#1f2327', '#292623', '#23272a'].map(light), PEN = light('#0b0b0c'), PENCIL = light('#6f6d69'), BLANK = light('#93918d');
const paintAt = (step, paints=CHALK) => paints[(step%paints.length+paints.length)%paints.length];

// ---- Drawing --------------------------------------------------------------------
const NOISE = `
float hash(vec2 p) { vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
uniform sampler2D uNoise;   // random numbers, made once (gallery.js)
float soft(vec2 p) { vec2 i=floor(p), f=fract(p); return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).r; }
vec2 pair(vec2 p) { vec2 i=floor(p), f=fract(p); return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).rg; }
`;
const shader = program(`
layout(location=0) in vec4 aShape; layout(location=1) in vec4 aFace;
uniform mat4 uView, uPlace; uniform mat3 uTurn; uniform vec3 uSolid; uniform vec4 uBox;
out vec3 vWorld, vNormal; out vec2 vShape; out float vDeep; flat out float vFace;
void main() {
  float ring=aFace.z;
  vec2 p=aShape.xy+aShape.zw*(uSolid.z+(ring<.5?uSolid.y:0.));
  p=uBox.xy+p*uBox.zw;
  float z=ring<.5?0.:ring<1.5?-min(uSolid.y,uSolid.x):-uSolid.x;
  vec3 n=aFace.w<.5?vec3(0.,0.,1.):aFace.w<1.5?normalize(vec3(aFace.xy,1.)):aFace.w<2.5?vec3(aFace.xy,0.):vec3(0.,0.,-1.);
  vWorld=(uPlace*vec4(p,z,1.)).xyz; vNormal=uTurn*n; vShape=p; vFace=aFace.w; vDeep=-z;
  gl_Position=uView*vec4(vWorld,1.);
}`, NOISE+`
in vec3 vWorld, vNormal; in vec2 vShape; in float vDeep; flat in float vFace;
uniform vec4 uClip, uGrid; uniform vec3 uLight; // light: how lit, how solid, bright rim
uniform float uAlpha, uFlip, uPlain, uMode; uniform vec3 uCast; out vec4 color;   // cast: the colour of the plaster
void main() {
  if (vShape.x<uClip.x || vShape.x>uClip.y || vShape.y<uClip.z || vShape.y>uClip.w) discard;
  if (uFlip>.5 && vWorld.y<0.) discard;
  if (uGrid.y<1. && hash(floor((vShape+vec2(uGrid.w,3.))/uGrid.x)+uGrid.z)>uGrid.y) discard;
  if (uMode>1.5) { color=vec4(uAlpha); return; }
  if (uMode>.5) { color=vec4(uAlpha*exp(-max(0.,vWorld.y)*9.)); return; }
  if (uPlain>0.) { color=vec4(vec3(1.,.99,.97)*uPlain,uAlpha); return; }
  bool outside=gl_FrontFacing!=(uFlip>.5);
  vec3 n=normalize(outside?vNormal:-vNormal);
  // White plaster in a white room: the ceiling, a large soft lamp high on the left, and the
  // bright wall behind the viewer, which keeps every face that looks this way white.
  const vec3 LAMP=vec3(-.253,.760,-.604);
  float key=max(0.,dot(n,LAMP)), sky=.5+.5*n.y, front=max(0.,-n.z);
  float deep=vFace>1.5?smoothstep(0.,.34,vDeep):0.;
  float shade=.34*key+.30*sky+.58*front+.10*abs(n.x);
  shade*=mix(1.,.72,deep)*mix(.93,1.02,clamp(vShape.y,0.,1.));
  // The hand that smoothed it left the faintest unevenness.
  shade*=1.+(soft(vWorld.xy*2.1+vWorld.z)-.5)*.024;
  vec3 result=mix(vec3(.93,.945,.965),vec3(1.,.995,.985),smoothstep(.25,.80,shade))*shade*uLight.x*uLight.y+vec3(1.4)*uLight.z*(vFace>.5&&vFace<1.5?1.:0.);
  if (!outside) result=vec3(.16)*uLight.x;
  color=vec4(result*uCast,uAlpha);
}`);
const brush = program(`
uniform mat4 uView, uPlace; uniform vec4 uQuad; out vec2 vP;
void main() { vP=uQuad.xy+vec2(gl_VertexID&1,gl_VertexID>>1)*uQuad.zw; gl_Position=uView*uPlace*vec4(vP,.03,1.); }`, NOISE+`
in vec2 vP; uniform sampler2D uField; uniform vec4 uQuad, uPaint, uMore; uniform vec2 uRest; uniform vec3 uInk, uLine;
uniform float uSeed, uItem, uWipe, uStrength, uShift, uClear, uPaper; uniform vec3 uSheet; out vec4 color;
// Ink takes from the paper what chalk of the same strength adds to the black, as the eye sees it.
vec4 onPaper(vec3 ink, float a) { return vec4(pow(mix(pow(uSheet,vec3(.4545)),pow(ink,vec3(.4545)),clamp(a,0.,1.)),vec3(2.2)),1.); }
float field(vec2 p) { return texture(uField,vec2((p.x-uQuad.x)/uQuad.z,1.-(p.y-uQuad.y)/uQuad.w)).r; }
vec2 shake(vec2 p, float seed, float size) { return ((pair(p*5.+seed)-.5)+(pair(p*16.+seed)-.5)*.34)*size; }
void main() {
  vec2 q=vP+vec2(uShift,0.); float px=fwidth(vP.y)*.9+1e-5, room=min(min(vP.x-uQuad.x,uQuad.x+uQuad.z-vP.x),min(vP.y-uQuad.y,uQuad.y+uQuad.w-vP.y));
  float quiet=smoothstep(0.,.12,room);
  // Wiped away from the top, limb by limb.
  float keep=uWipe<=0.?1.:step(uWipe,1.12-vP.y*.86+(soft(vec2(q.x*2.1,q.y*4.)+uItem)-.5)*.62-hash(vec2(floor(q.x*1.4),5.))*.18);
  // The drawing of the room leaves this space for the letter.
  if (uClear>0.) { float a=(1.-smoothstep(.03,.19,field(vP)+(soft(q*5.+uItem)-.5)*.07))*keep*uClear; color=vec4(uSheet*uPaper*a,a); return; }
  // Most of the paper around a letter carries nothing but its glow.
  float around=field(vP);
  if (around>.14 && uMore.y<=0. && (uRest.x<=0.||around>.28)) {
    if (uPaint.y<=0.) discard;
    float d=field(vP+shake(q,uSeed,.040));
    float glow=exp(-max(d,0.)*8.5)*smoothstep(0.,.46,room)*uPaint.y*(.45+.35*soft(q*3.+uSeed))*(1.-min(uWipe,1.))*(uWipe<=0.?1.:smoothstep(-.30,.12,1.12-vP.y*.86-uWipe));
    // On paper that is the dust of the charcoal.
    color=uPaper>.5?onPaper(uInk,glow*quiet*DUST):vec4(uInk*glow*.62,0.)*quiet*uStrength; return;
  }
  vec2 p=vP+shake(q,uSeed,.040); float d=field(p);
  vec2 slope=vec2(field(p+vec2(.03,0.))-field(p-vec2(.03,0.)),field(p+vec2(0.,.03))-field(p-vec2(0.,.03))); slope/=max(length(slope),1e-4);
  // Dry brush strokes, all in one direction per drawing.
  float lean=mix(.15,1.2,hash(vec2(uSeed,3.))); vec2 along=vec2(cos(lean),sin(lean));
  float dry=soft(vec2(dot(q,along)*2.4,dot(q,vec2(-along.y,along.x))*30.)+uSeed*3.1);
  float inside=1.-smoothstep(-px,px,d-.010+(dry-.5)*.034);
  float lit=mix(1.,smoothstep(.05,.45,dot(slope,vec2(-.55,.83))+(soft(q*4.+uSeed)-.5)*.9)*smoothstep(-.17,-.07,d+(dry-.5)*.10),uMore.x);
  vec3 ink=uPaper>.5?uInk*(1.4-.6*dry):uInk*(.74+.46*dry);
  float fill=inside*uPaint.x*lit*(uPaper>.5?mix(.62,1.,smoothstep(.10,.34,dry)):.90+.10*step(.2,dry));
  vec3 c=ink*fill; float a=fill;
  // Hatching follows the letter like folds in cloth.
  if (uMore.z>0.&&inside>0.) {
    float fold=abs(fract((q.x*.55+q.y+soft(q*2.6+uSeed)*.34)*8.5)-.5), hatch=(1.-smoothstep(.13,.13+px*9.,fold))*inside*uMore.z*step(.24,soft(q*vec2(3.,9.)+uSeed));
    c=mix(c,uLine*.85,hatch*.62);
  }
  // Contour lines inside, like ribs, with gaps where the pen left the paper.
  if (uPaint.z>0.&&d<=-.022) { float level=d/.058+soft(q*3.2+uSeed)*1.5, bold=uPaint.x<.5?.0165:.0035, rib=(1.-smoothstep(.0,px*1.5+.004,abs(fract(level)-.5)*.058-bold))*step(d,-.022)*step(uPaint.x<.5?.10:.40,soft(q*6.5+uSeed*2.));
  c=mix(c,uLine,rib*uPaint.z); a=max(a,rib*uPaint.z); }
  // Loose strokes along the outline, drawn two or three times over.
  for (int i=0;i<3;i++) {
    float k=float(i), side=k==0.?.004:k==1.?.026:-.020; if (i==2&&uPaint.z<.5) break;
    if (abs(around-side)>.062+px*1.4) continue;
    float away=abs(field(vP+shake(q,uSeed+11.+k*23.,.050))-side), wide=.0065*(.55+.9*soft(q*7.+uSeed+k*5.));
    float stroke=(1.-smoothstep(wide,wide+px*1.4,away))*smoothstep(uRest.y-.06,uRest.y+.04,soft(q*2.9+uSeed*1.3+k*9.))*uPaint.w*(k==0.?1.:.72);
    vec3 pen=k==1.?mix(uLine,uInk,.55):uLine; c=mix(c,pen,stroke); a=max(a,stroke);
  }
  if (uMore.w>0.) { float away=abs(field(vP-vec2(.070,.034)+shake(q,uSeed+71.,.055))); float second=(1.-smoothstep(.006,.006+px*1.4,away))*step(.30,soft(q*3.+uSeed+4.))*uMore.w*(1.-inside*.65); c=mix(c,mix(uInk,vec3(1.),.35),second); a=max(a,second); }
  // Dashes stream off to the right and break up.
  if (uMore.y>0.) {
    float row=floor(q.y/.046), r=hash(vec2(row,uSeed)), r2=hash(vec2(row+7.,uSeed)); float reach=0.;
    for (int i=1;i<=11;i++) { float s=float(i)*.046; vec2 at=vec2(vP.x-s,(row+.5)*.046); if (field(at)<-.012) { reach=max(reach,1.-s/(.10+.44*r*r)); } }
    float dash=smoothstep(.0,.05,reach)*step(.02,d)*step(.42,r2);
    float beat=fract((vP.x*(1.2+r)+r2*5.)*3.1), gap=mix(1.,smoothstep(.02,.06,beat)*(1.-smoothstep(.56,.62,beat)),smoothstep(.85,.35,reach));
    float body=1.-smoothstep(.20,.30,abs(fract(q.y/.046)-.5)/(.45+.55*reach));
    float s=dash*gap*body*uMore.y; c=mix(c,ink,s); a=max(a,s);
  }
  if (uRest.x>0.) { vec2 g=q/.15, id=floor(g), f=fract(g)-.5; float r=hash(id+uSeed); vec2 dir=vec2(cos(r*40.),sin(r*40.)); f-=(vec2(hash(id+3.1),hash(id+8.7))-.5)*.5; float bit=(1.-smoothstep(.07,.10,length(vec2(dot(f,dir)*.45,dot(f,vec2(-dir.y,dir.x))*1.6))))*step(.72,r)*step(.03,d)*step(d,.24)*uRest.x; c=mix(c,mix(uInk,uLine,step(.88,r)),bit); a=max(a,bit); }
  c*=keep; a*=keep;
  float halo=exp(-max(d,0.)*8.5)*smoothstep(0.,.46,room)*uPaint.y*(1.-inside)*(.45+.35*soft(q*3.+uSeed))*(1.-min(uWipe,1.))*(uWipe<=0.?1.:smoothstep(-.30,.12,1.12-vP.y*.86-uWipe));
  if (uPaper>.5) { color=onPaper(mix(uInk,c/max(a,1e-3),step(1e-3,a)),max(a*uStrength,halo*DUST)*quiet); return; }
  c+=uInk*halo*.62*(1.-a);
  color=vec4(c,a)*quiet*uStrength;
}`.replaceAll('DUST', '.13'));
// One item at one moment: calls `each` for every solid that has to be drawn. For drawings
// (`whole`) a letter always stays in one piece.
function forItem(item, card, moment, leaving, eye, each, whole=false, rested=false) {
  const { motion, letters, box } = item, count = letters.length;
  const { word } = item, begin = Math.max(word.begin-LEAD, card.inAt), length = word.length, age = moment-begin;
  if (age < 0) return;
  const still = rested || reducedMotion.matches || (whole && (motion.parts > 1 || motion.name === 'slab' || motion.name === 'scan')), stagger = motion.each && count > 1 ? Math.min(.5, .13*(count-1)) : 0;
  const lit = litness(word, moment)*(leaving === null ? 1 : 1-leaving), parts = motion.parts || 1;
  const done = still || age >= length;
  const { low } = item;
  if (!done && !motion.each && !whole) {
    // Bars and blocks belong to the whole word and are drawn once.
    rest(); motion.pose(pose, age/length, { ...motion, box, depth:item.depth, part:0, width:box, chance:.5, low });
    if (pose.block && pose.block[1]-pose.block[0] > .004) {
      const [from, to] = pose.block;
      setMatrices(item, rest(), 0, 0, 0, 0, (box[0]+box[1])/2, .5, eye);
      each({ shape:brick, box:[from, 0, to-from, 1], depth:item.depth*1.04, pose, lit:1, plain:0, item, letter:-1, offset:0 });
      rest(); motion.pose(pose, age/length, { ...motion, box, depth:item.depth, part:0, width:box, chance:.5, low });
    }
    if (pose.bar !== null && pose.barPower > 0) {
      const { bar, barPower } = pose, x = Math.max(box[0], Math.min(box[1]-.028, bar-.014));
      setMatrices(item, rest(), 0, 0, 0, 0, (box[0]+box[1])/2, .5, eye);
      each({ shape:brick, box:[x, 0, .028, 1], depth:item.depth, pose, lit:1, plain:3.4*barPower, item, letter:-1, offset:0 });
    }
  }
  for (let i = 0; i < count; i++) {
    const letter = letters[i], own = letter.shape.box;
    if (!letter.shape.count) continue;
    const q = done ? 1 : motion.each ? clamp01((age/length-stagger*item.rank[i]/Math.max(1, count-1))/(1-stagger)) : age/length;
    if (q <= 0) continue;
    for (let part = 0; part < (done ? 1 : parts); part++) {
      rest();
      const width = [own[0], own[1]], wholeCentre = (box[0]+box[1])/2, ownCentre = letter.x+(own[0]+own[1])/2;
      if (!done) motion.pose(pose, q, { ...motion, part, box, width, depth:item.depth, chance:item.chances[i], low });
      if (pose.hidden) continue;
      let cx, pivotX;
      if (motion.each && !done) {
        cx = ownCentre;
        pivotX = pose.px === null ? ownCentre : letter.x+pose.px;
        if (pose.px !== null) cx = pivotX;
      } else {
        cx = wholeCentre;
        pivotX = pose.px === null ? wholeCentre : pose.px;
        // Clips of a whole word are given in the word's own x.
        pose.clip[0] -= letter.x; pose.clip[1] -= letter.x;
      }
      if (leaving !== null) leave(card, item, pose, leaving, i);
      if (pose.leaveOwn) { cx = pivotX = ownCentre; pose.leaveOwn = false; }
      const pivotZ = pose.pz === null ? -item.depth/2 : pose.pz;
      const blade = parts === 4 && !done ? (own[1]-own[0])/8 : 0, full = !motion.each || done;
      setMatrices(item, pose, letter.x, pivotX, pose.py, pivotZ, cx, .5, eye, [
        full ? box[0]-pivotX : blade ? -blade : letter.x+own[0]-pivotX, full ? box[1]-pivotX : blade || letter.x+own[1]-pivotX,
        low-pose.py, item.high-pose.py]);
      each({ shape:letter.shape, box:null, depth:item.depth, pose, lit:Math.max(lit, pose.glow), plain:0, item, letter:i, offset:letter.x });
    }
  }
}
// The word being sung stands in the lamp and its crystals burn; then both cool down.
function litness(word, moment) {
  const start = word.begin-LEAD*.6, end = Math.max(word.end, word.begin+170);
  if (moment < start) return 1;
  if (moment <= end) return 1-.10*(word.end-word.begin > 900 ? .5-.5*Math.cos((moment-word.begin)/620*Math.PI) : 0);
  return Math.exp(-(moment-end)/240);
}
// A line leaves as calmly as possible, inside its own cells, before the next arrives.
function leave(card, item, p, t, letter) {
  const top = item.rows > 1 ? item.row/(item.rows-1) : 0, q = in2(span(t, .30*top, .70+.30*top));
  p.fill *= 1-.85*q;
  if (card.index%3 === 1) { p.sx *= Math.max(.001, 1-q); p.leaveOwn = true; }
  else if (card.index%3 === 2) { p.sy *= Math.max(.001, 1-q); p.py = 1; }
  else { p.sy *= Math.max(.001, 1-q); p.py = 0; }
  if (q >= .995) p.alpha = 0;
}
function showing(now) {
  const list = [];
  ghosts = ghosts.filter(ghost => now-ghost.start < ghost.length);
  for (const ghost of ghosts) list.push({ card:ghost.card, moment:ghost.moment, leaving:(now-ghost.start)/ghost.length });
  if (!visible || !cards.length || ghosts.length) return list;
  const moment = songTime(now), card = current(moment);
  if (!card) return list;
  list.push({ card, moment, leaving:moment < card.outAt ? null : clamp01((moment-card.outAt)/card.leave) });
  return list;
}
function current(moment) {
  let low = 0, high = cards.length-1, found = -1;
  while (low <= high) { const middle = low+high>>1; if (cards[middle].inAt <= moment) { found = middle; low = middle+1; } else high = middle-1; }
  const card = cards[found];
  return card && moment < card.outAt+card.leave ? card : null;
}
function leaveNow(now=performance.now()) {
  const moment = songTime(now), card = visible && cards.length ? current(moment) : null;
  if (card?.items && moment < card.outAt && !ghosts.length) ghosts.push({ card, moment, start:now, length:LEAVE });
}

let shown = [], lastMoment = 0;
// How far the room is dark, whether the drawings are on paper, and what that does to white plaster:
// in the dark room the words are cast in its own plaster, only a little paler, so that they can be read.
let night = 0, paper = false, cast = [1, 1, 1], sheetColour = cast;
function setMode(dark, drawnOnPaper, words, sheet) {
  night = dark;
  paper = drawnOnPaper;
  cast = words;
  sheetColour = sheet;
}
function update(now) {
  const moment = songTime(now);
  // In the square the screens say the words (square-words.js); nothing is built here.
  if (stage.ground?.silent) { shown = []; ghosts = []; lastMoment = moment; cut = guard.last = ROOM; guard.at = now; return 0; }
  if (Math.abs(moment-lastMoment) > 700 && lastMoment > 0 && cards.length && !ghosts.length) {
    const before = current(lastMoment);
    if (before?.items && before !== current(moment) && lastMoment < before.outAt && visible) ghosts.push({ card:before, moment:lastMoment, start:now, length:LEAVE });
  }
  lastMoment = moment;
  shown = showing(now);
  cut = keepLimit(moment, now);
  for (const { card } of shown) if (card.layout !== walls || !card.items) arrange(card);
  prepare(moment);
  let pulse = 0;
  for (const { card, leaving } of shown) if (leaving === null) for (const word of card.words) {
    const age = moment-word.begin;
    if (age >= 0 && age < 1200) pulse = Math.max(pulse, Math.exp(-age/260));
  }
  return reducedMotion.matches ? 0 : pulse;
}
// Shapes for the coming lines are made ahead of time, one per frame.
function prepare(moment) {
  walls ??= buildWalls();
  if (!walls) return;
  for (const card of cards) {
    if (card.outAt < moment) continue;
    if (card.begin > moment+9000) break;
    for (const word of card.words) {
      const { units } = unitsOf(word.text);
      for (let k = 0; k < units.length; k++) {
        const { text } = units[k];
        if (!shapes.has(text)) { shape(text); return; }
        if (!fields.has(text)) { fieldOf(text); return; }
      }
    }
    if (card.layout !== walls) { if (divide(card, .7)) arrange(card); return; }
  }
}
// A word that comes during the cuts is finished in chalk. Whenever the light is on it stands
// where it belongs, first drawn, then in plaster; only words of the quiet room move there.
const cameEarly = began => !cut.black && began < cut.quiet;
const pictureOf = (item, card, moment) => Math.floor((moment-Math.max(item.word.begin-LEAD, card.inAt))/PICTURE);
// The plaster letters. Mode 1 draws only their foot on the floor, 2 only their outline;
// both become soft shadows.
function draw(view, camera, mode=0) {
  const contact = mode === 1;
  if (!shown.length) return;
  // A new word is only chalk at first, longer in the bright flashes: plaster turning there
  // would go dark and light once more.
  const eye = [camera.x, EYE+camera.y, 0], moving = clock.playing && !reducedMotion.matches;
  shader.use();
  gl.uniform1f(shader.at('uFlip'), view.mirrored ? 1 : 0);
  gl.uniform1f(shader.at('uMode'), mode);
  gl.uniformMatrix4fv(shader.at('uView'), false, view.matrix);
  gl.uniform3fv(shader.at('uCast'), cast);
  gl.disable(gl.CULL_FACE);
  gl.frontFace(gl.CCW);
  gl.enable(gl.BLEND);
  if (mode) { gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.MAX); }
  else { gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
  for (const { card, moment, leaving } of shown) {
    if (!card.items) continue;
    for (const item of card.items) {
      if (contact && item.y > 1.2) continue;
      // While a word of ink still moves there is no plaster under it.
      const early = moving && leaving === null && cameEarly(Math.max(item.word.begin-LEAD, card.inAt)), inked = paper && cut.punch > 0;
      const bare = !moving || leaving !== null ? 0 : early ? inked ? Math.max(PAINTED, item.word.length/PICTURE) : PAINTED : BARE;
      if (bare && pictureOf(item, card, moment) < bare) continue;
      forItem(item, card, moment, leaving, eye, solid => {
        const { shape:body, box, pose:p } = solid;
        if (p.alpha <= 0) return;
        gl.uniformMatrix4fv(shader.at('uPlace'), false, placeMatrix);
        gl.uniformMatrix3fv(shader.at('uTurn'), false, turnMatrix);
        gl.uniform3f(shader.at('uSolid'), solid.depth, box ? 0 : BEVEL, p.thin);
        gl.uniform4f(shader.at('uBox'), ...(box || [0, 0, 1, 1]));
        gl.uniform4f(shader.at('uClip'), ...(box ? [-9, 99, -9, 99] : p.clip));
        gl.uniform4f(shader.at('uGrid'), ...(p.grid && !box ? [...p.grid, solid.offset] : [1, 1, 0, 0]));
        gl.uniform3f(shader.at('uLight'), .92+.08*solid.lit, p.fill, p.edge);
        gl.uniform1f(shader.at('uAlpha'), p.alpha);
        gl.uniform1f(shader.at('uPlain'), solid.plain);
        gl.bindVertexArray(body.array);
        const step = p.thin > 0 ? Math.min(body.ranges.length-1, 1+Math.round(p.thin/SLIM_STEP)) : 1;
        for (const [from, count] of [body.ranges[0], body.ranges[step]]) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, from*2);
      }, false, early);
    }
  }
  if (mode) gl.blendEquation(gl.FUNC_ADD);
  gl.disable(gl.BLEND);
  gl.bindVertexArray(null);
}
// The drawings: alone on black or paper, or over the plaster while a word arrives.
const noArray = gl.createVertexArray();
// Before a stage nothing is cast: there the words are only drawn, with chalks in the colours of the cover (chalk.js). The
// ways of drawing and their order are those from above, but every one is made of lines alone. Those a word is sung in are
// equally bright, within a tenth: the strokes jump from picture to picture, the light does not.
const chalk = window.createChalk?.(gl, { program, NOISE });
const LINES = {
  edge:   [[0, 0, 0, .95], [0, 0, 0, 0], [0, .60], 1],
  line:   [[0, 0, 0, 1], [0, 0, 0, 0], [0, .12], 1],
  dash:   [[0, 0, 0, .9], [0, 1, 0, 0], [1, .50], 1],
  lit:    [[.8, .16, 0, .5], [1, 0, 0, 0], [0, .36], 1],
  sketch: [[.16, 0, .90, 1], [0, 0, 0, 0], [0, .20], .93],
  paint:  [[.80, 0, 0, .9], [0, 0, 0, 0], [0, .24], 1],
  glow:   [[.46, .85, 0, 1], [0, 0, 0, 0], [0, .20], 1],
  bones:  [[0, .30, 1, 1], [0, 0, 0, 0], [0, .16], .96],
  echo:   [[0, 0, .7, 1], [0, 0, 0, 1], [0, .20], .92],
  neon:   [[.24, .85, 0, 1], [0, 0, 0, .5], [0, 0], 1],
  run:    [[.45, 0, .40, 1], [0, 1, 0, 0], [.4, .26], .98],
  cloth:  [[0, 0, 0, 1], [0, 0, 1, 0], [.8, .12], 1],
};
const STICKS = { dark:{ pure:.50, least:.56, most:.72, top:.90 }, light:{ pure:.66, least:.24, most:.40, top:.66 } };
const SCREEN = { dark:{ pure:.66, least:.62, most:.82, top:.96 }, light:{ pure:.58, least:.72, most:.90, top:1 } };      // on a screen, which is a lamp itself
// While a word is sung it is drawn as it always was. Then line after line goes until only the outline is left, which
// trembles a little, because it is drawn again six times a second.
function chalkOf(item, picture, until) {
  if (picture < until) return { ...drawingOf(item, picture, true, true, false), lively:1 };
  const since = picture-until, k = since >> 1;
  if (since < 4) return { name:k ? 'line' : 'sketch', step:90+k, from:until+k*2, lively:k ? .4 : .8 };
  const again = Math.floor((since-4)/4);
  return { name:'line', step:92+again, from:until+4+again*4, lively:0 };
}
function chalked(view, camera, { colours, rim, jerk=0, pale=false }) {
  if (!shown.length || !chalk) return;
  const eye = [camera.x, EYE+camera.y, 0], still = reducedMotion.matches, dark = night > 0 || pale ? chalk.sticks(colours, STICKS.dark) : null, bright = night < 1 && !pale ? chalk.sticks(colours, STICKS.light) : null;
  const sets = dark && bright ? dark.map((set, i) => set.map((stick, k) => stick.map((c, v) => bright[i][k][v]+(c-bright[i][k][v])*night))) : dark || bright;
  chalk.begin(view, rim);
  for (const { card, moment, leaving } of shown) {
    const pictures = Math.max(2, Math.floor(card.leave/PICTURE)), going = leaving === null ? -1 : Math.floor(leaving*pictures);
    if (going >= pictures-1) continue;
    for (const [order, item] of (card.items || []).entries()) {
      const { word, wall, size } = item, begin = Math.max(word.begin-LEAD, card.inAt);
      // While a word is wiped away its drawing stays the one it had.
      const picture = pictureOf(item, card, going < 0 ? moment : Math.min(moment, card.outAt));
      if (picture < 0) continue;
      const until = Math.ceil((Math.max(Math.max(word.end, word.begin+300)+60, begin+item.reel.reduce((sum, [, hold]) => sum+hold, 0)*PICTURE)-begin)/PICTURE);
      const drawing = still ? { name:picture < until ? 'sketch' : 'line', step:0, from:0, lively:picture < until ? 1 : 0 } : chalkOf(item, picture, until), own = (card.index*31+order*17)%97;
      chalk.word({ sticks:sets[(card.index+order)%4], looks:LINES[drawing.name], seed:(own+drawing.step*7+(going+1)*5)%97, item:own, wiped:going < 0 ? 0 : (going+1)/pictures*1.15, lively:drawing.lively });
      // Only the feet of the lowest row drip.
      item.runs ??= item.letters.map((letter, i, all) => item.row === item.rows-1 ? chalk.runs(letter.shape, random(card.index*733+order*97+i*13+11)) : []);
      // The back of the letters, seen from the eye through the plane of their faces.
      const [ux, uy, uz] = wall.along, [nx, , nz] = wall.normal, middle = item.x+(item.box[0]+item.box[1])/2*size, to = [eye[0]-wall.origin[0]-ux*middle, eye[1]-item.y-.5*size-uy*middle, eye[2]-wall.origin[2]-uz*middle];
      const pixels = size*LENS*stage.height/(wall.origin[2]+uz*middle), high = nx*to[0]+nz*to[2], thick = item.depth*size, part = thick/(high+thick), aside = (ux*to[0]+uz*to[2])*part, there = still ? 1 : clamp01((drawing.from+1)*PICTURE/word.length);
      const back = [aside/size*there, (to[1]*part-aside*uy)/size*there];
      // A drawing shows the word where it was when the drawing was made. What runs is drawn anew in every picture.
      forItem(item, card, begin+(Math.max(drawing.from, 0)+1.2)*PICTURE, null, eye, solid => {
        if (solid.letter < 0) return;
        const { texture, quad } = fieldOf(solid.shape.text);
        chalk.letter({ texture, quad, place:placeMatrix, shift:solid.offset, back, list:item.runs[solid.letter], age:picture*PICTURE, jerk, still, pixels });
      }, true, still);
    }
  }
  chalk.end();
}
function paint(view, camera, clear=false) {
  if (!shown.length || reducedMotion.matches || !clock.playing || ghosts.length) return;
  const eye = [camera.x, EYE+camera.y, 0];
  // In the quiet room the chalk is hardly brighter than the plaster that follows it.
  const tone = cut.black ? .92 : .86+.29*cut.punch;
  // On paper they are ink, and stay ink in the hard looks back at the room: black in one picture and
  // white in the next they would flicker. When the look fades they dissolve into their plaster.
  const inked = paper && (cut.black || cut.punch > 0), sheet = inked && cut.black;
  brush.use();
  gl.uniformMatrix4fv(brush.at('uView'), false, view.matrix);
  gl.uniform1i(brush.at('uField'), 0);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (cut.black && !clear) gl.blendEquation(sheet ? gl.MIN : gl.MAX);
  // Over the room the ink leaves its mark in the picture's alpha: the hard look does not bleach it.
  if (inked && !sheet) gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
  gl.uniform1f(brush.at('uClear'), clear ? .96 : 0);
  gl.uniform1f(brush.at('uPaper'), sheet ? 1 : 0);
  gl.uniform3fv(brush.at('uSheet'), sheetColour);
  gl.bindVertexArray(noArray);
  gl.activeTexture(gl.TEXTURE0);
  for (const { card, moment, leaving } of shown) {
    if (!card.items || (leaving !== null && !cut.black)) continue;
    // The last black picture of a line is empty.
    const pictures = Math.max(2, Math.floor(card.leave/PICTURE)), going = leaving === null ? -1 : Math.floor(leaving*card.leave/PICTURE);
    if (going >= pictures-1) continue;
    card.items.forEach((item, order) => {
      const begin = Math.max(item.word.begin-LEAD, card.inAt), picture = pictureOf(item, card, moment);
      if (picture < 0) return;
      const loud = (cut.black || inked) && cut.from < Math.max(Math.max(item.word.end, item.word.begin+300)+60, begin+item.reel.reduce((sum, [, hold]) => sum+hold, 0)*PICTURE);
      // While a word is wiped away its drawing stays the one it had.
      const early = cameEarly(begin), drawing = drawingOf(item, going < 0 ? picture : pictureOf(item, card, card.outAt), cut.black || inked, loud, !cut.black && !early);
      if (!drawing || (inked && !sheet && drawing.calm)) return;
      // The first thin lines of a word lie on the drawing of the room. White paper around them would be a flash.
      if (clear && paper && !drawing.calm && LOOKS[drawing.name][0][0] < .3) return;
      const looks = LOOKS[drawing.name], seed = (card.index*31+order*17+drawing.step*7+(going+1)*5)%97, ink = paintAt(drawing.step+order*3, inked ? INK : CHALK);
      const pen = inked ? drawing.calm ? PENCIL : drawing.name === 'neon' ? BLANK : PEN :
        drawing.name === 'neon' ? cut.black ? COAL : ASH : drawing.step%3 === 1 ? paintAt(drawing.step+order*3+7).map((c, i) => (c+WHITE[i])/2) : WHITE;
      // The glow belongs to the black. In the lit room it would fill the gaps between the letters with light.
      const [fill, glow, line, stroke] = looks[0];
      gl.uniform4f(brush.at('uPaint'), fill, cut.black ? glow : glow*.12, line, stroke);
      gl.uniform4f(brush.at('uMore'), ...looks[1]);
      gl.uniform2f(brush.at('uRest'), ...looks[2]);
      gl.uniform3fv(brush.at('uInk'), inked ? ink : ink.map((c, i) => c*tone*(cut.black ? 1 : cast[i])));
      gl.uniform3fv(brush.at('uLine'), inked ? pen : drawing.calm ? ink.map(c => c*.62+.05) : cut.black ? pen : pen.map((c, i) => c*tone/1.15*cast[i]));
      gl.uniform1f(brush.at('uSeed'), seed);
      gl.uniform1f(brush.at('uItem'), (card.index*31+order*17)%97);
      gl.uniform1f(brush.at('uWipe'), going < 0 ? 0 : (going+1)/pictures*1.15);
      gl.uniform1f(brush.at('uStrength'), (inked ? looks[4] : looks[3])*(drawing.calm ? .72 : 1)*(inked && !sheet ? cut.punch : 1));
      // A drawing shows the word where it was when the drawing was made.
      forItem(item, card, begin+(Math.max(drawing.from, 0)+1.2)*PICTURE, null, eye, solid => {
        if (solid.letter < 0) return;
        const { texture, quad } = fieldOf(solid.shape.text);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniformMatrix4fv(brush.at('uPlace'), false, placeMatrix);
        gl.uniform4f(brush.at('uQuad'), ...quad);
        gl.uniform1f(brush.at('uShift'), solid.offset);
        // A crystal has its mark there too, and letters in front of it cover that first.
        if (inked && !sheet) {
          gl.colorMask(false, false, false, true);
          gl.blendFuncSeparate(gl.ZERO, gl.ONE, gl.ONE_MINUS_DST_ALPHA, gl.ONE);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          gl.colorMask(true, true, true, true);
          gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
        }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }, true, early && !inked);
    });
  }
  gl.blendEquation(gl.FUNC_ADD);
  gl.disable(gl.BLEND);
  gl.bindVertexArray(null);
}

// Fonts count only once they are loaded, so the letters are measured again then.
setFace();
const ready = Promise.allSettled([document.fonts.load(fontOf(100), 'PLASTER'), ...REST.map(name => document.fonts.load('100px '+name, 'A')),
  ...['"Studio Slab"', '"Studio Block"'].map(name => document.fonts.load('100px '+name, 'A'))]).then(() => setFace(face.name || undefined));
return {
  update, draw, paint, chalked, setMode, holdCuts, turnRoom, setFace, faces:FACES, setSheet, setClock, ready, motions:motionNames, PICTURE,
  cut:() => cut,
  songTime:(now=performance.now()) => songTime(now),
  onsets:() => onsets,
  // For the screens of the square: every word with its time in seconds and the line it stands in, or null where there are none; the
  // typefaces; and colours for the letters, out of those of the cover: light ones, but never white.
  words() {
    if (!visible || !cards.length) return null;
    return spoken ??= { key:sheetKey+'/'+cards.length+'/'+cards[0].begin, words:cards.flatMap((card, line) => card.words.map(word => ({ text:word.text, begin:word.begin/1000, end:word.end/1000, line, space:word.space }))) };
  },
  font:fontOf,
  inks(colours) { const of = how => chalk.sticks(colours, how), day = night < 1 ? of(SCREEN.light) : null, dark = night > 0 ? of(SCREEN.dark) : null; return (dark && day ? dark.map((set, i) => set.map((stick, k) => stick.map((c, v) => day[i][k][v]+(c-day[i][k][v])*night))) : dark || day).map(([ink]) => ink); },
  setPlaying(playing, now=performance.now()) { if (clock.offset !== null && playing !== clock.playing) setPlaying(playing, now); },
  resize() { walls = null; },
  setFlash(on) { flashes = on; },
  show(on, now=performance.now()) { if (on === visible) return; if (!on) leaveNow(now); visible = on; },
  // For tests: every solid on show at this moment, with its matrices.
  survey(now, camera, visit) {
    const eye = [camera.x, EYE+camera.y, 0];
    for (const { card, moment, leaving } of shown) for (const item of card.items || []) forItem(item, card, moment, leaving, eye, solid => visit(solid, placeMatrix, card, leaving));
  },
  state:() => ({ cards, walls, shapes, shown, edit, face, guard, keepLimit, tools:{ outlineOf, triangulate, solid, area, shape } }),
};
};
