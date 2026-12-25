// Plaster and concrete for Spotify. The helper program hands this file to Spotify's own window.
(() => {
'use strict';
window.__studioTheme?.stop();
const root = document.documentElement, BASE = '/studio/plaster/';
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const undo = [];      // what has to be taken back when the theme goes
const make = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); for (const [k, v] of Object.entries(props.set || {})) e.setAttribute(k, v); e.append(...inside); return e; };

// ---- The plasters --------------------------------------------------------------------------
// One plaster for the whole app: these pages, the room of the full-screen player and the mini player. The
// room's own page keeps the choice under the same name (gallery.js). Until somebody chooses, Windows does.
const plasters = window.plasterColours, isMode = plasters.has, night = matchMedia('(prefers-color-scheme: dark)');
const chosenMode = () => { try { const kept = localStorage.getItem('studio-mode'); return isMode(kept) ? kept : null; } catch { return null; } };
// What the player's room is: the page of the player keeps the same note.
const isRoom = id => plasters.rooms.includes(id), keptRoom = name => { try { const kept = localStorage.getItem(name); return isRoom(kept) ? kept : null; } catch { return null; } }, themed = new Set();
let theme = keptRoom('studio-theme') || plasters.rooms[0];
// `next` is a room, or a theme with stages: then it is the stage that was chosen last.
function chooseTheme(next) {
  const stages = plasters.themes.find(one => one.id === next)?.stages, last = keptRoom('studio-stage'); if (stages) next = stages.some(one => one.id === last) ? last : stages[0].id;
  if (!isRoom(next)) return; theme = next; try { localStorage.setItem('studio-theme', next); if (plasters.themeOf(next).stages) localStorage.setItem('studio-stage', next); } catch {} for (const tell of themed) tell(next);
}
let mode = chosenMode() || (night.matches ? 'dark' : 'light'), worn = mode, turns = false, turnLater = 0;
const turned = new Set();       // the player and the mini player hear here that the pages have changed
// Every piece of plaster there is as a picture for each colour. The others are only loaded when they are needed.
const pieces = { [mode]:[] }, address = (name, mode) => `${BASE}${mode === 'light' ? '' : mode+'/'}${name}.png`;
function piece(className, name, width) { const img = make('img', { className, alt:'', src:address(name, mode) }); img.dataset.piece = name; if (width) img.style.width = width+'px'; pieces[mode].push(img); return img; }
const piecesFor = mode => pieces[mode] ||= pieces[worn].map(old => { const img = old.cloneNode(); img.src = address(old.dataset.piece, mode); return img; });
const settle = images => Promise.race([Promise.allSettled(images.map(img => img.decode())), wait(900)]), lacking = images => images.some(img => img.complete && !img.naturalWidth);
function wear(next) {
  if (next !== worn) { const from = pieces[worn]; piecesFor(next).forEach((img, i) => from[i].replaceWith(img)); worn = next; }
  recoat(); for (const tell of turned) tell(next);
}
// A coloured plaster wears the rules of the white or the dark one, with every grey in them cast in its own
// colour. Only the colours of warnings stay as they are.
const coat = (css, id) => !plasters.of(id)?.ramp ? css : css.replace(/--(?:alarm|notice):[^;]*|(#|%23)([\da-f]{2})([\da-f]{2})([\da-f]{2})(?=(?:[\da-f]{2})?\b)|(--(?:ink|ink-2|over|page-ink|page-ink-2|rgb-[\w-]+):)(\d+) (\d+) (\d+)/gi, (all, sign, r, g, b, name, x, y, z) =>
  sign ? sign+plasters.tint(id, [r, g, b].map(c => parseInt(c, 16))).map(c => c.toString(16).padStart(2, '0')).join('').toUpperCase() : name ? name+plasters.tint(id, [+x, +y, +z]).join(' ') : all);
const BAR = BASE+'bar.png', barOf = id => plasters.of(id).ramp ? `${BASE}${id}/bar.png` : BAR;
let rules = '', dressedAs = '';
function recoat() {
  mark('mode', plasters.dark(worn) ? 'dark' : 'light');
  if (rules && dressedAs !== worn) { dressing.replaceSync(coat(rules, worn).replace(BAR, barOf(worn))); dressedAs = worn; }
}
// Whatever fades by itself would come after the rest. The player has its own time for the inks of its room.
function hold(ms) { const still = make('style', { textContent:'*:not(#studio-stage, #studio-stage *), ::before, ::after { transition:none !important; }' }); root.append(still); setTimeout(() => still.remove(), ms); return still; }
// A window as it was fades into the window as it is.
function cross(doc, change) {
  if (quiet.matches || doc.hidden || root.dataset.light || !doc.startViewTransition) return change();
  const fade = doc.startViewTransition(change); fade.ready.catch(() => {}); return fade.finished.catch(() => {});
}
// One turn ends before the next begins, so however fast somebody presses, the window never flashes.
async function turnPages() {
  clearTimeout(turnLater); if (turns) return; turns = true;
  while (root.dataset.mode && worn !== mode) {
    const next = mode, images = piecesFor(next);
    await settle([...images, make('img', { src:barOf(next) })]);
    if (next !== mode) continue;
    if (!root.dataset.mode) break;
    if (lacking(images)) { delete pieces[next]; mode = worn; break; }      // without its pictures the wall would lose its words
    const change = () => { hold(120); wear(next); }, began = performance.now();
    if (root.dataset.stage) change(); else await cross(document, change);
    await wait(began+420-performance.now());
  }
  turns = false;
}
function follow(next=mode, later=0) { mode = next; clearTimeout(turnLater); if (later) { piecesFor(next); turnLater = setTimeout(turnPages, later); } else turnPages(); }
function chooseMode(next, later) { try { localStorage.setItem('studio-mode', next); } catch {} follow(next, later); }

// ---- Spotify's own services ---------------------------------------------------------
function findPlatform() {
  const main = document.getElementById('main'), key = main && Object.keys(main).find(k => k.startsWith('__reactContainer')), stack = key ? [main[key]] : [];
  while (stack.length) {
    const fiber = stack.pop();
    if (!fiber) continue;
    const value = fiber.memoizedProps?.value;
    if (value && typeof value === 'object' && typeof value.getRegistry === 'function' && typeof value.getHistory === 'function') return value;
    if (fiber.sibling) stack.push(fiber.sibling);
    if (fiber.child) stack.push(fiber.child);
  }
}
let platform, history;
const service = name => { const registry = platform.getRegistry(), key = [...registry._map.keys()].find(k => (k.description ?? k) === name); return key && registry.resolve(key); };

// ---- Fixed colours -----------------------------------------------------------------------
// Most of Spotify's colours are variables, and theme.css gives those. The rest are written into
// its style sheets as fixed white, greys and green. Every such rule gets a twin with the same
// selector and the matching colour of the plaster; twins come later, so they win.
const twins = new Map();
const INKS = /^(color|fill|stroke|caret-color|text-decoration-color|-webkit-text-fill-color)$/, FACES = /^background(-color|-image)?$/, LINES = /^(border|outline|column-rule).*color$/;
const [ASH, DUST, ON, WALL, FACE, TILE, LOW, HIGH, MID, LINE] = ['ink', 'ink-2', 'rgb-on', 'rgb-wall', 'rgb-face', 'rgb-tile', 'rgb-low', 'rgb-high', 'rgb-mid', 'rgb-line'].map(name => `var(--${name})`);
const COLOUR = /rgba?\([^()]*\)|#[0-9a-f]{3,8}\b|\b(?:white|black)\b/gi;
function read(text) {
  if (/^white$/i.test(text)) return [255, 255, 255, 1];
  if (/^black$/i.test(text)) return [0, 0, 0, 1];
  if (text[0] === '#') { const h = text.length < 6 ? text.slice(1).replace(/./g, c => c+c) : text.slice(1); return [0, 2, 4, 6].map((at, i) => { const v = parseInt(h.slice(at, at+2) || 'ff', 16); return i === 3 ? v/255 : v; }); }
  const parts = text.match(/[\d.]+%?/g); if (!parts || parts.length < 3) return null;
  return [0, 1, 2, 3].map(i => parts[i] === undefined ? 1 : parts[i].endsWith('%') ? parseFloat(parts[i])/100*(i < 3 ? 255 : 1) : +parts[i]);
}
const say = (rgb, a=1) => typeof rgb === 'string' ? a >= .995 ? `rgb(${rgb})` : `rgb(${rgb} / ${+a.toFixed(3)})` : a >= .995 ? `rgb(${rgb.join(', ')})` : `rgba(${rgb.join(', ')}, ${+a.toFixed(3)})`;
function turn(text, kind, fades, veil, dot) {
  const c = read(text); if (!c || c.some(Number.isNaN) || c[3] === 0) return text;
  const [r, g, b, a] = c, high = Math.max(r, g, b), low = Math.min(r, g, b), light = (high+low)/510, colourful = (high-low)/255;
  const green = g === high && g > r*1.5 && g > b*1.25 && colourful > .25;
  if (b === high && b > 190 && r < 100 && (kind === 'line' || dot)) return say(ASH, a);      // Spotify's blue: a ring around what has the focus, a dot on what is new
  if (colourful > .1 && !green) return text;
  if (green) return say(ASH, a);
  if (kind === 'ink') return light > .84 ? a < .95 && a > .45 ? say(DUST) : say(ASH, a) : light > .45 ? say(DUST, a) : light < .22 ? say(ON, a) : say(MID, a);
  if (kind === 'line') return light > .84 ? say(ASH, a) : light > .3 ? say(LINE, a) : a < .95 ? text : say(LOW);
  if (a < .95) return light > .5 ? a < .6 ? `rgb(var(--over) / calc(var(--over-by) * ${+(a*.45+.03).toFixed(3)}))` : say(ASH, a) : fades ? say(WALL, a) : veil && light < .1 && a > .4 ? say([21, 22, 23], a*.55) : text;      // a veil of black over a picture stays, over the whole window it is thin
  return light < .085 ? say(WALL) : light < .13 ? say(FACE) : light < .3 ? say(TILE) : light < .6 ? say(LOW) : light > .84 ? say(ASH) : say(HIGH);
}
function kindOf(name) {
  if (INKS.test(name)) return 'ink'; if (FACES.test(name) || name === 'background') return 'face'; if (LINES.test(name) || /^(border|outline)(-(top|right|bottom|left|block|inline)(-(start|end))?)?$/.test(name)) return 'line'; if (name === 'box-shadow') return 'shadow';
  if (name.startsWith('--') && !name.startsWith('--encore')) return /bg|back|surface|face|gradient|overlay/i.test(name) ? 'face' : /border|divider|line|track|outline/i.test(name) ? 'line' : /shadow/i.test(name) ? 'shadow' : 'ink';
}
// A written colour in a longhand, or in the shorthand it came from when that holds a variable.
const WHOLE = [[/^background-/, 'background'], [/^border-(top|right|bottom|left)-color$/, 'border'], [/^outline-/, 'outline']];
function written(style, name) {
  const value = style.getPropertyValue(name);
  if (value) return [name, value];
  for (const [part, whole] of WHOLE) if (part.test(name)) { const v = style.getPropertyValue(whole); if (v) return [whole, v]; }
  return null;
}
const ROUND = 'border-radius:0', corner = /^border-(top|bottom|start|end)-(left|right|start|end)-radius$/;
function twinOf(rules) {
  let out = '';
  for (const rule of rules) {
    if (rule.selectorText !== undefined && rule.style) {
      let body = '';
      if (!/encore-[a-z-]+-(set|theme)\b(?!.*[ >.])/.test(rule.selectorText)) {
        const done = new Set();
        for (const longhand of rule.style) {
          if (corner.test(longhand)) { if (!done.has(ROUND)) { done.add(ROUND); const v = rule.style.getPropertyValue(longhand); if (!/^0(px)?$/.test(v)) body += `${ROUND}${rule.style.getPropertyPriority(longhand) ? '!important' : ''};`; } continue; }
          const kind = kindOf(longhand); if (!kind) continue;
          const found = written(rule.style, longhand); if (!found || done.has(found[0])) continue;
          const [name, value] = found; done.add(name);
          if (value.length > 1500 || (name === 'background-image' && !value.includes('gradient'))) continue;
          let next;
          if (kind === 'shadow' && !value.includes('inset') && /\b([89]|[1-9]\d+)px/.test(value)) next = 'var(--lies)';      // a picture lies on the wall, it does not float
          else {
            const stops = kind === 'face' && value.includes('gradient') ? value.match(COLOUR) || [] : [];
            const fades = stops.some(c => { const v = read(c); return v && v[3] > .95 && Math.max(v[0], v[1], v[2]) < 50; });
            const dot = /::?(before|after)$/.test(rule.selectorText) || parseFloat(rule.style.width) <= 12;
            next = value.replace(COLOUR, c => turn(c, kind === 'shadow' ? 'line' : kind, fades, rule.style.position === 'fixed', dot));
          }
          if (next !== value) body += `${name}:${next}${rule.style.getPropertyPriority(longhand) ? '!important' : ''};`;
        }
      }
      if (rule.cssRules?.length) body += twinOf(rule.cssRules);
      if (body) out += `${rule.selectorText}{${body}}\n`;
      if (rule.style.position === 'sticky') out += `#main-view :is(${rule.selectorText}){position:relative!important;inset:auto!important;background:none!important;box-shadow:none!important}\n`;      // no strip stays behind while a page scrolls
    } else if (rule.cssRules?.length && !(rule instanceof CSSKeyframesRule)) {
      const inside = twinOf(rule.cssRules);
      if (inside) out += `${rule.cssText.slice(0, rule.cssText.indexOf('{'))}{${inside}}\n`;
    }
  }
  return out;
}
// Reading all these rules takes a slow PC a third of a second, and they only change with Spotify
// itself, so the result is kept. MIX goes up whenever the code above gives other colours.
const MIX = 5, KEPT = 'studio-twins', edition = `${navigator.userAgent.match(/Spotify\/[\d.]+/)?.[0]} ${MIX}`;
let kept = null, keeping = 0; try { kept = JSON.parse(localStorage.getItem(KEPT)); } catch {} if (kept?.edition !== edition) kept = { edition, texts:{} };
const keepTwins = () => { try { localStorage.setItem(KEPT, JSON.stringify(kept)); } catch {} };
function twinText(sheet, rules) {
  const name = sheet.href && `${sheet.href.split('/').pop()} ${rules.length}`;
  if (!name) return twinOf(rules);
  if (kept.texts[name] === undefined) { kept.texts[name] = twinOf(rules); clearTimeout(keeping); keeping = setTimeout(keepTwins, 4000); }
  return kept.texts[name];
}
// The theme's own style and the twins stand behind all of Spotify's sheets, whenever those arrive.
const dressing = new CSSStyleSheet(), ours = new Set([dressing]);
const adopt = () => { document.adoptedStyleSheets = [...document.adoptedStyleSheets.filter(s => !ours.has(s)), dressing, ...twins.values()]; };
function recolour() {
  let added = false;
  for (const sheet of document.styleSheets) {
    const owner = sheet.ownerNode;
    if (twins.has(owner) || !owner) continue;
    let rules; try { rules = sheet.cssRules; } catch { continue; }
    if (!rules.length) continue;
    const text = twinText(sheet, rules), twin = new CSSStyleSheet();
    if (text) twin.replaceSync(text);
    ours.add(twin); twins.set(owner, twin); added = true;
  }
  for (const owner of twins.keys()) if (!owner.isConnected) { twins.delete(owner); added = true; }
  if (added) adopt();
}let foreign = [];

// ---- The wall and the row of words ---------------------------------------------------------
const WORDS = [['home', 'Home', 143], ['new', 'New', 121], ['radio', 'Radio', 152], ['library', 'Library', 193], ['playlists', 'Playlists', 222], ['search', 'Search', 182]];
const PLACES = { home:'/', new:'/genre/0JQ5DAqbMKFz6FAsUtgAab', radio:'/section/0JQ5DAnM3wGh0gz1MXnu4h', playlists:'/studio/playlists', search:'/search' };
const WORD_OF = [[/^\/$/, 'home'], [/^\/genre\/0JQ5DAqbMKFz6FAsUtgAab/, 'new'], [/^\/section\/0JQ5DAnM3wGh0gz1MXnu(4h|3R)/, 'radio'], [/^\/studio\/playlists/, 'playlists'], [/^\/(studio|collection)\b/, 'library'], [/^\/search\b/, 'search']];
const mark = (name, value) => { if (value === undefined || value === '') delete root.dataset[name]; else if (root.dataset[name] !== value) root.dataset[name] = value; };
const wait = ms => new Promise(done => setTimeout(done, ms));
const query = (selector, within=document) => within.querySelector(selector);
const wall = make('div', { id:'studio-wall', set:{ 'aria-hidden':'true' } }, piece('page-break', 'page-break'), piece('shelf-break', 'shelf-break'));
function cast(name, label, width, folder, press) {      // a word of plaster: pale, and ash when it is chosen
  const button = make('button', { type:'button', set:{ 'aria-label':label, 'data-word':name } });
  button.append(...['cast', 'ash', 'shade'].map(kind => piece(kind, `${folder}-${kind === 'cast' ? '' : 'ash-'}${name}`, width)));
  button.addEventListener('click', () => press(name, button));
  return button;
}
const inRow = (id, label, width, press) => { const b = cast(id, label, width, 'word', press); b.style.width = width-4+'px'; return b; };
const colourSign = inRow('colour', 'Theme and colour', 84, () => colourMenu.toggle()), hint = make('div', { id:'studio-hint', textContent:'Theme and colour', set:{ 'aria-hidden':'true' } });
const colourMenu = plasterMenu(colourSign, id => chooseMode(id), box => { const at = colourSign.getBoundingClientRect(); box.style.left = Math.max(8, Math.min(at.left, innerWidth-box.offsetWidth-8))+'px'; box.style.top = at.bottom+2+'px'; });
const rail = make('nav', { id:'studio-rail', set:{ 'aria-label':'Pages' } }, ...WORDS.map(([id, label, width]) => inRow(id, label, width, pressWord)), colourSign);
const SHELF = [['recently-added', 'Recently added', 857], ['artists', 'Artists', 449], ['albums', 'Albums', 456], ['songs', 'Songs', 397]];
const shelf = make('nav', { id:'studio-shelf', set:{ 'aria-label':'Library' } }, ...SHELF.map(([id, label, width]) => cast(id, label, width, 'shelf', pressShelf)),
  make('button', { type:'button', className:'back', textContent:'Back', onclick:() => openShelf(false) }));
const ownPage = make('section', { id:'studio-page' });
// The menu with the theme and the colours. The sign at the end of the words opens it, and so does the key in the
// player. It stays open while somebody tries one colour after another; a click beside it, Escape or the button closes it.
function plasterMenu(opener, choose, place) {
  const item = (group, one, art, press) => make('button', { type:'button', tabIndex:-1, onclick:press, set:{ role:'menuitemradio', 'data-group':group, 'data-id':one.id } }, art, make('span', { textContent:one.name }));
  const chip = one => { const i = make('i'), [wall, facet] = one.dark ? ['#4C4A48', '#7E7C79'] : ['#EEEDEA', '#CFCECA']; i.style.background = coat(`linear-gradient(118deg, ${facet} 0 38%, ${wall} 39%)`, one.id); return i; };
  const SIGNS = { globe:'M 6 15 A 8.6 8.6 0 1 1 22 15 Z M 6.4 8.2 V 9.2 H 21.6 V 8.2 Z M 5.7 11.6 V 12.6 H 22.3 V 11.6 Z M 3 16.3 H 25 L 23.4 18.4 H 4.6 Z', building:'M 11 18 V 4.5 L 13.4 3.2 V 1 H 14.6 V 3.2 L 17 4.5 V 18 Z M 12.4 6 V 9.6 H 15.6 V 6 Z M 12.4 11 V 14.6 H 15.6 V 11 Z M 2 18 V 8 H 9.6 V 18 Z M 3.4 9.6 V 13.2 H 8.2 V 9.6 Z M 18.4 18 V 6 H 26 V 18 Z M 19.8 7.6 V 12.4 H 24.6 V 7.6 Z', shards:'M4 17 9 5l4-3 2 5-5 11zM16 18l4-9 5-3-2 7-4 5z', dj:'M 1 4 H 27 V 17 H 1 Z M 3 10.5 A 4 4 0 0 0 11 10.5 A 4 4 0 0 0 3 10.5 Z M 17 10.5 A 4 4 0 0 0 25 10.5 A 4 4 0 0 0 17 10.5 Z M 13 6 V 15 H 15 V 6 Z M 6 10.5 A 1 1 0 0 1 8 10.5 A 1 1 0 0 1 6 10.5 Z M 20 10.5 A 1 1 0 0 1 22 10.5 A 1 1 0 0 1 20 10.5 Z',
    'dj-2026':'M2 18V10H7V5H11A3 3 0 0 1 17 5H21V10H26V18zM11 18V11A3 3 0 0 1 17 11V18zM4 18V14.5A1.75 1.75 0 0 1 7.5 14.5V18zM20.5 18V14.5A1.75 1.75 0 0 1 24 14.5V18z', 'dj-2018':'M 14 18 L 11 18 11 16 2 9 A 4 4 0 0 1 6 4.5 A 4.6 4.6 0 0 1 14 2 A 4.6 4.6 0 0 1 22 4.5 A 4 4 0 0 1 26 9 L 17 16 17 18 Z M 13.4 15 L 13.4 5 14.6 5 14.6 15 Z M 11.6 14.6 L 7.4 7.2 8.5 6.6 12.7 14.2 Z M 16.4 14.6 L 20.6 7.2 19.5 6.6 15.3 14.2 Z' };
  const sign = id => { const i = make('i', { className:'gem' }); i.innerHTML = `<svg viewBox="0 0 28 20"><path fill-rule="evenodd" d="${SIGNS[id]}"/></svg>`; return i; };
  const group = (title, ...items) => make('div', { set:{ role:'group', 'aria-label':title } }, make('h3', { textContent:title, set:{ 'aria-hidden':'true' } }), make('div', {}, ...items));
  const box = make('section', { className:'studio-plasters', inert:true, set:{ role:'menu', 'aria-label':'Theme and colour' } },
    group('Theme', ...plasters.themes.map(one => item('theme', one, sign(one.id), () => { chooseTheme(one.id); show(); }))),
    ...plasters.themes.filter(one => one.stages).map(one => { const row = group('Stage', ...one.stages.map(stage => item('stage', stage, sign(stage.id), () => { chooseTheme(stage.id); show(); }))); row.dataset.of = one.id; return row; }), group('Colour', ...plasters.list.map(one => item('colour', one, chip(one), () => { choose(one.id); show(); }))));
  const buttons = [...box.querySelectorAll('button')], now = { theme:() => plasters.themeOf(theme).id, stage:() => theme, colour:() => mode };
  const show = () => { for (const row of box.querySelectorAll('[data-of]')) row.hidden = row.dataset.of !== now.theme(); for (const b of buttons) b.setAttribute('aria-checked', String(b.dataset.id === now[b.dataset.group]())); };
  const beside = event => { if (!box.contains(event.target) && !opener.contains(event.target)) menu.close(); };
  const menu = { box, show, get open() { return !box.inert; },
    toggle() { box.inert ? menu.start() : menu.close(); },
    start() { show(); box.inert = false; place?.(box); box.dataset.open = '1'; opener.setAttribute('aria-expanded', 'true'); buttons.find(b => b.dataset.id === mode).focus({ preventScroll:true }); document.addEventListener('pointerdown', beside, true); },
    close(back) { if (box.inert) return; if (back || box.contains(document.activeElement)) opener.focus({ preventScroll:true }); box.inert = true; delete box.dataset.open; opener.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', beside, true); } };
  opener.setAttribute('aria-haspopup', 'menu'); opener.setAttribute('aria-expanded', 'false');
  box.addEventListener('keydown', event => {      // Spotify has its own meaning for most of these keys
    const items = buttons.filter(b => !b.parentElement.parentElement.hidden), at = items.indexOf(document.activeElement), step = { ArrowRight:1, ArrowLeft:-1, ArrowDown:2, ArrowUp:-2, Home:-at, End:items.length-1-at }[event.key];
    if (event.key === 'Escape' || event.key === 'Tab') menu.close(true); else if (step !== undefined) items[Math.max(0, Math.min(items.length-1, at+step))].focus({ preventScroll:true }); else if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.key !== 'Enter' && event.key !== ' ') event.preventDefault(); event.stopPropagation();
  });
  undo.push(() => document.removeEventListener('pointerdown', beside, true));
  return menu;
}
let word = 'home', own = '';
function ink(next) { word = next; mark('word', next); for (const b of rail.children) b.dataset.word === next ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); }

// ---- From page to page ---------------------------------------------------------------------
// The old page fades, the new one waits until it has something to show, and then grows out of the
// word that was pressed. Pages opened in another way rise a little instead.
const EASE = 'cubic-bezier(.16, 1, .3, 1)', mainView = () => document.getElementById('main-view'), panel = () => document.getElementById('Desktop_LeftSidebar_Id');
const shown = () => own === 'playlists' ? panel() : own ? ownPage : mainView();
const words = new Map(), pages = {};       // words: the chosen word at every step of the history; pages: what library.js draws
let turning = 0, pressed = null, hidden = [];
const looks = () => { const main = query('#main-view main'), first = main?.firstElementChild; return { first, head:main && query('h1, h2', main)?.textContent, waits:!first || first.dataset.testid === 'loading-page' }; };
async function settled(old, most) {
  const t0 = performance.now(); let since = 0;
  for (;;) {
    const now = performance.now(), page = looks();
    if (own && own !== 'playlists') { if (ownPage.dataset.ready === own) return; }
    else if (own === 'playlists') { if (library().wide && query('[role="row"], [role="listbox"] img', panel())) return; }
    else if (!page.waits && page.head && root.dataset.picture !== 'loads' && (page.first !== old.first || page.head !== old.head)) {
      since ||= now; const pictures = [...query('#main-view main').getElementsByTagName('img')].slice(0, 10);
      if (now-since > 260 || pictures.length && pictures.every(i => i.complete)) return;
    }
    if (now-t0 > most) return;
    await wait(16);
  }
}
function fade(page, to, ms) { const from = +getComputedStyle(page).opacity; const a = page.animate({ opacity:[from, to] }, { duration:ms, easing:'linear', fill:'forwards' }); hidden.push([page, a]); return a; }
function unhide() { for (const [, a] of hidden.splice(0)) a.cancel(); }
async function turnPage(old, from, side) {
  const my = ++turning, most = word === 'search' ? 1500 : 900;
  if (quiet.matches || document.hidden) { unhide(); return; }
  await wait(0); const page = shown();
  if (page) fade(page, 0, from ? 1 : 110);
  await settled(old, most); if (my !== turning) return;
  unhide(); if (!page) return;
  page.animate({ opacity:[0, 1] }, { duration:240, easing:'linear' });
  if (root.dataset.light) return;
  const box = page.getBoundingClientRect(), at = from?.getBoundingClientRect();
  page.style.transformOrigin = at ? `${at.left+at.width/2-box.left}px ${at.top+at.height/2-box.top}px` : '50% 0';
  page.animate({ transform:[at ? `translateX(${side*18}px) scale(.88)` : 'translateY(10px)', 'none'] }, { duration:at ? 420 : 320, easing:EASE });
}
async function go(path, from=null, next=wordOf(path)) {
  const old = shown(), order = WORDS.map(w => w[0]), side = Math.sign(order.indexOf(next)-order.indexOf(word)) || 1;
  if (path === history.location.pathname) { ink(next); openShelf(false); (query('#main-view [data-overlayscrollbars-viewport]') || ownPage).scrollTo({ top:0, behavior:quiet.matches ? 'auto' : 'smooth' }); return; }
  const my = ++turning; ink(next);
  if (!quiet.matches && !document.hidden && old && !root.dataset.shelf) { fade(old, 0, 110); await wait(50); if (my !== turning) return; }
  pressed = { word:next, from, side }; history.push(path);
}
const wordOf = (path, otherwise=word) => WORD_OF.find(([p]) => p.test(path))?.[1] ?? otherwise;
let last = { path:'', first:null, head:'' };
function moved(location, action) {
  const path = location.pathname, before = last, by = pressed; pressed = null;
  const next = by?.word ?? wordOf(path, action === 'POP' ? words.get(location.key) : word) ?? word;
  if (location.key) words.set(location.key, next);
  last = { path, ...looks() };
  const kind = path === '/' ? 'home' : path.split('/')[1];
  if (kind !== 'queue') { mark('page', kind); soon(); mark('results', kind === 'search' && path.length > 8 ? '1' : ''); ink(next); openShelf(false, true); }
  const was = own; own = path.startsWith('/studio/') ? path.slice(8) : ''; if (own && own !== 'playlists' && !pages[own]) { own = was; history.replace('/'); return; } mark('own', own);
  if (was !== own) { if (was === 'playlists' || own === 'playlists') spread(own === 'playlists'); showOwn(); }
  if (kind === 'queue' || action === 'REPLACE' || (kind === 'search' && before.path.startsWith('/search') && !by) || before.path === path) { unhide(); return; }
  turnPage({ first:last.first, head:last.head }, by?.from, by?.side ?? 1);
}
function pressWord(name, button) {
  if (name === 'library') return openShelf(!root.dataset.shelf);
  go(PLACES[name], button, name);
  if (name === 'search') setTimeout(() => query('#global-nav-bar [data-testid="search-input"]')?.focus({ preventScroll:true }), 380);
}
function pressShelf(name, button) { go(name === 'songs' ? '/collection/tracks' : '/studio/'+name, button, 'library'); }
let behind = 'home';
function openShelf(open, still=false) {
  if (open === Boolean(root.dataset.shelf)) return;
  if (open) { behind = word; ink('library'); } else if (!still && !pressed) ink(behind);
  mark('shelf', open ? 'open' : ''); shelf.inert = !open;
  if (open && !quiet.matches) { shelf.animate({ opacity:[0, 1] }, { duration:240, easing:'linear' }); const at = rail.children[3].getBoundingClientRect(); shelf.style.transformOrigin = `${at.left+at.width/2-40}px 0`; shelf.animate({ transform:['scale(.88)', 'none'] }, { duration:420, easing:EASE }); }
}
function showOwn() { ownPage.hidden = !own || own === 'playlists'; if (!ownPage.hidden) pages[own]?.(ownPage); }

// ---- Playlists: Spotify's own library, spread over the whole page -------------------------------
// The buttons for it are found by their place, as their names follow the language.
let folded = false;
function library() {
  const p = panel(), buttons = p ? [...p.querySelectorAll('header button')] : [], narrow = parseInt(p?.style.getPropertyValue('--left-sidebar-width')) < 120;
  return { buttons, narrow, wide:!narrow && buttons.length === 2 };
}
async function spread(open) {
  for (let i = 0; i < 14 && open === (own === 'playlists'); i++) {
    const { buttons, narrow, wide } = library();
    if (open ? wide : !wide) { if (!open && folded) { folded = false; buttons[0]?.click(); } return; }
    if (i) { if (narrow) folded = true; (narrow ? buttons[0] : buttons.at(-1))?.click(); }
    await wait(i ? 140 : 40);
  }
}

// ---- What plays -----------------------------------------------------------------------------------
let player, playback;
function playing() {
  const s = player.getState(); if (!s) return;
  mark('playing', s.item && !s.isPaused ? '1' : '0'); mark('shuffle', s.smartShuffle ? '2' : s.shuffle ? '1' : '0'); mark('repeat', String(+s.repeat || 0));
  mark('ad', s.item?.type === 'ad' || /^spotify:ad:/.test(s.item?.uri || '') ? '1' : ''); slab(); setTimeout(learn, 120);
}
async function loud() { const v = await playback.getVolume(); mark('volume', v <= 0 ? '0' : v < .6 ? '1' : '2'); }

// ---- The slab at the right ---------------------------------------------------------------------------
// It is there only while the queue, the lyrics, the devices or the friends are open.
const slabs = {}; let info = false;
const lit = selector => { const b = query(selector); return Boolean(b) && (b.dataset.active === 'true' || b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-expanded') === 'true'); };
// The button for the friends' panel shows no state of its own, but the panel carries its name.
const friends = () => { const name = query('[data-testid="friend-activity-button"]')?.getAttribute('aria-label'); return Boolean(name) && query('[data-studio-area="slab"] aside')?.getAttribute('aria-label') === name; };
function slab() {
  const next = root.dataset.ad ? 'ad' : slabs.lyrics ? 'lyrics' : lit('[data-testid="control-button-queue"]') ? 'queue' : lit('[data-testid="now-playing-bar"] [aria-describedby="connect-message-nudge"]') ? 'devices' : friends() ? 'friends' : info ? 'playing' : '';
  if ((root.dataset.slab || '') === next) return;
  const opens = !root.dataset.slab; mark('slab', next);
  if (next && opens && !quiet.matches) (next === 'lyrics' ? document.getElementById('studio-lyrics') : query('[data-studio-area="slab"]'))?.animate({ opacity:[0, 1], transform:['translateX(24px)', 'none'] }, { duration:220, easing:EASE });
}

// ---- Parts that Spotify draws again now and then get their marks again -----------------------------------
const inner = new MutationObserver(() => parts());
function parts() {
  const grid = query('[data-testid="root"] > div'); if (!grid) return;
  for (const child of grid.children) {
    if (!child.id) inner.observe(child, { childList:true });
    const area = query(':scope > [data-testid="now-playing-bar"]', child) ? 'bar' : query(':scope > .LayoutResizer__inline-start', child) || child.matches('.LayoutResizer__inline-start') ? 'slab' : query(':scope > #floating-ui-popover-layer, :scope > .VTO__modal-slot', child) ? 'layer' : '';
    if (child.id) continue;
    if (area) { if (child.dataset.studioArea !== area) child.dataset.studioArea = area; } else delete child.dataset.studioArea;
  }
  slab();
}

// ---- An artist's page -----------------------------------------------------------------
// Spotify keeps the picture behind the page and moves it while you scroll. Here it is part of
// the page, so nothing has to be drawn again and it ends below the best known songs.
let picture = '';
const pictureEnd = new ResizeObserver(() => { const block = pictureEnd.block, page = block?.closest('[data-testid="artist-page"]'); if (page) page.style.setProperty('--picture-end', Math.round(block.getBoundingClientRect().bottom-page.getBoundingClientRect().top+26)+'px'); });
function dressArtist() {
  const page = root.dataset.page === 'artist' && query('[data-testid="artist-page"]'), layer = page && query('#main-view .before-scroll-node [data-testid="background-image"]');
  const next = layer ? layer.style.backgroundImage : '', block = next ? query('[data-testid="artist-page"] > div > div:not([data-testid="entity-header"]) > .contentSpacing > div:first-child') : null;
  if (block !== pictureEnd.block) { pictureEnd.disconnect(); pictureEnd.block?.classList.remove('studio-pale'); pictureEnd.block = block; if (block) { block.classList.add('studio-pale'); pictureEnd.observe(block); } }      // without a picture the songs stand on the wall
  if (next === picture) return;
  picture = next; mark('picture', next ? 'loads' : ''); if (!next) return;
  const url = next.slice(next.indexOf('(')+1, next.lastIndexOf(')')).replace(/["']/g, ''), image = new Image(), done = () => { if (picture === next) { root.style.setProperty('--studio-picture', next); mark('picture', '1'); } };
  image.src = url; image.decode().then(done, done);
}
// The large playlists have a banner and no cover. Here they get their cover like all others.
let coverOf = '', cover = '';
function dressCover(main) {
  const head = query('[data-testid="entity-header"]', main), path = history.location.pathname;
  const own = head && [...head.querySelectorAll('img')].find(i => i.offsetWidth > 90);
  if (own && root.dataset.page !== 'artist') { const size = own.offsetWidth+'px'; if (root.style.getPropertyValue('--cover') !== size) root.style.setProperty('--cover', size); } else root.style.removeProperty('--cover');      // small windows get small covers
  if (root.dataset.page !== 'playlist' || !head || own) { mark('cover', own ? '1' : ''); return; }
  if (coverOf !== path) {
    coverOf = path; cover = '';
    service('PlaylistAPI').getMetadata('spotify:playlist:'+path.split('/')[2]).then(data => { const by = Object.fromEntries((data.images || []).map(i => [i.label, i.url])), url = (by.standard || by.large || data.images?.[0]?.url || '').replace(/^spotify:image:/, 'https://i.scdn.co/image/'); if (coverOf === path && url) { cover = url; root.style.setProperty('--studio-cover', `url("${url}")`); mark('cover', 'own'); } }).catch(() => {});
  }
  mark('cover', cover ? 'own' : '');
}
// What style sheets can't know: whether a page's head has a picture, and the plain word for its play
// button. Spotify writes "Play" and the page's name there; the button of the bar has only the word.
let verbs = { play:'Play', pause:'Pause' }; try { Object.assign(verbs, JSON.parse(localStorage.getItem('studio-words'))); } catch {}
function learn() {
  const word = query('[data-testid="control-button-playpause"]')?.getAttribute('aria-label'), kind = root.dataset.playing === '1' ? 'pause' : 'play';
  if (word && verbs[kind] !== word) { verbs[kind] = word; try { localStorage.setItem('studio-words', JSON.stringify(verbs)); } catch {} dress(); }
}
let frame = 0;
function dress() {
  frame = 0; dressArtist();
  const main = query('#main-view main'); if (!main) return;
  dressCover(main);
  if (/^(search|genre|section)$/.test(root.dataset.page)) for (const grid of main.querySelectorAll('[data-testid="grid-container"]')) if (!grid.dataset.studioTiles && query('a > div[style*="background-color"]', grid)) grid.dataset.studioTiles = '1';
  const play = query('[data-testid="action-bar"] [data-testid="play-button"]', main);
  if (play) { const label = play.getAttribute('aria-label') || '', next = verbs.pause && label.startsWith(verbs.pause) ? verbs.pause : verbs.play; if (play.dataset.studioWord !== next) play.dataset.studioWord = next; }
}
const soon = () => { frame ||= document.hidden ? setTimeout(dress, 60) : requestAnimationFrame(dress); };

// ---- The window's own signs ------------------------------------------------------------------------------
// Windows draws them white, which can't be seen on plaster. Ours are ash and lie on the wall; when the
// pointer comes near, a plate of concrete slides under the real ones, so everything they do stays.
const signs = make('div', { id:'studio-signs', set:{ 'aria-hidden':'true' } }), dots = make('div', { id:'studio-dots', set:{ 'aria-hidden':'true' } });
const drawSigns = whole => { signs.innerHTML = `<svg viewBox="0 0 135 34"><path d="M18 17.5h10${whole ? 'M62.5 14.5h7v7h-7zM64.5 14.5v-2h7v7h-2' : 'M63 12.5h9v9h-9z'}M107.5 12.5l9 9M116.5 12.5l-9 9"/></svg>`; }; dots.innerHTML = '<svg viewBox="0 0 40 36"><path d="M10.5 17h0M19 17h0M27.5 17h0"/></svg>';
let near = null;
const strip = high => { try { service('ControlMessageAPI').setTitlebarHeight(high); } catch {} };
// Even while they are hidden, the real ones take every click as high as Spotify's strip is. So it is flat then,
// and the corner belongs to the page: to our signs, or to the buttons of the full screen.
const nativeSigns = on => { try { if (on) strip(36); service('NativeAPI').setWindowButtonsVisibility(on); if (!on) strip(1); } catch {} };
const atSigns = () => near === 'right' || near === 'left';
function approach(x, y) {
  const top = y < 40 && !root.dataset.full, next = top && x > innerWidth-140 ? 'right' : top && x < 58 && !root.dataset.stage ? 'left' : y > innerHeight-72 ? 'bar' : null;
  if (next === near) return;
  near = next; mark('near', next || ''); nativeSigns(atSigns()); clearTimeout(looking); if (atSigns()) looking = setTimeout(where, 250);
}
const leave = () => approach(innerWidth/2, innerHeight/2);
// Over the real ones the page loses sight of the pointer. The helper says where it is: on the page, on a menu
// of Spotify's, or gone, for example up to another screen. Then the plate goes too.
let looking = 0;
async function where() {
  const at = near, here = await fetch('/studio/pointer').then(r => r.ok ? r.text() : '', () => ''); if (near !== at || !atSigns()) return;
  if (!here) leave(); else if (here !== 'menu') { const [x, y] = here.split(' '); approach(x*innerWidth, y*innerHeight); }
  if (near === at) { clearTimeout(looking); looking = setTimeout(where, 250); }
}
// Spotify shows its own again, on a grey plate, each time the window changes its size or comes back.
let whole = false, hiding = []; drawSigns(whole);
function hideSigns() {
  if (document.hidden || root.dataset.full) leave();
  const look = () => { const now = document.hidden ? whole : outerWidth >= screen.availWidth && outerHeight >= screen.availHeight; if (now !== whole) drawSigns(whole = now); nativeSigns(atSigns()); };
  hiding.forEach(clearTimeout); hiding = [60, 250, 900].map(ms => setTimeout(look, ms)); look();
}

// ---- Start and stop ----------------------------------------------------------------------
const on = (target, type, fn, options) => { target.addEventListener(type, fn, options); undo.push(() => target.removeEventListener(type, fn, options)); };
const heed = (emitter, type, fn) => { emitter.addListener(type, fn); undo.push(() => emitter.removeListener(type, fn)); };
const watch = (target, options, fn) => { const o = new MutationObserver(fn); o.observe(target, options); undo.push(() => o.disconnect()); fn([]); return o; };
const load = name => new Promise(done => { const s = make('script', { src:`/studio/spotify/${name}.js?${studio.version}`, onload:done, onerror:done }); s.dataset.studioFile = 1; document.head.append(s); });
function start() {
  // What is there already takes its new shape at once instead of fading into it.
  const still = hold(120); undo.push(() => still.remove());
  root.classList.add('studio'); wear(mode); undo.push(() => clearTimeout(turnLater)); on(night, 'change', () => { if (!chosenMode()) follow(night.matches ? 'dark' : 'light'); });
  if (mode !== 'light') { const first = mode; settle(pieces[first]).then(() => { if (worn === first && lacking(pieces[first])) follow('light'); }); }
  if ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) < 4) mark('light', '1');
  adopt(); recolour();
  undo.push(() => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => !ours.has(s)); clearTimeout(keeping); });
  const sheets = new MutationObserver(list => { for (const m of list) for (const e of m.addedNodes) if (e.tagName === 'LINK' && e.rel === 'stylesheet') e.addEventListener('load', recolour, { once:true }); recolour(); });
  sheets.observe(document.head, { childList:true });
  undo.push(() => sheets.disconnect());
  if (!wall.isConnected) document.body.prepend(wall, rail, hint, colourMenu.box); document.getElementById('main').before(ownPage, shelf); document.body.append(signs, dots); shelf.inert = true;
  player = service('PlayerAPI'); playback = service('PlaybackAPI');
  heed(player.getEvents()._emitter, 'update', playing); heed(playback.getEvents()._emitter, 'volume', loud); heed(playback.getEvents()._emitter, 'muted_changed', loud); playing(); loud();
  undo.push(history.listen((a, b) => a.location ? moved(a.location, a.action) : moved(a, b)));
  const grid = query('[data-testid="root"] > div');
  watch(grid, { childList:true }, parts); undo.push(() => inner.disconnect());
  watch(grid, { attributes:true, subtree:true, attributeFilter:['data-active', 'aria-pressed'] }, slab);
  watch(query('#main-view .main-view-container') || mainView(), { childList:true, subtree:true, attributes:true, attributeFilter:['aria-label'] }, soon);
  hideSigns(); undo.push(() => { hiding.forEach(clearTimeout); clearTimeout(looking); nativeSigns(true); strip(64); });
  on(window, 'resize', hideSigns); on(window, 'focus', hideSigns); on(document, 'visibilitychange', hideSigns); on(document, 'fullscreenchange', hideSigns);
  on(document, 'pointermove', e => approach(e.clientX, e.clientY), { passive:true }); on(document.documentElement, 'pointerleave', () => { if (!atSigns()) leave(); });
  on(window, 'resize', soon);
  on(document, 'click', e => { if (e.target.closest?.('[data-testid="friend-activity-button"], [data-studio-area="slab"]')) for (const ms of [50, 250, 700, 1600]) setTimeout(slab, ms); }, true);
  on(window, 'keydown', e => { if (e.key === 'Escape' && root.dataset.shelf) openShelf(false); });
  last = { path:history.location.pathname, ...looks() }; own = ''; ink(wordOf(last.path, 'home')); mark('page', last.path === '/' ? 'home' : last.path.split('/')[1]);
  if (last.path.startsWith('/studio/')) history.replace('/');
  Promise.all(['library', 'player'].map(load)).then(() => { showOwn(); mark('ready', '1'); return load('mini'); });
}
function stop() {
  if (own === 'playlists' && library().wide) library().buttons.at(-1).click();
  root.classList.remove('studio'); for (const e of [wall, rail, hint, colourMenu.box, ownPage, shelf, signs, dots]) e.remove();
  for (const back of undo.splice(0).reverse()) try { back(); } catch {}
  for (const name of ['mode', 'word', 'page', 'results', 'own', 'shelf', 'playing', 'shuffle', 'repeat', 'volume', 'ad', 'slab', 'picture', 'cover', 'near', 'light', 'ready', 'stage', 'full', 'plain', 'ink', 'mini']) delete root.dataset[name];
  for (const name of ['studioArea', 'studioTiles', 'studioWord']) document.querySelectorAll(`[data-${name.replace(/[A-Z]/g, c => '-'+c.toLowerCase())}]`).forEach(e => delete e.dataset[name]);
  pictureEnd.disconnect(); document.querySelectorAll('.studio-pale').forEach(e => e.classList.remove('studio-pale')); query('[data-testid="artist-page"]')?.style.removeProperty('--picture-end');
  if (history?.location.pathname.startsWith('/studio/')) history.replace('/');      // that page was mine
  if (window.__studioTheme === studio) delete window.__studioTheme;
  for (const name of ['--cover', '--studio-cover', '--studio-picture', '--picture-end']) root.style.removeProperty(name); if (!root.getAttribute('style')) root.removeAttribute('style');
}
const studio = window.__studioTheme = { stop, service, twins, make, mark, root, query, wait, go, on, heed, undo, pages, quiet, slab, slabs, playing, openShelf, chooseMode, themed, get theme() { return theme; }, plasterMenu, coat, follow, turned, cross, BASE, EASE, helper:window.__studio?.helper || '',
  version:(document.currentScript?.src.split('?')[1] || '1'), get mode() { return mode; }, get player() { return player; }, get playback() { return playback; }, get history() { return history; }, get platform() { return platform; }, info:on => { info = on; slab(); } };
// Spotify builds its page bit by bit. As long as its window is empty the wall and the words stand
// there alone; the rest comes in the moment the parts it needs are there, before they are painted.
const there = () => query('[data-testid="root"] > div') && mainView();
const bare = make('style', { textContent:`html, body { background:${coat(plasters.dark(mode) ? '#4C4A48' : '#EEEDEA', mode)} !important; }` });
let styled = false, early = false, filled = 0, failed = 0;
function before(on) {
  if (!on || early) bare.remove(); else if (!bare.isConnected) root.append(bare);
  on = on && styled && Boolean(document.body); if (on === early) return; early = on;
  if (on) { adopt(); root.classList.add('studio'); wear(mode); ink('home'); rail.inert = true; document.body.prepend(wall, rail, hint, colourMenu.box); bare.remove(); }
  else { root.classList.remove('studio'); mark('word', ''); mark('mode', ''); rail.inert = false; wall.remove(); rail.remove(); hint.remove(); colourMenu.box.remove(); }
}
function begin() {
  if (platform) return;
  if (styled && there()) platform = findPlatform();
  if (!platform) {      // another page of Spotify's, like the one for signing in, keeps its own look
    filled = document.getElementById('main')?.childElementCount ? filled || performance.now() : 0;
    before(!filled || performance.now()-filled < 1200); return;
  }
  arriving.disconnect(); clearInterval(asking); early = rail.inert = false; bare.remove();
  try { history = platform.getHistory(); start(); }
  catch (problem) {      // half a theme is worse than none
    console.warn('The plaster theme does not fit this Spotify:', problem); stop();
    if (failed++ < 3) { platform = undefined; window.__studioTheme = studio; setTimeout(wake, 1500); }
  }
}
const arriving = new MutationObserver(begin); let asking = 0;
function wake() {
  clearInterval(asking); arriving.observe(root, { childList:true, subtree:true }); asking = setInterval(begin, 300);
  undo.push(() => { arriving.disconnect(); clearInterval(asking); bare.remove(); });
  begin();
}
fetch(`/studio/spotify/theme.css?${studio.version}`).then(answer => answer.ok ? answer.text() : Promise.reject(new Error('no style'))).then(text => { rules = text; recoat(); if (!root.classList.contains('studio')) mark('mode', ''); styled = true; if (window.__studioTheme === studio) wake(); }).catch(problem => { console.warn('plaster theme:', problem); stop(); });
if (window.__studioTheme === studio) wake();
})();
