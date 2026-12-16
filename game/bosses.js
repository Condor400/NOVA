"use strict";
/* NOVA: bosses
   The Maw and the Spindle, who take turns with the Harrow (game/enemies.js)
   every 5th wave. Their numbers are in data/enemies.js (maw, spindle). */

// ---------- the Maw ----------
// Warps in (can't be hit until it has), drifts around the upper half, fires fans of three.
// Every few attacks it inhales: your ship is dragged toward it, then it spits a wider fan.
BOSS_AI.maw = {
  spawn(b) {
    const D = ENEMY_DATA.maw;
    b.x = rnd(FW * 0.25, FW * 0.75); b.y = PH * rnd(D.top + 0.05, 0.35);
    b.warp = D.warpSecs; b.ghost = true; b.inhale = 0; b.tx = b.x; b.ty = b.y; b.atk = 1.4;
  },
  update(b, dt, rage) {
    const D = ENEMY_DATA.maw, live = ship && ship.alive && state === "play";
    if (b.warp > 0) {                                     // warping in: light gathers where it will be
      b.warp -= dt;
      if (Math.random() < dt * 40) { const a = rnd(0, 6.3), r = 30 * (b.warp / D.warpSecs) + 6;
        particles.push({ x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r, vx: -Math.cos(a) * 30, vy: -Math.sin(a) * 30, life: 0.3, color: ENEMY_COL.maw[2], tw: rnd(0, 9) }); }
      if (b.warp <= 0) { b.ghost = false; b.entered = true; explode(b.x, b.y, ENEMY_COL.maw[0], 24, 60); explode(b.x, b.y, "#ffffff", 10, 40); }
      return;
    }
    if (b.inhale <= 0) {                                   // drift toward a spot in the upper half
      const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy), step = D.drift * (rage ? 1.3 : 1) * dt;
      if (d < 3) { b.tx = rnd(30, FW - 30); b.ty = PH * rnd(D.top, D.low); }
      else { b.x += dx / d * step; b.y += dy / d * step; }
    }
    if (!live) return;
    const spd = RAID.shotSpeed * D.shotSpeed * SEC().shotSpeed, aim = bossAim(b, spd, b.inhale > 0 ? 0 : D.lead);
    if (b.inhale > 0) {                                    // inhaling: drag the ship in, then spit
      b.inhale -= dt;
      const dx = wdx(b.x - ship.x), dy = wdy(b.y - ship.y), d = Math.hypot(dx, dy) || 1, f = D.pull[rage ? 1 : 0];
      if (ship.warping <= 0) { ship.vx += dx / d * f * dt; ship.vy += dy / d * f * dt; }
      if (Math.random() < dt * 30) { const a = rnd(0, 6.3), r = rnd(40, 70);
        particles.push({ x: wrapX(b.x + Math.cos(a) * r), y: wrapY(b.y + Math.sin(a) * r), vx: -Math.cos(a) * r * 2, vy: -Math.sin(a) * r * 2, life: 0.45, color: "#ffffff" }); }
      if (b.inhale <= 0) {
        for (let k = 0; k < D.spit; k++) bossShot(b, aim + (k / (D.spit - 1) - 0.5) * 2 * D.spitSpread, spd);
        playSound("bossHit", 0.6); b.atk = D.shotGap[0];
      }
      return;
    }
    b.atk -= dt;
    if (b.atk > 0) return;
    b.atk = D.shotGap[rage ? 1 : 0];
    if (++b.step % D.inhaleEvery === 0) { b.inhale = D.inhaleSecs; sfx.comet(); return; }
    const fan = rage && D.fanRage ? D.fanRage : D.fan;
    for (let k = 0; k < fan; k++) bossShot(b, aim + (k - (fan - 1) / 2) * D.fanSpread, spd);
    sfx.eshot();
  },
  draw(b, p, img) {
    const D = ENEMY_DATA.maw;
    if (b.warp > 0) {
      const f = 1 - b.warp / D.warpSecs;
      pixRing(b.x, b.y, 4 + 26 * (1 - f), ENEMY_COL.maw[2], 40);
      if (Math.floor(time * 20) % 2) return true;
      ctx.globalAlpha = f * 0.8; ctx.drawImage(img, Math.round(b.x - img.width / 2), Math.round(b.y - img.height / 2) + TOP); ctx.globalAlpha = 1;
      return true;
    }
    if (b.inhale > 0) for (let j = 0; j < 2; j++) pixRing(b.x, b.y, 14 + ((1 - ((time * 1.6 + j / 2) % 1)) * 46), j ? ENEMY_COL.maw[0] : "#ffffff", 36);
    return false;
  },
};

// ---------- the Spindle ----------
// Enters with a streak across the whole sky, then hangs near the top and fires aimed pairs.
// Every few attacks it slips off the side, marks a line through your ship and dashes along it.
BOSS_AI.spindle = {
  spawn(b) {
    const D = ENEMY_DATA.spindle, dir = Math.random() < 0.5 ? 1 : -1;
    b.mode = "streak"; b.dir = dir; b.x = dir > 0 ? -30 : FW + 30; b.y = PH * 0.3; b.ghost = true; b.ph = 0; b.atk = 1.6; b.pairT = 0;
    shipSfx("boost");
  },
  update(b, dt, rage) {
    const D = ENEMY_DATA.spindle, live = ship && ship.alive && state === "play", off = x => x < -24 || x > FW + 24;
    b.ghost = b.x < 0 || b.x > FW || b.mode === "streak" || b.mode === "warn";
    if (b.mode === "streak" || b.mode === "dash") {        // flying straight across: afterimage sparks
      const v = b.mode === "streak" ? D.streakSpeed : D.dashSpeed * (rage ? D.dashRage || 1 : 1);
      b.x += b.dir * v * dt;
      if (b.mode === "dash" && live && D.dropPx && b.x > 4 && b.x < FW - 4) {   // the dash sheds shots up and down from its line
        b.drop = (b.drop || 0) + v * dt;
        if (b.drop >= D.dropPx) {
          b.drop -= D.dropPx;
          const ds = RAID.shotSpeed * D.dropSpeed * SEC().shotSpeed;
          bossShot(b, -Math.PI / 2, ds); bossShot(b, Math.PI / 2, ds);
        }
      }
      if (Math.random() < dt * 60) particles.push({ x: b.x - b.dir * 12, y: b.y + rnd(-2, 2), vx: -b.dir * 40, vy: 0, life: 0.25, color: ENEMY_COL.spindle[0] });
      if (off(b.x) && (b.dir > 0 ? b.x > 0 : b.x < FW)) {  // gone off the far side: come back in at the top
        b.mode = "return"; b.dir = -b.dir; b.y = D.home; b.x = b.dir > 0 ? -24 : FW + 24;
        if (b.entered && D.returnSpeed) b.ph = b.dir > 0 ? -Math.PI / 2 : Math.PI / 2;   // back in near the side it re-enters from (a short, slow glide)
      }
      return;
    }
    if (b.mode === "return") {                             // glide back in to its spot near the top
      const tx = FW / 2 + Math.sin(b.ph) * (FW / 2 - 40), dx = tx - b.x;
      b.x += Math.sign(dx) * Math.min(Math.abs(dx), (b.entered && D.returnSpeed ? D.returnSpeed : Math.max(60, Math.abs(dx) * 3)) * dt);
      if (Math.abs(dx) < 2) { if (b.entered) b.atk = Math.max(b.atk, D.recover || 0); b.mode = "hover"; b.entered = true; }   // back from a dash: a breather
      return;
    }
    if (b.mode === "exit") {                               // slipping off the nearest side before a dash
      b.x += b.dir * (D.exitSpeed || D.dashSpeed) * dt;
      if (off(b.x)) { b.mode = "warn"; b.warn = D.warnSecs; b.lineY = clamp(live ? ship.y : PH / 2, 16, PH * D.lowest); b.dir = -b.dir; }
      return;
    }
    if (b.mode === "warn") {                               // the line blinks: get off it
      b.warn -= dt;
      if (b.warn <= 0) { b.mode = "dash"; b.y = b.lineY; b.x = b.dir > 0 ? -24 : FW + 24; b.drop = 0; sfx.dash(); }
      return;
    }
    // hover: drift side to side at the top, fire aimed pairs
    b.ph += dt * (rage ? 0.8 : 0.6);
    b.x = FW / 2 + Math.sin(b.ph) * (FW / 2 - 40); b.y = D.home;
    if (!live) return;
    const spd = RAID.shotSpeed * D.shotSpeed * SEC().shotSpeed, aim = () => bossAim(b, spd, D.lead);
    if (b.pairT > 0) { b.pairT -= dt; if (b.pairT <= 0) { bossShot(b, aim(), spd); sfx.eshot(); } }
    b.atk -= dt;
    if (b.atk > 0) return;
    b.atk = D.shotGap[rage ? 1 : 0];
    if (++b.step % (rage && D.dashEveryRage ? D.dashEveryRage : D.dashEvery) === 0) { b.mode = "exit"; b.dir = b.x < FW / 2 ? -1 : 1; return; }
    bossShot(b, aim(), spd); sfx.eshot(); b.pairT = D.pair;
  },
  draw(b, p, img) {
    const col = ENEMY_COL.spindle[0];
    if (b.mode === "warn") {                               // the dash line, and an arrow where it comes from
      if (Math.floor(time * 10) % 2) return true;
      ctx.fillStyle = col;
      for (let x = 0; x < FW; x += 6) ctx.fillRect(x, Math.round(b.lineY) + TOP, 3, 1);
      const ex = b.dir > 0 ? 2 : FW - 3;
      ctx.fillStyle = "#ffffff";
      for (let k = 0; k < 4; k++) ctx.fillRect(ex + b.dir * k, Math.round(b.lineY) - k + TOP, 1, 2 * k + 1);
      return true;
    }
    if (b.mode === "streak" || b.mode === "dash") {        // afterimages behind it
      for (let k = 3; k >= 1; k--) {
        ctx.globalAlpha = 0.15 * (4 - k);
        ctx.drawImage(img, Math.round(b.x - b.dir * k * 9 - img.width / 2), Math.round(b.y - img.height / 2) + TOP);
      }
      ctx.globalAlpha = 1;
    }
    return false;
  },
};
