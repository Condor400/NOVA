# NOVA

A pixel-art drifting-rock space shooter for iPad.

- `NOVA.html` is the page. It loads the files below with plain `<script src>` tags (no modules), data first and the game last. Open it in Safari, or edit everything in Textastic.
- `NOVA.js` is the Scriptable launcher. It opens `NOVA/NOVA.html` from iCloud Drive with `WebView.loadFile`, so the relative paths to the other files work. Keep the whole folder together, with lowercase `data`, `engine` and `shared` folders.
- `NOVA-assets.js` is the asset viewer launcher: every sprite, ship, enemy, boss, orbiter, meteor, shot, icon, palette and sound, drawn by the game's own code (see Asset viewer below).
- `NOVA-tuner.js` opens the tuner (`tuner.html`): every value of the ships and weapons with damage numbers, on a page of its own (see Tuner below).
- `NOVA-dev.js` is the developer launcher: the same game plus the developer menu from `dev/` (see Developer build below).

## Files

| File | What it holds |
| --- | --- |
| `data/check.js` | Loads first: makes `NOVA_CONFIG`, and `novaDataCheck()`, which shows a page naming the broken file when a data file has a typo (and stops all saving). A new data file needs a line in its `NOVA_DATA`. |
| `data/config/stats.js` | The balance tag, base stats, fuel and boons. This file and the six below fill `NOVA_CONFIG`. |
| `data/config/ships.js` | `ships`: every ship's gun, boons, orbiters, abilities and sprite; ship headings and exhaust. |
| `data/config/weapons.js` | `weapons`: every gun and its signature bolt; the signature meter, the bolt racks, seeking. |
| `data/config/weapon-effects.js` | Looks only: the Nova Bolt, signature bolt trails and impacts, and how shots are drawn (`looks`). |
| `data/config/abilities.js` | Abilities and wingmen, the LAUNCH BAY (`loadout`), the test flight, permanent ship upgrades and growth. |
| `data/config/game.js` | Size on screen (**`pixelScale`**), graphics, controls, physics, player, expedition, pulsar, economy and the currency name (`CURRENCY`). |
| `data/config/text.js` | Achievements, ship lines and lore, ability texts, and `shipIds` (each ship's id and hull class). |
| `data/palette.js` | `PALETTE`: colors, sector palettes and the ship color letters. |
| `data/sprites.js` | `SPRITES`, `ICONS`, `ABILITY_ART`, `MISSILE_ART`: every sprite (16-bit style), menu icon, ability slot and signature missile. |
| `data/sprites-fine.js` | `FINE_SPRITES`: the same sprites with 3 x 3 dots per pixel, drawn when the field is fine (`graphics.finePixels: 3`). **ART STYLE** in the game menu's SETTINGS picks FINE or CLASSIC (kept in `localStorage` as `nova.art`; only the drawing changes; `?fine=0` or `?fine=1` in the page's address overrides it). |
| `data/sounds.js` | `SOUNDS` (the sound FX library), `HULL_SOUNDS`, `SHIP_SOUND_DEFAULTS`, `SOUND_EVENTS`, `MUSIC`. |
| `data/config/enemies.js` | `ENEMY_DATA`: the Vetch alien castes (ids still `manta`, `needle` ...; each with a `move` steering profile), elite affixes, the bosses (Harrow, Maw, Spindle) and their lore, comets, larvae (`flitters`), orbiters. |
| `data/config/levels.js` | `LEVELS`: the meteor field and raider waves. |
| `data/config/pilot.js` | `PILOT`: medals and their tiers, rank names and rewards, challenges, ship mastery. |
| `data/config/areas.js` | `AREAS`: the route (`route`: each wave's area, heat and way in), the three acts, the areas, heat modifiers and sector events. |
| `shared/arcade.css` | Page styles shared by every Retro Arcade game. |
| `shared/pixels.js` | Pixel drawing: the 3x5 font, color mixing, dithering, pixel lines and frames. |
| `shared/audio.js` | Web Audio blips: `tone`, `noise`, `playNotes`, mute. |
| `shared/screen.js` | Fits the pixel canvas to the iPad screen and its safe areas. |
| `shared/touch.js` | The iPad touch controller: stick, FIRE and ability buttons, live stick display, both orientations. |
| `engine/screen.js` | NOVA's screen size, canvas and `layoutScreen()`. |
| `engine/collide.js` | Wraparound positions and distances. |
| `engine/render.js` | Colors, sprite caches (ship headings, spinning meteors), text, drawing across the wrap. |
| `engine/fine.js` | Art drawn by code on a fine field: shots, missiles, letters, icons, boxes, the derelict, the convoy and the station. |
| `engine/sound.js` | `playSound`, `sfx.<event>()` and per-ship sounds. |
| `engine/input.js` | Connects the controller to NOVA, and handles every other tap. |
| `game/core.js` | Short names for the config, content tables, ship stats `S()`, high scores, run stats, achievements. |
| `game/progress.js` | The vault, Pilot Rank, saving and the Hangar. |
| `data/config/salvage.js` | Ship blueprints (named parts), crate sources and favoured frames, scrap, fabricate and assembly prices, and the missions that pay Harbinger and Nova Prime parts. |
| `data/shipyard.js` | `SHIPYARD`: paint jobs, color swatches, trims, stripe colors and the mastery levels that earn stripes. |
| `data/config/parts.js` | `SHIP_PARTS`: the Sparrow's and the Condor's parts (`parts`, by ship), with their stats, levels and iridium prices. |
| `data/parts-art.js` | `PART_ART`: the art of those parts, by part id. |
| `data/config/allies.js` | `ALLIES`: the ranks, signature bolts, bolt prices and shapes of the Wingman and the Gunship. |
| `game/allies.js` | Ally rank points, buying and picking bolts, and the Shipyard's BOLTS, RANK and SHAPE pages. |
| `game/parts.js` | Buying, leveling and fitting parts, the stats and art of a fitted ship, and the Shipyard's PARTS page. |
| `game/prep.js` | The LAUNCH BAY before every run: pick the ability, withdraw vault iridium, buy extra ships and ability uses, and on its INTEL AND JOBS page counter items for the first bosses and a contract. |
| `game/milestones.js` | The progress log: when each part, mastery level, rank, ship part and ship was gained, against waves flown (see Run stats). |
| `game/testflight.js` | The TEST FLIGHT from the Shipyard or the LAUNCH BAY (`CFG.testFlight`): a real flight in which nothing counts or is saved. |
| `game/shipyard.js` | The Hangar's SHIPYARD tab, and how a painted ship is drawn (`yardArt`, asked by `shipSprite`). |
| `game/economy.js` | Salvage (crates, parts in the purse, banking parts, fabricate, assemble, track) and iridium, the one currency (called gems in the code; its shown name is `CURRENCY` at the top of `data/config/game.js`): purse (at risk) and vault (banked), BANK and the haul (iridium that counts double when the game is won), run iridium flow, and the VENDORS registry (Hangar, depot) for the later hub. |
| `game/player.js` | Game state and the player's ship. |
| `game/enemies.js` | Meteors, the Vetch aliens and their hive steering (`RAIDER_AI.hive`, `ravager`), elites, the boss framework, the shared boss kit (core glow, plates that tear off, barbs, tendrils, the break-up) and the Harrow (nerve nodes, deck launch, Command Volley), comets, larva swarms. |
| `game/fast.js` | What a fast meteor looks like under each star (the suns' comet, the neutron star's shard, the black hole's torn star, and their curves), and the alien courier. Tuned in `ENEMY_DATA.comets`. |
| `game/abilities.js` | The ability button, the wingman button, the big ability button, and orbiters (classes, stats, powers). |
| `game/beacons.js` | Beacons: the devices you drop, what each does inside its ring, and the gravity that moves them. |
| `game/combat.js` | Shots, iridium, collisions, scoring, effects, life and death. |
| `game/fx.js` | Explosions, screen shake, glow and the sky (star layers, nebulas), tuned in `CFG.graphics`. |
| `game/sigfx.js` | Signature shot trails and explosions (Hot Round, Overcharged Rail, Flak Shell, Core Drill, Collapse Bolt, Hunter Bolt, Skylark, Thunderbird, Nova Bolt impact), tuned in `CFG.sigFx`. |
| `game/pilot.js` | Medals, named ranks, challenges, ship mastery and the PILOT page. |
| `game/codex.js` | The CODEX pages (game menu and PILOT page) and when each entry opens. Its texts are `lore`, `weak` (how to beat it) and `deep` in `data/config/enemies.js`, and `lore` in `data/config/areas.js`. When a fight changes, update its `weak` lines. |
| `game/bosses.js` | The Maw (meal, choke, aimed barb streams, spit-back) and the bonded Spindle (`BOSS_AI` entries: angled and chained dashes, spore pods, its slipstream); the Harrow is in `game/enemies.js`. |
| `game/alphas.js` | The alpha mini bosses (`ALPHA_TYPES`: the Gyre, the Stalker) and the big elites (warships the Vetch wear: the Marauder flies past and fires broadsides, the Bombard makes torpedo runs, the Hauler throws meteors, the Mirage dives with two holograms, the Firebrand draws rings of fire). They join the sectors in `ENEMY_DATA.alphas.schedule`. A mini boss flees at half its hull (`flee`: the Gyre jumps to warp, the Stalker cloaks and vanishes) and returns in its next sector (`retreat`); both fly at once in a depth with `pair`. Tuning in `ENEMY_DATA.alphas`. |
| `game/expedition.js` | The 15-sector expedition and the 15-sector missions after it for Harbinger and Nova Prime parts, which end the game at sector 30: wins, the GO HOME or MISSION page and the victory screen. Lengths and rules are `expedition` in `data/config/game.js`; the missions are `missions` in `data/config/salvage.js`. |
| `game/starfx.js` | How the dive acts are drawn (`STARFX`): neutron stars, disks, wakes, ripples, the merger's fire, field lines and lightning, in the style of the dying suns and the black hole. Looks only, no rules. |
| `game/magnetar.js` | The neutron star's magnetic extras (`MAGNETAR`): shots that curve and flip (wave 22), lightning tethers (wave 24) and the cracking crust before a burst. Tuning is `dive` in the stages of `CFG.pulsar`. |
| `game/corner.js` | What a star fires into the field (`CORNER`): the red giant's embers on waves 7 to 9, the drifting neutron star's flares on Nova Prime's missions, and the black hole's slung meteors, plasma streams and quasar flares on Harbinger's. Tuning is `attack` in the stages of `CFG.pulsar` and `events.blackhole`. |
| `game/bonus.js` | The bonus wave after the bosses of sectors 20 and 25: a derelict or a convoy, and its legendary drop (`bonus` and `legendary` in `data/config/areas.js`). |
| `game/kilonova.js` | The KILONOVA, the first act's event on dives (`EV_TYPES.kilonova`): two neutron stars, the ripples you can ride and the merger. Tuning is `events.kilonova` in `data/config/areas.js`. |
| `game/tidal.js` | The TIDAL DISRUPTION (`TIDAL`), the captured star of Harbinger's missions: a neutron star circling the black hole, its plasma ribbon and its fall. Tuning is `star` in `events.blackhole.blocks`, and `tidal` beside them, in `data/config/areas.js`. |
| `game/star.js` | The suns and the stars of the dives: which event each sector gets (`star` in `data/config/areas.js`; a mission with `blocks` flies `star.blocks` instead), and the scenes that bring in the bosses and the next act. |
| `game/depot.js` | Supply Depot (a stop between waves, see `depotDue` in `game/paths.js`): the purse, the station, the trade screen (TRADE, GEAR with the big abilities and the blank test items, INTEL AND JOBS), contracts and the counter item. |
| `game/paths.js` | The route: which wave is where (`routeAt`), the way out after a wave, the slide to a depot, `SEC()` multipliers. |
| `game/wormhole.js` | The wormhole between waves (tuning: `AREAS.mouth`): its look, its pull and the trip through it. The linked pair inside a wave uses the same look. |
| `game/draw.js` | Everything drawn on the game screen. |
| `game/menu.js` | The game menu: achievements, settings, controls, How to Play. Other scripts add pages to `MENU_VIEWS`. |
| `game/profile.js` | PROFILE in the game menu: pilot ID card, service record, and BACK UP / RESTORE / ERASE for the save. Progress = every `arcade.<id>.*` key except the pad layout and one-time refund flags, so new saves are covered automatically. |
| `game/main.js` | The main update, boot and the frame loop. Loads last. |

Script order in `NOVA.html`: `data/` first (`check.js`, `config/stats.js` ... then `novaDataCheck()`), then `shared/`, then `engine/`, then `game/` with `main.js` last.

## Developer build

`NOVA-dev.js` is a second Scriptable launcher (put it next to `NOVA.js`). It opens the same game with the developer menu; `NOVA.html` loads the same tools when **DEVELOPER MENU** is ON in the game menu's SETTINGS (kept in `localStorage` as `nova.devMode`), which is how to get them in the web app. Each launch writes `NOVA/NOVA-dev.html`: a copy of `NOVA.html` with `dev/log.js` added at the top of `<head>` and every other `dev/*.js` (in name order) at the end of `<body>`. Don't edit `NOVA-dev.html`; it is rebuilt every launch. To add a dev tool, drop a new `.js` file in `dev/` and add its name to the `novaDevLoad` list at the end of `NOVA.html`.

`NOVA-dev.js` has its own save (`arcade.meteor-mayhem-dev.*`), so its runs and cheats never change your real career or the Home Screen widget. The first launch copies your career, without the run history or a game in progress, and it keeps the last 100 runs. The **DEVELOPER MENU** switch in SETTINGS still uses the real save.

| File | What it holds |
| --- | --- |
| `dev/log.js` | Catches every error and console warning, including errors in the game's files as they load. Errors pop up in a red box at the bottom (tap X to hide). |
| `dev/tools.js` | Cheats, spawning, wave jumps and the on-screen overlays. Wraps `update`, `draw`, `hurt` and `hitBoss`; settings are kept in `localStorage` under `nova.dev`. |
| `dev/menu.js` | DEVELOPER in the title menu and the pause menu, with its tabs. |
| `dev/runs.js` | The RUNS tab: run history, lifetime totals and the stats export (COPY ALL: the progress log, totals and the newest runs, 250 KB at most). |
| `dev/tune-data.js` | Every value of a ship and a weapon that can be tuned, and the changes made to them, kept in `localStorage` under `nova.tune`. Used by the TUNE tab and the tuner. |
| `dev/tune.js` | The TUNE tab. |
| `dev/record.js` | The REC tab: the flight recorder. Records the stick, FIRE, flicks and what is near the ship, for a test bot. Kept in IndexedDB (`nova.flight.*`, the newest 8 runs); SHARE makes one file. Wraps `statTick`, `hurt` and the controller's `use`. |
| `dev/tuner/` | The tuner page: `tuner.js` (the page), `damage.js` (its damage numbers), `tuner.css`. |

DEVELOPER menu tabs:

- **CHEATS:** god mode, infinite abilities (every button full, WARP and the wingman ready), one-hit kills, game speed (0.25X to 4X), +1 ship, lose a ship, fill abilities, refill orbiters, +score, and switch ship mid-run.
- **SPAWN:** each raider, the Harrow, a comet, a Flitter flock, each meteor size, an iron meteor, iridium; clear meteors or raiders. Spawned raiders count toward the wave.
- **WAVE:** start a game at any wave from the title, or jump to a wave, the next Harrow wave, finish or restart the current one.
- **VIEW:** hitboxes (mini bosses and big elites too: where your shots hurt them, and what rams you), RANGES (rings 50, 100 and 200 px around the ship, in the same px as the ranges in `data/config/`; SHIP + BOLTS adds each homing signature bolt's seek range in yellow and close range in orange, dim until it starts to steer), AIM LINE (the path a round fired now would fly at the ship's current speed, green, ending where it runs out with its length in px; GUN + BOLT adds the signature bolt in yellow, bright once one is loaded; homing and pulls are left out), an info overlay (FPS, counts, spawn timers, ability uses) and the red error box.
- **STATS:** the current ship's final stats (what `novaShipStats()` prints in a desktop console).
- **RUNS:** lifetime totals and every recorded run (orange = cheats or a tuned ship were used). COPY ALL (JSON) gives every run in full plus the lifetime totals; COPY RUNS (CSV) gives one row per run for a spreadsheet.
- **LOG:** every error and warning, newest first.
- **UNLOCK:** add vault iridium, XP, best wave or high score; unlock every ship and achievement; +20 iridium in the current run; SHIP UPGRADES: ON flies with every upgrade the ship can have until the game is reopened (nothing is saved); clear the run stats (history and totals). (Backup, restore and erase are on the game's own PROFILE page.)
- **TUNE:** pick a ship and change its values with - and + (hold to keep going). The grey line under each shows the stat it gives with your current upgrades and mastery. On the GUN page, CHOOSE picks any weapon for the ship and TUNE opens that weapon: its rounds, traits, homing, signature bolt and sounds (a weapon's changes count for every ship that carries it, and a wingman's signature bolt). SOUND picks the ship's engine, warp, shield and death sounds; PLAY hears one. Changes are felt on resuming, stay on this device and only apply while the developer menu is on. Orange = differs from `data/config/`; RESET puts one value, one ship, one gun or everything back. COPY CHANGES lists every difference, to be written into `data/config/`. Runs flown on a tuned ship are marked. BIG PAGE opens the tuner.
- **REC:** the flight recorder, on by default while the developer menu is on. It records every run (not test flights): the stick, FIRE, flicks, ability buttons and, ten times a second, the ship and the 16 things closest to it. The newest 8 runs are kept on the device. SHARE makes a file to hand to Claude. The format is described at the top of `dev/record.js`.

## Tuner

`tuner.html` shows every value of the TUNE tab on one page: open it with `NOVA-tuner.js` in Scriptable, at `tuner.html` on the web, or with BIG PAGE in the TUNE tab (the Home Screen app and Safari don't share changes, so in the app use BIG PAGE). It loads the game's own files except `main.js`; a file added to `NOVA.html` goes in `tuner.html` too. It never writes the save or `data/config/`.

- **SHIPS** and **GUNS:** each value with - and + (hold to keep going) or typed in, and the damage a second with rounds only and with signature bolts, normally and in Overdrive. STOCK is the ship with nothing earned, YOUR SAVE has your parts and mastery, MAXED all it can earn.
- **COMPARE:** every ship, or every gun on one ship, side by side. Tap a heading to sort.
- **POINTS:** what a ship or gun is worth next to a plain one, and its cap. The + and - buttons stop at the cap. A gun is priced by what its rounds do on a plain ship: speed (dear past 240 px/s), range (dear past 200 px, dearer past 300), life (dear past 1 second) and homing (dearer from 30 degrees a second, and again from 60). Firing slower gives points back, but past 200 px only what is slower than 0.45 s. Signature bolts are free, except how fast they load. Prices and caps are `points` in `data/config/stats.js`; the game itself doesn't check them.
- **PARTS:** select Sparrow or Condor, choose any fit and part levels (even unowned), and edit the part's base boons, growth per level, milestone bonuses or mass. The upgrade table shows cumulative boons and resulting stats at every level; ALL MAX previews the full fit at its top levels. Part point estimates are signed ship-boon prices, not caps, and exclude shape and signature-bolt value. The preview never changes your saved build. Definition edits use the same local tuning save, COPY CHANGES, and RESET ALL as ships and guns. Open PARTS in the big tuner, or EDIT PARTS on a customizable ship's FLIGHT tab.
- **CHANGES:** the list to copy, RESET ALL and the developer menu switch. The changes are the same ones as the TUNE tab's, so the game uses them while the developer menu is on, at once if it is open beside the tuner.

The damage numbers (`dev/tuner/damage.js`) are for one target that every shot hits, without splash, kills it flies through or misses. They follow `fire()`, `sigNeed()` and `gunBonus()`: change them together.

## Menus

The title, Hangar, game over, pause and menu pages are drawn twice as big as the play field (the biggest whole size that fits, `US` in `engine/screen.js`), so buttons are big enough to tap. Only buttons do anything: a tap anywhere else is ignored. In the Hangar, tap a frame to select it, then use its own button.

The Hangar's SHIPYARD tab paints the Sparrow and its allies, the Wingman and the Gunship (tap a pad to pick a ship; an ally keeps its look whichever ship it flies with): 15 paint jobs, your own colors from swatches, trim (the hull is one solid color without it), and the color of its mastery stripes (one each at mastery 3, 5, 7 and 10; NOVA purple unlocks at 7 and NOVA blue at 10). It fills the whole field instead of the 240 x 256 screen, with buttons of at least 44 points, and saves each change as you make it. Paint never changes stats. To make another ship paintable, add its hull id to `ships` in `data/shipyard.js` with where its wings, trim and stripes go; the ship needs fine art.

The Wingman and the Gunship each have a rank (`data/config/allies.js`): a point for each alien, larva, fast meteor or boss they down and 5 for each wave cleared after calling them. Each of the four ranks adds a stripe and a small upgrade. Their BOLTS page (the ALLY tab, or a tap on the ally's pad) sells the signature bolt they fly with, once each, from the vault; the Gunship starts with the Flak Shell, the Wingman with none. The Wingman's SHAPE changes only its looks. TEST flies with the bolt tapped, bought or not. The developer menu's ALLIES MAXED (UNLOCK tab) opens every ally, bolt and rank until the game is reopened.

Its PARTS page fits the Sparrow with a nose, core, wings, engine and gun mounts. The Sparrow's parts add their boons to its own. The five standard parts are free and add nothing at level 1; 12 others start with a strength and an equal weakness. A part can also make the ship a few percent heavier or lighter (`mass`), which changes how fast it picks up speed, brakes and changes direction, not its top speed or turning; that counts in the points too. No part changes how many signature bolts the ship can save up (`bolts` in `data/config/ships.js`). Every part of a slot is worth the same number of points at the same level, so any fit at level 5 adds up to 100 (the point values are at the top of the parts in `data/config/parts.js`), most of it in thrust, top speed, turning and range. Parts and their levels (up to 5) cost iridium from the vault (`price` and `levelPrice` in `data/config/parts.js`), and three builds are saved. A level adds to what the part is good at and never to its downside; some levels add a shot or the shield (`at`). Tapping a part shows it on the ship with the stats before and after. Parts change the ship's shape, so also its hitbox, engines and guns. WEAPON, the sixth slot, holds the main guns: any gun that fires normal rounds can be bought for the Sparrow (one price, no levels), and it keeps its own signature bolt, the Skylark, with all of them (`shipGun` in `game/parts.js`). A run keeps the parts it launched with, also after RESUME. The developer menu's ALL SHIP PARTS (UNLOCK tab) opens every part at its top level until the game is reopened.

Seven **legendary parts** (`legend` in `data/config/parts.js`) come from the other ships: COMET ENGINE, WRAITH NOSE, PULSE CORE, AEGIS CORE, STARFORGE MOUNTS, HARBINGER WINGS and PRIME MOUNTS, which swap the ship's signature bolt for the Nova Bolt (`bolt`) whatever its main gun. Each can be bought for the Sparrow and for the Condor once you have rebuilt that ship and flown it from wave 1 through wave 15 (a warp start doesn't count). They have no weakness, are worth 25 points more than the part they replace, and level up like the others; at most two fit at once (`legendMax`), and `legendPrice` is what one costs.

## Orbiters

The Sparrow and the Condor have no list of their own: their orbiters are bought in the SHIPYARD (PARTS page, ORBS tab; `SHIP_PARTS.orbiters` in `data/config/parts.js`) and fitted in the slots a level 2 core gives (boon `orbslot`), saved with each build.

Orbiters are drones that circle your ship and block one hit each. Each ship carries its own, like its boons: `orbiters: ["attack2", "shield2"]` on the ship in `data/config/ships.js`, at most 4. A ship launches with all of them, and lost ones come back when you respawn and at the start of the next sector. A respawn also puts the shield back up on ships that have one.

Classes are in `ENEMY_DATA.orbiters.classes` (`data/config/enemies.js`):

| Stat | Meaning |
| --- | --- |
| `radius`, `spin` | Orbit size in px, and orbit speed in radians per second (negative turns the other way). |
| `cooldown`, `power`, `charge` | Its power and how often it runs. `shield` adds `charge` to your shield (1 = a full shield). |
| `mods` | What it adds to the ship's stats for as long as it flies. |

- **A bolt orbiter** (ids `attack1`, `attack2`) doesn't shoot. While it flies, signature bolts take 20% fewer hits to load (two of them: 36%).
- **A breaker orbiter** (`breaker1`, `breaker2`) doesn't shoot either. While it flies, each medium meteor you break throws 2 sparks that break other medium ones (`shatterShards`), a big meteor's piece has 30% more chance to crumble too (`chainChance`), and your hits count for one more on giants (`rockDamage`).
- **A shield orbiter** adds half a shield every 10 s.

`orbiterCooldown` scales power cooldowns (the shield recharge). To add a class, add an entry to `classes`. For a new kind of power, add a function to `ORBITER_POWERS` in `game/abilities.js`.

## Sounds

Each ship's sounds come from its weapon and its hull class, set in `data/config/ships.js`:

- `fire` is the weapon's `sound` (`weapons` in `data/config/weapons.js`).
- `thrust`, `boost` (WARP), `hit` (a shield blocks a hit) and `death` come from the ship's own `sounds: { thrust: "engineHiss" }` if it has them, else `HULL_SOUNDS[ship.hull]` in `data/sounds.js`. The hull classes are `light`, `standard` and `heavy`.
- An ability plays its own sound.

## Controls (iPad)

- **Stick:** put your thumb down anywhere in the stick area and drag. A short drag steers, a longer one also thrusts. The stick has no frame: it rests in the middle of its area and follows your thumb. While you drag, it shows the anchor ring, your thumb and the direction. The throttle (THR) and speedometer (SPD, with the speed bonus such as X1.5 and your speed in px/s under it) sit on the left of the stick.
- **FIRE:** hold it. Only a touch that starts on the button fires; the rest of that half of the screen does nothing.
- **Ability button** (set well above FIRE, `far` in `engine/input.js`, so it is not tapped by accident): the ship's `starter` (`data/config/ships.js`), or on the Sparrow the one you picked in the LAUNCH BAY: Holo Decoy (`loadout.starter`), or one of its `abilities` once the Pilot Rank reaches the ability's `rank`. The number on it is the uses left. A run starts with `loadout.freeUses`; more are bought before launch or at a depot for the ability's `price`, or made from ability cores: every mini boss fight and big elite you win drops one (`alphaPay`), and `cores` of them make a use (the dots under the button). With the most uses aboard, one use's worth of cores waits until you fire. Nothing recharges uses. `loadout.useGap` seconds have to pass between two uses. All abilities together take at most `abilityBoss.share` of a boss's hull in one fight. The ship can't be hit while a Nova Pulse is out.
- **Big ability button** (above the ally button, shown only while you carry one): abilities marked `heavy` (Shard Storm, Overdrive, Arc Discharge, Stasis Field) are on no ship; every depot sells them on its GEAR page to any ship. Each is one use, they fire in the order bought, and you carry at most `loadout.heavyMax`.
- **Beacons** (type `beacon`): dropped where you are, or `toss` ahead for the ones that work on aliens (`foe`), and only what is inside the ring is affected. Black holes, neutron stars and suns pull them (`beaconGravity`), and one that falls in is lost.
- **Decoys** (type `decoy`): the Holo Decoy drifts, and `run`, `blink` or `mirror` on an entry makes one that flies off, jumps about or copies your flight.
- **Ally button** (beside FIRE): calls the ship's ally (`wingman` on each ship, or one of its `allies` once unlocked in the SHIPYARD, or by winning a ship part, and picked in the LAUNCH BAY): ready at the start of a run, then on a timer (`recharge` on its entry in `abilities`) that starts when the ally has gone and waits between waves and in boss waves, where the button is locked (`wingmanRules`). An ally still out when a wave is won flies through the wormhole with you and keeps the time it has left, its clock stopped in between; it leaves for a boss or a depot. When you lose a ship with ships left, allies and abilities out on the field carry on; abilities that work from the ship (Photon Lance, Arc Discharge, Overdrive) wait for the next one, and Comet Drive ends.
- Landscape puts the stick and the buttons in the bottom corners; portrait puts them side by side along the bottom. The layout follows the iPad as it turns. Pick the stick side and the drag sensitivity in the menu under CONTROLS.

## How ship stats work

A ship's final stats are worked out like this:

```
base (stats) → the ship's boons → mastery perks → the ship's own upgrade (`shipUpgrades`, bought in the Hangar at its `mastery`)
```

Every modifier has the same shape, `{ statName: { add, pct, mul } }`, and the values are **per level**:

- `add` adds a flat amount. For example, `shots: { add: 1 }` gives +1 shot on screen per level.
- `pct` adds a percent of the stat. For example, `fireGap: { pct: -0.01 }` makes you fire 1% faster per level. Percents add together (+10% and +20% = +30%), so stacking stays predictable.
- `mul` multiplies the stat. For example, `boltRearm: { mul: 0.8 }`.

The formula is `final = (base + Σadd) × (1 + Σpct) × Πmul`. The result is then clamped to the stat's `min`/`max` and rounded if the stat sets `round`.

Base stats are kept modest on purpose: a ship's boons are what make it strong. Since balance 251 all ships and guns start plain (`boons: {}`, every gun with the Blaster's stats) and are built up again in the tuner. The Hangar shows the selected ship's key stats under the buttons. For a full table, open the browser console and run `novaShipStats()`.

## Common edits

**Tune a ship.** Change the levels in its `boons`. They are the only thing that sets a ship's own stats. Percent boons are 1% a level, so `engine: 14` is +14% thrust. A positive level always helps and a negative one is a penalty: `range: -15` is 15% less shot range. The list above `ships` in `data/config/ships.js` says what each boon does.

**Add a ship.** Copy an entry in `ships` (`data/config/ships.js`) and give it a new `name`, `cost`, `weapon`, `boons`, `orbiters` and `sprite`, then add its `id` and `hull` class under the same name in `shipIds`, and its texts in `shipLines` and `shipLore` (all three in `data/config/text.js`). Draw its sprite in `data/sprites.js` as a square `ship_<name>` entry (9×9 to 13×13), nose up; the letters are listed at the top of that file (colors in `PALETTE.shipColors`). The ship appears in the Hangar automatically. The Hangar has room for 6 cards.

**Ship hitboxes.** A ship's hitbox follows its art: it is a circle with the same area as the sprite's drawn pixels, so redrawing a ship or swapping its `sprite` resizes it by itself. `fromSprite` on `stats.hitRadius` scales every ship at once (0.9 = 10% smaller, 0 = the same `base` for all). For one ship, use the `compact` boon: each level takes 0.1 px off, and a negative level adds it. The HITBOXES toggle in the dev menu shows them.

**Change a ship's sounds.** Change its `weapon` (the gun sound) or its `hull` class in `shipIds` (engine, warp, hit and death), or change the sounds of that weapon or hull class (see Sounds above). To hear a sound from the console: `playSound("railgun")`.

**Add a boon.** Add an entry to `boons` with `mods` pointing at any stats, then use its id in a ship's `boons`. Set the per-level step so that a positive level helps the ship. Set `economy.levelUpBoonCards: true` to offer boons as level-up cards again. A card gives `card` levels, on top of the ship's own boons.

**Add a stat.** Add it to `stats` with a `base`, then read it in the game code with `S().yourStat`.

**Add a weapon type.** Add an entry to `weapons` (`count`, `spread`, `speedMul`, `lifeMul`, `gapMul`, `look`, `sound`) and set `weapon: "<id>"` on a ship. There is a commented-out `scatter` example. For a new projectile look, add an entry to `looks` that uses the style `bolt`, `dot` or `plasma`. A new style needs a draw function in `SHOT_STYLES` in the game code. A `charged` block gives the gun a signature bolt that fires from under the wings: rounds that hit aliens and bosses load it (`charged.rearmHits` × the ship's `boltRearm` stat, with no time requirement), and a flick down on FIRE (`controls.flick`) launches it. `charged.overdriveGap` sets the separate cadence of Overdrive's free volleys. A ship saves up `sigMeter.stack` of them, or its own `bolts`, and `boltGap` is the least time between launching two. The racks sit at `wingBolts.out` along the wing, or at the ship's own `wings: { x, y }`. Its `flySound` is a longer sound started with the bolt; it always plays to its own end, so write a fade-out into it. For a missile look, copy an entry with the style `missile` in `looks` and redraw its `art`.

**Add an ability.** Add an entry to `abilities` (`data/config/abilities.js`) that reuses one of the existing types (`pulse`, `seekers`, `beam`, `arc`, `ram`, `warp`, `wing`, `decoy`, `stasis`, `overdrive`, `beacon`; a `wing` entry with `ship` set to a hull id flies that ship as wingmen, like `wingPrime` and `wingPulse`; `gunship` is a heavy one with its own sprite, twin muzzles and splash shells) with its own numbers, name and `sound`, and its 7×7 slot art in `ABILITY_ART` (`data/sprites.js`), then put its id in the Sparrow's and Condor's `abilities`, or make it a ship's `starter` (a `wing` entry goes in a ship's `wingman`; one with `heavy: true` goes on sale with a `give: "heavy"` item in `data/config/areas.js`). It shows up in the Hangar and in How to Play. A completely new behavior needs a `use` function registered in `ABILITY_TYPES` in the game code.

**Add an enemy.** Add an entry to `enemies` with `ai` (`cruise`, `weave` or `lancer`), `fire`, `points`, `fromWave` and `weight`. Then add its `<sprite>0` and `<sprite>1` frames to `SPRITES` and its four colors (main, dark, hi, deep) to `PALETTE.colors.enemy`. A new movement pattern needs a function in `RAIDER_AI` in the game code.

**Change or add a sound.** Each entry in `SOUNDS` (`data/sounds.js`) is a list of notes that play together:

- `{ tone: Hz, dur, wave, vol, slide, at }` is a single note.
- `{ noise: dur, vol, filter, at }` is a burst of noise.
- `{ arp: [Hz, …], dur, wave, vol, step, slide }` is a quick run of notes.

Any library name or `SOUND_EVENTS` name works as `sfx.<name>()` in the game code. To change what a game event plays (the boss entrance, gem pickup, …), change its name in `SOUND_EVENTS`.

**Change visuals.** Sprites and icons live in `data/sprites.js`, colors in `data/palette.js`. A sprite's color can be `"#rrggbb"`, `"player"`, `"violet"`, `"pal.<key>"` or `"enemy.<id>"` with `.hi`, `.dark` or `.deep`. Change `NOVA_CONFIG.pixelScale` to make everything bigger or smaller on screen.

If a config entry names a boon, stat, weapon, sound, sprite or color that doesn't exist, the game logs a `NOVA config:` warning in the console and skips it, so you can spot typos.

Keep the ids of ships, upgrades and abilities stable once they are released, because saves refer to them.

## Run stats (for balancing)

Every run is recorded on the device when it ends, whether the ship is lost (`end: "dead"`) or the player leaves with RETURN TO TITLE (`end: "quit"`). The last 400 runs are kept in `arcade.meteor-mayhem.runs` (fewer if they take more room than `RUNS_ROOM` in `game/core.js`, about 140 full games), and every run also adds to lifetime totals in `arcade.meteor-mayhem.life`, which are never trimmed. Both are part of the PROFILE backup, and the dev menu's RUNS tab copies them as JSON or CSV.

A game in progress is saved at the start of every wave, when the game is paused and when the app goes to the background (`arcade.meteor-mayhem.save`). On the next launch, RESUME carries on with the same run record; NEW GAME records the saved run as a quit. Game over and RETURN TO TITLE drop the save.

A run record holds:

| Field | What it is |
| --- | --- |
| `t`, `te`, `secs` | Start and end time, seconds flown. |
| `end` | `dead`, `home` (GO HOME after beating the Harrow) or `quit`. |
| `wn` | The sectors whose finale was won, such as `[15, 30]`. |
| `dv` | Dev cheats used in the run (god, inf, onehit, speed, or a dev tab), or `tune` for a tuned ship (the changes are in `m.tune`: { value: [shipped, tuned] }). Empty in a normal run. |
| `m` | The loadout: `ship`, abilities `ab` [the ability, the ally] (three before balance 145), charms `ch` (only before balance 146), ship parts `pt` [[part id, level], ...] (Sparrow only), ship upgrades `up`, the Wingman's or Gunship's [rank, rank points, bolt] at the start `ay` (from balance 175; empty for other allies), pilot rank `rk`, ship mastery `mast`, warp start `warp`, starting `lives`, orbiters `orb`, best wave and vault iridium before the run, the ship's final stats `st`, and `ver`, a fingerprint of the balance data, and from v 4 `scr`, the screen: [device, field width, field height, pixel size, window width, window height] (`ver` changes whenever config, enemies, levels, areas, pilot, ship part or ally data change). |
| `r0`, `r`, `w` | Start wave, wave reached, waves cleared. |
| `s`, `ss` | Final score and where it came from (meteor, raider, elite, boss, comet, flitter, gem, medal, mine). |
| `k`, `kt`, `el` | Kills, kills by type, elites killed by affix. |
| `dc`, `hits` | Lives lost by cause, and each one as [cause, wave, second], from v 4 followed by the scene: [shooter, speed, % of top speed, fuel %, ability ready, ally ready, aliens, meteors, enemy shots on screen, boss or mini boss there, seconds since the ship launched]. |
| `waves` | One row per wave: [wave, seconds, kills, lives lost, cleared 1/0, score at the end, lives left, area, heat, orbiter kills, orbiters lost, shields broken, Last Lights], from v 4 followed by a flight list: [seconds flown, average speed, average % of top speed, fastest, % of time thrusting, % coasting, % nearly still, % holding FIRE, gun rounds fired, rounds that hit, signature bolts fired, bolts that hit, ability uses, ally calls, seconds with a dry tank]. |
| `bs`, `as` | Boss fights: [boss, wave, seconds, lives lost, killed 1/0, hp, orbiter kills, orbiters lost, shields broken, Last Lights, {source: damage}]. `as` (v 4) is the same for mini bosses and big elites: [kind, wave, seconds, lives lost, killed 1/0 (2: a mini boss driven off at half its hull), hp it came with, {source: damage}, fight list]. The fight list, for that fight only: [average speed, average % of top speed, % of time thrusting, % holding FIRE, rounds and bolts fired, ones that passed within 4 px of its hit circle (hits included), ones that hit, seconds until your first hit (-1: none), attack runs it made, ability uses, ally calls, shields broken, Last Lights]. |
| `by` | v 4: what did the work, as {source: [aliens, larvae, meteors, boss damage, mini boss damage]}. Sources: `gun`, `sig` (signature bolts), `ab <ability id>`, `orb` (what orbiters touch), `spark` (Breaker orbiters), `ram`, `event`, `comet`, `lure`, `other`. |
| `du` | v 4: gun and signature kills made while Overdrive, Stasis Field or a Holo Decoy was active. |
| `gs` | v 4: [gun rounds fired, rounds that hit, signature bolts fired, bolts that hit]. A piercing shot counts at its first hit. |
| `sv` | v 4: what each save (shield, last light, plating) kept you from, by cause. |
| `ab` | [the ability, the ally]: [uses, fizzles (no target), uses bought or found]. Before balance 145 there were three rows (two abilities, then the ally) and the third number was kill charge wasted while full. |
| `pu` | Power-ups and saves: abilities, iridium (`gem`), orbiter blocks, Bulwark shield, Last Light, Kinetic Plating. |
| `sf`, `sh` | Main-gun shots fired and shots that hit. |
| `gd`, `gx` | Iridium dropped and pieces that faded uncollected (collected = `pu.gem`). |
| `pt` | Wormholes flown through between waves: [wave, area, heat, side, the ones offered (one since the fixed route)]. |
| `dp` | Depot buys: [item, iridium cost, wave]. |
| `dvis` | Supply Depot stops . |
| `fu` | Fuel: [tank burned in seconds of full throttle, seconds flown with a dry tank, times run dry]. |
| `p`, `lo`, `x` | Picks as text, the loadout as text, medals and other counts (older format, kept). |
| `c`, `xp`, `xl`, `rk1` | Iridium banked (Nova Shards before b40), XP earned, extra ships from score, pilot rank at the end. |
| `cr` | Salvage crates picked up (b41): [source, ship id, part id, 0 lost / 1 kept / 2 scrap]. From balance 195 the depot after sector 15 banks them on arrival. Source "broker" = bought at a depot (b42; from balance 169 kept only once the next finale is won, see `dg`), "mission" = won on a mission. |
| `mi` | Missions taken: [ship id, part ids joined by + (one part before balance 146), the sector it was taken after, 1 won / 0 not]. Going on without a mission has empty ids; `wn` then says if sector 30 was won. |
| `gm` | Iridium (gems before b131): [earned into the purse, spent from the purse, banked into the vault after bonuses, lost at game over or quit, withdrawn from the vault at launch or at the bank]. |
| `gi`, `vi`, `vb` | v 5: iridium picked up by what dropped it, iridium paid straight into the vault during the run (`rank`, `challenge`), and the vault at the end. |
| `au`, `ul` | v 5: ability uses by where they came from (`free`, `launch`, `depot`, `core`, `cache`), and uses left at the end. |
| `co` | v 5: ability cores: [picked up, paid by contracts, wasted with no room]. |
| `sm` | v 5, from balance 201: the signature meter: [hits that filled it, bolts loaded, seconds of fight with it full]. From balance 222 it holds 2 bolts (4 on the heavy ships); from balance 250 it holds 1, and 2 on the heavy ships and Nova Prime, and is full with all of them. Before that `sg` was the fast meteor streak: [[seconds of fight at step 0, 1, ... 5], fast meteors shot, ones that got away, streaks lost with a ship, seconds under STREAK LOCK]. |
| `al` | v 5: the ally: [waves cleared after calling it in them, seconds it was out, times it was shot down]. Which ally is `m.ab[1]`, its calls are `ab[1][0]`, its kills and damage `by["ab <ally id>"]`. Totals for each ally are in the lifetime record's `ally`. |
| `jb` | v 5: depot contracts: [id, wave taken (1: in the LAUNCH BAY), done, needed, paid 1/0]. |
| `dg` | v 5, from balance 167: ship parts bought at depots: [item, or `broker.<ship id>.<part id>` from balance 169, wave bought after, 1 kept / 0 lost]. A part is kept once sector 15 (bought after 10) or 30 (after 25) is beaten. |
| `xb`, `mx` | v 5: XP by source (`kill`, `medal`, `challenge`), and the ship's mastery at the end [level, XP]. |

From v 5 a wave row ends with the iridium aboard, and a run that ends after its last wave was won (at a depot or a wormhole) counts that wave as cleared.

**The progress log** (`arcade.meteor-mayhem.log`, `game/milestones.js`) has a row for each part bought or leveled, mastery level, Pilot Rank, ship part banked, ship built, upgrade bought and finale won: [time in seconds, kind, id, value, waves cleared, runs flown, seconds played, waves in that ship (mastery), 1 if the run used cheats or tuning]. It also holds the profile as it was when the log began (`start`) and what the vault took in and paid out (`vin`, `vout`). Waves, runs and seconds count from that start. PROFILE's ERASE and the developer menu's CLEAR RUN STATS start a new log. TEST FLIGHTS are not recorded.


## Asset viewer

Run `NOVA-assets.js` in Scriptable (next to `NOVA.js`). It opens `dev/assets/viewer.html`, which loads `data/`, `shared/pixels.js`, `shared/audio.js`, `engine/` drawing and sound code and the shot styles in `game/draw.js`, so it always shows the art as it is in the files right now. New sprites show up by themselves (`ship_*` under SHIPS, `<name>0`/`<name>1` pairs under ENEMIES or BOSSES, the alphas drawn in code (the Gyre saucer and the five warships, `game/alphas.js`) under BOSSES, `orbiter_*` under ORBITERS, the rest under PICKUPS; every `NOVA_CONFIG.looks` entry under SHOTS).

Tabs: SHIPS, ENEMIES, BOSSES, ORBITERS, PICKUPS, METEORS, SHOTS, ABILITIES, ICONS, PALETTES, SOUNDS, SPRITE EDITOR. Pinch to zoom, drag sideways to turn (ships turn through the game's 32 headings). ANIMATE plays frames (ships spin, meteors roll; shots fly across the stage at SPEED PX/S, GAME = the gun's own speed), SHEET shows every frame or heading at once, ART switches between the fine art the game draws and the normal art (`?fine=0`), PALETTE tints with each sector palette, and the info panel lists every color and plays the asset's sounds. Each launch writes `NOVA-assets.html` (gitignored); edit `dev/assets/`, not that file. `dev/assets/` is a folder, so `NOVA-dev.js` does not load it into the game.

### Sounds: the SOUND MAKER

The SPRITE EDITOR tab (`dev/assets/spriteeditor.js`) paints any sprite. ART: FINE edits the art the game draws (`data/sprites-fine.js`, always 3 times the normal art's size); ART: NORMAL edits `data/sprites.js`, which still sets the hitbox, engines, guns and wing racks. A sprite with no fine art starts from a smoothed copy of its normal art. ZOOM, MOVE VIEW and BRUSH help on the big ones. ✎ EDIT SPRITE on a ship, enemy, boss, orbiter or pickup opens it there. Tools: PEN, ERASE, FILL, PICK (take a color from the art), MIRROR (paint both halves), UNDO/REDO, MOVE ART (shift a pixel, wraps), FLIP, and SIZE (ships stay square and centered, so they grow or shrink a ring at a time). Enemies and bosses edit FRAME 0 and FRAME 1, with the other frame shown faint (GHOST). COLORS are the sprite's letters: tap one to paint with it, change it by token (`#rrggbb`, `player`, `violet`, `pal.gem`, `enemy.manta.dark`), the color picker or the R G B sliders, + COLOR adds a letter. Ship sprites with no colors of their own use the fleet's `PALETTE.shipColors`: on those, a color change or + FLEET COLOR goes to the fleet (every ship on fleet colors), and ADD TO GAME saves it in `data/palette.js` too. THIS SHIP ONLY gives a ship its own colors instead; BACK TO FLEET COLORS undoes that. IN THE GAME shows it drawn by the game's code at game size, x2 and turning (or flipped), in any sector palette. + NEW makes a SHIP (square), an ENEMY (two frames) or OTHER sprite, blank or as a copy of the one open. SAVE keeps it in MY SPRITES on this device, COPY CODE copies its entry for `SPRITES`, and ADD TO GAME (Scriptable only) writes it into `data/sprites.js`: an existing sprite gets its rows (and its colors, if you changed them) replaced in place with its comments kept, a new one goes in a "my sprites" section at the end of `SPRITES` (the old file goes to `NOVA/backups/`). USE ON SHIP sets a ship's `sprite` in `data/config/ships.js` to the open `ship_*` sprite. Relaunch NOVA to see it in the game.

The top of the SOUNDS tab (`dev/assets/soundmaker.js`) builds a sound out of notes in the same format as `data/sounds.js`: TONE (pitch, slide to, length, volume, start at, wave), NOISE (length, brightness, volume, start at) and ARP (a run of notes, note gap, bend). START FROM makes a random sound of a kind (laser, blast, pickup, hit, power up, zap, blip, warp, random), MUTATE nudges every number, and the timeline shows the notes (time across, pitch up). Set TAP A SOUND BELOW TO: EDIT IT HERE to load any sound in the tab into the maker. SAVE keeps it in MY SOUNDS on this device, COPY CODE copies the line for `SOUNDS`, and ADD TO GAME (Scriptable only) writes it into `data/sounds.js`: it replaces the sound of the same name, or adds it in a "my sounds" section at the end of `SOUNDS` (the old file goes to `NOVA/backups/`). A new sound plays in the game once something uses its name (a weapon's `sound`, `HULL_SOUNDS`, `SOUND_EVENTS`).

### Abilities: see, edit and save the code

The ABILITIES tab shows each ability's settings (its entry in `data/config/abilities.js`) and the game functions behind it (in `game/abilities.js`, `game/beacons.js`, `game/player.js`, `game/draw.js`). Edit one, tap CHECK for syntax, and SAVE writes that file in `NOVA/` in iCloud Drive; the old version is copied to `NOVA/backups/` first (gitignored). Only `.js` files in `data/`, `game/`, `engine/` and `custom/abilities/` can be written. Relaunch NOVA to play the change. ▶ PREVIEW fires the ability in a small pane that runs the real game (`NOVA-preview.html`, built by `NOVA-assets.js` from `NOVA.html` plus `dev/assets/preview.js`) with the field kept empty, after applying your unsaved edits there only; a bad edit stops the preview and shows the error. The preview never writes storage, so it can't touch your progress. Photon Lance needs a target, so it doesn't fire in the empty preview. Saving needs Scriptable (`NOVA-assets.js` passes the files in and writes them back); in a browser the tab is view only. Saved edits are only on the device until they are copied into the repo.

### Custom abilities

Your own abilities are `.js` files in `custom/abilities/`. `NOVA.js` and `NOVA-dev.js` load them after the game (NOVA.js then opens `NOVA-custom.html`, gitignored). Each file calls `addAbility({...})` (in `game/abilities.js`): id, name, label, desc, help, art (7x7 button art), sound, cooldown (or leave it out so each firing takes a bought use, at `price` iridium), `ships` (which ships can pick it, beside their own), and `use(A)`, which returns false if it can't fire, or an effect `{ update(dt), draw(p) }` that runs each frame until `update` returns false. `custom/examples/echo-pulse.js` is a worked example (not loaded); ABILITIES > NEW ABILITY starts a new file from it.
