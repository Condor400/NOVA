"use strict";
/* =====================================================================
   NOVA DATA: THE ALLIES (Hangar, SHIPYARD tab, tap the ally's pad)
   Ranks, signature bolts and looks of the WINGMAN and the GUNSHIP, by the id of
   their entry in "abilities" (data/config.js), which has how they fly and shoot.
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
	//   bolt    whose look, sound, trail and impact: an id in "bolts" or, for a ship gun's signature bolt, in "weapons" (data/config.js)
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
	// "shapeArt" (a slot left out has the standard part).
	shapes: {
		ship_wingman: [
			{ id: "own", name: "STANDARD" },
			{ id: "needle", name: "NEEDLE", parts: { nose: "shape_nose_needle", engine: "shape_engine_long" } },
			{ id: "delta", name: "DELTA", parts: { wings: "shape_wings_delta", engine: "shape_engine_twin" } },
			{ id: "strike", name: "STRIKE", parts: { wings: "shape_wings_strike", core: "shape_core_plated" } },
			{ id: "stealth", name: "STEALTH", parts: { nose: "shape_nose_needle", wings: "shape_wings_stealth" } },
			{ id: "hammer", name: "HAMMER", parts: { nose: "shape_nose_hammer", core: "shape_core_reactor", engine: "shape_engine_twin" } }
		]
	},

	// THE ART OF THE SHAPES, as big as the Wingman (11 x 11 pixels): Sparrow parts drawn a size larger than the player's.
	//   sprite  what the standard parts are cut from
	//   guides  where trim and stripes go, as in data/shipyard.js
	//   parts   as in data/parts.js, looks only: no stats, never bought
	shapeArt: {
		sprite: "ship_sparrowFleet",
		guides: { edge: [[6, 18], [16, 27]], wing: [6, 16], tip: 12, tail: 27, wingStripes: [3, 8], noseStripe: [5, 3], tailStripe: [27, 4] },
		parts: [
			{ id: "shape_nose_standard", slot: "nose", standard: true },
			{ id: "shape_core_standard", slot: "core", standard: true },
			{ id: "shape_wings_standard", slot: "wings", standard: true },
			{ id: "shape_engine_standard", slot: "engine", standard: true },
			{ id: "shape_guns_standard", slot: "guns", standard: true },
			{
				id: "shape_nose_needle", slot: "nose",
				guides: { noseStripe: [8, 3] },
				plain: { at: 0, rows: [
					".....W.....",
					".....C.....",
					"....WCD....",
					"....AGD...."
				] },
				fine: { at: 0, rows: [
					"................1................",
					"...............1c6...............",
					"...............1c6...............",
					"...............1c6...............",
					"...............1C6...............",
					"...............1C6...............",
					"...............1C6...............",
					"...............1C6...............",
					"..............12346..............",
					".............1223446.............",
					".............1223446.............",
					".............2233344............."
				] }
			},
			{
				id: "shape_nose_hammer", slot: "nose",
				guides: { noseStripe: [1, 8] },
				plain: { at: 1, rows: [
					"...WAAMD...",
					"....AGD....",
					"....AGD...."
				] },
				fine: { at: 0, rows: [
					".........112222333444456.........",
					".........118222333444856.........",
					".........118222333444856.........",
					".........118222333444856.........",
					".........448555666777889.........",
					"............122888446............",
					"............1228C8446............",
					"............127cCC846............",
					"............127cCe846............",
					".............27cde84.............",
					".............27cde84.............",
					".............27cef84............."
				] }
			},
			{
				id: "shape_core_reactor", slot: "core",
				plain: { at: 4, rows: [
					"....ACM....",
					"....CWc....",
					"....McM...."
				] },
				fine: { at: 12, rows: [
					"............128888846............",
					"...........1288ccC8846...........",
					"...........188ccCCC886...........",
					"...........18ccC1CCC86...........",
					"...........18cC111Cd86...........",
					"...........18CCC1Cdd86...........",
					"...........288CCCdd887...........",
					"...........2388Cdd8857...........",
					"............238888857............"
				] }
			},
			{
				id: "shape_core_plated", slot: "core",
				plain: { at: 4, rows: [
					"....WAD....",
					"....ACD....",
					"....AMD...."
				] },
				fine: { at: 12, rows: [
					"............122333446............",
					"...........17723334776...........",
					"...........11177377446...........",
					"...........12211734446...........",
					"...........12223c34446...........",
					"...........72223c34447...........",
					"...........17734C45777...........",
					"...........21177477557...........",
					"............231174557............"
				] }
			},
			{
				id: "shape_wings_delta", slot: "wings",
				guides: { edge: [[5, 12], [16, 24]], wing: [6, 16], tail: 24 },
				plain: { at: 4, rows: [
					"...W...D...",
					"..WA...MD..",
					".WAM...MMD.",
					"WAMM...MMDK",
					"AMK.....KDK",
					".K.......K."
				] },
				fine: { at: 12, rows: [
					"............111133333............",
					"...........13333777773...........",
					"..........1344447777773..........",
					".........134444477777773.........",
					"........12444444777777743........",
					".......1234455558888877443.......",
					"......123555555588888886443......",
					".....12354555555888888856443.....",
					"....1253445999999999998554743....",
					"...123544896666699999998557443...",
					"..12335885666666999999968874443..",
					".1233455556666669999999666754443.",
					"133348555899999999999999666854483",
					"334485588...............996685588",
					"3348558...................9668588",
					"338558.....................966888",
					"83558.......................96689",
					".888.........................999."
				] }
			},
			{
				id: "shape_wings_strike", slot: "wings",
				guides: { edge: [[5, 12], [6, 12], [14, 19], [16, 20]], wing: [6, 16], tail: 25 },
				plain: { at: 4, rows: [
					"..WA...MD..",
					".WAM...MMD.",
					"WAMM...MMDK",
					"KKKM...MKKK",
					"..WA...MD..",
					"..KK...KK.."
				] },
				fine: { at: 12, rows: [
					"..........1111113333333..........",
					".........133333377777773.........",
					"........12444444777777743........",
					".......1234444447777777443.......",
					"......123544444477777776443......",
					".....12353444444777777746443.....",
					"....1235345555558888888546443....",
					"..11233444555555888888855544433..",
					"112234444899999999999998555544433",
					"334448888566666699999996888855588",
					"334485555566666699999996666685588",
					"835555555566666699999996666666689",
					".8888855556666669999999666699999.",
					"......888899999999999999999......",
					".......35566.........99775.......",
					".....3355599.........9977755.....",
					".....9588899.........9988879.....",
					"......999999.........999999......"
				] }
			},
			{
				id: "shape_wings_stealth", slot: "wings",
				guides: { edge: [[5, 14], [14, 21], [16, 22]], wing: [6, 16], tail: 23 },
				plain: { at: 5, rows: [
					"A.WA...MD.D",
					"AWAD...DMDD",
					"AAD.....DDD",
					"AK.......DK"
				] },
				fine: { at: 14, rows: [
					"...........11111333333...........",
					".........113333377777733.........",
					"........12344444777777743........",
					".......1234444447777777443.......",
					".....11235445555888887764433.....",
					"33..1223534555558888887464443..33",
					"333125344455555588888885554743366",
					"334235444455999999999885555744466",
					"334345888459666699999985888754466",
					"334448555896666699999998666855466",
					"336885885566999999999996699688666",
					"365558..8569.........9969..966666",
					"68888....89...........99....99996"
				] }
			},
			{
				id: "shape_engine_twin", slot: "engine",
				guides: { tailStripe: [22, 5] },
				plain: { at: 7, rows: [
					"....MKM....",
					"....MKM....",
					"....EKE....",
					"....E.E...."
				] },
				fine: { at: 21, rows: [
					"............233444557............",
					"...........24557424557...........",
					"...........24557424557...........",
					"...........24557424557...........",
					"...........24557424557...........",
					"...........24557624557...........",
					"...........24557624557...........",
					"...........24557624557...........",
					"...........2pop7.2pop7...........",
					"............pop...pop............",
					"............pOp...pOp............",
					"............qpq...qpq............"
				] }
			},
			{
				id: "shape_engine_long", slot: "engine",
				guides: { tailStripe: [22, 5] },
				plain: { at: 7, rows: [
					"....MDK....",
					"....MDK....",
					"....KEK....",
					".....E....."
				] },
				fine: { at: 21, rows: [
					"............233444557............",
					"...........92334445579...........",
					".............2334557.............",
					"..............23457..............",
					"..............56789..............",
					"..............23857..............",
					"..............23857..............",
					"..............23857..............",
					"..............2pop7..............",
					"...............pop...............",
					"...............pOp...............",
					"...............qpq..............."
				] }
			}
		]
	}
};
