"use strict";
/* =========================================================
   NOVA — an original drifting-rock space shooter
   Spin your ship, thrust through a wraparound sky and blast
   meteors into smaller and smaller pieces.
   Edit in Textastic, play in Safari or Scriptable.
   Runs offline with local scores, progression, and settings.

   GAME CODE. Tuning and content live in the data/ files loaded
   above (NOVA_CONFIG, PALETTE, SPRITES, SOUNDS, ENEMY_DATA, LEVELS);
   this code only reads them. To add a new kind of
   behavior (a new ability type, enemy ai or projectile style),
   look for the registries marked "REGISTRY" below.
   ========================================================= */

// ---------- main update ----------
function update(dt) {
  time += dt;
  prUpdate(dt);
  if (prChoice) return;                              // boon cards are open: the game waits
  updateParticles(dt);
  if (bannerTimer > 0) bannerTimer -= dt;
  updateRocks(dt);

  if (state === "title" || state === "gameover") {
    if (state === "gameover") goTimer -= dt;
    shots = moveShots(shots, dt); eshots = moveShots(eshots, dt);
    updateEnemy(dt); updateFlitters(dt); updateBoss(dt); updateComets(dt);
    return;
  }
  if (state === "dying") {
    updateEnemy(dt); updateBoss(dt); updateComets(dt);
    updateFlitters(dt);
    subStepShots(dt);
    dieTimer -= dt;
    if (dieTimer <= 0) {
      if (lives <= 1) { lives = 0; gameOver(); return; }
      respawnWait += dt;
      if (centerClear() || respawnWait > 3) {      // wait for a clear spot in the middle
        lives--; ship = newShip(); shots = []; fireTimer = 0.2;
        for (const f of flitters) explode(f.x, f.y, ENEMY_COL.flitter[0], 4, 20);
        flitters = [];                             // the flock scatters while you were gone
        state = "play";
      }
    }
    return;
  }

  // --- play ---
  updateShip(dt);
  if (lance) { lance.t -= dt; if (lance.t <= 0) lance = null; }
  updateNova(dt);
  updateSeekers(dt);
  updateOrbiters(dt);
  updateFlitters(dt);
  updateEnemy(dt);
  updateBoss(dt);
  updateComets(dt);
  updateRockField(dt);
  subStepShots(dt);
  if (state !== "play") return;

  if (raidersLeft <= 0 && !boss && bossT <= 0 && !clearing) {
    clearing = true; clearTimer = 2; sfx.wave(); bannerText2 = ""; curText = "";
    if (!achStat.thrust) { unlock("still"); prFeat(FEAT.still); }
    if (!waveLost) {                                 // a clean wave: weapon rank up, and an orbiter every 2nd one
      prFeat(FEAT.clean);
      cleanRun++;
      if (cleanRun >= 3) unlock("streak3");
      if (cleanRun >= 5) unlock("streak5");
      const notes = [];
      if (rank < RANK_MAX) { rank++; statsDirty(); notes.push("RANK " + rank); setTimeout(sfx.rankUp, 400); }
      if (cleanRun % ORB.earnEveryClean === 0 && addOrbiter()) notes.push("+1 ORBITER");
      bannerText2 = notes.join("  ");
    }
    const got = prBank();
    if (got > 0) curText = "+" + got + " " + PROG.cur;
  }
  if (clearing) {
    clearTimer -= dt;
    if (clearTimer <= 0) {
      if (prCardsBlock()) return;
      clearing = false; wave++; prWaveReached(wave); statWave(wave);
      achStat.thrust = 0; waveLost = false; ironUsed = false;
      if (wave >= 10) unlock("wave10");
      if (wave >= 20) unlock("wave20");
      spriteCache.size > 3000 && spriteCache.clear(); spawnWave(false);
    }
  }

  // two-note pulse that speeds up as the wave's raiders run out
  if (raidersLeft > 0 || boss) {
    beatTimer -= dt;
    if (beatTimer <= 0) {
      const B = MUSIC.beat;
      beatTimer = clamp(B.base + (boss ? B.bossCounts : raidersLeft) * B.perRaider, B.min, B.max);
      beatFlip = !beatFlip;
      tone(B.notes[beatFlip ? 0 : 1], B.dur, B.wave, B.vol);
    }
  }
}

// ---------- screen and controller ----------
// the field was resized (engine/screen.js): move what depends on its size
function onScreenSize() {
  if (PROG.lvAt) { PROG.lvAt.x = FW - 42 - OX; PROG.lvAt.y = TOP + 2 - OY; }   // LV sits on the second row, top right (drawn with the offset)
  makeStars();
}
novaTouchInit();
layoutScreen();

// ---------- boot ----------
makeStars();
spawnWave();          // attract-mode meteors on the title screen
bannerTimer = 0;
let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (!(dt > 0)) dt = 0;
  if (dt > 0.05) dt = 0.05;
  frameNo++;
  if (!paused) { update(dt); statTick(dt); }
  if (!paused) updateAchToasts(dt);
  touchDraw();                                  // the controller follows the stick, FIRE and the ability buttons
  draw();
  drawAchToast();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- start the menu ----------
mnu.save = menuReadSave();
if (mnu.save) menuOpen("resume");
requestAnimationFrame(menuFrameLoop);
