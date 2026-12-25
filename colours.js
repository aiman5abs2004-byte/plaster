// The plasters. All parts of the theme go by this list: the player's room, the pages in Spotify, the helper,
// which casts the words and breaks in these colours, and native/Colours.h, which has the same list again.
//
// There are two real ones, white and dark grey. Every other one is one of these two with a pigment: `tones` says
// which colour each of its greys becomes, from black (0) to white (255), and what lies between two of them is
// mixed. The tones are about as light as their greys, so every crack stays visible and all writing readable.
(() => {
'use strict';
const list = [
  { id:'light', name:'Bright', dark:false },
  { id:'dark', name:'Dark', dark:true },
  { id:'crimson', name:'Crimson', dark:true, tones:'0:000000 38:490616 58:661827 74:7B2836 116:A75760 160:C78D92 188:D6B1B3 241:F8EDEE 255:FEFEFE' },
  { id:'malachite', name:'Malachite', dark:true, tones:'0:000000 38:062D20 58:174232 74:275342 116:557E6C 160:8BA79A 188:B2C3BB 241:EDF1EF 255:FEFEFE' },
  { id:'lapis', name:'Lapis', dark:true, tones:'0:000000 38:122446 58:223861 74:314874 116:5B739F 160:8FA0BF 188:B1BCCF 241:EDF0F6 255:FEFEFE' },
  { id:'umber', name:'Umber', dark:true, tones:'0:000000 38:332013 58:4A3323 74:5C4332 116:866D5D 160:AD9B8F 188:C4B9B1 241:F3EFED 255:FEFEFE' },
  { id:'sandstone', name:'Sandstone', dark:false, tones:'0:000000 22:171614 97:62594D 125:7D7262 207:C9B8A2 227:DBC9B2 237:E3D2BB 246:F1E3D1 255:FBF5ED' },
  { id:'rose', name:'Rose Quartz', dark:false, tones:'0:000000 22:171616 97:655758 125:806F6F 207:CDB4B5 227:DFC5C6 237:E7CECF 246:F4DFE0 255:FDF3F4' },
];
for (const one of list) one.ramp = one.tones?.split(' ').map(stop => { const [grey, colour] = stop.split(':'); return [+grey, [0, 2, 4].map(at => parseInt(colour.slice(at, at+2), 16))]; });
const of = id => list.find(one => one.id === id);
// A colour of the white or the dark theme, as three numbers up to 255, in the plaster with this name.
// Quiet writing keeps clear of its ground, which a pigment brings nearer: #626160 is taken deeper, #A9A8A4 lighter.
const QUIET = { '98 97 96':85, '169 168 164':185 };
function tint(id, [r, g, b]) {
  const ramp = of(id)?.ramp, grey = QUIET[`${r} ${g} ${b}`] ?? Math.floor((r*299+g*587+b*114+500)/1000); if (!ramp) return [r, g, b];
  let at = 1; while (ramp[at][0] < grey) at++;
  const [[low, from], [high, to]] = [ramp[at-1], ramp[at]], part = (grey-low)/(high-low);
  return from.map((c, i) => Math.round(c+(to[i]-c)*part));
}
// What the player's room is. The menu shows these above the colours, and the stages of a theme below it once it
// is chosen. A room is a stage, or a theme that has none; its name is what everybody keeps and passes on.
const themes = [{ id:'shards', name:'Shards' }, { id:'dj', name:'DJ Set', stages:[{ id:'dj-2026', name:'2026' }, { id:'dj-2018', name:'2018' }] }, { id:'building', name:'Building' }, { id:'globe', name:'Globe' }];
const rooms = themes.flatMap(one => one.stages ? one.stages.map(stage => stage.id) : one.id), themeOf = room => themes.find(one => one.id === room || one.stages?.some(stage => stage.id === room));
window.plasterColours = { list, themes, rooms, themeOf, of, tint, has:id => !!of(id), dark:id => !!of(id)?.dark };
})();
