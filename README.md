# NOVA

A pixel-art drifting-rock space shooter for iPad.

- `NOVA.html` is the page. It loads the files below with plain `<script src>` tags (no modules), data first and the game last. Open it in Safari, or edit everything in Textastic.
- `NOVA.js` is the Scriptable launcher. It opens `NOVA/NOVA.html` from iCloud Drive with `WebView.loadFile`, so the relative paths to the other files work. Keep the whole folder together, with lowercase `data`, `engine` and `shared` folders.

## Files

| File | What it holds |
| --- | --- |
| `data/config.js` | `NOVA_CONFIG`: **`pixelScale`** (size on screen), base stats, boons, ships, weapons, abilities, Armory, economy, achievements. |
| `data/palette.js` | `PALETTE`: colors, sector palettes and the ship color letters. |
| `data/sprites.js` | `SPRITES`, `ICONS`, `ABILITY_ART`: every sprite (16-bit style), menu icon and ability slot. |
| `data/sounds.js` | `SOUNDS` (the sound FX library), `SHIP_SOUND_DEFAULTS`, `SOUND_EVENTS`, `MUSIC`. |
| `data/enemies.js` | `ENEMY_DATA`: raiders, the Harrow, comets, Flitters, orbiters. |
| `data/levels.js` | `LEVELS`: the meteor field and raider waves. |
| `shared/arcade.css` | Page styles shared by every Retro Arcade game. |
| `shared/pixels.js` | Pixel drawing: the 3x5 font, color mixing, dithering, pixel lines and frames. |
| `shared/audio.js` | Web Audio blips: `tone`, `noise`, `playNotes`, mute. |
| `shared/screen.js` | Fits the pixel canvas to the iPad screen and its safe areas. |
| `shared/touch.js` | The iPad touch controller: stick, FIRE and ability buttons, live stick display, both orientations. |
| `engine/screen.js` | NOVA's screen size, canvas and `layoutScreen()`. |
| `engine/collide.js` | Wraparound positions and distances. |
| `engine/render.js` | Colors, sprite caches (ship headings, spinning meteors), text, drawing across the wrap. |
| `engine/sound.js` | `playSound`, `sfx.<event>()` and per-ship sounds. |
| `engine/input.js` | Connects the controller to NOVA, and handles every other tap. |
| `NOVA.html` (inline script) | The gameplay and menus (split up in step 3). |

Script order in `NOVA.html`: `data/` first, then `shared/`, then `engine/`, then the inline game code.

## Controls (iPad)

- **Stick:** put your thumb down anywhere in the stick area and drag. A short drag steers, a longer one also thrusts. While you drag, the controller shows the anchor ring, your thumb, the direction and a THRUST meter.
- **FIRE:** hold it.
- **Ability buttons:** the two abilities you picked in the Armory (ABILITIES, PICK TWO). Tapping one there puts it on button 1 and moves the old button 1 to button 2. Abilities share the charges you earn by breaking things, except WARP, which jumps to the safest spot nearby and recharges on its own timer.
- Landscape puts the stick and the buttons in the bottom corners; portrait puts them side by side along the bottom. The layout follows the iPad as it turns. Pick the stick side and the drag sensitivity in the menu under CONTROLS.

## How ship stats work

A ship's final stats are worked out like this:

```
base (stats) → the ship's boons → the ship's own mods → Armory upgrades → equipped charms → weapon rank
```

Every modifier has the same shape, `{ statName: { add, pct, mul } }`, and the values are **per level**:

- `add` adds a flat amount. For example, `shots: { add: 1 }` gives +1 shot on screen per level.
- `pct` adds a percent of the stat. For example, `fireGap: { pct: -0.06 }` makes you fire 6% faster per level. Percents add together (3 × +10% = +30%), so stacking stays predictable.
- `mul` multiplies the stat. For example, `orbiterGap: { mul: 0.7 }`.

The formula is `final = (base + Σadd) × (1 + Σpct) × Πmul`. The result is then clamped to the stat's `min`/`max` and rounded if the stat sets `round`.

Base stats are kept modest on purpose: a ship's boons are what make it strong. The Hangar shows the selected ship's key stats under the buttons. For a full table, open the browser console and run `novaShipStats()`.

## Common edits

**Tune a ship.** Change the levels in its `boons`, for example `{ engine: 2, rapid: 1 }`. You can also give it a quirk or a drawback with `mods`, for example `mods: { shotLife: { pct: -0.3 } }`.

**Add a ship.** Copy an entry in `ships` and give it a new `id`, `name`, `cost`, `boons`, `sprite` and `sounds`. Draw its sprite in `data/sprites.js` as an 11×11 `ship_<name>` entry, nose up; the letters are listed at the top of that file (colors in `PALETTE.shipColors`). The ship appears in the Hangar automatically. The Hangar has room for 6 cards.

**Change a ship's sounds.** Each ship has `sounds: { fire, thrust, boost, hit, death, ability }`, each a name from `SOUNDS` in `data/sounds.js`. Slots you leave out use `SHIP_SOUND_DEFAULTS`. On the fly, from the console: `setShipSound("hull_dart", "fire", "railgun")` (kept on this device), `resetShipSounds()`, `playSound("railgun")`, `soundNames()`.

**Add a boon.** Add an entry to `boons` with `mods` pointing at any stats, then use its id in a ship's `boons`. Set `economy.levelUpBoonCards: true` to offer boons as level-up cards again. Cards stack on top of the ship's own boons.

**Add a stat.** Add it to `stats` with a `base`, then read it in the game code with `S().yourStat`.

**Add a weapon type.** Add an entry to `weapons` (`count`, `spread`, `speedMul`, `lifeMul`, `gapMul`, `look`, `sound`) and set `weapon: "<id>"` on a ship. There is a commented-out `scatter` example. For a new projectile look, add an entry to `looks` that uses the style `bolt`, `dot` or `plasma`. A new style needs a draw function in `SHOT_STYLES` in the game code.

**Add an ability.** Add an entry to `abilities` that reuses one of the existing types (`pulse`, `seekers`, `beam`, `spread`, `warp`) with its own numbers, name, `rank` and `sound`, and its 7×7 slot art in `ABILITY_ART` (`data/sprites.js`). It shows up in the Armory and in How to Play. A completely new behavior needs a `use` function registered in `ABILITY_TYPES` in the game code.

**Add an enemy.** Add an entry to `enemies` with `ai` (`cruise`, `weave` or `lancer`), `fire`, `points`, `fromWave` and `weight`. Then add its `<sprite>0` and `<sprite>1` frames to `SPRITES` and its four colors (main, dark, hi, deep) to `PALETTE.colors.enemy`. A new movement pattern needs a function in `RAIDER_AI` in the game code.

**Change or add a sound.** Each entry in `SOUNDS` (`data/sounds.js`) is a list of notes that play together:

- `{ tone: Hz, dur, wave, vol, slide, at }` is a single note.
- `{ noise: dur, vol, filter, at }` is a burst of noise.
- `{ arp: [Hz, …], dur, wave, vol, step, slide }` is a quick run of notes.

Any library name or `SOUND_EVENTS` name works as `sfx.<name>()` in the game code. To change what a game event plays (the boss entrance, gem pickup, …), change its name in `SOUND_EVENTS`.

**Change visuals.** Sprites and icons live in `data/sprites.js`, colors in `data/palette.js`. A sprite's color can be `"#rrggbb"`, `"player"`, `"violet"`, `"pal.<key>"` or `"enemy.<id>"` with `.hi`, `.dark` or `.deep`. Change `NOVA_CONFIG.pixelScale` to make everything bigger or smaller on screen.

If a config entry names a boon, stat, weapon, sound, sprite or color that doesn't exist, the game logs a `NOVA config:` warning in the console and skips it, so you can spot typos.

Keep the ids of ships, upgrades, charms and abilities stable once they are released, because saves refer to them.
