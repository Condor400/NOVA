"use strict";
/* =====================================================================
   NOVA CONFIG: WEAPON EFFECTS
   Only looks: the Nova Bolt (novaFx), signature bolt trails and impacts
   (sigFx), how shots are drawn (looks), and the small shots of boons
   and orbiters (shatterShot). Guns and bolts: weapons.js.
   ===================================================================== */
Object.assign(NOVA_CONFIG, {
	// NOVA BOLT neutron-star look (game/draw.js, the "nova" shot style). Each effect has its own on
	// switch and knobs.
	novaFx: {
		core: {
			on: true,
			spin: 46, // rad/s the bright spot runs around the 3x3 core
			flareRate: 0.9,
			flareFrac: 0.14
		}, // magnetic flares: ~0.9 a second, lit 14% of the time (white center, violet shell)
		helix: { on: true, len: 15, amp: 1.6, twist: 1.1, spin: 38, alpha: 0.95 }, // two strands winding along the rear jet
		jets: { on: true, rear: 18, front: 8, pulse: 20, jitter: 0.35, alpha: 0.9 }, // px long; pulse = rad/s; jitter = chance a jet pixel wanders 1px
		lens: {
			on: true,
			radius: 32, // px: stars and particles inside this bend around the bolt
			ring: 9, // px: the Einstein ring, where stars right behind the bolt end up
			minor: 0.4, // brightness of the faint second image on the far side (the "split")
			arc: 3, // longest tangential smear, px each way
			asym: 0.22,
			asymRate: 3, // wobble of the ring's shape, and how fast it turns
			particles: 0.8,
			trail: 0.4, // lens strength on explosion particles and on the bolts' own afterimage
			halo: 0.22,
			glints: 0.5
		}, // faint violet ring at the Einstein radius, and arcs of light sliding round it
	},

	// SIGNATURE SHOT EFFECTS (game/sigfx.js): each gun's signature shot names one block here with
	// charged.fx. trail = what it sheds in flight (gap = seconds between puffs), boom = its own
	// explosion on every hit. Every block, trail and boom has its own on switch; with a boom off the
	// shot falls back to the plain burst flash. Ramps run hot to cool (first color = newest).
	// launch = the puff and ignition as it leaves the wing: it falls clear for drop seconds, then the
	// motor lights (leave it out for none).
	// Secs/life in seconds, r/len/speed in px and px/s. Looks only: no damage or reach changes here.
	sigFx: {
		// COMET HOT ROUND: a tapering plume of fire (plume px/s wide) with embers and a thread of dark smoke; a thermite flash, a quick ring and molten droplets thrown forward
		hotRound: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 9, speed: 42, life: 0.4, ramp: ["#ffffff", "#fff6a0", "#ffb43a", "#ff6a10", "#a02808"], smoke: ["#6a4a40", "#4a3430", "#2c2022"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 0.8,
				embers: 1,
				spread: 1.2,
				plume: 9,
				life: 0.3,
				drag: 3,
				smoke: 0.3,
				smokeLife: 0.5,
				ramp: ["#ffffff", "#fff6a0", "#ffb43a", "#ff6a10", "#a02808"],
				smokeRamp: ["#5a3a30", "#3c2826", "#241a1c"]
			},
			boom: {
				on: true,
				flashSecs: 0.14,
				flashR: 2,
				ringSecs: 0.22,
				ringR: 11,
				drops: 14,
				forward: 0.7,
				cone: 0.9,
				speed: 95,
				drag: 4,
				life: 0.6,
				blobs: 3,
				ramp: ["#ffffff", "#fff6a0", "#ffb43a", "#ff6a10", "#c03010", "#601808"],
				ringRamp: ["#ffffff", "#ffb43a", "#ff6a10"]
			}
		},
		// HOT ROUND launched at top speed (weapons[].charged.kinetic): the same plume, wider and blue-white at its core. It goes off in
		// a ball of fire (fireR x the splash reach), two shock rings out to the reach, and debris thrown forward in a cone
		kineticRound: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 14, speed: 60, life: 0.45, ramp: ["#ffffff", "#c8f0ff", "#ffe27a", "#ff8a20", "#b02c08"], smoke: ["#6a4a40", "#4a3430", "#2c2022"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 0.8,
				embers: 2,
				spread: 2.4,
				plume: 20,
				life: 0.36,
				drag: 3,
				smoke: 0.2,
				smokeLife: 0.5,
				ramp: ["#ffffff", "#c8f0ff", "#ffe27a", "#ff8a20", "#b02c08"],
				smokeRamp: ["#5a3a30", "#3c2826", "#241a1c"]
			},
			boom: {
				on: true,
				flashSecs: 0.18,
				fireSecs: 0.42,
				fireR: 0.6,
				ringSecs: 0.4,
				drops: 46,
				forward: 0.6,
				cone: 0.7,
				speed: 260,
				drag: 3.2,
				life: 0.7,
				ramp: ["#ffffff", "#fff6a0", "#ffb43a", "#ff6a10", "#c03010", "#601808"],
				ringRamp: ["#ffffff", "#c8f0ff", "#ffb43a", "#ff6a10"]
			}
		},
		// WRAITH OVERCHARGED RAIL: an ionised line left on its path that crackles as it fades, with shock hoops
		// round it (one every hoop px, hoopR px wide) and forks of static; each hit throws a four-point glint and lightning forks
		overRail: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 9, speed: 42, life: 0.4, ramp: ["#ffffff", "#bff6ff", "#62eaff", "#2a7cff", "#1a3a9a"], smoke: ["#4a6a8a", "#30486a", "#1c2a48"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 1,
				life: 0.35,
				crackle: 0.5,
				forkChance: 0.18,
				forkLen: 7,
				hoop: 15,
				hoopR: 4,
				ramp: ["#ffffff", "#bff6ff", "#62eaff", "#2a7cff", "#1a3a9a"]
			},
			boom: {
				on: true,
				glintSecs: 0.25,
				glintLong: 12,
				glintShort: 5,
				arcs: 4,
				arcSecs: 0.2,
				arcLen: 12,
				sparks: 6,
				ramp: ["#ffffff", "#bff6ff", "#62eaff", "#2a7cff", "#1a3a9a"]
			}
		},
		// GUNSHIP FLAK SHELL: a thick column of smoke, lit orange at the motor, and sparks; a fireball, a shock ring out to the splash
		// reach (charged.splash), shrapnel and hanging smoke
		flakShell: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 9, speed: 42, life: 0.4, ramp: ["#ffffff", "#ffcf5a", "#ff7a2a", "#a02808"], smoke: ["#9a9aa6", "#6a6a76", "#3a3a44"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 1.2,
				smokeLife: 0.8,
				grow: 3,
				alpha: 0.42,
				sparks: 0.5,
				smoke: ["#ffb060", "#a8a0a0", "#80808c", "#5a5a66", "#3a3a44", "#26262e"],
				sparkRamp: ["#ffffff", "#ffb43a", "#ff4a10"]
			},
			boom: {
				on: true,
				fireSecs: 0.3,
				fireR: 6,
				ringSecs: 0.22,
				ringR: 18,
				shrapnel: 14,
				speed: 140,
				drag: 3,
				life: 0.4,
				smoke: 6,
				smokeLife: 0.9,
				ramp: ["#ffffff", "#fff2b0", "#ffcf5a", "#ff9a3a", "#ff4a10", "#a02808"],
				ringRamp: ["#ffffff", "#ffcf5a", "#ff7a2a", "#a02808"],
				smokeRamp: ["#6a6a76", "#4a4a56", "#2a2a34"]
			}
		},
		// AEGIS MAGNETAR BURST: two strands of field wound round its path (amp px each side, wave px a turn); the ring runs
		// out to the splash reach (charged.splash) with a flash, forks of static and sparks
		magnetar: {
			on: true,
			trail: { on: true, gap: 0.016, step: 1.5, amp: 3.2, wave: 26, life: 0.32, ramp: ["#f8e8ff", "#e09aff", "#a03aff", "#4a1490"] },
			boom: {
				on: true,
				flashSecs: 0.14,
				arcs: 5,
				arcSecs: 0.22,
				arcLen: 14,
				sparks: 10,
				speed: 110,
				life: 0.35,
				ramp: ["#ffffff", "#f8e8ff", "#e09aff", "#a03aff", "#4a1490"]
			}
		},
		// STARFORGE CORE DRILL: a tight gold screw thread (amp px each side, wave px a turn) and grit spun off it; a spinning gold pinwheel with
		// rock chips and gem glints
		coreDrill: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 9, speed: 42, life: 0.4, ramp: ["#ffffff", "#fff2b0", "#ffcf5a", "#c87a10"], smoke: ["#80684a", "#5a4632", "#3a2c20"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 1,
				amp: 2.5,
				wave: 16,
				speed: 16,
				life: 0.32,
				grit: 0.35,
				ramp: ["#fff2b0", "#ffcf5a", "#e89a20", "#a86a18", "#5a4030"]
			},
			boom: {
				on: true,
				wheelSecs: 0.32,
				wheelR: 9,
				arms: 4,
				spin: 16,
				chips: 7,
				speed: 60,
				life: 0.7,
				glints: 5,
				ramp: ["#ffffff", "#fff2b0", "#ffcf5a", "#c87a10"],
				chipRamp: ["#a08060", "#806040", "#5a4030"]
			}
		},
		// HUNTER BOLT (on no gun right now): a chain of claw marks (one every claw px, r px wide) left hanging on its path, so you
		// can read every turn it makes; a hit rakes three claw slashes across it
		hunterBolt: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 9, speed: 42, life: 0.4, ramp: ["#ffffff", "#ffd0ff", "#ff7af0", "#c040e0", "#7020a8", "#3a1060"], smoke: ["#5a3a6a", "#3c2650", "#221634"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 1,
				claw: 9,
				r: 4,
				clawLife: 0.4,
				life: 0.22,
				ramp: ["#ffffff", "#ffd0ff", "#ff7af0", "#c040e0", "#7020a8", "#3a1060"]
			},
			boom: {
				on: true,
				clawSecs: 0.34,
				clawR: 13,
				flashSecs: 0.1,
				sparks: 12,
				speed: 85,
				drag: 4,
				life: 0.5,
				ramp: ["#ffffff", "#ffd0ff", "#ff7af0", "#c040e0", "#7020a8", "#3a1060"]
			}
		},
		// HARBINGER COLLAPSE BOLT: light torn off behind it winds in on itself (step = px between dots, amp = px each side at
		// first, wave = px per turn); a hit opens a black disc holeR px wide with a bright ring round it, matter spirals in
		// (specks a second), and when it shuts it pops: a flash, a ring out to the splash's reach and sparks
		collapse: {
			on: true,
			launch: { on: true, drop: 0.06, puffs: 8, speed: 36, life: 0.35, ramp: ["#ffffff", "#ffe0ff", "#d58cff", "#8a3ce0", "#3a1070"], smoke: ["#4a3a6a", "#30224c", "#1a1030"] },
			trail: {
				on: true,
				gap: 0.016,
				step: 1,
				amp: 4,
				wave: 22,
				life: 0.3,
				ramp: ["#ffffff", "#f0c8ff", "#c070ff", "#7a34e0", "#3a1878"]
			},
			boom: {
				on: true,
				holeR: 9,
				specks: 90,
				flashSecs: 0.14,
				ringSecs: 0.4,
				sparks: 24,
				speed: 170,
				ramp: ["#ffffff", "#ffe6b0", "#ff9ae0", "#b050ff", "#5a20b0"],
				fireRamp: ["#ffffff", "#ffd0f0", "#d060ff", "#7a28d0", "#2a0a58"]
			}
		},
		// SPARROW SKYLARK: two aurora ribbons weaving behind its wingtips (step = px between dots, amp = px each
		// side, wave = px per weave, drift = px/s they open out,
		// veil = how thick the faint light between them is); a hit spreads two wings of light with drifting feathers
		skylark: {
			on: true,
			trail: {
				on: true,
				gap: 0.016,
				step: 1,
				amp: 3.5,
				wave: 40,
				drift: 5,
				life: 0.42,
				veil: 0.4,
				motes: 0.3,
				ramp: ["#c8ffe8", "#7dffc8", "#3df0a8", "#22d8b0", "#1ca8c8", "#2a70d0", "#2a40a0"]
			},
			boom: {
				on: true,
				wingSecs: 0.5,
				wingR: 12,
				flashSecs: 0.1,
				ringSecs: 0.3,
				ringR: 9,
				feathers: 12,
				speed: 75,
				drag: 3.5,
				life: 0.75,
				ramp: ["#ffffff", "#c8ffe8", "#5dffb8", "#22d8b0", "#1c90c8", "#2a50b0"],
				ringRamp: ["#ffffff", "#5dffb8", "#1c90c8"]
			}
		},
		// CONDOR THUNDERBIRD: two broad streams off its wingtips that swell and close with the wing beat (amp = px each side,
		// flap = how much of that the beat takes, wave = px per beat, back = px behind its middle, veil = how thick the
		// light between them is, sparks = how often one falls off a wingtip); a hit spreads great wings of light out to the
		// splash's reach, with slow feathers. ringR = the blast's ring, px
		thunderbird: {
			on: true,
			trail: {
				on: true,
				gap: 0.016,
				step: 1,
				amp: 7,
				flap: 0.45,
				wave: 62,
				back: 3,
				drift: 4,
				life: 0.48,
				veil: 0.55,
				sparks: 0.35,
				ramp: ["#fff6c8", "#ffd860", "#ffae30", "#ff7038", "#d83a68", "#8a2c98", "#40206a"]
			},
			boom: {
				on: true,
				wingSecs: 0.7,
				wingR: 24,
				flashSecs: 0.14,
				ringSecs: 0.35,
				ringR: 20,
				feathers: 18,
				speed: 85,
				drag: 2.6,
				life: 1,
				ramp: ["#ffffff", "#fff0b0", "#ffc24a", "#ff7a38", "#c83a78", "#5a2888"],
				ringRamp: ["#ffffff", "#ffc24a", "#c83a78"]
			}
		},
		// NOVA BOLT (Prime, Pulse): its star look is novaFx above; this is only its impact: light
		// streaks in from as far as it pulls (specks of it) while it pulls, then the star goes off: a ball of plasma (fireR x the
		// splash reach), a violet ring out to the reach with a cyan one inside it, and sparks.
		// Without a pull: collapseSecs, collapseR. ringR = the ring without a splash, px
		novaBolt: {
			on: true,
			boom: {
				on: true,
				collapseSecs: 0.07,
				collapseR: 7,
				specks: 26,
				flashSecs: 0.14,
				fireSecs: 0.34,
				fireR: 0.62,
				ringSecs: 0.4,
				ringR: 12,
				sparks: 26,
				speed: 170,
				ramp: ["#ffffff", "#bff6ff", "#62eaff", "#2a7cff"],
				fireRamp: ["#ffffff", "#c8f8ff", "#b48cff", "#7a3cff", "#38108a"],
				ringRamp: ["#ffffff", "#d0b0ff", "#a070ff", "#6a4cff"],
				inRamp: ["#38108a", "#6a4cff", "#62eaff", "#ffffff"]
			}
		},
		// NOVA CANNON's normal round: a small violet pop, with a ring out to its splash reach and a few globs of plasma
		novaPlasma: {
			on: true,
			boom: {
				on: true,
				flashSecs: 0.09,
				ringSecs: 0.2,
				ringR: 12,
				globs: 6,
				speed: 60,
				drag: 5,
				life: 0.28,
				ramp: ["#ffffff", "#f0c8ff", "#c060ff", "#7a28e0", "#3c1080"]
			}
		},
	},

	// how projectiles are drawn: style "bolt" (2px head + trail pixel), "plasma" (bright head, tail), "dot"
	// or one of the styles below (SHOT_STYLES in game/draw.js).
	// colors: "#rrggbb", "player" (NOVA cyan), "pal.<key>" (the wave's palette), "violet"
	looks: {
		bolt: { style: "bolt", head: "#ffffff", trail: "pal.plHi" },
		spark: { style: "dot", head: "player" },
		plasma: { style: "plasma", head: "#ffffff", mid: "violet", tail: "player" },

		// streak = a line behind the head (len px, w = head size)
		auto: { style: "streak", head: "#ffffff", trail: "#7fd8ff", len: 6, w: 1 },
		autoLaser: { style: "streak", head: "#e8ffff", trail: "#22d8ff", len: 5, w: 2, glow: "#1a8cff" }, // SPARROW: a short cyan laser bolt
		wingLaser: { style: "streak", head: "#f0fff0", trail: "#5dff8a", len: 4, w: 1, glow: "#1a8c4a" }, // WINGMAN: a thin green laser
		needle: { style: "streak", head: "#fff6a0", trail: "#ffb43a", len: 4, w: 1 },
		rail: { style: "streak", head: "#ffffff", trail: "#62eaff", len: 9, w: 1, glow: "#2a7cff" },
		laser: { style: "streak", head: "#ffd0ff", trail: "#ff4fd8", len: 5, w: 2 },
		slug: { style: "slug", head: "#ffffff", mid: "#ff9a3a", trail: "#a04010" },
		novaSpark: { style: "streak", head: "#e8f4ff", trail: "#8a7cff", len: 3, w: 1 },
		novaBolt: { style: "nova", core: "#ffffff", mid: "#7fe8ff", glow: "#a070ff", trail: "#6a4cff" },
		novaPlasma: { style: "glob", head: "#fff0ff", mid: "#cf7aff", trail: "#7a28e0" }, // NOVA CANNON: a fat drop of violet plasma
		skylark: { style: "bird", head: "#ffffff", wing: "#a8ffdc", tip: "#5dffb8", glow: "#22d8b0" }, // SPARROW: a bird of green light
		thunderbird: { style: "raptor", head: "#ffffff", wing: "#ffe48a", tip: "#ffae30", glow: "#ff7038" }, // CONDOR: a great bird of golden light
		magnetar: { style: "magnetar", core: "#ffffff", mid: "#f0c8ff", rim: "#c060ff", loop: "#e09aff", glow: "#7a28e0" }, // AEGIS: a small magnetar inside its turning field
		// missile = the pixel art in MISSILE_ART (sprites.js, by look name) with a burning motor. fps: how fast its
		// drawings play. flame = the motor's colors from hot to cool, flameLen px long and flameW px wide on each side.
		hotRound: {
			style: "missile",
			glow: "#ff6a10", // COMET: a slim white-hot dart
			flame: ["#ffffff", "#fff6a0", "#ffb43a", "#ff6a10", "#a02808"],
			flameLen: 11,
			flameW: 1
		},
		overRail: {
			style: "missile",
			glow: "#2a7cff",
			fps: 24, // WRAITH: two long rails with the charge running between them
			flame: ["#ffffff", "#bff6ff", "#62eaff", "#2a7cff"],
			flameLen: 5,
			flameW: 0
		},
		shell: {
			style: "missile",
			glow: "#ff4a10", // GUNSHIP: a fat steel missile, red nose and fins
			flame: ["#ffffff", "#fff2b0", "#ffb43a", "#ff6a10"],
			flameLen: 7,
			flameW: 1
		},
		drill: {
			style: "missile",
			glow: "#c87a10",
			fps: 20, // STARFORGE: a turning drill bit on a steel motor
			flame: ["#ffffff", "#fff2b0", "#ffcf5a", "#c87a10"],
			flameLen: 5,
			flameW: 1
		},
		hunterBolt: {
			style: "missile",
			glow: "#c040e0",
			fps: 6, // HUNTER BOLT (on no gun right now): a forked Harrow seeker with one eye, that blinks
			flame: ["#ffffff", "#ff9af0", "#c040e0", "#7020a8"],
			flameLen: 6,
			flameW: 0
		},
		collapse: { style: "hole", rim: "#ffe6ff", disc: "#d58cff", hot: "#ffd9a0", glow: "#7a34e0" }, // HARBINGER: a small black hole in its glowing disc
		pulseOrb: { style: "ring", core: "#ffffff", ring: "#ff4fd8", glow: "#ff9af0" },
		ore: { style: "ore", head: "#fff2b0", mid: "#ffcf5a", trail: "#c87a10" },
	},

	// fixed projectiles used by boons and orbiters
	shatterShot: { speed: 160, life: 0.55, look: "spark", midOnly: true }, // sparks from a medium meteor (BREAKER orbiters): each flies at another one it can reach
});
