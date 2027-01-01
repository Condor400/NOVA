"use strict";
/* NOVA: the LAUNCH BAY
   The screen between LAUNCH and the first wave. You pick the one ability you fly with, withdraw iridium from the
   vault and buy your first items. Its INTEL AND JOBS page shows the bosses on the way to the first depot, with a
   counter item for each, and offers contracts (game/depot.js); neither counts toward the item limit. What you withdraw and don't spend rides along in the purse, and is lost with it.
   Prices and limits: CFG.loadout and abilities[].price in data/config/abilities.js. startGame(order) applies the order. */

const LOAD = CFG.loadout;
let prepOpen = false;
let prepShow = "";                 // the ability whose text is shown ("": the one you picked)
// extra ships and ability uses in the order, iridium withdrawn, boss kinds with a counter item, the job's id
const prepNew = () => ({ lives: 0, uses: 0, take: 0, intel: [], job: "" });
let prep = prepNew();
let prepTab = 0;                   // 0 the loadout, 1 INTEL AND JOBS
let prepJobs = null;               // the contracts on offer: the same ones until you launch

// ---------- prices, shared with the Supply Depot ----------
// n: how many extra ships this run has already bought
const lifePrice = n => LOAD.lifePrices[Math.min(n, LOAD.lifePrices.length - 1)];
const usePrice = A => (A && A.price) || LOAD.usePrice;

// ---------- the order ----------
const prepShip = () => SHIPS.find(h => h.id === prShop.s2) || SHIPS[0];
const prepAbility = () => abilityById(abilityPick(prepShip()));
const prepStats = () => computeStats(shipBuild(prepShip()));
const prepCost = (o = prep) => { let c = o.uses * usePrice(prepAbility()) + o.intel.length * INTEL.cost; for (let k = 0; k < o.lives; k++) c += lifePrice(k); return c; };
const prepMost = () => Math.min(LOAD.withdraw, prBankN);
// why an order can't be placed ("" if it can)
function prepBlock(o) {
  if (o.uses && abilityEnergyEnabled(prepAbility())) return "THIS ABILITY USES SHIP ENERGY";
  if (o.lives + o.uses > LOAD.perLaunch) return "ONLY " + LOAD.perLaunch + " ITEMS BEFORE LAUNCH";
  if (o.lives > LOAD.lifePrices.length || START_LIVES + prepStats().extraLives + o.lives > MAX_LIVES) return "NO ROOM FOR MORE SHIPS";
  if (LOAD.freeUses + o.uses > prepStats().useMax) return "THIS SHIP HOLDS " + prepStats().useMax + " USES";
  if (prepCost(o) > prBankN) return "THE VAULT HOLDS " + prBankN + " " + CURRENCY;
  if (prepCost(o) > LOAD.withdraw) return "YOU CAN WITHDRAW " + LOAD.withdraw + " AT MOST";
  return "";
}
function openPrep() {
  prep = prepNew(); prepTab = 0; prepJobs = prepJobs || jobOffer();
  prepOpen = true; prepShow = ""; prMsgT = 0; beep(880);
}
// the sector this launch starts at, the first depot after it, and the boss sectors on the way there
function prepFrom() { const w = prShop.warp > 0 ? PROG.warp[prShop.warp - 1] : null; return w && prWarpOpen(w) ? w.wave : 1; }
const prepDepot = () => nextDepot(prepFrom() - 1);
const prepBosses = () => { const L = []; for (let w = prepFrom(); w <= prepDepot(); w++) if (isBossWave(w)) L.push(w); return L.slice(0, 2); };
// change the order; the withdrawal grows to cover it, and what was withdrawn on top of it stays
function prepSet(o) { const spare = prep.take - prepCost(); prep = o; prep.take = Math.min(prepMost(), prepCost() + spare); prMsgT = 0; }
// put a boss's counter item in the order, or take it out
function prepIntel(k) {
  const add = !prep.intel.includes(k), o = { ...prep, intel: add ? prep.intel.concat(k) : prep.intel.filter(i => i !== k) }, why = add ? prepBlock(o) : "";
  if (why) { prSay(why); beep(160, 0.1); return; }
  prepSet(o); beep(add ? 988 : 520, 0.06);
}
function prepJob(id) { const add = prep.job !== id; prep = { ...prep, job: add ? id : "" }; prMsgT = 0; beep(add ? 988 : 520, 0.06); }
// put n more of an item in the order (or take it out); the withdrawal grows to cover it
function prepAdd(what, n) {
  const o = { ...prep, [what]: Math.max(0, prep[what] + n) }, why = n > 0 ? prepBlock(o) : "";
  if (why) { prSay(why); beep(160, 0.1); return; }
  if (o[what] === prep[what]) return;
  prepSet(o); beep(n > 0 ? 988 : 520, 0.06);
}
function prepTake(n) {
  const t = clamp(prep.take + n, prepCost(), prepMost());
  if (t === prep.take) {
    prSay(n < 0 ? "YOUR ORDER COSTS " + prepCost() : prBankN < LOAD.withdraw ? "THE VAULT HOLDS " + prBankN + " " + CURRENCY : "YOU CAN WITHDRAW " + LOAD.withdraw + " AT MOST");
    beep(160, 0.1); return;
  }
  prep.take = t; prMsgT = 0; beep(n > 0 ? 880 : 520, 0.05);
}
function prepPick(id) {
  prepShow = id;
  if (!abilityOpen(id, prepShip())) { prSay(abilityById(id).name + " OPENS AT PILOT RANK " + abilityById(id).rank + ". YOU ARE " + prRank()); beep(160, 0.1); return; }
  const h = prepShip();
  prMsgT = 0;
  if (abilityPick(h) === id) return;
  prShop.ab[h.id] = id; prSave();
  prep = { ...prep, uses: 0, take: 0 };      // the other ability has its own price
  prep.take = prepCost(); beep(1180);
}

// the next ally this ship can have that is unlocked; with none, how to unlock one
function prepAlly() {
  const h = prepShip(), ids = allyChoices(h), k = ids.indexOf(allyPick(h)), rest = [...ids.slice(k + 1), ...ids.slice(0, k)], id = rest.find(q => allyOpen(q, h)) || rest[0];
  if (!allyOpen(id, h)) { prSay(allyBlock(h, id).startsWith("BUILD") ? "THE " + wingById(id).name + ": " + allyBlock(h, id) + " FIRST" : "UNLOCK THE " + wingById(id).name + " IN THE SHIPYARD"); beep(160, 0.1); return; }
  allyTake(h, id); prMsgT = 0; beep(1180);
}

// ---------- the launch: startGame(order) ----------
// before the run stats start: the ships and uses you bought
function prepFit(o) {
  lives = Math.min(lives + o.lives, MAX_LIVES);
  abUses = Math.min(abUses + o.uses, useCap());
  if (o.lives) runBuffs.repair = o.lives;              // the next extra ship costs more
}
// once they have: the money
function prepPay(o) {
  withdraw(o.take);
  for (let k = 0; k < o.lives; k++) { pay({ gems: lifePrice(k), from: "purse" }, "repair"); statDepot("repair", lifePrice(k)); }
  const A = slotAbility(0);
  for (let k = 0; k < o.uses; k++) { pay({ gems: usePrice(A), from: "purse" }, "charge"); statDepot("charge", usePrice(A)); statAbility(0, 2); statInto("au", "launch", 1); }
  for (const k of o.intel) intelPay(k);
  if (JOB[o.job]) jobStart(JOB[o.job]);
  if (o.lives || o.uses || o.intel.length) pilotEvent("spend", prepCost(o));
}

// ---------- the screen (240 x 256) ----------
// ability card i of n
// up to six in one or two rows; more: three rows of four small ones, with short names
const LB_CARD = (i, n) => {
  if (n > 6) return { x: 8 + (i % 4) * 57, y: 38 + Math.floor(i / 4) * 18, w: 53, h: 17 };
  const c = Math.min(n, 3), w = Math.floor((228 - 4 * c) / c), two = n > 3;
  return { x: 8 + (i % c) * (w + 4), y: 40 + (two ? Math.floor(i / c) * 26 : 0), w, h: two ? 24 : 32 };
};
// one card for each ability, and one more for the ally on a ship that can swap it
const prepCards = h => abilityChoices(h).length + (allyChoices(h).length > 1 ? 1 : 0);
const LB_ROW = i => ({ x: 8, y: 113 + i * 29, w: 224, h: 26 });
const LB_LESS = i => ({ x: 130, y: LB_ROW(i).y + 1, w: 36, h: 24 }), LB_MORE = i => ({ x: 194, y: LB_ROW(i).y + 1, w: 36, h: 24 });
const LB_BACK = { x: 8, y: 226, w: 34, h: 22 }, LB_TEST = { x: 45, y: 226, w: 50, h: 22 }, LB_INTEL = { x: 98, y: 226, w: 62, h: 22 }, LB_GO = { x: 163, y: 226, w: 69, h: 22 };
// the INTEL AND JOBS page: boss i's block and its counter item, contract k
const LB_BOSS = i => ({ x: 8, y: 30 + i * 49, w: 224, h: 46 }), LB_COUNTER = i => ({ x: 8, y: LB_BOSS(i).y + 25, w: 224, h: 19 }), LB_JOB = k => ({ x: 8, y: 154 + k * 22, w: 224, h: 19 });
const LB_ITEMS = ["lives", "uses"];
function prepTap(q) {
  if (prIn(q, LB_BACK)) { if (prepTab) prepTab = 0; else prepOpen = false; prMsgT = 0; beep(660); return; }
  if (!prepTab && prIn(q, LB_INTEL)) { prepTab = 1; prMsgT = 0; beep(660); return; }
  if (!prepTab && prIn(q, LB_TEST)) { beep(1180); startTestFlight(prepShip()); return; }
  if (prIn(q, LB_GO)) { const o = { ...prep }; prepJobs = null; prepOpen = hangarOpen = yardOpen = pilotOpen = false; startGame(o); return; }
  if (prepTab) {
    prepBosses().forEach((w, i) => { if (INTEL[bossKind(w)] && prIn(q, LB_COUNTER(i))) prepIntel(bossKind(w)); });
    prepJobs.forEach((J, k) => { if (prIn(q, LB_JOB(k))) prepJob(J.id); });
    return;
  }
  const ids = abilityChoices(prepShip()), n = prepCards(prepShip());
  ids.forEach((id, i) => { if (prIn(q, LB_CARD(i, n))) prepPick(id); });
  if (n > ids.length && prIn(q, LB_CARD(ids.length, n))) prepAlly();
  LB_ITEMS.forEach((k, i) => { if (prIn(q, LB_LESS(i))) prepAdd(k, -1); else if (prIn(q, LB_MORE(i))) prepAdd(k, 1); });
  if (prIn(q, LB_LESS(2))) prepTake(-1); else if (prIn(q, LB_MORE(2))) prepTake(1);
}
function drawPrepRow(i, name, sub, n, less, more, col) {
  const b = LB_ROW(i);
  prBox(b.x, b.y, b.w, b.h, "#0b1422", "#29445a");
  text(name, b.x + 6, b.y + 6, "#ffffff"); text(sub, b.x + 6, b.y + 15, "#8ea9c4");
  for (const [r, s, on] of [[LB_LESS(i), "-", less], [LB_MORE(i), "+", more]]) {
    prBox(r.x, r.y, r.w, r.h, on ? "#102a36" : "#111116", on ? "#52e6ff" : "#444455");
    text(s, r.x + r.w / 2, r.y + 7, on ? "#62eaff" : "#777777", 2, "center");
  }
  text(String(n), 180, b.y + 8, col, 2, "center");
}
// the bosses up to the first depot, each with its counter item; who else comes; the contracts
function drawPrepIntel() {
  const cost = prepCost();
  prepBosses().forEach((w, i) => {
    const k = bossKind(w), D = bossDef({ kind: k }), I = INTEL[k], col = (ENEMY_COL[k] || ENEMY_COL.boss)[0], y = LB_BOSS(i).y;
    text(D.name, 9, y, col); text("WAVE " + w, 231, y, "#8ab8b4", 1, "right");
    if (!I) return;
    I.hint.forEach((l, j) => text(l, 9, y + 9 + j * 7, "#b8c8cc"));
    const b = LB_COUNTER(i), on = prep.intel.includes(k);
    prBox(b.x, b.y, b.w, b.h, on ? "#1a2a10" : "#18100f", on ? "#b8ff6a" : col);
    prIcon("eye", b.x + 7, b.y + 9, on ? "#b8ff6a" : col);
    text(I.name, b.x + 15, b.y + 4, "#ffffff"); text(I.desc, b.x + 15, b.y + 11, "#d8b0a8");
    text(on ? "ADDED" : INTEL.cost + " " + CURRENCY, b.x + b.w - 4, b.y + 4, on ? "#b8ff6a" : col, 1, "right");
  });
  const also = {};
  for (let w = prepFrom(); w <= prepDepot(); w++) for (const k of alphaKinds(w)) (also[k] = also[k] || []).push(w);
  wrapText(["ALSO: " + Object.keys(also).map(k => (ALPHA[k].short || ALPHA[k].name.replace(/^THE /, "")) + " " + also[k].join(" AND ")).join(", ")], 55).forEach((l, j) => text(l, 9, 129 + j * 7, "#ff9a3a"));
  text("CONTRACTS", 9, 144, "#ffd23a"); text("PAID AT THE DEPOT AFTER WAVE " + prepDepot(), 231, 144, "#8a7a50", 1, "right");
  prepJobs.forEach((J, k) => {
    const b = LB_JOB(k), on = prep.job === J.id;
    prBox(b.x, b.y, b.w, b.h, on ? "#2a2410" : "#17140c", on ? "#b8ff6a" : "#4a4020");
    text(J.name, b.x + 5, b.y + 4, "#ffffff"); text(J.desc, b.x + 5, b.y + 11, "#c8b080");
    text(on ? "TAKEN" : jobPays(J), b.x + b.w - 4, b.y + 4, on ? "#b8ff6a" : "#ffd23a", 1, "right");
  });
  text("TAP A COUNTER ITEM OR ONE JOB TO TAKE IT ALONG", W / 2, 202, "#8ab8b4", 1, "center");
  text(prMsgT > 0 ? prMsg : cost ? "THIS LAUNCH COSTS " + cost + " " + CURRENCY : "THIS LAUNCH COSTS NOTHING", W / 2, 213, prMsgT > 0 ? "#ffb43a" : "#ffffff", 1, "center");
}
// the bottom row, on both pages
function drawPrepButtons() {
  const B = [[LB_BACK, "BACK"]];
  if (!prepTab) B.push([LB_TEST, "TEST FLIGHT"], [LB_INTEL, "INTEL AND JOBS"]);
  for (const [b, l] of B) { prBox(b.x, b.y, b.w, b.h, "#0b1422", "#527087"); text(l, b.x + b.w / 2, b.y + 9, "#ffffff", 1, "center"); }
  if (!prepTab && !prep.job && Math.floor(time * 3) % 2) { ctx.fillStyle = "#ffd23a"; ctx.fillRect(LB_INTEL.x + LB_INTEL.w - 6, LB_INTEL.y + 3, 3, 3); }   // a job is still open
  prBox(LB_GO.x, LB_GO.y, LB_GO.w, LB_GO.h, "#102a36", "#52e6ff"); text("LAUNCH", LB_GO.x + LB_GO.w / 2, LB_GO.y + 6, "#62eaff", 2, "center");
}
function drawPrep(p) {
  const h = prepShip(), pick = abilityPick(h), A = prepAbility(), cost = prepCost(), left = prep.take - cost;
  ctx.fillStyle = "rgba(3,7,18,0.98)"; ctx.fillRect(2, 8, W - 4, 246);
  prBox(5, 8, 230, 18, "#081522", "#2b7892");
  text("LAUNCH BAY: " + h.name, 12, 15, "#62eaff");
  prCurIcon(222, 12); text("VAULT " + prBankN, 218, 15, PROG.curCol, 1, "right");
  if (prepTab) { drawPrepIntel(); drawPrepButtons(); return; }
  const ids = abilityChoices(h), cards = prepCards(h), show = abilityById(ids.includes(prepShow) ? prepShow : pick);
  text(ids.length > 1 ? "PICK ONE ABILITY FOR THIS RUN" : "THIS SHIP'S ABILITY", 9, 31, "#62eaff");
  ids.forEach((id, i) => {
    const b = LB_CARD(i, cards), a = abilityById(id), on = id === pick, open = abilityOpen(id, h), few = cards <= 6;
    prBox(b.x, b.y, b.w, b.h, on ? "#102a36" : open ? "#0b1422" : "#0c0c12", on ? "#52e6ff" : a.id === show.id ? "#8ea9c4" : open ? "#29445a" : "#2a2a36");
    if (few) prIcon(a.icon, b.x + 8, b.y + 8, on ? "#ffd27a" : open ? "#8290a0" : "#444455");
    text(few ? a.name : a.label, b.x + (few ? 16 : 4), b.y + (few ? 6 : 3), on ? "#ffffff" : open ? "#b8c4d0" : "#666677");
    text(open ? (abilityEnergyEnabled(a)?(abilityEnergyCost(a)/1000)+"K EU":usePrice(a) + " A USE") : "RANK " + a.rank, b.x + (few ? 5 : 4), b.y + b.h - (few ? 9 : 7), open ? PROG.curCol : "#a58cff");
    if (on && few && ids.length > 1) text("PICKED", b.x + b.w - 4, b.y + b.h - 9, "#62eaff", 1, "right");
  });
  if (cards > ids.length) {
    const b = LB_CARD(ids.length, cards), other = allyChoices(h).some(id => id !== allyPick(h) && allyOpen(id, h));
    prBox(b.x, b.y, b.w, b.h, "#0f2418", other ? "#5dff8a" : "#2c5a3c");
    const few = cards <= 6, al = shipWingman(h);
    if (few) prIcon("wing", b.x + 8, b.y + 8, "#5dff8a");
    text(few ? al.name : al.name.replace(/ WINGMAN$/, ""), b.x + (few ? 16 : 4), b.y + (few ? 6 : 3), "#ffffff");
    text(few || !other ? "ALLY" : "SWAP ALLY", b.x + (few ? 5 : 4), b.y + b.h - (few ? 9 : 7), "#8fd4a4");
    if (few && other) text("SWAP", b.x + b.w - 4, b.y + b.h - 9, "#5dff8a", 1, "right");
  }
  wrapText([(cards > 6 ? show.name + ": " : "") + abilityText(show).desc], 56).slice(0, 1).forEach(l => text(l, 9, cards > 3 ? 94 : 78, show.id === pick ? "#cfe0ee" : "#9aa4b0"));
  text("BUY BEFORE YOU LAUNCH", 9, 104, "#62eaff");
  text(prep.lives + prep.uses + " OF " + LOAD.perLaunch + " ITEMS", 231, 104, "#8ea9c4", 1, "right");
  const can = k => !prepBlock({ ...prep, [k]: prep[k] + 1 });
  drawPrepRow(0, "EXTRA SHIP", prep.lives < LOAD.lifePrices.length ? lifePrice(prep.lives) + " " + CURRENCY : "NONE LEFT", "+" + prep.lives, prep.lives > 0, can("lives"), prep.lives ? "#ffffff" : "#6b7280");
  if(abilityEnergyEnabled(A)){
    const b=LB_ROW(1);
    prBox(b.x,b.y,b.w,b.h,"#0b1422","#29445a");
    text(A.name+" / "+abilityEnergyCost(A)/1000+"K EU",b.x+6,b.y+6,"#ffffff");
    text("RECHARGES FROM SHIP ENERGY",b.x+6,b.y+15,"#8ea9c4");
  } else drawPrepRow(1, A.name.slice(0, 18) + " USE", usePrice(A) + " " + CURRENCY + " OR " + coreNeed(A) + (coreNeed(A) > 1 ? " CORES" : " CORE") + ", " + LOAD.freeUses + " FREE", "+" + prep.uses, prep.uses > 0, can("uses"), prep.uses ? "#ffffff" : "#6b7280");
  drawPrepRow(2, "WITHDRAW " + CURRENCY, "UP TO " + LOAD.withdraw + " FROM THE VAULT", prep.take, prep.take > cost, prep.take < prepMost(), prep.take ? PROG.curCol : "#6b7280");
  if (prMsgT > 0) text(prMsg, W / 2, 208, "#ffb43a", 1, "center");
  else {
    text(prep.take ? "SPENT " + cost + ", " + left + " RIDES WITH YOU" : "THIS LAUNCH COSTS NOTHING", W / 2, 204, "#ffffff", 1, "center");
    text(left ? "WHAT YOU CARRY IS LOST IF YOU DIE" : "WITHDRAW MORE TO SPEND AT THE DEPOTS", W / 2, 213, left ? "#ff9a6a" : "#8ea9c4", 1, "center");
  }
  drawPrepButtons();
}
