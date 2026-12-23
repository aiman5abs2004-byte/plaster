'use strict';

const byId = id => document.getElementById(id);
const scene = window.player3D;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const deck = byId('deck-scroll');
const cards = [...deck.children];
const formats = ['cd', 'vinyl', 'tape'];
const formatButtons = [...document.querySelectorAll('[data-format]')];
const navButtons = [...document.querySelectorAll('[data-page]')];
const seek = byId('seek');
let state = {};
let updatedAt = performance.now();
let category = 0;
let deckFrame = 0;
let format = 'vinyl';
let loadedArtwork = '';
let lyrics = [];
let lyricIndex = -1;
let noticeTimer;
let commandPending = false;
let adjusting = false;
let generation = 0;

function notify(message) {
  byId('notice').textContent = message;
  byId('notice').hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { byId('notice').hidden = true; }, 4800);
}

function selectFormat(next) {
  format = next;
  try { localStorage.setItem('studio.format', format); } catch {}
  for (const button of formatButtons) button.setAttribute('aria-pressed', button.dataset.format === format);
  scene?.setPreferences({ format, color: 'crystal', bg: 'midnight', wear: 'new', vinylColor: '#454545' });
  scene?.open(false);
  scene?.reset();
  byId('gesture').textContent = format === 'cd' ? 'Tap the case to open · Drag to rotate' : 'Drag to rotate · Scroll to zoom';
}

for (const button of formatButtons) button.addEventListener('click', () => selectFormat(button.dataset.format));
let savedFormat;
try { savedFormat = localStorage.getItem('studio.format'); } catch {}
selectFormat(formats.includes(savedFormat) ? savedFormat : 'vinyl');

byId('reset').onclick = () => scene?.reset();
byId('expand').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { notify('Fullscreen is unavailable in this window.'); }
};
document.addEventListener('fullscreenchange', () => {
  const active = Boolean(document.fullscreenElement);
  document.body.classList.toggle('fullscreen-player', active);
  byId('expand').setAttribute('aria-label', active ? 'Exit Full Screen Player' : 'Open Full Screen Player');
  if (active) selectPage('Player');
});

// Deck ↔ player is a container transform: the active card morphs into the stage
// (and back) through a view transition, instead of one view vanishing.
function selectPage(next) {
  const player = next === 'Player';
  const switching = player !== byId('deck').hidden;
  if (switching && document.startViewTransition && !reducedMotion.matches && !document.hidden) {
    const face = cards[category]?.querySelector('.card-face');
    const target = player ? null : cards.find(card => card.dataset.category === next)?.querySelector('.card-face');
    const stage = document.querySelector('#player .stage');
    // Name the outgoing container, then hand the name to the incoming one.
    const from = player ? face : stage, to = player ? stage : (target || face);
    if (from) from.style.viewTransitionName = 'studio-morph';
    const transition = document.startViewTransition(() => {
      if (from) from.style.viewTransitionName = '';
      if (to) to.style.viewTransitionName = 'studio-morph';
      applyPage(next);
    });
    transition.finished.finally(() => { if (to) to.style.viewTransitionName = ''; });
    return;
  }
  applyPage(next);
}

function applyPage(next) {
  const player = next === 'Player';
  byId('deck').hidden = player;
  byId('player').hidden = !player;
  byId('page-title').textContent = player ? 'Signal player' : 'Signal deck';
  if (!player) {
    const index = cards.findIndex(card => card.dataset.category === next);
    if (index !== -1) moveDeck(index);
  } else {
    markNav('Player');
    lyricIndex = -1;
    renderPosition();
  }
}

function markNav(page) {
  for (const button of navButtons) {
    if (button.dataset.page === page) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
}

function moveDeck(index) {
  const card = cards[Math.max(0, Math.min(cards.length - 1, index))];
  deck.scrollTo({ left: card.offsetLeft, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
}

function updateDeck() {
  deckFrame = 0;
  if (!deck.clientWidth) return;
  let nearest = Infinity;
  for (const [index, card] of cards.entries()) {
    const distance = (card.offsetLeft - deck.scrollLeft) / deck.clientWidth;
    card.style.setProperty('--turn', `${Math.max(-1, Math.min(1, distance)) * -24}deg`);
    card.style.setProperty('--depth', `${-Math.min(1, Math.abs(distance)) * 140}px`);
    if (Math.abs(distance) < nearest) {
      category = index;
      nearest = Math.abs(distance);
    }
  }
  byId('deck-index').textContent = `0${category + 1} / 0${cards.length}`;
  byId('deck-prev').disabled = category === 0;
  byId('deck-next').disabled = category === cards.length - 1;
  markNav(cards[category].dataset.category);
}

deck.addEventListener('scroll', () => { if (!deckFrame) deckFrame = requestAnimationFrame(updateDeck); }, { passive: true });
deck.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || event.target !== deck) return;
  event.preventDefault();
  if (event.key === 'Home' || event.key === 'End') moveDeck(event.key === 'Home' ? 0 : cards.length - 1);
  else moveDeck(category + (event.key === 'ArrowLeft' ? -1 : 1));
});
let wheelReadyAt = 0;
deck.addEventListener('wheel', event => {
  if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
  const next = category + Math.sign(event.deltaY);
  if (!cards[next]) return;
  event.preventDefault();
  if (performance.now() < wheelReadyAt) return;
  wheelReadyAt = performance.now() + 450;
  moveDeck(next);
}, { passive: false });
byId('deck-prev').onclick = () => moveDeck(category - 1);
byId('deck-next').onclick = () => moveDeck(category + 1);
new ResizeObserver(updateDeck).observe(deck);
for (const button of navButtons) button.addEventListener('click', () => selectPage(button.dataset.page));

async function send(command, details = {}) {
  if (commandPending) return;
  commandPending = true;
  generation++;
  try {
    const response = await fetch('/command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command, ...details }),
    });
    const result = await response.json();
    if (!result.ok) notify(result.message || result.error || 'Apple Music could not perform that action.');
    if (result.ok && command === 'seek') {
      state.position = details.position;
      updatedAt = performance.now();
    }
  } catch {
    notify('Studio could not reach the Windows media bridge.');
  } finally {
    commandPending = false;
  }
}

byId('open-app').onclick = () => send('open');
for (const button of document.querySelectorAll('[data-open]')) {
  button.onclick = () => send('open', { page: button.dataset.open });
}
for (const command of ['previous', 'toggle', 'next']) byId(command).onclick = () => send(command);
seek.oninput = () => {
  adjusting = true;
  byId('elapsed').textContent = clock(Number(seek.value));
};
seek.onchange = () => {
  adjusting = false;
  send('seek', { position: Number(seek.value) });
};
seek.onblur = () => { adjusting = false; };

function renderLyrics() {
  lyricIndex = -1;
  const container = byId('lyrics');
  container.replaceChildren();
  if (!lyrics.length) {
    const title = document.createElement('p');
    const help = document.createElement('small');
    title.textContent = 'Follow the music.';
    help.textContent = 'Load a timed .lrc file for the current track.';
    container.append(title, help);
    return;
  }
  for (const line of lyrics) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = line.text;
    button.onclick = () => {
      if (state.seek) send('seek', { position: line.time });
      else notify('Seeking is unavailable for this track.');
    };
    container.append(button);
  }
}

byId('lyric-file').onchange = async event => {
  const input = event.currentTarget;
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  const key = state.key;
  if (!key) return notify('Start a track in Apple Music before loading its lyrics.');
  if (file.size > 1024 * 1024) return notify('Choose a lyrics file under 1 MB.');
  let text;
  try { text = await file.text(); } catch { return notify('Studio could not read the lyrics file.'); }
  if (key !== state.key) return;
  const offset = Number(text.match(/\[offset:\s*([+-]?\d+)\]/i)?.[1] ?? 0) / 1000;
  const parsed = text.split(/\r?\n/).flatMap(row => {
    const tags = [...row.matchAll(/\[(\d+):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    const words = row.slice((tags.at(-1)?.index ?? 0) + (tags.at(-1)?.[0].length ?? 0)).trim();
    return words ? tags.map(([, minutes, seconds, fraction]) => ({
      text: words,
      time: Math.max(0, Number(minutes) * 60 + Number(seconds) + Number(`0.${fraction ?? '0'}`) + offset),
    })) : [];
  }).sort((a, b) => a.time - b.time);
  if (!parsed.length) return notify('No timed lines were found in that .lrc file.');
  lyrics = parsed;
  renderLyrics();
  renderPosition();
};

function clock(seconds) {
  const whole = Math.floor(seconds || 0);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

const lyricsScroll = byId('lyrics');

function centerLyric(line, behavior) {
  lyricsScroll.scrollTo({
    top: line.offsetTop + line.offsetHeight / 2 - lyricsScroll.clientHeight / 2,
    behavior,
  });
}

new ResizeObserver(() => {
  lyricsScroll.style.setProperty('--lyric-gutter', `${lyricsScroll.clientHeight * .47}px`);
  const current = lyricsScroll.querySelector('[aria-current="true"]');
  if (current) centerLyric(current, 'instant');
}).observe(lyricsScroll);

function renderPosition() {
  const duration = state.duration || 0;
  const extra = state.playing ? (performance.now() - updatedAt) / 1000 : 0;
  const position = Math.min(duration, (state.position || 0) + extra);
  if (!adjusting) {
    seek.max = duration || 1;
    seek.value = position;
    byId('elapsed').textContent = clock(position);
  }
  byId('duration').textContent = clock(duration);
  const active = lyrics.findLastIndex(line => position >= line.time);
  if (active === lyricIndex || byId('player').hidden) return;
  const container = lyricsScroll;
  container.children[lyricIndex]?.removeAttribute('aria-current');
  lyricIndex = active;
  const line = container.children[active];
  for (const [index, item] of [...container.children].entries()) {
    const distance = Math.max(-5, Math.min(5, index - active));
    item.style.setProperty('--pitch', `${distance * -5}deg`);
    item.style.setProperty('--lyric-depth', `${Math.abs(distance) * -16}px`);
    item.style.setProperty('--line-opacity', Math.max(.42, .87 - Math.abs(distance) * .1));
  }
  if (line) {
    line.setAttribute('aria-current', 'true');
    centerLyric(line, reducedMotion.matches ? 'instant' : 'smooth');
  }
}

function update(next) {
  if (next.key !== state.key) {
    lyrics = [];
    renderLyrics();
  }
  state = next;
  updatedAt = performance.now();
  byId('connection').textContent = state.error ? 'Bridge unavailable' : state.connected ? 'Apple Music connected' : 'Waiting for playback';
  byId('connection').dataset.live = Boolean(state.connected);
  byId('track').textContent = state.title || 'No track playing';
  byId('artist').textContent = [state.artist, state.album].filter(Boolean).join(' · ') || 'Start a song in Apple Music';
  for (const name of ['previous', 'toggle', 'next', 'seek']) byId(name).disabled = !state[name];
  byId('toggle').textContent = state.playing ? 'Ⅱ' : '▶';
  byId('toggle').setAttribute('aria-label', state.playing ? 'Pause' : 'Play');
  const artworkKey = JSON.stringify([state.key, state.artwork]);
  if (loadedArtwork !== artworkKey) {
    loadedArtwork = artworkKey;
    const cover = byId('cover');
    cover.hidden = !state.artwork;
    byId('cover-placeholder').hidden = Boolean(state.artwork);
    if (state.artwork) cover.src = state.artwork;
    else cover.removeAttribute('src');
    scene?.setTrack({ id: artworkKey, title: state.title || 'Apple Music Studio', art: state.artwork ? `url("${state.artwork}")` : '' });
  }
  scene?.setPlaying(Boolean(state.playing));
  renderPosition();
}

async function poll() {
  const current = generation;
  if (!commandPending) {
    try {
      const response = await fetch('/state');
      const next = await response.json();
      if (current === generation) update(next);
    } catch {
      if (current === generation) update({ error: true });
    }
  }
  setTimeout(poll, 1000);
}

poll();
setInterval(renderPosition, 200);
