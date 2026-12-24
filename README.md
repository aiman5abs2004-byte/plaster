# Plaster

A new look for **Apple Music** and **Spotify** on Windows: white plaster walls, broken open to show concrete and crystals. In the full-screen player the lyrics stand in the room as heavy cast letters, the record floats between them, and the crystals glow in the colours of the album cover.

![The full-screen player: lyrics as cast letters, the record in the middle, crystals in the colours of the cover](docs/player.jpg)

Everything comes in white and in dark grey plaster: the pages, the menus, the mini player and the room. The moon or the sun changes all of it at once. It stands after SEARCH at the top of the pages, and at the top right of the player.

<img src="docs/pages-light.jpg" width="49%" alt="A page in white plaster, here with invented albums"> <img src="docs/pages-dark.jpg" width="49%" alt="The same page in dark grey plaster">

![The room of the player in dark grey plaster](docs/player-dark.jpg)

On the beat of the lyrics the picture cuts to a drawing of the room: ink on white paper in the light one, chalk on black in the dark one.

<img src="docs/player-white.jpg" width="49%" alt="The room drawn in ink on white, the words being sung filled in"> <img src="docs/player-black.jpg" width="49%" alt="The same drawing in chalk on black">

## Install

1. Download **PlasterSetup.exe** from the [latest release](../../releases/latest).
2. Open it and choose Apple Music, Spotify or both.
3. Press **INSTALL**, then open your app from the same window.

![The setup with both apps chosen](docs/setup.jpg)

It installs only for you, asks for no admin rights, and takes about 35 MB. To change your choice or to remove everything, open **Plaster** in the Start menu.

**From version 1.1.0 on it [updates by itself](#updates).** Version 1.0.0 can't do that yet: download the new setup once and open it. Your choices stay.

**Windows may say that it protected your PC.** That happens because the file is not signed. *More info → Run anyway* opens it. If you would rather not, [build the same file yourself](#build-it-yourself). It takes one script and nothing to install.

### What you need

- Windows 11 on an x64 PC. Windows 10 should work, but nobody has tried it yet.
- **Apple Music** from the Microsoft Store, version **1.1792.39681**, **1.1792.39941** or **1.1795.14597**. The theme reaches deep into the app, so with any other version Apple Music simply keeps its own look. The setup tells you which version you have.
- **Spotify**. It was tested with 1.314.3042 from the Microsoft Store. The version from Spotify's website should work too, but has not been tried. After a Spotify update, single parts can lose the look.

## Before you install

- **Spotify's rules don't allow changing its app**, and they name the suspension of an account as a possible result ([user guidelines](https://www.spotify.com/us/legal/user-guidelines/)). Plaster only changes how the app looks and uses only what your account allows. Whether you use it is your decision.
- **Flashing pictures.** In both rooms the player cuts between light and dark, never more than three times in any one second (the limit of WCAG 2.3.1). If you are sensitive to flashing light, turn off *Animation effects* in the settings of Windows. Then there are no cuts at all.
- **While Spotify runs with the theme**, a connection for developers is open inside your PC. Other programs on the same PC could use it as well. Without the theme it is closed.
- Plaster sends nothing about you or your music anywhere. When it looks for a new version, GitHub sees the internet address of your PC, as every website does. It never changes the program files of either app, your music, your playlists or your account.

## Good to know

- **Full-screen player:** the button to the left of the playback buttons, in both apps.
- **Light or dark:** the moon or the sun after SEARCH at the top of the pages, or at the top right of the full-screen player. Both change the whole app. Until you press one of them for the first time, the app follows the colour mode of Windows. Each app remembers its own choice.
- **Customize artwork** in the full-screen player switches between CD, vinyl and tape, and changes the stone and the turntable. Drag to turn the record, double-click to look at it closely, click to open the CD case or the dust cover.
- **Mini player:** click the cover in the bar at the bottom. Its **3D** button lets the record float on the desktop.
- **Settings of Apple Music:** Ctrl + comma.
- **The player in Spotify looks blurry?** Turn on *Settings → Compatibility → Hardware acceleration* in Spotify.
- **Weak PC?** The player measures how long its pictures take and picks one of six levels by itself. Without a graphics card, on four processor cores, it still shows about 26 pictures a second at 1920 × 1080.
- **Something doesn't work?** `%LOCALAPPDATA%\Programs\Plaster\native\studio-helper.log` says what happened.

## Updates

Once a day the helper asks GitHub whether there is a newer version. If there is one, it loads it in the background and compares it with the checksum that GitHub lists. The new version goes in while neither app wears the look, or the next time you open one, which then takes about two seconds longer. Your choices stay as they are, and if anything goes wrong, so does the version you have.

- **To switch it off,** open **Plaster** in the Start menu and clear *Update by itself*. Then it asks nobody.
- **To update right now,** open the same window. If there is a newer version, the button says **UPDATE**.
- On a connection with a data limit it waits for another one.

## How it works

`Studio Helper.exe` stays in the background with about 40 MB of memory. It hands out the pages of the player on this PC only, reads song, cover and position from Windows, and gives the look to both apps when they open.

- **Apple Music** gets it through the interface that Microsoft made for visual designers. `native/` holds that part. It finds the parts of the window by name and dresses or hides them.
- **Spotify** is started with the connection that its browser engine has for developers. The helper hands the files in `spotify/` over through it.

Both show the same full-screen player, a web page with WebGL 2.

| Folder or file | What it is |
| --- | --- |
| `setup/` | The setup. `Work.cs` copies and removes, `Updates.cs` brings new versions, `Setup.cs` and `Window.xaml` are the window |
| `helper/` | The program in the background. `Update.cs` decides when a new version goes in |
| `gallery.*` | The room of the player: walls, light, crystals, light and dark, the levels for weak PCs and the drawing |
| `gallery-lyrics.js` | The lyrics: typeface, how every word arrives, the cuts and the limit for flashes |
| `scene.js`, `fullscreen-artwork.*` | The record, and the colours taken from the cover |
| `spotify/` | Spotify: pages, menus, bar, player and mini player |
| `native/` | Apple Music: the same in C++ |
| `plaster/`, `plaster-source/` | The rendered walls and the small path tracer that made them |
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
