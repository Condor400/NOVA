"use strict";
/* NOVA: BEACONS (abilities of type beacon)
   A small device you drop. It coasts on your ship's speed (a debuff is also thrown ahead, along the nose), settles, and works for
   A.secs on whatever is inside its ring. Black holes, neutron stars and suns pull on it: it can be dragged off its spot, swung
   round, or lost if it falls in (CFG.beaconGravity). Numbers: the beacon entries in data/config/abilities.js. What each one does:
     rapid   { gun, ally, shots }     your guns and your allies' fire this many x as fast, with more shots in flight
     fuel    share of the tank a second
     guard   alien shots move at this share of their speed, and burn out on the way
     weak    { alien, boss }          damage taken x this
     jam     { fire, miss }           aliens' guns reload at this share of their speed and shoot up to miss radians wide
     slow    aliens move at this share of their speed */

let beacons = [];
const beaconR = b => Math.min(b.A.radius, PH * (b.A.fit || 1)) * Math.min(1, b.age / (b.A.grow || 0.01));
// the effect `what` of the beacon whose ring covers (x, y), or null
function beaconAt(what, x, y, pad = 0) {
  for (const b of beacons) if (b.A[what] != null && wdist(b.x, b.y, x, wrapY(y)) < beaconR(b) + pad) return b.A[what];
  return null;
}
const beaconRapid = (x, y) => (beaconAt("rapid", x, y) || {}).gun || 1;
const beaconAlly = (x, y) => (beaconAt("rapid", x, y) || {}).ally || 1;
const beaconShots = (x, y) => (beaconAt("rapid", x, y) || {}).shots || 0;
// damage at (x, y): r = how big the target is. who: "alien" or "boss" (mini bosses and big elites too)
const beaconWeak = (who, x, y, r) => (beaconAt("weak", x, y, r) || {})[who] || 1;
// a jammed alien's shot goes wide
function beaconMiss(x, y) { const J = beaconAt("jam", x, y); return J ? rnd(-J.miss, J.miss) : 0; }

function useBeacon(A) {
  if (!ship) return false;
  const t = A.toss || 0;
  beacons.push({ A, x: ship.x, y: ship.y, vx: ship.vx * A.carry + Math.sin(ship.a) * t, vy: ship.vy * A.carry - Math.cos(ship.a) * t, t: A.secs, age: 0, was: new Map() });
  explode(ship.x, ship.y, A.col, 8, 30);
}
// everything on the field that pulls a beacon: { x, y, R: reach, k: px/s/s, eat: it is lost this close, hole }
function beaconWells() {
  const G = CFG.beaconGravity, out = [], short = evShort();
  const add = (x, y, R, k, eat, hole) => out.push({ x, y, R, k, eat, hole });
  for (const v of evRuns()) {
    if (v.won) continue;
    if (v.id === "blackhole") add(v.x, v.y, v.R, G.hole * (v.stage.pull || 1), v.h, v);
    else if (v.id === "pulsar") add(v.x, v.y, v.stage.pull ? v.reach : short * G.reach, G.star, v.coreR);
    else if (v.id === "kilonova") { if (!v.stage.remnant) for (const s of v.merged ? [v] : v.s) add(s.x, s.y, short * G.reach, G.star, v.E.coreR); }
    else if (v.id === "supernova") for (const s of v.T.suns(v)) if (s.ph === "fuse") add(s.x, s.y, short * G.reach, G.sun, v.T.starR(s, v.E));
  }
  return out;
}
function moveBeacon(b, wells, dt) {
  let held = 0;
  for (const w of wells) {
    const dx = w.x - b.x, dy = w.y - b.y, d = Math.hypot(dx, dy) || 0.01;     // like all gravity here, never across the edges
    if (d < w.eat + 2) { loseBeacon(b, w); return; }
    if (d >= w.R) continue;
    const f = 1 - d / w.R;
    b.vx += dx / d * w.k * f * dt; b.vy += dy / d * w.k * f * dt; held = Math.max(held, f);
  }
  const k = Math.exp(-b.A.drag * (held ? CFG.beaconGravity.drag : 1) * dt);  // in a pull it hardly brakes, so it swings
  b.vx *= k; b.vy *= k;
  const sp = Math.hypot(b.vx, b.vy), most = Math.max(CFG.beaconGravity.speed, ship ? S().topSpeed : 0);
  if (sp > most) { b.vx *= most / sp; b.vy *= most / sp; }
  b.x = wrapX(b.x + b.vx * dt); b.y = wrapY(b.y + b.vy * dt);
}
// it fell in
function loseBeacon(b, w) {
  b.t = 0; b.lost = true;
  if (w.hole) w.hole.T.swallow(w.hole, w.hole.E, b.x, b.y, b.A.col, 1); else { explode(b.x, b.y, "#ffffff", 8, 50); explode(b.x, b.y, b.A.col, 12, 40); sfx.beaconOut(); }
}
// late in the frame, once everything has moved, and before the shots do
function updateBeacons(dt) {
  if (!beacons.length) return;
  if (!ship || !fieldLive() || paths || slide) { beacons = []; return; }
  const wells = beaconWells();
  for (const b of beacons) {
    b.t -= dt; b.age += dt;
    moveBeacon(b, wells, dt);
    if (b.t <= 0) { if (!b.lost) { explode(b.x, b.y, b.A.col, 10, 35); sfx.beaconOut(); } continue; }
    beaconWork(b, beaconR(b), dt);
  }
  beacons = beacons.filter(b => b.t > 0);
}
function beaconWork(b, R, dt) {
  const A = b.A, inside = (x, y, r = 0) => wdist(b.x, b.y, x, wrapY(y)) < R + r;
  if (A.fuel && ship.alive && ship.warping <= 0 && inside(ship.x, ship.y)) {
    const cap = S().fuel;
    ship.fuel = Math.min(cap, ship.fuel + cap * A.fuel * dt);
    if (ship.dry && ship.fuel >= cap * FUEL.restart) ship.dry = false;
  }
  if (A.guard != null) for (const q of eshots) if (q.life > 0 && inside(q.x, q.y)) {     // it takes back part of the step the shot is about to make
    q.x = wrapX(q.x - q.vx * (1 - A.guard) * dt); q.y = wrapY(q.y - q.vy * (1 - A.guard) * dt);
  }
  if (A.jam) for (const e of raiders) if (beaconHolds(e) && inside(e.x, e.y, enemyRadius(e))) { e.shoot += (1 - A.jam.fire) * dt; if (!(e.shoot > 0)) e.shoot = 0.01; }
  if (A.slow != null) beaconSlow(b, A.slow, inside);
}
// aliens a beacon can hold back: not the boss's parts, nor its escort on the way in
const beaconHolds = e => raiderSafe(e) && !bossPart(e) && !e.escort && raiderOn(e);
// what moved inside the ring since the last frame gets only share k of its step
function beaconSlow(b, k, inside) {
  const was = b.was, now = new Map();
  const slow = (o, r) => {
    if (!inside(o.x, o.y, r)) return;
    const p = was.get(o);
    if (p) {
      const dx = wdx(o.x - p.x), dy = wdy(o.y - p.y);
      if (Math.hypot(dx, dy) < 30) { o.x = wrapX(p.x + dx * k); o.y = p.y + dy * k; }   // a jump is not a step
    }
    now.set(o, { x: o.x, y: o.y });
  };
  for (const e of raiders) if (beaconHolds(e)) slow(e, enemyRadius(e));
  for (const f of flitters) if (!f.dead) slow(f, 2);
  for (const g of alphaList()) if (g.in && g.st !== "flee") slow(g, g.D.r);
  b.was = now;
}

// ---------- drawing ----------
function drawBeacons() {
  for (const b of beacons) {
    const A = b.A, R = beaconR(b), end = b.t < 3, on = !end || Math.floor(time * 8) % 2, col = A.col;
    if (R > 1) {
      ctx.globalAlpha = on ? 0.07 : 0.03; ctx.fillStyle = col;
      for (const ox of [0, -FW, FW]) for (const oy of [0, -PH, PH]) {    // and what reaches over an edge, on the other side
        const x = b.x + ox, y = b.y + oy;
        if (x + R < 0 || x - R > FW || y + R < 0 || y - R > PH) continue;
        ctx.beginPath(); ctx.arc(x, y + TOP, R, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      glowRing(b.x, b.y, R, col, on ? 0.75 : 0.3, 6);
      const f = (time * 0.5) % 1, r = A.foe ? R * (1 - f) : R * f;       // a buff's wave runs out to you, a debuff's closes in
      glowRing(b.x, b.y, r, col, 0.45 * (A.foe ? f : 1 - f), 4);
      pixRing(b.x, b.y, R - 3, "#ffffff", 40, 1, -Math.PI / 2, 0, 1, clamp(b.t / A.secs, 0, 1));   // the time it has left
    }
    drawBeaconBody(b, col);
  }
}
// the device: its slot art in small, on a lit base
function drawBeaconBody(b, col) {
  const x = Math.round(b.x), y = Math.round(b.y) + TOP;
  glowBall(b.x, b.y, 11, col, 0.9);
  ctx.fillStyle = "#0a1020"; ctx.fillRect(x - 5, y - 5, 11, 11);
  ctx.fillStyle = "#8ea9c4";
  for (const s of [-6, 6]) { ctx.fillRect(x + s, y - 2, 1, 5); ctx.fillRect(x - 2, y + s, 5, 1); }
  (ABILITY_ART[b.A.id] || []).forEach((row, j) => [...row].forEach((c, i) => {
    if (c === ".") return;
    ctx.fillStyle = c === "W" ? "#ffffff" : col;
    ctx.fillRect(x - 3 + i, y - 3 + j, 1, 1);
  }));
}
