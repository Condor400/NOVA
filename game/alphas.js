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
   THE BROOD MATRON: a hunter that never lets up. It swims straight at you in lurches (its body hurts to touch) and
   lobs the egg sacs off its back at where you are heading. An egg lands, flickers and bursts into a ring of globs and
   a larva swarm; shoot it first and it just pops. Every hit on it counts; bursting a sac on its back hurts it more.
   THE SIEGE BEETLE: a living battering ram. It marches at you firing heavy rounds, then plants its feet, shows its
   lane in red and charges down it through medium meteors. Its lowered face turns shots only while it
   charges. Afterwards it skids, too worn out to turn, with the vent on its back open; a big meteor stops it cold.
   b82 (Connor): the mini bosses are the fast hunters, the Gyre and THE STALKER (a cloaked Ravager alpha: it circles you
   as a shimmer your shots pass through, then decloaks, flares red and lunges; after each lunge it hangs dazed and solid,
   and a lunge into a meteor hurts it). The Matron and the Beetle became BIG ELITES (ENEMY_DATA.alphas.bigElites): they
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
const ALPHA_RUNS = ["fire", "ram", "lunge", "charge", "throw"];   // the states that are an attack run (run stats)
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
      const R = v.R * G.holeAvoid, dx = wdx(g.x - v.x), dy = wdy(g.y - v.y), d = Math.hypot(dx, dy) || 0.01;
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
  eshots.push({ x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: RAID.shotLife * ENEMY_DATA.bossShotLife * life, k: g.kind, big: big || 0 });
  sfx.eshot();
}
// b87: the alpha your abilities can hurt right now (its entry has abilities: true), or null
const alphaAb = () => alphaList().find(g => g.in && g.D.abilities) || null;
// a player shot (or orbiter shot) vs the alpha; ability bolts pass by one that shrugs off abilities. true if it was used up.
const alphaShot = (s, W, T) => alphaList().some(g => alphaShotAt(g, s, W, T));
function alphaShotAt(g, s, W, T) {
  const block = ALPHA_TYPES[g.kind].block;           // something of its own in the way (the Matron's eggs; ability bolts pop them too)
  if (block && block(g, g.D, s)) { s.life = 0; return true; }
  if (!g.in || (s.ab && !g.D.abilities)) return false;
  const res = ALPHA_TYPES[g.kind].hit(g, g.D, s);    // 0: missed; "glance": sparked off; a number: that many x damage
  const mine = statBy === "gun" || statBy === "sig";    // run stats: your own rounds that came close, and that hit
  if (mine && !(s.near && s.near.has(g)) && wdist(s.x, s.y, g.x, g.y) < alphaShotR(g.D) + (s.pad || 0) + STAT_NEAR && !(g.kind === "stalker" && !stalkerSolid(g))) {
    (s.near = s.near || new Set()).add(g); statAlphaAdd(g.kind, "near");
  }
  if (!res) return false;
  if (mine) statAlphaAdd(g.kind, "hits");
  s.life = 0;
  if (s.cap) { if (s.cap.n >= s.cap.max) { explode(s.x, s.y, "#8a8aa0", 2, 20); return true; } s.cap.n++; }   // an ability's spent bolts fizzle, as on a boss
  if (res === "glance") { spark(s.x, s.y, "#ffffff", 4, 40, 0.25); sfx.bump(); return true; }
  if (s.burst) sigBoom(s);
  const B = shotSplash(W, T); if (B) splashAt(s.x, s.y, B.splash, null, B);
  const dmg = (s.dmg || 1) + gunBonus(W, s.l0 ? s.l0 - s.life : 0, !s.plain);
  alphaDamage(g, res.sac ? dmg + matronSacHit(g, g.D, res.sac, dmg) : dmg * res);
  return true;
}
function alphaDamage(g, dmg) {
  if (g.st === "flee") return;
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
// a hit on your ship while an alpha flies spoils its no-hit medal (the Matron's medal goes by its brood instead)
function alphaHurt() { for (const g of alphaList()) if (!ALPHA_TYPES[g.kind].ownMedal) g.touched = true; }
function drawAlpha() { alphaList().forEach(drawOneAlpha); }
function drawOneAlpha(g) {
  const G = g.D, T = ALPHA_TYPES[g.kind], m = G.r * 2 + 4;
  if (T.under) T.under(g, G);                        // what it has on the field: the Matron's eggs, the Beetle's lane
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

// ======================= THE BROOD MATRON =======================
// states: in -> hunt -> tell (red ring: an egg is coming) -> hunt ...; reel (backing off after it touched you).
// Its sacs sit round its back (sacAng rad either side of straight behind it), sacOut px from its middle. They are its
// eggs: a thrown or burst one grows back regrow s later.
const matronHead = g => g.hd || 0;
function matronSacPos(g, G, k) {
  const a = matronHead(g) + Math.PI + (k - (G.sacs - 1) / 2) * G.sacAng;
  return { x: g.x + Math.cos(a) * G.sacOut, y: g.y + Math.sin(a) * G.sacOut };
}
function matronEmpty(sac, G) { sac.hp = 0; sac.grow = G.regrow; }
// a shot hit a sac: returns the extra damage a burst one does to her
function matronSacHit(g, G, sac, dmg) {
  sac.hp -= dmg; sac.flash = 0.1;
  if (sac.hp > 0) return 0;
  const P = matronSacPos(g, G, g.sacs.indexOf(sac));
  matronEmpty(sac, G);
  explode(P.x, P.y, ENEMY_COL.flitter[0], 14, 45); explode(P.x, P.y, "#ffffff", 6, 25); sfx.chip();
  popup(P.x, P.y - 6, addScore(G.sacPoints, "alpha"));
  g.stun = G.stunSecs;                               // it reels: no move, no throw
  if (g.st === "tell") { g.st = "hunt"; g.cool = G.gap[0]; }
  return G.sacDmg;
}
// lobs up to n eggs at where you will be when they land (the second one off to a side)
function matronThrow(g, G, n) {
  const T = aimPt(), side = Math.random() < 0.5 ? -1 : 1;
  for (let k = 0; k < n; k++) {
    const i = g.sacs.findIndex(s => s.hp > 0);
    if (i < 0) return;
    const P = matronSacPos(g, G, i), a = Math.atan2(T.vy, T.vx) + Math.PI / 2 * side, off = k * G.eggSpread;
    const x = T.x + T.vx * G.eggFly * G.lead + Math.cos(a) * off, y = T.y + T.vy * G.eggFly * G.lead + Math.sin(a) * off;
    matronEmpty(g.sacs[i], G);
    g.eggs.push({ x0: P.x, y0: P.y, dx: wdx(x - P.x), dy: wdy(y - P.y), x: P.x, y: P.y, t: 0 });
  }
  sfx.flock();
}
function matronEggs(g, G, dt) {
  for (const e of g.eggs) {
    e.t += dt;
    const k = Math.min(1, e.t / G.eggFly);
    e.x = wrapX(e.x0 + e.dx * k); e.y = wrapY(e.y0 + e.dy * k);
    if (e.t < G.eggFly + G.eggFuse) continue;
    e.dead = true;
    const spd = RAID.shotSpeed * G.shotSpeed * SEC().shotSpeed, a0 = rnd(0, Math.PI * 2);
    for (let i = 0; i < G.globs; i++) alphaFire({ x: e.x, y: e.y, kind: g.kind }, a0 + i / G.globs * Math.PI * 2, spd, 0, G.globLife);
    explode(e.x, e.y, ENEMY_COL.flitter[0], 16, 55); explode(e.x, e.y, "#ffffff", 6, 30);
    if (flitters.length + G.hatchN <= G.larvaCap && !clearing) g.broods.push(makeSwarm(e.x, e.y, G.hatchN, 0, 0));
  }
  g.eggs = g.eggs.filter(e => !e.dead);
}
ALPHA_TYPES.matron = {
  ownMedal: true,                                    // BROOD BREAKER: none of its brood grew into a Drone
  spawn(g, G) { Object.assign(g, { hd: Math.atan2(g.vy, g.vx), nz: rnd(0, 6.3), stun: 0, cool: rnd(G.firstThrow[0], G.firstThrow[1]), broods: [], eggs: [],
    sacs: Array.from({ length: G.sacs }, () => ({ hp: G.sacHp, grow: 0, flash: 0 })) }); },
  // a shot that meets an egg, in the air or on the ground, pops it
  block(g, G, s) {
    const e = g.eggs.find(e => !e.dead && wdist(s.x, s.y, e.x, e.y) < G.eggR + (s.pad || 0));
    if (!e) return false;
    e.dead = true;
    explode(e.x, e.y, ENEMY_COL.flitter[0], 10, 40); explode(e.x, e.y, "#ffffff", 4, 20); sfx.chip();
    popup(e.x, e.y - 6, addScore(G.eggPoints, "alpha"));
    return true;
  },
  hit(g, G, s) {
    const pad = s.pad || 0;
    for (let k = 0; k < g.sacs.length; k++) {
      const sac = g.sacs[k]; if (sac.hp <= 0) continue;
      const P = matronSacPos(g, G, k);
      if (wdist(s.x, s.y, P.x, P.y) < G.sacR + 1 + (G.sacPad || 0) + pad) return { sac };
    }
    return wdist(s.x, s.y, g.x, g.y) < alphaShotR(G) + pad ? 1 : 0;
  },
  under: matronEggsDraw,
  body: (g, G, x, y) => matronBody(g, G, x, y),
  update(g, G, dt, live) {
    if (g.stun > 0) g.stun -= dt;
    for (const s of g.sacs) {
      if (s.flash > 0) s.flash -= dt;
      if (s.hp <= 0 && (s.grow -= dt * (g.rage ? G.rageGrow : 1)) <= 0) s.hp = G.sacHp;
    }
    matronEggs(g, G, dt);
    // its brood: a swarm of its own that matured spoils BROOD BREAKER
    g.broods = g.broods.filter(fl => { if (fl.grew) g.touched = true; return flitters.some(f => !f.dead && f.fl === fl); });
    g.tell = false;
    const T = aimPt(), dx = live ? wdx(T.x - g.x) : 0, dy = live ? wdy(T.y - g.y) : 0, d = Math.hypot(dx, dy);
    // swimming: a surge, then a glide, straight for you
    let want = Math.atan2(g.vy, g.vx), top = G.top * (g.rage ? G.rageTop : 1) * (1 + G.lurch * Math.sin(g.nz + g.t * G.lurchRate));
    if (g.st === "in") {
      want = g.in ? want : Math.atan2(PH / 2 - g.y, FW / 2 - g.x);
      if (g.t > G.enterSecs) g.st = "hunt";
    } else if (!live) { g.st = "hunt"; want += 0.5; top *= 0.5; }
    else if (g.st === "reel") {                      // it touched you: it backs off before it hunts again
      want = Math.atan2(-dy, -dx);
      if (g.stT <= 0) g.st = "hunt";
    } else {
      want = Math.atan2(dy + T.vy * G.chaseLead, dx + T.vx * G.chaseLead);
      if (g.st === "throw") g.st = "hunt";
      if (g.st === "tell") {
        g.tell = true; g.tellK = 1 - g.stT / G.tell; top *= G.tellSlow;
        if (g.stT <= 0) { matronThrow(g, G, g.rage ? G.rageEggs : 1); g.st = "throw"; g.cool = rnd(G.gap[0], G.gap[1]) * (g.rage ? G.rageGap : 1); }
      } else if (g.stun <= 0 && (g.cool -= dt) <= 0 && d < G.range && g.sacs.some(s => s.hp > 0)) { g.st = "tell"; g.stT = G.tell; tellSound(); }
    }
    if (g.stun > 0) { top = 0; g.tell = false; }
    want = alphaSteer(g, G, want);
    hiveTurn(g, want, g.stun > 0 ? 0 : G.turn, top, G.accel, dt);
    g.x += g.vx * dt; g.y += g.vy * dt;
    if (g.stun <= 0 && Math.hypot(g.vx, g.vy) > 4) g.hd += clamp(angTo(g.hd, Math.atan2(g.vy, g.vx)), -G.faceTurn * dt, G.faceTurn * dt);
    if (live && g.stun <= 0 && g.st !== "in" && g.st !== "reel" && alphaTouch(g, G)) {
      g.st = "reel"; g.stT = G.reelSecs; g.tell = false; hurtReal("matron");
    }
  },
  die(g) {                                           // its eggs and its brood die with it
    for (const e of g.eggs) explode(e.x, e.y, ENEMY_COL.flitter[0], 8, 30);
    for (const f of flitters) if (!f.dead && g.broods.includes(f.fl)) { f.dead = true; explode(f.x, f.y, ENEMY_COL.flitter[2], 4, 16); }
    flitters = flitters.filter(f => !f.dead);
  },
};
// the eggs: a red ring closes on the spot each one will land on, and the egg flickers faster until it bursts
function matronEggsDraw(g, G) {
  const F = ENEMY_COL.flitter;
  for (const e of g.eggs) {
    const land = e.t >= G.eggFly, k = clamp(e.t / (G.eggFly + G.eggFuse), 0, 1), on = Math.floor(e.t * (land ? 18 : 8)) % 2;
    const tx = wrapX(e.x0 + e.dx), ty = wrapY(e.y0 + e.dy);
    pixRing(tx, ty, G.eggR + 2 + (1 - k) * 10, on ? "#ffffff" : "#ff3048", 20, 1, time * 2);
    if (FINE > 1) { if (land && on) fineDisc(e.x, e.y, G.eggR - 0.5, "#ffffff"); else drawCentered(sprite(land ? "alpha_sacBig" : "alpha_sac", pal(), false, true), e.x, e.y); continue; }
    const px = Math.round(e.x), py = Math.round(e.y) + TOP, r = land ? 3 : 2;
    ctx.fillStyle = land && on ? "#ffffff" : F[0]; ctx.fillRect(px - r + 1, py - r, r * 2 - 1, r * 2 + 1); ctx.fillRect(px - r, py - r + 1, r * 2 + 1, r * 2 - 1);
    ctx.fillStyle = F[2]; ctx.fillRect(px - 1, py - 1, 1, 1);
  }
}
// a swollen chitin body (an oval along its heading), a crest, its core at the front, and its egg sacs on its back
function matronBody(g, G, x, y) {
  if (FINE > 1) return matronFine(g, G, x, y);
  const C = G.col, hit = g.flash > 0, h = matronHead(g), c = Math.cos(h), s = Math.sin(h), cx = Math.round(x), cy = Math.round(y) + TOP;
  const rx = G.r + 1, ry = G.r * 0.68, stun = g.stun > 0;
  for (let j = -rx; j <= rx; j++) for (let i = -rx; i <= rx; i++) {   // the body, turned to its heading
    const u = i * c + j * s, v = -i * s + j * c, q = (u / rx) ** 2 + (v / ry) ** 2;
    if (q > 1) continue;
    ctx.fillStyle = hit ? "#ffffff" : q > 0.72 ? "#cbb8ff" : (u < -2 && ((u + v * 2) & 3) === 0) ? "#4a3a7a" : "#2c2350";
    ctx.fillRect(cx + i, cy + j, 1, 1);
  }
  // the core at its front: a slit, wide and red while it warns of an egg
  const fx = Math.round(cx + c * (G.r * 0.45)), fy = Math.round(cy + s * (G.r * 0.45)), on = Math.floor(time * 14) % 2;
  if (g.tell) { ctx.fillStyle = on ? "#ffffff" : C[0]; ctx.fillRect(fx - 2, fy - 2, 5, 5); ctx.fillStyle = "#ff3048"; ctx.fillRect(fx - 1, fy - 1, 3, 3); ctx.fillStyle = "#ffffff"; ctx.fillRect(fx, fy, 1, 1); }
  else { ctx.fillStyle = stun ? (on ? "#ffffff" : C[1]) : hivePulse > 0.3 ? "#ffffff" : C[0]; ctx.fillRect(fx - 1, fy, 3, 1); ctx.fillRect(fx, fy - 1, 1, 3); }
  // egg sacs: glowing larva-green bulbs that swell before one is thrown
  for (let k = 0; k < g.sacs.length; k++) {
    const sac = g.sacs[k]; if (sac.hp <= 0) continue;
    const P = matronSacPos(g, G, k), px = Math.round(P.x - g.x + x), py = Math.round(P.y - g.y + y) + TOP;
    const swell = g.tell ? 1 : 0, r = G.sacR + swell * (on ? 1 : 0);
    const FC = ENEMY_COL.flitter;
    ctx.fillStyle = sac.flash > 0 ? "#ffffff" : sac.hp < G.sacHp ? FC[1] : FC[0];
    ctx.fillRect(px - r + 1, py - r, r * 2 - 1, r * 2 + 1); ctx.fillRect(px - r, py - r + 1, r * 2 + 1, r * 2 - 1);
    ctx.fillStyle = sac.flash > 0 ? "#ffffff" : FC[2]; ctx.fillRect(px - 1, py - 1, 1, 1);
    if (sac.hp < G.sacHp) { ctx.fillStyle = FC[3]; ctx.fillRect(px, py, 1, 1); ctx.fillRect(px + 1, py - 1, 1, 1); }   // cracked
  }
  // b79: stunned: stars wheel over its head
  if (stun) for (let k = 0; k < 3; k++) {
    const a = time * 5 + k * 2.094, sx = Math.round(cx + Math.cos(a) * (G.r + 2)), sy = Math.round(cy - G.r + Math.sin(a) * 2);
    ctx.fillStyle = (k + Math.floor(time * 8)) % 2 ? "#ffffff" : "#ffe14a";
    ctx.fillRect(sx, sy - 1, 1, 3); ctx.fillRect(sx - 1, sy, 3, 1);
  }
}

// ======================= THE SIEGE BEETLE =======================
// states: in -> march -> tell -> fire -> march (a heavy round), then march -> brace (the lane shows) -> charge -> skid,
// or daze when a big meteor stopped the charge. g.next: which of the two attacks comes next.
const beetleSpent = g => g.st === "skid" || g.st === "daze";
ALPHA_TYPES.beetle = {
  spawn(g, G) { Object.assign(g, { a: Math.atan2(g.vy, g.vx), side: Math.random() < 0.5 ? -1 : 1, cool: rnd(G.firstShot[0], G.firstShot[1]), n: 0, ft: 0, next: "fire", run: 0 }); },
  hit(g, G, s) {
    if (wdist(s.x, s.y, g.x, g.y) >= alphaShotR(G) + (s.pad || 0)) return 0;
    const off = Math.abs(angTo(g.a, Math.atan2(wdy(s.y - g.y), wdx(s.x - g.x))));   // 0: dead ahead, PI: right behind
    return g.st === "charge" && off < G.shellArc ? "glance" : off > Math.PI - G.ventArc ? G.ventMul : 1;
  },
  under: beetleLane,
  body: (g, G, x, y) => beetleBody(g, G, x, y),
  update(g, G, dt, live) {
    const T = aimPt(), dx = live ? wdx(T.x - g.x) : 0, dy = live ? wdy(T.y - g.y) : 0, d = Math.hypot(dx, dy), toShip = Math.atan2(dy, dx);
    const shotSpd = RAID.shotSpeed * G.shotSpeed * SEC().shotSpeed, face = (to, turn) => { g.a += clamp(angTo(g.a, to), -turn * dt, turn * dt); };
    g.tell = false;
    let want = g.a, top = G.top * (g.rage ? G.rageTop : 1);
    if (g.st === "charge") { beetleCharge(g, G, dt, live); return; }
    if (g.st === "in") {
      want = g.in ? Math.atan2(g.vy, g.vx) : Math.atan2(PH / 2 - g.y, FW / 2 - g.x); top = G.enter; g.a = Math.atan2(g.vy, g.vx);
      if (g.t > G.enterSecs) g.st = "march";
    } else if (beetleSpent(g)) {                     // worn out: it slides to a stop and can't turn (your window)
      const k = Math.exp(-G.skidDrag * dt); g.vx *= k; g.vy *= k;
      if (g.stT <= 0) { g.st = "march"; g.next = "fire"; g.cool = rnd(G.gap[0], G.gap[1]) * (g.rage ? G.rageGap : 1); }
    } else if (!live) { g.st = "march"; top *= 0.4; }
    else if (g.st === "march") {                     // straight for you; close in, it sidles round
      face(toShip, G.turn); want = toShip + (d < G.near ? g.side * 1.8 : 0);
      if ((g.cool -= dt) <= 0 && d < G.range && Math.abs(angTo(g.a, toShip)) < G.aimArc) {
        if (g.next === "fire") { g.st = "tell"; g.stT = G.tell; }
        else { g.st = "brace"; g.stT = G.brace; g.run = clamp(d + G.overshoot, G.runMin, G.runMax); }
        tellSound();
      }
    } else if (g.st === "tell") {                    // a heavy round on the march
      g.tell = true; g.tellK = 1 - g.stT / G.tell; face(toShip, G.turn); want = toShip;
      if (g.stT <= 0) { g.st = "fire"; g.n = G.shots + (g.rage ? G.rageShots : 0); g.ft = 0; }
    } else if (g.st === "fire") {
      face(toShip, G.turn); want = toShip; g.ft -= dt;
      if (g.ft <= 0 && g.n > 0) { g.n--; g.ft = G.shotGap; alphaFire(g, bossAim(g, shotSpd, G.lead), shotSpd, 2); }
      if (g.n <= 0) { g.st = "march"; g.next = "charge"; g.cool = G.chargeGap * (g.rage ? G.rageGap : 1); }
    } else if (g.st === "brace") {                   // feet planted: its lane follows you, then holds for the last lock s
      g.tell = true; g.tellK = 1 - g.stT / G.brace; top = 0;
      if (g.stT > G.lock) face(toShip, G.braceTurn);
      if (g.stT <= 0) { g.st = "charge"; sfx.bump(); beetleCharge(g, G, dt, live); return; }
    }
    if (!beetleSpent(g)) hiveTurn(g, alphaSteer(g, G, want), G.walkTurn, top, G.accel, dt);
    g.x += g.vx * dt; g.y += g.vy * dt;
    if (live && g.st !== "in" && !beetleSpent(g) && alphaTouch(g, G)) hurtReal("beetle");
  },
};
// down its lane at charge px/s: medium meteors burst in front of it, a big one or a neutron star stops it
function beetleCharge(g, G, dt, live) {
  const c = Math.cos(g.a), s = Math.sin(g.a), step = G.charge * dt;
  g.vx = c * G.charge; g.vy = s * G.charge; g.x += g.vx * dt; g.y += g.vy * dt; g.run -= step;
  if (Math.random() < dt * 70) particles.push({ x: g.x - c * G.r + rnd(-5, 5), y: g.y - s * G.r + rnd(-5, 5), vx: -g.vx * 0.12 + rnd(-14, 14), vy: -g.vy * 0.12 + rnd(-14, 14), life: 0.4, color: Math.random() < 0.4 ? "#ffffff" : G.col[0] });
  if (live && alphaTouch(g, G)) hurtReal("beetle");  // it bowls right through you
  const i = hitRock(wrapX(g.x), wrapY(g.y), G.r - 1);
  if (i >= 0 && rockTier(rocks[i].size) > 0) breakRock(i, g.vx * 0.4, g.vy * 0.4);
  else if (i >= 0) {                                 // lured into a big one
    statBy = "lure"; scoreBreak(i, g.vx * 0.3, g.vy * 0.3);
    explode(g.x, g.y, G.col[0], 14, 50);
    beetleStop(g, "daze", G.rockDaze);
    alphaDamage(g, G.rockDmg); statBy = "";
    return;
  }
  if (g.run <= 0 || alphaStars().some(q => wdist(g.x, g.y, q.x, q.y) < q.r + G.r + 2)) beetleStop(g, "skid", G.skidSecs);
}
function beetleStop(g, st, secs) { g.st = st; g.stT = secs; g.vx *= 0.6; g.vy *= 0.6; if (st === "daze") { g.vx *= -0.4; g.vy *= -0.4; } }
// its lane while it braces: two dotted red lines as wide as it is, solid once it holds its line
function beetleLane(g, G) {
  if (g.st !== "brace") return;
  const c = Math.cos(g.a), s = Math.sin(g.a), held = g.stT <= G.lock, w = G.r, gap = held ? 5 : 9;
  ctx.fillStyle = held && Math.floor(time * 14) % 2 ? "#ffffff" : "#ff3048";
  for (let q = G.r + 4 + (time * 60) % gap; q < g.run; q += gap) for (const k of [-w, w]) {
    pip(wrapX(g.x + c * q - s * k), wrapY(g.y + s * q + c * k) + TOP, 1);
  }
}
// a domed beetle seen from above: a thick armoured front plate (bright), a dark back with a seam, the glowing rear vent
function beetleBody(g, G, x, y) {
  if (FINE > 1) return beetleFine(g, G, x, y);
  const C = G.col, hit = g.flash > 0, c = Math.cos(g.a), s = Math.sin(g.a), cx = Math.round(x), cy = Math.round(y) + TOP, R = G.r + 1;
  const on = Math.floor(time * 14) % 2, locked = beetleSpent(g);
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    const u = i * c + j * s, v = -i * s + j * c, q = (u / R) ** 2 + (v / (R * 0.82)) ** 2;   // u: along its face, v: across
    if (q > 1) continue;
    let col;
    if (hit) col = "#ffffff";
    else if (u > R * 0.25) col = q > 0.7 ? "#ffffff" : u > R * 0.55 ? C[2] : "#cbb8ff";        // the armoured face: bright plates
    else if (u < -R * 0.6 && Math.abs(v) < 2.2) col = locked && on ? "#ffffff" : C[0];         // the rear vent glows (brighter when it is open to you)
    else if (Math.abs(v) < 0.5) col = "#6a54a8";                                                // the seam down its back
    else col = q > 0.72 ? "#9a86d8" : "#2c2350";
    ctx.fillStyle = col; ctx.fillRect(cx + i, cy + j, 1, 1);
  }
  if (g.st === "daze") for (let k = 0; k < 3; k++) { // dazed: stars wheel over it
    const a = time * 5 + k * 2.094, sx = Math.round(cx + Math.cos(a) * (G.r + 2)), sy = Math.round(cy - G.r + Math.sin(a) * 2);
    ctx.fillStyle = (k + Math.floor(time * 8)) % 2 ? "#ffffff" : "#ffe14a";
    ctx.fillRect(sx, sy - 1, 1, 3); ctx.fillRect(sx - 1, sy, 3, 1);
  }
  if (!hit) {                                        // two mandible stubs past its face, and its eye glowing on the beat
    ctx.fillStyle = "#cbb8ff";
    for (const k of [-1, 1]) ctx.fillRect(Math.round(cx + c * (R + 1) - s * k * 2.5), Math.round(cy + s * (R + 1) + c * k * 2.5), 1, 1);
    ctx.fillStyle = g.tell ? (on ? "#ffffff" : "#ff3048") : hivePulse > 0.3 ? "#ffffff" : C[0];
    ctx.fillRect(Math.round(cx + c * R * 0.4), Math.round(cy + s * R * 0.4), 1, 1);
  }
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
// The same four with fine pixels (the alpha_ sprites in data/sprites-fine.js): the body is a sprite, and only what
// changes in the fight (cores, sacs, stars) is drawn over it.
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
function matronFine(g, G, x, y) {
  const C = G.col, p = pal(), h = matronHead(g), stun = g.stun > 0, on = Math.floor(time * 14) % 2;
  drawCentered(litSprite("alpha_matron", p, h, g.flash > 0), x, y);
  const F = bodyAt(x, y, h, 3.6);
  if (g.tell) { fineDisc(F.x, F.y, 2.7, on ? "#ffffff" : C[0]); fineDisc(F.x, F.y, 1.7, "#ff3048"); fineDisc(F.x, F.y, 0.7, "#ffffff"); }
  else if (stun) fineDisc(F.x, F.y, 1.5, on ? "#ffffff" : C[1]);
  else if (hivePulse > 0.3) fineDisc(F.x, F.y, 1.5, "#ffffff");
  for (let k = 0; k < g.sacs.length; k++) {          // the egg sacs, swelling before one is thrown, cracked once hit
    const sac = g.sacs[k]; if (sac.hp <= 0) continue;
    const P = matronSacPos(g, G, k), px = P.x - g.x + x, py = P.y - g.y + y;
    if (sac.flash > 0) { fineDisc(px, py, G.sacR + 0.5, "#ffffff"); continue; }
    const swell = g.tell && on;
    drawCentered(sprite(sac.hp < G.sacHp ? "alpha_sacHurt" : swell ? "alpha_sacBig" : "alpha_sac", p, false, true), px, py);
  }
  if (stun) fineStars(x, y, G);
}
function beetleFine(g, G, x, y) {
  const on = Math.floor(time * 14) % 2, locked = beetleSpent(g), hit = g.flash > 0;
  drawCentered(litSprite("alpha_beetle", pal(), g.a, hit), x, y);
  if (g.st === "daze") fineStars(x, y, G);
  if (hit) return;
  if (locked && on) for (const v of [-1.3, 0, 1.3]) { const V = bodyAt(x, y, g.a, -6.6, v); fineDisc(V.x, V.y, 1.5, "#ffffff"); }   // the vent, open to you
  const E = bodyAt(x, y, g.a, 3.7);
  if (g.tell || g.st === "charge") coreFlare(E, 1.4, on ? "#ffffff" : "#ff3048"); else if (hivePulse > 0.3) fineDisc(E.x, E.y, 1, "#ffffff");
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
