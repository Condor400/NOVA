"use strict";
/* NOVA: the TEST FLIGHT
   A short flight (CFG.testFlight) from the Shipyard or the LAUNCH BAY to try a ship before a run. Real flight, guns,
   abilities, aliens and meteors, but nothing counts: while testFly (game/core.js) is set, saveItem() writes nothing,
   XP, medals, challenges and achievements are skipped, nothing drops iridium and a lost ship is replaced for free.
   At the end every save is read again, so whatever changed in memory is gone too. */

const TF_AGAIN = { x: 36, y: 162, w: 80, h: 24 }, TF_BACK = { x: 124, y: 162, w: 80, h: 24 };

// h: the ship; fit: the parts to try ("" or null: what is fitted); ally: { id, bolt } to try, unlocked or not; orbs: the orbiters to try with those parts
function startTestFlight(h, fit, ally, orbs) {
  testFly = { h, fit: fit || null, orbs: orbs || null, ally: ally || null, t: CFG.testFlight.secs, comet: CFG.testFlight.firstComet, over: null,
    back: { prep: prepOpen, hangar: hangarOpen, yard: yardOpen }, save: mnu.save };
  testLaunch();
}
function testLaunch() {
  const T = CFG.testFlight;
  testFly.t = T.secs; testFly.comet = T.firstComet; testFly.over = null;
  prepOpen = hangarOpen = yardOpen = pilotOpen = false;
  prShop.s2 = testFly.h.id;
  prResuming = true;                                 // no warp start
  startGame();
  wave = T.wave; setRoute(wave); statsDirty(); makeStars(); spawnWave(); endEvent();
  nextLife = Infinity; abUses = useCap(); heavy = ABILITIES.filter(A => A.heavy).map(A => A.id); sigMeter = sigNeed() * sigStack();   // every bolt ready at once
  bannerText = "TEST FLIGHT"; bannerText2 = T.secs + " SECONDS. NOTHING HERE COUNTS"; bannerTimer = 2.4;
  touchReset();
}
// each frame of the flight, before anything moves. Returns true once it is over: the field waits behind the results
function updateTestFlight(dt) {
  if (testFly.over) return true;
  const T = CFG.testFlight;
  lives = Math.max(lives, 2); gems = [];
  raidersLeft = Math.max(raidersLeft, T.aliens);     // the wave never ends
  if ((testFly.comet -= dt) <= 0) { testFly.comet = T.cometGap; if (state === "play") launchComet(false); }
  if ((testFly.t -= dt) > 0) return false;
  const r = runSt || { kt: {}, hits: [], sf: 0, sh: 0 };
  let met = 0, ali = 0;
  for (const k in r.kt) if (/ meteor$/.test(k)) met += r.kt[k]; else if (k !== "comet") ali += r.kt[k];
  testFly.over = [["METEORS", met], ["ALIENS", ali], ["FAST METEORS", r.kt.comet || 0], ["SHOTS THAT HIT", r.sf ? Math.round(r.sh / r.sf * 100) + "%" : "0%"], ["SHIPS LOST", r.hits.length]];
  touchReset(); beep(880, 0.12);
  return true;
}
// back to the page it started from, with every save as it was
function endTestFlight() {
  const { back, save } = testFly;
  testFly = null; runSt = null; runSummary = null;
  clearField();
  econRunStart(); profileReload(); mnu.save = save;
  achToasts = []; medalToasts = [];
  hangarOpen = back.hangar; yardOpen = back.yard; prepOpen = back.prep;
  statsDirty(); beep(660);
}
function testFlightTap(q) {
  if (prIn(q, TF_AGAIN)) { beep(1180); testLaunch(); } else if (prIn(q, TF_BACK)) endTestFlight();
}
function drawTestFlight() {
  panel(24, 62, 192, 136);
  text("TEST FLIGHT OVER", W / 2, 74, "#62eaff", 2, "center");
  testFly.over.forEach(([k, v], i) => { text(k, 44, 96 + i * 11, "#8ea9c4"); text(String(v), 196, 96 + i * 11, "#ffffff", 1, "right"); });
  prBox(TF_AGAIN.x, TF_AGAIN.y, TF_AGAIN.w, TF_AGAIN.h, "#0b1422", "#527087"); text("AGAIN", TF_AGAIN.x + 40, TF_AGAIN.y + 10, "#ffffff", 1, "center");
  prBox(TF_BACK.x, TF_BACK.y, TF_BACK.w, TF_BACK.h, "#102a36", "#52e6ff"); text("BACK", TF_BACK.x + 40, TF_BACK.y + 10, "#62eaff", 1, "center");
}
