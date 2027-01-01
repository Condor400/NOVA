"use strict";
/* NOVA: combat and scoring
   Shots, iridium, collisions, scoring, effects, life and death. */

// ---------- shots, iridium & collisions ----------
function moveShots(list, dt) {
  for (const s of list) {
    if(s.life<=0)continue;
    const elapsed=Math.min(dt,s.life);
    const sk = (s.c && s.c.seek) || (s.w && s.w.seek);   // b53: a gun's own seek (slow guns) covers its normal shots, and its signature shot unless that has one
    if (sk) {
      seekShot(s, sk, elapsed);
    }
    const travel=projectileTravel(s,elapsed);
    if(sk?.afterPx!=null)s.seekTravel=(s.seekTravel||0)+Math.hypot(s.vx,s.vy)*travel;
    const nx = s.x + s.vx * travel, ny = s.y + s.vy * travel;
    if(s.g && PHYS.projectiles.drag>0){const decay=Math.exp(-PHYS.projectiles.drag*(s.dragMul??1)*elapsed);s.vx*=decay;s.vy*=decay;}
    s.x = wrapX(nx); s.y = wrapY(ny);
    s.life -= dt;
    if (s.c && s.c.toEdge && !s.edged && !s.home) toEdgeShot(s, dt, nx < 0 || nx >= FW || ny < 0 || ny >= PH);

    if (s.nvFx && s.life > 0) novaAfterTrail(s, dt);   // the Nova Bolt's afterimage (game/sigfx.js)
    if (s.fx && s.life > 0) sigTrail(s, dt);          // signature shot trails (game/sigfx.js)
  }
  return list.filter(s => s.life > 0);
}
// a toEdge shot (a signature bolt; not a portal bolt): it always gets to the screen edge, also when seeking has
// turned it since it was fired. b86 (Connor: no camping by an edge and shooting through): its first wrap
// leaves it CFG.edgeWrapKeep of the life it has left. l0 moves along, so l0 - life stays the time it has flown.
function toEdgeShot(s, dt, wrapped) {
  let d = 0;
  if (wrapped) { s.edged = 1; d = -Math.max(0, s.life) * (1 - CFG.edgeWrapKeep); }
  else if (s.life <= 0 && s.life + dt > 0 && (s.edgeAdds | 0) < 3) {   // ran out this step (not used up by a hit); at most 3 times, so a circling bolt can't fly forever
    s.edgeAdds = (s.edgeAdds | 0) + 1; d = edgeSecs(s.x, s.y, s.vx, s.vy) + 0.02 - s.life;
  }
  s.life += d; if (s.l0) s.l0 += d;
}
// what a seeking shot turns toward: the nearest raider, Flitter, comet, mini boss or big elite (and the boss, if
// asked) within range px of the shot, center to center. null: nothing, it flies straight. turn: x the shot's own turn
// rate. edge: px from the shot to where the target can be hit, not to its center, so a boss is "close" at its hull.
// A shot already flying at a mini boss isn't pulled off it by something farther off its line (CFG.alphaSeek).
function seekTarget(s, range, bossToo) {
  let best = null, bd = range;
  const look = (x, y, r) => { const d = wdist(s.x, s.y, x, y); if (d < bd) { bd = d; best = { x, y, turn: 1, edge: d - r }; } };
  for (const e of raiders) if (raiderSafe(e)) look(e.x, wrapY(e.y), enemyRadius(e));
  for (const f of flitters) if (!f.dead) look(f.x, f.y, CFG.hits.flitterShot);
  for (const c of comets) if (cometOn(c)) look(c.x, c.y, CFG.hits.cometShot);
  if (bossToo && boss && boss.entered && !boss.ghost) {
    const D = bossDef(), d = wdist(s.x, s.y, boss.x, boss.y);
    look(boss.x, boss.y, d - Math.hypot(Math.max(0, Math.abs(wdx(s.x - boss.x)) - D.w / 2), Math.max(0, Math.abs(wdy(s.y - boss.y)) - D.h / 2)));   // a boss is hit as a box (bossRect)
  }
  const K = CFG.alphaSeek, sp = Math.hypot(s.vx, s.vy) || 1, cur = Math.atan2(s.vy, s.vx);
  const off = (x, y) => Math.abs(angTo(cur, Math.atan2(wdy(y - s.y), wdx(x - s.x))));
  for (const g of alphaList()) {
    if (!alphaSolid(g)) continue;
    const d = wdist(s.x, s.y, g.x, g.y);
    let x = g.x, y = g.y;                            // where it will be when the shot gets there: a shot fired ahead of it counts as aimed at it
    for (let i = 0; i < 4; i++) { const t = Math.min(wdist(s.x, s.y, x, y) / sp, s.life); x = g.x + g.vx * t; y = g.y + g.vy * t; }
    const o = off(x, y), aimed = o < K.hold && d < sp * s.life;
    if (d < range && (d < bd || aimed && o < off(best.x, best.y))) { bd = d; best = { x: g.x, y: g.y, turn: K.turn, edge: d - alphaShotR(g.D) }; }
    else if (aimed && best && o < off(best.x, best.y)) { best = null; break; }   // still out of range: it just isn't pulled away
  }
  return best;
}
// turnPer100: degrees per 100 px of actual travel. Legacy turn is rad/s.
// afterPx: path length before steering; legacy after is seconds. Close turn replaces the normal turn.
function seekShot(s, k, dt, bossToo = true) {
  if (k.afterPx == null && k.after && s.l0 && s.l0 - s.life < k.after) return;
  let sp, steerDt = dt;
  if (k.afterPx != null) {
    sp = Math.hypot(s.vx, s.vy);
    steerDt = sp > 0 ? Math.min(dt, Math.max(0, ((s.seekTravel || 0) + sp * dt - k.afterPx) / sp)) : 0;
    if (!(steerDt > 0)) return;
  }
  const T = seekTarget(s, k.range, bossToo);
  if (!T) return;
  if (sp == null) sp = Math.hypot(s.vx, s.vy);
  const cur = Math.atan2(s.vy, s.vx), K = k.near && T.edge < k.near.range ? k.near : k;
  const rate = K.turnPer100 != null ? K.turnPer100 * Math.PI / 180 * sp / 100 : K.turn;
  const most = rate * T.turn * steerDt;
  const a = cur + clamp(angTo(cur, Math.atan2(wdy(T.y - s.y), wdx(T.x - s.x))), -most, most);
  s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp;
}
function hitRock(x, y, pad, skip) {
  for (let i = 0; i < rocks.length; i++) {
    const r = rocks[i];
    if (skip && skip.has(r)) continue;             // a piercing bolt leaves the pieces of what it just broke alone
    if (wdist(x, y, r.x, r.y) < ROCK_SIZES[r.size] / 2 - 1 + pad) return i;
  }
  return -1;
}
// A hit on the ship: Last Light periodically cancels one hit.
// the shield takes a hit, on the ship or on one of its orbiters: ship and orbiters are then safe for a moment
function breakShield(cause) {
  guardUp = false; ship.inv = Math.max(ship.inv, PLR.shieldInvulnSecs); ship.orbSafe = time + PLR.shieldInvulnSecs; statPower("bulwark shield"); statShieldBroken(guardSrc); statSaved("shield", cause);
  explode(ship.x, ship.y, pal().plHi, 16, 45); shipSfx("hit"); popup(ship.x, ship.y - 10, "SHIELD");
}
// can nothing touch the orbiters now? While the shield is up they are as safe as the ship is
const orbitersSafe = () => time < (ship.orbSafe || 0) || guardUp && ship.inv > 0;
function hurt(cause) {
  alphaHurt();                                       // b65: a hit while an alpha flies spoils its no-hit medal
  if (guardUp) {                                     // Bulwark: its shield takes the first hit each wave
    breakShield(cause);
    return;
  }
  const ll = S().lastLight;
  if (ll > 0 && lastLightTimer <= 0) {
    lastUsed = true; lastLightTimer = ll; ship.inv = PLR.lastLightInvulnSecs; statPower("last light"); statLastLight(); statSaved("last light", cause);
    explode(ship.x, ship.y, PLAYER_COL, 20, 50); sfx.lucky(); medal("secondwind");
    popup(ship.x, ship.y - 10, "LAST LIGHT");
    return;
  }
  killShip(cause);
}
// the ship picks up iridium (also: what is left, swept up when you take a path). In code it is still called a gem
// swept: taken aboard on the way out of a sector (sweepLoot in game/paths.js), which tells about the parts itself
function collectGem(g, swept) {
  const st = S();
  if (g.crate) {                                     // b41: a salvage crate: a ship part for the purse (game/economy.js)
    g.life = 0; g.got = 1;
    carryPart(g.crate);
    if (!swept) partToast([g.crate]);
    explode(g.x, g.y, "#ffd23a", 14, 40); sfx.crate(); statPower("salvage crate");
    return;
  }
  if (g.core) { g.life = 0; g.got = 1; explode(g.x, g.y, CORE_COL, 14, 45); takeCore(); return; }
  g.life = 0; g.got = 1; popup(g.x, g.y - 6, addScore(gemPoints(), "gem")); statPower("gem"); sfx.gem(); achCount("gems", CFG.achievementGoals.gems, "gems");
  medalGem(); gemGot(g.src);
  // points and the currency (into the purse), and it brings back gemOrbiter of the orbiters the ship lost this
  // sector
  for (let k = 0; k < st.gemOrbiter && restoreOrbiter(); k++);
  explode(g.x, g.y, pal().gem, 8, 30);
}
// extra damage from the main gun's traits: TWIN LASER point blank, REPEATER vs bosses and elites (a shot marked plain, never)
function gunBonus(W, flew, heavy) {
  if (!W) return 0;
  return (W.closeDmg && flew < W.closeSecs ? W.closeDmg : 0) + (W.heavyDmg && heavy ? W.heavyDmg : 0);
}
// what a shot splashes with: its signature bolt's numbers, or for a normal round its gun's (NOVA CANNON). null: no splash
// (a bolt with only a push has one too, that hurts nothing)
const shotSplash = (W, T) => { const B = T || W; return B && (B.splash || B.push) ? B : null; };
// a splash (FLAK SHELL; b54 also OVERCHARGED RAIL and CORE DRILL, charged.splash px in data/config/weapons.js): medium meteors
// within r break, raiders within r (except the one it hit) take 1 damage. T: the signature shot, for its look; spare: a Set of meteors it leaves alone
function splashAt(x, y, r, skip, T, spare) {
  if (T && T.kin) { playSound(T.kinetic.sound); addShake(T.kinetic.shake || 0); }
  if (T && T.well) { startWell(x, y, r, skip, T); return; }
  if (T && T.ring) { startMagRing(x, y, r, skip, T); return; }
  if (T && T.push) pushRing(x, y, r, T);
  if (!r) { pushAround(x, y, r, T); return; }
  const fx = T && T.fx || "flakShell";
  if (fx !== "flakShell" && !(["novaPlasma", "novaBolt", "thunderbird", "kineticRound"].includes(fx) && sigOn(fx))) { explode(x, y, T.burst || "#ffffff", 8, r * 3.5); explode(x, y, "#ffffff", 4, r * 2); }   // b54: a quick burst out to its reach
  else if (!sigOn(fx)) { explode(x, y, "#ff7a2a", 14, 70); explode(x, y, "#ffffff", 6, 40); }   // else its own explosion (game/sigfx.js)
  splashHits(x, y, r, skip, spare);
  pushAround(x, y, r, T);
}
// a kinetic bolt (charged.kinetic) also goes off on what other bolts just shoot down: larvae and fast meteors
function kineticHit(s) {
  if (!s.c || !s.c.kin) return;
  sigBoom(s); splashAt(s.x, s.y, s.c.splash, null, s.c);
}
function splashHits(x, y, r, skip, spare) {
  for (let i = rocks.length - 1; i >= 0; i--) {
    const k = rocks[i];
    if (k && k.size === MID && !k.iron && !(spare && spare.has(k)) && wdist(x, y, k.x, k.y) < r) scoreBreak(i, 0, 0);
  }
  for (const e of raiders.slice()) {
    if (e === skip || !raiderSafe(e) || wdist(x, y, e.x, e.y) >= r + enemyRadius(e)) continue;
    if (--e.hp > 0) { e.flash = 0.1; continue; }
    killEnemy(e, true);
  }
}
// WELLS (charged.well): a signature bolt's pull. It draws in medium meteors and aliens, then the splash goes off. The Harbinger's
// COLLAPSE BOLT leaves a black hole that holds them; a NOVA BOLT gives one short, hard tug at every hit and flies on
let wells = [];
function startWell(x, y, R, skip, T) {
  if (wells.length >= T.well.most) popWell(wells.shift());
  wells.push({ x, y, R, t: T.well.secs, T, skip, use: abCtx });              // use: the ally whose bolt it was, so its kills are the ally's
  sigWell(x, y, T);
  playSound(T.well.sound);
}
function wellPull(o, w, dt) {
  const G = w.T.well, dx = wdx(w.x - o.x), dy = wdy(w.y - wrapY(o.y)), d = Math.hypot(dx, dy);
  if (d > G.reach || d < 1) return;
  const step = Math.min(d, G.pull * (1 - 0.5 * d / G.reach) * dt), nx = wrapX(o.x + dx / d * step), ny = o.y + dy / d * step;
  if (ship && ship.alive) {                          // never onto your ship: it stops short of it
    const was = wdist(o.x, wrapY(o.y), ship.x, ship.y), now = wdist(nx, wrapY(ny), ship.x, ship.y);
    if (now < was && now < CFG.hits.wellClear) return;
  }
  o.x = nx; o.y = ny;
}
function popWell(w) {
  statBy = w.use ? "" : "sig"; abCtx = w.use;
  sigWellPop(w.x, w.y, w.R, w.T);
  playSound(w.T.well.pop);
  if (w.R) splashHits(w.x, w.y, w.R, w.skip);
  pushAround(w.x, w.y, w.R, w.T);
  statBy = ""; abCtx = null;
}
function updateWells(dt) {
  const done = [];
  for (const w of wells) {
    for (const k of rocks) if (k.size === MID && !k.iron && !k.meal) wellPull(k, w, dt);
    for (const e of raiders) if (raiderSafe(e) && !e.relay && !e.pylon && !e.escort) wellPull(e, w, dt);
    if ((w.t -= dt) <= 0) done.push(w);
  }
  if (!done.length) return;
  wells = wells.filter(w => w.t > 0);
  for (const w of done) popWell(w);
}
// KNOCKBACK (charged.push): a heavy bolt throws back the meteors and aliens round its hit that it doesn't kill. Never a boss, its
// parts or a mini boss, and never toward your ship. pushes: what is still sliding, thing -> { vx, vy, t, by }; a new push replaces the old
let pushes = new Map();
const pushReach = (T, R) => Math.max(R || 0, T && T.push ? T.pushReach || 0 : 0);
const pushable = o => o.kind ? !o.relay && !o.pylon && !o.escort && o.hp > 0 : !o.meal && !(o.free > 0 || o.spat > 0 || o.hurl > 0);   // not a meteor something is holding or throwing
function pushAround(x, y, R, T) {
  if (!T || !T.push) return;
  const far = pushReach(T, R);
  for (const k of rocks) if (wdist(x, y, k.x, k.y) - ROCK_SIZES[k.size] / 2 < far) pushOff(k, x, y, T.push);
  for (const e of raiders) if (raiderSafe(e) && wdist(x, y, e.x, e.y) < far + enemyRadius(e)) pushOff(e, x, y, T.push);
}
// throws o px away from (x, y); a big meteor goes less far (MET.pushShare)
function pushOff(o, x, y, px) {
  if (!pushable(o)) return;
  const dx = wdx(o.x - x), dy = wdy(wrapY(o.y) - y), d = Math.hypot(dx, dy) || 1, v = 2 * px * (o.kind ? 1 : MET.pushShare[o.size]) / CFG.pushSecs;   // it eases off to 0
  let vx = dx / d * v, vy = dy / d * v;
  if (ship && ship.alive) {                          // never toward your ship: that part of the push is taken out
    const sx = wdx(ship.x - o.x), sy = wdy(ship.y - wrapY(o.y)), sd = Math.hypot(sx, sy) || 1, to = Math.max(0, (vx * sx + vy * sy) / sd);
    vx -= sx / sd * to; vy -= sy / sd * to;
  }
  if (o.kind) {                                      // it loses its speed and its attack: no shot while it slides, and a Ravager's lunge is off
    o.vx *= 0.3; o.vy *= 0.3; o.shoot = Math.max(o.shoot || 0, CFG.pushSecs);
    const L = (raiderDef(o.kind).move || {}).lunge, mv = o.mv;
    if (L && mv && (mv.ltell > 0 || mv.lunge > 0)) { mv.ltell = mv.lunge = 0; mv.feint = false; o.tell = false; mv.lcool = rnd(L.cool[0], L.cool[1]); }
  }
  pushes.set(o, { vx, vy, t: CFG.pushSecs, by: statBy });
}
function updatePushes(dt) {
  for (const [o, q] of pushes) {
    const k = q.t / CFG.pushSecs; q.t -= dt;
    if (q.t <= 0 || !(o.kind ? raiders : rocks).includes(o)) { pushes.delete(o); continue; }
    o.x = wrapX(o.x + q.vx * k * dt); o.y = o.kind ? o.y + q.vy * k * dt : wrapY(o.y + q.vy * k * dt);
  }
}
// MAGNETIC RINGS (charged.ring, the Aegis's MAGNETAR BURST): a splash that runs outward, and its push with it: it hurts as far
// as its splash, then only pushes
let magRings = [];
function startMagRing(x, y, R, skip, T) {
  magRings.push({ x, y, R, r: 0, T, skip, use: abCtx, hit: new Set() });     // use: the ally whose bolt it was, so its kills are the ally's
  playSound(T.ring.sound);
}
function updateMagRings(dt) {
  for (const m of magRings) {
    const far = pushReach(m.T, m.R), px = m.T.push || 0;
    m.r = Math.min(far, m.r + m.R / m.T.ring.secs * dt); m.done = m.r >= far;
    statBy = m.use ? "" : "sig"; abCtx = m.use;
    for (const k of rocks.slice()) {
      const i = rocks.indexOf(k);
      if (i < 0 || k.meal || m.hit.has(k) || wdist(m.x, m.y, k.x, k.y) - ROCK_SIZES[k.size] / 2 >= m.r) continue;
      m.hit.add(k);
      if (k.size === MID && !k.iron && wdist(m.x, m.y, k.x, k.y) - ROCK_SIZES[MID] / 2 < m.R) scoreBreak(i, 0, 0); else if (px) pushOff(k, m.x, m.y, px);
    }
    for (const e of raiders.slice()) {
      if (m.hit.has(e) || !raiderSafe(e) || wdist(m.x, m.y, e.x, e.y) >= m.r + enemyRadius(e)) continue;
      m.hit.add(e);
      if (e !== m.skip && wdist(m.x, m.y, e.x, e.y) < m.R + enemyRadius(e)) { if (--e.hp <= 0) { killEnemy(e, true); continue; } e.flash = 0.1; }
      if (px) pushOff(e, m.x, m.y, px);
    }
    statBy = ""; abCtx = null;
  }
  magRings = magRings.filter(m => !m.done);
}
// KINETIC PLATING: does meteor i break on the ship and its orbiters without harm? Medium ones do
const platingBreaks = i => S().plating > 0 && rocks[i].size === MID;
function platingHit(x, y) { explode(x, y, "#ffd23a", 5, 45); explode(x, y, "#ffffff", 3, 30); }
function collide() {
  // player shots (yours and a Breaker's sparks) vs meteors, raiders and Flitters
  // (checked in small steps so fast shots never skip)
  const st = S(), pierce = st.pierce > 0, shot0 = shots;
  for (const s of shots) {
    if (s.life <= 0) continue;
    statBy = s.g ? (s.c ? "sig" : "gun") : s.sp ? "spark" : s.o && !s.wm ? "orb" : "";   // run stats: whose shot it is ("": the ability in s.use)
    abCtx = s.use || null;                             // an ability bolt (s.use): its kills count for that use's medals
    const i = hitRock(s.x, s.y, 1 + (s.pad || 0), s.skip);   // pad: a NOVA BOLT's bigger hit size
    const W = s.w, T = s.c, B = shotSplash(W, T);   // T: a signature shot's own numbers (weapons[].charged)              // W: the main gun's traits
    if (i >= 0 && rocks[i].meal) { mawFeed(rocks[i], s); s.life = 0; continue; }   // b23: the Maw's meal: shots drive it into the mouth
    if (i >= 0 && (!s.so || rocks[i].size === MID)) {
      if (chipRock(i)) { s.life = 0; continue; }       // an iron meteor takes more than one hit
      s.hit = 1;
      const n0 = rocks.length - 1;                     // the pieces land at the end of the list
      const sz = scoreBreak(i, s.vx, s.vy);
      const crum = T && T.crumble != null ? T.crumble : W && W.crumble;
      if (crum && rocks.length > n0 && Math.random() < crum) scoreBreak(n0, 0, 0);   // MINING LASER: a piece crumbles too
      if (s.burst) sigBoom(s);   // signature shot impact: its own explosion (game/sigfx.js)
      if (B) { splashAt(s.x, s.y, B.splash, null, B, T ? null : new Set(rocks.slice(Math.max(0, n0)))); if (T && !(s.pr > 0)) { s.life = 0; continue; } }   // splash; b54: a piercing shot (Rail, Drill) flies on
      if (s.pr > 0) { s.pr--; s.skip = s.skip || new Set(); for (const k of rocks.slice(Math.max(0, n0))) s.skip.add(k); continue; }   // ACCELERATOR: flies on
      if (!(sz === MID && pierce && !s.o)) s.life = 0;   // pierce stat (boons): shots go through medium meteors
      continue;
    }
    const e = raiders.find(e => raiderSafe(e) && wdist(s.x, s.y, e.x, e.y) < enemyRadius(e) + 1 + (s.pad || 0));
    if (e) {
      s.hit = 1; sigHit(s);
      const flew = s.l0 ? s.l0 - s.life : 0;
      e.hp -= ((s.dmg || 1) + gunBonus(W, flew, !!e.elite && !s.plain)) * beaconWeak("alien", e.x, e.y, enemyRadius(e));
      if (s.burst) sigBoom(s);  // signature shot impact
      if (B) {                             // splash; b54: a piercing shot that kills flies on
        splashAt(s.x, s.y, B.splash, e, B);
        if (e.hp > 0) { s.life = 0; e.flash = 0.1; sfx.raiderHit(); continue; }
        if (s.pr > 0) s.pr--; else s.life = 0;
        killEnemy(e, true); continue;
      }
      if (e.hp > 0) { s.life = 0; e.flash = 0.1; sfx.raiderHit(); continue; }
      if (s.l0 && !s.o && !s.ab && s.life <= s.l0 * (1 - PILOT.longShot) + 1e-9) medal("longshot", e.x, e.y);   // the shot flew most of its range
      if (s.thru) medal("portal", e.x, e.y);           // b38: it came out of a wormhole
      if (s.pr > 0) s.pr--; else s.life = 0;           // ACCELERATOR: a kill doesn't stop it
      killEnemy(e, true); continue;
    }
    if (alphaShot(s, W, T)) { sigHit(s); continue; }            // b65/b70: the alpha (game/alphas.js); b87: ability bolts hit the Gyre
    if (bossRect(s.x, s.y, 1 + (s.pad || 0))) {
      if (s.cap && s.cap.n >= s.cap.max && boss.entered) { s.life = 0; explode(s.x, s.y, "#8a8aa0", 2, 20); continue; }   // an ability's spent bolts (s.cap) fizzle on the hull
      if (hitBoss((s.dmg || 1) + gunBonus(W, s.l0 ? s.l0 - s.life : 0, !s.plain), s.x, s.y)) { sigHit(s); if (s.cap) s.cap.n++; if (s.burst) sigBoom(s); if (B) splashAt(s.x, s.y, B.splash, null, B); s.life = 0; continue; }
    }
    const c = comets.find(c => cometOn(c) && Math.hypot(s.x - c.x, s.y - c.y) < CFG.hits.cometShot);
    const more = (T && T.gemBonus) || (W && W.gemBonus) || 0;   // MINING LASER and its CORE DRILL: more iridium
    if (c && c.courier) { sigHit(s); hitCourier(c, s.dmg || 1, more); kineticHit(s); s.life = 0; continue; }
    if (c) { killComet(c, true, true, more);
      kineticHit(s);
      s.life = 0; continue; }
    if (evShot(s)) { s.life = 0; continue; }           // b38: a derelict's containers and hull (game/events.js)
    const m = mines.find(m => m.t < MINE_LIFE && wdist(s.x, s.y, m.x, m.y) < 3);
    if (m) { killMine(m, true); s.life = 0; continue; }
    for (const f of flitters) if (flitHit(f, s.x, s.y, CFG.hits.flitterShot)) { sigHit(s); killFlitter(f, true); kineticHit(s); s.life = 0; break; }
  }
  statBy = ""; abCtx = null;
  let landed = 0;                                    // run stats: main-gun shots that hit something
  for (const s of shot0) if (s.life <= 0 && s.g) landed++;   // (a kill can swap the shots list mid-loop)
  if (landed) statShotHit(landed);
  for (const s of shot0) if (s.g && !s.hitN && (s.hit || s.life <= 0)) { s.hitN = 1; statGunHit(!!s.c); }   // each shot once, piercing ones at their first hit
  shots = shots.filter(s => s.life > 0);

  // raider shots break meteors too (no points)
  for (const s of eshots) {
    if (evEshot(s)) { s.life = 0; continue; }          // b38: a derelict's hull is cover
    const i = hitRock(s.x, s.y, 0);
    if (i >= 0 && rocks[i].meal) continue;            // the Maw's own shots pass through its meal
    if (i >= 0) { if (!chipRock(i, 1)) breakRock(i, s.vx, s.vy); s.life = 0; }
  }
  eshots = eshots.filter(s => s.life > 0);

  // raider vs meteor (a Lancer mid-dash smashes through)
  for (const e of raiders.slice()) {
    if (!raiderSafe(e) || e.x < 0 || e.x > FW || e.relay || e.pylon) continue;   // relays fly in the Harrow's shield; pylons stay put
    const i = hitRock(e.x, wrapY(e.y), enemyRadius(e) - 2);
    if (i >= 0) { breakRock(i, e.vx, e.vy); if (e.dash <= 0) { const q = pushes.get(e); statBy = q ? q.by : ""; killEnemy(e, !!q); statBy = ""; } }   // knocked into it by your bolt: your kill
  }
  // a comet smashes through meteors, raiders and Flitters (no points); a big meteor stops it
  for (const c of comets) if (cometOn(c) && !c.courier) cometSmash(c);
  comets = comets.filter(c => c.x > -100);
  mines = mines.filter(m => m.t < MINE_LIFE);
  // Flitters that fly into a meteor are gone (no points)
  for (const f of flitters) if (!f.dead && f.age > FLIT_SAFE && hitRock(f.x, f.y, 1) >= 0) killFlitter(f, false);

  if (!ship || !ship.alive || ship.warping > 0) return;
  // iridium and ship parts
  for (const g of gems) {
    if (wdist(ship.x, ship.y, g.x, g.y) < st.gemPickup) collectGem(g);
  }
  gems = gems.filter(g => g.life > 0);

  // orbiters take a hit for you: a meteor or an alien shot that touches one breaks the ship's shield, or destroys
  // the orbiter when the shield is down (larvae just pop)
  // (not during a Nova Pulse: the ship and its drones are covered until the blast is over)
  if (!novaShield()) for (let k = orbiters.length - 1; k >= 0; k--) {
    const p = orbPos(k);
    const safe = orbitersSafe(), i = safe ? -1 : hitRock(p.x, p.y, ORB.hit.rock);
    if (i >= 0) { const hold = platingBreaks(i); statBy = "orb"; scoreBreak(i, 0, 0); statBy = ""; if (hold) platingHit(p.x, p.y); else if (guardUp) breakShield("meteor on orbiter"); else loseOrbiter(k, p, "meteor"); continue; }
    const s = !safe && eshots.find(s => s.life > 0 && wdist(p.x, p.y, s.x, s.y) < ORB.hit.shot);
    if (s) { s.life = 0; if (guardUp) breakShield("shot on orbiter"); else loseOrbiter(k, p, "shot"); continue; }
    const f = flitters.find(f => flitHit(f, p.x, p.y, ORB.hit.flitter));
    if (f) { statBy = "orb"; killFlitter(f, true); statBy = ""; }   // b62 (Connor): larvae are harmless, a drone just pops them
  }
  eshots = eshots.filter(s => s.life > 0);

  statBy = "ram";                                    // run stats: from here on it is your hull (subStepShots clears it)
  // b62 (Connor): ramming larvae does no harm to the ship, its orbiters or its shield: they just pop (the whole chain)
  for (const f of flitters) if (flitHit(f, ship.x, ship.y, shipR() + CFG.hits.flitterShip)) killFlitter(f, true);
  if (ship.inv > 0 || paths || novaShield()) return;   // nothing hits you while the gates are open or a Nova Pulse is out
  // ship vs meteors, raider, Flitters, raider shots
  const i = hitRock(ship.x, ship.y, shipR() - 1);
  if (i >= 0) {
    const sz = rocks[i].size, hold = platingBreaks(i);
    scoreBreak(i, ship.vx, ship.vy);
    if (!hold) return hurt(ROCK_NAMES[sz] + " meteor");
    platingHit(ship.x, ship.y); statPower("kinetic plating"); statSaved("plating", ROCK_NAMES[sz] + " meteor");
  }
  const sr = shipR();
  const e = raiders.find(e => raiderSafe(e) && wdist(ship.x, ship.y, e.x, e.y) < enemyRadius(e) + sr - 1);
  if (e) {
    const ram = !e.elite && hyperRam();
    killEnemy(e, true);
    if (ram) { platingHit(ship.x, ship.y); statPower("hyper ram"); statSaved("plating", e.kind); }
    else if (!raiderDef(e.kind).harmless) return hurt(e.kind);
  }   // a Spindle pylon just pops
  const reach = boss && boss.entered && (BOSS_AI[boss.kind] || {}).touch;
  if (reach && reach(boss, sr)) return hurt(boss.kind);
  if (boss && boss.entered && !(boss.grace > 0) && bossRect(ship.x, ship.y, sr + CFG.hits.bossShip)) return hurt(boss.kind);   // no ramming damage on its way in
  const c = comets.find(c => cometOn(c) && Math.hypot(wdx(ship.x - c.x), wdy(ship.y - c.y)) < CFG.hits.cometShip + sr - 1);
  if (c && c.courier) killComet(c, true);          // unarmed: fly into it and you have caught it
  else if (c) { cometBlast(ship.x, ship.y, 0.8, c.cols); return hurt("comet"); }   // it keeps going
  const m = mines.find(m => m.t > MINE_ARM && m.t < MINE_LIFE && wdist(ship.x, ship.y, m.x, m.y) < 2 + sr);
  if (m) { killMine(m, false); return hurt("mine"); }
  for (const s of eshots) {
    if (wdist(ship.x, ship.y, s.x, s.y) < sr + (s.big || 0) * 0.5) {
      s.life = 0; statShooter = s.k === "boss" ? s.col || "boss" : s.k || "";
      hurt(s.k === "boss" ? (boss ? boss.kind : "boss") + " shot" : ALPHA && ALPHA[s.k] ? s.k + " shot" : "raider shot");
      statShooter = ""; return;
    }
  }
}
// Actual velocities include gravity, inheritance, enemy rounds and abilities.
function maxShotSpeed() {
  let v2=0;
  for(const list of [shots,eshots])for(const s of list)
    if(s.life>0)v2=Math.max(v2,s.vx*s.vx+s.vy*s.vy);
  return Math.sqrt(v2);
}
function subStepShots(dt) {
  const st0=state, distance=Math.max(1,PHYS.projectiles.collisionStep);
  let remaining=dt;
  while(remaining>1e-9) {
    const speed=maxShotSpeed(), step=speed>0?Math.min(remaining,distance/speed):remaining;
    if(!(step>0))break;
    shots=moveShots(shots,step); eshots=moveShots(eshots,step);
    collide(); statBy="";
    if(state!==st0)break;
    remaining-=step;
  }
  updateMagRings(dt); updateWells(dt); updatePushes(dt);
}

// ---------- effects ----------
function explode(x, y, color, n = 12, spd = 50) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = spd * 1.6 * (0.3 + Math.random()), life = 0.35 + Math.random() * 0.45;   // fast out, then the drag catches it
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, drag: 2.2, size: n >= 10 && i % 4 === 0 ? 2 : 1, color });
  }
}
function popup(x, y, txt) { popups.push({ x, y, text: String(txt), life: 1 }); }
// a popup over the ship that flies along with it; a new one takes the last one's place
function shipNote(txt, col) { popups = popups.filter(q => !q.ship); popups.push({ ship: 1, x: 0, y: 0, text: txt, col, life: 1.1 }); }
function updateParticles(dt) {
  updateSigFx(dt);                                   // signature shot trails and explosions (game/sigfx.js)
  updateShake(dt);
  for (const p of particles) {
    if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.nw) { if (p.x < 0 || p.x > FW || p.y < 0 || p.y > PH) p.life = 0; }   // b57: no wrap (a derelict half off screen: its sparks used to wrap across)
    else { p.x = wrapX(p.x); p.y = wrapY(p.y); }
  }
  particles = particles.filter(p => p.life > 0);
  if (particles.length > GFX.particlesMax) particles.splice(0, particles.length - GFX.particlesMax);
  for (const p of popups) { p.y -= 10 * dt; p.life -= dt; }
  popups = popups.filter(p => p.life > 0);
  const st = S(), pull = st.gemPull > 0 && ship && ship.alive && state === "play";
  let gNew = 0, gGone = 0;
  const won = clearing && !depot && ship && ship.alive && state === "play";
  for (const g of gems) {
    if (!g.seen) { g.seen = 1; if (!g.crate && !g.core) gNew++; }   // run stats: iridium dropped
    if (won && (g.won = (g.won || 0) + dt) >= CFG.gemHome.clearWait) g.home = 1;   // the wave is won: all the loot flies to you
    if (g.home && ship && ship.alive && state === "play") {   // a nova grabbed it, or the wave is won: it flies all the way to your ship
      const H = CFG.gemHome, dx = wdx(ship.x - g.x), dy = wdy(ship.y - g.y), d = Math.hypot(dx, dy) || 1;
      g.hv = Math.min(H.speed, (g.hv || Math.hypot(g.vx, g.vy)) + H.accel * dt);
      if (won) g.hv = Math.max(g.hv, d / Math.max(dt, H.clearSecs - g.won));   // however far off, and however fast you fly away
      g.vx = dx / d * g.hv; g.vy = dy / d * g.hv; g.life = Math.max(g.life, 1.6);
      if (Math.random() < dt * 40) particles.push({ x: g.x, y: g.y, vx: 0, vy: 0, life: 0.3, color: g.crate ? "#ffd23a" : g.core ? CORE_COL : pal().gem });
      if (d < g.hv * dt + 1) { g.x = ship.x; g.y = ship.y; g.vx = g.vy = 0; }
    } else if (pull) {                             // Gravity Well: it drifts toward your ship
      const dx = wdx(ship.x - g.x), dy = wdy(ship.y - g.y), d = Math.hypot(dx, dy) || 1;
      g.vx += dx / d * st.gemPull * dt; g.vy += dy / d * st.gemPull * dt;
      const v = Math.hypot(g.vx, g.vy), cap = st.gemPullCap;
      if (v > cap) { g.vx *= cap / v; g.vy *= cap / v; }
    }
    g.x = wrapX(g.x + g.vx * dt); g.y = wrapY(g.y + g.vy * dt);
    if (!((g.crate || g.core) && clearing)) g.life -= dt;      // a ship part or an ability core never fades once the sector is won
    if (g.life <= 0 && !g.got && !g.crate && !g.core) gGone++;   // run stats: iridium that faded uncollected
  }
  if (gNew || gGone) statGems(gNew, gGone);
  gems = gems.filter(g => g.life > 0);
}

// points scored: the sector's multiplier (area and heat, game/paths.js) applies. Returns what was added.
// src names where the points came from, for the run stats (meteor, raider, elite, boss, comet, flitter, gem, medal...)
function addScore(n, src) {
  if (state !== "title") { n = Math.round(n * SEC().score); statScore(src || "other", n); }
  score += n;
  if (score > hi) hi = score;
  checkBadges(score);
  if (EXTRA_LIFE_EVERY > 0 && score >= nextLife) {
    nextLife += EXTRA_LIFE_EVERY;
    const had = lives;
    lives = Math.min(lives + 1, MAX_LIVES); statLifeUp(lives > had);   // at the cap the ship is wasted
    sfx.life();
    if (ship) popup(ship.x, ship.y - 10, "EXTRA SHIP");
  }
  return n;
}

// ---------- life & death ----------
function killShip(cause) {
  statHit(cause);
  ship.alive = false; state = "dying"; dieTimer = PLR.deathSecs; respawnWait = 0;
  waveLost = true; cleanRun = 0; medalShipLost();
  drive = null; evBoosts = {}; statsDirty();
  if (lives <= 1) { lance = null; nova = null; seekers = []; miniNovas = []; arcField = null; arcFxs = []; customFx = []; clearB83(); }   // with ships left, allies and abilities stay out (updateDying)
  explode(ship.x, ship.y, pal().pl, 30, 55);
  explode(ship.x, ship.y, pal().plHi, 16, 30);
  blast(ship.x, ship.y, 14, [PLAYER_COL, pal().pl, VIOLET], 3);
  shipSfx("death");
}
function centerClear() {
  const RS = PLR.respawn, C = launchSpot();
  for (const r of rocks) if (wdist(C.x, C.y, r.x, r.y) < RS.rockClear + ROCK_SIZES[r.size] / 2) return false;
  for (const e of raiders) if (wdist(C.x, C.y, e.x, e.y) < RS.raiderClear) return false;
  for (const m of mines) if (wdist(C.x, C.y, m.x, m.y) < RS.mineClear) return false;
  return true;
}
// order: what you bought in the LAUNCH BAY (game/prep.js), if you came through it
function startGame(order = null) {
  playStart = Date.now(); resetAchievements();
  score = 0; lives = START_LIVES; wave = 1; nextLife = EXTRA_LIFE_EVERY; isBest = false;
  ship = newShip(); shots = []; eshots = []; gems = []; raiders = []; mines = []; comets = []; boss = null; bossT = 0;
  particles = []; popups = []; novaAfterimages = []; sigClear(); magRings = []; pushes.clear(); wells = []; clearing = false; paused = false;
  fireTimer = 0; warpRequest = false; rackNext = 0; boltAsk = boltWait = 0; sigMeter = sigPace = 0; boltSeen = -1;
  cleanRun = 0; waveLost = false; lastUsed = false; medalRunStart(); depotRunStart(); econRunStart(); expeditionStart();
  lastLightTimer = 0;
  abUses = CFG.loadout.freeUses; useWait = 0; abCores = 0; nova = null; miniNovas = []; seekers = []; lance = null; drive = null; arcField = null; arcFxs = []; customFx = []; customCd = {}; heavy = []; clearB83(); allyReset();
  paths = null; slide = null; endEvent(); starReset();
  orbiters = []; shieldCharge = 0; flitters = []; blastRings = []; cometDue = false; breakTimes = [];
  state = "play";
  const warp = prStart();                            // the loadout for this run
  statsDirty();
  const st = S();
  lives = Math.min(START_LIVES + st.extraLives, MAX_LIVES);
  if (order) prepFit(order);
  fillOrbiters();                                    // the ship's own orbiters
  if (warp) {                                        // warp start: later wave, bonus points
    wave = warp.wave; score = warp.bonus; hi = Math.max(hi, score); statsDirty();
  }
  lastCourierWave = wave - 1; fastDebt = 0;
  lastCometWave = wave - 1;                          // the first comet can come from the next wave on
  Object.assign(ship, launchSpot((starAct(wave) || {}).event));   // a warp start can begin beside a pulsar or a black hole
  setRoute(wave); makeStars(); spawnWave(); routeBanner(); statsStart(wave, prStatLoadout(warp), prStatMeta(warp));
  if (coreAbility() && !abilityEnergyEnabled(slotAbility(0))) statInto("au", "free", CFG.loadout.freeUses);
  if (order) prepPay(order);
  if (prRun.pending > 0) prOpenCards();
}
// end: "dead" (the last ship is gone) or "home" (GO HOME, game/expedition.js)
function gameOver(end = "dead") {
  medalGameOver();
  prGameOver(wave);
  state = "gameover"; goTimer = PLR.gameOverSecs;
  isBest = score > 0 && score >= (scores[0] || 0);
  saveScore(score);
  statsEnd(score, end);
  menuDropSave();                          // nothing left to resume                 // save this run locally; no online profile or leaderboard
  if (end === "home") sfx.rankUp(); else sfx.over();
}
