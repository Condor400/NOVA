"use strict";
/* =====================================================================
   NOVA DATA: THE ALLIES (Hangar, SHIPYARD tab, tap the ally's pad)
   Ranks, signature bolts and looks of the WINGMAN and the GUNSHIP, by the id of
   their entry in "abilities" (data/config/abilities.js), which has how they fly and shoot.
   An ally keeps its rank and bolts whichever ship it flies with. The code is in
   game/allies.js.
   ===================================================================== */
const ALLIES = {

	// RANK POINTS: for each alien, larva, fast meteor or boss it downs; for each other meteor it breaks; and for each
	// wave cleared after calling it in that wave
	points: { kill: 1, meteor: 0, wave: 5 },

	// THE RANKS, lowest first. Each adds a stripe (data/shipyard.js) and a small upgrade, on top of the ranks before it.
	//   points  rank points it takes, in all
	//   mods    added to the ally's own numbers: secs (how long it stays), recharge (s), shield (hits), sigEvery (shots
	//           from one signature bolt to the next)
	ranks: [
		{ points: 50, text: "STAYS 2 S LONGER", mods: { secs: 2 } },
		{ points: 150, text: "RECHARGES 10 S SOONER", mods: { recharge: -10 } },
		{ points: 350, text: "+1 SHIELD", mods: { shield: 1 } },
		{ points: 600, text: "BOLT 1 SHOT SOONER", mods: { sigEvery: -1 } }
	],

	// SIGNATURE BOLTS, bought once from the vault and picked between games. An ally flies with one.
	//   price   iridium (0: it comes with the ally)
	//   rank    free from this ally rank on
	//   bolt    whose look, sound, trail and impact: an id in "bolts" or, for a ship gun's signature bolt, in "weapons" (data/config/weapons.js)
	//   sig     every Nth shot is the bolt: +dmg, pierce (kills it flies through), speedMul, lifeMul, splash (px of blast), seek (as on
	//           a gun), crumble (chance that a broken meteor's piece breaks too), ring (as charged.ring on the REPEATER)
	bolts: {
		wing: [
			{ id: "skylark", name: "SKYLARK", price: 1, rank: 4, bolt: "autocannon", about: "TURNS TOWARD ITS TARGET",
				sig: { every: 5, dmg: 1, pierce: 0, speedMul: 1.1, lifeMul: 1.3, seek: { range: 150, turn: 2 } } },
			{ id: "hotRound", name: "HOT ROUND", price: 1, bolt: "rapid", about: "COMES OFTEN, HITS HARD",
				sig: { every: 4, dmg: 2, pierce: 0, speedMul: 1.35, lifeMul: 1.1 } },
			{ id: "overRail", name: "OVERCHARGED RAIL", price: 1, bolt: "accelerator", about: "FLIES THROUGH 3 KILLS",
				sig: { every: 6, dmg: 1, pierce: 3, speedMul: 1.3, lifeMul: 1.5, splash: 10 } }
		],
		gunship: [
			{ id: "flakShell", name: "FLAK SHELL", price: 0, bolt: "flakShell", about: "THE WIDEST BLAST",
				sig: { every: 4, dmg: 1, pierce: 0, speedMul: 1, lifeMul: 1.2, splash: 24 } },
			{ id: "magnetar", name: "MAGNETAR BURST", price: 1, bolt: "repeater", about: "A RING THAT SHOVES METEORS AND ALIENS AWAY",
				sig: { every: 4, dmg: 0, pierce: 0, speedMul: 0.9, lifeMul: 1.2, splash: 28, ring: { secs: 0.3, shove: 130, shoveSecs: 0.35, sound: "magnetarRing" } } },
			{ id: "coreDrill", name: "CORE DRILL", price: 1, bolt: "mining", about: "FLIES THROUGH 2 KILLS, CRUMBLES METEORS",
				sig: { every: 4, dmg: 1, pierce: 2, speedMul: 0.95, lifeMul: 1.3, splash: 12, crumble: 1 } }
		]
	},

	// SHAPES, by the ally's sprite: looks only, its hitbox stays the same. The first is its own sprite, the others are put together from
	// the Sparrow's parts (data/config/parts.js; a slot left out has the standard one).
	shapes: {
		ship_wingman: [
			{ id: "own", name: "STANDARD" },
			{ id: "needle", name: "NEEDLE", parts: { nose: "nose_needle", engine: "engine_long" } },
			{ id: "delta", name: "DELTA", parts: { wings: "wings_delta", engine: "engine_twin" } },
			{ id: "strike", name: "STRIKE", parts: { wings: "wings_strike", core: "core_plated" } },
			{ id: "stealth", name: "STEALTH", parts: { nose: "nose_needle", wings: "wings_stealth" } },
			{ id: "hammer", name: "HAMMER", parts: { nose: "nose_hammer", core: "core_reactor", engine: "engine_twin" } }
		]
	}
};
