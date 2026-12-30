"use strict";
/* =====================================================================
   NOVA — THE ROUTE: ACTS, AREAS AND HEAT
   ---------------------------------------------------------------------
   An expedition is three ACTS of five waves, each with its own star, sky
   colors and boss (`acts` and `route` below). Every wave has a set AREA
   (what the sector is like), and set HEAT modifiers (extra danger). Area and heat both raise the score multiplier.
   After a cleared wave a WORMHOLE opens on the LEFT, on the RIGHT or at
   the TOP, and flying into it starts the next one.
   Game code: game/paths.js, game/wormhole.js.
   ===================================================================== */
const AREAS = {
  start: "field",                    // the title screen's area

  // ===================================================================
  // THE ROUTE: one row per wave of the expedition, in order. A mission goes through the same rows again.
  //   name:  the wave's name, at its wormhole and on its banner (none on a boss's row: the boss is announced instead)
  //   area:  one of `types` below   heat: ids of the `heat` list below
  //   gate:  where the wormhole to it opens: "left", "right" or "top". With no gate the wave starts by itself:
  //          an act's opening wave after the boss (or the depot), and a boss after its act's 4th wave
  //   depot: true = the SUPPLY DEPOT comes after this wave, on the expedition and on a mission
  //          (the last wave of the expedition always has one)
  //   encounter: "wormholes" = a linked pair of wormholes opens in this wave, every run. Only on the expedition: dives roll for theirs
  //          (`heat` below). Keep it off waves with a superflare, where a pair would carry you out of cover
  //   alert: true = the wormhole to this wave opens with a warning sound
  //   diveName, diveArea, diveHeat: its name, area and heat on dives (none: the same)
  //   bonus, diveBonus: added to the wave's score multiplier (0.25 = +25%), on the expedition and on dives: later waves pay more
  // ===================================================================
  route: [
    // ACT I
    { name: "DYING STAR", diveName: "NEUTRON PAIR", area: "field", heat: [] },
    { name: "TWO SUNS", diveName: "RIPPLES", area: "ore", heat: [], bonus: 0.25, diveBonus: 0.5, gate: "left" },
    { name: "SOLAR FLARES", diveName: "DEATH SPIRAL", area: "raid", heat: [], bonus: 0.2, diveBonus: 0.5, gate: "right", encounter: "wormholes" },
    { name: "SUPERFLARE", diveName: "KILONOVA", area: "field", heat: [], bonus: 0.3, diveBonus: 0.5, gate: "top" },
    { area: "field", heat: [] },
    // ACT II
    { name: "THE CALM", area: "calm", heat: [], diveBonus: 0.25, encounter: "wormholes" },
    { name: "RED SUN", diveName: "MAGNETIC FIELD", area: "field", heat: [], diveArea: "comet", diveBonus: 0.55, gate: "left", alert: true },
    { name: "EMBERS", diveName: "PULSAR", area: "ore", heat: [], diveHeat: ["elite"], bonus: 0.2, diveBonus: 0.5, gate: "right", encounter: "wormholes" },
    { name: "EMBER STORM", diveName: "LIGHTNING TETHERS", area: "rift", heat: [], bonus: 0.25, diveBonus: 0.75, gate: "top" },
    { area: "field", heat: [], depot: true },
    // ACT III
    { name: "THE LULL", diveName: "THE DARK", area: "calm", heat: [], diveBonus: 0.25, encounter: "wormholes" },
    { name: "SHOCKWAVE", diveName: "CAPTURED STAR", area: "ore", heat: ["elite"], diveArea: "comet", diveBonus: 0.55, gate: "left", alert: true },
    { name: "TWIN SHOCKWAVES", diveName: "TIDAL DISRUPTION", area: "field", heat: [], diveArea: "raid", bonus: 0.2, diveBonus: 0.75, gate: "right" },
    { name: "TWIN SUPERFLARES", diveName: "FED QUASAR", area: "field", heat: [], diveArea: "rift", bonus: 0.55, diveBonus: 0.75, gate: "top" },
    { area: "field", heat: [] },
  ],
  // the three acts, `route.length / 3` waves each. palette: the sky and meteor colors, by name (data/palette.js)
  // divePalette: the same on dives (none: palette)
  acts: [
    { name: "ACT I", palette: "act1" },
    { name: "ACT II", palette: "ember", divePalette: "act2" },
    { name: "ACT III", palette: "white", divePalette: "act3" },
  ],

  gate: {
    openSecs: 0.6,                   // s after a won wave before the way to a depot opens
  },
  // the wormhole to the next wave: r px across its lip, its middle inset px from the LEFT or RIGHT edge and sideY of the way
  // down the field (clear of the ability buttons), or topY px down at the TOP. It opens over openSecs s, then draws your ship in
  // from `reach` away ([share of the field's short side, at least px, at most px]): pull px/s/s right at it, falling off with distance by the power falloff. You are through once you are within enter x r of its middle. The trip: inSecs s in, outSecs s
  // out of the other mouth, which opens exitPx px behind where your ship ends up.
  mouth: { r: 22, inset: 54, sideY: 0.3, topY: 52, openSecs: 0.9, reach: [0.4, 110, 230], pull: 480, falloff: 1.7, enter: 0.7, inSecs: 0.65, outSecs: 0.5, exitPx: 34 },
  slideSecs: 0.55,                   // any other sector change: old area slides out, new one slides in
  safeSecs: 1.2,                     // can't be hit for this long when the new sector starts
  enterPx: 44,                       // the ship comes in this far from the edge it enters by
  crumbleAfter: 0.3, crumbleSecs: 1, // leftover meteors crumble to dust (no points) once the wormhole opens
  stormGap: [4, 8],                  // seconds between comets in a Comet Storm

  // ===================================================================
  // AREAS
  //   score:   score multiplier for the sector (before heat)
  //   rocks:   x big meteors on the field     xl: + XL meteors
  //   raiders: x raiders to down              raiderDelay: x time between raiders      atOnce: + raiders on screen at once
  //   gems:    x odds a comet is ore-rich     comets: comets this sector (0 = the usual odds)
  //   elites:  x elite raider odds (data/config/enemies.js elites)
  //   depot:   the Supply Depot, not a wave (see depot below)   lore: its Codex entry
  // ===================================================================
  types: [
    { id: "field", name: "OPEN FIELD", short: "OPEN FIELD", col: "#62eaff",
      desc: "A NORMAL SECTOR", score: 1,
      lore: "OPEN SPACE ON THE FLEET'S OLD PATROL ROUTES. DRIFTING ROCK, SCATTERED ALIENS. THE CLOSEST THING TO QUIET THE FRONTIER HAS." },
    { id: "ore", name: "ORE BELT", short: "ORE BELT", col: "#ffcf5a",
      desc: "DENSE ROCK, RICHER COMETS", score: 1.1, rocks: 1.4, xl: 1, gems: 2.5,
      lore: "A BELT OF IRON-RICH ROCK THE FLEET ONCE MINED FOR HULL PLATE. CROWDED AND SLOW, BUT THE COMETS THAT CROSS IT ARE HEAVY WITH IRIDIUM." },
    { id: "raid", name: "HIVE LANE", short: "HIVE LANE", col: "#ff63c8",
      desc: "MORE ALIENS, SOONER", score: 1.3, rocks: 0.75, raiders: 1.4, raiderDelay: 0.75, elites: 2,
      lore: "THE ALIENS' OWN SUPPLY ROUTE. FEWER ROCKS TO HIDE BEHIND, MORE SHIPS TO FIGHT, AND THEIR ELITES PATROL HERE." },
    { id: "comet", name: "COMET STORM", short: "COMET STORM", col: "#7fe0ff",
      desc: "COMETS STREAK THROUGH", score: 1.2, comets: 4,
      lore: "A SECTOR CROSSED BY A SHATTERED COMET'S TRAIL. FRAGMENTS STREAK THROUGH WITHOUT WARNING. SHOOT THEM FOR THEIR IRIDIUM, OR STAY OUT OF THEIR WAY." },
    { id: "rift", name: "VOID RIFT", short: "VOID RIFT", col: "#c86cff",
      desc: "FEW ROCKS, LARVA SWARMS", score: 1.25, rocks: 0.6, flitters: 2,
      lore: "A TEAR WHERE THE STARS BEND WRONG. LARVAE POUR OUT OF IT IN SWARMS. FLEET SURVEYS SAY SOMETHING LARGE FEEDS AT ITS EDGE." },
    { id: "calm", name: "QUIET SPACE", short: "QUIET SPACE", col: "#a8c8e8",
      desc: "HARDLY AN ALIEN IN SIGHT", score: 1, rocks: 0.8, raiders: 0.5, raiderDelay: 1.3, atOnce: -1,
      lore: "THE BLAST SWEPT THIS SECTOR CLEAN. A FEW STRAGGLERS, A PASSING COMET, AND ON EVERY SCANNER THE SAME FAINT PULL FROM SOMEWHERE AHEAD." },
    { id: "depot", name: "SUPPLY DEPOT", short: "SUPPLY DEPOT", col: "#6ffff0", depot: true,
      desc: `SPEND ${CURRENCY} ON UPGRADES`, score: 1,
      lore: "AN AUTOMATED FLEET CACHE, STILL DRIFTING WHERE IT WAS LEFT. IT TRADES PARTS FOR IRIDIUM, NO QUESTIONS ASKED. NO ALIENS COME NEAR IT." },
  ],

  // ===================================================================
  // SUPPLY DEPOT: a calm stop (no wave) where you trade iridium for help.
  // It comes after the waves marked depot: true in `route`, and after the
  // last boss of the expedition, where you can bank and choose a mission.
  // LEAVE DEPOT brings you back up to the next wave.
  // Iridium you collect is counted on the HUD and carried between stops.
  //   items: what is on sale. give: life, use, ally or core   max: buys per run
  //   cost: iridium. Extra ships and ability uses have no cost here: their prices and the limit at
  //   each stop are CFG.loadout and abilities[].price
  //   waves: it works for this many waves after the stop, and is sold once a stop:
  //     ally    the wingman or gunship recharges speed x as fast
  //   exit: false = not sold at the depot before a mission (nor is the parts broker there)
  //   sold: false = never on sale, only a contract's pay
  //   gear: true = on the GEAR page instead of TRADE, wave: only at the depot after this wave (6 rows fit on the page)
  //     part: true = a ship part: yours once you beat the next finale (sector 15 or 30), lost if the run ends before it
  //     Items with no give are BLANKS: they can be bought and cost iridium, but do nothing yet
  // ===================================================================
  depot: {
    aheadSecs: 1.2,    // the pause after the wave is won, before the dive
    // the station: stationR px, sitting stationY of the way down the field,
    // clear of where the ship comes in, and at least stationGap px below the entry point
    stationR: 18, stationY: 0.62, stationGap: 70,
    items: [
      { id: "repair", name: "HULL REPAIR", desc: "+1 SPARE SHIP", max: 6, give: "life" },
      { id: "charge", name: "ABILITY USE", desc: "ONE MORE USE OF YOUR ABILITY", max: 99, give: "use" },
      { id: "ally", name: "ALLY OVERHAUL", desc: "FOR 5 WAVES YOUR ALLY RECHARGES TWICE AS FAST", cost: 4, max: 9, give: "ally", waves: 5, speed: 2, exit: false },
      { id: "core", name: "ABILITY CORE", desc: "ONE ABILITY CORE", max: 99, give: "core", sold: false },
      { id: "blankPart1", name: "BLANK SHIP PART 1", desc: "NO EFFECT YET. A PART", cost: 8, max: 1, gear: true, part: true, wave: 10 },
      { id: "blankPart2", name: "BLANK SHIP PART 2", desc: "NO EFFECT YET. BETTER PART", cost: 14, max: 1, gear: true, part: true, wave: 10 },
      { id: "blankAbility1", name: "BLANK ABILITY 1", desc: "NO EFFECT YET. AN ABILITY FOR THIS RUN", cost: 6, max: 1, gear: true, wave: 10 },
      { id: "blankAbility2", name: "BLANK ABILITY 2", desc: "NO EFFECT YET. A BETTER ABILITY FOR THIS RUN", cost: 12, max: 1, gear: true, wave: 10 },
      { id: "blankWeapon1", name: "BLANK WEAPON 1", desc: "NO EFFECT YET. A GUN FOR THIS RUN", cost: 10, max: 1, gear: true, wave: 10 },
      { id: "blankWeapon2", name: "BLANK WEAPON 2", desc: "NO EFFECT YET. A BETTER GUN FOR THIS RUN", cost: 18, max: 1, gear: true, wave: 10 },
      { id: "blankPart3", name: "BLANK SHIP PART 3", desc: "NO EFFECT YET. A PART", cost: 10, max: 1, gear: true, part: true, wave: 25 },
      { id: "blankPart4", name: "BLANK SHIP PART 4", desc: "NO EFFECT YET. BETTER PART", cost: 18, max: 1, gear: true, part: true, wave: 25 },
      { id: "blankAbility3", name: "BLANK ABILITY 3", desc: "NO EFFECT YET. AN ABILITY FOR THIS RUN", cost: 8, max: 1, gear: true, wave: 25 },
      { id: "blankAbility4", name: "BLANK ABILITY 4", desc: "NO EFFECT YET. A BETTER ABILITY FOR THIS RUN", cost: 16, max: 1, gear: true, wave: 25 },
      { id: "blankWeapon3", name: "BLANK WEAPON 3", desc: "NO EFFECT YET. A GUN FOR THIS RUN", cost: 12, max: 1, gear: true, wave: 25 },
      { id: "blankWeapon4", name: "BLANK WEAPON 4", desc: "NO EFFECT YET. A BETTER GUN FOR THIS RUN", cost: 22, max: 1, gear: true, wave: 25 },
    ],
    // the INTEL page names the next boss and sells one counter item for that fight
    // (cost: purse iridium, one per fight; it is used up when that boss dies). hint = what to do in the fight.
    //   spindle pods: each dash drops this many spore pods fewer (so fewer shots overload it)
    //   maw chokeMul: x how long each choke lasts (stunned, weak point open)
    //   harrow jam: the first jam times its nerve nodes come out, one stays home
    intel: {
      cost: 1,
      spindle: { name: "SPORE PRIMER", desc: "EACH DASH LEAVES ONE SPORE POD FEWER", pods: 1,
        hint: ["SHOOT THE SPORE PODS IT LEAVES ON ITS DASH LINE.", "EACH ONE SHOCKS IT. THE LAST OF A SET OVERLOADS IT."] },
      maw: { name: "BITTER BAIT", desc: "EVERY CHOKE LASTS 50% LONGER", chokeMul: 1.5,
        hint: ["SHOOT THE METEOR IT REELS IN TO PUSH IT INTO ITS MOUTH.", "WHILE IT CHOKES, HIT THE WEAK POINT."] },
      harrow: { name: "NODE JAMMER", desc: "ONE NERVE NODE STAYS HOME, TWICE", jam: 2,
        hint: ["SHOOT ITS NERVE NODES TO OPEN ITS SHIELD.", "ITS DRONES ALL FIRE AT ONCE AFTER A RED RING."] },
    },
    // CONTRACTS: each stop with a depot after it offers jobOffer of these; take one (free) and finish it before the next depot,
    // which fits its reward for free. pays = ids of `items` above with give. ev = the pilotEvent it counts (game/pilot.js), need = how many.
    jobOffer: 2,
    jobs: [
      { id: "elites", name: "ELITE HUNT", desc: "KILL 3 ELITES", ev: "elite", need: 3, pays: ["charge"] },
      { id: "clean", name: "CLEAN SWEEP", desc: "CLEAR 2 WAVES WITHOUT LOSING A SHIP", ev: "clean", need: 2, pays: ["core"] },
      { id: "boss", name: "FLAWLESS KILL", desc: "BEAT THE NEXT BOSS WITHOUT LOSING A SHIP", ev: "bossClean", need: 1, pays: ["charge", "core"] },
      { id: "gems", name: "PROSPECTOR", desc: `PICK UP 8 ${CURRENCY}`, ev: "gem", need: 8, pays: ["core"] },
      { id: "comets", name: "COMET CHASER", desc: "SHOOT DOWN 3 COMETS", ev: "comet", need: 3, pays: ["core"] },
    ],
  },

  // ===================================================================
  // HEAT MODIFIERS: extra danger for extra score. At most one on a wave, and few waves have one: the star is the main event (Connor).
  //   bonus: added to the score multiplier (0.25 = +25%)
  //   rockSpeed / shotSpeed / raiders / raiderDelay / rocks: multipliers
  //   flitters: + Flitter flocks
  //   elites: x elite raider odds
  // ===================================================================
  heat: [
    { id: "elite", name: "ELITE GUARD", bonus: 0.3, elites: 2 },
    // SECTOR EVENTS (b38): heat entries with event: are never rolled as ordinary heat. They come
    // from the corner star (AREAS.star below), and their rules live in AREAS.events / game/events.js.
    // They pay nothing themselves (bonus 0): the star pays once, at the end of each act.
    { id: "ev_supernova", event: "supernova", name: "DYING STARS", bonus: 0 },
    { id: "ev_kilonova", event: "kilonova", name: "KILONOVA", bonus: 0 },
    { id: "ev_pulsar", event: "pulsar", name: "PULSAR", bonus: 0 },
    { id: "ev_blackhole", event: "blackhole", name: "BLACK HOLE", bonus: 0 },
    // RANDOM ENCOUNTERS (random: true). On the expedition only the waves with `encounter` in the route have one. On dives they are rolled: on calm waves (21, 26) and under a star with room for them (star.roomy). How often:
    // encounter and calmEncounter in CFG.expedition.depths (data/config/game.js); one roll a wave, then one of these rows by weight.
    // bonusWave: true = only in a bonus wave (AREAS.bonus)
    { id: "ev_wormholes", event: "wormholes", name: "WORMHOLES", bonus: 0.2, fromWave: 16, weight: 3, random: true },
    { id: "ev_derelict", event: "derelict", name: "DERELICT FREIGHTER", short: "DERELICT SHIP", bonus: 0, bonusWave: true },
    { id: "ev_convoy", event: "convoy", name: "CONVOY AMBUSH", bonus: 0, bonusWave: true },
  ],

  // ===================================================================
  // SECTOR EVENTS: space phenomena and encounters that change the rules of a sector instead of adding
  // more enemies. The running one is shown in the wave banner in EVENT_COL with a star pip and has a
  // Codex entry. Game code: game/events.js (EV_TYPES registry).
  // ===================================================================
  // THE SUNS: a dying star follows the expedition, in a top corner (left or right, picked per run). In act I a second one joins it and
  // the two circle the field. In act II it has swollen into a red giant, alone in its corner. In act III both are back, and at its end they
  // collide. On dives other stars take their place, out in the field.
  // acts, one row each, counted from 1 again after every CFG.expedition.sectors sectors:
  //   from, to   its sectors   event: what they hold   dive: the event on dives instead
  //   stage      its first sector's entry in the event's `stages`, not on dives, where sector k uses entry k (none: 0)
  //   scene      how it ends: once its last sector is cleared the star brings the boss in (game/star.js), so there is no wormhole there.
  //              burst: light gathers in the star and bursts. supernova: the two suns collide. On dives the scene is the event's own
  // An act's opening wave has no event: its star only glows far off. The boss's sector has the event's `boss` entry of the same act, if any.
  // roomy: the events a random encounter (wormholes) may share a sector with. Never the pulsar or the black hole
  // pay: what clearing the last sector of an act pays (points, before the sector multiplier)
  // arrive: s each arrival scene takes (collapse: the merged star goes supernova once the expedition's last boss is down; leap: the burst of light after any other boss that opens an act), fade: s of light (or dark) left over the new field, bossSecs: s until the boss is there
  // collapse: the supernova, a harmless scene. As shares of its time: sink = the star has come down into view, dark = it has fallen in
  //   on itself, flash = the light breaks out. r = px it has shrunk to before it falls in, fade: s the blast takes to clear, before the depot. y = px down the field it blows.
  //   Its remnant stays in the sky until you leave: size = how far it reaches (x the field's short side), spread = s it takes to get there
  star: {
    acts: [
      { from: 1, to: 4, event: "supernova", stage: 0, scene: "burst", dive: "kilonova" },
      { from: 7, to: 9, event: "supernova", stage: 4, scene: "burst", dive: "pulsar" },
      { from: 12, to: 14, event: "supernova", stage: 7, scene: "supernova", dive: "blackhole" },
    ],
    roomy: ["supernova", "kilonova"],
    // BLOCKS: a mission with `blocks` (data/config/salvage.js) flies these three in its order instead of the route's dive waves. A block is a
    // calm wave, three waves that build one idea, then the boss. Nova Prime's three (drift, flares, storm) hold the same small neutron
    // star, Harbinger's (hole, captive, quasar) the same black hole.
    //   event    what its three waves hold. Their stages are blocks.<id> of that event (CFG.pulsar, events.blackhole below), easiest first
    //   palette  the sky and meteor colors, by name
    //   rows     its four waves: name, area, heat and bonus like the route's
    blocks: {
      drift: { event: "pulsar", palette: "act2", rows: [
        { name: "FAINT SIGNAL", area: "calm", heat: [] },
        { name: "DRIFTING STAR", area: "field", heat: [], bonus: 0.3 },
        { name: "BENT LIGHT", area: "ore", heat: [], bonus: 0.2 },
        { name: "DEEP WELL", area: "rift", heat: ["elite"], bonus: 0.25 }] },
      flares: { event: "pulsar", palette: "act2", rows: [
        { name: "STATIC", area: "calm", heat: [] },
        { name: "FIRST FLARE", area: "field", heat: [], bonus: 0.2 },
        { name: "TWIN FLARES", area: "ore", heat: [], bonus: 0.3 },
        { name: "GIANT FLARES", area: "field", heat: ["elite"], bonus: 0.2 }] },
      storm: { event: "pulsar", palette: "act2", rows: [
        { name: "LONG ORBIT", area: "calm", heat: [] },
        { name: "RESTLESS STAR", area: "ore", heat: [], bonus: 0.25 },
        { name: "RUNAWAY STAR", area: "raid", heat: [], bonus: 0.3 },
        { name: "STARQUAKE", area: "field", heat: [], bonus: 0.5 }] },
      hole: { event: "blackhole", palette: "act3", rows: [
        { name: "NO STARS", area: "calm", heat: [] },
        { name: "BLACK HOLE", area: "field", heat: [], bonus: 0.3 },
        { name: "SLINGSHOT", area: "ore", heat: ["elite"], bonus: 0.2 },
        { name: "EVENT HORIZON", area: "field", heat: [], bonus: 0.45 }] },
      captive: { event: "blackhole", palette: "act3", rows: [
        { name: "LAST LIGHT", area: "calm", heat: [] },
        { name: "CAPTURED STAR", area: "field", heat: [], bonus: 0.3 },
        { name: "TORN STAR", area: "ore", heat: ["elite"], bonus: 0.2 },
        { name: "STARFALL", area: "field", heat: [], bonus: 0.45 }] },
      quasar: { event: "blackhole", palette: "act3", rows: [
        { name: "THE DARK", area: "calm", heat: [] },
        { name: "QUASAR", area: "ore", heat: [], bonus: 0.25 },
        { name: "BRIGHTER", area: "field", heat: [], bonus: 0.4 },
        { name: "BLAZING HEART", area: "field", heat: [], bonus: 0.5 }] },
    },
    pay: { points: 2500 },
    arrive: { burst: 2.4, supernova: 3.2, kilonova: 2.6, pulsar: 2.4, blackhole: 2.2, leap: 2.4, collapse: 4 }, fade: 1.1, bossSecs: 0.7,
    collapse: { sink: 0.5, dark: 0.72, flash: 0.88, r: 78, fade: 2.4, y: 46, size: 0.42, spread: 6 },
    crash: [0.5, 34],                              // where the two dying stars meet: [share of the field's width, px down]
    whirl: [0.15, 1.6],                            // turns a second they circle each other at as they spiral in: [at first, at the end]
  },
  // BONUS WAVES: one after every boss of a mission but the last. No wave number, no star, no boss.
  //   order: they take turns, boss by boss (a mission can ask for one: `bonusWave` in data/config/salvage.js)
  //   types: name   area: its sector   rocks: x the meteors of a normal wave   raiders: x its aliens
  // It ends when a derelict's containers are all open (or it has drifted off) or a convoy is across, and the aliens are beaten.
  bonus: {
    order: ["derelict", "convoy"],
    types: {
      derelict: { name: "DERELICT FREIGHTER", area: "calm", rocks: 0.5, raiders: 0.55 },
      convoy:   { name: "CONVOY AMBUSH", area: "calm", rocks: 0.4, raiders: 0.55 },
    },
  },
  // LEGENDARY DROPS: one in every bonus wave. A derelict carries it in a glowing gold container, a convoy you get
  // across hands it over.
  // It lasts for the rest of the run. The game picks one of the types at random; max: how many of a type a run can stack.
  legendary: {
    max: 3, col: "#ffd23a",
    types: {
      cycler: { name: "STARFORGED CYCLER", desc: "FIRE RATE +15% THIS RUN", mods: { fireGap: { mul: 0.87 } } },
      core:   { name: "SIGNATURE CORE", desc: "BOLTS TAKE 30% FEWER HITS, +1 DAMAGE", mods: { boltRearm: { mul: 0.7 }, boltDamage: { add: 1 } } },
    },
  },
  eventCol: "#d58cff",
  events: {
    // a singularity pulls everything in: your ship, meteors, raiders and shots. Touching the
    // horizon is a hit (and flings you clear). Raiders it swallows count as your kills.
    // spot: [share of the field's width, px up from the bottom edge], on dives (a stage without `corner`). Far enough up that you can fly all the way round it.
    // launch: how far down the field (0 top, 1 bottom) ships launch, and arrive from below, while it is there
    // stages, by sector of its act: size = the horizon it starts at (or bigger, if it had grown past that),
    // max = the biggest it can grow there, pull = x its pull (none: 1), jets = it is a quasar (see jet),
    // pullAs = [start, max]: it pulls (strength and reach) like a hole this many px big, whatever size it is drawn (none: its own size),
    // reach = the share of growRMax it can reach, glow = how bright it is at least,
    // sling = its own numbers over the slingshot's below (the quasar throws you hard enough to outrun the Gyre)
    blackhole: { spot: [0.5, 96], launch: 0.22,
      // corner: it sits in a top corner, `inset` in from both edges (a share of the field's short side, least px, most px): 1 = the first dying
      //   star's corner, -1 = the other one. shotReach, shotBend: over the ones below, so only shots that pass right by it turn
      // attack: what it does to the field from there (game/corner.js), the first after first s, then every every[0..1] s, marked warn s ahead
      //   hurl: slings meteors of these sizes (0 big, 1 medium) at your ship, spread radians apart, at speed px/s; after fly s they burn out
      //   stream: n lumps of plasma, one every gap s, sweeping over arc radians across your ship. speed px/s, r px, cause: its name in the run stats
      // jet: over the jets' numbers below
      inset: [0.2, 56, 110],
      stages: [
        { size: 8, max: 13, reach: 0.35, glow: 0.4, corner: -1, shotReach: 0.3, shotBend: 350,
          attack: { kind: "hurl", first: 4, every: [6.5, 9], warn: 1.3, n: 1, sizes: [1, 1, 1], spread: 0.26, speed: 200, fly: 2.6 },
          dive: { corner: 0, glow: 0.2, shotReach: 0, shotBend: 0, attack: null, star: { orbit: [125, 78], secs: 9 } } },
        { size: 13, max: 20, reach: 0.75, glow: 0.7, pull: 1.25, corner: -1, shotReach: 0.3, shotBend: 350,
          attack: { kind: "stream", first: 4, every: [5.5, 7.5], warn: 1.1, n: 16, gap: 0.1, arc: 0.95, speed: 185, r: 4, cause: "plasma stream" },
          dive: { corner: 0, shotReach: 0, shotBend: 0, attack: null, star: { orbit: [118, 74], secs: 9, ribbon: true } } },
        { size: 16, max: 24, reach: 0.75, glow: 1, pull: 1.25, pullAs: [13, 20], jets: true, corner: -1, shotReach: 0.3, shotBend: 350, jet: { every: [4.5, 6.5] },
          dive: { corner: 0, shotReach: 0, shotBend: 0, jet: null, star: { orbit: [112, 72], secs: 12, ribbon: true, laps: 5 },
            sling: { max: 1.6, least: 240, close: [25, 80], assist: 380, assistIn: 110, outPull: 0.1, drag: 0.35, decay: 50 } },
          sling: { max: 1.6, least: 240, close: [75, 190], assist: 520, assistFalloff: 1.4, assistIn: 110, outPull: 0.1, drag: 0.18, decay: 20 } }],
      // HARBINGER'S MISSIONS (AREAS.star.blocks): the same hole all the way, in the corner across from the first dying star's.
      //   full: laid over the stage in the mission's last block, so only the idea a mission ends on reaches full strength
      //   blaze: its disk blazes like a quasar's
      blocks: {
        hole: [
          { size: 10, max: 13, reach: 0.2, glow: 0.45, corner: -1, shotReach: 0.3, shotBend: 350, breathe: true },
          { size: 12, max: 16, reach: 0.3, glow: 0.6, corner: -1, shotReach: 0.3, shotBend: 350, breathe: true,
            attack: { kind: "hurl", first: 5, every: [8, 11], warn: 1.4, n: 1, sizes: [1], spread: 0.3, speed: 190, fly: 2.6 } },
          { size: 14, max: 19, reach: 0.4, glow: 0.7, corner: -1, shotReach: 0.3, shotBend: 350, breathe: true,
            attack: { kind: "hurl", first: 5, every: [8, 11], warn: 1.4, n: 1, sizes: [1, 1], spread: 0.36, speed: 190, fly: 2.6 },
            full: { size: 18, max: 24, reach: 0.55, glow: 0.85,
              attack: { kind: "hurl", first: 5, every: [7.5, 10], warn: 1.4, n: 1, sizes: [1, 1, 1], spread: 0.36, speed: 200, fly: 2.6 } } },
        ],
        captive: [
          { size: 12, max: 15, reach: 0.25, glow: 0.5, corner: -1, shotReach: 0.3, shotBend: 350, breathe: true, star: { orbit: [98, 66], secs: 10 } },
          { size: 12, max: 16, reach: 0.25, glow: 0.6, corner: -1, shotReach: 0.3, shotBend: 350, breathe: true, star: { orbit: [98, 66], secs: 10, ribbon: true },
            attack: { kind: "stream", first: 6, every: [8, 10], warn: 1.4, n: 10, gap: 0.12, arc: 0.75, speed: 170, r: 4, cause: "plasma stream" } },
          { size: 13, max: 18, reach: 0.3, glow: 0.7, corner: -1, shotReach: 0.3, shotBend: 350, breathe: true, star: { orbit: [98, 66], secs: 9.5, ribbon: true },
            attack: { kind: "stream", first: 6, every: [7, 9], warn: 1.3, n: 12, gap: 0.11, arc: 0.85, speed: 180, r: 4, cause: "plasma stream" },
            full: { max: 22, star: { orbit: [98, 66], secs: 9, ribbon: true, laps: 3 } } },
        ],
        quasar: [
          { size: 14, max: 17, reach: 0.25, glow: 0.8, corner: -1, shotReach: 0.3, shotBend: 350, breathe: true, blaze: true,
            attack: { kind: "flares", first: 5, every: [7.5, 9.5], warn: 1.5, n: 1, gap: 0.9, arc: 0.36, speed: 250, push: 70, fuel: 0.3, rock: 15, cause: "quasar flare" } },
          { size: 14, max: 18, reach: 0.25, glow: 0.9, corner: -1, shotReach: 0.3, shotBend: 350, breathe: true, blaze: true,
            attack: { kind: "flares", first: 5, every: [7.5, 9.5], warn: 1.4, n: 2, gap: 0.9, arc: 0.36, speed: 260, push: 70, fuel: 0.3, rock: 15, cause: "quasar flare" } },
          { size: 15, max: 19, reach: 0.3, glow: 1, corner: -1, shotReach: 0.3, shotBend: 350, breathe: true, blaze: true,
            attack: { kind: "flares", first: 5, every: [7.5, 9.5], warn: 1.4, n: 2, gap: 0.9, arc: 0.44, speed: 260, push: 70, fuel: 0.3, rock: 15, cause: "quasar flare" },
            full: { size: 17, max: 22, attack: { kind: "flares", first: 5, every: [7, 9], warn: 1.4, n: 3, gap: 0.9, arc: 0.5, speed: 260, push: 70, fuel: 0.3, rock: 15, cause: "quasar flare" } } },
        ],
      },
      // BREATHING (stages with breathe): the hole rests for rest[0..1] s, draws dust in for warn s, then pulls for pull s, easing in and out over
      // ease s. It never breathes in while its attack is on, and its attack waits until it has breathed out.
      //   near      [a, b]: the slingshot always works: full pull within a px of the horizon, none beyond b px, resting or not
      //   most      the pull is never more than this share of what your ship's engine can push, so a heavy ship can always fly out
      //   sling     over the slingshot's numbers below
      breathe: { first: 7, rest: [8.5, 11], warn: 1.6, pull: 4, ease: 0.8, near: [45, 95], most: 0.65,
        sling: { max: 1.6, least: 240, close: [60, 110], assist: 520, assistFalloff: 1.4, assistIn: 110, outPull: 0.1, drag: 0.18, decay: 20 } },
      // THE TIDAL DISRUPTION (game/tidal.js): a neutron star in orbit round the hole. star in a stage: orbit = [px wide, px high]
      // (from the middle), secs = s a lap, ribbon = the hole is pulling plasma off it, laps = every lap charges the next jets, and after this many it falls in.
      // first: s the star is harmless and has no ribbon   growSecs: s the ribbon takes to reach the hole   wind: radians it winds round on its way in
      // w: px across. Star and ribbon cost a shield or a ship; the ribbon kills aliens and burns medium meteors (your kills)
      // graze: like the pulsar's beams, at most `most` charges a lap   fed: x the jets' width and burn time after a lap; last: x again for the final one
      // fallSecs: s it takes to fall in   meal: meal points the hole gets for it
      tidal: { first: 2.5, coreR: 5, fling: 130, growSecs: 3.5, wind: 3.6, w: 7, graze: { w: 9, every: 0.35, fuel: 0.08, most: 5 },
        fed: { w: 1.6, on: 1.4, last: 1.5 }, fallSecs: 2.2, meal: 12,
        lore: "A NEUTRON STAR THAT CAME TOO CLOSE. THE SIDE NEAR THE HOLE FALLS HARDER THAN THE FAR SIDE, SO IT IS PULLED OUT INTO A RIBBON OF BURNING PLASMA. SOME OF IT SPILLS OUT IN STREAMS. THE RIBBON SWEEPS THE SLINGSHOT LANE, SO TIME YOUR PASS." },
      // THE QUASAR'S JETS: two opposite beams out of its poles. Every every[0..1] s (the first after first s) it swings them
      // round toward your ship and marks their line for warn s, then they burn for on s without turning. w: px across.
      // They cost a ship or a shield, kill aliens (your kills) and burn up medium meteors; bigger ones are shoved along at push px/s/s
      jet: { first: 5, every: [6, 9], warn: 1.7, on: 1.8, w: 12, push: 90,
        lore: "FEED A BLACK HOLE FASTER THAN IT CAN SWALLOW AND IT BECOMES A QUASAR, OUTSHINING A WHOLE GALAXY. WHAT IT CAN'T EAT IT SPITS OUT OF ITS POLES. A POLE SWINGS ROUND TO YOU FIRST, AND A WEDGE OF LIGHT SHOWS WHERE THE FIRE WILL GO. BE ELSEWHERE." },
      pullR: [0.62, 110, 175],          // pull radius: x the field's short side, clamped to [min, max] px
      horizon: 8, horizonMax: 24,                  // px; it grows with every meal
      shadow: 1.15,                                // b63: solid black out to this x the horizon (beyond the horizon nothing shows)
      ship: 140, rock: 85, raider: 50, shot: 320, comet: 220, particle: 160,   // pull strength at the horizon (falls off to 0 at pullR)
      crateKeep: 16, cratePush: 40,                // iridium and ship parts are not pulled: a piece this close to the horizon (px) is pushed out at cratePush px/s
      falloff: 1.2,                                // pull x (1 - d/pullR)^falloff
      // it keeps swelling all wave: horizon, reach and pull all top out after ~55 meal points
      growH: 0.3, growR: 2, growRMax: 110,         // per meal point (medium or big rock 2, raider 3, XL 4): + horizon px, + reach px (up to +growRMax)
      growPull: 0.05, growPullMax: 2.2,            // pull x (1 + growPull per px it has grown), at most growPullMax
      fling: 130,                                  // px/s outward after it touches your ship
      // b55 (Connor): a real slingshot. Falling in can push the ship past its top speed; climbing out the pull
      // only brakes you by outPull of its strength, so a close pass throws you out faster than your engine can.
      // the boost wears off (drag, decay), and player.js holds the ship to top speed + that allowance
      sling: { max: 1.3,                           // the most it can throw you: x your ship's top speed
        least: 0,                                  // ... or this many px/s if that is more, so slow ships get away too
        close: null,                               // [a, b]: max and least only count in full within a px of the horizon, and beyond b px it is this max (none: everywhere)
        near: 0, nearPx: 20,                       // extra pull on your ship right by the horizon: x (1 + near), fading over nearPx px
        assist: 110, assistFalloff: 2.5,           // px/s each second along your heading at the horizon, x (1 - d/pull radius)^assistFalloff
        assistIn: null,                            // assist while you still head toward the hole (none: the same as assist)
        assistMin: 0.7,                            // only while you fly faster than this x top speed (no help just drifting about)
        outPull: 0.2,                              // pull on the ship while it heads away from the hole (x ship)
        drag: 0.5,                                 // x the ship's drag while it is over top speed, so the boost carries
        decay: 80,                                 // px/s less allowance over top speed every second
        trail: 12 },                               // px/s over top speed before the ship sheds a violet streak
      // b55 (Connor): shots bend round it. Your shots and raider shots keep their speed but turn toward it:
      // up to shotBend px/s sideways at the horizon, falling off as (1 - d/reach)^shotFalloff, reach = pull radius x shotReach
      shotBend: 700, shotReach: 1.1, shotFalloff: 1,
      // b55 (Connor): gravitational lensing. Everything drawn behind it (stars, the haze and, with rocks on,
      // the meteors) is redrawn bent round it: a point lens with its Einstein ring at horizon x ring px.
      lens: { on: true, ring: 2.9,                 // x the horizon: where the light from straight behind it ends up
        reach: 0.8, maxR: 150,                     // bending fades to nothing at pull radius x reach (at most maxR px)
        rocks: true },                             // bend the meteors too (false: only stars and the haze)
      // its disc, jets and glow brighten as it feeds: start + perSec x seconds + perMeal x meal points (0..1),
      // never under its stage's glow
      glow: { start: 0.04, perSec: 0.006, perMeal: 0.05 },
      lore: "A DEAD STAR THAT FELL IN ON ITSELF. NOTHING THAT CROSSES ITS HORIZON COMES BACK: NOT ROCK, NOT ALIENS, NOT LIGHT. IT BREATHES: WHEN DUST STREAMS IN, THE PULL COMES NEXT, THEN IT RESTS. CLOSE IN IT NEVER RESTS, SO PILOTS SLING AROUND ITS EDGE FOR SPEED AND LEAD THE ALIENS IN." },
    // a neutron star, on dives: one that bends shots, then a pulsar, its beams dividing the field, then a magnetar with lightning tethers. Big and larger meteors block
    // the beams, and burn down one size after crackSecs (a big one is gone). Medium ones burn to dust at once. Its spin, beams, pull, bursts and timing are CFG.pulsar in data/config/game.js.
    // coreR: px, touching the star is a hit. beamW: px
    pulsar: {
      coreR: 5, beamW: 3, crackSecs: 0.7,
      // its kills are YOURS now: aliens, larvae and meteors the beams destroy pay points
      payKills: true,
      // GRAZE: fly within w px of a live beam's edge without touching it and your tank refills:
      // `fuel` of a full tank every `every` s of grazing, at most `most` times a burn
      graze: { w: 9, every: 0.35, fuel: 0.08, most: 5 },
      lore: "A STAR THAT DIED AND FELL IN ON ITSELF: HEAVIER THAN A SUN, TWELVE MILES WIDE. ITS GRAVITY BENDS STARLIGHT ROUND IT, AND EVERY SHOT THAT PASSES CLOSE. WHEN ITS CRUST CRACKS IT THROWS FLARES. SOME ALSO SWEEP THE FIELD WITH BEAMS, OR THROW METEORS ROUND ON LIGHTNING." },
    // two linked portals that drift round the field: your ship, shots, raiders, meteors, comets and
    // loot that fly into one come out of the other. A kill by a shot that went through pays a medal.
    // your shots that go through come out as PORTAL BOLTS (seek the nearest enemy,
    // +boltDmg, pierce boltPierce), and your ship comes out with a speed kick and a PORTAL BURST (a small nova, once per burstCool s)
    wormholes: { r: 12, drift: 9, cool: 0.5, shotCatch: 0.95,
      boltDmg: 1, boltPierce: 1, boltLife: 1.1, boltSpeed: 240, seekRange: 170, seekTurn: 5,
      boost: 1.3, burstInv: 0.5, shipCool: 0.8, burstCool: 2.5,
      // b55 (Connor: no camping one side to feed the portal bolts): the pair stays open open s, flickers for
      // the last warn s, shrinks shut over shut s, is gone gone s, then opens again somewhere new
      open: [5, 8], warn: 1.2, shut: 0.5, gone: [1.5, 2.5],
      burst: { id: "portal", radius: 44, secs: 0.3, push: 40, bossDamage: 0, blastSound: "evPortal" },
      lore: "TWO MOUTHS OF ONE TUNNEL THROUGH SPACE. FLY INTO ONE, LEAVE BY THE OTHER, ON THE SAME HEADING. SO DO SHOTS. THE BEST PILOTS FIRE INTO THE NEAR MOUTH AND HIT WHAT HIDES AT THE FAR ONE." },
    // THE DYING STARS. In act I a star in a top corner, and from the second sector a second one circling with it. Both throw flares, and in
    // the last sector the first counts down to a SUPERFLARE: clear the wave before it blows (a medal), or hide in the shadow of a big or XL
    // meteor when the shockwave rolls across. It kills outright (no shield saves you), and so does flying off an edge to come out behind the
    // front. The blast clears raiders it catches. In act II one of them is a red giant that throws rows of embers. In act III both are back:
    // first with SHOCKWAVES, superflares that only cost a shield, then with a real one each.
    // stages, a row per sector: act I, act II, act III (star.acts above)
    //   grow = how swollen they are (0..1), flares = s between one star's flares (none: it throws none)
    //   twin = the second star's size (x the first's; none = it isn't there)
    //   orbit = [how far out the two circle the field (1 = right on its edges), s a full turn takes]
    //   blast = the first star counts down to a superflare (fuse = in this many s; none: the fuse below)   pair = twinFuse s after its front has left the field the second one blows too
    //   soft = their superflares are shockwaves: they take your shield, or with none up shove you and burn fuel like a flare. Never a ship
    //   crash = when the sector is won they gather at the top to collide
    //   giant = it is the red giant (below)   attack = the embers: rows of `lanes` over the whole field, every other row in the gaps. The first after
    //     first s, then every every[0..1] s, marked warn s ahead, n rows gap s apart. speed px/s, r px, cause: its name in the run stats
    // orbit: from = where on it the first star starts a sector (radians, 0 = out on its own side, negative = higher up).
    //   For the superflares the two rise to the top over rise s, slow over ease s and stand still holdAt s before the first one, on
    //   opposite sides, until both have blown. Up there (and in the collision) the orbit is flat: wide = its width (1 = the field's),
    //   y = px down its middle line is, tilt = px the near side dips under it, depth = how much bigger the near star looks
    // boss: the stage in the boss fight right after each act: a star that flares through the Spindle's, then the giant, then the one star the two became, both quiet
    // giant: size as below, colors = [deep, main, light] of its embers
    // merged: the one star. size as below, y = px of its middle from the top edge, rise = px it starts lower, where the stars met, riseSecs = s to climb
    supernova: { stages: [
      { grow: 0 },
      { grow: 0.2, flares: [12, 16], twin: 0.5, orbit: [1, 64] },
      { grow: 0.4, flares: [9, 12], twin: 0.75, orbit: [1, 54] },
      { grow: 0.6, flares: [10, 14], twin: 1, orbit: [1, 44], blast: true },
      { grow: 0.2, giant: true, attack: { kind: "fan", first: 5, every: [7, 9], warn: 1.5, n: 2, gap: 0.8, lanes: 6, speed: 125, r: 4, cause: "ember" } },
      { grow: 0.5, giant: true, attack: { kind: "fan", first: 4.5, every: [6.5, 8], warn: 1.4, n: 3, gap: 0.7, lanes: 7, speed: 135, r: 4, cause: "ember" } },
      { grow: 0.8, giant: true, attack: { kind: "fan", first: 4, every: [5.5, 7], warn: 1.3, n: 3, gap: 0.6, lanes: 9, speed: 150, r: 4, cause: "ember" } },
      { grow: 0.3, flares: [14, 18], twin: 1, orbit: [1, 60], blast: true, soft: true, fuse: 24 },
      { grow: 0.45, flares: [13, 17], twin: 1, orbit: [1, 52], blast: true, soft: true, fuse: 26, pair: true },
      { grow: 0.6, flares: [12, 16], twin: 1, orbit: [1, 44], blast: true, pair: true, crash: true }],
      orbit: { from: -0.8, rise: 7, wide: 0.64, y: 4, tilt: 24, depth: 0.15, ease: 4, holdAt: 3 },
      boss: [{ grow: 0.4, flares: [4, 7] }, { grow: 0.6, giant: true }, { grow: 0.4, merged: true }],
      giant: { size: [92, 22], colors: ["#a01818", "#ff5a2a", "#ffd0a0"],
        lore: "ONE OF THE TWO SUNS HAS BURNED THROUGH ITS CORE AND SWOLLEN INTO A RED GIANT. ITS SURFACE BOILS OFF IN ROWS OF EMBERS, EACH ONE THE SIZE OF A MOUNTAIN. EVERY ROW HAS GAPS, AND THE NEXT ROW FILLS THEM: SLIP THROUGH, THEN SHIFT. BIG ROCKS STOP THEM." },
      merged: { size: [112, 20], y: -48, rise: 82, riseSecs: 1.8 },
      twinFuse: 3.5,
      twinWait: 8,                                 // if you lost a ship in that sector, the second one waits until the new ship has flown this long
      // LATE METEORS for cover: from `from` s before the first superflare until the second one blows, a new one drifts in every `every` s while
      // the big and larger ones are under keep x the wave's full field. xl: chance it is XL, speed: px/s [least, most], stop: none in the last stop s
      cover: { from: 18, every: 2, keep: 0.9, xl: 0.4, speed: [24, 48], stop: 1.5 },
      // FLARES: every flares[0..1] s it marks a wedge through your ship for warn s, then throws a front of fire down it.
      // A big or XL meteor's shadow covers you. It costs you your shield; with none up it shoves you (push px/s) and
      // burns off `fuel` of your tank. It never costs a ship, and it does nothing to a boss.
      flare: { arc: 0.4, warn: 1.7, speed: 230, push: 90, fuel: 0.5,
        lore: "THE DYING STARS SPIT FIRE. A BURNING WEDGE SHOWS WHERE THE NEXT FLARE WILL GO: GET OUT OF IT, OR BEHIND A BIG ROCK. ONE OF THEM KEEPS FLARING WHILE THE SPINDLE HUNTS YOU, AND THE FIRE DOESN'T BOTHER THE SPINDLE AT ALL." },
      fuse: [20, 0.3, 25, 30],          // seconds: base + per raider in the wave, clamped [min, max]
      warn: 6, speed: 260,
      // b64 (Connor): it sits in one of the TOP CORNERS, and it is bigger: radius size[0] + size[1] as it swells
      size: [58, 32],
      // b64: the shadow of every big or XL meteor is LOCKED in place when it blows: if you were covered by a
      // rock then, you stay covered until the front has passed, even if that rock moves or breaks
      lockShadows: true,
      shadowEarly: 0.22,                           // how strongly the shadow wedges show before the last warn s (then full)
      // b64: the blast kills aliens and larvae caught in the open, and burns up medium meteors
      // (they turn to dust, no pieces): all YOUR kills, with points. Big and XL meteors (the cover) are only pushed.
      payKills: true, burnRocks: true,
      // b64 the countdown on the hive's heartbeat: in the last warn s the star throbs and ticks on every beat,
      // then for the last quiet s it shrinks, stops flaring and the heartbeat goes silent. Then it blows.
      quiet: 0.9,
      lore: "TWO STARS AT THE END OF THEIR LIVES, FALLING TOWARD EACH OTHER. WHEN ONE COUNTS DOWN TO A SUPERFLARE, ONLY THE SHADOW OF A BIG ROCK IS SAFE, AND EVERYTHING BEHIND THE FRONT BURNS, SO FLYING OFF THE EDGE WON'T SAVE YOU. NEAR THE END BOTH OF THEM BLOW, ONE AFTER THE OTHER." },
    // THE KILONOVA (the dying stars' act on dives): two neutron stars circle the whole field near its edges, on opposite sides, a little closer in
    // and faster every sector, and send out ripples in space from its middle. In the act's last sector they merge.
    // spot: their middle, as shares of the field   coreR: px, touching one costs a shield or a ship   first: s it is harmless for
    // launch: how far down the field a new ship starts (share of its height): [inside their orbit, while they fall together and after]
    // stages, by sector of the act (blocks: the same for a mission's block, star.blocks): orbit = [how far out they circle (1 = right on the field's edges), s a turn takes],
    //   ripple = s between ripples, pull = px/s/s on your ship near the middle (none: 0), merge = this is the sector they merge in
    // boss: the boss fight right after: the one star they became, high up, still sending ripples. y = px from the top edge
    kilonova: { spot: [0.5, 0.47], coreR: 5, first: 2.5, fling: 120, launch: [0.7, 0.9],
      stages: [{ orbit: [0.92, 26], ripple: 6 }, { orbit: [0.87, 22], ripple: 5, pull: 45 }, { orbit: [0.82, 19], ripple: 4.2, pull: 65 }, { orbit: [0.77, 17], ripple: 3.8, pull: 80, merge: true }],
      boss: { orbit: [0, 6], ripple: 6.5, remnant: true, y: 24, riseSecs: 2 },
      pull: { reach: [0.6, 150, 280], rock: 0.4 },   // reach: [share of the field's short side, least, most px]; rock: x the ship's pull on meteors
      // RIPPLES: a crest runs out at speed px/s. While it passes, within half px of it, it shoves your ship outward at ship px/s/s:
      // fly along with it and it carries you longer, up to over px/s past your top speed (fading at decay px/s each second).
      // rock: px/s a meteor gets. stars: px the stars behind it are moved. most: ripples at once. They never hurt.
      ripple: { speed: 230, half: 16, ship: 420, over: 80, drag: 0.5, decay: 60, rock: 14, stars: 5, most: 5 },
      // THE MERGER: a countdown (base + per raider in the wave, clamped [min, max] s). For the last warn s they fall together, the ripples come
      // faster, down to fastest s apart, and a ring marks how far the blast is deadly: deadly x the field's short side.
      // Then a shell of gold runs out at speed px/s. Inside the ring it costs a shield or a ship; outside it only shoves (push px/s).
      // whirl: how much faster they turn by the time they touch.
      merge: { fuse: [20, 0.3, 25, 30], warn: 7, whirl: 22, fastest: 0.6, deadly: 0.42, speed: 260, push: 70, rock: 30, gems: 3 },
      lore: "TWO DEAD STARS, EACH HEAVIER THAN A SUN AND SMALLER THAN A CITY, CIRCLING CLOSER WITH EVERY TURN. SPACE ITSELF RIPPLES ROUND THEM, AND A GOOD PILOT CAN RIDE THE CREST. WHEN THEY MEET, THE BLAST FORGES GOLD, PLATINUM AND IRIDIUM. BE OUTSIDE THE RING." },
    // a huge wreck drifts across. Its cargo containers break open when shot: scrap, hostile drones
    // (Flitters), scrap, and upgrade caches. Your ship bumps off the hull; it soaks up shots.
    // only in bonus waves (AREAS.bonus).
    //   arrive: [min, max] s into the wave before it comes in.
    //   crateHp: damage a container takes to open   cratePad: a shot this many px from a container still hits it
    //   droneCol: Flitters only ever come out of PURPLE containers, and purple containers always hold them.
    //   caches: how many upgrade caches a wreck carries (different ones), picked by weight from CACHES below.
    derelict: { speed: 13, enterMul: 5, w: 150, h: 34, delay: 1.5, crateHp: 2, cratePad: 4,   // b47 enterMul: x speed until fully on screen
      arrive: [2, 3], warnSecs: 3,
      // what its containers hold. cargo: points   salvage: a ship part (data/config/salvage.js)   drones: a larva swarm
      // cache: an upgrade cache (below); the first one is the bonus wave's LEGENDARY
      crates: ["cargo", "cargo", "cargo", "drones", "drones", "drones", "salvage", "cache", "cache"],
      crateCols: ["#d0802c", "#2c9fd0", "#c84040", "#b8c0cc", "#4caf5c"], droneCol: "#9a4ae8",
      cargo: 250, drones: 4, bump: 0.45,
      // UPGRADE CACHES. Timed ones last secs and stack with everything else (mods = stat mods while it lasts, like
      // depot items). Fire rate and signature bolts are not in here: those are the legendary drops (AREAS.legendary).
      //   uses: ability uses it gives
      //   shield: shield up now   orbiters: lost orbiters come back
      cacheTypes: {
        heavy:   { name: "HEAVY ROUNDS", desc: "+1 DAMAGE, PIERCING", secs: 12, weight: 3, col: "#ff4a6a", mods: { damage: { add: 1 }, pierce: { add: 1 } } },
        scope:   { name: "LONG SCOPE", desc: "SHOT RANGE AND SPEED UP", secs: 15, weight: 2, col: "#7fe0ff", mods: { shotLife: { mul: 1.5 }, shotSpeed: { mul: 1.25 } } },
        burner:  { name: "AFTERBURNER", desc: "THRUST AND TOP SPEED UP", secs: 12, weight: 2, col: "#ffe08a", mods: { thrust: { mul: 1.4 }, topSpeed: { mul: 1.3 }, fuelRegen: { mul: 2 } } },
        barrier: { name: "BARRIER CELL", desc: "SHIELD UP, ORBITERS BACK", weight: 2, col: "#6aa8ff", shield: true, orbiters: true },
        charge:  { name: "POWER CELL", desc: "ONE MORE ABILITY USE", weight: 2, col: "#b8ff6a", uses: 1 },
      },
      lore: "A FLEET FREIGHTER LOST WITH ALL HANDS, STILL CARRYING ITS LAST LOAD. SALVAGERS SAY ONE GOLD CONTAINER IS WORTH THE TRIP, AND THAT SOME OF THEM HOLD THE THINGS THAT KILLED THE CREW." },
    // a friendly hauler crosses under attack: raiders shoot at it (aimShare of their aimed shots),
    // meteors, raiders and Flitters that hit it do damage. Get it across (or clear the wave) for points and the bonus wave's legendary drop.
    //   drops: every [min, max] s (first after `first` s), up to `most` times, it throws out a SUPPLY POD you fly into. kinds = the
    //   derelict's cacheTypes ids by weight. life: s before it fades.
    convoy: { speed: 15, w: 40, h: 14, hp: 24, arrive: [2, 3], warnSecs: 3, aimShare: 0.5,
      drops: { first: 6, every: [12, 18], most: 2, life: 12, speed: 22, drag: 1.2, pickR: 7,
        kinds: { barrier: 3, charge: 3, heavy: 1, scope: 1 } },
      rockDmg: [2, 1, 1, 3, 4, 5], shotDmg: 1, ramDmg: 2, cometDmg: 3,   // rockDmg by meteor size: big, medium, small, XL, HUGE, COLOSSAL
      // b39 (Connor): your fire and rams hurt it, lightly: per hit, and never more than friendlyCap hp a second
      friendlyShot: 0.25, friendlyAbility: 0.5, ramFriendly: 0.5, friendlyCap: 0.5,
      points: 2500,
      lore: "FLEET HAULERS STILL RUN SUPPLIES BETWEEN THE LAST OUTPOSTS. THE ALIENS KNOW THE ROUTES. A HAULER UNDER ESCORT THROWS OUT SUPPLY PODS, AND ONE THAT GETS THROUGH SHARES THE BEST OF ITS CARGO." },
  },
};
