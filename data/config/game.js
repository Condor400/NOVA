"use strict";
/* =====================================================================
   NOVA CONFIG: GAME
   Size on screen (pixelScale and the other scales), graphics, controls,
   flight physics, the player, the expedition, the pulsar and the economy.
   ===================================================================== */
// the currency's name, everywhere the game shows it (code and saves still call it "gems" inside)
const CURRENCY = "IRIDIUM";

Object.assign(NOVA_CONFIG, {
	// ===================================================================
	// DEVICE SCALING
	// pixelScale is the one number to change for size on screen.
	// The size of ONE game pixel, in screen points (css px). Lower = smaller
	// sprites and a bigger field; higher = bigger sprites and a smaller
	// field. Best values on iPad are multiples of 0.5 (1, 1.5, 2): a 2x iPad
	// display has 2 device pixels per point, so these keep edges sharp.
	// ===================================================================
	pixelScale: 1.8,

	// Duo inner display: use this scale when the window's short side
	// falls within duoScreen (screen points). Rechecked on resize.
	// Lower = smaller ships and a bigger field.
	pixelScaleDuo: 1.5,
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
	// FLIGHT AND PLAYER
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
	//   * Rated power is an independent stat. Legacy powerSpeed is a fallback.
	//   * Drag affects flight resistance only. topSpeed governs powered cruise.
	//   * Profiles use forward, lateral and reverse force multipliers.
	physics: {
		on: true,
		c: 500,
		hz: 120,
		gravity: { boss: .35, hunter: .6, enemy: .55, elite: .2, enemyShot: .5, binary: .65 },
		maxShotLife: 4,
		projectiles: { relativistic: true, inherit: 1, fixedRange: true, drag: 0, gravity: 1, collisionStep: 3 },
		powerSpeed: 90,
		taper: 0.15,
		dragLin: 0.09,
		dragQuad: 0.0032,
		overDrag: 1.1,
		blend: 30,
		regen: 0.15,
		regenRef: 18000, // game energy units per reserve unit (legacy fuel tank scale)
		energy: {
			on: true,
			forceCost: 65,       // energy per unit of thrust impulse, including stationary/lateral thrust
			driveEfficiency: .8, // base conversion efficiency; multiplied by the hull stat, capped below 1
			maxEfficiency: .95,
			reactorIdle: .42,    // share of the existing fuelRegen rating at zero engine load
			reactorLoaded: .075, // share at full engine load
			// Absolute EU per activation; no continuous drain. Decoys, beacons and allies keep their existing resource rules.
			abilities: { on: true, gap: 5, reserveFloor: .1, rewardMul: .5,
				costs: { nova: 26000, warp: 22000, storm: 28000, lance: 24000, arc: 32000, drive: 30000, stasis: 32000, overdrive: 20000 } },
			weapons: { on: true, roundCost: 4000, boltCost: 10000, speedWeight: .5, damageWeight: .15, reserveFloor: .1, overdriveMul: .65, retry: .12 },
		},
		profiles: {
			light: { push: 1, turn: 1.35, reverse: 1.75 },
			standard: { push: 1, turn: 1.20, reverse: 1.65 },
			heavy: { push: 1, turn: 1.05, reverse: 1.40 },
		},
		mass: { light: 1.1, standard: 1.25, heavy: 1.5 }, // by hull class (shipIds); ships[].mass overrides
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
	// EXPEDITION: sectors, missions and the pulsar
	// ===================================================================
	// a run is an expedition of this many sectors: beating the boss of the last one is a win, and the depot after it
	// offers GO HOME or a MISSION. Keep it a multiple of the boss cycle, so it ends on the Harrow.
	// dive: how many more sectors a mission lasts. Beating the boss of its last one completes the game: the run ends there
	//   and everything is banked. The missions and the ship parts they pay: data/config/salvage.js.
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
	// ECONOMY: currency, Pilot Rank and card rarity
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
});
