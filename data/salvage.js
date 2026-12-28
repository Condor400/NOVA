"use strict";
/* =====================================================================
   NOVA: SALVAGE (b41, Connor, Dec 17 2026)
   Ships are no longer bought. Every frame but the SPARROW starter is rebuilt from
   named parts found in SALVAGE CRATES during missions.
   - A crate holds one part. It rides in your PURSE with your iridium (at risk:
     game over or quitting loses it) until you reach the depot after sector 15, which banks it, or win the game.
   - Each fleet frame has 5 parts: hull and engine ("any": from any crate) and
     its gun + two signature parts ("affinity": only from its favoured source).
   - A part you already have becomes SCRAP when banked. Scrap or vault iridium can
     FABRICATE a missing part in the Hangar.
   - With all 5 parts banked, ASSEMBLE the frame (vault iridium) and it joins the fleet.
   - TRACK one blueprint in the Hangar: half of the "any" parts go to it.
   - The PROTOTYPE and the FLAGSHIP have 6 parts, and each one is the prize of its own
     mission (missions, at the bottom). They never turn up in crates or shops.
   Game code: game/economy.js (salvage) and game/progress.js (Hangar).
   ===================================================================== */
const SALVAGE = {
  affinity: 0.6,          // chance a crate from a favoured source holds one of that frame's affinity parts
  trackShare: 0.5,        // share of "any" parts that go to the tracked frame
  scrap: { any: 4, affinity: 8, mission: 15 },                         // scrap for a part you already have
  fabricate: { any: { scrap: 16, gems: 6 }, affinity: { scrap: 40, gems: 14 } },   // "mission" parts can't be fabricated
  assemble: { FLEET: 7, PROTOTYPE: 14, FLAGSHIP: 24 },                   // vault iridium to finish a frame
  // b42: the depot PARTS BROKER. About one stop in three, a row in the stock sells a missing
  // hull or engine (never a gun or signature part) for the tracked frame, else another
  // unbuilt one, for purse iridium. It is yours once the next finale (sector 15 or 30) is won. Once per stop.
  broker: { chance: 0.34, gems: 5 },
  crateLife: 45,          // seconds a crate floats before it is gone

  // where crates come from. ship: the favoured frame. crates: how many drop;
  // loopCrates: extra from the boss's second time round on; chance: odds of any crate at all.
  // perfect: only when the convoy gets through undamaged.
  sources: {
    harrow:    { name: "THE HARROW",  ship: "hull_glider",  crates: 1, loopCrates: 1 },
    maw:       { name: "THE MAW",     ship: "hull_bulwark", crates: 1, loopCrates: 1 },
    spindle:   { name: "THE SPINDLE", ship: "hull_dart",    crates: 1, loopCrates: 1 },
    elite:     { name: "ELITE ALIENS", ship: "hull_glider", chance: 0.03 },
    convoy:    { name: "CONVOYS",     ship: "hull_hauler",  crates: 1, perfect: true },
    derelict:  { name: "DERELICTS",   ship: "hull_hauler",  crates: 1 },      // its first SCRAP container
    // clear: drops when the last sector of the event's act is cleared (AREAS.star)
    pulsar:    { name: "PULSARS",     ship: "hull_wisp",    chance: 0.5, clear: true },
    kilonova:  { name: "KILONOVAS",   ship: "hull_wisp",    chance: 0.5, clear: true },
    supernova: { name: "THE DYING STAR", ship: "hull_wisp",    chance: 0.35, clear: true },
  },

  // the blueprints, by ship id: [hull, engine, gun, signature, signature]
  // (names are placeholders, rename freely; icon = a 7x7 icon from ICONS in sprites.js)
  ships: {
    hull_dart: { from: "THE SPINDLE", parts: [
      { id: "hull",   name: "FEATHERWEIGHT HULL", src: "any", icon: "shield" },
      { id: "engine", name: "COMET ENGINE",       src: "any", icon: "speed" },
      { id: "gun",    name: "RAPID BLASTER",      src: "affinity", icon: "gap" },
      { id: "prow",   name: "DRIVE PROW",         src: "affinity", icon: "drive" },
      { id: "burner", name: "AFTERBURNER",        src: "affinity", icon: "fire" } ] },
    hull_glider: { from: "THE HARROW, ELITES", parts: [
      { id: "hull",    name: "COLD-RUN HULL",      src: "any", icon: "shield" },
      { id: "engine",  name: "LOW-DRAG THRUSTERS", src: "any", icon: "speed" },
      { id: "gun",     name: "ACCELERATOR",        src: "affinity", icon: "pierce" },
      { id: "scanner", name: "DEEP-FIELD SCANNER", src: "affinity", icon: "eye" },
      { id: "uplink",  name: "CONTRACT UPLINK",    src: "affinity", icon: "raider" } ] },
    hull_wisp: { from: "THE DYING STAR, PULSARS", parts: [
      { id: "hull",    name: "COMPACT HULL",      src: "any", icon: "shield" },
      { id: "engine",  name: "STRIKE THRUSTERS",  src: "any", icon: "speed" },
      { id: "gun",     name: "TWIN LASER",        src: "affinity", icon: "twin" },
      { id: "reactor", name: "CHARGE REACTOR",    src: "affinity", icon: "nova" },
      { id: "gyros",   name: "STRIKE GYROS",      src: "affinity", icon: "orbit" } ] },
    hull_bulwark: { from: "THE MAW", parts: [
      { id: "hull",    name: "TRIPLE-PLATE ARMOR", src: "any", icon: "shield" },
      { id: "engine",  name: "HEAVY THRUSTERS",    src: "any", icon: "speed" },
      { id: "gun",     name: "REPEATER",           src: "affinity", icon: "turret" },
      { id: "bay",     name: "SHIELD DRONE BAY",   src: "affinity", icon: "ring" },
      { id: "emitter", name: "BULWARK EMITTER",    src: "affinity", icon: "anchor" } ] },
    hull_hauler: { from: "CONVOYS, DERELICTS", parts: [
      { id: "hull",   name: "HAULER FRAME",     src: "any", icon: "shield" },
      { id: "engine", name: "HAULER ENGINES",   src: "any", icon: "speed" },
      { id: "gun",    name: "MINING LASER",     src: "affinity", icon: "beam" },
      { id: "shield", name: "SHIELD GENERATOR", src: "affinity", icon: "moon" },
      { id: "bay",    name: "SALVAGE BAY",      src: "affinity", icon: "ore" } ] },
    // the PROTOTYPE and the FLAGSHIP: their parts are won two at a time on missions (below), never a crate
    hull_harbinger: { from: "MISSIONS, SECTORS 16 TO 30", parts: [
      { id: "hull",   name: "SPECTRAL HULL",   src: "mission", icon: "shield" },
      { id: "engine", name: "SHADOW DRIVE",    src: "mission", icon: "speed" },
      { id: "gun",    name: "HUNTER CANNON",   src: "mission", icon: "eye" },
      { id: "relay",  name: "RELAY ARRAY",     src: "mission", icon: "web" },
      { id: "vanes",  name: "PHASE VANES",     src: "mission", icon: "wing" },
      { id: "core",   name: "HARROW CORE",     src: "mission", icon: "nova" } ] },
    hull_arrow: { from: "MISSIONS, SECTORS 16 TO 30", parts: [
      { id: "hull",   name: "PRIME FRAME",     src: "mission", icon: "shield" },
      { id: "engine", name: "FLAGSHIP DRIVE",  src: "mission", icon: "speed" },
      { id: "gun",    name: "NOVA CANNON",     src: "mission", icon: "nova" },
      { id: "bridge", name: "COMMAND BRIDGE",  src: "mission", icon: "eye" },
      { id: "beacon", name: "FLEET BEACON",    src: "mission", icon: "ring" },
      { id: "core",   name: "PRIME NOVA CORE", src: "mission", icon: "nova" } ] },
  },

  // MISSIONS (game/expedition.js): the second half of the game, sectors 16 to 30. At the depot after sector 15 you may take
  // the next mission of each frame above, in this order. Its rules hold for the whole mission (CFG.expedition.dive sectors),
  // on top of the route's heat and the deeper sectors' own rules. Beat the last boss and its parts go straight onto the blueprint.
  //   parts: the parts it pays   name, desc: shown when you pick it (desc: at most 50 letters)
  //   any heat key of data/areas.js (bonus, raiders, raiderDelay, rocks, rockSpeed, shotSpeed, flitters, elites,
  //   noOrbiters ...), plus:
  //   comets, xl   more comets / XL meteors in each sector (xl below 0: fewer)
  //   atOnce       more aliens on screen at once, on top of CFG.expedition.depths (-2 takes its 2 back off, -3 is one fewer than sectors 12 to 14)
  //   encounter    this encounter turns up in every sector but the boss's, a pulsar's and a black hole's: "wormholes"
  //   blocks       its three blocks of five sectors, in order (AREAS.star.blocks): the last one at full strength. They replace the route's
  //                dive waves, with no heat added on top (none: the route's)
  //   bonusWave    what its bonus waves hold: "derelict" or "convoy" (none: they take turns)
  missions: {
    hull_harbinger: { list: [
      { parts: ["hull", "relay"],  name: "GHOST SHIPS",       desc: "LARVAE, BIGGER AND FASTER WAVES, DERELICTS", bonus: 0.4, bonusWave: "derelict", flitters: 2, raiders: 1.2, raiderDelay: 0.75 },
      { parts: ["engine", "gun"],  name: "DARK RUN",          desc: "MORE AND FASTER METEORS, 3 TIMES THE ELITES", bonus: 0.5, rockSpeed: 1.35, rocks: 1.2, elites: 3 },
      { parts: ["vanes", "core"],  name: "CUT OUT ITS HEART", desc: "WORMHOLES, FASTER SHOTS, ONE MORE ALIEN", bonus: 0.6, encounter: "wormholes", shotSpeed: 1.2, atOnce: 1 } ] },
    hull_arrow: { list: [
      { parts: ["hull", "gun"],      name: "THE LOST CONVOY",   desc: "MUCH FASTER SHOTS, CONVOYS, FEWER ALIENS", bonus: 0.6, bonusWave: "convoy", blocks: ["kilonova", "magnetar", "pulsar"], raiders: 0.8, rocks: 0.7, xl: -2, shotSpeed: 1.35, atOnce: -3 },
      { parts: ["engine", "beacon"], name: "COMET ROAD",        desc: "MORE COMETS. FEWER ALIENS, BUT THEY COME FASTER", bonus: 0.55, blocks: ["pulsar", "kilonova", "magnetar"], raiders: 0.8, rocks: 0.7, xl: -2, comets: 2, raiderDelay: 0.7, atOnce: -3 },
      { parts: ["bridge", "core"],   name: "THE LAST FLAGSHIP", desc: "LOST ORBITERS STAY LOST, MORE ELITES, FEWER ALIENS", bonus: 0.75, blocks: ["magnetar", "pulsar", "kilonova"], noOrbiters: true, elites: 2, raiders: 0.8, rocks: 0.7, xl: -2, atOnce: -3 } ] },
  },
};
