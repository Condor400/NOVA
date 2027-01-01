"use strict";
/* =====================================================================
   NOVA CONFIG: STATS AND BOONS
   The balance tag, what every ship starts from (stats, fuel), and the
   boons that ships and parts are built with (boons).

   The files in data/config/ hold the game's values. The game code only
   reads them, so you can balance and add content without touching it.
   README.md lists which file has what. If a file has a typo, the game
   shows its name instead of starting (data/check.js).

   HOW MODIFIERS STACK (boons, upgrades, weapon rank)
   A modifier is { stat: { add, pct, mul } }, given PER LEVEL:
       add  adds a flat amount       (shots: { add: 1 } = +1 shot per level)
       pct  adds a percent of base   (fireGap: { pct: -0.01 } = 1% faster per level)
       mul  multiplies               (boltRearm: { mul: 0.8 })
   final = (base + all add) x (1 + all pct) x all mul, then clamped to
   the stat's min/max and rounded if the stat says so.
   pct stacks additively (3 x +10% = +30%), so stacking stays predictable.
   ===================================================================== */
Object.assign(NOVA_CONFIG, {
	// balance tag: bump it with each balance pass so run stats group by it (the run's ver starts "b<n>-")
	balance: 259,

	// ===================================================================
	// STATS: what every ship starts from
	// Every ship starts from these values, then its boons are applied.
	// They are deliberately modest: the boons are what make a ship strong.
	// label: shown in the Hangar stat line and the balancing table.
	// ===================================================================
	stats: {
		// flight
		thrust: { base: 150, min: 20, label: "THRUST" }, // force at full thrust
		power: { base: 13500, min: 1000, label: "POWER" }, // independent sustained engine output
		fuelEfficiency: { base: 1, min: 0.25, max: 3, label: "FUEL EFF" },
		brakeSave: { base: 0.65, min: 0, max: 0.9, label: "BRAKE SAVE" },
		regen: { base: 0.15, min: 0, max: 1, label: "BRAKE REGEN" },
		topSpeed: { base: 120, min: 30, label: "SPEED" }, // px/s
		fuel: { base: 4, min: 0.5, label: "FUEL" }, // energy reserve capacity, in legacy tank units
		fuelRegen: { base: 4, min: 0.1 }, // reactor rating, in reserve units per second before load throttling
		turnRate: { base: 2.8, min: 1, max: 3.8, label: "TURN" }, // rad/s (touch steering turns x controls.stickTurnRatio). max: no ship turns faster, whatever its boons and parts add up to
		drag: { base: 0.45, min: 0.1, label: "DRAG" }, // drag strength; lower = longer drift (see physics)
		coastBrake: { base: -0.25, min: -1 }, // extra drag while not thrusting (0.3 = +30%)
		hitRadius: { base: 4, fromSprite: 1, min: 2, label: "SIZE" }, // px; smaller is harder to hit. fromSprite: the ship's art sets its base: a circle with the same area as its drawn pixels, x this (0 = every ship uses base)
		// main gun
		fireGap: { base: 0.5, min: 0.125, label: "FIRE GAP" }, // seconds between shots
		shots: { base: 3, min: 1, round: "round", label: "SHOTS" }, // your shots on screen at once
		shotSpeed: { base: 150, min: 60 }, // px/s
		shotLife: { base: 1, min: 0.15, label: "RANGE" }, // range in seconds at base muzzle speed
		damage: { base: 1, min: 1, round: "floor" }, // main gun damage per hit
		pierce: { base: 0, min: 0 }, // > 0: shots fly through medium meteors
		boltRearm: { base: 1, min: 0.5 }, // multiplier on hits needed to load a signature bolt (charged.rearmHits)
		boltDamage: { base: 1, min: 0, round: "floor" }, // extra damage per signature bolt hit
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
		orbiterCooldown: { base: 1, min: 0.2 }, // x a power orbiter's cooldown (shield recharge)
		orbiterSlots: { base: 0, min: 0, round: "round" }, // orbiters a ship with parts can carry (data/config/parts.js); other ships have their own list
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
		shatterShards: { base: 0, min: 0, round: "round" }, // sparks from each medium meteor you break, that break other medium ones (shatterShot)
		rockDamage: { base: 1, min: 1, round: "floor" }, // hits each hit of yours counts as on a meteor that takes more than one (LEVELS.meteors.hp)
		raiderDelay: { base: 1, min: 0.2 }, // multiplier on the time between raider arrivals
		bankBonus: { base: 0, min: 0 }, // extra iridium when you bank at a depot (0.1 = +10%)
	},

	// LEGACY FUEL (PHYS.energy.on=false): throttle above `cruise` burns the tank (stats fuel and fuelRegen);
	// at or below it the tank refills. Coasting (no throttle) refills at the full
	// fuelRegen rate, low throttle at `trickle` x that. An empty tank caps the
	// throttle at `cruise`, so you can always steer and limp along. After a burn
	// the refill waits `delay` seconds. Run it dry and full burn comes back once the
	// tank is `restart` full. Below `low` the meter turns orange.
	// The new energy model retains cruise, restart, low and brakeSave defaults.
	// Legacy braking: thrust pointed against your drift (above brakeMinSpeed px/s) burns
	// only 1 - brakeSave as much at a dead-on 180, less saving at an angle.
	fuel: { cruise: 0.5, trickle: 0.35, delay: 0.1, restart: 0.35, low: 0.25, brakeSave: 0.65, brakeMinSpeed: 10 },

	// ===================================================================
	// BOONS: the building blocks of every ship
	// A ship lists { boonId: level }, and mods are PER LEVEL. A positive level helps, a negative one
	// is a penalty. Percent boons are 1% a level, so the level is the percent: engine: 14 = +14% thrust.
	// max caps the level; there is no cap on penalties, but every stat stops at its own min and max (stats above).
	// To add a boon: copy a line, give it a new id, point mods at any stats.
	//
	// The rest is only for level-up cards (off unless economy.levelUpBoonCards is true):
	// card: levels one card gives (1 if left out), lines: the card's text, rar: rarity (0 common, 1 rare,
	// 2 epic), rank: Pilot Rank needed before it shows up.
	// ===================================================================
	boons: [
		// flight, 1% a level
		{ id: "engine", mods: { thrust: { pct: 0.015 } }, max: 100, name: "ION ENGINE", icon: "speed", rar: 0, card: 4, lines: ["+4% THRUST"] },
		{ id: "velocity", mods: { topSpeed: { pct: 0.015 }, power: { pct: 0.03 } }, max: 100, name: "VELOCITY CORE", icon: "speed", rar: 0, card: 4, lines: ["TOP SPEED + POWER"] },
		{ id: "gyro", mods: { turnRate: { pct: 0.02 } }, max: 100, name: "VECTOR GYRO", icon: "orbit", rar: 0, card: 5, lines: ["TURN 5%", "FASTER"] },
		{ id: "glide", mods: { drag: { pct: -0.02 } }, max: 80, name: "LOW-DRAG HULL", icon: "wing", rar: 0, card: 6, lines: ["6% LESS DRAG:", "LONGER DRIFT"] },
		{ id: "brake", mods: { coastBrake: { add: 0.02 } }, max: 100, name: "INERTIA BRAKE", icon: "anchor", rar: 0, card: 15, lines: ["COAST TO A STOP", "15% SOONER"] }, // starts at 0, so a penalty does nothing
		{ id: "fuel", mods: { fuel: { pct: 0.025 } }, max: 100, name: "AUX TANK", icon: "plus", rar: 0, card: 4, lines: ["+4% FUEL TANK"] },
		{ id: "refill", mods: { fuelRegen: { pct: 0.025 } }, max: 100, name: "FUEL SCOOP", icon: "plus", rar: 0, card: 4, lines: ["FUEL REFILLS", "4% FASTER"] },

		// main gun
		{ id: "rapid", mods: { fireGap: { pct: -0.05 } }, max: 50, name: "OVERDRIVE COIL", icon: "gap", rar: 0, card: 3, lines: ["FIRE 3%", "FASTER"] }, // 1% less time between shots a level
		{ id: "range", mods: { shotLife: { pct: 0.008 } }, max: 120, name: "LONG BARREL", icon: "beam", rar: 0, card: 10, lines: ["+10% SHOT", "RANGE"] },
		{ id: "barrel", mods: { shots: { add: 1 } }, max: 2, name: "MULTI-BARREL", icon: "plus", rar: 0, lines: ["+1 SHOT", "ON SCREEN"] },
		{ id: "pierce", mods: { pierce: { add: 1 } }, max: 1, name: "PIERCING ROUNDS", icon: "pierce", rar: 1, lines: ["SHOTS PASS", "MEDIUM METEORS"] },
		{ id: "chain", mods: { chainChance: { add: 0.1 } }, max: 5, name: "FRACTURE CHAIN", icon: "pierce", rar: 1, rank: 6, card: 8, lines: ["BIG METEORS MAY", "BREAK TWICE"] }, // chance a big meteor's piece crumbles too

		// defense
		{ id: "shield", mods: { shield: { add: 1 } }, max: 1, name: "AEGIS SHIELD", icon: "shield", rar: 1, lines: ["BLOCKS THE FIRST", "HIT EACH WAVE"] },
		{ id: "compact", mods: { hitRadius: { add: -0.05 } }, max: 20, name: "COMPACT FRAME", icon: "ship", rar: 1, card: 2, lines: ["SMALLER HITBOX"] }, // px off the hitbox radius; a penalty makes it bigger
		{ id: "reserve", mods: { extraLives: { add: 1 } }, max: 3, name: "EMERGENCY FRAME", icon: "heart", rar: 2, lines: ["+1 SPARE SHIP"] },

		// abilities
		{ id: "novac", mods: { useMax: { add: 1 } }, max: 3, name: "REACTOR BANK", icon: "nova", rar: 1, lines: ["ABILITY: HOLD", "1 MORE USE"] },
		{ id: "surge", mods: { surge: { pct: 0.05 } }, max: 50, name: "SURGE COUPLER", icon: "nova", rar: 1, card: 3, lines: ["ABILITY 3% BIGGER", "AND LONGER"] },

		// orbiters
		{ id: "recharge", mods: { orbiterCooldown: { pct: -0.1 } }, max: 50, name: "SHIELD COUPLER", icon: "shield", rar: 1, card: 5, lines: ["ORBITER SHIELDS", "BACK 5% SOONER"] }, // 1% less wait a level (-50 = 50% longer)

		{ id: "orbslot", mods: { orbiterSlots: { add: 1 } }, max: 4, name: "ORBITER BAY", icon: "orbit", rar: 1, lines: ["+1 ORBITER", "SLOT"] }, // only for parts: other ships have no slots

		// salvage
		{ id: "gemluck", mods: { gemChance: { pct: 0.20 }, gemPoints: { add: 80 } }, max: 10, name: "SALVAGE LUCK", icon: "gem", rar: 0, lines: ["+20% ORE-RICH", "COMETS"] },
		{ id: "salvage", mods: { gemLife: { add: 5 }, gemPickup: { add: 0.5 } }, max: 6, name: "SALVAGE BAY", icon: "gem", rar: 0, lines: ["LOOT LASTS LONGER", "WIDER PICKUP"] },
		{ id: "bounty", mods: { raiderPoints: { pct: 0.25 } }, max: 6, name: "BOUNTY CONTRACT", icon: "coin", rar: 1, rank: 6, lines: ["ALIENS PAY", "+25% POINTS"] },
	],

	// ===================================================================
	// POINTS: how much of a ship or gun may be built up in the tuner (tuner.html and the developer menu's TUNE tab)
	// A plain ship or gun is worth 0. caps: the most each may be worth; the NOVA PRIME and its gun have the highest. Leave one
	// out for no cap. The game itself never checks this: it only stops the tuner's + button.
	//   price  points for each 1 more of a value (a boon level; a gun value). [price, from, price past it]: dearer or cheaper past `from` (below 0: past that much less).
	//          Values with no price here are free
	//   back   the most points that weaknesses give back, all together
	//   noBack weaknesses in these give nothing back
	// Parts, orbiters, abilities, bolts held and hull weight are not counted.
	// ===================================================================
	points: {
		back: 25,
		ships: {
			caps: { // about 80% of what each was worth in balance 250. The SPARROW's and CONDOR's parts come on top
				hull_sparrow: 67, hull_condor: 80, hull_dart: 170, hull_glider: 150, hull_wisp: 170, hull_bulwark: 80, hull_hauler: 50, hull_harbinger: 175, hull_arrow: 185
			},
			price: {
				"boons.engine": [1, 60, 2], "boons.velocity": [2, 36, 1], "boons.gyro": 1, "boons.glide": 1, "boons.brake": 0.5, "boons.fuel": 0.5, "boons.refill": 0.5,
				"boons.rapid": 1, "boons.range": 1, "boons.barrel": 4, "boons.pierce": 10, "boons.chain": 0.5,
				"boons.shield": 10, "boons.compact": 2, "boons.reserve": 20, "boons.recharge": 0.5, "boons.novac": 10, "boons.surge": 1, "boons.orbslot": 10,
				"boons.gemluck": 2.5, "boons.salvage": 2.5, "boons.bounty": 2.5,
				mass: -100, growth: 50 // 0.01 lighter than its hull class = 1 point; 0.02 growth = 1 point
			},
			noBack: ["boons.rapid", "boons.novac", "boons.surge"]
		},
		// Connor's scale for normal guns (Dec 30 2026): 225 px/s is fast, past 200 px is long range, 300 px is sniper range, under 120 px is too
		// short, and homing at 90 degrees a second that covers the whole range is nearly auto-aim. Homing should get
		// dear well before that, speed a little past 225, and so should flying longer than 1 second. So a gun is priced by what its rounds do on a
		// plain ship (speed, range, life, homing, below), and boss damage, splash and piercing are cheap.
		// Signature bolts are meant to be strong: only the hits needed to load (charged.rearmHits) count
		guns: {
			caps: { // below what each was worth in balance 250; 40 is the least, room for a good normal gun
				rapid: 100, accelerator: 100, twin: 100, repeater: 100, nova: 100, autocannon: 100, siege: 100, hunter: 100, mining: 100
			},
			price: {
				gapMul: [-70, -0.15, -200], count: 40, pierceHits: 8, splash: 5, heavyDmg: 10, closeDmg: 5, closeSecs: 10, crumble: 10, gemBonus: 10, gravResist: 5,
				"charged.rearmHits": [-14, -1, -42], "charged.only": 200
			},
			// what a plain gun has, where that isn't 0
			from: { gapMul: 1.4, count: 1, "charged.rearmHits": 3 },
			// [from this much on, points for each 1 more], worked out from a plain gun; less than a plain gun gives points back
			speed: [[0, 0.2], [240, 1]], // px/s
			range: [[0, 0.2], [200, 0.5], [300, 1]], // px
			life: [[0, 0], [1, 100]], // seconds a round flies, on top of the range it gives
			// degrees a second, x the share of its range that a round homes over
			homing: [[0, 0.2], [13, 1], [20, 2]],
			// on a gun that reaches past `range` px, firing slower hardly costs you anything, so it gives points back only past this gapMul (1.8 = 0.45 s)
			slowFree: { range: 230, gapMul: 1.8 },
			// the close turn: degrees a second, x its range (40 px or more = all of it)
			close: [[0, 0.1]], closeFull: 40,
			noBack: []
		}
	},
});
