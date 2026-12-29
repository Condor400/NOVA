"use strict";
/* NOVA tuner: damage numbers
   Flies a gun against one target that every shot hits, by the rules of fire(), updateBolts() and sigNeed() (game/player.js) and of a
   hit (gunBonus() in game/combat.js), and counts. When those rules change, change them here too.
   Not counted: splash and what a bolt pulls in, kills a shot flies through, misses, and the ship's own speed. */

const DMG_SECS = 60, DMG_WARM = 6, DMG_DT = 1 / 60;            // seconds flown, seconds left out at the start (the first bolt has to load), one frame
const DMG_OVER = ABILITIES.find(A => A.type === "overdrive");

// a ship's stats and gun. build: "stock" (nothing earned, standard parts), "yours" (this device's save), "max" (all it can earn)
function dmgBuild(h, build) {
  const o = build === "yours" ? shipBuild(h) : build === "max" ? fullBuild(h) : { ship: h, fit: fitClean({}, h.id) };
  return { h, o, st: computeStats(o), gun: shipGun(h, o.fit), orbs: build === "stock" ? h.orbiters || [] : orbitersOf(h) };
}
// can ship h fly with OVERDRIVE?
const dmgHasOver = h => (h.starter || CFG.loadout.starter) === DMG_OVER.id || (h.abilities || []).includes(DMG_OVER.id);

// how gun w flies with stats st. at: { px to the target, heavy: a boss or elite, ship: the ship that flies it, if any }, over: in OVERDRIVE, bolts: with its signature bolts
function dmgRun(w, st, at, over, bolts) {
  const A = over ? DMG_OVER : {}, C = w.charged, only = !!C && !!C.only;
  const speed = st.shotSpeed * (w.speedMul || 1), life = st.shotLife * (w.lifeMul || 1);
  const bSpeed = C ? speed * (C.speedMul || 1) : 0, bLife = C ? life * (C.lifeMul || 1) : 0;
  const bonus = (flew, heavy = at.heavy) => (w.closeDmg && flew < w.closeSecs ? w.closeDmg : 0) + (w.heavyDmg && heavy ? w.heavyDmg : 0);
  const t = at.px / speed, bt = C ? at.px / bSpeed : 0;
  const hits = t <= life, bHits = !!C && (!!C.toEdge || bt <= bLife);          // a toEdge bolt flies on to the edge of the field
  const dmg = st.damage + bonus(t), bDmg = C ? st.damage + (C.dmg | 0) + st.boltDamage + bonus(bt, at.heavy && !(at.ship && at.ship.boltHeavy === false)) : 0;
  const gap = st.fireGap * (w.gapMul || 1) * (A.gapMul || 1), room = st.shots + (A.extraShots || 0), n = only ? 0 : Math.max(1, w.count || 1);
  const rearm = C ? (C.rearm || 0) * st.boltRearm * st.fireGap / STAT_DEFS.fireGap.base : 0;
  const need = C ? Math.max(1, Math.round((C.rearm || 0) / (STAT_DEFS.fireGap.base * (w.gapMul || 1)) * CFG.sigMeter.share)) * st.boltRearm : 0;
  const stack = CFG.sigMeter.stack;                                           // bolts are launched as soon as they load
  let fireT = 0, wingT = 0, meter = 0, rounds = 0, sent = 0, held = 0, frames = 0, sum = 0, bSum = 0, air = [], bAir = [];
  for (let f = 0; f < DMG_SECS / DMG_DT; f++) {
    const now = f * DMG_DT, count = now >= DMG_WARM;
    if (count) frames++;
    air = air.filter(end => { if (end > now) return true; if (hits) { for (let i = 0; i < n && meter < need * stack - 1e-6; i++) meter++; if (count) sum += dmg * n; } return false; });
    bAir = bAir.filter(b => { if (b.end > now) return true; if (bHits && count) bSum += bDmg * b.n; return false; });
    if (wingT > 0) wingT -= DMG_DT * (A.boltRate || 1);
    if (bolts && C && !only && !over && meter >= need - 1e-6 && wingT <= (stack - 1) * rearm + 1e-6) {
      bAir.push({ end: now + (bHits ? bt : bLife), n: 1 });
      wingT = Math.max(0, wingT) + rearm; meter = Math.max(0, meter - need);
      if (count) sent++;
    }
    fireT -= DMG_DT;
    if (fireT > 0) continue;
    if ((only ? bAir : air).length >= room + (only ? 0 : w.room | 0)) { if (count) held++; continue; }
    fireT = gap;
    const bolt = bolts && C && (only || wingT <= 0 && over && bAir.length < room);
    if (!only) { air.push(now + (hits ? t : life)); if (count) rounds += n; }
    if (!bolt) continue;
    const k = A.bothWings ? 2 : 1;
    bAir.push({ end: now + (bHits ? bt : bLife), n: k });
    wingT = rearm;
    if (count) sent += k;
  }
  const secs = DMG_SECS - DMG_WARM;
  return { dps: (sum + bSum) / secs, gap, rate: rounds / secs, bolts: sent / secs * 60, dmg: n ? dmg : 0, bDmg, room: room + (only ? 0 : w.room | 0),
    held: held / frames > 0.05,                                                // the limit of shots on screen slows it down
    range: n ? speed * life : 0, bRange: bSpeed * bLife, hits: n ? hits : bHits };
}
// damage a second from the ship's orbiters that shoot aliens (updateOrbiters() in game/abilities.js), on average half a frame late
const dmgOrbs = (g, at) => g.orbs.map(id => ORB_CLASSES[id]).filter(c => orbFires(c) && c.targets !== "rocks" && at.px <= c.range * g.st.orbiterRange / statBase("orbiterRange"))
  .reduce((sum, c) => sum + 1 / (c.fireRate * g.st.orbiterGap / statBase("orbiterGap") + DMG_DT / 2), 0);
// the four ways to fly it
function dmgAll(w, st, at) {
  return { round: dmgRun(w, st, at, false, false), bolt: dmgRun(w, st, at, false, true),
    overRound: dmgRun(w, st, at, true, false), overBolt: dmgRun(w, st, at, true, true) };
}
// fn() with every value as data/config/ has it
function dmgShipped(fn) {
  const keep = { ships: tuned.ships, weapons: tuned.weapons }, all = [...SHIPS.filter(h => keep.ships[h.id]), ...TUNE_GUNS.filter(w => keep.weapons[tuneId(w)])];
  if (!all.length) return fn();
  tuned.ships = {}; tuned.weapons = {}; all.forEach(tuneApply);
  try { return fn(); } finally { Object.assign(tuned, keep); all.forEach(tuneApply); }
}
