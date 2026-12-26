"use strict";
/* NOVA dev: ship tuning
   The developer menu's TUNE tab: change any ship's boons, mass, growth, glide and sail with - and + buttons.
   The game works a ship's stats out from CFG.ships every frame, so most changes are felt as soon as you resume.
   Only what differs from data/config.js is kept, on this device (localStorage "nova.tune"), and put back at the
   next launch. COPY CHANGES lists it, to be written into config.js. The tuning is off while the developer menu is off.
   A run flown on a tuned ship is marked "tune" in the run stats, with the changes in m.tune.
   Loaded by NOVA-dev.js, or by NOVA.html (SETTINGS). */

statVer();                                         // the run stats' version fingerprint is config.js as shipped, not the tuned values
const TUNE_KEY = "nova.tune";
const TUNE_SHIP_KEYS = ["boons", "mass", "growth", "glideDrag", "sail"];
const tuneCopy = o => JSON.parse(JSON.stringify(o));
// every ship as config.js has it
const TUNE_BASE = Object.fromEntries(SHIPS.map(h => [h.id, tuneCopy(Object.fromEntries(TUNE_SHIP_KEYS.filter(k => h[k] != null).map(k => [k, h[k]])))]));
const TUNE_SAIL = { push: 0.5, turn: 1, blend: 30 }, TUNE_GLIDE = 0.1;   // what a ship starts from when its sail or long glide is switched on

// ----- the values: { key, label, step, min, max, on (an ON/OFF switch), base(ship), needs (the switch that must be ON), note(ship, stats) } -----
const tuneStatName = id => (STAT_DEFS[id].label || id.replace(/([A-Z])/g, " $1")).toUpperCase();
function tuneBoon(b) {
  const mods = Object.entries(b.mods), id = mods[0][0], d = STAT_DEFS[id];
  // a stat that starts at its own minimum can't go lower, so a penalty there does nothing
  const floor = mods.every(([s, m]) => m.add > 0 && STAT_DEFS[s].base <= STAT_DEFS[s].min);
  const when = { shield: " (NEXT SECTOR)", reserve: " (NEXT RUN)" }[b.id];
  return { key: "boons." + b.id, label: b.id, step: 1, min: floor ? 0 : -b.max, max: b.max, on: floor && b.max === 1,
    base: h => (TUNE_BASE[h.id].boons || {})[b.id] || 0,
    note: (h, st) => tuneStatName(id) + " " + devNum(st[id]) + (when || (st[id] === d.min && !floor || st[id] === d.max ? " (LIMIT)" : "")) };
}
const tuneShipMass = h => h.mass || CFG.physics.mass[h.hull] || 1;
const TUNE_BODY = [
  { key: "mass", label: "mass", step: 0.05, min: 0.3, max: 3, base: h => TUNE_BASE[h.id].mass || CFG.physics.mass[h.hull] || 1,
    note: (h, st) => "LAUNCH " + Math.round(st.thrust * (h.sail ? h.sail.push : 1) / tuneShipMass(h)) + " PX/S/S" },
  { key: "growth", label: "growth", step: 0.05, min: 0.05, max: 3, base: h => TUNE_BASE[h.id].growth || 1, note: () => "X ARMORY, MASTERY GAINS" },
  { key: "glide", label: "long glide", on: true, min: 0, max: 1, base: h => +(TUNE_BASE[h.id].glideDrag != null), note: () => "OWN DRAG TO TOP SPEED" },
  { key: "glideDrag", label: "glide drag", step: 0.01, min: 0, max: 1, needs: "glide",
    base: h => TUNE_BASE[h.id].glideDrag != null ? TUNE_BASE[h.id].glideDrag : TUNE_GLIDE, note: (h, st) => "ITS NORMAL DRAG: " + devNum(st.drag) },
  { key: "sail", label: "sail", on: true, min: 0, max: 1, base: h => +!!TUNE_BASE[h.id].sail, note: () => "THRUST BY HEADING" },
  ...[["push", 0.02, 0.02, 2, () => "THRUST WITH THE DRIFT"], ["turn", 0.05, 0.05, 2, () => "THRUST ACROSS, AGAINST"], ["blend", 5, 5, 200, () => "PX/S FOR FULL TURN"]]
    .map(([k, step, min, max, note]) => ({ key: "sail." + k, label: "sail " + k, step, min, max, needs: "sail", base: h => (TUNE_BASE[h.id].sail || TUNE_SAIL)[k], note })),
];
const TUNE_ROWS = 8;                               // rows that fit on a page
const TUNE_PAGES = [["FLIGHT", ["engine", "velocity", "gyro", "glide", "brake", "fuel", "refill"]], ["BODY", null],
  ["GUN", ["rapid", "range", "barrel", "pierce", "chain"]], ["DEFENSE", ["shield", "compact", "reserve", "orbrate", "orbrange", "recharge"]],
  ["OTHER", ["novac", "charging", "gemluck", "salvage", "bounty"]]]
  .map(([name, ids]) => ({ name, vals: ids ? ids.filter(id => BOON[id]).map(id => tuneBoon(BOON[id])) : TUNE_BODY }));
// boons added to config.js later show up by themselves: on OTHER, then on pages of their own
for (const b of BOONS) {
  if (TUNE_PAGES.some(p => p.vals.some(v => v.key === "boons." + b.id))) continue;
  let p = TUNE_PAGES[TUNE_PAGES.length - 1];
  if (p.vals.length >= TUNE_ROWS) TUNE_PAGES.push(p = { name: "MORE", vals: [] });
  p.vals.push(tuneBoon(b));
}
const TUNE_VALS = TUNE_PAGES.flatMap(p => p.vals), TUNE_VAL = Object.fromEntries(TUNE_VALS.map(v => [v.key, v]));

// ----- the changes: { ships: { shipId: { key: value } } }; only values that differ from config.js -----
let tuned = { ships: {} };
const tuneRound = v => Math.round(v * 1000) / 1000;
const tuneGet = (h, v) => { const o = tuned.ships[h.id]; return o && o[v.key] != null ? o[v.key] : v.base(h); };
const tuneChanged = (h, v) => tuneGet(h, v) !== v.base(h);
const tuneUsable = (h, v) => !v.needs || !!tuneGet(h, TUNE_VAL[v.needs]);
const tuneIsShip = h => TUNE_VALS.some(v => tuneChanged(h, v));
// put a ship's values in CFG.ships: config.js, then its changes
function tuneApply(h) {
  for (const k of TUNE_SHIP_KEYS) delete h[k];
  Object.assign(h, tuneCopy(TUNE_BASE[h.id]));
  h.boons = h.boons || {};
  const get = key => tuneGet(h, TUNE_VAL[key]);
  for (const v of TUNE_VALS) if (v.key.startsWith("boons.") && tuneChanged(h, v)) h.boons[v.key.slice(6)] = tuneGet(h, v);
  for (const k of ["mass", "growth"]) if (tuneChanged(h, TUNE_VAL[k])) h[k] = get(k);
  if (get("glide")) h.glideDrag = get("glideDrag"); else delete h.glideDrag;
  if (get("sail")) h.sail = { push: get("sail.push"), turn: get("sail.turn"), blend: get("sail.blend") }; else delete h.sail;
  statsDirty();
}
function tuneSave() { try { localStorage.setItem(TUNE_KEY, JSON.stringify(tuned)); } catch (e) {} }
function tuneSet(h, v, n) {
  const o = tuned.ships[h.id] || (tuned.ships[h.id] = {});
  n = tuneRound(clamp(n, v.min, v.max));
  if (n === v.base(h)) delete o[v.key]; else o[v.key] = n;
  if (!Object.keys(o).length) delete tuned.ships[h.id];
  tuneApply(h); tuneSave();
}
function tuneReset(ships) {
  for (const h of ships) { delete tuned.ships[h.id]; tuneApply(h); }
  tuneSave();
}
// read the saved changes; anything config.js no longer has, or now has as its own value, is dropped
function tuneLoad() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(TUNE_KEY) || "null"); } catch (e) {}
  for (const h of SHIPS) {
    const o = d && d.ships && d.ships[h.id], keep = {};
    for (const k in o || {}) {
      const v = TUNE_VAL[k];
      if (v && Number.isFinite(o[k]) && clamp(o[k], v.min, v.max) !== v.base(h)) keep[k] = clamp(o[k], v.min, v.max);
    }
    if (Object.keys(keep).length) { tuned.ships[h.id] = keep; tuneApply(h); }
  }
}
tuneLoad();

// a ship's changes as { key: [config.js value, tuned value] }: values behind a switch that is OFF are left out,
// and switching one ON lists all of its values
function tuneDiff(h) {
  const out = {};
  for (const v of TUNE_VALS) {
    if (!tuneUsable(h, v)) continue;
    const fresh = v.needs && !TUNE_VAL[v.needs].base(h);
    if (fresh || tuneChanged(h, v)) out[v.key] = [fresh ? null : v.base(h), tuneGet(h, v)];
  }
  return out;
}
function tuneText() {
  const show = (v, n) => n == null ? "none" : v.on && !v.key.startsWith("boons.") ? (n ? "on" : "off") : String(n);
  const out = ["NOVA ship tuning, balance " + CFG.balance];
  for (const h of SHIPS) {
    const d = Object.entries(tuneDiff(h));
    if (d.length) out.push("", h.name, ...d.map(([k, [a, b]]) => "  " + k + ": " + show(TUNE_VAL[k], a) + " -> " + show(TUNE_VAL[k], b)));
  }
  return out.join("\n");
}

// ----- run stats: mark a run once it is flown on a tuned ship -----
const tuneGameUpdate = update;
update = function (dt) {
  tuneGameUpdate(dt);
  const h = state === "play" && runSt && tuned.ships[hullNow().id] ? hullNow() : null;
  if (!h) return;
  statFlag("tune");
  runSt.m.tune = tuneDiff(h);
};

// ----- the tab -----
let tuneShipId = "", tunePage = 0, tuneSure = "", tuneSureT = 0, tuneHold = null;
const tuneShip = () => SHIPS.find(h => h.id === tuneShipId) || hullNow();
const TUNE_ROW_Y = i => 76 + i * 17, TUNE_ORANGE = "#ffb43a";
const TUNE_HOLD = { wait: 400, every: 80, fast: 15, jump: 5 };   // holding - or +: ms before it repeats, ms between steps, steps before it speeds up, steps at once then
function tuneButtons(B) {
  const h = tuneShip(), n = SHIPS.indexOf(h), pw = Math.floor(212 / TUNE_PAGES.length);
  const ship = d => () => { tuneShipId = SHIPS[(n + d + SHIPS.length) % SHIPS.length].id; tuneSure = ""; };
  B.push({ x: 14, y: 44, w: 34, h: 14, label: "<", act: ship(-1) }, { x: 194, y: 44, w: 34, h: 14, label: ">", act: ship(1) });
  TUNE_PAGES.forEach((p, i) => B.push({ x: 14 + i * (pw + 1), y: 60, w: pw, h: 13, label: p.name, act: () => { tunePage = i; }, on: i === tunePage }));
  TUNE_PAGES[tunePage].vals.forEach((v, i) => {
    const y = TUNE_ROW_Y(i), cur = tuneGet(h, v), off = !tuneUsable(h, v);
    if (v.on) B.push({ x: 122, y, w: 76, h: 15, label: cur ? "ON" : "OFF", act: () => tuneSet(h, v, cur ? 0 : 1), on: !!cur });
    else for (const d of [-1, 1]) B.push({ x: d < 0 ? 122 : 174, y, w: 24, h: 15, label: d < 0 ? "-" : "+", off: off || (d < 0 ? cur <= v.min : cur >= v.max),
      act: () => tuneSet(h, v, tuneGet(h, v) + d * v.step), hold: k => tuneSet(h, v, tuneGet(h, v) + d * v.step * k) });
    if (tuneChanged(h, v) && !off) B.push({ x: 202, y, w: 26, h: 15, label: "RESET", act: () => tuneSet(h, v, v.base(h)) });
  });
  // the two big resets ask for a second tap
  const sure = (id, label, act) => ({ label: tuneSure === id ? "SURE?" : label, on: tuneSure === id, act: () => {
    if (tuneSure === id) { tuneSure = ""; act(); } else { tuneSure = id; tuneSureT = performance.now(); }
  } });
  const any = SHIPS.some(tuneIsShip);
  B.push(Object.assign({ x: 14, y: 216, w: 62, h: 16, off: !tuneIsShip(h) }, sure("ship", "RESET SHIP", () => tuneReset([h]))));
  B.push(Object.assign({ x: 80, y: 216, w: 62, h: 16, off: !any }, sure("all", "RESET ALL", () => tuneReset(SHIPS))));
  B.push({ x: 146, y: 216, w: 82, h: 16, label: "COPY CHANGES", off: !any, act: () => profIO("backup", { title: "SHIP TUNING", text: tuneText(),
    note: "Every value that differs from config.js. Tap COPY and paste it to Claude to make it permanent." }) });
}
function tuneDraw(col) {
  const h = tuneShip(), st = computeStats({ ship: h, upgrades: prShop.r, mastery: masteryLv(h.id) });   // with the Armory and mastery you have now
  if (tuneSure && performance.now() - tuneSureT > 3000) tuneSure = "";
  mText(h.name + (tuneIsShip(h) ? " (TUNED)" : ""), W / 2, 45, tuneIsShip(h) ? TUNE_ORANGE : "#ffffff", 1, "center");
  mText(h !== hullNow() ? "NOT THE SHIP YOU FLY" : devInRun() ? "YOU ARE FLYING IT" : "YOUR HANGAR PICK", W / 2, 53, "#888888", 1, "center");
  TUNE_PAGES[tunePage].vals.forEach((v, i) => {
    const y = TUNE_ROW_Y(i) + 2, off = !tuneUsable(h, v), diff = !off && tuneChanged(h, v), was = v.base(h);
    mText(v.label + (diff ? "  WAS " + (v.on ? (was ? "ON" : "OFF") : was) : ""), 14, y, off ? "#555555" : diff ? TUNE_ORANGE : "#ffffff", 1);
    mText(v.note(h, st), 14, y + 7, off ? "#444444" : "#888888", 1);
    if (!v.on) mText(off ? "-" : String(tuneGet(h, v)), 160, y + 3, off ? "#555555" : diff ? TUNE_ORANGE : "#ffffff", 1, "center");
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
