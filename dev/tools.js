"use strict";
/* NOVA dev: tools
   Cheats, spawning, wave control and on-screen overlays for testing.
   The developer menu (dev/menu.js) calls these. It works by wrapping a few
   of the game's functions (update, draw, hurt, hitBoss), so the game files
   themselves carry no dev code. Loaded by NOVA-dev.js, or by NOVA.html (SETTINGS). */

// ----- settings, kept on this device (localStorage "nova.dev") -----
// game speed always starts at 1X
const DEV = { god: false, inf: false, oneHit: false, hit: false, ranges: 0, info: false, toasts: true, speed: 1, wave: 5 };
try { Object.assign(DEV, JSON.parse(localStorage.getItem("nova.dev") || "{}"), { speed: 1 }); } catch (e) {}
if (typeof DEV.physics === "boolean") CFG.physics.on = DEV.physics;   // b57: the VIEW tab's SHIP PHYSICS switch
function devSave() {
  devToastOn = DEV.toasts;
  if (!DEV.toasts) devToastHide();
  try { localStorage.setItem("nova.dev", JSON.stringify(DEV)); } catch (e) {}
}
const DEV_SPEEDS = [0.25, 0.5, 1, 2, 4];
const devInRun = () => state === "play" || state === "dying";
const devAlive = () => state === "play" && ship && ship.alive;

// ----- hooks into the game -----
const devGameUpdate = update;
update = function (dt) {
  if (DEV.speed >= 1) { for (let i = 0; i < DEV.speed; i++) devGameUpdate(dt); }   // faster: whole steps, so nothing skips through
  else devGameUpdate(dt * DEV.speed);
  if (state !== "play") return;
  if (DEV.god) statFlag("god");                    // the run history marks runs played with cheats on
  if (DEV.inf) statFlag("inf");
  if (DEV.oneHit) statFlag("onehit");
  if (DEV.speed !== 1) statFlag("speed");
  if (upgradeTry) statFlag("upgrades");
  if (fitTry) statFlag("parts");
  if (DEV.inf) {                                   // every ability use back, the wingman ready
    abUses = useCap(); useWait = 0; allyTimer = 0;
  }
  if (DEV.oneHit) {
    for (const e of raiders) if (e.hp > 1) e.hp = 1;
    for (const r of rocks) if (r.iron && r.hp > 1) r.hp = 1;
  }
};
const devGameHurt = hurt;
hurt = function (cause) {
  if (DEV.god) { if (ship) ship.inv = Math.max(ship.inv, 0.2); return; }   // nothing hurts you; what you touch still breaks
  return devGameHurt(cause);
};
const devGameHitBoss = hitBoss;
hitBoss = function (dmg, x, y) {
  return devGameHitBoss(DEV.oneHit && boss ? Math.max(dmg, boss.hp) : dmg, x, y);
};
let devFps = 0, devFrames = 0, devFpsT = performance.now(), devDt = 0, devLastDraw = 0;
const devGameDraw = draw;
draw = function () {
  devGameDraw();
  const now = performance.now();
  devDt = now - devLastDraw; devLastDraw = now;
  devFrames++;
  if (now - devFpsT >= 1000) { devFps = Math.round(devFrames * 1000 / (now - devFpsT)); devFrames = 0; devFpsT = now; }
  if (DEV.hit) devDrawHitboxes();
  if (DEV.ranges) devDrawRanges();
  devDrawInfo();
};

// ----- overlays (drawn on the play field after the game draws) -----
function devRing(x, y, r, col, a0 = 0, a1 = Math.PI * 2) {
  const g = fieldCtx;
  g.strokeStyle = col; g.lineWidth = 1;
  g.beginPath(); g.arc(Math.round(x) + 0.5, Math.round(y) + TOP + 0.5, Math.max(1, r), a0, a1); g.stroke();
}
// distances in field px, the unit of every range in data/config/. DEV.ranges: 1 = rings around the ship, 2 = bolts too
const DEV_RANGES = ["OFF", "SHIP", "SHIP + BOLTS"], DEV_RANGE_RINGS = [50, 100, 200];
// a ring with its size on top; the field wraps, so the part past an edge shows on the other side
function devRangeRing(x, y, r, col, alpha) {
  const g = fieldCtx;
  g.globalAlpha = alpha;
  for (const ox of [-FW, 0, FW]) for (const oy of [-PH, 0, PH]) {
    const cx = x + ox, cy = y + oy;
    if (cx + r < 0 || cx - r > FW || cy + r < 0 || cy - r > PH) continue;
    devRing(cx, cy, r, col);
    drawText(g, String(r), Math.round(cx), Math.round(cy - r) + TOP + 3, col, 1, "center");
  }
}
function devDrawRanges() {
  if (!devInRun()) return;
  const g = fieldCtx;
  g.save(); g.beginPath(); g.rect(0, TOP, FW, PH); g.clip();
  if (ship && ship.alive) for (const r of DEV_RANGE_RINGS) devRangeRing(ship.x, ship.y, r, "#c8f6ff", 0.45);
  if (DEV.ranges > 1) for (const s of shots) {     // signature bolts that home (seekShot in game/combat.js)
    const k = s.c && (s.c.seek || s.w && s.w.seek);
    if (!k || !k.range) continue;
    const wait = k.after && s.l0 && s.l0 - s.life < k.after;   // still flying straight: dim
    devRangeRing(s.x, s.y, k.range, "#ffd23a", wait ? 0.2 : 0.6);
    if (k.near) devRangeRing(s.x, s.y, k.near.range, "#ff8040", wait ? 0.3 : 0.9);
  }
  g.restore();
}
function devDrawHitboxes() {
  for (const r of rocks) devRing(r.x, r.y, ROCK_SIZES[r.size] / 2 - 1, "#ffaa00");
  for (const e of raiders) devRing(e.x, e.escort ? e.y : wrapY(e.y), enemyRadius(e), raiderSafe(e) ? "#ff4040" : "#884040");
  for (const f of flitters) if (!f.dead) devRing(f.x, f.y, 3.5, f.age > FLIT_SAFE ? "#ff40ff" : "#804080");
  for (const c of comets) if (c.warn <= 0) devRing(c.x, c.y, 4, "#40c0ff");
  for (const s of eshots) devRing(s.x, s.y, 1.5, "#ff4040");
  for (const g of gems) devRing(g.x, g.y, 4, "#40ff80");
  if (boss) { const D = bossDef(); fieldCtx.strokeStyle = "#ff4040"; fieldCtx.strokeRect(Math.round(boss.x - D.w / 2) + 0.5, Math.round(boss.y - D.h / 2) + TOP + 0.5, D.w, D.h); }
  for (const g of alphaList()) devAlphaHitbox(g);
  if (ship && ship.alive) devRing(ship.x, ship.y, shipR(), ship.inv > 0 ? "#888888" : "#ffffff");
  orbiters.forEach((o, i) => { try { const p = orbPos(i); devRing(p.x, p.y, 2, "#40c0ff"); } catch (e) {} });
}
// a mini boss or big elite: red where your shots hurt it, yellow where they hurt double, dim where they pass through or
// glance off; purple: what rams your ship
function devAlphaHitbox(g) {
  const G = g.D, R = alphaShotR(G), red = "#ff4040", dim = "#884040", dbl = "#ffff40";
  if (!alphaSolid(g)) devRing(g.x, g.y, R, dim);
  else if (g.kind === "beetle") {
    const v = Math.PI - G.ventArc;
    devRing(g.x, g.y, R, g.st === "charge" ? dim : red, g.a - G.shellArc, g.a + G.shellArc);
    devRing(g.x, g.y, R, red, g.a + G.shellArc, g.a + v); devRing(g.x, g.y, R, red, g.a - v, g.a - G.shellArc);
    devRing(g.x, g.y, R, dbl, g.a + v, g.a + Math.PI + G.ventArc);
  } else if (g.kind === "matron") {
    devRing(g.x, g.y, R, red);
    for (const e of g.eggs) devRing(e.x, e.y, G.eggR, red);
    g.sacs.forEach((c, k) => { if (c.hp > 0) { const P = matronSacPos(g, G, k); devRing(P.x, P.y, G.sacR + 1 + (G.sacPad || 0), red); } });
  } else devRing(g.x, g.y, R, red);
  if (g.kind === "gyre" && g.in || g.kind === "matron" && g.st !== "reel" && g.stun <= 0 || g.kind === "beetle" && !beetleSpent(g) || g.kind === "stalker" && g.st === "lunge") devRing(g.x, g.y, G.r, "#c060ff");
}
function devDrawInfo() {
  const g = fieldCtx, on = [];
  if (DEV.god) on.push("GOD");
  if (DEV.inf) on.push("INF");
  if (DEV.oneHit) on.push("1HIT");
  if (DEV.speed !== 1) on.push(DEV.speed + "X");
  const lines = [];
  if (on.length) lines.push("DEV " + on.join(" "));
  if (DEV.info) {
    lines.push("FPS " + devFps + "  " + Math.round(devDt) + "MS  " + FW + "X" + FH + " US" + US);
    lines.push("WAVE " + wave + "  LEFT " + raidersLeft + "  " + state.toUpperCase() + (clearing ? " CLEARING" : ""));
    lines.push("ROCKS " + rocks.length + "  RAIDERS " + raiders.length + "  FLIT " + flitters.length + "  FLOCKS " + flitQ);
    lines.push("SHOTS " + shots.length + "  ESHOTS " + eshots.length + "  " + CURRENCY + " " + gems.length + "  ORB " + orbiters.length);
    lines.push("NEXT RAIDER " + Math.max(0, enemyTimer).toFixed(1) + "  COMET " + (cometDue ? Math.max(0, cometTimer).toFixed(1) : "-") +
      (boss ? "  HARROW " + boss.hp + "/" + boss.max : bossT > 0 ? "  HARROW IN " + bossT.toFixed(1) : ""));
    if (ship) lines.push("SHIP " + Math.round(ship.x) + "," + Math.round(ship.y) + "  SPD " + Math.round(shipSpeed()) + "  INV " + Math.max(0, ship.inv).toFixed(1));
    lines.push("USES " + abUses + "/" + useCap() + "  ALLY " + allyTimer.toFixed(0));
  }
  if (!lines.length) return;
  const x = 2, y0 = HUD_TAP ? HUD_TAP + 20 : TOP + 12;      // clear of the menu button
  g.fillStyle = "rgba(0,0,0,0.6)";
  g.fillRect(x - 1, y0 - 2, Math.max(...lines.map(l => textWidth(l, 1))) + 3, lines.length * 7 + 2);
  lines.forEach((l, i) => drawText(g, l, x, y0 + i * 7, i === 0 && on.length ? "#ff6060" : "#c8f6ff", 1));
}

// ----- actions (the developer menu's buttons) -----
// start a game (from the title or game over) or jump to wave n in this one
function devGoWave(n) {
  n = Math.max(1, n | 0);
  if (!devInRun()) startGame();
  if (state === "dying" || !ship || !ship.alive) { ship = newShip(); state = "play"; }
  raiders = []; eshots = []; flitters = []; comets = []; mines = []; boss = null; bossT = 0;
  clearing = false; cometDue = false; nova = null; seekers = []; lance = null; paths = null; slide = null;
  if (diveMission && (n < diveMission.at || n > diveMission.at + EXPED.dive)) { diveMission = null; blocks = freeBlocks(); if (n === wave) setArea(area.id, areaHeat.map(h => h.id)); }   // jumped out of the mission
  const moved = n !== wave;
  wave = n; lastCometWave = n - 1; waveLost = false; statWave(n);   // run stats move on with a jump forward
  statsDirty(); makeStars();
  if (moved) setRoute(n);                          // a restart keeps the area and event picked in the menu
  spawnWave(false); routeBanner(); fillOrbiters();
  ship.inv = Math.max(ship.inv, INVULN_TIME);
}
// end this wave now (no points for what's removed): the next one starts after the usual pause
function devFinishWave() {
  if (state !== "play") return;
  for (const e of raiders) explode(e.x, e.y, "#ffffff", 8, 30);
  raiders = []; eshots = []; flitters = []; flitQ = 0; boss = null; bossT = 0; raidersLeft = 0;
}
// fly a bonus wave now, the derelict and the convoy in turn; this wave's gate comes after it
let devBonusN = 0;
function devBonus() { if (devAlive()) { clearing = true; startBonus(AREAS.bonus.order[devBonusN++ % AREAS.bonus.order.length]); } }
function devSpawnRaider(kind) {
  if (state !== "play") return;
  const n = raiders.length;
  spawnEnemy(kind);
  raidersLeft += raiders.length - n;               // the wave waits for them
}
function devSpawnBoss(kind) { if (state === "play" && !boss) { bossT = 0; spawnBoss(kind); } }
// b70: an alpha mini boss now (only one flies at a time; the wave waits for it)
function devSpawnAlpha(kind) { if (state === "play" && !alpha && !boss) { alphaT = 0; spawnAlpha(kind); } }
// one elite raider with a random affix (the wave waits for it)
function devSpawnElite() {
  if (state !== "play") return;
  const n = raiders.length;
  spawnEnemy("manta");
  const e = raiders[raiders.length - 1];
  if (e && !e.elite) makeElite(e);
  raidersLeft += raiders.length - n;
}
// stop at a Supply Depot right now (the wave in progress is dropped)
function devDepot() {
  if (state !== "play") return;
  paths = null; slide = null; comets = []; flitters = []; eshots = []; shots = [];
  openDepotSector(); depot.cool = 0.6;
}
function devSpawnComet() { if (state === "play") launchComet(); }
function devSpawnFlock() { if (state === "play") spawnFlock(); }
function devSpawnRock(size, iron) { if (devInRun()) edgeRock(size, !!iron); }
function devSpawnGem() {
  if (!devAlive()) return;
  const a = Math.random() * Math.PI * 2;
  gems.push({ x: wrapX(ship.x + Math.cos(a) * 30), y: wrapY(ship.y + Math.sin(a) * 30), vx: 0, vy: 0, life: gemLife(), src: "dev" });
}
function devClearRocks() { if (devInRun()) { for (const r of rocks) explode(r.x, r.y, "#888888", 4, 20); rocks = []; } }
function devClearRaiders() {
  if (!devInRun()) return;
  for (const e of raiders) explode(e.x, e.y, "#ffffff", 8, 30);
  raidersLeft = Math.max(0, raidersLeft - raiders.filter(e => !e.escort).length);
  raiders = []; eshots = []; flitters = [];
}
function devAddLife() { if (devInRun()) lives = Math.min(lives + 1, MAX_LIVES); }
function devLoseShip() { if (devAlive()) { ship.inv = 0; killShip("dev"); } }
function devFillAbilities() { if (devInRun()) { abUses = useCap(); useWait = 0; allyTimer = 0; } }
function devFillOrbiters() { if (devAlive()) { orbiters = []; fillOrbiters(); } }
function devAddScore(n) { if (devInRun()) addScore(n); }
// fly another ship in this run (its boons, weapon and orbiters)
function devNextShip() {
  if (!devInRun()) return;
  const i = SHIPS.findIndex(h => h.id === hullNow().id);
  prRun.s2 = SHIPS[(i + 1) % SHIPS.length].id;
  statsDirty(); orbiters = []; fillOrbiters();
}

// the ship you fly gains a mastery level (pilot record, game/pilot.js)
function devMasteryUp() {
  const id = hullNow().id, lv = masteryLv(id);
  if (lv >= masteryMax()) return;
  pilot.mast[id] = MAST.need[lv]; statsDirty(); pilotSave();
}
