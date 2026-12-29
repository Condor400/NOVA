"use strict";
/* NOVA: the progress log
   How long progress takes, for balancing prices and XP: a dated row each time a ship part is bought or leveled, a
   mastery level or Pilot Rank is gained, a ship's salvage part is banked, a ship is built, an upgrade is bought or a
   finale is won, with the waves cleared, runs flown and seconds played up to then. It also adds up what the vault
   takes in and pays out. Saved in arcade.<id>.log, so the PROFILE page backs it up and erases it, and ERASE starts a
   new one. Read by the developer menu's RUNS tab (dev/runs.js).
   { v, t0, start: the profile when the log began, ev: [row...], vin: { source: n }, vout: { what: n } }
   row: [time (s since 1970), kind, id, value, waves, runs, secs, waves cleared in the ship (mastery rows only), 1 in a run with cheats or tuning]
   Waves, runs and secs count from the start of the log. Kinds:
     part      part id, its level (1 = bought)
     partsmax  "fitted" (every part on the ship is at its top level) or "all" (without the legendary ones), the levels owned; the first time only.
               Those are the Sparrow's; another ship's have its id behind them ("all.hull_condor")
     mastery   ship id, level          rank   "pilot", rank
     shippart  ship id, part id        ship   ship id, how it came ("built", or "unlocked" with iridium)
     allyrank  ally id, rank          bolt   ally id, bolt id
     orbiter   class, 1 (bought in the Shipyard)
     upgrade   ship id, upgrade id     win    ship id, the finale's wave
     dev       a developer menu cheat, by its button's name */

const LOG_KEY = "arcade." + GAME_ID + ".log";
const MILE_KEEP = 1500;              // rows kept, the oldest go first

function mileLoad() {
  try { const L = JSON.parse(localStorage.getItem(LOG_KEY) || "null"); return L && Array.isArray(L.ev) && L.start ? L : null; } catch (e) { return null; }
}
function mileSave(L) { try { saveItem(LOG_KEY, JSON.stringify(L)); } catch (e) {} }
// waves cleared, runs flown and seconds played, with the run under way
function mileTotals() {
  const T = statLifeLoad(), r = runSt;
  return { waves: T.waves + (r ? r.w + (statWaveWon() ? 1 : 0) : 0), runs: T.runs + (r ? 1 : 0), secs: Math.round(T.secs + (r ? r.d : 0)) };
}
// the profile as it is now
function mileNow() {
  return { t: Math.round(Date.now() / 1000), ...mileTotals(), vault: prBankN, scrap: prScrap, rank: prRank(), xp: Math.floor(prRankXP), best: prBest,
    mastery: Object.fromEntries(SHIPS.filter(h => masteryXP(h.id) > 0).map(h => [h.id, [masteryLv(h.id), Math.round(masteryXP(h.id))]])),
    parts: { ...partLevels }, fitted: Object.values(yardFit(FIT_SHIPS[0])), levels: mileLevels(FIT_SHIPS[0]),
    orbs: Object.keys(orbOwned), fits: Object.fromEntries(FIT_SHIPS.slice(1).map(id => [id, Object.values(yardFit(id))])),
    ships: SHIPS.filter(h => shipOwned(h.id)).map(h => h.id), salvage: salv.parts, upgrades: prShop.up, allies: { ...pilot.ally }, bolts: prShop.bolts };
}
// begins the log if this profile has none (a new profile, or the first launch with one)
function mileStart() {
  if (!mileLoad()) mileSave({ v: 1, t0: Date.now(), start: mileNow(), ev: [], vin: {}, vout: {} });
}
function statMile(kind, id, value) {
  const L = testFly ? null : mileLoad();
  if (!L) return;
  const T = mileTotals(), S0 = L.start, dev = runSt && Object.keys(runSt.dv).length;
  const row = [Math.round(Date.now() / 1000), kind, id, value, T.waves - S0.waves, T.runs - S0.runs, T.secs - S0.secs];
  const here = kind === "mastery" ? ((statLifeLoad().ships[id] || {}).waves | 0) + (runSt && runSt.m.ship === id ? runSt.w + (statWaveWon() ? 1 : 0) : 0) : 0;
  if (here || dev) row.push(here);
  if (dev) row.push(1);
  L.ev.push(row);
  if (L.ev.length > MILE_KEEP) L.ev.splice(0, L.ev.length - MILE_KEEP);
  mileSave(L);
}

// [levels owned, levels there are] of a ship's parts that can be leveled, without the legendary ones
function mileLevels(ship) {
  const all = SHIP_PARTS.parts[ship].filter(p => p.grow && !p.legend);
  return [all.reduce((s, p) => s + Math.max(p.standard ? 1 : 0, partLevels[p.id] | 0), 0), all.length * FIT_MAX];
}
// after a part is fitted or leveled: is everything fitted, or every part there is, at its top level for the first time?
function mileParts() {
  if (fitTry || testFly) return;
  const L = mileLoad(), id = yardShip, [n, all] = mileLevels(id), key = k => id === FIT_SHIPS[0] ? k : k + "." + id;
  if (!L) return;
  const had = id => L.ev.some(r => r[1] === "partsmax" && r[2] === id);
  if (!had(key("fitted")) && Object.values(yardFit(id)).every(([id, lv]) => lv >= partMax(id))) statMile("partsmax", key("fitted"), n);
  if (!had(key("all")) && n >= all) statMile("partsmax", key("all"), n);
}

// ---------- the vault: in by source, out by what it bought ----------
function mileSpentOn(what) {
  const [kind, id] = String(what || "other").split("."), P = kind === "part" && FIT_PART[id];
  return P ? (P.slot === "weapon" ? "gun" : P.standard || partLevels[id] ? "level" : "part") : kind === "fab" ? "fabricate" : kind === "assemble" || kind === "frame" || kind === "bolt" || kind === "orbiter" ? kind : "upgrade";
}
onEcon((type, d) => {
  const add = (side, key, n) => {
    const L = testFly || !(n > 0) ? null : mileLoad();
    if (L) { L[side][key] = (L[side][key] || 0) + n; mileSave(L); }
  };
  if (type === "earn" && d.to === "vault") add("vin", d.src, d.n);
  else if (type === "bank") add("vin", "bank", d.got);
  else if (type === "withdraw") add("vout", "withdraw", d.n);
  else if (type === "spend" && d.from === "vault") add("vout", mileSpentOn(d.what), d.n);
  else if (type === "bankParts") { for (const p of d.parts) if (p.kept) statMile("shippart", p.ship, p.part); }
  else if (type === "broker") statMile("shippart", d.ship, d.part);
  else if (type === "crate" && d.src === "mission") statMile("shippart", d.ship, d.part);     // a mission's parts skip the purse
  else if (type === "fabricate") statMile("shippart", d.id, d.part);
  else if (type === "assemble") statMile("ship", d.id, "built");
});
mileStart();
