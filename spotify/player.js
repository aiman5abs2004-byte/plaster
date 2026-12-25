// Full screen and lyrics. The room, the record and the flying words are the very page that Apple
// Music's player shows (gallery.html). This file tells it the song, the cover, the lines and the clock,
// and puts title, time line, buttons and the panel of stones on top, at the same places.
(() => {
'use strict';
const S = window.__studioTheme; if (!S) return;
const { make, mark, root, query, on, heed, undo, service, quiet, slabs, slab } = S, player = S.player, playback = S.playback;
const keep = (key, value) => { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch {} return null; };

// ---- The song: its cover, its place in time and its lines -----------------------------------------
const link = url => (url || '').replace(/^spotify:image:/, 'https://i.scdn.co/image/');
const picturesOf = item => Object.fromEntries((item?.images?.length ? item.images : item?.album?.images || []).map(i => [i.label, i.url]));
const covers = new Map();
function coverOf(item) {      // as a picture that the player's page may open
  const by = picturesOf(item), url = link(by.xlarge || by.large || by.standard || Object.values(by)[0]);
  if (!/^https:/.test(url)) return Promise.resolve('');
  if (!covers.has(url)) {
    covers.set(url, fetch(url).then(r => r.ok ? r.blob() : Promise.reject()).then(b => URL.createObjectURL(b)).catch(() => { covers.delete(url); return ''; }));
    if (covers.size > 8) { const [old, picture] = covers.entries().next().value; covers.delete(old); picture.then(u => u && URL.revokeObjectURL(u)); }
  }
  return covers.get(url);
}
const place = (s=player.getState()) => !s ? 0 : Math.max(0, Math.min(s.duration || 1e9, s.positionAsOfTimestamp+(s.isPaused || s.isBuffering ? 0 : (Date.now()-s.timestamp)*(s.speed || 1))));
const clock = ms => { const s = Math.max(0, Math.round(ms/1000)), h = Math.floor(s/3600), m = Math.floor(s/60)%60; return (h ? h+':'+String(m).padStart(2, '0') : m)+':'+String(s%60).padStart(2, '0'); };

// Spotify's own request for the lines of a song: the one its lyrics page uses. What Spotify does not
// give for an account is not there here either.
let ask;
function lyricsRequest() {
  if (ask !== undefined) return ask;
  let need; try { window.rspackChunk?.push([[Symbol('studio')], {}, r => { need = r; }]); } catch {}
  const id = need && Object.keys(need.m).find(id => { const s = String(need.m[id]); return s.includes('vocalRemoval') && s.includes('/image/${') && s.includes('/track/${'); });
  return ask = id && Object.values(need(id)).find(f => typeof f === 'function' && String(f).includes('vocalRemoval:')) || null;
}
const sheets = new Map(), EMPTY = /^[\s♪♫🎵🎶]*$/u;
function linesOf(item) {
  const uri = item?.uri || '';
  if (!uri.startsWith('spotify:track:') || item.metadata?.has_lyrics === 'false') return Promise.resolve(null);
  if (!sheets.has(uri)) {
    sheets.set(uri, (async () => {
      const by = picturesOf(item), told = await lyricsRequest()?.(service('RequestBuilder'), uri, by.large || by.standard || '', false), sheet = told?.lyrics;
      if (!sheet?.lines?.length || /CAPPED|LIMIT/i.test(sheet.capStatus || '') && !/UN|NOT|NONE/i.test(sheet.capStatus)) return null;
      const lines = sheet.lines.map(l => ({ at:+l.startTimeMs || 0, text:EMPTY.test(l.words || '') ? '' : l.words.trim() }));
      return { timed:sheet.syncType !== 'UNSYNCED' && lines.some(l => l.at > 0), lines };
    })().catch(() => { sheets.delete(uri); return null; }));
    if (sheets.size > 24) sheets.delete(sheets.keys().next().value);
  }
  return sheets.get(uri);
}
const song = () => player.getState()?.item || null;

// ---- Parts --------------------------------------------------------------------------------------------
const sign = name => { const i = make('i', { className:'sign' }); if (name) i.style.setProperty('--sign', `var(--sign-${name})`); return i; };
const button = (name, hint, act, ...inside) => make('button', { type:'button', className:name, onclick:act, set:{ 'aria-label':hint, 'data-hint':hint } }, ...(inside.length ? inside : [sign(name)]));
const drawn = (w, h, body) => { const i = make('i', { className:'drawn' }); i.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`; return i; };
const bar = name => query(`[data-testid="now-playing-bar"] ${name === 'shuffle' ? '[data-testid="general-controls"] > div:first-child > button:first-child' : `[data-testid="${name}"]`}`);
const press = name => bar(name)?.click();
const say = message => stage?.host.say(message);

// ---- The panel with the stones ----------------------------------------------------------------------------
const STONES = { crystal:['Hydrostone', '#E7E6E3'], smoke:['Volcanic ash', '#585A5D'], ice:['Blue calcite', '#9EC2D4'], rose:['Rose quartz', '#DBB0B0'], amber:['Honey calcite', '#DBB885'], jade:['Fluorite', '#99BFAB'], violet:['Amethyst', '#B5A6CC'],
  oxide:['Oxide', '#8F7566'], graphite:['Graphite', '#77797C'], copper:['Copper', '#C2957B'], pp2:['PP–2'], lp70:['AT–LP70'], e12:['E1.2'] };
const PARTS = { cd:[['caseColor', 'Case', 'crystal smoke ice rose amber']], vinyl:[['turntable', 'Turntable', 'pp2 lp70 e12'], ['vinylColor', 'Record', 'smoke crystal ice jade violet amber']], tape:[['tapeColor', 'Cassette', 'crystal smoke ice rose jade amber'], ['ribbonColor', 'Tape', 'oxide graphite copper']] };
const chosen = { caseColor:'crystal', turntable:'pp2', vinylColor:'smoke', tapeColor:'crystal', ribbonColor:'oxide' };
let format = PARTS[keep('studio-format')] ? keep('studio-format') : 'vinyl';
const slate = make('section', { className:'stones', inert:true, set:{ 'aria-label':'Customize artwork' } });
function drawStones() {
  const words = make('header', {}, ...Object.keys(PARTS).map(name => make('button', { type:'button', textContent:name.toUpperCase(), set:{ 'aria-pressed':String(name === format) }, onclick:() => say('studio-format:'+name) })),
    button('reset', 'Reset artwork angle', () => say('studio-reset'), drawn(16, 16, '<path d="M14 8A6 6 0 1 1 11.600 3.200M12 0v4H8"/>')));
  slate.replaceChildren(words, ...PARTS[format].flatMap(([key, title, ids]) => [make('h3', { textContent:title }), make('div', { className:key === 'turntable' ? 'three' : 'two', set:{ role:'radiogroup', 'aria-label':title } }, ...ids.split(' ').map(id => {
    const one = make('button', { type:'button', set:{ role:'radio', 'aria-checked':String(chosen[key] === id) }, onclick:() => { chosen[key] = id; say(`studio-style:${key}:${id}`); drawStones(); } }, STONES[id][0]);
    if (STONES[id][1]) { const sample = make('i'); sample.style.background = STONES[id][1]; one.prepend(sample); } return one; }))]));
}
function openStones(open) {
  if (!stage || open === !slate.inert) return;
  slate.inert = !open; stage.box.toggleAttribute('data-stones', open); if (open) drawStones();
}

// ---- The player ----------------------------------------------------------------------------------------------
let stage = null, away = 0, lyricsOn = keep('studio-lyrics') !== '0';
const title = make('b'), by = make('button', { type:'button', className:'by', onclick:() => { const a = song()?.artists?.[0]?.uri; if (a?.startsWith('spotify:artist:')) { close(); S.go('/artist/'+a.split(':')[2]); } } });
const gone = make('time'), left = make('time'), line = make('input', { type:'range', min:0, max:1000, step:1, set:{ 'aria-label':'Position' } });
const level = make('input', { type:'range', min:0, max:100, step:1, set:{ 'aria-label':'Volume' } });
const keys = {
  volume:button('volume', 'Volume', () => press('volume-bar-toggle-mute-button')), more:button('more', 'More', event => songMenu(event.currentTarget)),
  shuffle:button('shuffle', 'Shuffle', () => press('shuffle')), back:button('back', 'Previous', () => press('control-button-skip-back')), play:button('play', 'Play', () => press('control-button-playpause')),
  next:button('next', 'Next', () => press('control-button-skip-forward')), repeat:button('repeat', 'Repeat', () => press('control-button-repeat')), lyrics:button('lyrics', 'Lyrics', () => { lyricsOn = !lyricsOn; keep('studio-lyrics', lyricsOn ? '1' : '0'); say('stage-lyrics:'+(lyricsOn ? 1 : 0)); show(); }),
};
const TWIN = { shuffle:'shuffle', back:'control-button-skip-back', play:'control-button-playpause', next:'control-button-skip-forward', repeat:'control-button-repeat', volume:'volume-bar-toggle-mute-button' };
const low = make('div', { className:'low' }, make('div', { className:'title' }, title, make('em', { textContent:'E', title:'Explicit' })), by,
  make('div', { className:'line' }, gone, line, left),
  make('div', { className:'row' }, make('div', { className:'loud' }, keys.volume, make('div', { className:'slab' }, level)), keys.more, make('div', { className:'keys' }, keys.shuffle, keys.back, keys.play, keys.next, keys.repeat), keys.lyrics));
const focusKey = button('focus', 'Toggle focus mode', () => focus(!stage.focus), drawn(16, 16, '<path d="M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4"/>'));
const modeKey = button('mode', 'Theme and colour', () => { openStones(false); colours.toggle(); }, drawn(18, 18, '<path class="solid" fill-rule="evenodd" d="M9 1A8 8 0 1 1 9 17 8 8 0 0 1 9 1zM9 3V15A6 6 0 0 0 9 3z"/>'));
const colours = S.plasterMenu(modeKey, id => { S.chooseMode(id, 1300); turnRoom(S.mode); });
const customizeKey = button('customize', 'Customize artwork', () => { colours.close(); openStones(slate.inert); }, drawn(16, 14, '<path class="solid" d="M0 2H9V0h4v2h3v2h-3v2H9V4H0zM0 10h3V8h4v2h9v2H7v2H3v-2H0z"/>'));
const top = make('div', { className:'top' }, modeKey, customizeKey,
  button('smaller', 'Leave full screen', () => fill(!document.fullscreenElement), drawn(16, 16, '<path class="in" d="M10 1v5h5M6 15v-5H1M10 6l5-5M6 10l-5 5"/><path class="out" d="M10 1h5v5M6 15H1v-5M15 1l-5 5M1 15l5-5"/>')),
  button('leave', 'Close', () => close(), drawn(16, 16, '<path d="M2 2l12 12M14 2L2 14"/>')));

// The plaster: theme.js keeps the choice for the whole app. Here the room turns at once and the hidden pages
// follow when it is done; a room that is only kept for the next time is built again instead.
// The room says which ink its walls need just now, and in which colour they are cast; the pages may still have another.
const INKS = { dark:'--on:#151617; --on-dust:#5C5B59; --on-track:#15161742; --on-block:#F2F1EE; ', pale:'--on:#F2F1EE; --on-dust:#BDBCB8; --on-track:#F2F1EE54; --on-block:#151617; ' }, SLABS = '--face:#F7F6F4; --ash:#151617; --concrete:#2B2B2C; --concrete-edge:#5A5A5C; --pale:#F2F1EE; ';
function write(said) {
  const [ink, id='light'] = said.split(':'), mode = stage.box.dataset.stone;
  stage.box.dataset.ink = ink; mark('ink', ink); stage.box.style.cssText = S.coat(INKS[ink]+SLABS, id)+S.coat(`background:${window.plasterColours.dark(mode) ? '#4C4A48' : '#EEEDEA'}`, mode);
}
function turnRoom(mode) {
  if (!stage || stage.box.dataset.stone === mode) return;
  if (!stage.open && stage.listens) return remove();
  const dark = window.plasterColours.dark(mode); stage.box.dataset.stone = mode; stage.box.dataset.mode = dark ? 'dark' : 'light'; colours.show();
  say('stage-mode:'+mode); if (!stage.ready) write((dark ? 'pale' : 'dark')+':'+mode);
}
const changeRoom = theme => { if (!stage) return; if (!stage.open && stage.listens) return remove(); say('stage-theme:'+theme); colours.show(); };
S.themed.add(changeRoom); undo.push(() => S.themed.delete(changeRoom));
S.turned.add(turnRoom); undo.push(() => S.turned.delete(turnRoom));

function hear(message) {
  if (!stage || typeof message !== 'string') return;
  const cut = message.indexOf(':'), kind = cut < 0 ? message : message.slice(0, cut), rest = cut < 0 ? '' : message.slice(cut+1);
  if (kind === 'stage-listening') { stage.listens = true; stage.told = stage.sheet = null; say('stage-mode:'+S.mode); say('stage-theme:'+S.theme); layout(); say('stage-lyrics:'+(lyricsOn ? 1 : 0)); tell(); }
  else if (kind === 'stage-ready') { stage.ready = true; say('stage-shown:1'); stage.box.classList.add('shown'); }
  else if (kind === 'stage-ink') write(rest);
  else if (kind === 'studio-format') { format = rest; if (!slate.inert) drawStones(); }
  else if (kind === 'studio-selected') { const [key, id] = rest.split(':'); if (key in chosen && chosen[key] !== id) { chosen[key] = id; if (!slate.inert) drawStones(); } }
  else if (kind === 'stage-unavailable') { close(); mark('plain', '1'); press('fullscreen-mode-button'); }      // no 3D here at all: then Spotify's own
}
function build() {
  const ears = [], host = { say:data => { for (const ear of ears) ear({ data }); }, postMessage:m => setTimeout(hear, 0, m), addEventListener:(type, ear) => { if (type === 'message') ears.push(ear); } };
  const frame = make('iframe', { title:'Record', tabIndex:-1 }); frame.studioHost = host; frame.src = `/studio/gallery.html?mode=${S.mode}&theme=${S.theme}`;
  const box = make('div', { id:'studio-stage', tabIndex:-1, set:{ role:'dialog', 'aria-label':'Full screen player' } }, frame, make('div', { className:'strip' }), make('div', { className:'corner' }), low, focusKey, top, slate, colours.box);
  frame.addEventListener('load', () => {
    const page = frame.contentWindow; if (!page) return;
    page.addEventListener('pointerup', () => setTimeout(() => box.focus({ preventScroll:true }), 0)); page.addEventListener('pointerdown', () => { openStones(false); colours.close(); }); page.addEventListener('keydown', keyed);
  });
  stage = { box, frame, host, focus:false, get page() { return frame.contentWindow; } };
  turnRoom(S.mode); document.body.append(box);
}
function open() {
  if (stage?.open) return;
  clearTimeout(away); if (!stage) build(); else { stage.box.hidden = false; stage.told = null; }
  stage.open = true; mark('stage', 'open'); fill(true); show(); tell();
  requestAnimationFrame(() => { stage?.box.classList.add('open'); stage?.box.focus({ preventScroll:true }); });
  stage.timer = setInterval(beat, 250);
}
function close() {
  if (!stage?.open) return;
  S.follow(); const old = stage; old.open = false; clearInterval(old.timer); openStones(false); colours.close(); focus(false); fill(false); old.box.classList.remove('open'); mark('stage', '');
  setTimeout(() => { if (!old.open) old.box.hidden = true; }, 230);
  away = setTimeout(remove, root.dataset.light ? 300 : 40000);      // opened again soon, it is there at once
}
function remove() { clearTimeout(away); if (!stage) return; clearInterval(stage.timer); stage.box.remove(); stage = null; mark('stage', ''); }
function fill(whole) { if (whole) root.requestFullscreen?.({ navigationUI:'hide' }).catch(() => {}); else if (document.fullscreenElement) { if (stage) stage.shrinks = true; document.exitFullscreen().catch(() => {}); } }
function focus(next) { if (!stage || stage.focus === next) return; stage.focus = next; if (next) { openStones(false); colours.close(); } stage.box.toggleAttribute('data-focus', next); say('stage-focus:'+(next ? 1 : 0)); }
// Where the record stands: the same share of the window as in Apple Music, above a foot of fixed height.
function layout() {
  const w = innerWidth, h = innerHeight, above = Math.min(80, h*.074), most = h-214-above, height = Math.max(60, Math.min(most, w*.62*786/800)), width = height*800/786;
  say(`stage-layout:${w},${h},${((w-width)/2).toFixed(1)},${(above+(most-height)/2).toFixed(1)},${width.toFixed(1)},${height.toFixed(1)}`);
}
// What the page has to know: once for every song, and the clock four times a second.
async function tell() {
  const own = stage; if (!own?.listens || !own.open) return;
  const s = player.getState(), item = s?.item, page = own.page; if (!page?.updateTrack) return;
  const plays = Boolean(item) && !s.isPaused;
  say('stage-record:'+(item ? 1 : 0)); page.player3D?.setPlaying(plays); page.dispatchEvent(new page.CustomEvent('studio-playing', { detail:plays })); time(s);
  if (!item || own.told === item.uri) return;
  own.told = item.uri;
  linesOf(item).then(sheet => {
    if (stage !== own || song()?.uri !== item.uri) return;
    own.sheet = sheet; show(); const lines = sheet?.timed ? sheet.lines : [], end = item.duration?.milliseconds || s.duration || 0;
    say('stage-sheet:'+JSON.stringify({ key:lines.length ? item.uri : '', lines:lines.map((l, i) => [l.at, lines[i+1]?.at ?? Math.max(l.at+400, Math.min(end, l.at+7000)), l.text, l.text ? 0 : 1, null]) })); time();
  });
  const picture = await coverOf(item); if (stage !== own || own.told !== item.uri) return;
  page.updateTrack(item.uri, item.name, picture, (item.artists ?? []).map(one => one.name).filter(Boolean).join(', '));
  if (s.nextItems?.[0]) setTimeout(() => { coverOf(s.nextItems[0]); linesOf(s.nextItems[0]); }, 1500);      // the next change needs no wait
}
function time(s=player.getState()) {
  if (!stage?.listens || !s) return;
  const now = place(s); say('stage-clock:'+now.toFixed(1)); stage.page?.player3D?.setPlaybackTimeline(now/1000, (s.duration || 0)/1000);
}
let held = false, beats = 0;
function beat() {
  const s = player.getState(); if (!s || !stage?.open) return;
  if (!s.isPaused || beats++%4 === 0) time(s);
  if (held) return;
  const now = place(s), whole = s.duration || 0; line.max = whole; line.value = now; drawTime(now, whole);
}
const set = (e, key, value) => { if (e[key] !== value) e[key] = value; };
function drawTime(now, whole) { set(gone, 'textContent', clock(now)); set(left, 'textContent', '-'+clock(whole-now)); line.style.setProperty('--at', (whole ? now/whole*100 : 0).toFixed(3)+'%'); }
// Title, buttons and their states, copied from Spotify's bar so that every limit it knows holds here too.
function show() {
  if (!stage) return; const s = player.getState(), item = s?.item;
  set(title, 'textContent', item?.name || 'Not playing'); set(by, 'textContent', item ? [item.artists?.map(a => a.name).join(', '), item.album?.name].filter(Boolean).join(' — ') : ''); stage.box.toggleAttribute('data-explicit', Boolean(item?.isExplicit));
  for (const [name, id] of Object.entries(TWIN)) { const twin = bar(id); keys[name].disabled = !twin || twin.disabled || twin.getAttribute('aria-disabled') === 'true'; const hint = twin?.getAttribute('aria-label'); if (hint && keys[name].dataset.hint !== hint) { keys[name].dataset.hint = hint; keys[name].setAttribute('aria-label', hint); } }
  keys.lyrics.disabled = !stage.sheet?.timed; keys.lyrics.toggleAttribute('data-on', lyricsOn && Boolean(stage.sheet?.timed)); keys.shuffle.toggleAttribute('data-on', root.dataset.shuffle > 0); keys.repeat.toggleAttribute('data-on', root.dataset.repeat > 0);
  line.disabled = !item || s.restrictions?.canSeek === false; focusKey.hidden = customizeKey.hidden = !item; if (!item) { focus(false); openStones(false); }
  beat();
}
line.addEventListener('input', () => { held = true; const s = player.getState(); drawTime(+line.value, s?.duration || 0); });
line.addEventListener('change', () => { held = false; player.seekTo(+line.value); });
const loud = async () => { const v = await playback.getVolume(); if (document.activeElement !== level || !level.matches(':active')) { level.value = Math.pow(v, 3)*100; level.style.setProperty('--at', level.value+'%'); } };
level.addEventListener('input', () => { level.style.setProperty('--at', level.value+'%'); playback.setVolume(Math.cbrt(level.value/100)); });
keys.volume.addEventListener('wheel', e => { e.preventDefault(); level.value = +level.value-Math.sign(e.deltaY)*4; level.dispatchEvent(new Event('input')); }, { passive:false });
// Spotify's own menu for the song, opened at our button.
function songMenu(from) {
  const at = from.getBoundingClientRect(), owner = query('[data-testid^="now-playing-widget"] [data-testid="context-item-link"], [data-testid^="now-playing-widget"] img');
  owner?.dispatchEvent(new MouseEvent('contextmenu', { bubbles:true, cancelable:true, view:window, button:2, buttons:2, clientX:at.left, clientY:at.top-6 }));
}
function keyed(event) {
  if (!stage?.open) return;
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (query('#context-menu, .studio-menu')) return; if (colours.open) colours.close(true); else if (!slate.inert) openStones(false); else close(); return; }
  const page = stage.page;
  if (event.view === page && !/^Arrow/.test(event.key)) document.body.dispatchEvent(new KeyboardEvent('keydown', { key:event.key, code:event.code, keyCode:event.keyCode, which:event.which, ctrlKey:event.ctrlKey, altKey:event.altKey, shiftKey:event.shiftKey, bubbles:true, cancelable:true }));
  else if (event.view !== page && /^Arrow/.test(event.key) && document.activeElement === stage.box && !event.ctrlKey) { event.preventDefault(); page.document.getElementById('scene').dispatchEvent(new page.KeyboardEvent('keydown', { key:event.key, view:page, bubbles:true })); }
}

// ---- The lyrics beside a page --------------------------------------------------------------------------------
const list = make('div', { className:'lines' }), lyricSlab = make('aside', { id:'studio-lyrics', className:'studio-slab', set:{ 'aria-label':'Lyrics' } }, list);
const tabs = make('div', { id:'studio-tabs', className:'studio-switch', set:{ role:'tablist' } }, make('button', { type:'button', textContent:'Lyrics', set:{ role:'tab' }, onclick:() => { openInfo(false); openLyrics(true); } }), make('button', { type:'button', textContent:'About the song', set:{ role:'tab' }, onclick:() => { openLyrics(false, true); openInfo(true); } }));
let sheet = null, sheetOf = '', current = -1, touched = -1e9, tick = 0;
const OTHERS = ['[data-testid="control-button-queue"]', '[data-testid="now-playing-bar"] [aria-describedby="connect-message-nudge"]', '[data-testid="friend-activity-button"]'];
const isLit = b => b && (b.dataset.active === 'true' || b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-expanded') === 'true');
function openLyrics(next, still) {
  if (next) { for (const s of OTHERS) { const b = query(s); if (isLit(b)) b.click(); } openInfo(false); }
  slabs.lyrics = next; if (!next && still) return; slab(); clearInterval(tick); chooseTab(!next);
  if (next) { drawLines(); tick = setInterval(follow, 120); }
}
const infoButton = () => query('[data-testid^="now-playing-widget"] [data-testid="cover-art-button"], [data-testid^="now-playing-widget"] button[aria-pressed]');
// Spotify's own panel about the song may be folded to a strip or not be there at all yet.
async function openInfo(next) {
  S.info(next); chooseTab(next); if (!next) return;
  const cover = infoButton(), panel = () => query('[data-studio-area="slab"] aside');
  for (let i = 0; i < 9; i++) {
    const strip = query('[data-studio-area="slab"] > div:first-child > div > div:last-child > button');
    if (panel()?.getAttribute('aria-label') !== cover?.getAttribute('aria-label')) { if (i%4 === 0) { passing = true; cover?.click(); passing = false; } }
    else if (strip?.offsetWidth) strip.click(); else return;
    await S.wait(110);
  }
}
let passing = false;
const chooseTab = info => tabs.childNodes.forEach((b, i) => b.setAttribute('aria-selected', String(Boolean(i) === info))); chooseTab(false);
async function drawLines() {
  if (!slabs.lyrics) return; const item = song(), uri = item?.uri || '';
  if (sheetOf === uri && list.childElementCount) { follow(true); return; }
  sheetOf = uri; current = -1; sheet = await linesOf(item); if (sheetOf !== uri) return;
  list.replaceChildren(...(sheet ? sheet.lines.map((l, i) => l.text || (sheet.lines[i+1]?.at ?? 0)-l.at > 4000 ? make('button', { type:'button', className:l.text ? '' : 'rest', textContent:l.text || '• • •', disabled:!sheet.timed, onclick:() => { touched = -1e9; player.seekTo(l.at); } }) : make('span')) : [make('p', { textContent:item ? 'No lyrics for this song.' : 'Nothing is playing.' })]));
  list.classList.toggle('still', Boolean(sheet && !sheet.timed)); list.scrollTop = 0; follow(true);
}
function follow(now) {
  if (!slabs.lyrics || !sheet?.timed || document.hidden) return;
  const t = place()+140; let next = -1; for (let i = 0; i < sheet.lines.length && sheet.lines[i].at <= t; i++) next = i;
  if (next === current && now !== true) return;
  list.children[current]?.removeAttribute('aria-current'); current = next; const one = list.children[next]; one?.setAttribute('aria-current', 'true');
  if (performance.now()-touched > 3500 && one) list.scrollTo({ top:one.offsetTop-list.clientHeight*.28, behavior:quiet.matches || now === true ? 'auto' : 'smooth' });
}
for (const type of ['wheel', 'pointerdown', 'touchstart']) list.addEventListener(type, () => { touched = performance.now(); }, { passive:true });

// ---- Links to the rest of the theme ------------------------------------------------------------------------------
Object.assign(S, { coverOf, linesOf, place, clock, song, openStage:open, closeStage:close, sign, button, drawn, bar, press, songMenu, passing:() => passing });
document.body.append(lyricSlab, tabs);
on(document, 'click', event => {
  const pressed = event.target.closest?.('button'); if (!pressed || passing) return;
  const id = pressed.dataset.testid;
  if (id === 'fullscreen-mode-button' && !root.dataset.plain) { event.preventDefault(); event.stopPropagation(); open(); }
  else if (id === 'lyrics-button') { event.preventDefault(); event.stopPropagation(); openLyrics(!slabs.lyrics); }
  else if (slabs.lyrics && OTHERS.some(s => pressed.matches(s))) openLyrics(false);
}, true);
on(window, 'keydown', keyed, true); on(window, 'resize', () => { if (stage?.open) layout(); });
on(document, 'fullscreenchange', () => { mark('full', document.fullscreenElement ? '1' : ''); if (stage && !document.fullscreenElement) { if (!stage.shrinks) close(); stage.shrinks = false; } });
heed(player.getEvents()._emitter, 'update', () => { if (root.dataset.ad && stage?.open) stage.box.hidden = true; else if (stage?.open) { stage.box.hidden = false; show(); tell(); } if (slabs.lyrics) drawLines(); });
heed(playback.getEvents()._emitter, 'volume', loud); loud();
undo.push(S.history.listen(() => { if (stage?.open) close(); }));
undo.push(() => { clearInterval(tick); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); remove(); lyricSlab.remove(); tabs.remove(); slabs.lyrics = false; for (const n of ['stage', 'full', 'plain', 'ink']) mark(n, ''); for (const p of covers.values()) p.then(u => u && URL.revokeObjectURL(u)); });
})();
