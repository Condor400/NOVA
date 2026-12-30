"use strict";
/* NOVA: sector events (b38, Connor's picks)
   Space phenomena and encounters that change a sector's rules instead of adding enemies:
   BLACK HOLE, PULSAR, WORMHOLES, SUPERNOVA, DERELICT FREIGHTER and CONVOY AMBUSH.
   The corner star (game/star.js) brings one to every sector that isn't a boss's, as a heat entry with
   event: (data/config/areas.js AREAS.heat, tuning in AREAS.events). spawnWave() starts it; once the wave is won it
   winds down and fades.

   REGISTRY: EV_TYPES[id] = {
     start(v, E)              set up (v = the running event, E = its AREAS.events entry)
     update(v, E, dt, live)   every frame in play and while a ship is lost; live = hazards on
     sky(v, E)                its widest, softest glows, drawn with the nebula at normal detail (drawSky in game/fx.js)
     back(v, E) / front(v, E) drawn under the meteors / over the meteors (under your ship)
     clear(v, E)              the wave was won while it ran
     shot(v, E, s)            one of your shots reached it: true = the shot is spent
     eshot(v, E, s)           a raider shot reached it: true = the shot is spent
     hud(v, E)                extra lines on the field (countdowns, bars)
     warp(v, E)               b55: bend the pixels already drawn under it (stars, maybe meteors) }
   All the drawing is plain canvas on the pixel field: glows are radial gradients,
   lights use the "lighter" blend so they add up like real light. */

let evt = null;              // the running event: { id, E, T, name, t, fade, won, ... }
let enc = null;              // b56: a RANDOM ENCOUNTER beside the wave's event: wormholes, or a bonus wave's derelict or convoy
const PULSAR = CFG.pulsar;   // its spot, spin, beams and timing
const EV_FADE = 1;           // s to fade out after the wave is won

// ---------- running an event ----------
function evMake(id, name) {
  const T = EV_TYPES[id], E = AREAS.events[id];
  if (!T || !E) return null;
  const v = { id, E, T, name, t: 0, fade: 1, won: false };
  T.start(v, E);
  return v;
}
function startEvent() {
  evt = null; enc = null; evBoosts = {}; statsDirty();
  if (state === "title") return;
  // the corner star's event joins the sector's heat, for the banner and the run stats.
  // A wave that already carries one (a resumed save, the dev EVENT button) keeps it.
  let h = areaHeat.find(x => x.event);
  if (!h) {
    h = rollWaveEvent();
    if (h) { areaHeat = areaHeat.concat([h]); sector = sectorOf(area, areaHeat, wave); if (runSt) runSt.wa = statArea(); }
  }
  if (h && h.random) enc = evMake(h.event, h.name);     // the dev EVENT button
  else if (h) evt = evMake(h.event, h.name);
  else if (starInFight(wave)) evt = evMake(starInFight(wave), "");   // the dying star keeps flaring (or the kilonova's ember rippling) through the boss fight (no heat row: the boss's banner and stats stay as they are)
  if (evt && h) { codexSee("event." + h.event); statPower("event " + h.event); }
  if (!enc) enc = rollEncounter();
}
// this wave's event: the corner star's, never on a boss wave
let evSkipRoll = false;                 // the dev EVENT button's NONE (one wave without an event)
function rollWaveEvent() {
  if (evSkipRoll) { evSkipRoll = false; return null; }
  const a = starAct(wave);
  return a ? AREAS.heat.find(x => x.event === a.event) : null;
}

// the first of two superflares (or shockwaves) has gone off: the wave stays open until the second one has too, even with every alien down
function flareHolds() {
  const v = evt && evt.id === "supernova" && evt.pair && !evt.won ? evt : null;
  return !!v && (v.ph === "blast" || v.twin.ph === "blast" || !!v.twin.stage.blast);
}
// the hive's heartbeat (game/main.js) reaches the events: the pulsar fires on it, the dying star throbs to it
function evBeat(flip) { for (const v of evRuns()) if (v.T.beat && !v.won) v.T.beat(v, v.E, flip); }
// the star's last breath before a superflare: the heartbeat goes silent
const evHush = () => !!(evt && evt.T.hush && evt.T.hush(evt, evt.E));
// RANDOM ENCOUNTERS: on the expedition where the route sets one (`encounter`). On dives, on calm waves or under a star with room for one: never beside a pulsar, a black hole or a boss. One roll a wave (encounter, calmEncounter in CFG.expedition.depths), then one of
// the heat rows marked random (weight, fromWave). One with
// `arrive` turns up arrive[0..1] s into the wave. The derelict and the convoy only come in bonus waves (game/bonus.js).
function rollEncounter() {
  const M = missionAt(wave), a = starAct(wave), D = diveRules(wave);
  if (isBossWave(wave) || a && !STAR.roomy.includes(a.event)) return null;
  if (M && M.encounter) return makeEncounter(AREAS.heat.find(x => x.event === M.encounter));   // a mission that brings its own
  const set = wave <= EXPED.sectors && routeRow(wave).encounter;
  if (set) return makeEncounter(AREAS.heat.find(x => x.event === set));
  if (Math.random() >= (a ? D.encounter : D.calmEncounter)) return null;
  const pool = AREAS.heat.filter(x => x.event && x.random && (x.fromWave || 1) <= wave && AREAS.events[x.event]);
  if (!pool.length) return null;
  return makeEncounter(weightedPick(pool, x => x.weight || 1));
}
function makeEncounter(h) {
  if (!h) return null;
  const E = AREAS.events[h.event], v = evMake(h.event, h.name);
  if (v && E.arrive) v.wait = rnd(E.arrive[0], E.arrive[1]);
  if (v && !E.arrive) { codexSee("event." + h.event); statPower("event " + h.event); }
  return v;
}
function endEvent() { evt = null; enc = null; bonus = null; evBoosts = {}; statsDirty(); }
// one running event's frame; false once it has faded out (or an encounter never arrived before the wave was won)
function tickEvent(v, dt) {
  v.t += dt;
  if (clearing && !v.won) { v.won = true; if (v.T.clear) v.T.clear(v, v.E); }
  if (v.won && v.wait > 0) return false;
  if (v.won && !(v === evt && arrivalDue())) { v.fade -= dt / EV_FADE; if (v.fade <= 0) return false; }   // the star stays up for its arrival scene
  v.T.update(v, v.E, dt, !v.won);
  return true;
}
function updateEvent(dt) {
  for (const id in evBoosts) if ((evBoosts[id].t -= dt) <= 0) { delete evBoosts[id]; statsDirty(); }
  if (evt && !tickEvent(evt, dt)) evt = null;
  if (enc && !tickEvent(enc, dt)) enc = null;
}
const evRuns = () => evt && enc ? [enc, evt] : evt ? [evt] : enc ? [enc] : [];
const evDrawOk = () => (state === "play" || state === "dying") && !slide;
function drawEventSky() { if (evDrawOk()) for (const v of evRuns()) if (v.T.sky) v.T.sky(v, v.E); }
function drawEventBack() { if (evDrawOk()) for (const v of evRuns()) if (v.T.back) v.T.back(v, v.E); }
// b55: bend what is already drawn (the black hole's lens). stage = "stars" (before the meteors) or "rocks" (after them)
function drawEventWarp(stage) {
  if (!evt || !evDrawOk() || !evt.T.warp) return;
  const L = lensOf(evt);
  if (L && (stage === "rocks") === L.rocks) evt.T.warp(evt);
}
function drawEventFront() {
  if (evDrawOk()) for (const v of evRuns()) { if (v.T.front) v.T.front(v, v.E); if (v.T.hud) v.T.hud(v, v.E); }
  if (ship && ship.alive && state === "play") drawBoosts();
}
// hooks for game/combat.js and game/enemies.js
const evShot = s => evRuns().some(v => v.T.shot && v.T.shot(v, v.E, s));
const evEshot = s => evRuns().some(v => v.T.eshot && v.T.eshot(v, v.E, s));

// ---------- shared helpers ----------
const evShort = () => Math.min(FW, PH);
const shipFree = () => ship && ship.alive && state === "play" && ship.warping <= 0;
// a hit on the ship from an event (false if it is covered right now)
function evHurt(cause) {
  if (!shipFree() || ship.inv > 0 || paths || slide || novaShield()) return false;
  hurt(cause);
  return true;
}
// b39: a hit nothing can soak up (shields, Last Light): the ship is lost. Spawn blink and Nova Pulse still cover it.
function evKill(cause) {
  if (!shipFree() || ship.inv > 0 || paths || slide || novaShield()) return false;
  guardUp = false; killShip(cause);
  return true;
}
// push a round thing (x, y, radius r, velocity vx/vy) out of box H; bounce: how much of its speed into the box comes back
// (hvx: the box's own velocity). Returns the push normal, or null if it wasn't touching.
function evBoxPush(o, r, H, bounce, hvx = 0) {
  const cx = clamp(o.x, H.x0, H.x1), cy = clamp(o.y, H.y0, H.y1), dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy);
  if (d >= r) return null;
  let nx, ny;
  if (d > 0.01) { nx = dx / d; ny = dy / d; o.x += nx * (r - d); o.y += ny * (r - d); }
  else {
    const l = o.x - H.x0, rr = H.x1 - o.x, t = o.y - H.y0, b = H.y1 - o.y, m = Math.min(l, rr, t, b);
    nx = m === l ? -1 : m === rr ? 1 : 0; ny = nx ? 0 : m === t ? -1 : 1;
    if (nx) o.x = nx < 0 ? H.x0 - r : H.x1 + r; else o.y = ny < 0 ? H.y0 - r : H.y1 + r;
  }
  const vn = ((o.vx || 0) - hvx) * nx + (o.vy || 0) * ny;
  if (vn < 0 && o.vx != null) { o.vx -= (1 + bounce) * vn * nx; o.vy -= (1 + bounce) * vn * ny; }
  return { nx, ny, vn };
}
// a spot in the middle of the field, away from the ship, the respawn point and `avoid` spots
function evSpot(minD, avoid = [], fx = [0.18, 0.82], fy = [0.3, 0.66]) {
  let best = null, bestD = -1;
  for (let t = 0; t < 30; t++) {
    const x = rnd(FW * fx[0], FW * fx[1]), y = rnd(PH * fy[0], PH * fy[1]);
    let d = ship ? wdist(x, y, ship.x, ship.y) : 999;
    d = Math.min(d, wdist(x, y, FW / 2, PH / 2) * 1.4);
    for (const a of avoid) d = Math.min(d, wdist(x, y, a.x, a.y) / 2);
    if (d > bestD) { bestD = d; best = { x, y }; }
    if (d >= minD) break;
  }
  return best;
}
// a soft round light: stops = [[0..1, css colour], ...]
function evGlow(x, y, r, stops, a = 1, add = false) {
  if (!(r > 0) || a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.globalAlpha = Math.min(1, a); if (add) ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
}
function evLine(x0, y0, x1, y1, w, col, a) {
  ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.globalAlpha = 1;
}
// ---------- b75: the black hole's lens without reading the screen back ----------
// lensMap(R, E2): for every pixel of a 2R x 2R square round the hole, the pixel its light comes from
// (a point lens with Einstein ring^2 = E2, eased to no bend at R), or -1 where nothing bends.
// Kept for the last few sizes: the hole only rebuilds it when it grows, feeds or fades.
const lensMaps = new Map(), lensFalls = new Map();
// the part of the bend that depends only on the lens size R: e / r^2 per pixel (-1 where nothing bends)
function lensFall(R) {
  let g = lensFalls.get(R);
  if (g) return g;
  const S = 2 * R, R2 = R * R;
  g = new Float32Array(S * S).fill(-1);
  for (let py = 0; py < S; py++) {
    const dy = py - R + 0.5;
    for (let px = 0; px < S; px++) {
      const dx = px - R + 0.5, r2 = dx * dx + dy * dy;
      if (r2 >= R2 || r2 < 0.25) continue;
      const f = 1 - Math.sqrt(r2) / R;
      g[py * S + px] = f * f * (3 - 2 * f) / r2;
    }
  }
  if (lensFalls.size >= 4) lensFalls.delete(lensFalls.keys().next().value);
  lensFalls.set(R, g);
  return g;
}
function lensMap(R, E2) {
  E2 = Math.round(E2);
  const k = R + "|" + E2;
  let M = lensMaps.get(k);
  if (M) return M;
  const S = 2 * R, g = lensFall(R), x = new Int16Array(S * S).fill(-1), y = new Int16Array(S * S), idx = new Int32Array(S * S).fill(-1);
  for (let py = 0, i = 0; py < S; py++) {
    const dy = py - R + 0.5;
    for (let px = 0; px < S; px++, i++) {
      if (g[i] < 0) continue;
      const q = 1 - E2 * g[i], sx = Math.floor((px - R + 0.5) * q) + R, sy = Math.floor(dy * q) + R;   // q = source radius / r
      x[i] = sx; y[i] = sy;
      if (sx >= 0 && sy >= 0 && sx < S && sy < S) idx[i] = sy * S + sx;   // the whole square on the field: one lookup
    }
  }
  M = { S, x, y, idx };
  if (lensMaps.size >= 8) lensMaps.delete(lensMaps.keys().next().value);
  lensMaps.set(k, M);
  return M;
}
// While a black hole bends light, draw() paints the sky behind it (black, the event's back layer, stars and,
// with lens.rocks, the meteors) into lensBg instead of the screen; the lens bends it there, then it is
// copied onto the screen in one go (lensEnd). willReadFrequently keeps lensBg in plain memory, where
// reading its pixels is cheap.
// A fine field has too many dots for that: there bendDot() and bendRock() draw each thing where it appears.
const lensBg = { c: null, g: null, on: false };
// the lens of a running event, or null: { R: how far it reaches, Ein: its Einstein ring, rMin: nothing shows inside this (all px), rocks: it bends meteors too }
function lensOf(v) {
  const L = v && v.T.warp && (v.id === "pulsar" ? v.stage.lens : v.E.lens);
  if (!L || !L.on && v.id !== "pulsar") return null;
  if (v.id === "pulsar") return { R: Math.round(v.reach * L.reach), Ein: v.reach * L.ring, rMin: v.coreR, rocks: true };
  return { R: Math.round(Math.min(v.R * L.reach, L.maxR)), Ein: v.h * L.ring, rMin: v.h * (v.E.shadow || 1), rocks: !!L.rocks };
}
function lensBegin() {
  if (!lensOf(evt) || FINE > 1 || slide || !evDrawOk() || ctx !== fieldCtx) return;
  if (!lensBg.c) {
    lensBg.c = document.createElement("canvas");
    lensBg.g = lensBg.c.getContext("2d", { willReadFrequently: true });
  }
  if (lensBg.c.width !== FW || lensBg.c.height !== FH) { lensBg.c.width = FW; lensBg.c.height = FH; }
  lensBg.g.imageSmoothingEnabled = false;
  lensBg.g.setTransform(1, 0, 0, 1, 0, 0); lensBg.g.globalAlpha = 1; lensBg.g.globalCompositeOperation = "source-over";
  lensBg.on = true; ctx = lensBg.g;
}
function lensEnd() {
  if (!lensBg.on) return;
  lensBg.on = false; ctx = fieldCtx;
  ctx.drawImage(lensBg.c, 0, TOP, FW, PH, 0, TOP, FW, PH);
}
// The lens on a fine field works on the things in the sky, not on pixels: dots move to where they appear, and each
// meteor near the hole is drawn in thin slices of ring. The soft clouds stay as they are. So it costs about the same
// however big the hole grows.
// bend: the running lens { x, y (its middle), R, E2, rMin, out, inn }, or null. out[s], inn[s]: where something s px
// from the middle appears, on its own side (out) and on the far side, inside the ring (inn; 0 = not seen)
let bend = null;
const bendQ = (r, R, E2) => { const f = 1 - r / R; return f <= 0 ? 1 : 1 - E2 * f * f * (3 - 2 * f) / (r * r); };      // source radius / r
function bendSet() {
  const v = evt, L = lensOf(v);
  if (FINE === 1 || !L || slide || !evDrawOk()) { bend = null; return; }
  const { R, rMin } = L, E2 = Math.round(L.Ein * L.Ein * v.fade);
  if (R < 8 || rMin >= R) { bend = null; return; }
  if (!bend || bend.R !== R || bend.E2 !== E2) {
    const out = new Float32Array(R + 2), inn = new Float32Array(R + 2);
    for (let r = 1; r <= R; r += 0.25) {
      const s = r * bendQ(r, R, E2), k = Math.round(Math.abs(s));
      if (k > R) continue;
      if (s >= 0) { if (!out[k]) out[k] = r; } else inn[k] = r;
    }
    for (let k = 1; k < R + 2; k++) if (!out[k]) out[k] = Math.max(k, out[k - 1]);       // no gaps
    bend = { R, E2, out, inn };
  }
  bend.x = v.x; bend.y = v.y; bend.rMin = rMin;
}
// a dot at (x, y) in play space as the lens shows it: moved out and smeared along the ring, with a faint twin on the
// far side. The caller has set the color. star: a sparkle where it is hardly smeared. False = the lens doesn't reach it
function bendDot(x, y, size, star) {
  const B = bend, dx = x - B.x, dy = y - B.y, s = Math.hypot(dx, dy);
  if (s >= B.R || s < 0.5) return false;
  const k = Math.floor(s), t = s - k, r1 = B.out[k] * (1 - t) + B.out[k + 1] * t, ux = dx / s, uy = dy / s, px = B.x + ux * r1, py = B.y + uy * r1, m = r1 / s;
  if (r1 > B.rMin) {
    if (m < 1.4) { if (star) fineSparkle(px, py, 1, "#ffffff"); else pip(px, py + TOP, size); }
    else {
      const l = Math.min(m * size, r1 * 0.35) / 2, thin = (B.out[Math.min(B.R, k + 3)] - B.out[Math.max(1, k - 2)]) / 5;      // longer along the ring, thinner across it
      ctx.strokeStyle = ctx.fillStyle; ctx.lineCap = "butt"; ctx.lineWidth = size * clamp(thin, 0.6, 1);
      ctx.beginPath(); ctx.moveTo(px - uy * l, py + ux * l + TOP); ctx.lineTo(px + uy * l, py - ux * l + TOP); ctx.stroke();
    }
  }
  const r2 = B.inn[k];
  if (r2 > B.rMin) pip(B.x - ux * r2, B.y - uy * r2 + TOP, size * clamp(r2 / s, 0.34, 1));
  return true;
}
// a beam w px wide running len px out of the hole both ways along (ux, uy): it flares where the ring magnifies it
function bendBeam(ux, uy, w, len, col, a) {
  const B = bend, end = B.out[Math.min(B.R, Math.round(len))], side = [];
  for (let i = 0; i <= 40; i++) {
    const r = B.rMin + (end - B.rMin) * i / 40, s = Math.abs(r * bendQ(r, B.R, B.E2));
    side.push([r, Math.min(w / 2 * r / Math.max(s, 0.5), r * 0.22)]);
  }
  ctx.globalAlpha = a; ctx.fillStyle = col;
  for (const g of [1, -1]) {
    ctx.beginPath();
    for (const [r, h] of side) ctx.lineTo(B.x + g * ux * r - uy * h, B.y + g * uy * r + ux * h + TOP);
    for (const [r, h] of side.slice().reverse()) ctx.lineTo(B.x + g * ux * r + uy * h, B.y + g * uy * r - ux * h + TOP);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
// how far out a circle of radius r round the hole appears
const bendRing = r => bend && r < bend.R ? bend.out[Math.round(r)] : r;
// a meteor (fine art) centred on (x, y) in play space, bent; false = the lens doesn't reach it
function bendRock(img, x, y) {
  const B = bend, K = img.fine || 1, w = img.width / K, a = w / 2, dx = x - B.x, dy = y - B.y, d = Math.hypot(dx, dy);
  if (d - a >= B.R) return false;
  const th = Math.atan2(dy, dx), half = d > a * 1.05 ? Math.asin(a / d) + 0.05 : Math.PI, lo = d - a, hi = d + a;
  ctx.save(); ctx.translate(B.x, B.y + TOP);
  const slice = (r0, r1, k) => {                     // the ring from r0 to r1, showing the light from k times as far out
    const c = k < 0 ? th + Math.PI : th;
    ctx.save(); ctx.beginPath();
    ctx.arc(0, 0, r1, c - half, c + half); ctx.arc(0, 0, Math.max(0, r0 - 0.4), c + half, c - half, true); ctx.closePath(); ctx.clip();
    ctx.scale(1 / k, 1 / k); ctx.drawImage(img, dx - a, dy - a, w, w); ctx.restore();
  };
  if (hi > B.R) slice(B.R, hi + 2, 1);               // the part beyond the lens
  for (let r1 = B.R; r1 > B.rMin;) {
    const q1 = bendQ(r1, B.R, B.E2), st = clamp(1.4 / (r1 * Math.abs(q1 - bendQ(r1 - 1, B.R, B.E2)) + 0.01), 0.7, 8), r0 = Math.max(B.rMin, r1 - st);
    const s1 = r1 * q1, s0 = r0 * bendQ(r0, B.R, B.E2);
    if (s1 < -hi) break;                              // further in, only light from beyond it
    let k = bendQ((r0 + r1) / 2, B.R, B.E2);
    if (Math.abs(k) < 0.03) k = k < 0 ? -0.03 : 0.03;
    if (s1 >= 0 ? s1 >= lo && s0 <= hi : s0 <= -lo) slice(r0, r1, k);
    r1 = r0;
  }
  ctx.restore();
  return true;
}
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"; };
function spark(x, y, col, n, spd, life = 0.5, tw = false) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2), v = spd * (0.2 + Math.random());
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.5 + Math.random()), color: col, ...(tw ? { tw: rnd(0, 9) } : {}) });
  }
}
// how far from (x, y) to the field's edge along (dx, dy)
function rayEdge(x, y, dx, dy) {
  const tx = dx > 1e-6 ? (FW - x) / dx : dx < -1e-6 ? -x / dx : 1e9;
  const ty = dy > 1e-6 ? (PH - y) / dy : dy < -1e-6 ? -y / dy : 1e9;
  return Math.max(0, Math.min(tx, ty));
}
// an object's place across a line from (x, y) along unit (dx, dy): t along it, d off it
function onRay(x, y, dx, dy, ox, oy) { const rx = ox - x, ry = oy - y; return { t: rx * dx + ry * dy, d: Math.abs(rx * dy - ry * dx) }; }
// riding the edge of a beam: k of a full tank back
function grazeFuel(k) { if (ship) { const F = S().fuel; ship.fuel = Math.min(F, ship.fuel + F * k); if (ship.fuel > F / 3) ship.dry = false; } }
const pickN = a => a[(Math.random() * a.length) | 0];

// ---------- upgrade caches from a derelict (b56): timed boosts, each with a bar under the top HUD ----------
function grantCache(id, x, y) {
  const D = AREAS.events.derelict, C = D.cacheTypes[id];
  if (!C) return;
  if (C.mods && C.secs) { evBoosts[id] = { t: C.secs, max: C.secs }; statsDirty(); }
  if (C.uses) abGive(C.uses, "cache");
  if (C.shield && ship && !guardUp) { guardUp = true; guardSrc = "ship"; }
  if (C.orbiters) fillOrbiters();
  spark(x, y, C.col, 30, 90, 0.8, true); spark(x, y, "#ffffff", 12, 60);
  bannerText = C.name + "!"; bannerText2 = C.desc + (C.secs ? " FOR " + C.secs + "S" : ""); bannerTimer = 2;
  sfx.cache(); statPower("cache " + id);
}
// ---------- LEGENDARY DROPS (AREAS.legendary): one in every bonus wave, for the rest of the run ----------
const legendPool = () => Object.keys(LEGEND).filter(id => (legends[id] | 0) < AREAS.legendary.max);
// is this bonus wave's legendary still out there? legendAt: the boss wave the last one came after
const legendDue = () => isDeep(wave) && legendAt !== wave && legendPool().length > 0;
function grantLegend(x, y) {
  if (!legendDue()) return;
  const id = pickN(legendPool()), L = LEGEND[id], col = AREAS.legendary.col;
  legendAt = wave; legends[id] = (legends[id] | 0) + 1; statsDirty();
  spark(x, y, col, 40, 110, 1, true); spark(x, y, "#ffffff", 16, 70);
  pilotToast({ kind: "win", text: L.name, sub: L.desc, col });
  sfx.cache(); statPower("legendary " + id);
}
function drawBoosts() {
  const D = AREAS.events.derelict, CT = D.cacheTypes, fl = Math.floor(time * 16) % 2, bars = [];
  for (const id in evBoosts) bars.push({ name: CT[id].name, col: CT[id].col, k: evBoosts[id].t / evBoosts[id].max, t: evBoosts[id].t });
  if (!bars.length) return;
  pixRing(ship.x, ship.y, 9, bars[0].col, 10, 1, time * 4);
  bars.forEach((b, i) => {
    const bw = 30, bx = Math.round(FW / 2 - bw / 2), by = TOP + 15 + i * 11, late = b.t < 2 && fl;
    ctx.fillStyle = "#1a1a24"; ctx.fillRect(bx, by, bw, 2);
    ctx.fillStyle = late ? "#ffffff" : b.col; ctx.fillRect(bx, by, snap(bw * clamp(b.k, 0, 1)), 2);
    text(b.name, FW / 2, by + 3, b.col, 1, "center");
  });
}

// =====================================================================
// THE EVENTS (REGISTRY)
// =====================================================================
const EV_TYPES = {

  // ------------------------------------------------------------------
  // BLACK HOLE: pulls everything in; the horizon is a hit (and flings you clear)
  // b55 (Connor): slingshots you past top speed, bends shots, lenses the sky behind it, drifts across
  // ------------------------------------------------------------------
  blackhole: {
    start(v, E) {
      const st = v.stage = starStage("blackhole", E);
      v.sling = { ...E.sling, ...(st.breathe ? E.breathe.sling : null), ...st.sling };
      v.air = { ph: "rest", t: E.breathe.first, k: st.breathe ? 0 : 1 };   // its breathing: k = how hard it pulls now, 0..1
      this.place(v, E);
      v.R0 = clamp(evShort() * E.pullR[0], E.pullR[1], E.pullR[2]);
      v.hMax = Math.min(st.max, E.horizonMax); v.RMax = v.R0 + E.growRMax * st.reach;
      // it keeps what it had grown to in the sector before
      const c = star.carry || { h: 0, dR: 0, ate: 0 };
      v.h = clamp(Math.max(st.size, c.h), E.horizon, v.hMax); v.R = clamp(v.R0 + Math.max(c.dR, ((st.pullAs ? st.pullAs[0] : v.h) - E.horizon) / E.growH * E.growR), v.R0, v.RMax); v.ate = c.ate;
      v.maxed = v.h >= v.hMax;
      v.tilt = rnd(-0.45, 0.45); v.gulp = 0; v.dir = Math.random() < 0.5 ? 1 : -1;
      v.jet = { ph: "off", t: E.jet.first, a: 0, len: [0, 0] };   // the quasar's two jets
      v.motes = [];
      for (let i = 0; i < 220; i++) v.motes.push({ r: 1.3 + Math.pow(Math.random(), 1.5) * 4.6, a: rnd(0, Math.PI * 2), s: rnd(0.85, 1.15), b: Math.random() < 0.15 });
      if (v.stage.attack) CORNER.start(v, st.blaze ? ["#8a3cff", "#ffb05a", "#fff3d8"] : ["#c0301a", "#ff9a3a", "#fff3c4"]);
      if (st.blaze) codexSee("jet");
      if (v.stage.star) { TIDAL.start(v); codexSee("tidal"); }
      sfx.swallow();
    },
    // the size it pulls like: its own, or its stage's pullAs, worked back from how far its reach has grown
    pullSize(v, E) { const P = v.stage.pullAs; return P ? clamp(E.horizon + (v.R - v.R0) / E.growR * E.growH, P[0], P[1]) : v.h; },
    // BREATHING (E.breathe): rest, a warning, then a pull shorter than the rest. It and the attack take turns
    breathe(v, B, dt, live) {
      const q = v.air, atk = v.atk;
      if (!live) { q.ph = "rest"; q.t = 99; }
      const busy = atk && atk.ph !== "off" || v.wedges && v.wedges.length;
      q.t -= dt;
      if (q.ph === "rest" && q.t <= 0 && !busy && ship && ship.alive) { q.ph = "warn"; q.t = B.warn; sfx.pulsarWarn(); }
      else if (q.ph === "warn" && q.t <= 0) { q.ph = "pull"; q.t = B.pull; sfx.swallow(); }
      else if (q.ph === "pull" && q.t <= 0) { q.ph = "rest"; q.t = rnd(B.rest[0], B.rest[1]); }
      if (atk && q.ph !== "rest") atk.t = Math.max(atk.t, q.t + (q.ph === "warn" ? B.pull : 0) + 1);
      q.k = clamp(q.k + (q.ph === "pull" ? dt : -dt) / B.ease, 0, 1);
    },
    // how much it draws dust in right now, 0..1: the warning you see
    drawing: v => !v.stage.breathe ? 0 : v.air.ph === "warn" ? clamp(1 - v.air.t / v.E.breathe.warn, 0.1, 1) : v.air.k,
    // a quasar's pole swings round to the wedge it has marked
    aimPole(v, dt) {
      const w = v.wedges.find(w => w.warn > 0);
      if (!w) return;
      const d = w.th - Math.PI / 2 - v.tilt; v.tilt += Math.atan2(Math.sin(2 * d), Math.cos(2 * d)) / 2 * Math.min(1, dt * 5);
    },
    place(v, E) {                                    // every frame: the field can change size
      if (v.stage.corner) Object.assign(v, cornerSpot(v.stage.corner, holeInset()));
      else { v.x = FW * E.spot[0]; v.y = PH - E.spot[1]; }
    },
    update(v, E, dt, live) {
      this.place(v, E);
      if (v.gulp > 0) v.gulp -= dt;
      for (const m of v.motes) m.a += dt * v.dir * 5 * m.s / Math.pow(m.r, 1.5);
      // b39 (Connor): a longer reach (falloff E.falloff) and more pull as it grows
      const R = v.R, k = (live ? 1 : v.fade) * Math.min(E.growPullMax, 1 + (this.pullSize(v, E) - E.horizon) * E.growPull) * (v.stage.pull || 1);
      const B = v.stage.breathe ? E.breathe : null;
      if (B) this.breathe(v, B, dt, live);
      const air = d => B ? Math.max(v.air.k, clamp((B.near[1] - (d - v.h)) / (B.near[1] - B.near[0]), 0, 1)) : 1;   // resting, it only pulls close in
      const pull = (x, y) => { const dx = v.x - x, dy = v.y - y, d = Math.hypot(dx, dy) || 0.01; return { ux: dx / d, uy: dy / d, d, f: d < R ? Math.pow(1 - d / R, E.falloff) * k * air(d) : 0 }; };
      // particles (sparks, thrust, debris) curl in: cheap and it sells the gravity
      for (const q of particles) { const g = pull(q.x, q.y); if (g.f) { q.vx += g.ux * E.particle * g.f * dt; q.vy += g.uy * E.particle * g.f * dt; if (g.d < v.h) q.life = 0; } }
      if (v.stage.star) TIDAL.update(v, E, dt, live);
      if (v.stage.jets) this.jets(v, v.jetNow || E.jet, dt, live);
      if (v.stage.attack) CORNER.update(v, dt, live);
      if (v.stage.blaze) this.aimPole(v, dt);
      CORNER.hurled(dt);
      if (!live) return;
      const eat = (x, y, col, n) => this.swallow(v, E, x, y, col, n);
      // your ship: pulled, and the horizon is a hit that throws you clear
      if (ship && ship.alive && state === "play" && ship.warping <= 0) {
        const g = pull(ship.x, ship.y);
        if (!drive && g.f) this.sling(v, E, g, dt);
        if (g.d < v.h + shipR()) {
          evHurt("black hole"); ship.over = 0;
          if (ship.alive) {                          // a shield or Last Light took it (or you were blinking safe)
            ship.x = wrapX(v.x - g.ux * (v.h + shipR() + 3)); ship.y = wrapY(v.y - g.uy * (v.h + shipR() + 3));
            ship.vx = -g.ux * E.fling; ship.vy = -g.uy * E.fling; ship.inv = Math.max(ship.inv, 0.6);
            spark(ship.x, ship.y, "#d58cff", 12, 60);
          }
        }
      }
      this.slingTrail(E);
      for (let i = rocks.length - 1; i >= 0; i--) {
        const r = rocks[i], g = pull(r.x, r.y);
        if (!g.f || r.hurl > 0) continue;
        r.vx += g.ux * E.rock * g.f * dt; r.vy += g.uy * E.rock * g.f * dt;
        const sp = Math.hypot(r.vx, r.vy); if (sp > 95) { r.vx *= 95 / sp; r.vy *= 95 / sp; }
        r.spinV += v.dir * g.f * dt * 20;
        if (g.d < v.h + ROCK_SIZES[r.size] * 0.3) { rocks.splice(i, 1); eat(r.x, r.y, pal().rockHi, r.size >= XL ? r.size + 1 : 2); }
      }
      for (const e of raiders.slice()) {
        if (e.escort || e.boss || e.relay || e.pylon || !raiderOn(e)) continue;
        const g = pull(e.x, wrapY(e.y));
        if (!g.f) continue;
        e.x += g.ux * E.raider * g.f * dt; e.y += g.uy * E.raider * g.f * dt;
        if (g.d < v.h + enemyRadius(e) * 0.7 && raiderSafe(e)) {       // swallowed: it counts as your kill
          eat(e.x, wrapY(e.y), raiderCol(e.kind), 3); killEnemy(e, true);
        }
      }
      for (const f of flitters) {
        const g = pull(f.x, f.y);
        if (!g.f) continue;
        f.x = wrapX(f.x + g.ux * E.raider * g.f * dt); f.y = wrapY(f.y + g.uy * E.raider * g.f * dt);
        if (g.d < v.h + 2 && !f.dead) { eat(f.x, f.y, ENEMY_COL.flitter[0], 1); killFlitter(f, true); }
      }
      // b55: shots bend round it: they keep their speed and only turn, harder the closer they pass
      const SR = R * (v.stage.shotReach || E.shotReach), SB = v.stage.shotBend || E.shotBend;
      for (const list of [shots, eshots]) for (const s of list) {
        const dx = v.x - s.x, dy = v.y - s.y, d = Math.hypot(dx, dy) || 0.01;   // no pull across the screen edges
        if (d >= SR) continue;
        const f = Math.pow(1 - d / SR, E.shotFalloff) * k * shotPull(s), sp = Math.hypot(s.vx, s.vy) || 1;
        s.vx += dx / d * SB * f * dt; s.vy += dy / d * SB * f * dt;
        const sp2 = Math.hypot(s.vx, s.vy) || 1; s.vx *= sp / sp2; s.vy *= sp / sp2;
        if (d < v.h) { s.life = 0; particles.push({ x: s.x, y: s.y, vx: 0, vy: 0, life: 0.2, color: "#ffffff" }); }
      }
      for (const gm of gems) {
        const g = pull(gm.x, gm.y);
        if (!g.f) continue;
        // it can't eat iridium or a ship part: a piece too close is pushed out to where you can reach it
        if (!gm.home && g.d < v.h + E.crateKeep) { gm.x = wrapX(gm.x - g.ux * E.cratePush * dt); gm.y = wrapY(gm.y - g.uy * E.cratePush * dt); }
      }
      for (const c of comets) {
        if (c.warn > 0 || c.courier || c.look === "torn") continue;   // a courier knows its way round, and a chunk of the torn star has its own curve (game/fast.js)
        const g = pull(c.x, c.y);
        if (!g.f) continue;
        c.vx += g.ux * E.comet * g.f * dt; c.vy += g.uy * E.comet * g.f * dt;
        if (g.d < v.h + 2) { eat(c.x, c.y, "#7fe0ff", 3); killComet(c, false, false); }
      }
    },
    // THE QUASAR'S JETS (E.jet): they swing toward your ship and hold their line for the warning, then burn along it
    jets(v, J, dt, live) {
      const j = v.jet;
      j.t -= dt;
      if (!live) { j.ph = "off"; j.t = 99; return; }
      if (j.ph === "off") {
        if (j.t > 0 || !ship || !ship.alive) return;
        // the jet you are nearest to comes round to you, the short way; its disk turns with it
        j.from = v.tilt; j.a = Math.atan2(ship.y - v.y, ship.x - v.x);
        const d = j.a - Math.PI / 2 - v.tilt; j.to = v.tilt + Math.atan2(Math.sin(2 * d), Math.cos(2 * d)) / 2;
        J = v.jetNow = TIDAL.jet(v, v.E);            // stronger when a captured star has just fed it
        j.ph = "warn"; j.t = J.warn; sfx.pulsarWarn();
      }
      if (j.ph === "warn") {
        const k = Math.min(1, (1 - j.t / J.warn) * 3); v.tilt = j.from + (j.to - j.from) * k * k * (3 - 2 * k);
        if (j.t <= 0) { j.ph = "on"; j.t = J.on; sfx.pulsarBeam(); addShake(2.5); codexSee("jet"); }
      }
      for (let k = 0; k < 2; k++) j.len[k] = rayEdge(v.x, v.y, Math.cos(j.a + k * Math.PI), Math.sin(j.a + k * Math.PI));
      if (j.ph !== "on") return;
      if (j.t <= 0) { j.ph = "off"; j.t = rnd(J.every[0], J.every[1]); return; }
      const W = J.w / 2;
      for (let k = 0; k < 2; k++) {
        const dx = Math.cos(j.a + k * Math.PI), dy = Math.sin(j.a + k * Math.PI), in_ = (x, y, r) => { const q = onRay(v.x, v.y, dx, dy, x, y); return q.t > v.h && q.d < W + r; };
        for (let i = rocks.length - 1; i >= 0; i--) {
          const r = rocks[i];
          if (!in_(r.x, r.y, ROCK_SIZES[r.size] / 2 - 2)) continue;
          if (!isBigRock(r.size)) scoreBreak(i, dx * 40, dy * 40, []); else { r.vx += dx * J.push * dt; r.vy += dy * J.push * dt; r.flash = 0.05; }
        }
        for (const e of raiders.slice()) if (raiderSafe(e) && !e.boss && in_(e.x, wrapY(e.y), enemyRadius(e))) { spark(e.x, wrapY(e.y), "#ffcf7a", 10, 50); killEnemy(e, true); }
        for (const f of flitters.slice()) if (in_(f.x, f.y, 2)) killFlitter(f, true);
        for (const s of eshots) if (in_(s.x, s.y, 0)) s.life = 0;
        if (shipFree() && in_(ship.x, ship.y, shipR() - 2)) evHurt("quasar jet");
        if (Math.random() < dt * 60) { const t = rnd(v.h, j.len[k]); particles.push({ x: v.x + dx * t, y: v.y + dy * t, vx: dx * 160 + rnd(-20, 20), vy: dy * 160 + rnd(-20, 20), life: 0.3, color: Math.random() < 0.5 ? "#ffffff" : "#d8b0ff", nw: true }); }
      }
    },
    drawJets(v, J) {
      const j = v.jet, x = v.x, y = v.y + TOP;
      if (j.ph === "off") return;
      for (let k = 0; k < 2; k++) {
        const dx = Math.cos(j.a + k * Math.PI), dy = Math.sin(j.a + k * Math.PI), L = j.len[k], h = v.h * 1.2;
        if (j.ph === "warn") {                       // both edges of where it will burn, dashed, brighter and brighter
          const q = clamp(1 - j.t / J.warn, 0, 1);
          ctx.fillStyle = Math.floor(time * 16) % 2 ? "#ffffff" : "#ffb0e0"; ctx.globalAlpha = v.fade * (0.35 + 0.6 * q);
          for (let t = h; t < L; t += 6) for (const s of [-1, 1]) pip(x + dx * t - dy * s * J.w / 2, y + dy * t + dx * s * J.w / 2, 1);
          ctx.globalAlpha = 1;
          continue;
        }
        const a = v.fade * Math.min(1, j.t / 0.25), fl = 0.85 + 0.15 * Math.sin(time * 40 + k), ex = x + dx * L, ey = y + dy * L, sx = x + dx * h, sy = y + dy * h;
        ctx.globalCompositeOperation = "lighter";
        evLine(sx, sy, ex, ey, J.w * 1.7, "#6a3cff", a * 0.25 * fl); evLine(sx, sy, ex, ey, J.w, "#b070ff", a * 0.5 * fl); evLine(sx, sy, ex, ey, J.w * 0.45, "#ffffff", a * 0.9);
        ctx.globalCompositeOperation = "source-over";
        if (J.fed) TIDAL.drawFed(x, y, dx, dy, h, L, J.w, a);
      }
    },
    // won: hand its size on to the next sector of its act
    clear(v, E) { star.carry = { h: v.h, dR: v.R - v.R0, ate: v.ate }; },
    // how bright its disc, jets and glow are: its stage's least, more as it feeds, 0..1
    glow(v, E) { return clamp(Math.max(v.stage.glow, E.glow.start + v.t * E.glow.perSec + v.ate * E.glow.perMeal), 0, 1); },
    // b55 (Connor): the ship's pull, as a gravity assist. Diving in, the pull can take you past top speed
    // (ship.over is how far, player.js lets you keep it); heading out it only brakes you by outPull, so you leave fast.
    sling(v, E, g, dt) {
      const L = v.sling, top = S().topSpeed, out = ship.vx * g.ux + ship.vy * g.uy < 0;
      const most = v.stage.breathe ? E.breathe.most * S().thrust / (PHYS.on ? massOf(hullNow()) : 1) : Infinity;
      const a = Math.min(E.ship * g.f, most) * dt * (out ? L.outPull : 1) * (1 + L.near * Math.exp(-Math.max(0, g.d - v.h) / L.nearPx));
      tugShip(g.ux * a, g.uy * a);
      const s0 = Math.hypot(ship.vx, ship.vy);
      if (s0 > top * L.assistMin) {                // the assist: deep in the well it throws you along your heading
        const b = (out || L.assistIn == null ? L.assist : L.assistIn) * Math.pow(1 - g.d / v.R, L.assistFalloff) * dt / s0; ship.vx += ship.vx * b; ship.vy += ship.vy * b;
      }
      // how far past top speed it can throw you: a stage's own limit opens up as you pass closer to the horizon
      const k = L.close ? clamp((L.close[1] - (g.d - v.h)) / (L.close[1] - L.close[0]), 0, 1) : 1, base = top * E.sling.max;
      const sp = Math.hypot(ship.vx, ship.vy), over = Math.min(base + (Math.max(top * L.max, L.least) - base) * k - top, sp - top);
      if (over > (ship.over || 0)) { ship.over = over; ship.slung = 1; }   // slung: this speed came from the hole
      ship.overDrag = L.drag; ship.overDecay = L.decay; ship.overHold = 0.1;   // no wearing off while it still pulls
    },
    // a violet streak behind the ship while it runs faster than its engine can push it
    slingTrail(E) {
      if (!ship || !ship.alive || !(ship.over > 0)) return;
      const sp = Math.hypot(ship.vx, ship.vy), x = sp - S().topSpeed;
      if (x < E.sling.trail) return;
      const n = Math.min(3, 1 + x / 40);
      for (let i = 0; i < n; i++) if (Math.random() < 0.8)
        particles.push({ x: ship.x - ship.vx / sp * rnd(3, 6) + rnd(-1, 1), y: ship.y - ship.vy / sp * rnd(3, 6) + rnd(-1, 1),
          vx: -ship.vx * 0.15, vy: -ship.vy * 0.15, life: rnd(0.15, 0.35), color: Math.random() < 0.35 ? "#ffffff" : "#d58cff" });
    },
    // b55: gravitational lensing, done on the pixels already drawn under it (stars, haze and maybe meteors):
    // each pixel within reach shows the light from r - ring^2 / r toward the hole (a point lens), eased to
    // no bend at the edge; inside the ring it shows what is on the far side.
    // b75: the bend is the same every frame for a given lens size, so where each pixel takes its light from is
    // worked out once (lensMap, centred on a whole pixel) and only looked up per frame. The pixels are read
    // from lensBg, a hidden canvas the sky behind the hole is drawn into this frame (lensBegin in draw()),
    // so nothing is ever read back from the screen (that made the iPad's graphics chip stop and wait).
    warp(v) {
      const L = lensOf(v);
      if (!L || L.R < 1 || FINE > 1) return;                  // a fine field bends things, not pixels (bendSet)
      const R = L.R, E2 = Math.round(L.Ein * L.Ein * v.fade);
      const M = lensMap(R, E2), S = M.S;
      const ox = Math.round(v.x) - R, oy = Math.round(v.y + TOP) - R;      // the square's top left on the field
      const bx0 = Math.max(0, -ox), by0 = Math.max(0, TOP - oy), bx1 = Math.min(S, FW - ox), by1 = Math.min(S, FH - oy);
      const w = bx1 - bx0, h = by1 - by0;
      if (w <= 0 || h <= 0) return;
      let img;
      try { img = ctx.getImageData(ox + bx0, oy + by0, w, h); } catch (e) { return; }
      const src = new Uint32Array(img.data.buffer), n = w * h;
      if (w === S && h === S) {                                 // the whole lens is on the field: straight lookups into a second image
        if (!this.out || this.out.width !== S) this.out = ctx.createImageData(S, S);
        const o32 = new Uint32Array(this.out.data.buffer), id = M.idx;
        for (let i = 0; i < n; i++) { const j = id[i]; o32[i] = j < 0 ? src[i] : src[j]; }
        ctx.putImageData(this.out, ox, oy);
        return;
      }
      if (!this.buf32 || this.buf32.length < n) this.buf32 = new Uint32Array(n);
      const out = this.buf32; out.set(src);
      const mx = M.x, my = M.y;
      for (let py = 0; py < h; py++) {
        const row = (py + by0) * S + bx0, o = py * w;
        for (let px = 0; px < w; px++) {
          const sx = mx[row + px] - bx0;
          if (sx < -bx0) continue;                             // no bend here (outside the lens)
          const sy = my[row + px] - by0;
          if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue; // its light comes from off the field
          out[o + px] = src[sy * w + sx];
        }
      }
      src.set(out.subarray(0, n));
      ctx.putImageData(img, ox + bx0, oy + by0);
    },
    // something falls in: it streaks round the horizon in a spiral, and the hole grows a little
    swallow(v, E, x, y, col, n) {
      for (let i = 0; i < 6 + n * 5; i++) {
        const a = Math.atan2(y - v.y, x - v.x) + rnd(-0.4, 0.4), d = rnd(v.h + 1, v.h + 6), t = a + v.dir * Math.PI / 2;
        particles.push({ x: v.x + Math.cos(a) * d, y: v.y + Math.sin(a) * d, vx: Math.cos(t) * 70 - Math.cos(a) * 20, vy: Math.sin(t) * 70 - Math.sin(a) * 20, life: rnd(0.2, 0.5), color: Math.random() < 0.4 ? "#ffffff" : col });
      }
      v.gulp = 0.35; v.ate += n;                     // b39: it grows with every meal: a bigger horizon and a longer reach
      v.h = Math.min(v.hMax, v.h + E.growH * n); v.R = Math.min(v.RMax, v.R + E.growR * n);
      if (v.h >= v.hMax && !v.maxed) { v.maxed = true; }
      sfx.swallow();
    },
    // the accretion disk: motes orbit on a tilted ellipse; back = the half behind the hole
    disk(v, front, gl = 1) {
      const ct = Math.cos(v.tilt), st = Math.sin(v.tilt), flat = 0.36, a = v.fade * gl;
      if (a <= 0.01) return;
      ctx.globalCompositeOperation = "lighter";
      for (const m of v.motes) {
        const s = Math.sin(m.a);
        if ((s > 0) !== front) continue;
        const lx = Math.cos(m.a) * m.r * v.h, ly = s * m.r * v.h * flat;
        const x = v.x + lx * ct - ly * st, y = v.y + lx * st + ly * ct;
        const hot = m.r < 1.9 ? "#fff6d8" : m.r < 2.7 ? "#ffc861" : m.r < 3.6 ? "#ff7a3a" : "#c04aff";
        ctx.globalAlpha = a * (m.b ? 1 : 0.75) * (front ? 1 : 0.7);
        ctx.fillStyle = m.b && Math.floor(time * 10 + m.r * 7) % 2 ? "#ffffff" : hot;
        const sz = m.r < 2 ? 2 : 1;
        if (front || !bend || !bendDot(x, y, sz)) pip(x, y + TOP, sz);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    },
    // the pull: a deep violet haze over its reach
    sky(v, E) { evGlow(v.x, v.y + TOP, v.R * (0.7 + 0.25 * this.drawing(v)), [[0, "rgba(140,70,220,0.30)"], [0.35, "rgba(80,30,150,0.14)"], [1, "rgba(20,0,40,0)"]], v.fade * this.glow(v, E)); },
    back(v, E) {
      const x = v.x, y = v.y + TOP, gl = this.glow(v, E), a = v.fade * gl, air = this.drawing(v);
      if (air > 0) STARFX.inflow(v.x, v.y, v.fade * air, STARFX.HUES.violet, v.h + 4, v.R, time * 1.2, v.dir);   // dust streams in: the pull is coming, or on
      if (v.stage.attack) CORNER.back(v);
      // gravitational lensing: two shimmering Einstein rings (b55: fainter, the real lens in warp() does the bending)
      const lr = E.lens && E.lens.on ? 0.4 : 1;
      ctx.globalAlpha = a * lr * (0.3 + 0.12 * Math.sin(time * 3));
      pixRing(v.x, v.y, bendRing(v.h * 2.6), "#cfe0ff", 48, 1, time * 0.25);
      ctx.globalAlpha = a * lr * 0.16; pixRing(v.x, v.y, bendRing(v.h * 4.2), "#a58cff", 60, 1, -time * 0.15);
      ctx.globalAlpha = 1;
      // relativistic jets out of the poles, flickering
      const jx = -Math.sin(v.tilt), jy = Math.cos(v.tilt), L = v.R * 0.42;
      if (a > 0.01 && bend) {
        const fl = 0.6 + 0.4 * Math.sin(time * 23);
        bendBeam(jx, jy, 5, L, "#6a3cff", a * 0.18 * fl); bendBeam(jx, jy, 2, L * 0.8, "#b9a8ff", a * 0.4 * fl); bendBeam(jx, jy, 1, L * 0.5, "#ffffff", a * 0.4 * fl);
        // the Einstein ring itself: the light from straight behind the hole
        for (const [w, c, k] of [[3, "#6a3cff", 0.22], [1, "#b9a8ff", 0.4]]) {
          ctx.globalAlpha = a * k * (0.75 + 0.25 * fl); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, bend.out[1], 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (a > 0.01) for (const sgn of [1, -1]) {
        const fl = 0.6 + 0.4 * Math.sin(time * 23 + sgn);
        evLine(x, y, x + jx * L * sgn, y + jy * L * sgn, 5, "#6a3cff", a * 0.18 * fl);
        evLine(x, y, x + jx * L * 0.8 * sgn, y + jy * L * 0.8 * sgn, 2, "#b9a8ff", a * 0.4 * fl);
        evLine(x, y, x + jx * L * 0.5 * sgn, y + jy * L * 0.5 * sgn, 1, "#ffffff", a * 0.6 * fl);
      }
      // two spiral arms falling in
      ctx.globalCompositeOperation = "lighter";
      if (a > 0.01) for (let arm = 0; arm < 2; arm++) for (let j = 0; j < 26; j++) {
        const rr = v.h * (1.2 + j * 0.32), an = v.dir * time * 1.6 + arm * Math.PI + j * 0.42 * v.dir;
        ctx.globalAlpha = a * 0.5 * (1 - j / 26);
        ctx.fillStyle = j < 8 ? "#ffcf7a" : j < 16 ? "#ff7a3a" : "#9a4aff";
        const px = v.x + Math.cos(an) * rr, py = v.y + Math.sin(an) * rr * 0.8;
        if (!bend || !bendDot(px, py, 1)) pip(px, py + TOP, 1);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      this.disk(v, false, gl);
    },
    front(v, E) {
      const x = v.x, y = v.y + TOP, h = v.h, gl = this.glow(v, E), a = v.fade * gl, sh = h * (E.shadow || 1);
      if (v.stage.star) TIDAL.draw(v, E);
      if (v.stage.jets) this.drawJets(v, v.jetNow || E.jet);
      if (v.stage.jets || v.stage.blaze) evGlow(x, y, h * 4.5, [[0, "rgba(255,230,180,0.55)"], [0.45, "rgba(255,140,90,0.22)"], [1, "rgba(120,40,220,0)"]], a * (0.8 + 0.2 * hivePulse), true);   // a quasar: its disk blazes
      if (v.stage.attack) CORNER.front(v);           // under the shadow, so the warning's glow never lights it up
      // b63 (Connor): beyond the horizon it is completely black: a solid shadow (shadow x the horizon), drawn at
      // full strength from the start, so it blots out the stars and lensed light behind it
      ctx.globalAlpha = v.fade; ctx.fillStyle = "#000000";
      ctx.beginPath(); ctx.arc(x, y, sh, 0, Math.PI * 2); ctx.fill();
      // the photon ring: hot light hugging the shadow (dim until it has travelled and fed)
      evGlow(x, y, sh + 6, [[0, "rgba(255,190,90,0)"], [sh / (sh + 6) * 0.92, "rgba(255,200,110,0.0)"], [sh / (sh + 6), "rgba(255,236,190,0.95)"], [1, "rgba(255,120,40,0)"]], a, true);
      ctx.globalAlpha = v.fade; ctx.fillStyle = "#000000";
      ctx.beginPath(); ctx.arc(x, y, sh - 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = a;
      const lip = Math.floor(time * 12) % 2 ? "#fff3c4" : "#ffb347";
      if (FINE > 1) { ctx.strokeStyle = lip; ctx.lineWidth = 2 / FINE; ctx.beginPath(); ctx.arc(x, y, sh + 0.5, 0, Math.PI * 2); ctx.stroke(); }
      else pixRing(v.x, v.y, sh + 0.5, lip, Math.round(sh * 7), 1, time * 2);
      ctx.globalAlpha = 1;
      this.disk(v, true, gl);
      if (v.gulp > 0) { ctx.globalAlpha = v.fade * Math.max(0.5, gl) * v.gulp / 0.35; pixRing(v.x, v.y, sh + 12 * v.gulp / 0.35, "#ffffff", 30); ctx.globalAlpha = 1; }
    },
  },

  // ------------------------------------------------------------------
  // PULSAR: the neutron star of act II, by stage (CFG.pulsar.stages): it pulls and swirls, or it drifts across
  // with its two beams as one twisting wall (meteors block them; raiders caught burn), or it throws out magnetic bursts
  // ------------------------------------------------------------------
  pulsar: {
    start(v, E) {
      const st = v.stage = starStage("pulsar", PULSAR), dir = Math.random() < 0.5 ? -1 : 1;
      v.at = null; v.coreR = st.body || E.coreR; this.place(v);
      if (st.drift) {                                // it starts on the side your ship isn't on, and heads for the middle
        const s = ship && ship.x > FW / 2 ? 0 : 1;
        v.at = st.drift.span[s]; v.vx = s ? -st.drift.speed : st.drift.speed; this.place(v);
      }
      const G = st.pull ? st.pull.reach : st.dust; v.reach = G ? clamp(evShort() * G[0], G[1], G[2]) : 0;
      // roll: the star's own turn. a, w: where its beams point and how fast they sweep (lean: the same without the sway). dir: which way it all turns
      v.dir = v.face = dir; v.roll = rnd(0, Math.PI * 2); v.lean = v.a = st.drift ? Math.PI / 2 + st.tilt * dir : v.roll; v.w = (st.sweep || 0) * dir; v.gap = Math.PI * 2 / Math.max(1, st.beams);   // gap: between two beams
      v.grow = 0;                                    // grow: how far out the light has run since it fired
      v.ph = "off"; v.pt = PULSAR.first; v.len = []; v.end = [];
      v.beats = 0; v.flare = 0; v.surge = 0; v.graze = 0; v.grazing = 0;
      if (st.attack) CORNER.start(v, st.colors);
      v.ring = 0;                                    // the magnetic burst's radius (0 = none)
      for (let k = 0; k < st.beams; k++) this.trace(v, k);
    },
    place(v) { if (v.stage.corner) { Object.assign(v, cornerSpot(v.stage.corner, PULSAR.inset)); return; } v.x = FW * (v.at == null ? PULSAR.spot[0] : v.at); const b = v.stage && v.stage.drift && v.stage.drift.bob; v.y = PH * PULSAR.spot[1] + (b ? b[0] * Math.sin(v.t / b[1] * Math.PI * 2) : 0); },   // every frame: the field can change size
    // stage.drift: it crosses the field and turns back short of the edges, so its wall never closes a side off
    drift(v, D, dt) {
      const to = v.at < D.span[0] ? 1 : v.at > D.span[1] ? -1 : Math.sign(v.to || v.vx);
      v.to = to; v.vx = clamp(v.vx + to * D.turn * dt, -D.speed, D.speed); v.at += v.vx * dt / FW;
    },
    // ---- the shape of a beam: stage.wave runs out along it like a whip ----
    half(v) { return (v.stage.beamW || v.E.beamW) / 2; },
    angle(v, k, r) {
      const w = v.stage.wave;
      return v.a + v.dir * (k * v.gap + (w ? w.amp * Math.sin((r / w.len - v.t * w.rate + k * 0.3) * Math.PI * 2) : 0));
    },
    // how fast that angle falls behind r px out (radians per px)
    bend(v, k, r) { const w = v.stage.wave; return w ? -w.amp * Math.PI * 2 / w.len * Math.cos((r / w.len - v.t * w.rate + k * 0.3) * Math.PI * 2) : 0; },
    point(v, k, r) { const an = this.angle(v, k, r); return { x: v.x + Math.cos(an) * r, y: v.y + Math.sin(an) * r }; },
    // where (x, y) is beside beam k: r px from the star, d px off the beam (> 0: ahead of its turn), ahead: the same as an
    // angle, slope: radians per px across the beam, (nx, ny): straight off the beam, the way it turns
    near(v, k, x, y) {
      const dx = x - v.x, dy = y - v.y, r = Math.hypot(dx, dy) || 0.01, c = this.bend(v, k, r);
      const ahead = angTo(this.angle(v, k, r), Math.atan2(dy, dx)) * v.dir, slope = Math.hypot(c, 1 / r);
      const ux = dx / r, uy = dy / r, out = c / slope, along = v.dir / r / slope;
      return { r, ahead, slope, d: ahead / slope, nx: ux * out - uy * along, ny: uy * out + ux * along };
    },
    // the beam (x, y) is closest to
    nearest(v, x, y) {
      let best = null;
      for (let k = 0; k < v.stage.beams; k++) { const q = this.near(v, k, x, y); q.k = k; if (!best || Math.abs(q.d) < Math.abs(best.d)) best = q; }
      return best;
    },
    // the beams keep the hive's heartbeat: once the rest is over it spins up on the next beat and fires on the
    // warnBeats-th beat after that (never sooner than warn s). While they burn, every beat makes them surge.
    beat(v) {
      MAGNETAR.beat(v);
      if (v.stage.burst && v.pt <= 0) this.burst(v);
      if (!v.stage.beams) return;
      if (v.ph === "off" && v.pt <= 0) this.spinUp(v);
      else if (v.ph === "warn") { v.flare = 1; v.beats--; if (v.beats <= 0 && v.pt <= 0) this.fire(v); }
      else if (v.ph === "on") v.surge = 1;
    },
    // from a corner every burn takes a new line: one beam where your ship is, the other(s) beside it, over the wider part of the field
    take(v) {
      const st = v.stage, lo = v.x < FW / 2 ? 0 : Math.PI / 2;
      if (ship && ship.alive) { const a = Math.atan2(ship.y - v.y, ship.x - v.x); v.dir = a < lo + Math.PI / 4 ? 1 : -1; v.lean = a; v.a = a; }
      v.w = st.sweep * v.dir; v.gap = st.spread; v.t0 = v.t;
    },
    spinUp(v) { if (v.stage.spread) this.take(v); v.ph = "warn"; v.pt = PULSAR.warn; v.beats = PULSAR.warnBeats; v.flare = 1; sfx.pulsarWarn(); },
    fire(v) { v.ph = "on"; v.pt = v.stage.on; v.surge = 1; v.grow = 0; v.grazes = 0; sfx.pulsarBeam(); },
    trace(v, k) {                                    // beam k: how far out it runs, to its length or past the corners, or to the first big meteor (or larger)
      let L = Math.hypot(FW, PH), hit = null;
      if (v.ph === "on") L = Math.min(L, v.grow);
      if (!v.stage.wave) { const an = this.angle(v, k, 0); L = Math.min(L, rayEdge(v.x, v.y, Math.cos(an), Math.sin(an))); }
      for (const o of rocks) {
        if (!isBigRock(o.size)) continue;
        const rad = ROCK_SIZES[o.size] / 2 - 1, q = this.near(v, k, o.x, o.y);
        if (q.r - rad >= L || q.r > rad * 2 && Math.abs(q.d) > rad * 1.6) continue;
        for (let r = Math.max(0, q.r - rad); r < Math.min(L, q.r + rad); r += 2) {
          const p = this.point(v, k, r);
          if ((p.x - o.x) ** 2 + (p.y - o.y) ** 2 < rad * rad) { L = r; hit = o; break; }
        }
      }
      v.len[k] = L; v.end[k] = hit;
      return { L, hit };
    },
    warp(v) { EV_TYPES.blackhole.warp(v); },       // stage.lens: it bends the sky round it, like the black hole
    // GRAVITY (stage.pull): your ship, meteors and iridium fall toward it, and its spin drags them round with it (pull.swirl);
    // shots keep their speed and bend round it (pull.turn: on the same curve however fast they are)
    gravity(v, E, P, dt) {
      const at = (x, y) => { const dx = v.x - x, dy = v.y - y, d = Math.hypot(dx, dy) || 0.01; return { ux: dx / d, uy: dy / d, d, f: d < v.reach ? 1 - d / v.reach : 0 }; };
      const sw = (P.swirl || 0) * v.dir;             // sideways, the way it turns
      if (shipFree()) { const g = at(ship.x, ship.y); if (g.f) tugShip((g.ux + g.uy * sw) * P.ship * g.f * dt, (g.uy - g.ux * sw) * P.ship * g.f * dt); }
      for (const [list, k] of [[rocks, P.rock], [gems, P.gem]]) if (k) for (const o of list) {
        const g = at(o.x, o.y);
        if (!g.f || o.crate) continue;
        const out = g.d < v.coreR + 21 ? -2 : 1;               // nothing piles up on the star: it swings on past
        o.vx += (g.ux * out + g.uy * sw) * k * g.f * dt; o.vy += (g.uy * out - g.ux * sw) * k * g.f * dt;
        const sp = Math.hypot(o.vx, o.vy); if (sp > 80) { o.vx *= 80 / sp; o.vy *= 80 / sp; }
      }
      for (const list of [shots, eshots]) for (const q of list) {
        const g = at(q.x, q.y);
        if (!g.f) continue;
        const s0 = Math.hypot(q.vx, q.vy) || 1;
        const k = (P.turn ? P.turn * s0 * s0 / 100 : P.shots) * g.f * shotPull(q) * dt;
        q.vx += g.ux * k; q.vy += g.uy * k;
        const s1 = Math.hypot(q.vx, q.vy) || 1; q.vx *= s0 / s1; q.vy *= s0 / s1;
        if (g.d < v.coreR) q.life = 0;
      }
    },
    // MAGNETIC BURSTS (stage.burst): every so often, on a heartbeat, a ring runs out that shoves meteors and your ship outward
    burst(v) { v.ring = 1; v.pt = rnd(v.stage.burst.every[0], v.stage.burst.every[1]); v.flare = 1; sfx.pulsarWarn(); sfx.cometBlast(); addShake(1.5); },
    bursts(v, B, dt) {
      if (!(v.ring > 0)) return;
      const r0 = v.ring, far = Math.hypot(FW, PH) / 2;
      v.ring += B.speed * dt;
      const pass = o => { const d = Math.hypot(o.x - v.x, o.y - v.y); return d > r0 && d <= v.ring ? 1 - (1 - B.far) * Math.min(1, d / far) : 0; };
      const k = shipFree() && !novaShield() && pass(ship);
      if (k) {
        const dx = ship.x - v.x, dy = ship.y - v.y, d = Math.hypot(dx, dy) || 0.01;
        tugShip(dx / d * B.ship * k, dy / d * B.ship * k); addShake(1); spark(ship.x, ship.y, v.stage.colors[1], 14, 70);
      }
      for (const r of rocks) { const p = pass(r), d = p && Math.hypot(r.x - v.x, r.y - v.y); if (p) { r.vx += (r.x - v.x) / d * B.rock * p; r.vy += (r.y - v.y) / d * B.rock * p; } }
      if (v.ring > far * 1.05) v.ring = 0;
    },
    update(v, E, dt, live) {
      if (v.stage.drift && live) this.drift(v, v.stage.drift, dt);
      this.place(v);
      if (live && v.stage.pull) this.gravity(v, E, v.stage.pull, dt);
      MAGNETAR.update(v, dt, live);
      if (v.stage.attack) CORNER.update(v, dt, live);
      if (v.stage.burst) this.bursts(v, v.stage.burst, dt);
      const kick = v.ph === "warn" ? 1 + 0.6 * v.flare : 1;   // a kick of spin on every beat of the spin-up
      v.roll += v.stage.spin * v.face * dt * kick; v.lean += v.w * dt * kick; const S = v.stage.sway; v.a = v.lean + (S ? S[0] * Math.sin((v.t - (v.t0 || 0)) / S[1] * Math.PI * 2) : 0);
      if (v.ph === "on") v.grow += PULSAR.light * dt;
      v.pt -= dt;
      v.flare = Math.max(0, v.flare - dt * 2.5); v.surge = Math.max(0, v.surge - dt * 3);
      const late = -PULSAR.waitMax;                  // no heartbeat came (the last alien is down): go on the clock
      if (v.stage.burst) { if (v.pt <= late) this.burst(v); }
      else if (!v.stage.beams) v.pt = 1;             // no beams, no bursts: it only turns
      else if (v.ph === "off" && v.pt <= late) this.spinUp(v);
      else if (v.ph === "warn" && v.pt <= late - PULSAR.warn * 2) this.fire(v);
      else if (v.ph === "on" && v.pt <= 0) { v.ph = "off"; v.pt = rnd(v.stage.off[0], v.stage.off[1]); }
      if (!live) { v.ph = "off"; v.pt = 99; }
      const pay = live && E.payKills;                // b64: the beams' kills are yours
      let grazed = false;
      for (let k = 0; k < v.stage.beams; k++) {
        const { L, hit } = this.trace(v, k);
        if (v.ph !== "on") continue;
        const W = this.half(v, k), on = (x, y, rad) => { const q = this.near(v, k, x, y); return q.r > 1 && q.r < L && Math.abs(q.d) < W + rad ? q : null; };
        // medium meteors in the light burn up; the one blocking it burns down a size after a while
        const burn = (i, q, push) => { const into = burnInto(rocks[i].size); if (pay) scoreBreak(i, q.nx * push, q.ny * push, into); else breakRock(i, q.nx * push, q.ny * push, into); };
        for (let i = rocks.length - 1; i >= 0; i--) {
          const r = rocks[i], q = !isBigRock(r.size) && on(r.x, r.y, ROCK_SIZES[r.size] / 2 - 1);
          if (q) { spark(r.x, r.y, "#bff4ff", 5, 40); burn(i, q, 30); }
        }
        if (hit) {
          const p = this.point(v, k, L);
          hit.beamT = (hit.beamT || 0) + dt; hit.flash = 0.05;
          if (Math.random() < dt * 30) spark(p.x, p.y, Math.random() < 0.5 ? "#ffffff" : "#7fe8ff", 2, 50, 0.35);
          if (hit.beamT >= E.crackSecs) { const i = rocks.indexOf(hit); if (i >= 0) { spark(hit.x, hit.y, "#bff4ff", 14, 60); burn(i, this.near(v, k, hit.x, hit.y), 40); } }
        }
        if (L > 8 && Math.random() < dt * 25) { const r = rnd(8, L), p = this.point(v, k, r), ux = (p.x - v.x) / r, uy = (p.y - v.y) / r; particles.push({ x: p.x, y: p.y, vx: ux * 90 + rnd(-10, 10), vy: uy * 90 + rnd(-10, 10), life: 0.3, color: v.stage.colors[2], tw: rnd(0, 9) }); }
        for (const e of raiders.slice()) if (raiderSafe(e) && !e.boss && on(e.x, wrapY(e.y), enemyRadius(e))) { spark(e.x, wrapY(e.y), "#bff4ff", 10, 50); killEnemy(e, !!pay); }
        for (const f of flitters) if (on(f.x, f.y, 2)) killFlitter(f, !!pay);
        for (const s of eshots) if (on(s.x, s.y, 1)) s.life = 0;
        if (shipFree()) {
          const edge = shipR() - 1;
          if (on(ship.x, ship.y, edge)) evHurt("pulsar beam");
          else if (live && E.graze) { const q = on(ship.x, ship.y, edge + E.graze.w); if (q && q.r > v.coreR + 4) grazed = true; }   // b64 GRAZE: close, not touching
        }
      }
      // b64 GRAZE: riding the edge of a live beam refills your tank
      if (grazed && E.graze && v.grazes < E.graze.most) {
        const G = E.graze;
        v.graze += dt; v.grazing = 0.15;
        if (Math.random() < dt * 40) particles.push({ x: ship.x + rnd(-3, 3), y: ship.y + rnd(-3, 3), vx: rnd(-20, 20), vy: rnd(-20, 20), life: 0.25, color: Math.random() < 0.5 ? "#ffffff" : "#7fe8ff" });
        while (v.graze >= G.every) { v.graze -= G.every; v.grazes++; grazeFuel(G.fuel); }
        if (!v.grazed) { v.grazed = true; popup(ship.x, ship.y - 10, "REFUELING"); }
      } else v.grazing = Math.max(0, v.grazing - dt);
      if (live && v.t > PULSAR.first && shipFree() && (v.stage.corner ? Math.hypot(ship.x - v.x, ship.y - v.y) : wdist(ship.x, ship.y, v.x, v.y)) < v.coreR + shipR()) {
        evHurt("pulsar");
        if (ship.alive) {                            // it throws you clear, so its pull can't hold you on it
          const a = Math.atan2(ship.y - v.y, ship.x - v.x), d = v.coreR + shipR() + 2;
          ship.x = v.x + Math.cos(a) * d; ship.y = v.y + Math.sin(a) * d; ship.vx = Math.cos(a) * PULSAR.fling; ship.vy = Math.sin(a) * PULSAR.fling;
        }
      }
    },
    // the outline of beam k from r0 to r1 px out, turned by da radians
    trail(v, k, r0, r1, da, first) {
      const step = v.stage.wave ? Math.max(6, Math.abs(r1 - r0) / 50) : Math.abs(r1 - r0) || 1, n = Math.max(1, Math.ceil(Math.abs(r1 - r0) / step));
      for (let i = 0; i <= n; i++) {
        const r = r0 + (r1 - r0) * i / n, an = this.angle(v, k, r) + da, x = v.x + Math.cos(an) * r, y = v.y + Math.sin(an) * r + TOP;
        if (first && !i) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
    },
    // the pull: a haze over its reach. The beams' light on the dust
    sky(v) {
      ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = v.stage.colors[0];
      const lit = v.ph === "on" ? 0.09 : v.ph === "warn" ? 0.05 : 0.025;
      for (let k = 0; k < v.stage.beams; k++) for (const s of [0.02, 0.035]) {
        ctx.globalAlpha = v.fade * lit;
        ctx.beginPath(); this.trail(v, k, 0, v.len[k], s, true); this.trail(v, k, v.len[k], 0, -s, false); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (v.stage.corner) evGlow(v.x, v.y + TOP, Math.max(FW, PH) * 0.75, [[0, rgba(v.stage.colors[1], 0.24)], [0.5, rgba(v.stage.colors[0], 0.08)], [1, rgba(v.stage.colors[0], 0)]], v.fade);   // its light across the field, like the suns'
      if (v.reach) evGlow(v.x, v.y + TOP, v.reach * 0.75, [[0, rgba(v.stage.colors[1], 0.26)], [0.4, rgba(v.stage.colors[0], 0.12)], [1, rgba(v.stage.colors[0], 0)]], v.fade);
    },
    // the round, whirling neutron star; its crust cracks before it fires
    ball(v, a, heat) {
      STARFX.neutron(v.x, v.y, a, v.stage.body, { roll: v.roll, dir: v.face, heat, hue: STARFX.HUES[v.stage.hue] });
      const k = v.stage.attack ? CORNER.warning(v) : 0;
      if (k) MAGNETAR.drawCrust(v, k, v.stage.body);
    },
    // stage.lens: fine dust that hangs still in the field shows the bend as the star drifts past it, and the light from straight
    // behind the star piles up in a shimmering ring. (Classic art bends the dust's pixels with the sky: warp)
    drawLens(v, a) {
      const { R } = lensOf(v), [, main, pale] = v.stage.colors, C = 10, H = STARFX.hash;
      STARFX.add();
      for (let i = Math.floor((v.x - R) / C); i <= (v.x + R) / C; i++) for (let j = Math.floor((v.y - R) / C); j <= (v.y + R) / C; j++) {
        const n = (i + 50) * 131 + (j + 50) * 17, x = (i + H(n)) * C, y = (j + H(n + 7)) * C, d = Math.hypot(x - v.x, y - v.y) / R;
        if (d >= 1) continue;
        ctx.globalAlpha = a * Math.min(1, (1 - d) * 1.6) * (0.35 + 0.65 * H(n + 3)); ctx.fillStyle = H(n + 5) < 0.25 ? "#ffffff" : d < 0.45 ? pale : main;
        if (!bend || !bendDot(x, y, 1)) pip(x, y + TOP, 1);
      }
      STARFX.done();
      if (bend) this.drawRing(v, a, bend.out[1]);
    },
    drawRing(v, a, r) {
      const [deep, main, pale] = v.stage.colors, H = STARFX.hash, y0 = v.y + TOP;
      STARFX.add();
      const lit = an => 0.5 + 0.5 * Math.cos(2 * an - time * 0.35 * v.face), N = 40;       // two bright crescents that wander round it
      for (let i = 0; i < N; i++) {
        const an = i / N * Math.PI * 2, k = lit(an + Math.PI / N);
        ctx.globalAlpha = a * (0.06 + 0.5 * k * k * k); STARFX.soft(v.x, y0, r - 9, r + 7, [[0, rgba(deep, 0)], [0.4, rgba(deep, 0.22)], [0.6, rgba(main, 0.42)], [0.72, rgba(deep, 0.18)], [1, rgba(deep, 0)]], an, an + Math.PI * 2 / N);
      }
      for (let i = 0; i < 170; i++) {
        const an = H(i + 20) * 6.283 + time * (0.05 + 0.12 * H(i + 220)) * v.face, k = lit(an), o = H(i + 420) - 0.5, q = r + o * (3 + 7 * k);
        ctx.globalAlpha = a * (0.1 + 0.9 * k * k) * (1 - Math.abs(o)); ctx.fillStyle = Math.abs(o) < 0.12 ? "#ffffff" : i % 3 ? pale : main; pip(v.x + Math.cos(an) * q, y0 + Math.sin(an) * q, k > 0.6 ? 1 : 0.67);
      }
      STARFX.done();
    },
    back(v, E) {
      const a = v.fade, main = v.stage.colors[1];
      if (v.stage.field) MAGNETAR.drawField(v);
      if (v.stage.attack) CORNER.back(v);
      if (v.stage.lens) this.drawLens(v, a);
      else if (v.reach) STARFX.inflow(v.x, v.y, a, STARFX.HUES[v.stage.hue || "neutron"], v.coreR + 2, v.reach * 0.72, v.roll * 0.3, v.face);
      if (v.stage.corner) this.ball(v, a, Math.max(hivePulse * (v.ph === "warn" ? 1 : 0.6), v.flare));   // under the meteors and the HUD, like the dying suns
      if (v.stage.body) return;                      // the round neutron star: front() draws the rest
      ctx.globalAlpha = 1;
      // its magnetic field: two loops pulsing out of the star
      const pulse = (time * 1.6) % 1;
      ctx.globalAlpha = a * 0.35 * (1 - pulse);
      ctx.strokeStyle = main; ctx.lineWidth = 1;
      for (const sgn of [1, -1]) {
        ctx.beginPath();
        ctx.ellipse(v.x + Math.cos(v.roll + Math.PI / 2) * 9 * sgn * (0.6 + pulse), v.y + Math.sin(v.roll + Math.PI / 2) * 9 * sgn * (0.6 + pulse) + TOP,
          10 * (0.6 + pulse), 5 * (0.6 + pulse), v.roll, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    // a beam of the drifting wall: two strands of light wound round a hot core, turning with the star (twist: { len: px a
    // turn, rate: turns a second }). The half of each turn behind the core is drawn first, and dimmer
    drawTwist(v, T, k, L, a) {
      const [deep, main, pale] = v.stage.colors, y0 = v.y + TOP, hot = v.surge, W = this.half(v, k), A = W - 0.5, turn = Math.PI * 2, P = [];
      for (let r = 2; r <= L; r += 3) { const an = this.angle(v, k, r); P.push([r, Math.cos(an), Math.sin(an)]); }
      const core = (w, col, al) => { ctx.beginPath(); this.trail(v, k, 0, L, 0, true); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.globalAlpha = a * al; ctx.stroke(); };
      ctx.globalCompositeOperation = "lighter"; ctx.lineCap = ctx.lineJoin = "round";
      core(W * 2 + 4 + 3 * hot, deep, 0.22 + 0.14 * hot);
      const strands = (front, w, col, al) => {
        ctx.beginPath();
        for (const s of [0, Math.PI]) {
          let pen = false;
          for (const [r, dx, dy] of P) {
            const q = (r / T.len - time * T.rate) * turn + s;
            if (Math.cos(q) * v.dir >= 0 !== front) { pen = false; continue; }
            const o = Math.sin(q) * Math.min(A, r * 0.4), x = v.x + dx * r - dy * o, y = y0 + dy * r + dx * o;
            if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y);
            pen = true;
          }
        }
        ctx.lineWidth = w; ctx.strokeStyle = col; ctx.globalAlpha = a * al; ctx.stroke();
      };
      strands(false, 1.6, main, 0.45);
      core(2.4 + 2 * hot, main, 0.55); core(1.2, "#ffffff", 0.9);
      strands(true, 3.4, main, 0.5); strands(true, 1.4, pale, 1);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    },
    front(v, E) {
      const [deep, main, pale] = v.stage.colors, B = v.stage.burst;
      if (v.stage.tether) MAGNETAR.drawTethers(v);
      if (v.stage.lens && !bend) this.drawRing(v, v.fade, lensOf(v).Ein * 0.95);      // classic art: after the warp, or it would bend too
      let crust = 0;                                 // how far its crust has cracked, 0..1
      if (B) {
        if (!v.ring && v.ph === "off" && v.pt < B.warn && !v.won) {     // the warning: rings close in on the star
          const k = crust = clamp(1 - v.pt / B.warn, 0.02, 1);
          for (const off of [0, 0.25]) { ctx.globalAlpha = v.fade * (0.35 + 0.6 * k); pixRing(v.x, v.y, 7 + 60 * Math.max(0, 1 - k - off * (1 - k)), Math.floor(time * 16) % 2 ? "#ffffff" : main, 48, 1, -time * 4); }
          ctx.globalAlpha = 1;
        } else if (v.ring > 0) {
          const k = v.ring / (Math.hypot(FW, PH) / 2);
          ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = deep;
          for (const [d, w, al] of [[5, 10, 0.3], [1, 3, 0.7]]) { ctx.globalAlpha = v.fade * al * (1 - 0.5 * k); ctx.lineWidth = w; ctx.beginPath(); ctx.arc(v.x, v.y + TOP, Math.max(1, v.ring - d), 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = pale; }
          ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
        }
      }
      // b64: the halo throbs on the hive's heartbeat (hivePulse), harder while it spins up
      const x = v.x, y = v.y + TOP, a = v.fade, beat = Math.max(hivePulse * (v.ph === "warn" ? 1 : 0.6), v.flare);
      for (let k = 0; k < v.stage.beams; k++) {
        const L = v.len[k], T = v.stage.twist, W = this.half(v, k);
        if (v.ph === "warn" && Math.floor(time * 20) % 2) {   // the warning: thin dashed lines that flicker brighter, as wide as the beam will be
          const kk = clamp(1 - v.pt / PULSAR.warn, 0, 1);
          for (let r = 6; r < L; r += 4) {
            const an = this.angle(v, k, r), px = x + Math.cos(an) * r, py = y + Math.sin(an) * r;
            ctx.globalAlpha = a * (0.25 + kk * 0.6); ctx.fillStyle = r % 8 < 4 ? "#ffffff" : main;
            const o = Math.min(W, r * 0.4) * (r % 8 < 4 ? 1 : -1); pip(px - Math.sin(an) * o, py + Math.cos(an) * o, 1);
          }
          ctx.globalAlpha = 1;
        } else if (v.ph === "on" && L > 4) {
          this.drawTwist(v, T, k, L, a);
          const p = this.point(v, k, L);
          if (v.end[k]) evGlow(p.x, p.y + TOP, 9, [[0, "rgba(255,255,255,0.9)"], [0.3, rgba(main, 0.5)], [1, rgba(deep, 0)]], a, true);
        }
      }
      // the spin-up: a ring that closes in on the star with every beat, and a dot for each beat still to come
      if (v.ph === "warn") {
        ctx.globalAlpha = a * (0.4 + 0.6 * v.flare);
        pixRing(v.x, v.y, v.coreR + 2 + v.flare * 16, v.beats <= 1 ? "#ffffff" : main, 24, 1, time * 6);
        for (let i = 0; i < Math.max(0, v.beats); i++) { ctx.fillStyle = pale; ctx.fillRect(snap(x) - (v.beats - 1) * 2 + i * 4, snap(y) - v.coreR - 6, 2, 2); }
        ctx.globalAlpha = 1;
      }
      // grazing: a thin bright ring round your ship while the beam charges you
      if (v.grazing > 0 && ship && ship.alive) { ctx.globalAlpha = Math.min(1, v.grazing / 0.15); pixRing(ship.x, ship.y, 8, Math.floor(time * 20) % 2 ? "#ffffff" : "#7fe8ff", 12, 1, -time * 8); ctx.globalAlpha = 1; }
      if (v.stage.body) {
        if (!v.stage.corner) this.ball(v, a, beat);
        if (v.stage.attack) CORNER.front(v);
        return;
      }
      // the star: a hot white core in a halo that beats like a heart
      evGlow(x, y, 18 + beat * 6, [[0, rgba(pale, 0.85)], [0.25, rgba(main, 0.45)], [1, rgba(deep, 0)]], a, true);
      ctx.globalAlpha = a;
      for (let i = 0; i < 4; i++) {                  // its spikes, one pair longer, so its turn can be seen
        const an = v.roll + i * Math.PI / 2, L = (i % 2 ? 5 : 10) + beat * 4;
        for (let t = 2; t < L; t++) { ctx.fillStyle = t < 4 ? "#ffffff" : main; pip(x + Math.cos(an) * t, y + Math.sin(an) * t, 1); }
      }
      if (crust) { MAGNETAR.drawCrust(v, crust); return; }
      if (FINE > 1) { fineDisc(v.x, v.y, 2.6, "#dffaff"); ctx.globalAlpha = a; fineDisc(v.x, v.y, 1.9, "#ffffff"); ctx.globalAlpha = 1; return; }
      ctx.fillStyle = "#ffffff"; ctx.fillRect(snap(x) - 1, snap(y) - 1, 3, 3);
      ctx.fillStyle = "#dffaff"; ctx.fillRect(snap(x) - 2, snap(y), 5, 1); ctx.fillRect(snap(x), snap(y) - 2, 1, 5);
      ctx.globalAlpha = 1;
    },
    clear() { if (!waveLost) medal("beamdancer"); },
  },

  // ------------------------------------------------------------------
  // WORMHOLES: two linked mouths; whatever flies into one leaves by the other
  // ------------------------------------------------------------------
  wormholes: {
    start(v, E) {
      const mk = col => ({ x: 0, y: 0, vx: 0, vy: 0, col, flash: 0, spin: Math.random() < 0.5 ? 1 : -1 });
      v.P = [mk(STARFX.HUES.blue), mk(STARFX.HUES.rose)];
      this.place(v, E);
    },
    // b55 (Connor: no camping one mouth): the pair opens somewhere new, on opposite sides, away from the ship
    place(v, E) {
      const left = Math.random() < 0.5;
      const A = evSpot(100, [], left ? [0.1, 0.4] : [0.6, 0.9], [0.28, 0.7]);
      const B = evSpot(100, [A], left ? [0.6, 0.9] : [0.1, 0.4], [0.28, 0.7]);
      for (const [P, p] of [[v.P[0], A], [v.P[1], B]]) { const a = rnd(0, Math.PI * 2); P.x = p.x; P.y = p.y; P.vx = Math.cos(a) * E.drift; P.vy = Math.sin(a) * E.drift; }
      v.grow = 0; v.ph = "open"; v.pt = rnd(E.open[0], E.open[1]);
    },
    // open (pt s left) -> shut (shrinks away) -> gone (pt s) -> place() somewhere else
    cycle(v, E, dt) {
      if (v.ph === "open") {
        v.grow = Math.min(1, v.grow + dt / E.shut);
        if ((v.pt -= dt) <= 0) v.ph = "shut";
      } else if (v.ph === "shut") {
        v.grow -= dt / E.shut;
        if (v.grow <= 0) { v.grow = 0; v.ph = "gone"; v.pt = rnd(E.gone[0], E.gone[1]); for (const P of v.P) spark(P.x, P.y, P.col[1], 10, 50, 0.4, true); }
      } else if ((v.pt -= dt) <= 0) { this.place(v, E); sfx.portal(); }
    },
    isOpen: v => v.ph === "open" && v.grow > 0.6,
    // o flew into a mouth: out of the other one on the same heading. Returns true if it went through.
    through(v, E, o, catchK = 0.7) {
      if (o.whT > time || !this.isOpen(v)) return false;
      for (let i = 0; i < 2; i++) {
        const P = v.P[i], Q = v.P[1 - i];
        if (wdist(o.x, o.y, P.x, P.y) >= E.r * catchK) continue;
        let ux = o.vx || 0, uy = o.vy || 0, sp = Math.hypot(ux, uy);
        if (sp < 1) { ux = wdx(o.x - P.x) || 1; uy = wdy(o.y - P.y); sp = Math.hypot(ux, uy) || 1; }
        ux /= sp; uy /= sp;
        o.x = wrapX(Q.x + ux * (E.r + 2)); o.y = wrapY(Q.y + uy * (E.r + 2)); o.whT = time + E.cool;
        P.flash = Q.flash = 0.35;
        return true;
      }
      return false;
    },
    charge(s, E) {
      s.thru = 1; s.home = 1; s.dmg = (s.dmg || 1) + E.boltDmg; s.pr = Math.max(s.pr | 0, E.boltPierce); s.pad = Math.max(s.pad || 0, 1.5);
      s.look = "novaBolt"; s.burst = "#d58cff"; s.fx = null; s.life = Math.max(s.life, E.boltLife); s.l0 = 0;
      const sp = Math.hypot(s.vx, s.vy) || 1; s.vx *= E.boltSpeed / sp; s.vy *= E.boltSpeed / sp;
      sfx.portal();
    },
    // a portal bolt turns toward the nearest enemy but the boss (seekShot in game/combat.js)
    seek(s, E, dt) {
      if (Math.random() < dt * 40) particles.push({ x: s.x, y: s.y, vx: 0, vy: 0, life: 0.25, color: Math.random() < 0.5 ? "#d58cff" : "#ffffff" });
      seekShot(s, { range: E.seekRange, turn: E.seekTurn }, dt, false);
    },
    update(v, E, dt, live) {
      this.cycle(v, E, dt);
      for (const P of v.P) {
        P.x = wrapX(P.x + P.vx * dt); P.y = wrapY(P.y + P.vy * dt);
        if (P.y < PH * 0.2 && P.vy < 0 || P.y > PH * 0.78 && P.vy > 0) P.vy = -P.vy;   // keep clear of the HUD and the thumbs
        if (P.flash > 0) P.flash -= dt;
        if (v.ph !== "gone" && Math.random() < dt * 14 * v.grow) {   // motes drawn in from all round
          const a = rnd(0, Math.PI * 2), d = E.r * 2.4;
          particles.push({ x: P.x + Math.cos(a) * d, y: P.y + Math.sin(a) * d, vx: -Math.cos(a) * 26 - Math.sin(a) * 18 * P.spin, vy: -Math.sin(a) * 26 + Math.cos(a) * 18 * P.spin, life: 0.6, color: P.col[1] });
        }
      }
      if (!live) return;
      const go = o => this.through(v, E, o);
      if (shipFree() && go(ship)) {                 // b39: your ship comes out with a PORTAL BURST and a speed kick
        const sp = Math.hypot(ship.vx, ship.vy) || 1, top = S().topSpeed * E.boost;
        ship.vx = ship.vx / sp * top; ship.vy = ship.vy / sp * top;
        ship.inv = Math.max(ship.inv, E.burstInv); ship.whT = time + E.shipCool;
        if (time >= (v.burstAt || 0)) { startMiniNova(E.burst, ship.x, ship.y); v.burstAt = time + E.burstCool; }
        spark(ship.x, ship.y, "#ffffff", 14, 60); sfx.portal();
      }
      // b39 (Connor: trick shots were too hard): a shot that goes through comes out a PORTAL BOLT that
      // seeks the nearest enemy, hits harder and pierces; a kill by it still pays WORMHOLE SHOT
      for (const s of shots) if (this.through(v, E, s, E.shotCatch)) this.charge(s, E);
      for (const s of shots) if (s.home) this.seek(s, E, dt);
      for (const s of eshots) go(s);
      for (const r of rocks) if (go(r)) spark(r.x, r.y, pal().rockHi, 6, 40);
      for (const e of raiders) if (e.in && !e.escort && !e.boss && go(e)) e.y = wrapY(e.y);
      for (const f of flitters) go(f);
      for (const g of gems) go(g);
      for (const c of comets) if (c.warn <= 0 && go(c)) c.trail = [];
    },
    back(v, E) {
      if (v.ph === "gone") return;
      const warn = v.ph === "open" && v.pt < E.warn && Math.floor(time * 12) % 2;   // b55: flickers before it shuts
      const a = v.fade * v.grow * (warn ? 0.45 : 1), R = E.r * (0.4 + 0.6 * v.grow);
      // the thread between them: dots running from mouth to mouth
      const [A, B] = v.P, dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1;
      ctx.globalAlpha = a * 0.22;
      for (let t = (time * 24) % 7; t < L; t += 7) {
        ctx.fillStyle = t / L < 0.5 ? A.col[1] : B.col[1];
        pip(A.x + dx * t / L, A.y + dy * t / L + TOP, 1);
      }
      ctx.globalAlpha = 1;
      for (const P of v.P) {
        drawMouth(P.x, P.y, R, a, P.col, P.spin, ship);          // game/wormhole.js
        if (P.flash > 0) { ctx.globalAlpha = a * P.flash / 0.35; pixRing(P.x, P.y, R * (2.4 - P.flash * 3), "#ffffff", 36, 1); ctx.globalAlpha = 1; }
      }
    },
  },

  // ------------------------------------------------------------------
  // THE DYING STARS (id supernova): v is the first one, in its top corner. With stage.twin v.twin is a second star, and the two
  // circle the whole field, always on opposite sides of it (stage.orbit, spin()). Both throw flares. With stage.blast the first blows a
  // SUPERFLARE, with stage.pair the second one after it: hide in a big meteor's shadow, then get round it (stage.soft: a SHOCKWAVE, which
  // only costs a shield). The red giant (stage.giant) is alone and throws embers (stage.attack, game/corner.js). At the end the two collide in the
  // arrival scene (game/star.js) and are one star (stage.merged). Everything below but start, update, clear and the draw hooks works on one star at a time
  // ------------------------------------------------------------------
  supernova: {
    hues: {
      gold: { core: ["#ffe08a", "#ffb347", "#ff8a5a"], glow: "#ffb347", deep: "#ff5a2a", spot: "#ff9a4a", wedge: "#ff8a3a", edge: "#ffb347", fire: ["#a0206a", "#ff4a2a", "#ffb347"] },
      red: { core: ["#ff9a6a", "#ff7a4a", "#ff5a4a"], glow: "#ff6a3a", deep: "#d0203a", spot: "#d8304a", wedge: "#ff3a4a", edge: "#ff7a6a", fire: ["#7a1a7a", "#d0203a", "#ff6a4a"] },
      hot: { core: ["#fff0c0", "#ffe6a0", "#ffd890"], glow: "#ffc070", deep: "#ff5a4a", spot: "#ffb060", wedge: "#ff8a3a", edge: "#ffd890", fire: ["#a0206a", "#ff5a3a", "#ffd890"] },
      giant: { core: ["#ff8a5a", "#ff5a3a", "#e83a2a"], glow: "#ff4a2a", deep: "#a01020", spot: "#ff7a3a", wedge: "#ff3a2a", edge: "#ff8a5a", fire: ["#5a0a2a", "#d0201a", "#ff6a3a"] },
    },
    start(v, E) {
      v.stage = starStage("supernova", E);
      const F = E.fuse, m = v.stage.merged;
      v.side = star.side;                            // the first star's corner (game/star.js)
      const G = v.stage.giant;
      v.size = m ? E.merged.size : G ? E.giant.size : E.size; v.hue = m ? this.hues.hot : G ? this.hues.giant : this.hues.gold;
      v.soft = !!v.stage.soft; v.pair = !!v.stage.pair; v.crash = !!v.stage.crash;     // kept here: a spent star's stage is replaced
      v.rise = m && arrival ? E.merged.rise : 0;     // fresh from the collision: it climbs from there to its place
      this.setup(v, E, m ? FW / 2 : v.side === "left" ? -6 : FW + 6, m ? E.merged.y : -6, rnd(5, 8));
      if (v.stage.attack) CORNER.start(v, E.giant.colors);
      if (v.stage.blast) this.arm(v, v.stage.fuse || clamp(F[0] + F[1] * raidersLeft, F[2], F[3]));
      const k = v.stage.twin;
      if (!k) return;
      const w = v.twin = { side: v.side === "left" ? "right" : "left", t: 0, fade: 1, won: false, size: E.size.map(z => z * k), hue: this.hues.red, soft: v.soft };
      w.stage = { grow: v.stage.grow, flares: v.stage.flares };
      this.setup(w, E, FW - v.x, v.y, rnd(10, 13));
      // v.ang: how far round the orbit the first star is; 0 = out on its own side. v.top: 0 = round the field, 1 = up along the top.
      // In a countdown it sets off early enough to be exactly out on its side when the orbit stops for the superflares
      const O = E.orbit, run = v.stage.blast ? v.fuse - O.holdAt : 0;
      v.turn = 1; v.close = 0; v.top = 0; v.last = !!v.stage.blast;     // last: a sector with superflares
      v.ang = v.stage.blast ? -Math.PI * 2 / v.stage.orbit[1] * (run - O.ease / 2) : O.from;
      this.place(v, E);
    },
    // move the two round their orbit for dt s. For the superflares they rise to the top and stop there, one on each side (so the shadows
    // hold still), then they go round the field again. Once the sector before the collision is won they gather at the top to collide
    spin(v, E, dt, live) {
      const O = E.orbit, S2 = this.suns(v), up = S2.some(s => s.ph === "blast" || s === v.twin && s.stage.blast);
      if (live && up) v.turn = 0;
      else if (live && v.stage.blast) v.turn = clamp((v.left - O.holdAt) / O.ease, 0, 1);
      else v.turn = Math.min(1, v.turn + dt / O.ease);
      v.ang += Math.PI * 2 / v.stage.orbit[1] * v.turn * dt;
      if (live && up) v.top = 1;
      else if (live && v.stage.blast) v.top = clamp(1 - (v.left - O.holdAt) / O.rise, 0, 1);
      else if (!arrival) v.top = clamp(v.top + (v.won && v.crash ? 1 : -1) * dt / O.rise, 0, 1);
      this.place(v, E);
    },
    // round the field: an oval through the middle of each edge. Along the top: a flat, tilted orbit, where near = how much bigger the
    // star on the near side looks. v.close: 0 = on the orbit, 1 = met at the top (the collision scene)
    place(v, E) {
      const O = E.orbit, c = crashSpot(), q = v.close, a = FW / 2 * O.wide * (1 - q), dir = v.side === "left" ? -1 : 1;
      for (const [s, th] of [[v, v.ang], [v.twin, v.ang + Math.PI]]) {
        const cos = dir * Math.cos(th), sin = Math.sin(th), dep = sin * (1 - q), m = v.top * v.top * (3 - 2 * v.top), g = v.stage.orbit[0];
        const rx = FW / 2 * (1 + cos * g), ry = PH / 2 * (1 + sin * g);
        s.x = rx + (c.x + cos * a - rx) * m; s.y = ry + (O.y + (c.y - O.y) * q + dep * O.tilt - ry) * m; s.near = 1 + O.depth * dep * m;
      }
    },
    // how far a front from (x, y) runs before it has left the field
    farFrom: (x, y) => Math.hypot(Math.max(Math.abs(x), Math.abs(FW - x)), Math.max(Math.abs(y), Math.abs(PH - y))) + 40,
    // the running event's stars: one or two
    suns: v => v.twin ? [v, v.twin] : [v],
    // start a star's countdown
    arm(v, secs) { v.stage = { ...v.stage, blast: true }; v.fuse = v.left = secs; },
    setup(v, E, x, y, flT) {
      v.x = x; v.y = y; v.fl = null; v.flT = flT; v.fuse = 1; v.left = Infinity;
      v.ph = "fuse"; v.R = 0; v.flash = 0; v.outside = false;
      v.thump = 0; v.lastBeat = 0; v.locked = [];
      v.near = 1; v.far = this.farFrom(x, y);
    },
    // how swollen it is, 0..1: its stage's size, up to full while the countdown runs and back again as the superflare runs out
    grown(v) {
      if (v.ph === "blast") return v.stage.grow + (1 - v.stage.grow) * Math.max(0, 1 - v.R / v.far);
      return v.stage.blast ? v.stage.grow + (1 - v.stage.grow) * (1 - v.left / v.fuse) : v.stage.grow;
    },
    // FLARES (E.flare): a marked wedge, then a front of fire down it. It stays where it was marked (f.x, f.y) while its star moves on
    flares(v, E, dt, hold) {
      const F = E.flare, f = v.fl, live = ship && ship.alive;
      if (!f) {
        if (!hold && (v.flT -= dt) <= 0 && live) { v.fl = { x: v.x, y: v.y, far: this.farFrom(v.x, v.y), locked: [], th: Math.atan2(ship.y - v.y, ship.x - v.x), warn: F.warn, R: 0 }; v.thump = 1; sfx.novaTick(); }
        return;
      }
      if (f.warn > 0) { f.warn -= dt; if (f.warn <= 0) { f.R = this.starR(v, E); v.thump = 1; sfx.cometBlast(); codexSee("flare"); } return; }
      const R0 = f.R; f.R += F.speed * dt;
      const caught = (x, y, rad) => {
        const d = Math.hypot(x - f.x, y - f.y), a = Math.atan2(y - f.y, x - f.x) - f.th;
        return d > R0 && d <= f.R && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < F.arc / 2 && !this.shadowed(f, x, y, rad);
      };
      if (shipFree() && ship.inv <= 0 && !novaShield() && caught(ship.x, ship.y, shipR())) {
        this.singe(f.th, "star flare", F);
      }
      for (const s of eshots) if (caught(s.x, s.y, 0)) s.life = 0;
      for (const l of flitters.slice()) if (caught(l.x, l.y, 1)) killFlitter(l, true);
      if (f.R > f.far) { v.fl = null; v.flT = rnd(v.stage.flares[0], v.stage.flares[1]); }
    },
    // it takes your shield, or with none up shoves you along th and burns off fuel. Never a ship
    singe(th, cause, F) {
      if (guardUp) { hurt(cause); return; }
      ship.vx += Math.cos(th) * F.push; ship.vy += Math.sin(th) * F.push; ship.fuel = Math.max(0, ship.fuel - S().fuel * F.fuel);
      spark(ship.x, ship.y, "#ffb347", 14, 60); popup(ship.x, ship.y - 10, "FUEL LOST"); shipSfx("hit"); statPower(cause);
    },
    drawFlare(v, E, front) {
      const f = v.fl, F = E.flare;
      if (!f) return;
      const x = f.x, y = f.y + TOP, a = v.fade, h = F.arc / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(0, TOP, FW, PH); ctx.clip();
      if (!front) {
        const k = f.warn > 0 ? 1 - f.warn / F.warn : 1;
        ctx.globalAlpha = a * (f.warn > 0 ? 0.07 + 0.13 * k * (Math.floor(time * 10) % 2 ? 1 : 0.6) : 0.12); ctx.fillStyle = v.hue.wedge;
        const r0 = f.warn > 0 ? 0 : Math.max(0, f.R - 28);   // behind the front the wedge is spent
        ctx.beginPath(); ctx.arc(x, y, f.far, f.th - h, f.th + h); ctx.arc(x, y, r0, f.th + h, f.th - h, true); ctx.closePath(); ctx.fill();
        for (const s of [-h, h]) evLine(x + Math.cos(f.th + s) * r0, y + Math.sin(f.th + s) * r0, x + Math.cos(f.th + s) * f.far, y + Math.sin(f.th + s) * f.far, 1, v.hue.edge, a * (0.25 + 0.45 * k));
        this.shadows(f, a * 0.5 * k, null, f.th);
      } else if (f.warn <= 0) {
        ctx.globalCompositeOperation = "lighter";
        for (const [d, w, col, al] of [[18, 20, v.hue.fire[1], 0.35], [7, 10, v.hue.fire[2], 0.6], [1, 3, "#ffffff", 0.95]]) {
          if (f.R - d <= 0) continue;
          ctx.globalAlpha = a * al; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, f.R - d, f.th - h, f.th + h); ctx.stroke();
        }
      }
      ctx.restore();
    },
    // is (x, y) in the shadow of a big or XL meteor, seen from the star? b64: or in a shadow locked when it blew
    shadowed(v, x, y, rad) {
      const dx = x - v.x, dy = y - v.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      for (const r of rocks) {
        if (!isBigRock(r.size)) continue;
        const q = onRay(v.x, v.y, ux, uy, r.x, r.y);
        if (q.t > 0 && q.t < L && q.d < ROCK_SIZES[r.size] / 2 - rad * 0.5) return true;
      }
      const th = Math.atan2(dy, dx);
      for (const w of v.locked) {                    // the same test, against where each rock was at the blast
        let d = Math.abs(th - w.th); if (d > Math.PI) d = Math.PI * 2 - d;
        if (d < Math.PI / 2 && L * Math.cos(d) > w.D && w.D * Math.sin(d) < w.r - rad * 0.5) return true;
      }
      return false;
    },
    // b64: lock every big/XL meteor's shadow where it is now (angle from the star, distance, radius)
    lock(v) {
      v.locked = [];
      for (const r of rocks) if (isBigRock(r.size)) {
        const dx = r.x - v.x, dy = r.y - v.y;
        v.locked.push({ th: Math.atan2(dy, dx), D: Math.hypot(dx, dy), r: ROCK_SIZES[r.size] / 2, x: r.x, y: r.y });
      }
    },
    // b64: bigger (E.size), throbs on the heartbeat, and in its quiet last moment it shrinks
    starR(v, E) {
      if (v.force != null) return v.force;           // the collapse scene sets it (game/star.js)
      const k = this.grown(v), Z = v.size;
      let R = Z[0] + Z[1] * k + Math.sin(time * (2 + 12 * k)) * (1 + 3 * k) + v.thump * 6;
      if (v.ph === "fuse" && E.quiet && v.left < E.quiet) R *= 0.55 + 0.45 * Math.max(0, v.left / E.quiet);
      return R * v.near;
    },
    quiet: (v, E) => v.ph === "fuse" && !v.won && E.quiet > 0 && v.left <= E.quiet,
    hush(v, E) { return this.suns(v).some(w => this.quiet(w, E)); },
    // b64: in the last warn s every heartbeat makes it throb and tick
    beat(v, E) {
      for (const w of this.suns(v)) if (w.ph === "fuse" && w.left <= E.warn && !this.quiet(w, E)) { w.thump = 1; w.lastBeat = time; sfx.novaTick(); }
    },
    update(v, E, dt, live) {
      const w = v.twin, S2 = this.suns(v);
      if (w) { w.t = v.t; w.fade = v.fade; w.won = v.won; }
      if (v.rise) v.y = E.merged.y + v.rise * Math.pow(clamp(1 - v.t / E.merged.riseSecs, 0, 1), 2);
      if (w) this.spin(v, E, dt, live);
      const hold = S2.some(s => s.ph === "blast" || s.left <= E.warn) || !!w && !!w.stage.blast;   // no new flares round a superflare, or between the two
      for (const s of S2) this.step(s, E, dt, live, hold);
      if (v.pair && live && v.ph === "blast" && v.R > v.far) this.arm(w, E.twinFuse);   // the first front has left the field: the second star is next
      if (v.atk) {                                   // the giant's embers (game/corner.js)
        v.coreR = this.starR(v, E); CORNER.update(v, dt, live);
        if (v.shards.length && !v.seen) { v.seen = true; codexSee("ember"); }
      }
      if (live && v.last) this.cover(v, E, dt);
      if (w && v.last) {                             // a ship launched since the first star's countdown gets time to find cover (twinWait)
        if (!ship || !ship.alive) v.flown = 0; else if (v.flown != null) v.flown += dt;
        const wait = v.flown == null ? 0 : E.twinWait - v.flown;
        if (live && w.stage.blast && w.ph === "fuse" && w.left < wait) { w.left = wait; w.fuse = Math.max(w.fuse, wait); }
      }
      for (const s of S2) if (s.ph === "blast" && s.R > s.far) { s.ph = "fuse"; s.left = Infinity; s.stage = { grow: s.stage.grow, orbit: s.stage.orbit }; s.locked = []; }   // spent: it burns on, without flares
    },
    // LATE METEORS (E.cover): from the last seconds before the first superflare until the last one blows, big and XL meteors keep
    // drifting in from the top and bottom, headed for the middle of the field, so there is a shadow left to hide in
    cover(v, E, dt) {
      const C = E.cover, w = v.twin;
      const secs = v.ph === "blast" ? v.pair ? (v.far - v.R) / E.speed + E.twinFuse : 0 : v.stage.blast ? v.left : w.ph === "fuse" && w.stage.blast ? w.left : 0;   // s to the next superflare
      if (secs < C.stop || secs > C.from) return;
      v.coverT = (v.coverT || 0) - dt;
      if (v.coverT > 0 || bigsOnField() >= Math.round(rockTarget() * C.keep) || rocks.length >= rockTarget() * MET.maxPieces) return;
      v.coverT = C.every;
      const lane = MET.spawn.laneClear;
      let x, y, tries = 0;
      do { x = rnd(lane, FW - lane); y = Math.random() < 0.5 ? 0 : PH; }
      while (tries++ < 30 && (ship && wdist(x, y, ship.x, ship.y) < MET.shipClear + ROCK_SIZES[XL] / 2 || this.suns(v).some(s => Math.hypot(x - s.x, y - s.y) < this.starR(s, E) + ROCK_SIZES[XL] / 2)));
      const dx = FW * rnd(0.3, 0.7) - x, dy = PH * rnd(0.35, 0.6) - y, d = Math.hypot(dx, dy) || 1, sp = clamp(d / secs, C.speed[0], C.speed[1]);
      const r = makeRock(Math.random() < C.xl ? XL : 0, x, y);
      r.vx = dx / d * sp; r.vy = dy / d * sp; r.free = secs;                 // it has to be there in time
      rocks.push(r);
    },
    step(v, E, dt, live, hold) {
      if (v.ph === "fuse") {
        v.thump = Math.max(0, v.thump - dt * 3);
        if (!this.quiet(v, E) && Math.random() < dt * 20) {   // flares licking off its surface (none in its quiet last moment)
          const a = rnd(0, Math.PI * 2), R = this.starR(v, E);
          particles.push({ x: v.x + Math.cos(a) * R, y: v.y + Math.sin(a) * R, vx: Math.cos(a) * rnd(10, 30), vy: Math.sin(a) * rnd(10, 30), life: rnd(0.4, 0.9), color: pickN(v.hue.core) });
        }
        if (!live) { v.fl = null; return; }
        if (v.stage.flares) this.flares(v, E, dt, hold);
        if (!v.stage.blast) return;
        v.left -= dt;
        // the ticks ride the heartbeat (beat above); with no heartbeat for a second it ticks on the clock
        if (v.left <= E.warn && !this.quiet(v, E) && time - v.lastBeat > 1) { v.lastBeat = time; v.thump = 1; sfx.novaTick(); }
        if (v.left <= 0) {
          if (E.lockShadows) this.lock(v);
          v.ph = "blast"; v.flash = 0.7; v.R = 0; v.outside = true; v.far = this.farFrom(v.x, v.y); sfx.supernova(); statPower("supernova");
          spark(clamp(v.x, 0, FW), clamp(v.y, 0, PH), "#ffffff", 40, 160, 0.8);
        }
        return;
      }
      if (v.ph === "blast") {
        const R0 = v.R; v.R += E.speed * dt; if (v.flash > 0) v.flash -= dt;
        const crossing = (x, y) => { const d = Math.hypot(x - v.x, y - v.y); return d > R0 && d <= v.R; };
        for (let i = 0; i < 6; i++) {                // embers thrown off the front
          const a = rnd(0, Math.PI * 2), x = v.x + Math.cos(a) * v.R, y = v.y + Math.sin(a) * v.R;
          if (x > 0 && x < FW && y > 0 && y < PH) particles.push({ x, y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, life: rnd(0.3, 0.7), color: pickN(["#ffffff", "#ffe08a", "#ff8a3a", "#ff4a6a"]) });
        }
        if (live) {
          // the front reaches the ship, or the ship flies off an edge and comes out behind the front: it burns either way.
          // (A ship that is safe right now, warping or just launched, may end up behind it.)
          const was = v.outside;
          v.outside = !!ship && Math.hypot(ship.x - v.x, ship.y - v.y) > v.R;
          if (shipFree() && was && !v.outside) {
            if (this.shadowed(v, ship.x, ship.y, shipR())) { if (!v.soft) medal("eclipse", ship.x, ship.y - 8); }
            else if (v.soft) { if (ship.inv <= 0 && !novaShield()) this.singe(Math.atan2(ship.y - v.y, ship.x - v.x), "shockwave", E.flare); }
            else evKill("supernova");                // b39 (Connor): no shield or Last Light saves you from it
          }
          const pay = !!E.payKills;                  // b64: its kills are yours (points, charge)
          for (const e of raiders.slice()) if (raiderSafe(e) && !e.boss && crossing(e.x, wrapY(e.y)) && !this.shadowed(v, e.x, wrapY(e.y), 2)) { spark(e.x, wrapY(e.y), "#ffb347", 14, 60); killEnemy(e, pay); }
          for (const f of flitters) if (crossing(f.x, f.y) && !this.shadowed(v, f.x, f.y, 1)) killFlitter(f, pay);
          for (const s of eshots) if (crossing(s.x, s.y)) s.life = 0;
          for (let i = rocks.length - 1; i >= 0; i--) {
            const r = rocks[i];
            if (!crossing(r.x, r.y)) continue;
            const d = Math.hypot(r.x - v.x, r.y - v.y) || 1;
            if (!isBigRock(r.size) && E.burnRocks && !this.shadowed(v, r.x, r.y, 2)) {
              // b64: medium meteors in the open burn to dust (no pieces to fly at you), and pay
              spark(r.x, r.y, "#ffb347", 10, 50); explode(r.x, r.y, pal().rockHi, 4, 20);
              if (pay) { const pts = ROCK_POINTS[r.size]; addScore(pts, "meteor"); statKill(ROCK_NAMES[r.size] + " meteor"); }
              rocks.splice(i, 1); continue;
            }
            if (!isBigRock(r.size)) continue;
            r.vx += (r.x - v.x) / d * 30; r.vy += (r.y - v.y) / d * 30;
          }
          for (const g of gems) if (crossing(g.x, g.y)) { const d = Math.hypot(g.x - v.x, g.y - v.y) || 1; g.vx += (g.x - v.x) / d * 40; g.vy += (g.y - v.y) / d * 40; }
        }
      }
    },
    clear(v, E) {
      const outran = v.stage.blast && !v.soft && v.ph === "fuse";   // cleared before the countdown ran out
      if (!outran) return;
      medal("outrun");
    },
    sky(v, E) { for (const s of this.suns(v)) this.skySun(s, E); },
    back(v, E) {
      for (const s of this.suns(v).sort((a, b) => a.near - b.near)) this.backSun(s, E);   // the near star passes in front
      if (v.stage.merged) { if (v.force == null) this.plate(v.fade, 86, 15); }
      else if (v.twin) this.plate(v.fade * Math.max(...this.suns(v).map(s => s.y > 90 ? 0 : clamp((150 - Math.abs(s.x - FW / 2)) / 40, 0, 1))), 60, 8);
    },
    // a star behind the sector's name and the boss's hull bar: a dark plate so they read
    plate(a, w, h) {
      if (a <= 0) return;
      ctx.globalAlpha = 0.75 * a; ctx.fillStyle = "#1a0810"; ctx.fillRect(Math.round(FW / 2) - w, TOP, w * 2, h); ctx.globalAlpha = 1;
    },
    front(v) { for (const s of this.suns(v)) this.frontSun(s); if (v.atk) CORNER.front(v); },
    hud(v, E) { for (const s of this.suns(v)) this.hudSun(s, E); },
    skySun(v, E) {
      const a = v.fade, x = v.x, y = v.y + TOP;
      const k = this.grown(v);                       // its light across the field, warming as it swells (it dims in its quiet last moment)
      evGlow(x, y, Math.max(FW, PH) * (0.5 + 0.6 * k), [[0, rgba(v.hue.glow, 0.16 + 0.14 * k)], [0.5, rgba(v.hue.deep, 0.04 + 0.06 * k)], [1, "rgba(255,80,20,0)"]], a * (this.quiet(v, E) ? 0.4 : 1));
      // everything behind the front burns
      if (v.ph === "blast") evGlow(x, y, Math.max(1, v.R), [[0, rgba(v.hue.fire[2], 0.12)], [0.6, rgba(v.hue.fire[1], 0.22)], [0.98, rgba(v.hue.fire[1], 0.4)], [1, rgba(v.hue.fire[1], 0)]], a * clamp((v.far + 60 - v.R) / 120, 0, 1));
    },
    backSun(v, E) {
      const a = v.fade, x = v.x, y = v.y + TOP;
      const k = this.grown(v), R = this.starR(v, E), late = v.ph === "fuse" && v.left <= E.warn, hush = this.quiet(v, E);
      // every big meteor throws a shadow. That's where you hide. b64: faint all through the countdown, full at the end
      this.drawFlare(v, E, false);
      // while the front crosses, the shadows locked at the blast stay drawn: that's where it's still safe
      if (v.ph === "blast") this.shadows(v, a * 0.9, v.locked);
      else if (v.stage.blast) this.shadows(v, a * (late ? Math.min(1, (E.warn - v.left) / 1.2 + 0.3) : (E.shadowEarly != null ? E.shadowEarly : 0) * Math.min(1, v.t / 2)));
      // the star: corona, then a swelling disc of fire
      const strobe = late && !hush && Math.floor(time * (6 + (E.warn - v.left) * 4)) % 2;
      evGlow(x, y, R * 2.3, [[0, rgba("#fff3c4", 0.6)], [0.4, rgba(v.hue.glow, 0.25)], [1, rgba(v.hue.deep, 0)]], a, true);
      const core = strobe ? "#ffffff" : v.hue.core[k < 0.5 ? 0 : k < 0.8 ? 1 : 2];
      evGlow(x, y, R, [[0, "#ffffff"], [0.35, "#fff6d0"], [0.75, core], [1, rgba(core, 0)]], a);
      ctx.globalAlpha = a;                         // boiling surface
      for (let i = 0; i < 30; i++) {
        const an = rnd(0, Math.PI * 2), d = R * Math.sqrt(Math.random()) * 0.85;
        ctx.fillStyle = Math.random() < 0.5 ? "#ffffff" : v.hue.spot;
        pip(x + Math.cos(an) * d, y + Math.sin(an) * d, 1);
      }
      for (let p = 0; p < 3; p++) {                // prominences: loops of fire arching off it
        const base = time * 0.2 + p * 2.1, rr = 5 + 3 * Math.sin(time * 1.3 + p);
        const cx = x + Math.cos(base) * R, cy = y + Math.sin(base) * R;
        for (let j = 0; j <= 12; j++) {
          const an = base - Math.PI / 2 + j / 12 * Math.PI;
          ctx.fillStyle = j % 3 ? v.hue.wedge : v.hue.core[0];
          pip(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr, 1);
        }
      }
      ctx.globalAlpha = 1;
    },
    // shadow wedges behind every big and XL meteor, with a cold rim on the lit side
    // th: only the ones reaching into the flare's wedge toward th (the rest hide nobody, and each is a big soft fill)
    // b64: list = the shadows locked at the blast ({x, y, r}) instead of the meteors as they are now
    shadows(v, a, list, wedge) {
      if (!(a > 0.005)) return;
      for (const r of list || rocks) {
        if (!list && !isBigRock(r.size)) continue;
        const dx = r.x - v.x, dy = r.y - v.y, D = Math.hypot(dx, dy) || 1, rad = (list ? r.r : ROCK_SIZES[r.size] / 2) - 1;
        const th = Math.atan2(dy, dx), al = Math.asin(Math.min(0.95, rad / D));
        if (wedge != null && Math.abs(Math.atan2(Math.sin(th - wedge), Math.cos(th - wedge))) > AREAS.events.supernova.flare.arc / 2 + al) continue;
        const px = -Math.sin(th) * rad, py = Math.cos(th) * rad, far = 2000;
        const x1 = r.x + px, y1 = r.y + py + TOP, x2 = r.x - px, y2 = r.y - py + TOP;
        const g = ctx.createLinearGradient(r.x, r.y + TOP, r.x + Math.cos(th) * 260, r.y + Math.sin(th) * 260 + TOP);
        g.addColorStop(0, "rgba(40,90,200,0.55)"); g.addColorStop(1, "rgba(20,40,120,0.12)");
        ctx.globalAlpha = a; ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + Math.cos(th + al) * far, y1 + Math.sin(th + al) * far);
        ctx.lineTo(x2 + Math.cos(th - al) * far, y2 + Math.sin(th - al) * far); ctx.lineTo(x2, y2); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = a * 0.7;
        if (FINE > 1) {                              // the wedge's edges, dotted
          ctx.strokeStyle = "#8fc8ff"; ctx.lineWidth = 1; ctx.lineCap = "butt"; ctx.setLineDash([1, 2]); ctx.beginPath();
          ctx.moveTo(x1, y1); ctx.lineTo(x1 + Math.cos(th + al) * 200, y1 + Math.sin(th + al) * 200);
          ctx.moveTo(x2, y2); ctx.lineTo(x2 + Math.cos(th - al) * 200, y2 + Math.sin(th - al) * 200);
          ctx.stroke(); ctx.setLineDash([]);
        } else for (let t = 0; t < 200; t += 3) {
          ctx.fillStyle = "#8fc8ff";
          pip(x1 + Math.cos(th + al) * t, y1 + Math.sin(th + al) * t, 1);
          pip(x2 + Math.cos(th - al) * t, y2 + Math.sin(th - al) * t, 1);
        }
        ctx.globalAlpha = 1;
      }
    },
    frontSun(v) {
      const a = v.fade, x = v.x, y = v.y + TOP;
      if (v.ph !== "blast") { if (v.ph === "fuse") this.drawFlare(v, AREAS.events.supernova, true); return; }
      // the shockwave: a white-hot front, fire behind it, embers trailing
      ctx.save(); ctx.beginPath(); ctx.rect(0, TOP, FW, PH); ctx.clip();
      ctx.globalCompositeOperation = "lighter";
      const ring = (r, w, col, al) => { if (r <= 0) return; ctx.globalAlpha = a * al * (v.soft ? 0.6 : 1); ctx.strokeStyle = col; ctx.lineWidth = v.soft ? Math.ceil(w * 0.6) : w; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); };
      ring(v.R - 26, 28, v.hue.fire[0], 0.25);
      ring(v.R - 14, 16, v.hue.fire[1], 0.4);
      ring(v.R - 6, 9, v.hue.fire[2], 0.6);
      ring(v.R - 1, 3, "#ffffff", 0.95);
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      ctx.restore();
      if (v.flash > 0) { ctx.globalAlpha = Math.min(0.6, v.flash) * a; ctx.fillStyle = "#fff2d0"; ctx.fillRect(0, TOP, FW, PH); ctx.globalAlpha = 1; }
    },
    hudSun(v, E) {
      if (v.won || !v.stage.blast) return;
      // covered: a cold ring round your ship while it sits in a shadow, through the last seconds and the blast
      if ((v.ph === "fuse" && v.left <= E.warn) || v.ph === "blast") {
        if (ship && ship.alive && state === "play" && this.shadowed(v, ship.x, ship.y, shipR())) {
          pixRing(ship.x, ship.y, 9, Math.floor(time * 10) % 2 ? "#8fc8ff" : "#ffffff", 14, 1, time * 3);
        }
      }
      if (v.ph !== "fuse") return;
      const s = Math.ceil(v.left), late = v.left <= E.warn, hush = this.quiet(v, E);
      const col = hush ? "#ffffff" : late ? (Math.floor(time * 8) % 2 ? "#ffffff" : "#ff5a3a") : "#ffcf7a";
      // beside the star, on the side toward the middle, out of its glare
      const dx = FW / 2 - v.x, dy = PH / 2 - v.y, D = Math.hypot(dx, dy) || 1, off = (v.size[0] + v.size[1]) * v.near + 20;
      const lx = Math.round(clamp(v.x + dx / D * off, 40, FW - 40)), ty = Math.round(clamp(v.y + dy / D * off, 24, PH - 24));
      text(v.soft ? "SHOCKWAVE" : "SUPERFLARE", lx, ty - 6 + TOP, col, 1, "center");
      text(hush ? "..." : String(s), lx, ty + 2 + TOP, col, late ? 2 : 1, "center");
    },
  },

  // ------------------------------------------------------------------
  // DERELICT FREIGHTER: shoot its containers open. Points, drones, a ship part, upgrade caches, a legendary.
  // ------------------------------------------------------------------
  derelict: {
    start(v, E) {
      v.dir = Math.random() < 0.5 ? 1 : -1;
      v.w = E.w; v.h = E.h; v.wait = E.delay;
      v.x = v.dir > 0 ? -v.w / 2 - 2 : FW + v.w / 2 + 2; v.y = rnd(PH * 0.36, PH * 0.56); v.vx = E.speed * v.dir;
      v.img = this.paint(v);
      const kinds = E.crates.slice().sort(() => Math.random() - 0.5);
      // b56: the wreck's upgrade caches, all different, picked by weight
      const pool = Object.keys(E.cacheTypes), caches = [];
      for (let k = kinds.filter(x => x === "cache").length; k > 0 && pool.length; k--) caches.push(pool.splice(pool.indexOf(weightedPick(pool, id => E.cacheTypes[id].weight || 1)), 1)[0]);
      // containers sit in racks along the spine: a row on top, a row underneath (image x, in px from the stern)
      const slots = [[18, 0], [30, 0], [42, 0], [90, 0], [102, 0], [24, 1], [38, 1], [96, 1], [108, 1], [54, 1]];
      v.crates = kinds.map((k, i) => {
        const [ix, row] = slots[i % slots.length], ox = ix - v.w / 2;
        return { kind: k, cache: k === "cache" ? caches.pop() : null, ox: v.dir > 0 ? ox : -ox - 10, oy: row ? v.h / 2 - 10 : -v.h / 2 + 4,
          hp: E.crateHp, open: false, flash: 0, col: k === "drones" ? E.droneCol : pickN(E.crateCols) };   // b56: purple = drones, always and only
      });
      v.crates = v.crates.filter(c => c.kind !== "cache" || c.cache);
      const gold = legendDue() && v.crates.find(c => c.kind === "cache");
      if (gold) { gold.kind = "legend"; gold.col = AREAS.legendary.col; }
      v.opened = 0; v.done = false; v.blink = 0; v.told = false;
    },
    // the wreck, painted once (stern on the left, bow on the right; mirrored when it flies left):
    // dead engines, a long spine with cargo racks, a section torn open to the ribs, the bridge at the bow
    paint(v) {
      const c = document.createElement("canvas"); c.width = v.w * FINE; c.height = v.h * FINE; c.fine = FINE;
      c.getContext("2d").scale(FINE, FINE);
      const g = c.getContext("2d"), W = v.w, H = v.h, seed = Math.random() * 1000;
      const R = i => { const x = Math.sin(seed + i * 12.9898) * 43758.5453; return x - Math.floor(x); };
      const box = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
      const gx0 = Math.round(W * 0.43), gx1 = Math.round(W * 0.52);            // the torn-open section
      // engines at the stern: three dead nozzles, one still glowing faintly
      box(0, 6, 15, H - 12, "#2a2e37"); box(0, 6, 15, 1, "#525a6c");
      for (let k = 0; k < 3; k++) { const y = 8 + k * 7; box(0, y, 5, 5, "#14161b"); box(1, y + 1, 3, 3, k === 1 ? "#5a2a1a" : "#08090c"); box(5, y, 1, 5, "#3c414d"); }
      // the spine
      box(14, 9, W - 40, H - 18, "#3c414d");
      box(14, 9, W - 40, 1, "#7a8296"); box(14, H - 10, W - 40, 1, "#22252d");
      for (let x = 16; x < W - 28; x += 7) { box(x, 10, 1, H - 20, "#30343e"); if (R(x) < 0.6) box(x + 2, 12, 3, 2, "#4c5260"); if (R(x + 3) < 0.4) box(x + 3, H - 14, 2, 2, "#5a6070"); }
      for (let i = 0; i < 16; i++) { const x = 16 + R(i) * (W - 46), y = 11 + R(i + 40) * (H - 23); box(Math.round(x), Math.round(y), 2 + Math.round(R(i + 5) * 3), 2, R(i + 9) < 0.5 ? "#6b4a32" : "#8a5a36"); }   // rust
      // cargo racks: girders above and below the spine where the containers sit
      box(14, 3, gx0 - 14, 1, "#525a6c"); box(gx1, 3, W - 26 - gx1, 1, "#525a6c");
      box(14, H - 4, gx0 - 14, 1, "#525a6c"); box(gx1, H - 4, W - 26 - gx1, 1, "#525a6c");
      for (let x = 16; x < W - 26; x += 12) if (x < gx0 || x > gx1) { box(x, 3, 1, 6, "#454b58"); box(x, H - 9, 1, 6, "#454b58"); }
      // the torn section: plating gone, ribs and loose cable showing
      g.clearRect(gx0, 8, gx1 - gx0, H - 16);
      for (let x = gx0; x < gx1; x += 3) box(x, 9 + Math.round(R(x) * 2), 1, H - 19 - Math.round(R(x + 1) * 3), "#4c5260");
      box(gx0, 15, gx1 - gx0, 1, "#30343e"); box(gx0, H - 16, gx1 - gx0, 1, "#30343e");
      for (let k = 0; k < 6; k++) box(gx0 + 2 + k * 2, H - 10 + (k % 3), 1, 1, k % 2 ? "#c84040" : "#c8b02c");   // dangling cable
      for (const x of [gx0 - 1, gx1]) for (let y = 9; y < H - 9; y += 2) box(x + (R(y + x) < 0.5 ? 0 : -1), y, 2, 1, "#5a3a28");   // jagged torn edges
      // hull breaches
      for (let i = 0; i < 4; i++) {
        let x = Math.round(20 + R(i + 70) * (W - 60)); if (x > gx0 - 6 && x < gx1 + 2) x = gx1 + 6;
        const y = Math.round(12 + R(i + 80) * (H - 26));
        box(x, y, 4, 3, "#000000"); box(x - 1, y + 1, 1, 1, "#000000"); box(x + 4, y + 2, 1, 1, "#000000"); box(x + 1, y - 1, 2, 1, "#6b4a32");
      }
      // the bridge tower at the bow, with its windows (mostly dark) and a bent dish
      box(W - 27, 2, 18, H - 4, "#4c5260"); box(W - 27, 2, 18, 1, "#8a92a6"); box(W - 27, 2, 1, H - 4, "#5e6577"); box(W - 10, 2, 1, H - 4, "#2e323b");
      for (let y = 6; y < H - 5; y += 4) for (let x = W - 24; x < W - 12; x += 3) box(x, y, 2, 1, R(x * 3 + y) < 0.18 ? "#9fd8ff" : "#101218");
      box(W - 9, 8, 5, H - 16, "#3c414d"); box(W - 4, 11, 3, H - 22, "#30343e"); box(W - 9, 8, 5, 1, "#7a8296");   // the nose
      box(W - 20, 0, 1, 2, "#7a8296"); box(W - 22, 0, 5, 1, "#7a8296");   // the dish, knocked askew
      box(Math.round(W * 0.3), 0, 1, 3, "#7a8296");                       // a broken mast
      if (FINE > 1) fineWreck(c, W, H, R);                // seams, rivets and light on the plating (engine/fine.js)
      if (v.dir < 0) { const m = document.createElement("canvas"); m.width = c.width; m.height = c.height; const mg = m.getContext("2d"); mg.translate(c.width, 0); mg.scale(-1, 1); mg.drawImage(c, 0, 0); return m; }
      return c;
    },
    hull(v) { return { x0: v.x - v.w / 2 + 1, x1: v.x + v.w / 2 - 1, y0: v.y - v.h / 2 + 2, y1: v.y + v.h / 2 - 2 }; },   // b39: the racks and containers are solid too
    crateAt(v, c) { return { x: v.x + c.ox, y: v.y + c.oy, w: 10, h: 6 }; },
    update(v, E, dt, live) {
      if (v.wait > 0) { v.wait -= dt; return; }
      if (!v.told) {                                 // it arrives
        v.told = true; codexSee("event.derelict"); statPower("event derelict");
        if (live) sfx.horn();
      }
      if (!live) v.vx *= 1 + dt * 2.5;              // the wave is won: it drifts off faster
      // b47 (Connor: a derelict never showed up on iPhone): it used to creep on at 13 px/s, so its containers
      // took ~10 s to reach the screen; now it comes in at E.enterMul x speed until its whole hull is on screen
      const entering = live && (v.dir > 0 ? v.x - v.w / 2 < 4 : v.x + v.w / 2 > FW - 4);
      v.x += v.vx * dt * (entering ? (E.enterMul || 1) : 1); v.blink += dt;
      for (const c of v.crates) if (c.flash > 0) c.flash -= dt;
      if ((v.dir > 0 && v.x - v.w / 2 > FW + 2) || (v.dir < 0 && v.x + v.w / 2 < -2)) { v.done = true; return; }
      if (Math.random() < dt * 4) {                  // vapour leaking out of it
        particles.push({ x: v.x + rnd(-v.w / 2.5, v.w / 2.5), y: v.y + rnd(-v.h / 4, v.h / 4), vx: rnd(-8, 8), vy: rnd(-12, 12), life: rnd(0.4, 0.9), color: "#8a8fa0", nw: true });
      }
      if (Math.random() < dt * 6) {                  // sparks spitting from the torn section's cables
        const tx = v.x + v.dir * (v.w * 0.475 - v.w / 2);
        particles.push({ x: tx + rnd(-4, 4), y: v.y + v.h / 2 - 10, vx: rnd(-25, 25), vy: rnd(5, 35), life: rnd(0.15, 0.4), color: pickN(["#ffffff", "#ffe08a", "#7fe0ff"]), tw: rnd(0, 9), nw: true });
      }
      // b39 (Connor): the hull is solid. Your ship bumps off it (no damage); raiders, Flitters and meteors bounce off too.
      const H = this.hull(v);
      if (ship && ship.alive && state === "play" && ship.warping <= 0) {
        const hit = evBoxPush(ship, shipR(), H, E.bump, v.vx);
        if (hit && hit.vn < -25) { sfx.bump(); spark(ship.x - hit.nx * shipR(), ship.y - hit.ny * shipR(), "#c8ccd8", 6, 40); }
      }
      for (const e of raiders) if (!e.escort && raiderOn(e)) { const y0 = e.y; e.y = wrapY(e.y); if (evBoxPush(e, enemyRadius(e), H, 0.6, v.vx)) e.turn = -(e.turn || 1); else e.y = y0; }
      for (const f of flitters) evBoxPush(f, 2, H, 0.6, v.vx);
      for (const r of rocks) {
        const hit = evBoxPush(r, ROCK_SIZES[r.size] / 2 - 1, H, 0.8, v.vx);
        if (hit && hit.vn < -20) spark(r.x - hit.nx * ROCK_SIZES[r.size] / 2, r.y - hit.ny * ROCK_SIZES[r.size] / 2, "#c8ccd8", 3, 30);
      }
      for (const g of gems) evBoxPush(g, 2, H, 0.4, v.vx);
    },
    open(v, E, c) {
      const b = this.crateAt(v, c), x = b.x + 4, y = b.y + 2;
      c.open = true; v.opened++;
      spark(x, y, c.col, 12, 50); spark(x, y, "#ffffff", 5, 30);
      sfx.crate();
      if (c.kind === "cargo") popup(x, y - 6, addScore(E.cargo, "event"));
      else if (c.kind === "legend") grantLegend(x, y);
      else if (c.kind === "salvage") { dropCrates("derelict", x, y); }   // b41: a ship part (data/config/salvage.js)
      else if (c.kind === "drones") {               // the bad crates: hostile drones pour out
        makeSwarm(x, y, E.drones, rnd(-30, 30), rnd(-30, 30));   // b62: a Vetch larva swarm was nesting in it
        spark(x, y, "#ff3a5a", 14, 60); sfx.flock();
      } else if (c.kind === "cache") grantCache(c.cache, x, y);   // b56: one of several upgrade caches (AREAS.events.derelict.cacheTypes)
      if (v.opened >= v.crates.length) medal("salvage", x, y - 10);
    },
    shot(v, E, s) {
      if (v.wait > 0 || v.done) return false;
      // the nearest closed container within E.cratePad px takes it, before the hull does: they sit just inside the hull's edge
      let c = null, near = E.cratePad + (s.pad || 0);
      for (const k of v.crates) {
        if (k.open) continue;
        const b = this.crateAt(v, k), d = Math.max(b.x - s.x, s.x - b.x - b.w, b.y - s.y, s.y - b.y - b.h, 0);
        if (d <= near && (!c || d < near)) { near = d; c = k; }
      }
      if (c) {
        c.flash = 0.12; c.hp -= s.dmg || 1;
        spark(s.x, s.y, "#ffffff", 3, 30); sfx.chip();
        if (c.hp <= 0) this.open(v, E, c);
        return true;
      }
      const H = this.hull(v);
      if (s.x >= H.x0 && s.x <= H.x1 && s.y >= H.y0 && s.y <= H.y1) { spark(s.x, s.y, "#c8ccd8", 3, 30); return true; }   // the hull soaks it up
      return false;
    },
    eshot(v, E, s) {
      if (v.wait > 0 || v.done) return false;
      const H = this.hull(v);
      if (s.x >= H.x0 && s.x <= H.x1 && s.y >= H.y0 && s.y <= H.y1) { spark(s.x, s.y, "#c8ccd8", 2, 20); return true; }
      return false;
    },
    back(v) {
      if (v.wait > 0 || v.done) return;
      const a = v.fade, x0 = snap(v.x - v.w / 2), y0 = snap(v.y - v.h / 2) + TOP;
      evGlow(v.x, v.y + TOP, v.w * 0.7, [[0, "rgba(90,110,150,0.16)"], [1, "rgba(40,50,80,0)"]], a);
      ctx.globalAlpha = a; ctx.drawImage(v.img, x0, y0, v.w, v.h);
      const bow = v.dir > 0 ? x0 + v.w - 20 : x0 + 19;
      if (Math.floor(v.blink * 1.5) % 2) { ctx.fillStyle = "#ff2a3a"; ctx.fillRect(bow, y0, 2, 1); evGlow(bow + 1, y0, 5, [[0, "rgba(255,60,60,0.6)"], [1, "rgba(255,0,0,0)"]], a, true); }   // a dying beacon
      if (Math.floor(time * 3 + 1) % 5 === 0) { ctx.fillStyle = "#9fd8ff"; ctx.fillRect(bow + (v.dir > 0 ? -4 : 2), y0 + 14, 2, 1); }   // a window flickers
      const st = v.dir > 0 ? x0 + 2 : x0 + v.w - 3;   // the one engine still glowing
      evGlow(st, y0 + 17, 5 + Math.sin(time * 3), [[0, "rgba(255,110,50,0.5)"], [1, "rgba(255,60,20,0)"]], a, true);
      for (const c of v.crates) {
        const b = this.crateAt(v, c), bx = snap(b.x), by = snap(b.y) + TOP;
        if (c.kind === "legend" && !c.open) { evGlow(bx + b.w / 2, by + b.h / 2, 12 + 2 * Math.sin(time * 5), [[0, rgba(c.col, 0.8)], [1, rgba(c.col, 0)]], a, true); ctx.globalAlpha = a; }
        if (FINE > 1) {
          const col = c.open ? null : c.flash > 0 ? "#ffffff" : c.col, hurt = c.hp < v.E.crateHp;
          ctx.drawImage(fineCrate(col, b.w, b.h, hurt), bx, by, b.w, b.h); continue;
        }
        if (c.open) { ctx.fillStyle = "#14161b"; ctx.fillRect(bx, by, b.w, b.h); ctx.fillStyle = "#4a505e"; ctx.fillRect(bx, by, b.w, 1); ctx.fillRect(bx, by, 1, b.h); ctx.fillRect(bx + b.w - 1, by, 1, b.h); continue; }
        const col = c.flash > 0 ? "#ffffff" : c.col;
        ctx.fillStyle = col; ctx.fillRect(bx, by, b.w, b.h);
        ctx.fillStyle = "#000000"; ctx.globalAlpha = a * 0.35; ctx.fillRect(bx, by + b.h - 1, b.w, 1); ctx.fillRect(bx + 3, by, 1, b.h); ctx.globalAlpha = a;
        ctx.fillStyle = "#ffffff"; ctx.globalAlpha = a * 0.5; ctx.fillRect(bx, by, b.w, 1); ctx.globalAlpha = a;
        ctx.fillStyle = "#ffffff"; ctx.globalAlpha = a * 0.25; ctx.fillRect(bx + 1, by + 2, 2, 1); ctx.globalAlpha = a;   // a label
        if (c.hp < v.E.crateHp) { ctx.fillStyle = "#000000"; ctx.fillRect(bx + 6, by + 1, 1, 2); ctx.fillRect(bx + 7, by + 3, 1, 1); }   // dented
      }
      ctx.globalAlpha = 1;
    },
    hud(v, E) {
      if (v.wait > 0 && !v.won) {                    // where it will come in
        if (v.wait > (E.warnSecs || 3) || Math.floor(time * 6) % 2) return;   // b56: only in the last few s before it comes
        const ax = v.dir > 0 ? 3 : FW - 4, ay = Math.round(v.y) + TOP;
        ctx.fillStyle = "#c8ccd8";
        if (FINE > 1) fineArrow(v.dir > 0 ? ax : ax + 1, ay, v.dir, 3); else for (let k = 0; k < 3; k++) ctx.fillRect(ax + (v.dir > 0 ? k : -k), ay - 2 + k, 1, 5 - 2 * k);
      }
    },
  },

  // ------------------------------------------------------------------
  // CONVOY AMBUSH: a friendly hauler crosses under fire. Get it across.
  // ------------------------------------------------------------------
  convoy: {
    start(v, E) {
      v.dir = Math.random() < 0.5 ? 1 : -1; v.w = E.w; v.h = E.h; v.wait = E.arrive ? rnd(E.arrive[0], E.arrive[1]) : 3;
      v.x = v.dir > 0 ? -v.w / 2 - 2 : FW + v.w / 2 + 2; v.y = rnd(PH * 0.3, PH * 0.6); v.vx = E.speed * v.dir;
      v.hp = E.hp; v.flash = 0; v.st = "wait"; v.shield = 0; v.paid = false; v.boost = false; v.since = 0; v.ff = 0;   // ff: friendly damage taken this second
      v.pods = []; v.thrown = 0; v.dropT = E.drops ? E.drops.first : 0;   // b75: supply pods it throws out for you
    },
    // b75 (Connor): the hauler helps its escort: now and then it throws out a SUPPLY POD (one of
    // the derelict's caches, AREAS.events.derelict.cacheTypes). Fly into it.
    dropPod(v, E) {
      const D = E.drops, kinds = Object.keys(D.kinds).filter(k => AREAS.events.derelict.cacheTypes[k]);
      if (!kinds.length) return;
      const kind = weightedPick(kinds, k => D.kinds[k]), up = Math.random() < 0.5 ? -1 : 1;
      const x = clamp(v.x + rnd(-v.w / 4, v.w / 4), 8, FW - 8), y = v.y + up * (v.h / 2 + 2);
      v.pods.push({ kind, x, y, vx: v.vx * 0.4 + rnd(-6, 6), vy: up * D.speed, life: D.life, t: 0 });
      spark(x, y, AREAS.events.derelict.cacheTypes[kind].col, 8, 40); sfx.crate();
    },
    pods(v, E, dt) {
      const D = E.drops; if (!D) return;
      for (const p of v.pods) {
        p.t += dt; p.life -= dt;
        const k = Math.max(0, 1 - D.drag * dt); p.vx *= k; p.vy *= k;
        p.x = wrapX(p.x + p.vx * dt); p.y = wrapY(p.y + p.vy * dt);
        if (p.life > 0 && ship && ship.alive && state === "play" && Math.hypot(wdx(ship.x - p.x), wdy(ship.y - p.y)) < D.pickR + shipR()) {
          p.life = 0; grantCache(p.kind, p.x, p.y);
        }
      }
      v.pods = v.pods.filter(p => p.life > 0);
    },
    rect(v) { return { x0: v.x - v.w / 2, x1: v.x + v.w / 2, y0: v.y - v.h / 2, y1: v.y + v.h / 2 }; },
    inRect(v, x, y, pad = 0) { const R = this.rect(v); return x >= R.x0 - pad && x <= R.x1 + pad && y >= R.y0 - pad && y <= R.y1 + pad; },
    damage(v, E, n, x, y, friendly) {
      if (v.st !== "run") return;
      if (friendly) {                                // b39: your fire hurts it, but only a little a second
        n = Math.min(n, E.friendlyCap - v.ff); if (n <= 0) { v.shield = 0.25; return; }
        v.ff += n;
      }
      v.hp -= n; v.flash = 0.15; v.shield = 0.4;
      spark(x, y, "#7fe0ff", 6, 40); sfx.convoyHit();
      if (v.hp > 0) return;
      v.st = "lost";
      cometBlast(v.x, v.y, 1.3); spark(v.x, v.y, "#ffcf5a", 20, 80);
      sfx.convoyLost(); statPower("convoy lost");
    },
    pay(v, E) {
      if (v.paid || v.st === "lost") return;
      v.paid = true; v.st = "safe";
      const perfect = v.hp >= E.hp;
      const at = ship && ship.alive ? ship : { x: clamp(v.x, 20, FW - 20), y: v.y };
      popup(at.x, at.y - 12, addScore(E.points, "event"));
      medal(perfect ? "escort" : "convoy");
      dropCrates("convoy", at.x, at.y - 10, { perfect });   // b41: undamaged convoys pay a ship part
      grantLegend(at.x, at.y - 30);
      sfx.convoySafe(); statPower("convoy safe");
    },
    update(v, E, dt, live) {
      if (v.flash > 0) v.flash -= dt;
      if (v.shield > 0) v.shield -= dt;
      v.ff = Math.max(0, v.ff - E.friendlyCap * dt);
      this.pods(v, E, dt);
      if (v.st === "wait") {
        if (!live) return;
        if ((v.wait -= dt) <= 0) {                   // it arrives
          v.wait = 0; v.st = "run"; sfx.horn();
          codexSee("event.convoy"); statPower("event convoy");
        }
        return;
      }
      if (v.st === "lost") return;
      v.since += dt;
      if (v.st === "run" && live && E.drops && v.thrown < E.drops.most && v.x > 8 && v.x < FW - 8 && (v.dropT -= dt) <= 0) { this.dropPod(v, E); v.thrown++; v.dropT = rnd(E.drops.every[0], E.drops.every[1]); }
      if (v.boost) v.vx += v.dir * 240 * dt;         // safe: it lights its engines and goes
      v.x += v.vx * dt;
      // the engines: a hot trail; smoke once it's hurt
      const tail = v.x - v.dir * v.w / 2;
      // b75 (Connor): nw = no wrap. While it is still coming in (or going out) its tail is off the field,
      // and the exhaust used to wrap and show up on the far side
      if (Math.random() < dt * (v.boost ? 60 : 25)) particles.push({ x: tail, y: v.y + rnd(-2, 2), vx: -v.dir * rnd(30, 60), vy: rnd(-6, 6), life: rnd(0.15, 0.35), color: Math.random() < 0.5 ? "#7fe0ff" : "#ffffff", nw: true });
      if (v.hp <= E.hp / 2 && Math.random() < dt * 10) particles.push({ x: v.x + rnd(-v.w / 3, v.w / 3), y: v.y - 2, vx: rnd(-6, 6), vy: -rnd(8, 18), life: rnd(0.5, 1), color: "#6a6a78", nw: true });
      if ((v.dir > 0 && v.x - v.w / 2 > FW) || (v.dir < 0 && v.x + v.w / 2 < 0)) { if (v.st === "run") this.pay(v, E); v.st = "gone"; return; }
      if (v.st !== "run" || !live) return;
      // b39 (Connor): your ship bumps off it; a hard ram scrapes it
      if (shipFree()) {
        const hit = evBoxPush(ship, shipR(), this.rect(v), 0.5, v.vx);
        if (hit && hit.vn < -25) { sfx.bump(); spark(ship.x - hit.nx * shipR(), ship.y - hit.ny * shipR(), "#7fe0ff", 5, 40); if (hit.vn < -60) this.damage(v, E, E.ramFriendly, ship.x, ship.y, true); }
      }
      // what hits it: raider shots, meteors, raiders, Flitters, comets (your shots pass through)
      for (const s of eshots) if (s.life > 0 && this.inRect(v, s.x, s.y)) { s.life = 0; this.damage(v, E, E.shotDmg, s.x, s.y); }
      for (let i = rocks.length - 1; i >= 0 && v.st === "run"; i--) {
        const r = rocks[i], rad = ROCK_SIZES[r.size] / 2 - 1;
        if (!this.inRect(v, r.x, r.y, rad)) continue;
        rocks.splice(i, 1); explode(r.x, r.y, pal().rock, 10, 40); explode(r.x, r.y, "#7fe0ff", 6, 30); sfx.big();
        this.damage(v, E, E.rockDmg[r.size] || 1, r.x, r.y);
      }
      for (const e of raiders.slice()) if (v.st === "run" && raiderSafe(e) && !e.boss && this.inRect(v, e.x, wrapY(e.y), enemyRadius(e))) { killEnemy(e, false); this.damage(v, E, E.ramDmg, e.x, wrapY(e.y)); }
      for (const f of flitters) if (v.st === "run" && !f.dead && f.age > FLIT_SAFE && this.inRect(v, f.x, f.y, 1)) { killFlitter(f, false); this.damage(v, E, 1, f.x, f.y); }
      for (const c of comets) if (v.st === "run" && cometOn(c) && !c.courier && this.inRect(v, c.x, c.y, 2)) { killComet(c, false, false); this.damage(v, E, E.cometDmg, c.x, c.y); }
    },
    clear(v, E) {                                    // the wave is won: the hauler is through, under escort
      if (v.st !== "run") return;                    // b75: one that never turned up pays nothing
      v.boost = true; this.pay(v, E);
    },
    // b39: your shots hit it (ability bolts too), for a little capped damage
    shot(v, E, s) {
      if (v.st !== "run" || !this.inRect(v, s.x, s.y, s.pad || 0)) return false;
      this.damage(v, E, s.ab ? E.friendlyAbility : E.friendlyShot, s.x, s.y, true);
      return true;
    },
    // raiders pick it as a target (game/enemies.js): the angle to aim at, or null
    aim(v, E, e, R) {
      if (v.st !== "run" || !R.fire || R.fire.aim !== "player" || v.x < 0 || v.x > FW) return null;
      const dx = wdx(v.x - e.x), dy = wdy(v.y - e.y);
      if (R.fire.range && Math.hypot(dx, dy) > R.fire.range) return null;
      if (Math.random() >= E.aimShare) return null;
      return Math.atan2(dy, dx);
    },
    front(v, E) {
      this.drawPods(v, E);
      if (v.st === "wait" || v.st === "lost" || v.st === "gone") return;
      const a = v.fade, d = v.dir, x = snap(v.x), y = snap(v.y) + TOP, hw = v.w / 2;
      const px = FINE > 1 ? () => {} : (ox, oy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(d > 0 ? x + ox : x - ox - w, y + oy, w, h); };
      ctx.globalAlpha = a;
      evGlow(x - d * (hw + 2), y, 7 + (Math.floor(time * 20) % 2), [[0, "rgba(160,240,255,0.8)"], [1, "rgba(60,160,255,0)"]], a, true);   // engine glow
      if (FINE > 1) {
        const img = fineHauler(v.w, v.flash > 0), w = img.width / FINE, h = img.height / FINE;
        ctx.save(); ctx.translate(x, y); ctx.scale(d, 1); ctx.drawImage(img, -hw - 2, -9, w, h); ctx.restore();
        if (Math.floor(time * 2) % 2) { fineDisc(x + d * (hw - 7.5), y - 7.5 - TOP, 0.7, "#4aff6a"); fineDisc(x + d * (hw - 7.5), y + 7.5 - TOP, 0.7, "#ff4a4a"); }
      }
      const hull = v.flash > 0 ? "#ffffff" : "#c8d8ec", dark = "#6a7c96";
      px(-hw + 3, -2, v.w - 9, 5, hull);                 // body
      px(-hw + 3, -2, v.w - 9, 1, "#ffffff");
      px(-hw + 3, 2, v.w - 9, 1, dark);
      px(hw - 6, -1, 3, 3, hull); px(hw - 3, 0, 2, 1, hull);   // the nose
      px(hw - 7, -1, 2, 2, "#3fc8ff");                   // cockpit
      px(-hw, -3, 4, 7, dark); px(-hw, -2, 1, 1, "#ffffff"); px(-hw, 2, 1, 1, "#ffffff");   // engines
      const pods = ["#ffb347", "#3fd0b0"], np = Math.floor((v.w - 16) / 6);
      for (let i = 0; i < np; i++) { px(-hw + 6 + i * 6, -7, 5, 5, pods[i % 2]); px(-hw + 6 + i * 6, -7, 5, 1, "#ffffff"); px(-hw + 6 + i * 6, 3, 5, 4, pods[(i + 1) % 2]); px(-hw + 6 + i * 6, 6, 5, 1, "#00000055"); }   // cargo pods
      const nav = Math.floor(time * 2) % 2;
      if (nav) { px(hw - 8, -8, 1, 1, "#4aff6a"); px(hw - 8, 7, 1, 1, "#ff4a4a"); }
      ctx.globalAlpha = 1;
      if (v.shield > 0) {                               // its shield flares where it's hit
        ctx.globalAlpha = a * v.shield / 0.4; ctx.strokeStyle = "#7fe0ff"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x, y, hw + 3, v.h / 2 + 4, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (v.st !== "run") return;
      // its hull bar
      const bw = 20, bx = x - bw / 2, by = y - v.h / 2 - 7;
      ctx.fillStyle = "#1a2433"; ctx.fillRect(bx, by, bw, 2);
      ctx.fillStyle = v.hp <= E.hp * 0.3 && Math.floor(time * 8) % 2 ? "#ffffff" : v.hp <= E.hp * 0.5 ? "#ffb347" : "#4aff8a";
      ctx.fillRect(bx, by, snap(bw * clamp(v.hp / E.hp, 0, 1)), 2);
    },
    // b75: a supply pod: a little canister in its kind's colour, blinking as it runs out
    drawPods(v, E) {
      const CT = AREAS.events.derelict.cacheTypes;
      for (const p of v.pods) {
        if (p.life < 3 && Math.floor(time * 8) % 2) continue;
        const C = CT[p.kind], x = snap(p.x), y = snap(p.y) + TOP, fl = Math.floor(p.t * 4) % 2;
        evGlow(x, y, 7 + fl, [[0, rgba(C.col, 0.55)], [1, rgba(C.col, 0)]], v.fade, true);
        ctx.globalAlpha = v.fade;
        if (FINE > 1) { drawCentered(finePod(C.col, fl), p.x, p.y); ctx.globalAlpha = 1; continue; }
        ctx.fillStyle = "#1a2433"; ctx.fillRect(x - 3, y - 3, 7, 7);
        ctx.fillStyle = C.col; ctx.fillRect(x - 2, y - 2, 5, 5);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 2, y - 2, 5, 1); ctx.fillRect(fl ? x : x - 1, y, 1, 1);
        ctx.globalAlpha = 1;
      }
    },
    hud(v, E) {
      if (v.st !== "wait" || v.won || v.wait > (E.warnSecs || 3) || Math.floor(time * 6) % 2) return;   // b75: only in the last few s
      const ax = v.dir > 0 ? 3 : FW - 4, ay = Math.round(v.y) + TOP;
      ctx.fillStyle = "#4aff8a";
      if (FINE > 1) fineArrow(v.dir > 0 ? ax : ax + 1, ay, v.dir, 3); else for (let k = 0; k < 3; k++) ctx.fillRect(ax + (v.dir > 0 ? k : -k), ay - 2 + k, 1, 5 - 2 * k);
    },
  },
};
// raiders may aim at the convoy instead of you (game/enemies.js)
const evConvoyAim = (e, R) => enc && enc.id === "convoy" && !enc.won ? EV_TYPES.convoy.aim(enc, enc.E, e, R) : null;
