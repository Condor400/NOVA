"use strict";
/* =====================================================================
   NOVA — PILOT: MEDALS, RANKS, CHALLENGES AND SHIP MASTERY
   ---------------------------------------------------------------------
   MEDALS pop up mid-run for feats. Each tier pays bonus points (times
   the sector's multiplier) and XP. XP fills your PILOT RANK (named
   below, with a shard reward at each new rank) and the MASTERY of the
   ship you fly. CHALLENGES are three standing goals that last across
   runs and pay XP and shards. Game code: game/pilot.js.
   ===================================================================== */
const PILOT = {
  // ===================================================================
  // MEDAL TIERS: how hard a medal is sets what it pays
  // ===================================================================
  tiers: [
    // points cut Dec 15 2026 (were 250/750/2000/5000): medals were 39% of all score
    { name: "BRONZE", col: "#d08a4a", points: 150, xp: 5 },
    { name: "SILVER", col: "#c8d4e4", points: 400, xp: 15 },
    { name: "GOLD", col: "#ffd23a", points: 1200, xp: 40 },
    { name: "PLATINUM", col: "#8ff0ff", points: 3000, xp: 100 },
  ],
  toastSecs: 2.2, toastMax: 4,        // medals on screen at once (top left, under the second row)

  // ===================================================================
  // MEDALS. tier: 0 bronze ... 3 platinum (points: optional, pays this instead of the tier's points).
  // Tunables for each are beside it;
  // game/pilot.js awards them (search for the id).
  // ===================================================================
  medals: [
    { id: "double", name: "DOUBLE DOWN", tier: 0, desc: "2 KILLS CLOSE TOGETHER" },
    { id: "triple", name: "TRIPLE THREAT", tier: 1, desc: "3 KILLS CLOSE TOGETHER" },
    { id: "overkill", name: "OVERDRIVE", tier: 2, desc: "4 OR MORE KILLS CLOSE TOGETHER" },
    { id: "streak5", name: "HOT STREAK", tier: 0, desc: "5 KILLS WITHOUT LOSING A SHIP" },
    { id: "streak10", name: "RAMPAGE", tier: 1, desc: "10 KILLS WITHOUT LOSING A SHIP" },
    { id: "streak20", name: "UNSTOPPABLE", tier: 2, desc: "20 KILLS WITHOUT LOSING A SHIP" },
    { id: "longshot", name: "LONG SHOT", tier: 0, points: 50, desc: "DOWN A RAIDER AT THE END OF YOUR RANGE" },
    { id: "pointblank", name: "POINT BLANK", tier: 0, desc: "DOWN A RAIDER RIGHT BESIDE YOU" },
    { id: "afterburner", name: "AFTERBURNER", tier: 1, desc: "DOWN A RAIDER AT X4 SPEED" },
    { id: "avalanche", name: "AVALANCHE", tier: 1, desc: "BREAK 10 METEOR PIECES IN 1.5 SECONDS" },
    { id: "flock", name: "MOTH LIGHT", tier: 1, desc: "DOWN 4 FLITTERS IN 2 SECONDS" },
    { id: "comet", name: "COMET BREAKER", tier: 0, desc: "SHOOT DOWN A COMET" },
    { id: "ore", name: "ORE STRIKE", tier: 1, desc: "SHOOT DOWN AN ORE-RICH COMET" },
    { id: "supernova", name: "SUPERNOVA", tier: 1, desc: "BREAK 10 PIECES WITH ONE NOVA PULSE" },
    { id: "prospector", name: "PROSPECTOR", tier: 0, desc: "COLLECT 5 GEMS IN ONE SECTOR" },
    { id: "secondwind", name: "SECOND WIND", tier: 0, desc: "LAST LIGHT SAVES YOUR SHIP" },
    { id: "clean", name: "CLEAN SECTOR", tier: 0, desc: "CLEAR A SECTOR WITHOUT LOSING A SHIP" },
    { id: "heatrun", name: "HEAT RUNNER", tier: 1, desc: "CLEAR A SECTOR WITH 2 OR MORE HEAT" },
    { id: "trial", name: "TRIAL BY FIRE", tier: 2, desc: "CLEAR A 3-HEAT SECTOR WITHOUT LOSING A SHIP" },
    { id: "harrow", name: "GIANT SLAYER", tier: 2, desc: "DOWN A BOSS: THE HARROW, THE MAW OR THE SPINDLE" },
    { id: "flawless", name: "UNTOUCHED", tier: 3, desc: "DOWN A BOSS WITHOUT LOSING A SHIP IN ITS SECTOR" },
    { id: "elite", name: "ELITE HUNTER", tier: 0, desc: "DOWN AN ELITE RAIDER" },
    { id: "depot", name: "RESUPPLIED", tier: 0, desc: "BUY SOMETHING AT A SUPPLY DEPOT" },
    { id: "hoard", name: "GEM HOARD", tier: 1, desc: "HOLD 15 GEMS AT ONCE" },
  ],
  multiSecs: 1.5,                     // kills (raiders, comets, the Harrow) this close together chain
  longShot: 0.8,                      // LONG SHOT: the shot had flown this much of its range (was 0.6: it fired 325 times in one run)
  pointBlank: 22,                     // POINT BLANK: px from your ship
  avalanche: [10, 1.5],               // [pieces, seconds]
  flock: [4, 2],                      // [Flitters, seconds]
  prospector: 5,                      // gems in one sector
  hoard: 15,                          // gems held at once (spend them at Supply Depots)

  // ===================================================================
  // PILOT RANK NAMES: [from rank, name]. Every new rank pays shards.
  // (Rank XP needs are economy.rankBase / rankStep in config.js.)
  // ===================================================================
  rankNames: [[1, "CADET"], [3, "ENSIGN"], [5, "LIEUTENANT"], [8, "LT COMMANDER"], [11, "COMMANDER"], [14, "CAPTAIN"],
    [18, "COMMODORE"], [22, "REAR ADMIRAL"], [27, "VICE ADMIRAL"], [33, "ADMIRAL"], [40, "FLEET ADMIRAL"]],
  rankReward: { base: 20, perRank: 5 },   // shards for reaching rank r: base + perRank x r

  // ===================================================================
  // CHALLENGES: three at a time, kept across runs. n: the goal at each
  // tier; tier rewards below. best: the goal is one run's best, not a total.
  // ev: what counts (game/pilot.js calls pilotEvent with these names).
  // ===================================================================
  challenges: [
    { id: "raiders", text: "DOWN {n} RAIDERS", ev: "raider", n: [30, 70, 150] },
    { id: "rocks", text: "BREAK {n} METEOR PIECES", ev: "rock", n: [150, 350, 700] },
    { id: "medals", text: "EARN {n} MEDALS", ev: "medal", n: [10, 25, 60] },
    { id: "golds", text: "EARN {n} GOLD MEDALS", ev: "gold", n: [1, 3, 6] },
    { id: "heat", text: "CLEAR {n} SECTORS WITH HEAT", ev: "heatClear", n: [3, 8, 15] },
    { id: "wave", text: "REACH WAVE {n} IN ONE RUN", ev: "wave", n: [8, 12, 16], best: true },
    { id: "harrow", text: "DOWN {n} BOSSES", ev: "harrow", n: [1, 3, 6] },
    { id: "elites", text: "DOWN {n} ELITE RAIDERS", ev: "elite", n: [3, 10, 25] },
    { id: "spend", text: "SPEND {n} GEMS AT DEPOTS", ev: "spend", n: [8, 25, 60] },
    { id: "gems", text: "COLLECT {n} GEMS", ev: "gem", n: [15, 40, 80] },
    { id: "ore", text: "CLEAR {n} ORE BELTS", ev: "area.ore", n: [2, 5, 10] },
    { id: "lane", text: "CLEAR {n} RAIDER LANES", ev: "area.raid", n: [2, 5, 10] },
    { id: "comets", text: "SHOOT DOWN {n} COMETS", ev: "comet", n: [3, 8, 15] },
    { id: "clean", text: "CLEAR {n} SECTORS CLEAN", ev: "clean", n: [5, 12, 25] },
    { id: "score", text: "SCORE {n} IN ONE RUN", ev: "score", n: [20000, 60000, 150000], best: true },
    { id: "flitters", text: "DOWN {n} FLITTERS", ev: "flitter", n: [20, 50, 100] },
  ],
  challengeTiers: [
    { name: "I", xp: 150, shards: 40 },
    { name: "II", xp: 400, shards: 100 },
    { name: "III", xp: 900, shards: 220 },
  ],
  challengeTierByRank: [[15, [1, 2]], [6, [0, 1]], [1, [0, 0]]],   // [from rank, [lowest, highest] tier]

  // ===================================================================
  // SHIP MASTERY: the XP you earn in a ship levels that ship.
  // need: total XP for each level (level 1 at 0). perks: what a level adds
  // to that ship (stat mods, like boons), from that level on.
  // ===================================================================
  mastery: {
    need: [0, 250, 700, 1400, 2400, 3800, 5600, 8000, 11000, 15000],
    perks: [
      { lv: 2, text: "+3% THRUST", mods: { thrust: { pct: 0.03 } } },
      { lv: 3, text: "+10% GEM CHANCE", mods: { gemChance: { pct: 0.1 } } },
      { lv: 4, text: "+3% TOP SPEED", mods: { topSpeed: { pct: 0.03 } } },
      { lv: 5, text: "-3% FIRE GAP", mods: { fireGap: { pct: -0.03 } } },
      { lv: 6, text: "+5% RANGE", mods: { shotLife: { pct: 0.05 } } },
      { lv: 7, text: "-5% CHARGE NEED", mods: { chargeNeed: { pct: -0.05 } } },
      { lv: 8, text: "+1 GEM PICKUP", mods: { gemPickup: { add: 1 } } },
      { lv: 9, text: "-4% ORBITER GAP", mods: { orbiterGap: { pct: -0.04 } } },
      { lv: 10, text: "+5% RAIDER POINTS", mods: { raiderPoints: { pct: 0.05 } } },
    ],
  },
};
