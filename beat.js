'use strict';
// The beat of the music, for the lights of the stage.
//
// The helper (Sound.cs) says a hundred times a second how loud 24 parts of the sound are, from low to high, and
// nothing more. This finds in it what somebody at a light desk hears: the beat and how fast it is, the kick, the
// clap and the hats, and where the song stands: a quiet part, a build-up, a drop. mainstage.js turns that into light.
// Where nothing can be heard the beat comes from the times of the words, or it is the usual one.
(() => {
const FRAME = 10, BANDS = 24, USUAL = 126;      // milliseconds between two messages; beats a minute when nothing says more
const ramp = (x, a, b) => Math.max(0, Math.min(1, (x-a)/(b-a))), loudness = dB => 10**(dB/10), decibels = power => 10*Math.log10(power+1e-12);

// The page knows when each word is sung, and words fall on the eighths of a bar. The pace that fits most of them is
// the beat, between 75 and 150 a minute. A song without such times, or without a steady beat, has none.
function findBeat(times) {
  const t = times.map(one => one/1000).filter((one, i, all) => i === 0 || one > all[i-1]+.02), n = t.length;
  if (n < 32) return null;
  const sum = (f, from=0, to=n) => { let a = 0, b = 0; for (let i = from; i < to; i++) { const w = 2*Math.PI*f*t[i]; a += Math.cos(w); b += Math.sin(w); } return [a, b]; };
  const parts = [0];
  for (let i = 1; i < n; i++) if (t[i]-t[parts.at(-1)] > 32 && n-i > 12) parts.push(i);
  parts.push(n);
  const fits = f => { let all = 0; for (let k = 0; k+1 < parts.length; k++) all += Math.hypot(...sum(f, parts[k], parts[k+1])); return all/n; };
  let best = 0, score = 0;
  for (let f = 2.5; f < 5; f += .006) { const now = Math.max(fits(f), n > 90 ? fits(f*2)*.92 : 0); if (now > score) { score = now; best = f; } }
  if (score < .40+1.1/Math.sqrt(n/(parts.length-1))*.55) return null;
  for (let step = .003; step > 2e-5; step /= 2) for (const f of [best-step, best+step]) { const now = fits(f); if (now > score) { score = now; best = f; } }
  // The beat is every other eighth: the one that more words start on.
  const [a, b] = sum(best), at = Math.atan2(b, a)/(2*Math.PI*best), [c, d] = sum(best/2), lies = Math.cos(Math.atan2(d, c)-Math.PI*best*at) >= 0;
  return { rate:best/2, at:at+(lies ? 0 : 1/best), score };
}

// ---- How fast, and where the beat lies ----------------------------------------------
// One resonator for every pace from 69 to 183 beats a minute, a hundredth apart. Each remembers a few seconds of the
// blows it has heard, turned by its own pace: blows that come in that pace add up, all others cancel out. Once the
// pace is known, a clock is set to it, and a straight line through the last kicks keeps it exact, also through a long
// part without any.
const SLOWEST = 1.15, STEP = 1.01, PACES = 99, TURNS = [1, 2, 4], MEMORY = 4.5;
function createResonators() {
  const size = PACES*TURNS.length, zero = () => new Float64Array(size), pr = zero().fill(1), pi = zero(), ar = zero(), ai = zero(), br = zero(), bi = zero(), wr = zero(), wi = zero(), salience = new Float64Array(PACES);
  const pace = Float64Array.from({ length:PACES }, (_, j) => SLOWEST*STEP**j), prior = pace.map(f => Math.exp(-.5*(Math.log2(f/2.1)/.55)**2));
  for (let j = 0; j < PACES; j++) TURNS.forEach((h, k) => { const w = 2*Math.PI*pace[j]*h*FRAME/1000; wr[j*3+k] = Math.cos(w); wi[j*3+k] = Math.sin(w); });
  let all = 0, low = 0, frames = 0;
  const keep = Math.exp(-FRAME/1000/MEMORY), long = (i, a, b) => Math.hypot(a[i], b[i]);
  return {
    reset() { for (const one of [ar, ai, br, bi]) one.fill(0); all = low = 0; },
    // `any`: every blow; `deep`: mostly the low ones, which say where the beat is.
    add(any, deep) {
      all = all*keep+any; low = low*keep+deep; frames++;
      for (let i = 0; i < size; i++) {
        const c = pr[i], s = pi[i];
        ar[i] = ar[i]*keep+any*c; ai[i] = ai[i]*keep-any*s; br[i] = br[i]*keep+deep*c; bi[i] = bi[i]*keep-deep*s;
        pr[i] = c*wr[i]-s*wi[i]; pi[i] = c*wi[i]+s*wr[i];
      }
      if (frames%512 === 0) for (let i = 0; i < size; i++) { const l = 1/Math.hypot(pr[i], pi[i]); pr[i] *= l; pi[i] *= l; }
    },
    // The pace that fits best and how far into a beat the last message was; `now`: the pace in use, which is only given up for a better one.
    best(now) {
      if (all < .5) return null;
      let top = 0, sum = 0;
      for (let j = 0; j < PACES; j++) {
        const i = j*3, held = now && Math.abs(Math.log(pace[j]/now)) < .025 ? 1.15 : 1;
        sum += salience[j] = ((long(i, ar, ai)+.9*long(i+1, ar, ai)+.6*long(i+2, ar, ai))/all+.9*(long(i, br, bi)+.5*long(i+1, br, bi))/Math.max(low, .5))*prior[j]*held;
        if (salience[j] > salience[top]) top = j;
      }
      const a = salience[Math.max(0, top-1)], b = salience[top], c = salience[Math.min(PACES-1, top+1)], bend = a-2*b+c, part = bend < 0 ? Math.max(-.5, Math.min(.5, .5*(a-c)/bend)) : 0;
      // Where in the beat: turn the blows of that pace until those of the beat, its halves and its quarters lie on top of each other.
      const i = top*3, bank = [[br, bi, .75], [ar, ai, .25]].map(([x, y, w]) => TURNS.map((_, k) => { const cr = pr[i+k], ci = pi[i+k]; return [(x[i+k]*cr-y[i+k]*ci)*w, (x[i+k]*ci+y[i+k]*cr)*w]; }));
      let most = -Infinity, at = 0;
      for (let s = 0; s < 96; s++) {
        let value = 0;
        TURNS.forEach((h, k) => { const w = 2*Math.PI*h*s/96, x = bank[0][k][0]+bank[1][k][0], y = bank[0][k][1]+bank[1][k][1]; value += (x*Math.cos(w)+y*Math.sin(w))*[1, .8, .45][k]; });
        if (value > most) { most = value; at = s/96; }
      }
      return { rate:pace[top]*STEP**part, phase:at, sure:b/(sum/PACES) };
    },
  };
}

window.createBeat = () => {
const out = { beat:0, rate:USUAL/60, one:0, heard:false, sure:0, kick:0, clap:0, hat:0, energy:.62, low:.6, kicks:1, section:'groove', since:0, build:0, dropAt:-1e9, drop:0, hush:0 };
const ear = { which:-1, last:null, offset:0, at:-Infinity };
const bands = Array.from({ length:4 }, () => new Float32Array(BANDS)), resonators = createResonators();
let frame = 0, ceiling = 40, gap = 0;
// How strong the strongest blow of late was, for each of the three kinds, and what is left of the last one.
const blow = { low:{ top:6, now:0, before:0, at:-1e9 }, mid:{ top:6, now:0, before:0, at:-1e9 }, high:{ top:6, now:0, before:0, at:-1e9 } };
const clock = { at:0, beat:0, rate:USUAL/60, locked:false, doubt:0, kicks:0, blows:[], even:0, odd:0, young:0 };
const level = { low:0, rest:0, lowMost:0, restMost:0, bright:0, soon:0, slow:null, from:0, rise:[], dense:0 };
const part = { name:'rest', since:0, away:0, calmAt:0, buildAt:0, score:0, lastDrop:-1e9, hit:-1e9 };
const bar = { score:[0, 0, 0, 0], claps:[0, 0, 0, 0], kicks:[0, 0, 0, 0], one:0, least:new Float32Array(BANDS).fill(200), count:0, before:null, index:null, kicked:-1e9 };
const four = index => ((index%4)+4)%4;

const beatAt = time => clock.beat+(time-clock.at)/1000*clock.rate, wrap = x => x-Math.round(x);
// The blow shows in the numbers a little after it was struck, because each of them covers 43 thousandths of a second.
const LATE = 22;

function hear(which, count, numbers, now) {
  if (which !== ear.which) { if (now-ear.at < 600) return; Object.assign(ear, { which, last:null }); }
  let index = count;
  if (ear.last !== null) { const more = count-(ear.last&0xffffff)&0xffffff; if (more === 0 || more > 0x7fffff) return; index = ear.last+more; }
  // It is never here earlier than it was heard. So the shortest delay of late says when each message belongs.
  const delay = now-index*FRAME, fresh = ear.last === null || index-ear.last > 400;
  gap = ear.last === null ? 0 : index-ear.last-1;
  ear.offset = fresh ? delay : Math.min(ear.offset+.004, delay);
  ear.last = index; ear.at = now;
  if (fresh) { resonators.reset(); for (const one of bands) one.set(numbers.map(value => value/2.55)); level.rise = []; level.slow = null; clock.young = frame; }
  analyse(numbers, index*FRAME+ear.offset);
}
// Another song: what was found out about the last one says nothing about this.
function fresh() {
  resonators.reset();
  Object.assign(clock, { young:frame, blows:[], even:0, odd:0, doubt:0 });
  Object.assign(level, { slow:null, rise:[] });
  for (const list of [bar.score, bar.claps, bar.kicks]) list.fill(0);
}
function strike(kind, value, time) {
  const one = blow[kind];
  // One loud start does not make all that follows look weak.
  one.top = Math.max(one.top*Math.exp(-FRAME/9000), Math.min(value, one.top*1.25), 3.5);
  const now = Math.min(1, value/one.top), hit = one.now > .34 && one.now >= now && one.now > one.before && time-one.at > 110;
  // The top of the jump lies between two messages.
  const bend = one.before-2*one.now+now, found = hit ? { time:time-FRAME+FRAME*(bend < 0 ? Math.max(-.5, Math.min(.5, .5*(one.before-now)/bend)) : 0)-LATE, power:one.now, high:one.top } : null;
  one.before = one.now; one.now = now;
  if (hit) one.at = time;
  return found;
}
const mean = (list, from, to) => { let sum = 0; for (let k = from; k < to; k++) sum += list[k]; return sum/(to-from); };
const jump = new Float32Array(BANDS);
function analyse(numbers, time) {
  const now = bands[frame%4], before = bands[(frame+1)%4], pure = new Float32Array(BANDS);
  frame++;
  let most = 0;
  for (let k = 0; k < BANDS; k++) { pure[k] = numbers[k]/2.55; if (pure[k] > most) most = pure[k]; }
  ceiling = Math.max(ceiling-.001, most, 30);
  const floor = ceiling-52;
  for (let k = 0; k < BANDS; k++) {
    now[k] = Math.max(pure[k], floor);
    const was = k < 6 ? before[k] : Math.max(before[k-1], before[k], before[Math.min(k+1, BANDS-1)]);
    // What is loud counts more than what is hardly there.
    jump[k] = Math.min(26, Math.max(0, now[k]-was))*(.25+.75*ramp(now[k], floor, ceiling-8));
  }
  const low = mean(jump, 1, 5), mid = mean(jump, 8, 16), high = mean(jump, 16, 24);
  const kick = strike('low', low, time), clap = strike('mid', mid, time), hat = strike('high', high, time);
  resonators.add(.5*blow.low.now+.3*blow.mid.now+.2*blow.high.now, .75*blow.low.now+.25*blow.mid.now);
  listen(pure, time, kick, clap, hat);
  follow(time, kick, clap);
  tell(pure, time, kick, clap);
}

// ---- The clock ----------------------------------------------------------------------
function follow(time, kick, clap) {
  const one = kick || clap;
  if (one && clock.locked) {
    const beat = beatAt(one.time), off = wrap(beat), index = Math.round(beat);
    if (Math.abs(off) < .17 && (kick || clock.kicks < .4 || one.power > .6)) {
      if (index%2) clock.odd = clock.odd*.94+one.power; else clock.even = clock.even*.94+one.power;
      if (index%2) clock.even *= .94; else clock.odd *= .94;
      const last = clock.blows.at(-1), blow = { index, time:one.time, power:one.power*(kick ? 1 : .3) };
      if (last?.index === index) { if (last.power < blow.power) clock.blows[clock.blows.length-1] = blow; } else clock.blows.push(blow);
      while (clock.blows[0].index < index-40) clock.blows.shift();
      fit(index);
    }
    // Every blow on every other beat only: that is a slow song, counted twice as fast.
    const most = Math.max(clock.even, clock.odd), least = Math.min(clock.even, clock.odd);
    if (most > 6 && least < most*.10 && clock.rate > 2.1) {
      const shift = clock.odd > clock.even ? 1 : 0;
      Object.assign(clock, { beat:(clock.beat-shift)/2, rate:clock.rate/2, blows:clock.blows.filter(one => (one.index-shift)%2 === 0).map(one => ({ ...one, index:(one.index-shift)/2 })), even:0, odd:0 });
      Object.assign(part, Object.fromEntries(['since', 'away', 'calmAt', 'lastDrop'].map(name => [name, part[name]/2])));
      out.dropAt = Math.round(out.dropAt/2); bar.index = null; bar.score.fill(0); bar.claps.fill(0); bar.kicks.fill(0);
    }
  }
  if (frame%25) return;
  const best = resonators.best(clock.locked ? clock.rate : 0);
  if (!best) return;
  // Twice or half as fast is the same beat.
  const times = Math.log2(best.rate/clock.rate);
  if (clock.locked && Math.abs(Math.abs(times)-1) < .04) {
    if (times > 0) { const now = beatAt(time)+LATE/1000*clock.rate; best.rate /= 2; best.phase = [best.phase/2, best.phase/2+.5].sort((a, b) => Math.abs(wrap(now-a))-Math.abs(wrap(now-b)))[0]; }
    else { best.rate *= 2; best.phase *= 2; }
  }
  out.sure += (ramp(best.sure, 1.7, 3.2)-out.sure)*.3;
  // The message covers the time before it, and its blows are seen late.
  const phase = best.phase+LATE/1000*best.rate, off = wrap(beatAt(time)-phase), far = Math.abs(Math.log(best.rate/clock.rate)) > .028 || Math.abs(off) > .20;
  if (best.sure < 1.75) return;
  clock.doubt = far ? clock.doubt+.25 : Math.max(0, clock.doubt-.5);
  // Another pace is another song. The same pace half a beat beside it is mostly a rhythm that likes to stand there.
  const patience = clock.blows.length < 12 || frame-clock.young < 800 ? .7 : Math.abs(Math.log(best.rate/clock.rate)) < .02 ? 6 : 1.9;
  if (!clock.locked ? best.sure > 2.0 && frame-clock.young > 150 : clock.doubt > patience)
    Object.assign(clock, { at:time, beat:beatAt(time)-off, rate:best.rate, locked:true, doubt:0, blows:[], even:0, odd:0 });
}
// The line through the last blows. Where the players speed up or slow down only the newest ones count.
function fit(index) {
  const { blows } = clock, line = memory => {
    let w = 0, x = 0, y = 0, xx = 0, xy = 0;
    const from = blows.at(-1).time;
    for (const one of blows) { const k = one.power*Math.exp((one.index-index)/memory), a = one.index-index, b = one.time-from; w += k; x += k*a; y += k*b; xx += k*a*a; xy += k*a*b; }
    const under = w*xx-x*x, length = under > 1e-6 ? (w*xy-x*y)/under : 0;
    return { length, start:from+(y-length*x)/w };
  };
  if (blows.length < 5 || blows.at(-1).index-blows[0].index < 6) { const off = wrap(beatAt(blows.at(-1).time)); clock.beat -= off*.25; return; }
  let found = line(18);
  const newest = blows.slice(-6), miss = Math.abs(newest.reduce((sum, one) => sum+one.time-(found.start+(one.index-index)*found.length), 0)/newest.length);
  if (miss > 9) found = line(5);
  if (!(Math.abs(Math.log(found.length*clock.rate/1000)) < .06)) return;
  Object.assign(clock, { at:found.start, beat:index, rate:1000/found.length });
}

// ---- Bars -----------------------------------------------------------------------------
// The one of a bar is where the harmony or the bass moves on, claps stand on two and four, and a kick stands on it.
function tell(pure, time, kick, clap) {
  if (!clock.locked) return;
  for (const [one, list] of [[clap, bar.claps], [kick, bar.kicks]]) if (one) {
    const beat = beatAt(one.time), index = Math.round(beat);
    if (Math.abs(beat-index) < .16) { list[four(index)] += one.power; if (one === kick && kick.power > .4) bar.kicked = index; }
  }
  // What sounds on between the blows is the harmony.
  for (let k = 0; k < BANDS; k++) if (pure[k] < bar.least[k]) bar.least[k] = pure[k];
  bar.count++;
  const index = Math.floor(beatAt(time)-.12);
  if (index === bar.index) return;
  if (bar.index !== null && index > bar.index && bar.count > 8) {
    const now = bar.least.slice(), at = four(bar.index);
    for (let i = 0; i < 4; i++) { bar.score[i] *= .97; bar.claps[i] *= .95; bar.kicks[i] *= .95; }
    if (bar.before) {
      let moved = 0;
      for (let k = 2; k < 17; k++) moved += Math.min(9, Math.abs(Math.max(now[k], ceiling-45)-Math.max(bar.before[k], ceiling-45)));
      bar.score[at] += moved/15;
    }
    bar.before = now;
    // Claps on two and four, or, in a slower swing, on three alone. They only count where they do not stand everywhere.
    const add = list => list.reduce((a, b) => a+b, 0), claps = add(bar.claps), kicks = add(bar.kicks), alone = bar.claps.indexOf(Math.max(...bar.claps));
    const says = i => claps < 1.2 ? 0 : bar.claps[alone] > claps*.72 ? i === (alone+2)%4 ? 1 : 0 : Math.max(0, (bar.claps[(i+1)%4]+bar.claps[(i+3)%4])/claps*2-1);
    const least = Math.min(...bar.score), most = Math.max(...bar.score), score = bar.score.map((value, i) => (value-least)/Math.max(.8, most-least)+1.1*says(i)+(kicks > 1.2 ? .9*Math.max(0, bar.kicks[i]/kicks-.25) : 0)), best = score.indexOf(Math.max(...score));
    if (best !== bar.one && score[best] > score[bar.one]*1.12+.05) bar.one = best;
    clock.kicks += ((bar.kicked >= bar.index && bar.kicked <= bar.index+1 ? 1 : 0)-clock.kicks)*.26;
  }
  bar.index = index; bar.count = 0; bar.least.fill(200);
}

// ---- Where the song stands ----------------------------------------------------------------
function listen(pure, time, kick, clap, hat) {
  let low = 0, rest = 0, bright = 0;
  for (let k = 1; k < 6; k++) low += loudness(pure[k]);
  for (let k = 7; k < BANDS; k++) { rest += loudness(pure[k]); if (k > 14) bright += loudness(pure[k]); }
  low = decibels(low); rest = decibels(rest); bright = decibels(bright);
  const glide = (from, to, up, down) => from+(to-from)*(1-Math.exp(-FRAME/1000/(to > from ? up : down)));
  level.low = glide(level.low, low, .02, .22); level.rest = glide(level.rest, rest, .05, .22); level.bright = glide(level.bright, Math.max(bright, level.restMost-26), .4, .4);
  level.lowMost = Math.max(level.lowMost-.0012, level.low); level.restMost = Math.max(level.restMost-.0012, level.rest);
  const deep = level.low-level.lowMost, full = level.rest-level.restMost, beat = beatAt(time), solid = ramp(blow.low.top, 5, 12);
  if (kick) {
    part.hit = time;
    if (deep > -9 && kick.power > .4) { out.kickTime = kick.time; out.kickPower = kick.power*solid; }
  }
  // The bass needs a moment to be all there.
  if (deep > -9 && time-part.hit < 90) part.away = beat;
  if (deep > -7) part.away = Math.max(part.away, beat-1.2);
  if (clap) { out.clapTime = clap.time; out.clapPower = clap.power*ramp(blow.mid.top, 4, 10); }
  if (hat) { out.hatTime = hat.time; out.hatPower = hat.power; }
  out.energy = glide(out.energy, (.5*ramp(deep, -20, -2)+.5*ramp(full, -17, -1))*(.55+.45*solid), .22, 1.1);
  // More and more blows, and ever brighter: somebody is building up.
  level.dense = glide(level.dense, clap || hat ? 1000/FRAME : 0, 1.1, 1.1);
  if (frame%10 === 0) { level.rise.push(level.bright); if (level.rise.length > 56) level.rise.shift(); }
  const half = level.rise.length >> 1, climbs = half > 14 ? (mean(level.rise, half, level.rise.length)-mean(level.rise, 0, half))/(half*.1) : 0, dense = level.dense/clock.rate;
  part.score = glide(part.score, ramp(climbs, .25, 1.6)*.6+ramp(dense, .45, 1.8)*.7, .5, 1.2);
  const away = beat-part.away, go = name => { if (part.name !== name) { part.name = name; part.since = beat; } };
  const silent = level.low < Math.max(20, ceiling-40) && level.rest < Math.max(20, ceiling-34);
  out.hush = glide(out.hush, silent && part.name !== 'rest' ? 1 : 0, .035, .02);
  if (part.name === 'rest') { if (!silent) { go('groove'); part.away = beat; } }
  else if (part.name === 'groove' || part.name === 'drop') {
    if (away > 3.4) { part.calmAt = beat-away; go('calm'); }
    else if (part.name === 'drop' && beat-part.since > 64) go('groove');
  } else {
    if (part.name === 'calm' && part.score > .55 && beat-part.calmAt > 6) go('build');
    if (part.name === 'build' && part.score < .18) go('calm');
    if (away < .6 && deep > -8) {
      const gone = beat-part.calmAt, power = Math.min(1, .35+gone/50+(part.name === 'build' ? .25 : 0));
      if (gone > 7 && beat-part.lastDrop > 24) {
        // Everything waits for this one blow. It stands on a beat, even if the clock went astray in the quiet, and it is as
        // strong as a blow can be, even if none has been heard for a minute.
        const first = Math.max(part.hit-FRAME-LATE, time-120), off = wrap(beatAt(first));
        if (Math.abs(off) > .10 && Math.abs(off) < .42 && clock.locked) { clock.beat -= off; clock.blows = []; clock.doubt = 0; }
        blow.low.top = Math.max(blow.low.top, 12); out.kickTime = first; out.kickPower = 1;
        const index = Math.round(beatAt(first));
        part.lastDrop = beat; go('drop');
        Object.assign(out, { dropAt:index, drop:power });
        // A drop begins a bar.
        const at = four(index);
        for (let i = 0; i < 4; i++) bar.score[i] *= .4;
        bar.score[at] += 6+6*power; bar.one = at;
      } else go('groove');
    }
  }
  // A refrain without a break before it: suddenly everything is louder.
  if (silent || level.slow === null) { level.slow = level.soon = rest; level.from = frame; }
  level.soon = glide(level.soon, rest, .9, .9); level.slow = glide(level.slow, rest, 7, 7);
  if (part.name === 'groove' && level.soon-level.slow > 4 && kick && deep > -6 && frame-level.from > 1600 && beat-part.lastDrop > 60 && beat-part.since > 24) { part.lastDrop = beat; go('drop'); Object.assign(out, { dropAt:Math.round(beat), drop:.4 }); }
  out.build = glide(out.build, part.name === 'build' ? Math.min(1, .25+(beat-part.since)/22+.35*ramp(dense, 1.2, 3.4)) : 0, .3, .05);
}

// ---- What the stage is told -------------------------------------------------------------
// Called for every picture. The clock of the stage follows the one above without ever jumping or running backwards.
const shown = { beat:0, words:null, found:null };
function step(now, dt, { playing=true, words=null, song=-1 }={}) {
  const hears = now-ear.at < 1500 && clock.locked;
  if (words !== shown.words) { shown.words = words; shown.found = words?.length ? findBeat(words) : null; }
  const { found } = shown, rate = hears ? clock.rate : found?.rate ?? USUAL/60;
  out.heard = hears;
  out.rate += (rate-out.rate)*(1-Math.exp(-dt/.25));
  shown.beat += dt*out.rate;
  const at = hears ? beatAt(now) : found && song >= 0 && playing ? (song/1000-found.at)*rate : null;
  if (at !== null) { const off = wrap(at-shown.beat); shown.beat += Math.max(-.7*dt*out.rate, off*(1-Math.exp(-dt/(hears ? .10 : .35)))); }
  out.beat = shown.beat;
  // The count of the stage and that of the ear differ by whole beats.
  const shift = hears ? Math.round(shown.beat-beatAt(now)) : 0;
  if (hears) {
    const fall = (time, power, length) => time === undefined ? 0 : (power || 0)*Math.exp(-Math.max(0, now-time)/length);
    Object.assign(out, { one:(((bar.one+shift)%4)+4)%4, kick:fall(out.kickTime, out.kickPower, 130), clap:fall(out.clapTime, out.clapPower, 110), hat:fall(out.hatTime, out.hatPower, 60), kicks:clock.kicks,
      section:part.name, since:part.since+shift, dropBeat:out.dropAt+shift });
  } else {
    // Nothing is heard: an even party, with a calmer passage now and then, and every sixteen bars the lights open up.
    const phase = out.beat-Math.floor(out.beat), hit = Math.exp(-phase*4), round = Math.floor(out.beat/128), inside = out.beat-round*128;
    Object.assign(out, { one:0, kick:hit*.8, clap:Math.floor(out.beat)%2 ? hit*.6 : 0, hat:Math.exp(-Math.abs(phase-.5)*9)*.5, kicks:1, sure:0, hush:0,
      energy:out.energy+((inside < 96 ? .74 : inside < 120 ? .45 : .62)-out.energy)*(1-Math.exp(-dt/1.2)), section:inside < 32 && round > 0 ? 'drop' : inside < 96 ? 'groove' : inside < 120 ? 'calm' : 'build', since:round*128+(inside < 32 ? 0 : inside < 96 ? 32 : inside < 120 ? 96 : 120),
      build:inside >= 120 ? (inside-120)/8 : 0, dropBeat:round > 0 ? round*128 : -1e9, drop:.6 });
  }
  if (!playing) out.section = 'rest';
  return out;
}

// ---- The line to the helper ----------------------------------------------------------------
// Apple Music's page keeps a connection to it. Spotify's page may not reach this PC by itself, Chromium forbids it; it asks
// for the news again and again instead, the way it gets its files, and the helper answers as soon as there is some.
let line = null, address = null, again = 0, tries = 0;
function take(news) {
  const now = performance.now();
  for (let i = 0; i+4+BANDS <= news.length; i += 4+BANDS) hear(news[i], news[i+1]|news[i+2]<<8|news[i+3]<<16, news.subarray(i+4, i+4+BANDS), now);
}
async function ask(to, mine, signal) {
  while (line === mine) {
    const answer = await fetch(to, { cache:'no-store', signal });
    if (!answer.ok) return;
    const news = new Uint8Array(await answer.arrayBuffer());
    if (news.length) { tries = 0; take(news); } else await new Promise(done => setTimeout(done, 200));
  }
}
function connect(to) {
  address = to;
  if (!to) { clearTimeout(again); again = 0; const old = line; line = null; old?.close(); return; }
  if (line || again) return;
  let mine;
  // An older helper does not know the question. Asking now and then costs nothing.
  const lost = () => { if (line !== mine) return; line = null; if (address) again = setTimeout(() => { again = 0; connect(address); }, Math.min(60000, 3000*2**tries++)); };
  if (to.startsWith('ws:')) {
    try { mine = line = new WebSocket(to); } catch { return; }
    mine.binaryType = 'arraybuffer';
    mine.onmessage = ({ data }) => { tries = 0; take(new Uint8Array(data)); };
    mine.onclose = lost;
  } else {
    const stop = new AbortController();
    mine = line = { close:() => stop.abort() };
    ask(to, mine, stop.signal).catch(() => {}).then(lost);
  }
}
return { hear, step, connect, fresh, out, state:() => ({ clock, level, part, bar, blow, ear, ceiling }) };
};
Object.assign(window.createBeat, { findBeat, BANDS, FRAME });
})();
