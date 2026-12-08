# Asia Disney trip planner
Editable static planner for a trip for two (Darren Weintraub and Nicola Ross), 21 Oct to 10 Nov 2028 (21 days): London to Tokyo, Shanghai, Hong Kong and Singapore (with a 3-night Disney Adventure cruise, Mon 6 to Thu 9 Nov), then Singapore to London. This is Option B3 from the cruise report. Nothing is booked. Plain HTML, CSS and JavaScript: no build step, no packages, no network requests, no keys.

## Run
Open a terminal in this folder and start a small local server:

    python3 -m http.server 8766 --bind 127.0.0.1

Then open http://localhost:8766/ in your browser. Press Ctrl-C in the terminal to stop it. Or run `sh serve.sh`, which picks a free port (8766 first), opens the page and prints how to stop it (`sh serve.sh --no-open` skips opening the browser).

Opening `index.html` directly (file://) also works, but without offline mode and without install.
## Install and offline
From the http address, Chrome and Edge show an install icon in the address bar. In Safari use Share, then Add to Home Screen (or Add to Dock). After one visit the planner works without a network. When a new version is available, an "Update available" bar appears at the bottom with a Reload button.
When you change a file the planner loads, change `CACHE_NAME` in `sw.js` (for example `asia-disney-planner-v3`) and add any new files to its `REQUIRED` list, otherwise installed copies keep the old files while offline.
## Backup
Your data lives only in this browser (localStorage key `asia-disney-planner-data`, schema version 3). Clearing site data deletes it. In the Backup tab, Export JSON saves a file, Import JSON loads one back, and Restore snapshot returns to the copy kept before the last upgrade, import or reset. Older data is upgraded on load by the steps in `MIGRATIONS` (`js/logic.js`), and the old copy is kept as a snapshot.
## Files
- `index.html`: markup and CSS.
- `js/data.js`: the single source of truth. `makeDefaultData()` is the starting data; `REFERENCE` holds the read-only facts with status, source and date checked.
- `js/logic.js`: dates, time zones, budget maths, checks, storage, migration, export and import.
- `js/legacy.js`: the schema 2 to 3 migration (moves unedited defaults to the cruise plan, keeps your entries).
- `js/render.js`, `js/actions.js`: rendering and events.
- `manifest.json`, `sw.js`, `offline.html`, `icons/`: install and offline support. `tools/make_icons.py` regenerates the icons.
- `serve.sh`: starts a local server.
- `tests/`: headless Chrome tests.

## Data
Stored in localStorage key `asia-disney-planner-data` with `schemaVersion` (currently 3). Schema 3 adds the Singapore stop and nights on the ship, the cruise (`cruise`, `cruiseOptions`), a day type, city and overnight on each itinerary day, and a cabin in each package. Schema 2 keeps a food level and a local-transport on/off switch on each stop, and a list of optional extras; schema 1 data is upgraded on load (the old trip-wide food level is copied to every stop). `MIGRATIONS` in `js/logic.js` upgrades older data. The 2 to 3 step (`js/legacy.js`) keeps notes, booking statuses, actual costs, checklist ticks, extras and anything else you edited; fields you never edited move to the new itinerary, and a trip you had moved to other dates stays moved by the same number of days. A snapshot is kept before any upgrade, import or reset. The Backup tab exports and imports JSON. Ticks from the original page's checklist are carried over once on first load.

## Mix and match
In the Budget tab, choose each flight, hotel, park ticket, local transport and food level on its own, or click Budget, Mid or Premium to set them all at once and then change single items. Choosing None leaves an item out. Seven optional extras (Premier Access, transfers, passes, insurance, baggage, eSIM, souvenirs) are off by default and only count when ticked with your own GBP estimate; they are never part of a preset. The total shows a low to high range for the whole party with an editable contingency percentage.
## Disney cruise
The cruise is a reference plan. Disney has not put any 2028 Disney Adventure sailing on sale (the latest on sale is Thu 30 Dec 2027). The sailing date (Mon 6 Nov 2028) follows the 2027 pattern of 3-night sailings on Mondays, and the fares (Oceanview US$1,318, Verandah US$1,438 for two adults sharing, before US$16 per guest per night gratuities) are the lowest 2026/27 fares. The high case is 1.5 times the fare plus gratuities, an illustrative planning allowance and not a price. Only 3-night sailings and the Oceanview and Verandah cabins are offered. Singapore hotels are Mid and High only; the Budget preset uses the Mid hotel.
To update it once Disney publishes 2028 sailings: open the Disney cruise tab, enter the real sailing date and the real fare for your cabin (and the gratuity rate if it changed), then check that the Singapore hotel nights still match (change the first flight date or the Singapore nights in the Overview if the sailing is on a different day). The Checks panel in the Overview flags a sailing outside the Singapore stay. Pick the cabin in the Budget tab under Mix and match.
## Test
    sh tests/run.sh
Starts a server on port 8793 (override with `PORT=...`; it takes about 4 minutes). It runs `tests/smoke.html` over http (host name `smoke.test`, mapped to 127.0.0.1 so no service worker registers under virtual time) in the London and Pacific/Auckland time zones (budget maths, the B3 itinerary and preset totals against the cruise report, mix and match, export and import, migration of the frozen schema 1 and schema 2 files in `tests/fixtures/`), loads `index.html` from file://, runs `tests/sw.html` (service worker and caches) and `tests/update.html` (update bar, reload once) in real time, then stops the server. Exit 0 only if everything passes and Chrome logs no console errors.
## Facts
Verification detail is in the Facts tab. All prices are 2026/27 figures seen on 2026-12-08; no 2028 prices or cruise sailings exist. Nicola Ross's passport nationality is unconfirmed and entry rules assume British passports.
