# Plaster

A new look for **Apple Music** and **Spotify** on Windows: white plaster walls, broken open to show concrete and crystals. In the full-screen player the lyrics stand in the room as heavy cast letters, the record floats between them, and the crystals glow in the colours of the album cover.

![The full-screen player: lyrics as cast letters, the record in the middle, crystals in the colours of the cover](docs/player.jpg)

Everything comes in eight colours of plaster: **Bright**, **Dark**, **Crimson**, **Malachite**, **Lapis**, **Umber**, **Sandstone** and **Rose Quartz**. A menu changes the pages, the menus, the mini player and the room at once. It stands after SEARCH at the top of the pages, and at the top right of the player.

![The same page in all eight colours](docs/colours.jpg)

<img src="docs/pages-light.jpg" width="49%" alt="A page in white plaster, here with invented albums"> <img src="docs/pages-dark.jpg" width="49%" alt="The same page in dark grey plaster">

![The room of the player in dark grey plaster](docs/player-dark.jpg)

The full-screen player has four themes. **Shards** is the plaster room with the record. **DJ Set** is an open-air festival stage, cast in the plaster you chose: the cover plays on its screens, its lamps and beams take the colours of the cover, and a crowd in front of it jumps for as long as the song plays. The lights follow the music itself: slow in the quiet parts, closer and faster in a build-up, and all open on the drop, with lasers, smoke and confetti. The words stand left and right of the stage as lines of chalk in the colours of the cover, and the lowest row drips. There are two stages, **2026** and **2018**.

**Building** is New York's Times Square in its real size, by day or by night: the cover on the tower in the middle and on every printed board, and the words of the song on the screens around it, one word on each. The screens show the rows of lamps they are made of, and behind the windows are furnished shops and offices. They come from left to right, each as it is sung, and stay until the next line. Cars and people keep to their lights and crossings, and clouds with real depth drift over the houses. In the breaks the player walks through the square, so that every board comes into view. The colour of the menu sets the time of the day: Bright is a clear day, Sandstone the last sun, Lapis the blue hour, Dark a wet night. No real advertisement or logo is shown. The outlines of the houses come from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors.

![Times Square by night: the cover on the tower, one word of the song on each screen](docs/player-building.jpg)

![The same square on a clear day](docs/player-building-day.jpg)

**Globe** is a city in the desert, seen from a drone that hangs still in the air. The cover is wrapped around a giant ball of lamps and turns slowly with it, and its light lies on the town around. The words stand left and right as lines of chalk. The outlines of houses and roads come from [OpenStreetMap](https://www.openstreetmap.org/copyright) as well, © OpenStreetMap contributors. No name or logo of a hotel is shown.

![The globe with the cover around it, and the words in chalk left and right](docs/player-globe.jpg)

In Shards the picture cuts to a drawing of the room on the beat of the lyrics: dark ink on paper in the light colours, chalk on black in the dark ones.

<img src="docs/player-white.jpg" width="49%" alt="The room drawn in ink on white, the words being sung filled in"> <img src="docs/player-black.jpg" width="49%" alt="The same drawing in chalk on black">

## Install

1. Download **PlasterSetup.exe** from the [latest release](../../releases/latest).
2. Open it and choose Apple Music, Spotify or both.
3. Press **INSTALL**, then open your app from the same window.

![The setup with both apps chosen](docs/setup.jpg)

It installs only for you, asks for no admin rights, and takes about 76 MB. To change your choice or to remove everything, open **Plaster** in the Start menu.

**From version 1.1.0 on it [updates by itself](#updates).** Version 1.0.0 can't do that yet: download the new setup once and open it. Your choices stay.

**Windows may say that it protected your PC.** That happens because the file is not signed. *More info → Run anyway* opens it. If you would rather not, [build the same file yourself](#build-it-yourself). It takes one script and nothing to install.

### What you need

- Windows 11 on an x64 PC. Windows 10 should work, but nobody has tried it yet.
- **Apple Music** from the Microsoft Store, version **1.1792.39681**, **1.1792.39941**, **1.1795.14597** or **1.1795.15105**. The theme reaches deep into the app, so with any other version Apple Music simply keeps its own look. The setup tells you which version you have.
- **Spotify**. It was tested with 1.314.3042 from the Microsoft Store. The version from Spotify's website should work too, but has not been tried. After a Spotify update, single parts can lose the look.

## Before you install

- **Spotify's rules don't allow changing its app**, and they name the suspension of an account as a possible result ([user guidelines](https://www.spotify.com/us/legal/user-guidelines/)). Plaster only changes how the app looks and uses only what your account allows. Whether you use it is your decision.
- **Flashing pictures.** With Shards the player cuts between light and dark, and with DJ Set, Building and Globe the lights move and pulse with the music. All four are made never to flash more than three times in any one second (the limit of WCAG 2.3.1). If you are sensitive to flashing light, turn off *Animation effects* in the settings of Windows. Then there are no cuts at all, and the lights stand still.
- **With DJ Set, Building and Globe the helper listens to the music.** While a stage, the square or the globe is on the screen and a song plays, it measures how loud 24 parts of the sound are, from low to high, so that the lights can follow. It hears only Apple Music or Spotify, never the microphone or another program. The numbers stay on your PC, and nothing is recorded.
- **While Spotify runs with the theme**, a connection for developers is open inside your PC. Other programs on the same PC could use it as well. Without the theme it is closed.
- Plaster sends nothing about you or your music anywhere. When it looks for a new version, GitHub sees the internet address of your PC, as every website does. It never changes the program files of either app, your music, your playlists or your account.

## Good to know

- **Full-screen player:** the button to the left of the playback buttons, in both apps.
- **Colour:** the half-filled disc after SEARCH at the top of the pages, or at the top right of the full-screen player. Both open the same menu and change the whole app. Until you choose a colour for the first time, the app is Bright or Dark, whichever Windows is set to. Each app remembers its own choice.
- **Theme:** in the same menu, above the colours. With **DJ Set**, a row for the stage appears below it.
- **Customize artwork** in the full-screen player switches between CD, vinyl and tape, and changes the stone and the turntable. Drag to turn the record, double-click to look at it closely, click to open the CD case or the dust cover.
- **Mini player:** click the cover in the bar at the bottom. Its **3D** button lets the record float on the desktop.
- **Settings of Apple Music:** Ctrl + comma.
- **The player in Spotify looks blurry?** Turn on *Settings → Compatibility → Hardware acceleration* in Spotify.
- **Weak PC?** The player measures how long its pictures take and picks one of six levels by itself. Without a graphics card, on four processor cores, it still shows about 26 pictures a second with Shards and 17 with DJ Set, at 1920 × 1080.
- **Something doesn't work?** `%LOCALAPPDATA%\Programs\Plaster\native\studio-helper.log` says what happened.

## Updates

Once a day the helper asks GitHub whether there is a newer version. If there is one, it loads it in the background and compares it with the checksum that GitHub lists. The new version goes in while neither app wears the look, or the next time you open one, which then takes about two seconds longer. Your choices stay as they are, and if anything goes wrong, so does the version you have.

- **To switch it off,** open **Plaster** in the Start menu and clear *Update by itself*. Then it asks nobody.
- **To update right now,** open the same window. If there is a newer version, the button says **UPDATE**.
- On a connection with a data limit it waits for another one.

## How it works

`Studio Helper.exe` stays in the background with about 40 MB of memory. It hands out the pages of the player on this PC only, reads song, cover and position from Windows, tells the stages and the square how loud the music is, and gives the look to both apps when they open.

- **Apple Music** gets it through the interface that Microsoft made for visual designers. `native/` holds that part. It finds the parts of the window by name and dresses or hides them.
- **Spotify** is started with the connection that its browser engine has for developers. The helper hands the files in `spotify/` over through it.

Both show the same full-screen player, a web page with WebGL 2.

| Folder or file | What it is |
| --- | --- |
| `setup/` | The setup. `Work.cs` copies and removes, `Updates.cs` brings new versions, `Setup.cs` and `Window.xaml` are the window |
| `helper/` | The program in the background. `Update.cs` decides when a new version goes in |
| `colours.js` | The colours of the plaster. White and dark grey are pictures, the others are made from these two with a pigment |
| `gallery.*` | The room of the player: walls, light, crystals, the levels for weak PCs and the drawing |
| `gallery-lyrics.js` | The lyrics: typeface, how every word arrives, the cuts and the limit for flashes |
| `mainstage.js` | The stages of the theme DJ Set: screens, lamps, beams, smoke and the crowd |
| `beat.js`, `lights.js` | Their light show: the beat, the quiet parts and the drops in what `helper/Sound.cs` hears, and what the lamps make of them |
| `chalk.js` | The words before a stage, drawn in the colours of the cover |
| `square.js` | The square of the theme Building: screens, glass, wet street, light rays, the times of the day and the views in the breaks |
| `square-words.js`, `square-life.js`, `square-plan.js` | The words on the screens, the cars and people, and where every board is |
| `globe.js`, `globe-life.js`, `globe-plan.js` | The theme Globe: the ball of lamps with the cover, its light on the town, the traffic, and where everything is |
| `scene.js`, `fullscreen-artwork.*` | The record, and the colours taken from the cover |
| `spotify/` | Spotify: pages, menus, bar, player and mini player |
| `native/` | Apple Music: the same in C++ |
| `plaster/`, `plaster-source/` | The rendered walls, stages, houses and people, and the small path tracers that made them |
| `index.html`, `studio.*`, `style.css` | An older preview for the browser, with its own look |

## Build it yourself

You need nothing but Windows. In PowerShell, in this folder:

```powershell
powershell -ExecutionPolicy Bypass -File "setup\Build Setup.ps1"
```

This makes `PlasterSetup.exe` with the C# compiler that is part of Windows. `setup\Test Setup.ps1` then installs, changes, repairs, updates and removes it in folders for tests, without touching your apps.

A copy that you built yourself takes its updates from this project too. If you changed something and want to keep it, clear *Update by itself*. In a project of your own, put its number into `Releases` in `setup/Places.cs`.

The part for Apple Music is included ready-made. To build that as well, install the Visual Studio 2022 Build Tools with C++ and add `-Native`.

**A new version:** change `Version` in `setup/Places.cs`, say in `setup/NOTES.md` what is new, then push a tag with the same number, such as `v1.1.1`. GitHub builds and tests the setup and puts it on the Releases page. Every PC with *Update by itself* has it about a day later.

**Something is wrong with it?** Mark the release as a pre-release on GitHub, or delete it. No other PC takes it then, and where it only lies ready it is thrown away. PCs that have it already need a fixed version with a higher number.

**A new version of Apple Music:** add it to `helper/Versions.cs`, build, and try it. The theme does nothing on versions that are not in that list.

## Rights

Plaster is an independent project. It has nothing to do with Apple or Spotify, and their names belong to them. It contains no parts of either app.

The typefaces [Anton](fonts/Anton-OFL.txt) and [Archivo Black](fonts/ArchivoBlack-OFL.txt) are under the SIL Open Font License. No licence has been chosen for the rest yet.
