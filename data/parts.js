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
	// id: a class in ENEMY_DATA.orbiters (data/enemies.js); ship: the ship you must have built first
	orbiterPrice: 1,
	orbiters: [
		{ id: "shield1", name: "SHIELD", max: 1, about: "RECHARGES YOUR SHIELD AND BLOCKS ONE HIT" },      // max: this many on a ship at once
		{ id: "attack1", name: "ATTACK", ship: "hull_dart", about: "SHOOTS ALIENS AND BLOCKS ONE HIT" },
		{ id: "breaker1", name: "BREAKER", ship: "hull_hauler", about: "SHOOTS METEORS AND BLOCKS ONE HIT" }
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
	//   a point   1% thrust, top speed or turning; 2% range, less drag, fuel, chain or recharge; half a compact step. novac or pierce: 10, gemluck: 2.5
	//   level 1   0 points: a standard part adds nothing, the others take away as much as they add
	//   a level   nose 3, core 3, wings 6, engine 6, guns 2. The mounts' extra shots (at) are the same on every mount, and not counted
	//   level 2   a core adds 20 once (at): an orbiter slot is 10, and what is left goes into thrust and top speed. The Condor's cores
	//             all have one slot more, which its heavy frame gets for free
	//   legend    25 points more, with no weakness. The Nova Bolt (bolt) counts as those 25
	//   shape     a part's pixels change the hitbox too: 0.1 px bigger = -2 points, which compact evens out
	//   boons   what it adds at level 1, in boon levels (data/config.js, section 2); a standard part adds nothing yet
	//   grow    boon levels added by each level after the first; without it the part has no levels
	//   at      { level: boons }: what it adds once, when it reaches that level
	//   plain, fine  its art, laid over the ship from row "at" (0 = the top): plain on the normal sprite, which also sets the
	//           hitbox, engines and guns; fine on the one with 3 x 3 dots a pixel. A standard part without art is cut from the ship's own sprite.
	//   weapon  a main gun (an id in weapons, data/config.js) flown instead of the ship's own. The ship keeps its own
	//           signature bolt, at its own speed and reach. NOVA LAUNCHER is left out: it fires nothing but signature bolts.
	//   about   what the numbers don't show, for the page
	//   bolts   on wings: the signature bolts the ship can save up, not counted in the points: they load at the same rate, more only
	//           lets you launch more at once. With 1 it hangs under the frame, and no missiles show
	//   gunAt   two guns on the wings' front edge, this many pixels out from the center line; [a, b]: four
	//   rackAt  the same for two bolt racks, each with a star on its tip
	//   bolt    the ship fires this gun's signature bolt (an id in weapons, data/config.js) instead of its own, with any main gun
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
				boons: { range: 16, velocity: -8 }, grow: { range: 2, gyro: 2 },
				guides: { noseStripe: [6, 3] },
				plain: { at: 0, rows: [
					"....W....",
					"....C....",
					"...WCD..."
				] },
				fine: { at: 0, rows: [
					".............1.............",
					"............1c6............",
					"............1c6............",
					"............1c6............",
					"............1C6............",
					"............1C6............",
					"...........12346...........",
					"..........1223446..........",
					"..........2233344.........."
				] }
			},
			{
				id: "nose_hammer", slot: "nose", name: "HAMMER",
				boons: { chain: 20, range: -20, compact: 3 }, grow: { engine: 2, velocity: 1 },
				guides: { noseStripe: [1, 8] },
				plain: { at: 0, rows: [
					"..WAAMD..",
					"...AGD...",
					"...AGD..."
				] },
				fine: { at: 0, rows: [
					"......112222333444456......",
					"......118222333444856......",
					"......118222333444856......",
					"......448555666777889......",
					".........122888446.........",
					".........127cCC846.........",
					".........127cCe846.........",
					"..........27cde84..........",
					"..........27cef84.........."
				] }
			},
			{
				id: "nose_wraith", slot: "nose", name: "WRAITH", legend: "hull_glider",
				about: "DEEP-FIELD SCANNER",
				boons: { range: 24, gyro: 8, gemluck: 2, compact: 1 }, grow: { range: 2, gyro: 2 },
				guides: { noseStripe: [7, 3] },
				plain: { at: 0, rows: [
					"....C....",
					"...AMD...",
					"...MCD..."
				] },
				fine: { at: 0, rows: [
					".............C.............",
					".........C...C...C.........",
					".........3...2...4.........",
					".........3..134..6.........",
					".........3..136..6.........",
					".........3..8884.6.........",
					".........331c1C646.........",
					".........351CCd656.........",
					".........353345566........."
				] }
			},
			{
				id: "core_standard", slot: "core", name: "STANDARD", standard: true,
				grow: { engine: 1, velocity: 2 }, at: { 2: { orbslot: 1, engine: 5, velocity: 5 } }
			},
			{
				id: "core_reactor", slot: "core", name: "REACTOR",
				boons: { engine: 10, range: -20 }, grow: { engine: 2, velocity: 1 }, at: { 2: { engine: 10, velocity: 10 } },
				plain: { at: 3, rows: [
					"...ACM...",
					"...CWc...",
					"...McM..."
				] },
				fine: { at: 9, rows: [
					".........128888846.........",
					"........1288ccC8846........",
					"........188ccCCC886........",
					"........18ccC1CCC86........",
					"........18cC111Cd86........",
					"........18CCC1Cdd86........",
					"........288CCCdd887........",
					"........2388Cdd8857........",
					".........238888857........."
				] }
			},
			{
				id: "core_charged", slot: "core", name: "CHARGED",
				boons: { novac: 1, velocity: -10 }, grow: { engine: 2, velocity: 1 }, at: { 2: { orbslot: 2 } },
				plain: { at: 3, rows: [
					"...ABD...",
					"...WBb...",
					"...MbM..."
				] },
				fine: { at: 9, rows: [
					".........1bVVVVVx6.........",
					"........1bVvvVVwwx6........",
					"........1bVvvVVwwx6........",
					"........1bVvvVVwwx6........",
					"........1bVvvVVwwx6........",
					"........1bVvvVVwwx6........",
					"........23bVVVVwx57........",
					"........233bVVVx557........",
					".........23bbbbb57........."
				] }
			},
			{
				id: "core_plated", slot: "core", name: "PLATED",
				boons: { compact: 5, velocity: -10 }, grow: { engine: 2, gyro: 1 }, at: { 2: { orbslot: 2 } },
				plain: { at: 3, rows: [
					"...WAD...",
					"...ACD...",
					"...AMD..."
				] },
				fine: { at: 9, rows: [
					".........122333446.........",
					"........17723334776........",
					"........11177377446........",
					"........12211734446........",
					"........12223c34446........",
					"........72223c34447........",
					"........17734C45777........",
					"........21177477557........",
					".........231174557........."
				] }
			},
			{
				id: "core_pulse", slot: "core", name: "PULSE", legend: "hull_wisp",
				about: "CHARGE REACTOR",
				boons: { novac: 1, engine: 15 }, grow: { engine: 2, velocity: 1 }, at: { 2: { orbslot: 1, engine: 5, velocity: 5 } },
				plain: { at: 3, rows: [
					"...MBD...",
					"...BWb...",
					"...MbD..."
				] },
				fine: { at: 8, rows: [
					"............222............",
					"..........228v844..........",
					".........288bwb884.........",
					".........28wVVVw84.........",
					"........28bVvvvVb86........",
					"........2vvVv1vVvv6........",
					"........28bVvvvVb86........",
					".........48wVVVw86.........",
					".........488bwb886.........",
					"..........448v866..........",
					"............666............"
				] }
			},
			{
				id: "core_aegis", slot: "core", name: "AEGIS", legend: "hull_bulwark",
				about: "SHIELD GENERATOR",
				boons: { recharge: 30, compact: 5 }, grow: { engine: 2, gyro: 1 }, at: { 2: { orbslot: 2 } },
				plain: { at: 3, rows: [
					"...AAM...",
					"..AMMDD..",
					"...MDD..."
				] },
				fine: { at: 9, rows: [
					"........11112223333........",
					"........111148422223.......",
					".......112248o853357.......",
					".......11448oOO85557.......",
					".......13338oOp85557.......",
					".......12228oOp83337.......",
					".......132328O834657.......",
					"........12554846667........",
					".........155666777........."
				] }
			},
			{
				id: "wings_standard", slot: "wings", name: "STANDARD", standard: true,
				bolts: 2,
				grow: { gyro: 4, velocity: 2 }
			},
			{
				id: "wings_delta", slot: "wings", name: "DELTA",
				bolts: 1,
				boons: { velocity: 14, gyro: -14, compact: 1 }, grow: { velocity: 3, engine: 3 },
				guides: { edge: [[5, 9], [13, 19]], wing: [6, 13], tail: 19 },
				plain: { at: 3, rows: [
					"..W...D..",
					".WA...MD.",
					"WAM...MMD",
					"AK.....DK",
					"K.......K"
				] },
				fine: { at: 9, rows: [
					".........111133333.........",
					".......1344447777773.......",
					".......3444447777777.......",
					"......144444477777773......",
					".....23555555888888844.....",
					"....1355555558888888643....",
					"...123459999999999985443...",
					"..12344966666999999955443..",
					"..23388666666999999988444..",
					".1334556666669999999665443.",
					"3348588.............9968588",
					"33855.................66888",
					"33558.................96688",
					"8358...................9689",
					".88.....................99."
				] }
			},
			{
				id: "wings_strike", slot: "wings", name: "STRIKE",
				bolts: 1,
				boons: { gyro: 12, velocity: -12, compact: 3 }, grow: { gyro: 2, engine: 2, velocity: 2 },
				guides: { edge: [[5, 9], [6, 9], [12, 14], [13, 15]], wing: [6, 13], tail: 19 },
				plain: { at: 3, rows: [
					".WA...MD.",
					"WAM...MMD",
					"KKM...MKK",
					"..A...D..",
					".KK...KK."
				] },
				fine: { at: 9, rows: [
					".......1111113333333.......",
					"......144444477777773......",
					".....12444444777777743.....",
					".....23444444777777744.....",
					"...125355555588888884643...",
					"..12344555555888888855443..",
					"112344499999999999995554433",
					"334488866666699999998885588",
					"334855566666699999996668588",
					"835555566666699999996666689",
					".....88999999999999999.....",
					".....3566.........9975.....",
					"....35599.........99775....",
					"....98899.........99889....",
					".....9999.........9999....."
				] }
			},
			{
				id: "wings_stealth", slot: "wings", name: "STEALTH",
				bolts: 2,
				boons: { glide: 16, gyro: -8 }, grow: { gyro: 3, velocity: 3 },
				guides: { edge: [[5, 11], [12, 16], [13, 17]], wing: [6, 13], tail: 18 },
				plain: { at: 4, rows: [
					"AWA...MDD",
					"AAD...DDD",
					"AK.....DK"
				] },
				fine: { at: 11, rows: [
					"........11111333333........",
					"......134444477777773......",
					".....12444444777777743.....",
					"33.123545555588888876443.33",
					"331254455555588888885574366",
					"332354455999999999885574466",
					"333458859666699999988875466",
					"334485596666699999996685566",
					"36558.869.........999.96666",
					"6888...9...........9...9996"
				] }
			},
			{
				id: "wings_harbinger", slot: "wings", name: "HARBINGER", legend: "hull_harbinger",
				bolts: 2,
				about: "PHASE VANES",
				boons: { gyro: 15, glide: 20, compact: -1 }, grow: { gyro: 4, velocity: 2 },
				guides: { edge: [[6, 14], [8, 13], [13, 9]], wing: [6, 13], tail: 19, wingStripes: [2, 5] },
				plain: { at: 3, rows: [
					"A.......D",
					"BM.....Mb",
					".BA...Mb.",
					"..M...D..",
					".K.....K."
				] },
				fine: { at: 9, rows: [
					"2.........................3",
					"2V.......................w7",
					"2V.......................x7",
					"2422...................3357",
					".3VVV322222.....333334wwx8.",
					"..5Vw533334.....444446bx6..",
					"..35VVV2444.....5555wwx68..",
					"...35555557.....66666668...",
					"....3555557.....6666668....",
					".....555557.....666666.....",
					".......4457.....6655.......",
					".....446888.....999755.....",
					"....4b68...........97x5....",
					"...4b88.............99x5...",
					"..b88.................99x..",
					".48.....................95."
				] }
			},
			{
				id: "engine_standard", slot: "engine", name: "STANDARD", standard: true,
				grow: { engine: 4, velocity: 2 }
			},
			{
				id: "engine_twin", slot: "engine", name: "TWIN",
				boons: { engine: 12, fuel: -24 }, grow: { engine: 3, velocity: 3 },
				guides: { tailStripe: [19, 5] },
				plain: { at: 6, rows: [
					"...MKM...",
					"...MKM...",
					"...E.E..."
				] },
				fine: { at: 18, rows: [
					".........233444557.........",
					"........24557424557........",
					"........24557424557........",
					"........24557624557........",
					"........24557624557........",
					"........2pop7.2pop7........",
					".........pop...pop.........",
					".........pOp...pOp.........",
					".........qpq...qpq........."
				] }
			},
			{
				id: "engine_long", slot: "engine", name: "LONG TAIL",
				boons: { fuel: 12, engine: -6 }, grow: { velocity: 4, engine: 2 },
				guides: { tailStripe: [19, 5] },
				plain: { at: 6, rows: [
					"...MDK...",
					"...KEK...",
					"....E...."
				] },
				fine: { at: 18, rows: [
					".........233444557.........",
					"........92334445579........",
					"...........23457...........",
					"...........56789...........",
					"...........23857...........",
					"...........2pop7...........",
					"............pop............",
					"............pOp............",
					"............qpq............"
				] }
			},
			{
				id: "engine_comet", slot: "engine", name: "COMET", legend: "hull_dart",
				about: "COMET DRIVE",
				boons: { engine: 15, velocity: 10, compact: 1 }, grow: { engine: 3, velocity: 3 },
				guides: { tailStripe: [19, 3] },
				plain: { at: 6, rows: [
					"..AMDMM..",
					"..EMKDE..",
					"....E...."
				] },
				fine: { at: 18, rows: [
					"........14228C84415........",
					".......136338C855247.......",
					"......1246138d8572355......",
					"......8888138d8579999......",
					"......1246.13457.3357......",
					".......pop.14567.pop.......",
					".......pOp..pop..pOp.......",
					".......qpq..pOp..qpq.......",
					"............qpq............"
				] }
			},
			{
				id: "guns_standard", slot: "guns", name: "STANDARD", standard: true,
				grow: { range: 4 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } }
			},
			{
				id: "guns_close", slot: "guns", name: "CLOSE TWIN",
				boons: { gyro: 8, range: -16, compact: 2 }, grow: { gyro: 1, engine: 1 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
				gunAt: 2
			},
			{
				id: "guns_wing", slot: "guns", name: "WING TWIN",
				boons: { range: 16, gyro: -8, compact: 2 }, grow: { range: 2, engine: 1 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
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
			{ id: "weapon_rapid", slot: "weapon", name: "RAPID BLASTER", weapon: "rapid", about: "VERY FAST, SHORT REACH" },
			{ id: "weapon_twin", slot: "weapon", name: "TWIN LASER", weapon: "twin", about: "+1 DAMAGE UP CLOSE" },
			{ id: "weapon_accelerator", slot: "weapon", name: "ACCELERATOR", weapon: "accelerator", about: "PIERCES ONE TARGET, SEEKS" },
			{ id: "weapon_repeater", slot: "weapon", name: "REPEATER", weapon: "repeater", about: "+1 DAMAGE TO BOSSES AND ELITES, SEEKS" },
			{ id: "weapon_mining", slot: "weapon", name: "MINING LASER", weapon: "mining", about: "CRUMBLES METEORS, MORE IRIDIUM FROM COMETS, SEEKS" },
			{ id: "weapon_hunter", slot: "weapon", name: "HUNTER CANNON", weapon: "hunter", about: "LIGHT AND QUICK" },
			{ id: "weapon_nova", slot: "weapon", name: "NOVA CANNON", weapon: "nova", about: "+1 DAMAGE TO BOSSES AND ELITES, BURSTS, CRUMBLES METEORS, SEEKS" },
			{ id: "weapon_blaster", slot: "weapon", name: "BLASTER", weapon: "blaster", about: "PLAIN AND FAST" },
			{ id: "weapon_siege", slot: "weapon", name: "SIEGE CANNON", weapon: "siege", about: "+1 DAMAGE TO BOSSES AND ELITES, CRUMBLES METEORS, SEEKS" }
		],

		// THE CONDOR: the heavy frame. Its standard parts have art too: together they are its own sprite (ship_condor)
		hull_condor: [
			{
				id: "condor_nose_standard", slot: "nose", name: "STANDARD", standard: true,
				grow: { range: 2, gyro: 2 },
				plain: { at: 0, rows: [
					"......M......",
					"......M......",
					".....AMM....."
				] },
				fine: { at: 0, rows: [
					"...................2...................",
					"...................14..................",
					"..................136..................",
					".................18884.................",
					".................12346.................",
					"................1223444................",
					"................1223446................",
					"...............122333444...............",
					"...............133444556..............."
				] }
			},
			{
				id: "condor_nose_lance", slot: "nose", name: "LANCE",
				boons: { range: 20, velocity: -10, compact: 1 }, grow: { range: 2, gyro: 2 },
				guides: { noseStripe: [8, 4] },
				plain: { at: 0, rows: [
					"......C......",
					".....MCD.....",
					".....ACD.....",
					".....D.D....."
				] },
				fine: { at: 0, rows: [
					"..................8C8..................",
					"...............33.8C8.44...............",
					"...............36.8C8.67...............",
					"...............36.8C8.67...............",
					"...............36.8d8.67...............",
					"...............36.8d8.67...............",
					"...............36.8d8.67...............",
					"...............3111d3347...............",
					"...............133444554...............",
					"...............36.....77...............",
					"..............36.......64..............",
					"..............36.......77.............."
				] }
			},
			{
				id: "condor_nose_crusher", slot: "nose", name: "RAM",
				boons: { chain: 20, range: -20, compact: 2 }, grow: { engine: 2, gyro: 1 },
				guides: { noseStripe: [4, 8] },
				plain: { at: 0, rows: [
					".....AMM.....",
					"....MMDDD....",
					"....DMMDK...."
				] },
				fine: { at: 0, rows: [
					"................1111223................",
					"..............11226664423..............",
					"............112223666344423............",
					"...........12777736663888843...........",
					"...........12222236663444447...........",
					"...........14444456665666667...........",
					"...........66623334445556777...........",
					"............68.244455666889............",
					"............68.255666778.99............"
				] }
			},
			{
				id: "condor_nose_wraith", slot: "nose", name: "WRAITH", legend: "hull_glider",
				about: "DEEP-FIELD SCANNER",
				boons: { range: 24, gyro: 8, gemluck: 2, compact: 2 }, grow: { range: 2, gyro: 2 },
				guides: { noseStripe: [8, 4] },
				plain: { at: 0, rows: [
					"......C......",
					"....M.A.D....",
					"....MAMMD....",
					"....MMCMD...."
				] },
				fine: { at: 0, rows: [
					".............C.....C.....C.............",
					".............3.....C.....4.............",
					".............3....134....6.............",
					".............3....136....6.............",
					".............33...136...46.............",
					".............35..18884..56.............",
					".............35..1c1C6..56.............",
					".............35.12cCd44.56.............",
					".............35122CCd44456.............",
					".............3432288844456.............",
					".............3553344455666............."
				] }
			},
			{
				id: "condor_core_standard", slot: "core", name: "STANDARD", standard: true,
				grow: { engine: 2, velocity: 1 }, at: { 2: { orbslot: 2, engine: 5, velocity: 5 } },
				plain: { at: 3, rows: [
					".....MDD.....",
					".....McD.....",
					".....MDM.....",
					".....AAM.....",
					".....MAD.....",
					".....AMD.....",
					"......M......"
				] },
				fine: { at: 9, rows: [
					"...............118888834...............",
					"...............128ccC846...............",
					"...............128cCd846...............",
					"...............128cCd8444..............",
					"..............1228cde8446..............",
					"..............1228cde8446..............",
					"..............1228cde8446..............",
					"..............12288888446..............",
					"..............12223334446..............",
					"..............11122223336..............",
					"..............11334444553..............",
					"..............13341244558..............",
					"..............13341244558..............",
					"..............11341245586..............",
					"..............11341245586..............",
					"..............12132345846..............",
					"...............121344586...............",
					"...............121445846...............",
					"................1217846................",
					".................13456................."
				] }
			},
			{
				id: "condor_core_reactor", slot: "core", name: "REACTOR",
				boons: { engine: 10, range: -20 }, grow: { engine: 2, velocity: 1 }, at: { 2: { orbslot: 1, engine: 10, velocity: 10 } },
				plain: { at: 3, rows: [
					".....MDD.....",
					".....MDM.....",
					".....ACD.....",
					".....CAc.....",
					".....cCc.....",
					".....MDM.....",
					"......M......"
				] },
				fine: { at: 9, rows: [
					"...............118888834...............",
					"...............128ccC846...............",
					"...............128cde846...............",
					"...............128cde8444..............",
					"..............12288888446..............",
					"..............12223334446..............",
					"..............12223334446..............",
					"..............1233ddd8846..............",
					"..............133dCCCd886..............",
					"..............13dCCCCCd86..............",
					"..............3dCCcccCCd6..............",
					"..............3dCCc1cCCd6..............",
					"..............3dCCcccCCd6..............",
					"..............18dCCCCCd66..............",
					"..............188dCCCd666..............",
					"..............1288ddd6646..............",
					"...............122666446...............",
					"...............122333446...............",
					"................1223446................",
					".................13456................."
				] }
			},
			{
				id: "condor_core_magazine", slot: "core", name: "MAGAZINE",
				boons: { novac: 1, velocity: -10 }, grow: { engine: 2, velocity: 1 }, at: { 2: { orbslot: 3 } },
				plain: { at: 3, rows: [
					".....MDD.....",
					".....MDD.....",
					".....MMM.....",
					".....BDb.....",
					".....BDb.....",
					".....DGK.....",
					"......M......"
				] },
				fine: { at: 9, rows: [
					"...............118888834...............",
					"...............128ccC846...............",
					"...............128cCd846...............",
					"...............128cde8444..............",
					"..............1228cde8446..............",
					"..............12288888446..............",
					"..............12223334446..............",
					"..............66666666666..............",
					"..............6vvvv7VVVV8..............",
					"..............6vwww7bbbb8..............",
					"..............67777777778..............",
					"..............6vvvv7VVVV8..............",
					"..............1vwww7bbbb8..............",
					"..............16777777786..............",
					"..............1vvvv7VVVV6..............",
					"..............1vwww7bbbb6..............",
					"...............677777778...............",
					"...............688888888...............",
					"................1223446................",
					".................13456................."
				] }
			},
			{
				id: "condor_core_citadel", slot: "core", name: "CITADEL",
				boons: { compact: 5, velocity: -10 }, grow: { engine: 2, gyro: 1 }, at: { 2: { orbslot: 3 } },
				plain: { at: 3, rows: [
					".....WDM.....",
					"....AADMM....",
					"....AADMM....",
					"....AAAMM....",
					"....AMMMD....",
					"....AMMMD....",
					"......MD....."
				] },
				fine: { at: 9, rows: [
					"...............111222333...............",
					"...............122888445...............",
					".............111228C844534.............",
					"............1333128C8455554............",
					"............1111128C8452228............",
					"...........13122128C84533554...........",
					"...........13122128C84533558...........",
					"...........11222418885333328...........",
					"...........11444412345555558...........",
					"...........13333312345555558...........",
					"...........12222212345333338...........",
					"...........12333512345444468...........",
					"...........13233512345444658...........",
					"...........13233512345444658...........",
					"...........13255541354666658...........",
					"............133334135455558............",
					".............1333313555558.............",
					"..............15331355558..............",
					"................13145578...............",
					".................15678................."
				] }
			},
			{
				id: "condor_core_pulse", slot: "core", name: "PULSE", legend: "hull_wisp",
				about: "CHARGE REACTOR",
				boons: { novac: 1, engine: 15 }, grow: { engine: 2, velocity: 1 }, at: { 2: { orbslot: 2, engine: 5, velocity: 5 } },
				plain: { at: 3, rows: [
					".....MCD.....",
					".....MDM.....",
					".....MBD.....",
					"....BBBbD....",
					"....MBbbD....",
					".....MbD.....",
					"......M......"
				] },
				fine: { at: 9, rows: [
					"...............118888834...............",
					"...............128ccC846...............",
					"...............128cde846...............",
					"...............128cde8444..............",
					"..............12288888446..............",
					"..............12222224446..............",
					"..............12228v84446..............",
					"..............128bbbbb846..............",
					"..............28bwwwwwb84..............",
					"..............2bwwVVVwwb4..............",
					".............28bwVvvvVwb86.............",
					".............2vvwVv1vVwvv6.............",
					".............28bwVvvvVwb86.............",
					"..............4bwwVVVwwb6..............",
					"..............48bwwwwwb86..............",
					"..............148bbbbb866..............",
					"...............1448v8666...............",
					"...............122666446...............",
					"................1223446................",
					".................13456................."
				] }
			},
			{
				id: "condor_core_aegis", slot: "core", name: "AEGIS", legend: "hull_bulwark",
				about: "SHIELD GENERATOR",
				boons: { recharge: 30, compact: 5 }, grow: { engine: 2, gyro: 1 }, at: { 2: { orbslot: 3 } },
				plain: { at: 3, rows: [
					".....MCD.....",
					"....WAMMM....",
					"....WAAMM....",
					"....AMMDM....",
					"....AMMDM....",
					"....AMMMD....",
					".....MDD....."
				] },
				fine: { at: 9, rows: [
					"...............118888834...............",
					"...............128ccC846...............",
					"...............128cde846...............",
					"...............128cde8444..............",
					"..............12288888446..............",
					"............111112222233333............",
					"............1111114442222223...........",
					"...........11222244443333357...........",
					"...........11222244845333357...........",
					"...........11222448o84333357...........",
					"...........1144448oOO8555557...........",
					"...........1333338oOp8555557...........",
					"...........1222228oOp8333337...........",
					"...........12333548O84444467...........",
					"...........12333544844444467...........",
					"...........13233324443444657...........",
					"...........13233354444444657...........",
					"............125555444666667............",
					".............1555666667777.............",
					".................13456................."
				] }
			},
			{
				id: "condor_wings_standard", slot: "wings", name: "STANDARD", standard: true,
				bolts: 4,
				grow: { gyro: 4, velocity: 2 },
				plain: { at: 4, rows: [
					"....M...M....",
					"....DD.DK....",
					"...MMMDMMM...",
					"..AMMMDMMDM..",
					".AMMDMDDDMDM.",
					"MMMDMMDDDDMDM",
					"MDMDDD.DDDMDD",
					"DDDD.....KDKK"
				] },
				fine: { at: 11, rows: [
					"............5555.......6666............",
					"............OOo7.......7oOO............",
					"...........5pOO7.......7OOp6...........",
					"...........5ppO7.......7Opp8...........",
					"...........56667.......77778...........",
					"...........56667.......77778...........",
					"..........257777222.333888883..........",
					".........2444444446.5555555553.........",
					"........24444444446.55555555553........",
					"........21184244446.55555359227........",
					".......213842444446.555555359323.......",
					"......2128424444446.5555554359323......",
					".....24138424744446.55555855593453.....",
					"....241284244744446.555558543593253....",
					"...3512852347555557.6666668543693264...",
					"...3128523457555557.6666668644369328...",
					"..31338233475555557.66666668544394424..",
					".355585234575555557.666666686445696664.",
					"3555852334755555557.8666666685443696664",
					"355582334575555557...666666686444396668",
					"355582334755555557...866666668444596668",
					"35588523475557777.....88886668445699668",
					"6666666445577.............8866557777777",
					".6777785577.................8866888889.",
					"..6888877.....................8899999.."
				] }
			},
			{
				id: "condor_wings_delta", slot: "wings", name: "DELTA",
				bolts: 2,
				boons: { velocity: 14, gyro: -14, compact: 1 }, grow: { velocity: 3, engine: 3 },
				guides: { edge: [[6, 12], [19, 31]], wing: [6, 19], tail: 32 },
				plain: { at: 4, rows: [
					"....AMDMM....",
					"...AMMDMDM...",
					"...MMMDDDM...",
					"..AMAMDDMDM..",
					".ADMMMDDMDDM.",
					".MMMMMDDMMDM.",
					"MDDDDD.DDDDKD",
					"DDDDD...KKKKK"
				] },
				fine: { at: 11, rows: [
					".............222222.333333.............",
					"............2444446.5555553............",
					"............2444446.5555557............",
					"...........21144446.55555223...........",
					"..........213484446.555595323..........",
					"..........213844446.555559447..........",
					".........2134844446.5555595323.........",
					"........21238444446.55555594323........",
					"........21348444446.55555595447........",
					".......313582225557.666633396324.......",
					".......123823345557.666644439432.......",
					"......3135823345557.6666444596344......",
					".....31238233345557.66664444394324.....",
					".....12385344455557.66665555669432.....",
					"....313583444455557.666665555496344....",
					"...3123853444555557.6666655556694324...",
					"...1235834444555557.6666655555496332...",
					"..31238534444555557.66666555556694344..",
					".313385344444555557.666665555554694424.",
					".355585344444555557.666665555556696668.",
					"3555854666666655577.8866677777775696664",
					"37777777777775557.....86668888888888888",
					"3777777777777577.......8868888888888888",
					"35555777777777...........88888888866668",
					".3777.............................8888."
				] }
			},
			{
				id: "condor_wings_talon", slot: "wings", name: "TALON",
				bolts: 2,
				boons: { gyro: 12, velocity: -12, compact: 1 }, grow: { gyro: 2, engine: 2, velocity: 2 },
				guides: { edge: [[8, 18], [16, 24]], wing: [9, 16], tip: 17, tail: 29 },
				plain: { at: 4, rows: [
					"A...M...M...M",
					"M...D...K...M",
					"M..MMMMMMM..D",
					"MMAMDMDMDMMMD",
					"MMMDMMDDDDMMD",
					"MMMDMD.DDDMDD",
					"MMDDMD.DDKDDD"
				] },
				fine: { at: 11, rows: [
					".2..........5555.......6666..........3.",
					".2..........OOo7.......7oOO..........6.",
					".22........5pOO7.......7OOp6........36.",
					"235........5ppO7.......7Opp8........443",
					"235........56667.......77778........446",
					"235........56667.......77778........446",
					"235........57777.......88888........446",
					"2332......222222222.333333333......3446",
					"3446.....2444444446.5555555553.....5557",
					"3486....24444444446.55555555553....5957",
					"3486..2242244444446.5555555533533..5957",
					"3486.24423448444446.55555595543553.5957",
					"3486244234448444446.5555559554435535957",
					"3484342334484444446.5555555955443545957",
					"3484623345585555557.6666666966444355957",
					"3484623345855555557.6666666696444555957",
					"3484623332855555557.6666666693444555957",
					"3484624444855555557.8666666695555555957",
					".34465555585555557...66666669666667557.",
					".34635555585555557...86666669666668557.",
					".346.377558555557.....866666966888.557.",
					".346....37855557.......86666988....757.",
					"..3........3777.........8888........7..",
					"..4.................................8.."
				] }
			},
			{
				id: "condor_wings_broad", slot: "wings", name: "BROAD",
				bolts: 4,
				boons: { glide: 16, velocity: -8, compact: -1 }, grow: { gyro: 3, engine: 2, velocity: 1 },
				guides: { edge: [[8, 15], [19, 18]], wing: [9, 17], tail: 27, wingStripes: [2, 6] },
				plain: { at: 4, rows: [
					"....M...M....",
					"M.AMDMMDKDM.D",
					"MAMAMMDMMMDMD",
					"DDDDDMDDDDKDD",
					"DMDMDMDDDDDDD",
					"M..MMD.DDD..D",
					"....DD.KD...."
				] },
				fine: { at: 11, rows: [
					"............5555.......6666............",
					"............OOo7.......7oOO............",
					"...........5pOO7.......7OOp6...........",
					"...........5ppO7.......7Opp8...........",
					"44.........56667222.33377778.........55",
					"46.....222256667446.555777783333.....67",
					"46..222444457777446.555888885555333..67",
					"4622447444444444446.5555555555558553367",
					"4611117111144444446.5555555522228222267",
					"4633337333314444446.5555555244448444467",
					"4655557555555555557.6666666666668666667",
					"4688887888888555557.6666669999998999967",
					"4655557555555555557.6666666666668666667",
					"4644447444444555557.6666665555558555567",
					"4675547655556555557.6666666666678766867",
					"46.3775546666555557.6666667777766888.67",
					"46....3775555555557.6666666666888....67",
					"46.......3555555557.8666666668.......77",
					"4.........35555557...66666668.........7",
					"...........3555557...8666668...........",
					"............37777.....88888............"
				] }
			},
			{
				id: "condor_wings_harbinger", slot: "wings", name: "HARBINGER", legend: "hull_harbinger",
				bolts: 4,
				about: "PHASE VANES",
				boons: { gyro: 15, glide: 20, compact: -3 }, grow: { gyro: 4, velocity: 2 },
				guides: { edge: [[7, 21], [11, 18], [19, 10]], wing: [7, 19], tip: 15, tail: 29, wingStripes: [3, 7] },
				plain: { at: 4, rows: [
					"B...........b",
					"MM.........MD",
					".BMAA...MMDb.",
					".MBMM...MMbK.",
					"..MMMD.MDDD..",
					"...MMD.MDD...",
					"..DDK...KDD..",
					".D.........K."
				] },
				fine: { at: 10, rows: [
					"2.....................................3",
					"22...................................37",
					"2V...................................w7",
					"2V2.................................3x7",
					"2VV.................................wx7",
					"24V22.............................33x57",
					".2VV42...........................35wx7.",
					".3Vb5533.......................4466bx8.",
					".35VV5553.....................4666wx68.",
					"..35VV55522222...........33333666wx68..",
					"..35VwVV52333433.......44444456wwbx68..",
					"...35VwwV2333455333.4446644445wbbx68...",
					"....35VbbV233455557.666664445wxxx68....",
					"....355555238455557.666664945666668....",
					".....35555248455557.66666595566668.....",
					".....35555558555557.66666696666668.....",
					"......3555558555557.6666669666668......",
					".......375558555557.666666966688.......",
					".........3558555557.6666669668.........",
					"..........444455557.666665555..........",
					"........44668866688.99777977755........",
					".......466668.488.....999.977775.......",
					".....4bb6688...............9977xx5.....",
					"....4b6888...................9997x5....",
					"..4b888.........................999x5..",
					".488...............................995."
				] }
			},
			{
				id: "condor_engine_standard", slot: "engine", name: "STANDARD", standard: true,
				grow: { engine: 4, velocity: 2 },
				plain: { at: 9, rows: [
					".....M.D.....",
					".....MKD.....",
					"......E......"
				] },
				fine: { at: 24, rows: [
					"..............34445556667..............",
					"..............35556667779..............",
					"..............35558887779..............",
					"..............33358887449..............",
					"..............33558887569..............",
					"..............33558887569..............",
					"..............33558887569..............",
					"..............33558887669..............",
					"...............355888779...............",
					"................36pop89................",
					"..................pOp..................",
					"..................qOq.................."
				] }
			},
			{
				id: "condor_engine_twin", slot: "engine", name: "TWIN",
				boons: { engine: 12, fuel: -24 }, grow: { engine: 3, velocity: 3 },
				guides: { tailStripe: [27, 8] },
				plain: { at: 8, rows: [
					"....A...D....",
					"....MD.MD....",
					"....MD.MK....",
					"....E...E...."
				] },
				fine: { at: 24, rows: [
					"..............55566666777..............",
					"............112234777123345............",
					"............134457777345568............",
					"...........13345577773445665...........",
					"...........13345577773445668...........",
					"...........13345577773445668...........",
					"...........18888878884999998...........",
					"............13457.....34568............",
					"............13457.....34568............",
					"............14567.....45678............",
					".............pop.......pop.............",
					".............pOp.......pOp.............",
					".............qOq.......qOq............."
				] }
			},
			{
				id: "condor_engine_haul", slot: "engine", name: "LONG HAUL",
				boons: { fuel: 12, engine: -6, compact: 2 }, grow: { velocity: 4, engine: 2 },
				guides: { tailStripe: [29, 9] },
				plain: { at: 8, rows: [
					"...WA...MD...",
					"...AMD.DDD...",
					"...AMDDDDD...",
					"...WMMDDMD...",
					"......E......"
				] },
				fine: { at: 24, rows: [
					"...........11234445556612345...........",
					"...........12346556667723457...........",
					"..........1233465566677234455..........",
					"..........1888885566677999997..........",
					"..........1233465566677234457..........",
					"..........1233465566677234457..........",
					"..........1233465566677234457..........",
					"..........1233465566677234457..........",
					"..........1888883556779999997..........",
					"..........1233463556779234457..........",
					"...........12346366788933457...........",
					"...........1356...pop...3467...........",
					"..................pOp..................",
					"..................qOq.................."
				] }
			},
			{
				id: "condor_engine_comet", slot: "engine", name: "COMET", legend: "hull_dart",
				about: "COMET DRIVE",
				boons: { engine: 15, velocity: 10, compact: 1 }, grow: { engine: 3, velocity: 3 },
				guides: { tailStripe: [26, 4] },
				plain: { at: 8, rows: [
					"....M...M....",
					"...MDM.DMD...",
					"...MDMDDMD...",
					"...ME.E.ED..."
				] },
				fine: { at: 24, rows: [
					"............1243338C8555135............",
					"...........12464448C86662355...........",
					"..........123464448C866623455..........",
					"..........123464448C866623457..........",
					"..........888882448d866899999..........",
					"..........123462448d866823457..........",
					"..........123462448d866823457..........",
					"..........123462448d866823457..........",
					"..........88888.2445566899999..........",
					"..........12346.2556778.33457..........",
					"...........pop....pop....pop...........",
					"...........pOp....pOp....pOp...........",
					"...........qpq....qpq....qpq..........."
				] }
			},
			{
				id: "condor_guns_standard", slot: "guns", name: "STANDARD", standard: true,
				grow: { range: 4 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } }
			},
			{
				id: "condor_guns_close", slot: "guns", name: "CLOSE TWIN",
				boons: { gyro: 8, range: -16, compact: 1 }, grow: { gyro: 1, engine: 1 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
				gunAt: 3
			},
			{
				id: "condor_guns_wing", slot: "guns", name: "WING TWIN",
				boons: { range: 16, gyro: -8, compact: 1 }, grow: { range: 2, engine: 1 }, at: { 3: { barrel: 1 }, 5: { barrel: 1 } },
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
			{ id: "condor_weapon_siege", slot: "weapon", name: "SIEGE CANNON", standard: true, about: "+1 DAMAGE TO BOSSES AND ELITES, CRUMBLES METEORS, SEEKS" },
			{ id: "condor_weapon_autocannon", slot: "weapon", name: "AUTOCANNON", weapon: "autocannon", about: "+1 DAMAGE TO BOSSES AND ELITES, SEEKS" },
			{ id: "condor_weapon_rapid", slot: "weapon", name: "RAPID BLASTER", weapon: "rapid", about: "VERY FAST, SHORT REACH" },
			{ id: "condor_weapon_twin", slot: "weapon", name: "TWIN LASER", weapon: "twin", about: "+1 DAMAGE UP CLOSE" },
			{ id: "condor_weapon_accelerator", slot: "weapon", name: "ACCELERATOR", weapon: "accelerator", about: "PIERCES ONE TARGET, SEEKS" },
			{ id: "condor_weapon_repeater", slot: "weapon", name: "REPEATER", weapon: "repeater", about: "+1 DAMAGE TO BOSSES AND ELITES, SEEKS" },
			{ id: "condor_weapon_mining", slot: "weapon", name: "MINING LASER", weapon: "mining", about: "CRUMBLES METEORS, MORE IRIDIUM FROM COMETS, SEEKS" },
			{ id: "condor_weapon_hunter", slot: "weapon", name: "HUNTER CANNON", weapon: "hunter", about: "LIGHT AND QUICK" },
			{ id: "condor_weapon_nova", slot: "weapon", name: "NOVA CANNON", weapon: "nova", about: "+1 DAMAGE TO BOSSES AND ELITES, BURSTS, CRUMBLES METEORS, SEEKS" },
			{ id: "condor_weapon_blaster", slot: "weapon", name: "BLASTER", weapon: "blaster", about: "PLAIN AND FAST" }
		]
	}
};
