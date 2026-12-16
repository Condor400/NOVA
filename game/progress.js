"use strict";
/* NOVA: progress
   Nova Shards, the Armory, Pilot Rank, saved progress, this run, the shop
   screen and the Nova Fleet hangar. */

// ---------- NOVA progression: Nova Shards, Armory, Pilot Rank ----------
const PROG = {
  cur: ECO.currency, curIcon: "ore", curCol: PLAYER_COL, shop: ECO.shop, rankName: ECO.rankName, unit: ECO.unit,
  div: ECO.pointsPerShard,                     // 1 Nova Shard per this many points, plus feats (ECO.feats)
  lvAt: null, lvCol: VIOLET, goY: 126,
  ach: { first: "salvage", max: "fullsalvage" },
  tracks: CFG.upgrades,
  charms: CFG.charms,
  slot1: ABILITIES,                            // two ability buttons (s1, s3): any two unlocked abilities
  get boons() { return ECO.levelUpBoonCards ? BOONS : []; },   // boon cards on level up (off: the ships carry their boons)
  warp: ECO.warp,                              // warp start: needs this Pilot Rank and a best wave this high
};
const FEAT = ECO.feats;                        // Nova Shards for feats

// ---------- RPG progress ----------
// Currency is earned in play only (score / PROG.div + feats) and banked at every
// wave end and at game over. It buys shop ranks and charms on the title screen.
// Every kill's XP also fills a permanent rank, which unlocks charms, more
// charm sockets, alternate abilities and warp starts. In a run, XP levels give
// boon cards when ECO.levelUpBoonCards is on. Saves: arcade.<id>.bank / .shop / .rank.
const PR_COST = CFG.upgradeCosts;
const PR_RANK_BASE = ECO.rankBase, PR_RANK_STEP = ECO.rankStep;   // rank r needs BASE + STEP x r XP
const PR_CHARM_RANK = ECO.charmRank, PR_SOCKET_RANKS = ECO.socketRanks;
const PR_BANK_KEY = "arcade." + GAME_ID + ".bank", PR_SHOP_KEY = "arcade." + GAME_ID + ".shop", PR_RANK_KEY = "arcade." + GAME_ID + ".rank";
const PR_RARITY = CFG.rarity;
if (typeof FONT === "object") {                       // two glyphs the shop needs
  FONT["%"] = FONT["%"] || "101001010100101";
  FONT[">"] = FONT[">"] || "100010001010100";
}
// 7x7 icons for tracks, charms, boons and the currency (ICONS in data/sprites.js)
const PR_ICONS = ICONS;
function prIcon(name, cx, cy, col, sc = 1) {          // draw an icon centred on (cx, cy)
  const rows = PR_ICONS[name] || PR_ICONS.star;
  const x0 = Math.round(cx - 3.5 * sc), y0 = Math.round(cy - 3.5 * sc);
  const at = (x, y) => (rows[y] && rows[y][x]) || ".";
  const hi = mixHex(col, "#ffffff", 0.45), lo = mixHex(col, "#000000", 0.4);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
    const ch = rows[y][x];
    if (ch === ".") continue;
    // 16-bit bevel: lit on top-left edges, shaded on bottom-right edges
    let c = ch === "w" ? "#ffffff" : col;
    if (ch === "#") {
      const openTL = at(x, y - 1) === "." || at(x - 1, y) === ".", openBR = at(x, y + 1) === "." || at(x + 1, y) === ".";
      if (openTL && !openBR) c = hi; else if (openBR && !openTL) c = lo;   // thin strokes keep the plain color
    }
    ctx.fillStyle = c; ctx.fillRect(x0 + x * sc, y0 + y * sc, sc, sc);
  }
}
function prBox(x, y, w, h, fill, edge) {
  ctx.fillStyle = edge; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
}
const prIn = (q, b) => q.x >= b.x && q.x < b.x + b.w && q.y >= b.y && q.y < b.y + b.h;

// ----- saved progress -----
let prBankN = 0, prShop = null, prRankXP = 0, prBest = 0;
function prLoad() {
  try { const n = Number(localStorage.getItem(PR_BANK_KEY)); prBankN = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; } catch (e) { prBankN = 0; }
  prShop = { r: {}, own: [], eq: [], s1: PROG.slot1[0].id, s3: PROG.slot1[1].id, s2: SHIPS[0].id, warp: 0 };
  let refund = false;
  try {
    const s = JSON.parse(localStorage.getItem(PR_SHOP_KEY) || "{}");
    if (s && typeof s === "object") {
      for (const t of PROG.tracks) {
        const had = ((s.r && s.r[t.id] != null) ? s.r[t.id] : (t.id === "focus" && s.r ? s.r.batt : 0)) | 0;
        if (t.refund && had > t.max) { for (let k = t.max; k < Math.min(had, t.refund.length); k++) prBankN += t.refund[k]; refund = true; }
        prShop.r[t.id] = clamp(had, 0, t.max);
      }
      const ids = PROG.charms.map(c => c.id);
      if (Array.isArray(s.own)) prShop.own = s.own.filter(id => ids.includes(id) || SHIP_IDS.includes(id));   // charms and Hangar ships
      if (Array.isArray(s.eq)) prShop.eq = s.eq.filter(id => ids.includes(id) && prShop.own.includes(id)).slice(0, 6);
      if (PROG.slot1.some(a => a.id === s.s1)) prShop.s1 = s.s1;
      if (PROG.slot1.some(a => a.id === s.s3) && s.s3 !== prShop.s1) prShop.s3 = s.s3;   // s3: the second ability button
      if (prShop.s3 === prShop.s1) prShop.s3 = PROG.slot1.find(a => a.id !== prShop.s1).id;
      if (shipOwned(s.s2)) prShop.s2 = s.s2;            // s2: the ship you fly
      prShop.warp = clamp(s.warp | 0, 0, PROG.warp.length);
    }
  } catch (e) {}
  try { const r = JSON.parse(localStorage.getItem(PR_RANK_KEY) || "{}"); prRankXP = r && Number.isFinite(r.xp) ? Math.max(0, Math.floor(r.xp)) : 0; prBest = r && Number.isFinite(r.best) ? Math.max(0, r.best | 0) : 0; } catch (e) {}
  if (refund) prSave();
}
function prSave() {
  try { localStorage.setItem(PR_BANK_KEY, String(prBankN)); } catch (e) {}
  try { localStorage.setItem(PR_SHOP_KEY, JSON.stringify(prShop)); } catch (e) {}
  try { localStorage.setItem(PR_RANK_KEY, JSON.stringify({ xp: Math.floor(prRankXP), best: prBest })); } catch (e) {}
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
  const u = [{ rank: PR_CHARM_RANK, text: "CHARMS + SOCKET 1" }];
  PROG.warp.forEach(w => u.push({ rank: w.rank, text: "WARP START: " + PROG.unit + " " + w.wave }));
  PROG.slot1.forEach(a => { if ((a.rank || 1) > 1) u.push({ rank: a.rank, text: a.name + " ABILITY" }); });
  PR_SOCKET_RANKS.slice(1).forEach((rank, i) => u.push({ rank, text: "CHARM SOCKET " + (i + 2) }));
  PROG.tracks.forEach(t => { if ((t.rank || 1) > 1) u.push({ rank: t.rank, text: "ARMORY " + t.name }); });
  return u.sort((a, b) => a.rank - b.rank);
}
const prNextUnlock = () => prUnlocks().find(u => u.rank > prRank());
// what the game reads
const tr = id => (prShop.r[id] | 0);                          // shop rank of a track
const ch = id => prRun.charms.includes(id);                   // charm equipped for this run
const prSlot = n => n === 1 ? prRun.s3 : prRun.s1;           // the ability on button 0 or 1
const prSockets = () => PR_SOCKET_RANKS.filter(r => prRank() >= r).length;
const prAllMaxed = () => PROG.tracks.every(t => tr(t.id) >= t.max);

// ----- this run -----
let prRun = { boons: {}, charms: [], s1: "", s3: "", s2: "", feat: 0, banked: 0, bonus: 0, xp: 0, level: 1, lvXP: 0, pending: 0, rerolls: ECO.rerolls, lvFlash: 0 };
let prChoice = null, prShopOpen = false, prSel = -1, prMsg = "", prMsg2 = "", prMsgT = 0, prResuming = false, prLastGain = 0;
const prLvNeed = lv => 10 + 6 * lv + lv * lv;
// call from startGame (after the game has reset itself). Returns the warp entry, or null.
function prStart() {
  prRun = { boons: {}, charms: prShop.eq.slice(0, prSockets()), s1: prShop.s1, s3: prShop.s3, s2: prShop.s2, feat: 0, banked: 0, bonus: 0, xp: 0, level: 1, lvXP: 0, pending: 0, rerolls: ECO.rerolls, lvFlash: 0 };
  const unlocked = id => prLoadout().some(L => L.a.id === id && prRank() >= L.rank);   // two buttons: any two unlocked abilities
  if (!unlocked(prRun.s1)) prRun.s1 = PROG.slot1[0].id;
  if (!unlocked(prRun.s3) || prRun.s3 === prRun.s1) prRun.s3 = PROG.slot1.find(a => a.id !== prRun.s1 && unlocked(a.id)).id;
  if (!shipOwned(prRun.s2)) prRun.s2 = SHIPS[0].id;
  prChoice = null; prShopOpen = false; prLastGain = 0;
  if (prResuming) { prResuming = false; return null; }
  const w = prShop.warp > 0 ? PROG.warp[prShop.warp - 1] : null;
  if (!w || !prWarpOpen(w)) return null;
  prRun.bonus = w.bonus; prRun.pending = 1;            // one free boon card before the first wave (when cards are on)
  return w;
}
const prWarpOpen = w => prRank() >= w.rank && prBest >= w.best;
// a kill (or anything that gives XP): fills the run level and the permanent rank
function prXP(n) {
  if (state === "title" || n <= 0) return;
  prRun.xp += n; prRankXP += n; prRun.lvXP += n;
  pilotXP(n);                                         // ship mastery and named ranks (game/pilot.js)
  while (prRun.lvXP >= prLvNeed(prRun.level)) {
    prRun.lvXP -= prLvNeed(prRun.level); prRun.level++; prRun.pending++; prRun.lvFlash = 2;
    beep(1320, 0.08);
  }
}
const prFeat = n => { if (state !== "title") prRun.feat += n; };
const prEarned = () => Math.max(0, Math.floor(Math.max(0, score - prRun.bonus) / PROG.div * (1 + S().shardBonus))) + prRun.feat;   // shardBonus: Shard Refinery
// bank what this run has earned so far; returns how much was new
function prBank() {
  const d = prEarned() - prRun.banked;
  if (d > 0) { prBankN += d; prRun.banked += d; }
  if (PROG.ach) {
    if (PROG.tracks.some(t => tr(t.id) > 0)) unlock(PROG.ach.first);
    if (prAllMaxed()) unlock(PROG.ach.max);
  }
  prSave();
  prLastGain = Math.max(0, d);
  return Math.max(0, d);
}
function prWaveReached(w) { if (w > prBest) { prBest = w; prSave(); } }
function prGameOver(w) { prWaveReached(w); prBank(); prLastGain = prRun.banked; statCoins(prRun.banked); }
// the shop loadout a run starts with, for run stats
function prStatLoadout(warp) {
  const nm = (list, id) => ((list || []).find(a => a.id === id) || { name: id }).name;
  return ["ABILITY " + nm(PROG.slot1, prRun.s1), "ABILITY " + nm(PROG.slot1, prRun.s3), "SHIP " + nm(SHIPS, prRun.s2),
    ...prRun.charms.map(id => "CHARM " + nm(PROG.charms, id)),
    ...PROG.tracks.filter(t => tr(t.id) > 0).map(t => t.name + " " + tr(t.id)),
    ...(warp ? ["WARP " + warp.wave] : []), "RANK " + prRank()];
}
// the run's loadout as ids, for the run stats (game/core.js): read after the ship has launched
function prStatMeta(warp) {
  const st = S(), stats = {};
  for (const id of STAT_IDS) { const v = st[id]; if (typeof v === "number") stats[id] = Math.round(v * 1000) / 1000; }
  let mast = 0; try { mast = masteryLv(prRun.s2); } catch (e) {}
  return { ship: prRun.s2, ab: [prRun.s1, prRun.s3], ch: prRun.charms.slice(), ar: Object.assign({}, prShop.r),
    rk: prRank(), mast, warp: warp ? warp.wave : 0, lives, orb: orbiters.map(o => o.cls), best: prBest, bank: prBankN, st: stats };
}
// between waves: true while boon cards are open (the game waits)
function prCardsBlock() {
  if (prChoice) return true;
  if (prRun.pending > 0) { prOpenCards(); return !!prChoice; }
  return false;
}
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
  prRun.boons[b.id] = (prRun.boons[b.id] | 0) + 1;
  statsDirty();
  const m = b.mods || {};                        // boons that give something right away
  if (m.extraLives) lives = Math.min(lives + 1, MAX_LIVES);
  if (m.charges) giveCharge();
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
const prSaveRun = () => ({ b: prRun.boons, c: prRun.charms, s1: prRun.s1, s3: prRun.s3, s2: prRun.s2, f: prRun.feat, k: prRun.banked, o: prRun.bonus, x: prRun.xp, l: prRun.level, v: prRun.lvXP, p: prRun.pending, r: prRun.rerolls });
function prLoadRun(d) {
  if (!d || typeof d !== "object") return;
  const ids = PROG.boons.map(b => b.id);
  if (d.b && typeof d.b === "object") for (const k of Object.keys(d.b)) if (ids.includes(k)) prRun.boons[k] = clamp(d.b[k] | 0, 0, 9);
  if (Array.isArray(d.c)) prRun.charms = d.c.filter(id => PROG.charms.some(c => c.id === id)).slice(0, 6);
  if (PROG.slot1.some(a => a.id === d.s1)) prRun.s1 = d.s1;
  if (PROG.slot1.some(a => a.id === d.s3) && d.s3 !== prRun.s1) prRun.s3 = d.s3;
  if (shipOwned(d.s2)) prRun.s2 = d.s2;
  prRun.feat = Math.max(0, d.f | 0); prRun.banked = Math.max(0, d.k | 0); prRun.bonus = Math.max(0, d.o | 0);
  prRun.xp = Math.max(0, +d.x || 0); prRun.level = Math.max(1, d.l | 0); prRun.lvXP = Math.max(0, +d.v || 0);
  prRun.pending = clamp(d.p | 0, 0, 9); prRun.rerolls = clamp(d.r | 0, 0, 9);
}

// ----- the shop screen (opened from the title or game-over screen) -----
const PR_ROW = i => ({ x: 6 + (i % 2) * 115, y: 35 + Math.floor(i / 2) * 22, w: 113, h: 20 });   // two columns (b4: 10 tracks)
const PR_CHARM = i => ({ x: 6 + i * 38, y: 162, w: 36, h: 20 });
const PR_LOAD = i => ({ x: 6 + i * 46, y: 206, w: 44, h: 15 });
const PR_BACK = { x: 6, y: 230, w: 64, h: 16 }, PR_GO = { x: 170, y: 230, w: 64, h: 16 }, PR_WARP = { x: 74, y: 230, w: 92, h: 16 };
const PR_ACT = { x: 172, y: 183, w: 62, h: 14 };          // the selected track or charm's BUY / EQUIP button
const PR_T_SHOP = { x: 14, y: 139, w: 98, h: 16 }, PR_T_WARP = { x: 122, y: 241, w: 104, h: 13 };
const NOVA_T_LAUNCH = { x: 54, y: 105, w: 132, h: 24 };
const prLoadout = () => PROG.slot1.slice(0, 5).map(a => ({ a, rank: a.rank || 1 }));   // pick two of these (the row has room for 5)
const prWarpOpenCount = () => PROG.warp.filter(prWarpOpen).length;
function prSay(a, b, t = 1.6) { prMsg = a; prMsg2 = b || ""; prMsgT = t; }
function prCost(t) { const r = tr(t.id); return r >= t.max ? 0 : t.cost ? t.cost[0] + t.cost[1] * r : (t.costs || PR_COST)[r]; }
const prTrackLocked = t => prRank() < (t.rank || 1);
function prBuyTrack(i) {
  const t = PROG.tracks[i], r = tr(t.id);
  if (r >= t.max) { prSay("MAXED", t.name); beep(160, 0.1); return; }
  if (prTrackLocked(t)) { prSay("UNLOCKS AT RANK " + t.rank, t.desc); beep(160, 0.1); return; }
  const cost = prCost(t);
  if (prBankN < cost) { prSay("NOT ENOUGH " + PROG.cur, "NEED " + cost); beep(160, 0.1); return; }
  prBankN -= cost; prShop.r[t.id] = r + 1; prSave(); statsDirty();
  prSay(t.name + " RANK " + (r + 1), t.desc); beep(988, 0.08); beep(1318, 0.12);
}
// tapping a track or a charm only selects it; its own button (PR_ACT) buys or equips it
function prSelect(i) {
  prSel = i; beep(660);
  if (i < 100) { const t = PROG.tracks[i]; prSay(t.name + "  " + tr(t.id) + "/" + t.max, t.desc, 999); }
  else { const c = PROG.charms[i - 100]; prSay(c.name, c.desc, 999); }
}
function prActLabel() {
  if (prSel >= 100) {
    const c = PROG.charms[prSel - 100];
    if (!c) return "";
    if (prRank() < PR_CHARM_RANK) return "RANK " + PR_CHARM_RANK;
    return !prShop.own.includes(c.id) ? "BUY " + c.cost : prShop.eq.includes(c.id) ? "REMOVE" : "EQUIP";
  }
  const t = PROG.tracks[prSel];
  if (!t) return "";
  return tr(t.id) >= t.max ? "MAXED" : prTrackLocked(t) ? "RANK " + t.rank : "BUY " + prCost(t);
}
function prAct() {
  if (prSel >= 100) prTapCharm(prSel - 100);
  else if (prSel >= 0) prBuyTrack(prSel);
}
function prTapCharm(i) {
  const c = PROG.charms[i];
  if (prRank() < PR_CHARM_RANK) { prSay("CHARMS UNLOCK AT RANK " + PR_CHARM_RANK); beep(160, 0.1); return; }
  if (!prShop.own.includes(c.id)) {
    if (prBankN < c.cost) { prSay("NOT ENOUGH " + PROG.cur, "NEED " + c.cost); beep(160, 0.1); return; }
    prBankN -= c.cost; prShop.own.push(c.id); beep(988, 0.08); beep(1318, 0.12);
  }
  if (prShop.eq.includes(c.id)) { prShop.eq = prShop.eq.filter(id => id !== c.id); prSay(c.name + " OFF"); }
  else { prShop.eq.push(c.id); while (prShop.eq.length > prSockets()) prShop.eq.shift(); prSay(c.name + " EQUIPPED", c.desc, 3); beep(1180); }
  prSave();
}
function prTapLoad(i) {
  const L = prLoadout()[i];
  if (prRank() < L.rank) { prSay("UNLOCKS AT RANK " + L.rank, L.a.desc, 3); beep(160, 0.1); return; }
  const id = L.a.id;
  if (prShop.s1 === id || prShop.s3 === id) { prSay(L.a.name + " ON BUTTON " + (prShop.s1 === id ? 1 : 2), L.a.desc, 3); beep(660); return; }
  prShop.s3 = prShop.s1; prShop.s1 = id;          // the new pick takes button 1, the old button 1 moves to button 2
  prSave(); prSay(L.a.name + " ON BUTTON 1", L.a.desc, 3); beep(880);
}
function prCycleWarp() {
  const opts = [0].concat(PROG.warp.map((w, i) => prWarpOpen(w) ? i + 1 : -1).filter(i => i > 0));
  if (opts.length < 2) { const w = PROG.warp[0]; prSay("WARP START UNLOCKS AT RANK " + w.rank, "AND A BEST " + PROG.unit + " OF " + w.best); beep(160, 0.1); return; }
  const k = opts.indexOf(prShop.warp);
  prShop.warp = opts[(k + 1) % opts.length]; prSave(); beep(880);
  const w = PROG.warp[prShop.warp - 1];
  prSay(w ? "START AT " + PROG.unit + " " + w.wave : "START AT " + PROG.unit + " 1", w ? "+" + w.bonus + " POINTS AND A BOON CARD" : "");
}
const prWarpLabel = () => { const w = prShop.warp > 0 && prWarpOpen(PROG.warp[prShop.warp - 1]) ? PROG.warp[prShop.warp - 1] : null; return PROG.unit + " " + (w ? w.wave : 1); };
function prOpenShop() { psSoon(0); prShopOpen = true; prSel = -1; prMsgT = 0; state = "title"; beep(880); if (PROG.onShop) PROG.onShop(); }
// taps on the game screen. Returns true when the progress screens used it.
function prTap(q, ready) {
  const on = q.x >= 0 && q.x < W && q.y >= 0 && q.y < H;
  if (prChoice) {
    if (!on) return true;
    for (let i = 0; i < prChoice.cards.length; i++) if (prIn(q, PR_CARD(i))) { prChoice.sel = i; prPick(i); return true; }
    if (prIn(q, PR_REROLL)) prReroll();
    return true;
  }
  if (state === "title" && prShopOpen) {
    if (!on) return true;
    if (prSel >= 0 && prIn(q, PR_ACT)) { prAct(); return true; }
    for (let i = 0; i < PROG.tracks.length; i++) if (prIn(q, PR_ROW(i))) { prSelect(i); return true; }
    for (let i = 0; i < PROG.charms.length; i++) if (prIn(q, PR_CHARM(i))) { prSelect(100 + i); return true; }
    for (let i = 0; i < prLoadout().length; i++) if (prIn(q, PR_LOAD(i))) { prTapLoad(i); return true; }
    if (prIn(q, PR_WARP)) { prCycleWarp(); return true; }
    if (prIn(q, PR_BACK)) { prShopOpen = false; beep(660); return true; }
    if (prIn(q, PR_GO)) { prShopOpen = false; startGame(); return true; }
    return true;
  }
  if (state === "gameover" && ready && on && prIn(q, GO_SHOP)) { prOpenShop(); return true; }
  if (state === "title" && ready && on) {
    if (prIn(q, PR_T_SHOP)) { prOpenShop(); return true; }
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
    text(lv ? "LV " + lv + " > " + (lv + 1) : "NEW", c.x + c.w / 2, c.y + 104, lv ? "#62eaff" : rar.col, 1, "center");
    text(String(i + 1), c.x + c.w / 2, c.y + 116, "#666666", 1, "center");
  });
  text("TAP A CARD", W / 2, 200, "#62eaff", 1, "center");
  prBox(PR_REROLL.x, PR_REROLL.y, PR_REROLL.w, PR_REROLL.h, prRun.rerolls > 0 ? "#22222e" : "#111116", prRun.rerolls > 0 ? "#8888aa" : "#333333");
  text("REROLL  X" + prRun.rerolls, W / 2, PR_REROLL.y + 6, prRun.rerolls > 0 ? "#ffffff" : "#666666", 1, "center");
}
function prDrawShop() {
  ctx.fillStyle = "rgba(4,4,10,0.94)"; ctx.fillRect(2, 9, W - 4, 245);
  text(PROG.shop, W / 2, 12, PROG.curCol, 1, "center");
  const ri = prRankInfo();
  text(PROG.rankName + " " + ri.rank, 8, 21, PROG.lvCol || "#a58cff");
  ctx.fillStyle = "#333"; ctx.fillRect(8, 28, 100, 3); ctx.fillStyle = PROG.lvCol || "#a58cff"; ctx.fillRect(8, 28, Math.round(100 * ri.into / ri.need), 3);
  const nu = prNextUnlock();
  text(nu ? "NEXT AT " + nu.rank + ": " + nu.text : "EVERYTHING UNLOCKED", 112, 27, "#888888");
  prCurIcon(176, 19); text(String(prBankN), 232, 20, PROG.curCol, 1, "right");
  PROG.tracks.forEach((t, i) => {
    const b = PR_ROW(i), r = tr(t.id), sel = prSel === i, lock = prTrackLocked(t);
    prBox(b.x, b.y, b.w, b.h, sel ? "#24203a" : lock ? "#0c0c10" : "#12121a", sel ? "#62eaff" : "#333344");
    ctx.fillStyle = "#06060a"; ctx.fillRect(b.x + 2, b.y + 3, 13, 13); prIcon(lock ? "lock" : t.icon, b.x + 8.5, b.y + 9.5, lock ? "#555555" : PROG.curCol);
    text(t.name, b.x + 18, b.y + 3, lock ? "#666666" : "#ffffff");
    text(r + "/" + t.max, b.x + 18, b.y + 11, "#9a98b8");
    if (lock) text("RANK " + t.rank, b.x + b.w - 3, b.y + 11, "#666666", 1, "right");
    else if (r >= t.max) text("MAX", b.x + b.w - 3, b.y + 11, "#a58cff", 1, "right");
    else { const c = prCost(t); text(String(c), b.x + b.w - 3, b.y + 11, prBankN >= c ? PROG.curCol : "#666666", 1, "right"); }
    ctx.fillStyle = "#333344"; ctx.fillRect(b.x + 18, b.y + 17, b.w - 21, 1);
    ctx.fillStyle = PROG.curCol; ctx.fillRect(b.x + 18, b.y + 17, Math.round((b.w - 21) * r / t.max), 1);
  });
  const lockC = prRank() < PR_CHARM_RANK;
  text("CHARM MODULES  " + (lockC ? "UNLOCK AT RANK " + PR_CHARM_RANK : "SLOTS " + prShop.eq.length + "/" + prSockets() + " / 6 MAX"), 8, 154, "#c8c0d8");
  PROG.charms.forEach((c, i) => {
    const b = PR_CHARM(i), own = prShop.own.includes(c.id), eq = prShop.eq.includes(c.id), sel = prSel === 100 + i;
    prBox(b.x, b.y, b.w, b.h, eq ? "#102a36" : "#12121a", sel ? "#62eaff" : eq ? PROG.curCol : "#333344");
    prIcon(lockC ? "lock" : c.icon, b.x + 9, b.y + 10, lockC ? "#555555" : (own ? "#62eaff" : "#8888aa"));
    text(eq ? "ON" : own ? "OWN" : String(c.cost), b.x + 33, b.y + 8, eq ? PROG.curCol : own ? "#cccccc" : prBankN >= c.cost ? "#ffffff" : "#666666", 1, "right");
  });
  if (prMsgT > 0) {                                 // the selection's name and what it does, beside its button
    const right = prSel >= 0 ? 41 : 56;
    text(prMsg.slice(0, right), 8, 183, "#62eaff");
    if (prMsg2) text(prMsg2.slice(0, right), 8, 190, "#cccccc");
  }
  if (prSel >= 0) {
    const lab = prActLabel(), live = /^(BUY|EQUIP|REMOVE)/.test(lab), afford = !/^BUY/.test(lab) || prBankN >= +lab.slice(4);
    prBox(PR_ACT.x, PR_ACT.y, PR_ACT.w, PR_ACT.h, live && afford ? "#102a36" : "#111116", live && afford ? "#52e6ff" : "#444455");
    text(lab, PR_ACT.x + PR_ACT.w / 2, PR_ACT.y + 5, live && afford ? "#62eaff" : "#777777", 1, "center");
  }
  text("ABILITIES  PICK TWO", 8, 199, "#c8c0d8");
  prLoadout().forEach((L, i) => {
    const b = PR_LOAD(i), lock = prRank() < L.rank, btn = prShop.s1 === L.a.id ? 1 : prShop.s3 === L.a.id ? 2 : 0, on = btn > 0;
    prBox(b.x, b.y, b.w, b.h, lock ? "#0c0c10" : "#12121a", on && !lock ? "#62eaff" : "#333344");
    prIcon(lock ? "lock" : L.a.icon, b.x + 7, b.y + 7.5, lock ? "#555555" : PROG.curCol);
    text(lock ? "R" + L.rank : L.a.label || L.a.name, b.x + 14, b.y + 5, lock ? "#666666" : "#ffffff");
    if (on && !lock) { ctx.fillStyle = "#62eaff"; ctx.fillRect(b.x + b.w - 6, b.y - 2, 6, 7); text(String(btn), b.x + b.w - 4, b.y - 1, "#000000"); }   // which button
  });
  prBox(PR_BACK.x, PR_BACK.y, PR_BACK.w, PR_BACK.h, "#12121a", "#666688");
  text("BACK", PR_BACK.x + PR_BACK.w / 2, PR_BACK.y + 6, "#ffffff", 1, "center");
  const wo = prWarpOpenCount() > 0;
  prBox(PR_WARP.x, PR_WARP.y, PR_WARP.w, PR_WARP.h, "#12121a", wo ? "#666688" : "#333344");
  text("START " + prWarpLabel(), PR_WARP.x + PR_WARP.w / 2, PR_WARP.y + 6, wo ? "#ffffff" : "#666666", 1, "center");
  prBox(PR_GO.x, PR_GO.y, PR_GO.w, PR_GO.h, "#0b1725", "#62eaff");
  text("PLAY", PR_GO.x + PR_GO.w / 2, PR_GO.y + 6, "#62eaff", 1, "center");
}
// call at the end of the game's draw()
function prDraw(ready) {
  if (state === "play" || state === "dying") prDrawLv();
  if (prChoice) { prDrawCards(); return; }
  if (state === "title" && prShopOpen) { prDrawShop(); return; }
  if (state === "gameover" && ready && prRun.banked > 0 && PROG.goY) text("+" + prRun.banked + " " + PROG.cur, W / 2, PROG.goY, PROG.curCol, 1, "center");
  if (state === "title" && ready) {
    prBox(PR_T_SHOP.x, PR_T_SHOP.y, PR_T_SHOP.w, PR_T_SHOP.h, "#0b1725", "#527087");
    prCurIcon(PR_T_SHOP.x + 4, PR_T_SHOP.y + 3);
    text("ARMORY " + prBankN, PR_T_SHOP.x + 62, PR_T_SHOP.y + 4, "#62eaff", 1, "center");
    if (prWarpOpenCount()) {
      prBox(PR_T_WARP.x, PR_T_WARP.y, PR_T_WARP.w, PR_T_WARP.h, "#0c0c14", "#8888aa");
      text("START " + prWarpLabel(), PR_T_WARP.x + PR_T_WARP.w / 2, PR_T_WARP.y + 4, "#ffffff", 1, "center");
    } else text(PROG.rankName + " " + prRank(), PR_T_WARP.x + PR_T_WARP.w / 2, PR_T_WARP.y + 4, PROG.lvCol || "#a58cff", 1, "center");
  }
}


// Long Barrel (shot range) was taken out of the shop on 2026-12-08: give back what it cost, once per device
(function refundLongBarrel() {
  try {
    if (localStorage.getItem("arcade." + GAME_ID + ".refund.barrel")) return;
    const s = JSON.parse(localStorage.getItem(PR_SHOP_KEY) || "{}"), n = clamp((s && s.r && s.r.barrel) | 0, 0, 5);
    localStorage.setItem("arcade." + GAME_ID + ".refund.barrel", "1");
    if (!n) return;
    for (let k = 0; k < n; k++) prBankN += PR_COST[k];
    prSave();
  } catch (e) {}
})();

// ---------- the Nova Fleet: frames to acquire and equip ----------
let hangarOpen = false, hangSel = -1, hangLore = false;   // hangLore: the selected frame's LORE page is up
const HG_CLS_COL = { CORE: "#55eaff", FLEET: "#a58cff" };
const HG_CARD = i => ({ x: 6 + (i % 2) * 116, y: 29 + Math.floor(i / 2) * 58, w: 112, h: 54 });
const HG_BACK = { x: 6, y: 226, w: 64, h: 18 }, HG_GO = { x: 170, y: 226, w: 64, h: 18 }, HG_ACT = { x: 74, y: 226, w: 92, h: 18 };
const HG_LORE = { x: 186, y: 204, w: 48, h: 11 };          // LORE / FLEET toggle, right of the GUN line
const HG_PANEL = { x: 6, y: 29, w: 228, h: 172 };          // the LORE page covers the frame cards
const HG_PREV = { x: 186, y: 33, w: 20, h: 18 }, HG_NEXT = { x: 210, y: 33, w: 20, h: 18 };
const PR_T_HANG = { x: 127, y: 139, w: 99, h: 15 };
function openHangar() { psSoon(0); hangarOpen = true; hangSel = -1; hangLore = false; prMsgT = 0; beep(880); }
// the frame the bottom rows (and the LORE page) are about: the selected one, else the active one
const hangarShown = () => hangSel >= 0 ? hangSel : Math.max(0, SHIPS.findIndex(h => h.id === prShop.s2));
function hangarSelect(i) { hangSel = i; prMsgT = 0; beep(660); }
function hangarActLabel() {
  const h = SHIPS[hangSel];
  return !h ? "" : !shipOwned(h.id) ? "BUY " + h.cost : prShop.s2 === h.id ? "ACTIVE" : "EQUIP";
}
// the selected frame's own button: buy it, or fly it
function hangarPick(i) {
  const h = SHIPS[i], own = shipOwned(h.id);
  if (!h || prShop.s2 === h.id) return;
  if (!own) {
    if (prBankN < h.cost) { prSay("NOT ENOUGH " + PROG.cur, "NEED " + h.cost); beep(160, 0.1); return; }
    prBankN -= h.cost; prShop.own.push(h.id); beep(988, 0.08); beep(1318, 0.12);
  }
  prShop.s2 = h.id; prSave(); statsDirty(); prSay(h.name + " READY", h.lines.join(" "), 3); beep(1180);
}
// taps while the Hangar is open (q on the 240 x 256 screen); true when used
function hangarTap(q) {
  if (!hangarOpen) {
    if (state === "title" && !prShopOpen && prIn(q, PR_T_HANG)) { openHangar(); return true; }
    return false;
  }
  if (prIn(q, HG_LORE)) {                                    // open the shown frame's story, or go back to the cards
    if (!hangLore) hangSel = hangarShown();
    hangLore = !hangLore; prMsgT = 0; beep(hangLore ? 880 : 660); return true;
  }
  if (hangLore) {                                            // < > page through the fleet's stories
    if (prIn(q, HG_PREV)) { hangarSelect((hangSel + SHIPS.length - 1) % SHIPS.length); return true; }
    if (prIn(q, HG_NEXT)) { hangarSelect((hangSel + 1) % SHIPS.length); return true; }
  } else for (let i = 0; i < SHIPS.length; i++) if (prIn(q, HG_CARD(i))) { hangarSelect(i); return true; }
  if (hangSel >= 0 && prIn(q, HG_ACT)) hangarPick(hangSel);
  else if (prIn(q, HG_BACK)) { if (hangLore) hangLore = false; else hangarOpen = false; beep(660); }
  else if (prIn(q, HG_GO)) { hangarOpen = false; startGame(); }
  return true;
}
// a ship's key stats (with your Armory upgrades), for the Hangar
function hangarStatLine(h) {
  const st = computeStats({ ship: h, upgrades: prShop.r, rank: 0, mastery: masteryLv(h.id) });
  return "SPD " + Math.round(st.topSpeed) + " TRN " + st.turnRate.toFixed(1) + " GUN " + st.shots + "X" + st.fireGap.toFixed(2) +
    " RNG " + Math.round(st.shotSpeed * st.shotLife) + " ABL " + st.charges + (st.shield > 0 ? " SHLD" : "") + ((h.orbiters || []).length ? " DRN " + h.orbiters.length : "");
}
function drawHangar(p) {
  ctx.fillStyle = "rgba(3,7,18,0.97)"; ctx.fillRect(2, 8, W - 4, 246);
  prBox(5, 8, 230, 18, "#081522", "#2b7892");
  text("NOVA FLEET // HANGAR", 12, 14, "#62eaff");
  prCurIcon(176, 12); text(String(prBankN), 230, 13, PROG.curCol, 1, "right");
  const cur = prShop.s2;
  if (hangLore) drawHangarLore(p, SHIPS[hangarShown()]);
  else SHIPS.forEach((h, i) => {
    const b = HG_CARD(i), own = shipOwned(h.id), on = cur === h.id, sel = hangSel === i;
    prBox(b.x, b.y, b.w, b.h, on ? "#102a36" : "#0b1422", sel ? "#ffffff" : on ? "#52e6ff" : "#29445a");
    ctx.fillStyle = "#050b13"; ctx.fillRect(b.x + 3, b.y + 3, 48, 48);
    ctx.drawImage(shipSprite(p, sel || on ? time * 1.2 : 0, h.id), b.x + 11, b.y + 10, 32, 32);
    text(h.name, b.x + 56, b.y + 7, "#ffffff");
    text(h.cls + " FRAME", b.x + 56, b.y + 17, HG_CLS_COL[h.cls] || "#9a98b8");
    if (own) text("M" + masteryLv(h.id), b.x + b.w - 3, b.y + 17, masteryLv(h.id) >= masteryMax() ? "#ffd23a" : PLAYER_COL, 1, "right");   // ship mastery level
    text((h.lines[0] || "NOVA FLEET").slice(0, 13), b.x + 56, b.y + 28, "#aab8ca");
    text(on ? "ACTIVE FRAME" : own ? "UNLOCKED" : String(h.cost) + " SHARDS", b.x + 56, b.y + 43, on ? "#62eaff" : own ? "#a58cff" : prBankN >= h.cost ? PROG.curCol : "#6b7280");
  });
  // the selected (or active) frame's gun and orbiters: they come with the frame
  const hi = SHIPS[hangarShown()];
  if (hi) {
    const w = WEAPONS[hi.weapon] || WEAPONS.blaster, orbs = (hi.orbiters || []).map(orbClass).filter(Boolean).slice(0, ORB.max);
    text("GUN " + w.name, 8, 207, "#aab8ca");
    text("DRONES", 8, 217, "#aab8ca");
    if (!orbs.length) text("NONE", 38, 217, "#6b7280");
    orbs.forEach((id, i) => {                      // up to 4: icon and short name (ATK2, SHD1...)
      const c = ORB.classes[id], x = 38 + i * 50, img = sprite(c.sprite || "orbiter_attack1", p, false);
      ctx.drawImage(img, x, 217 + Math.round((5 - img.height) / 2));
      text(c.short || c.name, x + 9, 217, "#ffffff");
    });
  }
  if (hangSel >= 0) {
    const lab = hangarActLabel(), live = lab !== "ACTIVE", afford = !/^BUY/.test(lab) || prBankN >= +lab.slice(4);
    prBox(HG_ACT.x, HG_ACT.y, HG_ACT.w, HG_ACT.h, live && afford ? "#102a36" : "#111116", live && afford ? "#52e6ff" : "#444455");
    text(lab, HG_ACT.x + HG_ACT.w / 2, HG_ACT.y + 7, live && afford ? "#62eaff" : "#777777", 1, "center");
  }
  const hs = SHIPS[hangarShown()];
  prBox(HG_LORE.x, HG_LORE.y, HG_LORE.w, HG_LORE.h, hangLore ? "#102a36" : "#0b1422", hangLore ? "#52e6ff" : "#527087");
  text(hangLore ? "FLEET" : "LORE", HG_LORE.x + HG_LORE.w / 2, HG_LORE.y + 3, hangLore ? "#62eaff" : "#ffffff", 1, "center");
  if (prMsgT > 0) text(prMsg, W / 2, 247, "#62eaff", 1, "center");
  else if (hs) text(hangarStatLine(hs), W / 2, 247, "#8ea9c4", 1, "center");
  prBox(HG_BACK.x, HG_BACK.y, HG_BACK.w, HG_BACK.h, "#0b1422", "#527087");
  text("BACK", HG_BACK.x + HG_BACK.w / 2, HG_BACK.y + 7, "#ffffff", 1, "center");
  prBox(HG_GO.x, HG_GO.y, HG_GO.w, HG_GO.h, "#102a36", "#52e6ff");
  text("LAUNCH", HG_GO.x + HG_GO.w / 2, HG_GO.y + 7, "#62eaff", 1, "center");
}
// a frame's LORE page: big turning sprite, name, class and its story (ships[].lore in data/config.js)
function drawHangarLore(p, h) {
  if (!h) return;
  const b = HG_PANEL, own = shipOwned(h.id), on = prShop.s2 === h.id;
  prBox(b.x, b.y, b.w, b.h, "#0b1422", "#52e6ff");
  ctx.fillStyle = "#050b13"; ctx.fillRect(b.x + 4, b.y + 4, 48, 48);
  ctx.drawImage(shipSprite(p, time * 1.2, h.id), b.x + 12, b.y + 12, 32, 32);
  text(h.name, b.x + 58, b.y + 6, "#ffffff", 2);
  text(h.cls + " FRAME", b.x + 58, b.y + 20, HG_CLS_COL[h.cls] || "#9a98b8");
  text(h.lines[0] || "NOVA FLEET", b.x + 58, b.y + 30, "#aab8ca");
  text(on ? "ACTIVE FRAME" : own ? "UNLOCKED" : String(h.cost) + " SHARDS", b.x + 58, b.y + 42, on ? "#62eaff" : own ? "#a58cff" : prBankN >= h.cost ? PROG.curCol : "#6b7280");
  for (const [r, s] of [[HG_PREV, "<"], [HG_NEXT, ">"]]) {
    prBox(r.x, r.y, r.w, r.h, "#0b1422", "#527087");
    text(s, r.x + r.w / 2, r.y + 7, "#ffffff", 1, "center");
  }
  ctx.fillStyle = "#29445a"; ctx.fillRect(b.x + 4, b.y + 57, b.w - 8, 1);
  let y = b.y + 63;
  for (const l of wrapText([h.lore || "NO RECORDS ON FILE."], 54)) {
    if (y > b.y + b.h - 8) break;
    text(l, b.x + 6, y, "#cccccc"); y += 7;
  }
  text((SHIPS.indexOf(h) + 1) + "/" + SHIPS.length, b.x + b.w - 5, b.y + b.h - 8, "#527087", 1, "right");
}
