"use strict";
/* NOVA: ship parts
   The Sparrow's and the Condor's parts and main guns (data/config/parts.js): buying, leveling and fitting them, the
   stats and art of a fitted ship, and the PARTS page of the Shipyard
   (game/shipyard.js, which also saves them with the paint).
   A fit is { slot: [part id, level] }. A run keeps the fit it launched with. */

const FIT_SHIPS = Object.keys(SHIP_PARTS.parts), FIT_SLOTS = SHIP_PARTS.slots.map(s => s.id), FIT_MAX = SHIP_PARTS.maxLevel;
const FIT_ART = SHIP_PARTS.slots.filter(s => s.art !== false).map(s => s.id);      // the slots that show on the ship
const FIT_ALL = Object.values(SHIP_PARTS.parts).flat(), FIT_PART = Object.fromEntries(FIT_ALL.map(p => [p.id, p]));
const PART_SHIP = Object.fromEntries(FIT_SHIPS.flatMap(id => SHIP_PARTS.parts[id].map(p => [p.id, id])));      // { part id: the ship it is for }
const fitChoices = (ship, slot) => SHIP_PARTS.parts[ship].filter(p => p.slot === slot);
const fitStandard = (ship, slot) => fitChoices(ship, slot).find(p => p.standard).id;
const partMax = id => FIT_PART[id].grow ? FIT_MAX : 1;
const fitName = p => p.slot === "weapon" ? p.name : p.name + " " + SHIP_PARTS.slots.find(s => s.id === p.slot).name;
for (const p of FIT_ALL) for (const id of Object.keys(Object.assign({}, p.boons, p.grow, ...Object.values(p.at || {})))) if (!BOON[id]) warnOnce("part " + p.id + " has unknown boon '" + id + "'");

let partLevels = {};               // { part id: level } of the parts you own (standard ones start at 1)
let fitTry = false;                // developer menu: every part at its top level (never saved)
const partLevel = id => fitTry ? partMax(id) : Math.max(FIT_PART[id].standard ? 1 : 0, partLevels[id] | 0);
// a legendary part opens once its ship has won an expedition flown from wave 1 (its record then has a best time)
const legendOpen = id => !FIT_PART[id].legend || fitTry || winsOf(FIT_PART[id].legend).best > 0;
const partPrice = id => FIT_PART[id].legend ? SHIP_PARTS.legendPrice : SHIP_PARTS.price;
// would this legendary part be one too many on this fit?
const legendFull = (fit, id) => !!FIT_PART[id].legend && FIT_SLOTS.filter(s => s !== FIT_PART[id].slot && FIT_PART[fit[s][0]].legend).length >= SHIP_PARTS.legendMax;
const buildNew = ship => Object.fromEntries(FIT_SLOTS.map(s => [s, fitStandard(ship, s)]));
// a saved list of part ids or levels, with anything unknown left out
const partFits = (id, ship, slot) => PART_SHIP[id] === ship && FIT_PART[id].slot === slot;
function buildClean(v, ship) {
  const b = buildNew(ship);
  let n = 0;
  for (const s of FIT_SLOTS) if (v && partFits(v[s], ship, s) && (!FIT_PART[v[s]].legend || ++n <= SHIP_PARTS.legendMax)) b[s] = v[s];
  if (v && Array.isArray(v.orbs)) b.orbs = orbClean(v.orbs);
  return b;
}
function partLevelsClean(v) {
  const out = {};
  for (const id in FIT_PART) { const n = clamp((v && v[id]) | 0, 0, partMax(id)); if (n) out[id] = n; }
  return out;
}
// the fit of a design's picked build; a part you don't own is replaced by the standard one
const fitOf = d => Object.fromEntries(FIT_SLOTS.map(s => { const id = d.builds[d.build][s], own = partLevel(id) > 0 ? id : fitStandard(PART_SHIP[id], s); return [s, [own, partLevel(own)]]; }));
const fitWith = (fit, id, lv) => ({ ...fit, [FIT_PART[id].slot]: [id, lv || Math.max(1, partLevel(id))] });
const fitShip = fit => PART_SHIP[fit[FIT_SLOTS[0]][0]];            // the ship a fit is for
function fitClean(v, ship) {                         // a run's saved fit for this ship (standard where a slot is missing), or null
  if (!v || typeof v !== "object" || !FIT_SHIPS.includes(ship)) return null;
  return Object.fromEntries(FIT_SLOTS.map(s => {
    const [id, lv] = Array.isArray(v[s]) && partFits(v[s][0], ship, s) ? v[s] : [fitStandard(ship, s), 1];
    return [s, [id, clamp(lv | 0, 1, partMax(id))]];
  }));
}
// what a ship is fitted with: the Shipyard's parts, or this run's on the ship you fly; null on ships without parts
const yardFit = id => FIT_SHIPS.includes(id) ? fitOf(yard[id]) : null;
const shipFit = h => !h ? null : state !== "title" && prRun.fit && fitShip(prRun.fit) === h.id ? prRun.fit : yardFit(h.id);
// ---------- orbiters on a ship with parts ----------
// A build keeps its orbiters in `orbs`, a list of classes; a run keeps the ones it launched with (prRun.orb).
const ORB_SHOP = SHIP_PARTS.orbiters, ORB_ITEM = Object.fromEntries(ORB_SHOP.map(o => [o.id, o]));
let orbOwned = {};                 // { class: 1 } of the orbiters you bought, for every ship with parts
const orbOwns = id => fitTry || !!orbOwned[id];
const orbOpen = id => fitTry || !ORB_ITEM[id].ship || shipOwned(ORB_ITEM[id].ship);
const orbCount = (list, id) => list.filter(c => c === id).length;
// a saved list with anything unknown, or more than allowed of one kind, left out
const orbClean = v => (Array.isArray(v) ? v : []).reduce((out, id) => { if (ORB_ITEM[id] && orbCount(out, id) < (ORB_ITEM[id].max || MAX_ORBITERS) && out.length < MAX_ORBITERS) out.push(id); return out; }, []);
const orbSlots = fit => { const h = SHIPS.find(h => h.id === fitShip(fit)); return Math.min(MAX_ORBITERS, computeStats({ ship: h, fit }).orbiterSlots); };
// the orbiters of a design's picked build that fit in its slots; fit: with these parts instead
const orbsOf = (d, fit = fitOf(d)) => orbClean(d.builds[d.build].orbs).filter(orbOwns).slice(0, orbSlots(fit));
const yardOrbs = id => orbsOf(yard[id]);
// the orbiters ship h flies with: its own list, or the ones fitted in the Shipyard
const orbitersOf = h => !h ? [] : !FIT_SHIPS.includes(h.id) ? h.orbiters || [] : state !== "title" && prRun.fit && fitShip(prRun.fit) === h.id ? prRun.orb || [] : yardOrbs(h.id);

// the boon levels a fit adds to the ship's own
function fitBoons(fit) {
  const out = {};
  for (const s in fit || {}) {
    const [id, lv] = fit[s], p = FIT_PART[id];
    for (const k in p.boons || {}) out[k] = (out[k] | 0) + p.boons[k];
    for (const k in p.grow || {}) out[k] = (out[k] | 0) + p.grow[k] * (lv - 1);
    for (const n in p.at || {}) if (lv >= +n) for (const k in p.at[n]) out[k] = (out[k] | 0) + p.at[n][k];
  }
  return out;
}

// a ship's mass (CFG.physics): its frame's, and what its parts add to it or take away
const fitMass = fit => Object.values(fit || {}).reduce((sum, [id]) => sum + (FIT_PART[id].mass || 0), 0);
const massOf = (h, fit = shipFit(h)) => (h.mass || CFG.physics.mass[h.hull] || 1) + fitMass(fit);
// how many signature bolts ship h saves up: what its wings hold, else its own number. 1: carried under the frame, not drawn
const boltStack = (h, fit = shipFit(h)) => Math.max(1, fit && FIT_PART[fit.wings[0]].bolts || h.bolts || CFG.sigMeter.stack);
// The main gun a ship flies with. A fitted gun reads everything from its entry in WEAPONS, but its signature bolt is the ship's own, or that of a part with `bolt`.
const fitGuns = new Map();
function shipGun(h, fit = shipFit(h)) {
  const id = fit && FIT_PART[fit.weapon[0]].weapon, mine = WEAPONS[h.weapon] || WEAPONS.blaster, w = id && WEAPONS[id] || mine;
  const bolt = fit && FIT_PART[fit.guns[0]].bolt, own = WEAPONS[bolt] || mine;       // the gun the bolt comes from
  if (w === own) return own;
  const key = (bolt || h.weapon) + ">" + (id || h.weapon);
  let g = fitGuns.get(key);
  if (!g) fitGuns.set(key, g = Object.create(w, { charged: { get: () => {
    const C = own.charged, x = k => (C[k] || 1) * (own[k] || 1) / (w[k] || 1);           // a bolt's speed and life are x its gun's
    return C && { ...C, speedMul: x("speedMul"), lifeMul: x("lifeMul") };
  } } }));
  return g;
}

// ---------- art ----------
// The Sparrow's own sprite cut into its standard parts (they have no art of their own), as grids of letters: { slot: rows }. k: dots per pixel (1 plain, 3 fine).
function fitCut(rows, k) {
  const n = rows.length, half = (n - 1) / 2, body = k > 1 ? 5 : 1, nose = (n / k - 3) / 2, under = 2 * n / k - 2;       // the core is three pixels long, with as many before it as behind
  const zone = (q, y) => y < nose * k ? "nose" : q > body ? "wings" : y < (nose + 3) * k ? "core" : "engine";
  const out = Object.fromEntries(FIT_ART.map(s => [s, rows.map((r, y) => Array.from(r, (c, x) => zone(Math.abs(x - half), y) === s ? c : "."))]));
  if (k > 1) for (let y = under; y < under + 8; y++) for (let i = 1; i <= 3; i++)          // the wings run on under the body, so a slimmer engine leaves no gap
    for (const side of [-1, 1]) out.wings[y][half + side * (body + 1 - i)] = out.wings[y][half + side * (body + 1)];
  return out;
}
const fitArts = new Map();
const fitKey = fit => FIT_ART.map(s => fit[s][0]).join();
const fitPlain = fit => FIT_ART.every(s => FIT_PART[fit[s][0]].standard);      // looks like the ship's own sprite
// { plain, fine }: the ship's rows with these parts; all standard: exactly its own sprite
function fitArt(fit) {
  const key = fitKey(fit);
  let a = fitArts.get(key);
  if (a) return a;
  const name = SHIPS.find(h => h.id === fitShip(fit)).sprite, own = { plain: SPR[name].rows, fine: FINE_SPRITES[name].rows };
  if (fitPlain(fit)) a = own;
  else {
    a = {};
    for (const [kind, k] of [["plain", 1], ["fine", 3]]) {
      const cut = FIT_ART.some(s => !FIT_PART[fit[s][0]][kind]) && fitCut(own[kind], k), G = own[kind].map(r => Array(r.length).fill("."));
      for (const s of ["wings", "engine", "core", "nose"]) {
        const art = FIT_PART[fit[s][0]][kind];
        (art ? art.rows : cut[s]).forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== ".") G[y + (art ? art.at : 0)][x] = r[x]; });
      }
      a[kind] = G;
    }
    a = { plain: a.plain.map(r => r.join("")), fine: a.fine.map(r => r.join("")) };
  }
  if (fitArts.size > 200) fitArts.clear();
  fitArts.set(key, a);
  return a;
}
// where trim and stripes go on a fitted ship: data/shipyard.js, with what its parts say instead
const fitGuides = fit => Object.assign({}, SHIPYARD.ships[fitShip(fit)], ...FIT_ART.map(s => FIT_PART[fit[s][0]].guides));

// ---------- the PARTS page ----------
// What the mounts do shows on the MOUNTS tab: a round leaving each gun, and the missiles they load. The ship's picture is drawn
// between the two: under = the missiles beneath its wings. (x, y): the ship's center, k: canvas pixels to one of its pixels
function drawMounts(h, fit, x, y, k, under) {
  const w = shipGun(h, fit), racks = wingRacks(h, fit), hidden = boltStack(h, fit) < 2, rows = fitArt(fit).plain, half = (rows.length - 1) / 2;
  if (under) {
    if (w.charged) for (const m of hidden ? [{ x: half + 3, y: 0 }] : racks) {       // a single bolt is under the frame: shown beside the ship
      const img = rackSprite(m, w.charged.look, 0, h.boltCut), s = img.width / img.fine * k;
      ctx.drawImage(img, snap(x - s / 2), snap(y - s / 2), s, s);
    }
    return;
  }
  const L = LOOKS[w.look] || LOOKS.bolt, nose = wingEdge(rows, 0) - half, at = gunMounts(h, fit), alt = w.alternate || 0;
  for (const m of at.length ? at : alt ? [{ x: -alt, y: nose }, { x: alt, y: nose }] : [{ x: 0, y: nose }]) {
    const top = m.y - (at.length ? 4 : 5) - (!hidden && racks.some(r => Math.abs(r.x - m.x) < 1) ? 2 : 0), box = (col, a, b, h) => { ctx.fillStyle = col; ctx.fillRect(snap(x + (m.x - a / 2) * k), snap(y + (top + b) * k), a * k, h * k); };
    box(colorOf(L.mid || L.trail || L.head, pal()), 1, 1, 2.4); box(colorOf(L.head || "#ffffff", pal()), 1, 0, 1.2);
  }
}
const LEGEND_COL = "#ffd23a", ORB_TAB = "orbiters";
let partSlot = FIT_SLOTS[0], partPick = "", partPage = 0;          // the slot shown, the part tapped in it ("" = the fitted one), and the page when they don't all fit
const partsData = () => yard[yardShip];
const partShown = () => partPick && partFits(partPick, yardShip, partSlot) ? partPick : fitOf(partsData())[partSlot][0];
const orbShown = () => ORB_ITEM[partPick] ? partPick : ORB_SHOP[0].id;      // the orbiter tapped on the ORBS tab
const partTryFit = () => partSlot === ORB_TAB ? fitOf(partsData()) : fitWith(fitOf(partsData()), partShown());      // the parts fitted, with the one tapped
// the orbiters to try with it: on the ORBS tab the one tapped joins them, or takes the last one's place
function partTryOrbs() {
  const fit = partTryFit(), list = orbsOf(partsData(), fit), id = orbShown(), n = orbSlots(fit);
  if (partSlot !== ORB_TAB || !n || orbCount(list, id)) return list;
  return [...list.slice(0, n - 1), id];
}
// why this orbiter can't be added to the ship now ("" = it can)
function orbBlock(id) {
  const n = orbSlots(fitOf(partsData())), list = orbsOf(partsData()), max = ORB_ITEM[id].max;
  return !n ? "NO SLOTS" : max && orbCount(list, id) >= max ? max + " AT MOST" : list.length >= n ? "SLOTS FULL" : "";
}
function orbSet(list) {
  yardChange(d => { d.builds[d.build] = { ...d.builds[d.build], orbs: list }; });
  statsDirty();
}
const orbAdd = id => orbSet([...orbsOf(partsData()), id]);
function orbRemove(id) {
  const list = orbsOf(partsData());
  list.splice(list.lastIndexOf(id), 1);
  orbSet(list);
}
// buys an orbiter, and fits it if there is room
function orbBuy(id) {
  if (!shipOwned(yardShip) || orbOwns(id) || !orbOpen(id) || !pay({ gems: SHIP_PARTS.orbiterPrice, from: "vault" }, "orbiter." + id)) { beep(160, 0.1); return; }
  orbOwned[id] = 1; yardSave(); statMile("orbiter", id, 1);
  if (!orbBlock(id)) orbAdd(id);
  beep(880, 0.08); beep(1318, 0.12);
}
function partFit(id) {
  const was = partsData().builds[partsData().build].orbs;
  yardChange(d => { d.builds[d.build] = Object.fromEntries(Object.entries(fitWith(fitOf(d), id)).map(([s, q]) => [s, q[0]])); if (was) d.builds[d.build].orbs = was; });
  mileParts();
  statsDirty();
}
// buys a part (and fits it, unless it is a legendary one too many), or its next level
function partBuy(id) {
  const lv = partLevel(id), cost = { gems: lv ? SHIP_PARTS.levelPrice : partPrice(id), from: "vault" };
  if (!shipOwned(PART_SHIP[id]) || lv >= partMax(id) || !lv && !legendOpen(id) || !pay(cost, "part." + id)) { beep(160, 0.1); return; }
  partLevels[id] = lv + 1; yardSave(); statMile("part", id, lv + 1);
  if (lv || legendFull(fitOf(partsData()), id)) mileParts(); else partFit(id);
  statsDirty(); beep(lv ? 988 : 880, 0.08); beep(1318, 0.12);
}
function partsButtons(L, add) {
  const B = L.body, d = partsData(), fit = fitOf(d), orbs = partSlot === ORB_TAB;
  const h = L.wide ? Math.max(L.btn, Math.round(B.h * 0.1)) : Math.round((B.h - 2 * L.g) / 3), rowAt = y => ({ x: B.x, y, w: B.w, h });
  const foot = L.wide ? 2 : 1, cards = { x: B.x, y: B.y + h + L.g, w: B.w, h: B.h - (h + L.g) * (1 + foot) }, end = B.y + B.h - h;
  const tabs = [...SHIP_PARTS.slots, { id: ORB_TAB, name: "ORBS" }];
  // as wide as their names need, so all of them stay readable; the same width where the short ones would get too small to tap
  const row = rowAt(B.y), tw = tabs.map(s => textWidth(s.name, US)), pad = (row.w - L.g * (tabs.length - 1) - tw.reduce((a, b) => a + b)) / tabs.length, own = pad >= 6 && pad + Math.min(...tw) >= L.btn;
  const tabAt = i => { if (!own) return yardCell(row, tabs.length, 1, i, L.g); const x = Math.round(row.x + tw.slice(0, i).reduce((a, b) => a + b + pad + L.g, 0)); return { ...row, x, w: Math.round(row.x + tw.slice(0, i + 1).reduce((a, b) => a + b + pad + L.g, 0)) - L.g - x }; };
  tabs.forEach((s, i) => add(tabAt(i), () => { partSlot = s.id; partPick = ""; partPage = 0; beep(660); }, { label: s.name, on: partSlot === s.id }));
  // the builds, then what to do with the part shown: FIT or BUY, and LEVEL UP
  const builds = L.wide ? rowAt(end - h - L.g) : { ...rowAt(end), w: Math.round((B.w - 2 * L.g) * 0.43) };
  const acts = L.wide ? rowAt(end) : { ...rowAt(end), x: builds.x + builds.w + L.g, w: B.w - builds.w - L.g };
  d.builds.forEach((b, i) => add(yardCell(builds, d.builds.length, 1, i, L.g), () => { yardChange(q => { q.build = i; }); if (!orbs) partPick = ""; statsDirty(); beep(880); }, { label: "BUILD " + (i + 1), on: d.build === i }));
  const rich = n => prBankN >= n, mine = shipOwned(yardShip);         // parts wait until the ship is yours
  if (orbs) { orbButtons(L, add, cards, acts, rich, mine); return; }
  const id = partShown(), lv = partLevel(id), on = fit[partSlot][0] === id;
  const all = fitChoices(yardShip, partSlot), n = all.length > 4 ? 3 : L.wide ? 2 : 4, paged = !L.wide && all.length > 4, cols = paged ? 4 : n, rows = L.wide ? Math.max(n, Math.ceil(all.length / cols)) : 1;       // more than four on a small panel: three at a time, and MORE
  const list = paged ? all.slice(partPage * n, partPage * n + n) : all;
  if (paged) add(yardCell(cards, cols, 1, 3, L.g), () => { partPage = (partPage + 1) % Math.ceil(all.length / n); beep(660); }, { label: "MORE" });
  list.forEach((p, i) => add(yardCell(cards, cols, rows, i, L.g), () => { partPick = p.id; beep(740); },
    { label: p.name, part: p.id, sub: fit[partSlot][0] === p.id ? "FITTED" : partLevel(p.id) ? "OWNED" : legendOpen(p.id) ? partPrice(p.id) + " " + CURRENCY : "LOCKED", legend: !!p.legend, locked: !partLevel(p.id) && !legendOpen(p.id), pips: p.grow && partLevel(p.id), owned: partLevel(p.id) > 0, gun: partSlot === "weapon" && shipGun(SHIPS.find(h => h.id === yardShip), fitWith(fit, p.id)), pic: d, fit: fitWith(fit, p.id), on: id === p.id }));
  const open = legendOpen(id), full = lv && !on && legendFull(fit, id);
  add(yardCell(acts, 2, 1, 0, L.g), () => { if (!lv) partBuy(id); else if (full) beep(160, 0.1); else if (!on) { partFit(id); beep(1180); } },
    full ? { label: SHIP_PARTS.legendMax + " LEGENDARY AT MOST", off: true } : lv ? { label: on ? "FITTED" : "FIT", off: on, go: !on }
      : { label: open ? "BUY: " + partPrice(id) : "LOCKED", off: !open || !mine || !rich(partPrice(id)), go: open });
  add(yardCell(acts, 2, 1, 1, L.g), () => partBuy(id),
    !FIT_PART[id].grow ? { label: "NO LEVELS", off: true } : lv >= FIT_MAX ? { label: "MAX LEVEL", off: true } : { label: lv ? "LEVEL UP: " + SHIP_PARTS.levelPrice : "LEVEL UP", off: !mine || !lv || !rich(SHIP_PARTS.levelPrice), go: true });
}
// the ORBS tab: a card for each kind, then BUY or ADD, and REMOVE
function orbButtons(L, add, cards, acts, rich, mine) {
  const list = orbsOf(partsData()), id = orbShown(), have = orbOwns(id), open = orbOpen(id), no = orbBlock(id), n = orbCount(list, id);
  ORB_SHOP.forEach((o, i) => { const k = orbCount(list, o.id), own = orbOwns(o.id);
    add(yardCell(cards, ORB_SHOP.length, 1, i, L.g), () => { partPick = o.id; beep(740); },
      { label: o.name, orb: o.id, sub: k > 1 ? k + " FITTED" : k ? "FITTED" : own ? "OWNED" : orbOpen(o.id) ? SHIP_PARTS.orbiterPrice + " " + CURRENCY : "LOCKED", owned: own, locked: !own && !orbOpen(o.id), on: id === o.id }); });
  add(yardCell(acts, 2, 1, 0, L.g), () => { if (!have) orbBuy(id); else if (no || !mine) beep(160, 0.1); else { orbAdd(id); beep(1180); } },
    have ? { label: no || "ADD", off: !!no || !mine, go: !no } : { label: open ? "BUY: " + SHIP_PARTS.orbiterPrice : "LOCKED", off: !open || !mine || !rich(SHIP_PARTS.orbiterPrice), go: open });
  add(yardCell(acts, 2, 1, 1, L.g), () => { if (!n) beep(160, 0.1); else { orbRemove(id); beep(440); } }, { label: "REMOVE", off: !n });
}
// what drawPartInfo writes about the orbiter tapped, in the same form as partCompare
function orbInfo() {
  const id = orbShown(), o = ORB_ITEM[id], c = ORB_CLASSES[id], h = SHIPS.find(h => h.id === yardShip), fit = fitOf(partsData()), st = computeStats({ ...shipBuild(h), fit }), n = orbSlots(fit), used = orbsOf(partsData(), fit).length;
  const more = !n && orbSlots(fitWith(fit, fit.core[0], Math.max(2, fit.core[1]))), rows = [["SLOTS IN USE", null, used + "/" + n, n ? null : false]];
  if (c.power) rows.push(["SHIELD BACK IN", null, Math.round(c.cooldown * st.orbiterCooldown / c.charge) + " S", null]);
  if (c.mods && c.mods.boltRearm) rows.push(["BOLT LOAD TIME", null, "-" + Math.round((1 - c.mods.boltRearm.mul) * 100) + "%", true]);
  if (c.mods && c.mods.shatterShards) rows.push(["SPARKS PER MEDIUM METEOR", null, "+" + c.mods.shatterShards.add, true], ["BIG METEORS BREAK TWICE", null, "+" + Math.round(c.mods.chainChance.add * 100) + "%", true], ["DAMAGE TO GIANT METEORS", null, "+" + c.mods.rockDamage.add, true]);
  return { title: o.name + " ORBITER", note: orbOwns(id) ? "OWNED, FOR BOTH SHIPS" : orbOpen(id) ? "COSTS " + SHIP_PARTS.orbiterPrice + " " + CURRENCY : "LOCKED", rows,
    about: !orbOpen(id) ? "BUILD THE " + SHIPS.find(h => h.id === o.ship).name + " TO UNLOCK IT" : !n ? (more ? "LEVEL UP YOUR CORE TO 2 FOR " + more + " SLOT" + (more > 1 ? "S" : "") : "THIS CORE HAS NO ORBITER SLOTS") : o.about };
}
// the deck's ship with these orbiters round it, on the rim of its pad; on the ORBS tab a free slot is an empty ring
function drawPadOrbs(P, p) {
  const list = partTryOrbs(), n = partSlot === ORB_TAB ? orbSlots(partTryFit()) : list.length, k = Math.max(1, Math.round(P.k * 0.7)), R = Math.min(P.r - 3, P.ship.x - 2 * k);
  for (let i = 0; i < n; i++) {
    const a = time * ORB.spin * 0.35 + i * Math.PI * 2 / n, x = P.ship.x + Math.cos(a) * R, y = P.ship.y + Math.sin(a) * R;
    if (list[i]) { const img = sprite(ORB_CLASSES[list[i]].sprite, p, false, true), w = img.width / img.fine * k, h = img.height / img.fine * k; ctx.drawImage(img, snap(x - w / 2), snap(y - h / 2), w, h); }
    else { ctx.strokeStyle = "#62eaff"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 1.6 * k, 0, Math.PI * 2); ctx.stroke(); }
  }
}
// the deck on this page: the ship's pad, and a box for the part's stats beside or under it.
// On a deck too low for the button that shows the other ship (yardSwap), that button goes under a smaller pad: swap is its place then.
function partsDeck(L) {
  const D = L.deck, b = yardSwap(L), rows = SPR[yardSprite(yardShip)].rows.length, g = 5, side = D.w > D.h, y0 = D.y + Math.round(D.h * 0.13) + 9, h = D.y + D.h - y0 - 4;
  const size = side ? Math.min(h, Math.round(D.w * 0.42)) : Math.min(D.w - 12, Math.round(h * 0.56)), r = Math.floor(size / 2);
  const ship = side ? { x: D.x + g + r, y: Math.round(y0 + h / 2) } : { x: Math.round(D.x + D.w / 2), y: y0 + r };
  if (side && b.x + b.w + g > ship.x + r + g) {
    const swap = { ...b, y: D.y + D.h - b.h - 2 }, r = Math.floor((swap.y - D.y - 1) / 2), x = b.x + b.w + g, y = Math.max(D.y, HUD_TAP) + 3;
    return { r, k: Math.max(1, Math.floor((r - 2) / (rows * 0.68))), ship: { x: Math.round(b.x + b.w / 2), y: D.y + r }, swap, info: { x, y, w: D.x + D.w - x - 4, h: D.y + D.h - y - 4 } };
  }
  const left = side ? ship.x + r + g : D.x + g, top = side ? Math.max(D.y, HUD_TAP) + 3 : y0 + 2 * r + g;
  return { r, k: Math.max(1, Math.floor((r - 6) / (rows * 0.68))), ship, info: { x: left, y: top, w: D.x + D.w - left - 4, h: D.y + D.h - top - 4 } };
}
const partValue = (id, st, w) => {
  const show = SHIP_PARTS.stats[id].show, v = show === "gap" ? st[id] * w.gapMul : show === "speed" ? st[id] * w.speedMul : st[id];
  return show === "percent" ? Math.round(v * 100) + "%" : show === "yesno" ? (v > 0 ? "YES" : "NO") : show === "range" ? String(Math.round(st.shotSpeed * w.speedMul * v * w.lifeMul)) : show === "whole" || v >= 20 ? String(Math.round(v)) : v.toFixed(v < 1 ? 3 : 2);
};
// { title, note, rows: [stat, before, after, better], rating }: the part shown against what is fitted now;
// for the fitted part, its next level against this one; at its top level there is nothing to come, so what it gives now
// (before is null), better or worse than the standard part at level 1
function partCompare() {
  const h = SHIPS.find(h => h.id === yardShip), fit = fitOf(partsData()), id = partShown(), lv = partLevel(id), on = fit[partSlot][0] === id, up = on && lv < partMax(id), held = on && !up;
  const st = f => computeStats({ ...shipBuild(h), fit: f }), next = fitWith(fit, id, up ? lv + 1 : lv), from0 = held ? fitWith(fit, fitStandard(yardShip, partSlot), 1) : fit, was = st(from0), now = st(next), w0 = shipGun(h, from0), w1 = shipGun(h, next), rows = [];
  for (const s in SHIP_PARTS.stats) {
    const a = partValue(s, was, w0), b = partValue(s, now, w1);
    const gun = held && partSlot === "weapon" && ["gap", "speed", "range"].includes(SHIP_PARTS.stats[s].show);      // a fitted gun always lists these
    const most = statAtMax(s, now[s]);                       // listed even with no change, so it shows that more of it would be wasted
    if (a !== b || gun || most) rows.push([SHIP_PARTS.stats[s].name + (most ? " (MAX)" : ""), held ? null : a, b, a === b ? null : a === "YES" ? false : b === "YES" || parseFloat(b) > parseFloat(a) !== !!SHIP_PARTS.stats[s].low]);
  }
  const m0 = massOf(h, from0).toFixed(2), m1 = massOf(h, next).toFixed(2);
  const own = FIT_PART[id].mass || 0;                         // what this part itself adds, after the name
  if (m0 !== m1 || own) rows.push(["MASS" + (own ? " (" + (own > 0 ? "+" : "") + own.toFixed(2) + ")" : ""), held ? null : m0, m1, m0 === m1 ? null : +m1 < +m0]);
  if (partSlot === "wings" && FIT_PART[next.wings[0]].bolts) { const a = boltStack(h, from0), b = boltStack(h, next); rows.push(["BOLTS HELD", held ? null : String(a), String(b), a === b ? null : b > a]); }
  const P = FIT_PART[id], from = P.legend && SHIPS.find(h => h.id === P.legend).name, locked = !lv && !legendOpen(id);
  return { title: fitName(P), legend: !!P.legend, note: locked ? "LEGENDARY, LOCKED" : !lv ? "COSTS " + partPrice(id) + " " + CURRENCY : !FIT_PART[id].grow ? (on ? "FITTED" : "OWNED") : up ? "LEVEL " + lv + " > " + (lv + 1) : "LEVEL " + lv + (lv >= FIT_MAX ? " (MAX)" : " OF " + FIT_MAX),
    rows, about: locked ? (shipOwned(P.legend) ? "FLY THE " + from : "BUILD THE " + from + ". FLY IT") + " FROM WAVE 1 THROUGH WAVE " + EXPED.sectors + " TO UNLOCK IT" : P.about || "", rating: [held ? null : shipRating(was, h, w0), shipRating(now, h, w1)] };
}
function drawPartInfo(R) {
  const C = partSlot === ORB_TAB ? orbInfo() : partCompare();
  let ts = US, about, lines;
  const fit = () => { about = C.about ? wrapText([C.about], Math.floor((R.w - 12) / (4 * ts))) : []; lines = (C.rating ? 5 : 4) + Math.max(C.rows.length, 1 - about.length) + about.length; };
  fit();
  while (ts > 1 && (lines * 8 * ts > R.h - 8 || Math.max(textWidth(C.title, ts) + textWidth("0000", ts) + 12, 40 * 4 * ts) > R.w - 12)) { ts--; fit(); }
  const step = Math.min(11 * ts, Math.floor((R.h - 4) / lines)), x = R.x + 6, x1 = R.x + R.w - 6;
  prBox(R.x, R.y, R.w, Math.min(R.h, Math.round(step * (lines - 1.2)) + 10), "#0b1422", "#29445a");
  let y = R.y + 5;
  text(C.title, x, y, C.legend ? LEGEND_COL : "#ffffff", ts);
  text(String(prBankN), x1, y, PROG.curCol, ts, "right"); prCurIcon(x1 - textWidth(String(prBankN), ts) - 9, y - 1);
  text(C.note, x, y += step, PLAYER_COL, ts);
  for (const l of about) text(l, x, y += step, "#ffd27a", ts);
  y += Math.round(step * 0.4);
  const c1 = x1 - textWidth("000%", ts), c0 = c1 - textWidth(" > 000%", ts);
  const row = (name, a, b, good) => {
    y += step;
    text(name, x, y, "#aab8ca", ts);
    if (a !== null) { text(a, c0, y, "#aab8ca", ts, "right"); text(">", c0 + 6 * ts, y, "#527087", ts); }
    text(b, x1, y, good === null ? "#ffffff" : good ? "#5dff8a" : "#ff7a6e", ts, "right");
  };
  C.rows.forEach(r => row(...r));
  if (!C.rows.length && !about.length) text("SAME STATS", x, y += step, "#aab8ca", ts);
  if (!C.rating) return;
  y += Math.round(step * 0.4);
  row("RATING", C.rating[0] === null ? null : String(C.rating[0]), String(C.rating[1]), C.rating[0] === null || C.rating[0] === C.rating[1] ? null : C.rating[1] > C.rating[0]);
}
