# KnowYourIQ film

A 28 second ad, built in code: `seek(frame)` in `film.js` draws any frame, Chromium photographs them, ffmpeg encodes.

- `timing.json`: the one timing map. Picture and sound both read it. Change a hit there and both move.
- `film.js`, `film.css`, `index.html`: the picture. Open `index.html?format=9x16&f=300` through a local server to see one frame.
- `audio.py`: original music and effects, synthesised from `timing.json`.
- `render.mjs`, `encode.py`, `build.sh`: `film/build.sh <work dir>` renders both formats, with and without effects, in about 3 minutes. Needs Playwright (set `NODE_PATH`), ffmpeg, numpy and Pillow.
- `qa.py`: size, length, stillness, loudness and sync checks.
- `docs/`: brief and storyboard, facts, style bible, ledger.

If the price, the terms or a sample value changes on the site, change `docs/facts.json` and the text in `film.js`, then rebuild.
