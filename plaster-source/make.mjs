// Makes the plaster pieces of the theme again, with the graphics card:
//   node make.mjs <walls|records|title|shelf|words|bar|cover> <folder for the results>
// Nothing in this folder is used while the theme runs. README.md says what comes after.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const room = (aspect, layers) => `bakes.room(${aspect},1350,3,4,[${layers}])`;
// The last two are the button for the dark and the light mode: signs instead of words, drawn in a field of 18.
const moon = 'M7.75,0.39A8.7,8.7 0 1 0 17.61,10.25A7,7 0 0 1 7.75,0.39Z';
const sun = 'M4.5,9A4.5,4.5 0 1 1 13.5,9A4.5,4.5 0 1 1 4.5,9ZM15.1,7.65L18,7.65L18,10.35L15.1,10.35ZM14.27,12.36L16.32,14.41L14.41,16.32L12.36,14.27ZM10.35,15.1L10.35,18L7.65,18L7.65,15.1ZM5.64,14.27L3.59,16.32L1.68,14.41L3.73,12.36ZM2.9,10.35L0,10.35L-0,7.65L2.9,7.65ZM3.73,5.64L1.68,3.59L3.59,1.68L5.64,3.73ZM7.65,2.9L7.65,0L10.35,-0L10.35,2.9ZM12.36,3.73L14.41,1.68L16.32,3.59L14.27,5.64Z';
const row = `[['HOME'],['NEW'],['RADIO'],['LIBRARY'],['PLAYLISTS'],['SEARCH'],['MOON',{shape:'${moon}'}],['SUN',{shape:'${sun}'}]]`;
const shelf = "[['RECENTLY ADDED'],['ARTISTS'],['ALBUMS'],['SONGS']]";
const small = 'caps:24,stand:14,subs:5,lights:7,scale:2';
const large = 'caps:62,margin:44,stand:28,edge:.7,look:[-28,32],subs:4,lights:7,scale:2';
// Each piece: how its files start, and what is rendered. A pit has its centre (x, y), half its
// width and height (a, b) and its depth. In `wants` every crystal has its length, half its
// thickness, how high it lies above the ground of the pit, and its slant.
const pieces = {
  walls: [['wide-', room('64/27', '1,4')], ['wide-', room('64/27', '0,2,3')], ['screen-', room('16/9', '1,4')], ['screen-', room('16/9', '0,2,3')]],
  tints: [['wide-', 'bakes.tints(64/27)'], ['screen-', 'bakes.tints(16/9)']],
  records: [['', 'tests.relics()']],
  title: [['header', 'decals.wall({width:900,height:150,scale:2,subs:4,lights:6,points:92,pits:[{x:450,y:53,a:345,b:43,turn:.03,deep:.58,seed:19*13+4,rough:.78,set:{seed:19*31+14,scale:.55,face:.02,wants:[[1.30,.082,.10,.50],[1.05,.072,.35,-.60],[1.10,.060,.25,.66],[.80,.052,.50,-1.0]]}}]})']],
  shelf: [['library', 'decals.wall({width:900,height:820,scale:2,subs:4,lights:6,points:112,pits:[{x:450,y:400,a:300,b:270,turn:-.2,deep:1.35,seed:74,rough:.84,set:{seed:77,wants:[[1.75,.105,.10,.55],[1.45,.090,.50,-.55],[1.15,.078,.35,1.15],[.9,.066,.75,.1]]}}]})']],
  words: [['word-', `decals.words(${row},{${small}})`], ['word-ash-', `decals.words(${row},{${small},made:.030})`],
    ['shelf-', `decals.words(${shelf},{${large}})`], ['shelf-ash-', `decals.words(${shelf},{${large},made:.030})`]],
  bar: [['slab', 'decals.slab({width:3840,subs:4,lights:6})']],
  cover: [['cover', 'decals.wall({width:350,height:350,scale:2,subs:5,lights:7,points:43,pits:[{x:178,y:172,a:108,b:100,turn:-.25,deep:1.25,seed:155,rough:.82,set:{seed:208,wants:[[1.75,.115,.10,.55],[1.45,.098,.50,-.55],[1.10,.082,.35,1.15]]}}]})']],
};

const [piece, folder] = process.argv.slice(2), here = import.meta.dirname;
if (!pieces[piece] || !folder) { console.log('node make.mjs <' + Object.keys(pieces).join('|') + '> <folder for the results>'); process.exit(1); }
fs.mkdirSync(folder, { recursive:true });

// The page is served from this folder only while the work runs.
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8' };
const server = http.createServer((request, response) => {
  const name = path.basename(new URL(request.url, 'http://x').pathname), file = path.join(here, name);
  if (!types[path.extname(name)] || !fs.existsSync(file)) { response.writeHead(404).end(); return; }
  response.writeHead(200, { 'Content-Type':types[path.extname(name)] }).end(fs.readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));

const program = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(file => file && fs.existsSync(file));
if (!program) throw new Error('Neither Chrome nor Edge was found. Set CHROME to the path of the program.');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'plaster-'));
const browser = spawn(program, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check',
  '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-gpu-rasterization', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio:'ignore' });
const pause = time => new Promise(done => setTimeout(done, time));

async function render(start, expression) {
  const address = 'http://127.0.0.1:' + fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
  const target = await (await fetch(address + '/json/new?http://127.0.0.1:' + server.address().port + '/bake.html', { method:'PUT' })).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, failed) => { socket.onopen = done; socket.onerror = failed; });
  let last = 0;
  const waiting = new Map();
  socket.onmessage = event => { const message = JSON.parse(event.data); waiting.get(message.id)?.(message); waiting.delete(message.id); };
  const run = async code => {
    const answer = await new Promise(done => { waiting.set(++last, done); socket.send(JSON.stringify({ id:last, method:'Runtime.evaluate', params:{ expression:code, awaitPromise:true, returnByValue:true } })); });
    const failed = answer.error ?? answer.result.exceptionDetails;
    if (failed) throw new Error(failed.exception?.description ?? failed.message ?? failed.text);
    return answer.result.result.value;
  };
  // A browser that has just started may take the graphics context away once: then load again.
  for (let i = 0; i < 40; i++) {
    await pause(250);
    const state = await run('typeof decals !== "object" ? "loading" : gl.isContextLost() ? "lost" : "ready"').catch(() => 'loading');
    if (state === 'ready') break;
    if (state === 'lost') await run('location.reload()').catch(() => {});
  }
  const result = await run(`(async () => ${expression})()`);
  const files = typeof result === 'string' ? { '':result } : result;
  for (const [name, data] of Object.entries(files)) {
    const file = path.join(folder, start + name);
    fs.writeFileSync(file, name.endsWith('.json') ? JSON.stringify(data) : Buffer.from(data, 'base64'));
    console.log(file);
  }
  socket.close();
  await fetch(address + '/json/close/' + target.id);
}

try {
  for (let i = 0; i < 100 && !fs.existsSync(path.join(profile, 'DevToolsActivePort')); i++) await pause(100);
  for (const [start, expression] of pieces[piece]) await render(start, expression);
} finally {
  browser.kill();
  server.close();
  await pause(600);
  fs.rmSync(profile, { recursive:true, force:true, maxRetries:5, retryDelay:300 });
}
