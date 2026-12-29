"use strict";
/* NOVA: the economy (b40, Connor, Dec 17 2026)
   Iridium is the one currency ("gems" in the code; the name shown is CURRENCY in data/config/game.js). Nova Shards are gone and score no longer pays.
   - PURSE (gemPurse, game/depot.js): iridium found in this run. At risk: game over or
     quitting loses the whole purse. Only purse iridium pay for run upgrades at the depot.
   - VAULT (prBankN, saved in arcade.<id>.vault): banked iridium. Safe forever. Pays the
     Hangar (and later the hub's vendors). A run can take some of it along: withdraw() before a launch (game/prep.js).
   - BANK at the depot after the expedition moves purse iridium to the vault.
   - THE HAUL: iridium picked up past the expedition counts CFG.expedition.haul times when
     the last boss is beaten (goHome in game/expedition.js).
   Everything that earns or spends iridium goes through earn() / pay() / bank() / losePurse(),
   and every shop is a VENDOR (VENDORS below): a list of offers with prices and the pocket
   they pay from. Today the menu pages and the depot screen show them; a later flyable hub
   can open the same vendors as kiosks with vendorOpen(id). econEvent() tells listeners
   (run stats, medals, a future hub display) about all of it that moves. */

let haulGems = 0;                   // iridium picked up past the expedition (sectors 16 to 30) this run
let gemFlow = [0, 0, 0, 0];
let lostParts = 0;                  // parts lost with the purse at the last game over / quit         // this run: iridium earned, spent, banked (into the vault, after bonuses), lost
const econListeners = [];
function onEcon(fn) { econListeners.push(fn); }
function econEvent(type, data) { for (const f of econListeners) { try { f(type, data || {}); } catch (e) {} } }

// ---------- the wallet ----------
const purseGems = () => gemPurse;
const vaultGems = () => prBankN;
function econRunStart() { haulGems = 0; gemDrawn = [0, 0]; gemFlow = [0, 0, 0, 0]; pursePart = []; crateLog = []; }
// iridium paid out: to the purse (at risk, the default) or straight into the vault (rank-ups, challenges)
function earn(n, src, to = "purse") {
  n = Math.floor(n);
  if (!(n > 0)) return 0;
  if (to === "vault") { prBankN += n; prSave(); }
  else {
    const before = gemPurse;
    gemPurse += n; gemFlow[0] += n;
    if (isDeep(wave)) haulGems += n;
    if (before < PILOT.hoard && gemPurse >= PILOT.hoard) medal("hoard");
  }
  econEvent("earn", { n, src, to });
  return n;
}
// price: { gems, from: "purse" | "vault" }
function canPay(price) { return (price.from === "vault" ? prBankN : gemPurse) >= (price.gems | 0); }
function pay(price, what) {
  const n = price.gems | 0;
  if (!canPay(price)) return false;
  if (price.from === "vault") { prBankN -= n; prSave(); }
  else { gemPurse -= n; gemFlow[1] += n; }
  econEvent("spend", { n, from: price.from, what });
  return true;
}
// a launch, or the depot with the bank, takes n vault iridium along: into the purse, at risk
let gemDrawn = [0, 0];              // withdrawn after a wave and still aboard: [the wave, how much]
const drawnHere = () => gemDrawn[0] === wave ? gemDrawn[1] : 0;
function withdraw(n) {
  n = Math.min(Math.floor(n), prBankN);
  if (!(n > 0)) return 0;
  prBankN -= n; gemPurse += n; prSave();
  if (canBank()) gemDrawn = [wave, drawnHere() + n];
  econEvent("withdraw", { n });
  return n;
}
// what winning the game adds: the iridium picked up on the way that you still carry, CFG.expedition.haul - 1 times over
const haulExtra = () => Math.floor(Math.min(gemPurse, haulGems) * (EXPED.haul - 1));
// what banking n purse iridium would put in the vault. What you withdrew at this same stop goes back without a bonus
const bankValue = n => { const back = clamp(n, 0, drawnHere()); return back + Math.floor(Math.max(0, n - back) * (1 + S().bankBonus) + 1e-6); };
// BANK: purse -> vault, with extra iridium on top. Returns the iridium added to the vault.
function bank(n, extra = 0) {
  n = Math.min(Math.floor(n), gemPurse);
  if (pursePart.length) bankParts();            // b41: every BANK also banks all the parts you carry
  if (n <= 0) return 0;
  const got = bankValue(n + extra), back = Math.min(n, drawnHere());
  gemPurse -= n; prBankN += got; gemFlow[2] += got;
  if (back) gemDrawn = [wave, drawnHere() - back];
  prSave(); statCoins(got - back);
  econEvent("bank", { n, got });
  return got;
}
// game over or quit: the purse is lost. Returns how much.
function losePurse(why) {
  const n = gemPurse;
  lostParts = loseParts() + depotPartsLose();
  gemPurse = 0; gemFlow[3] += n; haulGems = 0;
  if (n > 0 || lostParts) econEvent("lose", { n, why, parts: lostParts });
  return n;
}

// ---------- vendors ----------
// where the player is: which vendors can open here ("hub" comes with the flyable hub)
const econPlace = () => depot && depotOpen ? "depot" : state === "title" ? "menu" : "run";
// offer: { id, label, desc, icon, price: { gems, from }, why ("" = can buy), buy() }
const VENDORS = {
  hangar: {
    name: "NOVA FLEET", pocket: "vault", where: ["menu", "hub"],
    open: () => openHangar(),
    // owned frames: EQUIP; a READY blueprint: ASSEMBLE; fabricate offers per missing part
    offers: () => SHIPS.flatMap((h, i) => shipOwned(h.id)
      ? [{ id: h.id, label: h.name, desc: shipLine(h), icon: h.sprite, price: { gems: 0, from: "vault" }, why: prShop.s2 === h.id ? "ACTIVE" : "", buy: () => hangarPick(i) }]
      : h.unlock ? [{ id: "frame." + h.id, label: "UNLOCK " + h.name, desc: shipLine(h), icon: h.sprite, price: { gems: h.unlock.price, from: "vault" }, why: frameBlock(h), buy: () => frameTake(h) }]
      : [{ id: "assemble." + h.id, label: "ASSEMBLE " + h.name, desc: partsOf(h.id).length + "/" + blueprint(h.id).length + " PARTS", price: { gems: assembleCost(h.id), from: "vault" },
           why: shipState(h.id) !== "ready" ? "PARTS MISSING" : prBankN < assembleCost(h.id) ? "NEED " + assembleCost(h.id) + " " + CURRENCY : "", buy: () => assemble(h.id) },
         ...blueprint(h.id).filter(p => !hasPart(h.id, p.id) && fabCost(h.id, p.id)).map(p => ({ id: "fab." + h.id + "." + p.id, label: "FABRICATE " + p.name, desc: h.name, icon: p.icon,
           price: { gems: fabCost(h.id, p.id).gems, from: "vault" }, why: prBankN < fabCost(h.id, p.id).gems ? "NEED " + fabCost(h.id, p.id).gems + " " + CURRENCY : "", buy: () => fabricate(h.id, p.id, "gems") }))]),
  },
  depot: {
    name: "SUPPLY DEPOT", pocket: "purse", where: ["depot"],
    open: null,                                  // you dock with the station (game/depot.js)
    offers: () => [
      ...depotServices().concat(depotGear()).map(it => ({ id: it.id, label: it.name, desc: it.desc, price: { gems: depotCost(it), from: "purse" }, why: depotBlock(it), buy: () => depotBuy(it) })),
      ...[depot && depot.offer].filter(Boolean).map(o => ({ id: "broker." + o.part.ship + "." + o.part.part, label: brokerName(o), desc: "PARTS BROKER", price: { gems: brokerCost(), from: "purse" }, why: brokerBlock(o), buy: () => depotBroker(o) })),
      { id: "bank", label: "BANK ALL", desc: "PURSE TO VAULT", price: { gems: 0, from: "purse" }, why: !canBank() ? "NO BANK HERE" : gemPurse > 0 || pursePart.length ? "" : "NOTHING TO BANK", buy: () => depotBank(gemPurse) },
      { id: "withdraw", label: "WITHDRAW", desc: "VAULT TO PURSE", price: { gems: 0, from: "vault" }, why: depotTakeMost() ? "" : canBank() ? "NOTHING TO TAKE" : "NO BANK HERE", buy: () => depotTake(LOAD.withdraw) },
    ],
  },
};
// open a vendor where the player is now; false if it can't open here
function vendorOpen(id) {
  const v = VENDORS[id];
  if (!v || !v.open || !v.where.includes(econPlace())) return false;
  v.open(); return true;
}

// ---------- run stats: gm = [earned, spent, banked, lost, withdrawn from the vault] ----------
onEcon((type, d) => {
  if (!runSt) return;
  const g = runSt.gm || (runSt.gm = [0, 0, 0, 0, 0]);
  if (type === "earn" && d.to === "purse") { g[0] += d.n; statInto("gi", d.src, d.n); }
  else if (type === "earn") statInto("vi", d.src, d.n);
  else if (type === "spend" && d.from === "purse") g[1] += d.n;
  else if (type === "bank") g[2] += d.got;
  else if (type === "lose") g[3] += d.n;
  else if (type === "withdraw") g[4] = (g[4] | 0) + d.n;
});
onEcon(type => { if (runSt && (type === "bankParts" || type === "crate" || type === "broker")) runSt.cr = crateLog.map(r => r.slice(0, 4)); });

// ---------- salvage (b41): ships rebuilt from named parts (data/config/salvage.js) ----------
// Banked parts per ship: salv.parts[shipId] = [partId...]; the tracked blueprint: salv.track.
// Parts found this run ride in the purse (pursePart) until a BANK, and are lost with it. The depot after sector 15 banks them as you arrive (depotCrates in game/depot.js).
// A ship is BUILT once it is in prShop.own (assembled, or owned before b41: no refunds or removals).
const SALV_KEY = "arcade." + GAME_ID + ".salvage";
let salv = { parts: {}, track: "" };
let pursePart = [];                 // [[shipId, partId, source]...] found this run, not banked yet
let crateLog = [];                  // this run, for run stats: [source, shipId, partId, 0 not banked (lost) / 1 kept / 2 scrap]
function salvLoad() {
  salv = { parts: {}, track: "" };
  try {
    const s = JSON.parse(localStorage.getItem(SALV_KEY) || "{}");
    if (s && s.parts && typeof s.parts === "object")
      for (const id in s.parts) if (SALVAGE.ships[id] && Array.isArray(s.parts[id])) salv.parts[id] = [...new Set(s.parts[id].filter(p => salvPart(id, p)))];
    if (s && SALVAGE.ships[s.track]) salv.track = s.track;
  } catch (e) {}
}
function salvSave() { try { saveItem(SALV_KEY, JSON.stringify({ v: 1, parts: salv.parts, track: salv.track })); } catch (e) {} }
const blueprint = id => (SALVAGE.ships[id] || { parts: [] }).parts;
const salvPart = (id, part) => blueprint(id).find(p => p.id === part);
const partsOf = id => salv.parts[id] || [];
const hasPart = (id, part) => partsOf(id).includes(part);
const salvShips = () => SHIPS.filter(h => SALVAGE.ships[h.id]);
function shipState(id) {
  if (shipOwned(id)) return "built";
  const n = partsOf(id).length, need = blueprint(id).length;
  return !need ? "locked" : n >= need ? "ready" : n > 0 ? "salvaging" : "locked";
}
const shipClass = id => { const c = (SHIPS.find(h => h.id === id) || {}).cls; return c === "PROTOTYPE" || c === "FLAGSHIP" ? c : "FLEET"; };
const assembleCost = id => SALVAGE.assemble[shipClass(id)] | 0;
const fabCost = (id, part) => { const src = (salvPart(id, part) || {}).src; return src === "mission" ? null : SALVAGE.fabricate[src === "affinity" ? "affinity" : "any"]; };   // null: a dive mission's part can't be made
const missionsOf = id => SALVAGE.missions[id];      // frames whose parts are all dive missions (game/expedition.js)
// frames whose hull/engine can come from any crate
const poolShips = () => salvShips().filter(h => !shipOwned(h.id) && !missionsOf(h.id)).map(h => h.id);
function track(id) {
  salv.track = salv.track === id ? "" : (SALVAGE.ships[id] && !shipOwned(id) && !missionsOf(id) ? id : "");
  salvSave(); econEvent("track", { id: salv.track });
  return salv.track;
}
// what a crate from this source holds: { ship, part, src }
function rollCrate(srcId) {
  const S0 = SALVAGE.sources[srcId] || {}, open = poolShips();
  if (S0.ship && SALVAGE.ships[S0.ship] && Math.random() < SALVAGE.affinity) {
    const ps = blueprint(S0.ship).filter(p => p.src === "affinity");
    return { ship: S0.ship, part: pickOne(ps).id, src: srcId };
  }
  // the general pool: a hull or engine, half of them for the tracked frame
  const tr = salv.track && open.includes(salv.track) ? salv.track : "";
  const ship = tr && Math.random() < SALVAGE.trackShare ? tr : pickOne(open.length ? open : Object.keys(SALVAGE.ships).filter(id => !missionsOf(id)));
  return { ship, part: pickOne(blueprint(ship).filter(p => p.src === "any")).id, src: srcId };
}
const pickOne = a => a[Math.floor(Math.random() * a.length)];
// a crate pickup on the field (it floats and is collected like iridium; data/config/salvage.js crateLife)
function dropCrate(x, y, srcId, preset) {
  if (state !== "play" && state !== "dying") return null;
  const c = preset || rollCrate(srcId);
  const g = { x: wrapX(x), y: wrapY(y), vx: rnd(-18, 18), vy: rnd(-12, 18), life: SALVAGE.crateLife, crate: c };
  gems.push(g);
  return g;
}
// crates from a source: its count (and loop extras), or a chance
function dropCrates(srcId, x, y, opt = {}) {
  const S0 = SALVAGE.sources[srcId];
  if (!S0) return 0;
  if (S0.perfect && !opt.perfect) return 0;
  if (S0.chance != null && Math.random() >= S0.chance) return 0;
  const n = (S0.crates || 1) + (opt.loop ? S0.loopCrates | 0 : 0);
  for (let k = 0; k < n; k++) dropCrate(x + rnd(-10, 10), y + rnd(-6, 6), srcId);
  return n;
}
// the ship picks up a crate: its part goes into the purse
function carryPart(c) {
  pursePart.push([c.ship, c.part, c.src]);
  crateLog.push([c.src, c.ship, c.part, 0]);
  const P = salvPart(c.ship, c.part), H = SHIPS.find(h => h.id === c.ship);
  econEvent("crate", { ship: c.ship, part: c.part, src: c.src });
  return (P ? P.name : c.part) + (H ? " (" + H.name + ")" : "");
}
// BANK: purse parts onto their blueprints, or into scrap. Returns [{ ship, part, kept, scrap }]
function bankParts() {
  const out = [];
  for (const [ship, part] of pursePart) {
    const P = salvPart(ship, part);
    if (!P) continue;
    let kept = false, sc = 0;
    if (!shipOwned(ship) && !hasPart(ship, part)) { (salv.parts[ship] = salv.parts[ship] || []).push(part); kept = true; }
    else { sc = SALVAGE.scrap[P.src] | 0; prScrap += sc; }
    const L = crateLog.find(r => r[1] === ship && r[2] === part && r[3] === 0 && !r.done);
    if (L) { L[3] = kept ? 1 : 2; L.done = 1; }
    out.push({ ship, part, kept, scrap: sc });
  }
  pursePart = [];
  if (out.length) { salvSave(); prSave(); econEvent("bankParts", { parts: out }); }
  return out;
}
// b42: the depot PARTS BROKER: a missing hull or engine, for the tracked frame if it needs one,
// else any unbuilt frame. Returns { ship, part } or null when nothing qualifies.
function brokerRoll() {
  const need = id => blueprint(id).filter(p => p.src === "any" && !hasPart(id, p.id) && !brokerHeld(id, p.id));
  const open = poolShips().filter(id => need(id).length);
  if (!open.length) return null;
  const ship = salv.track && open.includes(salv.track) ? salv.track : pickOne(open);
  return { ship, part: pickOne(need(ship)).id };
}
const brokerCost = () => SALVAGE.broker.gems | 0;
const brokerName = o => { const P = salvPart(o.part.ship, o.part.part), H = SHIPS.find(h => h.id === o.part.ship); return (P ? P.name : o.part.part) + (H ? " (" + H.name + ")" : ""); };
function brokerBlock(o) {
  if (o.bought || brokerHeld(o.part.ship, o.part.part)) return "BOUGHT";
  if (shipOwned(o.part.ship) || hasPart(o.part.ship, o.part.part)) return "HAVE IT";
  if (gemPurse < brokerCost()) return "NEED " + brokerCost() + " " + CURRENCY;
  return "";
}
// a bought part waits in depotParts (game/depot.js) as "broker.ship.part" until the next finale is won
const brokerId = (ship, part) => "broker." + ship + "." + part;
const brokerHeld = (ship, part) => depotParts.some(r => !r[2] && r[0] === brokerId(ship, part));
// that id back to { ship, part }, or null
function brokerPart(id) { const [b, ship, part] = String(id).split("."); return b === "broker" && salvPart(ship, part) ? { ship, part } : null; }
function brokerBuy(o) {
  const why = brokerBlock(o);
  if (why) return why;
  const { ship, part } = o.part;
  if (!pay({ gems: brokerCost(), from: "purse" }, brokerId(ship, part))) return "NEED " + brokerCost() + " " + CURRENCY;
  o.bought = true; depotParts.push([brokerId(ship, part), wave, 0]); statDepotParts();
  crateLog.push(["broker", ship, part, 0]); econEvent("crate", { ship, part, src: "broker" });
  return "";
}
// the finale is won: onto the blueprint, or into scrap if it got there another way
function brokerKeep({ ship, part }) {
  const kept = !shipOwned(ship) && !hasPart(ship, part);
  if (kept) { (salv.parts[ship] = salv.parts[ship] || []).push(part); salvSave(); }
  else { prScrap += SALVAGE.scrap[salvPart(ship, part).src] | 0; prSave(); }
  let L = crateLog.find(r => r[0] === "broker" && r[1] === ship && r[2] === part && r[3] === 0);
  if (!L) crateLog.push(L = ["broker", ship, part, 0]);
  L[3] = kept ? 1 : 2; L.done = 1;
  if (kept) econEvent("broker", { ship, part }); else econEvent("crate", { ship, part, src: "broker" });
}
// game over / quit: the parts in the purse are lost too. Returns how many.
function loseParts() { const n = pursePart.length; pursePart = []; return n; }
// Hangar: make a missing part from scrap or vault iridium
function fabricate(id, part, payWith) {
  const P = salvPart(id, part), c = P && fabCost(id, part);
  if (!P || shipOwned(id) || hasPart(id, part)) return "";
  if (!c) return "MISSION ONLY";
  if (payWith === "scrap") { if (prScrap < c.scrap) return "NEED " + c.scrap + " SCRAP"; prScrap -= c.scrap; }
  else if (!pay({ gems: c.gems, from: "vault" }, "fab." + id + "." + part)) return "NEED " + c.gems + " " + CURRENCY;
  (salv.parts[id] = salv.parts[id] || []).push(part);
  salvSave(); prSave(); econEvent("fabricate", { id, part, payWith });
  return "OK";
}
// Hangar: all parts banked -> pay the assembly fee and the frame joins the fleet
function assemble(id) {
  if (shipState(id) !== "ready") return "PARTS MISSING";
  const c = assembleCost(id);
  if (!pay({ gems: c, from: "vault" }, "assemble." + id)) return "NEED " + c + " " + CURRENCY;
  prShop.own.push(id);
  if (salv.track === id) salv.track = "";
  salvSave(); prSave(); econEvent("assemble", { id });
  return "OK";
}
salvLoad();
