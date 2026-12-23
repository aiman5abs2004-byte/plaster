// The pages behind the Library shelf: recently added, artists and albums. They are made from the
// songs, albums and artists that are saved in Spotify; "Songs" is Spotify's own page.
(() => {
'use strict';
const S = window.__studioTheme; if (!S) return;
const { make, query, pages } = S, library = S.service('LibraryAPI'), CHUNK = 90;
const compare = new Intl.Collator(undefined, { sensitivity:'base', numeric:true, ignorePunctuation:true }).compare;
const link = url => (url || '').replace(/^spotify:image:/, 'https://i.scdn.co/image/');
const cover = images => { const by = Object.fromEntries((images || []).map(i => [i.label, i.url])); return link(by.standard || by.large || images?.[0]?.url); };
const pathOf = uri => '/'+uri.split(':').slice(1).join('/');

// ---- What is saved ---------------------------------------------------------------------------
let songs = [], saved = [], total = -1, newest = '', reading = null;
async function read() {
  const start = await library.getTracks({ offset:0, limit:400 }), first = start.items[0]?.addedAt || '';
  if (start.totalLength === total && first === newest) return;
  let all = start.items;
  while (all.length < start.totalLength) { const next = await library.getTracks({ offset:all.length, limit:400 }); if (!next.items.length) break; all = all.concat(next.items); }
  songs = all; total = start.totalLength; newest = first; kept.clear();
  try { const more = await library.getContents({ offset:0, limit:2000 }); saved = more.items.filter(i => i.type === 'album' || i.type === 'artist'); } catch { saved = []; }
}
const refresh = () => reading ??= read().finally(() => { reading = null; });
const kept = new Map(), once = (name, build) => { if (!kept.has(name)) kept.set(name, build()); return kept.get(name); };
const albums = () => once('albums', () => {
  const found = new Map();
  for (const song of songs) {
    const album = song.album; if (!album?.uri?.startsWith('spotify:album:')) continue;
    const at = Date.parse(song.addedAt) || 0, one = found.get(album.uri);
    if (one) { one.count++; if (at > one.at) one.at = at; } else found.set(album.uri, { uri:album.uri, name:album.name, by:album.artist?.name || song.artists[0]?.name || '', artist:album.artist?.uri || song.artists[0]?.uri, picture:cover(album.images), at, count:1 });
  }
  for (const album of saved) if (album.type === 'album') { const at = Date.parse(album.addedAt) || 0, one = found.get(album.uri); if (one) one.at = Math.max(one.at, at); else found.set(album.uri, { uri:album.uri, name:album.name, by:album.artists?.[0]?.name || '', artist:album.artists?.[0]?.uri, picture:cover(album.images), at, count:0 }); }
  return [...found.values()].sort((a, b) => b.at-a.at);
});
const artists = () => once('artists', () => {
  const found = new Map();
  for (const song of songs) for (const artist of song.artists) { if (!artist.uri?.startsWith('spotify:artist:')) continue; const one = found.get(artist.uri); if (one) one.count++; else found.set(artist.uri, { uri:artist.uri, name:artist.name, count:1, round:true }); }
  for (const artist of saved) if (artist.type === 'artist' && !found.has(artist.uri)) found.set(artist.uri, { uri:artist.uri, name:artist.name, count:0, round:true });
  for (const one of found.values()) one.by = one.count === 1 ? '1 song' : one.count ? one.count+' songs' : 'Artist';
  return [...found.values()].sort((a, b) => compare(a.name, b.name));
});
const LAYERS = [['Today', 0], ['This week', 7], ['This month', 31], ['Last three months', 92]];
function age(at) {
  const day = 864e5, now = new Date(), midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  for (const [name, days] of LAYERS) if (at >= midnight-days*day) return name;
  return at ? String(new Date(at).getFullYear()) : 'Earlier';
}

// ---- Portraits: asked for in batches, remembered as short ids ------------------------------------
const KEY = 'studio-portraits'; let faces = {}; try { faces = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
function* fields(bytes) {       // the fields of a protocol buffer message
  let at = 0; const number = () => { let v = 0, shift = 1; for (;;) { const b = bytes[at++]; v += (b&127)*shift; if (!(b&128)) return v; shift *= 128; } };
  while (at < bytes.length) { const tag = number(), kind = tag&7; if (kind === 0) yield [tag>>>3, number()]; else if (kind === 2) { const size = number(); yield [tag>>>3, bytes.subarray(at, at+size)]; at += size; } else if (kind === 1) at += 8; else if (kind === 5) at += 4; else return; }
}
function portraitOf(bytes) {
  let best = '', off = 1e9;
  for (const [n, group] of fields(bytes)) if ((n === 17 || n === 11) && group.length) for (const [k, image] of n === 17 ? fields(group) : [[1, group]]) if (k === 1 && image.length) {
    let id = '', width = 0; for (const [f, v] of fields(image)) { if (f === 1) id = Array.from(v, b => b.toString(16).padStart(2, '0')).join(''); if (f === 3) width = v > 1e6 ? 0 : v>>1; }
    const far = Math.abs((width || 320)-320); if (id && far < off) { off = far; best = id; } }
  return best;
}
async function portraits(items) {
  const need = items.filter(i => !(i.uri in faces)); if (!need.length) return;
  try {
    const answer = await S.service('MetadataExtensions').fetch(...need.map(i => [i.uri, 8]));
    for (const i of need) { const value = answer[i.uri]?.[8]?.value; faces[i.uri] = value ? portraitOf(value) : ''; }
    const all = Object.entries(faces); if (all.length > 3000) faces = Object.fromEntries(all.slice(-2500));
    localStorage.setItem(KEY, JSON.stringify(faces));
  } catch { for (const i of need) faces[i.uri] ??= ''; }
}

// ---- Cards --------------------------------------------------------------------------------------------
const play = make('button', { type:'button', className:'studio-play', set:{ 'aria-label':'Play' } });
play.addEventListener('click', event => { event.stopPropagation(); const uri = play.closest('.studio-card')?.dataset.uri; if (uri) S.player.play({ uri }, {}, {}); });
function card(item) {
  const img = make('img', { alt:'', loading:'lazy', decoding:'async', draggable:false }); if (item.picture) img.src = item.picture;
  const open = make('button', { type:'button', className:'open', set:{ 'aria-label':item.by ? `${item.name}, ${item.by}` : item.name } }, img);
  const one = make('div', { className:'studio-card'+(item.round ? ' round' : '') }, make('div', { className:'picture' }, open), make('div', { className:'name', textContent:item.name, title:item.name }), make('div', { className:'by', textContent:item.by }));
  one.dataset.uri = item.uri; one.item = item; one.image = img; return one;
}
function menuOf(item) {
  const list = [['Play', () => S.player.play({ uri:item.uri }, {}, {})], [item.round ? 'Go to artist' : 'Go to album', () => S.go(pathOf(item.uri), null, 'library')]];
  if (item.artist) list.push(['Go to artist', () => S.go(pathOf(item.artist), null, 'library')]);
  list.push(['Copy link', () => navigator.clipboard.writeText('https://open.spotify.com'+pathOf(item.uri)).catch(() => {})]); return list;
}
let menu = null; const closeMenu = () => { menu?.remove(); menu = null; };
function openMenu(x, y, list) {
  closeMenu(); menu = make('div', { className:'studio-menu', set:{ role:'menu' } }, ...list.map(([name, act]) => make('button', { type:'button', textContent:name, set:{ role:'menuitem' }, onclick:() => { closeMenu(); act(); } })));
  document.body.append(menu); menu.style.left = Math.min(x, innerWidth-menu.offsetWidth-8)+'px'; menu.style.top = Math.min(y, innerHeight-menu.offsetHeight-8)+'px'; menu.firstChild.focus({ preventScroll:true });
}
S.on(document, 'pointerdown', e => { if (menu && !menu.contains(e.target)) closeMenu(); }, true); S.on(window, 'keydown', e => { if (e.key === 'Escape') closeMenu(); }); S.on(window, 'blur', closeMenu); S.undo.push(closeMenu);

// ---- A page: heading, filter, order, and the cards in portions as you scroll -------------------------------
const SORTS = { albums:[['Recent', (a, b) => b.at-a.at], ['Title', (a, b) => compare(a.name, b.name)], ['Artist', (a, b) => compare(a.by, b.by) || compare(a.name, b.name)]], artists:[['Name', (a, b) => compare(a.name, b.name)], ['Most songs', (a, b) => b.count-a.count || compare(a.name, b.name)]] };
const order = { albums:0, artists:0 }, places = new Map(); let end = null;
async function show(host, name, title, source, grouped) {
  const step = S.history.location.key, stay = places.get(step); delete host.dataset.ready; host.replaceChildren(); host.scrollTop = 0;
  if (total < 0) await refresh(); else refresh().then(() => { if (!kept.size && host.dataset.name === name && !host.hidden) show(host, name, title, source, grouped); });
  if (S.root.dataset.own !== name) return;
  host.dataset.name = name;
  const field = make('input', { type:'text', placeholder:'Filter', spellcheck:false, value:stay?.text || '', set:{ 'aria-label':'Filter '+title.toLowerCase() } }), body = make('div', { className:'cards' }), tools = make('div', { className:'tools' }, field);
  if (SORTS[name]) tools.append(make('div', { className:'studio-switch', set:{ role:'radiogroup', 'aria-label':'Order' } }, ...SORTS[name].map(([label], i) => make('button', { type:'button', textContent:label, set:{ role:'radio', 'aria-checked':String(order[name] === i) }, onclick:event => { order[name] = i; for (const b of event.target.parentNode.children) b.setAttribute('aria-checked', String(b === event.target)); fill(); } }))));
  host.replaceChildren(make('header', {}, make('h1', { textContent:title }), tools), body);
  let list = [], at = 0, group = null, label = '';
  const more = () => {
    const part = list.slice(at, at+CHUNK); at += part.length;
    for (const item of part) { const next = grouped ? age(item.at) : ''; if (!group || next !== label) { label = next; if (grouped) body.append(make('h2', { textContent:label })); group = make('div', { className:'studio-grid' }); body.append(group); } const one = card(item); group.append(one); if (item.round) one.wants = true; }
    const round = part.filter(i => i.round); if (round.length) portraits(round).then(() => { for (const one of body.querySelectorAll('.studio-card')) if (one.wants) { const id = faces[one.item.uri]; if (id === undefined) continue; one.wants = false; if (id) one.image.src = 'https://i.scdn.co/image/'+id; else one.classList.add('bare'); } });
    if (at < list.length) end.observe(foot); else end.unobserve(foot);
  };
  const foot = make('div', { className:'foot' });
  function fill() {
    const text = field.value.trim().toLowerCase(), all = source(); list = text ? all.filter(i => i.name.toLowerCase().includes(text) || i.by?.toLowerCase().includes(text)) : all; if (SORTS[name]) list = [...list].sort(SORTS[name][order[name]][1]);
    at = 0; group = null; label = ''; body.replaceChildren(); more(); if (!list.length) body.append(make('p', { textContent:text ? 'Nothing here by that name.' : 'Nothing saved yet.' }));
  }
  end?.disconnect(); end = new IntersectionObserver(seen => { if (seen.some(e => e.isIntersecting)) more(); }, { root:host, rootMargin:'900px' });
  host.append(foot); let pause = 0; field.addEventListener('input', () => { clearTimeout(pause); pause = setTimeout(() => { fill(); host.scrollTop = 0; }, 90); }); fill();
  if (stay?.top) { while (body.offsetHeight < stay.top+host.clientHeight && at < list.length) more(); host.scrollTop = stay.top; }
  host.onscroll = () => places.set(step, { top:host.scrollTop, text:field.value }); host.dataset.ready = name;
}
const host = query('#studio-page');
host.addEventListener('click', event => { const one = event.target.closest('.studio-card'); if (one && !event.target.closest('.studio-play')) S.go(pathOf(one.dataset.uri), one.querySelector('.picture'), 'library'); });
host.addEventListener('contextmenu', event => { const one = event.target.closest('.studio-card'); if (one) { event.preventDefault(); openMenu(event.clientX, event.clientY, menuOf(one.item)); } });
const lend = event => { const one = event.target.closest?.('.studio-card .picture'); if (one && play.parentNode !== one) one.append(play); };
host.addEventListener('pointerover', lend); host.addEventListener('focusin', lend);
pages['recently-added'] = h => show(h, 'recently-added', 'Recently added', albums, true);
pages.albums = h => show(h, 'albums', 'Albums', albums, false);
pages.artists = h => show(h, 'artists', 'Artists', artists, false);
S.openMenu = openMenu; S.closeMenu = closeMenu; S.undo.push(() => end?.disconnect());
const idle = window.requestIdleCallback || (f => setTimeout(f, 2500)); idle(() => { if (total < 0) refresh().catch(() => {}); }, { timeout:9000 });
})();
