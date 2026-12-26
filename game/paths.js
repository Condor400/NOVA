"use strict";
/* NOVA: the route
   Every wave has a set place, heat and bounty (AREAS.route in data/areas.js), five waves to an act.
   After a cleared wave one gate unlocks on the LEFT, RIGHT or TOP edge. Fly into it: the old sector
   slides out, the new one slides in, and the next wave starts there. SEC() is what the game reads.
   A wave without a gate comes on its own: a boss, or an act's opening wave (game/star.js). */

const AREA = Object.fromEntries(AREAS.types.map(a => [a.id, a]));
const HEAT = Object.fromEntries(AREAS.heat.map(h => [h.id, h]));
let area = AREA[AREAS.start] || AREAS.types[0], areaHeat = [];   // the sector you are in
let paths = null;                    // the open gate: { t, gates: [it], crumble, autoDepot }
let slide = null;                    // the sector change in progress
let sector = null;                   // the area and heat folded into one set of multipliers
let diveMission = null;              // the dive mission you are on: { ship, at: the sector it was taken after, M: its row in SALVAGE.missions } (game/expedition.js)

// ---------- the current sector ----------
const actOf = w => AREAS.acts[Math.floor((starPos(w) - 1) / (EXPED.sectors / AREAS.acts.length))] || AREAS.acts[0];
const actStep = w => (starPos(w) - 1) % (EXPED.sectors / AREAS.acts.length);     // its place in the act, from 0
const ACT_PAL = new Map(AREAS.acts.map(a => [a, PALETTES.find(p => p.name === a.palette) || PALETTES[0]]));
// fold an area, its heat and the dive mission's rules into one set of numbers
function sectorOf(a, heat) {
  const m = { score: a.score || 1, rocks: a.rocks || 1, xl: a.xl | 0, raiders: a.raiders || 1, raiderDelay: a.raiderDelay || 1,
    gems: a.gems || 1, comets: a.comets | 0, flitters: a.flitters | 0, elites: a.elites || 1, rockSpeed: 1, shotSpeed: 1, noShield: false, noOrbiters: false, noCharge: false, bonus: 0, eliteGems: 0 };
  for (const h of diveMission ? [...heat, diveMission.M] : heat) {
    m.bonus += h.bonus || 0;
    for (const k of ["rocks", "raiders", "raiderDelay", "rockSpeed", "shotSpeed", "elites"]) if (h[k]) m[k] *= h[k];
    for (const k of ["flitters", "comets", "xl"]) if (h[k]) m[k] += h[k];
    if (h.gemDrop) m.gems *= h.gemDrop;
    if (h.eliteGems) m.eliteGems += h.eliteGems;
    if (h.noShield) m.noShield = true;
    if (h.noOrbiters) m.noOrbiters = true;
    if (h.noCharge) m.noCharge = true;
  }
  m.score = Math.round(m.score * (1 + m.bonus) * 20) / 20;     // to the nearest 0.05
  return m;
}
function setArea(id, heatIds) {
  area = AREA[id] || AREA[AREAS.start] || AREAS.types[0];
  areaHeat = (heatIds || []).map(h => HEAT[h]).filter(Boolean);
  sector = sectorOf(area, areaHeat);
}
setArea(AREAS.start, []);
const CALM = sectorOf(AREA[AREAS.start] || AREAS.types[0], []);
// the title screen always plays the calm field
const SEC = () => state === "title" ? CALM : sector;
const areaPal = () => state === "title" ? PALETTES[0] : ACT_PAL.get(actOf(wave));      // each act has its own colors
const mulText = m => "X" + (Math.round(m * 100) / 100);

// ---------- the route ----------
function weightedPick(list, w) {
  let tot = 0; for (const x of list) tot += w(x);
  let r = Math.random() * tot;
  for (const x of list) { r -= w(x); if (r < 0) return x; }
  return list[list.length - 1];
}
// does this ship have what the heat takes away?
function heatOk(h) {
  if (!h) return false;
  if (h.needs === "shield") return S().shield > 0;
  if (h.needs === "orbiters") return shipOrbiters().length > 0;
  if (h.needs === "resupply") return shipOrbiters().length > 0 || [0, 1].some(i => slotAbility(i) && !slotAbility(i).cooldown);
  return true;
}
const routeRow = w => AREAS.route[(starPos(w) - 1) % AREAS.route.length];
// wave w on the route: { side: its gate, area, heat, gems: its bounty, mods }. Dives add heat from the row's `dive` list
function routeAt(w) {
  const row = routeRow(w), heat = row.heat.map(id => HEAT[id]).filter(heatOk);
  let gems = row.gems | 0, more = isBossWave(w) ? 0 : diveRules(w).moreHeat;
  for (const h of (row.dive || []).map(id => HEAT[id])) {
    if (more <= 0 || heat.length >= AREAS.heatMax) break;
    if (!heatOk(h) || heat.includes(h)) continue;
    heat.push(h); gems += h.gems | 0; more--;
  }
  const a = AREA[row.area] || AREA[AREAS.start];
  return { side: row.gate, area: a, heat, gems, mods: sectorOf(a, heat) };
}
function setRoute(w) { const g = routeAt(w); setArea(g.area.id, g.heat.map(h => h.id)); }

// ---------- the gates ----------
// gate geometry in field px: the strip along its edge
function gateRect(side) {
  const G = AREAS.gate, s = G.span;
  const cy = Math.round(PH * G.sideY);
  if (side === "bottom") { const B = G.bottom; return { x: FW / 2 - B.span / 2, y: PH - B.reach, w: B.span, h: B.reach }; }
  if (side === "left") return { x: 0, y: cy - s / 2, w: G.reach, h: s };
  if (side === "right") return { x: FW - G.reach, y: cy - s / 2, w: G.reach, h: s };
  return { x: FW / 2 - s / 2, y: 0, w: s, h: G.reach };
}
const GATE_DIR = { left: [-1, 0], top: [0, -1], right: [1, 0], bottom: [0, 1] };
const DEPOT_AREA = AREAS.types.find(a => a.depot);
// does the Supply Depot come after wave w? At the end of the expedition and of every dive, and where the route puts it
const depotDue = w => !!DEPOT_AREA && w > 0 && (isExit(w) || w <= EXPED.sectors && !!routeRow(w).depot);
// the wave is won: unlock the next wave's gate, or (autoDepot) fly down to the depot first
function openPaths() {
  const auto = depotDue(wave);
  paths = { t: 0, gates: [routeAt(wave + 1)], crumble: AREAS.crumbleAfter, gap: AREAS.crumbleSecs / Math.max(1, rocks.length), autoDepot: auto };
  shots = []; eshots = [];
  if (!auto) gateSound(); else { beep(660, 0.1); beep(990, 0.12); }
}
function gateSound() { if (routeRow(wave + 1).alert) sfx.pulsarWarn(); else { beep(660, 0.1); beep(990, 0.12); } }
// while the gate is open: leftover meteors crumble, then fly into it
function updatePaths(dt) {
  const P = paths;
  P.t += dt;
  P.crumble -= dt;
  while (P.crumble <= 0 && rocks.length) {               // dust, no points
    const r = rocks.shift(), p = pal();
    explode(r.x, r.y, p.rock, 6, 25); explode(r.x, r.y, p.rockHi, 3, 15);
    P.crumble += P.gap;
  }
  if (P.t < AREAS.gate.openSecs || !ship || !ship.alive || ship.warping > 0) return;
  if (P.autoDepot) { if (depotDiveNow(P, dt)) takeDepotGate(); return; }             // down to the depot (once the loot is in)
  for (const g of P.gates) {
    const r = gateRect(g.side), [dx, dy] = GATE_DIR[g.side];
    const heading = ship.vx * dx + ship.vy * dy > 0;         // flying out through it, not drifting past
    if (heading && ship.x >= r.x && ship.x <= r.x + r.w && ship.y >= r.y && ship.y <= r.y + r.h) { takePath(g); return; }
  }
}
// is it time to dive to the depot? Not while gems or crates are still on the field (up to
// depot.loot.maxSecs), unless the ship dives through the bottom gate to go now
const lootLeft = () => gems.length > 0;
const lootSecsLeft = P => AREAS.depot.loot.maxSecs - (P.t - AREAS.gate.openSecs);
const lootWait = P => P.autoDepot && lootLeft() && lootSecsLeft(P) > 0;
function depotDiveNow(P, dt) {
  const L = AREAS.depot.loot;
  if (lootLeft()) { P.lootIdle = 0; P.looted = true; } else P.lootIdle = (P.lootIdle || 0) + dt;
  if (P.t - AREAS.gate.openSecs < AREAS.depot.aheadSecs) return false;   // "SUPPLY DEPOT AHEAD" shows first
  if (!lootLeft()) return P.lootIdle >= L.settleSecs || !P.looted;       // no loot at all: off at once, as before
  if (lootSecsLeft(P) <= 0) return true;
  const r = gateRect("bottom");
  return ship.vy >= AREAS.gate.bottom.minSpeed && ship.x >= r.x && ship.x <= r.x + r.w && ship.y >= r.y;
}
// leaving a sector: what is still on the field comes aboard. tell: a toast for ship parts, since the next
// sector's banner covers their own. Returns { gems, crates }, or null if there was nothing.
function sweepLoot(tell) {
  const parts = gems.filter(g => g.crate), n = gems.length - parts.length;
  if (!gems.length) return null;
  for (const g of gems) collectGem(g);
  gems = [];
  if (tell && parts.length) {
    const P = salvPart(parts[0].crate.ship, parts[0].crate.part);
    pilotToast({ kind: "part", text: parts.length > 1 ? parts.length + " SHIP PARTS ABOARD" : "SHIP PART ABOARD", sub: parts.length > 1 || !P ? "" : P.name, col: "#ffd23a" });
  }
  return { gems: n, crates: parts.length };
}
let depotSwept = null;                                      // what the dive swept up, for the depot's arrival banner
// down to the Supply Depot. The next wave waits for you.
function takeDepotGate() {
  endEvent();
  const back = true;
  depotSwept = sweepLoot(false);
  const old = { rocks, stars, pal: pal() }, sx = ship.x, sy = ship.y, E = AREAS.enterPx;
  const ex = clamp(sx, E, FW - E), ey = E;
  setArea(DEPOT_AREA.id, []); codexSee("area." + DEPOT_AREA.id);
  statDepotVisit();
  paths = null;
  shots = []; eshots = []; raiders = []; comets = []; flitters = []; particles = []; popups = []; blastRings = [];
  makeStars();
  openDepotSector(back);
  ship.vx = ship.vy = 0; ship.a = Math.PI; ship.thrust = 1;
  slide = { t: 0, dx: 0, dy: 1, old, sx, sy, ex, ey };
  bannerTimer = 0;
  shipSfx("boost");
}
// leaving the depot: slide back up to where you were, the next gate open. An act's opening wave has no gate: straight into it
function returnFromDepot() {
  const g = routeAt(wave + 1);
  if (!g.side) { takePath({ ...g, side: "top" }); return; }
  const old = { rocks, stars, pal: pal() }, sx = ship.x, sy = ship.y, E = AREAS.enterPx;
  setRoute(wave);
  rocks = []; particles = []; popups = [];
  makeStars();
  ship.vx = ship.vy = 0; ship.a = 0; ship.thrust = 1;
  slide = { t: 0, dx: 0, dy: -1, old, sx, sy, ex: clamp(sx, E, FW - E), ey: PH - E,
    back: { t: AREAS.gate.openSecs, gates: [g], crumble: 0, gap: 1 } };   // the gate is already open; no second depot stop
  bannerTimer = 0;
  shipSfx("boost");
}
// into the next wave: start the slide
function takePath(g) {
  const [dx, dy] = GATE_DIR[g.side], E = AREAS.enterPx;
  endEvent();
  sweepLoot(true);
  const old = { rocks, stars, pal: pal() };
  const sx = ship.x, sy = ship.y;
  // the ship comes in from the opposite edge of the new sector
  const ex = dx < 0 ? FW - E : dx > 0 ? E : clamp(sx, E, FW - E);
  // from below into a black hole's sector: it sits there, so the ship flies on past it to the launch spot
  const next = starAct(wave + 1), hole = next && next.event === "blackhole";
  const ey = dy < 0 ? (hole ? launchSpot("blackhole").y : PH - E) : clamp(sy, E, PH - E);
  setArea(g.area.id, g.heat.map(h => h.id)); codexSee("area." + g.area.id);
  statPath(g, paths && paths.gates, g.side);
  statPick("path", g.area.name + (g.heat.length ? " +" + g.heat.map(h => h.name).join("+") : ""));
  paths = null;
  shots = []; eshots = []; raiders = []; comets = []; flitters = []; particles = []; popups = []; blastRings = [];
  ship.x = ex; ship.y = ey;                                  // so the new field keeps clear of where the ship arrives
  makeStars();
  nextSector(true);
  ship.x = sx; ship.y = sy; ship.vx = ship.vy = 0; ship.a = Math.atan2(dx, -dy); ship.thrust = 1;
  slide = { t: 0, dx, dy, old, sx, sy, ex, ey };
  bannerTimer = 0;
  shipSfx("boost");
}
const slideEase = () => { const k = clamp(slide.t / AREAS.slideSecs, 0, 1); return k * k * (3 - 2 * k); };
function updateSlide(dt) {
  slide.t += dt;
  const e = slideEase();
  ship.x = slide.sx + (slide.ex - slide.sx) * e; ship.y = slide.sy + (slide.ey - slide.sy) * e; ship.thrust = 1;
  if (slide.t < AREAS.slideSecs) return;
  const s = slide; slide = null;
  ship.x = s.ex; ship.y = s.ey; ship.vx = s.dx * 30; ship.vy = s.dy * 30; ship.thrust = 0;
  ship.inv = Math.max(ship.inv, AREAS.safeSecs);
  if (s.back) { paths = s.back; gateSound(); return; }       // back from the depot
  if (area.depot) {
    const w = depotSwept; depotSwept = null;
    bannerText = area.name; bannerText2 = "FLY INTO THE STATION"; bannerTimer = 2.2;
    if (w) {                                                 // leftovers were swept up on the dive: say so
      const bits = [];
      if (w.gems) bits.push(w.gems + (w.gems > 1 ? " GEMS" : " GEM"));
      if (w.crates) bits.push(w.crates + (w.crates > 1 ? " SHIP PARTS" : " SHIP PART"));
      bannerText2 = "PICKED UP " + bits.join(" + ") + " ON THE WAY"; bannerTimer = 3;
    }
    return;
  }
  routeBanner();
}
// a wave's banner: its name on the route, then what is dangerous about it. An act's first wave names the act
function routeBanner() {
  const row = routeRow(wave), act = actOf(wave), first = !actStep(wave);
  bannerText = first ? (isDiveStart(wave) ? "DIVE " + diveOf(wave) : act.name) + "  WAVE " + wave : "WAVE " + wave + "  " + (row.name || area.name);
  bannerText2 = diveMission && isDiveStart(wave) ? "MISSION: " + diveMission.M.name
    : [first ? row.name : "", area.name, ...areaHeat.filter(h => !h.event).map(h => h.name)].filter(Boolean).join(" + ");
  bannerTimer = first ? 3 : 2.2;
}

// ---------- drawing ----------
// the edges with a gate that isn't open: shut ones still to come in this act, dark ones already flown
function shutGates() {
  const open = paths.gates.map(g => g.side), out = [], k0 = wave + 1 - actStep(wave + 1);
  for (let w = k0; w < k0 + EXPED.sectors / AREAS.acts.length; w++) { const side = routeRow(w).gate; if (side && !open.includes(side)) out.push({ side, w, done: w <= wave }); }
  return out;
}
const HEAT_COL = "#ff8a3a", EVENT_COL = AREAS.eventCol || "#d58cff";
// a heat pip: a flame, or for a sector event (b38) a twinkling 3 x 3 star
function drawHeatPip(x, y, h) {
  if (!h.event) return drawFlame(x, y, HEAT_COL);
  if (FINE > 1) { fineSparkle(x + 1.5, y + 1.5 - TOP, 1.8, Math.floor(time * 5) % 2 ? "#ffffff" : EVENT_COL); return; }
  ctx.fillStyle = Math.floor(time * 5) % 2 ? "#ffffff" : EVENT_COL;
  ctx.fillRect(x + 1, y, 1, 3); ctx.fillRect(x, y + 1, 3, 1);
  ctx.fillStyle = EVENT_COL; ctx.fillRect(x + 1, y + 1, 1, 1);
}
function drawFlame(x, y, col) {                          // a 3 x 4 heat pip
  if (FINE > 1) { drawFineRows(ctx, "flame" + col, [".#.", "###", "#w#", ".#."], ch => ch === "w" ? "#fff0c0" : ch === "#" ? col : null, x, y); return; }
  ctx.fillStyle = col;
  ctx.fillRect(x + 1, y, 1, 1); ctx.fillRect(x, y + 1, 3, 2); ctx.fillRect(x + 1, y + 3, 1, 1);
}
function drawGates() {
  const P = paths, G = AREAS.gate, open = clamp(P.t / G.openSecs, 0, 1), pulse = Math.floor(time * 6) % 2;
  for (const g of shutGates()) {                            // a dim bar with its wave and a word
    const r = gateRect(g.side), vert = g.side !== "top", al = vert ? g.side : "center", col = g.done ? "#2e3440" : "#59616f";
    ctx.globalAlpha = open; ctx.fillStyle = col;
    if (vert) ctx.fillRect(g.side === "left" ? 0 : FW - 2, r.y + TOP, 2, r.h); else ctx.fillRect(r.x, TOP, r.w, 2);
    const lx = g.side === "left" ? 7 : g.side === "right" ? FW - 7 : FW / 2, ly = (vert ? Math.round(r.y + r.h / 2) - 6 : 14) + TOP;
    text("WAVE " + g.w, lx, ly, col, 1, al); text(g.done ? "CLEARED" : "LOCKED", lx, ly + 7, col, 1, al);
    ctx.globalAlpha = 1;
  }
  for (const g of P.gates) {
    const r = gateRect(g.side), col = g.area.col, vert = g.side !== "top";
    // the gate: a bright strip along the edge that grows from its middle, with chevrons pointing out
    const len = Math.round((vert ? r.h : r.w) * open), mid = vert ? r.y + r.h / 2 : r.x + r.w / 2;
    const a0 = Math.round(mid - len / 2);
    for (let k = 0; k < len; k++) {
      const on = (k + Math.floor(time * 20)) % 6 < 3;
      ctx.fillStyle = on ? "#ffffff" : col;
      if (vert) ctx.fillRect(g.side === "left" ? 0 : FW - 2, a0 + k + TOP, 2, 1);
      else ctx.fillRect(a0 + k, TOP, 1, 2);
    }
    ctx.globalAlpha = 0.25 + 0.15 * pulse; ctx.fillStyle = col;
    if (vert) ctx.fillRect(g.side === "left" ? 2 : FW - 2 - G.reach, a0 + TOP, G.reach, len);
    else ctx.fillRect(a0, TOP + 2, len, G.reach);
    ctx.globalAlpha = 1;
    if (open < 1) continue;
    const [dx, dy] = GATE_DIR[g.side];
    for (let c = 0; c < 3; c++) {                           // chevrons
      const d = 10 + c * 4 - (Math.floor(time * 8) % 4), cx = vert ? (g.side === "left" ? d : FW - d) : FW / 2, cy = vert ? r.y + r.h / 2 : d;
      ctx.fillStyle = c === 0 ? "#ffffff" : col;
      if (FINE > 1) fineChevron(cx, cy + TOP, dx, dy, 2.4);
      else for (let k = -2; k <= 2; k++) pip((cx + (vert ? -dx * Math.abs(k) : k)), (cy + (vert ? k : -dy * Math.abs(k))) + TOP, 1);
    }
    // the label: the wave's name, its area, multiplier and heat, and the bounty
    const row = routeRow(wave + 1), al = vert ? g.side : "center", lx = g.side === "left" ? 26 : g.side === "right" ? FW - 26 : FW / 2;
    let ly = (vert ? Math.round(r.y + r.h / 2) - 22 : 26) + TOP;
    const line = (t, c) => { text(t, lx, ly, c, 1, al); ly += 8; };
    line("WAVE " + (wave + 1), "#ffffff"); line(row.name || g.area.name, EVENT_COL); line(g.area.name, col);
    const mt = "SCORE " + mulText(g.mods.score), pw = g.heat.length * 5, tw = mt.length * 4;
    const x0 = al === "left" ? lx : al === "right" ? lx - tw - pw - (pw ? 2 : 0) : Math.round(lx - (tw + pw + (pw ? 2 : 0)) / 2);
    text(mt, x0, ly, "#ffffff");
    for (let k = 0; k < g.heat.length; k++) drawHeatPip(x0 + tw + 2 + k * 5, ly, g.heat[k]);
    ly += 8;
    if (g.heat.length) for (const h of g.heat) line(h.name, HEAT_COL); else line(g.area.desc, "#9a98b8");
    if (g.gems > 0) line("BOUNTY +" + g.gems + " GEMS", pal().gem);
  }
}
// before a depot, while loot is on the field: the bottom gate to skip the wait, with the time left draining from it
function drawLootGate(P) {
  const B = AREAS.gate.bottom, r = gateRect("bottom"), col = DEPOT_AREA.col, yb = TOP + PH;
  const k = clamp(lootSecsLeft(P) / AREAS.depot.loot.maxSecs, 0, 1);
  const len = Math.round(r.w * k), a0 = Math.round(FW / 2 - len / 2);
  ctx.fillStyle = "#3c5a5a"; ctx.fillRect(r.x, yb - 2, r.w, 2);
  for (let i = 0; i < len; i++) { ctx.fillStyle = (i + Math.floor(time * 20)) % 6 < 3 ? "#ffffff" : col; ctx.fillRect(a0 + i, yb - 2, 1, 2); }
  ctx.globalAlpha = 0.2 + 0.1 * (Math.floor(time * 6) % 2); ctx.fillStyle = col;
  ctx.fillRect(r.x, yb - 2 - B.reach, r.w, B.reach); ctx.globalAlpha = 1;
  for (let c = 0; c < 3; c++) {                             // chevrons pointing down
    const d = 10 + c * 4 - (Math.floor(time * 8) % 4), cy = yb - d;
    ctx.fillStyle = c === 0 ? "#ffffff" : col;
    if (FINE > 1) fineChevron(FW / 2, cy, 0, 1, 2.4); else for (let j = -2; j <= 2; j++) ctx.fillRect(Math.round(FW / 2 + j), cy - Math.abs(j), 1, 1);
  }
}
// the sector change: the old sector slides out as the new one slides in
function drawSlideLayers(drawLayer) {
  const e = slideEase(), s = slide;
  drawLayer(s.old.stars, s.old.rocks, s.old.pal, Math.round(-s.dx * e * FW), Math.round(-s.dy * e * PH));
  drawLayer(stars, rocks, pal(), Math.round(s.dx * (1 - e) * FW), Math.round(s.dy * (1 - e) * PH));
}
