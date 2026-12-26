"use strict";
/* NOVA: the expedition
   A run is an expedition of CFG.expedition.sectors sectors that ends on the
   Harrow. Beating it is a win, kept on the pilot's record whatever comes next.
   At the depot after it you GO HOME (everything you carry is banked and the
   run ends on the victory screen) or DIVE DEEPER: CFG.expedition.dive more
   sectors and a boss, then the same choice again. A dive can be a MISSION for
   one part of the prototype or the flagship (SALVAGE.missions in data/salvage.js). */

const EXPED = CFG.expedition;
// a sector that ends an expedition's worth of sectors: its boss counts as a win
const isFinale = w => w > 0 && w % EXPED.sectors === 0;
// the depot after this sector offers GO HOME or DIVE DEEPER: the end of the expedition, then of every dive
const isExit = w => w >= EXPED.sectors && (w - EXPED.sectors) % EXPED.dive === 0;
// 0 = the expedition, 1 = the first dive below it, ...
const diveOf = w => Math.max(0, Math.ceil((w - EXPED.sectors) / EXPED.dive));
const isDiveStart = w => w > EXPED.sectors && isExit(w - 1);
// how deep sector w is, for the rules: 0 = the expedition, 1 = as many sectors again, ...
const depthOf = w => Math.floor((Math.max(1, w) - 1) / EXPED.sectors);
// the extra rules for sector w (CFG.expedition.depths), with the dive mission's on top
function diveRules(w) {
  const D = EXPED.depths[Math.min(depthOf(w), EXPED.depths.length - 1)], M = missionAt(w);
  return M && M.atOnce ? { ...D, atOnce: D.atOnce + M.atOnce } : D;
}
// what the next dive adds, for the exit page
function diveWarning(w) {
  const D = diveRules(w);
  return [D.atOnce ? "+" + D.atOnce + (D.atOnce > 1 ? " ALIENS" : " ALIEN") : "", D.minHeat ? "HEAT ON EVERY GATE" : "",
    D.pair ? "PAIRED MINI BOSSES" : D.escort ? "MINI BOSS ESCORTS" : ""].filter(Boolean).join(", ");
}

// ---------- dive missions: diveMission (game/paths.js) is the one you are on ----------
const missionFor = (ship, part) => missionsOf(ship).list.find(m => m.part === part);
// the mission's row while sector w is one of its sectors, else null
const missionAt = w => diveMission && w > diveMission.at && w <= diveMission.at + EXPED.dive ? diveMission.M : null;
// the next mission for a frame: the first one whose part is still missing (null: it has them all)
const missionNext = ship => shipOwned(ship) ? null : missionsOf(ship).list.find(m => !hasPart(ship, m.part)) || null;
const missionLine = () => "MISSION " + diveMission.M.name + ": BEAT THE BOSS AT SECTOR " + (diveMission.at + EXPED.dive);
const missionSave = () => diveMission ? [diveMission.ship, diveMission.M.part, diveMission.at] : null;
function missionLoad(s) {
  diveMission = null;
  if (!Array.isArray(s) || !missionsOf(s[0])) return;
  const M = missionFor(s[0], s[1]), at = s[2] | 0;
  if (M && isExit(at) && wave >= at && wave <= at + EXPED.dive) diveMission = { ship: s[0], at, M };
}
// leave the depot for a dive, on a mission or (no ship) without one
function dive(ship) {
  const M = ship ? missionNext(ship) : null, was = bossKind(wave + EXPED.dive);
  diveMission = M ? { ship, at: wave, M } : null;
  const boss = bossKind(wave + EXPED.dive);
  if (depotIntel === was) depotIntel = boss;         // the counter item you bought fits the boss you will meet
  if (M && runSt) runSt.mi.push([ship, M.part, wave, 0]);
  if (depot.back) depot.back.gates = rollGates();    // the gates ahead, under the mission's rules
  exitOpen = false; depotLeave();
}
// the boss at the end of a mission's dive went down: the part goes straight onto the blueprint
function missionBoss() {
  if (!missionAt(wave) || wave !== diveMission.at + EXPED.dive) return;
  const { ship, M } = diveMission;
  diveMission = null;
  if (shipOwned(ship) || hasPart(ship, M.part)) return;
  (salv.parts[ship] = salv.parts[ship] || []).push(M.part); salvSave();
  crateLog.push(["mission", ship, M.part, 1]); econEvent("crate", { ship, part: M.part, src: "mission" });
  const row = runSt && runSt.mi[runSt.mi.length - 1];
  if (row) row[3] = 1;
  const n = partsOf(ship).length, all = blueprint(ship).length;
  bannerText2 = "MISSION COMPLETE: " + salvPart(ship, M.part).name; bannerTimer = 3;
  pilotToast({ kind: "win", text: salvPart(ship, M.part).name, sub: n >= all ? "ALL PARTS IN: ASSEMBLE IT IN THE HANGAR" : SHIPS.find(h => h.id === ship).name + " " + n + "/" + all + " PARTS", col: "#ffd23a" });
}

const clockText = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

let homeRun = null;          // the victory screen's numbers, after GO HOME; null on any other game over
let exitOpen = false;        // the depot's GO HOME / DIVE DEEPER page is up
function expeditionStart() { homeRun = null; exitOpen = false; diveMission = null; }

// ---------- the pilot's record, by ship: { n: wins, best: fastest first win in s (0 = none), deep: deepest sector } ----------
const winsOf = id => pilot.wins[id] || { n: 0, best: 0, deep: 0 };
function winRow(id) { return pilot.wins[id] || (pilot.wins[id] = { n: 0, best: 0, deep: 0 }); }
function expeditionReached(w) { const r = winRow(prRun.s2); if (w > r.deep) r.deep = w; }

// a boss went down: was it the end of an expedition or of a dive mission?
function expeditionBoss() {
  if (!isExit(wave)) return;
  finaleBoss(); missionBoss(); menuWriteSave();
}
// each finale counts once a run, also after a RESUME
function finaleBoss() {
  if (!isFinale(wave) || !runSt || runSt.wn.includes(wave)) return;
  runSt.wn.push(wave);
  const r = winRow(prRun.s2), secs = Math.round(runSt.d);
  r.n++;
  // the clock only counts for a full expedition from sector 1
  const best = runSt.r0 === 1 && wave === EXPED.sectors && (!r.best || secs < r.best);
  if (best) { r.best = secs; runSt.wb = 1; }
  bannerText2 = "EXPEDITION WON"; bannerTimer = 3;
  pilotToast({ kind: "win", text: hullNow().name + " WIN " + r.n, sub: best ? "BEST TIME " + clockText(secs) : "", col: "#ffd23a" });
  pilotSave();
}

// GO HOME: bank it all at the haul this stop pays, then end the run
function goHome() {
  const n = gemPurse, parts = pursePart.length, before = prBankN;
  bank(n);
  homeRun = { gems: prBankN - before, parts, secs: runSt ? runSt.d : 0, lost: runSt ? Object.values(runSt.dc).reduce((s, v) => s + v, 0) : 0,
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
  return wave < missionsOf(ship).after ? "MISSIONS START AT THE SECTOR " + missionsOf(ship).after + " DEPOT" : "";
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
  text(isFinale(wave) ? "EXPEDITION WON" : "DIVE " + diveOf(wave) + " SURVIVED", W / 2, 13, "#ffd23a", 2, "center");
  text("GO HOME, OR DIVE DEEPER?", W / 2, 28, "#ffffff", 1, "center");
  prBox(EX_HOME.x, EX_HOME.y, EX_HOME.w, EX_HOME.h, "#1a2a10", "#b8ff6a");
  text("GO HOME", W / 2, EX_HOME.y + 5, "#b8ff6a", 2, "center");
  text(carry ? "BANK " + bankValue(gemPurse) + " GEMS" + parts(pursePart.length) : "NOTHING LEFT TO BANK", W / 2, EX_HOME.y + 19, "#ffffff", 1, "center");
  text("END THE RUN WITH EVERYTHING SAFE", W / 2, EX_HOME.y + 29, "#a8c890", 1, "center");
  text("DIVE " + diveOf(wave + 1) + ": SECTORS " + (wave + 1) + " TO " + (wave + EXPED.dive), W / 2, 82, "#d58cff", 1, "center");
  text(diveWarning(wave + 1), W / 2, 90, "#ff9a3a", 1, "center");
  missionShips().forEach((id, k) => {
    const b = EX_MIS(k), h = SHIPS.find(s => s.id === id), why = missionBlock(id), M = missionNext(id), col = why ? "#6b7280" : HG_CLS_COL[h.cls];
    prBox(b.x, b.y, b.w, b.h, why ? "#101014" : "#1c1230", why ? "#33333d" : col);
    text(h.name + " " + partsOf(id).length + "/" + blueprint(id).length, b.x + b.w - 5, b.y + 5, col, 1, "right");
    if (why) { text(h.name, b.x + 6, b.y + 5, col); text(why, W / 2, b.y + 21, "#8a8a98", 1, "center"); return; }
    text("MISSION", b.x + 6, b.y + 5, "#c0a0d8");
    text(M.name, b.x + 6, b.y + 13, "#ffffff", 2);
    text(M.desc, b.x + 6, b.y + 27, "#ff9a3a");
    text("WINS THE " + salvPart(id, M.part).name, b.x + 6, b.y + 36, "#ffd23a");
  });
  prBox(EX_DIVE.x, EX_DIVE.y, EX_DIVE.w, EX_DIVE.h, "#24143a", "#d58cff");
  text("DIVE WITHOUT A MISSION", W / 2, EX_DIVE.y + 4, "#d58cff", 1, "center");
  text(carry ? "AT RISK UNTIL BANKED: " + gemPurse + " GEMS" + parts(pursePart.length) : "NOTHING AT RISK. YOUR WIN IS KEPT", W / 2, EX_DIVE.y + 13, "#c0a0d8", 1, "center");
  drawDepotButton(EX_BACK, "BACK TO DEPOT", true, "#ffffff", "#12121a");
}

// ---------- the victory screen (the game over screen after GO HOME; same buttons) ----------
function drawVictory() {
  const h = homeRun, blink = Math.floor(time * 3) % 2;
  panel(20, 32, 200, 162);
  text("SAFELY HOME", W / 2, 40, "#ffd23a", 3, "center");
  text(h.ship + "   " + h.wins + (h.wins > 1 ? " WINS" : " WIN"), W / 2, 60, "#62eaff", 1, "center");
  text("SCORE " + score, W / 2, 72, "#ffffff", 2, "center");
  if (isBest && blink) text("NEW HIGH SCORE!", W / 2, 86, "#ffd23a", 1, "center");
  [["SECTORS", String(wave)], ["TIME", clockText(h.secs)], ["SHIPS LOST", String(h.lost)],
    ["BANKED ON THE WAY HOME", h.gems + " GEMS" + (h.parts ? " + " + h.parts + (h.parts > 1 ? " PARTS" : " PART") : "")]].forEach(([l, v], i) => {
    text(l, 36, 96 + i * 9, "#9a98b8"); text(v, 204, 96 + i * 9, "#ffffff", 1, "right");
  });
  if (h.best) text("BEST TIME!", 60, 105, "#ffd23a");
}
