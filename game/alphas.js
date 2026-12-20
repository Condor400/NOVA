"use strict";
/* NOVA: alphas (b65 mini bosses, from the alien rework doc)
   An alpha is an oversized Vetch that leads one wave halfway between bosses (ENEMY_DATA.alphas: waves 3, 8, 13 ...),
   with the normal aliens still flying. The wave isn't won until it is down.
   THE GYRE (Connor's saucer): a living disc that dogfights you. It flies like your ship (heading, thrust, top speed,
   turn rate) but faster and with a wider turn, works round behind you, and when it has you lined up its rim cores
   spin up (the red tell), it fires a short aimed burst and boosts past. Then it must swing round: that wide turn is
   your window. It ignores your abilities (Connor: it avoids them), steers clear of a black hole's pull and of pulsar
   beams, and a beam that does catch it only scorches it. Tuning: ENEMY_DATA.alphas.gyre (data/enemies.js). */
const ALPHA = ENEMY_DATA.alphas;
let gyre = null, alphaT = 0, alphaVisits = 0;
const isAlphaWave = w => !!ALPHA && w >= ALPHA.fromWave && w % ALPHA.every === ALPHA.at % ALPHA.every && !isBossWave(w);
// at each new wave: does an alpha lead it?
function planAlpha() {
  gyre = null;
  alphaT = state !== "title" && isAlphaWave(wave) ? rnd(ALPHA.delay[0], ALPHA.delay[1]) : 0;
}
const alphaBusy = () => !!gyre || alphaT > 0;
function spawnGyre() {
  const G = ALPHA.gyre, P = entrySpot(), n = ++alphaVisits, hp = G.hp + G.hpStep * Math.floor((wave - ALPHA.fromWave) / ALPHA.every);
  gyre = { x: P.horiz ? P.x - P.dx * 6 : P.x, y: P.y, vx: P.dx * G.top * 0.8, vy: P.dy * G.top * 0.8, hp, max: hp, t: 0, st: "in", stT: 0,
    spin: 0, flash: 0, cool: rnd(G.firstRun[0], G.firstRun[1]), pcool: 0, in: !P.horiz, rage: false, touched: false, n: 0, ft: 0, visit: n };
  codexSee("alpha.gyre");
  bannerText = G.name; bannerText2 = ""; bannerTimer = 1.2; sfx.comet();   // b66 (Connor: more mini, less boss): a short call-out, no boss fanfare
}
function updateAlpha(dt) {
  if (alphaT > 0 && state === "play" && !clearing) { alphaT -= dt; if (alphaT <= 0) spawnGyre(); }
  if (gyre) updateGyre(gyre, dt);
}
const gyreRams = g => g.hp <= g.max * ALPHA.gyre.ramBelow;
const angTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
function updateGyre(g, dt) {
  const G = ALPHA.gyre, live = ship && ship.alive && state === "play";
  g.t += dt; g.stT -= dt;
  if (g.flash > 0) g.flash -= dt;
  if (g.pcool > 0) g.pcool -= dt;
  if (g.cool > 0 && g.st === "stalk") g.cool -= dt;
  const rage = g.rage, sp0 = Math.hypot(g.vx, g.vy), head = sp0 > 1 ? Math.atan2(g.vy, g.vx) : 0;
  g.spin += dt * G.spin * (rage ? G.rageSpin : 1) * (g.st === "tell" ? 3 : 1);
  let top = G.top * (rage ? G.rageTop : 1), turn = G.turn, thrust = 1, want = head;
  const dx = live ? wdx(ship.x - g.x) : 0, dy = live ? wdy(ship.y - g.y) : 0, d = Math.hypot(dx, dy), toShip = Math.atan2(dy, dx);
  const shotSpd = RAID.shotSpeed * G.shotSpeed * SEC().shotSpeed;
  if (g.st === "in") {                                   // flying in: straight onto the field
    want = g.in ? head : Math.atan2(PH / 2 - g.y, FW / 2 - g.x);
    if (g.t > G.enterSecs) g.st = "stalk";
  } else if (!live) {                                    // no ship: it loops lazily
    want = head + 0.8; thrust = 0.6;
  } else if (g.st === "stalk") {                         // work round behind you (where your nose isn't)
    const bx = ship.x - Math.sin(ship.a) * G.behind + ship.vx * G.leadSecs, by = ship.y + Math.cos(ship.a) * G.behind + ship.vy * G.leadSecs;
    // b66 (Connor): it doesn't ram you until it is nearly dead (hp under ramBelow x its max); until then it keeps keepOff px
    if (gyreRams(g)) want = d < G.closeIn ? toShip : Math.atan2(wdy(by - g.y), wdx(bx - g.x));
    else if (d < G.keepOff) want = toShip + Math.PI + clamp(angTo(toShip + Math.PI, head), -1.2, 1.2);   // veer away, keeping its sense of turn
    else want = Math.atan2(wdy(by - g.y), wdx(bx - g.x));
    if (g.cool <= 0 && d < G.range && Math.abs(angTo(head, toShip)) < G.lineUp) {   // lined up: the tell
      g.st = "tell"; g.stT = G.tell; tellSound();
    }
  } else if (g.st === "tell") {                          // rim cores spin up: it eases off and lines up the run
    want = bossAim(g, shotSpd, G.lead); thrust = G.tellThrust;
    if (g.stT <= 0) { g.st = "fire"; g.n = G.burst + (rage ? G.rageBurst : 0); g.ft = 0; }
  } else if (g.st === "fire") {                          // a short aimed burst
    want = bossAim(g, shotSpd, G.lead); g.ft -= dt;
    if (g.ft <= 0 && g.n > 0) {
      g.n--; g.ft = G.burstGap;
      eshots.push({ x: g.x, y: g.y, vx: Math.cos(want) * shotSpd, vy: Math.sin(want) * shotSpd, life: RAID.shotLife * ENEMY_DATA.bossShotLife, k: "gyre" });
      sfx.eshot();
    }
    if (g.n <= 0) { g.st = "boost"; g.stT = G.boostSecs; }
  } else if (g.st === "boost") {                         // boosts straight past you
    top *= G.boostMul; turn *= G.boostTurn;
    if (Math.random() < dt * 50) particles.push({ x: g.x - Math.cos(head) * 8, y: g.y - Math.sin(head) * 8, vx: -g.vx * 0.3, vy: -g.vy * 0.3, life: 0.3, color: Math.random() < 0.5 ? "#ffffff" : ALPHA.gyre.col[0] });
    if (g.stT <= 0) { g.st = "swing"; g.stT = G.swingSecs; }
  } else if (g.st === "swing") {                         // the overshoot: a wide turn back round (your window)
    want = toShip; turn *= G.swingTurn;
    if (g.stT <= 0) { g.st = "stalk"; g.cool = rnd(G.gap[0], G.gap[1]) * (rage ? G.rageGap : 1); }
  }
  // it keeps clear of gravity wells and pulsar beams (Connor)
  const [ax, ay] = gyreAvoid(g, G, dt);
  if (ax || ay) { const w = Math.min(1, Math.hypot(ax, ay)); want = Math.atan2(Math.sin(want) * (1 - w) + ay, Math.cos(want) * (1 - w) + ax); }
  // flight: like your ship, a heading that turns at most turn rad/s and a speed that eases toward top
  const h = head + clamp(angTo(head, want), -turn * dt, turn * dt);
  const sp = sp0 + clamp(top * thrust - sp0, -G.brake * dt, G.accel * dt);
  g.vx = Math.cos(h) * sp; g.vy = Math.sin(h) * sp;
  g.x += g.vx * dt; g.y += g.vy * dt;
  if (!g.in && g.x > 0 && g.x < FW && g.y > 0 && g.y < PH) g.in = true;
  if (g.in) { g.x = wrapX(g.x); g.y = wrapY(g.y); }
  // ramming you hurts (it shrugs it off and bounces clear), but only once it is desperate (b66)
  if (live && g.in && gyreRams(g) && g.t > G.enterSecs && ship.inv <= 0 && !paths && !novaShield() && ship.warping <= 0 && wdist(g.x, g.y, ship.x, ship.y) < G.r + shipR() - 1) {
    const a = Math.atan2(wdy(g.y - ship.y), wdx(g.x - ship.x));
    g.vx = Math.cos(a) * sp; g.vy = Math.sin(a) * sp;
    hurt("gyre");
  }
}
// a push away from the black hole's pull and from pulsar beams; a live beam that catches it scorches it
function gyreAvoid(g, G, dt) {
  let ax = 0, ay = 0;
  for (const v of evRuns()) {
    if (v.won) continue;
    if (v.id === "blackhole") {
      const R = v.R * G.holeAvoid, dx = wdx(g.x - v.x), dy = wdy(g.y - v.y), d = Math.hypot(dx, dy) || 0.01;
      if (d < R) { const k = (1 - d / R) * 2.5; ax += dx / d * k; ay += dy / d * k; }
    } else if (v.id === "pulsar" && (v.ph === "warn" || v.ph === "on")) {
      const W = v.E.beamW / 2;
      for (let k = 0; k < 2; k++) {
        const a = v.a + k * Math.PI, bx = Math.cos(a), by = Math.sin(a), q = onRay(v.x, v.y, bx, by, g.x, g.y);
        if (q.t <= 0 || q.t > (v.len[k] || 0) + G.r) continue;
        if (q.d < W + G.r + G.beamAvoid) {               // sidestep away from the beam's line
          const side = Math.sign(bx * wdy(g.y - v.y) - by * wdx(g.x - v.x)) || 1, k2 = (1 - q.d / (W + G.r + G.beamAvoid)) * 2;
          ax += -by * side * k2; ay += bx * side * k2;
        }
        if (v.ph === "on" && q.d < W + G.r && g.pcool <= 0) {   // caught: scorched, not destroyed
          g.pcool = G.pulsarCool; spark(g.x, g.y, "#bff4ff", 10, 50); gyreDamage(g, G.pulsarDmg, false);
        }
      }
    }
  }
  return [ax, ay];
}
// a player shot (or orbiter shot) vs the Gyre; ability bolts pass by it (it avoids abilities). true if it hit.
function gyreShot(s, W, T, chg) {
  const g = gyre;
  if (!g || !g.in || s.ab || wdist(s.x, s.y, g.x, g.y) >= ALPHA.gyre.r + 1 + (s.pad || 0)) return false;
  if (s.burst) sigBoom(s);
  if (T && T.splash) splashAt(s.x, s.y, T.splash, chg, null, T);
  const dmg = (s.dmg || 1) + gunBonus(W, s.l0 ? s.l0 - s.life : 0, true);
  s.life = 0;
  gyreDamage(g, dmg, chg);
  return true;
}
function gyreDamage(g, dmg, chg) {
  const G = ALPHA.gyre;
  g.hp -= dmg; g.flash = 0.1; sfx.raiderHit();
  if (!g.rage && g.hp <= g.max / 2 && g.hp > 0) {         // phase 2: it spins faster and its runs come quicker
    g.rage = true; explode(g.x, g.y, "#ffffff", 16, 50);
    bannerText = "IT SPINS FASTER"; bannerText2 = ""; bannerTimer = 1.2;
  }
  if (g.hp <= 0) killGyre(g, chg);
}
function killGyre(g, chg = true) {
  const G = ALPHA.gyre, pts = G.points * g.visit;
  for (let k = 0; k < 3; k++) explode(g.x + rnd(-6, 6), g.y + rnd(-3, 3), k % 2 ? "#ffffff" : G.col[0], 22, 65);
  for (let k = 0; k < G.gems; k++) gems.push({ x: wrapX(g.x + rnd(-8, 8)), y: wrapY(g.y + rnd(-4, 4)), vx: rnd(-25, 25), vy: rnd(-25, 25), life: gemLife() + ENEMY_DATA.bossGemLife });
  popup(g.x, g.y - 8, addScore(pts, "alpha")); statKill("gyre"); statPower("gyre down"); prXP(G.xp);
  if (chg) chargeSlot1(CFG.charge.boss);
  if (!g.touched) medal("gyre", g.x, g.y);
  popup(g.x, g.y - 16, "GYRE DOWN"); sfx.big();   // b66: a kill callout, not a boss banner
  gyre = null;
}
// a hit on your ship while the Gyre flies spoils its medal
function alphaHurt() { if (gyre) gyre.touched = true; }
function drawGyre() {
  const g = gyre;
  if (!g) return;
  const G = ALPHA.gyre;
  for (const ox of [0, -FW, FW]) for (const oy of [0, -PH, PH]) {
    const x = g.x + ox, y = g.y + oy;
    if (x < -14 || x > FW + 14 || y < -10 || y > PH + 10) continue;
    gyreBody(g, G, x, y);
  }
  if (g.st === "tell") drawTell(g.x, g.y, G.r, 1 - g.stT / G.tell);
  // b66 (Connor: more mini, less boss): no boss hull bar; a small one under it while it is hurt
  if (g.hp < g.max && state !== "title") {
    const w = 14, x = Math.round(g.x - w / 2), y = Math.round(g.y + G.r * 0.45 + 4) + TOP;
    ctx.fillStyle = "#333333"; ctx.fillRect(x, y, w, 1);
    ctx.fillStyle = gyreRams(g) ? "#ff3048" : G.col[0]; ctx.fillRect(x, y, Math.round(w * clamp(g.hp / g.max, 0, 1)), 1);
  }
}
// the saucer: a chitin disc seen at a tilt, a ring of glowing cores spinning round its rim, a dome on top
function gyreBody(g, G, x, y) {
  const C = G.col, rx = G.r + 1, ry = Math.round(G.r * 0.45), cy = Math.round(y) + TOP, cx = Math.round(x), hit = g.flash > 0;
  ctx.fillStyle = hit ? "#ffffff" : "#2c2350";                  // the disc
  for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.5)) ** 2)); ctx.fillRect(cx - w, cy + j, w * 2 + 1, 1); }
  ctx.fillStyle = hit ? "#ffffff" : "#cbb8ff";                  // its light rim (dark art vanishes in space)
  for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; ctx.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), 1, 1); }
  ctx.fillStyle = hit ? "#ffffff" : "#6a54a8";                  // the dome
  ctx.fillRect(cx - 2, cy - ry - 1, 5, 2); ctx.fillRect(cx - 1, cy - ry - 2, 3, 1);
  ctx.fillStyle = hivePulse > 0.3 ? "#ffffff" : C[2]; ctx.fillRect(cx - 1, cy - ry - 1, 3, 1);
  const n = G.cores, tell = g.st === "tell", on = Math.floor(time * 16) % 2;
  for (let k = 0; k < n; k++) {                                 // rim cores, the near half bright
    const a = g.spin + k / n * Math.PI * 2, s = Math.sin(a), px = Math.round(cx + Math.cos(a) * (rx - 1)), py = Math.round(cy + s * (ry - 0.5));
    ctx.globalAlpha = s > 0 ? 1 : 0.45;
    ctx.fillStyle = tell ? (on ? "#ffffff" : "#ff3048") : g.rage && on ? "#ffffff" : C[0];
    ctx.fillRect(px, py, s > 0 ? 2 : 1, 1);
  }
  ctx.globalAlpha = 1;
}
