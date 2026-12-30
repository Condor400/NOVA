"use strict";
/* =====================================================================
   NOVA CONFIG: SHIPS
   Every ship (ships), how smoothly it turns (shipHeadings) and its
   engine flame (exhaust). Their ids, summaries and stories: text.js.
   Parts for the Sparrow and the Condor: parts.js.

   Keep ids stable once released: saves refer to ship, upgrade and
   ability ids.
   ===================================================================== */
Object.assign(NOVA_CONFIG, {
	// ===================================================================
	// SHIPS (the Nova Fleet in the Hangar)
	// The first ship is the free starter; the others are rebuilt from salvaged
	// parts (blueprints in data/config/salvage.js). A ship is: its sprite (in
	// sprites.js), which weapon it fires, its boons
	// { boonId: level } and its orbiters. Its id and hull class are in shipIds (text.js), by name.
	//   orbiters  up to 4 orbiters (types and levels in data/config/enemies.js), all
	//             launched with the ship: ["attack1", "breaker1"], ["shield2", "shield2"]...
	//             Each does its own job; there are no pair bonuses. The SPARROW and the CONDOR have none here:
	//             theirs are bought and fitted in the SHIPYARD, in slots their core gives (data/config/parts.js)
	//   growth    x how much this ship gains from mastery perks,
	//             on the growth stats only (see growth in abilities.js). 1 = normal.
	//   unlock    how you get a ship without a blueprint: { ship: the one you must have built, price: vault iridium }
	//   starter   the ability it has from the start (left out: loadout.starter, abilities.js)
	//   abilities the ones it can swap in once your Pilot Rank opens them (abilities.js). Only the
	//             SPARROW and the CONDOR have any: every other ship flies with its starter
	//   wingman   its ally, on its own button with its own timer: the id of a type wing entry in abilities.js.
	//   allies    more allies it can fly with instead, picked in the LAUNCH BAY: { id, ship: the ship you must have built,
	//             price: vault iridium that unlocks it, once for all
	//             ships that list it, in the SHIPYARD }, or { id, part: [ship, its blueprint part (salvage.js) that unlocks it, free] }
	// Its one-line summary is in shipLines and its story in shipLore (text.js), by ship id.
	//   bolts     signature bolts it can save up (left out: sigMeter.stack, weapons.js). With 1 it hangs under the frame and no
	//             missiles show. The SPARROW and CONDOR have what their wings hold (data/config/parts.js); boltGap: least seconds between launching two
	//   boltCut   how much shorter its wing missiles are drawn, in fine dots (3 to a game pixel), so less of them sticks out
	//   boltHeavy false = its signature bolts leave out the gun's extra damage to bosses and elites (heavyDmg), whatever
	//             gun it has; its rounds keep it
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
	//                 pieces crumble), surge (ability size and time),
	//                 recharge (orbiter shields come back)
	//   whole steps:  barrel (+1 shot on screen), novac (+1 ability use held), compact (hitbox 0.1 px smaller),
	//                 gemluck, salvage, bounty, reserve (+1 spare ship), orbslot (+1 orbiter slot, for parts)
	//   on or off:    pierce, shield (1 = has it)
	// Exact numbers for each are in stats.js.
	// ===================================================================
	ships: [
		// SPARROW: the starter. Its parts add their own boons to these (data/config/parts.js)
		{
			name: "SPARROW",
			cost: 0,
			growth: 1,
			cls: "CORE",
			weapon: "autocannon",
			abilities: ["storm", "overdrive", "stasis", "arc"],
			wingman: "wing",
			allies: [{ id: "gunship", ship: "hull_hauler", price: 14 }, { id: "wingPrime", part: ["hull_arrow", "beacon"] }],
			boons: { barrel: 1, shield: 1, fuel: 30, refill: 30 },
			boltCut: 4,
			sprite: "ship_sparrow9"
		},

		// CONDOR: the Sparrow's heavy counterpart, on the Aegis's design. Its mass (heavy, see physics) makes it slower to
		// pick up speed and to stop or change direction; top speed and turning are the Sparrow's. It has its
		// own shield from the start; its parts add the rest, with one orbiter slot more than the Sparrow's (data/config/parts.js)
		{
			name: "CONDOR",
			boltGap: 0.22,
			boltHeavy: false,
			unlock: { ship: "hull_bulwark", price: 14 },
			growth: 1,
			cls: "CORE",
			weapon: "siege",
			abilities: ["storm", "overdrive", "stasis", "arc"],
			wingman: "wing",
			allies: [{ id: "gunship", ship: "hull_hauler", price: 14 }, { id: "wingPrime", part: ["hull_arrow", "beacon"] }],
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

		// HARBINGER: a prototype. Its parts are won on missions (data/config/salvage.js).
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

		// NOVA PRIME: the flagship. Its parts drop only from bosses (data/config/salvage.js).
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
});
