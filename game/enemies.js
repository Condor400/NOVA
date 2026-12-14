"use strict";
/* NOVA: enemies
   Meteors, raiders, the Harrow boss, comets and Flitters. */

// ---------- meteors ----------
function makeRock(size, x, y, dirHint, iron) {
  const [lo, hi2] = ROCK_SPEED[size];
  const a = dirHint != null ? dirHint + rnd(-0.9, 0.9) : Math.random() * Math.PI * 2;
  const v = rnd(lo, hi2);
  return { size, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, seed: (Math.random() * 6) | 0,
    spin: rnd(0, SPIN_FRAMES), spinV: rnd(-6, 6) * (rockTier(size) + 1.5) * 0.6, nv: nova ? nova.id : 0,
    iron: !!iron, hp: iron ? IRON_HP[size] : 1, flash: 0 };
}
const bigRocks = w => Math.min(MET.start + Math.floor((w - 1) / MET.growEvery), MET.max);
const xlRocks = w => w < MET.xlFromWave ? 0 : Math.min(1 + Math.floor((w - MET.xlFromWave) / MET.xlEvery), MET.xlMax);
// a bigger screen (iPad) has a much bigger field at the same pixel size: more of everything, same crowding
const FIELD_REF = 272 * 516;                   // a big phone's field (logical px): phones play at 1
const fieldK = () => clamp(FW * PH / FIELD_REF, 1, 4);
// how much more of everything a bigger field gets: grows with the square root of the area, so an iPad
// (about 2.7x a phone's field) gets about 1.6x the meteors and raiders and waves stay short (Connor 2026-12-08)
const crowdK = () => Math.sqrt(fieldK());
const ironRocks = w => w < IRON_WAVE ? 0 : Math.min(bigRocks(w) - 1, 1 + Math.floor((w - IRON_WAVE) / 2));
// iron meteors are drawn one shade darker (still orange); a struck one flashes the normal shades
const ironPals = new Map();
function ironPal(p) {
  let q = ironPals.get(p.id);
  if (!q) { q = { id: p.id + "i", rock: p.rockLo, rockHi: p.rock, rockLo: p.crater, crater: "#160800" }; ironPals.set(p.id, q); }
  return q;
}
// a hit that only dents an iron meteor: returns true if it is still in one piece
function chipRock(i) {
  const r = rocks[i];
  if (r.hp <= 1) return false;
  r.hp--; r.flash = 0.12;
  explode(r.x, r.y, "#ffffff", 4, 30);
  sfx.chip();
  return true;
}
const flitFlocks = w => { const f = FLIT.flocks.find(([from]) => w >= from); return f ? f[1] + Math.floor(crowdK() - 1) : 0; };
// one meteor along the edges, away from the ship
function edgeRock(size, iron) {
  let x, y, tries = 0;
  do {
    if (Math.random() < 0.5) { x = Math.random() < 0.5 ? rnd(0, 20) : rnd(FW - 20, FW); y = rnd(0, PH); }
    else { y = Math.random() < 0.5 ? rnd(0, 20) : rnd(PH - 20, PH); x = rnd(0, FW); }
  } while (ship && wdist(x, y, ship.x, ship.y) < 70 && tries++ < 30);
  rocks.push(makeRock(size, wrapX(x), wrapY(y), null, iron));
}
const rockTarget = () => Math.round(bigRocks(wave) * crowdK());
const bigsOnField = () => rocks.filter(r => r.size === 0 || r.size === XL).length;
const waveRaiders = w => isBossWave(w) ? 0 : Math.min(Math.round((RAID.perWave + RAID.perWaveStep * (w - 1)) * crowdK()), RAID.perWaveMax);
// a new wave: the meteors left over stay, and the field is topped up with big ones
function spawnWave(fresh) {
  if (fresh !== false) rocks = [];               // a new game (or the title screen) starts with a fresh field
  const n = rockTarget(), nIron = Math.round(ironRocks(wave) * crowdK());
  const nXL = Math.min(Math.round(xlRocks(wave) * crowdK()), n - nIron);   // a few come as XL
  for (let i = bigsOnField(); i < n; i++) edgeRock(i >= n - nXL ? XL : 0, i < nIron && i < n - nXL);
  raidersLeft = waveRaiders(wave); rockTimer = MET.refill;
  enemyTimer = Math.min(enemyDelay(), 1.5); cometTimer = cometDelay(); guardUp = S().shield > 0 && state !== "title";
  boss = null; bossT = state !== "title" && isBossWave(wave) ? BOSS.enterDelay : 0;   // the Harrow comes in every 5th wave
  flitQ = state === "title" ? 0 : flitFlocks(wave); flitTimer = rnd(FLIT.gap[0], FLIT.gap[1]);
  bannerText = "WAVE " + wave; bannerText2 = raidersLeft ? "DOWN " + raidersLeft + " RAIDERS" : ""; bannerTimer = 1.6;
}
// keep some meteors around: a big one drifts in now and then while the field is thin
function updateRockField(dt) {
  if (state !== "play" || clearing) return;
  rockTimer -= dt;
  if (rockTimer > 0) return;
  rockTimer = MET.refill;
  if (bigsOnField() < Math.ceil(rockTarget() / 2) && rocks.length < rockTarget() * 7) edgeRock(wave >= MET.xlFromWave && Math.random() < 0.25 ? XL : 0, wave >= IRON_WAVE && Math.random() < 0.3);
}
// break meteor i into its two pieces (or crumble a small one); returns the new pieces
function breakRock(i, hitVX, hitVY) {
  const r = rocks[i];
  rocks.splice(i, 1);
  const p = pal(), kids = [];
  const t = rockTier(r.size);
  explode(r.x, r.y, p.rock, 8 + (2 - t) * 6, 30 + Math.max(t, 0) * 15);
  explode(r.x, r.y, p.rockHi, 4 + (2 - t) * 3, 20 + Math.max(t, 0) * 10);
  if (t <= 0) sfx.big(); else if (t === 1) sfx.mid(); else sfx.small();
  if (r.size !== SMALL) {
    const dir = Math.atan2(r.vy + (hitVY || 0) * 0.08, r.vx + (hitVX || 0) * 0.08);
    for (let k = 0; k < 2; k++) { const c = makeRock(rockKid(r.size), r.x, r.y, dir + (k ? 0.8 : -0.8), r.iron); rocks.push(c); kids.push(c); }
  } else if (Math.random() < gemChance()) {
    gems.push({ x: r.x, y: r.y, vx: r.vx * 0.3, vy: r.vy * 0.3, life: gemLife() });
  }
  return kids;
}
// the player broke meteor i (with a shot, an orbiter, an ability or by ramming it): points, XP and charge
function scoreBreak(i, vx, vy, how) {
  const r = rocks[i], sz = r.size, mul = speedMul();
  const pts = Math.round(ROCK_POINTS[sz] * (r.iron ? IRON_MULT : 1) * mul);
  addScore(pts); if (mul > 1 || r.iron) popup(r.x, r.y - 6, pts); statKill(ROCK_NAMES[sz] + " meteor"); prXP(1);
  const abilitySource = how === "ability";
  if (!abilitySource && how !== "nocharge") chargeSlot1(CFG.charge.meteor);   // an ability never charges itself
  breakTimes.push(time); while (breakTimes.length && breakTimes[0] < time - SLIDE_SECS) breakTimes.shift();
  if (breakTimes.length >= SLIDE_COUNT) unlock("slide");
  const kids = breakRock(i, vx, vy);
  const st = S();
  if (sz === 0 && kids.length && Math.random() < st.chainChance) {   // Fracture Chain: a piece crumbles at once
    const k = rocks.indexOf(kids[0]);
    if (k >= 0) scoreBreak(k, 0, 0, abilitySource ? how : "chain");
  }
  const nShard = st.shatterShards, sh = CFG.shatterShot;
  if (sz === SMALL && nShard > 0 && how !== "spark") {             // Fracture Rounds: sparks that break small pieces
    const a0 = rnd(0, Math.PI * 2);
    for (let k = 0; k < nShard; k++) { const a = a0 + k * Math.PI * 2 / nShard + rnd(-0.3, 0.3);
      shots.push({ x: r.x, y: r.y, vx: Math.cos(a) * sh.speed, vy: Math.sin(a) * sh.speed, life: sh.life, o: 1, sp: 1, so: sh.smallOnly ? 1 : 0, look: sh.look }); }
  }
  return sz;
}
function updateRocks(dt) {
  for (let i = rocks.length - 1; i >= 0; i--) {
    const r = rocks[i];
    if (r.flash > 0) r.flash -= dt;
    if (r.size === SMALL) {                         // small meteors leave the field instead of wrapping
      r.x += r.vx * dt; r.y += r.vy * dt;
      const m = ROCK_SIZES[SMALL] / 2 + 1;
      if (r.x < -m || r.x > FW + m || r.y < -m || r.y > PH + m) { rocks.splice(i, 1); continue; }
    } else { r.x = wrapX(r.x + r.vx * dt); r.y = wrapY(r.y + r.vy * dt); }
    r.spin = ((r.spin + r.spinV * dt) % SPIN_FRAMES + SPIN_FRAMES) % SPIN_FRAMES;
  }
}

// ---------- raiders (alien ships; tuning and content in ENEMY_DATA.enemies) ----------
// No enemy fires fan or split shots, and nothing lays mines (Connor).
// REGISTRY: movement behaviors by enemy "ai". Each gets (e, def, dt, toShip, live).
const RAIDER_AI = {
  // flies across, turns up/down now and then; a group turns together. weave: also bobs up and down
  cruise(e, R, dt) {
    e.x += e.vx * dt; e.y = wrapY(e.y + (R.weave ? Math.sin(e.age * 3) * R.weave : e.vy) * dt);
    const T = e.grp || e;
    if (!e.grp || e.grp.t !== time) {
      if (e.grp) e.grp.t = time;
      T.turn -= dt;
      if (T.turn <= 0) {
        T.turn = rnd(0.7, 1.6);
        const sp = Math.abs(e.vx), choice = Math.random();
        T.vy = choice < 0.33 ? -sp * 0.7 : choice < 0.66 ? sp * 0.7 : 0;
      }
    }
    e.vy = T.vy;
    return true;                                   // true: fires with its def.fire
  },
  weave(e, R, dt) { return RAIDER_AI.cruise(e, R, dt); },
  // weaves in, then blinks and dashes at you; leaves after a while. Has no gun.
  lancer(e, R, dt, toShip, live) {
    if (e.dash > 0) { e.dash -= dt; if (e.dash <= 0) { e.vx = Math.sign(e.vx || 1) * R.speed; e.vy = 0; } }
    else if (e.aim > 0) { e.aim -= dt; e.vx *= 0.9; e.vy *= 0.9;
      if (e.aim <= 0 && live) { e.dash = R.dashSecs; e.vx = Math.cos(toShip) * R.dashSpeed; e.vy = Math.sin(toShip) * R.dashSpeed; sfx.dash(); } }
    else if (!e.leave && raiderOn(e) && e.age > 1.2) { e.shoot -= dt; if (e.shoot <= 0 && live) { e.shoot = rnd(R.fire.gap[0], R.fire.gap[1]) * fireSlow(); e.aim = R.aimSecs; } }
    if (e.age > R.stay && !e.leave && e.dash <= 0 && e.aim <= 0) { e.leave = true; e.vx = Math.sign(e.vx || 1) * R.leaveSpeed; e.vy = 0; }
    e.x += e.vx * dt; e.y = wrapY(e.y + e.vy * dt);
    if (!e.leave && e.age > 1.2) e.x = wrapX(e.x);
    return false;
  },
};
const raiderDef = kind => ENEMIES[kind] || ENEMIES.manta;
const raiderMax = () => boss || bossT > 0 ? 0 : Math.min(RAID.atOnce.find(([w]) => wave >= w)[1] + Math.floor(crowdK() - 1), Math.max(raiders.length, raidersLeft));   // never more than the wave still needs
function enemyDelay() { const d = RAID.spawnDelay; return (Math.max(d.min, d.start + wave * d.perWave) + rnd(0, d.random)) * S().raiderDelay; }
const enemyShotsMax = () => Math.min(RAID.shotsAtOnce + Math.floor((wave - 1) / RAID.shotsGrowEvery), RAID.shotsAtOnceMax);
const fireSlow = () => wave >= RAID.lateFireWave ? RAID.lateFireSlow : 1;
function raiderKind() {
  const o = ENEMY_DATA.needleOdds;
  if (ENEMIES.needle && Math.random() < clamp(o.base + (wave - 1) * o.perWave + runScore() * o.perScore, o.min, o.max)) return "needle";
  const pool = Object.keys(ENEMIES).filter(k => (ENEMIES[k].weight || 0) > 0 && wave >= (ENEMIES[k].fromWave || 1));
  let r = Math.random() * pool.reduce((t, k) => t + ENEMIES[k].weight, 0);
  for (const k of pool) { r -= ENEMIES[k].weight; if (r < 0) return k; }
  return pool[pool.length - 1] || "manta";
}
function spawnEnemy(kind) {
  kind = kind || raiderKind();
  const R = raiderDef(kind), left = Math.random() < 0.5, spd = R.speed, y0 = rnd(30, PH - 30);
  // group raiders (Mantas, Skimmers) may come as a group that flies in formation
  let n = 1;
  if (R.group) {
    if (wave >= RAID.groupWave && Math.random() < RAID.groupChance) n = wave >= RAID.group3Wave && Math.random() < 0.5 ? 3 : 2;
    n = Math.max(1, Math.min(n, raiderMax() - raiders.length));
  }
  const grp = n > 1 ? { turn: rnd(0.8, 1.8), vy: 0, t: -1 } : null;
  for (let k = 0; k < n; k++)
    raiders.push({ kind, x: (left ? -10 - k * 16 : FW + 10 + k * 16), y: wrapY(y0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 16), vx: (left ? 1 : -1) * spd, vy: 0,
      turn: rnd(0.8, 1.8), shoot: rnd(0.6, 1.2) + k * 0.4, age: -k * 16 / spd, dash: 0, aim: 0, leave: false, snd: k * 0.1, grp, hp: R.hp || 1, flash: 0 });
}
const enemyRadius = e => raiderDef(e.kind).r;
const raiderOn = e => e.x > -8 && e.x < FW + 8;
const raiderSafe = e => raiderOn(e) && e.age > RAID.safeSecs;          // fairness: nothing hits or is hit on the way in
function raiderShot(e, a, spd = RAID.shotSpeed) {   // always one shot; none while the sky already holds enough
  if (eshots.length >= enemyShotsMax()) return;
  sfx.eshot();
  eshots.push({ x: e.x, y: e.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: RAID.shotLife, k: e.kind });
}
// a raider's gun (def.fire): aim "player" (with a spread that can tighten) or "random"
function raiderFire(e, R, toShip) {
  const F = R.fire || {};
  e.shoot = rnd(F.gap[0], F.gap[1]) * fireSlow();
  const spd = RAID.shotSpeed * (F.speed || 1);
  if (F.aim === "player") {
    let err = F.spread || 0;
    if (F.spreadPerWave || F.spreadPerScore) err = Math.max(F.spreadMin || 0, err - wave * (F.spreadPerWave || 0) - runScore() * (F.spreadPerScore || 0));
    raiderShot(e, toShip + rnd(-err, err), spd);
  } else raiderShot(e, Math.random() * Math.PI * 2, spd);
}
function updateEnemy(dt) {
  if (state === "play" && !clearing && raiders.length < raiderMax()) {
    enemyTimer -= dt;
    if (enemyTimer <= 0) { spawnEnemy(); enemyTimer = enemyDelay() * (raiders.length > 1 ? 0.7 : 1); }
  }
  const live = ship && ship.alive && state === "play";
  for (const e of raiders) {
    e.age += dt;
    const R = raiderDef(e.kind);
    const toShip = live ? Math.atan2(wdy(ship.y - e.y), wdx(ship.x - e.x)) : 0;
    const ai = RAIDER_AI[R.ai] || RAIDER_AI.cruise;
    if (ai(e, R, dt, toShip, live) && R.fire && R.fire.gap) {
      e.shoot -= dt;
      if (e.shoot <= 0 && live && raiderOn(e)) raiderFire(e, R, toShip);
    }
    if (e.flash > 0) e.flash -= dt;
    e.snd -= dt;
    if (e.snd <= 0 && raiderOn(e) && R.hum) {        // engine hum
      e.snd = R.humGap || 0.2;
      const hi = Math.floor(e.age * (R.humRate || 5)) % 2;
      tone(R.hum[hi ? 0 : 1], 0.1, "square", MUSIC.raiderHumVol);
    }
  }
  raiders = raiders.filter(e => !((e.vx > 0 && e.x > FW + 12) || (e.vx < 0 && e.x < -12)) || (raiderDef(e.kind).ai === "lancer" && !e.leave && e.age <= 1.2));
  for (const m of mines) m.t += dt;
  mines = mines.filter(m => m.t < MINE_LIFE);
}
function killEnemy(e, byPlayer, chargeAbility = true) {
  const p = pal(), R = raiderDef(e.kind), st = S();
  explode(e.x, e.y, raiderCol(e.kind, p), 22, 60);
  explode(e.x, e.y, "#ffffff", 8, 30);
  sfx.enemy();
  if (byPlayer) {
    let pts = R.points + (e.kind === "needle" ? st.needleBonus : 0);
    pts = Math.round(pts * st.raiderPoints);
    if (st.raiderGem > 0) gems.push({ x: wrapX(e.x), y: wrapY(e.y), vx: 0, vy: 0, life: gemLife() });
    addScore(pts); popup(e.x, e.y - 6, pts); statKill(R.stat || e.kind);
    if (R.achievement) unlock(R.achievement);
    if (R.feat) prFeat(R.feat);
    prXP(R.xp || 1);
    if (chargeAbility) chargeSlot1(CFG.charge.raider);
  }
  raiders = raiders.filter(x => x !== e);
  if (state === "play" && raidersLeft > 0) raidersLeft--;
  if (enemyTimer > 1) enemyTimer = 1;
}
const raiderCol = kind => (ENEMY_COL[kind] || ENEMY_COL.manta)[0];
function killMine(m, byPlayer) {
  m.t = MINE_LIFE; explode(m.x, m.y, ENEMY_COL.flitter[0], 6, 30);
  if (byPlayer) { addScore(MINE_POINTS); popup(m.x, m.y - 6, MINE_POINTS); }
}

// ---------- the Harrow (boss ship, every 5th wave) ----------
// Slides in from the top and drifts side to side. It fires one aimed shot at a time
// and sometimes calls 2 Flitters; a little quicker once it's half broken.
const isBossWave = w => w % BOSS.every === 0;
function spawnBoss() {
  const n = wave / BOSS.every, hp = BOSS.hp + BOSS.hpStep * (n - 1);
  boss = { x: FW / 2, y: -14, hp, max: hp, t: 0, atk: 2.2, step: 0, flash: 0, nv: 0 };
  bannerText = BOSS.name; bannerText2 = "SHOOT IT DOWN"; bannerTimer = 2; sfx.boss();
}
const bossRect = (x, y, pad = 0) => boss && Math.abs(wdx(x - boss.x)) < BOSS.w / 2 + pad && Math.abs(wdy(y - boss.y)) < BOSS.h / 2 + pad;
function updateBoss(dt) {
  if (bossT > 0 && state === "play" && !clearing) { bossT -= dt; if (bossT <= 0) spawnBoss(); }
  if (!boss) return;
  const b = boss;
  b.t += dt; b.flash = Math.max(0, b.flash - dt);
  const home = BOSS.home, rage = b.hp < b.max / 2;
  if (b.y < home && !b.ph) b.y = Math.min(home, b.y + 24 * dt);
  else {                                           // drift side to side (smoothly from where it arrived)
    b.ph = (b.ph || 0) + dt * (rage ? 0.7 : 0.5);
    b.x = FW / 2 + Math.sin(b.ph) * (FW / 2 - 30); b.y = home + Math.sin(b.ph * 2.6) * 10;
  }
  if (!b.ph || !(ship && ship.alive && state === "play")) return;
  b.atk -= dt;
  if (b.atk > 0) return;
  b.atk = BOSS.shotGap[rage ? 1 : 0];
  // one aimed shot at a time (no bursts, fans, rings or mines); every 4th move calls 2 Flitters instead
  if (b.step++ % BOSS.flittersEvery === BOSS.flittersEvery - 1) { for (let k = 0; k < BOSS.flitters; k++) flitters.push({ x: b.x + rnd(-10, 10), y: b.y + 6, vx: 0, vy: 20, ph: rnd(0, 6), age: 0, dead: false }); }
  else raiderShot({ x: b.x, y: b.y + 4, kind: "boss" }, Math.atan2(wdy(ship.y - b.y - 4), wdx(ship.x - b.x)), RAID.shotSpeed * BOSS.shotSpeed);
}
function hitBoss(dmg, x, y, chargeAbility = true) {
  if (!boss || boss.y < 4) return false;
  boss.hp -= dmg; boss.flash = 0.08;
  explode(x, y, "#ffffff", 3, 30);
  if (boss.hp <= 0) killBoss(chargeAbility);
  else playSound("bossHit", 1 + boss.hp * 4 / 160);
  return true;
}
function killBoss(chargeAbility = true) {
  const b = boss, p = pal(), n = wave / BOSS.every, pts = BOSS.points * n;
  for (let k = 0; k < 4; k++) explode(b.x + rnd(-10, 10), b.y + rnd(-4, 4), k % 2 ? "#ffffff" : ENEMY_COL.boss[0], 26, 70);
  for (let k = 0; k < BOSS.gems; k++) gems.push({ x: wrapX(b.x + rnd(-12, 12)), y: wrapY(b.y + rnd(-4, 6)), vx: rnd(-25, 25), vy: rnd(-10, 30), life: gemLife() + 3 });
  addScore(pts); popup(b.x, b.y - 8, pts); statKill("harrow");
  prFeat(BOSS.feat); prXP(BOSS.xp); if (chargeAbility) chargeSlot1(CFG.charge.boss);
  bannerText = "HARROW DOWN!"; bannerText2 = ""; bannerTimer = 1.6;
  sfx.bossDown();
  boss = null; eshots = eshots.filter(s => s.k !== "boss");
}

// ---------- comets (fast meteors that streak across once, from wave 2) ----------
const cometDelay = () => rnd(COMET.gap[0], COMET.gap[1]) * Math.max(COMET.quickenMin, 1 - (wave - COMET.fromWave) * COMET.quickenPerWave) / crowdK();
function updateComets(dt) {
  if (state === "play" && !clearing && wave >= COMET.fromWave) {
    cometTimer -= dt;
    if (cometTimer <= 0) {
      cometTimer = cometDelay();
      // aim through a point near the middle, from a random edge, with a warning first
      const side = Math.floor(Math.random() * 4), tx = rnd(FW * 0.25, FW * 0.75), ty = rnd(PH * 0.25, PH * 0.75);
      const x = side === 0 ? -8 : side === 1 ? FW + 8 : rnd(0, FW), y = side === 2 ? -8 : side === 3 ? PH + 8 : rnd(0, PH);
      const a = Math.atan2(ty - y, tx - x), spd = Math.min(COMET.speed + wave * COMET.speedPerWave, COMET.speedMax);
      comets.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, warn: COMET.warn, seed: Math.floor(rnd(0, 9999)), spin: 0, trail: [] });
      sfx.comet();
    }
  }
  for (const c of comets) {
    if (c.warn > 0) { c.warn -= dt; continue; }
    c.trail.unshift([c.x, c.y]); if (c.trail.length > 10) c.trail.pop();
    c.x += c.vx * dt; c.y += c.vy * dt; c.spin = (c.spin + dt * 20) % SPIN_FRAMES;
  }
  comets = comets.filter(c => c.warn > 0 || (c.x > -20 && c.x < FW + 20 && c.y > -20 && c.y < PH + 20));
}
const cometOn = c => c.warn <= 0 && c.x > -4 && c.x < FW + 4 && c.y > -4 && c.y < PH + 4;
function killComet(c, byPlayer, chargeAbility = true) {
  const x = c.x, y = c.y;
  c.x = c.y = -999; c.warn = 0;
  explode(x, y, pal().rock, 14, 60); explode(x, y, "#ffffff", 6, 40);
  sfx.enemy();
  if (byPlayer) {
    addScore(COMET.points); popup(x, y - 6, COMET.points); statKill("comet");
    gems.push({ x: wrapX(x), y: wrapY(y), vx: 0, vy: 0, life: gemLife() });
    if (chargeAbility) chargeSlot1(CFG.charge.comet);
  }
}

// ---------- Flitters (tiny one-hit moths of light, in flocks) ----------
const FLIT_SAFE = FLIT.safeSecs;    // seconds after entering before a Flitter can hit or be hit (fairness rule)
function spawnFlock() {
  const n = Math.min(FLIT.flockMax, FLIT.flock + Math.floor((wave - FLIT.fromWave) / FLIT.flockGrowEvery));
  let ex = 0, ey = 0;
  for (let t = 0; t < 12; t++) {                   // a spot on an edge, well away from the ship
    const side = (Math.random() * 4) | 0;
    ex = side === 0 ? 0 : side === 1 ? FW - 1 : rnd(0, FW); ey = side === 2 ? 0 : side === 3 ? PH - 1 : rnd(0, PH);
    if (!ship || wdist(ex, ey, ship.x, ship.y) > 90) break;
  }
  for (let k = 0; k < n; k++) flitters.push({ x: wrapX(ex + rnd(-10, 10)), y: wrapY(ey + rnd(-10, 10)), vx: 0, vy: 0, ph: rnd(0, 6.3), age: 0 });
  sfx.flock();
}
function updateFlitters(dt) {
  const sp = FLIT.speed + Math.min(FLIT.speedPerWaveMax, wave * FLIT.speedPerWave);
  const chase = ship && ship.alive && ship.warping <= 0 && state === "play";
  for (const f of flitters) {
    f.age += dt; f.ph += dt * 5;
    let tx, ty;
    if (chase) { const dx = wdx(ship.x - f.x), dy = wdy(ship.y - f.y), d = Math.hypot(dx, dy) || 1; tx = dx / d; ty = dy / d; }
    else { tx = Math.cos(f.ph * 0.2); ty = Math.sin(f.ph * 0.2); }
    const wob = Math.sin(f.ph) * 0.9;              // flutter from side to side
    f.vx += ((tx - ty * wob) * sp - f.vx) * Math.min(1, dt * 2);
    f.vy += ((ty + tx * wob) * sp - f.vy) * Math.min(1, dt * 2);
    f.x = wrapX(f.x + f.vx * dt); f.y = wrapY(f.y + f.vy * dt);
  }
  flitters = flitters.filter(f => !f.dead);
  if (state === "play" && !clearing && flitQ > 0) {
    flitTimer -= dt;
    if (flitTimer <= 0) { flitQ--; flitTimer = rnd(FLIT.gap[0], FLIT.gap[1]) + FLIT.gapExtra; spawnFlock(); }
  }
}
function killFlitter(f, byPlayer, chargeAbility = true) {
  if (f.dead) return;
  f.dead = true;
  explode(f.x, f.y, ENEMY_COL.flitter[0], 6, 30);
  if (byPlayer) { const pts = Math.round(FLIT.points * speedMul()); addScore(pts); if (pts > FLIT.points) popup(f.x, f.y - 5, pts); statKill("flitter"); prXP(1); if (chargeAbility) chargeSlot1(CFG.charge.flitter); sfx.flit(); }
}
const flitHit = (f, x, y, r) => !f.dead && f.age > FLIT_SAFE && wdist(x, y, f.x, f.y) < r;
