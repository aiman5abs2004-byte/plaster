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
| `word-*.png`, `shelf-*.png` (cast words, and the moon that switches to the dark mode) | `node make.mjs words out` | `python rgba.py 238,237,234 out/word-*.rgba out/shelf-*.rgba`, and copy the files without `-on` and `-part`, except `word-sun.png` and `word-ash-sun.png` |
| `bar.png` (concrete of the player bar) | `node make.mjs bar out` | `python rgba.py 238,237,234 out/slab-*.rgba`, then `python bar.py out/slab-on.png ../plaster/bar.png` |
| `cover.png` (empty cover of the mini player) | `node make.mjs cover out` | `python rgba.py 238,237,234 out/cover-700x700.rgba`, and copy `cover.png` |
| `dark/*.png` (breaks, words and cover for the dark mode) | `title`, `shelf`, `cover` and `words` as above, all in the same `out`, with `rgba.py` also for the `-part` files | `python dark.py out ../plaster` |

`238,237,234` is the colour of the wall. The `-on` files show a piece on that wall, just for a look. The `-part` files say what every point is made of: letter or crystal in red, broken plaster in green.

## Where to change what

- **Breaks and crystals on the pages:** the numbers in `make.mjs`.
- **Breaks and crystals in the player's room:** `roomWalls` in `scenes.js`. Which crystal gets which of the cover's colours is the table `SLOTS` there.
- **Which colours are taken from a cover:** `coloursOf` in `../fullscreen-artwork.js`, at most four. A cover with one colour lights every crystal the same.
- **Broken corners of the records:** `WOUNDS` and `BODIES` in `wounds.js`.
- **How a break crumbles and how crystals lie in it:** `pits.js`. Both ends of every crystal stay buried in the plaster.
- **The room as a chalk drawing (black pictures of the player):** `lines.py` finds the lines in the finished pictures. How they are drawn is set in `sketchShader` and `ROOM_LOOKS` in `../gallery.js`.
- **Light and material:** `bake.js`.
- **Cast words and the concrete of the bar:** `decals.js`.
- **Colours of the dark mode:** the first lines of `dark.py`. The pages around the pieces have theirs in `../spotify/theme.css` and `../native/Browsing.h`.
