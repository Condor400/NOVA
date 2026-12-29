"use strict";
/* =====================================================================
   NOVA — GAME CONFIG
   ---------------------------------------------------------------------
   Tuning and content. The game code only reads it, so you can balance
   and add content without touching gameplay code. The other data files:
     palette.js   colors and sector palettes
     sprites.js   every sprite, menu icon, ability slot art and missile art
     sounds.js    the sound FX library (ships pick their sounds by name)

   HOW MODIFIERS STACK (boons, upgrades, weapon rank)
   A modifier is { stat: { add, pct, mul } }, given PER LEVEL:
       add  adds a flat amount       (shots: { add: 1 } = +1 shot per level)
       pct  adds a percent of base   (fireGap: { pct: -0.01 } = 1% faster per level)
       mul  multiplies               (orbiterGap: { mul: 0.7 })
   final = (base + all add) x (1 + all pct) x all mul, then clamped to
   the stat's min/max and rounded if the stat says so.
   pct stacks additively (3 x +10% = +30%), so stacking stays predictable.

   Keep ids stable once released: saves refer to ship, upgrade and
   ability ids.
   ===================================================================== */
// the currency's name, everywhere the game shows it (code and saves still call it "gems" inside)
const CURRENCY = "IRIDIUM";

const NOVA_CONFIG = {
	// balance tag: bump it with each balance pass so run stats group by it (the run's ver starts "b<n>-")
	balance: 223,

	/* QUICK MAP
	     1. Stats            stats, fuel
	     2. Boons            boons
	     3. Ships            ships, shipHeadings, exhaust
	     4. Weapons          weapons, sigMeter, wingBolts, flySoundMax, edgeWrapKeep, alphaSeek, novaFx, sigFx, looks, orbiterShot, shatterShot
	     5. Abilities        abilities (wingmen first), wingmanRules, abilityBoss, gemHome
	     6. Upgrades         shipUpgrades, growth
	     7. Device scaling   pixelScale, pixelScaleDuo, duoScreen, pixelScaleSmall, smallScreen, graphics
	     8. Flight, player   controls, physics, player, hits, speedBonus
	     9. Expedition       expedition, pulsar
	    10. Economy          economy, rarity
	    11. Achievements     achievements, achievementGoals
	    12. Text, ship ids   shipLines, abilityText, shipIds, shipLore
	*/

	// ===================================================================
	// 1. STATS: what every ship starts from
	// Every ship starts from these values, then its boons are applied.
	// They are deliberately modest: the boons are what make a ship strong.
	// label: shown in the Hangar stat line and the balancing table.
	// ===================================================================
	stats: {
		// flight
		thrust: { base: 160, min: 20, label: "THRUST" }, // px/s² at full thrust
		topSpeed: { base: 125, min: 30, label: "SPEED" }, // px/s
		fuel: { base: 5, min: 0.5, label: "FUEL" }, // the tank: seconds of full throttle (see fuel below)
		fuelRegen: { base: 5, min: 0.1 }, // tank refilled per second while coasting (in seconds of full throttle)
		turnRate: { base: 3, min: 1, label: "TURN" }, // rad/s (touch steering turns x controls.stickTurnRatio)
		drag: { base: 0.55, min: 0.1, label: "DRAG" }, // drag strength; lower = longer drift (see physics)
		coastBrake: { base: 0, min: 0 }, // extra drag while not thrusting (0.3 = +30%)
		hitRadius: { base: 4, fromSprite: 1, min: 2, label: "SIZE" }, // px; smaller is harder to hit. fromSprite: the ship's art sets its base: a circle with the same area as its drawn pixels, x this (0 = every ship uses base)
		// main gun
		fireGap: { base: 0.25, min: 0.125, label: "FIRE GAP" }, // seconds between shots
		shots: { base: 2, min: 1, round: "round", label: "SHOTS" }, // your shots on screen at once
		shotSpeed: { base: 180, min: 60 }, // px/s
		shotLife: { base: 0.75, min: 0.15, label: "RANGE" }, // seconds a shot flies (range = speed x life)
		damage: { base: 1, min: 1, round: "floor" }, // main gun damage per hit
		pierce: { base: 0, min: 0 }, // > 0: shots fly through medium meteors
		boltRearm: { base: 1, min: 0.2 }, // x the time a signature bolt takes to re-arm (weapons[].charged.rearm) and the hits it takes (sigMeter)
		boltDamage: { base: 0, min: 0, round: "floor" }, // extra damage per signature bolt hit
		// ability slot
		useMax: { base: 3, min: 1, round: "round", label: "USES HELD" }, // ability uses held at once
		surge: { base: 1, min: 0.5, label: "ABILITY SIZE" }, // x the numbers an ability names in its surge list (how long, how far)
		abilityPower: { base: 1, min: 1, round: "floor" }, // damage of Photon Lance, Storm shards, Arc and Comet Drive on raiders
		// defense
		shield: { base: 0, min: 0 }, // > 0: a shield takes the first hit each wave, and is back up after a respawn
		extraLives: { base: 0, min: 0, round: "round" }, // spare ships on top of economy.startLives
		plating: { base: 0, min: 0 }, // > 0: KINETIC PLATING, medium meteors break on the hull and on orbiters
		lastLight: { base: 0, min: 0 }, // > 0: negate one hit every N seconds
		// drones
		orbiterGap: { base: 0.85, min: 0.2 }, // seconds between orbiter shots
		orbiterRange: { base: 115, min: 20 }, // px
		orbiterShotSpeed: { base: 230, min: 60 }, // px/s
		orbiterCooldown: { base: 1, min: 0.2 }, // x a power orbiter's cooldown (shield recharge)
		orbiterSlots: { base: 0, min: 0, round: "round" }, // orbiters a ship with parts can carry (data/parts.js); other ships have their own list
		// salvage
		gemChance: { base: 0.3, min: 0, max: 1 }, // chance a fast meteor is ore-rich, so it leaves more iridium (ENEMY_DATA.comets oreGems)
		gemPoints: { base: 500, min: 0, round: "round" },
		gemLife: { base: 45, min: 1 }, // seconds before iridium fades
		gemPickup: { base: 11, min: 2 }, // pickup radius, px
		gemPull: { base: 0, min: 0 }, // > 0: iridium accelerates toward you (px/s²)
		gemPullCap: { base: 90, min: 0 }, // top speed of pulled iridium
		gemOrbiter: { base: 1, min: 0, round: "round" }, // orbiters lost this sector that one piece of iridium brings back
		// scoring and specials
		chainChance: { base: 0, min: 0, max: 1 }, // chance a broken big meteor's piece also crumbles
		raiderPoints: { base: 1, min: 0 }, // raider points multiplier
		needleBonus: { base: 0, min: 0 }, // extra points for a Needle
		shatterShards: { base: 0, min: 0, round: "round" }, // seeking sparks from each medium meteor you break
		raiderDelay: { base: 1, min: 0.2 }, // multiplier on the time between raider arrivals
		bankBonus: { base: 0, min: 0 }, // extra iridium when you bank at a depot (0.1 = +10%)
	},

	// FUEL: throttle above `cruise` burns the tank (stats fuel and fuelRegen);
	// at or below it the tank refills. Coasting (no throttle) refills at the full
	// fuelRegen rate, low throttle at `trickle` x that. An empty tank caps the
	// throttle at `cruise`, so you can always steer and limp along. After a burn
	// the refill waits `delay` seconds. Run it dry and full burn comes back once the
	// tank is `restart` full. Below `low` the meter turns orange.
	// Braking: thrust pointed against your drift (above brakeMinSpeed px/s) burns
	// only 1 - brakeSave as much at a dead-on 180, less saving at an angle.
	fuel: { cruise: 0.5, trickle: 0.35, delay: 0.2, restart: 0.4, low: 0.25, brakeSave: 0.5, brakeMinSpeed: 10 },

	// ===================================================================
	// 2. BOONS: the building blocks of every ship
	// A ship lists { boonId: level }, and mods are PER LEVEL. A positive level helps, a negative one
	// is a penalty. Percent boons are 1% a level, so the level is the percent: engine: 14 = +14% thrust.
	// max caps the level; there is no cap on penalties, but every stat stops at its own min and max (section 1).
	// To add a boon: copy a line, give it a new id, point mods at any stats.
	//
	// The rest is only for level-up cards (off unless economy.levelUpBoonCards is true):
	// card: levels one card gives (1 if left out), lines: the card's text, rar: rarity (0 common, 1 rare,
	// 2 epic), rank: Pilot Rank needed before it shows up.
	// ===================================================================
	boons: [
		// flight, 1% a level
		{ id: "engine", mods: { thrust: { pct: 0.01 } }, max: 100, name: "ION ENGINE", icon: "speed", rar: 0, card: 4, lines: ["+4% THRUST"] },
		{ id: "velocity", mods: { topSpeed: { pct: 0.01 } }, max: 100, name: "VELOCITY CORE", icon: "speed", rar: 0, card: 4, lines: ["+4% TOP SPEED"] },
		{ id: "gyro", mods: { turnRate: { pct: 0.01 } }, max: 100, name: "VECTOR GYRO", icon: "orbit", rar: 0, card: 5, lines: ["TURN 5%", "FASTER"] },
		{ id: "glide", mods: { drag: { pct: -0.01 } }, max: 80, name: "LOW-DRAG HULL", icon: "wing", rar: 0, card: 6, lines: ["6% LESS DRAG:", "LONGER DRIFT"] },
		{ id: "brake", mods: { coastBrake: { add: 0.01 } }, max: 100, name: "INERTIA BRAKE", icon: "anchor", rar: 0, card: 15, lines: ["COAST TO A STOP", "15% SOONER"] }, // starts at 0, so a penalty does nothing
		{ id: "fuel", mods: { fuel: { pct: 0.01 } }, max: 100, name: "AUX TANK", icon: "plus", rar: 0, card: 4, lines: ["+4% FUEL TANK"] },
		{ id: "refill", mods: { fuelRegen: { pct: 0.01 } }, max: 100, name: "FUEL SCOOP", icon: "plus", rar: 0, card: 4, lines: ["FUEL REFILLS", "4% FASTER"] },

		// main gun
		{ id: "rapid", mods: { fireGap: { pct: -0.01 } }, max: 50, name: "OVERDRIVE COIL", icon: "gap", rar: 0, card: 3, lines: ["FIRE 3%", "FASTER"] }, // 1% less time between shots a level
		{ id: "range", mods: { shotLife: { pct: 0.01 } }, max: 120, name: "LONG BARREL", icon: "beam", rar: 0, card: 10, lines: ["+10% SHOT", "RANGE"] },
		{ id: "barrel", mods: { shots: { add: 1 } }, max: 5, name: "MULTI-BARREL", icon: "plus", rar: 0, lines: ["+1 SHOT", "ON SCREEN"] },
		{ id: "pierce", mods: { pierce: { add: 1 } }, max: 1, name: "PIERCING ROUNDS", icon: "pierce", rar: 1, lines: ["SHOTS PASS", "MEDIUM METEORS"] },
		{ id: "chain", mods: { chainChance: { add: 0.01 } }, max: 60, name: "FRACTURE CHAIN", icon: "pierce", rar: 1, rank: 6, card: 8, lines: ["BIG METEORS MAY", "BREAK TWICE"] }, // chance a big meteor's piece crumbles too

		// defense
		{ id: "shield", mods: { shield: { add: 1 } }, max: 1, name: "AEGIS SHIELD", icon: "shield", rar: 1, lines: ["BLOCKS THE FIRST", "HIT EACH WAVE"] },
		{ id: "compact", mods: { hitRadius: { add: -0.1 } }, max: 20, name: "COMPACT FRAME", icon: "ship", rar: 1, card: 2, lines: ["SMALLER HITBOX"] }, // px off the hitbox radius; a penalty makes it bigger
		{ id: "reserve", mods: { extraLives: { add: 1 } }, max: 3, name: "EMERGENCY FRAME", icon: "heart", rar: 2, lines: ["+1 SPARE SHIP"] },

		// abilities
		{ id: "novac", mods: { useMax: { add: 1 } }, max: 4, name: "REACTOR BANK", icon: "nova", rar: 1, lines: ["ABILITY: HOLD", "1 MORE USE"] },
		{ id: "surge", mods: { surge: { pct: 0.01 } }, max: 50, name: "SURGE COUPLER", icon: "nova", rar: 1, card: 3, lines: ["ABILITY 3% BIGGER", "AND LONGER"] },

		// orbiters
		{ id: "orbrate", mods: { orbiterGap: { pct: -0.01 } }, max: 50, name: "ORBITER COIL", icon: "orbit", rar: 0, card: 4, lines: ["ORBITERS FIRE", "4% FASTER"] },
		{ id: "orbrange", mods: { orbiterRange: { pct: 0.01 } }, max: 100, name: "ORBITER OPTICS", icon: "orbit", rar: 0, card: 5, lines: ["+5% ORBITER", "RANGE"] },
		{ id: "recharge", mods: { orbiterCooldown: { pct: -0.01 } }, max: 50, name: "SHIELD COUPLER", icon: "shield", rar: 1, card: 5, lines: ["ORBITER SHIELDS", "BACK 5% SOONER"] }, // 1% less wait a level (-50 = 50% longer)

		{ id: "orbslot", mods: { orbiterSlots: { add: 1 } }, max: 4, name: "ORBITER BAY", icon: "orbit", rar: 1, lines: ["+1 ORBITER", "SLOT"] }, // only for parts: other ships have no slots

		// salvage
		{ id: "gemluck", mods: { gemChance: { pct: 0.20 }, gemPoints: { add: 80 } }, max: 10, name: "SALVAGE LUCK", icon: "gem", rar: 0, lines: ["+20% ORE-RICH", "COMETS"] },
		{ id: "salvage", mods: { gemLife: { add: 5 }, gemPickup: { add: 0.5 } }, max: 6, name: "SALVAGE BAY", icon: "gem", rar: 0, lines: ["LOOT LASTS LONGER", "WIDER PICKUP"] },
		{ id: "bounty", mods: { raiderPoints: { pct: 0.25 } }, max: 6, name: "BOUNTY CONTRACT", icon: "coin", rar: 1, rank: 6, lines: ["ALIENS PAY", "+25% POINTS"] },
	],

	// ===================================================================
	// 3. SHIPS (the Nova Fleet in the Hangar)
	// The first ship is the free starter; the others are rebuilt from salvaged
	// parts (blueprints in data/salvage.js). A ship is: its sprite (in
	// sprites.js), which weapon it fires, its boons
	// { boonId: level } and its orbiters. Its id and hull class are in shipIds (section 12), by name.
	//   orbiters  up to 4 orbiters (types and levels in data/enemies.js), all
	//             launched with the ship: ["attack1", "breaker1"], ["shield2", "shield2"]...
	//             Each does its own job; there are no pair bonuses. The SPARROW and the CONDOR have none here:
	//             theirs are bought and fitted in the SHIPYARD, in slots their core gives (data/parts.js)
	//   growth    x how much this ship gains from mastery perks,
	//             on the growth stats only (see growth in section 6). 1 = normal.
	//   unlock    how you get a ship without a blueprint: { ship: the one you must have built, price: vault iridium }
	//   starter   the ability it has from the start (left out: loadout.starter, section 5)
	//   abilities the ones it can swap in once your Pilot Rank opens them (section 5). Only the
	//             SPARROW and the CONDOR have any: every other ship flies with its starter
	//   wingman   its ally, on its own button with its own timer: the id of a type wing entry in section 5.
	//   allies    more allies it can fly with instead, picked in the LAUNCH BAY: { id, ship: the ship you must have built,
	//             price: vault iridium that unlocks it, once for all
	//             ships that list it, in the SHIPYARD }
	// Its one-line summary is in shipLines and its story in shipLore (section 12), by ship id.
	//   bolts     signature bolts it can save up (left out: sigMeter.stack, section 4). With 1 it hangs under the frame and no
	//             missiles show. The SPARROW and CONDOR have what their wings hold (data/parts.js); boltGap: least seconds between launching two
	// Optional sounds { thrust, boost, hit, death } replaces its hull class's sounds (boost = WARP, names from sounds.js).
	// Optional speedShield brings a broken shield back by flying fast: secs s at or above at x top speed (Comet Drive counts).
	// Slower than that, it loses drain s of charge a second. A dotted ring round the ship shows it.
	// Optional glideDrag is the drag the ship really flies on up to its top speed (0 = never slows). Engine power and
	// shedding speed above top still use the drag stat, so a low glideDrag glides longer with the same launch.
	// Optional sail { push, turn, blend } scales the THRUST stat by where the nose points: x push along the drift and
	// from a standstill, x turn across or against it (vector thrusting, flip and brake), blended in between. Lower
	// push = slower to build speed; lower turn = softer turns and stops. turn fades in up to `blend` px/s of drift.
	// Against a black hole or the Maw's inhale the engine pushes harder to match the pull, up to turn.
	//
	// BOONS set every ship stat. A positive level is always better, a negative one is a penalty (engine: -5 = 5% less thrust).
	//   1% a level:   engine (thrust), velocity (top speed), gyro (turning), glide (less drag), brake (stops sooner when
	//                 coasting), fuel (tank), refill (fuel refill), rapid (fire rate), range (shot range), chain (big meteor
	//                 pieces crumble), surge (ability size and time), orbrate (orbiter fire rate), orbrange (orbiter range),
	//                 recharge (orbiter shields come back)
	//   whole steps:  barrel (+1 shot on screen), novac (+1 ability use held), compact (hitbox 0.1 px smaller),
	//                 gemluck, salvage, bounty, reserve (+1 spare ship), orbslot (+1 orbiter slot, for parts)
	//   on or off:    pierce, shield (1 = has it)
	// Exact numbers for each are in section 2.
	// ===================================================================
	ships: [
		// SPARROW: the starter. Its parts add their own boons to these (data/parts.js)
		{
			name: "SPARROW",
			cost: 0,
			growth: 1,
			cls: "CORE",
			weapon: "autocannon",
			abilities: ["storm", "overdrive", "stasis", "arc"],
			wingman: "wing",
			allies: [{ id: "gunship", ship: "hull_hauler", price: 14 }],
			boons: { barrel: 1, shield: 1, fuel: 30, refill: 30 },
			sprite: "ship_sparrow9"
		},

		// CONDOR: the Sparrow's heavy counterpart, on the Aegis's design. Its mass (heavy, see physics) makes it slower to
		// pick up speed and to stop or change direction; top speed and turning are the Sparrow's. It has its
		// own shield from the start; its parts add the rest, with one orbiter slot more than the Sparrow's (data/parts.js)
		{
			name: "CONDOR",
			boltGap: 0.22,
			unlock: { ship: "hull_bulwark", price: 14 },
			growth: 1,
			cls: "CORE",
			weapon: "siege",
			abilities: ["storm", "overdrive", "stasis", "arc"],
			wingman: "wing",
			allies: [{ id: "gunship", ship: "hull_hauler", price: 14 }],
			boons: { barrel: 2, shield: 1, fuel: 40, refill: 20 },
			sprite: "ship_condor"
		},

		{
			name: "COMET",
			growth: 0.8,
			cls: "FLEET",
			weapon: "rapid",
			starter: "drive",
			wingman: "wing",
			boons: { engine: 40, velocity: 48, gyro: 20, glide: 24, brake: 30, rapid: 12, range: 40, barrel: 2, pierce: 1, shield: 1 },
			speedShield: { at: 0.9, secs: 3, drain: 0.5 }, // no shield drone: flying fast brings its shield back
			sprite: "ship_kestrel",
			orbiters: ["attack2", "attack2"]
		},

		{
			name: "WRAITH",
			bolts: 1,
			growth: 0.85,
			cls: "FLEET",
			weapon: "accelerator",
			starter: "overdrive",
			wingman: "wingPrime",
			glideDrag: 0.05, // very little drag: a long glide that slowly lets off
			sail: { push: 0.38, turn: 1, blend: 30 }, // gathers speed slowly, but turns its drift and brakes at full thrust
			boons: { engine: 20, velocity: 16, gyro: 20, glide: 48, range: 80, barrel: 2, shield: 1, gemluck: 2, bounty: 2 },
			sprite: "ship_glider",
			orbiters: ["shield1"]
		},

		{
			name: "PULSE",
			bolts: 1,
			growth: 1.05,
			cls: "FLEET",
			weapon: "twin",
			starter: "warp",
			wingman: "wingPrime",
			boons: { engine: 32, velocity: 20, gyro: 30, brake: 30, compact: 12, rapid: 18, range: -15, barrel: 5, shield: 1, novac: 1, chain: 15 },
			sprite: "ship_wisp2",
			orbiters: ["shield1"]
		},

		{
			name: "AEGIS",
			bolts: 4,
			boltGap: 0.22,
			growth: 0.9,
			cls: "FLEET",
			weapon: "repeater",
			starter: "arc",
			wingman: "wing",
			boons: { engine: 3, velocity: 4, barrel: 3, pierce: 1, shield: 1, recharge: -50, novac: 1, chain: 15 },
			sprite: "ship_arrowLarge2",
			orbiters: ["shield2", "attack2"]
		},

		{
			name: "STARFORGE",
			wings: [6, 2], // where its signature bolts hang (wingBolts below)
			bolts: 4,
			boltGap: 0.22,
			growth: 0.85,
			cls: "FLEET",
			weapon: "mining",
			starter: "storm",
			wingman: "gunship",
			boons: { engine: -5, velocity: -12, barrel: 3, pierce: 1, shield: 1, novac: 1, gemluck: 6, salvage: 4 },
			sprite: "ship_hauler",
			orbiters: ["breaker2", "breaker2", "shield2"]
		},

		// HARBINGER: a prototype. Its parts are won on missions (data/salvage.js).
		{
			name: "HARBINGER",
			wings: [5], // where its signature bolts hang (wingBolts below)
			growth: 1.1,
			cls: "PROTOTYPE",
			weapon: "hunter",
			starter: "stasis",
			wingman: "wingPulse",
			boons: { engine: 6, velocity: 16, gyro: 20, glide: 24, rapid: 6, range: 20, barrel: 1, shield: 1, novac: 1, chain: 15 },
			sprite: "ship_harbinger",
			orbiters: ["attack2", "shield2"]
		},

		// NOVA PRIME: the flagship. Its parts drop only from bosses (data/salvage.js).
		{
			name: "NOVA PRIME",
			growth: 1.35,
			cls: "FLAGSHIP",
			weapon: "nova",
			starter: "nova",
			wingman: "wingPulse",
			boons: { engine: 26, velocity: 28, gyro: 25, brake: 45, rapid: 12, range: 70, barrel: 3, shield: 1, novac: 2 },
			sprite: "ship_arrow",
			orbiters: ["shield2", "attack2"]
		},
	],

	// How many turned frames the ship sprite has (it snaps to the nearest one
	// when drawn). Only the picture snaps: turning, thrust and shots always use
	// the exact heading. More frames = the nose matches where shots go more
	// closely (32: within 5.6 deg, 64: within 2.8 deg, 128: within 1.4 deg).
	// Each frame is built once per ship and color, so more costs a little memory.
	shipHeadings: 64,

	// The engine exhaust (game/draw.js drawExhaust). Each "E" pixel at the
	// bottom of a ship sprite is a nozzle, so twin-engine ships get two plumes.
	//   len: flame length in px at [no, full] thrust     width: half-width at the nozzle, [no, full] thrust
	//   twin: size of each plume on a ship with 2+ nozzles   flicker: how much the length dances (0..1)
	//   embers: sparks shed per second per nozzle at full thrust, and how long they glow (s)
	exhaust: { len: [3, 12], width: [1.5, 2.1], twin: 0.7, flicker: 0.14, embers: 40, emberLife: [0.15, 0.4] },

	// ===================================================================
	// 4. WEAPONS: the main guns and their projectiles
	// A ship's `weapon` is its main gun. Gun stats (fire gap, speed, range,
	// damage, shots on screen) come from the ship's stats; the weapon
	// shapes them: count/spread make a fan (spread = its full width in radians; a fan takes the room of one shot), speedMul/lifeMul/gapMul scale
	// the stats, look picks how it is drawn (see looks). sound: what it
	// sounds like when it fires (a name from sounds.js).
	// To add a weapon type: add an entry here, then set weapon: "<id>" on a ship.
	// ===================================================================
	weapons: {
		//   speedMul / lifeMul / gapMul: x the ship's shotSpeed / shotLife / fireGap
		//   seek        { range px, turn rad/s }: shots turn toward the nearest raider, Flitter, comet, mini boss
		//               (a little weaker, see alphaSeek below) or boss in range. On the gun it covers every shot; inside charged it covers (or overrides)
		//               only the signature shot.
		//               range = how near the BOLT an enemy must be before it steers (not how far it flies)
		//               turn  = how fast it steers: 1 = 57 degrees a second
		//   (range = speed x life, so a fast bolt with a short life can still reach far)
		//   look: how the bolt is drawn (looks below)   sound: a name from sounds.js
		// Each gun lists name, look and sound, then its stats, then its charged bolt.
		// Traits (all optional):
		//   pierceHits  the bolt keeps going through this many kills (meteors or raiders)
		//   closeSecs + closeDmg   extra damage to raiders and bosses while the bolt is this young (point blank)
		//   heavyDmg    extra damage to bosses and elite raiders
		//   splash      px: every round bursts on what it hits. Medium meteors in it break (not the pieces of the meteor it
		//               just broke), other raiders in it take 1 damage
		//   burst + fx  a round's own impact: flash color, and its explosion (a block in sigFx below)
		//   crumble     chance a big or mid meteor it breaks also crumbles one piece
		//   gemBonus    chance a fast meteor it shoots down leaves one more iridium
		//   room        this many more of its normal rounds can be on screen than the ship's SHOTS stat
		//   alternate   px: shots leave from left and right of the nose in turn (on a sprite without gun muzzles)
		//   A ship sprite's N pixels are gun muzzles: with 2+ the gun fires from them in turn.
		//   charged     the gun's SIGNATURE BOLT. Hits on aliens and bosses load it (see sigMeter below), and a flick down on
		//               FIRE launches it from under a wing (see wingBolts below), left and right in turn.
		//                 rearm      least seconds to load one bolt at the base fire gap (a faster-firing ship loads faster)
		//                 only       true = the gun fires nothing but these bolts (no rearm or hits needed)
		//                 name       shown in the Hangar
		//                 look, sound, seek, crumble, gemBonus   used instead of the gun's
		//                 speedMul / lifeMul   x the gun's
		//                 dmg        extra damage to raiders and bosses
		//                 pierceHits kills it flies through
		//                 pad        px added to its hit size
		//                 burst      impact flash color
		//                 splash     px: medium meteors in it break, raiders in it take 1 damage; a piercing shot
		//                            splashes at every hit and flies on
		//                 ring       its splash is a magnetic ring instead, that runs out to the splash reach in secs. What it reaches and
		//                            doesn't kill is shoved outward at up to shove px/s, easing off over shoveSecs, but never toward your
		//                            ship. sound: as it bursts
		//                 well       it pulls before its splash: for secs s it draws in medium meteors and aliens within reach px at up
		//                            to pull px/s (never onto your ship, and never a boss or its parts), then the splash goes off.
		//                            most = how many of them at once. sound: as it opens; pop: as it goes off
		//                 toEdge     true = it always reaches the screen edge (see edgeWrapKeep below)
		//                 flySound   a longer sound started with the bolt; it always plays to its own end, so give
		//                            it a fade-out and about the flight's length; leave it out for none
		//                 fx         its trail + impact explosion: a block in sigFx below

		// BLASTER: a plain gun with no signature bolt
		blaster: {
			name: "BLASTER",
			look: "bolt",
			sound: "laserPulse",
			count: 1,
			spread: 0,
			speedMul: 1,
			lifeMul: 1,
			gapMul: 1
		},

		// COMET: a HOT ROUND from the wings, a long white-hot streak
		rapid: {
			name: "RAPID BLASTER",
			look: "needle",
			sound: "rapidBlaster",
			count: 1,
			spread: 0,
			speedMul: 1.1,
			lifeMul: 0.75,
			gapMul: 0.66,
			room: 1,
			charged: {
				name: "HOT ROUND",
				look: "hotRound",
				sound: "hotRound",
				flySound: "flyHotRound",
				fx: "hotRound",
				burst: "#ffb43a",
				rearm: 1.45,
				speedMul: 1.35,
				lifeMul: 1.1,
				dmg: 1,
				pad: 1,
				toEdge: true
			}
		},

		// WRAITH: an OVERCHARGED RAIL from the wings that flies through several kills
		accelerator: {
			name: "ACCELERATOR",
			look: "rail",
			sound: "railPlasma",
			count: 1,
			spread: 0,
			speedMul: 1.6,
			lifeMul: 0.7,
			gapMul: 1.25,
			seek: { range: 120, turn: 2.2 },
			pierceHits: 1,
			charged: {
				name: "OVERCHARGED RAIL",
				look: "overRail",
				sound: "overRail",
				flySound: "flyOverRail",
				fx: "overRail",
				burst: "#62eaff",
				rearm: 1.85,
				speedMul: 1.15,
				lifeMul: 1.1,
				dmg: 1,
				pierceHits: 3,
				pad: 0.5,
				toEdge: true,
				splash: 10
			}
		},

		// PULSE: a NOVA BOLT from the wings that explodes
		twin: {
			name: "TWIN LASER",
			look: "laser",
			sound: "twinLaser",
			count: 1,
			spread: 0,
			speedMul: 1.15,
			lifeMul: 1,
			gapMul: 0.72,
			closeSecs: 0.16,
			closeDmg: 1,
			alternate: 2,
			charged: {
				name: "NOVA BOLT",
				look: "novaBolt",
				sound: "novaBolt",
				fx: "novaBolt",
				burst: "#b48cff",
				rearm: 1.3,
				speedMul: 1.53,
				lifeMul: 1.38,
				dmg: 1,
				pierceHits: 2,
				pad: 1.5,
				toEdge: true,
				splash: 38,
				well: { secs: 0.22, reach: 58, pull: 230, most: 6, sound: "novaDraw", pop: "novaBlast" }
			}
		},

		// AEGIS: a MAGNETAR BURST from the wings: a small magnetar that bursts into a magnetic ring. The ring breaks small
		// meteors, hits aliens for 1 and shoves back what it doesn't kill (the heavy bonus still applies to what the bolt hits)
		repeater: {
			name: "REPEATER",
			look: "slug",
			sound: "heavyPlasma",
			count: 1,
			spread: 0,
			speedMul: 1.6,
			lifeMul: 1,
			gapMul: 1.25,
			seek: { range: 150, turn: 1.9 },
			heavyDmg: 1,
			charged: {
				name: "MAGNETAR BURST",
				look: "magnetar",
				sound: "magnetar",
				flySound: "flyMagnetar",
				fx: "magnetar",
				burst: "#e09aff",
				rearm: 2.05,
				speedMul: 0.85,
				lifeMul: 1.2,
				pad: 1,
				toEdge: true,
				splash: 24,
				ring: { secs: 0.3, shove: 130, shoveSecs: 0.35, sound: "magnetarRing" }
			}
		},

		// NOVA PRIME: rounds of violet plasma that burst on impact, and a NOVA BOLT from the wings that sucks in
		// what is close for an instant, then explodes
		nova: {
			name: "NOVA CANNON",
			look: "novaPlasma",
			sound: "novaPlasma",
			count: 1,
			spread: 0,
			speedMul: 1.6,
			lifeMul: 0.7,
			gapMul: 1.2,
			seek: { range: 180, turn: 1.6 },
			heavyDmg: 1,
			splash: 12,
			burst: "#b060ff",
			fx: "novaPlasma",
			crumble: 0.25,
			charged: {
				name: "NOVA BOLT",
				look: "novaBolt",
				sound: "novaCannonGravity3",
				fx: "novaBolt",
				burst: "#b48cff",
				rearm: 1.6,
				speedMul: 1.4,
				lifeMul: 1.4,
				dmg: 1,
				pierceHits: 2,
				pad: 1.5,
				toEdge: true,
				splash: 38,
				well: { secs: 0.22, reach: 58, pull: 230, most: 6, sound: "novaDraw", pop: "novaBlast" },
				seek: { range: 180, turn: 1.6 }
			}
		},

		// the NOVA BOLT as a main gun: it fires nothing else (only: true). On no ship right now
		novabolt: {
			name: "NOVA LAUNCHER",
			look: "novaBolt",
			sound: "novaCannonGravity3",
			count: 1,
			spread: 0,
			speedMul: 1.6,
			lifeMul: 0.7,
			gapMul: 2.2,
			crumble: 0.25,
			charged: {
				name: "NOVA BOLT",
				look: "novaBolt",
				sound: "novaCannonGravity3",
				fx: "novaBolt",
				burst: "#b48cff",
				only: true,
				speedMul: 1.4,
				lifeMul: 1.4,
				dmg: 1,
				pierceHits: 2,
				pad: 1.5,
				toEdge: true,
				splash: 38,
				well: { secs: 0.22, reach: 58, pull: 230, most: 6, sound: "novaDraw", pop: "novaBlast" },
				seek: { range: 180, turn: 1.6 }
			}
		},

		// SPARROW: short cyan laser bolts, and a SKYLARK (a bird of green light) from the wings
		autocannon: {
			name: "AUTOCANNON",
			look: "autoLaser",
			sound: "autoPlasma",
			count: 1,
			spread: 0,
			speedMul: 1.4,
			lifeMul: 1.2,
			gapMul: 1.2,
			room: 1,
			seek: { range: 120, turn: 1 },
			heavyDmg: 1,
			charged: {
				name: "SKYLARK",
				look: "skylark",
				sound: "skylark",
				flySound: "flySkylark2",
				fx: "skylark",
				burst: "#5dffb8",
				rearm: 2.1,
				speedMul: 1.15,
				lifeMul: 1,
				dmg: 1,
				pad: 1,
				toEdge: true,
				seek: { range: 190, turn: 2 }
			}
		},

		// CONDOR: heavy rounds that crack meteors apart, and a THUNDERBIRD: a great bird of golden light that turns toward its target and bursts
		siege: {
			name: "SIEGE CANNON",
			look: "slug",
			sound: "heavyPlasma",
			count: 1,
			spread: 0,
			speedMul: 1.4,
			lifeMul: 1.1,
			gapMul: 1.3,
			room: 1,
			seek: { range: 120, turn: 1.2 },
			heavyDmg: 1,
			crumble: 0.25,
			charged: {
				name: "THUNDERBIRD",
				look: "thunderbird",
				sound: "thunderbird",
				flySound: "flyThunderbird",
				fx: "thunderbird",
				burst: "#ffc24a",
				rearm: 2.1,
				speedMul: 0.9,
				lifeMul: 1.15,
				dmg: 1,
				pad: 1,
				toEdge: true,
				splash: 20,
				seek: { range: 140, turn: 1.6 }
			}
		},

		// HARBINGER: light bolts, and a COLLAPSE BOLT from the wings that turns toward its target and opens a small black hole
		// where it hits, which crushes what it draws in (charged.well)
		hunter: {
			name: "HUNTER CANNON",
			look: "bolt",
			sound: "laserPulse",
			count: 1,
			spread: 0,
			speedMul: 1.05,
			lifeMul: 0.9,
			gapMul: 0.95,
			room: 1,
			charged: {
				name: "COLLAPSE BOLT",
				look: "collapse",
				sound: "collapseBolt",
				flySound: "flyCollapse",
				fx: "collapse",
				burst: "#d58cff",
				rearm: 1.6,
				speedMul: 0.95,
				lifeMul: 1.6,
				dmg: 1,
				pad: 1,
				toEdge: true,
				splash: 40,
				well: { secs: 0.8, reach: 74, pull: 100, most: 4, sound: "collapseOpen", pop: "collapsePop" },
				seek: { range: 140, turn: 4.5 }
			}
		},

		// STARFORGE: a CORE DRILL from the wings: bores through meteors and raiders and crumbles pieces
		mining: {
			name: "MINING LASER",
			look: "ore",
			sound: "miningLaser",
			count: 1,
			spread: 0,
			speedMul: 0.7,
			lifeMul: 2.2,
			gapMul: 1.2,
			seek: { range: 120, turn: 1.4 },
			crumble: 0.5,
			gemBonus: 0.35,
			charged: {
				name: "CORE DRILL",
				look: "drill",
				sound: "coreDrill",
				flySound: "flyCoreDrill",
				fx: "coreDrill",
				burst: "#ffcf5a",
				rearm: 2.05,
				speedMul: 0.9,
				lifeMul: 1.2,
				pierceHits: 2,
				pad: 1,
				toEdge: true,
				splash: 12,
				crumble: 1,
				gemBonus: 0.7
			}
		},
	},

	// SIGNATURE BOLTS NO SHIP CARRIES: an ally's bolt names one (data/allies.js), for its look, sound, trail and impact.
	// Its speed, range, damage and splash are the ally's own sig numbers
	bolts: {
		// GUNSHIP: a fat steel shell that bursts in a fireball
		flakShell: {
			name: "FLAK SHELL",
			look: "shell",
			sound: "flakShell",
			fx: "flakShell",
			burst: "#ff7a2a",
			pad: 1
		}
	},

	// SIGNATURE METER: rounds from the ship's own gun that hit an alien or a boss fill it, and a full one loads a signature bolt.
	// Loaded bolts hang under the wings until you flick your thumb down on FIRE (controls.flick): one flick, one bolt.
	//   share  the hits it takes, as a share of the rounds the gun fires in its charged.rearm seconds (rounded, at least 1).
	//          Lower = fewer hits a bolt. Bolts never load faster than one per rearm, whatever this is.
	//   stack  bolts a ship can save up (ships[].bolts sets it for one ship)
	//   gap    least seconds between two launches (ships[].boltGap sets it for one ship)
	// OVERDRIVE sends bolts by itself while FIRE is held, and leaves the saved ones where they are.
	sigMeter: { share: 0.5, stack: 2, gap: 0.08 },

	// SIGNATURE BOLT RACKS (weapons[].charged): where on the ship they hang. They sit under the wings' front
	// edge, wherever that is, with the missile's nose sticking out. out = how far along the wing, 0 = the middle,
	// 1 = the wingtip. gap = px between the two on one wing, on a ship that saves up four.
	// To place them by hand on one ship, add wings: [4] to it (sprite pixels from its center; [6, 4] = the
	// outer and the inner pair). The missiles' art is WING_MISSILES in data/sprites.js.
	wingBolts: { out: 0.65, gap: 2 },

	// how many flight sounds (charged.flySound) can play at once; while that many play, a new bolt adds none (they are never cut)
	flySoundMax: 2,

	// charged.toEdge: the shot lives at least until it reaches the screen edge it is heading for. If it has range
	// left there it wraps with edgeWrapKeep of it: 1 = loses nothing, 0.7 = loses 30%, 0 = stops at the edge.
	// A shot fired from farther away than its own range has none left and ends at the edge. Only toEdge shots.
	edgeWrapKeep: 0.7,

	// SEEKING SHOTS vs mini bosses and big elites (Gyre, Stalker, Matron, Beetle; never a cloaked Stalker)
	//   turn  x the gun's own seek turn. 1 = tracks them as hard as other enemies, 0 = not at all
	//   hold  radians: a shot flying within this angle of one (0.35 = 20 degrees) isn't pulled away to
	//         an enemy farther off its line
	alphaSeek: { turn: 0.75, hold: 0.35 },

	// NOVA BOLT neutron-star look (game/draw.js, the "nova" shot style). Each effect has its own on
	// switch and knobs.
	novaFx: {
		core: {
			on: true,
			spin: 46, // rad/s the bright spot runs around the 3x3 core
			flareRate: 0.9,
			flareFrac: 0.14
		}, // magnetic flares: ~0.9 a second, lit 14% of the time (white center, violet shell)
		helix: { on: true, len: 15, amp: 1.6, twist: 1.1, spin: 38, alpha: 0.95 }, // two strands winding along the rear jet
		jets: { on: true, rear: 18, front: 8, pulse: 20, jitter: 0.35, alpha: 0.9 }, // px long; pulse = rad/s; jitter = chance a jet pixel wanders 1px
		lens: {
			on: true,
			radius: 32, // px: stars and particles inside this bend around the bolt
			ring: 9, // px: the Einstein ring, where stars right behind the bolt end up
			minor: 0.4, // brightness of the faint second image on the far side (the "split")
			arc: 3, // longest tangential smear, px each way
			asym: 0.22,
			asymRate: 3, // wobble of the ring's shape, and how fast it turns
			particles: 0.8,
			trail: 0.4, // lens strength on explosion particles and on the bolts' own afterimage
			halo: 0.22,
			glints: 0.5
		}, // faint violet ring at the Einstein radius, and arcs of light sliding round it
	},

	// SIGNATURE SHOT EFFECTS (game/sigfx.js): each gun's signature shot names one block here with
	// charged.fx. trail = what it sheds in flight (gap = seconds between puffs), boom = its own
	// explosion on every hit. Every block, trail and boom has its own on switch; with a boom off the
	// shot falls back to the plain burst flash. Ramps run hot to cool (first color = newest).
	// launch = the puff and ignition as it leaves the wing: it falls clear for drop seconds, then the
	// motor lights (leave it out for none).
	// Secs/life in seconds, r/len/speed in px and px/s. Looks only: no damage or reach changes here.
	sigFx: {
		// COMET HOT ROUND: a tapering plume of fire (plume px/s wide) with embers and a thread of dark smoke; a thermite flash, a quick ring and molten droplets thrown forward
		hotRound: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 9, speed: 42, life: 0.4, ramp: ["#ffffff", "#fff6a0", "#ffb43a", "#ff6a10", "#a02808"], smoke: ["#6a4a40", "#4a3430", "#2c2022"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 0.8,
				embers: 1,
				spread: 1.2,
				plume: 9,
				life: 0.3,
				drag: 3,
				smoke: 0.3,
				smokeLife: 0.5,
				ramp: ["#ffffff", "#fff6a0", "#ffb43a", "#ff6a10", "#a02808"],
				smokeRamp: ["#5a3a30", "#3c2826", "#241a1c"]
			},
			boom: {
				on: true,
				flashSecs: 0.14,
				flashR: 2,
				ringSecs: 0.22,
				ringR: 11,
				drops: 14,
				forward: 0.7,
				cone: 0.9,
				speed: 95,
				drag: 4,
				life: 0.6,
				blobs: 3,
				ramp: ["#ffffff", "#fff6a0", "#ffb43a", "#ff6a10", "#c03010", "#601808"],
				ringRamp: ["#ffffff", "#ffb43a", "#ff6a10"]
			}
		},
		// WRAITH OVERCHARGED RAIL: an ionised line left on its path that crackles as it fades, with shock hoops
		// round it (one every hoop px, hoopR px wide) and forks of static; each hit throws a four-point glint and lightning forks
		overRail: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 9, speed: 42, life: 0.4, ramp: ["#ffffff", "#bff6ff", "#62eaff", "#2a7cff", "#1a3a9a"], smoke: ["#4a6a8a", "#30486a", "#1c2a48"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 1,
				life: 0.35,
				crackle: 0.5,
				forkChance: 0.18,
				forkLen: 7,
				hoop: 15,
				hoopR: 4,
				ramp: ["#ffffff", "#bff6ff", "#62eaff", "#2a7cff", "#1a3a9a"]
			},
			boom: {
				on: true,
				glintSecs: 0.25,
				glintLong: 12,
				glintShort: 5,
				arcs: 4,
				arcSecs: 0.2,
				arcLen: 12,
				sparks: 6,
				ramp: ["#ffffff", "#bff6ff", "#62eaff", "#2a7cff", "#1a3a9a"]
			}
		},
		// GUNSHIP FLAK SHELL: a thick column of smoke, lit orange at the motor, and sparks; a fireball, a shock ring out to the splash
		// reach (charged.splash), shrapnel and hanging smoke
		flakShell: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 9, speed: 42, life: 0.4, ramp: ["#ffffff", "#ffcf5a", "#ff7a2a", "#a02808"], smoke: ["#9a9aa6", "#6a6a76", "#3a3a44"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 1.2,
				smokeLife: 0.8,
				grow: 3,
				alpha: 0.42,
				sparks: 0.5,
				smoke: ["#ffb060", "#a8a0a0", "#80808c", "#5a5a66", "#3a3a44", "#26262e"],
				sparkRamp: ["#ffffff", "#ffb43a", "#ff4a10"]
			},
			boom: {
				on: true,
				fireSecs: 0.3,
				fireR: 6,
				ringSecs: 0.22,
				ringR: 18,
				shrapnel: 14,
				speed: 140,
				drag: 3,
				life: 0.4,
				smoke: 6,
				smokeLife: 0.9,
				ramp: ["#ffffff", "#fff2b0", "#ffcf5a", "#ff9a3a", "#ff4a10", "#a02808"],
				ringRamp: ["#ffffff", "#ffcf5a", "#ff7a2a", "#a02808"],
				smokeRamp: ["#6a6a76", "#4a4a56", "#2a2a34"]
			}
		},
		// AEGIS MAGNETAR BURST: two strands of field wound round its path (amp px each side, wave px a turn); the ring runs
		// out to the splash reach (charged.splash) with a flash, forks of static and sparks
		magnetar: {
			on: true,
			trail: { on: true, gap: 0.016, step: 1.5, amp: 3.2, wave: 26, life: 0.32, ramp: ["#f8e8ff", "#e09aff", "#a03aff", "#4a1490"] },
			boom: {
				on: true,
				flashSecs: 0.14,
				arcs: 5,
				arcSecs: 0.22,
				arcLen: 14,
				sparks: 10,
				speed: 110,
				life: 0.35,
				ramp: ["#ffffff", "#f8e8ff", "#e09aff", "#a03aff", "#4a1490"]
			}
		},
		// STARFORGE CORE DRILL: a tight gold screw thread (amp px each side, wave px a turn) and grit spun off it; a spinning gold pinwheel with
		// rock chips and gem glints
		coreDrill: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 9, speed: 42, life: 0.4, ramp: ["#ffffff", "#fff2b0", "#ffcf5a", "#c87a10"], smoke: ["#80684a", "#5a4632", "#3a2c20"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 1,
				amp: 2.5,
				wave: 16,
				speed: 16,
				life: 0.32,
				grit: 0.35,
				ramp: ["#fff2b0", "#ffcf5a", "#e89a20", "#a86a18", "#5a4030"]
			},
			boom: {
				on: true,
				wheelSecs: 0.32,
				wheelR: 9,
				arms: 4,
				spin: 16,
				chips: 7,
				speed: 60,
				life: 0.7,
				glints: 5,
				ramp: ["#ffffff", "#fff2b0", "#ffcf5a", "#c87a10"],
				chipRamp: ["#a08060", "#806040", "#5a4030"]
			}
		},
		// HUNTER BOLT (on no gun right now): a chain of claw marks (one every claw px, r px wide) left hanging on its path, so you
		// can read every turn it makes; a hit rakes three claw slashes across it
		hunterBolt: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 9, speed: 42, life: 0.4, ramp: ["#ffffff", "#ffd0ff", "#ff7af0", "#c040e0", "#7020a8", "#3a1060"], smoke: ["#5a3a6a", "#3c2650", "#221634"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 1,
				claw: 9,
				r: 4,
				clawLife: 0.4,
				life: 0.22,
				ramp: ["#ffffff", "#ffd0ff", "#ff7af0", "#c040e0", "#7020a8", "#3a1060"]
			},
			boom: {
				on: true,
				clawSecs: 0.34,
				clawR: 13,
				flashSecs: 0.1,
				sparks: 12,
				speed: 85,
				drag: 4,
				life: 0.5,
				ramp: ["#ffffff", "#ffd0ff", "#ff7af0", "#c040e0", "#7020a8", "#3a1060"]
			}
		},
		// HARBINGER COLLAPSE BOLT: light torn off behind it winds in on itself (step = px between dots, amp = px each side at
		// first, wave = px per turn); a hit opens a black disc holeR px wide with a bright ring round it, matter spirals in
		// (specks a second), and when it shuts it pops: a flash, a ring out to the splash's reach and sparks
		collapse: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 8, speed: 36, life: 0.35, ramp: ["#ffffff", "#ffe0ff", "#d58cff", "#8a3ce0", "#3a1070"], smoke: ["#4a3a6a", "#30224c", "#1a1030"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 1,
				amp: 4,
				wave: 22,
				life: 0.3,
				ramp: ["#ffffff", "#f0c8ff", "#c070ff", "#7a34e0", "#3a1878"]
			},
			boom: {
				on: true,
				holeR: 9,
				specks: 90,
				flashSecs: 0.14,
				ringSecs: 0.4,
				sparks: 24,
				speed: 170,
				ramp: ["#ffffff", "#ffe6b0", "#ff9ae0", "#b050ff", "#5a20b0"],
				fireRamp: ["#ffffff", "#ffd0f0", "#d060ff", "#7a28d0", "#2a0a58"]
			}
		},
		// SPARROW SKYLARK: two aurora ribbons weaving behind its wingtips (step = px between dots, amp = px each
		// side, wave = px per weave, drift = px/s they open out,
		// veil = how thick the faint light between them is); a hit spreads two wings of light with drifting feathers
		skylark: {
			on: true,
			trail: {
				on: true,
				gap: 0.016,
				step: 1,
				amp: 3.5,
				wave: 40,
				drift: 5,
				life: 0.42,
				veil: 0.4,
				motes: 0.3,
				ramp: ["#c8ffe8", "#7dffc8", "#3df0a8", "#22d8b0", "#1ca8c8", "#2a70d0", "#2a40a0"]
			},
			boom: {
				on: true,
				wingSecs: 0.5,
				wingR: 12,
				flashSecs: 0.1,
				ringSecs: 0.3,
				ringR: 9,
				feathers: 12,
				speed: 75,
				drag: 3.5,
				life: 0.75,
				ramp: ["#ffffff", "#c8ffe8", "#5dffb8", "#22d8b0", "#1c90c8", "#2a50b0"],
				ringRamp: ["#ffffff", "#5dffb8", "#1c90c8"]
			}
		},
		// CONDOR THUNDERBIRD: two broad streams off its wingtips that swell and close with the wing beat (amp = px each side,
		// flap = how much of that the beat takes, wave = px per beat, back = px behind its middle, veil = how thick the
		// light between them is, sparks = how often one falls off a wingtip); a hit spreads great wings of light out to the
		// splash's reach, with slow feathers. ringR = the blast's ring, px
		thunderbird: {
			on: true,
			trail: {
				on: true,
				gap: 0.016,
				step: 1,
				amp: 7,
				flap: 0.45,
				wave: 62,
				back: 3,
				drift: 4,
				life: 0.48,
				veil: 0.55,
				sparks: 0.35,
				ramp: ["#fff6c8", "#ffd860", "#ffae30", "#ff7038", "#d83a68", "#8a2c98", "#40206a"]
			},
			boom: {
				on: true,
				wingSecs: 0.7,
				wingR: 24,
				flashSecs: 0.14,
				ringSecs: 0.35,
				ringR: 20,
				feathers: 18,
				speed: 85,
				drag: 2.6,
				life: 1,
				ramp: ["#ffffff", "#fff0b0", "#ffc24a", "#ff7a38", "#c83a78", "#5a2888"],
				ringRamp: ["#ffffff", "#ffc24a", "#c83a78"]
			}
		},
		// NOVA BOLT (Prime, Pulse): its star look is novaFx above; this is only its impact: light
		// streaks in from as far as it pulls (specks of it) while it pulls, then the star goes off: a ball of plasma (fireR x the
		// splash reach), a violet ring out to the reach with a cyan one inside it, and sparks.
		// Without a pull: collapseSecs, collapseR. ringR = the ring without a splash, px
		novaBolt: {
			on: true,
			boom: {
				on: true,
				collapseSecs: 0.07,
				collapseR: 7,
				specks: 26,
				flashSecs: 0.14,
				fireSecs: 0.34,
				fireR: 0.62,
				ringSecs: 0.4,
				ringR: 12,
				sparks: 26,
				speed: 170,
				ramp: ["#ffffff", "#bff6ff", "#62eaff", "#2a7cff"],
				fireRamp: ["#ffffff", "#c8f8ff", "#b48cff", "#7a3cff", "#38108a"],
				ringRamp: ["#ffffff", "#d0b0ff", "#a070ff", "#6a4cff"],
				inRamp: ["#38108a", "#6a4cff", "#62eaff", "#ffffff"]
			}
		},
		// NOVA CANNON's normal round: a small violet pop, with a ring out to its splash reach and a few globs of plasma
		novaPlasma: {
			on: true,
			boom: {
				on: true,
				flashSecs: 0.09,
				ringSecs: 0.2,
				ringR: 12,
				globs: 6,
				speed: 60,
				drag: 5,
				life: 0.28,
				ramp: ["#ffffff", "#f0c8ff", "#c060ff", "#7a28e0", "#3c1080"]
			}
		},
	},

	// how projectiles are drawn: style "bolt" (2px head + trail pixel), "plasma" (bright head, tail), "dot"
	// or one of the styles below (SHOT_STYLES in game/draw.js).
	// colors: "#rrggbb", "player" (NOVA cyan), "pal.<key>" (the wave's palette), "violet"
	looks: {
		bolt: { style: "bolt", head: "#ffffff", trail: "pal.plHi" },
		drone: { style: "dot", head: "player" },
		spark: { style: "dot", head: "player" },
		plasma: { style: "plasma", head: "#ffffff", mid: "violet", tail: "player" },

		// streak = a line behind the head (len px, w = head size)
		auto: { style: "streak", head: "#ffffff", trail: "#7fd8ff", len: 6, w: 1 },
		autoLaser: { style: "streak", head: "#e8ffff", trail: "#22d8ff", len: 5, w: 2, glow: "#1a8cff" }, // SPARROW: a short cyan laser bolt
		wingLaser: { style: "streak", head: "#f0fff0", trail: "#5dff8a", len: 4, w: 1, glow: "#1a8c4a" }, // WINGMAN: a thin green laser
		needle: { style: "streak", head: "#fff6a0", trail: "#ffb43a", len: 4, w: 1 },
		rail: { style: "streak", head: "#ffffff", trail: "#62eaff", len: 9, w: 1, glow: "#2a7cff" },
		laser: { style: "streak", head: "#ffd0ff", trail: "#ff4fd8", len: 5, w: 2 },
		slug: { style: "slug", head: "#ffffff", mid: "#ff9a3a", trail: "#a04010" },
		novaSpark: { style: "streak", head: "#e8f4ff", trail: "#8a7cff", len: 3, w: 1 },
		novaBolt: { style: "nova", core: "#ffffff", mid: "#7fe8ff", glow: "#a070ff", trail: "#6a4cff" },
		novaPlasma: { style: "glob", head: "#fff0ff", mid: "#cf7aff", trail: "#7a28e0" }, // NOVA CANNON: a fat drop of violet plasma
		skylark: { style: "bird", head: "#ffffff", wing: "#a8ffdc", tip: "#5dffb8", glow: "#22d8b0" }, // SPARROW: a bird of green light
		thunderbird: { style: "raptor", head: "#ffffff", wing: "#ffe48a", tip: "#ffae30", glow: "#ff7038" }, // CONDOR: a great bird of golden light
		magnetar: { style: "magnetar", core: "#ffffff", mid: "#f0c8ff", rim: "#c060ff", loop: "#e09aff", glow: "#7a28e0" }, // AEGIS: a small magnetar inside its turning field
		// missile = the pixel art in MISSILE_ART (sprites.js, by look name) with a burning motor. fps: how fast its
		// drawings play. flame = the motor's colors from hot to cool, flameLen px long and flameW px wide on each side.
		hotRound: {
			style: "missile",
			glow: "#ff6a10", // COMET: a slim white-hot dart
			flame: ["#ffffff", "#fff6a0", "#ffb43a", "#ff6a10", "#a02808"],
			flameLen: 11,
			flameW: 1
		},
		overRail: {
			style: "missile",
			glow: "#2a7cff",
			fps: 24, // WRAITH: two long rails with the charge running between them
			flame: ["#ffffff", "#bff6ff", "#62eaff", "#2a7cff"],
			flameLen: 5,
			flameW: 0
		},
		shell: {
			style: "missile",
			glow: "#ff4a10", // GUNSHIP: a fat steel missile, red nose and fins
			flame: ["#ffffff", "#fff2b0", "#ffb43a", "#ff6a10"],
			flameLen: 7,
			flameW: 1
		},
		drill: {
			style: "missile",
			glow: "#c87a10",
			fps: 20, // STARFORGE: a turning drill bit on a steel motor
			flame: ["#ffffff", "#fff2b0", "#ffcf5a", "#c87a10"],
			flameLen: 5,
			flameW: 1
		},
		hunterBolt: {
			style: "missile",
			glow: "#c040e0",
			fps: 6, // HUNTER BOLT (on no gun right now): a forked Harrow seeker with one eye, that blinks
			flame: ["#ffffff", "#ff9af0", "#c040e0", "#7020a8"],
			flameLen: 6,
			flameW: 0
		},
		collapse: { style: "hole", rim: "#ffe6ff", disc: "#d58cff", hot: "#ffd9a0", glow: "#7a34e0" }, // HARBINGER: a small black hole in its glowing disc
		pulseOrb: { style: "ring", core: "#ffffff", ring: "#ff4fd8", glow: "#ff9af0" },
		ore: { style: "ore", head: "#fff2b0", mid: "#ffcf5a", trail: "#c87a10" },
	},

	// fixed projectiles used by boons and abilities
	orbiterShot: { look: "drone", lifePad: 0.1 }, // life = range / speed + lifePad
	shatterShot: { speed: 160, life: 0.3, look: "spark", midOnly: true },

	// ===================================================================
	// 5. ABILITIES: the ability button, and the wingmen (first in the list)
	// type picks the behavior; every other number is that behavior's
	// tuning, so a new ability can reuse a type with different numbers:
	//   pulse   pulls things in, then a ring grows from the ship (pullRadius, pullSecs, pullSpeed,
	//           holdGap, radius, secs, push, bossDamage, blastSound). The ship can't be hit
	//           from the start of the pull until the blast ends (+ safeAfter seconds).
	//   seekers a shard screen round the ship, then homing shards (count, guardSecs, speed, life, homing...)
	//   beam    a channelled piercing beam that follows its target (aimRadius, range, secs, tick, turn...)
	//   arc     a field that zaps shots and chains lightning (secs, radius, gap, links, bossDamage...)
	//   ram     COMET DRIVE: fly unhittable at speed, smashing what you touch (speed, secs, radius, dmg...)
	//   warp    jump next to an enemy and release a mini nova on landing
	//   wing    WINGMAN: allied fighters fly in and hunt for secs (count, recharge, speed, avoid, gap, range...)
	//   decoy   HOLO DECOY: a hologram the aliens aim at instead of you; it pops as a mini nova (secs, hp, radius...)
	//   stasis  STASIS FIELD: everything inside a bubble freezes in place for secs (radius, grow...)
	//   overdrive OVERDRIVE: signature bolts from both wings at once, no hits needed, and faster fire for secs (gapMul, boltRate...)
	// A run flies with ONE ability, picked in the LAUNCH BAY: the ship's starter, or one of its others
	// (ships[].starter and abilities in section 3) once your Pilot Rank reaches its `rank` (left out: always open). Each
	// firing takes a use; uses are bought (loadout below) or made from ability cores, and never recharge. The other
	// button calls the ship's ally (ships[].wingman, a type wing entry): it takes no uses and is ready again recharge seconds after it has gone.
	// price: iridium for one use. cores: ability cores for one use (each mini boss fight and big elite drops one).
	// surge: which of its numbers the surge stat multiplies.
	// icon: menu icon (ICONS); its touchpad art is ABILITY_ART[id] in sprites.js.
	// sound: a name from sounds.js. Its desc and help are in abilityText (section 12).
	// ===================================================================
	// wingmanRules: bossWaves: can wingmen and gunships fly in boss waves? false = the button is locked until the
	// boss's wave is over, the recharge timer waits, and an ally still out when the wave starts flies off.
	// An ally still out when a wave is won comes along to the next one with the time it has left.
	// One sent home early (a boss wave or a depot) recharges only for the share of its time it used.
	// draft: flying within radius px of an ally on the field, your engine burns only burn x the fuel, and for secs s
	// after you leave it. The ring round the ally shows the radius; col colors it, your flame and the fuel meter.
	wingmanRules: { bossWaves: false, draft: { radius: 60, secs: 2, burn: 0.65, col: "#5dff8a" } },
	// LOADOUT: the LAUNCH BAY before a run (game/prep.js), and what the depots share with it
	//   starter     the ability of every ship without a starter of its own
	//   freeUses    ability uses every run starts with
	//   useGap      s after firing before it can fire again
	//   withdraw    the most vault iridium one launch can take along. The depot with the bank fills you up to this much
	//   perLaunch   extra ships + ability uses you can buy before a launch (counter items and the job there don't count)
	//   perShop     items you can buy at a depot (not the parts broker or the counter item)
	//   perExit     the same at the depot before a mission (the one with the bank)
	//   lifePrices  the run's first, second and third extra ship
	//   usePrice    a use of an ability without a price of its own (custom ones)
	//   useCores    the same for its ability cores
	loadout: { starter: "decoy", freeUses: 1, useGap: 20, withdraw: 20, perLaunch: 2, perShop: 8, perExit: 2, lifePrices: [3, 4, 5], usePrice: 5, useCores: 2 },
	// TEST FLIGHT (game/testflight.js): secs long, among the aliens and meteors of wave `wave`. aliens: at least this
	// many are always still to come. A fast meteor comes after firstComet s, then every cometGap s. It starts with a
	// full signature meter and every ability use.
	testFlight: { secs: 60, wave: 6, aliens: 8, firstComet: 6, cometGap: 13 },
	abilities: [
		// wing: count fighters (default 1) fly in from the screen edge nearest you (spread px apart)
		// and hunt for secs, then fly out across the nearest edge. Each picks its own alien and makes
		// attack runs at it; with none on screen it loops round a spot escort px ahead of you.
		//   recharge   s from when it leaves or is shot down until you can call it again
		//   sprite / ship  the frame it is drawn as: a sprite, or a hull id (drawn in fleet colors)
		//   flight     speed px/s top, plus your own top speed x follow; accel px/s/s; turn rad/s; grip (drift;
		//              lower slides more); attack runs break off breakAt px from the target for breakSecs
		//   entrance   flies in at enterMul x speed and enterTurn x turn, then opens up to full over enterEase s
		//              once on the screen; leaves at leaveMul x speed
		//   avoid      keeps clear of meteors, aliens, comets, the boss and sector events (look s ahead, margin
		//              px, push). Sector events can't hurt them.
		//   guns       one shot every gap s along the nose (within cone rad) at the nearest alien within range px
		//              (a meteor about to hit them first, else any meteor in range when no alien is near),
		//              weapon power x dmg a shot; look; pierce: hits a normal shot goes through
		//   sig        every Nth shot is the signature bolt of ship: +dmg, pierce hits, speedMul,
		//              lifeMul, splash (px of blast round what it hits)
		//              guns: muzzles px left (-) and right of the nose, fired in turn (left out: from the nose);
		//              gunSound: a name from sounds.js (left out: the small drone shot), gunVol: x its loudness
		//              splash, burst, fx: its normal rounds burst on impact, as on a gun (see weapons)
		//   engines    exhausts px left (-) and right of the middle (left out: one)
		//   hp         hull hits; shield = hits its shield takes first (a ring round it); shieldRegen = s without
		//              a hit before one shield hit comes back (0 / left out: it never does)
		// The WINGMAN and the GUNSHIP have ranks that improve these, and signature bolts to buy: data/allies.js.
		{
			id: "wing",
			type: "wing",
			name: "WINGMAN",
			label: "WING",
			icon: "wing",
			sound: "wingCall",
			stat: "wingman",
			count: 1,
			secs: 30,
			recharge: 45,
			sprite: "ship_wingman",
			spread: 30,
			enterMul: 0.45,
			enterTurn: 0.4,
			enterEase: 1.5,
			leaveMul: 1.5,
			speed: 130,
			follow: 0.8,
			accel: 260,
			turn: 4.2,
			grip: 5,
			breakAt: 40,
			breakSecs: 0.7,
			cone: 0.22,
			escort: 45,
			avoid: { look: 0.7, margin: 8, speedMargin: 0.04, push: 900, hole: 2.6, beam: 12 },
			gap: 0.34,
			range: 135,
			shotSpeed: 270,
			dmg: 1,
			lead: 0.8,
			look: "wingLaser",
			hp: 1,
			shield: 1,
			r: 3.4
		},
		// the wingman flown by NOVA PRIME: slower, tougher, long-range plasma rounds
		{
			id: "wingPrime",
			type: "wing",
			name: "PRIME WINGMAN",
			label: "WING",
			icon: "wing",
			sound: "wingCall",
			stat: "prime wingman",
			count: 1,
			secs: 30,
			recharge: 45,
			ship: "hull_arrow",
			spread: 34,
			enterMul: 0.45,
			enterTurn: 0.4,
			enterEase: 1.5,
			leaveMul: 1.5,
			speed: 120,
			follow: 0.8,
			accel: 220,
			turn: 3.6,
			grip: 4.5,
			breakAt: 46,
			breakSecs: 0.8,
			cone: 0.2,
			escort: 50,
			avoid: { look: 0.75, margin: 9, speedMargin: 0.04, push: 900, hole: 2.6, beam: 12 },
			gap: 0.5,
			range: 170,
			shotSpeed: 330,
			dmg: 1,
			splash: 12,
			lead: 0.8,
			look: "novaPlasma",
			fx: "novaPlasma",
			burst: "#b060ff",
			gunSound: "novaPlasma",
			gunVol: 0.5,
			hp: 1,
			shield: 2,
			r: 5,
			sig: { every: 6, dmg: 1, pierce: 2, speedMul: 1.1, lifeMul: 1.3, splash: 32 }
		},
		// the wingman flown by PULSE: small, quick and fragile, short-range twin lasers
		{
			id: "wingPulse",
			type: "wing",
			name: "PULSE WINGMEN",
			label: "WING",
			icon: "wing",
			sound: "wingCall",
			stat: "pulse wingman",
			count: 2,
			secs: 12,
			recharge: 38,
			ship: "hull_wisp",
			spread: 26,
			enterMul: 0.45,
			enterTurn: 0.4,
			enterEase: 1.5,
			leaveMul: 1.6,
			speed: 160,
			follow: 0.8,
			accel: 320,
			turn: 5.2,
			grip: 6,
			breakAt: 30,
			breakSecs: 0.55,
			cone: 0.25,
			escort: 40,
			avoid: { look: 0.65, margin: 7, speedMargin: 0.05, push: 1000, hole: 2.6, beam: 12 },
			gap: 0.28,
			range: 100,
			shotSpeed: 290,
			dmg: 1,
			lead: 0.8,
			look: "laser",
			hp: 1,
			shield: 1,
			shieldRegen: 3,
			r: 3,
			sig: { every: 8, dmg: 1, pierce: 2, speedMul: 1.2, lifeMul: 1.6, splash: 32 }
		},
		// GUNSHIP: an Aegis one size up. Slow and heavy, takes a beating, twin cannons and splash shells
		{
			id: "gunship",
			type: "wing",
			name: "GUNSHIP",
			label: "GUNS",
			icon: "wing",
			sound: "gunshipCall",
			stat: "gunship",
			count: 1,
			secs: 30,
			recharge: 60,
			sprite: "ship_gunship",
			spread: 40,
			enterMul: 0.6,
			enterTurn: 0.6,
			enterEase: 2,
			leaveMul: 1.2,
			speed: 90,
			follow: 0.35,
			accel: 120,
			turn: 2.2,
			grip: 3.2,
			breakAt: 65,
			breakSecs: 1.1,
			cone: 0.9, // its cannons swivel, so it aims wider than its nose
			escort: 55,
			avoid: { look: 1, margin: 9, speedMargin: 0.04, push: 700, hole: 2.6, beam: 14 },
			gap: 0.55,
			range: 210,
			shotSpeed: 290,
			dmg: 2,
			lead: 1,
			look: "slug",
			guns: [-4.2, 4.2],
			gunSound: "gunshipCannon",
			engines: [-2.3, 0, 2.3],
			hp: 4,
			shield: 2,
			r: 7
		},

		{
			id: "nova",
			price: 5,
			cores: 2,
			surge: ["pullRadius", "radius"],
			echo: { after: 0.55, radius: 225, bossDamage: 3 }, // the second ring: s after the first; the rest as the first
			type: "pulse",
			name: "NOVA PULSE",
			label: "NOVA",
			icon: "nova",
			sound: "novaPull",
			stat: "nova ring",
			// pull: everything within pullRadius (except the Harrow) is dragged in for pullSecs at up to
			// pullSpeed px/s and held just outside the orbiter ring (+ holdGap px), so nothing touches you.
			pullRadius: 165,
			pullSecs: 0.6,
			pullSpeed: 260,
			holdGap: 4,
			gemReach: 300, // iridium within gemReach px flies all the way in
			// blast: a ring to radius px in secs; broken meteors' pieces fly outward with push px/s extra
			radius: 285,
			secs: 1.3,
			push: 60,
			bossDamage: 6,
			blastSound: "novaPulse",
			safeAfter: 0.5
		}, // no hits during the pull and blast, then this long
		// Target: the enemy (raider, Flitter, else the boss) with the clearest landing spot, preferring
		// spots whose blast catches more enemies; landGap px from its edge. No enemy on screen: the
		// safest spot. The mini nova is a blast only (no pull): radius/secs/push/bossDamage.
		{
			id: "warp",
			price: 8,
			cores: 3,
			surge: ["radius"],
			type: "warp",
			name: "PHASE WARP",
			label: "WARP",
			icon: "warp",
			stat: "warp",
			landGap: 16,
			radius: 128,
			secs: 0.45,
			push: 60,
			bossDamage: 4,
			blastSound: "novaPulse"
		},
		// Storm, Lance and Arc also guard against raider shots and go for the boss mechanics first

		// storm: count shards circle the ship as a screen for guardSecs (guardGap px outside the orbiter
		// ring, guardSpin rad/s), burning up any raider shot within blockR px (that shard launches at
		// once). Then they launch stagger s apart and hunt raiders (relays/pylons first), Flitters,
		// the boss (bossHits per storm), then meteors. Raiders take weapon power per shard.
		{
			id: "storm",
			price: 4,
			cores: 2,
			rank: 4,
			surge: ["count", "guardSecs"],
			type: "seekers",
			name: "SHARD STORM",
			label: "STORM",
			icon: "split",
			sound: "shardStorm",
			stat: "shard storm",
			count: 36,
			guardSecs: 10,
			guardGap: 14,
			guardSpin: 4,
			blockR: 5,
			speed: 230,
			life: 3.2,
			stagger: 0.12,
			homing: 7,
			bossDamage: 2,
			bossHits: 8
		}, // at most this many shards of one storm hurt a boss

		// lance: a channelled beam for secs; it swings after its target at turn rad/s and strikes its
		// whole line every tick s. aimRadius: how far it looks for a target; range: the beam's length.
		// Targets: the Maw's meal (shoved into the mouth), relays/pylons, nearest enemy, else a meteor.
		// A boss takes weapon power + bossBonus on at most bossHits ticks. Raider shots on the beam burn up.
		{
			id: "lance",
			price: 8,
			cores: 3,
			rank: 20,
			surge: ["secs", "range"],
			type: "beam",
			name: "PHOTON LANCE",
			label: "LANCE",
			icon: "beam",
			sound: "photonLance",
			stat: "photon lance",
			aimRadius: 260,
			range: 320,
			secs: 3.5,
			tick: 0.14,
			turn: 4,
			width: 4,
			bossBonus: 1,
			bossHits: 8
		},

		// arc: an ARC FIELD for secs: raider shots that come within radius px are zapped, and every gap s
		// lightning leaps from the ship to a target within aimRadius, then on within jumpRadius, up to
		// `links` (relays and pylons first, enemies before meteors). Raiders take weapon power, meteors
		// break one size, a boss takes bossDamage (at most bossHits per field). shield: raises the ship's shield.
		{
			id: "arc",
			price: 8,
			cores: 3,
			rank: 20,
			surge: ["secs", "radius", "aimRadius"],
			type: "arc",
			name: "ARC DISCHARGE",
			label: "ARC",
			icon: "arc",
			sound: "arcDischarge",
			stat: "arc discharge",
			secs: 18,
			radius: 135,
			gap: 0.4,
			aimRadius: 225,
			jumpRadius: 143,
			links: 7,
			life: 0.25,
			bossDamage: 1,
			bossHits: 8,
			shield: true
		},

		// drive: for secs the ship can't be hit and flies
		// nose-first at speed px/s (the stick turns it), smashing what it touches within radius px:
		// raiders take dmg x weapon power, meteors break and are thrown off its line (push px/s),
		// shots, Flitters, comets and mines go, a boss takes bossDamage once. The Maw's meal is
		// rammed into its mouth. safeAfter: cover when it ends.
		{
			id: "drive",
			price: 6,
			cores: 2,
			surge: ["secs"],
			burst: { radius: 120, secs: 0.45, push: 70, col: "#ffb43a" }, // the blast it ends in
			type: "ram",
			name: "COMET DRIVE",
			label: "DRIVE",
			icon: "comet",
			sound: "cometDrive",
			stat: "comet drive",
			speed: 220,
			secs: 8,
			radius: 16.5,
			dmg: 6,
			push: 90,
			bossDamage: 8,
			safeAfter: 1,
			// the stick turns it at
			// turnMul x the normal rate, it burns no fuel, and its last exitSecs ease down to top speed
			turnMul: 0.4,
			exitSecs: 0.35
		},

		// HOLO DECOY: a hologram of your ship stays behind (drifting on your speed x carry, slowing by drag /s)
		// for secs. Aliens, alphas and boss guns aim at it and chase it instead of you. It soaks up hp alien
		// shots, then pops (or when secs run out) as a mini nova: radius/blastSecs/push/bossDamage.
		{
			id: "decoy",
			price: 3,
			cores: 1,
			surge: ["secs", "radius"],
			type: "decoy",
			name: "HOLO DECOY",
			label: "DECOY",
			icon: "eye",
			sound: "holoDecoy",
			stat: "holo decoy",
			secs: 22,
			carry: 0.5,
			drag: 1.5,
			hp: 24,
			radius: 135,
			blastSecs: 0.45,
			push: 80,
			bossDamage: 4,
			blastSound: "novaPulse"
		},
		// STASIS FIELD: a bubble where you cast it, growing to radius px over grow s. For secs everything
		// inside (meteors, aliens, larvae, alien shots) is frozen in place; whatever drifts in freezes too.
		// The bubble's radius is never more than fit x the field's height, so on a small screen there is room outside it.
		// The boss, its relays and pylons, alphas and comets are not caught. When it ends things move on as before.
		{
			id: "stasis",
			price: 8,
			cores: 3,
			rank: 13,
			surge: ["secs", "radius"],
			shatter: { secs: 0.6, push: 60, bossDamage: 2 }, // when time runs out: a blast the size of the bubble
			type: "stasis",
			name: "STASIS FIELD",
			label: "STASIS",
			icon: "clock",
			sound: "stasisField",
			stat: "stasis field",
			secs: 24,
			radius: 225,
			fit: 0.47,
			grow: 1.5
		},
		// OVERDRIVE: for secs the gun fires gapMul x as far apart and its signature bolts need no hits, re-arming
		// at boltRate x their usual speed and leaving both wings at once (bothWings); up to extraShots more of your shots may be in flight.
		{
			id: "overdrive",
			price: 5,
			cores: 2,
			rank: 8,
			surge: ["secs"],
			type: "overdrive",
			name: "OVERDRIVE",
			label: "OVER",
			icon: "fire",
			sound: "overdrive",
			stat: "overdrive",
			secs: 20,
			gapMul: 0.8,
			boltRate: 1.25,
			bothWings: true,
			extraShots: 6
		},
	],

	// weapon power (abilityPower, Resonance Array) above 1 adds this much at most to the
	// bossDamage of Nova Pulse, Shard Storm (per shard), Arc and Warp's mini nova
	// (Lance, shards, Arc and Comet Drive already deal weapon power to raiders).
	// share: abilities together take at most this much of a boss's or mini boss's full hull in one fight.
	abilityBoss: { powerCap: 2, share: 0.4 },

	// nova abilities (Nova Pulse, Warp's landing nova, a portal burst) pull iridium all the way to your ship,
	// past the hold ring. A piece a nova grabs homes in at up to speed px/s, gaining accel px/s each second.
	// Nova Pulse's pull grabs what is within its ability's gemReach px; any blast grabs what its ring crosses.
	// clearWait: once a wave is won, iridium and ship parts anywhere fly to your ship the same way, this many s after they appear.
	// clearSecs: it is aboard this many s after they appear, from anywhere. Keep it under player.waveClearSecs: nothing waits for it.
	gemHome: { speed: 260, accel: 900, clearWait: 0.6, clearSecs: 1.6 },

	// ===================================================================
	// 6. SHIP UPGRADES: permanent, owned per ship
	// Each ship has one. It is bought on the ship's page in the Hangar, once its mastery is high enough.
	//   ships   ids of the ships that can have it (shipIds, section 12)
	//   hulls   or whole hull classes: "light", "standard", "heavy"
	//           (with both, either one is enough)
	//   mastery the ship's mastery level that opens it
	//   price   vault iridium
	//   mods    what it does to the ship's stats, like boons
	// LAST LIGHT starts ready. KINETIC PLATING is always on; at hyper speed (player.hyperRam, section 8) off a black
	// hole's slingshot it breaks regular aliens too. Elites, mini bosses and bosses still hurt.
	// ===================================================================
	shipUpgrades: [{
			id: "reserve",
			name: "RESERVE FRAME",
			desc: "+1 SPARE SHIP",
			icon: "heart",
			ships: ["hull_glider"], // Wraith
			mastery: 10,
			price: 30,
			mods: { extraLives: { add: 1 } }
		},
		{
			id: "lastlight",
			name: "LAST LIGHT",
			desc: "NEGATE ONE HIT EVERY 120 SECONDS",
			icon: "heart",
			ships: ["hull_sparrow", "hull_arrow", "hull_wisp", "hull_harbinger"], // Sparrow, Nova Prime, Pulse, Harbinger
			mastery: 10,
			price: 20,
			mods: { lastLight: { add: 120 } }
		},
		{
			id: "plating",
			name: "KINETIC PLATING",
			desc: "MEDIUM METEORS BREAK ON YOU",
			icon: "shield",
			ships: ["hull_dart"], // Comet
			hulls: ["heavy"], // Aegis, Starforge, Condor
			mastery: 10,
			price: 15,
			mods: { plating: { add: 1 } }
		},
	],

	// GROWTH: a ship's growth (ships[].growth) multiplies what its mastery
	// perks give, but only on these stats (flight and main gun). Shields, spare
	// ships, orbiters, abilities and salvage are never scaled.
	// cap: the most those scaled bonuses can add up to per stat (pct).
	// rating: the stats the Hangar's FLIGHT+GUN rating averages (vs a plain base ship
	// with a Blaster = 100; dir -1 = lower is better).
	growth: {
		stats: ["thrust", "topSpeed", "fuel", "fuelRegen", "turnRate", "fireGap", "shotLife"],
		cap: { thrust: 0.14, topSpeed: 0.14, fuel: 0.10, fuelRegen: 0.10, turnRate: 0.10, fireGap: -0.14, shotLife: 0.07 },
		rating: [
			["thrust", 1],
			["topSpeed", 1],
			["fuel", 1],
			["fuelRegen", 1],
			["turnRate", 1],
			["drag", -1],
			["gap", -1],
			["range", 1]
		],
	},

	// ===================================================================
	// 7. DEVICE SCALING
	// pixelScale is the one number to change for size on screen.
	// The size of ONE game pixel, in screen points (css px). Lower = smaller
	// sprites and a bigger field; higher = bigger sprites and a smaller
	// field. Best values on iPad are multiples of 0.5 (1, 1.5, 2): a 2x iPad
	// display has 2 device pixels per point, so these keep edges sharp.
	// ===================================================================
	pixelScale: 1.8,

	// Duo inner display: use this scale when the window's short side
	// falls within duoScreen (screen points). Rechecked on resize.
	// For crisp pixels on 3x displays, use multiples of 1/3.
	pixelScaleDuo: 5 / 3,
	duoScreen: { shortMin: 560, shortMax: 760 }, // window short side, points

	// Phones and the Duo outer display: use this scale when the window's
	// short side is at most smallScreen.shortMax. Menus shrink if needed.
	pixelScaleSmall: 4 / 3,
	// padScale scales touch controls, gauges, and stick throw.
	smallScreen: { shortMax: 520, padScale: 2 / 3 }, // window short side, points

	// The top edge on an iPad (window short side from shortMin), in points.
	// Scriptable: the field runs up beside its X and share buttons (barHeight
	// = that button row) and the score line moves in by buttonWidth to clear
	// them. The row takes every touch on it, so the menu and speaker buttons
	// sit right under it. barHeight 0 keeps the field below the row.
	// Home Screen app drawn under the status bar: blur = extra space for the
	// blur iPadOS puts below the bar.
	topEdge: { shortMin: 700, barHeight: 54, buttonWidth: 62, blur: 24 },

	// Visual effects. 0 turns one off, 1 = normal, higher = stronger.
	graphics: {
		finePixels: 3, // dots per game pixel each way: 3 = the fine art in data/sprites-fine.js, 1 = the plain sprites (SETTINGS, ART STYLE: CLASSIC picks those on one device; ?fine=0 or ?fine=1 in the page's address overrides it)
		blasts: 1, // chunks and sparks thrown by explosions
		shake: 1, // screen shake on big kills (off when the device's Reduce Motion is on)
		glow: 1, // halos on shots, engines, iridium and alien cores
		nebula: 1, // colored clouds behind each sector (colors: palettes[].nebula in palette.js)
		particlesMax: 600, // sparks and debris on screen at once
		// star layers, far to near. n: stars per 240 x 248 px. drift: share of the ship's speed they slide by.
		// dim: how far their color fades to black (0-1). white: share of them that are white
		stars: [
			{ n: 40, drift: 0.06, dim: 0.5, white: 0 },
			{ n: 24, drift: 0.16, dim: 0.1, white: 0.2 },
		],
		nebulaDrift: 0.03, // share of the ship's speed the nebula slides by
		nebulaSlide: 0.35, // share of a screen the nebula glides by during a sector change, while its colors blend
		idleDrift: 20, // px/s: the sky keeps moving this much when the ship stands still
	},

	// ===================================================================
	// 8. FLIGHT AND PLAYER
	// ===================================================================
	controls: {
		stickTurnRatio: 6 / 4.3, // the stick turns the ship this many times its turnRate stat
		stickDead: 12.8, // how far the stick moves before the ship turns (thrust starts at stickThrust, full at stickFull)
		stickThrust: 22,
		stickFull: 34,
		stickMax: 38,
		sensitivity: 0.77,
		flick: { dist: 30, secs: 0.25 }, // a flick down on FIRE launches a signature bolt: the thumb slides down dist px within secs. Fast taps setting it off? Raise dist
		thrustAngle: 1.2, // rad: the stick only thrusts once the nose is within this of where it points
		minThrust: 0.35, // the least throttle a stick push past stickThrust gives (0-1)
	},

	// SHIP PHYSICS. on: false = the simple model (thrust stat as px/s², hard cap at topSpeed, flat drag). on: true:
	//   * MASS: acceleration = force / mass. The thrust stat is the engine force (px/s² on a mass-1 ship),
	//     so thrust boons and mastery raise the launch punch; mass is per hull class below (or ships[].mass).
	//     Thrust is instant: full force the frame you push, zero the frame you let go, momentum kept.
	//   * POWER (P = F·v): no speed wall. Push along your drift and the engine gives at most power / speed,
	//     so thrust fades as you speed up. Power is worked out from the topSpeed stat (just enough to hold
	//     top speed against drag), so speed boons and mastery still set where you top out.
	//     Braking and sideways thrust are never power-limited (flip-and-burn stays full strength).
	//   * DRAG = dragLin·v + dragQuad·v² (px/s² at base drag stat; the drag stat scales both, the glide
	//     boon still lowers it, coastBrake still adds to it when coasting). Mostly quadratic, so low-speed
	//     moves stay snappy and only top-end speed bleeds off. Drag doesn't depend on mass, so heavy
	//     ships glide further and light ships stop sooner. ships[].glideDrag replaces the drag stat up to top
	//     speed (not for engine power); the engine then stops adding speed at topSpeed.
	//   * c: a speed of light in px/s. Relativistic momentum (p = γmv), so it is barely felt at normal
	//     speeds (γ 1.03 at 125 px/s) and only bites on black hole slingshots and wormhole boosts.
	physics: {
		on: true,
		c: 500,
		dragLin: 0.15,
		dragQuad: 0.007,
		mass: { light: 0.9, standard: 1.1, heavy: 1.3 }, // by hull class (shipIds); ships[].mass overrides
	},

	player: {
		startLives: 3,
		maxLives: 7,
		extraLifeEvery: 0, // extraLifeEvery: score per extra ship, 0 = none
		invulnSecs: 2.2,
		warpSecs: 0.45, // warpSecs: how long a WARP jump takes
		warpInvulnSecs: 1, // can't be hit for this long after a WARP jump lands
		// seconds you can't be hit after something saves you from a hit
		shieldInvulnSecs: 1, // a shield took it, for the ship or one of its orbiters
		lastLightInvulnSecs: 1.5, // LAST LIGHT cancelled it
		hyperRam: 1.15, // KINETIC PLATING breaks aliens above this x top speed, reached off a black hole's slingshot
		deathSecs: 1.6, // after your ship blows up, before the next one (or game over)
		gameOverSecs: 1.5, // the game over screen ignores taps this long
		waveClearSecs: 2, // the pause after a wave is won
		// the next ship waits (up to maxWait s) for its spot (the middle, or below the pulsar) to be clear: no meteor edge
		// within rockClear px, no raider within raiderClear px. fireDelay: s before it can shoot.
		respawn: { rockClear: 36, raiderClear: 40, mineClear: 24, maxWait: 3, fireDelay: 0.2 },
	},

	// hit sizes (px) beyond the usual ones: how close a shot or your ship must get.
	// Your ship's own size is its sprite (shipR); these are added to it.
	hits: {
		cometShot: 6, // a shot this close to a comet destroys it
		cometShip: 4, // added to your ship's radius (minus 1) for a comet hit
		flitterShot: 3.5, // a shot this close to a Flitter downs it
		flitterShip: 1, // added to your ship's radius for a Flitter hit
		wellClear: 26, // a signature bolt's pull never draws anything nearer to your ship than this
		bossShip: -2, // added to your ship's radius against a boss hull (negative = forgiving)
	},

	// flying fast pays more: [fraction of your top speed, points multiplier], fastest first
	speedBonus: [
		[0.8, 2],
		[0.6, 1.5]
	],

	// ===================================================================
	// 9. EXPEDITION: sectors, missions and the pulsar
	// ===================================================================
	// a run is an expedition of this many sectors: beating the boss of the last one is a win, and the depot after it
	// offers GO HOME or a MISSION. Keep it a multiple of the boss cycle, so it ends on the Harrow.
	// dive: how many more sectors a mission lasts. Beating the boss of its last one completes the game: the run ends there
	//   and everything is banked. The missions and the ship parts they pay: data/salvage.js.
	// haul: iridium picked up on a mission counts this many times when it is banked at the end of it
	// homeSecs: s the win text stays up after the boss of sector 15 or the last one, before the depot or the victory screen
	// depths: the extra rules of the first expedition, then of the mission (a row past those is only reached from the developer menu).
	//   atOnce     more aliens on screen at once than LEVELS.raiders.atOnce allows (below 0: fewer)
	//   raiders, rocks, xl   x aliens in a wave, x big meteors, + XL meteors, like an area's (left out: no change)
	//   encounter  chance of a random encounter (wormholes) on a wave with a star that leaves room for one (AREAS.star.roomy)
	//   calmEncounter  the same on a calm wave, one with no star and no boss (0: none, 1: always)
	//   escort     elite aliens that fly in with each mini boss
	//   pair       true: both mini bosses lead the wave, the second one pairSecs after the first
	expedition: {
		sectors: 15,
		dive: 15,
		haul: 2,
		homeSecs: 3.5,
		pairSecs: 4,
		depths: [
			{ atOnce: 0, encounter: 0, calmEncounter: 0, escort: 0, pair: false },
			{ atOnce: 1, raiders: 1.3, rocks: 0.7, xl: -2, encounter: 0.25, calmEncounter: 1, escort: 1, pair: false },
			{ atOnce: 2, encounter: 0.3, calmEncounter: 1, escort: 0, pair: true },
		],
	},

	// THE NEUTRON STAR: on Nova Prime's missions, and on dives without a mission, a very small one drifts through the field and bends light and shots
	// round it, by the rows in `blocks` (AREAS.star.blocks). On other dives (waves 22 to 24) it is what each stage's `dive` makes of it. Without that a
	// stage is its corner version: fans of shards, then two beams, then giant flares. No wave uses those right now.
	//   blocks     the same rows for a mission's blocks, easiest first
	// The beams rest, spin up on the hive's heartbeat (the warning), burn, then rest again.
	//   spot       where it sits on dives, as a share of the field's width and height
	//   inset      px in from both edges when it sits in a corner
	//   first      s before the first spin-up (touching the star is harmless until then)
	//   warn       the shortest warning in s; it fires on the warnBeats-th heartbeat after the spin-up starts
	//   waitMax    s it waits for a heartbeat before it goes on without one
	//   light      px/s the light runs out from the star when the beams fire
	//   fling      px/s it throws your ship clear after a touch
	//   stages     one row per wave of its act:
	//     spin     how fast the star itself turns, in radians per second (6.28 = one full turn a second); the direction is random
	//     body     px of its disc when it is drawn as a round, whirling neutron star (left out: a bright point, AREAS.events.pulsar.coreR to touch)
	//     corner   it sits in a top corner: 1 = the one the first dying star was in, -1 = the other one (0 or left out: at spot)
	//     hue      its colors, one of STARFX.HUES (left out: neutron)
	//     attack   what it fires into the field (game/corner.js): the first after first s, then every every[0..1] s, marked warn s ahead. n shots, gap s apart:
	//              fan: rows of `lanes` shards over the whole field, every other row in the gaps. speed px/s, r px, cause: its name in the run stats
	//              flares: wedges arc radians wide, each marked where your ship is, their front at speed px/s. One takes your shield, or shoves you
	//              push px/s and burns `fuel` of a full tank. Medium meteors burn up in it, bigger ones get rock px/s outward
	//     beams    how many beams, spread evenly (0: none)
	//     spread   radians between two beams instead. Every burn takes a new line, one beam on your ship
	//     beamW    px wide (left out: AREAS.events.pulsar.beamW)
	//     sweep    how fast the beams turn, in radians per second. 0: they hold still
	//     drift    it crosses the field and back: speed px/s, between the two shares of the field's width in span, turning
	//              round at turn px/s/s, and bobs [px, s a turn] up and down. Keep span off the edges: there must be room on both sides of the wall
	//     tilt     radians the wall of a drifting star leans from upright when the wave starts, one way or the other
	//     sway     [radians, s]: the beams rock this far to each side, once every so many s
	//     wave     waves that run out along the beams: amp radians to each side, len px long, rate waves a second
	//     twist    two strands wound round each beam: len px a turn, rate turns a second
	//     on       s the beams burn
	//     off      [min, max] s of rest between two burns
	//     pull     GRAVITY: reach = [share of the field's short side, least px, most px], and how hard it pulls at the star in px/s/s on your ship, meteors and iridium.
	//              swirl: its spin drags them sideways too, at this share of the pull
	//              turn: shots curve toward it by up to this many radians every 100 px, fast or slow (instead of shots)
	//              shots: px/s/s sideways on shots, yours and theirs, which bend round it without losing speed
	//     lens     it bends the stars and meteors behind it: ring = its Einstein ring, reach = where the bending ends, both x the pull's reach
	//     dust     the swirling dust round a star with no pull, looks only: how far it reaches, like pull.reach
	//     burst    MAGNETIC BURSTS: every every[0..1] s, on a heartbeat and marked warn s ahead, a ring runs out at speed px/s. It shoves
	//              meteors and your ship outward (rock, ship: px/s, less with distance: at the far corner the share `far`)
	//     dive     what is different about the stage on dives (waves 22 to 24, game/magnetar.js):
	//     field    CURVED SHOTS: within pull.reach every shot, yours and theirs, is bent sideways at shots px/s/s. The way it bends flips
	//              every `every` s, on a heartbeat; the loops flicker for the last warn s
	//     tether   LIGHTNING TETHERS: from first s on, one every every[0..1] s, at most `most` at once, grabs a medium meteor (or a big one)
	//              within reach px, not within clear px of your ship. It takes grab s, then swings the meteor round for swing s at speed px/s, between
	//              orbit[0] and orbit[1] px out (spinUp: how fast it gets going). It blazes for the last warn s, then throws it at throw px/s; after fly s
	//              it slows to after px/s. A meteor on a tether or just thrown kills aliens. Breaking it cuts the tether
	//     colors   [deep, main, light] of its beams and halo
	pulsar: {
		spot: [0.5, 0.5],
		first: 2.5,
		warn: 0.9,
		warnBeats: 3,
		waitMax: 1.2,
		light: 1400,
		fling: 120,
		inset: 14,
		stages: [
			{ spin: 5, body: 22, beams: 0, on: 0, off: [2, 3], corner: 1, pull: { reach: [0.6, 150, 330], ship: 55, rock: 30, gem: 25, swirl: 0, shots: 0 }, colors: ["#3a6ae0", "#9fc4ff", "#eaf2ff"],
				attack: { kind: "fan", first: 3.5, every: [5.5, 7], warn: 1.3, n: 3, gap: 0.6, lanes: 9, speed: 150, r: 4, cause: "starquake" },
				dive: { body: 9, corner: 0, attack: null, pull: { reach: [0.42, 110, 190], ship: 100, rock: 45, gem: 30, swirl: 0.5, shots: 0 }, field: { shots: 420, every: 6, warn: 1.2 } } },
			{ spin: 5, body: 22, dust: [0.42, 110, 190], corner: -1, beams: 2, spread: 0.55, beamW: 11, sweep: 0.08, sway: [0.05, 6], wave: { amp: 0.015, len: 240, rate: 0.25 }, twist: { len: 44, rate: 4 }, on: 4, off: [1.6, 2.2], colors: ["#2a9cff", "#7fe8ff", "#dffaff"],
				dive: { body: 9, corner: 0, spread: 0, drift: { speed: 24, span: [0.22, 0.78], turn: 14, bob: [36, 12] }, tilt: 0.55, sway: [0.08, 6], wave: { amp: 0.03, len: 240, rate: 0.25 }, on: 4.5 } },
			{
				spin: 6, body: 22, hue: "violet", beams: 0, corner: 1, dust: [0.42, 110, 190], colors: ["#a03aff", "#e09aff", "#f8e8ff"],
				attack: { kind: "flares", first: 3.5, every: [5.5, 7.5], warn: 1.2, n: 3, gap: 0.75, arc: 0.4, speed: 260, push: 70, fuel: 0.3, rock: 15 },
				dive: { body: 0, corner: 0, dust: null, attack: null, burst: { every: [5.5, 7], warn: 1.6, speed: 260, ship: 70, rock: 45, far: 0.6 }, tether: { first: 3, most: 2, every: [2.5, 4], reach: 260, clear: 60, grab: 0.9, swing: 4.5, warn: 0.7, orbit: [80, 170], speed: 170, spinUp: 2.5, throw: 190, fly: 1.6, after: 60 } },
			},
		],
		blocks: {
			drift: [
				{ spin: 6, body: 4, beams: 0, drift: { speed: 16, span: [0.2, 0.8], turn: 10, bob: [90, 23] }, colors: ["#2a9cff", "#7fe8ff", "#dffaff"],
					pull: { reach: [0.24, 80, 115], ship: 45, rock: 0, gem: 20, turn: 0.45 }, lens: { ring: 0.26, reach: 1.1 } },
				{ spin: 6, body: 4, beams: 0, drift: { speed: 18, span: [0.2, 0.8], turn: 10, bob: [90, 23] }, colors: ["#2a9cff", "#7fe8ff", "#dffaff"],
					pull: { reach: [0.28, 95, 135], ship: 55, rock: 0, gem: 20, turn: 0.5 }, lens: { ring: 0.27, reach: 1.1 } },
				{ spin: 6, body: 4, beams: 0, drift: { speed: 20, span: [0.2, 0.8], turn: 10, bob: [90, 23] }, colors: ["#2a9cff", "#7fe8ff", "#dffaff"],
					pull: { reach: [0.32, 105, 155], ship: 65, rock: 0, gem: 20, turn: 0.55 }, lens: { ring: 0.28, reach: 1.1 } },
			],
			flares: [
				{ spin: 6, body: 4, beams: 0, drift: { speed: 18, span: [0.2, 0.8], turn: 10, bob: [90, 23] }, colors: ["#2a9cff", "#7fe8ff", "#dffaff"],
					pull: { reach: [0.24, 80, 115], ship: 45, rock: 0, gem: 20, turn: 0.45 }, lens: { ring: 0.26, reach: 1.1 },
					attack: { kind: "flares", first: 4, every: [6, 8], warn: 1.3, n: 1, gap: 0.85, arc: 0.4, speed: 260, push: 70, fuel: 0.3, rock: 15 } },
				{ spin: 6, body: 4, beams: 0, drift: { speed: 18, span: [0.2, 0.8], turn: 10, bob: [90, 23] }, colors: ["#2a9cff", "#7fe8ff", "#dffaff"],
					pull: { reach: [0.24, 80, 115], ship: 45, rock: 0, gem: 20, turn: 0.45 }, lens: { ring: 0.26, reach: 1.1 },
					attack: { kind: "flares", first: 4, every: [6, 8], warn: 1.3, n: 2, gap: 0.85, arc: 0.4, speed: 260, push: 70, fuel: 0.3, rock: 15 } },
				{ spin: 6, body: 4, beams: 0, drift: { speed: 18, span: [0.2, 0.8], turn: 10, bob: [90, 23] }, colors: ["#2a9cff", "#7fe8ff", "#dffaff"],
					pull: { reach: [0.24, 80, 115], ship: 45, rock: 0, gem: 20, turn: 0.45 }, lens: { ring: 0.26, reach: 1.1 },
					attack: { kind: "flares", first: 4, every: [6, 8], warn: 1.3, n: 3, gap: 0.85, arc: 0.4, speed: 260, push: 70, fuel: 0.3, rock: 15 } },
			],
			storm: [
				{ spin: 6, body: 4, beams: 0, drift: { speed: 24, span: [0.2, 0.8], turn: 14, bob: [90, 23] }, colors: ["#2a9cff", "#7fe8ff", "#dffaff"],
					pull: { reach: [0.28, 95, 135], ship: 55, rock: 0, gem: 20, turn: 0.5 }, lens: { ring: 0.27, reach: 1.1 },
					attack: { kind: "flares", first: 4, every: [7, 9], warn: 1.3, n: 2, gap: 0.85, arc: 0.4, speed: 260, push: 70, fuel: 0.3, rock: 15 } },
				{ spin: 6, body: 4, beams: 0, drift: { speed: 30, span: [0.2, 0.8], turn: 18, bob: [90, 23] }, colors: ["#2a9cff", "#7fe8ff", "#dffaff"],
					pull: { reach: [0.32, 105, 155], ship: 65, rock: 0, gem: 20, turn: 0.55 }, lens: { ring: 0.28, reach: 1.1 },
					attack: { kind: "flares", first: 4, every: [6.5, 8.5], warn: 1.2, n: 2, gap: 0.85, arc: 0.4, speed: 260, push: 70, fuel: 0.3, rock: 15 } },
				{ spin: 6, body: 4, beams: 0, drift: { speed: 34, span: [0.2, 0.8], turn: 22, bob: [90, 23] }, colors: ["#2a9cff", "#7fe8ff", "#dffaff"],
					pull: { reach: [0.32, 105, 155], ship: 65, rock: 0, gem: 20, turn: 0.55 }, lens: { ring: 0.28, reach: 1.1 },
					attack: { kind: "flares", first: 4, every: [6.5, 8.5], warn: 1.2, n: 3, gap: 0.85, arc: 0.4, speed: 260, push: 70, fuel: 0.3, rock: 15 } },
			],
		},
	},

	// ===================================================================
	// 10. ECONOMY: currency, Pilot Rank and card rarity
	// ===================================================================
	economy: {
		// Iridium is the one currency (its name: CURRENCY at the top of this file). What you pick up sits in your PURSE and is lost at game over or if you
		// quit; BANK it at a Supply Depot to move it to the VAULT, which is safe and pays the Hangar.
		// Only the depot after sector 15 has a bank (it takes your ship parts by itself), and beating the last boss of a mission banks it all.
		currency: CURRENCY,
		rankName: "PILOT RANK",
		unit: "SECTOR",
		rankBase: 200,
		rankStep: 150, // Pilot Rank r needs rankBase + rankStep x r XP
		levelUpBoonCards: false, // true: run XP levels offer boon cards again (stack on the ship's boons)
		rerolls: 1,
		warp: [{ wave: 6, rank: 4, best: 10, bonus: 5000 }, { wave: 11, rank: 15, best: 15, bonus: 15000 }, { wave: 16, rank: 20, best: 20, bonus: 30000 }],
	},

	rarity: [{ name: "COMMON", col: "#9a9aa8", w: 60 }, { name: "RARE", col: "#3fa8d8", w: 30 }, { name: "EPIC", col: "#c86cff", w: 14 }],

	// ===================================================================
	// 11. ACHIEVEMENTS
	// score: unlocks at that score; the rest are earned
	// by the game code under the same id. achievementGoals tunes the counted ones.
	// ===================================================================
	achievements: [
		{ id: "bronze", name: "ROCK HOPPER", score: 10000, desc: "SCORE 10,000" },
		{ id: "silver", name: "ROCK BREAKER", score: 40000, desc: "SCORE 40,000" },
		{ id: "gold", name: "STAR SWEEPER", score: 100000, desc: "SCORE 100,000" },
		{ id: "needle", name: "NEEDLE POINT", desc: "DOWN A STINGER" },
		{ id: "gems", name: `${CURRENCY} HOARDER`, desc: `COLLECT 10 ${CURRENCY} IN ONE GAME` },
		{ id: "still", name: "SITTING DUCK", desc: "CLEAR A WAVE WITHOUT THRUSTING" },
		{ id: "warps", name: "WARP JUNKIE", desc: "WARP 10 TIMES IN ONE GAME" },
		{ id: "wave10", name: "DEEP SPACE", desc: "REACH WAVE 10" },
		{ id: "nova", name: "NOVA BURST", desc: "BREAK 10 PIECES WITH ONE NOVA PULSE" },
		{ id: "slide", name: "ROCK SLIDE", desc: "BREAK 6 PIECES WITHIN 1 SECOND" },
		{ id: "streak3", name: "CLEAN SWEEP", desc: "CLEAR 3 WAVES IN A ROW WITHOUT LOSING A SHIP" },
		{ id: "streak5", name: "SPOTLESS SKY", desc: "CLEAR 5 WAVES IN A ROW WITHOUT LOSING A SHIP" },
		{ id: "wave20", name: "FAR OUT", desc: "REACH WAVE 20" },
	],

	achievementGoals: { gems: 10, warps: 10, novaPieces: 10, slideSecs: 1, slideCount: 6 },

	// ===================================================================
	// 12. TEXT AND SHIP IDS
	// One string each, CAPS; the pixel font has A-Z 0-9 - . , ! ' : ? ( ) / + %.
	// ===================================================================
	// shipLines: one line for the Hangar and the LORE page (ids from shipIds)
	shipLines: {
		hull_sparrow: "STANDARD FLEET FIGHTER",
		hull_condor: "HEAVY FLEET FIGHTER",
		hull_dart: "HIGH-SPEED INTERCEPTOR",
		hull_glider: "LOW-DRAG EXPLORATION FRAME",
		hull_wisp: "PRECISION STRIKE FRAME",
		hull_bulwark: "ARMORED ASSAULT FRAME",
		hull_hauler: "SALVAGE AND RESOURCE FRAME",
		hull_harbinger: "CAPTURED-TECH PROTOTYPE",
		hull_arrow: "THE ORIGINAL NOVA-FRAME",
	},

	// abilityText: desc = one line, help = the How to Play text (ids from abilities, section 5)
	abilityText: {
		wing: {
			desc: "AN ESCORT FIGHTER FLIES IN AND HUNTS ALIENS",
			help: "A SPARROW FIGHTER FLIES IN FROM THE EDGE OF THE SCREEN NEAREST YOU AND HUNTS ALIENS ON ITS OWN, MAKING ATTACK RUNS LIKE A PILOT AND BLASTING METEORS IN ITS WAY, AND STEERS CLEAR OF METEORS, THE BOSS AND SPACE HAZARDS. WITH NO ALIENS LEFT IT PATROLS AROUND YOU. WHEN ITS TIME IS UP IT FLIES OFF THE SCREEN. IT HAS A SHIELD AND CAN TAKE TWO HITS. BUY IT A SIGNATURE BOLT IN THE SHIPYARD."
		},
		wingPrime: {
			desc: "A NOVA PRIME FLIES IN AND HUNTS ALIENS",
			help: "A NOVA PRIME FLAGSHIP FLIES IN FROM THE EDGE OF THE SCREEN NEAREST YOU AND HUNTS ALIENS ON ITS OWN. ITS PLASMA ROUNDS REACH FAR AND BURST ON IMPACT, AND EVERY SIXTH SHOT IS A NOVA BOLT. IT STEERS CLEAR OF METEORS AND SPACE HAZARDS, AND FLIES OFF WHEN ITS TIME IS UP. IT HAS TWO SHIELDS AND CAN TAKE THREE HITS."
		},
		wingPulse: {
			desc: "TWO PULSE STRIKERS DART IN AND HUNT ALIENS",
			help: "TWO PULSE STRIKE FRAMES DART IN FROM THE EDGE OF THE SCREEN NEAREST YOU AND HUNT ALIENS ON THEIR OWN. THEY ARE QUICK AND SMALL, WITH FAST SHORT-RANGE LASERS, AND EVERY EIGHTH SHOT IS A NOVA BOLT. THEY STAY A SHORT TIME, BUT RECHARGE SOONER. A SHIELD TAKES A HIT AND COMES BACK AFTER A FEW SECONDS; A HIT WITH THE SHIELD DOWN TAKES ONE OUT."
		},
		gunship: {
			desc: "A HEAVY GUNSHIP LUMBERS IN AND POUNDS ALIENS",
			help: "A HEAVY GUNSHIP, AN AEGIS BUILT ONE SIZE UP, FLIES IN FROM THE EDGE OF THE SCREEN NEAREST YOU AND HUNTS ALIENS ON ITS OWN. IT IS SLOW TO TURN AND SLOW TO MOVE, BUT ITS TWIN CANNONS HIT TWICE AS HARD AS A WINGMAN'S GUNS AND EVERY FOURTH SHOT IS A SIGNATURE BOLT: A FLAK SHELL THAT BLASTS EVERYTHING AROUND ITS TARGET, OR ONE YOU BUY IN THE SHIPYARD. ITS SHIELDS AND ARMOR TAKE SIX HITS. IT FLIES OFF WHEN ITS TIME IS UP."
		},
		nova: {
			desc: "PULLS EVERYTHING IN, THEN BLASTS IT AWAY",
			help: "YOUR FRAME DRAGS NEARBY METEORS AND ALIENS IN, THEN RELEASES A SHOCKWAVE THAT BREAKS METEORS, HURLS THE PIECES AWAY AND DESTROYS ALIENS. A SECOND RING FOLLOWS AND BREAKS WHAT IS LEFT. THE HARROW CANNOT BE PULLED."
		},
		warp: {
			desc: "JUMP BESIDE AN ENEMY AND BURST A MINI NOVA",
			help: "YOUR FRAME PHASE-SKIPS RIGHT NEXT TO AN ENEMY, PICKING THE CLEAREST SPOT, AND LANDS WITH A SMALL NOVA BLAST THAT BREAKS METEORS AND DESTROYS ALIENS CLOSE BY."
		},
		storm: {
			desc: "A SHARD SCREEN BLOCKS SHOTS, THEN HUNTS ENEMIES",
			help: "THREE DOZEN ENERGY SHARDS CIRCLE YOUR FRAME AND BURN UP ALIEN SHOTS THAT REACH THEM, THEN LAUNCH AND HUNT ALIENS FIRST (SHIELD RELAYS AND PYLONS BEFORE ANYTHING), THEN THE BOSS, THEN METEORS."
		},
		lance: {
			desc: "A LONG SWEEPING BEAM THAT BURNS SHOTS AWAY",
			help: "A PIERCING BEAM LOCKS ONTO A TARGET AND FOLLOWS IT FOR A MOMENT, STRIKING EVERYTHING ON ITS LINE AND BURNING UP ALIEN SHOTS THAT CROSS IT. IT GOES FOR SHIELD RELAYS, PYLONS AND THE MAW'S METEOR FIRST. WITH NOTHING IN RANGE IT DOES NOT FIRE."
		},
		arc: {
			desc: "A SHIELDING FIELD ZAPS SHOTS AND CHAINS LIGHTNING",
			help: "AN ARC FIELD WRAPS YOUR FRAME FOR A FEW SECONDS AND RAISES YOUR SHIELD. ALIEN SHOTS THAT ENTER IT ARE ZAPPED, AND LIGHTNING KEEPS LEAPING FROM YOU THROUGH UP TO SEVEN TARGETS, SHIELD RELAYS AND PYLONS FIRST."
		},
		drive: {
			desc: "BURN THROUGH THE FIELD LIKE A COMET, UNHARMED",
			help: "YOUR FRAME IGNITES AND TEARS FORWARD AT COMET SPEED. NOTHING CAN HURT YOU WHILE IT BURNS: STEER INTO METEORS, ALIENS, PYLONS AND SHOTS TO SMASH THEM. RAMMING A BOSS DEALS A HEAVY BLOW ONCE, AND THE BURN ENDS IN A BLAST. FLYING THIS FAST PAYS SPEED BONUS POINTS."
		},
		decoy: {
			desc: "A HOLOGRAM DRAWS FIRE, THEN BURSTS",
			help: "YOUR FRAME LEAVES A HOLOGRAM OF ITSELF BEHIND. FOR A FEW SECONDS THE ALIENS, THEIR ALPHAS AND THE BOSS'S GUNS CHASE IT AND SHOOT AT IT INSTEAD OF YOU. WHEN ITS TIME RUNS OUT, OR IT HAS SOAKED UP ENOUGH SHOTS, IT BURSTS LIKE A SMALL NOVA."
		},
		stasis: {
			desc: "FREEZE EVERYTHING NEAR YOU, THEN SHATTER IT",
			help: "A BUBBLE OF FROZEN TIME OPENS WHERE YOU ARE. METEORS, ALIENS, LARVAE AND ALIEN SHOTS INSIDE IT STOP DEAD AND STAY STOPPED UNTIL IT FADES, AND ANYTHING THAT DRIFTS IN FREEZES TOO. YOU CAN STILL MOVE AND SHOOT. WHEN TIME RUNS OUT THE ICE SHATTERS AND BREAKS WHAT IS IN IT. THE BOSS AND ALPHAS ARE TOO STRONG TO HOLD."
		},
		overdrive: {
			desc: "SIGNATURE BOLTS IN PAIRS, FASTER FIRE",
			help: "YOUR GUN RUNS HOT FOR A FEW SECONDS: SIGNATURE BOLTS LEAVE BOTH WINGS AT ONCE, WITH NO HITS NEEDED, AND EVERYTHING FIRES A LITTLE FASTER. BEST SAVED FOR A BOSS OR MINI BOSS."
		},
	},

	// shipIds: each ship's id and hull class, by its name in ships (section 3). Rename a ship in both places.
	//   id    what saves, blueprints (data/salvage.js), shipLines and shipLore call the ship. Never change a released one.
	//   hull  "light", "standard" or "heavy": picks its mass (physics) and its engine, warp, hit and
	//         death sounds (HULL_SOUNDS in sounds.js). Its gun sound comes from its weapon.
	shipIds: {
		"SPARROW": { id: "hull_sparrow", hull: "standard" },
		"CONDOR": { id: "hull_condor", hull: "heavy" },
		"COMET": { id: "hull_dart", hull: "light" },
		"WRAITH": { id: "hull_glider", hull: "light" },
		"PULSE": { id: "hull_wisp", hull: "light" },
		"AEGIS": { id: "hull_bulwark", hull: "heavy" },
		"STARFORGE": { id: "hull_hauler", hull: "heavy" },
		"HARBINGER": { id: "hull_harbinger", hull: "standard" },
		"NOVA PRIME": { id: "hull_arrow", hull: "standard" },
	},

	// shipLore: each ship's story, shown on its LORE page in the Hangar
	shipLore: {
		// SPARROW
		hull_sparrow: "THE SPARROW IS THE FIGHTER EVERY NOVA PILOT LEARNS ON, AND THE MOST COMMON FRAME IN THE FLEET. IT HAS NO SPECIAL GIFT: A SOUND HULL, HONEST ENGINES, A SHIELD THAT TAKES THE FIRST HIT, AN AUTOCANNON THAT FIRES STRAIGHT, FAR AND RELIABLY, AND A SKYLARK BOLT UNDER EACH WING. VETERANS STILL KEEP ONE IN THE HANGAR. A SPARROW NEVER SURPRISES ITS PILOT, AND IN THE BELT THAT IS WORTH A LOT.",

		// CONDOR
		hull_condor: "WHEN THE LAST AEGIS LEFT THE YARD, ITS BUILDERS ASKED WHAT A SPARROW WOULD BE IF IT NEVER HAD TO DODGE. THE CONDOR IS THE ANSWER: AEGIS PLATE ON A FRAME WITH OPEN MOUNTS, SO A PILOT CAN SWAP ITS NOSE, CORE, WINGS AND ENGINES AS FREELY AS A SPARROW'S. IT IS SLOW TO START AND SLOW TO TURN. ITS SIEGE CANNON CRACKS ROCK, ITS THUNDERBIRDS CLEAR WHAT IS LEFT, AND NO TWO IN THE FLEET LOOK ALIKE.",

		// COMET
		hull_dart: "BUILT FOR ONE JOB: GET THERE FIRST. COMET CARRIES ENGINES TWICE THE SIZE A FRAME THIS LIGHT SHOULD, AND ITS RAPID BLASTER FIRES ROUNDS HOT ENOUGH TO PUNCH CLEAN THROUGH LOOSE ROCK. TWO LEVEL II ATTACK DRONES RIDE ALONG TO FINISH WHATEVER IT STARTS. ITS PILOTS NAMED IT AFTER THE ONE THING IN THE BELT THAT MOVES FASTER, AND THEY ARE STILL TRYING TO CATCH IT. THE HULL IS PAPER-THIN, SO THE RULE IN THE COMET WING IS SIMPLE: DON'T GET HIT.",

		// WRAITH
		hull_glider: "A LONG-RANGE SCOUT THAT RUNS COLD AND QUIET, DRIFTING FOR HOURS ON A SINGLE BURN. WRAITH CREWS CHART THE DEEP FIELDS THE FLEET HAS NOT REACHED YET, AND THE PARTICLE ACCELERATOR ON ITS NOSE REACHES FARTHER THAN ANY OTHER GUN IN SERVICE. MOST WRAITH PILOTS FLY UNDER BOUNTY CONTRACT, AND THE BOUNTIES PAY FOR THE FUEL. IT CARRIES ONLY A BREAKER AND AN ATTACK DRONE, SO ITS PILOTS LEARN TO KILL FROM FAR AWAY, BECAUSE A WRAITH IS ALWAYS FAR FROM HELP.",

		// PULSE
		hull_wisp: "THE SMALLEST FRAME IN THE FLEET, AND THE MOST DANGEROUS UP CLOSE. PULSE STRIPS OUT EVERYTHING ELSE: NO DRONES, A SHORT-RANGE TWIN LASER AND A HULL SO COMPACT THAT SHOTS SLIP RIGHT PAST IT. WHAT IS LEFT IS A REACTOR THAT HOLDS EXTRA NOVA CHARGE AND A GUN THAT CYCLES FASTER THAN ANY OTHER. ITS PILOTS DIVE INTO THE THICK OF A FIELD, CRACK THE BIGGEST ROCKS APART AND ARE GONE BEFORE THE PIECES SETTLE. IT REWARDS NERVE AND PUNISHES HESITATION.",

		// AEGIS
		hull_bulwark: "WHEN A CONVOY HAS TO GET THROUGH, THE FLEET SENDS AN AEGIS AHEAD OF IT. ITS ARMOR IS LAYERED THREE PLATES DEEP, ITS SHIELD SHRUGS OFF THE FIRST BLOW OF EVERY WAVE, AND A LEVEL II SHIELD DRONE CHARGES THAT SHIELD AGAIN WHILE AN ATTACK DRONE COVERS IT. THE REPEATER UNDER ITS NOSE NEVER GOES QUIET, AND ITS ROUNDS PIERCE LOOSE ROCK. ALL THAT ARMOR MAKES IT HEAVY, BUT AN AEGIS DOES NOT NEED TO DODGE WHAT IT CAN SIMPLY OUTLAST. ITS PILOTS ARE ALWAYS THE LAST TO LEAVE A FIGHT.",

		// STARFORGE
		hull_hauler: "A MINING HAULER THAT NEVER MEANT TO BE A WARSHIP. STARFORGE CREWS CUT ORE FROM THE BELT AND PRY THE IRIDIUM OUT OF IT ON BOARD, AND THE WHOLE FLEET RUNS ON WHAT THEY BRING HOME. ITS MINING LASER SPLITS ROCK, TWO LEVEL II BREAKERS CLEAR A PATH AHEAD, AND A WIDE SALVAGE BAY PULLS IN IRIDIUM OTHER SHIPS WOULD MISS. IT IS THE SLOWEST FRAME IN THE FLEET. ALIENS LEARN, USUALLY TOO LATE, THAT SLOW DOES NOT MEAN DEFENSELESS.",

		// HARBINGER
		hull_harbinger: "NO ONE IN THE FLEET DESIGNED THE HARBINGER. IT WAS PIECED TOGETHER FROM THE WRECKS OF THE HARROW, AROUND A CORE THAT STILL HUMS WITH THE RELAY SIGNAL THAT CALLED ITS SHIELDS. THE HUNTER CANNON LEARNED FROM THE HARROW TOO: THE BOLTS UNDER ITS WINGS PICK THEIR OWN TARGETS. ONLY A FEW PILOTS HAVE FLOWN ONE, AND THEY ALL SAY THE SAME THING: IT FEELS LIKE THE SHIP IS LISTENING FOR SOMETHING.",

		// NOVA PRIME
		hull_arrow: "THE FIRST FRAME EVER BUILT AROUND A NOVA CORE, AND STILL THE FLAGSHIP OF THE FLEET. EVERY OTHER NOVA-FRAME WAS DRAWN FROM ITS BLUEPRINTS. WHEN THE HARROW FIRST TORE THROUGH THE OUTER BELT, IT WAS PRIME THAT HELD THE LINE UNTIL THE REST OF THE FLEET COULD FORM UP BEHIND IT, AND IT WAS BROKEN APART DOING IT. ITS PIECES DRIFT IN THE DEEP SECTORS NOW, AND THE ALIENS CARRY THEM AS TROPHIES. NO YARD CAN FORGE THEM AGAIN. TAKE THEM BACK ONE BY ONE AND THE FLAGSHIP FLIES ONCE MORE. WHOEVER FLIES IT LEADS.",
	},
};

// give each ship its id and hull class from shipIds
for (const ship of NOVA_CONFIG.ships) {
	const ids = NOVA_CONFIG.shipIds[ship.name];
	if (!ids) throw new Error("config.js: ship " + ship.name + " has no entry in shipIds");
	Object.assign(ship, ids);
}
