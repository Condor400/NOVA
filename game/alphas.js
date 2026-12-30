"use strict";
/* NOVA: alphas (b65 mini bosses, from the alien rework doc)
   An alpha is an oversized Vetch that leads the sectors in ENEMY_DATA.alphas.schedule,
   with the normal aliens still flying. One flies at a time, or both together deep in a run (CFG.expedition.depths), and the wave isn't won until they are down.
   An alpha steers clear of a black hole's pull and of pulsar beams, and a beam
   that does catch it only scorches it (pulsarDmg; the Gyre takes nothing). Nothing can pull or pin an alpha.
   b87 (Connor): your abilities hurt an alpha whose entry says abilities: true (the Gyre), by their boss numbers
   (bossDamage, at most bossHits); the others still shrug them off.
   THE GYRE (Connor's saucer): a living disc that dogfights you. It flies like your ship (heading, thrust, top speed,
   turn rate) but faster and with a wider turn, works round behind you, and when it has you lined up its rim cores
   spin up (the red tell), it fires a short aimed burst and boosts past. Then it must swing round: that wide turn is
   your window.
   THE MARAUDER: a raider gunship the hive wears. It has guns only on its sides, so it flies past you, not at you, and
   fires a broadside as it goes by; then it must come about, its hot engines to you. Each battery can be shot out.
   THE BOMBARD: a torpedo boat. It comes at you bow on, fires a pair of homing torpedoes and breaks away. They can be
   shot, led into meteors, or led back into the ship that fired them; a hit on its tubes as they glow sets one off inside.
   THE HAULER: a tug. It hooks a meteor, tows it past you, whirls it round on the cable and lets go. Break the meteor.
   THE MIRAGE: a spy ship with two holograms that dive at you with it. Pop them, or find the one that doesn't flicker.
   THE FIREBRAND: a fuel tanker that circles you and leaves a wall of burning fuel. Its tanks go up while it burns.
   b82 (Connor): the mini bosses are the fast hunters, the Gyre and THE STALKER (a cloaked Ravager alpha: it circles you
   as a shimmer your shots pass through, then decloaks, flares red and lunges; after each lunge it hangs dazed and solid,
   and a lunge into a meteor hurts it). These five warships are BIG ELITES (ENEMY_DATA.alphas.bigElites): they
   share the same slot and come in the sectors ENEMY_DATA.alphas.schedule gives them, a little weaker.
   A mini boss is one fight over two sectors: at half its hull it gets away (alphaPart, startFlee), and it comes back
   later in the schedule, partly healed, to fight to the end.
   Each type is an entry in ALPHA_TYPES: spawn, update, hit (a player shot), draw, and flee for a mini boss (how it
   leaves at half its hull: the Gyre jumps to warp, the Stalker cloaks for good; true once it is gone). Tuning: ENEMY_DATA.alphas. */
const ALPHA = ENEMY_DATA.alphas;
let alphaMate = null, alphaQ = [];   // alphaMate: the second mini boss of a paired wave (only while `alpha` is one); alphaQ: kinds still to come
let alpha = null, alphaT = 0;
const BIG = ALPHA && ALPHA.bigElites;
const alphaList = () => alphaMate ? [alpha, alphaMate] : alpha ? [alpha] : [];
// who comes to wave w: nobody, the scheduled mini boss or big elite, or both mini bosses on a dive that pairs them
function alphaKinds(w) {
  const k = ALPHA && !isBossWave(w) && ALPHA.schedule[starPos(w)];
  return !k || !ALPHA_TYPES[k] ? [] : diveRules(w).pair && !isBigElite(k) ? ALPHA.order : [k];
}
// how often a mini boss has grown by wave w: once per depth (CFG.expedition.depths)
const alphaVisit = w => Math.min(depthOf(w) + 1, ALPHA.visitMax);
// which half of its fight a mini boss brings to wave w, from the schedule (so a resumed run agrees): its 1st, 3rd ...
// sector of a dive is a fight it flees from, the next one is its return. "": a whole fight (no return is scheduled)
function alphaPart(kind, w) {
  const at = [], first = w - starPos(w);
  for (let p = 1; p <= EXPED.sectors; p++) if (alphaKinds(first + p).includes(kind)) at.push(p);
  const i = at.indexOf(starPos(w));
  return i < 0 || isBigElite(kind) ? "" : i % 2 ? "back" : i + 1 < at.length ? "flee" : "";
}
// at each new wave: does a mini boss or a big elite come?
function planAlpha() {
  alpha = alphaMate = null; alphaT = 0; alphaQ = [];
  if (state === "title") return;
  alphaQ = alphaKinds(wave).slice();
  if (!alphaQ.length) return;
  const d = isBigElite(alphaQ[0]) ? BIG.delay : ALPHA.delay;
  alphaT = rnd(d[0], d[1]);
}
// can a shot hit it right now? (not before it is in the field, once it flees, or while the Stalker is cloaked)
const alphaSolid = g => g.in && (g.kind !== "stalker" || stalkerSolid(g));
// how near its middle a shot must pass to hit it (before the shot's own pad); hitPad: extra px for shots only, for art that reaches past r
const alphaShotR = G => G.r + 1 + (G.hitPad || 0);
const isBigElite = kind => !!BIG && BIG.kinds.includes(kind);
const alphaBusy = () => !!alpha || alphaT > 0;
const angTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
function spawnAlpha(kind) {
  kind = kind || alphaQ.shift() || ALPHA.order[0];
  // b82: a big elite takes its elite numbers (hp, points, iridium, xp) over its alpha entry; its visit goes by the wave
  const elite = isBigElite(kind), easy = !elite && alphaVisit(wave) === 1 && ALPHA[kind].easy,
    D = elite ? Object.assign({}, ALPHA[kind], BIG[kind]) : easy && fieldK() < easy.fieldMax ? Object.assign({}, ALPHA[kind], easy) : ALPHA[kind], T = ALPHA_TYPES[kind];
  const visit = elite ? 1 + Math.floor((wave - 1) / BIG.hpEvery) : alphaVisit(wave), max = D.hp + D.hpStep * (visit - 1), P = entrySpot();
  const part = alphaPart(kind, wave), hp = part === "back" ? max * ALPHA.retreat.back : max;
  const g = { kind, D, x: P.horiz ? P.x - P.dx * 6 : P.x, y: P.y, vx: P.dx * D.enter, vy: P.dy * D.enter, hp, max, part, t: 0, st: "in", stT: 0,
    flash: 0, pcool: 0, in: !P.horiz, rage: false, touched: false, visit, elite };
  if (alpha) alphaMate = g; else alpha = g;
  T.spawn(g, D);
  if (alphaQ.length) alphaT = EXPED.pairSecs;
  if (!elite) alphaEscort(diveRules(wave).escort);
  codexSee("alpha." + kind); statAlphaStart(kind, hp);
  if (elite) codexSee("bigelite");
  bannerText = elite ? "ELITE " + D.name.replace(/^THE /, "") : D.name; bannerText2 = ""; bannerTimer = 1.2;   // a short call-out, no boss fanfare
  const snd = playSound(D.arrive || "comet");
  if (snd && D.arrive) snd.keep = true;                    // a busy fight can't cut its entrance short
}
// elites that fly in with a mini boss; the wave waits for them too
function alphaEscort(n) {
  for (let k = 0; k < n; k++) {
    const at = raiders.length;
    spawnEnemy(raiderKind());
    raidersLeft += raiders.length - at;
    if (raiders[at] && !raiders[at].elite) makeElite(raiders[at]);
  }
}
const ALPHA_RUNS = ["fire", "ram", "lunge", "swing"];   // the states that are an attack run (run stats)
function updateAlpha(dt) {
  if (alphaT > 0 && state === "play" && !clearing) { alphaT -= dt; if (alphaT <= 0 && !alphaMate) spawnAlpha(); }
  for (const a of alphaList()) flyAlpha(a, dt);
}
function flyAlpha(a, dt) {
  if (a.st === "flee") { fleeAlpha(a, dt); return; }
  a.t += dt; a.stT -= dt;
  if (a.flash > 0) a.flash -= dt;
  if (a.pcool > 0) a.pcool -= dt;
  const st = a.st;
  ALPHA_TYPES[a.kind].update(a, a.D, dt, ship && ship.alive && state === "play");
  if (a.st !== "lunge" && a.st !== "flee") alphaOffStars(a, a.D, dt);
  if (a.st !== st && ALPHA_RUNS.includes(a.st)) statAlphaAdd(a.kind, "runs");
  if (a.st === "flee" || !alphaList().includes(a)) return;
  if (!a.in && a.x > 0 && a.x < FW && a.y > 0 && a.y < PH) a.in = true;
  if (a.in) { a.x = wrapX(a.x); a.y = wrapY(a.y); }
}
// the neutron stars on the field now, as { x, y, r }
function alphaStars() {
  const out = [];
  for (const v of evRuns()) {
    if (v.won) continue;
    if (v.id === "pulsar") out.push({ x: v.x, y: v.y, r: v.coreR });
    else if (v.id === "kilonova" && !v.stage.remnant) for (const s of v.merged ? [v] : v.s) out.push({ x: s.x, y: s.y, r: v.E.coreR });
    else if (v.id === "blackhole" && v.tide && !v.tide.gone) out.push({ x: v.tide.x, y: v.tide.y, r: v.E.tidal.coreR });
  }
  return out;
}
// a neutron star is solid to it: whatever carried it there (a drifting star, a stun, a kick), it slides off the disc
function alphaOffStars(g, G, dt) {
  for (const s of alphaStars()) {
    const dx = wdx(g.x - s.x), dy = wdy(g.y - s.y), d = Math.hypot(dx, dy) || 0.01, gap = s.r + G.r + 2 - d;
    if (gap <= 0) continue;
    const k = Math.min(gap, ALPHA.starPush * dt) / d;
    g.x += dx * k; g.y += dy * k;
  }
}
// a push away from the black hole's pull, neutron stars and pulsar beams; a live beam that catches it scorches it
function alphaAvoid(g, G, want) {
  let ax = 0, ay = 0, by = false;
  for (const s of alphaStars()) {
    const R = s.r + G.r + ALPHA.starAvoid, dx = wdx(g.x - s.x), dy = wdy(g.y - s.y), d = Math.hypot(dx, dy) || 0.01;
    if (d >= R) continue;
    by = true;                                       // round it, not just off it: it keeps to the side it first took
    if (!g.round) g.round = dx * Math.sin(want) - dy * Math.cos(want) < 0 ? -1 : 1;
    const k = (1 - d / R) * 2.5, t = k * 0.6 * g.round;
    ax += dx / d * k - dy / d * t; ay += dy / d * k + dx / d * t;
  }
  if (!by) g.round = 0;
  for (const v of evRuns()) {
    if (v.won) continue;
    if (v.id === "blackhole") {
      const R = v.R * G.holeAvoid, C = v.stage.corner, dx = C ? g.x - v.x : wdx(g.x - v.x), dy = C ? g.y - v.y : wdy(g.y - v.y), d = Math.hypot(dx, dy) || 0.01;   // in a corner it doesn't reach across the edges
      if (d < R) { const k = (1 - d / R) * 2.5; ax += dx / d * k; ay += dy / d * k; }
    } else if (v.id === "pulsar" && (v.ph === "warn" || v.ph === "on")) {
      for (let k = 0; k < v.stage.beams; k++) {
        const W = v.T.half(v, k), q = v.T.near(v, k, g.x, g.y), d = Math.abs(q.d);
        if (q.r > (v.len[k] || 0) + G.r) continue;
        if (d < W + G.r + G.beamAvoid) {                 // sidestep straight off the beam
          const k2 = (1 - d / (W + G.r + G.beamAvoid)) * 2 * (q.d < 0 ? -1 : 1);
          ax += q.nx * k2; ay += q.ny * k2;
        }
        if (v.ph === "on" && G.pulsarDmg > 0 && d < W + G.r && g.pcool <= 0) {   // caught: scorched, not destroyed
          g.pcool = G.pulsarCool; spark(g.x, g.y, "#bff4ff", 10, 50); statBy = "event"; alphaDamage(g, G.pulsarDmg, false); statBy = "";
        }
      }
    }
  }
  return [ax, ay];
}
// blends the avoid push into a wanted heading
function alphaSteer(g, G, want) {
  const [ax, ay] = alphaAvoid(g, G, want);
  if (!ax && !ay) return want;
  const w = Math.min(1, Math.hypot(ax, ay));
  return Math.atan2(Math.sin(want) * (1 - w) + ay, Math.cos(want) * (1 - w) + ax);
}
// one aimed alpha shot (never held back by the aliens' shot limit)
function alphaFire(g, a, spd, big, life = 1) {
  a += beaconMiss(g.x, g.y);
  eshots.push({ x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: RAID.shotLife * ENEMY_DATA.bossShotLife * life, k: g.kind, big: big || 0 });
  sfx.eshot();
}
// b87: the alpha your abilities can hurt right now (its entry has abilities: true), or null
const alphaAb = () => alphaList().find(g => g.in && g.D.abilities) || null;
// a player shot (or orbiter shot) vs the alpha; ability bolts pass by one that shrugs off abilities, an ally's don't. true if it was used up.
const alphaShot = (s, W, T) => alphaList().some(g => alphaShotAt(g, s, W, T));
function alphaShotAt(g, s, W, T) {
  const block = ALPHA_TYPES[g.kind].block;           // something of its own in the way (the Bombard's torpedoes, the Mirage's holograms; ability bolts pop them too)
  if (block && block(g, g.D, s)) { s.life = 0; return true; }
  if (!g.in || (s.ab && !s.wm && !g.D.abilities)) return false;   // s.wm: an ally's shot hurts them all
  const res = ALPHA_TYPES[g.kind].hit(g, g.D, s);    // 0: missed; a number: that many x damage; { part }: a part of it, its type's part() says what that does
  const mine = statBy === "gun" || statBy === "sig";    // run stats: your own rounds that came close, and that hit
  if (mine && !(s.near && s.near.has(g)) && wdist(s.x, s.y, g.x, g.y) < alphaShotR(g.D) + (s.pad || 0) + STAT_NEAR && !(g.kind === "stalker" && !stalkerSolid(g))) {
    (s.near = s.near || new Set()).add(g); statAlphaAdd(g.kind, "near");
  }
  if (!res) return false;
  if (mine) statAlphaAdd(g.kind, "hits");
  s.life = 0;
  if (s.cap) { if (s.cap.n >= s.cap.max) { explode(s.x, s.y, "#8a8aa0", 2, 20); return true; } s.cap.n++; }   // an ability's spent bolts fizzle, as on a boss
  if (s.burst) sigBoom(s);
  const B = shotSplash(W, T); if (B) splashAt(s.x, s.y, B.splash, null, B);
  const dmg = (s.dmg || 1) + gunBonus(W, s.l0 ? s.l0 - s.life : 0, !s.plain);
  alphaDamage(g, res.part ? ALPHA_TYPES[g.kind].part(g, g.D, res, dmg) : dmg * res);
  return true;
}
function alphaDamage(g, dmg) {
  if (g.st === "flee") return;
  dmg *= beaconWeak("boss", g.x, g.y, g.D.r);
  const floor = g.part === "flee" ? g.max * ALPHA.retreat.at : 0;   // it is gone before a hit can take it lower
  dmg = Math.min(dmg, g.hp - floor);
  statDamage(g.kind, dmg); g.hp -= dmg; g.flash = 0.1; sfx.raiderHit();
  if (floor && g.hp <= floor) { startFlee(g); return; }
  if (!g.rage && g.hp <= g.max / 2 && g.hp > 0) {         // phase 2
    g.rage = true; explode(g.x, g.y, "#ffffff", 16, 50);
  }
  if (g.hp <= 0) killAlpha(g);
}
// what a won fight pays, whether it went down or fled: points, iridium, an ability core and XP
function alphaPay(g) {
  const G = g.D;
  for (let k = 0; k < G.gems; k++) gems.push({ x: wrapX(g.x + rnd(-8, 8)), y: wrapY(g.y + rnd(-4, 4)), vx: rnd(-25, 25), vy: rnd(-25, 25), life: gemLife() + ENEMY_DATA.bossGemLife, src: g.kind });
  dropCore(g.x, g.y);
  popup(g.x, g.y - 8, addScore(G.points * g.visit, "alpha")); prXP(G.xp);
}
function dropAlpha(g) { if (g === alpha) alpha = alphaMate; alphaMate = null; }
// driven off (ALPHA.retreat.at of its hull left): it can't hurt or be hurt any more, and leaves in its own way
// (its type's flee, tuned by its entry's flee), heading away from you
function startFlee(g) {
  const F = g.D.flee;
  alphaPay(g); statAlphaEnd(g.kind, 2); statPower(g.kind + " driven off");
  g.st = "flee"; g.fleeT = 0; g.in = false; g.tell = false; g.cloak = 0; g.flash = 0;
  g.away = ship ? Math.atan2(wdy(g.y - ship.y), wdx(g.x - ship.x)) : Math.atan2(g.vy, g.vx);
  explode(g.x, g.y, "#ffffff", 10, 50);
  const snd = playSound(F.sound);
  if (snd) snd.keep = true;
}
function fleeAlpha(g, dt) {
  g.fleeT += dt;
  if (ALPHA_TYPES[g.kind].flee(g, g.D.flee, dt)) { dropAlpha(g); return; }
  g.x = wrapX(g.x + g.vx * dt); g.y = wrapY(g.y + g.vy * dt);
}
function killAlpha(g) {
  const G = g.D, col = ENEMY_COL[g.kind][0];
  for (let k = 0; k < 3; k++) explode(g.x + rnd(-6, 6), g.y + rnd(-3, 3), k % 2 ? "#ffffff" : col, 22, 65);
  blast(g.x, g.y, 20, [col, "#8a78c8", "#ffffff"], 2.5);
  alphaPay(g); statKill(g.kind); statAlphaEnd(g.kind, true); statPower(g.kind + " down");
  if (!g.touched) medal(g.kind, g.x, g.y);
  const T = ALPHA_TYPES[g.kind];
  if (T.die) T.die(g, G);
  sfx.big();
  dropAlpha(g);
}
// a hit on your ship while an alpha flies spoils its no-hit medal (the Bombard's medal goes by its own torpedoes instead)
function alphaHurt() { for (const g of alphaList()) if (!ALPHA_TYPES[g.kind].ownMedal) g.touched = true; }
function drawAlpha() { alphaList().forEach(drawOneAlpha); }
function drawOneAlpha(g) {
  const G = g.D, T = ALPHA_TYPES[g.kind], m = G.r * 2 + 4;
  if (T.under) T.under(g, G);                        // what it has on the field: torpedoes, a cable, holograms, fire
  if (g.jump) { gyreStreak(g, G, G.flee); return; }
  for (const ox of [0, -FW, FW]) for (const oy of [0, -PH, PH]) {
    const x = g.x + ox, y = g.y + oy;
    if (x < -m || x > FW + m || y < -m || y > PH + m) continue;
    T.body(g, G, x, y);
  }
  if (g.tell) drawTell(g.x, g.y, G.r, g.tellK || 0);
  // b66 (Connor: more mini, less boss): no boss hull bar; a small one under it while it is hurt
  if (g.hp < g.max && g.st !== "flee" && state !== "title" && !(T.hideBar && T.hideBar(g))) {
    const w = 14, x = Math.round(g.x - w / 2), y = Math.round(g.y + G.r * (G.barY || 0.45) + 4) + TOP;
    ctx.fillStyle = "#333333"; ctx.fillRect(x, y, w, 1);
    ctx.fillStyle = T.barRed && T.barRed(g) ? "#ff3048" : ENEMY_COL[g.kind][0]; ctx.fillRect(x, y, Math.round(w * clamp(g.hp / g.max, 0, 1)), 1);
  }
}
// is it touching your real ship (not a Holo Decoy), with nothing shielding you?
const alphaTouch = (g, G) => g.in && ship.inv <= 0 && !paths && !novaShield() && ship.warping <= 0 && wdist(g.x, g.y, realShip().x, realShip().y) < G.r + shipR() - 1;
const ALPHA_TYPES = {};

// ======================= THE GYRE =======================
ALPHA_TYPES.gyre = {
  spawn(g, G) { Object.assign(g, { spin: 0, cool: rnd(G.firstRun[0], G.firstRun[1]), n: 0, ft: 0 }); },
  hit: (g, G, s) => wdist(s.x, s.y, g.x, g.y) < alphaShotR(G) + (s.pad || 0) ? 1 : 0,
  body: (g, G, x, y) => gyreBody(g, G, x, y),
  // it brakes and spins up while light falls into it, then jumps to warp: a streak of light that snaps away (gyreStreak)
  flee(g, F, dt) {
    const k = g.fleeT / F.spool, brake = Math.exp(-6 * dt);
    if (k < 1) {
      g.vx *= brake; g.vy *= brake; g.spin += dt * g.D.spin * (2 + 10 * k);
      if (Math.random() < dt * (30 + 50 * k)) {
        const a = rnd(0, Math.PI * 2), r = rnd(18, 32), life = rnd(0.2, 0.32);
        particles.push({ x: g.x + Math.cos(a) * r, y: g.y + Math.sin(a) * r, vx: -Math.cos(a) * r / life, vy: -Math.sin(a) * r / life, life, max: life, color: Math.random() < 0.4 ? "#ffffff" : g.D.col[0] });
      }
      return false;
    }
    if (!g.jump) {
      g.jump = true; g.vx = g.vy = 0;
      particles.push({ x: g.x, y: g.y, vx: 0, vy: 0, life: 0.16, max: 0.16, color: g.D.col[0], flash: g.D.r + 3 });
      blastRings.push({ x: g.x, y: g.y, t: 0, life: 0.4, r: 34, col: g.D.col[0] });
      for (let i = 0; i < 26; i++) {                     // the wake it leaves along its line
        const d = rnd(0, F.dist), v = rnd(15, 70), life = rnd(0.25, 0.7);
        particles.push({ x: g.x + Math.cos(g.away) * d, y: g.y + Math.sin(g.away) * d, vx: Math.cos(g.away) * v, vy: Math.sin(g.away) * v, life, max: life, color: i % 3 ? g.D.col[0] : "#ffffff", nw: true });
      }
    }
    return g.fleeT >= F.spool + F.jump;
  },
  update(g, G, dt, live) {
    if (g.cool > 0 && g.st === "stalk") g.cool -= dt;
    const rage = g.rage, sp0 = Math.hypot(g.vx, g.vy), head = sp0 > 1 ? Math.atan2(g.vy, g.vx) : 0;
    g.spin += dt * G.spin * (rage ? G.rageSpin : 1) * (g.st === "tell" ? 3 : 1);
    let top = G.top * (rage ? G.rageTop : 1), turn = G.turn, thrust = 1, want = head;
    const dx = live ? wdx(ship.x - g.x) : 0, dy = live ? wdy(ship.y - g.y) : 0, d = Math.hypot(dx, dy), toShip = Math.atan2(dy, dx);
    const shotSpd = RAID.shotSpeed * G.shotSpeed * SEC().shotSpeed;
    g.tell = g.st === "tell" || g.st === "ramTell"; g.tellK = 1 - g.stT / (g.st === "ramTell" ? G.ramTell : G.tell);
    if (g.st === "in") {                                   // flying in: straight onto the field
      want = g.in ? head : Math.atan2(PH / 2 - g.y, FW / 2 - g.x);
      if (g.t > G.enterSecs) g.st = "stalk";
    } else if (!live) {                                    // no ship: it loops lazily
      want = head + 0.8; thrust = 0.6;
    } else if (g.st === "stalk") {                         // work round behind you (where your nose isn't)
      const bx = ship.x - Math.sin(ship.a) * G.behind + ship.vx * G.leadSecs, by = ship.y + Math.cos(ship.a) * G.behind + ship.vy * G.leadSecs;
      want = Math.atan2(wdy(by - g.y), wdx(bx - g.x));     // b81: no silent beeline at closeIn any more
      if (g.cool <= 0 && d < G.ramFrom && !(d < G.range && Math.abs(angTo(head, toShip)) < G.lineUp)) {
        g.st = "ramTell"; g.stT = G.ramTell; tellSound();  // b81: close behind you, it warns, then rams
      } else if (g.cool <= 0 && d < G.range && Math.abs(angTo(head, toShip)) < G.lineUp) {   // lined up: the tell
        g.st = "tell"; g.stT = G.tell; tellSound();
      }
    } else if (g.st === "ramTell") {                       // b81: rim flashes red, it eases off and lines up the ram
      want = toShip; thrust = G.ramTellThrust;
      if (g.stT <= 0) { g.st = "ram"; g.stT = G.ramSecs; }
    } else if (g.st === "ram") {                           // the charge: fast, turning slowly
      want = toShip; top *= G.ramMul; turn *= G.ramTurn;
      if (g.stT <= 0) { g.st = "swing"; g.stT = G.swingSecs; }
    } else if (g.st === "breakOff") {                      // b81: after a ram lands it flies clear of you for a while
      want = Math.atan2(-dy, -dx);
      if (g.stT <= 0) { g.st = "stalk"; g.cool = rnd(G.gap[0], G.gap[1]) * (rage ? G.rageGap : 1); }
    } else if (g.st === "tell") {                          // rim cores spin up: it eases off and lines up the run
      want = bossAim(g, shotSpd, G.lead); thrust = G.tellThrust;
      if (g.stT <= 0) { g.st = "fire"; g.n = G.burst + (rage ? G.rageBurst : 0); g.ft = 0; }
    } else if (g.st === "fire") {                          // a short aimed burst
      want = bossAim(g, shotSpd, G.lead); g.ft -= dt;
      if (g.ft <= 0 && g.n > 0) { g.n--; g.ft = G.burstGap; alphaFire(g, want, shotSpd); }
      if (g.n <= 0) { g.st = "boost"; g.stT = G.boostSecs; }
    } else if (g.st === "boost") {                         // boosts straight past you
      top *= G.boostMul; turn *= G.boostTurn;
      if (Math.random() < dt * 50) particles.push({ x: g.x - Math.cos(head) * 8, y: g.y - Math.sin(head) * 8, vx: -g.vx * 0.3, vy: -g.vy * 0.3, life: 0.3, color: Math.random() < 0.5 ? "#ffffff" : G.col[0] });
      if (g.stT <= 0) { g.st = "swing"; g.stT = G.swingSecs; }
    } else if (g.st === "swing") {                         // the overshoot: a wide turn back round (your window)
      want = toShip; turn *= G.swingTurn;
      if (g.stT <= 0) { g.st = "stalk"; g.cool = rnd(G.gap[0], G.gap[1]) * (rage ? G.rageGap : 1); }
    }
    want = alphaSteer(g, G, want);                         // it keeps clear of gravity wells and pulsar beams (Connor)
    // flight: like your ship, a heading that turns at most turn rad/s and a speed that eases toward top
    const h = head + clamp(angTo(head, want), -turn * dt, turn * dt);
    const sp = sp0 + clamp(top * thrust - sp0, -G.brake * dt, G.accel * dt);
    g.vx = Math.cos(h) * sp; g.vy = Math.sin(h) * sp;
    g.x += g.vx * dt; g.y += g.vy * dt;
    // ramming you hurts (it shrugs it off and bounces clear)
    if (live && g.in && g.t > G.enterSecs && ship.inv <= 0 && !paths && !novaShield() && ship.warping <= 0 && wdist(g.x, g.y, realShip().x, realShip().y) < G.r + shipR() - 1) {   // b83: your real ship, not a Holo Decoy
      const a = Math.atan2(wdy(g.y - ship.y), wdx(g.x - ship.x));
      g.vx = Math.cos(a) * sp; g.vy = Math.sin(a) * sp;
      hurtReal("gyre");
      g.st = "breakOff"; g.stT = G.breakSecs;            // b81: no second ram straight after the respawn
    }
  },
};
// the Gyre going to warp: its nose shoots down the line first, then its tail catches up. Off the field's edge it is gone
function gyreStreak(g, G, F) {
  const k = clamp((g.fleeT - F.spool) / F.jump, 0, 1), c = Math.cos(g.away), s = Math.sin(g.away);
  const d0 = F.dist * k * k, d1 = F.dist * (1 - (1 - Math.min(1, k * 2)) ** 3), n = Math.ceil((d1 - d0) * (FINE > 1 ? 2 : 1));
  for (const [w, col] of [[3, G.col[1]], [2, G.col[0]], [1, "#ffffff"]]) {
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) {
      const f = n ? i / n : 1, W = Math.max(0.67, w * (0.25 + 0.75 * f) * (1.2 - k) * 1.6), d = d0 + (d1 - d0) * f, x = g.x + c * d, y = g.y + s * d;
      if (x < 0 || x > FW || y < 0 || y > PH) continue;
      pip(x + 0.5 - W / 2, y + 0.5 - W / 2 + TOP, FINE > 1 ? W : Math.max(1, Math.round(W)));
    }
  }
}
// the saucer: a chitin disc seen at a tilt, a ring of glowing cores spinning round its rim, a dome on top
function gyreBody(g, G, x, y) {
  if (FINE > 1) return gyreFine(g, G, x, y);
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
    ctx.fillStyle = tell || g.st === "ramTell" ? (on ? "#ffffff" : "#ff3048") : g.rage && on ? "#ffffff" : C[0];
    ctx.fillRect(px, py, s > 0 ? 2 : 1, 1);
  }
  ctx.globalAlpha = 1;
}

// ======================= the big elites' flight =======================
// They are warships, so they fly like yours: the nose turns at most turn rad/s, the engines push along it, and what
// sideways drift is left bleeds off at grip /s, so they slide through their turns. thrust 0..1 (more: afterburner).
function warshipFly(g, G, want, top, thrust, dt, turn = 1) {
  g.a += clamp(angTo(g.a, want), -G.turn * turn * dt, G.turn * turn * dt);
  const c = Math.cos(g.a), s = Math.sin(g.a), f = g.vx * c + g.vy * s, v = -g.vx * s + g.vy * c;
  const F = f + clamp(top * thrust - f, -G.brake * dt, G.accel * dt), V = v * Math.exp(-G.grip * dt);
  g.vx = c * F - s * V; g.vy = s * F + c * V;
  g.x += g.vx * dt; g.y += g.vy * dt;
  g.burn += (thrust - g.burn) * Math.min(1, 8 * dt);
}
// engines dead: it drifts on, turning slowly
function warshipDrift(g, G, dt) {
  const k = Math.exp(-G.stallDrag * dt); g.vx *= k; g.vy *= k;
  g.x += g.vx * dt; g.y += g.vy * dt; g.a += g.spinOut * dt; g.burn = 0;
  if (Math.random() < dt * 22) particles.push({ x: g.x + rnd(-6, 6), y: g.y + rnd(-6, 6), vx: g.vx * 0.5 + rnd(-10, 10), vy: g.vy * 0.5 + rnd(-10, 10), life: 0.5, max: 0.5, color: Math.random() < 0.4 ? "#ffffff" : G.col[0] });
}
function warshipStall(g, G, secs) {
  g.st = "stall"; g.stT = secs; g.tell = false; g.spinOut = (Math.random() < 0.5 ? -1 : 1) * G.stallSpin;
  explode(g.x, g.y, "#ffffff", 8, 40);
}
// what every warship does whatever its state: fly in, and loop lazily while you have no ship. true: that was its move
function warshipIdle(g, G, dt, live) {
  if (g.rockT > 0) g.rockT -= dt;
  if (g.st === "stall") { warshipDrift(g, G, dt); if (g.stT <= 0) { g.st = "run"; g.runT = 0; } return true; }
  if (g.st === "in") {
    warshipFly(g, G, g.in ? g.a : Math.atan2(PH / 2 - g.y, FW / 2 - g.x), G.enter, 1, dt);
    if (g.t > G.enterSecs) { g.st = "run"; g.runT = 0; }
    return true;
  }
  if (live) return false;
  g.st = "run"; g.runT = 0; warshipFly(g, G, alphaSteer(g, G, g.a + 0.5), G.top, 0.5, dt);
  return true;
}
// it doesn't steer round meteors: it shoulders smaller meteors aside; a big one wrecks its engines for a while
function warshipRocks(g, G) {
  if (!g.in) return;
  const i = hitRock(wrapX(g.x), wrapY(g.y), G.r - 2);
  if (i < 0) return;
  if (rockTier(rocks[i].size) > 0) { breakRock(i, g.vx * 0.4, g.vy * 0.4); return; }
  if (g.rockT > 0) return;
  g.rockT = G.rockCool;
  statBy = "lure"; scoreBreak(i, g.vx * 0.3, g.vy * 0.3);
  explode(g.x, g.y, G.col[0], 14, 50); g.vx *= -0.4; g.vy *= -0.4;
  warshipStall(g, G, G.rockStall); alphaDamage(g, G.rockDmg); statBy = "";
}
// an afterburner's sparks
function warshipSparks(g, G, dt) {
  if (Math.random() < dt * 45) particles.push({ x: g.x - Math.cos(g.a) * G.r, y: g.y - Math.sin(g.a) * G.r, vx: -g.vx * 0.25 + rnd(-12, 12), vy: -g.vy * 0.25 + rnd(-12, 12), life: 0.35, max: 0.35, color: Math.random() < 0.4 ? "#ffffff" : G.col[0] });
}
// its engine flames, from each bell [u, v] (px along and across its body), longer the harder it burns
function warshipFlames(g, G, x, y) {
  if (g.burn < 0.05) return;
  for (const [u, v] of G.bells) {
    const n = G.plume * g.burn * (0.75 + Math.random() * 0.4), step = 1 / Math.min(FINE, 2);
    for (let q = 0; q < n; q += step) {
      const k = q / n, P = bodyAt(x, y, g.a, u - q, v), w = Math.max(1 / FINE, G.bellW * (1 - k * 0.75));
      ctx.fillStyle = k < 0.25 ? "#ffffff" : k < 0.65 ? G.col[0] : G.col[1];
      pip(P.x + 0.5 - w / 2, P.y + 0.5 - w / 2 + TOP, FINE > 1 ? w : Math.max(1, Math.round(w)));
    }
  }
}
// its hull: the lit fine sprite, or that sprite at one dot per game pixel in the classic style
function warshipHull(name, g, x, y) {
  const c = litSprite(name, pal(), g.a, g.flash > 0);
  if (FINE > 1) { drawCentered(c, x, y); return; }
  if (!c.small) {
    const m = document.createElement("canvas"), q = m.getContext("2d"); m.width = m.height = Math.round(c.width / 3);
    q.imageSmoothingEnabled = false; q.drawImage(c, 0, 0, m.width, m.height); c.small = m;
  }
  drawCentered(c.small, x, y);
}

// ======================= THE MARAUDER =======================
// A gunship with a battery on each side and none ahead. states: in -> run (at a point beside you, so one battery will
// bear) -> tell (that battery glows red) -> fire (its broadside) -> burn (on past you) -> about (a wide turn back) -> run ...
// stall: it lost both batteries, or flew into a big meteor. g.gun: the battery it means to use (1 right, -1 left).
// From burn to the end of about its engines are red hot: shots into its stern count more.
const marauderHot = g => g.st === "burn" || g.st === "about";
const marauderGun = (g, G, k) => bodyAt(g.x, g.y, g.a, G.gunU, G.gunV * k);
const marauderBat = (g, k) => g.bats[k > 0 ? 1 : 0];
function marauderPick(g) {                           // the battery on the side you are on, or the one it has left
  const k = angTo(g.a, Math.atan2(wdy(aimPt().y - g.y), wdx(aimPt().x - g.x))) < 0 ? -1 : 1;
  g.gun = marauderBat(g, k).hp > 0 ? k : -k; g.st = "run"; g.runT = 0;
}
ALPHA_TYPES.marauder = {
  spawn(g, G) { Object.assign(g, { a: Math.atan2(g.vy, g.vx), burn: 1, spinOut: 0, runT: 0, n: 0, ft: 0, rockT: 0, gun: Math.random() < 0.5 ? -1 : 1, bats: [0, 1].map(() => ({ hp: G.gunHp, fix: 0, flash: 0 })) }); },
  hit(g, G, s) {
    const pad = s.pad || 0;
    for (const k of [-1, 1]) {
      const B = marauderBat(g, k), P = marauderGun(g, G, k);
      if (B.hp > 0 && wdist(s.x, s.y, P.x, P.y) < G.gunR + 1 + pad) return { part: B, k };
    }
    if (wdist(s.x, s.y, g.x, g.y) >= alphaShotR(G) + pad) return 0;
    const off = Math.abs(angTo(g.a, Math.atan2(wdy(s.y - g.y), wdx(s.x - g.x))));   // 0: dead ahead, PI: right behind
    return g.st === "stall" || marauderHot(g) && off > Math.PI - G.sternArc ? G.sternMul : 1;
  },
  // a shot on a battery hurts the ship as well; knocked out, it is dead until repaired
  part(g, G, res, dmg) {
    const B = res.part; B.hp -= dmg; B.flash = 0.1;
    if (B.hp > 0) return dmg;
    const P = marauderGun(g, G, res.k);
    B.hp = 0; B.fix = G.gunFix;
    explode(P.x, P.y, G.col[0], 14, 45); explode(P.x, P.y, "#ffffff", 6, 25); sfx.chip();
    popup(P.x, P.y - 6, addScore(G.gunPoints, "alpha"));
    if (g.bats.every(b => b.hp <= 0)) { warshipStall(g, G, G.stallSecs); for (const b of g.bats) b.fix = Math.min(b.fix, G.stallSecs); }
    else if (g.gun === res.k && (g.st === "tell" || g.st === "fire" || g.st === "run")) { g.gun = -g.gun; g.st = "burn"; g.stT = G.burnSecs; }
    return dmg + G.gunDmg;
  },
  body: (g, G, x, y) => marauderBody(g, G, x, y),
  update(g, G, dt, live) {
    for (const b of g.bats) { if (b.flash > 0) b.flash -= dt; if (b.hp <= 0 && (b.fix -= dt) <= 0) b.hp = G.gunHp; }
    g.tell = false;
    if (warshipIdle(g, G, dt, live)) return;
    const T = aimPt(), dx = wdx(T.x - g.x), dy = wdy(T.y - g.y), d = Math.hypot(dx, dy), toShip = Math.atan2(dy, dx), side = angTo(g.a, toShip) * g.gun;
    const top = G.top * (g.rage ? G.rageTop : 1), spd = RAID.shotSpeed * G.shotSpeed * SEC().shotSpeed;
    let want = g.a, thrust = 1, turn = 1;
    if (g.st === "run") {                            // for a point beside where you will be, never straight at you
      const t = Math.min(1, d / top) * G.lead, ex = dx + T.vx * t, ey = dy + T.vy * t, b = Math.atan2(ey, ex);
      want = Math.atan2(ey - Math.cos(b) * G.pass * g.gun, ex + Math.sin(b) * G.pass * g.gun);
      if (d > G.farOff) thrust = G.farThrust;        // it burns harder to catch up
      g.runT += dt;
      if (d < G.range && side > Math.PI / 2 - G.gunArc && side < Math.PI / 2 + G.gunArc * 0.5) { g.st = "tell"; g.stT = G.tell; tellSound(); }
      else if (d < G.range && side < -0.5 && marauderBat(g, -g.gun).hp > 0) g.gun = -g.gun;   // you crossed its bow: the other battery
      else if (g.runT > G.runMax) { g.st = "about"; g.stT = G.aboutSecs; }
    } else if (g.st === "tell" || g.st === "fire") { // alongside: it holds its line while the battery fires
      turn = G.fireTurn; want = toShip - g.gun * Math.PI / 2;
      if (g.st === "tell") {
        g.tell = true; g.tellK = 1 - g.stT / G.tell;
        if (g.stT <= 0) { g.st = "fire"; g.n = G.shots + (g.rage ? G.rageShots : 0); g.ft = 0; }
      } else if ((g.ft -= dt) <= 0) {                // the guns swing only gunSwing rad off straight out
        const P = marauderGun(g, G, g.gun), out = g.a + g.gun * Math.PI / 2, i = g.n - (G.shots + (g.rage ? G.rageShots : 0) + 1) / 2;
        alphaFire({ x: wrapX(P.x), y: wrapY(P.y), kind: g.kind }, out + clamp(angTo(out, bossAim(P, spd, G.aimLead)), -G.gunSwing, G.gunSwing) + i * G.fan, spd, 1);
        g.ft = G.shotGap;
        if (--g.n <= 0) { g.st = "burn"; g.stT = G.burnSecs; }
      }
    } else if (g.st === "burn") {                    // on past you, engines wide open
      thrust = G.burnMul; warshipSparks(g, G, dt);
      if (g.stT <= 0) { g.st = "about"; g.stT = G.aboutSecs * (g.rage ? G.rageAbout : 1); }
    } else if (g.st === "about") {                   // the wide turn back: slow, its hot stern to you
      want = toShip; thrust = G.aboutThrust; turn = G.aboutTurn;
      if (g.stT <= 0) marauderPick(g);
    }
    warshipFly(g, G, alphaSteer(g, G, want), top, thrust, dt, turn);
    warshipRocks(g, G);
    if (g.st !== "stall" && alphaTouch(g, G)) { g.st = "burn"; g.stT = G.burnSecs; g.tell = false; hurtReal("marauder"); }
  },
};
function marauderBody(g, G, x, y) {
  const C = G.col, on = Math.floor(time * 14) % 2, hot = marauderHot(g);
  warshipFlames(g, G, x, y);
  warshipHull("alpha_marauder", g, x, y);
  if (g.flash <= 0) {
    if (hot) for (const [u, v] of G.bells) { const P = bodyAt(x, y, g.a, u + 1.5, v); fineDisc(P.x, P.y, 1.7, on ? "#ffffff" : C[0]); }   // red-hot engines: shoot here
    const E = bodyAt(x, y, g.a, 1.4);
    if (g.st === "stall") fineDisc(E.x, E.y, 1.5, on ? C[1] : "#0d0720"); else if (hivePulse > 0.3) fineDisc(E.x, E.y, 1.4, "#ffffff");
    for (const k of [-1, 1]) {                       // the batteries: burnt out, hit, or glowing red before they fire
      const B = marauderBat(g, k), P = bodyAt(x, y, g.a, G.gunU, G.gunV * k);
      if (B.hp <= 0) { fineDisc(P.x, P.y, 1.9, "#0d0720"); if (on) fineDisc(P.x, P.y, 0.7, C[1]); }
      else if (B.flash > 0) fineDisc(P.x, P.y, 2, "#ffffff");
      else if ((g.st === "tell" || g.st === "fire") && k === g.gun) coreFlare(P, 1.8, on ? "#ffffff" : "#ff3048");
    }
  }
  if (g.st === "stall") fineStars(x, y, G);
}

// ======================= THE BOMBARD =======================
// A torpedo boat. states: in -> run (bow on, straight at you) -> tell (its tubes glow red) -> fire (a pair of torpedoes)
// -> burn (it breaks away hard to one side) -> run ... stall: a torpedo went off in its tubes, or one of its own hit it.
// Its torpedoes are alien shots that home (torp: the Bombard that fired them), so everything that stops a shot stops them.
const bombardTorps = g => eshots.filter(s => s.torp === g && s.life > 0);
function bombardLaunch(g, G) {
  for (const k of [-1, 1]) {
    const P = bodyAt(g.x, g.y, g.a, G.tubeU, G.tubeV * k), a = g.a + k * G.splay, v = G.torpSpeed[0];
    eshots.push({ x: wrapX(P.x), y: wrapY(P.y), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: G.torpLife, age: 0, k: g.kind, big: 2, torp: g });
    explode(P.x, P.y, G.col[0], 5, 25);
  }
  playSound("torpedoLaunch");
}
function torpPop(s, G) { s.life = 0; explode(s.x, s.y, G.col[0], 12, 45); explode(s.x, s.y, "#ffffff", 5, 25); }
// they swing round after you no faster than torpTurn, picking up speed as they go
function bombardSteer(g, G, dt) {
  const T = aimPt();
  for (const s of bombardTorps(g)) {
    s.age += dt;
    let a = Math.atan2(s.vy, s.vx), off = 0;
    if (s.age > G.torpWake && ship && ship.alive) { off = angTo(a, Math.atan2(wdy(T.y - s.y), wdx(T.x - s.x))); a += clamp(off, -G.torpTurn * dt, G.torpTurn * dt); }
    const v = clamp(Math.hypot(s.vx, s.vy) + (Math.abs(off) > G.torpWide ? -3 : 1) * G.torpAccel * dt, G.torpSlow, G.torpSpeed[1]);   // it slows to come round, so it can't circle you forever
    s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v;
    if (Math.random() < dt * 26) particles.push({ x: s.x - Math.cos(a) * 3, y: s.y - Math.sin(a) * 3, vx: rnd(-5, 5), vy: rnd(-5, 5), life: 0.45, max: 0.45, color: Math.random() < 0.3 ? "#ffffff" : G.col[1] });
    if (s.life < dt * 2) { torpPop(s, G); continue; }                  // out of fuel
    if (s.age > G.torpArm && g.in && wdist(s.x, s.y, g.x, g.y) < G.r + 2) {   // you led it back into the ship that fired it
      torpPop(s, G); g.touched = false; statBy = "lure"; popup(g.x, g.y - 10, addScore(G.ownPoints, "alpha"));
      warshipStall(g, G, G.stallSecs); alphaDamage(g, G.ownDmg); statBy = "";
      if (!alphaList().includes(g)) return;
    }
  }
}
ALPHA_TYPES.bombard = {
  ownMedal: true,                                    // RETURN TO SENDER: earned (touched false) once its own torpedo has hit it
  spawn(g, G) { Object.assign(g, { a: Math.atan2(g.vy, g.vx), burn: 1, spinOut: 0, runT: 0, cook: 0, n: 0, side: 1, rockT: 0, touched: true, cool: rnd(G.firstRun[0], G.firstRun[1]) }); },
  block(g, G, s) {                                   // a shot that meets a torpedo sets it off
    const t = bombardTorps(g).find(t => wdist(s.x, s.y, t.x, t.y) < G.torpR + (s.pad || 0));
    if (!t) return false;
    torpPop(t, G); sfx.chip(); popup(t.x, t.y - 6, addScore(G.torpPoints, "alpha"));
    return true;
  },
  hit(g, G, s) {
    if (wdist(s.x, s.y, g.x, g.y) >= alphaShotR(G) + (s.pad || 0)) return 0;
    const off = Math.abs(angTo(g.a, Math.atan2(wdy(s.y - g.y), wdx(s.x - g.x))));
    return g.st === "tell" && off < G.tubeArc ? { part: g } : 1;
  },
  // into the open tubes: enough of them and a torpedo goes off inside
  part(g, G, res, dmg) {
    g.cook += dmg;
    if (g.cook < G.cookHits) return dmg;
    for (const k of [-1, 1]) { const P = bodyAt(g.x, g.y, g.a, G.tubeU, G.tubeV * k); explode(P.x, P.y, G.col[0], 16, 55); }
    blast(g.x, g.y, 10, [G.col[0], "#ffffff", G.col[1]], 1.5); popup(g.x, g.y - 10, addScore(G.cookPoints, "alpha"));
    g.n = 0; g.cool = rnd(G.gap[0], G.gap[1]);
    warshipStall(g, G, G.stallSecs);
    return dmg + G.cookDmg;
  },
  body: (g, G, x, y) => bombardBody(g, G, x, y),
  under: bombardTorpsDraw,
  update(g, G, dt, live) {
    g.tell = false;
    bombardSteer(g, G, dt);
    if (!alphaList().includes(g) || warshipIdle(g, G, dt, live)) return;
    const T = aimPt(), dx = wdx(T.x - g.x), dy = wdy(T.y - g.y), d = Math.hypot(dx, dy), toShip = Math.atan2(dy, dx), top = G.top * (g.rage ? G.rageTop : 1);
    let want = g.a, thrust = 1;
    if (g.st === "run") {
      const t = Math.min(1, d / top) * G.lead;
      want = Math.atan2(dy + T.vy * t, dx + T.vx * t);
      if (d > G.farOff) thrust = G.farThrust;
      if ((g.cool -= dt) <= 0 && d < G.range && Math.abs(angTo(g.a, toShip)) < G.aimArc) { g.st = "tell"; g.stT = G.tell; g.cook = 0; g.n = g.rage ? G.rageSalvos : 1; tellSound(); }
      else if (d < G.tooClose && Math.abs(angTo(g.a, toShip)) > 1.2) { g.st = "burn"; g.stT = G.burnSecs; g.side = angTo(g.a, toShip) > 0 ? -1 : 1; g.out = g.a; }   // it overshot: away, and round again
    } else if (g.st === "tell") {
      want = toShip; thrust = G.tellThrust; g.tell = true; g.tellK = 1 - g.stT / G.tell;
      if (g.stT <= 0) { g.st = "fire"; g.stT = 0; }
    } else if (g.st === "fire") {
      want = toShip; thrust = G.tellThrust;
      if (g.stT <= 0) {
        bombardLaunch(g, G); g.stT = G.salvoGap;
        if (--g.n <= 0) { g.st = "burn"; g.stT = G.burnSecs; g.side = Math.random() < 0.5 ? -1 : 1; g.out = toShip + g.side * G.breakTurn; g.cool = rnd(G.gap[0], G.gap[1]) * (g.rage ? G.rageGap : 1); }
      }
    } else if (g.st === "burn") {
      want = g.out; thrust = G.burnMul; warshipSparks(g, G, dt);
      if (g.stT <= 0) g.st = "run";
    }
    warshipFly(g, G, alphaSteer(g, G, want), top, thrust, dt);
    warshipRocks(g, G);
    if (g.st !== "stall" && alphaTouch(g, G)) { g.st = "burn"; g.stT = G.burnSecs; g.tell = false; g.out = toShip + Math.PI * 0.8 * g.side; hurtReal("bombard"); }
  },
  die(g, G) { for (const s of bombardTorps(g)) torpPop(s, G); eshots = eshots.filter(s => s.life > 0); },   // its torpedoes go with it
};
function bombardTorpsDraw(g, G) {
  const on = Math.floor(time * 12) % 2;
  for (const s of bombardTorps(g)) {
    const a = Math.atan2(s.vy, s.vx), T = { a, flash: 0 };
    for (let q = 0; q < 4 + Math.random() * 2; q += 0.7) { const P = bodyAt(s.x, s.y, a, -3 - q); ctx.fillStyle = q < 1.5 ? "#ffffff" : G.col[0]; pip(P.x, P.y + TOP, q < 2.5 ? 1 : 2 / 3); }
    warshipHull("alpha_torpedo", T, s.x, s.y);
    if (on) { const P = bodyAt(s.x, s.y, a, 1.7); fineDisc(P.x, P.y, 0.9, "#ff3048"); }   // its live warhead blinks
  }
}
function bombardBody(g, G, x, y) {
  const C = G.col, on = Math.floor(time * 14) % 2;
  warshipFlames(g, G, x, y);
  warshipHull("alpha_bombard", g, x, y);
  if (g.flash <= 0) {
    const E = bodyAt(x, y, g.a, -1);
    if (g.st === "stall") fineDisc(E.x, E.y, 1.4, on ? C[1] : "#0d0720"); else if (hivePulse > 0.3) fineDisc(E.x, E.y, 1.4, "#ffffff");
    if (g.tell || g.st === "burn") for (const k of [-1, 1]) {   // the tubes: red with a live torpedo in them, dark once it is away
      const P = bodyAt(x, y, g.a, G.tubeU, G.tubeV * k);
      if (g.tell) coreFlare(P, 1.7, on ? "#ffffff" : "#ff3048"); else fineDisc(P.x, P.y, 1.2, "#0d0720");
    }
  }
  if (g.st === "stall") fineStars(x, y, G);
}

// ======================= THE HAULER =======================
// A tug that fights with meteors. states: in -> run (to the nearest big or medium meteor, which its cable reels in, then
// at you with it in tow) -> swing (the red tell: it whirls the meteor round on the cable) -> fire (let go) -> burn -> run ...
// stall: the meteor on its cable broke. g.rock: the meteor in tow, a real one: it hurts to touch and stops your shots.
const haulerHook = (g, G) => bodyAt(g.x, g.y, g.a, G.hookU);
function haulerFind(g, G) {
  let best = null, bd = 1e9;
  for (const r of rocks) {
    if (r.size > MID || r.meal || r.spat > 0 || r.hurl > 0) continue;
    const d = wdist(g.x, g.y, r.x, r.y) + r.size * G.midWorse;
    if (d < bd) { bd = d; best = r; }
  }
  return best;
}
// the meteor trails on its cable: free inside the cable's length, then dragged along; while it reels in the cable shortens
function haulerTow(g, G, dt) {
  const r = g.rock;
  if (!r) return false;
  if (!rocks.includes(r)) {                          // it broke: the cable whips back
    g.rock = null; g.cool = G.gap;
    if (g.st !== "in" && g.st !== "stall") {
      popup(g.x, g.y - 10, addScore(G.snapPoints, "alpha")); sfx.chip();
      warshipStall(g, G, G.stallSecs); statBy = "lure"; alphaDamage(g, G.snapDmg); statBy = "";
    }
    return !alphaList().includes(g);
  }
  r.spat = 0.3; r.spatKeep = 1;                      // held: nothing else pushes it, and it doesn't slow to a drift
  g.cable = Math.max(ROCK_SIZES[r.size] / 2 + G.cable, g.cable - G.reel * dt);
  if (g.st === "swing") return false;                // haulerSwing carries it round
  const H = haulerHook(g, G), dx = wdx(r.x - H.x), dy = wdy(r.y - H.y), d = Math.hypot(dx, dy) || 0.01;
  if (d > g.cable) {
    const ux = dx / d, uy = dy / d, out = (r.vx - g.vx) * ux + (r.vy - g.vy) * uy;
    if (out > 0) { r.vx -= ux * out; r.vy -= uy * out; }
    r.x = wrapX(H.x + ux * g.cable); r.y = wrapY(H.y + uy * g.cable);
  }
  const k = Math.exp(-G.towDrag * dt); r.vx = g.vx + (r.vx - g.vx) * k; r.vy = g.vy + (r.vy - g.vy) * k;
  return false;
}
// round and round, faster and faster, until it can let go at you; true: it is away
function haulerSwing(g, G, dt) {
  const r = g.rock, k = clamp(1 - g.stT / G.tell, 0, 1);
  g.w = G.spinFrom + (G.spinTo - G.spinFrom) * k; g.ang += g.side * g.w * dt;
  const R = g.cable, nx = g.x + Math.cos(g.ang) * R, ny = g.y + Math.sin(g.ang) * R;
  r.x = wrapX(nx); r.y = wrapY(ny); r.vx = g.vx; r.vy = g.vy;
  const aim = bossAim(r, G.throwSpeed, G.throwLead), out = g.ang + g.side * Math.PI / 2;
  if (g.stT > 0 || Math.abs(angTo(out, aim)) > Math.max(0.12, g.w * dt) && g.stT > -G.maxWait) return false;
  const v = G.throwSpeed * (g.rage ? G.rageThrow : 1);
  r.vx = Math.cos(aim) * v; r.vy = Math.sin(aim) * v; r.spat = G.throwSecs; r.spatKeep = G.throwKeep;
  g.rock = null; explode(r.x, r.y, G.col[0], 8, 35); playSound("haulerThrow");
  return true;
}
ALPHA_TYPES.hauler = {
  spawn(g, G) {
    Object.assign(g, { a: Math.atan2(g.vy, g.vx), burn: 1, spinOut: 0, runT: 0, rockT: 0, rock: null, cable: G.reach, cool: 0, none: 0, side: 1, ang: 0, w: 0 });
  },
  hit: (g, G, s) => wdist(s.x, s.y, g.x, g.y) < alphaShotR(G) + (s.pad || 0) ? (g.st === "stall" ? G.stallMul : 1) : 0,
  body: (g, G, x, y) => haulerBody(g, G, x, y),
  under: haulerCableDraw,
  update(g, G, dt, live) {
    g.tell = false;
    if (g.cool > 0) g.cool -= dt;
    if (g.rock && !live && g.st === "swing") g.st = "run";
    if (haulerTow(g, G, dt) || warshipIdle(g, G, dt, live)) return;
    const T = aimPt(), dx = wdx(T.x - g.x), dy = wdy(T.y - g.y), d = Math.hypot(dx, dy), toShip = Math.atan2(dy, dx), top = G.top * (g.rage ? G.rageTop : 1);
    let want = g.a, thrust = 1, turn = 1;
    if (g.st === "run" && !g.rock) {
      const r = haulerFind(g, G);
      if (r) {                                       // a meteor to hook
        const ex = wdx(r.x - g.x), ey = wdy(r.y - g.y); g.none = 0;
        want = Math.atan2(ey, ex);
        if (g.cool <= 0 && Math.hypot(ex, ey) < ROCK_SIZES[r.size] / 2 + G.reach) { g.rock = r; g.cable = Math.hypot(ex, ey); g.runT = 0; playSound("haulerHook"); }
      } else {                                       // an empty field: it runs at you until one drifts in
        want = toShip; thrust = 0.8;
        if ((g.none += dt) > G.wait) { g.none = 0; edgeRock(0); }
      }
    } else if (g.st === "run") {                     // past you with it in tow
      const t = Math.min(1, d / top) * G.lead, ex = dx + T.vx * t, ey = dy + T.vy * t, b = Math.atan2(ey, ex);
      want = Math.atan2(ey - Math.cos(b) * G.pass * g.side, ex + Math.sin(b) * G.pass * g.side);
      thrust = d > G.farOff ? G.farThrust : 1; g.runT += dt;
      if (g.runT > G.towMin && d < G.range) {
        g.st = "swing"; g.stT = G.tell; tellSound();
        g.ang = Math.atan2(wdy(g.rock.y - g.y), wdx(g.rock.x - g.x)); g.side = angTo(g.a, g.ang) > 0 ? -1 : 1;
        g.cable = clamp(wdist(g.x, g.y, g.rock.x, g.rock.y), ROCK_SIZES[g.rock.size] / 2 + G.cable, ROCK_SIZES[g.rock.size] / 2 + G.cable + 10);
      }
    } else if (g.st === "swing") {
      g.tell = true; g.tellK = clamp(1 - g.stT / G.tell, 0, 1); want = toShip; thrust = G.swingThrust;
      if (haulerSwing(g, G, dt)) { g.st = "fire"; g.stT = 0.15; }
    } else if (g.st === "fire") { if (g.stT <= 0) { g.st = "burn"; g.stT = G.burnSecs; g.out = toShip + g.side * G.breakTurn; } }
    else if (g.st === "burn") {
      want = g.out; thrust = G.burnMul; warshipSparks(g, G, dt);
      if (g.stT <= 0) { g.st = "run"; g.cool = G.gap * (g.rage ? G.rageGap : 1); g.side = Math.random() < 0.5 ? -1 : 1; }
    }
    warshipFly(g, G, alphaSteer(g, G, want), top, thrust, dt, turn);
    if (alphaTouch(g, G)) { g.st = "burn"; g.stT = G.burnSecs; g.tell = false; g.out = toShip + Math.PI; hurtReal("hauler"); }
  },
  die(g) { if (g.rock) { g.rock.spat = 0; g.rock = null; } },
};
function haulerCableDraw(g, G) {
  const r = g.rock;
  if (!r) return;
  const H = g.st === "swing" ? g : haulerHook(g, G), dx = wdx(r.x - H.x), dy = wdy(r.y - H.y), d = Math.hypot(dx, dy) || 1, n = Math.max(0, d - ROCK_SIZES[r.size] / 2 + 2);
  const red = g.st === "swing" && Math.floor(time * 14) % 2;
  for (let q = 0; q < n; q += 1.5) {                 // links, light and dark by turns
    ctx.fillStyle = red ? "#ff3048" : Math.floor(q / 1.5) % 2 ? G.col[1] : G.col[0];
    pip(wrapX(H.x + dx / d * q), wrapY(H.y + dy / d * q) + TOP, 1);
  }
  pixRing(r.x, r.y, ROCK_SIZES[r.size] / 2 + 1.5, red ? "#ff3048" : G.col[0], 26, 1, time * (g.st === "swing" ? 6 : 1.5));   // the clamp round it
}
function haulerBody(g, G, x, y) {
  warshipFlames(g, G, x, y);
  warshipHull("alpha_hauler", g, x, y);
  if (g.flash <= 0) {
    const E = bodyAt(x, y, g.a, 1.7), on = Math.floor(time * 14) % 2;
    if (g.st === "stall") fineDisc(E.x, E.y, 1.4, on ? G.col[1] : "#0d0720"); else if (g.tell) coreFlare(E, 1.6, on ? "#ffffff" : "#ff3048"); else if (hivePulse > 0.3) fineDisc(E.x, E.y, 1.4, "#ffffff");
  }
  if (g.st === "stall") fineStars(x, y, G);
}

// ======================= THE MIRAGE =======================
// A spy ship that flies with two holograms of itself. states: in -> run (all three circle you) -> tell (all noses on you,
// red) -> fire (all three dive past you; only the real one shoots) -> run, which starts with a flash: the real one may now
// be any of the three. A shot pops a hologram; with both gone it stalls. The holograms flicker, the real one never does.
// g.im: the holograms, flown by the same warshipFly. slot 0..2: each one's place on the ring.
const mirageAll = g => [g, ...g.im.filter(m => m.on)];
function mirageImages(g, G) {
  g.im = [1, 2].map(slot => ({ slot, on: true, x: g.x, y: g.y, vx: g.vx, vy: g.vy, a: g.a, burn: 1, flash: 0, nz: rnd(0, 9) }));
  g.slot = 0;
}
function mirageShuffle(g) {                          // the real one trades places with one of them, or stays where it is
  const L = g.im.filter(m => m.on), m = L[Math.floor(Math.random() * (L.length + 1))];
  for (const q of mirageAll(g)) { particles.push({ x: q.x, y: q.y, vx: 0, vy: 0, life: 0.22, max: 0.22, color: "#ffffff", flash: g.D.r + 4 }); explode(q.x, q.y, g.D.col[0], 6, 40); }
  if (m) for (const k of ["x", "y", "vx", "vy", "a", "burn", "slot"]) [g[k], m[k]] = [m[k], g[k]];
  playSound("mirageShift");
}
ALPHA_TYPES.mirage = {
  hideBar: g => g.im.some(m => m.on),                // its hull bar would give it away
  spawn(g, G) { Object.assign(g, { a: Math.atan2(g.vy, g.vx), burn: 1, spinOut: 0, runT: 0, rockT: 0, n: 0, ft: 0, th: 0, dir: 1, im: [], slot: 0 }); },
  block(g, G, s) {
    const m = g.im.find(m => m.on && wdist(s.x, s.y, m.x, m.y) < alphaShotR(G) + (s.pad || 0));
    if (!m) return false;
    m.on = false; explode(m.x, m.y, G.col[0], 16, 50); explode(m.x, m.y, "#ffffff", 8, 30); playSound("miragePop");
    popup(m.x, m.y - 6, addScore(G.imagePoints, "alpha"));
    if (!g.im.some(m => m.on) && g.st !== "in") warshipStall(g, G, G.stallSecs);
    return true;
  },
  hit: (g, G, s) => wdist(s.x, s.y, g.x, g.y) < alphaShotR(G) + (s.pad || 0) ? (g.st === "stall" ? G.stallMul : 1) : 0,
  under(g, G) {
    for (const m of g.im) if (m.on) for (const ox of [0, -FW, FW]) for (const oy of [0, -PH, PH]) {
      const x = m.x + ox, y = m.y + oy;
      if (x < -20 || x > FW + 20 || y < -20 || y > PH + 20) continue;
      if ((time * 0.8 + m.nz) % 1 < G.flicker) { ctx.globalAlpha = 0.35; }
      mirageBody(Object.assign(m, { D: G, st: g.st }), G, x, y);
      ctx.globalAlpha = 1;
      if (g.tell && !ox && !oy) drawTell(m.x, m.y, G.r, g.tellK || 0);
    }
  },
  body: (g, G, x, y) => mirageBody(g, G, x, y),
  update(g, G, dt, live) {
    g.tell = false;
    const was = g.st;
    if (warshipIdle(g, G, dt, live)) {
      if (g.st === "run" && was !== "run") { mirageImages(g, G); g.runT = -1; mirageShuffle(g); }   // its projectors come (back) on
      for (const m of g.im) if (m.on) mirageFly(m, g, G, m.a + 0.5, G.top, 0.5, dt);
      return;
    }
    const T = aimPt(), top = G.top * (g.rage ? G.rageTop : 1), all = mirageAll(g);
    if (g.st === "run") {                            // three places on a turning ring round you
      if (g.runT === 0) mirageShuffle(g);
      g.runT = Math.max(0, g.runT) + dt;
      if (g.runT <= dt * 1.5) { g.dir = Math.random() < 0.5 ? -1 : 1; g.th = Math.atan2(wdy(g.y - T.y), wdx(g.x - T.x)) - g.slot * Math.PI * 2 / 3; }
      g.th += g.dir * top / G.ring * dt;
      for (const q of all) {
        const a = g.th + q.slot * Math.PI * 2 / 3 + g.dir * 0.5, ex = wdx(T.x + Math.cos(a) * G.ring - q.x), ey = wdy(T.y + Math.sin(a) * G.ring - q.y);
        mirageFly(q, g, G, Math.atan2(ey, ex), top, Math.hypot(ex, ey) > 80 ? G.farThrust : 1, dt);
      }
      if (g.runT > G.circle * (g.rage ? G.rageCircle : 1) && wdist(g.x, g.y, T.x, T.y) < G.range) { g.st = "tell"; g.stT = G.tell; tellSound(); }
    } else if (g.st === "tell") {
      g.tell = true; g.tellK = 1 - g.stT / G.tell;
      for (const q of all) mirageFly(q, g, G, Math.atan2(wdy(T.y - q.y), wdx(T.x - q.x)), top, G.tellThrust, dt, G.tellTurn);
      if (g.stT <= 0) {
        g.st = "fire"; g.stT = G.diveSecs; g.n = G.shots + (g.rage ? G.rageShots : 0); g.ft = 0;
        for (const q of all) q.line = Math.atan2(wdy(T.y - q.y), wdx(T.x - q.x)) + G.miss * (q.slot % 2 ? 1 : -1);   // a little to one side of you
      }
    } else if (g.st === "fire") {
      const spd = RAID.shotSpeed * G.shotSpeed * SEC().shotSpeed;
      if (g.n > 0 && (g.ft -= dt) <= 0) { g.n--; g.ft = G.shotGap; alphaFire(g, bossAim(g, spd, G.aimLead), spd, 0); }
      for (const q of all) mirageFly(q, g, G, q.line, top, G.diveMul, dt);
      if (g.stT <= 0) { g.st = "run"; g.runT = 0; }
    }
    if (live && alphaTouch(g, G)) { hurtReal("mirage"); if (g.st !== "stall") { g.st = "run"; g.runT = 0; } }
  },
  die(g, G) { for (const m of g.im) if (m.on) explode(m.x, m.y, G.col[0], 14, 45); },
};
function mirageFly(q, g, G, want, top, thrust, dt, turn = 1) {
  warshipFly(q, G, q === g ? alphaSteer(g, G, want) : want, top, thrust, dt, turn);
  q.x = wrapX(q.x); q.y = wrapY(q.y);
}
function mirageBody(g, G, x, y) {
  warshipFlames(g, G, x, y);
  warshipHull("alpha_mirage", g, x, y);
  if (g.flash <= 0) {
    const on = Math.floor(time * 14) % 2, E = bodyAt(x, y, g.a, 1.3), red = g.st === "tell";
    if (g.st === "stall") fineDisc(E.x, E.y, 1.2, on ? G.col[1] : "#0d0720"); else if (red) coreFlare(E, 1.4, on ? "#ffffff" : "#ff3048");
    for (const k of [-1, 1]) { const P = bodyAt(x, y, g.a, G.tipU, G.tipV * k); if (g.st === "stall") fineDisc(P.x, P.y, 1, "#0d0720"); else if (hivePulse > 0.3) fineDisc(P.x, P.y, 1.2, "#ffffff"); }
  }
  if (g.st === "stall") fineStars(x, y, G);
}

// ======================= THE FIREBRAND =======================
// A fuel tanker that lights its fuel. states: in -> run (for a spot across your way) -> tell (its burner glows red) -> fire
// (a hard curve round you, leaving a wall of burning fuel) -> about (dry: it drifts round while it pumps more) -> run ...
// stall: a tank blew while it was burning, and all its fire went out. g.fire: the burning fuel, { x, y, t: s it has burnt }.
const firebrandTank = (g, G, k) => bodyAt(g.x, g.y, g.a, G.tankU, G.tankV * k);
const firebrandHot = g => g.st === "tell" || g.st === "fire";
// the fire: it burns whatever touches it for fireLife s, thinner at the end
function firebrandBurn(g, G, dt, live) {
  for (const f of g.fire) f.t += dt;
  g.fire = g.fire.filter(f => f.t < G.fireLife);
  if (!live || ship.inv > 0 || paths || novaShield() || ship.warping > 0) return;
  const S0 = realShip(), hit = g.fire.find(f => f.t > G.fireArm && f.t < G.fireLife * 0.85 && wdist(f.x, f.y, S0.x, S0.y) < G.fireR + shipR() - 1);
  if (!hit) return;
  g.fire = g.fire.filter(f => wdist(f.x, f.y, hit.x, hit.y) > G.fireGap);   // you punched a hole in it
  hurtReal("firebrand fire");
}
ALPHA_TYPES.firebrand = {
  spawn(g, G) { Object.assign(g, { a: Math.atan2(g.vy, g.vx), burn: 1, spinOut: 0, runT: 0, rockT: 0, fire: [], side: 1, tank: 0, lx: g.x, ly: g.y }); },
  hit(g, G, s) {
    const pad = s.pad || 0;
    if (firebrandHot(g)) for (const k of [-1, 1]) { const P = firebrandTank(g, G, k); if (wdist(s.x, s.y, P.x, P.y) < G.tankR + 1 + pad) return { part: g, k }; }
    return wdist(s.x, s.y, g.x, g.y) < alphaShotR(G) + pad ? (g.st === "stall" ? G.stallMul : 1) : 0;
  },
  // a tank full of lit fuel: enough hits and it goes up
  part(g, G, res, dmg) {
    g.tank += dmg;
    if (g.tank < G.tankHits) return dmg;
    const P = firebrandTank(g, G, res.k);
    blast(P.x, P.y, 14, [G.col[0], "#ffffff", G.col[1]], 2); explode(P.x, P.y, G.col[0], 22, 60); sfx.big();
    popup(g.x, g.y - 10, addScore(G.tankPoints, "alpha"));
    for (const f of g.fire) f.t = Math.max(f.t, G.fireLife * 0.86);   // the fire dies down at once
    warshipStall(g, G, G.stallSecs);
    return dmg + G.tankDmg;
  },
  under: firebrandFireDraw,
  body: (g, G, x, y) => firebrandBody(g, G, x, y),
  update(g, G, dt, live) {
    g.tell = false;
    firebrandBurn(g, G, dt, live);
    if (warshipIdle(g, G, dt, live)) return;
    const T = aimPt(), dx = wdx(T.x - g.x), dy = wdy(T.y - g.y), d = Math.hypot(dx, dy), toShip = Math.atan2(dy, dx), top = G.top * (g.rage ? G.rageTop : 1);
    let want = g.a, thrust = 1, turn = 1;
    if (g.st === "run") {                            // for where you are going, to cut across it
      const t = Math.min(1.2, d / top) * G.lead, ex = dx + T.vx * t, ey = dy + T.vy * t, b = Math.atan2(ey, ex);
      want = Math.atan2(ey - Math.cos(b) * G.circle * g.side, ex + Math.sin(b) * G.circle * g.side);
      thrust = d > G.farOff ? G.farThrust : 1; g.runT += dt;
      if (d < G.range && g.runT > G.gap) { g.st = "tell"; g.stT = G.tell; g.tank = 0; g.side = angTo(g.a, toShip) > 0 ? 1 : -1; tellSound(); }
    } else if (g.st === "tell" || g.st === "fire") { // round you: along the circle, a bit in or out to stay on it
      const out = clamp((d - G.circle) / G.circle, -0.9, 0.9);
      want = toShip - g.side * (Math.PI / 2 - out * 1.2);
      if (g.st === "tell") {
        g.tell = true; g.tellK = 1 - g.stT / G.tell; thrust = G.tellThrust;
        if (g.stT <= 0) { g.st = "fire"; g.stT = G.laySecs * (g.rage ? G.rageLay : 1); g.lx = g.x; g.ly = g.y; playSound("firebrandLight"); }
      } else {
        thrust = G.layMul; turn = G.layTurn;
        const P = bodyAt(g.x, g.y, g.a, -G.r - 1);
        if (wdist(P.x, P.y, g.lx, g.ly) > G.fireStep) { g.lx = wrapX(P.x); g.ly = wrapY(P.y); g.fire.push({ x: g.lx, y: g.ly, t: 0, s: Math.random() }); }
        if (g.stT <= 0) { g.st = "about"; g.stT = G.aboutSecs * (g.rage ? G.rageAbout : 1); }
      }
    } else if (g.st === "about") {                   // dry: slow and wide, away from its own fire
      want = toShip + Math.PI * 0.6 * g.side; thrust = G.aboutThrust; turn = 0.6;
      if (g.stT <= 0) { g.st = "run"; g.runT = 0; g.side = Math.random() < 0.5 ? -1 : 1; }
    }
    warshipFly(g, G, alphaSteer(g, G, want), top, thrust, dt, turn);
    warshipRocks(g, G);
    if (alphaList().includes(g) && g.st !== "stall" && alphaTouch(g, G)) { g.st = "about"; g.stT = G.aboutSecs; g.tell = false; hurtReal("firebrand"); }
  },
};
function firebrandFireDraw(g, G) {
  const C = G.col, tick = Math.floor(time * 14);
  for (const f of g.fire) {
    const k = f.t / G.fireLife, w = G.fireR * (k < 0.08 ? k / 0.08 : k > 0.85 ? (1 - k) / 0.15 * 0.6 : 1) * (0.85 + 0.3 * ((f.s * 7 + tick * 0.37) % 1));
    if (w < 0.4) continue;
    fineDisc(f.x, f.y, w, k > 0.7 ? C[1] : C[0]);
    if (k < 0.85) fineDisc(f.x, f.y, w * 0.5, k < 0.4 ? "#ffffff" : C[2]);
    if (Math.random() < 0.03) particles.push({ x: f.x, y: f.y, vx: rnd(-8, 8), vy: rnd(-14, 4), life: 0.4, max: 0.4, color: C[Math.random() < 0.5 ? 0 : 2] });
  }
}
function firebrandBody(g, G, x, y) {
  const C = G.col, on = Math.floor(time * 14) % 2;
  warshipFlames(g, G, x, y);
  warshipHull("alpha_firebrand", g, x, y);
  if (g.flash <= 0) {
    const E = bodyAt(x, y, g.a, 3.4);
    if (g.st === "stall") fineDisc(E.x, E.y, 1.4, on ? C[1] : "#0d0720"); else if (hivePulse > 0.3) fineDisc(E.x, E.y, 1.4, "#ffffff");
    if (g.tell) coreFlare(bodyAt(x, y, g.a, -9), 2.2, on ? "#ffffff" : "#ff3048");
    if (firebrandHot(g)) for (const k of [-1, 1]) { const P = bodyAt(x, y, g.a, G.tankU, G.tankV * k); fineDisc(P.x, P.y, g.tank > 0 ? 2 : 1.4, on ? C[2] : C[0]); }   // lit fuel in the tanks: shoot here
  }
  if (g.st === "stall") fineStars(x, y, G);
}

// ======================= b82 THE STALKER =======================
// states: in -> stalk (cloaked) -> tell (decloaked, red ring, aiming; touching it does nothing) -> lunge -> daze -> stalk ...
// g.cloak: 1 fully cloaked .. 0 fully seen (eases at cloakSecs). Cloaked, it is phased: shots pass through, it can't ram.
const stalkerSolid = g => g.st === "tell" || g.st === "lunge" || g.st === "daze" || g.st === "in";
// would your drift carry you onto it within secs? (it won't show itself there)
function stalkerInPath(g, G, secs) {
  const dx = wdx(g.x - ship.x), dy = wdy(g.y - ship.y), v2 = ship.vx * ship.vx + ship.vy * ship.vy;
  const t = v2 > 1 ? clamp((dx * ship.vx + dy * ship.vy) / v2, 0, secs) : 0;   // when you pass nearest to it
  return Math.hypot(dx - ship.vx * t, dy - ship.vy * t) < G.clear;
}
ALPHA_TYPES.stalker = {
  spawn(g, G) { Object.assign(g, { a: Math.atan2(g.vy, g.vx), band: rnd(G.band[0], G.band[1]), side: Math.random() < 0.5 ? -1 : 1, nz: rnd(0, 50),
    cool: rnd(G.firstRun[0], G.firstRun[1]), cloak: 0, left: 0, la: 0 }); },
  hit: (g, G, s) => stalkerSolid(g) && wdist(s.x, s.y, g.x, g.y) < alphaShotR(G) + (s.pad || 0) ? 1 : 0,
  hideBar: g => g.cloak > 0.5,                       // no hull bar giving it away while it hides
  body: (g, G, x, y) => stalkerBody(g, G, x, y),
  // it slinks away from you while its cloak flickers shut; then only its shimmer drifts on, and that dies out too
  flee(g, F, dt) {
    const k = g.fleeT / F.flicker, ease = Math.min(1, 5 * dt);
    g.a += angTo(g.a, g.away) * ease;
    g.vx += (Math.cos(g.a) * F.drift - g.vx) * ease; g.vy += (Math.sin(g.a) * F.drift - g.vy) * ease;
    g.cloak = k >= 1 ? 1 : Math.floor(g.fleeT * 20) % 3 ? k * 0.75 : Math.min(0.94, 0.55 + k * 0.4);
    g.fade = clamp((F.secs - g.fleeT) / (F.secs - F.flicker), 0, 1);
    if (k < 1 && Math.random() < dt * 30) {              // flecks of bent light come off its shell
      const a = rnd(0, Math.PI * 2), life = rnd(0.2, 0.45);
      particles.push({ x: g.x + Math.cos(a) * g.D.r, y: g.y + Math.sin(a) * g.D.r, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, life, max: life, color: Math.random() < 0.5 ? "#cbb8ff" : "#6a54a8" });
    }
    return g.fleeT >= F.secs;
  },
  update(g, G, dt, live) {
    const dx = live ? wdx(ship.x - g.x) : 0, dy = live ? wdy(ship.y - g.y) : 0, d = Math.hypot(dx, dy);
    const cloaked = g.st === "stalk";
    g.cloak = clamp(g.cloak + (cloaked ? 1 : -4) * dt / G.cloakSecs, 0, 1);   // it decloaks fast, cloaks slowly
    g.tell = false;
    let want = g.a, top = G.top, turn = G.turn;
    if (g.st === "in") {                                   // flying in, seen, then it fades out
      want = g.in ? Math.atan2(g.vy, g.vx) : Math.atan2(PH / 2 - g.y, FW / 2 - g.x); top = G.enter;
      if (g.t > G.enterSecs) g.st = "stalk";
    } else if (!live) {                                    // no ship: it prowls lazily, hidden
      if (g.st !== "stalk") g.st = "stalk";
      want = Math.atan2(g.vy, g.vx) + 0.6; top *= 0.5;
    } else if (g.st === "stalk") {                         // circling you at its band, cloaked
      if (g.cool > 0) g.cool -= dt;
      const t = g.nz + time * G.wanderRate, nz = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.1 + 1) * 0.4;
      const a = Math.atan2(wdy(g.y - ship.y), wdx(g.x - ship.x)) + g.side * G.orbit + nz * G.wander;
      want = Math.atan2(wdy(ship.y + Math.sin(a) * g.band - g.y), wdx(ship.x + Math.cos(a) * g.band - g.x));
      if (g.cool <= 0 && d < G.range) g.wait = (g.wait || 0) + dt;
      if (g.cool <= 0 && d < G.range && (g.wait > G.patience || !stalkerInPath(g, G, G.tell + G.clearSecs))) { g.wait = 0; g.st = "tell"; g.stT = G.tell; g.left = G.rageLunges && g.rage ? G.rageLunges : 1; tellSound(); }
    } else if (g.st === "tell") {                          // decloaked: it brakes and aims (the red ring)
      g.tell = true; g.tellK = 1 - g.stT / (g.left > 0 && g.tellLen ? g.tellLen : G.tell);
      top *= G.tellSlow; want = g.stT <= (g.tellLen > 0 ? G.rageLock : G.lock) ? g.la : bossAim(g, G.lunge, g.tellLen > 0 ? G.rageLead : G.lead);
      g.la = want;
      if (g.stT <= 0) {                                    // the lunge: straight down the line it aimed, a little past you
        g.st = "lunge"; g.stT = clamp((d + G.overshoot) / G.lunge, G.lungeMin, G.lungeMax);
        g.vx = Math.cos(g.la) * G.lunge; g.vy = Math.sin(g.la) * G.lunge; sfx.bump();
      }
    } else if (g.st === "lunge") {
      g.vx = Math.cos(g.la) * G.lunge; g.vy = Math.sin(g.la) * G.lunge;
      if (Math.random() < dt * 60) particles.push({ x: g.x, y: g.y, vx: -g.vx * 0.15 + rnd(-10, 10), vy: -g.vy * 0.15 + rnd(-10, 10), life: 0.3, color: Math.random() < 0.5 ? "#ffffff" : G.col[0] });
      const i = hitRock(g.x, g.y, G.r - 1);              // lured into a meteor: it smashes the rock and hurts itself
      if (i >= 0) {
        statBy = "lure"; scoreBreak(i, g.vx * 0.3, g.vy * 0.3);
        explode(g.x, g.y, G.col[0], 12, 45);
        stalkerDaze(g, G, G.rockDaze);
        alphaDamage(g, G.rockDmg, false); statBy = "";
        return;
      }
      if (g.stT <= 0) {
        if (--g.left > 0) { g.st = "tell"; g.stT = g.tellLen = G.rageTell; tellSound(); }   // below half hp: again
        else stalkerDaze(g, G, G.dazeSecs);
      }
    } else if (g.st === "daze") {                          // spent: it hangs there, solid and slow (your window)
      top *= G.dazeSlow; turn *= 0.3;
      if (g.stT <= 0) { g.st = "stalk"; g.tellLen = 0; g.cool = rnd(G.gap[0], G.gap[1]) * (g.rage ? G.rageGap : 1); }
    }
    if (g.st !== "lunge") {
      want = alphaSteer(g, G, want);
      if (g.st === "tell") {                               // it stops hard, or its leftover speed would carry the line it shows you sideways
        const k = 1 - Math.exp(-G.tellBrake * dt);
        g.vx += (Math.cos(want) * top - g.vx) * k; g.vy += (Math.sin(want) * top - g.vy) * k;
      } else hiveTurn(g, want, turn, top, G.accel, dt);
      if (Math.hypot(g.vx, g.vy) > 4) g.a = Math.atan2(g.vy, g.vx);
      if (g.st === "tell") g.a = g.la;                     // its mandibles point down the line it will take
    } else g.a = g.la;
    g.x += g.vx * dt; g.y += g.vy * dt;
    // its ram: only while it lunges; hitting you ends the lunge and it breaks off, dazed
    if (live && g.in && g.st === "lunge" && ship.inv <= 0 && !paths && !novaShield() && ship.warping <= 0 && wdist(g.x, g.y, realShip().x, realShip().y) < G.r + shipR() - 1) {   // b83: your real ship, not a Holo Decoy
      stalkerDaze(g, G, G.dazeSecs);
      const a = Math.atan2(wdy(g.y - ship.y), wdx(g.x - ship.x));
      g.vx = Math.cos(a) * 60; g.vy = Math.sin(a) * 60;
      hurtReal("stalker");
    }
  },
};
function stalkerDaze(g, G, secs) {
  g.st = "daze"; g.stT = secs; g.left = 0; g.tell = false;
  const sp = Math.hypot(g.vx, g.vy), k = sp > 40 ? 40 / sp : 1; g.vx *= k; g.vy *= k;
}
// a hooked Ravager grown long: a pointed chitin body along its heading, two hooked mandibles ahead, an amber-red core.
// Cloaked: only a faint shimmer of its rim. Dazed: stars wheel over it.
function stalkerBody(g, G, x, y) {
  const C = G.col, hit = g.flash > 0, c = Math.cos(g.a), s = Math.sin(g.a), cx = Math.round(x), cy = Math.round(y) + TOP, R = G.r + 1;
  const seen = 1 - g.cloak, on = Math.floor(time * 14) % 2;
  if (seen < 0.05) {                                 // fully cloaked: a few rim pixels shimmer where it is
    ctx.fillStyle = "#cbb8ff";
    for (let k = 0; k < 4; k++) {
      const a = time * 3 + k * 1.57 + g.nz, f = Math.sin(time * 9 + k * 1.7);
      if (f < 0) continue;
      ctx.globalAlpha = (0.35 + 0.45 * f) * (g.fade == null ? 1 : g.fade);
      ctx.fillRect(Math.round(cx + Math.cos(a) * R), Math.round(cy + Math.sin(a) * R * 0.6), 1, 1);
    }
    ctx.globalAlpha = 1;
    return;
  }
  if (FINE > 1) return stalkerFine(g, G, x, y, seen);
  ctx.globalAlpha = 0.15 + 0.85 * seen;
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    const u = i * c + j * s, v = -i * s + j * c;     // u: along its heading, v: across
    const half = (R * 0.55) * (1 - Math.max(0, u) / (R + 0.5)) * (u < -R * 0.6 ? (R + u) / (R * 0.4) : 1);   // a dart: wide at the shoulders, pointed at the nose
    if (Math.abs(v) > half + 0.2 || u > R || u < -R) continue;
    ctx.fillStyle = hit ? "#ffffff" : Math.abs(v) > half - 0.9 ? "#cbb8ff" : (Math.abs(v) < 0.6 && u < -1) ? "#6a54a8" : "#2c2350";
    ctx.fillRect(cx + i, cy + j, 1, 1);
  }
  if (!hit) {
    ctx.fillStyle = "#cbb8ff";                       // two hooked mandibles past its nose
    for (const k of [-1, 1]) {
      ctx.fillRect(Math.round(cx + c * (R - 1) - s * k * 2.5), Math.round(cy + s * (R - 1) + c * k * 2.5), 1, 1);
      ctx.fillRect(Math.round(cx + c * (R + 1) - s * k * 1.5), Math.round(cy + s * (R + 1) + c * k * 1.5), 1, 1);
    }
    ctx.fillStyle = g.tell ? (on ? "#ffffff" : "#ff3048") : g.st === "lunge" ? "#ffffff" : hivePulse > 0.3 ? C[2] : C[0];   // its core
    const fx = Math.round(cx + c * 1.5), fy = Math.round(cy + s * 1.5);
    ctx.fillRect(fx - 1, fy, 2, 1); ctx.fillRect(fx, fy - 1, 1, 2);
  }
  ctx.globalAlpha = 1;
  if (g.st === "daze") for (let k = 0; k < 3; k++) {   // dazed: stars wheel over it
    const a = time * 5 + k * 2.094, sx = Math.round(cx + Math.cos(a) * (G.r + 2)), sy = Math.round(cy - G.r + Math.sin(a) * 2);
    ctx.fillStyle = (k + Math.floor(time * 8)) % 2 ? "#ffffff" : "#ffe14a";
    ctx.fillRect(sx, sy - 1, 1, 3); ctx.fillRect(sx - 1, sy, 3, 1);
  }
}

// ======================= fine art =======================
// The same two with fine pixels (the alpha_ sprites in data/sprites-fine.js): the body is a sprite, and only what
// changes in the fight (cores, stars) is drawn over it. The big elites use fineStars, coreFlare and bodyAt too.
// a point on the body: u px along its heading, v px across it
const bodyAt = (x, y, a, u, v = 0) => ({ x: x + Math.cos(a) * u - Math.sin(a) * v, y: y + Math.sin(a) * u + Math.cos(a) * v });
function coreFlare(P, r, col, mid = "#ffffff") { fineDisc(P.x, P.y, r, col); fineDisc(P.x, P.y, r * 0.55, mid); }
function fineStars(x, y, G) {                        // stunned or dazed: stars wheel over its head
  for (let k = 0; k < 3; k++) {
    const a = time * 5 + k * 2.094, sx = x + Math.cos(a) * (G.r + 2), sy = y - G.r + Math.sin(a) * 2, q = 1 / FINE;
    const px = Math.round(sx * FINE) / FINE, py = Math.round((sy + TOP) * FINE) / FINE;
    ctx.fillStyle = (k + Math.floor(time * 8)) % 2 ? "#ffffff" : "#ffe14a";
    ctx.fillRect(px, py - 4 * q, q, 9 * q); ctx.fillRect(px - 4 * q, py, 9 * q, q); ctx.fillRect(px - q, py - q, 3 * q, 3 * q);
  }
}
function gyreFine(g, G, x, y) {
  const C = G.col, hit = g.flash > 0, on = Math.floor(time * 16) % 2, red = g.st === "tell" || g.st === "ramTell";
  if (hit) { fineOval(x, y + 0.3, 8.4, 3.2, "#ffffff"); fineDisc(x, y - 2.2, 2.9, "#ffffff"); } else drawCentered(sprite("alpha_gyre", pal(), false, true), x, y);
  fineDisc(x, y - 2.2, hivePulse > 0.3 ? 1.5 : 0.7, "#ffffff");
  for (let k = 0; k < G.cores; k++) {                // the rim cores: the near half bright, the far half dim and small
    const a = g.spin + k / G.cores * Math.PI * 2, s = Math.sin(a), px = x + Math.cos(a) * 7, py = y + 0.3 + s * 2.3;
    const col = red ? (on ? "#ffffff" : "#ff3048") : g.rage && on ? "#ffffff" : C[0];
    if (s <= 0) { if (py > y - 1.5) fineDisc(px, py, 0.5, red ? col : C[1]); continue; }
    fineDisc(px, py, 1.1, red ? "#7a1020" : C[1]); fineDisc(px, py, 0.8, col); fineDisc(px, py, 0.34, "#ffffff");
  }
}
function fineOval(x, y, rx, ry, color) {
  const q = 1 / FINE; ctx.fillStyle = color;
  for (let j = -ry; j <= ry; j += q) { const w = Math.round(rx * Math.sqrt(1 - (j / ry) ** 2) * FINE) / FINE; ctx.fillRect(Math.round(x * FINE) / FINE - w, Math.round((y + TOP + j) * FINE) / FINE, 2 * w, q); }
}
function stalkerFine(g, G, x, y, seen) {
  const C = G.col, on = Math.floor(time * 14) % 2, hit = g.flash > 0;
  ctx.globalAlpha = 0.15 + 0.85 * seen;
  drawCentered(litSprite("alpha_stalker", pal(), g.a, hit), x, y);
  if (!hit) {
    const E = bodyAt(x, y, g.a, 1.4);
    if (g.tell) coreFlare(E, 1.5, on ? "#ffffff" : "#ff3048"); else if (g.st === "lunge") fineDisc(E.x, E.y, 1.4, "#ffffff"); else if (hivePulse > 0.3) coreFlare(E, 1.4, C[2]);
  }
  ctx.globalAlpha = 1;
  if (g.st === "daze") fineStars(x, y, G);
}
