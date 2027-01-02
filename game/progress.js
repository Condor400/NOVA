"use strict";
/* NOVA: progress
   The vault (banked iridium), Pilot Rank, saved progress, this run
   and the Nova Fleet hangar. Iridium moving in and out goes through
   game/economy.js (earn, pay, bank). */

// ---------- NOVA progression: vault iridium, Pilot Rank ----------
const PROG = {
  cur: ECO.currency, curIcon: "gem", curCol: "#6ffff0", rankName: ECO.rankName, unit: ECO.unit,
  lvAt: null, lvCol: VIOLET, goY: 126,
  get boons() { return ECO.levelUpBoonCards ? BOONS : []; },   // boon cards on level up (off: the ships carry their boons)
  warp: ECO.warp,                              // warp start: needs this Pilot Rank and a best wave this high
};

// ---------- RPG progress ----------
// b40: gems are the currency. They are earned in play into the run's purse and only
// kept once banked at a Supply Depot (game/economy.js); the vault buys
// Hangar frames.
// Every kill's XP also fills a permanent rank, which unlocks warp
// starts. Abilities come with the ship. In a run, XP levels give
// boon cards when ECO.levelUpBoonCards is on. Saves: arcade.<id>.vault / .shop / .rank
// (the old .bank key held Nova Shards: it is no longer read, no conversion).
const PR_RANK_BASE = ECO.rankBase, PR_RANK_STEP = ECO.rankStep;   // rank r needs BASE + STEP x r XP
const PR_BANK_KEY = "arcade." + GAME_ID + ".vault", PR_SHOP_KEY = "arcade." + GAME_ID + ".shop", PR_RANK_KEY = "arcade." + GAME_ID + ".rank";
const PR_RARITY = CFG.rarity;
if (typeof FONT === "object") {                       // two glyphs the font lacks
  FONT["%"] = FONT["%"] || "101001010100101";
  FONT[">"] = FONT[">"] || "100010001010100";
}
// 7x7 icons for boons and the currency (ICONS in data/sprites.js)
const PR_ICONS = ICONS;
function prIcon(name, cx, cy, col, sc = 1) {          // draw an icon centred on (cx, cy)
  const rows = PR_ICONS[name] || PR_ICONS.star;
  const x0 = Math.round(cx - 3.5 * sc), y0 = Math.round(cy - 3.5 * sc);
  const at = (x, y) => (rows[y] && rows[y][x]) || ".";
  const hi = mixHex(col, "#ffffff", 0.45), lo = mixHex(col, "#000000", 0.4);
  const colAt = (ch, x, y) => {
    if (ch === ".") return null;
    // 16-bit bevel: lit on top-left edges, shaded on bottom-right edges
    if (ch === "#") {
      const openTL = at(x, y - 1) === "." || at(x - 1, y) === ".", openBR = at(x, y + 1) === "." || at(x + 1, y) === ".";
      if (openTL && !openBR) return hi;
      if (openBR && !openTL) return lo;                // thin strokes keep the plain color
    }
    return ch === "w" ? "#ffffff" : col;
  };
  if (FINE > 1) { drawFineRows(ctx, "pr" + (PR_ICONS[name] ? name : "star") + col, rows, colAt, x0, y0, sc); return; }
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
    const c = colAt(rows[y][x], x, y);
    if (c) { ctx.fillStyle = c; ctx.fillRect(x0 + x * sc, y0 + y * sc, sc, sc); }
  }
}
function prBox(x, y, w, h, fill, edge) {
  if (FINE > 1) { fineBox(ctx, x, y, w, h, fill, edge); return; }
  ctx.fillStyle = edge; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
}
const prIn = (q, b) => q.x >= b.x && q.x < b.x + b.w && q.y >= b.y && q.y < b.y + b.h;

// ----- saved progress -----
let prBankN = 0, prScrap = 0, prShop = null, prRankXP = 0, prBest = 0;   // prScrap: salvage scrap (b41)
function prLoad() {
  try { const v = JSON.parse(localStorage.getItem(PR_BANK_KEY) || "{}"), n = v && Number(v.gems); prBankN = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; prScrap = Math.max(0, (v && v.scrap) | 0); } catch (e) { prBankN = 0; prScrap = 0; }
  prShop = { own: [], up: {}, ab: {}, al: {}, ally: {}, bolts: {}, bolt: {}, s2: SHIPS[0].id, warp: 0 };   // up: { ship id: [ship upgrade ids] }, ab: { ship id: ability id picked in the LAUNCH BAY }, al: { ship id: [ally ids unlocked] }, ally: { ship id: ally id picked }, bolts: { ally id: [bolt ids bought] }, bolt: { ally id: bolt id picked }
  try {
    const s = JSON.parse(localStorage.getItem(PR_SHOP_KEY) || "{}");
    if (s && typeof s === "object") {
      if (Array.isArray(s.own)) prShop.own = s.own.filter(id => SHIP_IDS.includes(id));
      for (const h of SHIPS) {
        const a = s.up && s.up[h.id], had = Array.isArray(a) ? upgradesFor(h).map(u => u.id).filter(id => a.includes(id)) : [];
        if (had.length) prShop.up[h.id] = had;
        if (s.ab && (h.abilities || []).includes(s.ab[h.id])) prShop.ab[h.id] = s.ab[h.id];
        const more = (h.allies || []).map(q => q.id), got = s.al && Array.isArray(s.al[h.id]) ? more.filter(id => s.al[h.id].includes(id)) : [];
        if (got.length) prShop.al[h.id] = got;
        if (s.ally && more.includes(s.ally[h.id])) prShop.ally[h.id] = s.ally[h.id];
      }
      for (const id in ALLIES.bolts) {
        const all = ALLIES.bolts[id].map(b => b.id), got = s.bolts && Array.isArray(s.bolts[id]) ? all.filter(b => s.bolts[id].includes(b)) : [];
        if (got.length) prShop.bolts[id] = got;
        if (s.bolt && all.includes(s.bolt[id])) prShop.bolt[id] = s.bolt[id];
      }
      if (shipOwned(s.s2)) prShop.s2 = s.s2;            // s2: the ship you fly
      prShop.warp = clamp(s.warp | 0, 0, PROG.warp.length);
    }
  } catch (e) {}
  try { const r = JSON.parse(localStorage.getItem(PR_RANK_KEY) || "{}"); prRankXP = r && Number.isFinite(r.xp) ? Math.max(0, Math.floor(r.xp)) : 0; prBest = r && Number.isFinite(r.best) ? Math.max(0, r.best | 0) : 0; } catch (e) {}
}
function prSave() {
  try { saveItem(PR_BANK_KEY, JSON.stringify({ v: 1, gems: Math.floor(prBankN), scrap: Math.floor(prScrap) })); } catch (e) {}
  try { saveItem(PR_SHOP_KEY, JSON.stringify(prShop)); } catch (e) {}
  try { saveItem(PR_RANK_KEY, JSON.stringify({ xp: Math.floor(prRankXP), best: prBest })); } catch (e) {}
  if (typeof psSoon === "function") psSoon();
}
prLoad();

// Standalone build: progression is saved locally on this device.
function psSoon() {}
function prRankInfo(xp = prRankXP) {                  // { rank, into, need }
  let r = 1, left = xp;
  while (left >= PR_RANK_BASE + PR_RANK_STEP * r) { left -= PR_RANK_BASE + PR_RANK_STEP * r; r++; }
  return { rank: r, into: left, need: PR_RANK_BASE + PR_RANK_STEP * r };
}
const prRank = () => prRankInfo().rank;
function prUnlocks() {
  const flown = new Set(SHIPS.flatMap(shipAbilityIds));
  const u = [...PROG.warp.map(w => ({ rank: w.rank, text: "WARP START: " + startName(w.wave) })),
    ...ABILITIES.filter(a => a.rank && flown.has(a.id)).map(a => ({ rank: a.rank, text: "ABILITY " + a.name }))];
  return u.sort((a, b) => a.rank - b.rank);
}
const prNextUnlock = () => prUnlocks().find(u => u.rank > prRank());
// what the game reads
// the abilities a ship can swap in (ships[].abilities in data/config/ships.js), and the one it has from the start
const shipAbilityIds = h => ((h || {}).abilities || []).filter(id => ABILITIES.some(a => a.id === id));
const abilityStarter = h => (h || {}).starter || CFG.loadout.starter;
const abilityById = id => ABILITIES.find(a => a.id === id) || { id, name: String(id).toUpperCase(), label: String(id).toUpperCase() };
// what ship h can fly with: its starter, then the ones its Pilot Rank opens
const abilityChoices = h => [...new Set([abilityStarter(h), ...shipAbilityIds(h)])];
const abilityOpen = (id, h) => id === abilityStarter(h) || prRank() >= (abilityById(id).rank | 0);
// its abilities in a few words, for the Hangar
const abilityLine = h => { const n = abilityChoices(h).length; return n > 1 ? n + " ABILITIES" : abilityById(abilityStarter(h)).name; };
// the one picked for ship h in the LAUNCH BAY (the starter until you pick), and the one this run flies with
const abilityPick = h => { const id = prShop.ab[h.id]; return abilityChoices(h).includes(id) && abilityOpen(id, h) ? id : abilityStarter(h); };
const runAbility = () => { const h = hullNow(); return state !== "title" && abilityChoices(h).includes(prRun.ab) ? prRun.ab : abilityPick(h); };
// the ship's ally, called with its own button: ships[].wingman, or one of ships[].allies once you have unlocked and picked it
let allyTry = false;               // developer menu: every ally a ship can have is unlocked, at its top rank and with every bolt (never saved)
const wingById = id => ABILITIES.find(a => a.id === id && a.type === "wing") || null;
const allyChoices = h => [h.wingman, ...(h.allies || []).map(q => q.id)].filter(wingById);
// unlocked once, for every ship that can have it: with iridium, or by winning a ship part (still counts once that ship is built)
const allyOpen = (id, h) => id === h.wingman || allyTry || Object.values(prShop.al).some(a => a.includes(id)) || (h.allies || []).some(q => q.id === id && q.part && (hasPart(...q.part) || shipOwned(q.part[0])));
const allyPick = h => { const id = prShop.ally[h.id]; return allyChoices(h).includes(id) && allyOpen(id, h) ? id : h.wingman; };
const shipWingman = h => h ? wingById(allyPick(h)) : null;
// a ship you unlock with iridium once another is built (ships[].unlock): why it can't be done now ("" if it can), and doing it
function frameBlock(h) {
  if (!h.unlock || shipOwned(h.id)) return "";
  if (!shipOwned(h.unlock.ship)) return "BUILD " + SHIPS.find(s => s.id === h.unlock.ship).name;
  return canPay({ gems: h.unlock.price, from: "vault" }) ? "" : "NEEDS " + h.unlock.price + " " + CURRENCY;
}
function frameTake(h) {
  const why = frameBlock(h);
  if (why || shipOwned(h.id)) return why;
  prShop.own.push(h.id);
  pay({ gems: h.unlock.price, from: "vault" }, "frame." + h.id);          // saves both
  statMile("ship", h.id, "unlocked"); statsDirty();
  return "";
}
// where a ship you don't have stands, in a few words
const frameState = h => h.unlock ? "UNLOCK: " + (shipOwned(h.unlock.ship) ? h.unlock.price + " " + CURRENCY : SHIPS.find(s => s.id === h.unlock.ship).name + " FIRST") : "PARTS " + partsOf(h.id).length + "/" + blueprint(h.id).length;
// the one this run flies with
const runAlly = () => { const h = hullNow(); return state !== "title" && allyChoices(h).includes(prRun.al) ? wingById(prRun.al) : shipWingman(h); };
// pick an ally, or unlock it first. Returns why it can't be done ("" once it is)
function allyBlock(h, id) {
  const q = (h.allies || []).find(q => q.id === id);
  if (allyOpen(id, h) || !q) return "";
  if (q.part) return "WIN THE " + salvPart(...q.part).name;
  if (!shipOwned(q.ship)) return "BUILD " + SHIPS.find(s => s.id === q.ship).name;
  return canPay({ gems: q.price, from: "vault" }) ? "" : "NEEDS " + q.price + " " + CURRENCY;
}
function allyTake(h, id) {
  const why = allyBlock(h, id);
  if (why) return why;
  if (!allyOpen(id, h)) {
    prShop.al[h.id] = [...(prShop.al[h.id] || []), id];
    pay({ gems: h.allies.find(q => q.id === id).price, from: "vault" }, "ally." + id);
  }
  prShop.ally[h.id] = id; prSave();
  return "";
}

// ----- this run -----
let prRun = { boons: {}, s2: "", feat: 0, banked: 0, bonus: 0, xp: 0, level: 1, lvXP: 0, pending: 0, rerolls: ECO.rerolls, lvFlash: 0 };
let prChoice = null, prMsg = "", prMsg2 = "", prMsgT = 0, prResuming = false, prLastGain = 0;
const prLvNeed = lv => 10 + 6 * lv + lv * lv;
// call from startGame (after the game has reset itself). Returns the warp entry, or null.
function prStart() {
  prRun = { boons: {}, s2: prShop.s2, feat: 0, banked: 0, bonus: 0, xp: 0, level: 1, lvXP: 0, pending: 0, rerolls: ECO.rerolls, lvFlash: 0 };
  if (!shipOwned(prRun.s2)) prRun.s2 = SHIPS[0].id;
  prRun.fit = testFly && testFly.fit || yardFit(prRun.s2);
  prRun.orb = !prRun.fit ? null : testFly && testFly.orbs || yardOrbs(prRun.s2);
  prRun.ab = abilityPick(SHIPS.find(h => h.id === prRun.s2)); prRun.al = testFly && testFly.ally ? testFly.ally.id : allyPick(SHIPS.find(h => h.id === prRun.s2));
  prChoice = null; prLastGain = 0;
  if (prResuming) { prResuming = false; return null; }
  const w = prShop.warp > 0 ? PROG.warp[prShop.warp - 1] : null;
  if (!w || !prWarpOpen(w)) return null;
  prRun.bonus = w.bonus; prRun.pending = 1;            // one free boon card before the first wave (when cards are on)
  return w;
}
const prWarpOpen = w => prRank() >= w.rank && prBest >= w.best;
// a kill (or anything that gives XP): fills the run level and the permanent rank
function prXP(n, src = "kill") {
  if (state === "title" || testFly || n <= 0) return;
  prRun.xp += n; prRankXP += n; prRun.lvXP += n; statInto("xb", src, n);
  pilotXP(n);                                         // ship mastery and named ranks (game/pilot.js)
  while (prRun.lvXP >= prLvNeed(prRun.level)) {
    prRun.lvXP -= prLvNeed(prRun.level); prRun.level++; prRun.pending++; prRun.lvFlash = 2;
    beep(1320, 0.08);
  }
}
function prWaveReached(w) { if (w > prBest) { prBest = w; prSave(); } }
// game over: the purse is lost (b40, Connor: bank it or lose it). prLastGain = iridium lost, for the screen.
function prGameOver(w) { prWaveReached(w); prLastGain = losePurse("dead"); prSave(); }
const lostText = () => [prLastGain > 0 ? prLastGain + " " + CURRENCY : "", lostParts ? lostParts + (lostParts > 1 ? " PARTS" : " PART") : ""].filter(Boolean).join(" AND ");
// the loadout a run starts with, for run stats
function prStatLoadout(warp) {
  const nm = (list, id) => ((list || []).find(a => a.id === id) || { name: id }).name;
  return ["ABILITY " + nm(ABILITIES, runAbility()), ...[runAlly()].filter(Boolean).map(A => "ALLY " + A.name), "SHIP " + nm(SHIPS, prRun.s2),
    ...Object.values(shipFit(hullNow()) || {}).map(([id]) => "PART " + fitName(FIT_PART[id])),
    ...ownedUpgrades(hullNow()).map(id => "UPGRADE " + nm(SHIP_UPGRADES, id)),
    ...(warp ? ["WARP " + warp.wave] : []), "RANK " + prRank()];
}
// the run's loadout as ids, for the run stats (game/core.js): read after the ship has launched
function prStatMeta(warp) {
  const st = S(), stats = {};
  for (const id of STAT_IDS) { const v = st[id]; if (typeof v === "number") stats[id] = Math.round(v * 1000) / 1000; }
  let mast = 0; try { mast = masteryLv(prRun.s2); } catch (e) {}
  return { ship: prRun.s2, ab: [runAbility() || "", (runAlly() || { id: "" }).id], pt: Object.values(shipFit(hullNow()) || {}), up: ownedUpgrades(hullNow()), ay: allyMeta(runAlly()),
    rk: prRank(), mast, warp: warp ? warp.wave : 0, lives, orb: orbiters.map(o => o.cls), best: prBest, bank: prBankN, st: stats, scr: statScreen() };
}
// between waves: true while boon cards are open (the game waits)
function prCardsBlock() {
  if (prChoice) return true;
  if (prRun.pending > 0) { prOpenCards(); return !!prChoice; }
  return false;
}
// levels a card of this boon gives now: its card step, up to the boon's max
const prCardStep = b => Math.min(b.card || 1, b.max - bl(b.id));
function prRoll() {
  const pool = PROG.boons.filter(b => bl(b.id) < b.max && (!b.rank || prRank() >= b.rank));
  const out = [];
  while (out.length < 3 && pool.length) {
    let tot = 0; for (const b of pool) tot += PR_RARITY[b.rar].w;
    let r = Math.random() * tot, k = 0;
    for (; k < pool.length - 1; k++) { r -= PR_RARITY[pool[k].rar].w; if (r < 0) break; }
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}
function prOpenCards() {
  const cards = prRoll();
  if (!cards.length) { prRun.pending = 0; prChoice = null; return; }
  prChoice = { cards, t: 0, sel: 0 }; beep(660, 0.1); beep(990, 0.1);
}
function prPick(i) {
  if (!prChoice || prChoice.t < 0.4 || !prChoice.cards[i]) return;
  const b = prChoice.cards[i];
  prRun.boons[b.id] = (prRun.boons[b.id] | 0) + prCardStep(b);
  statsDirty();
  const m = b.mods || {};                        // boons that give something right away
  if (m.extraLives) lives = Math.min(lives + 1, MAX_LIVES);
  if (m.useMax) abGive(1, "boon");
  statPick("boon", b.name);
  beep(1180, 0.12);
  prRun.pending--; prChoice = null;
  if (prRun.pending > 0) prOpenCards();
}
function prReroll() {
  if (!prChoice || prRun.rerolls <= 0 || prChoice.t < 0.4) { beep(160, 0.1); return; }
  prRun.rerolls--; prChoice.cards = prRoll(); prChoice.t = 0.3; beep(880);
}
function prUpdate(dt) {
  if (prChoice) prChoice.t += dt;
  if (prMsgT > 0) prMsgT -= dt;
  if (prRun.lvFlash > 0) prRun.lvFlash -= dt;
}
// mid-run save and resume
const prSaveRun = () => ({ b: prRun.boons, s2: prRun.s2, f: prRun.feat, k: prRun.banked, o: prRun.bonus, x: prRun.xp, l: prRun.level, v: prRun.lvXP, p: prRun.pending, r: prRun.rerolls, pt: prRun.fit, ob: prRun.orb, ab: prRun.ab, al: prRun.al });
function prLoadRun(d) {
  if (!d || typeof d !== "object") return;
  if (d.b && typeof d.b === "object") for (const b of PROG.boons) if (d.b[b.id]) prRun.boons[b.id] = Math.max(0, d.b[b.id] | 0);
  if (shipOwned(d.s2)) prRun.s2 = d.s2;
  prRun.feat = Math.max(0, d.f | 0); prRun.banked = Math.max(0, d.k | 0); prRun.bonus = Math.max(0, d.o | 0);
  prRun.xp = Math.max(0, +d.x || 0); prRun.level = Math.max(1, d.l | 0); prRun.lvXP = Math.max(0, +d.v || 0);
  prRun.fit = fitClean(d.pt, prRun.s2) || yardFit(prRun.s2);
  prRun.orb = !prRun.fit ? null : Array.isArray(d.ob) ? orbClean(d.ob).slice(0, orbSlots(prRun.fit)) : yardOrbs(prRun.s2);
  prRun.ab = abilityChoices(SHIPS.find(h => h.id === prRun.s2)).includes(d.ab) ? d.ab : abilityPick(SHIPS.find(h => h.id === prRun.s2));
  prRun.al = allyChoices(SHIPS.find(h => h.id === prRun.s2)).includes(d.al) ? d.al : allyPick(SHIPS.find(h => h.id === prRun.s2));
  prRun.pending = clamp(d.p | 0, 0, 9); prRun.rerolls = clamp(d.r | 0, 0, 9);
}

// ----- the warp start and the title screen's buttons -----
const PR_T_WARP = { x: 122, y: 241, w: 104, h: 13 };
const NOVA_T_LAUNCH = { x: 54, y: 105, w: 132, h: 24 };
const prWarpOpenCount = () => PROG.warp.filter(prWarpOpen).length;
function prSay(a, b, t = 1.6) { prMsg = a; prMsg2 = b || ""; prMsgT = t; }
function prCycleWarp() {
  const opts = [0].concat(PROG.warp.map((w, i) => prWarpOpen(w) ? i + 1 : -1).filter(i => i > 0));
  if (opts.length < 2) { const w = PROG.warp[0]; prSay("WARP START UNLOCKS AT RANK " + w.rank, "AND A BEST " + PROG.unit + " OF " + w.best); beep(160, 0.1); return; }
  const k = opts.indexOf(prShop.warp);
  prShop.warp = opts[(k + 1) % opts.length]; prSave(); beep(880);
  const w = PROG.warp[prShop.warp - 1];
  prSay(w ? "START AT " + startName(w.wave) : "START AT " + PROG.unit + " 1", w ? "+" + w.bonus + " POINTS AND A BOON CARD" : "");
}
// where a run starts, by name
const startName = w => PROG.unit + " " + w;
const prWarpLabel = () => { const w = prShop.warp > 0 && prWarpOpen(PROG.warp[prShop.warp - 1]) ? PROG.warp[prShop.warp - 1] : null; return startName(w ? w.wave : 1); };
// taps on the game screen. Returns true when the progress screens used it.
function prTap(q, ready) {
  const on = q.x >= 0 && q.x < W && q.y >= 0 && q.y < H;
  if (prChoice) {
    if (!on) return true;
    for (let i = 0; i < prChoice.cards.length; i++) if (prIn(q, PR_CARD(i))) { prChoice.sel = i; prPick(i); return true; }
    if (prIn(q, PR_REROLL)) prReroll();
    return true;
  }
  if (state === "gameover" && ready && on && prIn(q, GO_HANG)) { state = "title"; openHangar(); return true; }
  if (state === "title" && ready && on) {
    if (prIn(q, PR_T_WARP)) { prCycleWarp(); return true; }
  }
  return false;
}
// ----- drawing -----
const PR_CARD = i => ({ x: 10 + i * 76, y: 62, w: 68, h: 128 });
const PR_REROLL = { x: 70, y: 214, w: 100, h: 16 };
function prCurIcon(x, y) { prIcon(PROG.curIcon, x + 3, y + 3, PROG.curCol); }
// the small LV readout and XP bar during play, at PROG.lvAt
function prDrawLv() {
  const a = PROG.lvAt; if (!a) return;
  const blink = prRun.pending > 0 && Math.floor(time * 4) % 2;
  text("LV" + prRun.level + (prRun.pending > 0 ? "+" : ""), a.x, a.y, blink ? "#ffffff" : PROG.lvCol || "#a58cff");
  ctx.fillStyle = "#333333"; ctx.fillRect(a.x + 20, a.y + 1, 18, 3);
  ctx.fillStyle = PROG.lvCol || "#a58cff"; ctx.fillRect(a.x + 20, a.y + 1, Math.round(18 * clamp(prRun.lvXP / prLvNeed(prRun.level), 0, 1)), 3);
}
function prDrawCards() {
  ctx.fillStyle = "rgba(0,0,0,0.72)"; ctx.fillRect(0, 8, W, 248);
  text("LEVEL UP!", W / 2, 22, PROG.lvCol || "#a58cff", 3, "center");
  text("LV " + prRun.level + "   PICK A BOON", W / 2, 46, "#ffffff", 1, "center");
  prChoice.cards.forEach((b, i) => {
    const c = PR_CARD(i), rar = PR_RARITY[b.rar], sel = prChoice.sel === i;
    prBox(c.x, c.y, c.w, c.h, "#14141c", sel ? "#62eaff" : rar.col);
    ctx.fillStyle = rar.col; ctx.fillRect(c.x + 2, c.y + 2, c.w - 4, 9);
    text(rar.name, c.x + c.w / 2, c.y + 4, "#000000", 1, "center");
    ctx.fillStyle = "#08080c"; ctx.fillRect(c.x + 14, c.y + 18, 40, 40);
    prIcon(b.icon, c.x + c.w / 2, c.y + 38, b.col || rar.col, 4);
    text(b.name, c.x + c.w / 2, c.y + 66, "#ffffff", 1, "center");
    b.lines.forEach((l, j) => text(l, c.x + c.w / 2, c.y + 78 + j * 8, "#c8c0d8", 1, "center"));
    const lv = bl(b.id);
    text(lv ? "LV " + lv + " > " + (lv + prCardStep(b)) : "NEW", c.x + c.w / 2, c.y + 104, lv ? "#62eaff" : rar.col, 1, "center");
    text(String(i + 1), c.x + c.w / 2, c.y + 116, "#666666", 1, "center");
  });
  text("TAP A CARD", W / 2, 200, "#62eaff", 1, "center");
  prBox(PR_REROLL.x, PR_REROLL.y, PR_REROLL.w, PR_REROLL.h, prRun.rerolls > 0 ? "#22222e" : "#111116", prRun.rerolls > 0 ? "#8888aa" : "#333333");
  text("REROLL  X" + prRun.rerolls, W / 2, PR_REROLL.y + 6, prRun.rerolls > 0 ? "#ffffff" : "#666666", 1, "center");
}
// ---------- a ship's permanent upgrade (CFG.shipUpgrades), on its INFO page ----------
const shipUpgrade = h => upgradesFor(h)[0] || null;
// "owned", "buy" (open, not bought), "ship" (you don't have the ship) or "mastery"
function upgradeState(h) {
  const u = shipUpgrade(h);
  return !u ? "" : ownedUpgrades(h).includes(u.id) ? "owned" : !shipOwned(h.id) ? "ship" : masteryLv(h.id) >= u.mastery ? "buy" : "mastery";
}
function upgradeBuy(h) {
  const u = shipUpgrade(h), st = upgradeState(h), no = st === "ship" ? "BUILD " + h.name + " FIRST" : st === "mastery" ? h.name + " MASTERY IS " + masteryLv(h.id) + " OF " + u.mastery : "";
  if (st === "owned" || !u) return;
  if (no) { prSay(no); beep(160, 0.1); return; }
  if (!canPay({ gems: u.price, from: "vault" })) { prSay("NEEDS " + u.price + " " + CURRENCY + " IN THE VAULT"); beep(160, 0.1); return; }
  prShop.up[h.id] = [...(prShop.up[h.id] || []), u.id];
  pay({ gems: u.price, from: "vault" }, u.id);        // saves both
  statMile("upgrade", h.id, u.id);
  statsDirty(); prSay(u.name + " FITTED TO " + h.name, "", 3); beep(988, 0.08); beep(1318, 0.12); beep(1760, 0.14);
}
// call at the end of the game's draw()
function prDraw(ready) {
  if (state === "play" || state === "dying") prDrawLv();
  if (prChoice) { prDrawCards(); return; }
  if (state === "gameover" && ready && PROG.goY && !homeRun) text(lostText() ? "UNBANKED: " + lostText() + " LOST" : "NOTHING LOST: BANK AT DEPOTS", W / 2, PROG.goY, lostText() ? "#ff6b6b" : "#8ab8b4", 1, "center");
  if (state === "title" && ready) {
    if (prWarpOpenCount()) {
      prBox(PR_T_WARP.x, PR_T_WARP.y, PR_T_WARP.w, PR_T_WARP.h, "#0c0c14", "#8888aa");
      text("START " + prWarpLabel(), PR_T_WARP.x + PR_T_WARP.w / 2, PR_T_WARP.y + 4, "#ffffff", 1, "center");
    } else text(PROG.rankName + " " + prRank(), PR_T_WARP.x + PR_T_WARP.w / 2, PR_T_WARP.y + 4, PROG.lvCol || "#a58cff", 1, "center");
  }
}



// ---------- the Nova Fleet: frames to acquire and equip ----------
let hangarOpen = false, hangSel = -1, hangLore = false;   // hangLore: the selected frame's LORE page is up
let hangBp = false, hangPart = -1;                        // b41: the BLUEPRINT page is up; the part row picked on it
const HG_CLS_COL = { CORE: "#55eaff", FLEET: "#a58cff", PROTOTYPE: "#ff7ad9", FLAGSHIP: "#ffd23a" };
// b43: 7+ frames (the first prototype) -> 4 shorter rows of cards (hgTall false)
const hgTall = () => SHIPS.length <= 6, hgLow = () => SHIPS.length > 8, HG_PITCH = () => hgTall() ? 58 : hgLow() ? 34.5 : 43;     // more than 8: 5 rows, lower still
const HG_CARD = i => ({ x: 6 + (i % 2) * 116, y: 29 + Math.floor(Math.floor(i / 2) * HG_PITCH()), w: 112, h: Math.floor(HG_PITCH()) - (hgTall() ? 4 : 2) });
const HG_BACK = { x: 6, y: 226, w: 64, h: 18 }, HG_GO = { x: 170, y: 226, w: 64, h: 18 }, HG_ACT = { x: 74, y: 226, w: 92, h: 18 };
const HG_LORE = { x: 186, y: 204, w: 48, h: 11 };          // LORE / FLEET toggle, right of the GUN line
const HG_PANEL = { x: 6, y: 29, w: 228, h: 172 };          // the LORE page covers the frame cards
const HG_UP = { x: 10, y: 163, w: 220, h: 24 };           // its permanent upgrade, on the LORE page
const HG_PREV = { x: 186, y: 33, w: 20, h: 18 }, HG_NEXT = { x: 210, y: 33, w: 20, h: 18 };
const PR_T_HANG = { x: 54, y: 138, w: 132, h: 15 };
const HG_YARD = { x: 58, y: 0, w: 66, h: 28 };           // the SHIPYARD tab; its tap area reaches past the drawn tab
function openHangar() { psSoon(0); hangarOpen = true; yardOpen = false; hangSel = -1; hangLore = false; hangBp = false; hangPart = -1; prMsgT = 0; beep(880); }
// the frame the bottom rows (and the LORE page) are about: the selected one, else the active one
const hangarShown = () => hangSel >= 0 ? hangSel : Math.max(0, SHIPS.findIndex(h => h.id === prShop.s2));
function hangarSelect(i) { hangSel = i; hangPart = -1; prMsgT = 0; beep(660); }
// b41: frames are no longer bought. A frame you don't have opens its BLUEPRINT (salvaged parts, data/config/salvage.js).
function hangarActLabel() {
  const h = SHIPS[hangSel];
  if (!h) return "";
  if (shipOwned(h.id)) return prShop.s2 === h.id ? "ACTIVE" : "EQUIP";
  if (h.unlock) return frameBlock(h) || "UNLOCK: " + h.unlock.price;
  if (!hangBp) return "BLUEPRINT";
  return shipState(h.id) === "ready" ? "ASSEMBLE " + assembleCost(h.id) : missionsOf(h.id) ? "MISSIONS" : salv.track === h.id ? "TRACKED" : "TRACK";
}
// the selected frame's own button: fly it, or (blueprint page) assemble or track it
function hangarPick(i) {
  const h = SHIPS[i];
  if (!h || prShop.s2 === h.id) return;
  if (!shipOwned(h.id) && h.unlock) {
    const no = frameTake(h);
    if (no) { prSay(no + (no.startsWith("BUILD") ? " FIRST" : " IN THE VAULT")); beep(160, 0.1); return; }
    prShop.s2 = h.id; prSave(); statsDirty(); prSay(h.name + " JOINS THE FLEET. NOW ACTIVE.", "", 3); beep(988, 0.08); beep(1318, 0.12); beep(1760, 0.14);
    return;
  }
  if (!shipOwned(h.id)) {
    if (!hangBp) { hangBp = true; hangLore = false; hangPart = -1; prMsgT = 0; beep(880); return; }
    if (shipState(h.id) === "ready") {
      const r = assemble(h.id);
      if (r !== "OK") { prSay(r, "ASSEMBLY FEE FROM THE VAULT"); beep(160, 0.1); return; }
      hangBp = false; beep(988, 0.08); beep(1318, 0.12); beep(1760, 0.14);
      prShop.s2 = h.id; prSave(); statsDirty(); prSay(h.name + " ASSEMBLED", "IT JOINS THE FLEET. NOW ACTIVE.", 3);
      return;
    }
    if (missionsOf(h.id)) { prSay("WIN A MISSION FOR ITS PARTS", "PICK ONE AT THE DEPOT AFTER SECTOR " + EXPED.sectors, 3); beep(660); return; }
    const t = track(h.id);
    prSay(t ? "TRACKING " + h.name : "NOT TRACKING", t ? "HALF OF ALL HULL AND ENGINE PARTS GO TO IT" : "PARTS GO TO ANY FRAME", 3); beep(t ? 988 : 660);
    return;
  }
  prShop.s2 = h.id; prSave(); statsDirty(); prSay(h.name + " READY", shipLine(h), 3); beep(1180);
}
// the BLUEPRINT page: part rows and the two FABRICATE buttons
const HG_PART = (k, n = 5) => n > 5 ? { x: 10, y: 84 + k * 16, w: 220, h: 15 } : { x: 10, y: 85 + k * 18, w: 220, h: 17 };   // b43: 6 rows for a prototype
const HG_FAB_S = { x: 10, y: 182, w: 108, h: 15 }, HG_FAB_G = { x: 122, y: 182, w: 108, h: 15 };
function hangarFab(how) {
  const h = SHIPS[hangarShown()], P = h && blueprint(h.id)[hangPart];
  if (!P || hasPart(h.id, P.id)) return;
  const r = fabricate(h.id, P.id, how);
  if (r !== "OK") { prSay(r, "TO FABRICATE " + P.name); beep(160, 0.1); return; }
  prSay(P.name + " FABRICATED", shipState(h.id) === "ready" ? "ALL PARTS IN: ASSEMBLE IT" : partsOf(h.id).length + "/" + blueprint(h.id).length + " PARTS", 3);
  beep(988, 0.08); beep(1318, 0.12);
}
// taps while the Hangar is open (q on the 240 x 256 screen); true when used
function hangarTap(q) {
  if (!hangarOpen) {
    if (state === "title" && prIn(q, PR_T_HANG)) { openHangar(); return true; }
    return false;
  }
  if (prIn(q, HG_YARD)) { openYard(); return true; }
  if (prIn(q, HG_LORE)) {                                    // open the shown frame's story, or go back to the cards
    if (!hangLore) hangSel = hangarShown();
    hangLore = !hangLore; hangBp = false; prMsgT = 0; beep(hangLore ? 880 : 660); return true;
  }
  if (hangLore && prIn(q, HG_UP)) { upgradeBuy(SHIPS[hangarShown()]); return true; }
  if (hangLore || hangBp) {                                  // < > page through the fleet's stories / blueprints
    if (prIn(q, HG_PREV)) { hangarSelect((hangSel + SHIPS.length - 1) % SHIPS.length); return true; }
    if (prIn(q, HG_NEXT)) { hangarSelect((hangSel + 1) % SHIPS.length); return true; }
    if (hangBp) {
      const h = SHIPS[hangarShown()];
      if (h && !shipOwned(h.id)) {
        for (let k = 0; k < blueprint(h.id).length; k++) if (prIn(q, HG_PART(k, blueprint(h.id).length))) { hangPart = k; prMsgT = 0; beep(660); return true; }
        if (hangPart >= 0 && prIn(q, HG_FAB_S)) { hangarFab("scrap"); return true; }
        if (hangPart >= 0 && prIn(q, HG_FAB_G)) { hangarFab("gems"); return true; }
      }
    }
  } else for (let i = 0; i < SHIPS.length; i++) if (prIn(q, HG_CARD(i))) { hangarSelect(i); return true; }
  if (hangSel >= 0 && prIn(q, HG_ACT)) hangarPick(hangSel);
  else if (prIn(q, HG_BACK)) { if (hangLore) hangLore = false; else if (hangBp) hangBp = false; else hangarOpen = false; beep(660); }
  else if (prIn(q, HG_GO)) { openPrep(); }
  return true;
}
// a ship's key stats (with your mastery and upgrades), for the Hangar
function hangarStatLine(h) {
  const st = computeStats(shipBuild(h));
  return "SPD " + Math.round(st.topSpeed) + " TRN " + st.turnRate.toFixed(1) + (statAtMax("turnRate", st.turnRate) ? " MAX" : "") + " GUN " + st.shots + "X" + st.fireGap.toFixed(2) +
    " RNG " + Math.round(st.shotRange) + (st.shield > 0 ? " SHLD" : "") + (orbitersOf(h).length ? " DRN " + orbitersOf(h).length : "");
}
function drawHangar(p) {
  ctx.fillStyle = "rgba(3,7,18,0.97)"; ctx.fillRect(2, 8, W - 4, 246);
  prBox(5, 8, 230, 18, "#081522", "#2b7892");
  prBox(7, 10, 48, 14, "#102a36", "#52e6ff"); text("FLEET", 31, 15, "#62eaff", 1, "center");
  prBox(HG_YARD.x, 10, HG_YARD.w, 14, "#0b1422", "#527087"); text("SHIPYARD", HG_YARD.x + HG_YARD.w / 2, 15, "#ffffff", 1, "center");
  prCurIcon(176, 12); text(String(prBankN), 230, 13, PROG.curCol, 1, "right");
  text("SCRAP " + prScrap, 170, 13, "#c8902c", 1, "right");
  const cur = prShop.s2;
  if (hangLore) drawHangarLore(p, SHIPS[hangarShown()]);
  else if (hangBp) drawHangarBlueprint(p, SHIPS[hangarShown()]);
  else SHIPS.forEach((h, i) => {
    const b = HG_CARD(i), own = shipOwned(h.id), on = cur === h.id, sel = hangSel === i;
    prBox(b.x, b.y, b.w, b.h, on ? "#102a36" : "#0b1422", sel ? "#ffffff" : on ? "#52e6ff" : "#29445a");
    const T = hgTall(), bx = b.x + (T ? 56 : 42), Y = T ? [7, 17, 28, 35, 43] : hgLow() ? [3, 10, 17, 0, 24] : [4, 12, 20, 27, 34];
    ctx.fillStyle = "#050b13"; if (T) ctx.fillRect(b.x + 3, b.y + 3, 48, 48); else ctx.fillRect(b.x + 3, b.y + 3, 35, b.h - 6);
    drawShipPic(p, sel || on ? time * 1.2 : 0, h.id, T ? b.x + 11 : b.x + 4, T ? b.y + 10 : b.y + Math.round(b.h / 2) - 16);
    text(h.name, bx, b.y + Y[0], "#ffffff");
    text(h.archetype || h.cls + " FRAME", bx, b.y + Y[1], HG_CLS_COL[h.cls] || "#9a98b8");
    if (own) text("M" + masteryLv(h.id), b.x + b.w - 3, b.y + Y[1], masteryLv(h.id) >= masteryMax() ? "#ffd23a" : PLAYER_COL, 1, "right");   // ship mastery level
    text(abilityLine(h), bx, b.y + Y[2], "#ffd27a");   // the abilities it can fly with
    if (Y[3]) text("GROWTH " + Math.round((h.growth || 1) * 100) + "%", bx, b.y + Y[3], hangarGrowCol(h), 1);
    const st = shipState(h.id), tk = salv.track === h.id;
    text(on ? "ACTIVE FRAME" : own ? "UNLOCKED" : st === "ready" ? "READY TO BUILD" : tk ? "TRACKED " + partsOf(h.id).length + "/" + blueprint(h.id).length : h.unlock ? frameState(h).slice(8) : frameState(h),
      bx, b.y + Y[4], on ? "#62eaff" : own ? "#a58cff" : st === "ready" ? "#ffd23a" : tk ? "#c8902c" : "#6b7280");
  });
  // the selected (or active) frame's gun and orbiters: they come with the frame
  const hi = SHIPS[hangarShown()];
  if (hi) {
    const w = shipGun(hi), orbs = orbitersOf(hi).map(orbClass).filter(Boolean).slice(0, ORB.max);
    text("GUN " + w.name, 8, 207, "#aab8ca");
    if (shipWingman(hi)) text(shipWingman(hi).name, HG_LORE.x - 6, 207, "#aab8ca", 1, "right");   // the ally that flies with it
    text("DRONES", 8, 217, "#aab8ca");
    if (!orbs.length) text("NONE", 38, 217, "#6b7280");
    orbs.forEach((id, i) => {                      // up to 4: icon and short name (ATK2, SHD1...)
      const c = ORB.classes[id], x = 38 + i * 50, img = sprite(c.sprite || "orbiter_attack1", p, false, true), iw = img.width / img.fine, ih = img.height / img.fine;
      ctx.drawImage(img, x, 217 + Math.round((5 - ih) / 2), iw, ih);
      text(c.short || c.name, x + 9, 217, "#ffffff");
    });
  }
  if (hangSel >= 0) {
    const lab = hangarActLabel(), live = lab !== "ACTIVE", afford = !/^(ASSEMBLE|BUILD|NEEDS)/.test(lab) || /^ASSEMBLE/.test(lab) && prBankN >= +lab.slice(9);
    prBox(HG_ACT.x, HG_ACT.y, HG_ACT.w, HG_ACT.h, live && afford ? "#102a36" : "#111116", live && afford ? "#52e6ff" : "#444455");
    text(lab, HG_ACT.x + HG_ACT.w / 2, HG_ACT.y + 7, live && afford ? "#62eaff" : "#777777", 1, "center");
  }
  const hs = SHIPS[hangarShown()];
  prBox(HG_LORE.x, HG_LORE.y, HG_LORE.w, HG_LORE.h, hangLore ? "#102a36" : "#0b1422", hangLore ? "#52e6ff" : "#527087");
  const upNow = !hangLore && hs && upgradeState(hs) === "buy";      // its upgrade can be bought
  text(hangLore ? "FLEET" : upNow ? "UPGRADE" : "INFO", HG_LORE.x + HG_LORE.w / 2, HG_LORE.y + 3, hangLore ? "#62eaff" : upNow ? "#ffd23a" : "#ffffff", 1, "center");
  if (prMsgT > 0) text(prMsg, W / 2, 247, "#62eaff", 1, "center");
  else if (hs) text(hangarStatLine(hs), W / 2, 247, "#8ea9c4", 1, "center");
  prBox(HG_BACK.x, HG_BACK.y, HG_BACK.w, HG_BACK.h, "#0b1422", "#527087");
  text("BACK", HG_BACK.x + HG_BACK.w / 2, HG_BACK.y + 7, "#ffffff", 1, "center");
  prBox(HG_GO.x, HG_GO.y, HG_GO.w, HG_GO.h, "#102a36", "#52e6ff");
  text("LAUNCH", HG_GO.x + HG_GO.w / 2, HG_GO.y + 7, "#62eaff", 1, "center");
}
// a ship in the Hangar, turned to angle a, in the 32 x 32 px spot at (x, y); its fine art is drawn at twice its size instead
function drawShipPic(p, a, id, x, y) {
  const img = shipSprite(p, a, id, null, true), s = img.fine > 1 ? img.width / img.fine * 2 : 32;
  ctx.drawImage(img, x + 16 - s / 2, y + 16 - s / 2, s, s);
}
// growth rate color: gold for the fast growers, cyan normal, grey slow
const hangarGrowCol = h => (h.growth || 1) >= 1.2 ? "#ffd23a" : (h.growth || 1) >= 1 ? "#62eaff" : "#8ea9c4";
// a frame's LORE page: big turning sprite, name, class and its story (shipLore in data/config/text.js)
function drawHangarLore(p, h) {
  if (!h) return;
  const b = HG_PANEL, own = shipOwned(h.id), on = prShop.s2 === h.id;
  prBox(b.x, b.y, b.w, b.h, "#0b1422", "#52e6ff");
  ctx.fillStyle = "#050b13"; ctx.fillRect(b.x + 4, b.y + 4, 48, 48);
  drawShipPic(p, time * 1.2, h.id, b.x + 12, b.y + 12);
  text(h.name, b.x + 58, b.y + 6, "#ffffff", 2);
  text(h.cls + " / " + (h.archetype || "FRAME"), b.x + 58, b.y + 20, HG_CLS_COL[h.cls] || "#9a98b8");
  text(shipLine(h) || "NOVA FLEET", b.x + 58, b.y + 30, "#aab8ca");
  text(on ? "ACTIVE FRAME" : own ? "UNLOCKED" : frameState(h), b.x + 58, b.y + 42, on ? "#62eaff" : own ? "#a58cff" : "#c8902c");
  const rt = shipRatings(h);                                 // FLIGHT+GUN rating: now, and at top mastery with every upgrade
  text("GROWTH " + Math.round((h.growth || 1) * 100) + "%", b.x + 58, b.y + 49, hangarGrowCol(h));
  text("RATING " + rt.now + " (MAX " + rt.max + ")", b.x + 118, b.y + 49, "#aab8ca");
  for (const [r, s] of [[HG_PREV, "<"], [HG_NEXT, ">"]]) {
    prBox(r.x, r.y, r.w, r.h, "#0b1422", "#527087");
    text(s, r.x + r.w / 2, r.y + 7, "#ffffff", 1, "center");
  }
  ctx.fillStyle = "#29445a"; ctx.fillRect(b.x + 4, b.y + 57, b.w - 8, 1);
  let y = b.y + 63;
  for (const l of wrapText([(CFG.shipLore || {})[h.id] || "NO RECORDS ON FILE."], 54)) {
    if (y > HG_UP.y - 7) break;                 // the upgrade and the abilities line sit under the story
    text(l, b.x + 6, y, "#cccccc"); y += 7;
  }
  const u = shipUpgrade(h), us = upgradeState(h);
  if (u) {
    const live = us === "buy", x = HG_UP.x + HG_UP.w - 66;
    prBox(HG_UP.x, HG_UP.y, HG_UP.w, HG_UP.h, "#0c1a28", live ? "#ffd23a" : us === "owned" ? "#5dff8a" : "#29445a");
    text(u.name, HG_UP.x + 5, HG_UP.y + 6, us === "mastery" || us === "ship" ? "#aab8ca" : "#ffffff"); text(u.desc, HG_UP.x + 5, HG_UP.y + 14, "#8ea9c4");
    if (live) prBox(x, HG_UP.y + 3, 63, 18, "#102a36", prBankN >= u.price ? "#52e6ff" : "#444455");
    text(live ? "BUY " + u.price : us === "owned" ? "FITTED" : "MASTERY " + u.mastery, x + 31, HG_UP.y + 10, live ? PROG.curCol : us === "owned" ? "#5dff8a" : "#6b7280", 1, "center");
  }
  text(abilityLine(h) + (shipWingman(h) ? " / " + shipWingman(h).name : ""), b.x + 6, b.y + b.h - 8, "#ffd27a");
  text((SHIPS.indexOf(h) + 1) + "/" + SHIPS.length, b.x + b.w - 5, b.y + b.h - 8, "#527087", 1, "right");
}

// b41: a frame's BLUEPRINT page: its five named parts, what you have banked, where the rest drop,
// and FABRICATE (scrap or vault iridium) for a missing part. ASSEMBLE / TRACK is the bottom button.
function drawHangarBlueprint(p, h) {
  if (!h) return;
  const b = HG_PANEL, own = shipOwned(h.id), bp = SALVAGE.ships[h.id], st = shipState(h.id);
  prBox(b.x, b.y, b.w, b.h, "#0b1422", "#c8902c");
  ctx.fillStyle = "#050b13"; ctx.fillRect(b.x + 4, b.y + 4, 48, 48);
  drawShipPic(p, time * 1.2, h.id, b.x + 12, b.y + 12);
  text(h.name, b.x + 58, b.y + 6, "#ffffff", 2);
  text("BLUEPRINT", b.x + 58, b.y + 20, "#c8902c");
  for (const [r, s] of [[HG_PREV, "<"], [HG_NEXT, ">"]]) {
    prBox(r.x, r.y, r.w, r.h, "#0b1422", "#527087");
    text(s, r.x + r.w / 2, r.y + 7, "#ffffff", 1, "center");
  }
  if (!bp) { text(h.unlock ? (own ? "NO BLUEPRINT: IT IS YOURS" : frameState(h)) : "NO BLUEPRINT: THE STARTER IS ALWAYS YOURS", b.x + 58, b.y + 32, "#aab8ca"); return; }
  const n = partsOf(h.id).length, all = bp.parts.length;
  text(own ? "BUILT" : st === "ready" ? "ALL PARTS IN: ASSEMBLE IT" : "SALVAGED " + n + "/" + all + (salv.track === h.id ? "  TRACKED" : ""), b.x + 58, b.y + 31, st === "ready" ? "#ffd23a" : "#aab8ca");
  text((missionsOf(h.id) ? "" : "RARE PARTS: ") + bp.from, b.x + 58, b.y + 42, "#8ea9c4");
  bp.parts.forEach((P, k) => {
    const r = HG_PART(k, bp.parts.length), got = own || hasPart(h.id, P.id), sel = hangPart === k && !got;
    const held = pursePart.some(x => x[0] === h.id && x[1] === P.id);
    prBox(r.x, r.y, r.w, r.h, sel ? "#2a2010" : got ? "#102a20" : "#10141a", sel ? "#ffd23a" : got ? "#4caf5c" : "#2a3440");
    prIcon(P.icon, r.x + 8, r.y + Math.floor(r.h / 2), got ? "#b8ff6a" : P.src === "mission" ? "#d58cff" : P.src === "affinity" ? "#c8902c" : "#556070");
    text(P.name, r.x + 17, r.y + (r.h > 15 ? 3 : 2), got ? "#ffffff" : "#9aa4b0");
    text(P.src === "mission" ? "MISSION: " + missionFor(h.id, P.id).name : P.src === "affinity" ? "ONLY FROM " + bp.from : "ANY SALVAGE CRATE", r.x + 17, r.y + (r.h > 15 ? 10 : 8), P.src === "mission" ? "#a58cff" : "#6b7a90");
    text(got ? "BANKED" : held ? "IN PURSE" : "MISSING", r.x + r.w - 4, r.y + (r.h > 15 ? 3 : 2), got ? "#4caf5c" : held ? "#ffd23a" : "#6b7280", 1, "right");
  });
  const P = !own && bp.parts[hangPart];
  if (P && !hasPart(h.id, P.id) && !fabCost(h.id, P.id)) text(missionFor(h.id, P.id).desc, W / 2, 187, "#a58cff", 1, "center");
  else if (P && !hasPart(h.id, P.id)) {
    const c = fabCost(h.id, P.id), okS = prScrap >= c.scrap, okG = prBankN >= c.gems;
    prBox(HG_FAB_S.x, HG_FAB_S.y, HG_FAB_S.w, HG_FAB_S.h, okS ? "#2a2010" : "#111116", okS ? "#c8902c" : "#444455");
    text("FAB " + c.scrap + " SCRAP", HG_FAB_S.x + HG_FAB_S.w / 2, HG_FAB_S.y + 5, okS ? "#ffd23a" : "#777777", 1, "center");
    prBox(HG_FAB_G.x, HG_FAB_G.y, HG_FAB_G.w, HG_FAB_G.h, okG ? "#0d2c2a" : "#111116", okG ? "#6ffff0" : "#444455");
    text("FAB " + c.gems + " " + CURRENCY, HG_FAB_G.x + HG_FAB_G.w / 2, HG_FAB_G.y + 5, okG ? "#6ffff0" : "#777777", 1, "center");
  } else if (!own) text(st === "ready" ? "ASSEMBLY FEE " + assembleCost(h.id) + " " + CURRENCY + " FROM THE VAULT" : missionsOf(h.id) ? "EACH MISSION, SECTORS 16 TO 30, WINS 2 PARTS" : "PICK A MISSING PART TO FABRICATE IT", W / 2, 187, "#8ea9c4", 1, "center");
}
