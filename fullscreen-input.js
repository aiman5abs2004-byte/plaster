'use strict';
// A clear pad over the cover in the Full-Screen Player. The record itself is drawn by
// gallery.html behind the native controls; this page only passes on what the mouse,
// touch and keyboard do.
const pad = document.getElementById('pad');
const stage = new BroadcastChannel('studio-input');
const send = (event, extra) => stage.postMessage({ type:event.type, x:event.clientX, y:event.clientY, button:event.button, buttons:event.buttons, detail:event.detail, ...extra });
const pointer = event => send(event, { id:event.pointerId, pointer:event.pointerType });
pad.addEventListener('pointerdown', event => { try { pad.setPointerCapture(event.pointerId); } catch {} pointer(event); });
let pressed = 0;
pad.addEventListener('pointerdown', () => { pressed++; });
window.addEventListener('pointermove', event => { if (pressed || event.buttons) pointer(event); });
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, event => { pressed = Math.max(0, pressed-1); pointer(event); });
pad.addEventListener('lostpointercapture', event => { pressed = 0; pointer(event); });
for (const type of ['click', 'dblclick']) pad.addEventListener(type, event => send(event));
pad.addEventListener('wheel', event => { event.preventDefault(); send(event, { delta:event.deltaY, mode:event.deltaMode }); }, { passive:false });
pad.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' '].includes(event.key)) return;
  event.preventDefault();
  stage.postMessage({ type:'keydown', key:event.key });
});
window.addEventListener('blur', () => { pressed = 0; stage.postMessage({ type:'blur' }); });
stage.addEventListener('message', event => { if (typeof event.data?.hint === 'string') pad.title = event.data.hint; });
stage.postMessage({ type:'hello' });
