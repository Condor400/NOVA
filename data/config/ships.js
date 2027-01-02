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
	//   bolts     signature bolts it can save up, whatever parts it has (left out: sigMeter.stack, weapons.js, which is 1). A single one
	//             hangs under the frame and doesn't show; more hang under the wings. boltGap: least seconds between launching two
	//   boltHeavy false = its signature bolts leave out the gun's extra damage to bosses and elites (heavyDmg), whatever
	//             gun it has; its rounds keep it
	// Optional sounds { thrust, boost, hit, death } replaces its hull class's sounds (boost = WARP, names from sounds.js).
	// Optional speedShield brings a broken shield back by flying fast: secs s at or above at x top speed (Comet Drive counts).
	// Slower than that, it loses drain s of charge a second. A dotted ring round the ship shows it.
	// Optional glideDrag changes normal resistance without changing power.
	// flight overrides the base propulsion stats before parts, boons and mastery.
	// power is in force times px/s; fuelEfficiency divides full-throttle fuel use.
	// archetype is the handling role and leaves the progression class (cls) unchanged.
	// Optional sail { push, turn, reverse, blend } overrides the class profile.
	// push controls launch and forward force, turn controls lateral thrust,
	// and reverse controls braking (defaults to turn). blend is in px/s.
	// BOONS set every ship stat. A positive level is always better, a negative one is a penalty (engine: -5 = 5% less thrust).
	//   1% a level:   engine (thrust), velocity (top speed), gyro (turning), glide (less drag), brake (stops sooner when
	//                 coasting), fuel (tank), refill (fuel refill), rapid (fire rate), range (shot range), chain (big meteor
	//                 pieces crumble), surge (ability size and time),
	//                 recharge (orbiter shields come back)
	//   whole steps:  barrel (+1 shot on screen), novac (+1 ability use held), compact (hitbox 0.1 px smaller),
	//                 gemluck, salvage, bounty, reserve (+1 spare ship), orbslot (+1 orbiter slot, for parts)
	//   on or off:    pierce, shield (1 = has it)
	// Exact numbers for each are in stats.js.
	// Physics 2.0 adds separate flight profiles to the shared combat and progression defaults.
	// ===================================================================
	ships: [
		// SPARROW: the starter. Its parts add their own boons to these (data/config/parts.js)
		{
			name: "SPARROW",
			archetype: "BALANCED", mass: 1.25,
			flight: { thrust: 160, topSpeed: 130, drag: 0.4, power: 14500, coastBrake: -0.4, fuelEfficiency: 1.1, brakeSave: 0.75, regen: 0.25 },
			sail: { push: 1, turn: 1.2, reverse: 1.65, blend: 30 },
			cost: 0,
			growth: 1.2,
			cls: "CORE",
			weapon: "autocannon",
			abilities: ["weak", "rapid", "runner", "guard", "jammer", "fuel", "blink", "drag", "mirror"],
			wingman: "wing",
			allies: [{ id: "gunship", ship: "hull_hauler", price: 14 }, { id: "wingPrime", part: ["hull_arrow", "beacon"] }],
			boons: { shield: 1, novac: 1 },
			sprite: "ship_sparrow9",
			orbiters: ["shield1"]
		},

		// CONDOR: the Sparrow's heavy counterpart, on the Aegis's design. Its mass (heavy, see physics) makes it slower to
		// pick up speed and to stop or change direction; top speed and turning are the Sparrow's. Its
		// parts add its stats, with one orbiter slot more than the Sparrow's (data/config/parts.js)
		{
			name: "CONDOR",
			archetype: "HEAVY FIGHTER", mass: 1.5,
			flight: { thrust: 170, topSpeed: 128, drag: 0.41, power: 17000, coastBrake: -0.25, fuelEfficiency: 0.98, brakeSave: 0.65, regen: 0.15 },
			sail: { push: 1, turn: 1.08, reverse: 1.5, blend: 30 },
			bolts: 2,
			boltGap: 0.22,
			boltHeavy: false,
			unlock: { ship: "hull_bulwark", price: 14 },
			growth: 1,
			cls: "CORE",
			weapon: "siege",
			abilities: ["weak", "rapid", "runner", "guard", "jammer", "fuel", "blink", "drag", "mirror"],
			wingman: "wing",
			allies: [{ id: "gunship", ship: "hull_hauler", price: 14 }, { id: "wingPrime", part: ["hull_arrow", "beacon"] }],
			boons: {},
			sprite: "ship_condor"
		},

		{
			name: "COMET",
			archetype: "RACER", mass: 1.15,
			flight: { thrust: 204, topSpeed: 171, drag: 0.36, power: 23500, coastBrake: -0.3, fuelEfficiency: 1.25, brakeSave: 0.5, regen: 0.1 },
			sail: { push: 1.05, turn: 1.2, reverse: 1.45, blend: 30 },
			growth: 1,
			cls: "FLEET",
			weapon: "rapid",
			starter: "drive",
			wingman: "wing",
			boons: { shield: 1 },
			speedShield: { at: 0.8, secs: 2, drain: 1 }, // flying fast brings its shield back, once it has one (boon shield)
			sprite: "ship_kestrel",
			orbiters: ["attack2", "attack2"]
		},

		{
			name: "WRAITH",
			archetype: "DRIFTER", mass: 1.08,
			flight: { thrust: 145, topSpeed: 135, drag: 0.22, power: 14500, coastBrake: -0.65, fuelEfficiency: 1.45, brakeSave: 0.67, regen: 0.17 },
			sail: { push: 1, turn: 1.6, reverse: 1.35, blend: 30 },
			growth: 1,
			cls: "FLEET",
			weapon: "accelerator",
			starter: "blink",
			wingman: "wingPrime",
			boons: { shield: 1 },
			sprite: "ship_glider",
			orbiters: ["shield1"]
		},

		{
			name: "PULSE",
			archetype: "INTERCEPTOR", mass: 0.95,
			flight: { thrust: 188, topSpeed: 138, drag: 0.46, power: 17000, coastBrake: -0.1, fuelEfficiency: 1.5, brakeSave: 0.9, regen: 0.35 },
			sail: { push: 1, turn: 1.45, reverse: 1.85, blend: 30 },
			growth: 1,
			cls: "FLEET",
			weapon: "twin",
			starter: "warp",
			wingman: "wingPrime",
			boons: { shield: 1 },
			sprite: "ship_wisp2",
			orbiters: ["shield1"]
		},

		{
			name: "AEGIS",
			archetype: "DEFENDER", mass: 1.62,
			flight: { thrust: 175, topSpeed: 115, drag: 0.46, power: 16500, coastBrake: -0.15, fuelEfficiency: 0.98, brakeSave: 0.65, regen: 0.15 },
			sail: { push: 1, turn: 1.12, reverse: 1.55, blend: 30 },
			bolts: 2,
			boltGap: 0.22,
			growth: 1,
			cls: "FLEET",
			weapon: "repeater",
			starter: "guard",
			wingman: "wing",
			boons: { shield: 1 },
			sprite: "ship_arrowLarge2",
			orbiters: ["shield2", "attack2"]
		},

		{
			name: "STARFORGE",
			archetype: "HAULER", mass: 1.72,
			flight: { thrust: 170, topSpeed: 110, drag: 0.32, power: 14000, coastBrake: -0.35, fuelEfficiency: 1.22, brakeSave: 0.67, regen: 0.2 },
			sail: { push: 1, turn: 1.05, reverse: 1.4, blend: 30 },
			wings: [6, 2], // where its signature bolts hang (wingBolts below)
			bolts: 2,
			boltGap: 0.22,
			growth: 1,
			cls: "FLEET",
			weapon: "mining",
			starter: "weak",
			wingman: "gunship",
			boons: { shield: 1 },
			sprite: "ship_hauler",
			orbiters: ["breaker2", "breaker2", "shield2"]
		},

		// HARBINGER: a prototype. Its parts are won on missions (data/config/salvage.js).
		{
			name: "HARBINGER",
			archetype: "PROTOTYPE", mass: 1.18,
			flight: { thrust: 180, topSpeed: 145, drag: 0.38, power: 22000, coastBrake: -0.25, fuelEfficiency: 1.06, brakeSave: 0.7, regen: 0.21 },
			sail: { push: 1, turn: 1.5, reverse: 1.75, blend: 30 },
			wings: [5], // where its signature bolts hang (wingBolts below)
			growth: 1,
			cls: "PROTOTYPE",
			weapon: "hunter",
			starter: "jammer",
			wingman: "wingPulse",
			boons: { shield: 1 },
			sprite: "ship_harbinger",
			orbiters: ["attack2", "shield2"]
		},

		// NOVA PRIME: the flagship. Its parts drop only from bosses (data/config/salvage.js).
		{
			name: "NOVA PRIME",
			archetype: "FLAGSHIP", mass: 1.34,
			flight: { thrust: 207, topSpeed: 162, drag: 0.41, power: 22000, coastBrake: -0.35, fuelEfficiency: 2, brakeSave: 0.85, regen: 0.35 },
			sail: { push: 1, turn: 1.3, reverse: 1.65, blend: 30 },
			bolts: 2,
			growth: 1.2,
			cls: "FLAGSHIP",
			weapon: "nova",
			starter: "nova",
			wingman: "wingPulse",
			boons: { shield: 1, novac: 3, barrel: 20, range: 20 },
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
