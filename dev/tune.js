"use strict";
/* NOVA dev: tuning
   The developer menu's TUNE tab: change any ship's boons, mass, growth, glide, sail, weapon and sounds, and each
   weapon's own values and sounds, with buttons. The game reads CFG.ships and CFG.weapons as it plays, so most
   changes are felt as soon as you resume.
   Only what differs from data/config.js is kept, on this device (localStorage "nova.tune"), and put back at the
   next launch. COPY CHANGES lists it, to be written into config.js. The tuning is off while the developer menu is off.
   A run flown on a tuned ship or gun is marked "tune" in the run stats, with the changes in m.tune.
   Loaded by NOVA-dev.js, or by NOVA.html (SETTINGS). */

statVer();                                         // the run stats' version fingerprint is config.js as shipped, not the tuned values
const TUNE_KEY = "nova.tune";
const TUNE_SHIP_KEYS = ["boons", "mass", "growth", "glideDrag", "sail", "weapon", "sounds"];
const tuneCopy = o => JSON.parse(JSON.stringify(o));
// every ship and weapon as config.js has it
const TUNE_BASE = Object.fromEntries(SHIPS.map(h => [h.id, tuneCopy(Object.fromEntries(TUNE_SHIP_KEYS.filter(k => h[k] != null).map(k => [k, h[k]])))]));
const TUNE_GUN_BASE = tuneCopy(WEAPONS), TUNE_GUN_ID = new Map(Object.entries(WEAPONS).map(([id, w]) => [w, id]));
const TUNE_SAIL = { push: 0.5, turn: 1, blend: 30 }, TUNE_GLIDE = 0.1;   // what a ship starts from when its sail or long glide is switched on
const TUNE_SEEK = { range: 120, turn: 1.5 };                             // the same for a gun's homing

// ----- the values: { key, label, step, min, max, on (an ON/OFF switch), pick ("weapon" or "sound": chosen from a list),
// none (a sound that can be left out), base(it), needs (the switch that must be ON; "!key": OFF), note(it, ship, its stats) }
// "it" is the ship or the weapon the value belongs to -----
const tuneStatName = id => (STAT_DEFS[id].label || id.replace(/([A-Z])/g, " $1")).toUpperCase();
function tuneBoon(b) {
  const mods = Object.entries(b.mods), id = mods[0][0], d = STAT_DEFS[id];
  // a stat that starts at its own minimum can't go lower, so a penalty there does nothing
  const floor = mods.every(([s, m]) => m.add > 0 && STAT_DEFS[s].base <= STAT_DEFS[s].min);
  const when = { shield: " (NEXT SECTOR)", reserve: " (NEXT RUN)" }[b.id];
  return { key: "boons." + b.id, label: b.id, step: 1, min: floor ? 0 : -b.max, max: b.max, on: floor && b.max === 1,
    base: h => (TUNE_BASE[h.id].boons || {})[b.id] || 0,
    note: (h, _, st) => tuneStatName(id) + " " + devNum(st[id]) + (when || (st[id] === d.min && !floor || st[id] === d.max ? " (LIMIT)" : "")) };
}
const tuneShipMass = h => h.mass || CFG.physics.mass[h.hull] || 1;
const TUNE_BODY = [
  { key: "mass", label: "mass", step: 0.05, min: 0.3, max: 3, base: h => TUNE_BASE[h.id].mass || CFG.physics.mass[h.hull] || 1,
    note: (h, _, st) => "LAUNCH " + Math.round(st.thrust * (h.sail ? h.sail.push : 1) / tuneShipMass(h)) + " PX/S/S" },
  { key: "growth", label: "growth", step: 0.05, min: 0.05, max: 3, base: h => TUNE_BASE[h.id].growth || 1, note: () => "X MASTERY GAINS" },
  { key: "glide", label: "long glide", on: true, min: 0, max: 1, base: h => +(TUNE_BASE[h.id].glideDrag != null), note: () => "OWN DRAG TO TOP SPEED" },
  { key: "glideDrag", label: "glide drag", step: 0.01, min: 0, max: 1, needs: "glide",
    base: h => TUNE_BASE[h.id].glideDrag != null ? TUNE_BASE[h.id].glideDrag : TUNE_GLIDE, note: (h, _, st) => "ITS NORMAL DRAG: " + devNum(st.drag) },
  { key: "sail", label: "sail", on: true, min: 0, max: 1, base: h => +!!TUNE_BASE[h.id].sail, note: () => "THRUST BY HEADING" },
  ...[["push", 0.02, 0.02, 2, () => "THRUST WITH THE DRIFT"], ["turn", 0.05, 0.05, 2, () => "THRUST ACROSS, AGAINST"], ["blend", 5, 5, 200, () => "PX/S FOR FULL TURN"]]
    .map(([k, step, min, max, note]) => ({ key: "sail." + k, label: "sail " + k, step, min, max, needs: "sail", base: h => (TUNE_BASE[h.id].sail || TUNE_SAIL)[k], note })),
];
const TUNE_SHIP_SOUNDS = [["thrust", "engine"], ["boost", "warp"], ["hit", "shield hit"], ["death", "ship lost"]].map(([slot, label]) =>
  ({ key: "sounds." + slot, label, pick: "sound", base: h => (TUNE_BASE[h.id].sounds || {})[slot] || (HULL_SOUNDS[h.hull] || {})[slot] || SHIP_SOUND_DEFAULTS[slot] }));

// weapon values. d: what a weapon that leaves the value out gets (a function: worked out from the weapon as tuned)
const tuneOwn = (w, key) => key.split(".").reduce((o, k) => o == null ? o : o[k], TUNE_GUN_BASE[TUNE_GUN_ID.get(w)]);
const tuneGunVal = (key, label, step, min, max, d, note, o) => Object.assign({ key, label, step, min, max, note: typeof note === "string" ? () => note : note,
  base: w => { const v = tuneOwn(w, key); return v != null ? v : typeof d === "function" ? d(w) : d; } }, o);
const tuneGunOn = (key, label, d, note) => tuneGunVal(key, label, 1, 0, 1, d, note, { on: true, base: w => { const v = tuneOwn(w, key); return v != null ? +!!v : typeof d === "function" ? d(w) : d; } });
const tuneOf = key => w => tuneGet(w, TUNE_GUN_VAL[key]);          // a signature bolt takes its gun's value when it has none of its own
const tuneMul = (w, c, k) => (w[k] || 1) * (c ? w.charged[k] || 1 : 1);
const tuneSpeedNote = c => (w, h, st) => Math.round(st.shotSpeed * tuneMul(w, c, "speedMul")) + " PX/S";
const tuneRangeNote = c => (w, h, st) => "RANGE " + Math.round(st.shotSpeed * tuneMul(w, c, "speedMul") * st.shotLife * tuneMul(w, c, "lifeMul")) + " PX";
const TUNE_GUN_SETS = [
  ["ROUND", false, [
    tuneGunVal("gapMul", "fire gap x", 0.05, 0.1, 5, 1, (w, h, st) => devNum(st.fireGap * (w.gapMul || 1)) + " S BETWEEN SHOTS"),
    tuneGunVal("speedMul", "speed x", 0.05, 0.1, 4, 1, tuneSpeedNote(false)),
    tuneGunVal("lifeMul", "life x", 0.05, 0.1, 5, 1, tuneRangeNote(false)),
    tuneGunVal("count", "count", 1, 1, 7, 1, "ROUNDS A SHOT"),
    tuneGunVal("spread", "spread", 0.05, 0, 3, 0, w => "FAN OF " + Math.round((w.spread || 0) * 180 / Math.PI) + " DEGREES"),
    tuneGunVal("alternate", "alternate", 1, 0, 8, 0, "PX LEFT, RIGHT IN TURN"),
    tuneGunVal("pierceHits", "pierce hits", 1, 0, 20, 0, "KILLS IT FLIES THROUGH"),
    tuneGunVal("splash", "splash", 1, 0, 100, 0, "PX BLAST RADIUS"),
  ]],
  ["TRAITS", false, [
    tuneGunOn("seek", "homing", 0, "SHOTS TURN TO ENEMIES"),
    tuneGunVal("seek.range", "homing range", 10, 10, 600, TUNE_SEEK.range, "PX FROM THE SHOT", { needs: "seek" }),
    tuneGunVal("seek.turn", "homing turn", 0.1, 0.1, 10, TUNE_SEEK.turn, w => Math.round((w.seek ? w.seek.turn : 0) * 180 / Math.PI) + " DEGREES A SECOND", { needs: "seek" }),
    tuneGunVal("heavyDmg", "heavy damage", 1, 0, 10, 0, "MORE TO BOSSES, ELITES"),
    tuneGunVal("closeDmg", "close damage", 1, 0, 10, 0, "MORE AT POINT BLANK"),
    tuneGunVal("closeSecs", "close secs", 0.02, 0, 2, 0, "HOW LONG THAT LASTS"),
    tuneGunVal("crumble", "crumble", 0.05, 0, 1, 0, "CHANCE A PIECE BREAKS"),
    tuneGunVal("gemBonus", "iridium +", 0.05, 0, 1, 0, "CHANCE OF 1 MORE A COMET"),
  ]],
  ["BOLT", true, [
    tuneGunOn("charged.only", "bolts only", 0, "NO NORMAL ROUNDS"),
    tuneGunVal("charged.rearm", "rearm", 0.05, 0, 20, 0, (w, h, st) => sigNeed(w) + " HITS, AT MOST EVERY " + devNum((w.charged.rearm || 0) * st.fireGap / STAT_DEFS.fireGap.base) + " S", { needs: "!charged.only" }),
    tuneGunVal("charged.speedMul", "speed x", 0.05, 0.1, 4, 1, tuneSpeedNote(true)),
    tuneGunVal("charged.lifeMul", "life x", 0.05, 0.1, 5, 1, tuneRangeNote(true)),
    tuneGunVal("charged.dmg", "damage", 1, 0, 20, 0, (w, h, st) => "HITS FOR " + (st.damage + (w.charged.dmg | 0))),
    tuneGunVal("charged.pierceHits", "pierce hits", 1, 0, 20, 0, "KILLS IT FLIES THROUGH"),
    tuneGunVal("charged.pad", "size", 0.5, 0, 20, 0, "PX ADDED TO ITS HIT SIZE"),
    tuneGunVal("charged.splash", "splash", 2, 0, 100, 0, "PX BLAST RADIUS"),
  ]],
  ["BOLT 2", true, [
    tuneGunOn("charged.toEdge", "to the edge", 0, "ALWAYS REACHES THE EDGE"),
    tuneGunOn("charged.seek", "homing", tuneOf("seek"), "BOLTS TURN TO ENEMIES"),
    tuneGunVal("charged.seek.range", "homing range", 10, 10, 600, tuneOf("seek.range"), "PX FROM THE BOLT", { needs: "charged.seek" }),
    tuneGunVal("charged.seek.turn", "homing turn", 0.1, 0.1, 10, tuneOf("seek.turn"), "1 IS 57 DEGREES A SECOND", { needs: "charged.seek" }),
    tuneGunVal("charged.well.reach", "pull reach", 2, 0, 200, 0, "PX IT DRAWS ENEMIES FROM", { needs: "charged.well" }),
    tuneGunVal("charged.well.secs", "pull secs", 0.02, 0.02, 3, 0.02, "S OF PULL BEFORE THE BLAST", { needs: "charged.well" }),
    tuneGunVal("charged.crumble", "crumble", 0.05, 0, 1, tuneOf("crumble"), "CHANCE A PIECE BREAKS"),
    tuneGunVal("charged.gemBonus", "iridium +", 0.05, 0, 1, tuneOf("gemBonus"), "CHANCE OF 1 MORE A COMET"),
  ]],
  ["SOUND", false, [
    { key: "sound", label: "shot", pick: "sound", base: w => tuneOwn(w, "sound") || SHIP_SOUND_DEFAULTS.fire },
    { key: "charged.sound", label: "bolt launch", pick: "sound", none: true, bolt: true, base: w => tuneOwn(w, "charged.sound") || "" },
    { key: "charged.flySound", label: "bolt in flight", pick: "sound", none: true, bolt: true, base: w => tuneOwn(w, "charged.flySound") || "" },
  ]],
];
// the weapon's pages: rows about a signature bolt only on a gun that has one
const TUNE_GUN_PAGES = TUNE_GUN_SETS.map(([name, bolt, vals]) => ({ name, bolt, vals }));
const tuneGunRows = (w, p) => w.charged ? p.vals : p.bolt ? [] : p.vals.filter(v => !v.bolt);
const TUNE_GUN_VALS = TUNE_GUN_PAGES.flatMap(p => p.vals), TUNE_GUN_VAL = Object.fromEntries(TUNE_GUN_VALS.map(v => [v.key, v]));
const TUNE_ROWS = 8;                               // rows that fit on a page
const TUNE_PAGES = [["FLIGHT", ["engine", "velocity", "gyro", "glide", "brake", "fuel", "refill"]], ["BODY", null],
  ["GUN", ["rapid", "range", "barrel", "pierce", "chain"]], ["DEFENSE", ["shield", "compact", "reserve", "orbrate", "orbrange", "recharge"]],
  ["SOUND", null], ["OTHER", ["novac", "surge", "gemluck", "salvage", "bounty"]]]
  .map(([name, ids]) => ({ name, vals: ids ? ids.filter(id => BOON[id]).map(id => tuneBoon(BOON[id])) : name === "BODY" ? TUNE_BODY : TUNE_SHIP_SOUNDS }));
TUNE_PAGES.find(p => p.name === "GUN").vals.unshift({ key: "weapon", label: "weapon", pick: "weapon", base: h => TUNE_BASE[h.id].weapon });
// boons added to config.js later show up by themselves: on OTHER, then on pages of their own
for (const b of BOONS) {
  if (TUNE_PAGES.some(p => p.vals.some(v => v.key === "boons." + b.id))) continue;
  let p = TUNE_PAGES[TUNE_PAGES.length - 1];
  if (p.vals.length >= TUNE_ROWS) TUNE_PAGES.push(p = { name: "MORE", vals: [] });
  p.vals.push(tuneBoon(b));
}
const TUNE_VALS = TUNE_PAGES.flatMap(p => p.vals), TUNE_VAL = Object.fromEntries(TUNE_VALS.map(v => [v.key, v]));

// ----- the changes: { ships: { shipId: { key: value } }, weapons: { weaponId: { key: value } } }; only values that differ from config.js -----
const tuned = { ships: {}, weapons: {} };
const TUNE_GUNS = Object.values(WEAPONS);
const tuneIsGun = it => TUNE_GUN_ID.has(it);
const tuneId = it => TUNE_GUN_ID.get(it) || it.id, tuneSec = it => tuned[tuneIsGun(it) ? "weapons" : "ships"];
const tuneVals = it => tuneIsGun(it) ? TUNE_GUN_PAGES.flatMap(p => tuneGunRows(it, p)) : TUNE_VALS;
const tuneVal = (it, key) => (tuneIsGun(it) ? TUNE_GUN_VAL : TUNE_VAL)[key];
const tuneRound = v => Math.round(v * 1000) / 1000;
const tuneGet = (it, v) => { const o = tuneSec(it)[tuneId(it)]; return o && o[v.key] != null ? o[v.key] : v.base(it); };
const tuneChanged = (it, v) => tuneGet(it, v) !== v.base(it);
function tuneUsable(it, v) {
  if (!v.needs) return true;
  const not = v.needs[0] === "!";
  return !!tuneGet(it, tuneVal(it, not ? v.needs.slice(1) : v.needs)) !== not;
}
const tuneIsTuned = it => tuneVals(it).some(v => tuneChanged(it, v));
// what a value may be set to: a number in its range, or a name on its list
const tuneOk = (v, n) => v.pick === "weapon" ? !!WEAPONS[n] : v.pick ? !!SOUNDS[n] || n === "" && !!v.none : Number.isFinite(n);
// put a ship's or weapon's values in CFG: config.js, then its changes
function tuneApply(it) {
  if (tuneIsGun(it)) tuneApplyGun(it); else tuneApplyShip(it);
  statsDirty();
}
function tuneApplyShip(h) {
  for (const k of TUNE_SHIP_KEYS) delete h[k];
  Object.assign(h, tuneCopy(TUNE_BASE[h.id]));
  h.boons = h.boons || {};
  const get = key => tuneGet(h, TUNE_VAL[key]);
  for (const v of TUNE_VALS) {
    if (!tuneChanged(h, v)) continue;
    if (v.key.startsWith("boons.")) h.boons[v.key.slice(6)] = tuneGet(h, v);
    if (v.key.startsWith("sounds.")) (h.sounds = h.sounds || {})[v.key.slice(7)] = tuneGet(h, v);
  }
  for (const k of ["mass", "growth", "weapon"]) if (tuneChanged(h, TUNE_VAL[k])) h[k] = get(k);
  if (get("glide")) h.glideDrag = get("glideDrag"); else delete h.glideDrag;
  if (get("sail")) h.sail = { push: get("sail.push"), turn: get("sail.turn"), blend: get("sail.blend") }; else delete h.sail;
}
function tuneApplyGun(w) {
  for (const k in w) delete w[k];
  Object.assign(w, tuneCopy(TUNE_GUN_BASE[TUNE_GUN_ID.get(w)]));
  const get = key => tuneGet(w, TUNE_GUN_VAL[key]), seeks = w.charged ? ["", "charged."] : [""];
  for (const v of tuneVals(w)) {
    if (!tuneChanged(w, v) || /seek/.test(v.key)) continue;
    const bolt = v.key.startsWith("charged."), o = bolt ? w.charged : w, k = bolt ? v.key.slice(8) : v.key, n = tuneGet(w, v);
    if (v.on) o[k] = !!n; else if (n === "") delete o[k]; else o[k] = n;
  }
  for (const at of seeks) {
    const o = at ? w.charged : w;
    if (!["seek", "seek.range", "seek.turn"].some(k => tuneChanged(w, TUNE_GUN_VAL[at + k]))) continue;
    if (get(at + "seek")) o.seek = { range: get(at + "seek.range"), turn: get(at + "seek.turn") };
    else if (at) o.seek = { range: 0, turn: 0 };   // OFF on the bolt alone: without this it would take the gun's
    else delete o.seek;
  }
}
function tuneSave() { try { localStorage.setItem(TUNE_KEY, JSON.stringify(tuned)); } catch (e) {} }
function tuneSet(it, v, n) {
  const all = tuneSec(it), id = tuneId(it), o = all[id] || (all[id] = {});
  if (!v.pick) n = tuneRound(clamp(n, v.min, v.max));
  if (n === v.base(it)) delete o[v.key]; else o[v.key] = n;
  if (!Object.keys(o).length) delete all[id];
  tuneApply(it); tuneSave();
}
function tuneReset(its) {
  for (const it of its) { delete tuneSec(it)[tuneId(it)]; tuneApply(it); }
  tuneSave();
}
// read the saved changes; anything config.js no longer has, or now has as its own value, is dropped
function tuneLoad() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(TUNE_KEY) || "null"); } catch (e) {}
  for (const it of [...SHIPS, ...TUNE_GUNS]) {
    const all = tuneSec(it), id = tuneId(it), from = ((d || {})[tuneIsGun(it) ? "weapons" : "ships"] || {})[id];
    if (!from) continue;
    const o = all[id] = {}, vals = tuneVals(it);
    for (const v of vals) if (tuneOk(v, from[v.key])) o[v.key] = v.pick ? from[v.key] : clamp(from[v.key], v.min, v.max);
    for (const v of vals) if (!tuneChanged(it, v)) delete o[v.key];
    if (Object.keys(o).length) tuneApply(it); else delete all[id];
  }
}
tuneLoad();

// the changes of a ship or weapon as { key: [config.js value, tuned value] }: values behind a switch that is OFF are left
// out, and switching one ON lists all of its values
function tuneDiff(it) {
  const out = {};
  for (const v of tuneVals(it)) {
    if (!tuneUsable(it, v)) continue;
    const sw = v.needs && v.needs[0] !== "!" ? tuneVal(it, v.needs) : null, fresh = sw && !sw.base(it);
    if (fresh || tuneChanged(it, v)) out[v.key] = [fresh ? null : v.base(it), tuneGet(it, v)];
  }
  return out;
}
function tuneText() {
  const show = (v, n) => n == null || n === "" ? "none" : v.on && !v.key.startsWith("boons.") ? (n ? "on" : "off") : String(n);
  const out = ["NOVA tuning, balance " + CFG.balance];
  for (const it of [...SHIPS, ...TUNE_GUNS]) {
    const d = Object.entries(tuneDiff(it));
    if (d.length) out.push("", tuneIsGun(it) ? "WEAPON " + tuneId(it) + " (" + it.name + ")" : it.name,
      ...d.map(([k, [a, b]]) => "  " + k + ": " + show(tuneVal(it, k), a) + " -> " + show(tuneVal(it, k), b)));
  }
  return out.join("\n");
}

// ----- run stats: mark a run once it is flown on a tuned ship or gun -----
const tuneGameUpdate = update;
update = function (dt) {
  tuneGameUpdate(dt);
  if (state !== "play" || !runSt) return;
  const h = hullNow(), w = tuneGunOf(h), id = tuneId(w);
  if (!tuned.ships[h.id] && !tuned.weapons[id]) return;
  statFlag("tune");
  runSt.m.tune = Object.assign(tuneDiff(h), Object.fromEntries(Object.entries(tuneDiff(w)).map(([k, d]) => ["weapons." + id + "." + k, d])));
};

// ----- the tab: a ship's pages, its weapon's pages (tuneInGun), or a list to choose from (tuneList) -----
let tuneShipId = "", tunePage = 0, tuneGunPage = 0, tuneInGun = false, tuneList = null, tuneSure = "", tuneSureT = 0, tuneHold = null;
const tuneShip = () => SHIPS.find(h => h.id === tuneShipId) || hullNow();
const tuneGunOf = h => { const w = shipGun(h); return tuneIsGun(w) ? w : Object.getPrototypeOf(w); };        // a fitted gun (game/parts.js): its own entry
const tuneIt = () => tuneInGun ? tuneGunOf(tuneShip()) : tuneShip();
const tuneRows = it => tuneInGun ? tuneGunRows(it, TUNE_GUN_PAGES[tuneGunPage]) : TUNE_PAGES[tunePage].vals;
const TUNE_ROW_Y = i => 76 + i * 17, TUNE_ORANGE = "#ffb43a";
const TUNE_HOLD = { wait: 400, every: 80, fast: 15, jump: 5 };   // holding - or +: ms before it repeats, ms between steps, steps before it speeds up, steps at once then
const TUNE_LIST_ROWS = 10, TUNE_LIST_PER = TUNE_LIST_ROWS * 2;   // a list page: two columns
const tuneName = (v, n) => n === "" ? "NONE" : v.pick === "weapon" ? (WEAPONS[n] || {}).name || n : n.replace(/([A-Z]|\d+)/g, " $1").toUpperCase();
function tuneListOpen(it, v) {
  const names = v.pick === "weapon" ? Object.keys(WEAPONS) : (v.none ? [""] : []).concat(Object.keys(SOUNDS));
  tuneList = { it, v, names, page: Math.max(0, Math.floor(names.indexOf(tuneGet(it, v)) / TUNE_LIST_PER)) };
}
function tuneListButtons(B) {
  const { it, v, names, page } = tuneList, pages = Math.ceil(names.length / TUNE_LIST_PER), cur = tuneGet(it, v);
  B.push({ x: 14, y: 44, w: 44, h: 14, label: "< DONE", act: () => { tuneList = null; } });
  names.slice(page * TUNE_LIST_PER, (page + 1) * TUNE_LIST_PER).forEach((n, i) => B.push({ x: i < TUNE_LIST_ROWS ? 14 : 123, y: 62 + (i % TUNE_LIST_ROWS) * 15, w: 105, h: 14,
    label: tuneName(v, n), on: n === cur, quiet: v.pick === "sound", act: () => { tuneSet(it, v, n); if (v.pick === "sound") playSound(n); } }));
  if (pages < 2) return;
  B.push({ x: 14, y: 216, w: 62, h: 16, label: "<", off: page <= 0, act: () => { tuneList.page--; } });
  B.push({ x: 166, y: 216, w: 62, h: 16, label: ">", off: page >= pages - 1, act: () => { tuneList.page++; } });
}
function tuneButtons(B) {
  if (tuneList) { tuneListButtons(B); return; }
  const h = tuneShip(), it = tuneIt(), n = SHIPS.indexOf(h), pages = tuneInGun ? TUNE_GUN_PAGES : TUNE_PAGES, at = tuneInGun ? tuneGunPage : tunePage;
  const pw = Math.floor((214 - pages.length + 1) / pages.length);
  const ship = d => () => { tuneShipId = SHIPS[(n + d + SHIPS.length) % SHIPS.length].id; tuneSure = ""; };
  if (tuneInGun) B.push({ x: 14, y: 44, w: 34, h: 14, label: "< SHIP", act: () => { tuneInGun = false; tuneSure = ""; } });
  else B.push({ x: 14, y: 44, w: 34, h: 14, label: "<", act: ship(-1) }, { x: 194, y: 44, w: 34, h: 14, label: ">", act: ship(1) });
  pages.forEach((p, i) => B.push({ x: 14 + i * (pw + 1), y: 60, w: pw, h: 13, label: p.name, act: () => { if (tuneInGun) tuneGunPage = i; else tunePage = i; }, on: i === at }));
  tuneRows(it).forEach((v, i) => {
    const y = TUNE_ROW_Y(i), cur = tuneGet(it, v), off = !tuneUsable(it, v);
    if (v.pick) {
      if (v.pick === "weapon") B.push({ x: 122, y, w: 36, h: 15, label: "TUNE", act: () => { tuneInGun = true; tuneSure = ""; } });
      else B.push({ x: 122, y, w: 36, h: 15, label: "PLAY", quiet: true, off: !cur, act: () => playSound(cur) });
      B.push({ x: 162, y, w: 36, h: 15, label: "CHOOSE", act: () => tuneListOpen(it, v) });
    } else if (v.on) B.push({ x: 122, y, w: 76, h: 15, label: cur ? "ON" : "OFF", act: () => tuneSet(it, v, cur ? 0 : 1), on: !!cur });
    else for (const d of [-1, 1]) B.push({ x: d < 0 ? 122 : 174, y, w: 24, h: 15, label: d < 0 ? "-" : "+", off: off || (d < 0 ? cur <= v.min : cur >= v.max),
      act: () => tuneSet(it, v, tuneGet(it, v) + d * v.step), hold: k => tuneSet(it, v, tuneGet(it, v) + d * v.step * k) });
    if (tuneChanged(it, v) && !off) B.push({ x: 202, y, w: 26, h: 15, label: "RESET", act: () => tuneSet(it, v, v.base(it)) });
  });
  // the two big resets ask for a second tap
  const sure = (id, label, act) => ({ label: tuneSure === id ? "SURE?" : label, on: tuneSure === id, act: () => {
    if (tuneSure === id) { tuneSure = ""; act(); } else { tuneSure = id; tuneSureT = performance.now(); }
  } });
  const all = [...SHIPS, ...TUNE_GUNS], any = all.some(tuneIsTuned);
  B.push(Object.assign({ x: 14, y: 216, w: 62, h: 16, off: !tuneIsTuned(it) }, sure("one", tuneInGun ? "RESET GUN" : "RESET SHIP", () => tuneReset([it]))));
  B.push(Object.assign({ x: 80, y: 216, w: 62, h: 16, off: !any }, sure("all", "RESET ALL", () => tuneReset(all))));
  B.push({ x: 146, y: 216, w: 82, h: 16, label: "COPY CHANGES", off: !any, act: () => profIO("backup", { title: "TUNING", text: tuneText(),
    note: "Every value that differs from config.js. Tap COPY and paste it to Claude to make it permanent." }) });
}
function tuneDrawList() {
  const { it, v, names, page } = tuneList, pages = Math.ceil(names.length / TUNE_LIST_PER);
  mText(it.name + ": " + v.label, 142, 45, "#ffffff", 1, "center");
  mText(v.pick === "sound" ? "TAP TO HEAR AND USE IT" + (muted ? " (SOUND IS OFF)" : "") : "TAP TO FLY WITH IT", 142, 53, "#888888", 1, "center");
  if (pages > 1) mText((page + 1) + "/" + pages, W / 2, 222, "#888888", 1, "center");
}
function tuneDraw(col) {
  if (tuneList) { tuneDrawList(); return; }
  const h = tuneShip(), it = tuneIt(), st = computeStats(shipBuild(h));   // with the upgrades and mastery you have now
  if (tuneSure && performance.now() - tuneSureT > 3000) tuneSure = "";
  const lit = tuneIsTuned(it), on = tuneInGun ? SHIPS.filter(x => tuneGunOf(x) === it).map(x => x.name) : [];
  mText(it.name + (lit ? " (TUNED)" : ""), W / 2, 45, lit ? TUNE_ORANGE : "#ffffff", 1, "center");
  mText(on.length > 1 ? (on.length > 2 ? "SHARED BY " + on.length + " SHIPS" : "ON " + on.join(", ")) : tuneInGun ? "NUMBERS ARE ON " + h.name
    : h !== hullNow() ? "NOT THE SHIP YOU FLY" : devInRun() ? "YOU ARE FLYING IT" : "YOUR HANGAR PICK", W / 2, 53, "#888888", 1, "center");
  const rows = tuneRows(it);
  if (!rows.length) mText("THIS GUN HAS NO SIGNATURE BOLT", W / 2, 100, "#888888", 1, "center");
  rows.forEach((v, i) => {
    const y = TUNE_ROW_Y(i) + 2, off = !tuneUsable(it, v), diff = !off && tuneChanged(it, v), was = v.base(it);
    mText(v.label + (diff ? v.pick ? "  CHANGED" : "  WAS " + (v.on ? (was ? "ON" : "OFF") : was) : ""), 14, y, off ? "#555555" : diff ? TUNE_ORANGE : "#ffffff", 1);
    mText(v.pick ? tuneName(v, tuneGet(it, v)) : v.note(it, h, st), 14, y + 7, off ? "#444444" : "#888888", 1);
    if (!v.on && !v.pick) mText(off ? "-" : String(tuneGet(it, v)), 160, y + 3, off ? "#555555" : diff ? TUNE_ORANGE : "#ffffff", 1, "center");
  });
  tuneRepeat();
}
// - or + held down: devMenuTap starts it with the button it hit, tuneDraw runs it, lifting the finger ends it
function tuneHoldStart(b) { tuneHold = b.hold ? { x: b.x, y: b.y, n: 0, next: performance.now() + TUNE_HOLD.wait } : null; }
function tuneRepeat() {
  const H = tuneHold, now = performance.now();
  if (!H || now < H.next) return;
  const b = devButtons().find(b => b.hold && b.x === H.x && b.y === H.y);
  if (!b || b.off) { tuneHold = null; return; }
  H.next = now + TUNE_HOLD.every;
  b.hold(++H.n > TUNE_HOLD.fast ? TUNE_HOLD.jump : 1);
}
for (const e of ["pointerup", "pointercancel", "blur"]) window.addEventListener(e, () => { tuneHold = null; }, true);
