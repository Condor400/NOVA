"use strict";
/* =====================================================================
   NOVA: SALVAGE (b41, Connor, Dec 17 2026)
   Ships are no longer bought. Every frame but the SPARROW starter is rebuilt from
   named parts found in SALVAGE CRATES during missions.
   - A crate holds one part. It rides in your PURSE with your iridium (at risk:
     game over or quitting loses it) until you BANK at a Supply Depot.
   - Each fleet frame has 5 parts: hull and engine ("any": from any crate) and
     its gun + two signature parts ("affinity": only from its favoured source).
   - A part you already have becomes SCRAP when banked. Scrap or vault iridium can
     FABRICATE a missing part in the Hangar.
   - With all 5 parts banked, ASSEMBLE the frame (vault iridium) and it joins the fleet.
   - TRACK one blueprint in the Hangar: half of the "any" parts go to it.
   - The PROTOTYPE and the FLAGSHIP have 6 parts, and each one is the prize of its own
     dive mission (missions, at the bottom). They never turn up in crates or shops.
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
  // unbuilt one, for purse iridium. Banked on the spot: it can't be lost. Once per stop.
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
    supernova: { name: "THE DYING STAR", ship: "hull_wisp",    chance: 0.5, clear: true },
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
    hull_wisp: { from: "PULSARS, THE DYING STAR", parts: [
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
    // the PROTOTYPE and the FLAGSHIP: every part is its own dive mission (missions below), never a crate
    hull_harbinger: { from: "DIVE MISSIONS, FROM SECTOR 15", parts: [
      { id: "hull",   name: "SPECTRAL HULL",   src: "mission", icon: "shield" },
      { id: "engine", name: "SHADOW DRIVE",    src: "mission", icon: "speed" },
      { id: "gun",    name: "HUNTER CANNON",   src: "mission", icon: "eye" },
      { id: "relay",  name: "RELAY ARRAY",     src: "mission", icon: "web" },
      { id: "vanes",  name: "PHASE VANES",     src: "mission", icon: "wing" },
      { id: "core",   name: "HARROW CORE",     src: "mission", icon: "nova" } ] },
    hull_arrow: { from: "DIVE MISSIONS, FROM SECTOR 20", parts: [
      { id: "hull",   name: "PRIME FRAME",     src: "mission", icon: "shield" },
      { id: "engine", name: "FLAGSHIP DRIVE",  src: "mission", icon: "speed" },
      { id: "gun",    name: "NOVA LAUNCHER",   src: "mission", icon: "nova" },
      { id: "bridge", name: "COMMAND BRIDGE",  src: "mission", icon: "eye" },
      { id: "beacon", name: "FLEET BEACON",    src: "mission", icon: "ring" },
      { id: "core",   name: "PRIME NOVA CORE", src: "mission", icon: "nova" } ] },
  },

  // DIVE MISSIONS (game/expedition.js): one per part of the frames above. At the depot before a dive you may take the
  // next mission of each frame, in this order. Its rules hold for the whole dive (CFG.expedition.dive sectors), on top
  // of the route's heat and the dive's own rules. Beat the boss at the end and the part goes straight onto the blueprint.
  //   after: the first sector whose depot offers this frame's missions
  //   part: the part it pays   name, desc: shown when you pick it (desc: at most 50 letters)
  //   any heat key of data/areas.js (bonus, raiders, raiderDelay, rocks, rockSpeed, shotSpeed, flitters, elites,
  //   noOrbiters ...), plus:
  //   comets, xl   more comets / XL meteors in each sector
  //   atOnce       more aliens on screen at once
  //   encounter    this encounter turns up in every sector but the boss's, a pulsar's and a black hole's: "wormholes"
  //   bonusWave    what the bonus wave after the boss holds: "derelict" or "convoy" (none: they take turns)
  //   boss         the boss that ends the dive (none: the one whose turn it is)
  missions: {
    hull_harbinger: { after: 15, list: [
      { part: "hull",   name: "GHOST SHIPS",    desc: "FAR MORE LARVAE. A DERELICT AFTER THE BOSS", bonus: 0.2, bonusWave: "derelict", flitters: 2 },
      { part: "engine", name: "DARK RUN",       desc: "FAST METEORS, AND MORE OF THEM", bonus: 0.2, rockSpeed: 1.35, rocks: 1.2 },
      { part: "relay",  name: "JAM THE SIGNAL", desc: "BIGGER WAVES THAT COME FASTER", bonus: 0.25, raiders: 1.2, raiderDelay: 0.75 },
      { part: "vanes",  name: "THIN SPACE",     desc: "WORMHOLES IN CALMER SPACE, AND FASTER SHOTS", bonus: 0.25, encounter: "wormholes", shotSpeed: 1.2 },
      { part: "gun",    name: "HUNT THE PACK",  desc: "THREE TIMES THE ELITES", bonus: 0.3, elites: 3 },
      { part: "core",   name: "CUT OUT ITS HEART", desc: "ONE MORE ALIEN AT ONCE. ENDS ON THE HARROW", bonus: 0.35, atOnce: 1, boss: "harrow" } ] },
    hull_arrow: { after: 20, list: [
      { part: "hull",   name: "THE LOST CONVOY", desc: "BIGGER WAVES. A CONVOY AFTER THE BOSS", bonus: 0.25, bonusWave: "convoy", raiders: 1.2 },
      { part: "engine", name: "COMET ROAD",      desc: "COMETS AND A GIANT METEOR IN EVERY SECTOR", bonus: 0.25, comets: 3, xl: 1 },
      { part: "beacon", name: "ANSWER THE CALL", desc: "ALIENS COME FASTER, ONE MORE AT ONCE", bonus: 0.3, raiderDelay: 0.7, atOnce: 1 },
      { part: "bridge", name: "NO REINFORCEMENTS", desc: "LOST ORBITERS STAY LOST, TWICE THE ELITES", bonus: 0.3, noOrbiters: true, elites: 2 },
      { part: "gun",    name: "LINE OF FIRE",    desc: "MUCH FASTER ALIEN SHOTS, ONE MORE ALIEN AT ONCE", bonus: 0.35, shotSpeed: 1.35, atOnce: 1 },
      { part: "core",   name: "THE LAST FLAGSHIP", desc: "MORE ELITES, BIGGER WAVES. ENDS ON THE HARROW", bonus: 0.5, elites: 2, raiders: 1.2, atOnce: 1, boss: "harrow" } ] },
  },
};
