"use strict";
/* =====================================================================
   NOVA — SECTOR PATHS: AREAS AND HEAT
   ---------------------------------------------------------------------
   After every cleared wave three gates open: LEFT, TOP and RIGHT. Fly
   into one to choose where the next sector takes you. Each gate leads
   to an AREA (what the sector is like) and may carry HEAT modifiers
   (extra danger). Both raise the sector's score multiplier, and shards
   come from score, so hotter paths pay more.
   Game code: game/paths.js.
   ===================================================================== */
const AREAS = {
  start: "field",                    // wave 1 (and a warp start) begins here
  firstChoiceWave: 1,                // gates open after this wave is cleared

  gate: {
    span: 64,                        // px along the edge
    sideY: 0.3,                      // LEFT and RIGHT gates sit this far down the field (clear of the ability buttons)
    reach: 7,                        // fly this close to the edge inside the span to pick it
    openSecs: 0.6,                   // gates grow in; nothing can be picked until they are open
    labelGap: 6,                     // px between the gate and its label
  },
  slideSecs: 0.55,                   // the sector change: old area slides out, new one slides in
  safeSecs: 1.2,                     // can't be hit for this long when the new sector starts
  enterPx: 44,                       // the ship comes in this far from the edge it enters by
  crumbleAfter: 0.3, crumbleSecs: 1, // leftover meteors crumble to dust (no points) once the gates open
  stormGap: [4, 8],                  // seconds between comets in a Comet Storm

  // how many heat modifiers each of the three gates gets: [from wave, [min, max] per gate]
  // one gate is always the calm path (0 heat), the other two roll in the range
  heatRoll: [[12, [1, 3]], [6, [1, 2]], [2, [0, 2]], [1, [0, 1]]],

  // ===================================================================
  // AREAS
  //   palette: a palette in data/palette.js (by id), or an index into PALETTE.palettes
  //   score:   score multiplier for the sector (before heat)
  //   rocks:   x big meteors on the field     xl: + XL meteors
  //   raiders: x raiders to down              raiderDelay: x time between raiders
  //   gems:    x gem drop chance              comets: comets this sector (0 = the usual odds)
  //   weight:  how often it shows on a gate   fromWave: earliest wave it can show
  // ===================================================================
  types: [
    { id: "field", name: "OPEN FIELD", short: "OPEN FIELD", col: "#62eaff", palette: 0, weight: 4,
      desc: "A NORMAL SECTOR", score: 1 },
    { id: "ore", name: "ORE BELT", short: "ORE BELT", col: "#ffcf5a", palette: "ore", weight: 3, fromWave: 2,
      desc: "DENSE ROCK, MORE GEMS", score: 1.1, rocks: 1.4, xl: 1, gems: 2.5 },
    { id: "raid", name: "RAIDER LANE", short: "RAIDER LANE", col: "#ff63c8", palette: 1, weight: 3, fromWave: 2,
      desc: "MORE RAIDERS, SOONER", score: 1.3, rocks: 0.75, raiders: 1.4, raiderDelay: 0.75 },
    { id: "comet", name: "COMET STORM", short: "COMET STORM", col: "#7fe0ff", palette: 2, weight: 2, fromWave: 3,
      desc: "COMETS STREAK THROUGH", score: 1.2, comets: 3 },
    { id: "rift", name: "VOID RIFT", short: "VOID RIFT", col: "#c86cff", palette: "rift", weight: 1, fromWave: 5,
      desc: "FEW ROCKS, FLITTER SWARMS", score: 1.25, rocks: 0.6, flitters: 2 },
  ],

  // ===================================================================
  // HEAT MODIFIERS: extra danger for extra score.
  //   bonus: added to the score multiplier (0.25 = +25%)
  //   needs: only offered when your ship has it ("shield", "orbiters")
  //   rockSpeed / shotSpeed / raiders / raiderDelay / rocks: multipliers
  //   noShield: the Bulwark shield starts down   noOrbiters: lost orbiters don't come back this sector
  //   flitters: + Flitter flocks                 fromWave: earliest wave it can roll
  // ===================================================================
  heat: [
    { id: "swift", name: "SWIFT ROCKS", bonus: 0.25, rockSpeed: 1.3 },
    { id: "hot", name: "HOT SHOTS", bonus: 0.25, shotSpeed: 1.3, fromWave: 3 },
    { id: "swarm", name: "SWARM", bonus: 0.3, raiders: 1.35 },
    { id: "rush", name: "RAIDER RUSH", bonus: 0.2, raiderDelay: 0.7 },
    { id: "dense", name: "DENSE FIELD", bonus: 0.2, rocks: 1.3 },
    { id: "flock", name: "FLITTER FLOCK", bonus: 0.25, flitters: 1, fromWave: 4 },
    { id: "bare", name: "NO SHIELD", bonus: 0.3, noShield: true, needs: "shield" },
    { id: "drones", name: "NO RESUPPLY", bonus: 0.2, noOrbiters: true, needs: "orbiters" },
  ],
};
