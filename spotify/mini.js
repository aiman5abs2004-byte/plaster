// The mini player: a small window of its own that stays on top, and the record that floats on the
// desktop. The window belongs to this page, so it plays through the same connection to Spotify.
(() => {
'use strict';
const S = window.__studioTheme; if (!S) return;
const { make, mark, root, on, heed, undo, service, button, sign, drawn, bar, press, place, clock, song, linesOf } = S, player = S.player, playback = S.playback;
const link = url => (url || '').replace(/^spotify:image:/, 'https://i.scdn.co/image/');
const picture = (item, ...sizes) => { const by = Object.fromEntries((item?.images?.length ? item.images : item?.album?.images || []).map(i => [i.label, i.url])); return link(sizes.map(s => by[s]).find(Boolean) || Object.values(by)[0]); };
const artists = item => (item?.artists || []).map(a => a.name).join(', '), under = item => [artists(item), item?.album?.name].filter(Boolean).join(' — ');
const set = (e, key, value) => { if (e[key] !== value) e[key] = value; };
let look = { tall:false, panel:'' }; try { Object.assign(look, JSON.parse(localStorage.getItem('studio-mini'))); } catch {}
const remember = () => { try { localStorage.setItem('studio-mini', JSON.stringify(look)); } catch {} };

// ---- What the window looks like ---------------------------------------------------------------------
// Its own page can't reach the theme's files, so it gets their text, and the colours and signs of the main window.
let css = '', letters = null;
fetch('/studio/spotify/mini.css?'+S.version).then(r => r.text()).then(text => { css = text; });
const COLOURS = 'wall face tile ash ash-over ash-press on-ash dust unsung sheet sheet-row sheet-edge tint tint-soft tint-press track concrete pale pale-dust hair block'.split(' '), SIGNS = 'play pause back next volume quiet mute lyrics queue more'.split(' ');
function dressed() {
  const now = getComputedStyle(root), stack = getComputedStyle(document.body).fontFamily, names = new Set(stack.split(',').map(n => n.trim().replace(/["']/g, ''))), faces = [];
  for (const sheet of document.styleSheets) { let rules; try { rules = sheet.cssRules; } catch { continue; } if (/xpui/.test(sheet.href || '')) for (const rule of rules) if (rule.type === 5 && names.has(rule.style.getPropertyValue('font-family').replace(/["']/g, ''))) faces.push(rule.cssText); }
  const values = [...COLOURS, ...SIGNS.map(n => 'sign-'+n)].map(n => `--${n}:${now.getPropertyValue('--'+n).trim()};`).join('');
  return `${faces.join('\n')}\n:root{${values}--text:${stack}; font-family:var(--text);}\n${S.coat(css, S.mode)}`;
}

// ---- Its parts --------------------------------------------------------------------------------------------
const image = make('img', { alt:'', draggable:false }), cover = make('button', { type:'button', className:'cover', onclick:() => size(!look.tall), set:{ 'aria-label':'Large cover' } }, image, make('span', { className:'bigger' }, drawn(18, 18, '<path d="M2 7V2h5M16 11v5h-5M2.500 2.500l5 5M15.500 15.500l-5-5"/>')));
const title = make('span'), explicit = make('span', { className:'e', textContent:'E', hidden:true }), by = make('p', { className:'by' }), names = make('div', { className:'names' }, make('p', { className:'title' }, title, explicit), by);
const gone = make('span', { className:'gone' }), left = make('span', { className:'left' }), line = make('input', { className:'line', type:'range', min:0, max:1, step:1, value:0, set:{ 'aria-label':'Song position' } });
const level = make('input', { type:'range', min:0, max:100, step:1, set:{ 'aria-label':'Volume' } }), loudness = make('div', { className:'loudness', hidden:true }, level);
const keys = {
  volume:button('volume', 'Volume', () => { closeMenu(); loudness.hidden = !loudness.hidden; }), more:button('more', 'More', e => openMenu(e.currentTarget, songMenu())),
  back:button('back', 'Previous', () => press('control-button-skip-back')), play:button('play', 'Play', () => press('control-button-playpause')), next:button('next', 'Next', () => press('control-button-skip-forward')),
  lyrics:button('lyrics', 'Lyrics', () => openPanel('lyrics')), queue:button('queue', 'Queue', () => openPanel('queue')) };
const TWIN = { back:'control-button-skip-back', play:'control-button-playpause', next:'control-button-skip-forward' };
const three = make('button', { type:'button', className:'three', textContent:'3D', hidden:!S.helper, onclick:() => openRecord(), set:{ 'aria-label':'Show the floating record', 'data-hint':'Floating record' } });
three.addEventListener('pointerenter', () => { if (!root.dataset.light) loadRecord(); });      // it takes a moment to get ready
const small = button('small', 'Small cover', () => size(false), drawn(16, 14, '<path d="M1 1h14v12H1z"/><path d="M11.500 4v3.500H8M8.500 7l3-3"/>'));
const signs = make('div', { className:'signs' }, button('home', 'Show Spotify', () => { home(); close(); }, drawn(12, 12, '<path d="M7 1h4v4M5 11H1V7M10.500 1.500 7 5M1.500 10.500 5 7" stroke-width="1.300"/>')), button('leave', 'Close', () => close(), drawn(12, 12, '<path d="m1 1 10 10M11 1 1 11" stroke-width="1.300"/>')));
const list = make('div', { className:'list' }), heading = make('span'), clear = make('button', { type:'button', textContent:'Clear', hidden:true, onclick:() => player.clearQueue() });
const switches = [['next', 'Playing Next'], ['past', 'History']].map(([id, name]) => make('button', { type:'button', textContent:name, set:{ role:'tab', 'aria-selected':String(id === 'next') }, onclick:() => { side = id; drawn_ = ''; for (const b of switches) b.setAttribute('aria-selected', String(b.textContent === name)); drawPanel(); } }));
const panel = make('section', { className:'panel' }, make('div', { className:'switch', set:{ role:'tablist' } }, ...switches), make('div', { className:'head' }, heading, clear), list);
const body = [make('div', { className:'drag' }), cover, names, three, small, panel, make('div', { className:'time' }, gone, left), line, make('div', { className:'keys' }, ...Object.values(keys)), signs, loudness];

// ---- The window ---------------------------------------------------------------------------------------------
const TALL = 340, SMALL = 150, FULL = 632, WIDE = 350;
let win = null, clothes = null, beats = 0, opening = false, ticking = 0;
const height = () => look.panel ? FULL : look.tall ? TALL : SMALL;
async function open() {
  if (win || opening) return; opening = true;
  try { win = await window.documentPictureInPicture.requestWindow({ width:WIDE, height:height(), disallowReturnToOpener:true, preferInitialWindowPlacement:false }); }
  catch (problem) { opening = false; console.warn('mini player', problem); return; }
  opening = false; const doc = win.document; clothes = doc.createElement('style');
  clothes.textContent = dressed(); doc.title = 'Mini player'; doc.documentElement.lang = document.documentElement.lang; doc.head.append(clothes); doc.body.append(...body);
  win.addEventListener('resize', fit); win.addEventListener('keydown', keyed); win.addEventListener('pagehide', closed, { once:true }); win.addEventListener('message', heard);
  doc.addEventListener('pointerdown', event => { if (!loudness.hidden && !loudness.contains(event.target) && !keys.volume.contains(event.target)) loudness.hidden = true; if (menu && !menu.contains(event.target)) closeMenu(); }, true);
  doc.addEventListener('contextmenu', event => { event.preventDefault(); const one = event.target.closest?.('.song'); if (one?.item) openMenu(event, rowMenu(one.item)); else if (!event.target.closest?.('.panel, .menu')) openMenu(event, songMenu()); });
  mark('mini', '1'); drawn_ = ''; grow(); fit(); show(); loud(); drawPanel(); beats = 0; ticking = win.setInterval(beat, 250);
}
const close = () => { try { win?.close(); } catch {} };
const turnMode = () => { if (win) S.cross(win.document, () => { clothes.textContent = dressed(); }); };
S.turned.add(turnMode); undo.push(() => S.turned.delete(turnMode));
function closed() { win?.clearInterval(ticking); dropRecord(); closeMenu(); loudness.hidden = true; win = null; mark('mini', ''); for (const part of body) part.remove(); }
const home = () => { try { service('FocusMainWindowAPI').focusMainWindow(); } catch { window.focus(); } };
// While the window is on its way to a new size, the size it still has says nothing.
let target = 0, waits = 0;
function grow() {
  if (!win || win.innerHeight === height()) { target = 0; return; }
  target = height(); clearTimeout(waits); waits = setTimeout(() => { target = 0; fit(); }, 500);
  try { win.resizeTo(win.outerWidth, target+win.outerHeight-win.innerHeight); } catch { target = 0; }
}
// The size decides what is shown, so the window can also simply be pulled larger.
function fit() {
  if (!win) return; const page = win.document.documentElement, wide = win.innerWidth; if (win.innerHeight === target) target = 0; const high = target || win.innerHeight;
  if (look.panel && high < 300) { look.panel = ''; marks(); }
  if (!look.panel) look.tall = high >= 250;
  page.toggleAttribute('data-tall', !look.panel && look.tall); page.toggleAttribute('data-panel', Boolean(look.panel)); if (look.panel) page.setAttribute('data-panel', look.panel);
  page.style.setProperty('--cover', Math.max(60, Math.min(high-156, wide-32, 900))+'px'); showCover(); remember();
}
function size(tall) { look.tall = tall; if (look.panel) { look.panel = ''; marks(); } grow(); fit(); }
const marks = () => { for (const n of ['lyrics', 'queue']) keys[n].setAttribute('aria-pressed', String(look.panel === n)); };
function openPanel(name) { look.panel = look.panel === name ? '' : name; marks(); drawn_ = ''; grow(); fit(); drawPanel(); }

// ---- The song --------------------------------------------------------------------------------------------------
function showCover() {
  const url = picture(song(), ...(look.tall && !look.panel ? ['xlarge', 'large', 'standard'] : ['standard', 'large', 'small']));
  if (image.dataset.url === url) return; image.dataset.url = url;
  if (!url) { image.removeAttribute('src'); return; }
  const next = new Image(); next.src = url; next.decode().catch(() => {}).then(() => { if (image.dataset.url !== url) return; image.src = url; if (!S.quiet.matches) image.animate({ opacity:[.35, 1] }, { duration:200, easing:'linear' }); });
}
function show() {
  if (!win) return; const s = player.getState(), item = s?.item, plays = Boolean(item) && !s.isPaused;
  set(title, 'textContent', item?.name || 'Not playing'); set(by, 'textContent', under(item)); set(explicit, 'hidden', !item?.isExplicit);
  keys.play.firstChild.style.setProperty('--sign', `var(--sign-${plays ? 'pause' : 'play'})`);
  for (const [name, id] of Object.entries(TWIN)) { const twin = bar(id), hint = twin?.getAttribute('aria-label'); keys[name].disabled = !twin || twin.disabled || twin.getAttribute('aria-disabled') === 'true'; if (hint) { keys[name].dataset.hint = hint; keys[name].setAttribute('aria-label', hint); } }
  line.disabled = !item || s.restrictions?.canSeek === false; keys.more.disabled = three.disabled = !item; showCover(); beat(); tellRecord();
}
let held = false;
const drawTime = (now, whole) => { set(gone, 'textContent', clock(now)); set(left, 'textContent', '-'+clock(whole-now)); line.style.setProperty('--at', (whole ? now/whole*100 : 0).toFixed(2)+'%'); };
function beat() {
  const s = player.getState(); if (!win || !s) return; const now = place(s), whole = s.duration || 0;
  if (!held) { line.max = whole || 1; line.value = now; drawTime(now, whole); }
  if (record && (!s.isPaused || beats++%4 === 0)) say({ type:'time', position:now/1000, duration:whole/1000 });
  if (look.panel === 'lyrics') follow();
}
line.addEventListener('input', () => { held = true; drawTime(+line.value, player.getState()?.duration || 0); }); line.addEventListener('change', () => { held = false; player.seekTo(+line.value); });
async function loud() { const v = await playback.getVolume(); if (!level.matches(':active')) { level.value = Math.pow(v, 3)*100; level.style.setProperty('--at', level.value+'%'); } keys.volume.firstChild.style.setProperty('--sign', `var(--sign-${v <= 0 || root.dataset.volume === 'mute' ? 'mute' : v < .7 ? 'quiet' : 'volume'})`); }
level.addEventListener('input', () => { level.style.setProperty('--at', level.value+'%'); playback.setVolume(Math.cbrt(level.value/100)); });
for (const part of [keys.volume, loudness]) part.addEventListener('wheel', event => { event.preventDefault(); level.value = +level.value-Math.sign(event.deltaY)*4; level.dispatchEvent(new Event('input')); }, { passive:false });
function keyed(event) {
  if (event.key === 'Escape') { if (menu) closeMenu(); else if (!loudness.hidden) loudness.hidden = true; else close(); }
  else if (event.key === ' ' && !event.target.closest?.('button')) { event.preventDefault(); press('control-button-playpause'); }
}

// ---- Menus --------------------------------------------------------------------------------------------------------
let menu = null; const closeMenu = () => { menu?.remove(); menu = null; };
function openMenu(from, entries) {
  const again = menu?.from && menu.from === from; closeMenu(); loudness.hidden = true; if (!win || again) return;
  menu = make('div', { className:'menu', set:{ role:'menu' } }, ...entries.filter(Boolean).map(one => one === '-' ? make('hr') : make('button', { type:'button', textContent:one[0], set:{ role:'menuitem' }, onclick:() => { closeMenu(); one[1](); } })));
  menu.from = from; win.document.body.append(menu);
  const at = from.getBoundingClientRect?.(), x = at ? at.left-6 : from.clientX, y = at ? at.top-menu.offsetHeight-6 : from.clientY;
  menu.style.left = Math.max(6, Math.min(x, win.innerWidth-menu.offsetWidth-6))+'px'; menu.style.top = Math.max(6, Math.min(y, win.innerHeight-menu.offsetHeight-6))+'px';
}
const pathOf = uri => '/'+uri.split(':').slice(1).join('/'), visit = uri => { S.go(pathOf(uri)); home(); };
let liked = false; const askLiked = () => { const uri = song()?.uri; if (uri?.startsWith('spotify:track:')) service('LibraryAPI').contains(uri).then(([is]) => { liked = is; }).catch(() => {}); };
function songMenu() {
  const item = song(); if (!item) return [['Show Spotify', home]]; const track = item.uri?.startsWith('spotify:track:'), library = service('LibraryAPI');
  return [track && (liked ? ['Remove from Liked Songs', () => library.remove({ uris:[item.uri] }).then(askLiked)] : ['Add to Liked Songs', () => library.add({ uris:[item.uri] }).then(askLiked)]),
    item.artists?.[0]?.uri && ['Go to Artist', () => visit(item.artists[0].uri)], /^spotify:album:/.test(item.album?.uri || '') && ['Go to Album', () => visit(item.album.uri)],
    track && ['Copy Song Link', () => service('ClipboardAPI').copy('https://open.spotify.com/track/'+item.uri.split(':')[2])], ['Full Screen', () => { home(); S.openStage(); }]];
}
const rowMenu = item => [['Play', () => playRow(item)], side === 'next' && item.uid && item.queued_ && ['Remove from Queue', () => player.removeFromQueue([{ uri:item.uri, uid:item.uid }])],
  item.artists?.[0]?.uri && ['Go to Artist', () => visit(item.artists[0].uri)], /^spotify:album:/.test(item.album?.uri || '') && ['Go to Album', () => visit(item.album.uri)]];

// ---- Queue and lyrics ------------------------------------------------------------------------------------------------
let side = 'next', drawn_ = '', sheet = null, current = -1, touched = -1e9;
const playRow = item => side === 'next' ? player.skipTo({ uri:item.uri, uid:item.uid }) : player.play({ uri:item.uri }, {}, {});
const row = item => { const one = make('button', { type:'button', className:'song', set:{ title:item.name }, ondblclick:() => playRow(item), onkeydown:e => { if (e.key === 'Enter') playRow(item); } }, make('img', { src:picture(item, 'small', 'standard'), alt:'', loading:'lazy', draggable:false }), make('span', {}, make('b', { textContent:item.name }), make('small', { textContent:under(item) })), make('time', { textContent:clock(item.duration?.milliseconds || 0) })); one.item = item; return one; };
async function drawPanel() {
  if (!win || !look.panel) return;
  if (look.panel === 'lyrics') {
    const item = song(), key = 'lyrics '+item?.uri; if (drawn_ === key) return; drawn_ = key; current = -1; const got = await linesOf(item); if (drawn_ !== key) return; sheet = got; list.scrollTop = 0;
    list.classList.toggle('still', Boolean(sheet && !sheet.timed));
    list.replaceChildren(...(sheet ? sheet.lines.map((l, i) => l.text || (sheet.lines[i+1]?.at ?? 0)-l.at > 4000 ? make('button', { type:'button', className:'words', textContent:l.text || '• • •', disabled:!sheet.timed, onclick:() => { touched = -1e9; player.seekTo(l.at); } }) : make('span')) : [make('p', { textContent:item ? 'No lyrics for this song.' : 'Nothing is playing.' })]));
    follow(true); return;
  }
  list.classList.remove('still'); sheet = null; set(heading, 'textContent', side === 'next' ? 'Playing Next' : 'History');
  if (side === 'next') {
    const queue = await Promise.resolve(player.getQueue()).catch(() => null), first = (queue?.queued || []).map(i => ({ ...i, queued_:true })), rest = queue?.nextUp || []; if (!win || look.panel !== 'queue' || side !== 'next') return;
    clear.hidden = !first.length; const all = [...first, ...rest].slice(0, 80), key = 'next '+all.map(i => i.uid || i.uri).join(); if (drawn_ === key) return; drawn_ = key;
    list.replaceChildren(...(all.length ? all.map(row) : [make('p', { textContent:'No upcoming songs.' })]));
  } else {
    clear.hidden = true; const past = await service('PlayHistoryAPI').getContents({ limit:60, offset:0 }).catch(() => ({ items:[] })); if (!win || look.panel !== 'queue' || side !== 'past') return;
    const all = past.items.filter(i => i.type === 'track' || i.type === 'episode').slice(0, 80), key = 'past '+all.map(i => i.uri).join(); if (drawn_ === key) return; drawn_ = key;
    list.replaceChildren(...(all.length ? all.map(row) : [make('p', { textContent:'Nothing played yet.' })]));
  }
}
function follow(now) {
  if (!sheet?.timed) return; const t = place()+140; let next = -1; for (let i = 0; i < sheet.lines.length && sheet.lines[i].at <= t; i++) next = i;
  if (next === current && now !== true) return;
  list.children[current]?.removeAttribute('aria-current'); current = next; const one = list.children[next]; one?.setAttribute('aria-current', 'true');
  if (one && performance.now()-touched > 3500) list.scrollTo({ top:one.offsetTop-list.clientHeight*.3, behavior:S.quiet.matches || now === true ? 'auto' : 'smooth' });
}
for (const type of ['wheel', 'pointerdown']) list.addEventListener(type, () => { touched = performance.now(); }, { passive:true });

// ---- The floating record --------------------------------------------------------------------------------------------------
// A small page of the helper program draws it and sends the pictures to the helper, which shows them
// as a window without edges and takes the mouse. Song, stones and time are told from here.
let record = null, ready = false, wanted = false, told = '';
const say = message => { if (ready) try { record?.contentWindow.postMessage(message, S.helper); } catch {} };
const stones = () => { let finishes = {}; try { finishes = JSON.parse(localStorage.getItem('studio-artwork-finishes')) || {}; } catch {} return 'studio-customization:'+JSON.stringify({ format:localStorage.getItem('studio-format') || 'vinyl', finishes }); };
const begin = () => { const by = win.devicePixelRatio; say({ type:'open', place:[win.screenX*by, win.screenY*by, win.outerWidth*by, win.outerHeight*by] }); };
function openRecord() {
  if (!win || !S.helper || wanted) return; wanted = true; three.setAttribute('aria-busy', 'true'); setTimeout(() => three.removeAttribute('aria-busy'), 6000);
  if (record) { if (ready) { told = ''; tellRecord(); begin(); } } else loadRecord();
}
function loadRecord() {
  if (record || !win || !S.helper) return;
  record = make('iframe', { className:'record', src:S.helper+'/fullscreen-artwork.html?alpha=fast&mini=1#float', tabIndex:-1, set:{ 'aria-hidden':'true' } }); win.document.body.append(record);
}
function dropRecord() { record?.remove(); record = null; ready = wanted = false; told = ''; three.removeAttribute('aria-busy'); }
const asText = url => fetch(url).then(r => r.blob()).then(b => new Promise(done => { const reader = new FileReader(); reader.onload = () => done(reader.result); reader.readAsDataURL(b); })).catch(() => '');
async function tellRecord() {
  if (!record || !ready) return; const s = player.getState(), item = s?.item; if (!item) return;
  say({ type:'playback', playing:!s.isPaused });
  if (told === item.uri) return; told = item.uri; const artwork = await asText(picture(item, 'xlarge', 'large', 'standard')); if (told === item.uri) say({ type:'track', id:item.uri, title:item.name, artwork });
}
function heard(event) {
  if (!record || event.source !== record.contentWindow) return; const message = event.data;
  if (message === 'float-ready') { ready = true; told = ''; say(stones()); tellRecord(); if (wanted) begin(); }
  else if (message === 'mini-sync') say(stones());
  else if (message === 'float-shown') three.removeAttribute('aria-busy');
  else if (message === 'float-closed') { wanted = false; three.removeAttribute('aria-busy'); if (root.dataset.light) dropRecord(); }
  else if (message === 'float-lost') close();      // the helper has gone and has left this window unseen
}

// ---- Links to the rest of the theme --------------------------------------------------------------------------------------------
const toggle = () => win ? close() : open();
Object.assign(S, { openMini:open, closeMini:close }); Object.defineProperty(S, 'mini', { get:() => win, configurable:true });
on(document, 'click', event => {
  const pressed = event.target.closest?.('[data-testid="pip-toggle-button"], [data-testid^="now-playing-widget"] [data-testid="cover-art-button"]');
  if (!pressed || !window.documentPictureInPicture || S.passing?.() || !css) return;
  event.preventDefault(); event.stopPropagation(); toggle();
}, true);
heed(player.getEvents()._emitter, 'update', () => { if (!win) return; show(); askLiked(); drawPanel(); }); heed(playback.getEvents()._emitter, 'volume', () => win && loud()); heed(playback.getEvents()._emitter, 'muted_changed', () => win && loud());
marks(); askLiked(); undo.push(() => { close(); });
})();
