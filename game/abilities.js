"use strict";
/* NOVA: abilities
   Abilities (two buttons) and orbiters. */

// ---------- abilities (two buttons, each with its own charges) ----------
// Every kill charges each equipped charge ability on its own: slotCharges[i] and
// slotKills[i] belong to button i, so using one never spends the other's charges.
function chargeSlot1(n) {
  if (!slotCharged()) return;
  for (let i = 0; i < 2; i++) {
    const A = slotAbility(i);
    if (!A || A.cooldown) continue;                // a cooldown ability (WARP) recharges on its own timer
    if (state === "title" || slotCharges[i] >= s1Max()) { slotKills[i] = 0; continue; }
    slotKills[i] += n;
    while (slotKills[i] >= s1Need() && slotCharges[i] < s1Max()) {
      slotKills[i] -= s1Need(); slotCharges[i]++; sfx.charged();
      if (ship) popup(ship.x, ship.y - 10 - 7 * i, A.name + " READY");
    }
    if (slotCharges[i] >= s1Max()) slotKills[i] = 0;
  }
}
// add one charge to every charge ability (a boon that gives a charge right away)
function giveCharge() { for (let i = 0; i < 2; i++) slotCharges[i] = Math.min(s1Max(), slotCharges[i] + 1); }


// REGISTRY: ability behaviors by CFG.abilities[].type. use(A) fires ability A
// (its config entry); the shared update and draw code reads the numbers off A.
// Two ability buttons, each with its own charges (earned by breaking things);
// an ability with a cooldown (WARP) recharges on its own timer instead.
const slotAbility = i => ABILITIES.find(a => a.id === prSlot(i)) || null;
// an ability can't fire again while its own effect is still out (the other button can)
const abilityBusy = A => A.type === "pulse" ? !!nova : A.type === "seekers" ? seekers.length > 0 : A.type === "beam" ? !!lance : false;
const abilityCooldown = A => A.type === "warp" ? warpTimer : 0;   // seconds left on a cooldown ability
function abilityReady(i) {
  const A = slotAbility(i);
  if (!A || !canAct()) return false;
  return A.cooldown ? abilityCooldown(A) <= 0 : slotCharges[i] > 0 && !abilityBusy(A);
}
const ABILITY_TYPES = {
  pulse: useNova, seekers: useStorm, beam: useLance, spread: useVolley,
  warp: () => { warpRequest = true; },        // jumps at the next update, to the safest of a dozen spots
};

// pulse: an expanding energy shockwave that breaks rocks one size down
// and destroys or clears everything caught in its expanding front.
function useNova(A) {
  novaId++;
  nova = { A, id: novaId, x: ship.x, y: ship.y, t: 0, n: 0, r: 0, hit: new Set() };
}
const novaRadius = () => nova.A.radius * Math.min(1, nova.t / nova.A.secs);
function updateNova(dt) {
  if (!nova) return;
  nova.t += dt;
  const prevR = nova.r, R = novaRadius();
  // swept shockwave collision: catches objects crossed between frames
  const touches = (o, x, y, size = 0) => {
    if (nova.hit.has(o)) return false;
    const d = wdist(nova.x, nova.y, x, y);
    return d + size >= prevR && d - size <= R;
  };
  for (const k of rocks.slice()) {
    if (!touches(k, k.x, k.y, ROCK_SIZES[k.size] / 2)) continue;
    const i = rocks.indexOf(k);
    if (i < 0) continue;
    nova.hit.add(k); k.nv = nova.id;
    const dx = wdx(k.x - nova.x), dy = wdy(k.y - nova.y), d = Math.hypot(dx, dy) || 1;
    scoreBreak(i, dx / d * 400, dy / d * 400, "ability");
    nova.n++;
  }
  if (nova.n >= NOVA_ACH) unlock("nova");
  for (const f of flitters) { if (f.dead || !touches(f, f.x, f.y, 2)) continue; nova.hit.add(f); killFlitter(f, true, false); }
  for (const e of raiders.slice()) { if (!raiderSafe(e) || !touches(e, e.x, e.y, enemyRadius(e))) continue; nova.hit.add(e); killEnemy(e, true, false); }
  for (const c of comets) { if (!cometOn(c) || !touches(c, c.x, c.y, 4)) continue; nova.hit.add(c); killComet(c, true, false); }
  for (const m of mines) { if (m.t >= MINE_LIFE || !touches(m, m.x, m.y, 2)) continue; nova.hit.add(m); killMine(m, true); }
  if (boss && boss.nv !== nova.id && touches(boss, boss.x, boss.y, BOSS.h)) {
    nova.hit.add(boss); boss.nv = nova.id;
    hitBoss(nova.A.bossDamage, boss.x, boss.y, false);
  }
  for (const s of eshots) { if (s.life <= 0 || !touches(s, s.x, s.y)) continue; nova.hit.add(s); s.life = 0; }
  nova.r = R;                                      // for the next collision sweep
  if (nova.t >= nova.A.secs + 0.2) nova = null;
}

// seekers: staggered homing barrage with balanced target allocation
function stormPickTarget(x, y, exclude = null) {
  let best = null, bestCount = Infinity, bestDist = Infinity;
  for (const r of rocks) {
    let count = 0;
    for (const s of seekers) if (s !== exclude && s.life > 0 && s.tgt === r) count++;
    const d = wdist(x, y, r.x, r.y);
    if (count < bestCount || (count === bestCount && d < bestDist)) { best = r; bestCount = count; bestDist = d; }
  }
  return best;
}
function useStorm(A) {
  for (let k = 0; k < A.count; k++) {
    const a = k / A.count * Math.PI * 2;
    seekers.push({ x: ship.x, y: ship.y, vx: Math.cos(a) * A.speed, vy: Math.sin(a) * A.speed,
      tgt: stormPickTarget(ship.x, ship.y), life: A.life, wait: k * A.stagger, A });
  }
}
function updateSeekers(dt) {
  if (!seekers.length) return;
  for (let step = 0; step < 2; step++) {
    const h = dt / 2;
    for (const s of seekers) {
      if (s.life <= 0) continue;
      let moveH = h;                               // wait for this shard's launch
      if (s.wait > 0) { const delay = Math.min(h, s.wait); s.wait -= delay; moveH -= delay; if (moveH <= 0) continue; }
      if (!s.tgt || !rocks.includes(s.tgt)) s.tgt = stormPickTarget(s.x, s.y, s);   // target gone: the least-targeted rock
      if (s.tgt) {
        const a = Math.atan2(wdy(s.tgt.y - s.y), wdx(s.tgt.x - s.x)), k = Math.min(1, moveH * s.A.homing);
        s.vx += (Math.cos(a) * s.A.speed - s.vx) * k;
        s.vy += (Math.sin(a) * s.A.speed - s.vy) * k;
      }
      s.x = wrapX(s.x + s.vx * moveH); s.y = wrapY(s.y + s.vy * moveH);
      s.life -= moveH;
      const i = hitRock(s.x, s.y, 1);
      if (i >= 0) { if (!chipRock(i)) scoreBreak(i, s.vx, s.vy, "ability"); s.life = 0; continue; }
      for (const f of flitters) if (flitHit(f, s.x, s.y, 4)) { killFlitter(f, true, false); s.life = 0; break; }
      if (s.life > 0 && bossRect(s.x, s.y, 1) && hitBoss(s.A.bossDamage, s.x, s.y, false)) s.life = 0;
    }
  }
  seekers = seekers.filter(s => s.life > 0);
}

// beam: a forward, piercing line. Every target can be hit once per discharge.
function useLance(A) {
  const a = ship.a, ox = ship.x, oy = ship.y;
  lance = { x: ox, y: oy, a, t: A.life, range: A.range };
  const dx = Math.sin(a), dy = -Math.cos(a), power = weaponPower();
  const inBeam = (x, y, radius = 1) => {
    const rx = wdx(x - ox), ry = wdy(y - oy);
    const along = rx * dx + ry * dy, across = Math.abs(rx * -dy + ry * dx);
    return along >= 0 && along <= A.range && across <= radius + A.width;
  };
  for (const r of rocks.slice()) {
    if (!inBeam(r.x, r.y, ROCK_SIZES[r.size] * 0.35)) continue;
    const i = rocks.indexOf(r); if (i < 0) continue;
    if (!chipRock(i)) scoreBreak(i, dx * 500, dy * 500, "ability");
  }
  for (const e of raiders.slice()) if (raiderSafe(e) && inBeam(e.x, e.y, enemyRadius(e))) {
    e.hp -= power;
    if (e.hp <= 0) killEnemy(e, true, false); else { e.flash = 0.14; sfx.beamHit(); }
  }
  if (boss && inBeam(boss.x, boss.y, BOSS.h)) hitBoss(power + A.bossBonus, boss.x, boss.y, false);
  for (const c of comets.slice()) if (cometOn(c) && inBeam(c.x, c.y, 5)) killComet(c, true, false);
  for (const m of mines.slice()) if (m.t < MINE_LIFE && inBeam(m.x, m.y, 3)) killMine(m, true);
  for (const f of flitters.slice()) if (flitHit(f, f.x, f.y, 3) && inBeam(f.x, f.y, 3)) killFlitter(f, true, false);
  for (const e of eshots) if (e.life > 0 && inBeam(e.x, e.y, 2)) e.life = 0;
}

// spread: a fan of high-energy bolts that deal abilityPower and never charge the slot
function useVolley(A) {
  const power = weaponPower(), n = Math.max(1, A.count);
  for (let i = 0; i < n; i++) {
    const a = ship.a + (n > 1 ? (i / (n - 1) - 0.5) * A.spread : 0);
    shots.push({ x: wrapX(ship.x + Math.sin(a) * 6), y: wrapY(ship.y - Math.cos(a) * 6),
      vx: ship.vx + Math.sin(a) * A.speed, vy: ship.vy - Math.cos(a) * A.speed,
      life: A.life, look: A.look || "plasma", dmg: power, ab: 1 });
  }
}

// the controller's two ability buttons read these
function slotInfo(i) {
  const A = slotAbility(i);
  if (!A) return null;
  const info = { label: A.label || A.name, icon: ABILITY_ART[A.id], ready: abilityReady(i) };
  if (A.cooldown) info.charge = 1 - abilityCooldown(A) / A.cooldown;
  else { info.count = slotCharges[i]; info.charge = slotCharges[i] >= s1Max() ? 1 : slotKills[i] / s1Need(); }
  return info;
}
function useSlot(i) {
  const A = slotAbility(i);
  if (!A || !abilityReady(i)) return;
  const use = ABILITY_TYPES[A.type];
  if (!use) { warnOnce("ability " + A.id + " has unknown type '" + A.type + "'"); return; }
  if (!A.cooldown) slotCharges[i]--;
  use(A);
  shipSfx("ability", A.sound);
  statPower(A.stat || A.id);
}

// ---------- orbiters (allies) ----------
// Every ship carries its own orbiters (orbiters: [...] in NOVA_CONFIG.ships, at
// most ORB.max), launched with it. Classes and their numbers: ENEMY_DATA.orbiters.
// Two of the same class are a pair: the first and second each use their pair entry.
const ORB_CLASSES = ORB.classes;
const shipOrbiters = () => ((hullNow() || {}).orbiters || []).filter(c => ORB_CLASSES[c]).slice(0, MAX_ORBITERS);
const orbPaired = cls => shipOrbiters().filter(c => c === cls).length >= 2;
// orbiter o's numbers: its class, with its pair entry on top when the ship carries two
function orbStats(o) {
  const c = ORB_CLASSES[o.cls], pair = orbPaired(o.cls) && c.pair && c.pair[o.slot];
  return pair ? Object.assign({}, c, pair) : c;
}
const orbFires = c => c.fireRate > 0 && c.range > 0;
// REGISTRY: orbiter powers, by class "power". Each runs every cooldown seconds;
// returning false tries again half a second later.
let shieldCharge = 0;                                              // 0-1: a full shield at 1
const ORBITER_POWERS = {
  shield(o, c) {
    if (guardUp) return false;                                     // the shield is already up
    shieldCharge += c.charge || 1;
    const p = orbPos(orbiters.indexOf(o));
    explode(p.x, p.y, "#ffd23f", 6, 20);
    if (shieldCharge >= 1) { shieldCharge = 0; guardUp = true; popup(ship.x, ship.y - 12, "SHIELD RECHARGED"); sfx.orbiter(); }
    else popup(ship.x, ship.y - 12, "SHIELD " + Math.round(shieldCharge * 100) + "%");
    return true;
  },
};
// add one orbiter of class cls; slot: 0 for the first of its class, 1 for the second
function addOrbiter(cls, slot) {
  if (orbiters.length >= MAX_ORBITERS || !ORB_CLASSES[cls]) return false;
  const o = { cls, slot: slot | 0, t: 0, cd: 0 }, c = orbStats(o);
  o.t = orbFires(c) ? rnd(0.3, orbGap(c)) : 0; o.cd = c.cooldown || 0;
  orbiters.push(o); sfx.orbiter();
  return true;
}
// the ship's orbiters that are not flying now, as [class, slot]
function missingOrbiters() {
  const seen = {}, out = [];
  shipOrbiters().forEach(cls => {
    const slot = seen[cls] = (seen[cls] == null ? 0 : seen[cls] + 1);
    if (!orbiters.some(o => o.cls === cls && o.slot === slot)) out.push([cls, slot]);
  });
  return out;
}
// launch the ship's orbiters that are missing (at launch and at every new sector)
function fillOrbiters() {
  for (const [cls, slot] of missingOrbiters()) addOrbiter(cls, slot);
  gemOrbCount = 0;
}
// gems: bring back one orbiter the ship lost this sector (none if it has its full set); true if one came back
function restoreOrbiter() {
  const m = missingOrbiters()[0];
  if (!m || !addOrbiter(m[0], m[1])) return false;
  const k = orbiters.length - 1, p = orbPos(k);
  explode(p.x, p.y, pal().gem, 10, 35); explode(p.x, p.y, "#ffffff", 4, 20);
  popup(ship.x, ship.y - 12, "ORBITER RESTORED");
  return true;
}
// a class's numbers with the ship's stats on top (orbiterGap, orbiterRange and orbiterShotSpeed scale them)
const statBase = k => CFG.stats[k].base;
const orbGap = c => c.fireRate * S().orbiterGap / statBase("orbiterGap");
const orbRange = c => c.range * S().orbiterRange / statBase("orbiterRange");
const orbShotSpeed = c => c.shotSpeed * S().orbiterShotSpeed / statBase("orbiterShotSpeed");
// where orbiter i is: each class keeps its own ring, spacing and spin
function orbPos(i) {
  const o = orbiters[i], c = ORB_CLASSES[o.cls], mates = orbiters.filter(x => x.cls === o.cls), k = mates.indexOf(o);
  const a = time * c.spin + k * Math.PI * 2 / Math.max(1, mates.length);
  return { x: wrapX(ship.x + Math.cos(a) * c.radius), y: wrapY(ship.y + Math.sin(a) * c.radius) };
}
const orbitersOut = () => ship && ship.alive && ship.warping <= 0 && (state === "play");
function updateOrbiters(dt) {
  if (!orbitersOut()) return;
  orbiters.forEach((o, i) => {
    const c = orbStats(o);
    if (c.power && c.cooldown > 0 && ORBITER_POWERS[c.power]) {      // a class power, every cooldown seconds
      o.cd -= dt;
      if (o.cd <= 0) o.cd = ORBITER_POWERS[c.power](o, c) ? c.cooldown : 0.5;
    }
    if (!orbFires(c)) return;
    o.t -= dt;
    if (o.t > 0) return;
    const p = orbPos(i);
    const reach = orbRange(c);
    let best = null, bd = reach;
    const rocksOk = c.targets !== "enemies", enemiesOk = c.targets !== "rocks";
    if (rocksOk) for (const r of rocks) { const d = wdist(p.x, p.y, r.x, r.y); if (d < bd) { bd = d; best = r; } }
    if (enemiesOk) {
      for (const f of flitters) { const d = wdist(p.x, p.y, f.x, f.y); if (!f.dead && f.age > FLIT_SAFE && d < bd) { bd = d; best = f; } }
      for (const e of raiders) { const d = wdist(p.x, p.y, e.x, e.y); if (raiderSafe(e) && d < bd) { bd = d; best = e; } }
      if (boss) { const d = wdist(p.x, p.y, boss.x, boss.y); if (d < bd) { bd = d; best = boss; } }
    }
    if (!best) { o.t = 0.2; return; }
    o.t = orbGap(c) * rnd(0.85, 1.15);
    const a = Math.atan2(wdy(best.y - p.y), wdx(best.x - p.x)), spd = orbShotSpeed(c);
    shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: reach / spd + CFG.orbiterShot.lifePad, o: 1, look: CFG.orbiterShot.look });
    sfx.orbShot();
  });
}
function loseOrbiter(i, p) {
  orbiters.splice(i, 1);
  explode(p.x, p.y, pal().plHi, 10, 40); explode(p.x, p.y, "#ffffff", 4, 20);
  sfx.orbLost(); statPower("orbiter block");
}
