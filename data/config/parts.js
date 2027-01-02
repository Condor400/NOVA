"use strict";
/* =====================================================================
   NOVA DATA: SHIP PARTS (Hangar, SHIPYARD tab, PARTS page)
   The parts the Sparrow and the Condor can be fitted with, their stats, prices and art. Each ship has its own.
   Legendary parts and alternate weapons are bought with iridium from the vault, and changed only
   between games. The code is in game/parts.js.
   ===================================================================== */
const SHIP_PARTS = {
	price: 1,                       // iridium for a part
	legendPrice: 1,                 // iridium for a legendary part, once it is unlocked
	legendMax: 2,                   // legendary parts fitted at once
	builds: 3,                      // saved builds

	// ORBITERS (the ORBS tab): bought once for every ship with parts, then fitted in the slots provided by the core (boon orbslot).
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
	// Each physical slot has a free standard part and one legendary alternative. There are no part levels.
	//   boons   fixed bonuses in boon levels (data/config/stats.js); core orbiter slots are available immediately
	//   mass    flat change to the ship's mass (physics.mass, data/config/game.js); below 0 makes it lighter.
	//           A heavy ship picks up speed, brakes and changes direction slower, and coasts further.
	//   its art is in data/parts-art.js, by its id
	//   weapon  a main gun (an id in weapons, data/config/weapons.js) flown instead of the ship's own. The ship keeps its own
	//           signature bolt, at its own speed and reach. NOVA LAUNCHER is left out: it fires nothing but signature bolts.
	//   about   what the numbers don't show, for the page
	//   gunAt   rounds leave from two guns on the wings' front edge, this many pixels out from the center line; [a, b]: four. No guns show
	//   bolt    the ship fires this gun's signature bolt (an id in weapons, data/config/weapons.js) instead of its own, with any main gun
	//   legend  a LEGENDARY part, made from this ship (its id): it can be bought once you have flown that ship from wave 1
	//           through wave 15. Only legendMax of them fit at once
	//   guides  where trim and stripes go, when not where data/shipyard.js has them for this ship
	parts: {
		hull_sparrow: [
			{
				id: "nose_standard", slot: "nose", name: "STANDARD", standard: true
			},
			{
				id: "nose_wraith", slot: "nose", name: "WRAITH", legend: "hull_glider",
				about: "DEEP-FIELD SCANNER",
				mass: -0.03, boons: { range: 13, gyro: 4, gemluck: 2, compact: 1 },
				guides: { noseStripe: [7, 3] }
			},
			{
				id: "core_standard", slot: "core", name: "STANDARD", standard: true,
				boons: { orbslot: 1 }
			},
			{
				id: "core_pulse", slot: "core", name: "PULSE", legend: "hull_wisp",
				about: "CHARGE REACTOR",
				boons: { novac: 1, engine: 15, orbslot: 1 }
			},
			{
				id: "wings_standard", slot: "wings", name: "STANDARD", standard: true
			},
			{
				id: "wings_harbinger", slot: "wings", name: "HARBINGER", legend: "hull_harbinger",
				about: "PHASE VANES",
				mass: -0.03, boons: { gyro: 10, glide: 12, compact: -1 },
				guides: { edge: [[6, 14], [8, 13], [13, 9]], wing: [6, 13], tail: 19, wingStripes: [2, 5] }
			},
			{
				id: "engine_standard", slot: "engine", name: "STANDARD", standard: true
			},
			{
				id: "engine_comet", slot: "engine", name: "COMET", legend: "hull_dart",
				about: "COMET DRIVE",
				mass: -0.04, boons: { engine: 13, velocity: 4, compact: 1 },
				guides: { tailStripe: [19, 3] }
			},
			{
				id: "guns_standard", slot: "guns", name: "STANDARD", standard: true
			},
			{
				id: "guns_prime", slot: "guns", name: "PRIME", legend: "hull_arrow", bolt: "nova",
				about: "ITS SIGNATURE SHOT IS THE NOVA BOLT, WITH ANY MAIN GUN"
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
				id: "condor_nose_standard", slot: "nose", name: "STANDARD", standard: true
			},
			{
				id: "condor_nose_wraith", slot: "nose", name: "WRAITH", legend: "hull_glider",
				about: "DEEP-FIELD SCANNER",
				mass: -0.03, boons: { range: 13, gyro: 4, gemluck: 2, compact: 2 },
				guides: { noseStripe: [8, 4] }
			},
			{
				id: "condor_core_standard", slot: "core", name: "STANDARD", standard: true,
				boons: { orbslot: 2 }
			},
			{
				id: "condor_core_pulse", slot: "core", name: "PULSE", legend: "hull_wisp",
				about: "CHARGE REACTOR",
				boons: { novac: 1, engine: 15, orbslot: 2 }
			},
			{
				id: "condor_wings_standard", slot: "wings", name: "STANDARD", standard: true
			},
			{
				id: "condor_wings_harbinger", slot: "wings", name: "HARBINGER", legend: "hull_harbinger",
				about: "PHASE VANES",
				mass: -0.03, boons: { gyro: 10, glide: 12, compact: -3 },
				guides: { edge: [[7, 21], [11, 18], [19, 10]], wing: [7, 19], tip: 15, tail: 29, wingStripes: [3, 7] }
			},
			{
				id: "condor_engine_standard", slot: "engine", name: "STANDARD", standard: true
			},
			{
				id: "condor_engine_comet", slot: "engine", name: "COMET", legend: "hull_dart",
				about: "COMET DRIVE",
				mass: -0.04, boons: { engine: 13, velocity: 4, compact: 1 },
				guides: { tailStripe: [26, 4] }
			},
			{
				id: "condor_guns_standard", slot: "guns", name: "STANDARD", standard: true
			},
			{
				id: "condor_guns_prime", slot: "guns", name: "PRIME", legend: "hull_arrow", bolt: "nova",
				about: "ITS SIGNATURE SHOT IS THE NOVA BOLT, WITH ANY MAIN GUN"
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
