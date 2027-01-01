"use strict";
/* NOVA: Supply Depots and the purse
   Iridium you collect in a run is counted on the HUD. After some waves (depotDue in game/paths.js)
   you go down to a SUPPLY DEPOT: a calm stop with a station. Fly into it to spend iridium on extra ships, ability
   uses and upgrades for the next waves (AREAS.depot in data/config/areas.js). The one after the expedition's last boss also
   has a BANK, both ways (game/economy.js: what is not banked is lost at game over). LEAVE takes you on to the next wave (game/paths.js). */

const DEPOT = AREAS.depot, DEPOT_ITEM = Object.fromEntries(DEPOT.items.map(d => [d.id, d]));
let gemPurse = 0;              // the PURSE: iridium held this run, at risk until banked (game/economy.js)
let runBuffs = {};             // depot items bought this run: { id: count }
let depotShop = [0, 0];        // items bought at the last stop: [the wave before it, how many]
let depotTimed = {};           // items that work for some waves: { give: the last wave it works in }
let depotParts = [];           // ship parts bought this run: [[item id or "broker.ship.part", the wave it was bought after, 1 = kept / 0 = still at risk]]
let depot = null;              // the station, during a depot stop: { x, y, t, back, offer: the PARTS BROKER's row or null, px, py }
let depotOpen = false, depotSel = -1, depotMsg = "", depotMsgT = 0;
let depotTab = 0;              // 0 TRADE, 1 INTEL (the next boss, its counter item, contracts), 2 GEAR (parts, abilities and weapons)
let depotIntel = [];           // the boss kinds whose counter item you bought, here or in the LAUNCH BAY (each is used up when that boss dies)
let depotJob = null;           // the contract you took: { id, n, done }, paid at the next depot

function depotRunStart() { gemPurse = 0; runBuffs = {}; depotShop = [0, 0]; depotTimed = {}; depotParts = []; depot = null; depotOpen = false; depotTab = 0; depotIntel = []; depotJob = null; }
// is an item with waves (give: "ally") working now? Its item, or null
const depotTimedOn = give => depotTimed[give] >= wave ? DEPOT.items.find(it => it.give === give) || null : null;
// what is on sale at this stop
const depotServices = () => DEPOT.items.filter(it => it.sold !== false && !it.gear && (it.exit !== false || !isExit(wave)));
// and on its GEAR page (empty: this stop has no such page)
const depotGear = () => DEPOT.items.filter(it => it.gear && (it.give === "heavy" || it.wave === wave));
function gemGot(src) { earn(1, src || "other"); }   // src: what dropped it (run stats). earn() is in game/economy.js

// ---------- the depot stop ----------
// back: you flew down to it, and fly back up; not set (the developer menu's button) = the next gate opens here
function openDepotSector(back) {
  rocks = []; raiders = []; boss = null; bossT = 0; flitQ = 0; cometDue = false; cometLeft = 0; raidersLeft = 0;
  // b33: lower down the field, so you fly down to it, and it docks the moment the slide ends (it used to
  // wait 0.6 s more, and a fast ship could pass through it before it was live)
  const y = Math.round(Math.min(PH - DEPOT.stationR - 12, Math.max(PH * DEPOT.stationY, AREAS.enterPx + DEPOT.stationGap)));
  const br = !isExit(wave) && Math.random() < SALVAGE.broker.chance ? brokerRoll() : null;     // about one stop in three (data/config/salvage.js broker)
  depot = { x: FW / 2, y, t: 0, cool: 0, back: !!back, offer: br ? { part: br } : null, px: null, py: null };
  jobSettle(); depot.jobs = isLastDepot(wave) ? [] : jobOffer(); depot.taken = -1; depotTab = 0;
  clearing = true; clearTimer = 0;
  clearHostiles(false);
  depotCrates();
  bannerText = area.depot ? area.name : "SUPPLY DEPOT"; bannerText2 = ""; bannerTimer = 2.2;
}
function updateDepot(dt) {
  const d = depot;
  d.t += dt;
  if (slide || depotOpen || !ship || !ship.alive || ship.warping > 0) { d.px = null; return; }
  const px = d.px, py = d.py; d.px = ship.x; d.py = ship.y;
  if (stationHit(d, px, py)) {     // docked: the trade screen opens, the game waits
    depotOpen = true; depotSel = -1; depotMsgT = 0;
    ship.vx = ship.vy = 0; ship.thrust = 0; touchReset();
    beep(660, 0.08); beep(990, 0.1);
  }
}
// is the ship on the station, or did it cross it since last frame (a fast ship moves several px a frame)?
function stationHit(d, px, py) {
  const R = DEPOT.stationR + 3;
  if (wdist(ship.x, ship.y, d.x, d.y) < R) return true;
  if (px == null) return false;
  const mx = ship.x - px, my = ship.y - py, L2 = mx * mx + my * my;
  if (!L2 || L2 > 80 * 80) return false;                         // no move, or a screen wrap
  const k = clamp(((d.x - px) * mx + (d.y - py) * my) / L2, 0, 1);
  return Math.hypot(px + mx * k - d.x, py + my * k - d.y) < R;
}
// undock and leave: on to the next wave
function depotLeave() {
  depotOpen = false; beep(660);
  const back = depot.back;
  depot = null;
  if (back || !routeAt(wave + 1).side) { returnFromDepot(); return; }
  explode(ship.x, ship.y, "#6ffff0", 24, 50); explode(ship.x, ship.y, "#ffffff", 10, 30);
  ship.y = wrapY(ship.y + 30); ship.inv = Math.max(ship.inv, 0.6);   // drift clear of where the station was
  openPaths();
}
// extra ships and ability uses have the LAUNCH BAY's prices (game/prep.js)
const depotCost = it => it.give === "life" ? lifePrice(runBuffs[it.id] | 0) : it.give === "use" ? usePrice(slotAbility(0)) : it.give === "heavy" ? usePrice(abilityById(it.ability)) : it.cost;
// how many items this stop sells, and how many you have bought here
const depotLimit = () => isExit(wave) ? LOAD.perExit : LOAD.perShop;
const depotBought = () => depotShop[0] === wave ? depotShop[1] : 0;
const canBank = () => isExit(wave);
const depotName = it => it.give === "use" && slotAbility(0) ? (abilityEnergyEnabled(slotAbility(0))?"ENERGY RECHARGE":"+1 " + slotAbility(0).name) : it.give === "heavy" ? abilityById(it.ability).name : it.name;
const depotDesc = it => it.give === "use" ? (abilityEnergyEnabled(slotAbility(0))? "RESTORE UP TO "+abilityEnergyCost(slotAbility(0))*PHYS.energy.abilities.rewardMul/1000+"K EU":"ONE MORE USE. YOU HOLD " + abUses + " OF " + useCap()) : it.give === "heavy" ? (abilityEnergyEnabled(abilityById(it.ability))?abilityEnergyCost(abilityById(it.ability))/1000+"K EU TO USE. ":"")+abilityText(abilityById(it.ability)).desc : it.part ? it.desc + ", YOURS IF YOU BEAT WAVE " + nextFinale() : it.desc;
const nextFinale = () => (Math.floor(wave / EXPED.sectors) + 1) * EXPED.sectors;
// why an item can't be bought right now ("" if it can)
function depotBlock(it) {
  if ((runBuffs[it.id] | 0) >= it.max) return it.max === 1 ? "BOUGHT" : "MAXED";
  if (it.give === "life" && lives >= MAX_LIVES) return "SHIPS FULL";
  if (it.give === "use") {
    const A=slotAbility(0);
    if(abilityEnergyEnabled(A)){if(!ship?.alive || ship.fuel>=S().fuel-1e-8 || abilityEnergyCost(A)*PHYS.energy.abilities.rewardMul<=0)return "ENERGY FULL";}
    else if(abUses>=useCap())return "USES FULL";
  }
  if (it.give === "heavy" && !heavyRoom()) return "CARRYING " + heavy.length;
  if (it.waves && depotTimed[it.give] > wave) return "FITTED";
  if (depotBought() >= depotLimit()) return "STOP LIMIT";
  if (gemPurse < depotCost(it)) return "NEED " + depotCost(it) + " " + CURRENCY;
  return "";
}
// what a service does (bought, or a contract's reward)
function depotGive(it) {
  const give = it.give;
  if (give === "life") lives = Math.min(lives + 1, MAX_LIVES);
  if (give === "use") abGive(1, "depot");
  if (give === "heavy") heavy.push(it.ability);
  if (give === "core") takeCore("job");
  if (it.waves) depotTimed[give] = wave + it.waves;
  if (it.part) { depotParts.push([it.id, wave, 0]); statDepotParts(); }
}
// a finale is won (game/expedition.js): the parts bought on the way to it are yours. A real part's reward goes here
function depotPartsKeep() {
  const won = depotParts.filter(r => !r[2]);
  if (!won.length) return;
  for (const r of won) { r[2] = 1; if (brokerPart(r[0])) brokerKeep(brokerPart(r[0])); else econEvent("partKept", { id: r[0] }); }
  statDepotParts();
  pilotToast({ kind: "win", text: won.length > 1 ? won.length + " PARTS KEPT" : (brokerPart(won[0][0]) ? brokerName({ part: brokerPart(won[0][0]) }) : DEPOT_ITEM[won[0][0]].name) + " KEPT", sub: "", col: "#ffd23a" });
}
// the run is over: how many were still at risk
function depotPartsLose() { const n = depotParts.filter(r => !r[2]).length; depotParts = []; return n; }
function depotBuy(it) {
  const why = depotBlock(it);
  if (why) { depotSay(why); beep(160, 0.1); return; }
  const c = depotCost(it);
  pay({ gems: c, from: "purse" }, it.id); runBuffs[it.id] = (runBuffs[it.id] | 0) + 1;
  depotShop = [wave, depotBought() + 1];
  depotGive(it);
  statsDirty(); statPick("depot", it.name || depotName(it)); statDepot(it.id, c);
  if (depot && !depot.medal) { depot.medal = true; medal("depot"); }   // once per stop
  pilotEvent("spend", c);
  depotSay(depotName(it) + (it.waves ? " FITTED UNTIL WAVE " + depotTimed[it.give] : " BOUGHT")); beep(988, 0.08); beep(1318, 0.12);
}
function depotSay(m) { depotMsg = m; depotMsgT = 2; }
// the depot with the bank takes your crates' ship parts to the Hangar as you arrive. Iridium stays aboard until you BANK it
function depotCrates() {
  if (!canBank() || !pursePart.length) return;
  const n = depot.banked = bankParts().length;
  if (!n) return;
  pilotToast({ kind: "part", text: n + (n > 1 ? " SHIP PARTS BANKED" : " SHIP PART BANKED"), sub: "", col: "#b8ff6a" });
  menuWriteSave();                                 // so a RESUME can't bring the banked parts back aboard
}
// BANK: purse iridium into the vault (game/economy.js)
function depotBank(n) {
  if (!canBank()) return;
  n = Math.min(n, gemPurse);
  const np = pursePart.length;
  if (n <= 0 && !np) { depotSay("NOTHING TO BANK"); beep(160, 0.1); return; }
  const got = bank(n);
  if (n <= 0) { depotSay("BANKED " + np + (np > 1 ? " PARTS" : " PART") + ". SEE THE HANGAR"); beep(880, 0.06); beep(1175, 0.08); return; }
  depotSay("BANKED " + n + (got !== n ? " -> " + got : "") + " " + CURRENCY + (np ? " + " + np + (np > 1 ? " PARTS" : " PART") : "") + ". VAULT " + prBankN);
  beep(880, 0.06); beep(1175, 0.08); beep(1568, 0.1);
}
// WITHDRAW, at the bank: n vault iridium into the purse, up to CFG.loadout.withdraw aboard
const depotTakeMost = () => canBank() ? clamp(LOAD.withdraw - gemPurse, 0, prBankN) : 0;
function depotTake(n) {
  const got = withdraw(Math.min(n, depotTakeMost()));
  if (!got) { depotSay(prBankN ? "YOU CARRY " + gemPurse + ". THE MOST IS " + LOAD.withdraw : "THE VAULT IS EMPTY"); beep(160, 0.1); return; }
  depotSay("WITHDREW " + got + " " + CURRENCY + ". YOU CARRY " + gemPurse); beep(1175, 0.06); beep(880, 0.08);
}

// b42: the PARTS BROKER row (game/economy.js brokerBuy: purse iridium, yours once the next finale is won)
function depotBroker(o) {
  const why = brokerBuy(o);
  if (why) { depotSay(why === "HAVE IT" ? "ALREADY ON THE BLUEPRINT" : why); beep(160, 0.1); return; }
  statDepot("broker", brokerCost()); pilotEvent("spend", brokerCost());
  if (depot && !depot.medal) { depot.medal = true; medal("depot"); }
  depotSay(brokerName(o) + " BOUGHT"); beep(988, 0.08); beep(1318, 0.12);
}
// ---------- INTEL: the next boss, and one counter item for that fight ----------
const INTEL = DEPOT.intel || {};
const nextBossWave = () => (Math.floor(wave / BOSS.every) + 1) * BOSS.every;
const intelKind = () => bossKind(nextBossWave());
// the counter item bought for this boss kind (spawnBoss reads it), or null
const intelFor = kind => depotIntel.includes(kind) && INTEL[kind] ? INTEL[kind] : null;
function intelUsed(kind) { depotIntel = depotIntel.filter(k => k !== kind); }
function intelBlock() {
  const k = intelKind(), I = INTEL[k];
  if (!I) return "NONE";
  if (depotIntel.includes(k)) return "READY";
  if (gemPurse < INTEL.cost) return "NEED " + INTEL.cost + " " + CURRENCY;
  return "";
}
// the counter item for boss kind k, paid from the purse
function intelPay(k) {
  pay({ gems: INTEL.cost, from: "purse" }, "intel." + k); depotIntel.push(k);
  statPick("depot", INTEL[k].name); statDepot("intel." + k, INTEL.cost);
}
function intelBuy() {
  const why = intelBlock(), k = intelKind();
  if (why) { depotSay(why === "READY" ? "ALREADY LOADED FOR THIS FIGHT" : why); beep(160, 0.1); return; }
  intelPay(k); pilotEvent("spend", INTEL.cost);
  if (depot && !depot.medal) { depot.medal = true; medal("depot"); }
  depotSay(INTEL[k].name + " LOADED FOR " + bossDef({ kind: k }).short); beep(988, 0.08); beep(1318, 0.12);
}

// ---------- CONTRACTS: take one job, finish it before the next depot, which pays it ----------
const JOBS = DEPOT.jobs || [], JOB = Object.fromEntries(JOBS.map(j => [j.id, j]));
function jobOffer() {
  const pool = JOBS.slice(), out = [];
  while (pool.length && out.length < (DEPOT.jobOffer | 0)) out.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
  return out;
}
function jobEvent(ev, n) {
  const j = depotJob, J = j && JOB[j.id];
  if (!J || j.done || J.ev !== ev) return;
  j.n = Math.min(J.need, j.n + Math.max(1, n | 0));
  statJobAt(j.n);
  if (j.n < J.need) return;
  j.done = true;
  pilotToast({ kind: "chal", text: "CONTRACT DONE", sub: jobPays(J) + " AT THE NEXT DEPOT", col: "#ffd23a" });
  beep(1046, 0.08); beep(1568, 0.16);
}
// what a job pays: free services
const jobPays = J => J.pays.map(id => DEPOT_ITEM[id].name).join(" + ");
// at a depot: a finished job fits its reward for free
function jobSettle() {
  const j = depotJob, J = j && JOB[j.id];
  depotJob = null;
  depot.jobLast = J ? { id: j.id, n: j.n, paid: j.done } : null;
  if (!J || !j.done) return;
  for (const id of J.pays) depotGive(DEPOT_ITEM[id]);
  statAdd("contract " + j.id, 1); statJobAt(j.n, true);
}
function jobStart(J) { depotJob = { id: J.id, n: 0, done: false }; statJob(J.id, J.need); }
function jobTake(k) {
  const J = depot.jobs[k];
  if (!J) return;
  if (depot.taken === k) { depotSay("ALREADY TAKEN"); beep(160, 0.1); return; }
  jobStart(J); depot.taken = k;
  depotSay("JOB TAKEN: PAID AT THE NEXT DEPOT"); beep(880, 0.06); beep(1175, 0.08);
}
// the sector the next depot after sector `from` comes after
function nextDepot(from = wave) { for (let w = from + 1; w < LAST_SECTOR; w++) if (depotDue(w)) return w; return 0; }
const jobLine = () => { const J = depotJob && JOB[depotJob.id]; return J ? "JOB: " + J.desc + (depotJob.done ? " DONE" : " " + depotJob.n + "/" + J.need) : ""; };

// ---------- the trade screen (240 x 256): tabs TRADE, GEAR and INTEL ----------
// depotSel: 0.. a service row, 100 the PARTS BROKER (TRADE); 200 the counter item, 300 + k a contract (INTEL); 400 + i a GEAR row; -1 nothing
// the tabs shown at this stop, left to right: { t: its depotTab, label, x, y, w, h }
function depotTabs() {
  const L = [[0, "TRADE"], [1, "INTEL AND JOBS"]];
  if (depotGear().length) L.splice(1, 0, [2, "GEAR"]);
  const w = Math.floor((228 - 4 * (L.length - 1)) / L.length);
  return L.map(([t, label], i) => ({ t, label, x: 6 + i * (w + 4), y: 30, w, h: 14 }));
}
const DP_ROW = i => ({ x: 6, y: 58 + i * 23, w: 228, h: 21 });
const DP_GEAR = i => ({ x: 6, y: 57 + i * 18, w: 228, h: 17 });
const DP_BROKER = { x: 6, y: 166, w: 228, h: 21 };
const DP_TAKE5 = { x: 142, y: 123, w: 42, h: 20 }, DP_TAKEALL = { x: 187, y: 123, w: 44, h: 20 };   // WITHDRAW, where the bank is
const DP_INTEL = { x: 6, y: 88, w: 228, h: 18 }, DP_JOB = k => ({ x: 6, y: 140 + k * 20, w: 228, h: 18 });
const DP_BANK5 = { x: 140, y: 10, w: 40, h: 16 }, DP_BANKALL = { x: 182, y: 10, w: 51, h: 16 };   // in the title bar
const DP_LEAVE = { x: 6, y: 230, w: 100, h: 18 }, DP_BUY = { x: 134, y: 230, w: 100, h: 18 };
const depotPick = () => { const sv = depotServices(), gr = depotGear(); return depotSel >= 400 ? (gr[depotSel - 400] ? { item: gr[depotSel - 400] } : null) : depotSel >= 200 ? null : depotSel === 100 ? depot.offer : sv[depotSel] ? { item: sv[depotSel] } : null; };
function depotTap(q) {
  if (exitOpen) { exitTap(q); return; }
  if (prIn(q, DP_LEAVE)) { if (isExit(wave)) { exitOpen = true; beep(660); } else depotLeave(); return; }   // after the expedition: GO HOME or a mission (game/expedition.js)
  if (canBank() && prIn(q, DP_BANK5)) { depotBank(5); return; }
  if (canBank() && prIn(q, DP_BANKALL)) { depotBank(gemPurse); return; }
  for (const b of depotTabs()) if (prIn(q, b)) { if (depotTab !== b.t) { depotTab = b.t; depotSel = -1; depotMsgT = 0; beep(660); } return; }
  if (depotTab === 1) {                              // INTEL: the counter item and the contracts
    if (prIn(q, DP_BUY)) { if (depotSel === 200) intelBuy(); else if (depotSel >= 300) jobTake(depotSel - 300); return; }
    if (prIn(q, DP_INTEL) && INTEL[intelKind()]) { depotSel = 200; depotMsgT = 0; beep(660); return; }
    for (let k = 0; k < (depot.jobs || []).length; k++) if (prIn(q, DP_JOB(k))) { depotSel = 300 + k; depotMsgT = 0; beep(660); return; }
    return;
  }
  if (depotTab === 2) {                              // GEAR
    const p = depotPick();
    if (p && prIn(q, DP_BUY)) { depotBuy(p.item); return; }
    depotGear().forEach((it, i) => { if (prIn(q, DP_GEAR(i))) { depotSel = 400 + i; depotMsgT = 0; beep(660); } });
    return;
  }
  if (canBank() && prIn(q, DP_TAKE5)) { depotTake(5); return; }
  if (canBank() && prIn(q, DP_TAKEALL)) { depotTake(LOAD.withdraw); return; }
  const p = depotPick();
  if (p && prIn(q, DP_BUY)) { if (p.part) depotBroker(p); else depotBuy(p.item); return; }
  for (let i = 0; i < depotServices().length; i++) if (prIn(q, DP_ROW(i))) { depotSel = i; depotMsgT = 0; beep(660); return; }
  if (depot.offer && prIn(q, DP_BROKER)) { depotSel = 100; depotMsgT = 0; beep(660); return; }
}
// one item row (a service, or a stat item in the stock)
function drawDepotItem(it, b, sel) {
  const n = runBuffs[it.id] | 0, why = depotBlock(it), y = b.y + (b.h < 21 ? 3 : 5), y2 = b.y + (b.h < 21 ? 10 : 13);
  prBox(b.x, b.y, b.w, b.h, sel ? "#0d2c2a" : "#10161a", sel ? "#6ffff0" : "#2a3a40");
  text(depotName(it), b.x + 5, y, why && !why.startsWith("NEED") ? "#777777" : "#ffffff");
  text(depotDesc(it), b.x + 5, y2, "#8ab8b4");
  text(why === "MAXED" ? "MAX" : why === "BOUGHT" ? why : depotCost(it) + " " + CURRENCY, b.x + b.w - 4, y, why.startsWith("NEED") ? "#666666" : "#6ffff0", 1, "right");
  if (it.give === "life") for (let k = 0; k < Math.min(it.max, 9); k++) { ctx.fillStyle = k < n ? "#6ffff0" : "#26363a"; ctx.fillRect(b.x + b.w - 5 - (Math.min(it.max, 9) - k) * 5, b.y + 13, 4, 3); }
}
function drawDepotButton(b, label, on, col, fill) {
  prBox(b.x, b.y, b.w, b.h, on ? fill : "#111116", on ? col : "#444455");
  text(label, b.x + b.w / 2, b.y + 7, on ? col : "#777777", 1, "center");
}
function drawDepotScreen() {
  if (exitOpen) { drawExit(); return; }
  if (depotMsgT > 0) depotMsgT -= 1 / 60;
  ctx.fillStyle = "rgba(3,10,14,0.96)"; ctx.fillRect(2, 8, W - 4, 246);
  prBox(5, 8, 230, 20, "#06201f", "#2bb8a8");
  text("SUPPLY DEPOT", 12, 15, "#6ffff0");
  text(CURRENCY + " " + gemPurse, canBank() ? 136 : 228, 15, "#6ffff0", 1, "right");
  const bk = gemPurse > 0 || pursePart.length > 0;   // BANK 5 / BANK ALL (b40); either one banks every part (b41)
  if (canBank()) {
  prBox(DP_BANK5.x, DP_BANK5.y, DP_BANK5.w, DP_BANK5.h, bk ? "#1a2a10" : "#111116", bk ? "#b8ff6a" : "#444455");
  text("BANK 5", DP_BANK5.x + DP_BANK5.w / 2, DP_BANK5.y + 5, bk ? "#b8ff6a" : "#777777", 1, "center");
  prBox(DP_BANKALL.x, DP_BANKALL.y, DP_BANKALL.w, DP_BANKALL.h, bk ? "#1a2a10" : "#111116", bk ? "#b8ff6a" : "#444455");
  text("BANK ALL", DP_BANKALL.x + DP_BANKALL.w / 2, DP_BANKALL.y + 5, bk ? "#b8ff6a" : "#777777", 1, "center");
  }
  // the tabs; INTEL blinks while this stop's contracts wait for you to take one
  const jobsNew = (depot.jobs || []).length && depot.taken < 0;
  depotTabs().forEach(b => {
    const t = b.t, on = depotTab === t;
    prBox(b.x, b.y, b.w, b.h, on ? "#0d2c2a" : "#0a1214", on ? "#6ffff0" : "#2a3a40");
    text(b.label, b.x + b.w / 2, b.y + 5, on ? "#ffffff" : "#8ab8b4", 1, "center");
    if (t === 1 && jobsNew && !on && Math.floor(time * 3) % 2) { ctx.fillStyle = "#ffd23a"; ctx.fillRect(b.x + b.w - 8, b.y + 5, 3, 3); }
  });
  if (depotTab === 1) drawDepotIntel(); else if (depotTab === 2) drawDepotGear(); else drawDepotTrade();
  drawDepotButton(DP_LEAVE, "LEAVE", true, "#ffffff", "#12121a");
}
function drawDepotLeft() {
  const left = depotLimit() - depotBought();
  text("ITEMS: " + left + " OF " + depotLimit() + " LEFT HERE", 8, 48, left ? "#ffffff" : "#ff9a3a");
}
// GEAR: big abilities, ship parts and weapons
function drawDepotGear() {
  drawDepotLeft();
  const L = depotGear(), p = depotPick();
  L.forEach((it, i) => drawDepotItem(it, DP_GEAR(i), depotSel === 400 + i));
  if (L.some(it => !it.give)) text("BLANKS ARE TEST ITEMS: THEY COST " + CURRENCY + " BUT DO NOTHING", W / 2, 208, "#ff9a3a", 1, "center");
  text("ONE USE EACH, CARRY " + CFG.loadout.heavyMax, 232, 48, "#ffd27a", 1, "right");
  text(depotMsgT > 0 ? depotMsg : p ? depotDesc(p.item) : "SELECT AN ITEM, THEN BUY IT", W / 2, 219, depotMsgT > 0 ? "#6ffff0" : "#8ab8b4", 1, "center");
  if (p) { const why = depotBlock(p.item); drawDepotButton(DP_BUY, why || "BUY FOR " + depotCost(p.item), !why, "#b8ff6a", "#1a2a10"); }
}
function drawDepotTrade() {
  drawDepotLeft();
  text("VAULT " + prBankN, 232, 48, "#b8ff6a", 1, "right");
  depotServices().forEach((it, i) => drawDepotItem(it, DP_ROW(i), depotSel === i));
  if (canBank()) {
    const on = depotTakeMost() > 0;
    prBox(6, 120, 228, 26, "#10160c", "#3a4a28");
    text("WITHDRAW " + CURRENCY, 11, 126, on ? "#ffffff" : "#777777");
    text(gemPurse >= LOAD.withdraw ? "YOU CARRY " + LOAD.withdraw + " OR MORE" : "CARRY UP TO " + LOAD.withdraw, 11, 135, "#a8b890");
    for (const [b, l] of [[DP_TAKE5, "TAKE 5"], [DP_TAKEALL, "UP TO " + LOAD.withdraw]]) {
      prBox(b.x, b.y, b.w, b.h, on ? "#1a2a10" : "#111116", on ? "#b8ff6a" : "#444455");
      text(l, b.x + b.w / 2, b.y + 8, on ? "#b8ff6a" : "#777777", 1, "center");
    }
  }
  const o = depot.offer;
  if (o) {
    const b = DP_BROKER, sel = depotSel === 100, why = brokerBlock(o), P = salvPart(o.part.ship, o.part.part), H = SHIPS.find(h => h.id === o.part.ship), dim = why && !why.startsWith("NEED");
    text("PARTS BROKER", 8, 157, "#ffd23a");
    prBox(b.x, b.y, b.w, b.h, sel ? "#2a2410" : "#17140c", sel ? "#ffd23a" : "#4a4020");
    prIcon(P ? P.icon : "shield", b.x + 8, b.y + 10, dim ? "#555555" : "#ffd23a");
    text(P ? P.name : o.part.part, b.x + 17, b.y + 5, dim ? "#777777" : "#ffffff");
    text("FOR " + (H ? H.name : "") + (salv.track === o.part.ship ? " (TRACKED)" : "") + ". YOURS IF YOU BEAT WAVE " + nextFinale(), b.x + 17, b.y + 13, "#c8b080");
    text(dim ? why : brokerCost() + " " + CURRENCY, b.x + b.w - 4, b.y + 5, why ? "#666666" : "#ffd23a", 1, "right");
  }
  text(canBank() ? "THE ONLY BANK. NEXT DEPOT: AFTER SECTOR " + nextDepot() : isLastDepot(wave) ? "THE LAST DEPOT. BEAT SECTOR " + LAST_SECTOR + " TO BANK IT ALL" : "NO BANK HERE. THE NEXT DEPOT, AFTER SECTOR " + nextDepot() + ", HAS ONE", W / 2, 197, "#8ab8b4", 1, "center");
  if (haulGems > 0 && haulExtra() > 0) text("WIN AND " + (haulExtra() / (EXPED.haul - 1)) + " OF YOUR " + CURRENCY + " COUNTS X" + EXPED.haul, W / 2, 206, "#d58cff", 1, "center");
  const p = depotPick();
  text(depotMsgT > 0 ? depotMsg : p ? (p.part ? "LOST IF THE RUN ENDS BEFORE YOU BEAT WAVE " + nextFinale() : depotDesc(p.item)) : "SELECT AN ITEM, THEN BUY IT", W / 2, 219, depotMsgT > 0 ? "#6ffff0" : "#8ab8b4", 1, "center");
  if (p) {
    const why = p.part ? brokerBlock(p) : depotBlock(p.item);
    drawDepotButton(DP_BUY, why ? why : "BUY FOR " + (p.part ? brokerCost() : depotCost(p.item)), !why, "#b8ff6a", "#1a2a10");
  }
}
// INTEL: the next boss, what to do against it, its counter item; then this stop's contracts
function drawDepotIntel() {
  const k = intelKind(), D = bossDef({ kind: k }), I = INTEL[k], col = (ENEMY_COL[k] || ENEMY_COL.boss)[0];
  text("NEXT BOSS", 8, 48, "#6ffff0");
  text("WAVE " + nextBossWave(), 232, 48, "#8ab8b4", 1, "right");
  text(D.name, 8, 57, col, 2);
  (I && I.hint || []).forEach((l, i) => text(l, 8, 72 + i * 7, "#b8c8cc"));
  if (I) {
    const b = DP_INTEL, why = intelBlock(), sel = depotSel === 200;
    prBox(b.x, b.y, b.w, b.h, sel ? "#2a1418" : "#18100f", sel ? col : "#4a3030");
    prIcon("eye", b.x + 7, b.y + 9, why === "READY" ? "#b8ff6a" : col);
    text(I.name, b.x + 15, b.y + 3, "#ffffff");
    text(I.desc, b.x + 15, b.y + 10, "#d8b0a8");
    text(why === "READY" ? "READY" : INTEL.cost + " " + CURRENCY, b.x + b.w - 4, b.y + 3, why === "READY" ? "#b8ff6a" : why ? "#666666" : col, 1, "right");
  }
  text("FOR THIS FIGHT ONLY. USED UP WHEN IT DIES.", W / 2, 110, "#777788", 1, "center");
  text("CONTRACTS", 8, 122, "#ffd23a");
  if (depot.jobs.length) text("FITTED FREE AT THE NEXT DEPOT", 232, 122, "#8a7a50", 1, "right");
  const L = depot.jobLast, LJ = L && JOB[L.id];
  if (LJ) text("LAST JOB: " + LJ.name + (L.paid ? "  PAID " + jobPays(LJ) : "  FAILED " + L.n + "/" + LJ.need), 8, 131, L.paid ? "#b8ff6a" : "#ff7a6a");
  (depot.jobs || []).forEach((J, j) => {
    const b = DP_JOB(j), sel = depotSel === 300 + j, taken = depot.taken === j;
    prBox(b.x, b.y, b.w, b.h, sel ? "#2a2410" : "#17140c", taken ? "#b8ff6a" : sel ? "#ffd23a" : "#4a4020");
    text(J.name, b.x + 5, b.y + 3, "#ffffff");
    text(J.desc, b.x + 5, b.y + 10, "#c8b080");
    text(taken ? "TAKEN" : jobPays(J), b.x + b.w - 4, b.y + 3, taken ? "#b8ff6a" : "#ffd23a", 1, "right");
  });
  text(depot.jobs.length ? "ONE JOB AT A TIME. FINISH IT BEFORE THE NEXT DEPOT." : "NO CONTRACTS HERE: THIS IS THE LAST DEPOT", W / 2, 186, "#777788", 1, "center");
  if (depotMsgT > 0) text(depotMsg, W / 2, 219, "#6ffff0", 1, "center");
  else if (depotJob) text(jobLine(), W / 2, 219, "#ffd23a", 1, "center");
  else text("SELECT THE COUNTER ITEM OR A JOB", W / 2, 219, "#8ab8b4", 1, "center");
  if (depotSel === 200 && I) { const why = intelBlock(); drawDepotButton(DP_BUY, !why ? "BUY " + INTEL.cost : why === "READY" ? "READY" : "NEED " + INTEL.cost, !why, col, "#2a1418"); }
  else if (depotSel >= 300) { const t = depot.taken === depotSel - 300; drawDepotButton(DP_BUY, t ? "TAKEN" : "TAKE JOB", !t, "#ffd23a", "#2a2410"); }
}
// the station on the field: a hub with turning arms and blinking lights (sized from DEPOT.stationR)
function drawStation() {
  const d = depot, x = Math.round(d.x), y = Math.round(d.y) + TOP, a = d.t * 0.8, R = DEPOT.stationR;
  if (FINE > 1) drawFineStation(d, R);
  else {
  const arm = R - 1, hub = Math.round(R * 0.4), dot = R >= 16 ? 3 : 2;
  for (let k = 0; k < 4; k++) {                        // four arms
    const c = Math.cos(a + k * Math.PI / 2), s = Math.sin(a + k * Math.PI / 2);
    for (let r = hub; r <= arm; r++) { ctx.fillStyle = r >= arm - 1 ? (Math.floor(d.t * 4 + k) % 2 ? "#ffffff" : "#6ffff0") : "#4a6a70"; pip(x + c * r - dot / 2, y + s * r - dot / 2, dot); }
  }
  ctx.fillStyle = "#2a4a50"; ctx.fillRect(x - hub, y - hub, hub * 2 + 1, hub * 2 + 1);
  ctx.fillStyle = "#6ffff0"; ctx.fillRect(x - hub + 1, y - hub + 1, hub * 2 - 1, hub * 2 - 1);
  ctx.fillStyle = "#e8fffd"; ctx.fillRect(x - 1, y - 1, 3, 3);
  }
  if (Math.floor(d.t * 2) % 2) pixRing(d.x, d.y, R + 3 + Math.sin(d.t * 3), "#6ffff0", 40);
}
