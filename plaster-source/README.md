# The plaster workshop

Everything in `../plaster` was made here. A small path tracer (WebGL 2) follows light through carved plaster, concrete and crystals, and the results are saved as pictures. The theme itself doesn't use this folder. You only need it to change a break, a crystal or a word.

You need Node.js 22 or newer, Chrome or Edge, a graphics card with Vulkan, and Python with Pillow, NumPy, SciPy and OpenCV.

## Make a piece again

Run these in this folder. `out` can be any empty folder. Keep a copy of `../plaster` before you replace anything in it.

| Pieces in `../plaster` | First | Then |
| --- | --- | --- |
| `wide-*.jpg`, `screen-*.jpg` (the player's room for wide and normal screens) | `node make.mjs walls out` | `python pack.py "out/*.raw" ../plaster 96`, then `python joints.py out ../plaster`, then `python lines.py ../plaster`, then `python small.py ../plaster` (the half-size copies for weak PCs) |
| `wide-tint.jpg`, `screen-tint.jpg` (whose light falls where, so every crystal can have its own colour) | `node make.mjs tints out` (always after `walls`) | `python tints.py out ../plaster` |
| `break-*.bin`, `breaks.json` (broken corners of the records) | `node make.mjs records out` | copy them |
| `page-break.png` (top of every page) | `node make.mjs title out` | `python rgba.py 238,237,234 out/header-1800x300.rgba`, then `python crumbs.py out/header.png 9000`, and copy `header.png` |
| `shelf-break.png` (Library shelf) | `node make.mjs shelf out` | the same with `library-1800x1640.rgba` and `14000` |
| `word-*.png`, `shelf-*.png` (cast words, and the sign that opens the menu with the colours) | `node make.mjs words out` | `python rgba.py 238,237,234 out/word-*.rgba out/shelf-*.rgba`, and copy the files without `-on` and `-part` |
| `bar.png` (concrete of the player bar) | `node make.mjs bar out` | `python rgba.py 238,237,234 out/slab-*.rgba`, then `python bar.py out/slab-on.png ../plaster/bar.png` |
| `cover.png` (empty cover of the mini player) | `node make.mjs cover out` | `python rgba.py 238,237,234 out/cover-700x700.rgba`, and copy `cover.png` |
| `dark/*.png` (breaks, words and cover in dark plaster) | `title`, `shelf`, `cover` and `words` as above, all in the same `out`, with `rgba.py` also for the `-part` files | `python dark.py out ../plaster` |

`238,237,234` is the colour of the wall. The `-on` files show a piece on that wall, just for a look. The `-part` files say what every point is made of: letter or crystal in red, broken plaster in green.

## The stages and the crowd

They have a path tracer of their own in `stage`, in C++, because each is made of almost five million triangles. It needs the Visual Studio 2022 Build Tools (`build.sh` says where it looks for them) and runs on the processor. One stage takes a few minutes. Run these in `stage`, after `mkdir out`:

| Pieces in `../plaster` | First | Then |
| --- | --- | --- |
| `dj-2026-*.jpg` | `bash build.sh stage`, then `FRAME="-73.48148 146.96296 51.696" ./stage.exe 3072 1505 144 out/2026.raw` | `python pack.py out/2026.raw ../../plaster dj-2026 86` |
| `dj-2018-*.jpg` | `bash build.sh stage18`, then `FRAME="-61.235 122.47 41.83" ./stage18.exe 3072 1505 144 out/2018.raw` | `python pack.py out/2018.raw ../../plaster dj-2018 86 122.47 6.25` |
| `dj-crowd*.jpg` (40 people, each lit from the front, from both sides and by day) | `bash build.sh crowd`, then `./crowd.exe 512 64` | `python crowd.py ../../plaster dj-crowd 90` |

The pictures hold only grey light, one layer for each group of lamps. The player gives every layer its colour, so one set of pictures serves all plasters and all covers.

## The square

The theme Building is path traced too, with every house, sign and lamp in metres. Run these in `stage`, after `mkdir out`; the outlines in `city/` come from [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/)) and stay under that licence.

| Pieces in `../plaster` | First | Then |
| --- | --- | --- |
| `building-around-*`, `building-life.png` (what glass and wet asphalt mirror; cars and people) | `bash build.sh square`, `bash build.sh cars`, `bash build.sh folk`, then `./square.exe 64 48 9 light free around:256`, `python ways.py`, `./cars.exe`, `./folk.exe` | `python packlife.py ../../plaster`, `python packcity.py around ../../plaster` |
| `building-<view>-*` (the places are in `shots.json`) | `bash final.sh n1 s1 n5 n3 s2 n4 n6 s4 n2 s5 n7 s3 n8 s6 n9 n10` | `python plancity.py ../../square-plan.js a n1 s1 n5 n3 s2 n4 n6 s4 n2 s5 n7 s3 n8 s6 n9 n10`, then `python tick.py` |
| `building-a-*` (the view while somebody sings) | `./square.exe 3360 2030 64 a:1.34:5:-70:0:0:-1.22:1.18:1.15 under-a:1.34:5:-70:0:0:-1.22:1.18:0.40:1680:294:32` | `python packcity.py a ../../plaster` |

## The globe

`globe-0` to `globe-3`, `globe-map.png`, `globe-road.png`, `globe-life.png` in `../plaster` and `../globe-plan.js` belong to the theme Globe. They come from the same path tracer, with the light of the ball split into parts, so that the page can colour it with the cover live. The model of that town is not in this folder. Its outlines are from [OpenStreetMap](https://www.openstreetmap.org/copyright) too (© OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/)).

## Where to change what

- **Breaks and crystals on the pages:** the numbers in `make.mjs`.
- **Breaks and crystals in the player's room:** `roomWalls` in `scenes.js`. Which crystal gets which of the cover's colours is the table `SLOTS` there.
- **Which colours are taken from a cover:** `coloursOf` in `../fullscreen-artwork.js`, at most four. A cover with one colour lights every crystal the same.
- **Broken corners of the records:** `WOUNDS` and `BODIES` in `wounds.js`.
- **How a break crumbles and how crystals lie in it:** `pits.js`. Both ends of every crystal stay buried in the plaster.
- **The room as a chalk drawing (black pictures of the player):** `lines.py` finds the lines in the finished pictures. How they are drawn is set in `sketchShader` and `ROOM_LOOKS` in `../gallery.js`.
- **Light and material:** `bake.js`.
- **Cast words and the concrete of the bar:** `decals.js`.
- **The dark plaster:** the first lines of `dark.py`. The pages around the pieces have theirs in `../spotify/theme.css` and `../native/Browsing.h`.
- **The stages:** `s_*.h` (2026) and `p_*.h` (2018) build them, `stage.cpp` and `stage18.cpp` hang the lamps. Where the screens are and where the moving lamps hang stands in `PLANS` in `../mainstage.js`; the render writes the lamps' places to `out/beams.txt`. After a change, `FLOATS=.12 ./stage.exe 64 32 1 x` names every piece that is not joined with the ground, and `LAMPS=1 ./stage.exe 64 32 1 x` every lamp that shines straight into a stone.
- **The square of the theme Building:** `c_*.h` build it, house by house: `c_tower.h` the tower in the middle, `c_left.h` and `c_right.h` its two sides, `c_north.h` everything beyond 47th Street, `c_street.h` what stands in the street, `c_back.h` the houses behind. `surfaces.h` holds the stone, brick, metal and glass, `city.h` the light. `m_glass.h` makes the panes and frames, `m_shop.h` and `m_office.h` the rooms behind them, `m_ground.h` asphalt and paving, `m_things.h` paint, wood and cloth. `autos.h` and `folk.cpp` are the cars and the people, `routes.py` says where they go. Which board shows what is the letter in its `board(...)` line: `c` the cover, `m` the cover on the tower, `w` words, `r` words that run. `tick.py` counts in the finished pictures whether every board can be seen.
- **The crowd:** poses and clothes in `crowd.cpp`, how many there are and how they jump in `../mainstage.js`.
- **The fireworks behind the stages:** `../mainstage.js` flies them; `stage/skyline.py` measures from the finished pictures where the open sky begins, so that every spark stays behind the stage and inside the picture.
- **The lights of the stages:** `../helper/Sound.cs` says how loud 24 parts of the sound are, `../beat.js` finds the beat, the quiet parts and the drops in that, and `../lights.js` runs the show: `LOOKS` are the moves of the lamps, `SCENES` says which of them belong to which part of a song, and `COLOURS` how the colours of the cover are dealt out.
- **The words before a stage:** `../chalk.js` draws them and what drips from them. Which lines belong to which way of drawing stands in `LINES` in `../gallery-lyrics.js`, how calm and how bright the chalks are in `STICKS` there.
- **Every other colour:** `../colours.js`, and the same line in `../native/Colours.h`. One line is a whole plaster: its `tones` say which colour each grey of the white or the dark one becomes. The helper makes the pictures from that (`../helper/Colours.cs`), so nothing has to be rendered again.
