# NOVA: notes for code review

NOVA is a retro arcade shooter that runs **only on iPad**, inside a Scriptable WebView (`NOVA.js` loads `NOVA.html` with `WebView.loadFile`). There is no desktop or phone target.

## Hard constraints
- Plain `<script src="...">` tags with **relative paths**. No ES modules (`import`/`export`), no bundler, no build step, no npm packages, no CDN. Files share globals.
- Load order in `NOVA.html` matters: `data/` → `shared/` → `engine/` → `game/`, with `game/main.js` last. Code may only use globals defined by files loaded before it at load time (calls inside functions run later and are fine). Flag a new file that is not added to `NOVA.html` in the right place.
- Folder names are lowercase. `shared/` holds code common to all Retro Arcade games, so it must not depend on NOVA-specific globals.
- Dev tools live only in `dev/` and are loaded only by `NOVA-dev.js` (which writes the gitignored `NOVA-dev.html`). Flag dev or cheat code added outside `dev/`, or anything in the main game that requires `dev/` to exist.
- Balance values (ships, weapons, enemies, drops, costs) belong in `data/` config (`CFG` in `data/config.js` and the other data files), not hard-coded in `game/`. A change that alters balance should bump `CFG.balance` (the balance version tag that run stats group by).
- Saves and progress are in `localStorage` under `arcade.<GAME_ID>.*` keys. New saved data must load safely when the key is missing or holds an older shape (no crash, sensible defaults).

## Do not ask for
- Refund, conversion or migration code for old saves when currency, levels, upgrades or items change. The owner resets the profile instead. Only make sure old saves still load without errors.
- Style or formatting nits, renames, JSDoc, TypeScript, tests or lint setup, or splitting into modules.

## Focus on
- **Runtime bugs**: undefined globals, load-order mistakes, typos in property names, null/undefined access, wrong units (px vs px/s, frames vs seconds), state not reset between waves/runs, timers or listeners that leak.
- **Touch and iPad issues**: multi-touch handling (touch identifiers, `touchend`/`touchcancel`), stuck controls, tap targets that are too small or overlap the on-screen stick and buttons, missing `preventDefault` causing scroll/zoom, safe areas and orientation, audio that needs a user gesture on iOS, pause/save on `visibilitychange`/`pagehide`.
- **Performance** on an iPad at 60 fps: allocations or array copies inside the per-frame loop, per-frame `localStorage` access, unbounded arrays of shots/particles/enemies, canvas state churn, `O(n²)` collision loops that grow with entity counts.
- **Save safety**: anything that could corrupt or wipe `localStorage` progress, or throw while loading it.

Keep comments short and concrete: say what breaks and when.
