'use strict';

const renderer = window.player3D;
const host = window.chrome?.webview ?? window.frameElement?.studioHost ?? floatHost();
const params = new URLSearchParams(location.search);
const mini = params.get('mini') === '1';
renderer?.setInspectionEnabled(!mini);
renderer?.setTurntableEnabled(true);
if (mini) {
  document.body.classList.add('floating-model');
  renderer?.setRenderSize(768, true);
  if (host) renderer?.setSuspended(true);
}
const formatButtons = [...document.querySelectorAll('[data-format]')];
const canvas = document.getElementById('scene');
// The Full-Screen Player's stage has only the canvas; its controls are native.
const artworkSurface = document.getElementById('artwork-surface') || document.createElement('button');
const brush = document.getElementById('artwork-brush');
const options = document.getElementById('artwork-options');
const optionFields = document.getElementById('artwork-option-fields');
const artworkPattern = /^data:image\/(?:png|jpeg|webp|bmp);base64,[A-Za-z0-9+/]+={0,2}$/;
let selected = 'vinyl';
let track;
let artworkRevision = 0;
let displayedTrack = '';
let trackCommitted = false;
let miniActive = false;
let miniCustomizationReady = !host;
let cachedArtwork, appliedImage;
const defaultPalette = [[.93,.20,.16], [.36,.10,.10], [.20,.12,.12]];

// The finishes are dyed plaster, named after the stones they look like.
const colors = {
  crystal:['Hydrostone','#e7e6e3'], smoke:['Volcanic ash','#585a5d'], ice:['Blue calcite','#9ec2d4'],
  rose:['Rose quartz','#dbb0b0'], amber:['Honey calcite','#dbb885'], jade:['Fluorite','#99bfab'],
  violet:['Amethyst','#b5a6cc'],
};
const choices = {
  cd: [['caseColor','Case',['crystal','smoke','ice','rose','amber']]],
  vinyl: [['turntable','Turntable',[['pp2','PP–2'],['lp70','AT–LP70XBT'],['e12','Pro-Ject E1.2']]],
    ['vinylColor','Record',['smoke','crystal','ice','jade','violet','amber']]],
  tape: [['tapeColor','Cassette',['crystal','smoke','ice','rose','jade','amber']],
    ['ribbonColor','Tape',[['oxide','Oxide'],['graphite','Graphite'],['copper','Copper']]]],
};
const knownFormat = format => Object.hasOwn(choices, format);
const defaults = {caseColor:'crystal',turntable:'pp2',vinylColor:'smoke',tapeColor:'crystal',ribbonColor:'oxide'};
const preferencesKey = 'studio-artwork-finishes';
const formatKey = 'studio-format';
const customizationPrefix = 'studio-customization:';
function validatedPreferences(saved) {
  const result={...defaults};
  for (const groups of Object.values(choices)) for (const [key,,values] of groups) {
    if (values.some(value=>(Array.isArray(value)?value[0]:value)===saved?.[key])) result[key]=saved[key];
  }
  return result;
}
function loadPreferences() {
  try { return validatedPreferences(JSON.parse(localStorage.getItem(preferencesKey))); }
  catch { return {...defaults}; }
}
function loadFormat() {
  try { return localStorage.getItem(formatKey) || 'vinyl'; }
  catch { return 'vinyl'; }
}
let preferences=loadPreferences();

function applyPreferences(animate=true) {
  renderer?.setPreferences({
    format:selected, color:selected==='tape'?preferences.tapeColor:preferences.caseColor,
    bg:'midnight', turntable:preferences.turntable, vinylClear:false,
    vinylColor:colors[preferences.vinylColor][1], ribbonColor:preferences.ribbonColor,
  }, {animate});
  if (selected==='vinyl' && !mini) {
    if (preferences.turntable==='lp70') {
      const action=renderer?.getState().coverOpen===false?'open':'close';
      artworkSurface.title='Click to '+action+' the dust cover. Double-click to inspect the record.';
    } else artworkSurface.title='Double-click to inspect the record. Drag to rotate.';
  }
  if (!mini) for (const [key,value] of Object.entries(preferences)) {
    host?.postMessage('studio-selected:'+key+':'+value);
  }
}

function publishCustomization() {
  if (mini) return;
  host?.postMessage(customizationPrefix+JSON.stringify({format:selected,finishes:preferences}));
}

function chooseFinish(key,id) {
  if (preferences[key]===id) return;
  preferences[key]=id;
  try { localStorage.setItem(preferencesKey,JSON.stringify(preferences)); } catch {}
  applyPreferences();
  publishCustomization();
}

function renderOptions() {
  optionFields.replaceChildren();
  for (const [key,label,values] of choices[selected]) {
    const field=document.createElement('fieldset');
    field.className='artwork-choices';
    const title=document.createElement('legend');
    title.textContent=label;
    const list=document.createElement('div');
    list.className='artwork-choice-list';
    for (const value of values) {
      const [id,name]=Array.isArray(value)?value:[value,colors[value][0]];
      const button=document.createElement('button');
      button.type='button';
      button.className='artwork-choice';
      button.textContent=name;
      if (colors[id]) button.dataset.swatch=id;
      button.setAttribute('aria-pressed',String(preferences[key]===id));
      button.addEventListener('click',() => {
        chooseFinish(key,id);
        for (const sibling of list.children) sibling.setAttribute('aria-pressed',String(sibling===button));
      });
      list.append(button);
    }
    field.append(title,list);
    optionFields.append(field);
  }
}

function showOptions(open) {
  if (mini || !options) return;
  if (!open && options.contains(document.activeElement)) brush.focus();
  options.inert=!open;
  options.classList.toggle('open',open);
  options.setAttribute('aria-hidden',String(!open));
  brush.setAttribute('aria-expanded',String(open));
  if (open) renderOptions();
}
brush?.addEventListener('click',() => showOptions(!options.classList.contains('open')));
document.getElementById('close-artwork-options')?.addEventListener('click',() => showOptions(false));
document.addEventListener('keydown',event => {
  if (event.key==='Escape' && options?.classList.contains('open')) {
    event.preventDefault();
    event.stopPropagation();
    showOptions(false);
  }
});
window.addEventListener('storage',event => {
  if (mini && (event.key===preferencesKey || event.key===formatKey) && !host)
    syncMiniCustomization(loadFormat(),loadPreferences(),true);
});

function syncMiniCustomization(format, finishes, animate) {
  const changed=format!==selected || Object.keys(defaults).some(key=>finishes[key]!==preferences[key]);
  preferences=finishes;
  if (changed || !miniCustomizationReady) selectFormat(format,animate);
  miniCustomizationReady=true;
}

function samplePalette(image) {
  if (!image) return defaultPalette;
  const sample = document.createElement('canvas');
  sample.width = sample.height = 24;
  const context = sample.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, 24, 24);
  const pixels = context.getImageData(0, 0, 24, 24).data;
  const bins = [[0,0,0,0], [0,0,0,0], [0,0,0,0]];
  for (let i = 0; i < pixels.length; i += 4) {
    const [r,g,b] = [pixels[i],pixels[i+1],pixels[i+2]].map(value => value / 255);
    const low = Math.min(r,g,b), high = Math.max(r,g,b);
    const weight = (high-low) * high * (pixels[i+3]/255);
    if (weight < .025) continue;
    const bin = bins[b > r * 1.25 ? 0 : r > b * 1.35 || g > b * 1.2 ? 2 : 1];
    bin[0] += r * weight;
    bin[1] += g * weight;
    bin[2] += b * weight;
    bin[3] += weight;
  }
  const strongest = bins.reduce((best,bin) => bin[3] > best[3] ? bin : best);
  if (strongest[3] > .18) {
    const dominant = strongest.slice(0,3).map(channel => channel / strongest[3]);
    return bins.map((bin,i) => dominant.map((base,c) => {
      if (bin[3] > .18) return base*.25 + bin[c]/bin[3]*.75;
      return base*(i === 2 ? .77 : 1.) + (1.-base)*.055;
    }));
  }
  // Monochrome covers still get a matching palette, with a small cool lift.
  const light = pixels.reduce((sum,value,i) => i%4 === 1 ? sum + value : sum,0)/(24*24*255);
  return Object.assign([[.19,.23,.31],[.23,.22,.28],[.21,.19,.21]]
    .map(color => color.map(channel => channel*(.68+.88*light))), { grey:true });
}

function selectFormat(format, animate=true) {
  if (!knownFormat(format)) return;
  selected = format;
  window.dispatchEvent(new CustomEvent('studio-format', { detail:format }));
  artworkSurface.title = format === 'cd' ?
    (mini?'Click to open the case.':'Click to open the case. Double-click to inspect the CD.') :
    format==='vinyl'&&!mini?'Double-click to inspect the record. Drag to rotate.':'Drag to rotate.';
  for (const button of formatButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.format === selected));
  }
  applyPreferences(animate);
  if (options?.classList.contains('open')) renderOptions();
}

function applyFormat(format) {
  if (format===selected || !knownFormat(format)) return;
  selectFormat(format);
  try { localStorage.setItem(formatKey, selected); } catch {}
  host?.postMessage(`studio-format:${selected}`);
  publishCustomization();
}

for (const button of formatButtons) {
  button.addEventListener('click', () => applyFormat(button.dataset.format));
}
document.getElementById('reset')?.addEventListener('click', () => renderer?.reset());
window.addEventListener('lucent-case-changed', event => {
  const action=event.detail?'close':'open';
  artworkSurface.title='Click to '+action+' the case. '+(mini?'Drag to rotate.':'Double-click to inspect the CD.');
});
window.addEventListener('lucent-dust-cover-changed',event => {
  const action=event.detail?'close':'open';
  artworkSurface.title='Click to '+action+' the dust cover. Double-click to inspect the record.';
});

selectFormat(loadFormat(),false);
if (!mini) {
  host?.postMessage(`studio-format:${selected}`);
  publishCustomization();
}
function updateTrack(id, title, artwork, artist='') {
  if (!id || !title) return;
  if (track?.id === id && track.title === title && track.artwork === artwork) return;
  if (displayedTrack && track?.id !== id && (!mini || miniActive)) {
    if (renderer?.beginHandoff(id)) host?.postMessage('studio-track-transition');
  }
  track = { id, title, artwork, artist };
  const revision = ++artworkRevision;
  function ready(image) {
    if (revision !== artworkRevision) return;
    const next={id:image?'fullscreen-'+revision:'demo-1',title,artworkImage:image};
    const applyArtwork=trackCommitted?renderer?.prepareTrackArtwork(next):undefined;
    const palette=!trackCommitted||image!==appliedImage?samplePalette(image):undefined;
    const commit = () => {
      if (revision !== artworkRevision) return;
      displayedTrack = id;
      trackCommitted = true;
      window.gallery?.setTitle?.(title, track.artist);
      if (palette) {
        publishPalette(palette, image);
        appliedImage = image;
      }
      if (applyArtwork) applyArtwork();
      else renderer?.setTrack(next);
    };
    if (!renderer?.resolveHandoff(id, commit)) commit();
  }
  if (!artwork) {
    // Give the bridge time to publish the new cover before using fallback artwork.
    setTimeout(() => ready(null), 650);
    return;
  }
  if (cachedArtwork?.src === artwork) {
    ready(cachedArtwork.image);
    return;
  }
  const image = new Image();
  image.src = artwork;
  image.decode().then(() => {
    if (revision !== artworkRevision) return;
    cachedArtwork = { src: artwork, image };
    ready(image);
  }, () => setTimeout(() => ready(null), 650));
}

host?.addEventListener('message', event => {
  const message = event.data;
  if (mini && typeof message==='string' && message.startsWith(customizationPrefix)) {
    const payload=message.slice(customizationPrefix.length);
    if (!payload) {
      syncMiniCustomization(loadFormat(),loadPreferences(),miniCustomizationReady);
      return;
    }
    try {
      const state=JSON.parse(payload);
      if (knownFormat(state.format))
        syncMiniCustomization(state.format,validatedPreferences(state.finishes),miniCustomizationReady);
    } catch { /* Keep the current model if a snapshot cannot be read. */ }
    return;
  }
  if (message === 'studio-reset') renderer?.reset();
  if (!mini && typeof message==='string' && message.startsWith('studio-style:')) {
    const [,key,id]=message.split(':');
    const group=choices[selected].find(([name])=>name===key);
    if (group?.[2].some(value=>(Array.isArray(value)?value[0]:value)===id)) chooseFinish(key,id);
  }
  if (mini && message === 'mini-toggle-case') renderer?.toggleCase();
  if (mini && typeof message === 'string' && message.startsWith('mini-rotate:')) {
    const [, x, y] = message.split(':');
    renderer?.rotateBy(Number(x), Number(y));
  }
  if (typeof message === 'string' && message.startsWith('studio-format:'))
    applyFormat(message.slice('studio-format:'.length));
  if (!message || typeof message !== 'object') return;
  if (message.type === 'format') selectFormat(message.format);
  if (message.type === 'playback') renderer?.setPlaying(message.playing === true);
  if (message.type !== 'track' || typeof message.id !== 'string' || typeof message.title !== 'string') return;
  const artwork = typeof message.artwork === 'string' && message.artwork.length < 5600000 &&
    artworkPattern.test(message.artwork) ? message.artwork : '';
  updateTrack(message.id, message.title, artwork);
});
host?.postMessage({ type: 'ready', webgl: Boolean(renderer) });

let bareSince = 0;
async function pollLocalSession() {
  try {
    if (mini && !miniActive) return;
    const response = await fetch('/state');
    if (response.ok) {
      const state = await response.json();
      const artwork = /^\/artwork\?r=\d+$/.test(state.artwork) ? state.artwork : '';
      // Windows still names a title when nothing is loaded. The player knows better: a floating
      // record keeps its last song on the way back, and a song that has just been started gets
      // three seconds to arrive before a bare record stands in for it.
      const bare = !state.duration && !state.artist && !state.album;
      bareSince = bare && !window.gallery?.empty ? bareSince || performance.now() : 0;
      const nothing = bare && (mini ? displayedTrack : performance.now()-bareSince < 3000);
      if (!state.artworkPending && !window.gallery?.empty && !nothing) updateTrack(state.key ?? '', state.title ?? '', artwork, (state.artist ?? '').split(' — ')[0]);
      renderer?.setPlaying(state.playing === true);
      window.dispatchEvent(new CustomEvent('studio-playing', { detail:state.playing === true }));
      renderer?.setPlaybackTimeline(state.position, state.duration);
    }
  } catch {
    // Keep the last usable artwork during a transient bridge interruption.
  } finally {
    setTimeout(pollLocalSession, document.hidden ? 1200 : 500);
  }
}

if (location.origin === 'http://127.0.0.1:4189' && !params.has('warm') && location.hash !== '#float') pollLocalSession();

// Spotify's mini player keeps this page unseen in its small window and tells it the song. The pictures
// go on to the helper program, which shows them on the desktop and answers with what the mouse does.
function floatHost() {
  const home = 'https://xpui.app.spotify.com';
  if (location.hash !== '#float' || window.parent === window) return undefined;
  const target = new EventTarget(), pixels = new ArrayBuffer(384*384*4);
  const tell = data => target.dispatchEvent(new MessageEvent('message', {data}));
  const say = message => window.parent.postMessage(message, home);
  let link;
  function open(place) {
    if (link) return;
    let shown = false, done = false;
    const mine = link = new WebSocket(`ws://${location.host}/float`);
    mine.onopen = () => mine.send('place:'+place.map(Math.round).join());
    mine.onmessage = ({data}) => {
      if (data === 'ready') tell('mini-active');
      else if (data === 'shown') { shown = true; say('float-shown'); }
      else if (data === 'mini-idle') { done = true; tell(data); mine.close(); }
      else tell(data);
    };
    mine.onclose = () => {
      if (link === mine) link = undefined;
      if (!done) tell('mini-idle');
      say(shown && !done ? 'float-lost' : 'float-closed');
    };
  }
  window.addEventListener('message', ({origin, data}) => {
    if (origin !== home) return;
    if (data?.type === 'open') open(data.place);
    else if (data?.type === 'time') renderer?.setPlaybackTimeline(data.position, data.duration);
    else tell(data);
  });
  setTimeout(say, 0, 'float-ready');
  return {
    postMessage(message) {
      if (message === 'mini-sync') say(message);
      else if (message === 'connect') queueMicrotask(() => target.dispatchEvent(Object.assign(new Event('sharedbufferreceived'), {getBuffer:() => pixels})));
      else if (link?.readyState !== 1) return;
      else if (message === 'frame-bgra') link.send(pixels);
      else if (message === 'frame') {
        const from = new Uint8Array(pixels), to = new Uint8Array(from.length);
        for (let i = 0; i < from.length; i += 4) {
          const a = to[i+3] = from[i+3];
          for (let c = 0; c < 3; c++) to[i+c] = Math.round(from[i+2-c]*a/255);
        }
        link.send(to);
      }
    },
    addEventListener:(type, listener) => target.addEventListener(type, listener),
    releaseBuffer() {},
  };
}

const alphaMode = params.get('alpha');
// The strongest colour of the cover lights the stage, and the native controls take the same one.
// The crystals share up to four of its colours.
let stageAccent = '';
function accentOf(palette) {
  const vivid = palette.reduce((best, color) => {
    const spread = Math.max(...color)-Math.min(...color);
    return spread > best.spread ? {color, spread} : best;
  }, {color: palette[0], spread: -1});
  // Neon is always saturated; a grey cover gets a cold white tube instead.
  return neon(vivid.color, palette.grey ? .10 : Math.min(1, Math.max(0, (vivid.spread-.03)/.14)));
}
function neon(color, amount) {
  const low = Math.min(...color), peak = Math.max(...color), range = Math.max(.001, peak-low);
  return color.map((c, i) => [.84,.92,1][i]*(1-amount)+((c-low)/range*.88+.12)*amount);
}
// The colours of a cover that can clearly be told apart, for its crystals: the strongest first, at
// most four. A cover in one colour has one, a grey one has none. They are measured in OKLab, where
// equal distances look equally different.
const cubeRoot = Math.cbrt, toLight = v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
function lab(r, g, b) {
  const l = cubeRoot(.4122214708*r+.5363325363*g+.0514459929*b), m = cubeRoot(.2119034982*r+.6806995451*g+.1073969566*b), s = cubeRoot(.0883024619*r+.2817188376*g+.6299787005*b);
  return [.2104542553*l+.7936177850*m-.0040720468*s, 1.9779984951*l-2.4285922050*m+.4505937099*s, .0259040371*l+.7827717662*m-.8086757660*s];
}
function coloursOf(image) {
  if (!image) return [];
  const SIZE = 48, HUES = 72, sample = document.createElement('canvas');
  sample.width = sample.height = SIZE;
  const context = sample.getContext('2d', { willReadFrequently:true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, SIZE, SIZE);
  const { data } = context.getImageData(0, 0, SIZE, SIZE), hues = Array.from({ length:HUES }, () => [0, 0, 0, 0, 0]);
  let all = 0;
  for (let i = 0; i < data.length; i += 4) {
    const rgb = [toLight(data[i]/255), toLight(data[i+1]/255), toLight(data[i+2]/255)], [, a, b] = lab(...rgb), strength = Math.hypot(a, b);
    // Greys, and the faint tint of black and white, are no colours.
    if (strength < .038) continue;
    const weight = (strength-.030)**1.5, hue = hues[Math.floor((Math.atan2(b, a)/(2*Math.PI)+1)*HUES)%HUES];
    hue[0] += weight; for (let c = 0; c < 3; c++) hue[1+c] += rgb[c]*weight; hue[4]++; all += weight;
  }
  if (all < 2304*.0006) return [];
  // The hills in the circle of hues, the highest first. What belongs to a hill is taken away with it.
  const near = (i, from) => Math.abs(((i-from+HUES*1.5)%HUES)-HUES/2), found = [];
  while (found.length < 4) {
    const height = hues.map((_, i) => [-3, -2, -1, 0, 1, 2, 3].reduce((sum, d) => sum+hues[(i+d+HUES)%HUES][0]*[1, .87, .55, .25][Math.abs(d)], 0)), top = height.indexOf(Math.max(...height));
    let weight = 0, count = 0; const sum = [0, 0, 0];
    hues.forEach((hue, i) => { if (near(i, top) <= 4) { weight += hue[0]; count += hue[4]; for (let c = 0; c < 3; c++) sum[c] += hue[1+c]; } });
    if (weight < all*.045 || (found.length && (weight < found[0].weight*.07 || count < SIZE*SIZE*.006))) break;
    hues.forEach((hue, i) => { if (near(i, top) <= 5) hue.fill(0); });
    const color = sum.map(c => Math.min(1, c/weight)**(1/2.2)), spread = Math.max(...color)-Math.min(...color), shown = neon(color, Math.min(1, Math.max(0, (spread-.03)/.14))), place = lab(...shown.map(toLight));
    // Two hues can end up looking the same once they glow.
    if (found.every(other => Math.hypot(...other.place.map((v, i) => v-place[i])) > .115)) found.push({ weight, shown, place });
  }
  return found.map(one => one.shown);
}
// The four that the crystals take in turn. Where two of them cross, they never have the same one.
const COLOURS = [null, [0, 0, 0, 0], [0, 1, 1, 0], [0, 1, 2, 0], [0, 1, 2, 3]];
function publishPalette(palette, image) {
  const found = coloursOf(image), accent = found[0] ?? accentOf(palette), grey = !found.length && Boolean(palette.grey);
  palette.grey = grey;
  const gems = COLOURS[found.length || 1].map(i => found[i] ?? accent);
  renderer?.setChromeAccent(accent.map(c => c**2.2), grey, gems.map(color => color.map(c => c**2.2)));
  stageAccent = accent.map(c => Math.round(255*c).toString(16).padStart(2,'0')).join('');
  window.dispatchEvent(new CustomEvent('studio-palette', { detail:{ accent, gems, palette, image } }));
  if (!mini) host?.postMessage('studio-accent:'+stageAccent);
}
setInterval(() => { if (stageAccent && !mini) host?.postMessage('studio-accent:'+stageAccent); }, 4000);

// The floating mini player shows these frames through a WinUI bitmap.
if (host && ['1', 'hd', 'fast'].includes(alphaMode)) {
  const fast = alphaMode === 'fast';
  const highDefinition = alphaMode !== '1';
  const frameSize = mini ? 384 : highDefinition ? 1024 : 480;
  const frame = document.createElement('canvas');
  frame.width = frame.height = frameSize;
  const ctx = frame.getContext('2d', { willReadFrequently: true });
  if (mini) ctx.imageSmoothingQuality = 'high';
  let lastFrame = 0;
  let step = 1000/60-2;
  let pending = false;
  let lastScene = '';
  let sharedPixels;
  if (fast) {
    function connect() {
      if (!document.hidden && !sharedPixels) host.postMessage('connect');
    }
    host.addEventListener('sharedbufferreceived', event => {
      const buffer = event.getBuffer();
      if (buffer.byteLength !== frameSize * frameSize * 4) {
        host.releaseBuffer(buffer);
        return;
      }
      if (sharedPixels) host.releaseBuffer(sharedPixels.buffer);
      sharedPixels = new Uint8Array(buffer);
      lastScene = '';
      pending = false;
    });
    host.addEventListener('message', event => {
      if (event.data === 'consumed') pending = false;
      if (mini && (event.data === 'mini-active' || event.data === 'mini-idle')) {
        const active = event.data === 'mini-active';
        if (active && !miniActive) {
          miniCustomizationReady=false;
          lastScene = '';
          host.postMessage('mini-sync');
          connect();
        } else if (!active) {
          renderer?.finishHandoff();
          if (sharedPixels) host.releaseBuffer(sharedPixels.buffer);
          sharedPixels = undefined;
          pending = false;
          host.postMessage('mini-release');
        }
        renderer?.setSuspended(!active);
        miniActive=active;
      }
    });
    window.addEventListener('pagehide', () => {
      if (sharedPixels) host.releaseBuffer(sharedPixels.buffer);
      sharedPixels = undefined;
    });
    window.addEventListener('pageshow', connect);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) lastScene = '';
      connect();
    });
    setInterval(() => {
      if (mini && !miniActive) return;
      if (mini) host.postMessage('mini-sync');
      if (pending && performance.now() - lastFrame > 1500 && !document.hidden) {
        if (sharedPixels) host.releaseBuffer(sharedPixels.buffer);
        sharedPixels = undefined;
        pending = false;
      }
      connect();
    }, 750);
    connect();
  }
  let gpuFrame;
  if (fast) {
    try { gpuFrame = renderer?.createFrame(frameSize, mini); }
    catch (error) { console.warn('Artwork GPU transfer unavailable', error); }
  }
  function frameReady(now, sceneVersion, handingOff) {
    // One outstanding shared frame provides backpressure. Do not halve the
    // model's frame rate precisely when a flip needs the smoothest motion.
    return !pending && (!fast || sharedPixels) &&
      (fast ? now-lastFrame >= step : now-lastFrame >= 1000/20) &&
      innerWidth && innerHeight && (!mini || (miniActive && miniCustomizationReady && trackCommitted)) &&
      (handingOff || `${sceneVersion}:${innerWidth}:${innerHeight}` !== lastScene);
  }
  // Where drawing the floating record takes too long it is drawn a little more coarsely.
  // [longest time for one picture in ms, points across, its share of the full size, samples]
  const COARSER = [[14, 576, .75, 2], [20, 448, .58, 2]];
  let presented = 0;
  function coarser() {
    const [, size, scale, samples] = COARSER.shift();
    renderer.setQuality({ scale, samples });
    renderer.setRenderSize(size, true);
  }
  function lighten() {
    if (mini && COARSER.length && !(++presented%12) && renderer.cost() > COARSER[0][0]) coarser();
  }
  // Without a graphics card the processor draws it: the coarsest one with half the pictures looks
  // alike at this size and takes a third of the time.
  const gl = mini && canvas.getContext('webgl2'), card = gl && gl.getExtension('WEBGL_debug_renderer_info');
  if (card && /swiftshader|basic render|llvmpipe|software/i.test(gl.getParameter(card.UNMASKED_RENDERER_WEBGL))) {
    while (COARSER.length) coarser();
    step = 1000/30-2;
  }
  renderer?.setFrameSink((now, sceneVersion) => {
    lastScene = `${sceneVersion}:${innerWidth}:${innerHeight}`;
    lastFrame = now;
    lighten();
    if (gpuFrame) {
      gpuFrame.present(sharedPixels, canvas.clientHeight / innerHeight);
      pending = true;
      host.postMessage('frame-bgra');
      return;
    }
    ctx.resetTransform();
    ctx.clearRect(0, 0, frameSize, frameSize);
    ctx.scale(frameSize / innerWidth, frameSize / innerHeight);
    const stage = canvas.getBoundingClientRect();
    ctx.drawImage(canvas, stage.x, stage.y, stage.width, stage.height);
    pending = true;
    if (fast) {
      sharedPixels.set(ctx.getImageData(0, 0, frameSize, frameSize).data);
      host.postMessage('frame');
      return;
    }
    const send = blob => {
      if (!blob) {
        pending = false;
        lastScene = '';
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        pending = false;
        if (typeof reader.result === 'string') {
          const payload = reader.result.slice(reader.result.indexOf(',') + 1);
          host.postMessage((highDefinition ? 'png:' : 'frame:') + payload);
        }
      };
      reader.readAsDataURL(blob);
    };
    if (highDefinition) frame.toBlob(send, 'image/png');
    else send(new Blob([ctx.getImageData(0, 0, frameSize, frameSize).data]));
  }, frameReady);
}
