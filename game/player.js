"use strict";
/* NOVA: player
   Game state and the player's ship. */

// ---------- game state ----------
let state = "title", paused = false, time = 0;
let score = 0, lives = START_LIVES, wave = 1, nextLife = EXTRA_LIFE_EVERY;
let scores = loadScores(), hi = scores[0] || 0, isBest = false;
let ship = null, rocks = [], shots = [], eshots = [], raiders = [], mines = [], comets = [], boss = null, gems = [];
let particles = [], popups = [];
let fireTimer = 0, enemyTimer = 0, bossT = 0, cometTimer = 0, guardUp = false, guardSrc = "ship";   // guardSrc: where the shield came from (ship/plate/orbiter/arc/speed), for run stats
let raidersLeft = 0, rockTimer = 0;
let clearing = false, clearTimer = 0, bannerText = "", bannerText2 = "", bannerTimer = 0;
let dieTimer = 0, goTimer = 0, respawnWait = 0;
let beatTimer = 0, beatFlip = false, thrustSnd = 0;
let warpRequest = false;                       // the WARP ability (its config entry) was used: jump at the next update
let stars = [];
// abilities, clean-wave streak, orbiters and Flitters
let cleanRun = 0, waveLost = false, lastUsed = false;
let lastLightTimer = 0;
let abUses = CFG.loadout.freeUses, useWait = 0, abCores = 0;   // abCores: ability cores toward the next use; uses of the run's ability left, s until the next one can fire (game/abilities.js)
let nova = null, novaId = 0, seekers = [];
let lance = null;
let orbiters = [], flitters = [], flitQ = 0, flitTimer = 0;
let breakTimes = [];

const pal = () => areaPal();                   // the sector's area picks the colors (game/paths.js)
// derived values (the stats themselves come from S(), see "SHIP STATS")
const fireGap = () => S().fireGap;
const shotMax = () => S().shots;
const useCap = () => S().useMax;               // the most ability uses held at once
const weaponPower = () => S().abilityPower;
const gemPoints = () => S().gemPoints;
const gemLife = () => S().gemLife;
const shipR = () => S().hitRadius;
const shipSpeed = () => ship && ship.alive ? Math.hypot(ship.vx, ship.vy) : 0;
// speed bonus: [fraction of top speed, points multiplier] (CFG.speedBonus)
const speedMul = () => { const v = shipSpeed() / S().topSpeed, b = CFG.speedBonus.find(([min]) => v >= min); return b ? b[1] : 1; };
const gunWeapon = () => shipGun(hullNow());
const canAct = () => state === "play" && ship && ship.alive && ship.warping <= 0 && !paused && !clearing && !prChoice && !paths && !slide;

function makeStars() {
  stars = [];
  for (const L of CFG.graphics.stars) for (let i = 0, n = Math.round(L.n * FW * PH / 240 / 248); i < n; i++)
    stars.push({ x: Math.random() * FW, y: Math.random() * PH, tw: Math.random() * 6, b: Math.random() < L.white, L });
}

// ---------- ship ----------
// does the ship's own shield start up here? (every wave and every respawn)
const shipShieldReady = () => S().shield > 0;
// where a new ship launches: the middle of the field, below the pulsar when that sits there, or high up over the black hole.
// id: the event to launch beside (the running one)
function launchSpot(id = evt && evt.id) {
  if (id && cornerOf(id)) {                          // the star is in a corner: mid-field, or the spot farthest from a pulsar's beams
    const c = [[0.5, 0.55], [0.35, 0.7], [0.65, 0.7], [0.5, 0.82]].map(([fx, fy]) => ({ x: FW * fx, y: PH * fy }));
    if (!evt || evt.id !== id || !evt.stage.beams || evt.ph === "off") return c[0];
    const off = p => Math.abs(evt.T.nearest(evt, p.x, p.y).d);
    return c.reduce((p, q) => off(q) > off(p) ? q : p);
  }
  if (id === "blackhole") return { x: FW / 2, y: PH * AREAS.events.blackhole.launch };
  if (id === "pulsar" && evt && evt.id === id && evt.at != null) {     // beside a drifting neutron star: the spot farthest from it, or from its wall of beams
    let best = null, bd = -1;
    for (const [fx, fy] of [[0.25, 0.5], [0.75, 0.5], [0.5, 0.2], [0.5, 0.8]]) { const x = FW * fx, y = PH * fy, d = evt.stage.beams ? Math.abs(evt.T.nearest(evt, x, y).d) : Math.hypot(x - evt.x, y - evt.y); if (d > bd) { bd = d; best = { x, y }; } }
    return best;
  }
  if (id === "kilonova") {                          // inside the two stars' orbit; out by the edge once they fall together; mid-field under the star they became
    const E = AREAS.events.kilonova, on = evt && evt.id === id;
    return { x: FW / 2, y: PH * (on && evt.stage.remnant ? 0.5 : E.launch[on && (evt.merged || evt.T.late(evt, E)) ? 1 : 0]) };
  }
  const p = id === "pulsar" && wdist(FW * PULSAR.spot[0], PH * PULSAR.spot[1], FW / 2, PH / 2) < 60;
  return { x: FW / 2, y: PH * (p ? 0.78 : 0.5) };
}
function newShip() {
  return { ...launchSpot(), vx: 0, vy: 0, a: 0, thrust: 0, inv: INVULN_TIME, warping: 0, alive: true,
    fuel: S().fuel, fuelWait: 0, dry: false, draft: 0 };                // every new ship starts with a full tank
}
// ---------- fuel (CFG.fuel) ----------
// Throttle above cruise burns the tank; at or below cruise it refills (fastest when
// coasting). Run it dry and the throttle is held at cruise until the tank is back to
// `restart` full, so you can always steer and limp along, just not at full burn.
const FUEL = CFG.fuel;
// close to an ally the engine burns less, and for a moment after (CFG.wingmanRules.draft); s.draft = s of it left
const DRAFT = CFG.wingmanRules.draft;
function updateDraft(s, dt) {
  if (wingmen.some(w => wingDrafts(w) && wdist(w.x, w.y, s.x, s.y) < DRAFT.radius)) s.draft = DRAFT.secs;
  else if (s.draft > 0) s.draft = Math.max(0, s.draft - dt);
}
// Braking is cheap: thrust against your drift burns only (1 - brakeSave) as much,
// scaled by how squarely the nose points against it, so a flip-and-burn stop
// doesn't drain the tank. Once the drift turns around the burn is full price.
function brakeCost(s) {
  const sp = Math.hypot(s.vx, s.vy);
  if (sp < FUEL.brakeMinSpeed) return 1;
  const opp = -(Math.sin(s.a) * s.vx - Math.cos(s.a) * s.vy) / sp;   // 1 = nose straight against the drift
  return opp > 0 ? 1 - FUEL.brakeSave * opp : 1;
}
function fuelThrottle(s, want, dt, st) {
  const cap = st.fuel;
  if (!(s.fuel >= 0)) s.fuel = cap;
  if (s.fuel > cap) s.fuel = cap;                       // the tank shrank (it never does today, but stats can)
  const thr = s.dry ? Math.min(want, FUEL.cruise) : want;
  if (thr > FUEL.cruise) {                              // burning
    const use = Math.min(s.fuel, thr * brakeCost(s) * (s.draft > 0 ? DRAFT.burn : 1) * dt);
    s.fuel -= use; s.fuelWait = FUEL.delay;
    statFuel(use, 0, s.fuel <= 0);
    if (s.fuel <= 0) { s.fuel = 0; s.dry = true; beep(180, 0.09); }
  } else {                                              // cruising or coasting: refill
    if (s.fuelWait > 0) s.fuelWait -= dt;
    else s.fuel = Math.min(cap, s.fuel + st.fuelRegen * (thr > 0 ? FUEL.trickle : 1) * dt);
    if (s.dry) { statFuel(0, dt, false); if (s.fuel >= cap * FUEL.restart) s.dry = false; }
  }
  return thr;
}
const fuelFrac = () => ship && ship.alive ? clamp(ship.fuel / S().fuel, 0, 1) : 1;
// ---------- ship physics (b57, CFG.physics; see the notes there) ----------
const PHYS = CFG.physics;
// the engine power that just holds topSpeed against (thrusting) drag: P = D(top) x top. It always comes from the drag
// stat, never from a ship's glideDrag, so a long glide doesn't cost it any engine.
const shipPower = st => { const k = st.drag / CFG.stats.drag.base, v = st.topSpeed; return (PHYS.dragLin + PHYS.dragQuad * v) * k * v * v; };
// ships[].sail: how much of the thrust stat this push gets, from sail.push (along the drift, or standing still) to
// sail.turn (across or against it: vector thrusting, flip and brake); 1 for ships without a sail
function sailForce(along, sp) {
  const w = hullNow().sail;
  if (!w) return 1;
  const against = sp > 0 ? Math.min(1, 1 - along / sp) * Math.min(1, sp / w.blend) : 0;   // 0 = with the drift, 1 = across or against it
  return w.push + (w.turn - w.push) * against;
}
// a steady pull on the ship this frame (black hole, Maw), in px/s: a sail ship's engine digs in against it (physicsMove)
function tugShip(dvx, dvy) {
  const s = ship;
  s.vx += dvx; s.vy += dvy;
  s.tugX = (s.tugX || 0) + dvx; s.tugY = (s.tugY || 0) + dvy;
}
// One step on relativistic momentum p = γmv: drag along the drift, engine force along the nose
// (at most power / speed while it pushes along the drift), then back to velocity v = p / sqrt(m² + p²/c²),
// which can never reach c. Other code (black hole, wormholes, knockback) still just sets vx/vy.
function physicsMove(s, st, thrust, dt) {
  const c = PHYS.c, m = massOf(hullNow()), vmax = c * 0.995;
  let sp = Math.hypot(s.vx, s.vy);
  if (sp > vmax) { s.vx *= vmax / sp; s.vy *= vmax / sp; sp = vmax; }
  const g = 1 / Math.sqrt(1 - sp * sp / (c * c));
  let px = g * m * s.vx, py = g * m * s.vy;
  const glide = hullNow().glideDrag;                                                      // the drag it glides on up to top speed
  if (sp > 0) {
    const k = (glide != null && sp <= st.topSpeed ? glide : st.drag) / CFG.stats.drag.base * (thrust > 0 ? 1 : 1 + st.coastBrake)     // coastBrake: coast to a stop sooner
      * (s.over > 0 && sp > st.topSpeed ? s.overDrag : 1);                              // b55: a slingshot's boost carries
    const dp = Math.min(g * m * sp, (PHYS.dragLin + PHYS.dragQuad * sp) * k * sp * dt);   // a force, same on any mass; never drags you backwards
    px -= s.vx / sp * dp; py -= s.vy / sp * dp;
  }
  if (thrust > 0) {
    const hx = Math.sin(s.a), hy = -Math.cos(s.a), along = s.vx * hx + s.vy * hy;
    let F = st.thrust * thrust * sailForce(along, sp);
    const sail = hullNow().sail, tug = -((s.tugX || 0) * hx + (s.tugY || 0) * hy);          // a pull it is flying against
    if (sail && tug > 0) F = Math.max(F, Math.min(F + tug * m / dt, st.thrust * thrust * sail.turn));
    if (along > 0) F = Math.min(F, shipPower(st) / along);    // P = F·v: only pushing along the drift costs power
    px += hx * F * dt; py += hy * F * dt;
  }
  s.tugX = s.tugY = 0;
  const n = Math.sqrt(m * m + (px * px + py * py) / (c * c));
  s.vx = px / n; s.vy = py / n;
  if (glide != null && thrust > 0) {           // too little drag to hold the engine at top speed: it can turn the drift there, not add to it
    const v = Math.hypot(s.vx, s.vy), top = Math.max(st.topSpeed, sp);
    if (v > top) { s.vx *= top / v; s.vy *= top / v; }
  }
}
function steer(dt) {
  const s = ship;
  let thrust = 0;
  const st = S(), stick = touchStick();       // the thumb stick (shared/touch.js), in logical px
  if (stick) {
    const { dx, dy, len } = stick;
    if (len > STICK_DEAD) {
      // turn toward the drag direction, quickly but not instantly
      const want = Math.atan2(dx, -dy);
      let diff = want - s.a;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const step = st.turnRate * CTL.stickTurnRatio * dt * (drive ? drive.A.turnMul || 1 : 1);   // b29b: Comet Drive turns slower
      s.a += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
      if (len > STICK_THRUST && Math.abs(diff) < CTL.thrustAngle)
        thrust = Math.max(thrust, clamp((len - STICK_THRUST) / (STICK_FULL - STICK_THRUST), CTL.minThrust, 1));
    }
  }
  s.a = Math.atan2(Math.sin(s.a), Math.cos(s.a));
  if (drive) {                                 // COMET DRIVE (b29): nose-first at its own speed, no cap, no drag, no fuel
    const A = drive.A, left = A.secs - drive.t, ease = A.exitSecs > 0 ? clamp(left / A.exitSecs, 0, 1) : 1;
    const v = st.topSpeed + (A.speed - st.topSpeed) * ease;   // b29b: the last exitSecs slow to top speed, no jolt at the end
    s.vx = Math.sin(s.a) * v; s.vy = -Math.cos(s.a) * v; s.thrust = 0;
    s.x = wrapX(s.x + s.vx * dt); s.y = wrapY(s.y + s.vy * dt);
    return;
  }
  // Only a reverse burn can reclaim the excess speed granted by a stellar launch.
  const braking = s.starEnergy > 0 && s.over > 0 && thrust > 0;
  const startSpeed = braking ? Math.hypot(s.vx, s.vy) : 0;
  const against = braking ? -(Math.sin(s.a) * s.vx - Math.cos(s.a) * s.vy) / (startSpeed || 1) : 0;
  thrust = fuelThrottle(s, thrust, dt, st);
  s.thrust = thrust;
  if (thrust > 0) achStat.thrust = 1;
  if (PHYS.on) physicsMove(s, st, thrust, dt);   // b57: mass, engine power and c (CFG.physics)
  if (PHYS.on && s.over > 0) {                 // b63: a slingshot never carries you past top speed + its allowance
    const sp = Math.hypot(s.vx, s.vy), cap = st.topSpeed + s.over;
    if (sp > cap) { s.vx *= cap / sp; s.vy *= cap / sp; }
  }
  if (thrust > 0) {
    if (!PHYS.on) {
      s.vx += Math.sin(s.a) * st.thrust * thrust * dt;
      s.vy -= Math.cos(s.a) * st.thrust * thrust * dt;
    }
    thrustSnd -= dt;
    if (thrustSnd <= 0) { thrustSnd = 0.07; shipSfx("thrust", null, 1, thrust); }
    exhaustEmbers(s, thrust, dt);              // b77: sparks off the engines (game/draw.js)
  }
  if (!PHYS.on) {                              // the old model: hard cap at top speed, flat drag
    const sp = Math.hypot(s.vx, s.vy);
    const top = st.topSpeed + (s.over || 0);    // b55: s.over = speed a black hole's slingshot lets you carry past top speed
    if (sp > top) { s.vx *= top / sp; s.vy *= top / sp; }
    const fast = s.over > 0 && sp > st.topSpeed;
    const k = Math.exp(-st.drag * (thrust > 0 ? 1 : 1 + st.coastBrake) * (fast ? s.overDrag : 1) * dt);   // coastBrake: coast to a stop sooner
    s.vx *= k; s.vy *= k;
  }
  if (s.over > 0) {                            // it shrinks as you slow, and wears off once out of the pull
    if (s.overHold > 0) s.overHold -= dt;
    s.over = Math.max(0, Math.min(s.over, Math.hypot(s.vx, s.vy) - st.topSpeed) - (s.overHold > 0 ? 0 : s.overDecay * dt));
  }
  if (s.starEnergy > 0) {
    if (against > 0 && thrust > 0) {
      const lost = startSpeed - Math.max(st.topSpeed, Math.hypot(s.vx, s.vy));
      const recovered = Math.min(s.starEnergy, Math.max(0, lost), st.thrust * thrust * against * dt);
      s.fuel = Math.min(st.fuel, s.fuel + st.fuel * 0.0025 * recovered);
      s.starEnergy -= recovered;
    }
    s.starEnergy = Math.min(s.starEnergy, s.over || 0);
  }
  if (!(s.over > 0)) s.slung = 0;
  const hyper = hyperRam();
  if (hyper && !s.hyper) { popup(s.x, s.y - 14, "HYPER RAM"); sfx.charged(); }
  s.hyper = hyper;
  s.x = wrapX(s.x + s.vx * dt); s.y = wrapY(s.y + s.vy * dt);
}
// KINETIC PLATING at hyper speed: thrown past PLR.hyperRam x top speed by a black hole (ship.slung, game/events.js)
const hyperRam = () => ship.slung && ship.over > 0 && S().plating > 0 && shipSpeed() > S().topSpeed * PLR.hyperRam;
// ships[].speedShield (the Comet): holding top speed brings a broken shield back; s.rush = seconds of it so far
const speedShieldPart = () => { const R = hullNow().speedShield; return R && ship && !guardUp ? clamp((ship.rush || 0) / R.secs, 0, 1) : 0; };
function updateSpeedShield(s, dt) {
  const R = hullNow().speedShield;
  if (!R) return;
  if (guardUp) { s.rush = 0; return; }
  s.rush = Math.max(0, (s.rush || 0) + (shipSpeed() >= S().topSpeed * R.at ? dt : -R.drain * dt));
  if (s.rush < R.secs) return;
  s.rush = 0; guardUp = true; guardSrc = "speed";
  popup(s.x, s.y - 12, "SHIELD RECHARGED"); sfx.orbiter();
}
function updateShip(dt) {
  const s = ship;
  if (lastLightTimer > 0) lastLightTimer = Math.max(0, lastLightTimer - dt);
  if (useWait > 0) {
    useWait = Math.max(0, useWait - dt);
    if (!useWait && abUses > 0) sfx.charged();
  }
  if (s.inv > 0) s.inv -= dt;
  const rapid = beaconRapid(s.x, s.y);                // inside a RAPID BEACON
  if (abOver && abOver.wait > 0) abOver.wait -= dt * (abOver.A.boltRate || 1) * rapid;   // only Overdrive's free volleys use a timer
  if (s.warping > 0) {
    boltAsk = 0;
    s.warping -= dt;
    const t = s.warpTo;                                // jumping beside an enemy: land where it is now, not where it was
    if (t && (t.o === boss ? boss : t.o.dead !== true && (raiders.includes(t.o) || flitters.includes(t.o)))) { s.x = wrapX(t.o.x + t.dx); s.y = wrapY(t.o.y + t.dy); }
    if (s.warping <= 0) {
      s.inv = Math.max(s.inv, PLR.warpInvulnSecs); explode(s.x, s.y, pal().plHi, 14, 40);
      startMiniNova(s.warpA, s.x, s.y); s.warpA = null; s.warpTo = null;   // lands with a mini nova (b17)
    }
    return;
  }
  updateDraft(s, dt);
  steer(dt);
  updateSpeedShield(s, dt);
  if (warpRequest) doWarp(warpRequest);
  warpRequest = false;
  fireTimer -= dt * rapid;
  if (touchFireHeld() && fireTimer <= 0 && !paths) fire();   // no shooting while the gates are open
  updateBolts(dt);
}
// the main gun: the ship's weapon (CFG.weapons) shaped by its stats
// Where its rounds leave: every "N" pixel of the sprite (data/sprites.js), and the guns of the mounts fitted (gunAt in
// data/config/parts.js), which don't show: two pixels ahead of the wing's front edge. Left to right, cached per sprite.
// Each is {x: across, y: back} from the sprite's center, in sprite pixels. Two or more: the gun fires from them in turn.
const gunMountCache = new WeakMap();
function gunMounts(hull = hullNow(), fit = shipFit(hull)) {
  const rows = fit ? fitArt(fit).plain : shipRows(hull);
  let m = gunMountCache.get(rows);
  if (m) return m;
  const n = rows.length, half = (n - 1) / 2, at = fit && FIT_PART[fit.guns[0]].gunAt;
  m = [];
  for (let c = 0; c < n; c++) for (let y = 0; y < n; y++) if (rows[y][c] === "N") m.push({ x: c - half, y: y - half });
  if (at) for (const q of [].concat(at)) for (const x of [-q, q]) m.push({ x, y: Math.max(0, wingEdge(rows, x) - 2) - half });
  m.sort((a, b) => a.x - b.x);
  gunMountCache.set(rows, m);
  return m;
}
// the first row of a sprite with something in it, x pixels from its middle column
function wingEdge(rows, x) {
  const c = (rows.length - 1) / 2 + Math.round(x), y = rows.findIndex(r => (r[c] || ".") !== ".");
  return y < 0 ? (rows.length - 1) / 2 : y;
}
// The racks under the wings, [{x: across, y: back}] from the sprite's center, one for each signature bolt the ship saves
// up: left and right in turn, the outer pair first. A rack sits where the wing's front edge is, so a missile's nose sticks out.
// ships[].wings sets how far out they are; without it that is CFG.wingBolts.out of the way to the wingtip.
// A ship that saves only one bolt carries it under the frame, out of sight: its two racks are where OVERDRIVE's pair leaves from.
const wingMountCache = new WeakMap();
function wingRacks(hull = hullNow(), fit = shipFit(hull)) {
  const rows = fit ? fitArt(fit).plain : shipRows(hull), n = Math.max(2, boltStack(hull));
  let m = wingMountCache.get(rows);
  if (m && m.length === n) return m;
  const half = (rows.length - 1) / 2, tip = Math.max(...rows.map(r => { const x = r.search(/[^. ]/); return x < 0 ? 0 : half - x; }));
  const mid = Math.max(1, Math.round(tip * CFG.wingBolts.out)), G = n > 2 ? CFG.wingBolts.gap / 2 : 0, out = hull.wings || [mid + G, mid - G];
  m = [];
  for (let k = 0; k < n; k++) {
    const x = out[Math.min(k >> 1, out.length - 1)];
    m.push({ x: x * (k % 2 ? 1 : -1), y: wingEdge(rows, x) - half - 1 });
  }
  wingMountCache.set(rows, m);
  return m;
}
// where rack k of ship s is on the field; -1: under the frame
function rackAt(s, k) {
  const m = wingRacks()[k] || { x: 0, y: 0 }, sin = Math.sin(s.a), cos = Math.cos(s.a);
  return { x: wrapX(s.x + cos * m.x - sin * m.y), y: wrapY(s.y + sin * m.x + cos * m.y) };
}
let gunVolley = 0;                                                    // numbers each trigger pull; its rounds carry it (s.vol)
let gunSide = 1, gunMuzzle = 0, rackNext = 0;                        // rackNext: the rack the next signature bolt leaves
let boltSeen = -1;                                                    // loaded bolts the player has been told about; -1: a run just began, take them as known
let boltAsk = 0, boltWait = 0;                                        // flicks still to launch a bolt for; seconds until the next may leave
// THE SIGNATURE METER (CFG.sigMeter): each of the gun's own rounds that hits an alien or a boss fills it, and a full one
// loads a signature bolt, up to sigStack() of them. They wait under the wings, or the frame, until a flick down on FIRE launches one.
// Nothing else takes them: not misses, not time, not losing a ship.
let sigMeter = 0;                                                     // hits in it; sigNeed() of them load a bolt
let sigPace = 0;                                                      // the stat boltRearm the meter was filled at; 0: a run just began or was resumed, take it as it is
// boltRearm changed (an orbiter lost or back, a legendary): what has loaded stays as full as it was
function sigSync() {
  const k = sigPace ? S().boltRearm / sigPace : 1;
  sigPace = S().boltRearm;
  if (k === 1) return;
  sigMeter *= k;
  if (abOver) abOver.wait *= k;
}
const sigStack = () => boltStack(hullNow());                           // game/parts.js
const sigGun = () => { const C = gunWeapon().charged; return C && !C.only ? C : null; };   // the bolt it loads; none on a gun without one, or one that fires nothing else
// Normal bolts load from hits only. Ship modifiers and mission rules scale the weapon's base hit requirement.
const boltHitsNeeded = (w, st, boltLoad = 1) => Math.max(1, w.charged?.rearmHits ?? 1) * st.boltRearm * boltLoad;
function sigNeed(w = gunWeapon()) {
  return boltHitsNeeded(w, S(), (missionAt(wave) || {}).boltLoad || 1);
}
const sigFull = () => sigMeter >= sigNeed() * sigStack() - 1e-6;       // enough hits for every rack
const sigPaid = () => Math.floor(sigMeter / sigNeed() + 1e-6);         // bolts the hits so far have paid for
// shot s hit an alien or a boss (collide() in game/combat.js). Bolts, allies, orbiters and abilities fill nothing
function sigHit(s) {
  if (!s.g || s.c || !sigGun() || sigFull()) return;
  const n = sigPaid();
  sigMeter = Math.min(sigMeter + 1, sigNeed() * sigStack()); statSig(sigPaid() > n);
}
// How far bolt k (0 = the next to leave) has loaded, from hits alone.
function sigLevel(k) {
  return clamp(sigMeter / sigNeed() - k, 0, 1);
}
// bolts loaded and ready to launch
function sigLoaded() {
  if (!sigGun()) return 0;
  let n = 0;
  while (n < sigStack() && sigLevel(n) >= 1 - 1e-6) n++;
  return n;
}
// Minimum launch spacing applies only to stored bolts, not how they load.
const boltLaunchGap = h => (h && h.boltGap) || CFG.sigMeter.gap;
// a flick down on FIRE (engine/input.js): one bolt, if one is loaded that no earlier flick has claimed. OVERDRIVE sends its own
function sigAsk() {
  if (state === "play" && ship && ship.alive && !paths && !abOver && boltAsk < sigLoaded()) boltAsk++;
}
// says when a bolt has loaded, and launches the bolts asked for, at least the ship's boltGap apart
function updateBolts(dt) {
  const n = sigLoaded();
  if (boltSeen >= 0 && n > boltSeen) shipNote("+" + (n - boltSeen) + " BOLT" + (n - boltSeen > 1 ? "S" : ""), sigGun().burst || "#ffffff");
  boltSeen = Math.max(boltSeen, n);
  if (boltWait > 0) boltWait -= dt;
  if (!boltAsk || boltWait > 0) return;
  if (paths || abOver || !sigLoaded()) { boltAsk = 0; return; }
  boltAsk--; boltWait = boltLaunchGap(hullNow());
  gunVolley++;
  launchBolts(gunWeapon(), [sigStack() > 1 ? rackNext : -1]);
  rackNext = (rackNext + 1) % sigStack(); boltSeen--;
  sigMeter = Math.max(0, Math.min(sigMeter, sigNeed() * sigStack()) - sigNeed());   // part of a hit left over counts for the next one
}
// charged.kinetic (the HOT ROUND): is the ship fast enough now for its bolts to go off in the large explosion?
const kineticReady = C => !!C && !!C.kinetic && shipSpeed() >= C.kinetic.speed;
// bolt C with its kinetic numbers in place of its own
const kineticBolt = C => { const { splash, push, pushReach, fx } = C.kinetic; return { ...C, splash, push, pushReach, fx, kin: 1 }; };
// gun w's signature bolt from each of these racks at once
function launchBolts(w, racks) {
  const s = ship, C = kineticReady(w.charged) ? kineticBolt(w.charged) : w.charged;
  for (const k of racks) {
    const q = rackAt(s, k);
    gunShot(w, C, q.x, q.y, s.a);
    statShot(1, true);
    if (!sigLaunch(shots[shots.length - 1], s)) explode(q.x, q.y, C.burst || "#ffffff", 4, 30);
  }
  playSound(C.sound); flySound(C.flySound);
}
// Overdrive's free volleys retain their own cadence; this never gates normal bolt loading.
const overdriveBoltGap = (C, st) => (C.overdriveGap || 0) * st.boltRearm * st.fireGap / STAT_DEFS.fireGap.base;
// b49 (Connor): seconds until a shot at (x, y) moving (vx, vy) leaves the field (before it wraps)
function edgeSecs(x, y, vx, vy) {
  const tx = vx > 0 ? (FW - x) / vx : vx < 0 ? -x / vx : Infinity, ty = vy > 0 ? (PH - y) / vy : vy < 0 ? -y / vy : Infinity;
  return Math.max(0, Math.min(tx, ty));
}
// a shot's life: a signature bolt with toEdge always reaches the edge, then keeps what life it has left
function shotLifeFor(C, life, x, y, vx, vy) {
  return C && C.toEdge ? Math.max(life, edgeSecs(x, y, vx, vy)) : life;
}
// how much of a star's or black hole's bend a shot takes: 1 = the usual, 0 = it flies straight, 2 = twice as much (gravResist, data/config/weapons.js)
const shotPull = s => 1 - clamp(s.gravResist || 0, -1, 1);
// one shot of gun w from (x, y); C: its signature bolt (w.charged), else a normal round
function gunShot(w, C, x, y, a) {
  const s = ship, st = S(), spd = st.shotSpeed * (w.speedMul || 1) * (C ? C.speedMul || 1 : 1);
  const vx = s.vx + Math.sin(a) * spd, vy = s.vy - Math.cos(a) * spd, nv = C && C.name === "NOVA BOLT";
  const life = shotLifeFor(C, st.shotLife * (w.lifeMul || 1) * (C ? C.lifeMul || 1 : 1), x, y, vx, vy);
  shots.push({ x, y, vx, vy, life, l0: life, look: (C && C.look) || w.look || "bolt",
    dmg: st.damage + (C ? (C.dmg | 0) + st.boltDamage : 0), g: 1,
    pr: (C ? C.pierceHits : w.pierceHits) | 0, pad: C ? C.pad || 0 : 0, gravResist: (C || w).gravResist || 0, burst: (C || w).burst || null, vol: gunVolley,
    nvFx: nv ? 1 : 0, nvPhase: nv ? rnd(0, Math.PI * 2) : 0, nvEmit: 0.025, fx: (C || w).fx || null, c: C, w, plain: !!C && hullNow().boltHeavy === false });   // w: the gun, for its traits in collide() (game/combat.js)
}
// The gun fires its round. In OVERDRIVE signature bolts leave with it at the ability's own cadence; at other times only a
// flick launches one (updateBolts()). Rounds and bolts each have their own room on screen (the SHOTS stat), so a long-lived bolt
// never holds the gun up, and a bolt you launch with a flick needs no room; a pair or fan (count 2+) takes the room of one shot until its last round is gone (b96, Connor); a bolt with no room waits on its rack for the next round.
function fire() {
  const s = ship, st = S(), w = gunWeapon(), room = st.shots + (abOver ? abOver.A.extraShots || 0 : 0) + beaconShots(s.x, s.y);   // b83: OVERDRIVE lets a few more fly
  const C = w.charged, only = !!C && !!C.only;   // only: a gun of nothing but signature bolts (NOVA LAUNCHER)
  const flying = bolts => new Set(shots.filter(x => !x.o && !!x.c === bolts).map(x => x.vol)).size;
  if (flying(only) >= room + (only ? 0 : w.room | 0)) return;
  fireTimer = st.fireGap * (w.gapMul || 1) * (abOver ? abOver.A.gapMul || 1 : 1);
  gunVolley++;
  const bolt = C && (only || abOver && abOver.wait <= 0) && (only || flying(true) < room);
  if (!only) {
    // where a round leaves: the sprite's gun muzzles in turn (b80), else the nose (TWIN LASER: left and right of it in turn)
    const mounts = gunMounts(), mz = mounts.length ? mounts[gunMuzzle++ % mounts.length] : null, n = Math.max(1, w.count || 1);
    const side = mz ? mz.x : w.alternate ? (gunSide = -gunSide) * w.alternate : 0, ahead = mz ? 1 - mz.y : 6;
    for (let i = 0; i < n; i++) {
      const a = s.a + (n > 1 ? (i / (n - 1) - 0.5) * (w.spread || 0) : 0);
      gunShot(w, null, wrapX(s.x + Math.sin(a) * ahead + Math.cos(a) * side), wrapY(s.y - Math.cos(a) * ahead + Math.sin(a) * side), a);
    }
    statShot(n);
    shipSfx("fire", w.sound);
  }
  if (bolt) {
    const both = abOver && abOver.A.bothWings;         // OVERDRIVE: a bolt from each wing at once
    launchBolts(w, both ? [rackNext, rackNext ^ 1] : [rackNext]);
    if (!both) rackNext = (rackNext + 1) % wingRacks().length;
    if (abOver) abOver.wait = overdriveBoltGap(C, st);   // free bolts don't touch the stored hits or boltWait
  }
}
// Warp (the WARP ability, A = its config entry): jump beside an enemy and land with a mini nova.
// Each enemy on screen (raiders and Flitters, else the boss) offers 8 spots A.landGap px off its
// edge; the spot with the most clearance wins, with a bonus for every other enemy the landing
// blast would catch. No enemy: the safest of a dozen random spots (the old warp).
function warpClear(x, y, skip, cap = 40) {            // px of clear space around (x, y), capped
  let d = cap;
  for (const r of rocks) d = Math.min(d, wdist(x, y, r.x, r.y) - ROCK_SIZES[r.size] / 2);
  for (const f of flitters) if (f !== skip && !f.dead) d = Math.min(d, wdist(x, y, f.x, f.y) - 4);
  for (const e of raiders) if (e !== skip) d = Math.min(d, wdist(x, y, e.x, e.y) - 10);
  if (boss && boss !== skip) d = Math.min(d, wdist(x, y, boss.x, boss.y) - bossDef().h - 6);
  for (const m of mines) d = Math.min(d, wdist(x, y, m.x, m.y) - 4);
  for (const e of eshots) if (e.life > 0) d = Math.min(d, wdist(x, y, e.x, e.y) - 6);
  return d;
}
function warpBeside(A) {
  const foes = [];
  for (const e of raiders) if (raiderSafe(e) && e.x >= 0 && e.x <= FW) foes.push({ o: e, r: enemyRadius(e) });
  for (const f of flitters) if (!f.dead && f.age > FLIT_SAFE) foes.push({ o: f, r: 2 });
  const al = alphaAb(); if (al) foes.push({ o: al, r: al.D.r });   // b87: the Gyre
  if (!foes.length && boss && boss.entered && !boss.ghost) foes.push({ o: boss, r: bossDef().h });
  let best = null, bestS = -1e9;
  for (const { o, r } of foes.slice(0, 16)) {
    const gap = r + (A.landGap || 16), a0 = Math.random() * Math.PI * 2;
    for (let k = 0; k < 8; k++) {
      const a = a0 + k * Math.PI / 4, x = wrapX(o.x + Math.cos(a) * gap), y = wrapY(o.y + Math.sin(a) * gap);
      if (y < 12 || y > PH - 12) continue;           // not half off the top or bottom
      let caught = 0;
      for (const f of foes) if (f.o !== o && wdist(x, y, f.o.x, f.o.y) - f.r < (A.radius || 0)) caught++;
      const sc = warpClear(x, y, o) + 8 * Math.min(caught, 4);
      if (sc > bestS) { bestS = sc; best = { x, y, o, dx: x - o.x, dy: y - o.y }; }   // o: keep beside it while the jump lasts
    }
  }
  return best;
}
function doWarp(A) {
  const s = ship, at = A && A.x != null ? A : null, ab = at ? null : A && A.type === "warp" ? A : null;
  let best = at ? { x: wrapX(at.x), y: wrapY(at.y) } : ab ? warpBeside(ab) : null, bestD = best ? 999 : -1;
  for (let i = 0; i < (best ? 0 : 12); i++) {
    const x = rnd(16, FW - 16), y = rnd(16, PH - 16);
    const d = warpClear(x, y, null, 999);
    if (d > bestD) { bestD = d; best = { x, y }; }
  }
  s.warpA = ab;                                       // the mini nova goes off when the jump lands
  s.warpTo = best.o ? best : null;
  explode(s.x, s.y, pal().plHi, 14, 40);
  s.x = best.x; s.y = best.y; s.vx = s.vy = 0;
  s.warping = PLR.warpSecs; medalWarp();
  achCount("warps", CFG.achievementGoals.warps, "warps");
  shipSfx("boost");
}
