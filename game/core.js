"use strict";
/* NOVA: core
   Short names for the config, content tables, ship stats S(), high scores,
   run statistics and achievements. */

// ---------- short names for config sections ----------
const PLR = CFG.player, CTL = CFG.controls, ECO = CFG.economy;
const ENEMIES = ENEMY_DATA.enemies, RAID = LEVELS.raiders, BOSS = ENEMY_DATA.boss, COMET = ENEMY_DATA.comets, FLIT = ENEMY_DATA.flitters, ORB = ENEMY_DATA.orbiters;
const MET = LEVELS.meteors;
const INVULN_TIME = PLR.invulnSecs;
const START_LIVES = PLR.startLives, MAX_LIVES = PLR.maxLives, EXTRA_LIFE_EVERY = PLR.extraLifeEvery;
// touch "thumb stick" (anchored where the finger lands, in logical px)
const STICK_DEAD = CTL.stickDead, STICK_THRUST = CTL.stickThrust, STICK_FULL = CTL.stickFull, STICK_MAX = CTL.stickMax;
const SENS = CTL.sensitivity;               // stick drag scale (shared/touch.js): same thumb travel on every device

// meteors (size index: 0 big, 1 medium, 2 small, 3 XL; XL is last so older saves still load)
const ROCK_SIZES = MET.sizes, ROCK_POINTS = MET.points, ROCK_SPEED = MET.speed, ROCK_NAMES = MET.names;
const SMALL = 2, XL = 3;
const rockKid = size => size === XL ? 0 : size + 1;          // what a meteor splits into (XL: two bigs)
const rockTier = size => size === XL ? -1 : size;            // 0 big ... 2 small, XL -1 (bigger blast)
const IRON_WAVE = MET.ironFromWave, IRON_HP = MET.ironHp, IRON_MULT = MET.ironMult;
const MINE_LIFE = 9, MINE_ARM = 0.5, MINE_POINTS = 50;      // old mines: nothing lays them any more (kept for old saves)
const MAX_ORBITERS = ORB.max;
const SLIDE_SECS = CFG.achievementGoals.slideSecs, SLIDE_COUNT = CFG.achievementGoals.slideCount;
const NOVA_ACH = CFG.achievementGoals.novaPieces;



// ---------- content tables ----------
const SHIPS = CFG.ships;
const BOONS = CFG.boons, BOON = Object.fromEntries(BOONS.map(b => [b.id, b]));
const CHARM = Object.fromEntries(CFG.charms.map(c => [c.id, c]));
const WEAPONS = CFG.weapons, LOOKS = CFG.looks;
const ABILITIES = CFG.abilities;
// check the config once: unknown ids are reported in the console and ignored
for (const h of SHIPS) {
  for (const id of Object.keys(h.boons || {})) if (!BOON[id]) warnOnce("ship " + h.name + " has unknown boon '" + id + "'");
  if (h.weapon && !WEAPONS[h.weapon]) warnOnce("ship " + h.name + " has unknown weapon '" + h.weapon + "'");
}

const SHIP_IDS = SHIPS.map(h => h.id);
const shipOwned = id => id === SHIPS[0].id || (SHIP_IDS.includes(id) && typeof prShop !== "undefined" && !!prShop && prShop.own.includes(id));
// the ship you fly: this run's pick, or the Hangar's pick between games
function hullNow() {
  const id = state !== "title" && typeof prRun !== "undefined" && prRun && prRun.s2 ? prRun.s2 : typeof prShop !== "undefined" && prShop ? prShop.s2 : "";
  return SHIPS.find(h => h.id === id) || SHIPS[0];
}

// ---------- SHIP STATS ----------
// A ship's stats = CFG.stats base values, modified by (in this order):
//   its boons (and boon cards picked this run, if enabled), its own mods,
//   Armory upgrades, equipped charms, and the weapon RANK earned in play.
// Every modifier is { stat: { add, pct, mul } } per level:
//   final = (base + sum add) x (1 + sum pct) x product mul, clamped and rounded.
const STAT_DEFS = CFG.stats, STAT_IDS = Object.keys(STAT_DEFS);
function addMods(acc, mods, n, where) {
  if (!mods || !n) return;
  for (const id in mods) {
    const m = mods[id], a = acc[id];
    if (!a) { warnOnce("unknown stat '" + id + "' in " + where); continue; }
    if (m.add) a.add += m.add * n;
    if (m.pct) a.pct += m.pct * n;
    if (m.mul) a.mul *= Math.pow(m.mul, n);
  }
}
// o: { ship, runBoons: {id: lv}, upgrades: {id: rank}, charms: [ids] }
function computeStats(o) {
  const acc = {};
  for (const id of STAT_IDS) acc[id] = { add: 0, pct: 0, mul: 1 };
  const ship = o.ship || SHIPS[0];
  for (const [id, lv] of Object.entries(ship.boons || {})) if (BOON[id]) addMods(acc, BOON[id].mods, Math.min(lv, BOON[id].max || lv), "boon " + id);
  for (const [id, lv] of Object.entries(o.runBoons || {})) if (BOON[id]) addMods(acc, BOON[id].mods, lv, "boon " + id);
  addMods(acc, ship.mods, 1, "ship " + ship.name);
  if (o.mastery > 1) masteryMods(acc, o.mastery);
  if (o.buffs) depotMods(acc, o.buffs);                           // Supply Depot items bought this run (game/depot.js)                 // ship mastery perks (game/pilot.js)
  for (const t of CFG.upgrades) {
    const r = (o.upgrades && o.upgrades[t.id]) | 0;
    addMods(acc, t.mods, r, "upgrade " + t.id);
    if (t.atRank) for (const k in t.atRank) if (r >= +k) addMods(acc, t.atRank[k], 1, "upgrade " + t.id);
  }
  for (const id of o.charms || []) if (CHARM[id]) addMods(acc, CHARM[id].mods, 1, "charm " + id);
  const out = {};
  for (const id of STAT_IDS) {
    const d = STAT_DEFS[id], a = acc[id];
    let v = (d.base + a.add) * (1 + a.pct) * a.mul;
    if (d.min != null) v = Math.max(d.min, v);
    if (d.max != null) v = Math.min(d.max, v);
    if (d.round === "floor") v = Math.floor(v + 1e-9); else if (d.round === "round") v = Math.round(v);
    out[id] = v;
  }
  return out;
}
// the stats of the ship you fly right now, worked out once a frame (statsDirty() forces it sooner)
let statCache = null, statFrame = -1, frameNo = 0;
function S() {
  if (statCache && statFrame === frameNo) return statCache;
  statFrame = frameNo;
  return statCache = computeStats({ ship: hullNow(), runBoons: ECO.levelUpBoonCards ? prRun.boons : null,
    upgrades: prShop.r, charms: prRun.charms, mastery: masteryLv(hullNow().id), buffs: state === "title" ? null : runBuffs });
}
const statsDirty = () => { statFrame = -1; };
// boon level: the ship's own plus this run's cards
const bl = id => ((hullNow().boons || {})[id] | 0) + (ECO.levelUpBoonCards ? (prRun.boons[id] | 0) : 0);
// for balancing: every ship's final stats with your current Armory (in the browser console: novaShipStats())
window.novaShipStats = (opts = {}) => {
  const rows = {};
  for (const h of SHIPS) rows[h.name] = computeStats({ ship: h, upgrades: opts.upgrades || (prShop && prShop.r), charms: opts.charms || [], rank: opts.rank || 0 });
  try { console.table(rows); } catch (e) {}
  return rows;
};


// ---------- high scores ----------
function loadScores() {
  try {
    const a = JSON.parse(localStorage.getItem(SCORE_KEY) || "[]");
    return Array.isArray(a) ? a.filter(n => typeof n === "number").slice(0, 5) : [];
  } catch (e) { return []; }
}
function saveScore(s) {
  scores.push(s);
  scores.sort((a, b) => b - a);
  scores = scores.slice(0, 5);
  try { localStorage.setItem(SCORE_KEY, JSON.stringify(scores)); } catch (e) {}
}

let playStart = Date.now();                 // local run timing only

// ---------- run stats (for balancing) ----------
// Local run statistics. The game reports what happens in a run:
// statKill(type) for each enemy defeated, statHit(cause) when a life is lost,
// statWave(n) when wave (level, floor) n starts, statPick(kind, name) for
// boons and cards, statPower(name) for power-ups and abilities used, and
// statCoins(n) for currency earned. Games can add their own numbers too:
// statAdd(name, n) adds to a named count (e.g. "mushrooms destroyed") and
// statSample(name, v) records one value per wave start (e.g. the mushrooms
// on the field), which the save editor averages. At game over statsEnd() keeps the full
// record on this device in arcade.<game-id>.runs and returns a short local summary.
const RUNS_KEY = "arcade." + GAME_ID + ".runs";
const RUNS_KEEP = 60;               // runs kept on this device
const MULTI_SECS = 0.5;             // kills this close together count as one multi-kill
let runSt = null, runSummary = null, runEndT = 0;
function statsStart(wave, loadout) {
  runSt = { v: 1, t: Date.now(), r0: wave || 1, r: wave || 1, w: 0, d: 0, ws: 0, wk: 0, wh: 0, wt: [],
    k: 0, kt: {}, mk: 0, mc: 0, mt: -9, sk: 0, sc: 0, hits: [], dc: {}, p: [], pu: {}, c: 0, x: {}, xs: {},
    lo: Array.isArray(loadout) ? loadout.filter(Boolean).map(String).slice(0, 40) : [] };
  runSummary = null;
}
function statTick(dt) { if (runSt && dt > 0 && dt < 1) runSt.d += dt; }
function statKill(type, n = 1) {
  if (!runSt || !(n > 0)) return;
  type = String(type || "enemy").toLowerCase();
  runSt.k += n; runSt.wk += n; runSt.kt[type] = (runSt.kt[type] || 0) + n;
  runSt.sc += n; if (runSt.sc > runSt.sk) runSt.sk = runSt.sc;              // streak: kills without getting hit
  runSt.mc = runSt.d - runSt.mt <= MULTI_SECS ? runSt.mc + n : n;          // multi-kill: kills close together
  runSt.mt = runSt.d; if (runSt.mc > runSt.mk) runSt.mk = runSt.mc;
}
function statHit(cause) {
  if (!runSt) return;
  cause = String(cause || "unknown").toLowerCase();
  runSt.dc[cause] = (runSt.dc[cause] || 0) + 1; runSt.wh++; runSt.sc = 0;
  if (runSt.hits.length < 99) runSt.hits.push([cause, runSt.r, Math.round(runSt.d)]);
}
function statWave(n) {                // wave n starts: the one before it was cleared
  if (!runSt || !(n > runSt.r)) return;
  runSt.wt.push([runSt.r, Math.round(runSt.d - runSt.ws), runSt.wk, runSt.wh]);
  runSt.w += n - runSt.r; runSt.r = n; runSt.ws = runSt.d; runSt.wk = 0; runSt.wh = 0;
}
function statPick(kind, name) { if (runSt && runSt.p.length < 60) runSt.p.push([String(kind), String(name).toUpperCase(), runSt.r]); }
function statPower(name) { if (runSt) { name = String(name).toLowerCase(); runSt.pu[name] = (runSt.pu[name] || 0) + 1; } }
function statAdd(name, n = 1) { if (runSt && n > 0) { runSt.x = runSt.x || {}; name = String(name).toLowerCase(); runSt.x[name] = (runSt.x[name] || 0) + n; } }
function statSample(name, v) {        // call once per wave start, in wave order
  if (!runSt || !Number.isFinite(v)) return;
  runSt.xs = runSt.xs || {}; name = String(name).toLowerCase();
  const a = runSt.xs[name] || (runSt.xs[name] = []);
  if (a.length < 80) a.push(Math.round(v));
}
function statCoins(n) { if (runSt && n > 0) runSt.c += n; }
// game over: keep the full run record on this device
function statsEnd(finalScore) {
  if (!runSt) return runSummary;
  const r = runSt; runSt = null; runEndT = Date.now();
  r.wt.push([r.r, Math.round(r.d - r.ws), r.wk, r.wh, 0]);                  // the wave the run ended on (not cleared)
  const rec = { t: r.t, te: runEndT, s: finalScore | 0, secs: Math.round(r.d), r0: r.r0, r: r.r, w: r.w, k: r.k, kt: r.kt, mk: r.mk, sk: r.sk,
    dc: r.dc, hits: r.hits, waves: r.wt, p: r.p, pu: r.pu, c: r.c, lo: r.lo, x: r.x || {}, xs: r.xs || {} };
  try {
    let a = JSON.parse(localStorage.getItem(RUNS_KEY) || "[]");
    if (!Array.isArray(a)) a = [];
    a.unshift(rec);
    localStorage.setItem(RUNS_KEY, JSON.stringify(a.slice(0, RUNS_KEEP)));
  } catch (e) {}
  runSummary = { w: r.w, r: r.r, r0: r.r0, d: Math.round(r.d), k: r.k, kt: r.kt, mk: r.mk, sk: r.sk, dc: r.dc, pu: r.pu, c: r.c,
    wt: r.wt.map(x => x[1]).slice(0, 80), p: r.p.slice(0, 40), lo: r.lo, x: r.x || {}, xs: r.xs || {} };
  return runSummary;
}
// ==== end of local run statistics ====

// ---------- achievements ----------
// The same block is in every game; only ACHIEVEMENTS changes. Unlocks are kept in
// arcade.<game-id>.unlocks. Everything earned in a game rides along with its score
// stored locally alongside this game's score and play time
// Unlocks are stored locally. Badges come from the score alone.
const ACHIEVEMENTS = CFG.achievements;
const UNLOCK_KEY = "arcade." + GAME_ID + ".unlocks";
const ACH_TOAST_SECS = 2.8;
let unlocked = {}, earnedThisGame = [], achStat = {}, achToasts = [];
try {
  const u = JSON.parse(localStorage.getItem(UNLOCK_KEY) || "{}");
  if (u && typeof u === "object" && !Array.isArray(u)) unlocked = u;
} catch (e) {}
function resetAchievements() { earnedThisGame = []; achStat = {}; }
function unlock(id) {
  if (state === "title") return;                  // attract mode earns nothing
  const a = ACHIEVEMENTS.find(x => x.id === id);
  if (!a) return;
  if (!earnedThisGame.includes(id)) earnedThisGame.push(id);
  if (unlocked[id]) return;
  unlocked[id] = Date.now();
  try { localStorage.setItem(UNLOCK_KEY, JSON.stringify(unlocked)); } catch (e) {}
  achToasts.push({ name: a.name, t: 0 });
  achJingle();
}
// count something this game; unlock id once the count reaches goal
function achCount(k, goal, id, n = 1) { achStat[k] = (achStat[k] || 0) + n; if (achStat[k] >= goal) unlock(id); }
function checkBadges(s) { for (const a of ACHIEVEMENTS) if (a.score && s >= a.score) unlock(a.id); }
function achJingle() { try { playSound("achievement"); } catch (e) {} }
function updateAchToasts(dt) {
  if (!achToasts.length) return;
  achToasts[0].t += dt;
  if (achToasts[0].t > ACH_TOAST_SECS) achToasts.shift();
}
const ACH_STAR = ["..#..", ".###.", "#####", ".###.", ".#.#."];
function drawAchToast() {
  const a = achToasts[0];
  if (!a) return;
  const slide = Math.min(1, a.t * 6, (ACH_TOAST_SECS - a.t) * 6);
  const label = "ACHIEVEMENT!";
  const w = Math.max(label.length, a.name.length) * 4 + 22, h = 17;
  const x = Math.round((FW - w) / 2), y = Math.round(9 - (1 - slide) * (h + 10));
  ctx.fillStyle = "#000000"; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#62eaff";
  ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
  const glint = Math.floor(a.t * 8) % 2 ? "#ffffff" : "#62eaff";
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (ACH_STAR[r][c] === "#") {
    ctx.fillStyle = glint; ctx.fillRect(x + 5 + c, y + 6 + r, 1, 1);
  }
  text(label, x + 14, y + 3, "#62eaff");
  text(a.name, x + 14, y + 10, "#ffffff");
}
