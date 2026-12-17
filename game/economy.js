"use strict";
/* NOVA: the economy (b40, Connor, Dec 17 2026)
   GEMS are the one currency. Nova Shards are gone and score no longer pays.
   - PURSE (gemPurse, game/depot.js): gems found in this run. At risk: game over or
     quitting loses the whole purse. Only purse gems pay for run upgrades at the depot.
   - VAULT (prBankN, saved in arcade.<id>.vault): banked gems. Safe forever. Pays the
     Armory and the Hangar (and later the hub's vendors). Vault gems never go into a run.
   - BANK at a Supply Depot moves purse gems to the vault.
   - HAUL: each depot you leave without banking adds ECO.haulStep to the next bank's
     multiplier (up to ECO.haulMax). Any bank resets it. Vault Interest (bankBonus) adds on top.
   Everything that earns or spends gems goes through earn() / pay() / bank() / losePurse(),
   and every shop is a VENDOR (VENDORS below): a list of offers with prices and the pocket
   they pay from. Today the menu pages and the depot screen show them; a later flyable hub
   can open the same vendors as kiosks with vendorOpen(id). econEvent() tells listeners
   (run stats, medals, a future hub display) about every gem that moves. */

let haulStops = 0;                  // depot stops left this run without banking
let gemFlow = [0, 0, 0, 0];         // this run: gems earned, spent, banked (into the vault, after bonuses), lost
const econListeners = [];
function onEcon(fn) { econListeners.push(fn); }
function econEvent(type, data) { for (const f of econListeners) { try { f(type, data || {}); } catch (e) {} } }

// ---------- the wallet ----------
const purseGems = () => gemPurse;
const vaultGems = () => prBankN;
function econRunStart() { haulStops = 0; gemFlow = [0, 0, 0, 0]; }
// gems paid out: to the purse (at risk, the default) or straight into the vault (rank-ups, challenges)
function earn(n, src, to = "purse") {
  n = Math.floor(n);
  if (!(n > 0)) return 0;
  if (to === "vault") { prBankN += n; prSave(); }
  else {
    const before = gemPurse;
    gemPurse += n; gemFlow[0] += n;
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
// HAUL multiplier for the next bank
const haulMult = () => Math.min(ECO.haulMax, 1 + ECO.haulStep * haulStops);
const haulText = () => "X" + (Math.round(haulMult() * 100) / 100);
// what banking n purse gems would put in the vault
const bankValue = n => Math.floor(Math.max(0, n) * haulMult() * (1 + S().bankBonus) + 1e-6);
// BANK: purse -> vault. Returns the gems added to the vault.
function bank(n) {
  n = Math.min(Math.floor(n), gemPurse);
  if (n <= 0) return 0;
  const got = bankValue(n), mult = haulMult();
  gemPurse -= n; prBankN += got; gemFlow[2] += got;
  haulStops = 0;
  if (depot) depot.banked = true;
  prSave(); statCoins(got);
  econEvent("bank", { n, got, mult });
  return got;
}
// leaving a depot: no bank at this stop raises the haul
function haulLeave(d) { if (d && !d.banked) haulStops++; }
// game over or quit: the purse is lost. Returns how many gems.
function losePurse(why) {
  const n = gemPurse;
  gemPurse = 0; gemFlow[3] += n; haulStops = 0;
  if (n > 0) econEvent("lose", { n, why });
  return n;
}

// ---------- vendors ----------
// where the player is: which vendors can open here ("hub" comes with the flyable hub)
const econPlace = () => depot && depotOpen ? "depot" : state === "title" ? "menu" : "run";
// offer: { id, label, desc, icon, price: { gems, from }, why ("" = can buy), buy() }
const VENDORS = {
  armory: {
    name: "NOVA ARMORY", pocket: "vault", where: ["menu", "hub"],
    open: () => prOpenShop(),
    offers: () => PROG.tracks.map((t, i) => ({ id: t.id, label: t.name, desc: t.desc, icon: t.icon,
      price: { gems: prCost(t), from: "vault" },
      why: tr(t.id) >= t.max ? "MAXED" : prTrackLocked(t) ? "RANK " + t.rank : prBankN < prCost(t) ? "NEED " + prCost(t) + " GEMS" : "",
      buy: () => prBuyTrack(i) })),
  },
  hangar: {
    name: "NOVA FLEET", pocket: "vault", where: ["menu", "hub"],
    open: () => openHangar(),
    offers: () => SHIPS.map((h, i) => ({ id: h.id, label: h.name, desc: h.lines.join(" "), icon: h.sprite,
      price: { gems: shipOwned(h.id) ? 0 : h.cost, from: "vault" },
      why: prShop.s2 === h.id ? "ACTIVE" : !shipOwned(h.id) && prBankN < h.cost ? "NEED " + h.cost + " GEMS" : "",
      buy: () => hangarPick(i) })),
  },
  depot: {
    name: "SUPPLY DEPOT", pocket: "purse", where: ["depot"],
    open: null,                                  // you dock with the station (game/depot.js)
    offers: () => [
      ...depotServices().map(it => ({ id: it.id, label: it.name, desc: it.desc, price: { gems: depotCost(it), from: "purse" }, why: depotBlock(it), buy: () => depotBuy(it) })),
      ...(depot ? depot.offer || [] : []).map(o => o.charm
        ? { id: "charm." + o.charm.id, label: o.charm.name, desc: o.charm.desc, icon: o.charm.icon, price: { gems: charmCost(o.charm), from: "purse" }, why: charmBlock(o.charm), buy: () => charmBuy(o.charm) }
        : { id: o.item.id, label: o.item.name, desc: o.item.desc, price: { gems: depotCost(o.item), from: "purse" }, why: depotBlock(o.item), buy: () => depotBuy(o.item) }),
      { id: "bank", label: "BANK ALL", desc: "PURSE TO VAULT " + haulText(), price: { gems: 0, from: "purse" }, why: gemPurse > 0 ? "" : "NO GEMS", buy: () => depotBank(gemPurse) },
    ],
  },
};
// open a vendor where the player is now; false if it can't open here
function vendorOpen(id) {
  const v = VENDORS[id];
  if (!v || !v.open || !v.where.includes(econPlace())) return false;
  v.open(); return true;
}

// ---------- run stats: gm = [earned, spent, banked, lost] ----------
onEcon((type, d) => {
  if (!runSt) return;
  const g = runSt.gm || (runSt.gm = [0, 0, 0, 0]);
  if (type === "earn" && d.to === "purse") g[0] += d.n;
  else if (type === "spend" && d.from === "purse") g[1] += d.n;
  else if (type === "bank") g[2] += d.got;
  else if (type === "lose") g[3] += d.n;
});
