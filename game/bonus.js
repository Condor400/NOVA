"use strict";
/* NOVA: bonus waves
   After every boss of sectors 16 to 30 but the last comes a BONUS WAVE: a wave without a number, a star or a boss. It
   holds a derelict freighter to break open or a convoy to bring across, in turn, and one LEGENDARY drop (AREAS.bonus and
   AREAS.legendary in data/config/areas.js). The derelict and the convoy themselves are in game/events.js. */

let bonus = null;            // the bonus wave being flown: { kind, B: its row in AREAS.bonus.types, save: the run as it was before it }
let bonusAt = 0;             // the boss wave whose bonus wave is already over

function bonusReset() { bonus = null; bonusAt = 0; }
// is a bonus wave next? A boss past the expedition is down, it wasn't the last one, and its bonus wave hasn't been flown
const bonusDue = () => clearing && !bonus && !depot && !paths && isDeep(wave) && isBossWave(wave) && !isRunEnd(wave) && bonusAt !== wave;
const bonusKind = () => (missionAt(wave) || {}).bonusWave || AREAS.bonus.order[Math.max(0, Math.floor((wave - EXPED.sectors) / BOSS.every) - 1) % AREAS.bonus.order.length];
// a boss's sector, but not the bonus wave after it (which keeps the boss's wave number)
const bossSector = () => isBossWave(wave) && !bonus;

// up into it: the boss's sector slides out, the bonus wave slides in
function startBonus(kind) {
  const B = AREAS.bonus.types[kind], E = AREAS.enterPx;
  endEvent(); sweepLoot(true);
  let save = null;
  try { save = JSON.parse(JSON.stringify(MENU.save())); } catch (e) {}
  const old = { rocks, stars, pal: pal() }, sx = ship.x, sy = ship.y, ex = clamp(sx, E, FW - E), ey = PH - E;
  bonus = { kind, B, save };
  setArea(B.area, []); sector = { ...sector, rocks: B.rocks, raiders: B.raiders };
  clearing = false; waveLost = false;
  rocks = []; shots = []; eshots = []; raiders = []; comets = []; flitters = []; particles = []; popups = []; blastRings = [];
  boss = null; bossT = 0; flitQ = 0; cometDue = false; cometLeft = 0; formWave = false; stackT = 0;
  ship.x = ex; ship.y = ey;                          // so the new field keeps clear of where the ship arrives
  makeStars();
  for (let i = rockTarget(); i > 0; i--) edgeRock(0, false, true);
  raidersLeft = waveRaiders(wave); enemyTimer = RAID.firstDelayMax; rockTimer = MET.refill;
  if (shipShieldReady()) { guardUp = true; guardSrc = "ship"; }
  fillOrbiters();
  enc = makeEncounter(AREAS.heat.find(h => h.event === kind));
  ship.x = sx; ship.y = sy; ship.vx = ship.vy = 0; ship.a = 0; ship.thrust = 1;
  slide = { t: 0, dx: 0, dy: -1, old, sx, sy, ex, ey };
  bannerTimer = 0; bannerText2 = "";
  statPower("bonus wave " + kind); shipSfx("boost");
}
function bonusBanner() { bannerText = "BONUS WAVE"; bannerText2 = bonus.B.name; bannerTimer = 2.2; }
// the convoy is through or lost, the derelict is empty or gone: no more aliens come, only the ones already here are left to beat
const convoyOver = () => !enc || ["gone", "lost", "safe"].includes(enc.st);
const derelictOver = () => !enc || enc.done || enc.opened >= enc.crates.length;
function updateBonus() {
  if (bonus.kind === "convoy" ? convoyOver() : derelictOver()) raidersLeft = Math.min(raidersLeft, raiders.length);
}
// may the wave end? (no aliens left is checked in game/main.js) A derelict: every container is open, or it is gone
const bonusHolds = () => !!bonus && bonus.kind === "derelict" && (flitters.length > 0 || !derelictOver());
function endBonus() { bonusAt = wave; raidersLeft = 0; bannerText2 = ""; }
