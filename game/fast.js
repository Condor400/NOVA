"use strict";
/* NOVA: fast meteors that fit the star they pass, and the alien courier
   Both live in the `comets` list (game/enemies.js) and take turns in a wave. c.look: "sun" = an icy comet whose tail points
   away from the suns, "shard" = a bright splinter of the neutron star that curves round it, "torn" = a glowing chunk of a
   star the black hole pulled apart, stretched into a streak, "" = a plain rock.
   c.courier: the Vetch ship that carries iridium and runs when it is shot at. Tuned in ENEMY_DATA.comets. */

// ---------- which look, and where the star is ----------
const CSUN = COMET.sun, CSHARD = COMET.shard, CTORN = COMET.torn, COURIER = COMET.courier;
const NEUTRON = { pulsar: 1, kilonova: 1 };
function fastLook() {
  const id = evt && !evt.won ? evt.id : "";
  if (id === "supernova") return "sun";
  if (NEUTRON[id]) return "shard";
  if (id === "blackhole") return "torn";
  if (testFly) return "";
  if (wave <= EXPED.sectors) return "sun";           // a boss's wave, or one with no star in sight
  return blocks ? STAR.blocks[blocks[0]].event === "blackhole" ? "torn" : "shard" : "";
}
// what a fast meteor of this look curves round now: its tuning, or null when that star isn't there
const fastStar = look => !evt || evt.won ? null : look === "shard" && NEUTRON[evt.id] ? CSHARD : look === "torn" && evt.id === "blackhole" ? CTORN : null;
// the suns as [{ x, y, R }]; with none in sight, one far off past the star's corner that never makes a comet flare
function cometSuns() {
  if (evt && evt.id === "supernova") return evt.T.suns(evt).map(s => ({ x: s.x, y: s.y, R: evt.T.starR(s, evt.E) }));
  const q = starAt([-60, -60]);
  return [{ x: q.x, y: q.y, R: 0, far: true }];
}
// the way a comet's tail points at (x, y), away from the suns (the nearer one counts for more), and how hard it flares there, 0 to 1
function cometTail(x, y) {
  let ux = 0, uy = 0, flare = 0;
  for (const s of cometSuns()) {
    const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy) || 1;
    ux += dx / (d * d * d); uy += dy / (d * d * d);
    if (!s.far) flare = Math.max(flare, clamp(1 - (d - s.R) / CSUN.near, 0, 1));
  }
  const l = Math.hypot(ux, uy) || 1;
  return { ux: ux / l, uy: uy / l, flare };
}

// ---------- the shard's curve ----------
// it bends toward the star like light round a lens: the speed stays, only the heading turns, harder the closer it passes
function shardTurn(c, sx, sy, dt, K) {
  const dx = sx - c.x, dy = sy - c.y, d = Math.max(8, Math.hypot(dx, dy)), sp = Math.hypot(c.vx, c.vy) || 1;
  const side = (c.vx * dy - c.vy * dx) / (sp * d);   // sine of the angle from its heading to the star
  const turn = clamp(sp * K.bend / (d * d) * side * dt, -0.3, 0.3);
  c.turned += Math.abs(turn);
  if (c.turned > K.turnMax) return;             // never caught in a circle
  const a = Math.atan2(c.vy, c.vx) + turn;
  c.vx = Math.cos(a) * sp; c.vy = Math.sin(a) * sp;
}
// its way in: from a random edge, passing the star at pass px off. Of a few tries, the first that bends well and stays in sight for a while
function shardPath(spd, K) {
  const s = { x: evt.x, y: evt.y, vx: evt.stage && evt.stage.drift ? evt.vx || 0 : 0 };
  let best = null, top = -1;
  for (let n = 0; n < 14; n++) {
    const e = fastEdge(), t0 = COMET.warn + Math.hypot(s.x - e.x, s.y - e.y) / spd, tx = s.x + s.vx * t0;   // where the star will be by then
    const d = Math.hypot(tx - e.x, s.y - e.y), b = rnd(K.pass[0], K.pass[1]) * (Math.random() < 0.5 ? -1 : 1);
    if (d < Math.abs(b) * 1.5) continue;
    const a = Math.atan2(s.y - e.y, tx - e.x) + Math.asin(b / d), c = { x: e.x, y: e.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, turned: 0 };
    let t = 0;
    for (; t < 8 && (t < 0.3 || c.x > -8 && c.x < FW + 8 && c.y > -8 && c.y < PH + 8); t += 1 / 30) {
      c.x += c.vx / 30; c.y += c.vy / 30;
      shardTurn(c, s.x + s.vx * (COMET.warn + t), s.y, 1 / 30, K);
    }
    const seen = t * spd / Math.min(FW, PH), q = Math.min(seen, 1) + Math.min(c.turned, 0.8);
    if (q > top) { top = q; best = { x: e.x, y: e.y, a }; }
    if (seen >= 0.8 && c.turned >= 0.6) break;
  }
  return best;
}
// a random spot just off a random edge
function fastEdge() {
  const side = Math.floor(Math.random() * 4);
  return { x: side === 0 ? -8 : side === 1 ? FW + 8 : rnd(0, FW), y: side === 2 ? -8 : side === 3 ? PH + 8 : rnd(0, PH) };
}

// ---------- the wave's plan: a fast meteor or the courier ----------
// The courier carries COURIER.gems, more than the fast meteor whose turn it takes. fastDebt is the difference still owed: the next
// fast meteors stay away until it is made up, so a run holds as much iridium with couriers as without.
let courierDue = false, lastCourierWave = 0, fastDebt = 0;
function planCourier() {                             // at each new wave: does one come in place of its first fast meteor?
  const ch = COURIER.chance;
  courierDue = state !== "title" && !testFly && wave >= COURIER.fromWave && !isBossWave(wave) && Math.random() < ch[clamp(wave - lastCourierWave - 1, 0, ch.length - 1)];
}
function launchFast() {
  const ore = fastOre(), n = ore ? COMET.oreGems : COMET.gems;
  if (courierDue) { courierDue = false; lastCourierWave = wave; fastDebt += COURIER.gems - n; launchCourier(); }
  else if (fastDebt >= n) fastDebt -= n;
  else launchComet(ore);
}

// ---------- the courier ----------
// st: "cruise" = it crosses at its ease until a shot comes close, "run" = it flees for COURIER.run s, weaving, "leave" = it makes for the edge
function launchCourier() {
  const e = fastEdge(), a = Math.atan2(PH / 2 - e.y, FW / 2 - e.x);
  comets.push({ courier: true, x: e.x, y: e.y, vx: Math.cos(a) * COURIER.speed, vy: Math.sin(a) * COURIER.speed, warn: COMET.warn, a, to: a, think: 0, st: "cruise", t: COURIER.stay,
    hp: COURIER.hp, gems: COURIER.gems, flash: 0, ph: rnd(0, 6.3), trail: [], ore: false, cols: null, look: "", bossHit: true });
  codexSee("courier"); sfx.courier();
}
function courierRun(c) {
  if (c.st !== "cruise") return;
  c.st = "run"; c.t = COURIER.run; c.think = 0;
  spark(c.x, c.y, ENEMY_COL.courier[2], 8, 60); sfx.courierRun();
}
// the best of 16 headings: clear of your ship while it runs, clear of meteors, inside the field (or out of it, once it leaves)
function courierSteer(c) {
  const v = c.st === "cruise" ? COURIER.speed : COURIER.top, M = COURIER.margin, away = c.st !== "cruise" && ship && ship.alive;
  let best = c.a, top = -1e9;
  for (let k = 0; k < 16; k++) {
    const h = c.a + k / 16 * Math.PI * 2, cx = Math.cos(h), cy = Math.sin(h);
    let q = Math.cos(h - c.a) * 14 + rnd(0, 10);
    for (const t of [0.35, 0.8]) {
      const x = c.x + cx * v * t, y = c.y + cy * v * t;
      const out = Math.max(0, M - x, x - FW + M) + Math.max(0, M - y, y - PH + M);
      if (c.st !== "leave") q -= out * 3;
      if (away) q += Math.min(wdist(x, y, ship.x, ship.y), 170) * 0.55;
      if (evt && !evt.won && evt.id === "blackhole") { const d = Math.hypot(x - evt.x, y - evt.y) - evt.h; if (d < 40) q -= (40 - d) * 3; }
      for (const r of rocks) { const d = wdist(x, y, r.x, r.y) - ROCK_SIZES[r.size] / 2; if (d < 14) q -= (14 - d) * 3; }
    }
    if (c.st === "leave") q -= Math.min(c.x + cx * 400 < 0 ? c.x / -cx : 1e3, c.x + cx * 400 > FW ? (FW - c.x) / cx : 1e3, c.y + cy * 400 < 0 ? c.y / -cy : 1e3, c.y + cy * 400 > PH ? (PH - c.y) / cy : 1e3) * 0.5;
    if (q > top) { top = q; best = h; }
  }
  c.to = best;
}
function updateCourier(c, dt) {
  c.flash = Math.max(0, c.flash - dt); c.t -= dt;
  if (c.st === "cruise") for (const s of shots) {    // a shot of yours close by, or coming at it: it runs
    const dx = c.x - s.x, dy = c.y - s.y, d = Math.hypot(dx, dy), sp = Math.hypot(s.vx, s.vy) || 1;
    if (d < COURIER.hear || d < COURIER.see && (dx * s.vx + dy * s.vy) / (d * sp) > 0.96) { courierRun(c); break; }
  }
  if (c.st === "cruise" && ship && ship.alive && Math.hypot(c.x - ship.x, c.y - ship.y) < COURIER.shy) courierRun(c);
  if (c.t <= 0 && c.st !== "leave" || clearing) { c.st = "leave"; c.t = 99; }
  if ((c.think -= dt) <= 0) { c.think = c.st === "cruise" ? rnd(0.5, 0.9) : 0.16; courierSteer(c); }
  c.a = Math.atan2(c.vy, c.vx);                      // a pull or a wormhole may have turned it
  const run = c.st !== "cruise", sway = run ? Math.sin(time * 7 + c.ph) * COURIER.weave : 0, turn = COURIER.turn * (run ? 1.7 : 1) * dt;
  const a = c.a + clamp(angTo(c.a, c.to + sway), -turn, turn), v0 = Math.hypot(c.vx, c.vy), v1 = run ? COURIER.top : COURIER.speed;
  const v = v0 + clamp(v1 - v0, -COURIER.accel * dt, COURIER.accel * dt);
  c.a = a; c.vx = Math.cos(a) * v; c.vy = Math.sin(a) * v;
  c.trail.unshift([c.x, c.y]); if (c.trail.length > (run ? 14 : 5)) c.trail.pop();
  c.x += c.vx * dt; c.y += c.vy * dt;
  if (run && Math.random() < dt * 14) particles.push({ x: c.x, y: c.y, vx: -c.vx * 0.2 + rnd(-12, 12), vy: -c.vy * 0.2 + rnd(-12, 12), life: rnd(0.25, 0.6), color: ENEMY_COL.courier[Math.random() < 0.4 ? 2 : 0], tw: rnd(0, 9) });
}
// a shot of yours hits it: cargo breaks loose, a piece for every point of damage, and it runs, or it is down
function hitCourier(c, dmg, bonus) {
  c.hp -= dmg;
  if (c.hp <= 0) { killComet(c, true, true, bonus); return; }
  c.flash = 0.12;
  const n = Math.min(Math.ceil(dmg), c.gems - 1);
  if (n > 0) { c.gems -= n; spillGems(c.x, c.y, n, "courier", 22); }
  explode(c.x, c.y, ENEMY_COL.courier[0], 8, 50); sfx.raiderHit(); courierRun(c);
}
// it is gone (killComet): drop: it leaves the cargo it still has
function killCourier(c, byPlayer, drop, bonus) {
  const x = c.x, y = c.y, C = ENEMY_COL.courier;
  c.x = c.y = -999; c.warn = 0;
  explode(x, y, C[0], 20, 60); explode(x, y, "#ffffff", 8, 30);
  blast(x, y, 11, [C[2], "#8a78c8", C[1]]);
  sfx.enemy();
  if (drop) spillGems(x, y, c.gems + (Math.random() < bonus ? 1 : 0), "courier", 22);
  if (!byPlayer) return;
  popup(x, y - 6, addScore(COURIER.points, "courier")); statKill("courier"); prXP(COURIER.xp);
  medalKill("raider", { x, y }); medal("courier", x, y); pilotEvent("raider");
}

// ---------- drawing ----------
const ICE = { ...PALETTES[0], id: "ice", rock: "#8fa3b8", rockHi: "#eef6ff", rockLo: "#52647a", crater: "#33425a" };   // the comet's own rock colors
// the icy comet: its tail streams away from the suns, bends back a little along its path, and grows and brightens as it flares
function drawSunComet(c) {
  const T = cometTail(c.x, c.y), f = T.flare, sp = Math.hypot(c.vx, c.vy) || 1, bx = -c.vx / sp, by = -c.vy / sp;
  const cols = c.ore ? c.cols : CSUN.cols, L = (CSUN.tail[0] + (CSUN.tail[1] - CSUN.tail[0]) * f) * (c.ore ? 1.2 : 1), step = FINE > 1 ? 0.8 : 1;
  for (let s = L; s > 2; s -= step) {
    const k = s / L, w = 0.7 + k * (2 + 2.2 * f), q = s * k * 0.45, x = c.x + T.ux * s + bx * q, y = c.y + T.uy * s + by * q;
    ctx.fillStyle = cols[Math.min(cols.length - 1, Math.floor(k * cols.length))];
    for (let j = -w; j <= w; j += step) {
      const e = 1 - Math.abs(j) / (w + 0.6), g = 0.62 + 0.38 * Math.sin(s * 0.55 - time * 26 + j * 2.1);   // streamers running down it
      ctx.globalAlpha = (1 - k) * e * g * (0.75 + 0.25 * f);
      pip(x - T.uy * j, y + T.ux * j + TOP, 1);
    }
  }
  const halo = (r, a, col) => {
    ctx.globalAlpha = a;
    if (FINE > 1) fineDisc(c.x, c.y, r, col);
    else { const n = Math.round(r), m = Math.round(r * 0.6), x = Math.round(c.x), y = Math.round(c.y) + TOP; ctx.fillStyle = col; ctx.fillRect(x - n, y - m, 2 * n + 1, 2 * m + 1); ctx.fillRect(x - m, y - n, 2 * m + 1, 2 * n + 1); }
  };
  const g = (c.ore ? 0.13 : 0.08) + 0.07 * f + 0.03 * Math.sin(time * 18);   // its coma, brighter toward the middle
  for (let k = 0; k < 4; k++) halo((c.ore ? 7 : 6) + 4 * f - k * (1 + 0.7 * f), g + k * 0.03, cols[k < 2 ? c.ore ? 3 : 2 : c.ore ? 2 : 1]);
  ctx.globalAlpha = 1;
  drawCentered(rockSprite(8, c.seed, Math.floor(c.spin), ICE, true), c.x, c.y);
  if (c.ore) oreSparks(c);
  if (f > 0.05) {                                    // the side facing the sun boils
    ctx.globalAlpha = Math.min(1, f * 1.4); ctx.fillStyle = "#ffffff";
    const a = Math.atan2(-T.uy, -T.ux);
    for (let k = -3; k <= 3; k++) if (Math.random() < 0.8) pip(c.x + Math.cos(a + k * 0.24) * 3.6, c.y + Math.sin(a + k * 0.24) * 3.6 + TOP, 1);
    ctx.globalAlpha = 1;
  }
}
// the splinter of the neutron star: a needle of white light with a thin tail that keeps the curve it flew
function drawShard(c) {
  const cols = c.ore ? c.cols : CSHARD.cols, n = c.trail.length, sp = Math.hypot(c.vx, c.vy) || 1, fx = c.vx / sp, fy = c.vy / sp;
  for (let i = n - 1; i >= 0; i--) {
    const k = i / n, [x1, y1] = c.trail[i], [x0, y0] = i ? c.trail[i - 1] : [c.x, c.y], m = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.9));
    ctx.fillStyle = cols[Math.min(cols.length - 1, Math.floor(k * cols.length))]; ctx.globalAlpha = 1 - k * 0.85;
    for (let j = 0; j < m; j++) pip(x0 + (x1 - x0) * j / m, y0 + (y1 - y0) * j / m + TOP, k < 0.25 && FINE > 1 ? 1.4 : 1);
  }
  const x = c.x, y = c.y, pulse = 0.5 + 0.5 * Math.sin(time * 22), R = c.ore ? 6 : 4.5;
  ctx.globalAlpha = 0.2 + 0.08 * pulse;
  if (FINE > 1) { fineDisc(x, y, R, cols[c.ore ? 3 : 2]); ctx.globalAlpha = 0.35; fineDisc(x, y, R * 0.62, cols[2]); }
  else { ctx.fillStyle = cols[2]; ctx.fillRect(Math.round(x) - 3, Math.round(y) - 3 + TOP, 7, 7); }
  ctx.globalAlpha = 1;
  for (let s = -4; s <= 4; s += FINE > 1 ? 0.33 : 1) {   // the splinter itself, long and narrow, lit from the left
    const w = 1.5 * (1 - Math.abs(s) / 4.4);
    for (let j = -w; j <= w; j += FINE > 1 ? 0.33 : 1) { ctx.fillStyle = Math.abs(j) > w * 0.55 ? cols[2] : "#ffffff"; ctx.fillRect(snap(x + fx * s - fy * j), snap(y + fy * s + fx * j) + TOP, 1 / FINE, 1 / FINE); }
  }
  const r = 2.5 + 2.5 * pulse;                       // its glint
  if (FINE > 1) fineSparkle(x, y, r, "#ffffff");
  else { const q = Math.round(r) - 1, X = Math.round(x), Y = Math.round(y) + TOP; ctx.fillStyle = "#ffffff"; ctx.fillRect(X - q, Y, 2 * q + 1, 1); ctx.fillRect(X, Y - q, 1, 2 * q + 1); }
  if (c.ore) oreSparks(c);
}
// the chunk of a torn star: one long streak of its plasma, thick and white-hot at the front, thinning through gold to violet behind. The nearer
// the hole, the longer and thinner it is pulled
function drawTorn(c) {
  const cols = c.ore ? c.cols : CTORN.cols, K = CTORN.stretch, H = STARFX.hash, hole = fastStar("torn");
  const near = hole ? clamp(1 - (Math.hypot(c.x - evt.x, c.y - evt.y) - evt.h) / 160, 0, 1) : 0, sp = Math.hypot(c.vx, c.vy) || 1, fx = c.vx / sp, fy = c.vy / sp;
  const P = [[c.x + fx * (3 + 5 * near), c.y + fy * (3 + 5 * near)], [c.x, c.y], ...c.trail.slice(0, Math.round(K[0] + (K[1] - K[0]) * near))], n = P.length - 1, wide = 3.4 - 1.2 * near;
  if (n < 2) return;
  STARFX.add();
  for (let i = 1; i <= n; i++) {                     // its glow
    const k = i / n; ctx.globalAlpha = 0.2 * (1 - k); ctx.strokeStyle = cols[Math.min(cols.length - 1, 1 + Math.floor(k * 4))]; ctx.lineWidth = (wide * 2 + 7) * (1 - k * 0.6);
    ctx.beginPath(); ctx.moveTo(P[i - 1][0], P[i - 1][1] + TOP); ctx.lineTo(P[i][0], P[i][1] + TOP); ctx.stroke();
  }
  for (let i = 0; i < 240; i++) {                    // its plasma: specks that slide back along the curve
    const k = (H(i + c.seed % 97) + time * (0.5 + 0.5 * H(i + 300))) % 1, q = k * n, j = Math.min(n - 1, Math.floor(q)), t = q - j, a = P[j], b = P[j + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, o = (H(i + 600) - 0.5) * 2, w = wide * Math.min(1, 0.35 + q * 0.5) * Math.pow(1 - k, 0.7) * o;
    ctx.globalAlpha = (1 - k * 0.8) * (0.55 + 0.45 * H(i + Math.floor(time * 12)));
    ctx.fillStyle = cols[Math.min(cols.length - 1, Math.floor((k * 0.75 + Math.abs(o) * 0.35) * cols.length))];
    pip(a[0] + dx * t - dy / l * w, a[1] + dy * t + dx / l * w + TOP, k < 0.3 ? 1.33 : 1);
  }
  STARFX.done();
  evGlow(c.x, c.y + TOP, c.ore ? 8 : 6.5, [[0, "#ffffff"], [0.35, cols[1]], [0.6, rgba(cols[2], 0.6)], [1, rgba(cols[3], 0)]], 1, true);
  if (c.ore) oreSparks(c);
}
function drawCourier(c, p) {
  const run = c.st !== "cruise", C = ENEMY_COL.courier, n = c.trail.length;
  for (let i = n - 1; i > 0; i--) {                  // its wake
    const k = i / n; ctx.globalAlpha = (1 - k) * (run ? 0.75 : 0.35); ctx.fillStyle = k < 0.35 ? C[2] : k < 0.7 ? "#b29cf0" : "#58429e";
    pip(c.trail[i][0], c.trail[i][1] + TOP, run && k < 0.5 ? 2 : 1);
  }
  ctx.globalAlpha = c.flash > 0 ? 0.4 : 1;
  drawCentered(shipSprite(p, c.a + Math.PI / 2, null, c.gems >= COURIER.gems ? "courier" : "courier_torn", true), c.x, c.y);
  ctx.globalAlpha = 1;
}
