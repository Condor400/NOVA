"use strict";
/* =====================================================================
   NOVA ENGINE — INPUT (iPad touch only)
   ---------------------------------------------------------------------
   The controller itself (stick, FIRE, ability buttons) is shared/touch.js.
   This file connects it to NOVA and handles every other tap:
     - the speaker (top right) and pause (top left) corners of the HUD
     - title, shop, Hangar, card, pause and game-over buttons on the
       240 x 256 screen (drawn US times bigger, see engine/screen.js)
   Only buttons act: a tap anywhere else does nothing.
   ===================================================================== */
const ready = () => state === "title" || (state === "gameover" && goTimer <= 0);

// the touch controller's setup (see shared/touch.js); its buttons are the
// run's ability and the ship's wingman
function novaTouchInit() {
  touchInit({
    id: GAME_ID,
    // controls and gauges size (1 = normal): smaller on small screens (CFG.smallScreen)
    size: () => { const m = CFG.smallScreen; return m && Math.min(window.innerWidth, window.innerHeight) <= m.shortMax ? (m.padScale || 1) : 1; },
    buttons: 3,                                    // the ability, the wingman (ALLY_SLOT), the big ability from a depot (HEAVY_SLOT: only there while you carry one)
    far: [0, 2],                                      // the ability's few uses are precious: keep them away from FIRE
    ability: i => slotInfo(i),
    use: i => useSlot(i),
    flick: { get dist() { return CFG.controls.flick.dist; }, get secs() { return CFG.controls.flick.secs; }, use: sigAsk },   // launches a signature bolt
    active: () => (state === "play" || state === "dying") && !paused && !prChoice && !depotOpen && !(testFly && testFly.over),
    colors: () => { const p = pal(); return { a: p.hud, c: p.plHi }; },
    stick: { dead: STICK_DEAD, thrust: STICK_THRUST, full: STICK_FULL, max: STICK_MAX, scale: SENS },
    throttle: () => ship && ship.alive ? ship.thrust : 0,
    fuel: () => {
      if(!ship?.alive)return null;
      const frac=fuelFrac(), energy=PHYS.on&&PHYS.energy?.on, blocked=energy&&weaponEnergyEnabled()&&(ship.weaponBlocked||0)>0;
      const flow=ship.energyFlow||0;
      const status=ship.dry?"LIM":blocked?"WPN":(ship.energyRecover||0)>1?"REC":flow>.02?"CHG":flow<-.02?"USE":frac>=.999?"FUL":"IDLE";
      return {frac,low:frac<CFG.fuel.low,dry:!!ship.dry,save:ship.draft>0?CFG.wingmanRules.draft.col:"",
        energy,blocked,status:energy?status:"",floor:weaponEnergyEnabled()?PHYS.energy.weapons.reserveFloor:0};
    },
    speed: () => ({ frac: clamp(shipSpeed() / S().topSpeed, 0, 1), marks: CFG.speedBonus.map(b => b[0]), mul: speedMul(), hot: speedMul() >= 2, px: shipSpeed() }),
  });
}

// taps that are not on the controller (it stops its own touches before they get here)
window.addEventListener("pointerdown", e => {
  if (window.arcadeMenuOpen) return;
  const lp = screenToGame(cvs, e.clientX, e.clientY, FINE);
  if (onCorner(lp.x, lp.y, true)) { toggleMute(); return; }   // speaker, top right
  if (prepOpen) { prepTap(toBox(lp.x, lp.y)); return; }       // the LAUNCH BAY (game/prep.js)
  if (yardOpen && !paused) { yardTap(lp); return; }           // the Shipyard uses the whole field (game/shipyard.js)
  const bq = toBox(lp.x, lp.y);                                // on the 240 x 256 screen
  if (paused) { if (!mnu.open && prIn(bq, GAME_RESUME)) { paused = false; touchReset(); } return; }
  if (testFly && testFly.over) { testFlightTap(bq); return; }
  if (depotOpen) { depotTap(bq); return; }                   // the Supply Depot's trade screen
  if (state === "title" && !hangarOpen && !pilotOpen && prIn(bq, NOVA_T_LAUNCH)) { openPrep(); return; }
  if (state === "title" && pilotTap(bq)) return;
  if (state === "title" && hangarTap(bq)) return;
  if (prTap(bq, ready())) return;
  if (state === "gameover" && ready()) {
    if (prIn(bq, GO_AGAIN)) openPrep();
    else if (prIn(bq, GO_TITLE)) { menuReturnToTitle(); beep(660); }
  }
}, { passive: false });

// no scrolling, zooming or long-press menus
document.addEventListener("touchmove", e => { if (!(e.target && e.target.closest && e.target.closest(".nova-io"))) e.preventDefault(); }, { passive: false });
document.addEventListener("gesturestart", e => e.preventDefault());
document.addEventListener("contextmenu", e => e.preventDefault());
document.addEventListener("visibilitychange", () => {
  if (document.hidden && (state === "play" || state === "dying")) { paused = true; menuWriteSave(); }
});
window.addEventListener("pagehide", () => { if (state === "play" || state === "dying") menuWriteSave(); });
