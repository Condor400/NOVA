"use strict";
/* NOVA: Supply Depots and the gem purse
   Gems you collect in a run are counted (GEMS on the HUD). After every
   cleared wave a SUPPLY DEPOT gate opens on the bottom edge: dive into it
   for a calm stop with a station, and fly into the station to spend gems on
   help that lasts this run (AREAS.depot in data/areas.js). LEAVE takes you
   back up to the same three sector gates (game/paths.js). */

const DEPOT = AREAS.depot, DEPOT_ITEM = Object.fromEntries(DEPOT.items.map(d => [d.id, d]));
let gemPurse = 0;              // gems held this run
let runBuffs = {};             // depot items bought this run: { id: count }
let depotPlate = false;        // BARRIER PLATE: a shield when the next sector starts
let depot = null;              // the station, during a depot stop: { x, y, t, cool }
let depotOpen = false, depotSel = -1, depotMsg = "", depotMsgT = 0;

function depotRunStart() { gemPurse = 0; runBuffs = {}; depotPlate = false; depot = null; depotOpen = false; }
// stat mods from depot items (read by computeStats)
function depotMods(acc, buffs) {
  for (const id in buffs) if (DEPOT_ITEM[id] && DEPOT_ITEM[id].mods) addMods(acc, DEPOT_ITEM[id].mods, buffs[id] | 0, "depot " + id);
}
function gemGot() {
  gemPurse++;
  if (gemPurse === PILOT.hoard) medal("hoard");
}

// ---------- the depot stop ----------
// back: where to return to (the sector and its three gates); none = open new gates here
function openDepotSector(back) {
  rocks = []; raiders = []; boss = null; bossT = 0; flitQ = 0; cometDue = false; cometLeft = 0; raidersLeft = 0;
  depot = { x: FW / 2, y: Math.round(PH * 0.4), t: 0, cool: AREAS.slideSecs + 0.6, back: back || null };
  clearing = true; clearTimer = 0; curText = "";
  clearHostiles(false);
  bannerText = area.depot ? area.name : "SUPPLY DEPOT"; bannerText2 = "FLY INTO THE STATION"; bannerTimer = 2.2;
}
function updateDepot(dt) {
  const d = depot;
  d.t += dt; if (d.cool > 0) d.cool -= dt;
  if (d.cool > 0 || depotOpen || !ship || !ship.alive || ship.warping > 0) return;
  if (wdist(ship.x, ship.y, d.x, d.y) < DEPOT.stationR + 3) {     // docked: the trade screen opens, the game waits
    depotOpen = true; depotSel = -1; depotMsgT = 0;
    ship.vx = ship.vy = 0; ship.thrust = 0; touchReset();
    beep(660, 0.08); beep(990, 0.1);
  }
}
// undock and leave: back up to the three gates you came from
function depotLeave() {
  depotOpen = false; beep(660);
  const back = depot.back;
  depot = null;
  if (back) { returnFromDepot(back); return; }
  explode(ship.x, ship.y, "#6ffff0", 24, 50); explode(ship.x, ship.y, "#ffffff", 10, 30);
  ship.y = wrapY(ship.y + 30); ship.inv = Math.max(ship.inv, 0.6);   // drift clear of where the station was
  openPaths();
}
const depotCost = it => Math.round(it.cost * (1 + DEPOT.costStep * (runBuffs[it.id] | 0)));
// why an item can't be bought right now ("" if it can)
function depotBlock(it) {
  if ((runBuffs[it.id] | 0) >= it.max) return "MAXED";
  if (it.give === "life" && lives >= MAX_LIVES) return "SHIPS FULL";
  if (it.give === "orbiters" && !missingOrbiters().length) return "NO ORBITERS LOST";
  if (it.give === "charge" && slotCharges[0] >= s1Max() && slotCharges[1] >= s1Max()) return "ALREADY FULL";
  if (it.give === "shield" && depotPlate) return "ALREADY FITTED";
  if (gemPurse < depotCost(it)) return "NEED " + depotCost(it) + " GEMS";
  return "";
}
function depotBuy(it) {
  const why = depotBlock(it);
  if (why) { depotSay(why); beep(160, 0.1); return; }
  const c = depotCost(it);
  gemPurse -= c; runBuffs[it.id] = (runBuffs[it.id] | 0) + 1;
  if (it.give === "life") lives = Math.min(lives + 1, MAX_LIVES);
  if (it.give === "charge") slotCharges = [s1Max(), s1Max()];
  if (it.give === "orbiters") fillOrbiters();
  if (it.give === "shield") depotPlate = true;
  statsDirty(); statPick("depot", it.name); statDepot(it.id, c);
  if (it.mods && it.mods.fuel && ship) { ship.fuel = S().fuel; ship.dry = false; }   // a FUEL CELL fills the tank too
  if (depot && !depot.medal) { depot.medal = true; medal("depot"); }   // once per stop
  pilotEvent("spend", c);
  depotSay(it.name + " FITTED"); beep(988, 0.08); beep(1318, 0.12);
}
function depotSay(m) { depotMsg = m; depotMsgT = 2; }

// ---------- the trade screen (240 x 256) ----------
const DP_ROW = i => ({ x: 6, y: 32 + i * 18, w: 228, h: 17 });   // 10 items fit above the message line (b4: was 22 apart)
const DP_BUY = { x: 128, y: 230, w: 106, h: 18 }, DP_LEAVE = { x: 6, y: 230, w: 106, h: 18 };
function depotTap(q) {
  if (prIn(q, DP_LEAVE)) { depotLeave(); return; }
  if (depotSel >= 0 && prIn(q, DP_BUY)) { depotBuy(DEPOT.items[depotSel]); return; }
  for (let i = 0; i < DEPOT.items.length; i++) if (prIn(q, DP_ROW(i))) { depotSel = i; depotMsgT = 0; beep(660); return; }
}
function drawDepotScreen() {
  if (depotMsgT > 0) depotMsgT -= 1 / 60;
  ctx.fillStyle = "rgba(3,10,14,0.96)"; ctx.fillRect(2, 8, W - 4, 246);
  prBox(5, 8, 230, 20, "#06201f", "#2bb8a8");
  text("SUPPLY DEPOT", 12, 15, "#6ffff0");
  text("GEMS " + gemPurse, 230, 15, "#6ffff0", 1, "right");
  DEPOT.items.forEach((it, i) => {
    const b = DP_ROW(i), n = runBuffs[it.id] | 0, sel = depotSel === i, why = depotBlock(it);
    prBox(b.x, b.y, b.w, b.h, sel ? "#0d2c2a" : "#10161a", sel ? "#6ffff0" : "#2a3a40");
    text(it.name, b.x + 5, b.y + 3, why && why !== "" && !why.startsWith("NEED") ? "#777777" : "#ffffff");
    text(it.desc, b.x + 5, b.y + 10, "#8ab8b4");
    text(why === "MAXED" ? "MAX" : depotCost(it) + " GEMS", b.x + b.w - 4, b.y + 3, why.startsWith("NEED") ? "#666666" : "#6ffff0", 1, "right");
    for (let k = 0; k < Math.min(it.max, 9); k++) { ctx.fillStyle = k < n ? "#6ffff0" : "#26363a"; ctx.fillRect(b.x + b.w - 5 - (Math.min(it.max, 9) - k) * 5, b.y + 12, 4, 3); }
  });
  const it = DEPOT.items[depotSel];
  if (depotMsgT > 0) text(depotMsg, W / 2, 218, "#6ffff0", 1, "center");
  else text(it ? it.desc : "SELECT AN ITEM, THEN BUY IT", W / 2, 218, "#8ab8b4", 1, "center");
  prBox(DP_LEAVE.x, DP_LEAVE.y, DP_LEAVE.w, DP_LEAVE.h, "#12121a", "#666688");
  text("LEAVE DEPOT", DP_LEAVE.x + DP_LEAVE.w / 2, DP_LEAVE.y + 7, "#ffffff", 1, "center");
  if (it) {
    const why = depotBlock(it), ok = !why;
    prBox(DP_BUY.x, DP_BUY.y, DP_BUY.w, DP_BUY.h, ok ? "#0d2c2a" : "#111116", ok ? "#6ffff0" : "#444455");
    text(ok ? "BUY " + depotCost(it) + " GEMS" : why, DP_BUY.x + DP_BUY.w / 2, DP_BUY.y + 7, ok ? "#6ffff0" : "#777777", 1, "center");
  }
}
// the station on the field: a hub with turning arms and blinking lights
function drawStation() {
  const d = depot, x = Math.round(d.x), y = Math.round(d.y) + TOP, a = d.t * 0.8;
  for (let k = 0; k < 4; k++) {                        // four arms
    const c = Math.cos(a + k * Math.PI / 2), s = Math.sin(a + k * Math.PI / 2);
    for (let r = 4; r <= 10; r++) { ctx.fillStyle = r === 10 ? (Math.floor(d.t * 4 + k) % 2 ? "#ffffff" : "#6ffff0") : "#4a6a70"; ctx.fillRect(Math.round(x + c * r), Math.round(y + s * r), 2, 2); }
  }
  ctx.fillStyle = "#2a4a50"; ctx.fillRect(x - 4, y - 4, 9, 9);
  ctx.fillStyle = "#6ffff0"; ctx.fillRect(x - 3, y - 3, 7, 7);
  ctx.fillStyle = "#e8fffd"; ctx.fillRect(x - 1, y - 1, 3, 3);
  if (Math.floor(d.t * 2) % 2) pixRing(d.x, d.y, DEPOT.stationR + 3 + Math.sin(d.t * 3), "#6ffff0", 28);
}
