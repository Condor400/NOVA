"use strict";
/* =====================================================================
   NOVA ENGINE — INPUT (iPad touch only)
   ---------------------------------------------------------------------
   The controller itself (stick, FIRE, ability buttons) is shared/touch.js.
   This file connects it to NOVA and handles every other tap:
     - the speaker (top right) and pause (top left) corners of the HUD
     - title, shop, Hangar and card buttons on the 240 x 256 base screen
     - a double tap on the field: warp right there
     - game over: a tap anywhere plays again
   ===================================================================== */
function togglePause() {
  if (state === "title" || state === "gameover") return;
  paused = !paused;
  touchReset();
}
const ready = () => state === "title" || (state === "gameover" && goTimer <= 0);

// the touch controller's setup (see shared/touch.js); ability button 1 is the
// equipped ability, button 2 is warp to the safest spot nearby
function novaTouchInit() {
  touchInit({
    id: GAME_ID,
    fireLabel: "FIRE",
    buttons: 2,
    ability: i => slotInfo(i),
    use: i => useSlot(i),
    active: () => (state === "play" || state === "dying") && !paused && !prChoice,
    colors: () => { const p = pal(); return { a: p.hud, c: p.plHi }; },
    stick: { dead: STICK_DEAD, thrust: STICK_THRUST, full: STICK_FULL, max: STICK_MAX, scale: SENS },
    throttle: () => ship && ship.alive ? ship.thrust : 0,
  });
}

// taps that are not on the controller (it stops its own touches before they get here)
window.addEventListener("pointerdown", e => {
  if (window.arcadeMenuOpen) return;
  const lp = screenToGame(cvs, e.clientX, e.clientY);
  if (lp.y >= -12 && lp.y < 18) {                              // HUD corners
    if (lp.x > FW - 26) { toggleMute(); return; }
    if (lp.x < 26 && (state === "play" || state === "dying")) { togglePause(); return; }
  }
  if (paused) { paused = false; return; }
  const bq = { x: lp.x - OX, y: lp.y - OY };                   // on the 240 x 256 base screen
  if (state === "title" && prIn(bq, NOVA_T_LAUNCH)) { startGame(); return; }
  if (state === "title" && hangarTap(bq)) return;
  if (prTap(bq, ready())) return;
  if (state === "gameover" && ready()) { startGame(); return; }  // the title only starts from LAUNCH MISSION
  if (state === "play" && !prChoice && lp.y >= TOP + 10) {     // double tap the field: warp right there
    const now = performance.now() / 1000, at = { x: lp.x, y: lp.y - TOP };
    if (fieldTap && now - fieldTap.t < DOUBLE_TAP_SECS && Math.hypot(at.x - fieldTap.x, at.y - fieldTap.y) < DOUBLE_TAP_PX) { warpRequest = at; fieldTap = null; }
    else fieldTap = { t: now, x: at.x, y: at.y };
  }
}, { passive: false });

// no scrolling, zooming or long-press menus
document.addEventListener("touchmove", e => e.preventDefault(), { passive: false });
document.addEventListener("gesturestart", e => e.preventDefault());
document.addEventListener("contextmenu", e => e.preventDefault());
document.addEventListener("visibilitychange", () => {
  if (document.hidden && (state === "play" || state === "dying")) paused = true;
});
