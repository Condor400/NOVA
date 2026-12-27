"use strict";
/* NOVA: the LAUNCH BAY
   The screen between LAUNCH and the first wave. You pick the one ability you fly with, withdraw iridium from the
   vault and buy your first items. What you withdraw and don't spend rides along in the purse, and is lost with it.
   Prices and limits: CFG.loadout and abilities[].price in data/config.js. startGame(order) applies the order. */

const LOAD = CFG.loadout;
let prepOpen = false;
let prep = { lives: 0, uses: 0, take: 0 };   // extra ships and ability uses in the order, iridium withdrawn

// ---------- prices, shared with the Supply Depot ----------
// n: how many extra ships this run has already bought
const lifePrice = n => LOAD.lifePrices[Math.min(n, LOAD.lifePrices.length - 1)];
const usePrice = A => (A && A.price) || LOAD.usePrice;

// ---------- the order ----------
const prepShip = () => SHIPS.find(h => h.id === prShop.s2) || SHIPS[0];
const prepAbility = () => abilityById(abilityPick(prepShip()));
const prepStats = () => computeStats(shipBuild(prepShip()));
const prepCost = (o = prep) => { let c = o.uses * usePrice(prepAbility()); for (let k = 0; k < o.lives; k++) c += lifePrice(k); return c; };
const prepMost = () => Math.min(LOAD.withdraw, prBankN);
// why an order can't be placed ("" if it can)
function prepBlock(o) {
  if (o.lives + o.uses > LOAD.perShop) return "ONLY " + LOAD.perShop + " ITEMS BEFORE LAUNCH";
  if (o.lives > LOAD.lifePrices.length || START_LIVES + prepStats().extraLives + o.lives > MAX_LIVES) return "NO ROOM FOR MORE SHIPS";
  if (LOAD.freeUses + o.uses > prepStats().useMax) return "THIS SHIP HOLDS " + prepStats().useMax + " USES";
  if (prepCost(o) > prBankN) return "THE VAULT HOLDS " + prBankN + " " + CURRENCY;
  if (prepCost(o) > LOAD.withdraw) return "YOU CAN WITHDRAW " + LOAD.withdraw + " AT MOST";
  return "";
}
function openPrep() {
  prep = { lives: 0, uses: 0, take: 0 };
  prepOpen = true; prMsgT = 0; beep(880);
}
// put n more of an item in the order (or take it out); the withdrawal grows to cover it
function prepAdd(what, n) {
  const o = { ...prep, [what]: Math.max(0, prep[what] + n) }, why = n > 0 ? prepBlock(o) : "";
  if (why) { prSay(why); beep(160, 0.1); return; }
  if (o[what] === prep[what]) return;
  const spare = prep.take - prepCost();
  prep = o; prep.take = Math.min(prepMost(), prepCost() + spare);
  prMsgT = 0; beep(n > 0 ? 988 : 520, 0.06);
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
  const h = prepShip();
  if (abilityPick(h) === id) return;
  prShop.ab[h.id] = id; prSave();
  prep = { lives: prep.lives, uses: 0, take: 0 };      // the other ability has its own price
  prep.take = prepCost(); beep(1180);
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
  for (let k = 0; k < o.uses; k++) { pay({ gems: usePrice(A), from: "purse" }, "charge"); statDepot("charge", usePrice(A)); statAbility(0, 2); }
  if (o.lives || o.uses) pilotEvent("spend", prepCost(o));
}

// ---------- the screen (240 x 256) ----------
const LB_CARD = i => ({ x: 8 + i * 114, y: 40, w: 110, h: 58 });
const LB_ROW = i => ({ x: 8, y: 113 + i * 29, w: 224, h: 26 });
const LB_LESS = i => ({ x: 130, y: LB_ROW(i).y + 1, w: 36, h: 24 }), LB_MORE = i => ({ x: 194, y: LB_ROW(i).y + 1, w: 36, h: 24 });
const LB_BACK = { x: 8, y: 226, w: 74, h: 22 }, LB_GO = { x: 88, y: 226, w: 144, h: 22 };
const LB_ITEMS = ["lives", "uses"];
function prepTap(q) {
  if (prIn(q, LB_BACK)) { prepOpen = false; beep(660); return; }
  if (prIn(q, LB_GO)) { const o = { ...prep }; prepOpen = hangarOpen = yardOpen = pilotOpen = false; startGame(o); return; }
  shipAbilityIds(prepShip()).forEach((id, i) => { if (prIn(q, LB_CARD(i))) prepPick(id); });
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
function drawPrep(p) {
  const h = prepShip(), pick = abilityPick(h), A = prepAbility(), cost = prepCost(), left = prep.take - cost;
  ctx.fillStyle = "rgba(3,7,18,0.98)"; ctx.fillRect(2, 8, W - 4, 246);
  prBox(5, 8, 230, 18, "#081522", "#2b7892");
  text("LAUNCH BAY: " + h.name, 12, 15, "#62eaff");
  prCurIcon(222, 12); text("VAULT " + prBankN, 218, 15, PROG.curCol, 1, "right");
  text("PICK ONE ABILITY FOR THIS RUN", 9, 31, "#62eaff");
  shipAbilityIds(h).forEach((id, i) => {
    const b = LB_CARD(i), a = abilityById(id), on = id === pick;
    prBox(b.x, b.y, b.w, b.h, on ? "#102a36" : "#0b1422", on ? "#52e6ff" : "#29445a");
    prIcon(a.icon, b.x + 9, b.y + 9, on ? "#ffd27a" : "#6b7a90");
    text(a.name, b.x + 18, b.y + 6, on ? "#ffffff" : "#9aa4b0");
    wrapText([abilityText(a).desc], 25).slice(0, 4).forEach((l, k) => text(l, b.x + 5, b.y + 18 + k * 7, on ? "#cfe0ee" : "#8290a0"));
    text(usePrice(a) + " A USE", b.x + 5, b.y + 49, PROG.curCol); if (on) text("PICKED", b.x + b.w - 5, b.y + 49, "#62eaff", 1, "right");
  });
  text("BUY BEFORE YOU LAUNCH", 9, 104, "#62eaff");
  text(prep.lives + prep.uses + " OF " + LOAD.perShop + " ITEMS", 231, 104, "#8ea9c4", 1, "right");
  const can = k => !prepBlock({ ...prep, [k]: prep[k] + 1 });
  drawPrepRow(0, "EXTRA SHIP", prep.lives < LOAD.lifePrices.length ? lifePrice(prep.lives) + " " + CURRENCY : "NONE LEFT", "+" + prep.lives, prep.lives > 0, can("lives"), prep.lives ? "#ffffff" : "#6b7280");
  drawPrepRow(1, A.name.slice(0, 18) + " USE", usePrice(A) + " " + CURRENCY + ", " + LOAD.freeUses + " IS FREE", "+" + prep.uses, prep.uses > 0, can("uses"), prep.uses ? "#ffffff" : "#6b7280");
  drawPrepRow(2, "WITHDRAW " + CURRENCY, "UP TO " + LOAD.withdraw + " FROM THE VAULT", prep.take, prep.take > cost, prep.take < prepMost(), prep.take ? PROG.curCol : "#6b7280");
  if (prMsgT > 0) text(prMsg, W / 2, 208, "#ffb43a", 1, "center");
  else {
    text(prep.take ? "SPENT " + cost + ", " + left + " RIDES WITH YOU" : "THIS LAUNCH COSTS NOTHING", W / 2, 204, "#ffffff", 1, "center");
    text(left ? "WHAT YOU CARRY IS LOST IF YOU DIE" : "WITHDRAW MORE TO SPEND AT THE DEPOTS", W / 2, 213, left ? "#ff9a6a" : "#8ea9c4", 1, "center");
  }
  prBox(LB_BACK.x, LB_BACK.y, LB_BACK.w, LB_BACK.h, "#0b1422", "#527087"); text("BACK", LB_BACK.x + LB_BACK.w / 2, LB_BACK.y + 9, "#ffffff", 1, "center");
  prBox(LB_GO.x, LB_GO.y, LB_GO.w, LB_GO.h, "#102a36", "#52e6ff"); text("LAUNCH", LB_GO.x + LB_GO.w / 2, LB_GO.y + 6, "#62eaff", 2, "center");
}
