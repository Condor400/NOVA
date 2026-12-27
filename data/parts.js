"use strict";
/* =====================================================================
   NOVA DATA: SHIP PARTS (Hangar, SHIPYARD tab, PARTS page)
   The parts the Sparrow can be fitted with, their stats, prices and art.
   Parts are bought and leveled with iridium from the vault, and changed only
   between games. The code is in game/parts.js.
   ===================================================================== */
const SHIP_PARTS = {
	ship: "hull_sparrow",
	price: 1,                       // iridium for a part
	levelPrice: 1,                  // iridium for each level after the first
	maxLevel: 5,
	builds: 3,                      // saved builds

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
		charges: { name: "CHARGES", show: "whole" },
		chargeNeed: { name: "CHARGE NEED", low: true, show: "whole" },
		shield: { name: "SHIELD", show: "yesno" },
		orbiterCooldown: { name: "ORBITER WAIT", low: true, show: "percent" }
	},

	// THE PARTS, by slot, the standard one first. Every pilot owns the standard parts.
	//   boons   what it adds at level 1, in boon levels (data/config.js, section 5); a standard part adds nothing yet
	//   grow    boon levels added by each level after the first; without it the part has no levels
	//   at      { level: boons }: what it adds once, when it reaches that level
	//   plain, fine  its art, laid over the ship from row "at" (0 = the top): plain on the 11 x 11 sprite, which also sets the
	//           hitbox, engines and guns; fine on the 33 x 33 one. Standard parts have none: they are cut from the ship's own sprite.
	//   weapon  a main gun (an id in weapons, data/config.js) flown instead of the ship's own. The ship keeps its own
	//           signature bolt, at its own speed and reach. NOVA LAUNCHER is left out: it fires nothing but signature bolts.
	//   about   what the numbers don't show, for the page
	//   gunAt   two guns on the wings' front edge, this many pixels out from the center line
	//   guides  where trim and stripes go, when not where data/shipyard.js has them for this ship
	parts: [
		{
			id: "nose_standard", slot: "nose", name: "STANDARD", standard: true,
			grow: { range: 4 }
		},
		{
			id: "nose_needle", slot: "nose", name: "NEEDLE",
			boons: { range: 20, gyro: -10 }, grow: { range: 4 },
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
			id: "nose_hammer", slot: "nose", name: "HAMMER",
			boons: { chain: 15, velocity: -8 }, grow: { chain: 4 },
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
			id: "core_standard", slot: "core", name: "STANDARD", standard: true,
			grow: { charging: 3 }, at: { 2: { shield: 1 } }
		},
		{
			id: "core_reactor", slot: "core", name: "REACTOR",
			boons: { charging: 15, fuel: -15 }, grow: { charging: 3 }, at: { 2: { shield: 1 } },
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
			id: "core_charged", slot: "core", name: "CHARGED",
			boons: { novac: 1 }, grow: { charging: 3 },
			plain: { at: 4, rows: [
				"....ABD....",
				"....WBb....",
				"....MbM...."
			] },
			fine: { at: 12, rows: [
				"............1bVVVVVx6............",
				"...........1bVvvVVwwx6...........",
				"...........1bVvvVVwwx6...........",
				"...........1bVvvVVwwx6...........",
				"...........1bVvvVVwwx6...........",
				"...........1bVvvVVwwx6...........",
				"...........23bVVVVwx57...........",
				"...........233bVVVx557...........",
				"............23bbbbb57............"
			] }
		},
		{
			id: "core_plated", slot: "core", name: "PLATED",
			boons: { recharge: 25, engine: -10 }, grow: { recharge: 4 }, at: { 2: { shield: 1 } },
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
			id: "wings_standard", slot: "wings", name: "STANDARD", standard: true,
			grow: { gyro: 4, brake: 4 }
		},
		{
			id: "wings_delta", slot: "wings", name: "DELTA",
			boons: { velocity: 12, gyro: -12 }, grow: { velocity: 4 },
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
			id: "wings_strike", slot: "wings", name: "STRIKE",
			boons: { brake: 25, gyro: 8, velocity: -6 }, grow: { brake: 4, gyro: 4 },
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
			id: "wings_stealth", slot: "wings", name: "STEALTH",
			boons: { glide: 25 }, grow: { glide: 4 },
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
			id: "engine_standard", slot: "engine", name: "STANDARD", standard: true,
			grow: { engine: 4, velocity: 4 }
		},
		{
			id: "engine_twin", slot: "engine", name: "TWIN",
			boons: { engine: 14, fuel: -15 }, grow: { engine: 4 },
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
			id: "engine_long", slot: "engine", name: "LONG TAIL",
			boons: { fuel: 30, refill: 10, engine: -12 }, grow: { fuel: 4, refill: 4 },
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
		},
		{
			id: "guns_standard", slot: "guns", name: "STANDARD", standard: true,
			grow: { rapid: 1, range: 3 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } }
		},
		{
			id: "guns_close", slot: "guns", name: "CLOSE TWIN",
			boons: { barrel: 1, range: -25 }, grow: { rapid: 2 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
			gunAt: 2
		},
		{
			id: "guns_wing", slot: "guns", name: "WING TWIN",
			boons: { range: 15, rapid: -5 }, grow: { range: 4 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
			gunAt: 3
		},
		{ id: "weapon_autocannon", slot: "weapon", name: "AUTOCANNON", standard: true, about: "+1 DAMAGE TO BOSSES AND ELITES, SEEKS" },
		{ id: "weapon_rapid", slot: "weapon", name: "RAPID BLASTER", weapon: "rapid", about: "VERY FAST, SHORT REACH" },
		{ id: "weapon_twin", slot: "weapon", name: "TWIN LASER", weapon: "twin", about: "+1 DAMAGE UP CLOSE" },
		{ id: "weapon_accelerator", slot: "weapon", name: "ACCELERATOR", weapon: "accelerator", about: "PIERCES ONE TARGET, SEEKS" },
		{ id: "weapon_repeater", slot: "weapon", name: "REPEATER", weapon: "repeater", about: "SLOW SHOTS, +1 DAMAGE TO BOSSES AND ELITES, SEEKS" },
		{ id: "weapon_mining", slot: "weapon", name: "MINING LASER", weapon: "mining", about: "CRUMBLES METEORS, MORE IRIDIUM FROM COMETS, SEEKS" },
		{ id: "weapon_hunter", slot: "weapon", name: "HUNTER CANNON", weapon: "hunter", about: "LIGHT AND QUICK" },
		{ id: "weapon_nova", slot: "weapon", name: "NOVA CANNON", weapon: "nova", about: "PIERCES ONE TARGET, CRUMBLES METEORS, SEEKS" },
		{ id: "weapon_blaster", slot: "weapon", name: "BLASTER", weapon: "blaster", about: "PLAIN AND FAST" }
	]
};
