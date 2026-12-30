"use strict";
/* NOVA: the Shipyard
   The Hangar's SHIPYARD tab: parts for the Sparrow and the Condor (game/parts.js), paint and trim for
   the ships in SHIPYARD.ships (data/shipyard.js), and stripes for mastery or an ally's rank.
   An ally's BOLTS, RANK and SHAPE pages are in game/allies.js. It uses the whole field, not the 240 x 256
   screen, so its buttons are at least 44 css px on every device. Changes are
   saved as you make them. shipSprite() (engine/render.js) asks yardArt() how a
   ship looks; hitbox, engines and guns come from its normal sprite (shipRows()). */

const YARD_KEY = "arcade." + GAME_ID + ".yard", YARD_SHIPS = Object.keys(SHIPYARD.ships).filter(id => !SHIPYARD.ships[id].ally);
let yardShip = YARD_SHIPS[0];                        // the ship of yours on the deck
const YARD_ALLIES = Object.keys(SHIPYARD.ships).filter(id => SHIPYARD.ships[id].ally);
const yardStock = id => SHIPYARD.ships[id].stock || SHIPYARD.jobs[0].paint;      // a ship's normal colors
const yardSprite = id => SHIPYARD.ships[id].ally ? id : SHIPS.find(h => h.id === id).sprite;
let yard = {};                                       // { id: { paint, trim, ink } }, and for a ship with parts its builds [{ slot: part id }] and which one is picked (build)
const yardCopy = d => ({ paint: { ...d.paint }, trim: d.trim, ink: d.ink, ...(d.shape && { shape: d.shape }), ...(d.builds && { builds: d.builds.map(b => ({ ...b })), build: d.build }) });
const yardNew = id => yardCopy({ paint: yardStock(id), trim: SHIPYARD.trims[0].id, ink: SHIPYARD.stripeStart, ...(allyShapes(id).length && { shape: allyShapes(id)[0].id }), ...(FIT_SHIPS.includes(id) && { builds: Array.from({ length: SHIP_PARTS.builds }, () => buildNew(id)), build: 0 }) });
const yardInkOpen = (id, c) => !c.mastery || (SHIPYARD.ships[id].ally ? yardStripes(id) >= yardInkRank(c) : masteryLv(id) >= c.mastery);      // is this stripe color earned?
const yardInkRank = c => SHIPYARD.stripesAt.filter(n => n <= c.mastery).length;          // the ally rank that earns it
function yardLoad() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(YARD_KEY) || "null"); } catch (e) {}
  yard = {}; yardUndo.length = 0; yardArts.clear();
  partLevels = partLevelsClean(s && s.parts);
  orbOwned = {}; for (const o of ORB_SHOP) if (s && s.orbs && s.orbs[o.id]) orbOwned[o.id] = 1;
  for (const id in SHIPYARD.ships) {
    const d = yard[id] = yardNew(id), v = s && s.ships && s.ships[id];
    if (!v || typeof v !== "object") continue;
    for (const q of SHIPYARD.slots) if (v.paint && /^#[0-9a-f]{6}$/.test(v.paint[q.id])) d.paint[q.id] = v.paint[q.id];
    if (SHIPYARD.trims.some(t => t.id === v.trim)) d.trim = v.trim;
    if (SHIPYARD.stripeColors.some(t => t.id === v.ink && yardInkOpen(id, t))) d.ink = v.ink;
    if (d.shape && allyShapes(id).some(t => t.id === v.shape)) d.shape = v.shape;
    if (d.builds) { d.builds = d.builds.map((b, i) => buildClean(Array.isArray(v.builds) && v.builds[i], id)); d.build = clamp(v.build | 0, 0, d.builds.length - 1); }
  }
}
function yardSave() { try { saveItem(YARD_KEY, JSON.stringify({ v: 1, ships: yard, parts: partLevels, orbs: orbOwned })); } catch (e) {} }

// ---------- a design's art ----------
const yardStripes = id => { if (SHIPYARD.ships[id].ally) return allyRank(allyOfSprite(id).id); const lv = masteryLv(id); return SHIPYARD.stripesAt.filter(n => lv >= n).length; };
const yardSlotKeys = { hull: "123456789", glow: "cCd", glass: "ef", trim: "vVwbx", engine: "oOpq" };         // fine art's letters
const yardPlainKeys = { hull: "AMDK", glow: "Cc", glass: "G", trim: "Bb", engine: "E" };                     // the normal sprite's
// a stripe color too close to the hull's or the trim's to show on the wings: the wing stripes then get a dark line on both sides
function yardStripeHides(d) {
  const a = SHIPYARD.stripeColors.find(q => q.id === d.ink).color;
  const near = b => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 90;
  return d.trim !== "wings" && near(d.paint.hull) || d.trim !== "none" && near(d.paint.trim);
}
// the normal and fine rows a ship is painted on: its sprite, or its parts
const yardBase = (id, fit) => fit ? fitArt(fit) : { plain: SPR[yardSprite(id)].rows, fine: FINE_SPRITES[yardSprite(id)].rows };
// the ship's fine rows with trim (its wing letters) and stripes (S lit, s shaded, t their dark lines) painted in
function yardFineRows(id, trim, stripes, lined, fit) {
  const Y = fit ? fitGuides(fit) : SHIPYARD.ships[id], G = yardBase(id, fit).fine.map(r => [...r]), n = G.length, c = (n - 1) / 2;
  const dye = { 1: "v", 2: "v", 3: "V", 4: "V", 5: "w", 6: "b", 7: "b" }, E = Y.edge;
  const edgeAt = q => {
    let i = 1;
    while (i < E.length - 1 && q > E[i][0]) i++;
    const [a, b] = [E[i - 1], E[i]];
    return Math.round(a[1] + (b[1] - a[1]) * clamp((q - a[0]) / (b[0] - a[0]), 0, 1));
  };
  for (let x = 0; x < n; x++) {
    const q = Math.abs(x - c), wing = q >= Y.wing[0] && q <= Y.wing[1], s = x <= c ? "S" : "s";
    const top = wing ? G.findIndex((g, y) => y >= edgeAt(q) - 2 && g[x] !== ".") : -1;
    for (let y = 0; y < n; y++) {
      const to = dye[G[y][x]];
      if (!to) continue;
      if (trim === "tips" && q >= Y.tip || trim === "tail" && y >= Y.tail && q >= Y.wing[0]) G[y][x] = to;
      else if (trim === "wings" && wing && q < Y.wing[1] && y > top && G[y][x] !== "1") G[y][x] = to;    // the wings' light outline stays
      else if (trim === "edge" && top >= 0 && y >= top && y < top + 3) G[y][x] = y === top ? "v" : to;
    }
    if (wing) for (let i = 0; i < Math.min(stripes, 2); i++) for (let y = edgeAt(q) + Y.wingStripes[i] - 1, j = -1; j < 3; j++, y++)
      if ((lined || j === 0 || j === 1) && G[y] && G[y + 1] && G[y][x] !== "." && G[y + 1][x] !== ".") G[y][x] = j === 0 || j === 1 ? s : "t";
    if (stripes > 2) [Y.noseStripe, Y.tailStripe].forEach(([row, out], i) => {
      if (stripes >= 3 + i && q <= out) for (let y = row; y < row + 2; y++) if (/[1-9]/.test(G[y][x])) G[y][x] = s;
    });
  }
  return G.map(g => g.join(""));
}
// the same on the normal sprite: a pixel takes what its middle dot became
function yardPlainRows(id, fine, fit) {
  const base = yardBase(id, fit), was = base.fine;
  return base.plain.map((r, y) => Array.from(r, (k, x) => {
    const a = fine[y * 3 + 1][x * 3 + 1];
    if (!/[WAMDBbKCc]/.test(k) || a === was[y * 3 + 1][x * 3 + 1]) return k;
    return /[Ss]/.test(a) ? a : /[vV]/.test(a) ? "B" : /[wbx]/.test(a) ? "b" : k;
  }).join(""));
}
// every letter's color: a paint color left alone keeps the ship's own tones, the others get lit and shaded ones
function yardColors(id, d, fine) {
  const name = yardSprite(id), base = (fine ? FINE_SPRITES : SPR)[name].colors || PALETTE.shipColors;
  const p = d.paint, DK = "#10183a", T = {}, out = { ...base };
  const nine = SHIPYARD.hullTones[p.hull] || ["#ffffff", mixHex(p.hull, "#ffffff", 0.74), mixHex(p.hull, "#ffffff", 0.4), p.hull,
    mixHex(p.hull, DK, 0.22), mixHex(p.hull, DK, 0.42), mixHex(p.hull, DK, 0.58), mixHex(p.hull, DK, 0.75), mixHex(p.hull, DK, 0.86)];
  if (fine) {
    nine.forEach((h, i) => { T[i + 1] = h; });
    T.c = mixHex(p.glow, "#ffffff", 0.65); T.C = p.glow; T.d = mixHex(p.glow, DK, 0.42);
    T.e = p.glass; T.f = mixHex(p.glass, "#060a1c", 0.4);
    T.v = mixHex(p.trim, "#ffffff", 0.48); T.V = p.trim; T.w = mixHex(p.trim, DK, 0.25); T.b = mixHex(p.trim, DK, 0.45); T.x = mixHex(p.trim, DK, 0.64);
    T.o = mixHex(p.engine, "#ffffff", 0.76); T.O = p.engine; T.p = mixHex(p.engine, "#c02a10", 0.42); T.q = mixHex(p.engine, "#2a0c10", 0.62);
  } else {
    T.A = nine[1]; T.M = nine[3]; T.D = nine[5]; T.K = nine[7];
    T.C = p.glow; T.c = mixHex(p.glow, DK, 0.42); T.G = p.glass; T.B = p.trim; T.b = mixHex(p.trim, DK, 0.45); T.E = p.engine;
  }
  const keys = fine ? yardSlotKeys : yardPlainKeys;
  for (const s in keys) for (const k of keys[s]) if (p[s] !== yardStock(id)[s] || !out[k]) out[k] = T[k];
  out.S = SHIPYARD.stripeColors.find(q => q.id === d.ink).color; out.s = mixHex(out.S, DK, 0.24); out.t = mixHex(d.trim === "wings" ? p.trim : p.hull, DK, 0.75);
  return out;
}
// { key, rows, colors } of a design with this many stripes, on the parts of `fit` (default: the design's own); kept, so painting happens only when something changes
const yardArts = new Map();
function yardArtOf(id, d, stripes, fine, fit = d.builds ? fitOf(d) : shapeFit(id, d)) {
  const key = (fine ? "F" : "N") + id + SHIPYARD.slots.map(s => d.paint[s.id]).join("") + d.trim + (stripes ? d.ink + stripes : "") + (fit ? fitKey(fit) : "");
  let a = yardArts.get(key);
  if (!a) {
    if (yardArts.size > 300) yardArts.clear();
    const F = yardFineRows(id, d.trim, stripes, yardStripeHides(d), fit);
    yardArts.set(key, a = { key, rows: fine ? F : yardPlainRows(id, F, fit), colors: yardColors(id, d, fine) });
  }
  return a;
}
// how a ship (its hull id, or an ally's sprite) looks in the game, asked by shipSprite; null: as its sprite is drawn
function yardArt(id, fine) {
  const d = yard[id];
  if (!d) return null;
  const n = yardStripes(id), fit = d.builds ? shipFit({ id }) : shapeFit(id, d);
  if (!n && (!fit || d.builds && fitPlain(fit)) && d.trim === "none" && SHIPYARD.slots.every(s => d.paint[s.id] === yardStock(id)[s.id])) return null;
  return yardArtOf(id, d, n, fine, fit || undefined);
}

// ---------- the page ----------
const YARD_TABS = ["PARTS", "PAINT", "COLORS", "TRIM", "STRIPES", "ALLY"], yardTabs = id => SHIPYARD.ships[id].ally ? ["BOLTS", "RANK", "PAINT", "COLORS", "TRIM", ...(allyShapes(id).length ? ["SHAPE"] : [])] : YARD_TABS;
let yardSel = yardShip, yardAlly = YARD_ALLIES[0];   // the ship being painted, and the ally on the second pad
let yardOpen = false, yardTab = "PARTS", yardSlot = 0, yardFamily = 0;
const yardUndo = [];
const YARD_UNDO_MAX = 40;
function yardFindFamily() {                          // show the shades of the color being changed, when it is one of them
  const c = yard[yardSel].paint[SHIPYARD.slots[yardSlot].id], f = SHIPYARD.swatches.findIndex(r => r.includes(c));
  if (f >= 0) yardFamily = f;
}
const yardName = id => SHIPYARD.ships[id].name || SHIPS.find(h => h.id === id).name;
const yardJobs = id => SHIPYARD.jobs.map(j => j.name === SHIPYARD.ships[id].stockJob ? { ...j, paint: yardStock(id) } : j);
// the ally on the pad beside a ship: the one it flies with, or the first if that one can't be painted (the PRIME WINGMAN)
const yardAllyOf = id => { const s = shipWingman(SHIPS.find(h => h.id === id)).sprite; return YARD_ALLIES.includes(s) ? s : YARD_ALLIES[0]; };
function yardSelect(id) {
  yardSel = id;
  if (SHIPYARD.ships[id].ally) yardAlly = id;
  else if (id !== yardShip) { yardShip = id; partPick = ""; partPage = 0; yardAlly = yardAllyOf(id); }
  boltSel = "";
  if (!yardTabs(id).includes(yardTab)) yardTab = SHIPYARD.ships[id].ally ? "BOLTS" : "PAINT";
  yardFindFamily();
}
// opens on the ship you fly, or on the one last seen here
function openYard() { yardOpen = true; if (YARD_SHIPS.includes(prShop.s2)) yardShip = prShop.s2; yardSel = yardShip; yardAlly = yardAllyOf(yardShip); yardTab = "PARTS"; partSlot = FIT_SLOTS[0]; partPick = ""; partPage = 0; yardSlot = 0; yardUndo.length = 0; yardFindFamily(); beep(880); }
function yardChange(fn) {
  const d = yard[yardSel], was = yardCopy(d);
  fn(d);
  if (JSON.stringify(d) === JSON.stringify(was)) return;
  yardUndo.push({ id: yardSel, d: was }); if (yardUndo.length > YARD_UNDO_MAX) yardUndo.shift();
  yardSave();
}
// Where everything goes on this screen: the deck beside the panel, or above it on an upright or square one.
function yardLayout() {
  const css = screenGeo ? screenGeo.s : 1.5, btn = Math.ceil(44 / css), g = 3, wide = FW > FH * 1.1;
  const top = HUD_TAP ? HUD_TAP + 32 : 22, bottom = FH - 4 - (screenGeo && screenGeo.land ? Math.ceil((screenGeo.sB || 0) / css) : 0);
  const bar = clamp(Math.round(FH * 0.07), btn, Math.round(btn * 1.4));
  const w = wide ? Math.max(8 * (btn + g), Math.min(Math.round(FW * 0.46), 430)) : Math.min(FW - 8, 620);
  const body = wide ? bottom - top - 2 * (bar + g + 2) : 3 * clamp(Math.round(FH * 0.11), btn, 90) + 2 * g;
  const x = wide ? FW - w - 4 : Math.floor((FW - w) / 2), y = bottom - body - 2 * (bar + g + 2);
  return { wide, g, btn, top, x, y, w,
    tabs: { x, y, w, h: bar }, body: { x, y: y + bar + g + 2, w, h: body }, foot: { x, y: bottom - bar, w, h: bar },
    deck: wide ? { x: 0, y: TOP, w: x - 4, h: FH - TOP } : { x: 0, y: TOP, w: FW, h: y - 4 - TOP } };
}
// cell i of a cols x rows grid in a box
function yardCell(b, cols, rows, i, g) {
  const c = i % cols, r = Math.floor(i / cols), x0 = Math.round(b.x + c * (b.w + g) / cols), y0 = Math.round(b.y + r * (b.h + g) / rows);
  return { x: x0, y: y0, w: Math.round(b.x + (c + 1) * (b.w + g) / cols) - g - x0, h: Math.round(b.y + (r + 1) * (b.h + g) / rows) - g - y0 };
}
// the button that brings the other ship of yours onto the deck: under the ship's name, at the left
const yardSwap = L => ({ x: L.deck.x + 4, y: yardNameY(L) + 7 * US + 9, w: Math.round(Math.min(L.deck.w * 0.45, 26 + 48 * US)), h: L.btn });
function yardNameY(L) {                             // over the bay door, or under it when the letters don't fit there
  const D = L.deck, over = HUD_TAP ? L.top : D.y + 6, band = D.y + Math.round(D.h * 0.13);
  return over + 7 * US + 7 > band ? band + 11 : over;
}
// every button on the page: { r: where, act: what a tap does, ... how it is drawn }. Drawing and taps share this list.
function yardButtons(L) {
  const out = [], d = yard[yardSel], n = yardStripes(yardSel), tabs = yardTabs(yardSel), add = (r, act, o) => out.push({ r, act, ...o });
  tabs.forEach((t, i) => add(yardCell(L.tabs, tabs.length, 1, i, L.g), () => { if (t === "ALLY") yardSelect(yardAlly); else yardTab = t; if (t === "COLORS") yardFindFamily(); beep(660); }, { label: t, on: yardTab === t }));
  if (yardTab === "PARTS") partsButtons(L, add);
  if (yardTab === "PAINT") yardJobs(yardSel).forEach((j, i) => add(yardCell(L.body, L.wide ? 3 : 5, L.wide ? 5 : 3, i, L.g),
    () => { yardChange(q => { q.paint = { ...j.paint }; }); beep(988); },
    { label: j.name, pic: { ...d, paint: j.paint }, on: SHIPYARD.slots.every(s => d.paint[s.id] === j.paint[s.id]) }));
  if (yardTab === "COLORS") {
    const row = i => { const c = yardCell(L.body, 1, 3, i, L.g); return { ...c, h: Math.min(c.h, 84), y: L.body.y + i * (Math.min(c.h, 84) + L.g) }; };
    SHIPYARD.slots.forEach((s, i) => add(yardCell(row(0), 5, 1, i, L.g), () => { yardSlot = i; yardFindFamily(); beep(660); }, { label: s.name, chip: d.paint[s.id], on: yardSlot === i }));
    const slot = SHIPYARD.slots[yardSlot].id;
    SHIPYARD.swatches.forEach((f, i) => add(yardCell(row(1), 8, 1, i, 2), () => { yardFamily = i; beep(660); }, { shades: f, on: yardFamily === i }));
    SHIPYARD.swatches[yardFamily].forEach((c, i) => add(yardCell(row(2), 8, 1, i, 2), () => { yardChange(q => { q.paint[slot] = c; }); beep(988); }, { fill: c, on: d.paint[slot] === c }));
  }
  if (yardTab === "TRIM") SHIPYARD.trims.forEach((t, i) => add(yardCell(L.body, L.wide ? 2 : 5, L.wide ? 3 : 1, i, L.g),
    () => { yardChange(q => { q.trim = t.id; }); beep(988); }, { label: t.name, pic: { ...d, trim: t.id }, on: d.trim === t.id }));
  if (yardTab === "BOLTS") boltButtons(L, add, yardSel);
  if (yardTab === "SHAPE") allyShapes(yardSel).forEach((s, i) => add(yardCell(L.body, 3, 2, i, L.g),
    () => { yardChange(q => { q.shape = s.id; }); beep(988); }, { label: s.name, pic: { ...d, shape: s.id }, on: d.shape === s.id }));
  if (yardTab === "STRIPES" || yardTab === "RANK") {
    const h = Math.round(L.body.h / 3), b = { ...L.body, y: L.body.y + h, h: L.body.h - h };
    SHIPYARD.stripeColors.forEach((c, i) => add(yardCell(b, L.wide ? 2 : 3, L.wide ? 3 : 2, i, L.g),
      () => { if (!yardInkOpen(yardSel, c)) { beep(160, 0.1); return; } yardChange(q => { q.ink = c.id; }); beep(988); },
      { label: yardInkOpen(yardSel, c) ? c.name : yardTab === "RANK" ? "RANK " + yardInkRank(c) : "MASTERY " + c.mastery, off: !yardInkOpen(yardSel, c), chip: c.color, on: d.ink === c.id, pic: n ? { ...d, ink: c.id } : null }));
  }
  const flying = prShop.s2 === yardShip, F = i => yardCell(L.foot, 4, 1, i, L.g);
  add(F(0), () => { yardOpen = false; beep(660); }, { label: "BACK" });
  add(F(1), () => { if (!yardUndo.length) return; const u = yardUndo.pop(); yard[u.id] = u.d; yardSave(); yardSelect(u.id); partPick = ""; statsDirty(); beep(440); }, { label: "UNDO", off: !yardUndo.length });
  add(F(2), () => { beep(1180); startTestFlight(SHIPS.find(h => h.id === yardShip), yardTab === "PARTS" ? partTryFit() : null, yardSel === yardShip ? null : yardTestAlly(), yardTab === "PARTS" ? partTryOrbs() : null); }, { label: "TEST" });   // with the part or the bolt tapped, bought or not
  const mine = SHIPS.find(h => h.id === yardShip), locked = !shipOwned(yardShip), no = frameBlock(mine);
  add(F(3), () => {
    if (flying) { openPrep(); return; }
    if (locked) { beep(frameTake(mine) ? 160 : 1180, 0.1); return; }
    prShop.s2 = yardShip; prSave(); statsDirty(); beep(1180);
  }, { label: locked ? no || "UNLOCK: " + mine.unlock.price : flying ? "LAUNCH" : "FLY " + mine.name, off: locked && !!no, go: !no });
  const next = YARD_SHIPS[(YARD_SHIPS.indexOf(yardShip) + 1) % YARD_SHIPS.length];
  if (next !== yardShip) add(yardTab === "PARTS" && partsDeck(L).swap || yardSwap(L), () => { yardSelect(next); beep(880); }, { label: "SHOW " + yardName(next) });
  if (yardTab === "PARTS") return out;               // no ally on that deck
  const other = YARD_ALLIES[(YARD_ALLIES.indexOf(yardAlly) + 1) % YARD_ALLIES.length], w = Math.min(L.deck.w * 0.45, 26 + 48 * US);
  add({ x: Math.round(L.deck.x + L.deck.w - w - 4), y: L.wide ? Math.max(L.deck.y, HUD_TAP) + 6 : L.top, w: Math.round(w), h: L.btn }, () => { yardSelect(other); beep(880); }, { label: "SHOW " + yardName(other) });
  // the ally on the pad: fly with it, or unlock it first
  const h = SHIPS.find(h => h.id === yardShip), A = ABILITIES.find(a => a.type === "wing" && a.sprite === yardAlly);
  if (A && allyChoices(h).includes(A.id)) {
    const r = out[out.length - 1].r, picked = allyPick(h) === A.id, why = allyBlock(h, A.id);
    const under = r.y + 2 * r.h + L.g <= L.deck.y + L.deck.h - 2;     // no room there on a low deck: the corner at the left
    add(under ? { ...r, y: r.y + r.h + L.g } : { ...r, x: L.deck.x + 4, y: L.deck.y + L.deck.h - r.h - 3 }, () => { if (picked) return; const no = allyTake(h, A.id); beep(no ? 160 : 1180, 0.1); },
      { label: picked ? "FLIES WITH YOU" : why || (allyOpen(A.id, h) ? "FLY WITH IT" : "UNLOCK FOR " + h.allies.find(q => q.id === A.id).price), on: picked, off: !!why, go: !picked && !why });
  }
  return out;
}
// the buttons, then the two pads: a tap on a pad picks its ship
function yardTap(q) {
  const L = yardLayout(), P = yardPads(L.deck), b = yardButtons(L).find(b => prIn(q, b.r));
  if (b) { b.act(); return; }
  if (yardTab === "PARTS") return;
  for (const [c, id] of [[P.ship, yardShip], [P.ally, yardAlly]])
    if (id !== yardSel && Math.hypot(q.x - c.x, q.y - c.y) <= P.r) { yardSelect(id); beep(660); return; }
}

// a design as a small picture, nose up, one canvas dot per dot of its art; flat: one color (a shadow)
const yardPics = new Map();
function yardPic(id, d, flat, fit) {
  const a = yardArtOf(id, d, yardStripes(id), FINE > 1, fit), key = a.key + (flat || "");
  let c = yardPics.get(key);
  if (!c) {
    if (yardPics.size > 200) yardPics.clear();
    yardPics.set(key, c = paintRows(a.rows, a.colors, flat));
  }
  return c;
}
function paintRows(rows, colors, flat) {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = c.height = rows.length;
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== ".") { g.fillStyle = flat || colorOf(colors[r[x]], pal()); g.fillRect(x, y, 1, 1); } });
  return c;
}
// the two landing pads: the same size and pixel scale k, the ship ahead and its ally behind, as big as the deck allows
function yardPads(D) {
  const g = 5, x0 = D.x + 6, y0 = D.y + Math.round(D.h * 0.15) + 6, aw = D.w - 12, ah = D.y + D.h - y0 - 6, s = aw + ah + g;
  const size = Math.floor(Math.min(aw, ah, s - Math.sqrt(Math.max(0, s * s - aw * aw - ah * ah + g * g)))), r = size / 2, px = Math.max(...[yardShip, yardAlly].map(id => SPR[yardSprite(id)].rows.length));
  const k = Math.max(1, Math.floor((r - 6) / (px * 0.68)));
  const dy = ah - size, dx = Math.min(aw - size, Math.sqrt(Math.max(0, (size + g) ** 2 - dy * dy)) + aw * 0.03), l = x0 + (aw - size - dx) / 2 + r;
  return { r: Math.floor(r), k, ship: { x: Math.round(l), y: Math.round(y0 + r) }, ally: { x: Math.round(l + dx), y: Math.round(y0 + r + dy) } };
}
// The deck: the bay door, the floor and the pads. Painted once for each screen size and picked pad.
let yardDeckC = null, yardDeckKey = "";
function yardDeck(L) {
  const D = L.deck, key = [FW, FH, D.w, D.h, yardSel === yardShip, yardTab === "PARTS"].join();
  if (key === yardDeckKey) return yardDeckC;
  yardDeckKey = key;
  const c = yardDeckC = document.createElement("canvas"), g = c.getContext("2d"), dot = 1 / FINE;
  c.width = FW * FINE; c.height = (FH - TOP) * FINE; g.scale(FINE, FINE); g.translate(0, -TOP);
  const box = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(snap(x), snap(y), w, h); };
  const disc = (col, x, y, r) => { g.fillStyle = col; for (let j = -r; j < r; j += dot) { const w = Math.round(Math.sqrt(Math.max(0, r * r - j * j)) * FINE) / FINE; g.fillRect(x - w, y + j, 2 * w, dot); } };
  const rand = i => { const h = Math.sin(i * 127.1 + 3.7) * 43758.5453; return h - Math.floor(h); };
  box("#050b13", 0, TOP, FW, FH - TOP);
  g.save(); g.beginPath(); g.rect(D.x, D.y, D.w, D.h); g.clip();
  const sp = Math.round(D.h * 0.13), fy = D.y + sp, x1 = D.x + D.w;
  box("#0a0d24", D.x, D.y, D.w, sp);
  for (let i = 0; i < 50; i++) box(i % 5 ? "#8fa0d8" : "#ffffff", D.x + rand(i) * D.w, D.y + rand(i + 99) * sp, i % 5 ? dot : 2 * dot, i % 5 ? dot : 2 * dot);
  box("#34436f", D.x, fy, D.w, D.h);
  for (let x = D.x - 8; x < x1 + 8; x += 12) for (let y = 0; y < 6; y += dot) box("#ffb83d", x + y, fy + y, 6, dot);
  box("#151c38", D.x, fy + 6, D.w, 2);
  for (let y = fy + 8, j = 0; y < D.y + D.h; y += 26, j++) {
    box("#41528a", D.x, y, D.w, 1); box("#26335b", D.x, y + 25, D.w, 1);
    for (let x = D.x + (j % 2) * 22 - 10; x < x1; x += 44) { box("#26335b", x, y, 1, 25); box("#4a5c96", x + 4, y + 4, 1, 1); box("#4a5c96", x + 40, y + 4, 1, 1); }
  }
  const P = yardTab === "PARTS" ? partsDeck(L) : yardPads(D);
  [P.ship, P.ally].forEach((q, i) => {
    if (!q) return;
    const sel = i === (yardSel === yardShip ? 0 : 1);
    disc("#1b2447", q.x, q.y, P.r); disc(sel ? "#62eaff" : "#53639a", q.x, q.y, P.r - 1); disc("#1b2447", q.x, q.y, P.r - (sel ? 4 : 3)); disc(sel ? "#2f3f78" : "#1c2548", q.x, q.y, P.r - 5);
    box("#33427a", q.x - 1, q.y - P.r + 7, 2, P.r * 2 - 14); box("#33427a", q.x - P.r + 7, q.y - 1, P.r * 2 - 14, 2);
  });
  g.restore();
  return c;
}
function drawYard(p) {
  const L = yardLayout(), D = L.deck, parts = yardTab === "PARTS", P = parts ? partsDeck(L) : yardPads(D), n = yardStripes(yardSel), ts = US;
  const deck = yardDeck(L);
  ctx.drawImage(deck, 0, TOP, FW, FH - TOP);
  const place = (img, shade, q) => {                 // on its pad with a shadow; size: game pixels across x the pads' scale
    const s = img.width / (FINE > 1 ? 3 : 1) * P.k, x = q.x - Math.round(s / 2), y = q.y - Math.round(s / 2), o = Math.max(1, Math.round(P.k * 0.8));
    ctx.globalAlpha = 0.45; ctx.drawImage(shade, x + o, y + o, s, s); ctx.globalAlpha = 1;
    ctx.drawImage(img, x, y, s, s);
  };
  const fit = parts ? partTryFit() : undefined;        // the part tapped shows on the ship before it is bought or fitted
  const guns = parts && partSlot === "guns" && SHIPS.find(h => h.id === yardShip);      // the MOUNTS tab: the missiles too, and on the cards the shots
  if (guns && boltStack(guns, fit) > 1) drawMounts(guns, fit, P.ship.x, P.ship.y, P.k, true);
  for (const [q, id] of [[P.ship, yardShip], [P.ally, yardAlly]]) if (q) place(yardPic(id, yard[id], "", fit), yardPic(id, yard[id], "#060916", fit), q);
  if (parts) { drawPadOrbs(P, p); drawPartInfo(P.info); }
  const ty = yardNameY(L);
  if (!parts || P.ship.y - P.r > ty + 7 * ts + 5) {     // not when a small deck's pad needs the room
    text(yardName(yardSel), D.x + 6, ty, "#ffffff", ts);
    text(yardSel === yardShip ? "MASTERY " + masteryLv(yardShip) : "RANK " + yardStripes(yardSel), D.x + 6, ty + 7 * ts, PLAYER_COL, 1);
  }

  for (const b of yardButtons(L)) {
    const r = b.r, cx = r.x + r.w / 2, edge = b.on ? "#ffffff" : b.off ? "#2a3440" : b.go ? "#52e6ff" : b.legend ? "#8a6d1c" : "#29445a";
    prBox(r.x, r.y, r.w, r.h, b.fill || (b.on || b.go ? "#102a36" : "#0b1422"), edge);
    if (b.on && b.fill) { ctx.fillStyle = "#050b13"; ctx.fillRect(r.x + 2, r.y + r.h - 6, r.w - 4, 4); ctx.fillStyle = "#ffffff"; ctx.fillRect(r.x + 3, r.y + r.h - 5, r.w - 6, 2); }
    if (b.shades) b.shades.slice(1, 5).forEach((c, i, a) => { const hh = (r.h - 6) / a.length; ctx.fillStyle = c; ctx.fillRect(r.x + 3, snap(r.y + 3 + i * hh), r.w - 6, hh + 0.4); });
    if (!b.label) continue;
    const fs = textWidth(b.label, ts) <= r.w - 6 ? ts : 1, col = b.off ? "#8090a4" : b.legend ? LEGEND_COL : b.on || b.go ? "#62eaff" : "#ffffff";
    const low = b.sub ? 5 * fs + 3 : 0, room = r.h - 5 * fs - 8 - low;      // above the label; low: the line under it
    if (b.off) ctx.globalAlpha = 0.35;               // not earned yet
    if (b.gun) {                                     // its shot, flying up
      const k = Math.max(1, Math.floor(b.bolt ? Math.min(room / 26, r.w / 20) : Math.min(room / 16, r.w / 14)));      // bolt: a signature bolt, longer and with a flame
      ctx.save(); ctx.beginPath(); ctx.rect(r.x + 1, r.y + 1, r.w - 2, room + 3); ctx.clip(); ctx.translate(cx, r.y + 3 + room * 0.38); ctx.scale(k, k);
      drawShot({ x: 0, y: -TOP, vx: 0, vy: -100, look: b.gun.look, life: 1, l0: 1 }, p);
      ctx.restore();
    } else if (b.pic) {
      const img = yardPic(yardSel, b.pic, "", b.fit), px = img.width / (FINE > 1 ? 3 : 1), up = guns ? 4 : 0, k = Math.max(1, Math.floor(Math.min(room / (px + up), (r.w - 8) / px) * 3) / 3), s = k * px, y = r.y + 3 + (room - s + up * k) / 2;     // up: room for the rounds ahead of it
      if (guns) drawMounts(guns, b.fit, cx, y + s / 2, k, true);
      ctx.drawImage(img, snap(cx - s / 2), snap(y), s, s);
      if (guns) drawMounts(guns, b.fit, cx, y + s / 2, k);
    } else if (b.orb) {
      const img = sprite(ORB_CLASSES[b.orb].sprite, p, false, true), k = Math.max(1, Math.floor(Math.min(room, r.w - 8) / 7)), w = img.width / img.fine * k, h = img.height / img.fine * k;
      ctx.drawImage(img, snap(cx - w / 2), snap(r.y + 3 + (room - h) / 2), w, h);
    } else if (b.chip) { ctx.fillStyle = b.chip; ctx.fillRect(r.x + 5, r.y + 5, r.w - 10, Math.max(4, room - 2)); }
    ctx.globalAlpha = 1;
    if (b.sub) {
      text(b.sub, cx, r.y + r.h - 5 * fs - 3, /FITTED$/.test(b.sub) ? "#5dff8a" : b.owned || b.locked ? "#aab8ca" : PROG.curCol, textWidth(b.sub, fs) <= r.w - 4 ? fs : 1, "center");
      if (b.pips !== undefined) for (let i = 0; i < FIT_MAX; i++) { ctx.fillStyle = i < b.pips ? "#ffd23a" : "#29445a"; ctx.fillRect(r.x + 3, r.y + 3 + (FIT_MAX - 1 - i) * 3 * fs, 2 * fs, 2 * fs); }   // its level
    }
    text(b.label, cx, b.pic || b.gun || b.orb || b.chip ? r.y + r.h - 5 * fs - 3 - low : r.y + Math.round((r.h - 5 * fs) / 2), col, fs, "center");
  }
  if (yardTab === "BOLTS") drawBoltInfo(L, yardSel);
  if (yardTab === "RANK") drawAllyRank(yardSel, { ...L.body, h: Math.round(L.body.h / 3) - 2 });
  if (yardTab === "STRIPES") {
    const next = SHIPYARD.stripesAt[n], cx = L.body.x + L.body.w / 2, h3 = Math.round(L.body.h / 3), y = L.body.y + Math.max(2, Math.round(h3 / 2) - 8 * ts);
    text(n + " OF " + SHIPYARD.stripesAt.length + " STRIPES", cx, y, "#ffffff", ts, "center");
    text(next ? "NEXT ONE AT MASTERY " + next : "ALL STRIPES EARNED", cx, y + 9 * ts, "#aab8ca", ts, "center");
  }
}
yardLoad();
