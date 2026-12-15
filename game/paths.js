"use strict";
/* NOVA: sector paths
   After each cleared wave three gates open on the LEFT, TOP and RIGHT
   edges. Each leads to an area (data/areas.js) and may carry heat
   modifiers. Fly into one: the old sector slides out, the new one slides
   in, and the next wave starts there. SEC() is what the game reads. */

const AREA = Object.fromEntries(AREAS.types.map(a => [a.id, a]));
const HEAT = Object.fromEntries(AREAS.heat.map(h => [h.id, h]));
const GATE_SIDES = ["left", "top", "right"];
let area = AREA[AREAS.start] || AREAS.types[0], areaHeat = [];   // the sector you are in
let paths = null;                    // the gates, while they are open: { t, gates, crumble }
let slide = null;                    // the sector change in progress
let sector = null;                   // the area and heat folded into one set of multipliers

// ---------- the current sector ----------
function areaPalette(a) {
  const k = a && a.palette;
  return (typeof k === "string" ? PALETTES.find(p => p.name === k) : PALETTES[k | 0]) || PALETTES[0];
}
// fold an area and its heat into one set of numbers
function sectorOf(a, heat) {
  const m = { score: a.score || 1, rocks: a.rocks || 1, xl: a.xl | 0, raiders: a.raiders || 1, raiderDelay: a.raiderDelay || 1,
    gems: a.gems || 1, comets: a.comets | 0, flitters: a.flitters | 0, elites: a.elites || 1, rockSpeed: 1, shotSpeed: 1, noShield: false, noOrbiters: false, bonus: 0 };
  for (const h of heat) {
    m.bonus += h.bonus || 0;
    for (const k of ["rocks", "raiders", "raiderDelay", "rockSpeed", "shotSpeed", "elites"]) if (h[k]) m[k] *= h[k];
    if (h.flitters) m.flitters += h.flitters;
    if (h.noShield) m.noShield = true;
    if (h.noOrbiters) m.noOrbiters = true;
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
const areaPal = () => areaPalette(state === "title" ? AREA[AREAS.start] : area);
const mulText = m => "X" + (Math.round(m * 100) / 100);

// ---------- rolling the three gates ----------
function weightedPick(list, w) {
  let tot = 0; for (const x of list) tot += w(x);
  let r = Math.random() * tot;
  for (const x of list) { r -= w(x); if (r < 0) return x; }
  return list[list.length - 1];
}
function heatOk(h, next) {
  if ((h.fromWave || 1) > next) return false;
  if (h.needs === "shield") return S().shield > 0;
  if (h.needs === "orbiters") return shipOrbiters().length > 0;
  return true;
}
function rollGates() {
  const next = wave + 1;
  // a Supply Depot never follows a depot, and only once you hold gems
  const pool = AREAS.types.filter(a => (a.fromWave || 1) <= next && !(a.depot && (area.depot || gemPurse < 1)));
  const areas = [];
  for (let i = 0; i < 3; i++) {
    const left = pool.filter(a => !areas.includes(a));
    areas.push(weightedPick(left.length ? left : pool, a => a.weight || 1));
  }
  const [lo, hi2] = AREAS.heatRoll.find(([w]) => next >= w)[1];
  const counts = [0, lo + Math.floor(Math.random() * (hi2 - lo + 1)), lo + Math.floor(Math.random() * (hi2 - lo + 1))];
  const sides = GATE_SIDES.slice().sort(() => Math.random() - 0.5);
  return areas.map((a, i) => {
    const hp = AREAS.heat.filter(h => heatOk(h, next)), heat = [];
    for (let k = 0; k < (a.depot ? 0 : counts[i]) && hp.length; k++) heat.push(hp.splice(Math.floor(Math.random() * hp.length), 1)[0]);
    return { side: sides[i], area: a, heat, mods: sectorOf(a, heat) };
  });
}

// ---------- the gates ----------
// gate geometry in field px: the strip along its edge
function gateRect(side) {
  const G = AREAS.gate, s = G.span;
  const cy = Math.round(PH * G.sideY);
  if (side === "left") return { x: 0, y: cy - s / 2, w: G.reach, h: s };
  if (side === "right") return { x: FW - G.reach, y: cy - s / 2, w: G.reach, h: s };
  return { x: FW / 2 - s / 2, y: 0, w: s, h: G.reach };
}
const GATE_DIR = { left: [-1, 0], top: [0, -1], right: [1, 0] };
function openPaths() {
  paths = { t: 0, gates: rollGates(), crumble: AREAS.crumbleAfter, gap: AREAS.crumbleSecs / Math.max(1, rocks.length) };
  shots = []; eshots = [];
  beep(660, 0.1); beep(990, 0.12);
}
// while the gates are open: leftover meteors crumble, then fly into a gate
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
  for (const g of P.gates) {
    const r = gateRect(g.side), [dx, dy] = GATE_DIR[g.side];
    const heading = ship.vx * dx + ship.vy * dy > 0;         // flying out through it, not drifting past
    if (heading && ship.x >= r.x && ship.x <= r.x + r.w && ship.y >= r.y && ship.y <= r.y + r.h) { takePath(g); return; }
  }
}
// a gate was picked: start the slide into the new sector
function takePath(g) {
  const [dx, dy] = GATE_DIR[g.side], E = AREAS.enterPx;
  // leftover gems are swept up on the way out
  for (const gem of gems) collectGem(gem);
  gems = [];
  const old = { rocks, stars, pal: pal() };
  const sx = ship.x, sy = ship.y;
  // the ship comes in from the opposite edge of the new sector
  const ex = dx < 0 ? FW - E : dx > 0 ? E : clamp(sx, E, FW - E), ey = dy < 0 ? PH - E : clamp(sy, E, PH - E);
  setArea(g.area.id, g.heat.map(h => h.id)); codexSee("area." + g.area.id);
  statPath(g, paths && paths.gates, g.side);
  statPick("path", g.area.name + (g.heat.length ? " +" + g.heat.map(h => h.name).join("+") : ""));
  paths = null;
  shots = []; eshots = []; raiders = []; comets = []; flitters = []; particles = []; popups = []; blastRings = [];
  ship.x = ex; ship.y = ey;                                  // so the new field keeps clear of where the ship arrives
  makeStars();
  if (g.area.depot) openDepotSector(); else nextSector(true);   // a depot is a stop, not a wave (game/depot.js)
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
  if (area.depot) { bannerText = area.name; bannerText2 = "FLY INTO THE STATION"; bannerTimer = 2.2; return; }
  bannerText = "WAVE " + wave + "  " + area.name;
  bannerText2 = (areaHeat.length ? areaHeat.map(h => h.name).join(" + ") + "   " : "") + "SCORE " + mulText(sector.score);
  bannerTimer = 2.2;
}

// ---------- drawing ----------
const HEAT_COL = "#ff8a3a";
function drawFlame(x, y, col) {                          // a 3 x 4 heat pip
  ctx.fillStyle = col;
  ctx.fillRect(x + 1, y, 1, 1); ctx.fillRect(x, y + 1, 3, 2); ctx.fillRect(x + 1, y + 3, 1, 1);
}
function drawGates() {
  const P = paths, G = AREAS.gate, open = clamp(P.t / G.openSecs, 0, 1), pulse = Math.floor(time * 6) % 2;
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
      for (let k = -2; k <= 2; k++) ctx.fillRect(Math.round(cx + (vert ? -dx * Math.abs(k) : k)), Math.round(cy + (vert ? k : -dy * Math.abs(k))) + TOP, 1, 1);
    }
    // the label: area, multiplier and heat pips, heat names (or the area's description)
    const lines = g.heat.length ? g.heat.map(h => h.name) : [g.area.desc];
    const al = g.side === "left" ? "left" : g.side === "right" ? "right" : "center";
    const lx = g.side === "left" ? 26 : g.side === "right" ? FW - 26 : FW / 2;
    let ly = g.side === "top" ? 26 : Math.round(r.y + r.h / 2) - 14;
    text(g.area.short || g.area.name, lx, ly + TOP, col, 1, al);
    const mt = g.area.depot ? "YOU HOLD " + gemPurse + " GEMS" : "SCORE " + mulText(g.mods.score), pw = g.heat.length * 5, tw = mt.length * 4;
    const x0 = al === "left" ? lx : al === "right" ? lx - tw - pw - (pw ? 2 : 0) : Math.round(lx - (tw + pw + (pw ? 2 : 0)) / 2);
    text(mt, x0, ly + 8 + TOP, "#ffffff");
    for (let k = 0; k < g.heat.length; k++) drawFlame(x0 + tw + 2 + k * 5, ly + 8 + TOP, HEAT_COL);
    lines.forEach((l, k) => text(l, lx, ly + 16 + k * 7 + TOP, g.heat.length ? HEAT_COL : "#9a98b8", 1, al));
  }
}
// the sector change: the old sector slides out as the new one slides in
function drawSlideLayers(drawLayer) {
  const e = slideEase(), s = slide;
  drawLayer(s.old.stars, s.old.rocks, s.old.pal, Math.round(-s.dx * e * FW), Math.round(-s.dy * e * PH));
  drawLayer(stars, rocks, pal(), Math.round(s.dx * (1 - e) * FW), Math.round(s.dy * (1 - e) * PH));
}
