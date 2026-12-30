"use strict";
/* =====================================================================
   NOVA CONFIG: ABILITIES AND SHIP UPGRADES
   Wingman rules, the LAUNCH BAY (loadout), the test flight, every
   ability with the wingmen first (abilities), abilityBoss, gemHome,
   the permanent ship upgrades (shipUpgrades) and growth.
   Their texts: text.js. Ally ranks and bolts: allies.js.
   ===================================================================== */
Object.assign(NOVA_CONFIG, {
	// ===================================================================
	// ABILITIES: the ability button, and the wingmen (first in the list)
	// type picks the behavior; every other number is that behavior's
	// tuning, so a new ability can reuse a type with different numbers:
	//   pulse   pulls things in, then a ring grows from the ship (pullRadius, pullSecs, pullSpeed,
	//           holdGap, radius, secs, push, bossDamage, blastSound). The ship can't be hit
	//           from the start of the pull until the blast ends (+ safeAfter seconds).
	//   seekers a shard screen round the ship, then homing shards (count, guardSecs, speed, life, homing...)
	//   beam    a channelled piercing beam that follows its target (aimRadius, range, secs, tick, turn...)
	//   arc     a field that zaps shots and chains lightning (secs, radius, gap, links, bossDamage...)
	//   ram     COMET DRIVE: fly unhittable at speed, smashing what you touch (speed, secs, radius, dmg...)
	//   warp    jump next to an enemy and release a mini nova on landing
	//   wing    WINGMAN: allied fighters fly in and hunt for secs (count, recharge, speed, avoid, gap, range...)
	//   decoy   HOLO DECOY: a hologram the aliens aim at instead of you; out of hp, it pops as a mini nova (hp, radius...)
	//   stasis  STASIS FIELD: everything inside a bubble freezes in place for secs (radius, grow...)
	//   beacon  a device you drop that helps you, or hurts aliens, inside its ring (secs, radius, toss...)
	//   overdrive OVERDRIVE: signature bolts from both wings at once, no hits needed, and faster fire for secs (gapMul, boltRate...)
	// A run flies with ONE ability, picked in the LAUNCH BAY: the ship's starter, or one of its others
	// (ships[].starter and abilities in ships.js) once your Pilot Rank reaches its `rank` (left out: always open). Each
	// firing takes a use; uses are bought (loadout below) or made from ability cores, and never recharge. The other
	// button calls the ship's ally (ships[].wingman, a type wing entry): it takes no uses and is ready again recharge seconds after it has gone.
	// price: iridium for one use. cores: ability cores for one use (each mini boss fight and big elite drops one).
	// heavy: a BIG ABILITY, on no ship: every depot sells it to any ship for its price (AREAS.depot items), as a single use on its own button.
	// surge: which of its numbers the surge stat multiplies.
	// icon: menu icon (ICONS); its touchpad art is ABILITY_ART[id] in sprites.js.
	// sound: a name from sounds.js. Its desc and help are in abilityText (text.js).
	// ===================================================================
	// wingmanRules: bossWaves: can wingmen and gunships fly in boss waves? false = the button is locked until the
	// boss's wave is over, the recharge timer waits, and an ally still out when the wave starts flies off.
	// An ally still out when a wave is won comes along to the next one with the time it has left.
	// One sent home early (a boss wave or a depot) recharges only for the share of its time it used.
	// draft: flying within radius px of an ally on the field, your engine burns only burn x the fuel, and for secs s
	// after you leave it. The ring round the ally shows the radius; col colors it, your flame and the fuel meter.
	wingmanRules: { bossWaves: false, draft: { radius: 60, secs: 2, burn: 0.65, col: "#5dff8a" } },
	// LOADOUT: the LAUNCH BAY before a run (game/prep.js), and what the depots share with it
	//   starter     the ability of every ship without a starter of its own
	//   freeUses    ability uses every run starts with
	//   useGap      s after firing before it can fire again
	//   withdraw    the most vault iridium one launch can take along. The depot with the bank fills you up to this much
	//   perLaunch   extra ships + ability uses you can buy before a launch (counter items and the job there don't count)
	//   perShop     items you can buy at a depot (not the parts broker or the counter item)
	//   perExit     the same at the depot before a mission (the one with the bank)
	//   lifePrices  the run's first, second and third extra ship
	//   usePrice    a use of an ability without a price of its own (custom ones)
	//   useCores    the same for its ability cores
	//   heavyMax    big abilities carried at once
	loadout: { starter: "decoy", freeUses: 1, useGap: 20, withdraw: 20, perLaunch: 2, perShop: 8, perExit: 2, lifePrices: [3, 4, 5], usePrice: 5, useCores: 2, heavyMax: 2 },
	// TEST FLIGHT (game/testflight.js): secs long, among the aliens and meteors of wave `wave`. aliens: at least this
	// many are always still to come. A fast meteor comes after firstComet s, then every cometGap s. It starts with a
	// full signature meter and every ability use.
	testFlight: { secs: 60, wave: 6, aliens: 8, firstComet: 6, cometGap: 13 },
	abilities: [
		// wing: count fighters (default 1) fly in from the screen edge nearest you (spread px apart)
		// and hunt for secs, then fly out across the nearest edge. Each picks its own alien and fights it
		// by building up speed, aiming and gliding past; with none on screen it loops round a spot escort px ahead of you.
		//   recharge   s from when it leaves or is shot down until you can call it again
		//   sprite / ship  the frame it is drawn as: a sprite, or a hull id (drawn in fleet colors)
		//   flight     speed px/s top, plus your own top speed x follow; accel px/s/s; turn rad/s, eased in and out at
		//              spin rad/s/s; grip (drift;
		//              lower slides more). These are for flying in, out and with no alien about
		//   fight      with a target it takes turns between a run (engine on) and a glide (engine off, nose on the target).
		//              Run: push px/s/s along the nose up to speed px/s (x chase when far off); grip: how fast it loses
		//              its sideways drift (/s); drag: speed lost all the time (/s). Its line passes the target margin px
		//              outside that alien's own fire range, but always between near and far x its own range; closer than
		//              that it turns away (away: how sharply). Glide: glide [min, max] s, begun at start x speed within
		//              early x range if its drift keeps the target in range. It ends early below slow px/s, when look s
		//              on it would be out of range or inside tooNear x that distance, or with something to dodge
		//              (dodge: how hard the push of avoid must be). Its target down, it drifts on for coast [min, max] s first,
		//              unless the next one is in reach
		//   entrance   flies in at enterMul x speed and enterTurn x turn, then opens up to full over enterEase s
		//              once on the screen; leaves at leaveMul x speed
		//   avoid      keeps clear of meteors, aliens, comets, the boss and sector events (look s ahead, margin
		//              px, push). Sector events can't hurt them.
		//   guns       one shot every gap s along the nose (within cone rad) at the nearest alien within range px
		//              (a meteor about to hit them first, else any meteor in range when no alien is near),
		//              weapon power x dmg a shot; look; pierce: hits a normal shot goes through
		//   sig        every Nth shot is the signature bolt of ship: +dmg, pierce hits, speedMul,
		//              lifeMul, splash (px of blast round what it hits)
		//              guns: muzzles px left (-) and right of the nose, fired in turn (left out: from the nose);
		//              gunSound: a name from sounds.js (left out: the small drone shot), gunVol: x its loudness
		//              splash, burst, fx: its normal rounds burst on impact, as on a gun (see weapons)
		//   engines    exhausts px left (-) and right of the middle (left out: one)
		//   hp         hull hits; shield = hits its shield takes first (a ring round it); shieldRegen = s without
		//              a hit before one shield hit comes back (0 / left out: it never does)
		// The WINGMAN and the GUNSHIP have ranks that improve these, and signature bolts to buy: data/config/allies.js.
		{
			id: "wing",
			type: "wing",
			name: "WINGMAN",
			label: "WING",
			icon: "wing",
			sound: "wingCall",
			stat: "wingman",
			count: 1,
			secs: 30,
			recharge: 45,
			sprite: "ship_wingman",
			spread: 30,
			enterMul: 0.45,
			enterTurn: 0.4,
			enterEase: 1.5,
			leaveMul: 1.5,
			speed: 130,
			follow: 0.8,
			accel: 260,
			turn: 5.5,
			spin: 18,
			grip: 5,
			cone: 0.28,
			fight: { push: 240, speed: 105, chase: 1.9, grip: 2, drag: 0.3, glide: [1.2, 2.4], coast: [0.6, 1], slow: 52, margin: 12, near: 0.55, far: 0.82, tooNear: 0.55, look: 0.5, start: 0.6, early: 1.2, dodge: 0.25, away: 1.2 },
			escort: 45,
			avoid: { look: 0.7, margin: 8, speedMargin: 0.04, push: 900, hole: 2.6, beam: 12 },
			gap: 0.17,
			range: 165,
			shotSpeed: 400,
			dmg: 1,
			lead: 0.9,
			look: "wingLaser",
			hp: 1,
			shield: 1,
			r: 3.4
		},
		// the wingman flown by NOVA PRIME: slower, tougher, long-range plasma rounds
		{
			id: "wingPrime",
			type: "wing",
			name: "PRIME WINGMAN",
			label: "WING",
			icon: "wing",
			sound: "wingCall",
			stat: "prime wingman",
			count: 1,
			secs: 30,
			recharge: 45,
			ship: "hull_arrow",
			spread: 34,
			enterMul: 0.45,
			enterTurn: 0.4,
			enterEase: 1.5,
			leaveMul: 1.5,
			speed: 120,
			follow: 0.8,
			accel: 220,
			turn: 4.8,
			spin: 13,
			grip: 4.5,
			cone: 0.2,
			fight: { push: 210, speed: 95, chase: 1.9, grip: 2, drag: 0.3, glide: [1.2, 2.4], coast: [0.6, 1], slow: 47, margin: 12, near: 0.55, far: 0.82, tooNear: 0.55, look: 0.5, start: 0.6, early: 1.2, dodge: 0.25, away: 1.2 },
			escort: 50,
			avoid: { look: 0.75, margin: 9, speedMargin: 0.04, push: 900, hole: 2.6, beam: 12 },
			gap: 0.33,
			range: 200,
			shotSpeed: 440,
			dmg: 1,
			splash: 12,
			lead: 0.9,
			look: "novaPlasma",
			fx: "novaPlasma",
			burst: "#b060ff",
			gunSound: "novaPlasma",
			gunVol: 0.5,
			hp: 1,
			shield: 2,
			r: 5,
			sig: { every: 6, dmg: 1, pierce: 2, speedMul: 1.1, lifeMul: 1.3, splash: 32 }
		},
		// the wingman flown by PULSE: small, quick and fragile, short-range twin lasers
		{
			id: "wingPulse",
			type: "wing",
			name: "PULSE WINGMEN",
			label: "WING",
			icon: "wing",
			sound: "wingCall",
			stat: "pulse wingman",
			count: 2,
			secs: 12,
			recharge: 38,
			ship: "hull_wisp",
			spread: 26,
			enterMul: 0.45,
			enterTurn: 0.4,
			enterEase: 1.5,
			leaveMul: 1.6,
			speed: 160,
			follow: 0.8,
			accel: 320,
			turn: 6.5,
			spin: 20,
			grip: 6,
			cone: 0.25,
			fight: { push: 290, speed: 120, chase: 1.9, grip: 2, drag: 0.3, glide: [1.2, 2.4], coast: [0.6, 1], slow: 60, margin: 12, near: 0.55, far: 0.82, tooNear: 0.55, look: 0.5, start: 0.6, early: 1.2, dodge: 0.25, away: 1.2 },
			escort: 40,
			avoid: { look: 0.65, margin: 7, speedMargin: 0.05, push: 1000, hole: 2.6, beam: 12 },
			gap: 0.17,
			range: 150,
			shotSpeed: 400,
			dmg: 1,
			lead: 0.9,
			look: "laser",
			hp: 1,
			shield: 1,
			shieldRegen: 3,
			r: 3,
			sig: { every: 8, dmg: 1, pierce: 2, speedMul: 1.2, lifeMul: 1.6, splash: 32 }
		},
		// GUNSHIP: an Aegis one size up. Slow and heavy, takes a beating, twin cannons and splash shells
		{
			id: "gunship",
			type: "wing",
			name: "GUNSHIP",
			label: "GUNS",
			icon: "wing",
			sound: "gunshipCall",
			stat: "gunship",
			count: 1,
			secs: 30,
			recharge: 60,
			sprite: "ship_gunship",
			spread: 40,
			enterMul: 0.6,
			enterTurn: 0.6,
			enterEase: 2,
			leaveMul: 1.2,
			speed: 90,
			follow: 0.35,
			accel: 120,
			turn: 2.8,
			spin: 7,
			grip: 3.2,
			cone: 0.9, // its cannons swivel, so it aims wider than its nose
			fight: { push: 100, speed: 65, chase: 1.4, grip: 2, drag: 0.3, glide: [1.2, 2.4], coast: [0.6, 1], slow: 32, margin: 12, near: 0.55, far: 0.9, tooNear: 0.55, look: 0.5, start: 0.6, early: 1.2, dodge: 0.25, away: 1.2 },
			escort: 55,
			avoid: { look: 1, margin: 9, speedMargin: 0.04, push: 700, hole: 2.6, beam: 14 },
			gap: 0.38,
			range: 210,
			shotSpeed: 330,
			dmg: 2,
			lead: 1,
			look: "slug",
			guns: [-4.2, 4.2],
			gunSound: "gunshipCannon",
			engines: [-2.3, 0, 2.3],
			hp: 4,
			shield: 2,
			r: 7
		},

		{
			id: "nova",
			price: 5,
			cores: 2,
			surge: ["pullRadius", "radius"],
			echo: { after: 0.55, radius: 225, bossDamage: 3 }, // the second ring: s after the first; the rest as the first
			type: "pulse",
			name: "NOVA PULSE",
			label: "NOVA",
			icon: "nova",
			sound: "novaPull",
			stat: "nova ring",
			// pull: everything within pullRadius (except the Harrow) is dragged in for pullSecs at up to
			// pullSpeed px/s and held just outside the orbiter ring (+ holdGap px), so nothing touches you.
			pullRadius: 165,
			pullSecs: 0.6,
			pullSpeed: 260,
			holdGap: 4,
			gemReach: 300, // iridium within gemReach px flies all the way in
			// blast: a ring to radius px in secs; broken meteors' pieces fly outward with push px/s extra
			radius: 285,
			secs: 1.3,
			push: 60,
			bossDamage: 6,
			blastSound: "novaPulse",
			safeAfter: 0.5
		}, // no hits during the pull and blast, then this long
		// Target: the enemy (raider, Flitter, else the boss) with the clearest landing spot, preferring
		// spots whose blast catches more enemies; landGap px from its edge. No enemy on screen: the
		// safest spot. The mini nova is a blast only (no pull): radius/secs/push/bossDamage.
		{
			id: "warp",
			price: 8,
			cores: 3,
			surge: ["radius"],
			type: "warp",
			name: "PHASE WARP",
			label: "WARP",
			icon: "warp",
			stat: "warp",
			landGap: 16,
			radius: 128,
			secs: 0.45,
			push: 60,
			bossDamage: 4,
			blastSound: "novaPulse"
		},
		// Storm, Lance and Arc also guard against raider shots and go for the boss mechanics first

		// storm: count shards circle the ship as a screen for guardSecs (guardGap px outside the orbiter
		// ring, guardSpin rad/s), burning up any raider shot within blockR px (that shard launches at
		// once). Then they launch stagger s apart and hunt raiders (relays/pylons first), Flitters,
		// the boss (bossHits per storm), then meteors. Raiders take weapon power per shard.
		{
			id: "storm",
			price: 4,
			cores: 2,
			heavy: true,
			surge: ["count", "guardSecs"],
			type: "seekers",
			name: "SHARD STORM",
			label: "STORM",
			icon: "split",
			sound: "shardStorm",
			stat: "shard storm",
			count: 36,
			guardSecs: 10,
			guardGap: 14,
			guardSpin: 4,
			blockR: 5,
			speed: 230,
			life: 3.2,
			stagger: 0.12,
			homing: 7,
			bossDamage: 2,
			bossHits: 8
		}, // at most this many shards of one storm hurt a boss

		// lance: a channelled beam for secs; it swings after its target at turn rad/s and strikes its
		// whole line every tick s. aimRadius: how far it looks for a target; range: the beam's length.
		// Targets: the Maw's meal (shoved into the mouth), relays/pylons, nearest enemy, else a meteor.
		// A boss takes weapon power + bossBonus on at most bossHits ticks. Raider shots on the beam burn up.
		{
			id: "lance",
			price: 8,
			cores: 3,
			rank: 20,
			surge: ["secs", "range"],
			type: "beam",
			name: "PHOTON LANCE",
			label: "LANCE",
			icon: "beam",
			sound: "photonLance",
			stat: "photon lance",
			aimRadius: 260,
			range: 320,
			secs: 3.5,
			tick: 0.14,
			turn: 4,
			width: 4,
			bossBonus: 1,
			bossHits: 8
		},

		// arc: an ARC FIELD for secs: raider shots that come within radius px are zapped, and every gap s
		// lightning leaps from the ship to a target within aimRadius, then on within jumpRadius, up to
		// `links` (relays and pylons first, enemies before meteors). Raiders take weapon power, medium
		// meteors break, big ones are left alone as cover, a boss takes bossDamage (at most bossHits per field). shield: raises the ship's shield.
		{
			id: "arc",
			price: 8,
			cores: 3,
			heavy: true,
			surge: ["secs", "radius", "aimRadius"],
			type: "arc",
			name: "ARC DISCHARGE",
			label: "ARC",
			icon: "arc",
			sound: "arcDischarge",
			stat: "arc discharge",
			secs: 18,
			radius: 135,
			gap: 0.4,
			aimRadius: 225,
			jumpRadius: 143,
			links: 7,
			life: 0.25,
			bossDamage: 1,
			bossHits: 8,
			shield: true
		},

		// drive: for secs the ship can't be hit and flies
		// nose-first at speed px/s (the stick turns it), smashing what it touches within radius px:
		// raiders take dmg x weapon power, meteors break and are thrown off its line (push px/s),
		// shots, Flitters, comets and mines go, a boss takes bossDamage once. The Maw's meal is
		// rammed into its mouth. safeAfter: cover when it ends.
		{
			id: "drive",
			price: 6,
			cores: 2,
			surge: ["secs"],
			burst: { radius: 120, secs: 0.45, push: 70, col: "#ffb43a" }, // the blast it ends in
			type: "ram",
			name: "COMET DRIVE",
			label: "DRIVE",
			icon: "comet",
			sound: "cometDrive",
			stat: "comet drive",
			speed: 220,
			secs: 8,
			radius: 16.5,
			dmg: 6,
			push: 90,
			bossDamage: 8,
			safeAfter: 1,
			// the stick turns it at
			// turnMul x the normal rate, it burns no fuel, and its last exitSecs ease down to top speed
			turnMul: 0.4,
			exitSecs: 0.35
		},

		// HOLO DECOY: a hologram of your ship stays behind (drifting on your speed x carry, slowing by drag /s)
		// until its hp is gone; it has no clock. Aliens, alphas and boss guns aim at it and chase it instead of you.
		// Each alien shot that hits it takes 1 hp, and anything ramming it takes ramHits every ramGap s. At 0 it pops
		// as a mini nova: radius/blastSecs/push/bossDamage. It is also gone when the wave ends.
		{
			id: "decoy",
			price: 3,
			cores: 1,
			surge: ["hp", "radius"],
			type: "decoy",
			name: "HOLO DECOY",
			label: "DECOY",
			icon: "eye",
			sound: "holoDecoy",
			stat: "holo decoy",
			carry: 0.5,
			drag: 1.5,
			hp: 12,
			ramHits: 2,
			ramGap: 0.5,
			radius: 135,
			blastSecs: 0.45,
			push: 80,
			bossDamage: 4,
			blastSound: "novaPulse"
		},
		// THE OTHER DECOYS: a HOLO DECOY that moves. Same hp, rams and blast, plus one of
		//   run     it flies on at this many px/s, weaving (weave: [how quickly, how widely]), and drags the aliens round the field after it
		//   blink   every blink s it jumps to a clear spot at least clear px from you
		//   mirror  it copies your flight on the opposite side of the field, as if turned round its middle
		{
			id: "runner", price: 3, cores: 1, rank: 7, surge: ["hp", "radius"],
			type: "decoy", name: "RUNNER DECOY", label: "RUNNER", icon: "speed", sound: "holoDecoy", stat: "runner decoy",
			carry: 1, run: 85, weave: [0.9, 1.1],
			hp: 12, ramHits: 2, ramGap: 0.5, radius: 135, blastSecs: 0.45, push: 80, bossDamage: 4, blastSound: "novaPulse"
		},
		{
			id: "blink", price: 3, cores: 1, rank: 15, surge: ["hp", "radius"],
			type: "decoy", name: "BLINK DECOY", label: "BLINK", icon: "eye", sound: "holoDecoy", stat: "blink decoy",
			carry: 0, drag: 1.5, blink: 4, clear: 110,
			hp: 10, ramHits: 2, ramGap: 0.5, radius: 135, blastSecs: 0.45, push: 80, bossDamage: 4, blastSound: "novaPulse"
		},
		{
			id: "mirror", price: 3, cores: 1, rank: 20, surge: ["hp", "radius"],
			type: "decoy", name: "MIRROR DECOY", label: "MIRROR", icon: "star", sound: "holoDecoy", stat: "mirror decoy",
			carry: 1, mirror: true,
			hp: 12, ramHits: 2, ramGap: 0.5, radius: 135, blastSecs: 0.45, push: 80, bossDamage: 4, blastSound: "novaPulse"
		},

		// BEACONS (game/beacons.js): a device you drop that works for secs on what is inside its ring, radius px (never more than fit x the
		// field's height), opening over grow s. It keeps carry x your speed, plus toss px/s along your nose, and slows by drag /s; gravity
		// moves it (beaconGravity below). foe: it works on aliens. col: its color. What it does is one of:
		//   rapid  inside, your guns fire gun x and your allies' ally x as fast, with shots more of yours in flight
		//   fuel   the share of your tank that comes back each second inside
		//   guard  alien shots inside keep this share of their speed, and most burn out before they are through
		//   weak   aliens inside take alien x the damage; a boss, mini boss or big elite boss x
		//   jam    aliens' guns inside reload at this share of their speed (fire) and shoot up to miss radians wide, mini bosses' and big elites' aim too
		//   slow   aliens, larvae, mini bosses and big elites inside keep this share of their speed. Never the boss
		{
			id: "weak", price: 4, cores: 1, rank: 3, surge: ["secs", "radius"],
			type: "beacon", name: "WEAK POINT BEACON", label: "WEAK", icon: "star", sound: "beaconFoe", stat: "weak point beacon",
			secs: 24, radius: 100, fit: 0.22, grow: 0.4, carry: 0.5, toss: 130, drag: 1.4, foe: true, col: "#ff5a7a",
			weak: { alien: 2, boss: 1.5 }
		},
		{
			id: "rapid", price: 4, cores: 1, rank: 5, surge: ["secs", "radius"],
			type: "beacon", name: "RAPID BEACON", label: "RAPID", icon: "gap", sound: "beaconDrop", stat: "rapid beacon",
			secs: 24, radius: 90, fit: 0.2, grow: 0.4, carry: 0.5, toss: 0, drag: 1.4, col: "#ffc24a",
			rapid: { gun: 1.5, ally: 1.5, shots: 3 }
		},
		{
			id: "guard", price: 3, cores: 1, rank: 9, surge: ["secs", "radius"],
			type: "beacon", name: "GUARD BEACON", label: "GUARD", icon: "shield", sound: "beaconDrop", stat: "guard beacon",
			secs: 24, radius: 90, fit: 0.2, grow: 0.4, carry: 0.5, toss: 0, drag: 1.4, col: "#62b8ff",
			guard: 0.25
		},
		{
			id: "jammer", price: 3, cores: 1, rank: 11, surge: ["secs", "radius"],
			type: "beacon", name: "JAMMER BEACON", label: "JAMMER", icon: "eye", sound: "beaconFoe", stat: "jammer beacon",
			secs: 24, radius: 140, fit: 0.3, grow: 0.4, carry: 0.5, toss: 130, drag: 1.4, foe: true, col: "#c07aff",
			jam: { fire: 0.4, miss: 0.9 }
		},
		{
			id: "fuel", price: 2, cores: 1, rank: 13, surge: ["secs", "radius"],
			type: "beacon", name: "FUEL BEACON", label: "FUEL", icon: "leaf", sound: "beaconDrop", stat: "fuel beacon",
			secs: 24, radius: 90, fit: 0.2, grow: 0.4, carry: 0.5, toss: 0, drag: 1.4, col: "#5dff8a",
			fuel: 0.4
		},
		{
			id: "drag", price: 3, cores: 1, rank: 17, surge: ["secs", "radius"],
			type: "beacon", name: "DRAG BEACON", label: "DRAG", icon: "clock", sound: "beaconFoe", stat: "drag beacon",
			secs: 24, radius: 120, fit: 0.26, grow: 0.4, carry: 0.5, toss: 130, drag: 1.4, foe: true, col: "#5ae0d0",
			slow: 0.4
		},
		// STASIS FIELD: a bubble where you cast it, growing to radius px over grow s. For secs everything
		// inside (meteors, aliens, larvae, alien shots) is frozen in place; whatever drifts in freezes too.
		// The bubble's radius is never more than fit x the field's height, so on a small screen there is room outside it.
		// The boss, its relays and pylons, alphas and comets are not caught. When it ends things move on as before.
		{
			id: "stasis",
			price: 8,
			cores: 3,
			heavy: true,
			surge: ["secs", "radius"],
			shatter: { secs: 0.6, push: 60, bossDamage: 2 }, // when time runs out: a blast the size of the bubble
			type: "stasis",
			name: "STASIS FIELD",
			label: "STASIS",
			icon: "clock",
			sound: "stasisField",
			stat: "stasis field",
			secs: 24,
			radius: 225,
			fit: 0.47,
			grow: 1.5
		},
		// OVERDRIVE: for secs the gun fires gapMul x as far apart and its signature bolts need no hits, re-arming
		// at boltRate x their usual speed and leaving both wings at once (bothWings); up to extraShots more of your shots may be in flight.
		{
			id: "overdrive",
			price: 5,
			cores: 2,
			heavy: true,
			surge: ["secs"],
			type: "overdrive",
			name: "OVERDRIVE",
			label: "OVER",
			icon: "fire",
			sound: "overdrive",
			stat: "overdrive",
			secs: 20,
			gapMul: 0.8,
			boltRate: 1.25,
			bothWings: true,
			extraShots: 6
		},
	],

	// what pulls a beacon off its spot: px/s/s close in, fading to nothing at its reach (a black hole's own; reach x the field's short side
	// for stars). drag: x a beacon's own drag while something pulls on it, so it can swing round. speed: the fastest it gets, px/s.
	beaconGravity: { hole: 35, star: 25, sun: 10, reach: 0.5, drag: 0.4, speed: 120 },

	// weapon power (abilityPower, Resonance Array) above 1 adds this much at most to the
	// bossDamage of Nova Pulse, Shard Storm (per shard), Arc and Warp's mini nova
	// (Lance, shards, Arc and Comet Drive already deal weapon power to raiders).
	// share: abilities together take at most this much of a boss's or mini boss's full hull in one fight.
	abilityBoss: { powerCap: 2, share: 0.4 },

	// nova abilities (Nova Pulse, Warp's landing nova, a portal burst) pull iridium all the way to your ship,
	// past the hold ring. A piece a nova grabs homes in at up to speed px/s, gaining accel px/s each second.
	// Nova Pulse's pull grabs what is within its ability's gemReach px; any blast grabs what its ring crosses.
	// clearWait: once a wave is won, iridium and ship parts anywhere fly to your ship the same way, this many s after they appear.
	// clearSecs: it is aboard this many s after they appear, from anywhere. Keep it under player.waveClearSecs: nothing waits for it.
	gemHome: { speed: 260, accel: 900, clearWait: 0.6, clearSecs: 1.6 },

	// ===================================================================
	// SHIP UPGRADES: permanent, owned per ship
	// Each ship has one. It is bought on the ship's page in the Hangar, once its mastery is high enough.
	//   ships   ids of the ships that can have it (shipIds, text.js)
	//   hulls   or whole hull classes: "light", "standard", "heavy"
	//           (with both, either one is enough)
	//   mastery the ship's mastery level that opens it
	//   price   vault iridium
	//   mods    what it does to the ship's stats, like boons
	// LAST LIGHT starts ready. KINETIC PLATING is always on; at hyper speed (player.hyperRam, game.js) off a black
	// hole's slingshot it breaks regular aliens too. Elites, mini bosses and bosses still hurt.
	// ===================================================================
	shipUpgrades: [{
			id: "reserve",
			name: "RESERVE FRAME",
			desc: "+1 SPARE SHIP",
			icon: "heart",
			ships: ["hull_glider"], // Wraith
			mastery: 10,
			price: 30,
			mods: { extraLives: { add: 1 } }
		},
		{
			id: "lastlight",
			name: "LAST LIGHT",
			desc: "NEGATE ONE HIT EVERY 120 SECONDS",
			icon: "heart",
			ships: ["hull_sparrow", "hull_arrow", "hull_wisp", "hull_harbinger"], // Sparrow, Nova Prime, Pulse, Harbinger
			mastery: 10,
			price: 20,
			mods: { lastLight: { add: 120 } }
		},
		{
			id: "plating",
			name: "KINETIC PLATING",
			desc: "MEDIUM METEORS BREAK ON YOU",
			icon: "shield",
			ships: ["hull_dart"], // Comet
			hulls: ["heavy"], // Aegis, Starforge, Condor
			mastery: 10,
			price: 15,
			mods: { plating: { add: 1 } }
		},
	],

	// GROWTH: a ship's growth (ships[].growth) multiplies what its mastery
	// perks give, but only on these stats (flight and main gun). Shields, spare
	// ships, orbiters, abilities and salvage are never scaled.
	// cap: the most those scaled bonuses can add up to per stat (pct).
	// rating: the stats the Hangar's FLIGHT+GUN rating averages (vs a plain base ship
	// with a Blaster = 100; dir -1 = lower is better).
	growth: {
		stats: ["thrust", "topSpeed", "fuel", "fuelRegen", "turnRate", "fireGap", "shotLife"],
		cap: { thrust: 0.14, topSpeed: 0.14, fuel: 0.10, fuelRegen: 0.10, turnRate: 0.10, fireGap: -0.14, shotLife: 0.07 },
		rating: [
			["thrust", 1],
			["topSpeed", 1],
			["fuel", 1],
			["fuelRegen", 1],
			["turnRate", 1],
			["drag", -1],
			["gap", -1],
			["range", 1]
		],
	},
});
