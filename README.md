# NOVA

A pixel-art drifting-rock space shooter in a single HTML file.

- `NOVA.html` is the whole game. Open it in Safari, or edit it in Textastic.
- `NOVA.js` is the Scriptable launcher. It opens `NOVA.html` from iCloud Drive in a WebView.

The game stays one file on purpose, because the Scriptable launcher loads just that file. Inside it there are two `<script>` blocks:

1. **`NOVA_CONFIG`** (the first one) holds every number and every piece of content you would want to tune or add.
2. **The game code** (the second one) only reads the config.

Most balancing and content work happens in the first block.

## Map of `NOVA_CONFIG`

| Section | What it holds |
| --- | --- |
| `stats` | Base ship stats. Every ship starts from these values. |
| `boons` | Stat modifiers. Ships are built out of boons. |
| `ships` | The Hangar. Each ship has a sprite, a cost, a weapon and its boons. |
| `weapons`, `looks` | Main-gun types and how projectiles are drawn. |
| `abilities` | The touchpad ability slot (Nova Pulse, Shard Storm, …). |
| `upgrades`, `upgradeCosts` | Armory tracks, bought with Nova Shards. |
| `charms` | Armory modules. These are stat modifiers too. |
| `weaponRanks` | What weapon RANK 0–3 adds. You earn ranks by clearing waves cleanly. |
| `enemies`, `needleOdds`, `raiders`, `boss`, `comets`, `flitters`, `orbiters` | Hostiles and allies. |
| `meteors` | The meteor field. |
| `player`, `controls`, `speedBonus`, `charge`, `economy`, `rarity` | Lives, warp, touch feel, points, Nova Shards, Pilot Rank and warp starts. |
| `sounds`, `beat` | Every sound effect, written as notes. |
| `colors`, `palettes`, `shipColors`, `sprites`, `icons` | All visuals. |
| `achievements`, `achievementGoals` | Achievement names and the counts they need. |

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

**Add a ship.** Copy an entry in `ships` and give it a new `id`, `name`, `cost`, `boons` and 9×9 `rows`. In the rows, `A` is the body, `C` is the accent, `W` is white and `B` is violet. The ship appears in the Hangar automatically. The Hangar has room for 6 cards.

**Add a boon.** Add an entry to `boons` with `mods` pointing at any stats, then use its id in a ship's `boons`. Set `economy.levelUpBoonCards: true` to offer boons as level-up cards again. Cards stack on top of the ship's own boons.

**Add a stat.** Add it to `stats` with a `base`, then read it in the game code with `S().yourStat`.

**Add a weapon type.** Add an entry to `weapons` (`count`, `spread`, `speedMul`, `lifeMul`, `gapMul`, `look`, `sound`) and set `weapon: "<id>"` on a ship. There is a commented-out `scatter` example. For a new projectile look, add an entry to `looks` that uses the style `bolt`, `dot` or `plasma`. A new style needs a draw function in `SHOT_STYLES` in the game code.

**Add an ability.** Add an entry to `abilities` that reuses one of the existing types (`pulse`, `seekers`, `beam`, `spread`) with its own numbers, name, `rank` and 7×7 `slot` art. It shows up in the Armory and in How to Play. A completely new behavior needs a `use` function registered in `ABILITY_TYPES` in the game code.

**Add an enemy.** Add an entry to `enemies` with `ai` (`cruise`, `weave` or `lancer`), `fire`, `points`, `fromWave` and `weight`. Then add its `<sprite>0` and `<sprite>1` frames to `sprites` and its colors to `colors.enemy`. A new movement pattern needs a function in `RAIDER_AI` in the game code.

**Change or add a sound.** Each entry in `sounds` is a list of notes that play together:

- `{ tone: Hz, dur, wave, vol, slide, at }` is a single note.
- `{ noise: dur, vol, filter, at }` is a burst of noise.
- `{ arp: [Hz, …], dur, wave, vol, step, slide }` is a quick run of notes.

Any sound name works as `sfx.<name>()` in the game code.

**Change visuals.** Pixel sprites live in `sprites` and menu icons in `icons`. Colors live in `colors` and `palettes`. A sprite's color can be `"#rrggbb"`, `"player"`, `"violet"`, `"pal.<key>"` or `"enemy.<id>"` / `"enemy.<id>.dark"`.

If a config entry names a boon, stat, weapon, sound, sprite or color that doesn't exist, the game logs a `NOVA config:` warning in the console and skips it, so you can spot typos.

Keep the ids of ships, upgrades, charms and abilities stable once they are released, because saves refer to them.
