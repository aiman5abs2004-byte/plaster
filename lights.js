'use strict';
// The light desk of the stages. beat.js says where the music stands, mainstage.js says where the lamps hang and draws
// what they do. In between somebody has to run the show, and that happens here the way it is done at a real one:
//
//  - Every lamp is a head that turns. It has a speed it cannot exceed, so a move starts on the beat and takes its time.
//  - The show follows the song, not every single blow. A look stays for four or eight bars, and moves and colours
//    change on beats and bars within it. A quiet part has few, slow, dim lamps. A build-up draws them together, faster
//    and faster. Right before the drop it is dark, and on it everything opens at once, with jets of cold smoke,
//    lasers and confetti.
//  - Behind the stage there are fireworks. They burst on the beat: many in a drop, some in a strong part, now and then a
//    slow golden one in a quiet part, and only rising comets in a build-up.
//  - What covers much of the picture never gets brighter more than three times a second. Whatever is quicker than that
//    is thin or small, or goes round, so that as many lamps go out as come on.
(() => {
const TAU = Math.PI*2, clamp = (x, a=0, b=1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a+(b-a)*t, fract = x => x-Math.floor(x), ease = t => t*t*(3-2*t);
const dice = (a, b) => { let t = Math.imul(a+1, 374761393)^Math.imul(b+7, 668265263); t = Math.imul(t^t>>>13, 1274126177); return ((t^t>>>16)>>>0)/4294967296; };
const flip = x => ((Math.floor(x)%2)+2)%2;

// ---- Looks -----------------------------------------------------------------------
// Each says for a lamp how far it leans outwards from upright, how far it tilts towards the people (both in radians) and
// how bright it is. `l.w` is 0 in the middle of the stage and 1 at its ends, `l.r` its place in its own row, `l.o` every
// other one, `l.d` how far it is from the middle of the screens. `c.b` are the beats since the look began, `c.f` how fast it goes.
const at = { out:0, front:0, dim:1, wide:1 };
const set = (out, front, dim=1, wide=1) => { at.out = out; at.front = front; at.dim = dim; at.wide = wide; };
const hit = (c, least=.45) => least+(1-least)*Math.exp(-3.4*c.p);                                  // on the beat, and away again
const run = (l, c, times=2) => { const x = fract(c.b*c.f/2*times/2-l.d*1.15); return .10+.90*Math.exp(-3.6*x)*clamp(x*30); };      // from the middle to the ends
const LOOKS = {
  // Fans that open and close.
  fans(l, c) { const open = !flip(c.b*c.f/2); if (open) set(.10+1.02*l.w+.30*(l.r-.5), .08, hit(c), .75); else set(-.34+.22*l.w+.22*(l.r-.5), .34, hit(c), .75); },
  // Every other one up, the rest down on the people, and the other way round.
  kicks(l, c) { if (flip(c.b*c.f/2+l.o)) set(.12+.52*l.w, 0, hit(c, .55), .6); else set(1.75+.30*l.w, .85, hit(c, .30), .9); },
  // Circles, the left side one way, the right side the other, each lamp a twelfth after its neighbour.
  circles(l, c) { const a = TAU*(c.b*c.f/8+l.i/12); set(.52+.62*Math.cos(a), .30+.55*Math.sin(a), .80+.20*Math.sin(a), .6); },
  // A wave from the middle to the ends.
  wave(l, c) { const a = TAU*(c.b*c.f/4-l.w*.95-l.r*.14); set(.42+.66*Math.sin(a), .14+.22*Math.cos(a), .22+.78*ease(.5+.5*Math.sin(a+.6)), .7); },
  // From the people up into the sky, and back in the dark.
  fly(l, c) { const t = fract(c.b*c.f/4-l.w*.06), e = ease(clamp(t/.60)); set(mix(1.95, .08+.78*l.w, e), mix(.95, 0, e), t < .68 ? 1 : 0, mix(1, .6, e)); },
  // Neighbours cross.
  cross(l, c) { const a = Math.sin(TAU*c.b*c.f/8); set((l.o ? .82 : -.82)*a+.10*l.w, .10+.10*Math.abs(a), hit(c, .6), .5); },
  // Upright pillars, and the light runs along them.
  pillars(l, c) { set(.02+.05*l.w, 0, run(l, c), .55); },
  // All side by side, across the whole sky.
  sweep(l, c) { const a = Math.sin(TAU*(c.b*c.f/8)+l.r*.5); set(l.side*.98*a, .22+.18*Math.cos(TAU*c.b*c.f/8), hit(c, .65), .65); },
  // Somewhere else on every beat.
  strike(l, c) { const k = Math.floor(c.b*c.f/2+dice(l.n, 5)*.25); set(-.55+1.75*dice(l.n, k), .75*dice(l.n+99, k), hit(c, .5), .5); },
  // Over the heads.
  people(l, c) { const a = TAU*(c.b*c.f/8+l.w*.7+l.r*.2); set(1.85+.42*Math.sin(a), .85+.22*Math.cos(a), hit(c, .6), 1); },
  // Quiet parts: slow, wide and few.
  drift(l, c) { const a = TAU*(c.b/16+l.w*.45); set(.24+.55*l.w+.24*Math.sin(a), .10+.22*Math.sin(a+1.4), .10+.90*ease(clamp(1.6*Math.cos(TAU*(l.n/3+c.b/24))+.2)), 1.25); },
  church(l, c) { set(.03+.16*l.w, .02, .30+.45*(.5+.5*Math.sin(TAU*(c.b/8-l.d))), .8); },
  // A build-up: from wide open to upright and close, trembling, the light changing hands ever faster.
  gather(l, c) { const g = c.build, tremble = .055*g*Math.sin(TAU*(c.b*2+dice(l.n, 3))), fast = g < .35 ? 1 : g < .7 ? 2 : 4; set(mix(.42+.90*l.w, -.03-.10*(1-l.w), ease(g))+tremble, mix(.55, .02, g), flip(c.b*fast+l.o) ? 1 : mix(.55, .22, g), mix(1.1, .45, g)); },
  // Nothing plays.
  rest(l, c) { set(.18+.48*l.w+.05*Math.sin(c.time*.21+l.n), .06, .75+.25*Math.sin(c.time*.4+l.n*1.7), 1.2); },
};
// What the four kinds of lamps do together, and in which colours of the cover.
const SCENES = {
  strong:[
    { wall:'fans',    wing:'kicks',   sharp:'fans',    edge:'pillars', colour:'halves', laser:'fan' },
    { wall:'circles', wing:'circles', sharp:'sweep',   edge:'circles', colour:'odd',    laser:'' },
    { wall:'kicks',   wing:'people',  sharp:'cross',   edge:'fans',    colour:'swap',   laser:'roof' },
    { wall:'wave',    wing:'wave',    sharp:'strike',  edge:'wave',    colour:'run',    laser:'' },
    { wall:'fly',     wing:'fly',     sharp:'fans',    edge:'cross',   colour:'bars',   laser:'fan' },
    { wall:'strike',  wing:'strike',  sharp:'circles', edge:'kicks',   colour:'odd',    laser:'roof' },
    { wall:'sweep',   wing:'people',  sharp:'wave',    edge:'sweep',   colour:'kinds',  laser:'' },
    { wall:'pillars', wing:'cross',   sharp:'kicks',   edge:'pillars', colour:'run',    laser:'fan' },
  ],
  calm:[
    { wall:'drift',  wing:'drift',  sharp:'church', edge:'church', colour:'one', laser:'' },
    { wall:'church', wing:'drift',  sharp:'drift',  edge:'drift',  colour:'two', laser:'' },
  ],
  build:[{ wall:'gather', wing:'gather', sharp:'gather', edge:'gather', colour:'one', laser:'' }],
  rest:[{ wall:'rest', wing:'rest', sharp:'rest', edge:'rest', colour:'kinds', laser:'' }],
};
const KIND = { sharp:0, wall:1, wing:2, edge:3 };
// Which of the cover's four colours a lamp has. The first is its strongest.
const COLOURS = {
  kinds:l => KIND[l.kind],
  one:(l, c) => c.turn%2,
  two:l => l.o,
  halves:(l, c) => (l.d > .5 ? 1 : 0)+(c.bar%4 > 1 ? 2 : 0),
  odd:(l, c) => (l.o+Math.floor(c.b/4))%2+(c.bar%8 > 3 ? 1 : 0),
  swap:(l, c) => (l.o+Math.floor(c.b))%2,
  run:(l, c) => ((Math.floor(c.b/2-l.d*1.4)%3)+3)%3,
  bars:(l, c) => c.bar%4,
};

// ---- Fireworks -------------------------------------------------------------------
// Which shells burst on which beat of eight bars: how each one opens, how many at once (two stand left and right), and how
// large they are against the largest that fits. mainstage.js finds them their places in the sky.
const SHOTS = {
  drop:[[0, 'bloom', 2, 1], [2, 'peony', 1, .8], [4, 'peony', 2, .85], [8, 'ring', 1, .9], [10, 'peony', 1, .75], [12, 'palm', 2, .9], [16, 'willow', 2, 1], [20, 'ring', 1, .85], [22, 'peony', 1, .8], [24, 'bloom', 2, .9], [28, 'palm', 1, .9], [30, 'peony', 1, .75]],
  strong:[[0, 'bloom', 2, .95], [8, 'peony', 1, .85], [16, 'ring', 2, .85], [24, 'palm', 1, .9]],
  calm:[[0, 'willow', 1, .85]],
};
// How long each of them burns, in seconds.
const BURNS = { bloom:2.7, peony:2.1, ring:2.2, palm:2.6, willow:4.4, comet:.5 };

window.createLights = (lamps, { lasers=[], jets=[] }={}) => {
// ---- The lamps, and where each of them stands among the others -----------------------
const HEADS = lamps.map(({ at:[x, y, z], kind }, n) => ({ x, y, z, kind, n, side:x < 0 ? -1 : 1, lean:0, front:0, dim:0, wide:1, colour:[0, 0, 0] }));
for (const kind of Object.keys(KIND)) {
  const mine = HEADS.filter(l => l.kind === kind), most = Math.max(...mine.map(l => Math.abs(l.x)), 1);
  for (const side of [-1, 1]) mine.filter(l => l.side === side).sort((a, b) => Math.abs(a.x)-Math.abs(b.x) || b.y-a.y).forEach((l, i) => Object.assign(l, { i, o:i%2, w:Math.abs(l.x)/most }));
  // Its row: those that hang close to it.
  for (const l of mine) { const row = mine.filter(m => Math.hypot(m.x-l.x, m.y-l.y) < 11 && (Math.abs(m.x-l.x) < 1.6 || Math.abs(m.y-l.y) < 1.2)).sort((a, b) => a.y-b.y || a.x*a.side-b.x*b.side); l.r = row.length > 1 ? row.indexOf(l)/(row.length-1) : .5; }
}
const furthest = Math.max(...HEADS.map(l => Math.hypot(l.x, l.y-22)));
for (const l of HEADS) l.d = Math.hypot(l.x, l.y-22)/furthest;

const RAYS = lasers.flatMap(([x, y, z], k) => Array.from({ length:12 }, (_, i) => ({ x, y, z, k, side:x < 0 ? -1 : 1, i, u:i/11*2-1, across:0, up:0, dim:0, colour:[0, 0, 0] })));
const JETS = jets.map(([x, y, z], k) => ({ x, y, z, k, since:99, power:0 }));
const SHELLS = Array.from({ length:10 }, () => ({ since:99, lead:0, kind:'', side:0, size:0, dye:0, seed:0, power:0, fresh:false, twin:null }));
const desk = { heads:HEADS, rays:RAYS, jets:JETS, shells:SHELLS, power:.34, white:0, jump:.5, sway:0, wave:0, swing:0, punch:0, confetti:{ since:99, power:0, seed:0 }, hush:0, name:'' };
const sky = { beat:-1, start:0, list:'', count:0 };
const look = { list:'rest', scene:SCENES.rest[0], at:0, turn:0, deck:[], dropped:-1e9, jetAt:-1e9 };

// A new look: one that was not there a while, so all come round before one comes again.
function next(list, beat) {
  const all = SCENES[list];
  if (look.list !== list || !look.deck.length) look.deck = all.map((_, i) => i).sort((a, b) => dice(a, look.turn)-dice(b, look.turn));
  let pick = look.deck.shift();
  if (all[pick] === look.scene && look.deck.length) { look.deck.push(pick); pick = look.deck.shift(); }
  Object.assign(look, { list, scene:all[pick], at:beat, turn:look.turn+1 });
}

function step(now, dt, { beat:told, playing, still, colours }) {
  // Whoever asked for less movement sees one picture of light that stays as it is.
  const time = still ? 0 : now/1000, section = playing && !still ? told.section : 'rest', hush = still ? 0 : told.hush;
  // Drum and bass and the like are counted half as fast, as the people jump to it.
  const slow = told.rate > 2.62 ? 2 : 1, beat = told.beat/slow+.02, one = told.one/slow, rate = told.rate/slow, energy = told.energy;
  const list = section === 'rest' ? 'rest' : section === 'build' ? 'build' : section === 'calm' ? 'calm' : energy < .34 ? 'calm' : 'strong', drop = section === 'drop' && beat-told.dropBeat/slow < 72 ? told.drop : 0;
  // Looks change with a new part of the song at once, otherwise on the first beat of a bar.
  const first = Math.floor(beat), onOne = (((first-Math.round(one))%4)+4)%4 === 0, length = list === 'strong' ? drop ? 16 : 32 : 32;
  if (list !== look.list || (told.dropBeat > look.dropped && section === 'drop')) next(list, first);
  else if (beat-look.at >= length-.01 && onOne) next(list, first);
  if (beat < look.at-2) look.at = first;
  const dropped = told.dropBeat > look.dropped && section === 'drop';
  if (dropped) {
    look.dropped = told.dropBeat;
    fire(1);
    if (told.drop > .45) Object.assign(desk.confetti, { since:0, power:told.drop, seed:desk.confetti.seed+1 });
  }
  // In a drop the smoke comes again every eight bars.
  if (drop > .5 && onOne && beat-look.dropped/slow > 30 && first !== look.jetAt && Math.round(beat-look.dropped/slow)%32 < 1) { look.jetAt = first; fire(.8); }
  // In a drop, and where the song is as strong all along, the heads go twice as fast.
  const b = Math.max(0, beat-look.at), c = { b, p:fract(beat), f:list === 'strong' && (drop || energy > .82) ? 2 : 1, build:told.build, bar:Math.floor(b/4), turn:look.turn, time };
  const burst = drop ? Math.exp(-Math.max(0, beat-look.dropped/slow)*.9)*drop : 0;

  // ---- How bright it is altogether, and what the rest of the stage does ----
  const glide = (name, to, up, down=up) => { desk[name] = still ? to : desk[name]+(to-desk[name])*(1-Math.exp(-dt/(to > desk[name] ? up : down))); };
  desk.hush = hush;
  glide('power', list === 'rest' ? still && playing ? .66 : .34 : (list === 'calm' ? .42+.25*energy : list === 'build' ? .50+.40*told.build : drop ? 1.10 : .70+.32*energy), .06, list === 'rest' ? .6 : .30);
  glide('white', clamp(burst*1.1), .02, .25);
  // How high the people jump, and how far they sway instead.
  glide('jump', list === 'rest' ? .6 : list === 'calm' ? .16 : list === 'build' ? .30+.45*told.build : drop ? 1.22 : .55+.45*energy, .12, .35);
  glide('sway', list === 'calm' ? 1 : 0, .6, .4);
  desk.jump *= 1-.75*hush*(1-Math.exp(-dt/.05));
  // The lamps on the walls of the stage: a wave of light that starts in the middle with every beat.
  glide('wave', still || list === 'rest' ? 0 : list === 'calm' ? .16 : list === 'build' ? .35 : drop ? .75 : .30+.32*energy, .15, .5);
  desk.swing = still ? 0 : beat;
  desk.punch = still ? 0 : (list === 'rest' ? 0 : told.kick)*(drop ? 1 : .35+.5*energy);
  desk.name = look.scene.wall;

  // ---- The heads ----
  const quick = still ? 1 : 1-Math.exp(-dt/(list === 'calm' || list === 'rest' ? .28 : .045)), most = (list === 'calm' || list === 'rest' ? 1.1 : 5.4)*dt, lit = still ? 1 : 1-Math.exp(-dt/.018), out_ = still ? 1 : 1-Math.exp(-dt/.055), dye = still ? 1 : 1-Math.exp(-dt/.040), black = 1-hush;
  const colourOf = (colour, index, white, power) => { for (let k = 0; k < 3; k++) { const to = mix(colours[index*3+k], 1, white)*power; colour[k] += (to-colour[k])*dye; } };
  for (const l of HEADS) {
    LOOKS[look.scene[l.kind]](l, c);
    // On the drop itself all of them open together.
    if (burst > .30 && b < 1.5) set(.10+1.05*l.w+.30*(l.r-.5), .05, 1, .7);
    const lean = l.side*at.out-l.lean, front = at.front-l.front;
    if (still) { l.lean += lean; l.front += front; } else { l.lean += clamp(lean*quick, -most, most); l.front += clamp(front*quick, -most, most); }
    const dim = at.dim*black;
    l.dim += (dim-l.dim)*(dim > l.dim ? lit : out_);
    l.wide += (at.wide-l.wide)*(still ? 1 : 1-Math.exp(-dt/.12));
    colourOf(l.colour, COLOURS[look.scene.colour](l, c)%4, Math.min(.85, (l.kind === 'sharp' ? .26 : .08)+desk.white*.6), 1);
  }

  // ---- Lasers ----
  // Thin lines from beside the desk, over the heads of the people: a fan that rises and falls, or a roof that turns.
  const beams = look.scene.laser && list === 'strong' && (drop || energy > .72) ? look.scene.laser : '';
  for (const l of RAYS) {
    const a = TAU*(c.b*c.f/16), across = beams === 'roof' ? l.u*.95+.22*l.side*Math.sin(a) : l.u*(.35+.62*(.5-.5*Math.cos(a*2)))+.30*l.side*Math.sin(a), up = beams === 'roof' ? .10+.05*Math.sin(a*2+l.u*3) : .10+.17*(.5+.5*Math.sin(a*2+l.k))+.05*Math.abs(l.u);
    const speed = still ? 1 : 1-Math.exp(-dt/.05), chop = flip(c.b*2+l.i) || c.b%8 < 4 ? 1 : .12, dim = beams ? chop*black*(drop ? 1 : .7) : 0;
    l.across += (across-l.across)*speed; l.up += (up-l.up)*speed;
    l.dim += (dim-l.dim)*(dim > l.dim ? lit : out_);
    colourOf(l.colour, (l.k+(c.bar%2))%2, .05, 1);
  }
  shoot({ first, beat, rate, list, energy, drop, dropped, hush, one, build:told.build, dt, still });
  for (const jet of JETS) jet.since += dt;
  desk.confetti.since += dt;
  return desk;
}
// A rocket goes up a good second before its beat, so that it bursts on it. Only the first ones of a drop come at once:
// nobody knows it before it is there. What is in the air burns out also when the music stops.
function launch(kind, many, size, lead, power=1) {
  const n = ++sky.count, side = many > 1 ? 1 : 0, mine = [];
  for (let k = 0; k < many; k++) {
    const shell = SHELLS.reduce((a, b) => (b.since-BURNS[b.kind || 'comet'] > a.since-BURNS[a.kind || 'comet'] ? b : a));
    if (shell.twin) shell.twin.twin = null;
    Object.assign(shell, { since:-lead, lead, kind, side:k ? -side : side, size, power, dye:(n+k)%4, seed:n*7+k*3, fresh:true, twin:null });
    mine.push(shell);
  }
  if (many > 1) { mine[0].twin = mine[1]; mine[1].twin = mine[0]; }
}
function shoot({ first, beat, rate, list, energy, drop, dropped, hush, one, build, dt, still }) {
  for (const shell of SHELLS) shell.since = still ? 99 : shell.since+dt;
  const jump = Math.abs(first-sky.beat) > 3, fresh = first !== sky.beat && !jump, kind = drop ? 'drop' : list;
  sky.beat = first;
  if (still) return;
  if (dropped) { Object.assign(sky, { list:'drop', start:Math.round(beat) }); launch(...SHOTS.drop[0].slice(1), 0); return; }
  if (kind !== sky.list || jump) Object.assign(sky, { list:kind, start:first+((((Math.round(one)-first)%4)+4)%4) });
  if (!fresh || hush > .3) return;
  if (kind === 'build') {
    // Comets, on ever more beats.
    const every = build < .5 ? 4 : build < .8 ? 2 : 1;
    if (build > .2 && ((first-sky.start)%every+every)%every === 0) launch('comet', 2, .7+.3*build, .95);
    return;
  }
  if (!SHOTS[kind]) return;
  const ahead = Math.max(1, Math.round(1.15*rate)), at = first+ahead-sky.start;
  if (at < 0) return;
  for (const [on, opens, many, size] of SHOTS[kind]) {
    // A weak drop and a weaker strong part have half as many.
    if (at%32 !== on || (kind === 'drop' ? drop < .5 && on%4 : kind === 'strong' && energy < .55 && on%16)) continue;
    launch(opens, many, size, (first+ahead-beat)/rate, kind === 'calm' ? .7 : 1);
  }
}
// Cold smoke from the front of the stage, from the middle to the ends.
function fire(power) { for (const jet of JETS) Object.assign(jet, { since:-Math.abs(jet.x)*.004, power }); }
return { step, desk, look, fire, launch, burns:BURNS };
};
Object.assign(window.createLights, { LOOKS, SCENES, SHOTS, BURNS });
})();
