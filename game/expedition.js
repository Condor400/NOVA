"use strict";
/* NOVA: the expedition
   A run is an expedition of CFG.expedition.sectors sectors that ends on the
   Harrow. Beating it is a win, kept on the pilot's record whatever comes next.
   The depot after it banks your crates as you arrive. There you GO HOME (everything you carry is banked and the
   run ends on the victory screen) or take on the second half of the game: a
   MISSION of CFG.expedition.dive sectors, for parts of the prototype or the
   flagship (SALVAGE.missions in data/config/salvage.js). Its last boss completes the
   game: the run ends there, with everything banked. */

const EXPED = CFG.expedition;
// a sector that ends an expedition's worth of sectors: its boss counts as a win
const isFinale = w => w > 0 && w % EXPED.sectors === 0;
// the depot after this sector offers GO HOME or a mission
const isExit = w => w === EXPED.sectors;
// the last sector of the game, and whether the run ends once sector w is won (a run started past it ends at its next boss)
const LAST_SECTOR = EXPED.sectors + EXPED.dive;
const isRunEnd = w => w >= LAST_SECTOR && isBossWave(w);
// is sector w past the expedition?
const isDeep = w => w > EXPED.sectors;
const isDiveStart = w => w === EXPED.sectors + 1;
// the last stretch: no more depots before the end
const isLastDepot = w => isDeep(w) && !Array.from({ length: LAST_SECTOR - w }, (_, i) => w + 1 + i).some(depotDue);
// how deep sector w is, for the rules: 0 = the expedition, 1 = as many sectors again, ...
const depthOf = w => Math.floor((Math.max(1, w) - 1) / EXPED.sectors);
// the extra rules for sector w (CFG.expedition.depths), with the dive mission's on top
const depthRow = w => EXPED.depths[Math.min(depthOf(w), EXPED.depths.length - 1)];
function diveRules(w) {
  const D = depthRow(w), M = missionAt(w);
  return M && M.atOnce ? { ...D, atOnce: D.atOnce + M.atOnce } : D;
}
// what the second half adds, for the exit page
function diveWarning(w) {
  const D = diveRules(w);
  return [D.atOnce > 0 ? "+" + D.atOnce + (D.atOnce > 1 ? " ALIENS" : " ALIEN") : "", D.pair ? "PAIRED MINI BOSSES" : D.escort ? "MINI BOSS ESCORTS" : ""].filter(Boolean).join(", ");
}

// ---------- missions: diveMission (game/paths.js) is the one you are on ----------
const missionFor = (ship, part) => missionsOf(ship).list.find(m => m.parts.includes(part));
// the mission's row while sector w is one of its sectors, else null
const missionAt = w => diveMission && w > diveMission.at && w <= diveMission.at + EXPED.dive ? diveMission.M : null;
// the next mission for a frame: the first one with a part still missing (null: it has them all)
const missionNext = ship => shipOwned(ship) ? null : missionsOf(ship).list.find(m => m.parts.some(p => !hasPart(ship, p))) || null;
// sectors 16 to 30 without a mission fly the blocks of one of the missions that have them, picked at random
const freeBlocks = () => pickN(Object.values(SALVAGE.missions).flatMap(m => m.list).filter(M => M.blocks)).blocks;
const missionSave = () => diveMission ? [diveMission.ship, diveMission.M.parts[0], diveMission.at] : null;
// b: the blocks of a run without a mission
function missionLoad(s, b) {
  diveMission = null; blocks = Array.isArray(b) && b.length && b.every(id => STAR.blocks[id]) ? b : freeBlocks();
  if (!Array.isArray(s) || !missionsOf(s[0])) return;
  const M = missionFor(s[0], s[1]), at = s[2] | 0;
  if (M && isExit(at) && wave >= at && wave <= at + EXPED.dive) { diveMission = { ship: s[0], at, M }; blocks = M.blocks || null; }
}
const partNames = (ship, M) => M.parts.map(p => salvPart(ship, p).name).join(" + ");
// leave the depot for sectors 16 to 30, on a mission or (no ship) without one
function dive(ship) {
  const M = ship ? missionNext(ship) : null;
  diveMission = M ? { ship, at: wave, M } : null; blocks = M ? M.blocks || null : freeBlocks();
  if (runSt) runSt.mi.push(M ? [ship, M.parts.join("+"), wave, 0] : ["", "", wave, 0]);      // [""]: on without a mission
  exitOpen = false; depotLeave();
}
// the last boss of a mission went down: its parts go straight onto the blueprint
function missionBoss() {
  if (!missionAt(wave) || wave !== diveMission.at + EXPED.dive) return;
  const { ship, M } = diveMission, won = shipOwned(ship) ? [] : M.parts.filter(p => !hasPart(ship, p));
  diveMission = null; missionWon = M.name;
  const row = runSt && runSt.mi[runSt.mi.length - 1];
  if (row) row[3] = 1;
  for (const part of won) {
    (salv.parts[ship] = salv.parts[ship] || []).push(part);
    crateLog.push(["mission", ship, part, 1]); econEvent("crate", { ship, part, src: "mission" });
    missionParts.push(salvPart(ship, part).name);
  }
  salvSave();
  const allies = new Set(SHIPS.flatMap(h => h.allies || []).filter(q => q.part && q.part[0] === ship && won.includes(q.part[1])).map(q => q.id));     // the allies these parts unlock
  const n = partsOf(ship).length, all = blueprint(ship).length;
  winText2 = "MISSION COMPLETE: " + M.name;
  if (won.length) pilotToast({ kind: "win", text: won.map(p => salvPart(ship, p).name).join(" + "), sub: n >= all ? "ALL PARTS IN: ASSEMBLE IT IN THE HANGAR" : SHIPS.find(h => h.id === ship).name + " " + n + "/" + all + " PARTS", col: "#ffd23a" });
  for (const id of allies) pilotToast({ kind: "unlock", text: wingById(id).name + " UNLOCKED", sub: "FOR " + SHIPS.filter(h => (h.allies || []).some(q => q.id === id)).map(h => h.name).join(" AND "), col: "#5dff8a" });
}

const clockText = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

let homeRun = null;          // the victory screen's numbers, after GO HOME; null on any other game over
let exitOpen = false;        // the depot's GO HOME or MISSION page is up
let missionWon = "", missionParts = [];   // the mission this run completed, and the parts it paid
let winText = "", winText2 = "";          // the win a finale boss just gave, shown until the next wave
function expeditionStart() { winText = winText2 = ""; homeRun = null; exitOpen = false; diveMission = null; blocks = freeBlocks(); missionWon = ""; missionParts = []; legends = {}; legendAt = 0; }

// ---------- the pilot's record, by ship: { n: wins, best: fastest first win in s (0 = none), deep: deepest sector } ----------
const winsOf = id => pilot.wins[id] || { n: 0, best: 0, deep: 0 };
function winRow(id) { return pilot.wins[id] || (pilot.wins[id] = { n: 0, best: 0, deep: 0 }); }
function expeditionReached(w) { const r = winRow(prRun.s2); if (w > r.deep) r.deep = w; }

// a boss went down: was it the end of the expedition or of the game?
function expeditionBoss() {
  if (!isFinale(wave)) return;
  finaleBoss(); missionBoss(); depotPartsKeep(); menuWriteSave();
}
// each finale counts once a run, also after a RESUME
function finaleBoss() {
  if (!isFinale(wave) || !runSt || runSt.wn.includes(wave)) return;
  runSt.wn.push(wave); statMile("win", prRun.s2, wave);
  const r = winRow(prRun.s2), secs = Math.round(runSt.d);
  r.n++;
  // the clock only counts for a full expedition from sector 1
  const best = runSt.r0 === 1 && wave === EXPED.sectors && (!r.best || secs < r.best);
  const part = best && !r.best && FIT_ALL.find(p => p.legend === prRun.s2);     // its first one opens the ship's legendary part
  if (best) { r.best = secs; runSt.wb = 1; }
  winText = isRunEnd(wave) ? "NOVA COMPLETE" : "EXPEDITION WON";
  pilotToast({ kind: "win", text: hullNow().name + " WIN " + r.n, sub: best ? "BEST TIME " + clockText(secs) : "", col: "#ffd23a" });
  if (part) pilotToast({ kind: "unlock", text: "LEGENDARY " + fitName(part), sub: "IN THE SHIPYARD", col: LEGEND_COL });
  pilotSave();
}

// the run is over and won: bank it all, then the victory screen. At the end of the game what you picked up past
// the expedition counts CFG.expedition.haul times
function goHome() {
  sweepLoot(false);
  const full = isRunEnd(wave), extra = full ? haulExtra() : 0, parts = pursePart.length + (depot && depot.banked | 0), before = prBankN;   // depot.banked: crates banked as you arrived
  bank(gemPurse, extra);
  homeRun = { gems: prBankN - before, extra, full, mission: missionWon, won: missionParts, parts, secs: runSt ? runSt.d : 0, lost: runSt ? Object.values(runSt.dc).reduce((s, v) => s + v, 0) : 0,
    best: !!(runSt && runSt.wb) && wave === EXPED.sectors, wins: winsOf(prRun.s2).n, ship: hullNow().name };
  exitOpen = depotOpen = false; depot = null; ship = null; paths = null; clearing = false;
  shots = []; eshots = []; orbiters = []; gems = []; endEvent();
  gameOver("home");
}

// ---------- the exit page ----------
const EX_HOME = { x: 10, y: 37, w: 220, h: 40 }, EX_MIS = k => ({ x: 10, y: 100 + k * 48, w: 220, h: 45 });
const EX_DIVE = { x: 10, y: 197, w: 220, h: 22 }, EX_BACK = { x: 70, y: 226, w: 100, h: 18 };
const missionShips = () => Object.keys(SALVAGE.missions);
// why a frame has no mission here ("" if it has one)
function missionBlock(ship) {
  if (shipOwned(ship)) return "SHIP BUILT. NO MISSIONS LEFT";
  if (!missionNext(ship)) return "ALL PARTS IN: ASSEMBLE IT IN THE HANGAR";
  return "";
}
function exitTap(q) {
  if (prIn(q, EX_HOME)) { goHome(); return; }
  if (prIn(q, EX_BACK)) { exitOpen = false; beep(660); return; }
  if (prIn(q, EX_DIVE)) { dive(""); return; }
  missionShips().forEach((id, k) => {
    if (!exitOpen || !prIn(q, EX_MIS(k))) return;
    if (missionBlock(id)) beep(160, 0.1); else dive(id);
  });
}
function drawExit() {
  const carry = gemPurse > 0 || pursePart.length > 0;
  const parts = n => n ? " + " + n + (n > 1 ? " PARTS" : " PART") : "";
  ctx.fillStyle = "rgba(3,10,14,0.97)"; ctx.fillRect(2, 8, W - 4, 246);
  text("EXPEDITION WON", W / 2, 13, "#ffd23a", 2, "center");
  text("GO HOME, OR TAKE A MISSION?", W / 2, 28, "#ffffff", 1, "center");
  prBox(EX_HOME.x, EX_HOME.y, EX_HOME.w, EX_HOME.h, "#1a2a10", "#b8ff6a");
  text("GO HOME", W / 2, EX_HOME.y + 5, "#b8ff6a", 2, "center");
  text(carry ? "BANK " + bankValue(gemPurse) + " " + CURRENCY + parts(pursePart.length) : "NOTHING LEFT TO BANK", W / 2, EX_HOME.y + 19, "#ffffff", 1, "center");
  text("END THE RUN WITH EVERYTHING SAFE", W / 2, EX_HOME.y + 29, "#a8c890", 1, "center");
  text("SECTORS " + (wave + 1) + " TO " + LAST_SECTOR + ": " + diveWarning(wave + 1), W / 2, 81, "#ff9a3a", 1, "center");
  text("WIN AND NEW " + CURRENCY + " COUNTS X" + EXPED.haul + ". NO BANK UNTIL THE END", W / 2, 90, "#d58cff", 1, "center");
  missionShips().forEach((id, k) => {
    const b = EX_MIS(k), h = SHIPS.find(s => s.id === id), why = missionBlock(id), M = missionNext(id), col = why ? "#6b7280" : HG_CLS_COL[h.cls];
    prBox(b.x, b.y, b.w, b.h, why ? "#101014" : "#1c1230", why ? "#33333d" : col);
    text(h.name + " " + partsOf(id).length + "/" + blueprint(id).length, b.x + b.w - 5, b.y + 5, col, 1, "right");
    if (why) { text(why, W / 2, b.y + 21, "#8a8a98", 1, "center"); return; }
    text("MISSION", b.x + 6, b.y + 5, "#c0a0d8");
    text(M.name, b.x + 6, b.y + 13, "#ffffff", 2);
    text(M.desc, b.x + 6, b.y + 27, "#ff9a3a");
    text("WINS " + partNames(id, M), b.x + 6, b.y + 36, "#ffd23a");
  });
  prBox(EX_DIVE.x, EX_DIVE.y, EX_DIVE.w, EX_DIVE.h, "#24143a", "#d58cff");
  text("FLY ON WITHOUT A MISSION", W / 2, EX_DIVE.y + 4, "#d58cff", 1, "center");
  text(carry ? "AT RISK IF YOU FLY ON: " + gemPurse + " " + CURRENCY + parts(pursePart.length) : "NOTHING AT RISK. YOUR WIN IS KEPT", W / 2, EX_DIVE.y + 13, "#c0a0d8", 1, "center");
  drawDepotButton(EX_BACK, "BACK TO DEPOT", true, "#ffffff", "#12121a");
}

// ---------- the victory screen (the game over screen after a win; same buttons) ----------
function drawVictory() {
  const h = homeRun, blink = Math.floor(time * 3) % 2;
  panel(20, 32, 200, 162);
  text(h.full ? "NOVA COMPLETE" : "SAFELY HOME", W / 2, 40, "#ffd23a", 3, "center");
  text(h.ship + "   " + h.wins + (h.wins > 1 ? " WINS" : " WIN"), W / 2, 60, "#62eaff", 1, "center");
  text("SCORE " + score, W / 2, 72, "#ffffff", 2, "center");
  if (isBest && blink) text("NEW HIGH SCORE!", W / 2, 86, "#ffd23a", 1, "center");
  [["SECTORS", String(wave)], ["TIME", clockText(h.secs)], ["SHIPS LOST", String(h.lost)],
    [h.extra ? "BANKED, WITH " + h.extra + " EXTRA" : "BANKED ON THE WAY HOME", h.gems + (h.parts ? " + " + h.parts + (h.parts > 1 ? " PARTS" : " PART") : " " + CURRENCY)]].forEach(([l, v], i) => {
    text(l, 36, 96 + i * 9, "#9a98b8"); text(v, 204, 96 + i * 9, "#ffffff", 1, "right");
  });
  if (h.mission) text(h.won.length ? "WON " + h.won.join(" + ") : "MISSION WON: " + h.mission, W / 2, 133, "#b8ff6a", 1, "center");
  if (h.best) text("BEST TIME!", 60, 105, "#ffd23a");
}
