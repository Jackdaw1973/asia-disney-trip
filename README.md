# Asia Disney trip planner
Editable static planner for a trip for two (Darren Weintraub and Nicola Ross), London to Tokyo, Shanghai and Hong Kong and back, 21 Oct to 10 Nov 2028. Nothing is booked. Plain HTML, CSS and JavaScript: no build step, no packages, no network requests, no keys.

## Run
Open a terminal in this folder and start a small local server:

    python3 -m http.server 8766 --bind 127.0.0.1

Then open http://localhost:8766/ in your browser. Press Ctrl-C in the terminal to stop it. Or run `sh serve.sh`, which picks a free port (8766 first), opens the page and prints how to stop it (`sh serve.sh --no-open` skips opening the browser).

Opening `index.html` directly (file://) also works, but without offline mode and without install.
## Install and offline
From the http address, Chrome and Edge show an install icon in the address bar. In Safari use Share, then Add to Home Screen (or Add to Dock). After one visit the planner works without a network. When a new version is available, an "Update available" bar appears at the bottom with a Reload button.
When you change a file the planner loads, change `CACHE_NAME` in `sw.js` (for example `asia-disney-planner-v2`) and add any new files to its `REQUIRED` list, otherwise installed copies keep the old files while offline.
## Backup
Your data lives only in this browser (localStorage key `asia-disney-planner-data`, schema version 2). Clearing site data deletes it. In the Backup tab, Export JSON saves a file, Import JSON loads one back, and Restore snapshot returns to the copy kept before the last upgrade, import or reset. Older data is upgraded on load by the steps in `MIGRATIONS` (`js/logic.js`), and the old copy is kept as a snapshot.
## Files
- `index.html`: markup and CSS.
- `js/data.js`: the single source of truth. `makeDefaultData()` is the starting data; `REFERENCE` holds the read-only facts with status, source and date checked.
- `js/logic.js`: dates, time zones, budget maths, checks, storage, migration, export and import.
- `js/render.js`, `js/actions.js`: rendering and events.
- `manifest.json`, `sw.js`, `offline.html`, `icons/`: install and offline support. `tools/make_icons.py` regenerates the icons.
- `serve.sh`: starts a local server.
- `tests/`: headless Chrome tests.

## Data
Stored in localStorage key `asia-disney-planner-data` with `schemaVersion` (currently 2). Schema 2 keeps a food level and a local-transport on/off switch on each stop, and a list of optional extras; schema 1 data is upgraded on load (the old trip-wide food level is copied to every stop). `MIGRATIONS` in `js/logic.js` upgrades older data. A snapshot is kept before any upgrade, import or reset. The Backup tab exports and imports JSON. Ticks from the original page's checklist are carried over once on first load.

## Mix and match
In the Budget tab, choose each flight, hotel, park ticket, local transport and food level on its own, or click Budget, Mid or Premium to set them all at once and then change single items. Choosing None leaves an item out. Seven optional extras (Premier Access, transfers, passes, insurance, baggage, eSIM, souvenirs) are off by default and only count when ticked with your own GBP estimate; they are never part of a preset. The total shows a low to high range for the whole party with an editable contingency percentage.
## Test
    sh tests/run.sh
Starts a server on port 8793 (override with `PORT=...`; it takes about 2.5 minutes). It runs `tests/smoke.html` over http in the London and Pacific/Auckland time zones (budget maths, mix and match, export and import, migration of the frozen schema 1 file `tests/fixtures/schema1-data.json`), loads `index.html` from file://, runs `tests/sw.html` (service worker and caches) and `tests/update.html` (update bar, reload once) in real time, then stops the server. Exit 0 only if everything passes and Chrome logs no console errors.
## Facts
Verification detail is in the Facts tab. All prices are 2026/27 figures seen on 2026-12-08; no 2028 prices exist. Nicola Ross's passport nationality is unconfirmed and entry rules assume British passports.
