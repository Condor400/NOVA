"use strict";
/* =====================================================================
   NOVA CONFIG: WEAPONS
   The guns with their signature bolts (weapons), bolts only allies fire
   (bolts), how bolts load and hang (sigMeter, wingBolts), flySoundMax,
   edgeWrapKeep and alphaSeek. How it all looks: weapon-effects.js.
   ===================================================================== */
Object.assign(NOVA_CONFIG, {
	// ===================================================================
	// WEAPONS: the main guns and their projectiles
	// A ship's `weapon` is its main gun. Gun stats (fire gap, speed, range,
	// damage, shots on screen) come from the ship's stats; the weapon
	// shapes them: count/spread make a fan (spread = its full width in radians; a fan takes the room of one shot), speedMul/lifeMul/gapMul scale
	// the stats, look picks how it is drawn (see looks). sound: what it
	// sounds like when it fires (a name from sounds.js).
	// To add a weapon type: add an entry here, then set weapon: "<id>" on a ship.
	// ===================================================================
	weapons: {
		//   speedMul / lifeMul / gapMul: x the ship's shotSpeed / shotLife / fireGap (balance 244: every gun's gapMul went up by 0.4, which is 0.1 s between shots)
		//   seek        { range px, turn rad/s, after, near }: shots turn toward the nearest raider, Flitter, comet, mini boss
		//               (a little weaker, see alphaSeek below) or boss in range. On the gun it covers every shot; inside charged it covers (or overrides)
		//               only the signature shot.
		//               range = how near the BOLT an enemy must be before it steers (not how far it flies)
		//               turnPer100 = degrees of turn per 100 px traveled (optional; overrides turn).
		//               turn = legacy radians per second; 1 = 57 degrees a second.
		//               afterPx = distance traveled before steering (optional; overrides after).
		//               near may use turnPer100 instead of turn: a replacement, not added to the normal turn.
		//               after = seconds it flies straight before it steers at all, so it doesn't curve into what is right beside the
		//                       ship. Leave it out (0) to steer at once. The signature bolts' are about 40 px of flight
		//               near  = { range px, turn rad/s }: optional. Once the bolt is this close it steers at this turn instead.
		//                       Its range is measured to the target's edge, so it works the same on a small alien and a boss;
		//                       the main range above is measured to the target's center
		// DEFAULTS (balance 251): every gun has the Blaster's stats and no traits, and every signature bolt the same rearm 2, speed and life
		//               x 1, dmg 1, pad 1 and no homing. Only a bolt's own effect (splash, push, ring, well, pierceHits, crumble, kinetic) sets it
		//               apart. They are to be built up again in the tuner, each gun within its own point cap (points in stats.js)
		//   (range = speed x life, so a fast bolt with a short life can still reach far)
		//   look: how the bolt is drawn (looks below)   sound: a name from sounds.js
		// Each gun lists name, look and sound, then its stats, then its charged bolt.
		// Traits (all optional):
		//   pierceHits  the bolt keeps going through this many kills (meteors or raiders)
		//   closeSecs + closeDmg   extra damage to raiders and bosses while the bolt is this young (point blank)
		//   heavyDmg    extra damage to bosses and elite raiders
		//   splash      px: every round bursts on what it hits. Medium meteors in it break (not the pieces of the meteor it
		//               just broke), other raiders in it take 1 damage
		//   burst + fx  a round's own impact: flash color, and its explosion (a block in sigFx below)
		//   crumble     chance a big or mid meteor it breaks also crumbles one piece
		//   gemBonus    chance a fast meteor it shoots down leaves one more iridium
		//   energyMul   multiplier on the round/bolt energy price (default 1); charged.energyMul is independent.
		//   inherit     optional velocity inheritance share (0–1); otherwise global default. Forward fire retains a separation floor.
		//   dragMul     multiplier on global projectile drag (default 1). maxLife caps flight seconds before toEdge exceptions.
		//   gravResist  gravity resist, -1 to 1: how a star or black hole bends the shot. 0 (left out) = as usual, 1 (heavy) = it flies
		//               straight, -1 (light) = it bends twice as much
		//   room        this many more of its normal rounds can be on screen than the ship's SHOTS stat
		//   alternate   px: shots leave from left and right of the nose in turn (on a sprite without gun muzzles)
		//   A ship sprite's N pixels are gun muzzles: with 2+ the gun fires from them in turn.
		//   charged     the gun's SIGNATURE BOLT. Hits on aliens and bosses load it (see sigMeter below), and a flick down on
		//               FIRE launches it from under a wing (see wingBolts below), left and right in turn.
		//                 rearm      least seconds to load one bolt at the base fire gap (a faster-firing ship loads faster)
		//                 only       true = the gun fires nothing but these bolts (no rearm or hits needed)
		//                 name       shown in the Hangar
		//                 look, sound, seek, crumble, gemBonus   used instead of the gun's
		//                 speedMul / lifeMul   x the gun's
		//                 dmg        extra damage to raiders and bosses
		//                 pierceHits kills it flies through
		//                 pad        px added to its hit size
		//                 burst      impact flash color
		//                 splash     px: medium meteors in it break, raiders in it take 1 damage; a piercing shot
		//                            splashes at every hit and flies on
		//                 ring       its splash is a magnetic ring instead, that runs out to the splash reach in secs. Its push
		//                            runs on with it. sound: as it bursts
		//                 push       knockback: px it throws back the meteors and aliens round its hit that it doesn't kill, over pushSecs (below).
		//                            They can't shoot while they slide, a Ravager's lunge is broken off, and one that hits a meteor is your
		//                            kill. Never toward your ship, never a boss or mini boss; big meteors go less far (pushShare in levels.js)
		//                 pushReach  px from the hit the push reaches. Left out, or less than its splash: as far as the splash
		//                 gravResist as on the gun (it doesn't take the gun's)
		//                 well       it pulls before its splash: for secs s it draws in medium meteors and aliens within reach px at up
		//                            to pull px/s (never onto your ship, and never a boss or its parts), then the splash goes off.
		//                            most = how many of them at once. sound: as it opens; pop: as it goes off
		//                 kinetic    launched while the ship flies at `speed` px/s or more (90% of the Comet's top speed), the bolt goes
		//                            off in a large explosion on anything it hits, larvae and fast meteors too: splash, push, pushReach
		//                            and fx are used instead of the bolt's own. sound: as it goes off; shake: px the screen shakes
		//                 toEdge     true = it always reaches the screen edge (see edgeWrapKeep below)
		//                 flySound   a longer sound started with the bolt; it always plays to its own end, so give
		//                            it a fade-out and about the flight's length; leave it out for none
		//                 fx         its trail + impact explosion: a block in sigFx below

		// BLASTER: a plain gun with no signature bolt
		blaster: {
			name: "BLASTER",
			look: "bolt",
			sound: "laserPulse",
			count: 1,
			spread: 0,
			speedMul: 1,
			lifeMul: 1,
			gapMul: 1.4
		},

		// COMET: a HOT ROUND from the wings, a long white-hot streak. Launched at the Comet's top speed it goes off in a large kinetic explosion (charged.kinetic)
		rapid: {
			name: "RAPID BLASTER",
			look: "needle",
			sound: "rapidBlaster",
			count: 1,
			spread: 0,
			speedMul: 1,
			lifeMul: 1,
			gapMul: 1.4,
			charged: {
				name: "HOT ROUND",
				look: "hotRound",
				sound: "hotRound",
				flySound: "flyHotRound",
				fx: "hotRound",
				burst: "#ffb43a",
				rearmHits: 3,
				overdriveGap: 2,
				speedMul: 1,
				lifeMul: 1,
				dmg: 1,
				pad: 1,
				toEdge: true,
				kinetic: { speed: 112, splash: 54, push: 34, pushReach: 82, fx: "kineticRound", sound: "kineticBlast", shake: 2.5 }
			}
		},

		// WRAITH: an OVERCHARGED RAIL from the wings that flies through several kills
		accelerator: {
			name: "ACCELERATOR",
			look: "rail",
			sound: "railPlasma",
			count: 1,
			spread: 0,
			speedMul: 1,
			lifeMul: 1,
			gapMul: 1.4,
			charged: {
				name: "OVERCHARGED RAIL",
				look: "overRail",
				sound: "overRail",
				flySound: "flyOverRail",
				fx: "overRail",
				burst: "#62eaff",
				rearmHits: 3,
				overdriveGap: 2,
				speedMul: 1,
				lifeMul: 1,
				dmg: 1,
				pierceHits: 3,
				pad: 1,
				toEdge: true,
				splash: 10
			}
		},

		// PULSE: a NOVA BOLT from the wings that explodes
		twin: {
			name: "TWIN LASER", inherit: 0.25,
			look: "laser",
			sound: "twinLaser",
			count: 1,
			spread: 0,
			speedMul: 1,
			lifeMul: 1,
			gapMul: 1.4,
			alternate: 2,
			charged: {
				name: "NOVA BOLT", inherit: 0.4,
				look: "novaBolt",
				sound: "novaBolt",
				fx: "novaBolt",
				burst: "#b48cff",
				rearmHits: 3,
				overdriveGap: 2,
				speedMul: 1,
				lifeMul: 1,
				dmg: 1,
				pierceHits: 2,
				pad: 1,
				toEdge: true,
				splash: 38,
				well: { secs: 0.22, reach: 58, pull: 230, most: 6, sound: "novaDraw", pop: "novaBlast" }
			}
		},

		// AEGIS: a MAGNETAR BURST from the wings: a small magnetar that bursts into a magnetic ring. The ring breaks small
		// meteors, hits aliens for 1 and shoves back what it doesn't kill
		repeater: {
			name: "REPEATER", inherit: 0.75,
			look: "slug",
			sound: "heavyPlasma",
			count: 1,
			spread: 0,
			speedMul: 1,
			lifeMul: 1,
			gapMul: 1.4,
			charged: {
				name: "MAGNETAR BURST",
				look: "magnetar",
				sound: "magnetar",
				flySound: "flyMagnetar",
				fx: "magnetar",
				burst: "#e09aff",
				rearmHits: 3,
				overdriveGap: 2,
				speedMul: 1,
				lifeMul: 1,
				dmg: 1,
				pad: 1,
				toEdge: true,
				splash: 24,
				push: 23,
				pushReach: 40,
				ring: { secs: 0.3, sound: "magnetarRing" }
			}
		},

		// NOVA PRIME: rounds of violet plasma, and a NOVA BOLT from the wings that sucks in
		// what is close for an instant, then explodes
		nova: {
			name: "NOVA CANNON",
			look: "novaPlasma",
			sound: "novaPlasma",
			count: 1,
			spread: 0,
			speedMul: 1,
			lifeMul: 1,
			gapMul: 1.5,
			burst: "#b060ff",
			fx: "novaPlasma",
			charged: {
				name: "NOVA BOLT", inherit: 0.4,
				look: "novaBolt",
				sound: "novaCannonGravity3",
				fx: "novaBolt",
				burst: "#b48cff",
				rearmHits: 6,
				overdriveGap: 4,
				speedMul: 1.3,
				lifeMul: 1,
				dmg: 2,
				pierceHits: 2,
				pad: 1,
				toEdge: true,
				splash: 38,
				well: { secs: 0.22, reach: 58, pull: 230, most: 6, sound: "novaDraw", pop: "novaBlast" }
			}
		},

		// the NOVA BOLT as a main gun: it fires nothing else (only: true). On no ship right now
		novabolt: {
			name: "NOVA LAUNCHER",
			look: "novaBolt",
			sound: "novaCannonGravity3",
			count: 1,
			spread: 0,
			speedMul: 1.6,
			lifeMul: 0.7,
			gapMul: 2.6,
			crumble: 0.25,
			charged: {
				name: "NOVA BOLT", inherit: 0.4,
				look: "novaBolt",
				sound: "novaCannonGravity3",
				fx: "novaBolt",
				burst: "#b48cff",
				only: true,
				speedMul: 1.4,
				lifeMul: 1.4,
				dmg: 1,
				pierceHits: 2,
				pad: 1.5,
				gravResist: 0.35,
				toEdge: true,
				splash: 38,
				well: { secs: 0.22, reach: 58, pull: 230, most: 6, sound: "novaDraw", pop: "novaBlast" },
				seek: { range: 180, turn: 1.6, after: 0.1, near: { range: 40, turn: 6 } }
			}
		},

		// SPARROW: short cyan laser bolts, and a SKYLARK (a bird of green light) from the wings
		autocannon: {
			name: "AUTOCANNON", inherit: 0.85,
			look: "autoLaser",
			sound: "autoPlasma",
			count: 1,
			spread: 0,
			speedMul: 1,
			lifeMul: 1,
			charged: {
				name: "SKYLARK",
				look: "skylark",
				sound: "skylark",
				flySound: "flySkylark2",
				fx: "skylark",
				burst: "#5dffb8",
				rearmHits: 8,
				overdriveGap: 4,
				speedMul: 1,
				lifeMul: 1,
				dmg: 2,
				pad: 1.5,
				toEdge: true
			}
		},

		// CONDOR: heavy rounds, and a THUNDERBIRD: a great bird of golden light that bursts
		siege: {
			name: "SIEGE CANNON", inherit: 1,
			look: "slug",
			sound: "heavyPlasma",
			count: 1,
			spread: 0,
			speedMul: 1,
			lifeMul: 1,
			gapMul: 1.4,
			charged: {
				name: "THUNDERBIRD",
				look: "thunderbird",
				sound: "thunderbird",
				flySound: "flyThunderbird",
				fx: "thunderbird",
				burst: "#ffc24a",
				rearmHits: 3,
				overdriveGap: 2,
				speedMul: 1,
				lifeMul: 1,
				dmg: 1,
				pad: 1,
				toEdge: true,
				splash: 20,
				push: 26,
				pushReach: 46
			}
		},

		// HARBINGER: light bolts, and a COLLAPSE BOLT from the wings that opens a small black hole
		// where it hits, which crushes what it draws in (charged.well)
		hunter: {
			name: "HUNTER CANNON",
			look: "bolt",
			sound: "laserPulse",
			count: 1,
			spread: 0,
			speedMul: 1,
			lifeMul: 1,
			gapMul: 1,
			charged: {
				name: "COLLAPSE BOLT",
				look: "collapse",
				sound: "collapseBolt",
				flySound: "flyCollapse",
				fx: "collapse",
				burst: "#d58cff",
				rearmHits: 3,
				overdriveGap: 2,
				speedMul: 1,
				lifeMul: 1,
				dmg: 1,
				pad: 1,
				toEdge: true,
				splash: 40,
				well: { secs: 0.8, reach: 74, pull: 100, most: 4, sound: "collapseOpen", pop: "collapsePop" }
			}
		},

		// STARFORGE: a CORE DRILL from the wings: bores through meteors and raiders and crumbles pieces
		mining: {
			name: "MINING LASER",
			look: "ore",
			sound: "miningLaser",
			count: 1,
			spread: 0,
			speedMul: 1,
			lifeMul: 1,
			gapMul: 1.5,
			charged: {
				name: "CORE DRILL",
				look: "drill",
				sound: "coreDrill",
				flySound: "flyCoreDrill",
				fx: "coreDrill",
				burst: "#ffcf5a",
				rearmHits: 3,
				overdriveGap: 2,
				speedMul: 1,
				lifeMul: 1,
				dmg: 1,
				pierceHits: 2,
				pad: 1,
				toEdge: true,
				splash: 12,
				push: 16,
				pushReach: 28,
				crumble: 1,
				gemBonus: 0.7
			}
		},
	},

	// SIGNATURE BOLTS NO SHIP CARRIES: an ally's bolt names one (data/config/allies.js), for its look, sound, trail and impact.
	// Its speed, range, damage and splash are the ally's own sig numbers
	bolts: {
		// GUNSHIP: a fat steel shell that bursts in a fireball
		flakShell: {
			name: "FLAK SHELL",
			look: "shell",
			sound: "flakShell",
			fx: "flakShell",
			burst: "#ff7a2a",
			pad: 1,
			gravResist: 0.35
		}
	},

	// SIGNATURE METER: rounds from the ship's own gun that hit an alien or a boss fill it, and a full one loads a signature bolt.
	// Loaded bolts hang under the wings, or a single one under the frame, until you flick your thumb down on FIRE (controls.flick): one flick, one bolt.
	// Each weapon's charged.rearmHits is the base hits per bolt, multiplied by the ship's boltRearm stat.
	// Loading has no time limit. charged.overdriveGap controls free volleys during Overdrive only.
	//   stack  bolts a ship can save up (ships[].bolts sets it for one ship)
	//   gap    least seconds between two launches (ships[].boltGap sets it for one ship)
	// OVERDRIVE sends bolts by itself while FIRE is held, and leaves the saved ones where they are.
	sigMeter: { stack: 1, gap: 0.35 },

	// KNOCKBACK (weapons[].charged.push): seconds a push takes to run out
	pushSecs: 0.35,

	// SIGNATURE BOLT RACKS (weapons[].charged): where on the ship they hang. They sit under the wings' front
	// edge, wherever that is, with the missile's nose sticking out. out = how far along the wing, 0 = the middle,
	// 1 = the wingtip. gap = px between the two on one wing, on a ship that saves up four.
	// To place them by hand on one ship, add wings: [4] to it (sprite pixels from its center; [6, 4] = the
	// outer and the inner pair). The missiles' art is WING_MISSILES in data/sprites.js.
	wingBolts: { out: 0.65, gap: 2 },

	// how many flight sounds (charged.flySound) can play at once; while that many play, a new bolt adds none (they are never cut)
	flySoundMax: 2,

	// charged.toEdge: the shot lives at least until it reaches the screen edge it is heading for. If it has range
	// left there it wraps with edgeWrapKeep of it: 1 = loses nothing, 0.7 = loses 30%, 0 = stops at the edge.
	// A shot fired from farther away than its own range has none left and ends at the edge. Only toEdge shots.
	edgeWrapKeep: 0.5,

	// SEEKING SHOTS vs mini bosses and big elites (Gyre, Stalker, and the warships; never a cloaked Stalker)
	//   turn  x the gun's own seek turn. 1 = tracks them as hard as other enemies, 0 = not at all
	//   hold  radians: a shot flying within this angle of one (0.35 = 20 degrees) isn't pulled away to
	//         an enemy farther off its line
	alphaSeek: { turn: 1, hold: 0.35 },
});
