'use strict';
// What the digital screens of the square say (square.js): one word in each screen, so that a line is read through the whole square, from
// left to right, with the cover in the middle of it.
//
//  - A line is shown as a whole where its words are large enough then, else in parts, one after the other.
//  - For every view of the square it is known which screens there are, and which part of each can be seen whole (square-plan.js, `seen`). Out of
//    them as many are chosen as there are words, so that every word is as large as it can be: long ones go to broad screens, and on a high and
//    narrow one a word runs from top to bottom. Every other screen repeats the word of the chosen one next to it, but pale.
//  - A word is a solid thing that stands in a room behind the glass of its screen. Its outline comes from a field that says for every
//    point how far away the outline is; the look of the viewer is followed into the screen until it meets the word (`CODE`). So it is
//    seen from where one stands, like everything else in the square, and ends where the screen ends.
//  - A line does not come all at once: each word turns onto its screen a moment before it is sung (SOON), so that the line grows from left
//    to right, and then all of it stays until the next one. While a word is sung it fills with light, from its left edge to its right one.
//  - The bands of light are chains of small screens that carry the whole line, letter by letter.
(() => {
const WORDS = 2, RUNNING = 3;
// Points for the height of a capital, for a cell of a sheet and for the sheet: one of words, and one of letters for the bands.
const BIG = { CAP:104, W:816, H:160, WIDE:4096, HIGH:2560 }, SMALL = { CAP:64, W:112, H:96, WIDE:2048, HIGH:1024 };
const LINE = 96, ROWS = 6;                          // letters in a band; rows of numbers for each board
// Seconds: how much earlier a line comes, how long its words stay at least, and one of its parts; how long the last one stays before a break,
// and what a break is; how long a word turns.
const LEAD = .16, LEAST = .45, PART = .9, HOLD = 2.4, BREAK = 6, TURN = .50, SOON = .24;
const MOST = 7, CLEAR = .034;                       // words at once; how high they should be at least, for the height of the window
const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b, x));
const joined = /[\u0600-\u08ff\u0900-\u0dff\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff\ufb50-\ufdff\ufe70-\ufefc]/, rightToLeft = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const ideographs = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff]/;
const splitter = window.Intl?.Segmenter ? new Intl.Segmenter(undefined, { granularity:'grapheme' }) : null;
const wordOf = text => text.replace(/[’‘`´]/g, "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}\p{M}!?&'+%$€£]+$/gu, '');
// The letters of a word. What stands beside a letter without being one goes with it; writing whose letters hold hands stays whole.
function lettersOf(text) {
  text = wordOf(text);
  if (!text) return [];
  if (joined.test(text)) return [text];
  const all = [];
  for (const letter of splitter ? [...splitter.segment(text)].map(({ segment }) => segment) : [...text]) { if (/^\s$/.test(letter)) continue; if (all.length && !/[\p{L}\p{N}&+%$€£!?]/u.test(letter)) { if (/['\p{M}]/u.test(letter)) all[all.length-1] += letter; continue; } all.push(letter); }
  return all;
}

// ---- The sheet of outlines ------------------------------------------------------------
// Two typefaces: a broad one, and a high and narrow one for high and narrow screens.
function createSheet(gl, { bind, font }, { CAP, W, H, WIDE, HIGH }) {
  const ACROSS = Math.floor(WIDE/W), DOWN = Math.floor(HIGH/H), longest = Math.max(W, H);
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d', { willReadFrequently:true }), texture = gl.createTexture(), known = new Map(), free = [], tall = new Map(); let clock = 0;
  canvas.width = W; canvas.height = H;
  bind(0, texture); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, WIDE, HIGH);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  for (let i = ACROSS*DOWN-1; i >= 0; i--) free.push(i);
  const full = W*H, cover = new Float32Array(full), field = new Float32Array(full), shift = new Float32Array(full), beside = new Int16Array(full), marked = new Uint8Array(full), row = new Float64Array(longest), from = new Int32Array(longest), edge = new Float64Array(longest+1), NONE = 9999;
  // How far the middle of a point is from an outline that crosses it: `a` of it is covered, and it is covered more towards x, y.
  function offset(x, y, a) {
    if (!x || !y) return .5-a;
    const l = Math.hypot(x, y), big = Math.max(Math.abs(x), Math.abs(y))/l, low = Math.min(Math.abs(x), Math.abs(y))/l, a1 = .5*low/big;
    return a < a1 ? .5*(big+low)-Math.sqrt(2*big*low*a) : a < 1-a1 ? (.5-a)*big : -.5*(big+low)+Math.sqrt(2*big*low*(1-a));
  }
  // The distance of every point from the outline: first the next point that it crosses, along the rows and then along the columns, and from
  // there on the exact rest.
  // Only between two columns: a short word leaves most of its cell empty, and out there the distance just goes on growing.
  function measure(left, right) {
    marked.fill(0);
    for (let y = 1; y < H-1; y++) for (let x = Math.max(1, left); x < Math.min(W-1, right); x++) {
      const i = y*W+x, a = cover[i];
      if (a <= 0 || a >= 1) { const next = a <= 0 ? 1 : 0; if (cover[i-1] === next || cover[i+1] === next || cover[i-W] === next || cover[i+W] === next) { marked[i] = 1; shift[i] = .5-a; } continue; }
      const up = i-W, low = i+W, q = Math.SQRT2;
      marked[i] = 1; shift[i] = offset(cover[up+1]+q*cover[i+1]+cover[low+1]-cover[up-1]-q*cover[i-1]-cover[low-1], cover[low-1]+q*cover[low]+cover[low+1]-cover[up-1]-q*cover[up]-cover[up+1], a);
    }
    for (let y = 0; y < H; y++) {
      let last = -NONE; for (let x = left; x < right; x++) { if (marked[y*W+x]) last = x; beside[y*W+x] = last; }
      last = NONE; for (let x = right-1; x >= left; x--) { const i = y*W+x; if (marked[i]) last = x; if (last-x < x-beside[i]) beside[i] = last; }
    }
    for (let x = left; x < right; x++) {
      let k = -1;
      for (let y = 0; y < H; y++) {
        const d = beside[y*W+x]-x; if (Math.abs(d) > W) continue;
        row[y] = d*d; let s = -1e9; while (k >= 0) { const r = from[k]; s = (row[y]-row[r]+y*y-r*r)/(y-r)/2; if (s > edge[k]) break; k--; s = -1e9; }
        from[++k] = y; edge[k] = s; edge[k+1] = 1e9;
      }
      for (let y = 0, j = 0; y < H; y++) { const i = y*W+x; if (k < 0) { field[i] = 1; continue; } while (edge[j+1] < y) j++; const r = from[j], p = r*W+beside[r*W+x], d = Math.hypot(y-r, beside[r*W+x]-x); field[i] = (cover[i] > .5 ? shift[p]-d : shift[p]+d)/CAP; }
    }
    for (let y = 0; y < H; y++) { const i = y*W, a = field[i+left], b = field[i+right-1]; for (let x = 0; x < left; x++) field[i+x] = a+(left-x)/CAP; for (let x = right; x < W; x++) field[i+x] = b+(x-right+1)/CAP; }
  }
  function draw(text, style, cell) {
    const name = font(1000, style); let size = tall.get(name); if (!size) { pen.font = name; tall.set(name, size = 1000*CAP/pen.measureText('H').actualBoundingBoxAscent); }
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, W, H); pen.fillStyle = '#fff'; pen.textBaseline = 'alphabetic'; pen.textAlign = 'left'; pen.font = font(size, style);
    const { actualBoundingBoxLeft:l, actualBoundingBoxRight:r, actualBoundingBoxAscent:a, actualBoundingBoxDescent:d } = pen.measureText(text), wide = Math.max(l+r, 1), high = Math.max(a+d, 1), latin = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{N}&!?'+%$€£]+$/u.test(text);
    // Capitals stand on their line, other writing in its own middle; what is broader or higher than its cell is made smaller.
    const fit = Math.min(1, (W-2*20)/wide, (H-2*14)/(latin ? 2*Math.max(a-CAP/2, d+CAP/2) : high));
    // No corner of a letter is hard: it is drawn a little out of focus, and where it is half covered runs its new outline.
    const soft = CAP*(latin ? .031 : .015), steep = soft*2.507; pen.filter = `blur(${soft.toFixed(2)}px)`;
    pen.setTransform(fit, 0, 0, fit, W/2, H/2); pen.fillText(text, (l-r)/2, latin ? CAP/2 : (a-d)/2); pen.filter = 'none';
    const reach = Math.ceil(wide*fit/2+CAP*.6), left = Math.max(0, W/2-reach), right = Math.min(W, W/2+reach), across = right-left, points = pen.getImageData(left, 0, across, H).data;
    for (let y = 0; y < H; y++) for (let x = 0; x < across; x++) cover[y*W+left+x] = Math.max(0, Math.min(1, (points[(y*across+x)*4+3]/255-.5)*steep+.5));
    measure(left, right);
    const x = cell%ACROSS*W, y = Math.floor(cell/ACROSS)*H; bind(0, texture);
    for (const [name, value] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false]]) gl.pixelStorei(name, value);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, W, H, gl.RED, gl.FLOAT, field);
    return { cell, u:(x+W/2)/WIDE, v:(y+H/2)/HIGH, half:wide*fit/CAP/2, scale:fit, used:0 };
  }
  // When the sheet is full, the one that was needed longest ago makes room.
  const keyOf = (text, style) => font(10, style)+text;
  function get(text, style) {
    const key = keyOf(text, style); let one = known.get(key);
    if (!one) {
      let cell = free.pop();
      if (cell === undefined) { let oldest = null; for (const [name, { used }] of known) if (!oldest || used < known.get(oldest).used) oldest = name; cell = known.get(oldest).cell; known.delete(oldest); }
      known.set(key, one = draw(text, style, cell));
    }
    one.used = ++clock; return one;
  }
  // Half the length of a word, in heights of a capital, without drawing it.
  const lengths = new Map();
  function half(text, style) { const key = keyOf(text, style); let long = lengths.get(key); if (!long) { if (lengths.size > 4000) lengths.clear(); pen.font = font(200, style); const { actualBoundingBoxLeft:l, actualBoundingBoxRight:r } = pen.measureText(text); lengths.set(key, long = Math.max(l+r, 1)/pen.measureText('H').actualBoundingBoxAscent/2); } return long; }
  return { texture, get, half, has:(text, style) => known.has(keyOf(text, style)), free() { gl.deleteTexture(texture); } };
}

// ---- Lines and their parts -----------------------------------------------------------
// `words`: { text, begin, end, line, space } in seconds. `split` says for the words of a line how many go together (at most `most`).
const singing = (begin, end) => clamp((end-begin)*.85, .12, 1.2);
function linesOf(words) {
  const lines = [];
  for (const { text, begin, end, line, space } of words) {
    const word = wordOf(text), all = lines[line] ??= [], last = all.at(-1); if (!word) continue;
    // Writing without gaps comes in single signs: a few of them make a word.
    if (last && !space && ideographs.test(word) && ideographs.test(last.text) && last.text.length+word.length <= 4) { last.text += word; last.end = Math.max(last.end, end); continue; }
    all.push({ text:word, at:begin, end, word:all.length });
  }
  return lines;
}
// Where there are more words than screens, the shortest neighbours share one.
function tighten(cells, most) {
  cells = cells.map(cell => ({ ...cell }));
  while (cells.length > most) { let best = 0; for (let i = 1; i < cells.length-1; i++) if (cells[i].text.length+cells[i+1].text.length < cells[best].text.length+cells[best+1].text.length) best = i; const [a, b] = cells.splice(best, 2); cells.splice(best, 0, { ...a, text:a.text+' '+b.text, end:Math.max(a.end, b.end) }); }
  return cells;
}
function groupsOf(lines, most, split) {
  const all = []; let now = null;
  lines.forEach((cells, line) => {
    if (!cells.length) return;
    let from = 0;
    for (const many of split(cells)) {
      const some = cells.slice(from, from += many); if (!some.length) continue;
      const begin = some[0].at, end = Math.max(...some.map(cell => cell.end)), late = now ? Math.max(0, now.start+LEAST-(begin-LEAD)) : 0;
      // Too fast for the eye: it waits a moment for its turn, and if they pile up one is left out.
      if (late > .45) { now.end = Math.max(now.end, end); continue; }
      now = { line, begin, end, start:begin-LEAD+late, cells:tighten(some, most) }; all.push(now);
    }
  });
  all.forEach((group, i) => { const next = all[i+1]; group.until = next && next.start-group.end < BREAK ? next.start : group.end+HOLD; group.next = next?.start ?? Infinity; });
  return all;
}
// For the bands: the letters of some words, and a gap after each word.
const chain = cells => (cells ?? []).flatMap(({ text, at, end, word }, i) => { const letters = text.split(' ').flatMap((part, k) => [...(k ? [null] : []), ...lettersOf(part)]); return [...(i ? [null] : []), ...letters.map((letter, k) => letter && { text:letter, at:at+singing(at, end)*k/letters.length, word })]; });
// What a song is called, without what stands behind it in brackets.
const plainly = text => { const short = (text || '').replace(/\s*[([{].*$/, '').replace(/\s+[-–—]\s+.*$/, '').trim(); return (short || (text || '').trim()).toLocaleUpperCase(); };
function titleOf(title, artist) {
  const lines = linesOf([title, artist].flatMap((text, line) => plainly(text).split(/[\s/]+/).filter(Boolean).map((text, count) => ({ text, begin:line*100+count*9, end:line*100+count*9+1, line, space:true }))));
  return { key:title+'/'+artist, lines, chain:lines.filter(Boolean).flatMap((cells, i) => [...(i ? [null, null] : []), ...chain(cells).map(cell => cell && { ...cell, at:-1e4 })]) };
}

window.createSquareWords = (gl, kit, { boards, shots }) => {
const { bind, wake } = kit, COUNT = boards.length+1, sheet = createSheet(gl, kit, BIG), letters = createSheet(gl, kit, SMALL), numbers = gl.createTexture(), data = new Float32Array(COUNT*ROWS*4), metres = boards.map(([, , , , ...rest]) => rest.length < 6 ? [rest[0]*(rest[2]-rest[1]), rest[3]] : [Math.hypot(...rest.slice(0, 3)), Math.hypot(...rest.slice(3))]);
bind(0, numbers); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, COUNT, ROWS);
for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);

// ---- Which screen takes which word -------------------------------------------------------
// How a word fits on a screen, in one of the typefaces and lying or running down: `x` and `y` heights of a capital across and up the whole
// screen, `cap` how high its capitals look, and `good` how well it can be read.
function fit(screen, text, only) {
  const [n, , , part, tall, , , wide, high] = screen, [W, H] = metres[n-1], drum = boards[n-1].length < 9, h = tall*H, w = drum ? Math.min(part*W, 1.80*boards[n-1][4]) : part*W, up = high/h, across = drum ? up : wide/w; let best = null;      // around a drum a word only goes as far as one sees it well
  for (const style of only === undefined ? [0] : [only]) for (const turned of high > 1.35*w*across ? [0, 1] : [0]) {
    const long = turned ? .88*high : .86*w*across, room = turned ? .78*w*across : .76*high, unit = Math.min(long/(2*sheet.half(text, style)), room), cap = Math.min(room, unit*(style ? 1.45 : 1.32)), good = Math.sqrt(unit*cap)*(turned ? .24 : 1)*(style ? 1 : 1.08);
    if (best && good <= best.good) continue;
    // On a screen that is seen from the side a word is drawn broader, up to a point.
    let run = unit/(turned ? up : across), rise = cap/(turned ? across : up); run = Math.min(run, rise*2.2); rise = Math.min(rise, run*2.6);
    best = { good, cap, style, turned, x:W/(turned ? rise : run), y:H/(turned ? run : rise) };
  }
  return best;
}
const views = new Map();
// The screens of one view, in a window of this shape, from left to right.
function screensOf(name, { middle, high, top }, aspect) {
  const key = [name, middle, high.toFixed(3), top.toFixed(3), aspect.toFixed(3)].join(); let found = views.get(key);
  if (found) return found;
  if (views.size > 40) views.clear();
  const side = high*aspect/2, all = (shots[name].seen || []).map(screen => {
    // Of a screen that the edge of the window cuts off only the rest counts.
    let [n, cx, cy, part, tall_, x, y, wide, tall] = screen; const from = Math.max(x-wide/2, middle-side+.006), to = Math.min(x+wide/2, middle+side-.006), above = Math.min(y+tall/2, top-.006), below = Math.max(y-tall/2, top-high+.006);
    if (to-from > wide*.25 && above-below > tall*.25 && boards[n-1].length > 8) { cx += ((from+to)/2-x)/wide*part; part *= (to-from)/wide; cy += ((above+below)/2-y)/tall*tall_; tall_ *= (above-below)/tall; x = (from+to)/2; y = (above+below)/2; wide = to-from; tall = above-below; screen = [n, cx, cy, part, tall_, x, y, wide, tall]; }
    const inside = x-wide/2 > middle-side-.004 && x+wide/2 < middle+side+.004 && y+tall/2 < top+.01 && y-tall/2 > top-high-.004;
    // The title and the buttons lie over the middle of the lower edge.
    const hidden = Math.abs(x-middle) < .40*high && y-tall/2 < top-high+.15*high;
    return { screen, n, kind:boards[n-1][0], x, hidden, wide:Math.min(wide, tall*3)/high, good:inside && !hidden && fit(screen, 'LOVE').cap/high > .016 };
  }).sort((a, b) => a.x-b.x), good = all.filter(({ good }) => good);
  views.set(key, found = { all, good, high, tower:middle, most:0, sets:new Map() });
  while (found.most < Math.min(MOST, good.length) && choose(found, Array(found.most+1).fill('LOVE'))) found.most++;
  found.most ||= 1; found.sets.clear();
  return found;
}
// A screen for each of these words, from left to right and no two one above the other, so that all of them are as large as they can be
// together, and about as many stand on either side of the tower. `least`: how high the smallest one is.
function choose(view, texts) {
  const key = texts.join('\n'); if (view.sets.has(key)) return view.sets.get(key);
  const { good, high, tower } = view, n = good.length, many = texts.length, fits = texts.map(text => good.map(({ screen }) => fit(screen, text))), worth = fits.map(row => row.map(({ good:g }) => Math.log(g/high)+Math.min(0, g/high-CLEAR)*30)), left = good.filter(({ x }) => x < tower).length; let best = null;
  for (let less = 0; less < 3 && !best; less++) {
    const near = [.42, .28, .10][less], apart = (a, b) => good[b].x-good[a].x >= (good[a].wide+good[b].wide)*high*near;
    for (let share = 0; share <= many; share++) {
      // reach[k][i]: the best way to give the first k+1 words their screens if the last of them takes screen i.
      const reach = [], back = [];
      for (let k = 0; k < many; k++) {
        reach.push(new Float64Array(n).fill(-1e9)); back.push(new Int32Array(n).fill(-1));
        for (let i = k < share ? 0 : left; i < (k < share ? left : n); i++) { if (!k) { reach[0][i] = worth[0][i]; continue; } for (let j = 0; j < i; j++) { const v = reach[k-1][j]+worth[k][i]; if (reach[k-1][j] > -1e8 && v > reach[k][i] && apart(j, i)) { reach[k][i] = v; back[k][i] = j; } } }
      }
      let end = -1; for (let i = 0; i < n; i++) if (reach[many-1][i] > -1e8 && (end < 0 || reach[many-1][i] > reach[many-1][end])) end = i;
      if (end < 0) continue;
      const score = reach[many-1][end]-.05*(2*share-many)**2; if (best && score <= best.score) continue;
      const list = []; for (let k = many-1, i = end; k >= 0; i = back[k--][i]) list.unshift(i);
      best = { score, list:list.map((i, k) => ({ ...good[i], fit:fits[k][i] })), least:Math.min(...list.map((i, k) => fits[k][i].cap))/high };
    }
  }
  if (view.sets.size > 600) view.sets.clear();
  view.sets.set(key, best); return best;
}
// The words in the order in which they stand in the square.
const inOrder = cells => cells.length && rightToLeft.test(cells[0].text) ? [...cells].reverse() : cells;
// How many words of a line go together: all of them if they are large enough then, else two, three or more parts, as far as there is time.
const splitFor = view => cells => {
  const n = cells.length, time = cells.at(-1).at-cells[0].at, sizes = parts => Array.from({ length:parts }, (_, i) => Math.floor(n*(i+1)/parts)-Math.floor(n*i/parts)); let best = null;
  for (let parts = 1; parts <= Math.min(n, 5); parts++) {
    const list = sizes(parts); let from = 0, least = 1, quick = false;
    for (const many of list) { const some = cells.slice(from, from += many), next = cells[from]; if (next && next.at-some[0].at < PART) quick = true; least = Math.min(least, choose(view, inOrder(tighten(some, view.most)).map(({ text }) => text))?.least ?? 0); }
    if (parts > 1 && quick) continue;
    if (!best || least > best.least*1.12) best = { list, least };
    if (least >= CLEAR) break;
  }
  return best.list;
};

// ---- What is shown ----------------------------------------------------------------
// `now`: what the screens show: its letters, and the moment it counts from. Every board remembers the letter it had, which turns away first.
const mine = Array.from({ length:COUNT }, () => null); let now = null, base = 0, said = 0, dirty = true, songs = { key:null, view:null, groups:[], lines:[] }, wish = [];
const row = (n, k, ...v) => data.set(v, (k*COUNT+n)*4);
function spell(next, moment, view, still) {
  const change = next !== now; now = next; base = next?.start ?? moment; dirty = true;
  const cells = inOrder(next?.cells ?? []), many = cells.length, chosen = many ? choose(view, cells.map(({ text }) => text))?.list ?? [] : [], there = new Set();
  view.all.forEach(({ screen, n, x, hidden }) => {
    there.add(n);
    // The word of the nearest screen that was chosen.
    let zone = -1; for (let i = 0; i < chosen.length; i++) if (zone < 0 || Math.abs(chosen[i].x-x) < Math.abs(chosen[zone].x-x)) zone = i;
    const cell = zone < 0 || hidden ? null : cells[zone], before = mine[n], old = before && change ? before : null, [, cx, cy] = screen, own = (n*.61803)%1;
    if (cell) {
      const main = chosen[zone].n === n, { style } = chosen[zone].fit, glyph = sheet.get(cell.text, style), { x:sx, y:sy, turned } = main ? chosen[zone].fit : fit(screen, cell.text, style), wave = still ? 0 : cells.indexOf(cell)*Math.min(.05, .28/many)+own*.03, ink = cell.word%4+(main ? 0 : 8)+(turned ? 16 : 0);
      row(n, 0, cx, cy, sx*glyph.scale, sy*glyph.scale); row(n, 1, glyph.u, glyph.v, wave, cell.at-base); row(n, 3, ink, old?.ink ?? 0, glyph.half, singing(cell.at, cell.end)); mine[n] = { u:glyph.u, v:glyph.v, x:sx*glyph.scale, y:sy*glyph.scale, ink };
    } else { row(n, 0, cx, cy, 0, 0); row(n, 1, -1, -1, own*.10, 0); row(n, 3, 0, old?.ink ?? 0, 0, 1); mine[n] = null; }
    row(n, 2, ...(old ? [old.u, old.v, old.x, old.y] : [-1, -1, 0, 0]));
  });
  mine.forEach((one, n) => { if (one && !there.has(n)) mine[n] = null; });
}
// The bands: the whole line where it has room, else the words that are shown; as often as it fits, in the middle.
function bands(line, view) {
  const word = chain(now?.cells), put = (list, k, from) => { for (let i = 0; i < LINE; i++) { const cell = list[i]; if (!cell || !cell.text) { row(from+i, k, -1, -1, 0, 0); continue; } const glyph = letters.get(cell.text, 1); row(from+i, k, glyph.u, glyph.v, cell.at-base, cell.word%4); } };
  put(line, 4, 0); put(word, 5, 0); dirty = true;
  for (const { n, kind } of view.all) {
    if (kind !== RUNNING) continue;
    const [W, H] = metres[n-1], many = Math.max(1, Math.round(W/(H*.60))), use = line.length && many >= line.length+2 ? 4 : word.length && many >= word.length+2 ? 5 : 0, long = use === 4 ? line.length : word.length;
    if (!use) continue;      // too short even for them: it takes one word, like a screen
    const times = Math.max(1, Math.floor((many+3)/(long+3))), period = long+3, first = Math.round((many-(times*period-3))/2);
    row(n, 0, many, first, -use, long); row(n, 1, times, period, 0, 0);
  }
}
// The words of a song are drawn before they are needed, one with each picture: always those of the next few groups.
function prepare(groups, from, view) { wish = groups.slice(from, from+7).flatMap(({ cells }) => { const some = inOrder(cells), set = choose(view, some.map(({ text }) => text)); return set ? some.map(({ text }, i) => [text, set.list[i].fit.style]) : []; }).filter(([text, style]) => !sheet.has(text, style)); }

// After a jump, or with a new song, words are needed that nobody has drawn yet. What was there stays for some pictures more while a few
// milliseconds of each go into them, so that none of these pictures comes late.
const DRAWING = 4;
function waits(next, line, view) {
  const some = inOrder(next?.cells ?? []), set = some.length ? choose(view, some.map(({ text }) => text)) : null, from = performance.now();
  const missing = [...(set ? some.map(({ text }, i) => [sheet, text, set.list[i].fit.style]) : []), ...[...line, ...chain(next?.cells)].slice(0, LINE*2).filter(cell => cell?.text).map(({ text }) => [letters, text, 1])];
  for (const [where, text, style] of missing) { if (where.has(text, style)) continue; if (performance.now()-from > DRAWING) return true; where.get(text, style); }
  return false;
}

let turned = { key:'', since:0, pieces:[] }, names = { key:null };
// `song`: { key, words } or null; `moment`: where the song is, in seconds; `title` and `artist`: what is spelled when nobody sings;
// `frame`: which part of which view the window shows.
function step({ moment, time, song, title, artist, still, name, frame, aspect }) {
  const view = screensOf(name, frame, aspect), songKey = song ? song.key : null; let next = null, line = [];
  if (songs.key !== songKey || songs.view !== view) { const lines = song ? linesOf(song.words) : []; songs = { key:songKey, view, groups:groupsOf(lines, view.most, splitFor(view)), lines:lines.map(chain), ahead:-2 }; }
  const { groups, lines } = songs; let low = 0, high = groups.length-1, found = -1;
  while (low <= high) { const middle = low+high>>1; if (groups[middle].start <= moment) { found = middle; low = middle+1; } else high = middle-1; }
  if (songs.ahead !== found) { songs.ahead = found; prepare(groups, Math.max(found, 0), view); }
  const group = groups[found], coming = found < 0 ? groups[0]?.start ?? Infinity : group.next; let clock = moment;
  if (group && moment < group.until) { next = group; line = lines[group.line] ?? []; turned.shown = null; }
  else if (title) {
    // Nobody sings: the name of the song, piece by piece, by the clock on the wall.
    if (names.key !== title+'/'+artist) names = titleOf(title, artist);
    if (turned.key !== names.key || turned.view !== view) { const pieces = groupsOf(names.lines, view.most, splitFor(view)); turned = { key:names.key, view, since:time, pieces, long:pieces.map(({ cells }) => 3+cells.length*.45), shown:null }; }
    if (!turned.shown) turned.since = time;
    if (turned.pieces.length) {
      const { pieces, long } = turned; let at = (time-turned.since)%long.reduce((a, b) => a+b, 0), i = 0; while (at > long[i]) at -= long[i++];
      // A new piece does not begin right before somebody sings again.
      if (turned.shown?.i !== i && (!turned.shown || coming-moment > 1)) turned.shown = { i, now:{ cells:pieces[i].cells.map((cell, k) => ({ ...cell, at:time+.40+k*.22, end:time+.70+k*.22 })), start:time } };
      next = turned.shown.now; clock = time; line = names.chain;
    }
  }
  if ((view !== spell.view || next !== now) && waits(next, line, view)) wake();
  else if (view !== spell.view) { mine.fill(null); spell.view = view; spell(next, next ? 0 : clock, view, still); bands(line, view); }
  else if (next !== now) { spell(next, clock, view, still); bands(line, view); }
  said = clock-base;
  if (wish.length) { const [text, style] = wish.shift(); if (!sheet.has(text, style)) sheet.get(text, style); }
  if (dirty) { dirty = false; bind(0, numbers); for (const [key, value] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false]]) gl.pixelStorei(key, value); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COUNT, ROWS, gl.RGBA, gl.FLOAT, data); }
  if (said < Math.max(0, ...(now?.cells ?? []).map(({ at }) => at-base))+1.2) wake();
}
return { step, texture:sheet.texture, small:letters.texture, numbers, TURN, get said() { return Math.min(said, 1e4); }, get now() { return now; }, screensOf, choose, get groups() { return songs.groups; }, free() { sheet.free(); letters.free(); gl.deleteTexture(numbers); } };
};

// ---- How a screen is drawn -----------------------------------------------------------
// `spelled` gives the colour of one place of a screen; `ground` is what the screen shows behind the letter.
window.createSquareWords.CODE = `
uniform sampler2D uGlyphs, uLetters, uSpell; uniform vec4 uSaid;      // said: seconds since these words came, how long one turns, how far they sway, 1 if nothing moves
vec2 gLean=vec2(0.);                                        // how the look goes on behind the glass: metres to the side and up for one metre into it
const vec2 WORDHALF=vec2(${(BIG.W/BIG.CAP/2-.03).toFixed(4)},${(BIG.H/BIG.CAP/2-.03).toFixed(4)}), WORDCAP=vec2(${(BIG.CAP/BIG.WIDE).toFixed(8)},${(BIG.CAP/BIG.HIGH).toFixed(8)}), SIGNHALF=vec2(${(SMALL.W/SMALL.CAP/2-.03).toFixed(4)},${(SMALL.H/SMALL.CAP/2-.03).toFixed(4)}), SIGNCAP=vec2(${(SMALL.CAP/SMALL.WIDE).toFixed(8)},${(SMALL.CAP/SMALL.HIGH).toFixed(8)});
// How far a place is from the outline of a word, in heights of a capital; less than nothing inside of it.
float rim(vec2 at, vec2 p) { vec2 q=clamp(p,-WORDHALF,WORDHALF); return textureLod(uGlyphs,at+vec2(q.x,-q.y)*WORDCAP,0.).r+length(p-q); }
float sign_(vec2 at, vec2 p) { vec2 q=clamp(p,-SIGNHALF,SIGNHALF); return textureLod(uLetters,at+vec2(q.x,-q.y)*SIGNCAP,0.).r+length(p-q); }
vec3 spelled(int id, vec2 k, vec2 kx, vec2 ky, vec2 size, vec3 ground, float own) {
  vec4 a=texelFetch(uSpell,ivec2(id,0),0), b=texelFetch(uSpell,ivec2(id,1),0), o=texelFetch(uSpell,ivec2(id,2),0), h=texelFetch(uSpell,ivec2(id,3),0);
  // First the letter that was there turns away, then the new one turns towards the viewer.
  // In between the screen is empty: the last word has left, and this one is not sung yet.
  float gone=(uSaid.x-b.z)/uSaid.y, comes=max(b.z+(o.z>0.?.40*uSaid.y:0.),b.w-${SOON}), t=.40+(uSaid.x-comes)/uSaid.y; bool old=t<.40; if (old) t=gone;
  bool empty=old&&(gone>=.40||o.z<=0.); vec2 S=old?o.zw:a.zw, at=old?o.xy:b.xy, F=(S.x>0.?S:size/size.y)/size, m=(k-a.xy)*size, look=clamp(gLean,-1.2,1.2); bool any=S.x>0.&&!empty; float which=old?h.y:h.x, main_=mod(which,16.)>7.5?.34:1.; vec3 ink=uInk[int(mod(which,4.))].rgb, c=ground; ink=mix(mix(vec3(dot(ink,vec3(.25,.60,.15))),ink,.80),vec3(1.,.97,.92),.12);      // a lamp behind milky plastic, no pure colour
  float px=.5*(length(vec2(kx.x,ky.x))*size.x*F.x+length(vec2(kx.y,ky.y))*size.y*F.y);
  const float deep=0.;                                      // a word is a part of the film the screen shows: flat, as everything on a screen is
  // The room behind the glass: a back wall, and four walls that lead to it. Lengths are metres here.
  float R=.60*min(size.x,size.y), z=0.; vec2 q=m;
  if (deep>0.) {
    vec2 lo=-a.xy*size, hi=(1.-a.xy)*size, w=vec2(abs(look.x)<1e-3?1e4:((look.x>0.?hi.x:lo.x)-m.x)/look.x,abs(look.y)<1e-3?1e4:((look.y>0.?hi.y:lo.y)-m.y)/look.y); z=min(R,min(w.x,w.y)); q=m+look*z; bool back=z>R*.9999;
    vec2 e=min(hi-q,q-lo); float corner=(back?min(e.x,e.y):min(R-z,w.x<w.y?e.y:e.x))/R; c*=mix(1.,(back?1.:w.x<w.y?.70:look.y>0.?.55:.90)*mix(1.22,.86,z/R)*(1.-.34*exp(-max(corner,0.)*7.)),deep);
  }
  if (!any) return c;
  // On a high and narrow screen the word runs from top to bottom.
  vec2 sunny=vec2(-.40,.92); if (which>15.5) { m=vec2(-m.y,m.x); q=vec2(-q.y,q.x); look=vec2(-look.y,look.x); F=F.yx; sunny=vec2(-.92,-.40); }
  float way=old?clamp(t/.40,0.,1.):clamp((t-.40)/.60,0.,1.), back=way-1., turn=old?1.52*way*way:-1.52*(1.-(1.+2.2*back*back*back+1.2*back*back)), there=main_;
  if (uSaid.w>.5) { there*=old?1.-way:way; turn=0.; } else turn+=uSaid.z*sin(uSwing*1.5708+own*1.6)/max(1.,h.z*1.3);
  // The letter: a slab right behind the glass, turned around its upright axis. The look enters it through its front and goes on until it meets the outline. Lengths
  // are heights of a capital now, and "slim" says how much narrower than it is drawn a letter is on a screen that is seen from the side.
  float slim=F.x/F.y, thick=.002+.115*deep, ct=cos(turn), st=sin(turn); vec2 P=m*F.y; look*=deep; vec3 s=vec3(ct*P.x-st*thick,P.y,-st*P.x-ct*thick), d=vec3(ct*look.x+st,look.y,ct-st*look.x);
  float to=d.z<0.?-1.:1., over=to/max(abs(d.z),.03), t0=(-thick*to-s.z)*over, t1=(thick*to-s.z)*over; vec2 fine=vec2(slim,1.), f0=s.xy+d.xy*t0;
  float f=rim(at,f0*fine), pq=px*clamp(.75/max(abs(d.z),.12),1.,6.), run=max(length(d.xy),1e-3), g=t0, n=f, least=f;
  for (int i=0;i<13;i++) { if (n<0.||g>=t1) break; g=min(t1,g+(n+pq*.7)/run); n=rim(at,(s.xy+d.xy*g)*fine); least=min(least,n); }
  // From left to right it fills with light while it is sung.
  float edge=mix(-h.z-.10,h.z+.10,clamp((uSaid.x-b.w)/h.w,0.,1.)), lit=old?1.:1.-smoothstep(edge-.08,edge+.08,f0.x*slim), front=clamp(.5-f/pq,0.,1.), side=clamp(.5-least/pq,0.,1.), small=smoothstep(.030,.090,px);
  // Its light falls on the walls.
  float near=max(rim(at,q*F),0.); c*=1.-.62*there*exp(-near*1.5); c*=1.-.62*there*deep*smoothstep(.30,-.06,rim(at,q*F+vec2(-.07,.10))); c+=ink*(.12*exp(-near*9.)+.03*exp(-near*2.))*mix(.30,1.,lit)*there;
  // A built letter: a flat front of milky plastic, lit from behind by rows of lamps, a narrow bevel round it and sides of painted sheet metal.
  vec3 face=ink*(.94+.06*smoothstep(-.6,.6,f0.y)), dye=ink*mix(vec3(1.),ink/max(max(ink.r,max(ink.g,ink.b)),.01),.8), flank=dye*.4;
  if (deep>0.) {
    vec2 u=f0*fine, slope=vec2(rim(at,u+vec2(.012,0.))-rim(at,u-vec2(.012,0.)),rim(at,u+vec2(0.,.012))-rim(at,u-vec2(0.,.012))); slope/=max(length(slope),1e-4); float up=dot(slope,sunny), steep=smoothstep(-.034,-.022,f), cut_=steep*deep;
    face+=(1.-face)*.045*deep*exp(-pow((f0.x*.9-f0.y*.35+1.5-3.*fract(uSaid.x*.22+own*.2))*5.,2.)); face=mix(face,up>0.?mix(ink*.80,vec3(1.),.30*up):ink*(.62+.30*up),cut_*.85);
    vec2 v=(s.xy+d.xy*g)*fine; slope=vec2(rim(at,v+vec2(.012,0.))-rim(at,v-vec2(.012,0.)),rim(at,v+vec2(0.,.012))-rim(at,v-vec2(0.,.012))); slope/=max(length(slope),1e-4); float into=clamp((g-t0)/max(t1-t0,1e-3),0.,1.); flank=mix(dye,vec3(dot(dye,vec3(.25,.60,.15))),.25)*(.27+.17*dot(slope,sunny))*mix(1.05,.38,into)*(.90+.20*soft(vec2(v.x*40.,into*3.)));
  }
  // Before it is sung it is only an outline of light, front and back, and one sees through it.
  float line=clamp(.5-(abs(f+.026)-max(.020,pq*.6))/pq,0.,1.)*(1.-small), hind=clamp(.5-(abs(rim(at,(s.xy+d.xy*t1)*fine)+.022)-.010)/pq,0.,1.)*deep;
  vec3 wire=mix(mix(mix(c,ink*.60,hind*.60),ink*.60,front*mix(.20,.50,small)),min(ink*1.25,1.),line), solid=mix(mix(c,flank,side),face,front); return mix(c,mix(wire,solid,lit),there);
}
// A band: a chain of screens as high as itself, and one letter in each.
vec3 banded(int id, vec2 k, vec2 kx, vec2 ky, vec2 size, vec3 ground, vec4 a) {
  vec4 b=texelFetch(uSpell,ivec2(id,1),0); float x=k.x*a.x, cell=floor(x), at=cell-a.y, turn=floor(at/b.y), i=at-turn*b.y; vec2 p=vec2((x-cell-.5)*size.x/a.x,(k.y-.5)*size.y)/(size.y*.62); float seam=smoothstep(.46,.5,abs(x-cell-.5)), px=.5*(length(vec2(kx.x,ky.x))*size.x+length(vec2(kx.y,ky.y))*size.y)/(size.y*.62);
  vec3 c=ground*(1.-.45*seam*smoothstep(.5,.1,px)); if (turn<0.||turn>=b.x||i<0.||i>=a.w) return c;
  vec4 g=texelFetch(uSpell,ivec2(int(i),int(-a.z)),0); if (g.x<0.) return c; float come=clamp((uSaid.x-g.z+${SOON})/.20,0.,1.), f=sign_(g.xy,vec2(p.x,p.y/max(sin(come*1.5708),.05))), lit=clamp((uSaid.x-g.z)/.12,0.,1.); return mix(c,uInk[int(g.w)].rgb*mix(.50,1.,lit),clamp(.62-f/max(px,.02),0.,1.));
}`;
})();
