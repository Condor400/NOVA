"use strict";
/* =====================================================================
   NOVA — ENEMY STAT TABLES
   ---------------------------------------------------------------------
   Every hostile (raiders, the Harrow boss, comets, Flitters) and the
   allied orbiters. Sprites for these live in sprites.js, colors in
   palette.js. Wave pacing (how many raiders a wave sends) is in levels.js.
   ===================================================================== */
const ENEMY_DATA = {
  // CODEX TEXT (game/codex.js): lore = its story. weak = how to beat it, one line each; keep these true when a fight
  // changes. deep = a boss's extra lines for its return in sectors 16 to 30, shown once you have been that far.
  // ===================================================================
  // RAIDERS
  // ai: cruise (flies across, turns now and then), weave (cruise + bob
  // up and down), lancer (blinks, then dashes at you).
  // fire.aim: "player" (at you, +/- spread) or "random". spread can
  // tighten per wave (needle) down to spreadMin.
  // fire.range: only fires while you are this close (px); speed: x shot speed.
  // Needles: range 100, shots x1.4: they hold fire until close, then shoot fast.
  // Every gun raider works like the Needle: it only fires within its
  // range, and the longer the range the slower its shots. Skimmer (125 px, x1.25, a little quicker
  // to fire, glows before firing until wave 8) is almost as tough as the Needle; Warden 160 px x0.7;
  // Manta 170 px x0.8 (still random aim). Lancers dash, they don't shoot.
  // weight: how often it is picked once fromWave is reached.
  // sprite: <sprite>0 and <sprite>1 frames in sprites. hum: engine notes.
  // ===================================================================
  enemies: {
    // b62 THE VETCH (Connor, Dec 20 2026): every raider is now a caste of one alien hive species. Ids
    // (manta, needle ...) stay for saves, stats and medals; names, sprites, colors and movement are new.
    // move: the HIVE steering model (RAIDER_AI.hive in game/enemies.js). The alien steers its velocity
    // toward a goal point at most `turn` rad/s and `accel` px/s/s, so every change is a curve:
    //   band [min, max] px it keeps from your ship, circling you `orbit` rad ahead of where it is
    //   wander: rad of smooth random drift on that goal (noise, never a repeating sine), wanderRate how fast it drifts
    //   burst [x speed, [s min, max]] and glide [x speed, [s min, max]]: insect rhythm, dart then coast
    //   weave {amp [rad], rate [rad/s]}: each alien picks its own and they drift (Weavers)
    //   flock: Drones in a group hold together (coh) and match heading (ali); sep: px kept from other aliens
    //   avoid: px of extra room it gives meteors; pincer: aliens of this kind circle you from opposite sides
    //   relocate: px/s sidestep right after it fires (Stingers never shoot twice from one spot)
    //   jink {chance, cool s, speed px/s, fromWave}: may sidestep a main-gun shot about to hit it.
    //     Seeking shots (Nova Launcher, seeking guns) and abilities are never dodged.
    // fire.tell: s of a big red ring before each shot (deadly castes only, every wave); common castes none.
    // b63 (Connor: slower aliens can take more than one hit): shell {hits, fromWave} = chitin plates that soak hits
    // before the body (drawn as a cracked rim; an elite's shield goes first). Only the slow castes carry one.
    // A flock of Drones darts and glides together (one shared rhythm), so the whole group surges at once
    manta:   { name: "DRONE",   ai: "hive", r: 7, speed: 52, points: 250,  xp: 3, hp: 1, fromWave: 1, weight: 2, group: true,
               sprite: "manta", shell: { hits: 1, fromWave: 4 },
               lore: "THE HIVE'S WORKERS, GROWN BY THE THOUSAND. ONE ALONE IS A NUISANCE. FOUR TOGETHER THINK AS ONE, AND SWEEP THE SKY LIKE A SCHOOL OF FISH.",
               weak: [
                 "A DRONE DOESN'T AIM. ITS SHOTS GO ANYWHERE.",
                 "A SCHOOL HOLDS ITS FIRE AND TRIES TO CUT ACROSS YOUR PATH. KILL ONE AND THE REST SCATTER.",
                 "LATER ONES WEAR A SHELL THAT TAKES THE FIRST HIT.",
               ],
               fire: { gap: [1.2, 1.8], aim: "random", range: 170, speed: 0.8 },
               move: { band: [70, 130], orbit: 0.65, wander: 0.9, wanderRate: 0.45, turn: 3.4, accel: 140, sep: 26, avoid: 12,
                       burst: [1.85, [0.3, 0.55]], glide: [0.65, [0.6, 1.4]], flock: { coh: 0.35, ali: 0.5, sync: true },
                       // b83 DRONE SCHOOL (Connor): from fromWave, once `need` Drones are within range px of you they school
                       // up (packed coh, sep px apart) and SWEEP across your path at speed x: each pass aims through the
                       // spot you'll be in lead s, carries on pass px beyond it and misses by miss px (alternating sides),
                       // then turns for the next pass (after secs s, or within near px of its mark). A school doesn't
                       // shoot. Kill one and the rest SCATTER: kicked kick px/s away from it, free for scatter s, and no
                       // school forms again for reform s. It also breaks up if fewer than keep stay within range x hold
                       swarm: { need: 4, range: 180, hold: 1.6, keep: 3, fromWave: 4, speed: 1.3, coh: 0.5, sep: 14, quiet: true,
                                sweep: { lead: 0.5, pass: 90, miss: [15, 35], secs: 3.2, near: 25 },
                                scatter: { kick: 90, secs: 1.6 }, reform: 3 },
                       jink: { chance: 0.22, cool: 2.0, speed: 70, fromWave: 4 } } },
    needle:  { name: "STINGER", ai: "hive", r: 4, speed: 64, points: 1000, xp: 6, hp: 1, fromWave: 1, weight: 0,
               sprite: "needle", achievement: "needle",
               lore: "THE HIVE'S MARKSMEN: ALL EYE AND BARB. A STINGER NEVER SHOOTS TWICE FROM THE SAME SPOT.",
               weak: [
                 "ONE HIT KILLS IT. IT NEVER GROWS A SHELL.",
                 "IT ONLY FIRES UP CLOSE, AND A RED RING GROWS ROUND IT FIRST. CHANGE COURSE WHEN YOU SEE IT.",
                 "FOUR OR MORE CIRCLE YOU AS A SWARM AND FIRE IN TURN. THIN THEM OUT AND IT BREAKS UP.",
               ],
               fire: { gap: [0.8, 1.2], aim: "player", range: 150, speed: 1.3, spread: 0.45, spreadPerWave: 0.03, spreadMin: 0.14,
                       tell: 0.4,
                       // b10: before wave early.until its shots fly at x speed (not x1.4)
                       early: { until: 8, speed: 1.15 } },
               move: { band: [88, 115], orbit: 0.35, wander: 0.6, wanderRate: 0.5, turn: 3.2, accel: 140, sep: 12, avoid: 10,
                       burst: [1.6, [0.3, 0.5]], glide: [0.6, [0.5, 1.2]], relocate: 75,
                       // b70 (Connor: 3 or more in range should group up and swarm): once `need` Stingers are within range px
                       // of you they pack up (coh pulls them together, sep px apart) and circle you one way as one swarm,
                       // closer in (band) and speed x faster. They fire in volleys every volley [s] (the first firstVolley s
                       // after it forms): each one tells, then fires ripple s after the one before. The swarm holds while
                       // at least keep of them are within range x hold px; break it by killing them down to fewer
                       swarm: { need: 4, range: 140, hold: 1.4, keep: 2, band: [62, 82], orbit: 0.7, speed: 1.25, coh: 0.6, sep: 9,
                                volley: [1.5, 2.1], firstVolley: 0.5, ripple: 0.2, callSound: true },
                       jink: { chance: 0.35, cool: 1.8, speed: 80, fromWave: 3 } } },
    // Weavers: a chitin shell (1 hit) from wave 5, room between them (sep) so one shot or blast rarely gets two,
    // and a group shields each other:
    // while two or more of a group fly within guard.range px, each one's shell grows back guard.regrow s after it cracks
    skimmer: { name: "WEAVER",  ai: "hive", r: 5, speed: 64, points: 400,  xp: 5, hp: 1, fromWave: 3, weight: 1, group: true,
               sprite: "skimmer", shell: { hits: 1, fromWave: 5 }, guard: { range: 70, regrow: 4 },
               lore: "WEAVERS HATCH IN PAIRS AND FLY IN PAIRS, ONE ON EACH SIDE OF THEIR PREY. WHAT ONE LOSES, THE OTHER HELPS IT GROW BACK.",
               weak: [
                 "A CRACKED SHELL GROWS BACK WHILE ANOTHER WEAVER IS CLOSE. FINISH ONE BEFORE YOU SHOOT THE NEXT.",
                 "SPLIT THEM UP, OR CATCH THE LAST ONE ALONE, AND THE SHELL STAYS BROKEN.",
               ],
               fire: { gap: [0.9, 1.3], aim: "player", range: 125, spread: 0.12, speed: 1.25,
                       early: { until: 8, speed: 1.05 } },
               move: { band: [55, 105], orbit: 0.8, wander: 0.5, wanderRate: 0.4, turn: 3.0, accel: 120, sep: 22, avoid: 10,
                       burst: [1.5, [0.3, 0.55]], glide: [0.75, [0.6, 1.4]], weave: { amp: [0.6, 1.1], rate: [2.2, 3.8] }, pincer: true,
                       jink: { chance: 0.35, cool: 1.8, speed: 75, fromWave: 3 } } },
    lancer:  { name: "RAVAGER", ai: "ravager", huntAfter: 1.2, r: 4, speed: 44, points: 500,  xp: 4, hp: 1, fromWave: 5, weight: 1, flip: true,
               sprite: "lancer",
               lore: "A RAVAGER HAS NO GUN AND NO FEAR. IT RUNS ITS PREY DOWN IN BURSTS AND BITES.",
               weak: [
                 "IT CAN'T SHOOT. KEEP YOUR DISTANCE AND IT CAN'T HURT YOU.",
                 "ITS JAWS OPEN IN A RED RING, THEN IT LUNGES. IT BARELY TURNS IN A LUNGE, SO SLIP SIDEWAYS.",
                 "SOMETIMES THE JAWS SNAP SHUT AND IT PEELS AWAY. THAT WAS A BLUFF. THE NEXT ONE IS REAL.",
               ],
               // b14 (Connor: "remove the lancer's dash"): it hunts you, steering at you at chaseSpeed px/s, turning
               // chaseTurn rad/s, and rams. b62: it hunts in a rhythm (burst/glide), flanks with other Ravagers, and
               // close in (lunge.range px) its mandibles open (tell s, red ring), then it LUNGES at lunge.speed for
               // lunge.secs, turning only lunge.turn rad/s (dodge sideways), then waits lunge.cool s to lunge again
               chaseSpeed: 72, chaseTurn: 2.0,
               move: { burst: [1.35, [0.4, 0.7]], glide: [0.75, [0.6, 1.3]], weave: { amp: [0.25, 0.45], rate: [1.6, 2.6] }, pincer: true, flank: 40, avoid: 8,
                       lunge: { range: 62, tell: 0.45, speed: 125, secs: 0.55, turn: 0.8, cool: [1.4, 2.2],
                                // b71 FEINT (Connor): from fromWave, a tell may be a bluff (chance): at `at` of the tell its
                                // mandibles snap shut and it peels off sideways for peel s, then comes back and the next
                                // tell (cool s later) is always real
                                feint: { chance: 0.4, at: 0.6, peel: 0.8, cool: 0.5, fromWave: 8 } } } },
    layer:   { name: "OVERSEER", ai: "hive", r: 6, speed: 30, points: 600,  xp: 5, hp: 2, fromWave: 7, weight: 1, stat: "warden",
               sprite: "layer", shell: { hits: 1, fromWave: 7 },
               lore: "THE OVERSEER THINKS FOR THE ONES THAT CAN'T. SWARMS NEAR IT FLY FASTER AND TIGHTER, TIED TO IT BY A PULSING THREAD.",
               weak: [
                 "SLOW TO FLY AND SLOW TO TURN. ITS SHOTS ARE SLOW TOO.",
                 "IT TAKES A FEW HITS, SO STAY ON IT. HURT, IT FALLS BACK TO THE PACK.",
                 "KILL IT AND ANY SWARM IT WAS DRIVING LOSES ITS SPEED.",
               ],
               fire: { gap: [1.8, 2.4], aim: "player", range: 160, spread: 0.1, speed: 0.7 },
               move: { band: [100, 150], orbit: 0.4, wander: 0.7, wanderRate: 0.25, turn: 1.4, accel: 40, sep: 16, avoid: 14,
                       burst: [1.4, [0.5, 0.9]], glide: [0.8, [1, 2]] } },
    // b71 MENDER (Connor, from the rework doc): support caste. It hangs back (band) near the pack and every mend.every s
    // it threads a cyan tendril (mend.beam s) to the most hurt alien within mend.range px and grows back one hit it lost
    // (a cracked shell, an elite's shield): never past what it was born with. No gun. Kill it first.
    mender:  { name: "MENDER",  ai: "hive", r: 5, speed: 36, points: 700,  xp: 5, hp: 1, fromWave: 8, weight: 0.6,
               sprite: "mender", shell: { hits: 1, fromWave: 10 },
               mend: { every: 2.6, range: 80, beam: 0.45, first: [1.5, 2.5] },
               move: { band: [120, 165], orbit: 0.3, wander: 0.8, wanderRate: 0.3, turn: 2.0, accel: 60, sep: 18, avoid: 14, pack: 0.5,
                       burst: [1.4, [0.4, 0.7]], glide: [0.7, [0.8, 1.6]],
                       jink: { chance: 0.25, cool: 2.0, speed: 60, fromWave: 6 } },
               lore: "A SOFT-BODIED VETCH WITH A CYAN CORE AND LONG TRAILING TENDRILS. IT DOESN'T FIGHT. IT HANGS BACK BEHIND THE PACK AND THREADS ITS TENDRILS INTO THE WOUNDED, GROWING BACK CRACKED SHELLS AND BROKEN SHIELDS ONE AT A TIME.",
               weak: [
                 "IT HAS NO GUN. FOLLOW THE CYAN THREAD BACK TO IT AND KILL IT FIRST.",
                 "IT ONLY HEALS ALIENS CLOSE TO IT, AND ONE HIT AT A TIME.",
               ] },
    // b18: the Harrow's shield relays (never spawned on their own: weight 0, BOSS.relays sets their hp)
    // b23: the Spindle's dash pylons (never spawned on their own; harmless: touching one pops it)
    pylon:   { name: "PYLON",   ai: "pylon",  r: 4, speed: 0, points: 100, xp: 1, hp: 1, weight: 0, bossOnly: true, harmless: true,
               sprite: "pylon", lore: "EACH TIME THE SPINDLE DASHES, ITS DRIVE SHEDS CHARGED PYLONS ALONG THE LINE, STILL TETHERED TO IT.",
               weak: [
                 "ONE SHOT POPS A POD, AND SO DOES FLYING INTO IT. THE POD ITSELF CAN'T HURT YOU.",
                 "EACH ONE JOLTS THE SPINDLE, WHEREVER IT IS. THE LAST OF A SET STUNS IT FOR LONGER.",
                 "THEY ARE GONE WHEN IT LINES UP ITS NEXT DASH.",
               ] },
    relay:   { name: "NERVE NODE",   ai: "relay",  r: 4, speed: 0, points: 150, xp: 2, hp: 2, weight: 0, bossOnly: true,
               sprite: "relay", lore: "THREE NERVE NODES HANG ON LIVING TENDRILS ROUND THE HARROW AND FEED ITS SHIELD. WHILE ALL THREE PULSE, YOUR SHOTS SPARK OFF.",
               weak: [
                 "EACH NODE YOU KILL WEAKENS THE SHIELD AND SLOWS THE HARROW.",
                 "KILL THEM ALL AND THE HULL IS BARE FOR A FEW SECONDS. THEN THEY GROW BACK.",
               ] },
  },
  shellCol: ["#cbb8ff", "#6a54a8"],                    // b63: chitin plates (def.shell): light rim, dark plate
  // b71 REGROUP (Connor, from the rework doc): from fromWave, an alien of these castes that takes a hit and lives pulls
  // back for secs s at speed x, toward the nearest Mender (else the middle of the other aliens, else just away from
  // you, out to away x its band), then returns to the fight. It won't do it again for cool s.
  // b83 SWARMS (Connor): any hive caste with a move.swarm block swarms (Stingers circle and volley, Drones school and sweep).
  //   rally: a living `kind` (Overseer) within range px of a swarm lets it form with `need` fewer, and makes it
  //     speed x faster and coh x tighter; a pulsing thread links them (kill the Overseer and the boost is gone)
  //   draw: while a swarm is up, others of its caste further out fly to it at speed x and join it
  swarms: { rally: { kind: "layer", range: 160, need: 1, speed: 1.15, coh: 1.3 },
            draw: { speed: 1.2 } },
  regroup: { fromWave: 4, castes: ["manta", "skimmer", "layer", "mender"], secs: 2.2, speed: 1.25, cool: 6, away: 1.7 },
  // Needles are rolled first: odds = base + perWave x (wave-1), clamped
  needleOdds: { base: 0.1, perWave: 0.03, min: 0.1, max: 0.33 },
  // ===================================================================
  // ELITE RAIDERS: now and then a raider comes with an affix. Odds:
  // chance + perWave x (wave - fromWave), up to max, times the area's and
  // heat's "elites". Elites pay points x pointsMul and XP x xpMul.
  // Group raiders (Mantas, Skimmers in formation) are never elite.
  //   hp: extra hits   speed: x flying speed   fire: x time between shots
  //   split: Mantas it breaks into
  // ===================================================================
  elites: {
    fromWave: 7, chance: 0.06, perWave: 0.01, max: 0.3, pointsMul: 2, xpMul: 2,
    affixes: [
      { id: "shield", name: "SHIELDED", col: "#62eaff", hp: 2,
        lore: "A VETCH GROWN A SECOND SHELL OF HARDENED LIGHT. THE RING SOAKS TWO HITS BEFORE THE BODY FEELS ANYTHING. CONCENTRATE FIRE.",
        weak: [
          "THE RING TAKES TWO HITS. STAY ON IT UNTIL IT BREAKS.",
          "A MENDER CAN GROW THE RING BACK. KILL THE MENDER FIRST.",
        ] },
      { id: "swift", name: "SWIFT", col: "#b7ff62", speed: 1.6, fire: 0.75,
        lore: "THE HIVE FEEDS SOME OF ITS YOUNG TOO MUCH. SWIFT ONES MOVE AND SPIT FASTER THAN THEIR CASTE, AND BURN OUT WITHIN A SEASON. THEY FLY LIKE IT.",
        weak: [
          "FAST, BUT NO TOUGHER THAN THE REST OF ITS CASTE.",
          "SHOOT WHERE IT IS GOING, NOT WHERE IT IS.",
        ] },
      { id: "split", name: "SPLITTING", col: "#ff63c8", split: 2,
        lore: "A GRAVID VETCH CARRYING TWO DRONES UNDER ITS SHELL. CRACK IT AND THE YOUNG SCATTER, ALREADY HUNGRY.",
        weak: [
          "TWO DRONES BURST OUT WHERE IT DIES. KILL IT FROM A DISTANCE.",
          "THE DRONES HAVE NO SHELLS. ONE HIT EACH.",
        ] },
    ],
  },
  // ===================================================================
  // RAIDER FORMATIONS (Dec 2026): some waves send formations: a COMMANDER
  // (an elite of kind `leader`) with `wing` raiders holding a V behind it.
  // Down the commander and the wing BREAKS: it stops firing for breakSecs,
  // slows to breakSlow and pays bonus points. Wings down first? The
  // commander just flies on alone.
  //   fromWave / chance: odds a non-boss wave is a formation wave (x the
  //   area's elites, so Raider Lane brings more)   wings: [from wave, wingmen]
  //   extraAtOnce: + raiders allowed on screen in a formation wave
  //   affixes: the commander's elite affix is one of these
  // ===================================================================
  formation: {
    fromWave: 8, chance: 0.3, maxChance: 0.6, leader: "layer", wing: "manta", wings: [[14, 4], [10, 3], [8, 2]],
    spacing: 24, extraAtOnce: 1, breakSecs: 3, breakSlow: 0.6, bonus: 1500, affixes: ["shield", "swift"],
    // b71 SCREEN (Connor, from the rework doc): once on screen, the wing slides round to fly between the Overseer and you,
    // on an arc r px in front of it toward you, spread rad apart; the arc swings at turn rad/s and wingmen ease into
    // their slots at ease /s. Get an angle on the Overseer, or punch through the wing.
    screen: { r: 30, spread: 0.6, turn: 1.3, ease: 4 },
    lore: "AN OVERSEER BINDS A WING OF DRONES TO ITS WILL AND FLIES THEM LIKE ONE BODY. WITHOUT IT THEY ARE JUST DRONES.",
    weak: [
      "KILL THE COMMANDER AND ITS WING SLOWS DOWN AND STOPS SHOOTING FOR A FEW SECONDS.",
      "THE WING FLIES BETWEEN YOU AND IT, BUT IS SLOW TO SWING ROUND. COME IN FROM THE SIDE.",
    ],
  },
  // ===================================================================
  // BOSSES: one comes every boss.every waves (5, 10, 15 ...), taking turns
  // in bossOrder. hp grows by hpStep each time that boss returns, points
  // by the boss count. Each one's behavior: BOSS_AI in game/enemies.js
  // (the Harrow) and game/bosses.js (the others).
  // ===================================================================
  // b62: the species itself (a CODEX entry, seen with the first alien)
  vetch: { name: "THE VETCH", col: "#8f6ee0",
    lore: "THE VETCH CAME THROUGH THE VOID RIFT BEHIND THE MAW, A HIVE THAT GROWS ITS SHIPS INSTEAD OF BUILDING THEM. EVERY ONE IS A BODY OF CHITIN AROUND ONE GLOWING CORE, AND EVERY CORE BEATS IN TIME WITH THE HIVE. THEY ATE THE RAIDER FLEETS AND NOW WEAR THEIR HULLS. WHEN A CORE FLARES RED, IT IS ABOUT TO KILL YOU.",
    weak: [
      "A RED RING OR A RED LINE COMES BEFORE EVERY DEADLY ATTACK. SEE RED, MOVE.",
      "SHOTS FROM ALIENS AND BOSSES BREAK ON METEORS. KEEP A ROCK BETWEEN YOU.",
    ] },
  // ===================================================================
  // ALPHAS (mini bosses and big elites): they join the sectors in `schedule` below. The normal aliens still fly, and the
  // wave isn't won until the alpha is down or has fled. Code: game/alphas.js.
  // THE GYRE (Connor's saucer): flies like your ship but faster with a wider turn, dogfights you.
  //   hp (+hpStep each dive), r px, top px/s, accel / brake px/s/s, turn rad/s (your ship ~3.9 on the stick)
  //   stalk: aims for a point behind px behind your nose (leadSecs ahead of your drift); straight at you inside closeIn px
  //   a run: lined up within lineUp rad and range px, and its cooldown (gap [s], firstRun for the first) is done:
  //     tell s (red ring, cores spin up, tellThrust x speed), then burst shots burstGap s apart (shotSpeed x a raider
  //     shot, leading you by lead), then boostSecs at boostMul x top turning boostTurn x, then swingSecs turning
  //     swingTurn x (the overshoot window), then back to stalking
  //   phase 2 below half hp: rageTop x top, rageSpin x spin, rageGap x gap, rageBurst more shots
  //   abilities: true: your abilities hurt it (your ally's shots hurt every mini boss and big elite), by their boss numbers (bossDamage, at most bossHits). Nova
  //   Pulse can't pull it and Stasis can't pin it. It steers clear of a black hole within holeAvoid x its pull radius and
  //   of pulsar beams (beamAvoid px of room); a live beam that catches an alpha does pulsarDmg once per pulsarCool s (0: none)
  // ===================================================================
  // MINI BOSSES (the Stalker, the Gyre) and BIG ELITES (the warships): one joins each sector in `schedule`.
  //   schedule: { sector: which one }, counted from 1 again after every CFG.expedition.sectors sectors, so 12 also means
  //     sectors 27, 42 ... Boss sectors (5, 10, 15) are never theirs.
  //   delay: a mini boss flies in [min, max] s into the fight (big elites have their own)
  //   retreat: a mini boss with two sectors is one fight in two halves. In the first it leaves (its own flee) once its
  //     hull is down to `at`; in the second it returns with `back` of its hull and fights to the end. Each half pays its
  //     points, iridium and xp. With only one sector it fights to the end there.
  //   order: both of them, in the order they fly in when a deep dive pairs them (the last one here comes last)
  //   visitMax: they grow (hp, points) every CFG.expedition.sectors sectors, up to this visit (1 = the first expedition)
  //   starAvoid: px of room they keep from a neutron star's disc when they can. starPush: px/s one that ends up on it slides off
  //   every entry: hp, its whole hull (+hpStep each dive), r px (its hit circle, for your shots and for
  //     ramming you; its drawn size follows), enter px/s flying in, points x visit, gems, xp,
  //     arrive = the sound it flies in with (data/sounds.js; none = the comet whoosh)
  //   flee: how a mini boss leaves when driven off: sound (data/sounds.js) and times.
  //     Gyre: spools up for spool s, then a streak of light dist px long snaps away in jump s.
  //     Stalker: slinks off at drift px/s, its cloak flickering shut over flicker s; its shimmer is gone by secs s
  alphas: { schedule: { 2: "stalker", 3: "hauler", 4: "stalker", 7: "marauder", 8: "bombard", 9: "mirage", 11: "firebrand", 12: "gyre", 14: "gyre" },
    delay: [6, 9], retreat: { at: 0.5, back: 0.75 }, order: ["stalker", "gyre"], visitMax: 3,
    starAvoid: 34, starPush: 70,
    // BIG ELITES: kinds lists who counts as one. It joins its scheduled sector delay [s] in, and uses its own entry below
    // with its elite numbers on top (hp, hpStep every hpEvery waves, points, iridium, xp). It never retreats.
    bigElites: { kinds: ["hauler", "marauder", "bombard", "mirage", "firebrand"], delay: [7, 12], hpEvery: 15,
      hauler: { hp: 12, hpStep: 8, points: 1000, gems: 1, xp: 10 },
      marauder: { hp: 20, hpStep: 4, points: 1500, gems: 1, xp: 10 },
      bombard: { hp: 20, hpStep: 4, points: 1500, gems: 1, xp: 10 },
      mirage: { hp: 16, hpStep: 4, points: 1500, gems: 1, xp: 10 },
      firebrand: { hp: 20, hpStep: 4, points: 1500, gems: 1, xp: 10 },
      lore: "WARSHIPS THE RAIDERS LOST TO THE HIVE. THE CREWS ARE GONE, BUT THE GUNS STILL WORK AND THE VETCH HAVE LEARNED TO FLY THEM. EVERY ONE FIGHTS IN ITS OWN WAY, AND NONE OF THEM CAN FLY WITH ITS ENGINES STALLED." },
    gyre: { name: "THE GYRE", arrive: "saucerArrive", col: ["#ff9a3a", "#a8541a", "#ffd8b0"], hp: 10, hpStep: 2, r: 7, enter: 132, points: 5000, gems: 2, xp: 15,
      top: 155, accel: 180, brake: 120, turn: 2.2, enterSecs: 1.2, behind: 70, leadSecs: 0.3, closeIn: 45,
      lineUp: 0.3, range: 170, gap: [2.2, 3.4], firstRun: [1.5, 2.5], tell: 0.5, tellThrust: 0.75,
      burst: 2, burstGap: 0.14, shotSpeed: 1.25, lead: 0.4, boostSecs: 0.6, boostMul: 1.3, boostTurn: 0.3, swingSecs: 1.1, swingTurn: 0.5,
      spin: 2.5, cores: 6, rageTop: 1.1, rageSpin: 1.8, rageGap: 0.7, rageBurst: 1,
      flee: { sound: "saucerWarp", spool: 0.75, jump: 0.3, dist: 260 },
      abilities: true,                               // abilities damage it; gravity and space events don't
      holeAvoid: 0.8, beamAvoid: 14, pulsarDmg: 0, pulsarCool: 0.6,
      // closeIn is unused. When ready and within ramFrom px, its rim flashes red for
      // ramTell s (coasting, ramTellThrust), then it charges for ramSecs at x ramMul speed. After any ram that lands it
      // breaks off: flies away for breakSecs, then stalks again. Touching it still hurts at any time.
      ramFrom: 90, ramTell: 0.45, ramTellThrust: 0, ramSecs: 0.8, ramMul: 1.25, ramTurn: 0.6, breakSecs: 3,
      lore: "A LIVING SAUCER, THE FASTEST THING THE HIVE HAS GROWN. IT DOESN'T HOLD A LANE: IT HUNTS YOU LIKE A PILOT, SLIPS BEHIND YOU, AND WHEN ITS RIM CORES FLARE RED IT MAKES ITS RUN. NO GRAVITY WELL HOLDS IT AND NO STAR BURNS IT.",
      weak: [
        "IT CAN'T TURN AS TIGHT AS YOU. AFTER EVERY RUN IT SWINGS WIDE. TURN INSIDE IT AND SHOOT.",
        "ITS RIM FLASHES RED BEFORE IT FIRES OR RAMS. BREAK SIDEWAYS THEN.",
        "IT WANTS TO BE BEHIND YOU. KEEP TURNING TO FACE IT.",
        "YOUR ABILITIES HURT IT. NO OTHER MINI BOSS FEELS THEM.",
      ] },
    // THE BIG ELITES are warships: top px/s, turn rad/s, accel / brake px/s/s, grip: how fast sideways drift bleeds off (/s).
    // More than farOff px away they burn at farThrust x top. bells: their engines [px along, px across], bellW px wide,
    // plume: the flame's length at full thrust. Stalled, they drift (stallDrag /s) turning at stallSpin rad/s, and touching
    // them does no harm. A big meteor in the way does rockDmg and stalls them rockStall s, at most every rockCool s. Below half hp: rageTop x speed.
    // THE MARAUDER: a run aims pass px to the side of where you will be (lead: how much of your drift it counts), for at
    // most runMax s. Within range px, with you within gunArc rad of straight out from a battery: tell s, then shots rounds
    // shotGap s apart (shotSpeed x a raider shot, fan rad between them), the guns swinging at most gunSwing rad (aimLead:
    // how much they lead you), while it turns at fireTurn x. Then burnSecs at burnMul x top, then it comes about for
    // aboutSecs at aboutThrust and aboutTurn x. All that time shots within sternArc rad of straight behind do sternMul x.
    //   batteries: gunHp hits each, gunR px, gunU / gunV px along / across. Knocking one out does gunDmg on top, pays
    //   gunPoints and lasts gunFix s; both out stalls it stallSecs (sternMul x from any side).
    //   below half hp: rageShots more rounds, rageAbout x the time to come about
    marauder: { name: "THE MARAUDER", arrive: "warshipArrive", col: ["#ffb03a", "#a8601a", "#ffe8c0"],
      hp: 20, hpStep: 4, r: 8, enter: 110, points: 2500, gems: 1, xp: 15, barY: 1,
      top: 108, turn: 2.3, accel: 130, brake: 90, grip: 2.6, enterSecs: 1.3, farOff: 150, farThrust: 1.25,
      bells: [[-9.3, -3.7], [-9.3, 3.7]], bellW: 2, plume: 9, stallDrag: 0.9, stallSpin: 0.7,
      pass: 46, lead: 0.7, runMax: 6, range: 95, gunArc: 0.85, tell: 0.5, shots: 3, rageShots: 1, shotGap: 0.13, shotSpeed: 1.2, fan: 0.12, gunSwing: 0.6, aimLead: 0.6, fireTurn: 0.35,
      burnSecs: 0.6, burnMul: 1.3, aboutSecs: 1.3, aboutThrust: 0.55, aboutTurn: 0.75, sternArc: 0.85, sternMul: 2,
      gunHp: 3, gunR: 2.6, gunU: -2, gunV: 7, gunDmg: 1, gunPoints: 300, gunFix: 8, stallSecs: 2.6,
      rockDmg: 2, rockStall: 2.2, rockCool: 5, rageTop: 1.12, rageAbout: 0.75,
      holeAvoid: 0.9, beamAvoid: 14, pulsarDmg: 1, pulsarCool: 0.6,
      lore: "A RAIDER GUNSHIP, TAKEN WHOLE. THE HIVE GREW THROUGH ITS HULL AND PUT A CORE WHERE THE PILOT SAT. IT STILL FIGHTS THE WAY RAIDERS DID: FLY PAST CLOSE, EMPTY A BROADSIDE, COME ROUND AND DO IT AGAIN.",
      weak: [
        "ITS GUNS ARE ON ITS SIDES. STAY AHEAD OF IT OR BEHIND IT AND THEY CAN'T REACH YOU.",
        "AFTER EACH BROADSIDE IT SWINGS WIDE WITH ITS ENGINES GLOWING. HIT ITS STERN THEN FOR DOUBLE.",
        "SHOOT OUT THE GUNS ON ONE SIDE AND THAT SIDE IS SAFE UNTIL IT REPAIRS THEM. LOSE BOTH AND IT STALLS.",
        "IT DOESN'T STEER ROUND METEORS. A BIG ONE IN ITS WAY HURTS IT AND STALLS IT.",
        "ABILITIES DON'T HURT IT. ALLIES DO.",
      ] },
    // THE BOMBARD: flies straight at where you will be (lead). Within range px and aimArc rad of its bow, every gap [s]
    // (firstRun for the first): tell s at tellThrust, then a pair of torpedoes, then it breaks away breakTurn rad to one side
    // for burnSecs at burnMul x top. Closer than tooClose px and past you, it breaks away too.
    //   tubes (tubeU / tubeV px along / across): cookHits damage from within tubeArc rad of the bow during the tell sets a
    //   torpedo off inside: cookDmg on top, cookPoints, no launch, and it stalls stallSecs.
    //   torpedoes leave splay rad to each side at torpSpeed[0] px/s, reach torpSpeed[1] (torpAccel), turn after you at
    //   torpTurn rad/s once torpWake s old (slowing to torpSlow px/s while you are more than torpWide rad off their nose), and burn out after torpLife s. A shot within torpR px sets one off (torpPoints);
    //   so does a meteor. One older than torpArm s that touches the Bombard does ownDmg to it, pays ownPoints and stalls it.
    //   below half hp: rageSalvos pairs salvoGap s apart, rageGap x gap
    bombard: { name: "THE BOMBARD", arrive: "warshipArrive", col: ["#7dffc0", "#2a9a72", "#e0fff2"],
      hp: 20, hpStep: 4, r: 8, hitPad: 1, enter: 100, points: 2500, gems: 1, xp: 15, barY: 1,
      top: 92, turn: 1.9, accel: 110, brake: 110, grip: 2.2, enterSecs: 1.4, farOff: 170, farThrust: 1.25,
      bells: [[-9, -4.3], [-9, 0], [-9, 4.3]], bellW: 2, plume: 8, stallDrag: 0.9, stallSpin: 0.6,
      lead: 0.5, range: 160, aimArc: 0.35, tooClose: 60, firstRun: [0.6, 1.2], gap: [2.4, 3.2], tell: 0.8, tellThrust: 0.55, salvoGap: 0.5, burnSecs: 1.1, burnMul: 1.3, breakTurn: 1.9,
      tubeU: 7.8, tubeV: 4.8, tubeArc: 0.8, cookHits: 3, cookDmg: 2, cookPoints: 400, stallSecs: 1.8,
      splay: 0.5, torpSpeed: [70, 132], torpAccel: 50, torpWide: 1.2, torpSlow: 35, torpTurn: 1.6, torpWake: 0.3, torpLife: 4.2, torpR: 4, torpPoints: 100, torpArm: 1.5, ownDmg: 3, ownPoints: 500,
      rockDmg: 2, rockStall: 1.8, rockCool: 5, rageTop: 1.12, rageSalvos: 2, rageGap: 0.85,
      holeAvoid: 0.9, beamAvoid: 14, pulsarDmg: 1, pulsarCool: 0.6,
      lore: "A TORPEDO BOAT THAT ONCE HUNTED FLEET CONVOYS. ITS MAGAZINES RAN DRY YEARS AGO, SO THE HIVE GROWS NEW TORPEDOES IN ITS TUBES. EACH ONE HAS JUST ENOUGH MIND TO WANT YOU.",
      weak: [
        "ITS TORPEDOES CAN'T TURN AS TIGHT AS YOU. BREAK SIDEWAYS LATE, SHOOT THEM, OR LEAD THEM INTO A METEOR.",
        "THEY DON'T KNOW FRIEND FROM FOE. LEAD ONE BACK INTO THE BOMBARD AND IT STALLS.",
        "WHEN ITS TUBES GLOW RED, FIRE INTO ITS BOW. A TORPEDO GOES OFF INSIDE AND NONE COME OUT.",
        "IT BREAKS AWAY AFTER EVERY LAUNCH. CHASE IT.",
        "ALLIES HURT IT, ABILITIES DON'T. SHOTS FROM BOTH SET OFF ITS TORPEDOES.",
      ] },
    // THE HAULER: hooks the nearest big or medium meteor within reach px of its rock face (a medium one counts as midWorse px
    // farther) and reels it in at reel px/s until cable px are left. With nothing to hook for wait s, one drifts in.
    // Then it tows it (towDrag: how fast its swing dies, /s) for a spot pass px beside you. After towMin s and within range
    // px: tell s of whirling it (spinFrom to spinTo rad/s, flying at swingThrust), then it lets go once it points at you, at
    // most maxWait s later: throwSpeed px/s, leading you by throwLead, for throwSecs, then it keeps throwKeep of its speed.
    // It breaks away (breakTurn, burnSecs, burnMul) and hooks again gap s later. Breaking its meteor does snapDmg, pays
    // snapPoints and stalls it stallSecs, taking stallMul x. Meteors don't hurt it.
    //   below half hp: rageThrow x as fast a throw, rageGap x gap
    hauler: { name: "THE HAULER", arrive: "warshipArrive", col: ["#ffe45a", "#a88a1e", "#fffad0"],
      hp: 20, hpStep: 4, r: 8, hitPad: 1, enter: 100, points: 2500, gems: 1, xp: 15, barY: 1,
      top: 96, turn: 2, accel: 120, brake: 100, grip: 2.4, enterSecs: 1.3, farOff: 170, farThrust: 1.2,
      bells: [[-8.5, -7.3], [-8.5, 7.3]], bellW: 2.6, plume: 7, stallDrag: 0.9, stallSpin: 0.6,
      hookU: -7, reach: 46, midWorse: 60, reel: 45, cable: 13, wait: 1.5, towDrag: 0.8, towMin: 0.8, lead: 0.6, pass: 60, range: 135,
      tell: 1, spinFrom: 2.5, spinTo: 7.5, maxWait: 1, swingThrust: 0.35, throwSpeed: 165, throwLead: 0.5, throwSecs: 1.5, throwKeep: 0.3, breakTurn: 1.9,
      burnSecs: 0.9, burnMul: 1.3, gap: 0.8, snapDmg: 2, snapPoints: 300, stallSecs: 2.2, stallMul: 2, rageTop: 1.12, rageThrow: 1.2, rageGap: 0.4,
      holeAvoid: 0.9, beamAvoid: 14, pulsarDmg: 1, pulsarCool: 0.6,
      lore: "A SALVAGE TUG WITH NO GUNS AT ALL. IT NEVER NEEDED ANY. THE RAIDERS USED IT TO DRAG WRECKS HOME, AND THE HIVE USES IT TO THROW ROCKS AT WHATEVER STILL MOVES.",
      weak: [
        "BREAK THE METEOR ON ITS CABLE. THE CABLE WHIPS BACK, AND THE HAULER STALLS AND TAKES DOUBLE.",
        "WHEN THE CABLE GLOWS RED IT IS ABOUT TO LET GO. BREAK SIDEWAYS, OR SHOOT THE METEOR IN THE AIR.",
        "THE METEOR SHIELDS IT. HIT IT FROM THE SIDE THE ROCK ISN'T ON.",
        "IT HAS NO GUNS. WITH NOTHING ON THE CABLE IT CAN ONLY RAM YOU.",
        "ABILITIES DON'T HURT IT. ALLIES DO.",
      ] },
    // THE MIRAGE: it and its two holograms circle you ring px out for circle s, then, within range px: tell s (tellThrust,
    // tellTurn x turn), then all three dive for diveSecs at diveMul x top, miss rad to one side of you. The real one fires
    // shots rounds shotGap s apart (shotSpeed x a raider shot, leading by aimLead). Then a flash, and the real one may have
    // traded places. flicker: share of the time a hologram shows faint. One hit pops a hologram (imagePoints). With both
    // gone it stalls stallSecs, taking stallMul x, and then has both again. tipU / tipV: its projectors.
    //   below half hp: rageShots more rounds, rageCircle x circle
    mirage: { name: "THE MIRAGE", arrive: "warshipArrive", col: ["#a8a0ff", "#5a50c0", "#eceaff"],
      hp: 20, hpStep: 4, r: 7, hitPad: 1, enter: 120, points: 2500, gems: 1, xp: 15, barY: 1,
      top: 112, turn: 2.8, accel: 170, brake: 140, grip: 3, enterSecs: 1.2, farThrust: 1.3,
      bells: [[-8.3, 0]], bellW: 2.4, plume: 10, stallDrag: 0.9, stallSpin: 0.8,
      ring: 105, circle: 2.4, range: 190, tell: 0.7, tellThrust: 0.35, tellTurn: 1.8, diveSecs: 1.2, diveMul: 1.45, miss: 0.22,
      shots: 2, rageShots: 1, shotGap: 0.18, shotSpeed: 1.1, aimLead: 0.5, flicker: 0.14, imagePoints: 150, stallSecs: 2.6, stallMul: 2, tipU: 6.3, tipV: 8.7,
      rageTop: 1.1, rageCircle: 0.65,
      holeAvoid: 0.9, beamAvoid: 14, pulsarDmg: 1, pulsarCool: 0.6,
      lore: "A RAIDER SPY SHIP. IT USED TO SLIP PAST FLEET PATROLS BEHIND PICTURES OF ITSELF. THE HIVE LIKED THE PICTURES. NOW THREE OF THEM COME FOR YOU AND ONLY ONE IS THERE.",
      weak: [
        "THE HOLOGRAMS FLICKER. THE REAL ONE NEVER DOES.",
        "ONE SHOT POPS A HOLOGRAM. POP BOTH AND IT STALLS AND TAKES DOUBLE.",
        "ONLY THE REAL ONE SHOOTS, AND ONLY THE REAL ONE CAN RAM YOU.",
        "AFTER EVERY FLASH THEY MAY HAVE TRADED PLACES. LOOK AGAIN.",
        "SEEKING SHOTS ALWAYS GO FOR THE REAL ONE. ALLIES HURT IT, ABILITIES DON'T. SHOTS FROM BOTH POP HOLOGRAMS.",
      ] },
    // THE FIREBRAND: heads for where you will be (lead), circle px to one side. Within range px and gap s into the run: tell
    // s at tellThrust, then for laySecs it flies round you circle px out (layMul x top, layTurn x turn), dropping burning
    // fuel every fireStep px. The fire is fireR px wide each way, burns after fireArm s and for fireLife s; it hurts you once
    // and leaves a hole fireGap px wide. Then it is dry: aboutSecs at aboutThrust.
    //   tanks (tankU / tankV px along / across, tankR px): tankHits damage to them during the tell and the burn blows one:
    //   tankDmg on top, tankPoints, its fire goes out and it stalls stallSecs, taking stallMul x.
    //   below half hp: rageLay x laySecs, rageAbout x aboutSecs
    firebrand: { name: "THE FIREBRAND", arrive: "warshipArrive", col: ["#ff7a2a", "#b03a10", "#ffe0a0"],
      hp: 20, hpStep: 4, r: 8, hitPad: 1, enter: 100, points: 2500, gems: 1, xp: 15, barY: 1,
      top: 98, turn: 2.2, accel: 130, brake: 100, grip: 3, enterSecs: 1.3, farOff: 170, farThrust: 1.25,
      bells: [[-9.3, -1.8], [-9.3, 1.8]], bellW: 2.8, plume: 9, stallDrag: 0.9, stallSpin: 0.6,
      lead: 0.7, circle: 68, range: 125, gap: 0.5, tell: 0.6, tellThrust: 0.8, laySecs: 1.9, layMul: 1.4, layTurn: 1.35,
      fireStep: 4, fireR: 3, fireArm: 0.15, fireLife: 2.8, fireGap: 16, aboutSecs: 1.7, aboutThrust: 0.5,
      tankU: -0.7, tankV: 6, tankR: 3, tankHits: 4, tankDmg: 2, tankPoints: 400, stallSecs: 2.4, stallMul: 2,
      rockDmg: 2, rockStall: 2, rockCool: 5, rageTop: 1.1, rageLay: 1.35, rageAbout: 0.75,
      holeAvoid: 0.9, beamAvoid: 14, pulsarDmg: 1, pulsarCool: 0.6,
      lore: "A FUEL TANKER, THE LAST ONE THE RAIDERS HAD. THE HIVE HAS NO USE FOR FUEL, SO IT OPENS THE VALVES, LIGHTS WHAT COMES OUT AND DRAWS A RING AROUND YOU WITH IT.",
      weak: [
        "THE RING NEVER QUITE CLOSES. WHEN ITS BURNER GLOWS RED, HEAD OUT BEFORE THE FIRE GOES ROUND.",
        "WHILE IT BURNS ITS TANKS GLOW. SHOOT THEM: ONE GOES UP, THE FIRE DIES AND IT STALLS.",
        "YOUR SHOTS FLY THROUGH THE FIRE. YOU DON'T.",
        "AFTER A RING IT IS DRY AND SLOW. THAT IS YOUR TURN.",
        "A BIG METEOR IN ITS WAY STALLS IT. ABILITIES DON'T HURT IT. ALLIES DO.",
      ] },
    // b82 THE STALKER (doc: Stalker alpha, a Ravager the hive kept feeding): the second fast mini boss. It circles you
    // CLOAKED (a shimmer; your shots pass through it and it can't touch you) at band [px], top px/s, turn rad/s, accel,
    // drifting (orbit, wander at wanderRate). When its cooldown (gap [s], firstRun for the first) is up and you are within
    // range px it DECLOAKS: tell s (red ring, it brakes to tellSlow x at tellBrake /s, so the line it shows stays put, and aims at you, leading by lead x its
    // flight time, but holds its line for the last lock s: move then and it misses), then LUNGES in a straight
    // line at lunge px/s for lungeMin..lungeMax s (it flies about overshoot px past where it aimed). Your shots
    // hit it from the tell on, but only the lunge itself hurts you. It won't decloak where your drift would pass within clear px
    // of it during the tell + clearSecs, unless it has waited patience s for a better spot. After a lunge it is DAZED dazeSecs at dazeSlow x speed, visible,
    // then cloaks again over cloakSecs. Ramming you also ends the lunge (it breaks off and is dazed). A lunge that hits a
    // meteor smashes it, does rockDmg to the Stalker and dazes it rockDaze s instead.
    // Below half hp: rageLunges lunges in a row (the next one aims again for rageTell s, leading by rageLead, and holds its
    // line for the last rageLock s of it), rageGap x gap.
    // r is its body: what rams you and what a meteor stops. hitPad: px wider for your shots, so its mandibles and shoulders count.
    stalker: { name: "THE STALKER", arrive: "stalkerArrive", col: ["#ff6a2a", "#a83a12", "#ffc8a0"],
      // easy: numbers it uses instead on its first visit (before any dive) on a small field, under fieldMax phone fields
      // (the Duo is about 1.8, an iPad about 2.7)
      easy: { fieldMax: 2, tell: 1, rageTell: 0.85, lunge: 240 },
      flee: { sound: "stalkerVanish", flicker: 0.8, secs: 1.5, drift: 55 },
      hp: 12, hpStep: 4, r: 6, hitPad: 1, enter: 150, points: 2000, gems: 1, xp: 15, barY: 0.6,
      top: 150, turn: 3.0, accel: 220, band: [95, 130], orbit: 0.45, wander: 0.6, wanderRate: 0.35, enterSecs: 1.0,
      range: 170, gap: [2.4, 3.4], firstRun: [1.8, 2.6], tell: 0.7, lock: 0.4, rageTell: 0.8, rageLock: 0.45, rageLead: 0, tellSlow: 0.25, tellBrake: 9, clear: 34, clearSecs: 0.4, patience: 1.5, lead: 0,
      lunge: 300, overshoot: 50, lungeMin: 0.35, lungeMax: 0.9, dazeSecs: 2.6, dazeSlow: 0.25, cloakSecs: 0.4,
      rockDmg: 2, rockDaze: 3.4, rageLunges: 2, rageGap: 0.75,
      holeAvoid: 0.8, beamAvoid: 14, pulsarDmg: 1, pulsarCool: 0.6,
      lore: "A RAVAGER THE HIVE KEPT FEEDING UNTIL ITS SHELL LEARNED TO BEND LIGHT. YOU WON'T SEE A STALKER, ONLY A SHIMMER CIRCLING YOU, AND YOUR SHOTS GO RIGHT THROUGH IT. THEN IT SHOWS ITSELF, FLARES RED AND LUNGES.",
      weak: [
        "HOLD YOUR FIRE WHILE IT IS CLOAKED. SHOTS PASS THROUGH IT. ONLY ITS LUNGE CAN HURT YOU.",
        "IT LOCKS ITS LINE JUST BEFORE IT LUNGES. SLIP ASIDE THEN, AND IT FLIES PAST.",
        "AFTER A LUNGE IT HANGS DAZED. TURN AND SHOOT. BADLY HURT, IT LUNGES TWICE FIRST.",
        "PUT A METEOR IN ITS WAY. HITTING ONE HURTS IT AND DAZES IT FOR LONGER.",
        "ABILITIES DON'T HURT IT. ALLIES DO.",
      ] } },
  // b77 (Connor: make the Harrow the strongest): the Spindle comes first (wave 5), the Maw second, and the Harrow last
  // as the climax (wave 15), growing stronger each time it returns (boss.visits)
  bossOrder: ["spindle", "maw", "harrow"],
  bossShotLife: 1.4,                                   // every boss shot flies this many times as long as a raider shot (RAID.shotLife)
  bossGemLife: 3,
  // b76 shared boss kit: ichor [main, dark] (Vetch blood: chips off plates, the break-up), and the break-up itself:
  // secs long, a burst every every s along the hull, then the core goes in a last flash
  ichor: ["#9dffb0", "#3aa858"],
  bossWreck: { secs: 1.2, every: 0.09 },                                      // a boss's iridium lasts this many seconds longer than usual
  boss: {
    id: "harrow", sprite: "harrow", short: "HARROW", lore: "THE HARROW WAS A FLEET ORE TENDER ONCE. THE RAIDERS GUTTED IT, AND THEN THE VETCH ATE THE RAIDERS AND GREW INTO THE HULL. NOW A COMMANDER CORE BEATS WHERE THE BRIDGE WAS, THREE NERVE NODES FEED ITS SHIELD, AND ITS DECK STILL LAUNCHES DRONES.",
    weak: [
      "KILL THE NERVE NODES CIRCLING IT. WITH ALL UP NOTHING GETS THROUGH. EACH ONE DOWN LETS MORE IN.",
      "ALL NODES DOWN IS YOUR MOMENT. THEY COME BACK IF YOU WAIT, AND EACH TIME A PLATE TEARS OFF ITS HULL.",
      "WHEN ITS CORE FLASHES RED, ALL ITS DRONES FIRE AT ONCE. KILL DRONES EARLY, OR GET BEHIND A METEOR.",
      "IN ITS LAST STAND, DEAD NODES STAY DEAD.",
    ],
    deep: [
      "PAST SECTOR 15 IT HAS A FOURTH NODE, AND EVERY DRONE ON SCREEN ANSWERS ITS SIGNAL.",
    ],
    name: "THE HARROW", every: 5, hp: 24, hpStep: 2,   // hits: 14, +5 each time it returns
    shotGap: [1.15, 0.8],                              // seconds between attacks (calm, below half hp)
    // b76 (Connor's boss rework, the Vetch era): a 40x16 Vetch-grown ore tender. w/h is its hit box (a little inside the art)
    w: 38, h: 14, points: 7000, gems: 5, xp: 45,       // b77: the strongest boss pays the most
    enterDelay: 2.5, home: 40,
    patrolInset: 50,                                   // px kept from the side edges (its relay ring stays on screen)
    firstAttack: 2.2,                                  // s after it arrives to its first move
    // it flies in from a random point on a random edge (no safe spot to camp) to a spot near the top:
    // at least enterSpeed px/s, and fast enough to arrive within enterSecs
    enterSpeed: 110, enterSecs: 1.5,
    contactGrace: 0.5,                                 // it can't ram you while flying in, nor for this long after it arrives
    shotSpeed: 1.15, lead: 0.5,                        // its aimed barb: speed x a raider shot, lead: aims this much ahead of you
    rageWing: 2,                                       // at half hp it calls this many more Drones
    // b76 MOVEMENT (no more patrol rail): it steers with bossWander() (game/bosses.js) inside a box share x the lane
    // wide, the lane being patrolInset from the sides and home .. low x the field tall. Every reloc [min, max] s the box
    // moves to another part of the sky and it glides there in one long curve. relaySlow() still slows it.
    move: { speed: 40, turn: 1.6, accel: 40, wanderRate: 0.3, slowR: 30, rage: 1.3,
            burst: [1.6, [0.5, 0.9]], glide: [0.6, [0.9, 1.8]], low: 0.42, share: 0.45, reloc: [8, 14] },
    // b76 ATTACKS: it runs through cycle (rage: rageCycle) one step per shotGap. shot = one aimed barb. launch = its deck
    // drops deck.n Drones (never more than deck.cap of its own alive). volley = COMMAND VOLLEY, its one deadly attack:
    // its core flickers red with threads to every Drone it commands (volley.tell s, the red tell ring), then each of
    // them fires one barb at you at once (speed x a raider shot, lead like above). With no Drone to command, it launches.
    cycle: ["shot", "shot", "shot", "launch", "shot", "shot", "volley"],
    rageCycle: ["shot", "shot", "launch", "shot", "volley"],
    deck: { n: 2, cap: 2, kinds: ["manta"] },          // kinds: what it launches, in turn
    // b77 TROOPS (Connor: it can spawn more troops): every time a hull phase breaks it also launches a squad from its deck
    squad: ["manta", "manta"],
    // b77 VISITS: each return adds layers (visits[0] = its 2nd fight, the last one repeats). relays merge into relays.
    //   a 4th nerve node (the shield table gets a step), a bigger deck that also launches Weavers and Ravagers, squads
    //   with them, a bigger rage wing, and a volley with all: every Drone on screen answers it, not just its own
    //   (never more than volley.max of them, nearest you first)
    visits: [
      { relays: { n: 4, shield: [1, 0.5, 0.25, 0.1, 0] }, deck: { n: 3, cap: 4, kinds: ["manta", "manta", "skimmer"] },
        squad: ["manta", "manta", "skimmer"], volley: { tell: 0.5, speed: 1.0, lead: 0.3, all: true, max: 6 }, rageWing: 3 },
      { relays: { n: 4, shield: [1, 0.5, 0.25, 0.1, 0], respawn: 8 }, deck: { n: 3, cap: 5, kinds: ["manta", "skimmer", "lancer"] },
        squad: ["manta", "manta", "skimmer", "lancer"], volley: { tell: 0.5, speed: 1.05, lead: 0.35, all: true, max: 7 }, rageWing: 3,
        cycle: ["shot", "shot", "launch", "shot", "shot", "volley"], rageCycle: ["shot", "launch", "shot", "volley"] },
    ],
    volley: { tell: 0.5, speed: 1.0, lead: 0.3 },
    core: { x: 0, y: -2, r: 7 },                       // its commander core (px from its center): heartbeat glow, tell ring
    // b76 PLATES: each hull phase you break tears off the next plate (sprite, x/y px from its top left, flip), in order;
    // a fight with phases relay phases uses the first phases - 1 of them, so the last phase is always bare chitin
    plates: [{ sprite: "harrow_plate", x: 0, y: 5 }, { sprite: "harrow_plate", x: 31, y: 5, flip: true }, { sprite: "harrow_plateT", x: 13, y: 2 }],
    lastStand: true,                                   // b76: in its last phase the nerve nodes it loses don't come back
    // Drones that fly in with it: 2 on one side, 1 on the other, then break off and fly as usual
    escort: { kind: "manta", pair: 2, single: 1, gap: 22, step: 13 },
    // b18 RELAYS (b76: drawn as NERVE NODES on living tendrils): n nodes orbit it (radius r px, spin rad/s) and feed its
    // shield. Its damage taken goes by how many still fly: shield[alive] (all 3 up: shots spark off). Each node you kill
    // slows its flying and its attacks by slow. Once all are down, they come back after respawn s (the clock only runs
    // while the shield is fully down). phases: every 1/phases of its hull you break, it calls all its nodes back (they
    // fly out from the hull over deploy s and can't be hit until out), so the fight is gated by nodes, not by hp.
    // The ring is wide (r 46, squashed to squash x r up and
    // down so it stays on screen), so one blast near the hull catches one or two, not all three.
    relays: { n: 3, hp: 3, r: 46, squash: 0.55, spin: 1.3, deploy: 3, respawn: 9, shield: [1, 0.4, 0.15, 0], slow: 0.15, phases: 4 },
    // its FIRST fight (wave 15, the third boss) uses these instead, so it is only a little softer than the rest: slightly
    // slower barbs that lead you less, fewer node hits and 3 hull phases. The volley keeps its tell.
    first: {
      shotGap: [1.4, 1.0], shotSpeed: 1.05, lead: 0.3,
      hp: 15,
      relays: { hp: 2, spin: 1.1, deploy: 2.5, respawn: 10, phases: 3 },
    },
  },
  // the Maw: warps in, drifts, fires fans of three, and now and then
  // inhales, dragging your ship toward it, then spits a wider fan
  maw: {
    id: "maw", name: "THE MAW", short: "MAW", sprite: "maw", hp: 32, hpStep: 7, w: 32, h: 15,   // 36x18 art, w/h its hit box
    points: 6000, gems: 4, xp: 40, warpSecs: 1.2, drift: 26, top: 0.12, low: 0.5,
    shotGap: [1.35, 1.0], shotSpeed: 1.0, lead: 0.35,
    inhaleEvery: 4, inhaleSecs: 3, pull: [70, 100],                                          // every 4th attack, 3 s
    // b76 (Connor's boss rework: no more fan shots): each attack is a STREAM of n barbs (rageN below half hp), gap s
    // apart, each one aimed at you again, so it chases you instead of filling a cone
    stream: { n: 3, gap: 0.16, rageN: 4 },
    // b76 SPIT-BACK, its one deadly attack (replaces the 7-shot spit fan): if its meal isn't swallowed when the breath
    // ends, it fires that meteor back at you at speed px/s, after the spitTell (the red tell on its mouth and the meteor).
    // The meteor flies fast for fast s, then slows to keep x that speed. No meal left: one big barb (big px) instead.
    spitBack: { speed: 130, fast: 1.6, keep: 0.25, big: 2 },
    core: { x: 0, y: 3, r: 7 },                        // its core, deep in the mouth (heartbeat glow, the tell, the weak point)
    // b76 PLATES: chitin scales torn off at each choke (sprite, x/y px from its top left); meal.phases - 1 of them
    plates: [{ sprite: "maw_plate", x: 3, y: 6 }, { sprite: "maw_plate", x: 15, y: 1 }, { sprite: "maw_plate", x: 27, y: 6 }],
    // MEAL: its hide shrugs off most damage: only armor of each hit gets through. When it inhales it also
    // reels in up to meal.n big/XL meteors within meal.range px (none near: it drags one in from the
    // void, call x range away, below it). A reeled meteor flies at its mouth at meal.speed px/s; your
    // shots don't break it, each one shoves it meal.push px/s faster (up to maxSpeed), and its own
    // shots pass through it. Swallowed before the inhale ends: it CHOKES for choke s, holding still and
    // holding fire, and its weak point takes weak x damage. Not in time: the meteor drifts free and it
    // spits as before. Its hull breaks in phases quarters: chipping through the hide stops at the
    // next phase line, each choke opens the next one and can take at most one phase (bite) before it
    // coughs the meteor up, so every ship needs 3 chokes however hard it hits.
    armor: 0.25,
    // Small screens (a phone field is ~250 px tall):
    // pull scales down on fields shorter than pullRefH px (iPad unchanged), the last spitTell s of each
    // inhale stop pulling and flash red before the spit, it warps in on the far side from the ship,
    // and the first Maw of a run (turn 1, like BOSS.first) is gentler (b76: shorter streams, a slower spit-back).
    pullRefH: 400, spitTell: 0.5,
    // b63 movement (Connor's pick): steers toward a goal wandering on smooth noise over the upper field (top..low),
    // darting and gliding (drift is unused).
    // speed px/s, turn rad/s, accel px/s/s, rage x speed below half hp. See bossWander() in game/bosses.js.
    move: { speed: 30, turn: 1.4, accel: 30, wanderRate: 0.25, slowR: 30, rage: 1.3,
            burst: [1.6, [0.5, 0.9]], glide: [0.55, [0.9, 1.8]] },
    first: { stream: { n: 2, gap: 0.2, rageN: 3 }, spitBack: { speed: 105, fast: 1.6, keep: 0.25, big: 2 } },
    // past the first expedition (CFG.expedition) it takes the row of that depth over the rest (row 1: sectors 16 to 30; the last row covers everything deeper):
    //   lunge  every `every` attacks, on number `at`: the red tell for tell s (it stops turning lock s before the end),
    //     then it bites along that line at speed px/s for up to reach px. It hangs there with its mouth open for daze s
    //     (daze armor: how much of each hit gets through), then swims back up at back px/s
    //   roar   a ring of sound: the tell for tell s, showing where the gap will be, then the ring spreads at speed px/s
    //     out to reach px. It hits within width px; slip through its gap (gap rad wide, off [min, max] rad to a side of you)
    dives: [
      { lunge: { every: 4, at: 2, tell: 0.8, lock: 0.3, speed: 270, reach: 170, daze: 1.6, armor: 0.6, back: 70 } },
      { lunge: { every: 4, at: 2, tell: 0.7, lock: 0.25, speed: 290, reach: 190, daze: 1.4, armor: 0.6, back: 80 },
        roar: { every: 8, at: 3, tell: 1, speed: 95, reach: 260, width: 2, gap: 1.2, off: [0.5, 1.1] } },
    ],
    meal: { n: 1, range: 150, call: 0.85, speed: 55, push: 22, maxSpeed: 170, choke: 3, weak: 1.5, phases: 4 },
    lore: "NOBODY BUILT THE MAW. IT IS THE VETCH ELDER, THE FEEDER THE BROOD CROSSED THE RIFT TO SERVE, AND IT SWALLOWS ORE, WRECKS AND LIGHT. ITS HIDE TURNS ASIDE MOST FIRE.",
    weak: [
      "WHEN IT INHALES IT PULLS IN A BIG METEOR. SHOOT THE METEOR TO PUSH IT INTO THE MOUTH FASTER.",
      "ONCE IT SWALLOWS THE METEOR IT CHOKES AND FREEZES, AND ITS OPEN THROAT TAKES EXTRA DAMAGE.",
      "WITHOUT A CHOKE YOU CAN'T FINISH IT. ITS HIDE LETS LITTLE IN, AND ONLY UP TO A POINT.",
      "TOO SLOW, AND ITS MOUTH FLASHES RED AND SPITS THE METEOR AT YOU. GET OUT OF THE WAY.",
    ],
    deep: [
      "PAST SECTOR 15 IT ALSO LUNGES DOWN A RED LINE, THEN HANGS THERE, EASIER TO HURT.",
    ],
  },
  // the Spindle: streaks across the sky to enter, then hangs near the top;
  // it marks a line through your ship and dashes along it, firing pairs between dashes
  spindle: {
    id: "spindle", name: "THE SPINDLE", short: "SPINDLE", sprite: "spindle", hp: 32, hpStep: 5, w: 36, h: 8,   // b76: 40x10 art, w/h its hit box
    points: 10000, gems: 4, xp: 30, home: 34, streakSpeed: 420,
    // a dash sheds shots up and down from its line (one pair every dropPx px)
    shotGap: [1.1, 0.8], pair: 0.24, shotSpeed: 1.15, lead: 0.5,
    dashEvery: 7, dashEveryRage: 5, warnSecs: 0.2, dashSpeed: 270, lowest: 0.62,
    // After a dash (dashRage: x dash speed below half hp) it slips off the side at exitSpeed,
    // glides back in at returnSpeed and holds fire for recover s
    // once back: your window to shoot it.
    dashRage: 1, exitSpeed: 200, returnSpeed: 70, recover: 1.2,
    dropPx: 44, dropSpeed: 0.65,
    // b63 movement (Connor's pick): its hover along the top steers toward a goal wandering on smooth noise (band: px
    // above/below home it may stray), darting and gliding. See bossWander().
    move: { speed: 70, turn: 2.6, accel: 150, wanderRate: 0.4, slowR: 24, rage: 1.25, band: [-6, 14],
            burst: [1.5, [0.35, 0.7]], glide: [0.5, [0.6, 1.4]] },
    // PYLONS: each dash leaves pylons.n pylons spread along its line (raider kind "pylon": hp 1, harmless
    // to touch, a ram pops it too), tethered to the Spindle by a spark line. Shoot one and a shock runs up
    // the tether: shock hits of damage (no matter where it flies) and a stun of stun s. Pop the whole set
    // and it OVERLOADS: overload s stunned instead. A set fades after life s or when it dashes again.
    pylons: { n: 2, shock: 1, stun: 0.8, overload: 2.5, life: 12 },
    // b76 (Connor's boss rework) THE BONDED SPINDLE:
    //   angle: a dash line slopes up to this many radians (about 30 deg) through you, kept on screen end to end
    //     (between 10 px from the top and lowBound x the field tall)
    //   plates: the raider hull plates still on its wings (x/y px from its top left), torn off as its hp falls to
    //     shedAt x its max; core: its amber pilot core (heartbeat glow)
    //   chain: from its fromShed-th shed plate on, chance a dash chains a second one straight back along a new line,
    //     marked halfway through the first (the second line still gets at least minWarn s of warning)
    //   slip: its SLIPSTREAM (Connor liked it): each dash's wake stays life s after it; fly along it (within width px,
    //     heading within align (cos) of its line, faster than minSpeed px/s) and you're pushed push px/s each second,
    //     up to max x your top speed, with drag x your drag while you're over top speed and decay px/s of that a second
    angle: 0.52, lowBound: 0.85,
    plates: [{ sprite: "spindle_plate", x: 3, y: 3 }, { sprite: "spindle_plate", x: 29, y: 3, flip: true }], shedAt: [0.67, 0.34],
    core: { x: 0, y: -1, r: 5 },
    chain: { fromShed: 1, chance: 0.6, minWarn: 0.3 },
    slip: { life: 1.5, width: 9, align: 0.75, minSpeed: 30, push: 160, max: 1.4, drag: 0.5, decay: 60 },
    // b77: its FIRST fight is now the run's first boss (wave 5, often a fresh ship): a little more warning, a slower dash,
    // gentler slopes, no chained dash, slower pairs
    first: { warnSecs: 0.65, dashSpeed: 200, angle: 0.35, chain: null, shotGap: [1.35, 1.0], shotSpeed: 1.0, lead: 0.3 },
    // past the first expedition (CFG.expedition) it takes the row of that depth over the rest (row 1: sectors 16 to 30; the last row covers everything deeper):
    //   split  a dash marks two lines that cross where you are. It flies one while an echo of it flies the other from the
    //     opposite side: harmless to shoot at, deadly to touch. Not on a chained dash. warnSecs: longer, there is more to read
    //   wire   the pods of a set are strung together by a live wire, deadly within width px once it has armed for arm s.
    //     Shoot a pod to cut it
    dives: [
      { warnSecs: 0.7, split: true },
      { warnSecs: 0.6, split: true, wire: { arm: 1.2, width: 1 } },
    ],
    lore: "A RAIDER COURIER THAT OUTRAN EVERY FLEET INTERCEPTOR, UNTIL THE VETCH CAUGHT IT. ITS PILOT IS STILL ABOARD, FUSED TO THE HULL, AND NEVER DOCKS. ITS WAKE IS STRONG ENOUGH TO THROW A SHIP FASTER THAN ITS OWN ENGINE CAN.",
    weak: [
      "A RED LINE SHOWS WHERE IT WILL DASH. GET OFF THE LINE.",
      "THE DASH LEAVES SPORE PODS TIED TO IT. SHOOT THEM. EACH ONE HURTS AND STUNS IT, AND THE LAST ONE STUNS IT FOR LONGER.",
      "AFTER A DASH IT GLIDES BACK IN SLOWLY AND HOLDS ITS FIRE. SHOOT IT THEN.",
      "FLY ALONG ITS WAKE FOR A BURST OF SPEED.",
    ],
    deep: [
      "PAST SECTOR 15 IT MARKS TWO LINES THAT CROSS WHERE YOU ARE, AND A DEADLY ECHO FLIES THE SECOND ONE.",
    ],
  },
  // the fast meteor: one to three streak across every wave, about 2 on average. The only meteor that carries iridium.
  // It fits the star it passes (game/fast.js): a comet near the suns, a splinter of the star near a neutron star, else a plain rock
  comets: {
    fromWave: 2, speed: 155, speedPerWave: 3, speedMax: 200, warn: 1, points: 1000,
    chance: [1],                                       // odds one comes this wave, by waves since the last one (1, 2, 3...; the last entry holds from there on)
    again: { chance: 0.62, gap: [6, 11], max: 2 },     // odds of another after each one, that many seconds later; at most max more a wave (a COMET STORM sends its own number)
    resend: [3, 5],                                    // one that smashes into a big meteor is sent again after this many seconds (not once the wave is won)
    delay: [4, 13],                                    // seconds into the wave it comes
    gems: 1, oreGems: 2,                               // iridium it leaves when it is shot down; oreGems: an ore-rich
                                                       // one, with a glowing colored trail and sparks (odds: the gemChance stat x the area's gems)
    bossDamage: 4,                                     // hits it does to the Harrow on the way through
    smash: { rock: 3, raider: 3, flitter: 5, boss: 3 }, // px of reach it smashes through (added to each one's size)
    // THE COMET (sun waves), looks only: its tail points away from the suns, tail[0] px long, up to tail[1] as it flares. It flares
    // within near px of a sun's edge. cols: its tail from head to end (an ore-rich one has its own, PALETTE.oreMeteors)
    sun: { near: 230, tail: [28, 72], cols: ["#ffffff", "#fff6e2", "#eadcc0", "#b9aa8e", "#6e6556"] },
    // THE STAR SHARD (neutron star waves): it passes the star pass[0..1] px off and curves round it. bend: how hard (px; keep it under
    // a third of pass[0], or the star would catch it). It never turns more than turnMax radians in all. cols: as above
    shard: { pass: [85, 125], bend: 28, turnMax: 2.4, cols: ["#ffffff", "#ffffff", "#d8e6f6", "#93a8c4", "#4a5a74"] },
    // THE TORN STAR (black hole waves): a glowing chunk of a star the hole pulled apart. As above; stretch: how long it is drawn, in
    // steps of its trail [far from the hole, right beside it]. The hole curves it but never pulls it in
    torn: { pass: [72, 112], bend: 26, turnMax: 2.4, stretch: [16, 30], cols: ["#ffffff", "#fff0c0", "#ffb347", "#ff6a3a", "#8a3cc8"] },
    // THE COURIER: an unarmed Vetch ship that comes in the place of a wave's first fast meteor. It carries more iridium than
    // one, and later fast meteors stay away until that is made up, so a run holds the same iridium in all.
    //   chance    odds one comes this wave, by waves since the last one (as above); never on a boss's wave
    //   gems, hp  the iridium it carries, and the hits it takes: each hit knocks one piece loose, the last one drops the rest
    //   speed, stay     px/s while it cruises, and s before it leaves by itself
    //   top, run        px/s once it runs, and s it keeps running round the field before it leaves for good
    //   hear, see, shy  px: it runs from a shot of yours this near, one coming straight at it, or your ship
    //   turn, accel, weave, margin   rad/s, px/s/s, radians it swings to each side as it runs, px it keeps from the edges
    courier: {
      fromWave: 3, chance: [0, 0.3, 0.5, 1], gems: 3, hp: 3, points: 1500, xp: 6,
      speed: 58, stay: 12, top: 138, run: 7, hear: 44, see: 130, shy: 46, turn: 3.2, accel: 260, weave: 0.35, margin: 34,
      lore: "THE HIVE TRADES IN IRIDIUM TOO. COURIERS CARRY IT BETWEEN NESTS IN SOFT SACS UNDER THE SHELL, TOO HEAVY TO LEAVE ROOM FOR A STING. THEY WERE BRED TO DO ONE THING ELSE, AND THAT IS RUN.",
      weak: [
        "UNARMED AND HARMLESS. FLY INTO IT AND ITS CARGO IS YOURS.",
        "IT CRUISES UNTIL A SHOT OR A SHIP COMES CLOSE. MAKE THE FIRST SHOT COUNT.",
        "EVERY HIT KNOCKS IRIDIUM LOOSE, AND IT RUNS. CHASE IT INTO A CORNER BEFORE IT LEAVES.",
      ],
    },
  },
  // b62 LARVAE (were Flitters; ids stay "flitter"): Vetch swarmlings in a tight clump (pack px between
  // neighbours) that drifts on smooth noise. One hit pops a larva and it bursts every larva within popR px,
  // so one shot clears most of a swarm. Harmless: your ship, orbiters and shield take nothing from them,
  // flying through just pops them. Left alone matureSecs (flashing the last warnSecs), a swarm of at least
  // matureMin turns into a Drone (the wave waits for it). A boss's larvae never mature.
  flitters: {
    lore: "VETCH YOUNG, STILL SOFT, PACKED SO TIGHT THAT THE SWARM MOVES LIKE ONE ANIMAL. MOST NEVER GROW UP. THE HIVE HATCHES MORE.",
    weak: [
      "HARMLESS. SHOOT ONE OR FLY THROUGH THEM, AND THE WHOLE CLUMP POPS.",
      "LEFT ALONE TOO LONG A SWARM FLASHES, THEN GROWS INTO A DRONE.",
    ],
    fromWave: 6, flock: 3, flockGrowEvery: 4, flockMax: 8,
    flocks: [[12, 3], [8, 2], [6, 1]],                 // [from wave, flocks per wave]
    speed: 20, speedPerWave: 1, speedPerWaveMax: 25, points: 60,
    gap: [6, 12], gapExtra: 4, safeSecs: 0.6,
    shipClear: 90,                                     // a swarm enters at least this far (px) from your ship
    steer: 1.2, wobble: 0.8, wanderRate: 0.45,         // how quickly the swarm turns; how much it wanders
    pack: 3.4, popR: 6.5, jiggle: 0.8,
    matureSecs: 12, warnSecs: 2.5, matureMin: 3,
  },

  // allies: the drones that circle your ship
  // ===================================================================
  // ORBITERS: allied drones circling the ship. Each blocks one hit for you.
  // Ships carry them (orbiters: [...] on each ship in ships.js), up to max,
  // and launch with all of them. Lost ones return at the next sector (or
  // with iridium). Every orbiter shares one ring (ring, spin) and keeps its
  // own spot on it, so they all circle in step.
  // ring: the ring's radius, x the ship's width in pixels, so orbiters fly closer to a small ship (9 px on a 9 x 9 one, 13 on a 13 x 13)
  // radius: px every ship's abilities keep clear for its orbiters (Nova Pulse, the escort's guard)
  // Each entry is one orbiter type at one level; there are no pair bonuses.
  //   cooldown  seconds between uses of its power (0 = none)
  //   power     "shield": adds charge (1 = a full shield) to your shield
  //   mods      what it adds to the ship's stats (data/config/stats.js) for as long as it flies
  //   sprite    picture in sprites.js       short  Hangar label
  // To add one: add an entry (e.g. attack3); for a new kind of power, add an
  // entry to ORBITER_POWERS (game/abilities.js).
  // ===================================================================
  orbiters: { max: 4, radius: 13, ring: 1, spin: 1.1,
    powerRetry: 0.5,                                                   // s to try again when a power had nothing to do
    hit: { rock: 0, shot: 2, flitter: 2 },
    legacy: { attack: "attack1", shield: "shield1" },                   // old save names
    classes: {
    attack1:  { name: "BOLT I",    short: "BLT1", sprite: "orbiter_attack1",  mods: { boltRearm: { mul: 0.8 } } },   // signature bolts take 20% fewer hits and re-arm 20% sooner
    attack2:  { name: "BOLT II",   short: "BLT2", sprite: "orbiter_attack2",  mods: { boltRearm: { mul: 0.8 } } },
    breaker1: { name: "BREAKER I", short: "BRK1", sprite: "orbiter_breaker1", mods: { rockDamage: { add: 1 }, chainChance: { add: 0.3 }, shatterShards: { add: 2 } } },   // big meteors break further, medium ones throw sparks, giants take fewer hits
    breaker2: { name: "BREAKER II",short: "BRK2", sprite: "orbiter_breaker2", mods: { rockDamage: { add: 1 }, chainChance: { add: 0.3 }, shatterShards: { add: 2 } } },
    shield1:  { name: "SHIELD I",  short: "SHD1", sprite: "orbiter_shield1",  cooldown: 10, power: "shield", charge: 0.5 },
    shield2:  { name: "SHIELD II", short: "SHD2", sprite: "orbiter_shield2",  cooldown: 10, power: "shield", charge: 0.5 },   // b83 (Connor): every shield orbiter adds 50%; II is just the faster timer
  } },
};
