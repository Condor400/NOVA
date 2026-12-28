"use strict";
/* NOVA: the allies
   Ranks and signature bolts of the WINGMAN and the GUNSHIP (data/allies.js), and their BOLTS, RANK and SHAPE pages
   in the Shipyard (game/shipyard.js). Rank points are saved with the pilot record (pilot.ally), bolts with the ships you
   own (prShop.bolts, prShop.bolt). How an ally flies and shoots is in game/abilities.js. */

const ALLY_RANKS = ALLIES.ranks;
const allyRankMax = () => ALLY_RANKS.length;
// ---------- ranks ----------
const allyPoints = id => pilot.ally[id] || 0;
const allyRankAt = n => ALLY_RANKS.filter(r => n >= r.points).length;
const allyRank = id => allyTry ? allyRankMax() : allyRankAt(allyPoints(id));
function allyEarn(id, n) {
  if (!ALLIES.bolts[id] || !(n > 0) || state === "title" || testFly) return;
  const was = allyRankAt(allyPoints(id));
  pilot.ally[id] = allyPoints(id) + n;
  const now = allyRankAt(allyPoints(id));
  if (now === was) return;
  statMile("allyrank", id, now);
  pilotToast({ kind: "mastery", text: wingById(id).name + " RANK " + now, sub: ALLY_RANKS[now - 1].text, col: "#5dff8a" });
  beep(1180, 0.1); pilotSave();
}
// a kill, from statKill (game/core.js): src is what did it
function allyKill(src, meteor, n) {
  if (src.startsWith("ab ")) allyEarn(src.slice(3), n * (meteor ? ALLIES.points.meteor : ALLIES.points.kill));
}

// ---------- signature bolts ----------
const allyBolts = id => ALLIES.bolts[id] || [];
const boltOpen = (id, b) => !b.price || allyTry || (prShop.bolts[id] || []).includes(b.id) || !!b.rank && allyRank(id) >= b.rank;
// the one an ally flies with: the one you picked, else its first open one; null: it has none yet
function allyBolt(id) {
  const all = allyBolts(id), t = testFly && testFly.ally;
  return t && t.id === id && all.find(b => b.id === t.bolt) || all.find(b => b.id === prShop.bolt[id] && boltOpen(id, b)) || all.find(b => boltOpen(id, b)) || null;
}
// its look, sound, trail and impact
const boltArt = name => CFG.bolts[name] || (WEAPONS[name] || {}).charged || null;
// buys a bolt, or picks one you have. Returns false when it can't be done
function boltTake(id, b) {
  if (!boltOpen(id, b)) {
    if (!pay({ gems: b.price, from: "vault" }, "bolt." + b.id)) return false;
    prShop.bolts[id] = [...(prShop.bolts[id] || []), b.id];
    statMile("bolt", id, b.id);
  }
  prShop.bolt[id] = b.id; prSave();
  return true;
}

// what an ally's rank adds to one of its numbers
const allyAdd = (id, k) => ALLY_RANKS.slice(0, allyRank(id)).reduce((n, r) => n + (r.mods[k] || 0), 0);
const boltEvery = (id, b) => Math.max(2, b.sig.every + allyAdd(id, "sigEvery"));
// An ally's entry in "abilities" with its rank's upgrades and its bolt worked in; any other entry as it is
function allyTuned(A) {
  if (!A || !ALLIES.bolts[A.id]) return A;
  const b = allyBolt(A.id);
  return { ...A, secs: A.secs + allyAdd(A.id, "secs"), recharge: Math.max(1, A.recharge + allyAdd(A.id, "recharge")), shield: (A.shield | 0) + allyAdd(A.id, "shield"),
    ...(b && { sigBolt: b.bolt, sig: { ...b.sig, every: boltEvery(A.id, b) } }) };
}

// for the run stats: [rank, rank points, bolt] at the start of the run
const allyMeta = A => A && ALLIES.bolts[A.id] ? [allyRank(A.id), Math.floor(allyPoints(A.id)), (allyBolt(A.id) || { id: "" }).id] : [];

// ---------- shapes ----------
const allyShapes = sprite => ALLIES.shapes[sprite] || [];
// the parts a design's shape is put together from (ALLIES.shapeArt), as a fit (game/parts.js); null: its own sprite
function shapeFit(sprite, d) {
  const p = (allyShapes(sprite).find(s => s.id === d.shape) || {}).parts;
  return p ? Object.fromEntries(FIT_ART.map(s => [s, [p[s] || SHAPE_PARTS.find(q => q.slot === s && q.standard).id, 1]])) : null;
}

// ---------- the pages in the Shipyard ----------
const allyOfSprite = sprite => ABILITIES.find(a => a.type === "wing" && a.sprite === sprite && ALLIES.bolts[a.id]) || null;
let boltSel = "";                                    // the bolt tapped ("" = the one it flies with)
const boltShown = id => allyBolts(id).find(b => b.id === boltSel) || allyBolt(id) || allyBolts(id)[0];
// the ally on the pad with the bolt tapped, for a test flight; null when the ship on the deck can never fly with it
function yardTestAlly() {
  const A = allyOfSprite(yardSel);
  return A && allyChoices(SHIPS.find(h => h.id === yardShip)).includes(A.id) ? { id: A.id, bolt: boltShown(A.id).id } : null;
}
// BOLTS: a card for each, what the tapped one does, and its BUY or FIT button
function boltLayout(L) {
  const B = L.body, h = L.wide ? Math.max(L.btn, Math.round(B.h * 0.12)) : Math.round((B.h - 2 * L.g) / 3);
  const act = L.wide ? { x: B.x, y: B.y + B.h - h, w: B.w, h } : { x: B.x + Math.round(B.w * 0.6), y: B.y + B.h - h, w: B.w - Math.round(B.w * 0.6), h };
  const cards = { x: B.x, y: B.y, w: B.w, h: L.wide ? Math.round(B.h * 0.45) : B.h - h - L.g };
  return { cards, act, info: L.wide ? { x: B.x, y: cards.y + cards.h + 8, w: B.w, h: act.y - cards.y - cards.h - 12 } : { x: B.x, y: act.y, w: act.x - B.x - 4, h } };
}
function boltButtons(L, add, sprite) {
  const id = allyOfSprite(sprite).id, all = allyBolts(id), P = boltLayout(L), on = allyBolt(id), b = boltShown(id), open = boltOpen(id, b), fitted = open && on === b;
  all.forEach((q, i) => add(yardCell(P.cards, all.length, 1, i, L.g), () => { boltSel = q.id; beep(740); },
    { label: q.name, gun: boltArt(q.bolt), bolt: true, sub: boltOpen(id, q) ? (on === q ? "FITTED" : "OWNED") : q.price + " " + CURRENCY, owned: boltOpen(id, q), on: q === b }));
  add(P.act, () => { if (fitted) return; const ok = boltTake(id, b); beep(ok ? 1180 : 160, 0.1); },
    { label: fitted ? "FITTED" : open ? "FIT" : "BUY: " + b.price, off: fitted || !open && prBankN < b.price, go: !fitted });
}
function drawBoltInfo(L, sprite) {
  const id = allyOfSprite(sprite).id, b = boltShown(id), R = boltLayout(L).info;
  const lines = [[b.about, "#ffd27a"], ["EVERY " + boltEvery(id, b) + " SHOTS", "#ffffff"], ...(!boltOpen(id, b) && b.rank ? [["FREE AT RANK " + b.rank, "#aab8ca"]] : [])];
  yardLines(lines, R);
}
// lines of [text, color] in a box, as big as they fit
function yardLines(lines, R, center) {
  let ts = US, out;
  const fit = () => { out = lines.flatMap(([s, c]) => wrapText([s], Math.floor((R.w - 6) / (4 * ts))).map(l => [l, c])); return out.length * 8 * ts <= R.h; };
  while (!fit() && ts > 1) ts--;
  const step = Math.min(10 * ts, Math.floor(R.h / out.length)), y = R.y + (center ? Math.max(0, Math.round((R.h - out.length * step) / 2)) : 0);
  out.forEach(([s, c], i) => text(s, center ? R.x + R.w / 2 : R.x + 3, y + i * step, c, ts, center ? "center" : "left"));
}
// RANK: the rank, its points, and what each rank adds (only the next one where there is no room)
function drawAllyRank(sprite, R) {
  const id = allyOfSprite(sprite).id, r = allyRank(id), n = Math.floor(allyPoints(id)), next = ALLY_RANKS[r];
  const head = ["RANK " + r + " OF " + allyRankMax() + "   " + n + (next ? " / " + next.points : "") + " POINTS", "#ffffff"];
  if (R.h >= (ALLY_RANKS.length + 1) * 9 * US) yardLines([head, ...ALLY_RANKS.map((q, i) => [q.points + ": " + q.text, i < r ? "#5dff8a" : i === r ? "#ffd27a" : "#8090a4"])], R, true);
  else yardLines([head, [next ? "NEXT: " + next.text : "ALL RANKS EARNED", next ? "#ffd27a" : "#5dff8a"]], R, true);
}
