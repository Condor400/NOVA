"use strict";
/* =====================================================================
   NOVA DATA: SHIP PARTS (Hangar, SHIPYARD tab, PARTS page)
   The parts the Sparrow and the Condor can be fitted with, their stats, prices and art. Each ship has its own.
   Parts are bought and leveled with iridium from the vault, and changed only
   between games. The code is in game/parts.js.
   ===================================================================== */
const SHIP_PARTS = {
	price: 1,                       // iridium for a part
	levelPrice: 1,                  // iridium for each level after the first
	maxLevel: 5,
	legendPrice: 1,                 // iridium for a legendary part, once it is unlocked (its levels cost levelPrice)
	legendMax: 2,                   // legendary parts fitted at once
	builds: 3,                      // saved builds

	// ORBITERS (the ORBS tab): bought once for every ship with parts, then fitted in the slots a level 2 core gives (boon orbslot).
	// id: a class in ENEMY_DATA.orbiters (data/config/enemies.js); ship: the ship you must have built first
	orbiterPrice: 1,
	orbiters: [
		{ id: "shield1", name: "SHIELD", max: 1, about: "RECHARGES YOUR SHIELD AND BLOCKS ONE HIT" },      // max: this many on a ship at once
		{ id: "attack1", name: "BOLT", ship: "hull_dart", max: 2, about: "LOADS SIGNATURE BOLTS FASTER AND BLOCKS ONE HIT" },
		{ id: "breaker1", name: "BREAKER", ship: "hull_hauler", max: 2, about: "BREAK METEORS FURTHER, BLOCKS ONE HIT" }
	],

	slots: [
		{ id: "nose", name: "NOSE" },
		{ id: "core", name: "CORE" },
		{ id: "wings", name: "WINGS" },
		{ id: "engine", name: "ENGINE" },
		{ id: "guns", name: "MOUNTS" },
		{ id: "weapon", name: "WEAPON", art: false }   // the main gun; nothing of it shows on the ship
	],

	// The stats the PARTS page compares. low: a lower number is better; show: how it is written
	// (percent, yesno, whole, or with the main gun worked in: gap, speed, and range = shot speed x life, in pixels; none: a plain number).
	stats: {
		thrust: { name: "THRUST" },
		topSpeed: { name: "TOP SPEED" },
		turnRate: { name: "TURNING" },
		coastBrake: { name: "BRAKING", show: "percent" },
		drag: { name: "DRAG", low: true },
		fuel: { name: "FUEL" },
		fuelRegen: { name: "REFILL" },
		hitRadius: { name: "HITBOX", low: true },
		fireGap: { name: "FIRE GAP", low: true, show: "gap" },
		shots: { name: "SHOTS", show: "whole" },
		shotSpeed: { name: "SHOT SPEED", show: "speed" },
		shotLife: { name: "RANGE", show: "range" },
		chainChance: { name: "CHAIN", show: "percent" },
		useMax: { name: "USES HELD", show: "whole" },
		surge: { name: "ABILITY SIZE", show: "percent" },
		pierce: { name: "PIERCING", show: "yesno" },
		gemChance: { name: "ORE-RICH", show: "percent" },
		orbiterSlots: { name: "ORBITER SLOTS", show: "whole" },
		orbiterCooldown: { name: "ORBITER WAIT", low: true, show: "percent" }
	},

	// THE PARTS, by ship and slot, the standard one first. Ids are unique across ships. Every pilot owns the standard parts.
	// Every part of a slot is worth the same, so any fit of the same levels adds up to the same total: 100 points at level 5.
	//   a point   1% thrust, top speed or turning; 2% range, less drag, fuel, chain or recharge; half a compact step. novac or pierce: 10, gemluck: 2.5;
	//             1% lighter (mass: -1). So a heavy part has less of a weakness, and a light one more
	//   level 1   0 points: a standard part adds nothing, the others take away as much as they add
	//   a level   nose 3, core 3, wings 6, engine 6, guns 2. The mounts' extra shots (at) are the same on every mount, and not counted
	//   level 2   a core adds 20 once (at): an orbiter slot is 10, and what is left goes into thrust and top speed. The Condor's cores
	//             all have one slot more, which its heavy frame gets for free
	//   legend    25 points more, with no weakness. The Nova Bolt (bolt) counts as those 25
	//   shape     a part's pixels change the hitbox too: 0.1 px bigger = -2 points, which compact evens out
	//   boons   what it adds at level 1, in boon levels (data/config/stats.js); a standard part adds nothing yet
	//   mass    how much heavier (or lighter, below 0) it makes the ship, in % of its frame's mass (physics.mass, data/config/game.js).
	//           A heavy ship picks up speed, brakes and changes direction slower, and coasts further; top speed and turning
	//           stay the same. Left out: 0, as on every standard part and main gun. It doesn't change with the part's level
	//   grow    boon levels added by each level after the first; without it the part has no levels
	//   at      { level: boons }: what it adds once, when it reaches that level
	//   its art is in data/parts-art.js, by its id
	//   weapon  a main gun (an id in weapons, data/config/weapons.js) flown instead of the ship's own. The ship keeps its own
	//           signature bolt, at its own speed and reach. NOVA LAUNCHER is left out: it fires nothing but signature bolts.
	//   about   what the numbers don't show, for the page
	//   bolts   on wings: the signature bolts the ship can save up, not counted in the points: they load at the same rate, more only
	//           lets you launch more at once. With 1 it hangs under the frame, and no missiles show
	//   gunAt   two guns on the wings' front edge, this many pixels out from the center line; [a, b]: four
	//   rackAt  the same for two bolt racks, each with a star on its tip
	//   bolt    the ship fires this gun's signature bolt (an id in weapons, data/config/weapons.js) instead of its own, with any main gun
	//   legend  a LEGENDARY part, made from this ship (its id): it can be bought once you have flown that ship from wave 1
	//           through wave 15. No weakness (compact makes up for the pixels its shape adds to the hitbox), and only legendMax of them fit at once
	//   guides  where trim and stripes go, when not where data/shipyard.js has them for this ship
	parts: {
		hull_sparrow: [
			{
				id: "nose_standard", slot: "nose", name: "STANDARD", standard: true,
				grow: { range: 2, gyro: 2 }
			},
			{
				id: "nose_needle", slot: "nose", name: "NEEDLE",
				mass: -2, boons: { range: 16, velocity: -10 }, grow: { range: 2, gyro: 2 },
				guides: { noseStripe: [6, 3] }
			},
			{
				id: "nose_hammer", slot: "nose", name: "HAMMER",
				mass: 4, boons: { chain: 20, range: -12, compact: 3 }, grow: { engine: 2, velocity: 1 },
				guides: { noseStripe: [1, 8] }
			},
			{
				id: "nose_wraith", slot: "nose", name: "WRAITH", legend: "hull_glider",
				about: "DEEP-FIELD SCANNER",
				mass: -2, boons: { range: 20, gyro: 8, gemluck: 2, compact: 1 }, grow: { range: 2, gyro: 2 },
				guides: { noseStripe: [7, 3] }
			},
			{
				id: "core_standard", slot: "core", name: "STANDARD", standard: true,
				grow: { engine: 1, velocity: 2 }, at: { 2: { orbslot: 1, engine: 5, velocity: 5 } }
			},
			{
				id: "core_reactor", slot: "core", name: "REACTOR",
				mass: 1, boons: { engine: 10, range: -18 }, grow: { engine: 2, velocity: 1 }, at: { 2: { engine: 10, velocity: 10 } }
			},
			{
				id: "core_charged", slot: "core", name: "CHARGED",
				mass: 2, boons: { novac: 1, velocity: -8 }, grow: { engine: 2, velocity: 1 }, at: { 2: { orbslot: 2 } }
			},
			{
				id: "core_plated", slot: "core", name: "PLATED",
				mass: 4, boons: { compact: 5, velocity: -6 }, grow: { engine: 2, gyro: 1 }, at: { 2: { orbslot: 2 } }
			},
			{
				id: "core_pulse", slot: "core", name: "PULSE", legend: "hull_wisp",
				about: "CHARGE REACTOR",
				boons: { novac: 1, engine: 15 }, grow: { engine: 2, velocity: 1 }, at: { 2: { orbslot: 1, engine: 5, velocity: 5 } }
			},
			{
				id: "core_aegis", slot: "core", name: "AEGIS", legend: "hull_bulwark",
				about: "SHIELD GENERATOR",
				boons: { recharge: 30, compact: 5 }, grow: { engine: 2, gyro: 1 }, at: { 2: { orbslot: 2 } }
			},
			{
				id: "wings_standard", slot: "wings", name: "STANDARD", standard: true,
				bolts: 2,
				grow: { gyro: 4, velocity: 2 }
			},
			{
				id: "wings_delta", slot: "wings", name: "DELTA",
				bolts: 1,
				mass: -4, boons: { velocity: 10, gyro: -14, compact: 1 }, grow: { velocity: 3, engine: 3 },
				guides: { edge: [[5, 9], [13, 19]], wing: [6, 13], tail: 19 }
			},
			{
				id: "wings_strike", slot: "wings", name: "STRIKE",
				bolts: 1,
				mass: 3, boons: { gyro: 12, velocity: -9, compact: 3 }, grow: { gyro: 2, engine: 2, velocity: 2 },
				guides: { edge: [[5, 9], [6, 9], [12, 14], [13, 15]], wing: [6, 13], tail: 19 }
			},
			{
				id: "wings_stealth", slot: "wings", name: "STEALTH",
				bolts: 2,
				mass: -2, boons: { glide: 16, gyro: -10 }, grow: { gyro: 3, velocity: 3 },
				guides: { edge: [[5, 11], [12, 16], [13, 17]], wing: [6, 13], tail: 18 }
			},
			{
				id: "wings_harbinger", slot: "wings", name: "HARBINGER", legend: "hull_harbinger",
				bolts: 2,
				about: "PHASE VANES",
				mass: -2, boons: { gyro: 15, glide: 16, compact: -1 }, grow: { gyro: 4, velocity: 2 },
				guides: { edge: [[6, 14], [8, 13], [13, 9]], wing: [6, 13], tail: 19, wingStripes: [2, 5] }
			},
			{
				id: "engine_standard", slot: "engine", name: "STANDARD", standard: true,
				grow: { engine: 4, velocity: 2 }
			},
			{
				id: "engine_twin", slot: "engine", name: "TWIN",
				mass: 3, boons: { engine: 12, fuel: -18 }, grow: { engine: 3, velocity: 3 },
				guides: { tailStripe: [19, 5] }
			},
			{
				id: "engine_long", slot: "engine", name: "LONG TAIL",
				mass: 2, boons: { fuel: 12, engine: -4 }, grow: { velocity: 4, engine: 2 },
				guides: { tailStripe: [19, 5] }
			},
			{
				id: "engine_comet", slot: "engine", name: "COMET", legend: "hull_dart",
				about: "COMET DRIVE",
				mass: -3, boons: { engine: 15, velocity: 7, compact: 1 }, grow: { engine: 3, velocity: 3 },
				guides: { tailStripe: [19, 3] }
			},
			{
				id: "guns_standard", slot: "guns", name: "STANDARD", standard: true,
				grow: { range: 4 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } }
			},
			{
				id: "guns_close", slot: "guns", name: "CLOSE TWIN",
				mass: 1, boons: { gyro: 8, range: -14, compact: 2 }, grow: { gyro: 1, engine: 1 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
				gunAt: 2
			},
			{
				id: "guns_wing", slot: "guns", name: "WING TWIN",
				mass: 1, boons: { range: 16, gyro: -7, compact: 2 }, grow: { range: 2, engine: 1 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
				gunAt: 3
			},
			{
				id: "guns_starforge", slot: "guns", name: "STARFORGE", legend: "hull_hauler",
				about: "FOUR BARRELS IN TURN, SHOTS PASS MEDIUM METEORS",
				boons: { pierce: 1, chain: 30, compact: 4 }, grow: { range: 4 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
				gunAt: [2, 4]
			},
			{
				id: "guns_prime", slot: "guns", name: "PRIME", legend: "hull_arrow", bolt: "nova",
				about: "ITS SIGNATURE SHOT IS THE NOVA BOLT, WITH ANY MAIN GUN",
				boons: { compact: 2 }, grow: { range: 4 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
				rackAt: 3
			},
			{ id: "weapon_autocannon", slot: "weapon", name: "AUTOCANNON", standard: true, about: "+1 DAMAGE TO BOSSES AND ELITES, SEEKS" },
			{ id: "weapon_rapid", slot: "weapon", name: "RAPID BLASTER", weapon: "rapid", about: "FASTER THAN THE AUTOCANNON, LESS REACH, +1 DAMAGE TO BOSSES AND ELITES, SEEKS" },
			{ id: "weapon_twin", slot: "weapon", name: "TWIN LASER", weapon: "twin", about: "+1 DAMAGE UP CLOSE, +1 DAMAGE TO BOSSES AND ELITES, SEEKS" },
			{ id: "weapon_accelerator", slot: "weapon", name: "ACCELERATOR", weapon: "accelerator", about: "PIERCES ONE TARGET, SEEKS" },
			{ id: "weapon_repeater", slot: "weapon", name: "REPEATER", weapon: "repeater", about: "+1 DAMAGE TO BOSSES AND ELITES, SEEKS" },
			{ id: "weapon_mining", slot: "weapon", name: "MINING LASER", weapon: "mining", about: "CRUMBLES METEORS, MORE IRIDIUM FROM COMETS, SEEKS" },
			{ id: "weapon_hunter", slot: "weapon", name: "HUNTER CANNON", weapon: "hunter", about: "LIGHT AND QUICK, +1 DAMAGE TO BOSSES AND ELITES, SEEKS" },
			{ id: "weapon_nova", slot: "weapon", name: "NOVA CANNON", weapon: "nova", about: "+1 DAMAGE TO BOSSES AND ELITES, BURSTS, CRUMBLES METEORS, SEEKS" },
			{ id: "weapon_blaster", slot: "weapon", name: "BLASTER", weapon: "blaster", about: "PLAIN AND FAST" },
			{ id: "weapon_siege", slot: "weapon", name: "SIEGE CANNON", weapon: "siege", about: "+1 DAMAGE TO BOSSES AND ELITES, CRUMBLES METEORS, SEEKS" }
		],

		// THE CONDOR: the heavy frame. Its standard parts have art too: together they are its own sprite (ship_condor)
		hull_condor: [
			{
				id: "condor_nose_standard", slot: "nose", name: "STANDARD", standard: true,
				grow: { range: 2, gyro: 2 }
			},
			{
				id: "condor_nose_lance", slot: "nose", name: "LANCE",
				mass: 1, boons: { range: 20, velocity: -9, compact: 1 }, grow: { range: 2, gyro: 2 },
				guides: { noseStripe: [8, 4] }
			},
			{
				id: "condor_nose_crusher", slot: "nose", name: "RAM",
				mass: 4, boons: { chain: 20, range: -12, compact: 2 }, grow: { engine: 2, gyro: 1 },
				guides: { noseStripe: [4, 8] }
			},
			{
				id: "condor_nose_wraith", slot: "nose", name: "WRAITH", legend: "hull_glider",
				about: "DEEP-FIELD SCANNER",
				mass: -2, boons: { range: 20, gyro: 8, gemluck: 2, compact: 2 }, grow: { range: 2, gyro: 2 },
				guides: { noseStripe: [8, 4] }
			},
			{
				id: "condor_core_standard", slot: "core", name: "STANDARD", standard: true,
				grow: { engine: 2, velocity: 1 }, at: { 2: { orbslot: 2, engine: 5, velocity: 5 } }
			},
			{
				id: "condor_core_reactor", slot: "core", name: "REACTOR",
				mass: 1, boons: { engine: 10, range: -18 }, grow: { engine: 2, velocity: 1 }, at: { 2: { orbslot: 1, engine: 10, velocity: 10 } }
			},
			{
				id: "condor_core_magazine", slot: "core", name: "MAGAZINE",
				mass: 2, boons: { novac: 1, velocity: -8 }, grow: { engine: 2, velocity: 1 }, at: { 2: { orbslot: 3 } }
			},
			{
				id: "condor_core_citadel", slot: "core", name: "CITADEL",
				mass: 4, boons: { compact: 5, velocity: -6 }, grow: { engine: 2, gyro: 1 }, at: { 2: { orbslot: 3 } }
			},
			{
				id: "condor_core_pulse", slot: "core", name: "PULSE", legend: "hull_wisp",
				about: "CHARGE REACTOR",
				boons: { novac: 1, engine: 15 }, grow: { engine: 2, velocity: 1 }, at: { 2: { orbslot: 2, engine: 5, velocity: 5 } }
			},
			{
				id: "condor_core_aegis", slot: "core", name: "AEGIS", legend: "hull_bulwark",
				about: "SHIELD GENERATOR",
				boons: { recharge: 30, compact: 5 }, grow: { engine: 2, gyro: 1 }, at: { 2: { orbslot: 3 } }
			},
			{
				id: "condor_wings_standard", slot: "wings", name: "STANDARD", standard: true,
				bolts: 4,
				grow: { gyro: 4, velocity: 2 }
			},
			{
				id: "condor_wings_delta", slot: "wings", name: "DELTA",
				bolts: 2,
				mass: -4, boons: { velocity: 10, gyro: -14, compact: 1 }, grow: { velocity: 3, engine: 3 },
				guides: { edge: [[6, 12], [19, 31]], wing: [6, 19], tail: 32 }
			},
			{
				id: "condor_wings_talon", slot: "wings", name: "TALON",
				bolts: 2,
				mass: 3, boons: { gyro: 12, velocity: -9, compact: 1 }, grow: { gyro: 2, engine: 2, velocity: 2 },
				guides: { edge: [[8, 18], [16, 24]], wing: [9, 16], tip: 17, tail: 29 }
			},
			{
				id: "condor_wings_broad", slot: "wings", name: "BROAD",
				bolts: 4,
				mass: 2, boons: { glide: 16, velocity: -6, compact: -1 }, grow: { gyro: 3, engine: 2, velocity: 1 },
				guides: { edge: [[8, 15], [19, 18]], wing: [9, 17], tail: 27, wingStripes: [2, 6] }
			},
			{
				id: "condor_wings_harbinger", slot: "wings", name: "HARBINGER", legend: "hull_harbinger",
				bolts: 4,
				about: "PHASE VANES",
				mass: -2, boons: { gyro: 15, glide: 16, compact: -3 }, grow: { gyro: 4, velocity: 2 },
				guides: { edge: [[7, 21], [11, 18], [19, 10]], wing: [7, 19], tip: 15, tail: 29, wingStripes: [3, 7] }
			},
			{
				id: "condor_engine_standard", slot: "engine", name: "STANDARD", standard: true,
				grow: { engine: 4, velocity: 2 }
			},
			{
				id: "condor_engine_twin", slot: "engine", name: "TWIN",
				mass: 3, boons: { engine: 12, fuel: -18 }, grow: { engine: 3, velocity: 3 },
				guides: { tailStripe: [27, 8] }
			},
			{
				id: "condor_engine_haul", slot: "engine", name: "LONG HAUL",
				mass: 2, boons: { fuel: 12, engine: -4, compact: 2 }, grow: { velocity: 4, engine: 2 },
				guides: { tailStripe: [29, 9] }
			},
			{
				id: "condor_engine_comet", slot: "engine", name: "COMET", legend: "hull_dart",
				about: "COMET DRIVE",
				mass: -3, boons: { engine: 15, velocity: 7, compact: 1 }, grow: { engine: 3, velocity: 3 },
				guides: { tailStripe: [26, 4] }
			},
			{
				id: "condor_guns_standard", slot: "guns", name: "STANDARD", standard: true,
				grow: { range: 4 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } }
			},
			{
				id: "condor_guns_close", slot: "guns", name: "CLOSE TWIN",
				mass: 1, boons: { gyro: 8, range: -14, compact: 1 }, grow: { gyro: 1, engine: 1 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
				gunAt: 3
			},
			{
				id: "condor_guns_wing", slot: "guns", name: "WING TWIN",
				mass: 1, boons: { range: 16, gyro: -7, compact: 1 }, grow: { range: 2, engine: 1 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
				gunAt: 5
			},
			{
				id: "condor_guns_starforge", slot: "guns", name: "STARFORGE", legend: "hull_hauler",
				about: "FOUR BARRELS IN TURN, SHOTS PASS MEDIUM METEORS",
				boons: { pierce: 1, chain: 30, compact: 3 }, grow: { range: 4 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
				gunAt: [3, 5]
			},
			{
				id: "condor_guns_prime", slot: "guns", name: "PRIME", legend: "hull_arrow", bolt: "nova",
				about: "ITS SIGNATURE SHOT IS THE NOVA BOLT, WITH ANY MAIN GUN",
				boons: { compact: 1 }, grow: { range: 4 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
				rackAt: 5
			},
			{ id: "condor_weapon_siege", slot: "weapon", name: "SIEGE CANNON", standard: true, about: "ROUNDS +1 TO BOSSES AND ELITES, CRUMBLES METEORS, SEEKS" },
			{ id: "condor_weapon_autocannon", slot: "weapon", name: "AUTOCANNON", weapon: "autocannon", about: "ROUNDS +1 TO BOSSES AND ELITES, SEEKS" },
			{ id: "condor_weapon_rapid", slot: "weapon", name: "RAPID BLASTER", weapon: "rapid", about: "FASTER THAN THE AUTOCANNON, LESS REACH, ROUNDS +1 TO BOSSES AND ELITES, SEEKS" },
			{ id: "condor_weapon_twin", slot: "weapon", name: "TWIN LASER", weapon: "twin", about: "+1 DAMAGE UP CLOSE, ROUNDS +1 TO BOSSES AND ELITES, SEEKS" },
			{ id: "condor_weapon_accelerator", slot: "weapon", name: "ACCELERATOR", weapon: "accelerator", about: "PIERCES ONE TARGET, SEEKS" },
			{ id: "condor_weapon_repeater", slot: "weapon", name: "REPEATER", weapon: "repeater", about: "ROUNDS +1 TO BOSSES AND ELITES, SEEKS" },
			{ id: "condor_weapon_mining", slot: "weapon", name: "MINING LASER", weapon: "mining", about: "CRUMBLES METEORS, MORE IRIDIUM FROM COMETS, SEEKS" },
			{ id: "condor_weapon_hunter", slot: "weapon", name: "HUNTER CANNON", weapon: "hunter", about: "LIGHT AND QUICK, ROUNDS +1 TO BOSSES AND ELITES, SEEKS" },
			{ id: "condor_weapon_nova", slot: "weapon", name: "NOVA CANNON", weapon: "nova", about: "ROUNDS +1 TO BOSSES AND ELITES, BURSTS, CRUMBLES METEORS, SEEKS" },
			{ id: "condor_weapon_blaster", slot: "weapon", name: "BLASTER", weapon: "blaster", about: "PLAIN AND FAST" }
		]
	}
};
