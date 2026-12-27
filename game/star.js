"use strict";
/* NOVA: the corner star
   One star follows the run: a dying star in a top corner (its event id is supernova), joined by a second, the two circling the field, then a PULSAR in the middle of the field
   (CFG.pulsar.spot), then a BLACK HOLE low in the middle (AREAS.star.acts in data/areas.js). Each act runs up to a boss. When its last sector is
   cleared no gate opens: the star changes, and the boss comes out of it. The two dying stars
   collide, and the one star they become stays for the boss's fight and flares through it (starInFight). The events themselves are in
   game/events.js; this file decides which one a sector gets and plays the arrival scenes. */

const STAR = AREAS.star;
const ARRIVAL_TEXT = { supernova: "THE STARS COLLIDE", kilonova: "SOMETHING COMES THROUGH", pulsar: "THE PULSAR COLLAPSES", blackhole: "IT HAS YOU" };
let star = { side: "left", carry: null };   // its corner this run; carry: the black hole's size so far { h, dR, ate }
let arrival = null;                         // the scene: { id, t, x, y (the ship), out: the boss's sector has started }

function starReset() { star = { side: Math.random() < 0.5 ? "left" : "right", carry: null }; arrival = null; }
const starSave = () => ({ side: star.side, carry: star.carry });
function starLoad(s) {
  if (!s || typeof s !== "object") return;
  if (s.side === "left" || s.side === "right") star.side = s.side;
  const c = s.carry;
  star.carry = c && [c.h, c.dR, c.ate].every(Number.isFinite) ? { h: c.h, dR: c.dR, ate: c.ate } : null;
}
// a sector's place in the star's cycle, from 1 (the expedition, then every CFG.expedition.sectors sectors again)
const starPos = w => (Math.max(1, w) - 1) % EXPED.sectors + 1;
// the act a sector belongs to: { event, k: its place in the act from 0, last }, or null (a boss's sector)
function starAct(w) {
  const p = starPos(w), a = isBossWave(w) ? null : STAR.acts.find(([lo, hi]) => p >= lo && p <= hi);
  return a ? { event: w > EXPED.sectors && a[3] || a[2], k: p - a[0], last: p === a[1] } : null;
}
// a boss's sector right after the dying stars' act or the kilonova: what is left of the star is still there. Its event's id, or null
const starInFight = w => { const a = isBossWave(w) && w > 1 ? starAct(w - 1) : null; return a && a.last && AREAS.events[a.event].boss ? a.event : null; };
// the stage of event `id` for this sector (its boss stage in a boss's; its hardest one when the dev menu runs it out of turn)
function starStage(id, E) {
  if (E.boss && isBossWave(wave)) return E.boss;
  const a = starAct(wave), k = a && a.event === id ? a.k : E.stages.length - 1;
  const st = E.stages[Math.min(k, E.stages.length - 1)];
  return st.dive && wave > EXPED.sectors ? { ...st, ...st.dive } : st;      // dive: what is different about it on dives
}
// px in from the star's corner -> a spot on the field
const starAt = ([dx, dy]) => ({ x: star.side === "left" ? dx : FW - dx, y: dy });

// the last sector of an act was cleared: points and maybe a ship part
function starActPay() {
  const a = starAct(wave);
  if (!a || !a.last || !ship) return;
  popup(ship.x, ship.y - 20, "STAR SURVIVED +" + addScore(STAR.pay.points, "event"));
  if ((SALVAGE.sources[a.event] || {}).clear) dropCrates(a.event, ship.x, ship.y - 30);
}

// ---------- the arrival scenes ----------
// the scene that starts wave w + 1 by itself, or null: a boss after its star's act, or (leap) an act's opening wave after a boss
function arrivalAfter(w) {
  const a = starAct(w);
  if (a && a.last && isBossWave(w + 1)) return a.event;
  return !depotDue(w) && !routeRow(w + 1).gate ? "leap" : null;
}
const arrivalDue = () => clearing && !depot && !paths && !!arrivalAfter(wave);
// the scene waits while loot is on the field (STAR.loot): { t: s waited, idle: s since the last piece }, or null
let starHold = null;
const starHoldLeft = () => Math.max(0, STAR.loot.maxSecs - starHold.t);
function holdForLoot(dt) {
  const left = lootLeft();
  if (!starHold) { if (!left) return false; starHold = { t: 0, idle: 0 }; }
  starHold.t += dt; starHold.idle = left ? 0 : starHold.idle + dt;
  return left ? starHold.t < STAR.loot.maxSecs : starHold.idle < STAR.loot.settleSecs;
}
function startArrival() {
  starHold = null;
  const id = arrivalAfter(wave);
  // a run resumed after the sector was won has no event running: the scene still needs its star
  if (id !== "leap" && (!evt || evt.id !== id)) { evt = evMake(id, ""); evt.won = true; evt.t = 5; }
  if (id === "supernova") for (const s of evt.T.suns(evt)) {   // no flare or superflare still running
    s.stage = { grow: clamp(evt.T.grown(s), 0, 1), orbit: s.stage.orbit };   // as swollen as it got
    s.fl = null; s.ph = "fuse"; s.left = Infinity; s.locked = [];
  }
  if (id === "supernova") evt.top0 = evt.top;
  arrival = { id, t: 0, x: ship.x, y: ship.y, from: starCentre(), out: false };   // from: where its light spreads out
  shots = []; eshots = []; bannerTimer = 0; ship.thrust = 0; touchReset();
  if (id === "blackhole") sfx.swallow(); else sfx.pulsarWarn();
}
// one frame of it; true once the game may run on (the boss's sector has started and the light is fading)
function updateArrival(dt) {
  const A = arrival, secs = STAR.arrive[A.id];
  A.t += dt;
  if (A.out) { if (A.t >= STAR.fade) arrival = null; return true; }
  updateParticles(dt);
  if (evt) evt.T.update(evt, evt.E, dt, false);
  const c = starCentre(), k = clamp(A.t / secs, 0, 1);
  if (A.id === "blackhole") {                       // your ship spirals into it
    const d0 = Math.hypot(A.x - c.x, A.y - c.y), a = Math.atan2(A.y - c.y, A.x - c.x) + k * k * 2.6, d = d0 * (1 - k * k);
    const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
    ship.a = Math.atan2(x - ship.x, -(y - ship.y)); ship.x = x; ship.y = y;
  } else if (A.id === "supernova") {                // the two stars spiral together, faster and faster, tearing fire off each other
    evt.top = Math.max(evt.top0, Math.min(1, k * 2)); evt.close = Math.pow(k, 3); evt.ang += Math.PI * 2 * (STAR.whirl[0] + (STAR.whirl[1] - STAR.whirl[0]) * k) * dt;
    evt.T.place(evt, evt.E);
    for (const s of evt.T.suns(evt)) {
      if (Math.random() < dt * 80 * k) {
        const dir = Math.sign(c.x - s.x) || 1, R = evt.T.starR(s, evt.E) * 0.9, a = rnd(-0.9, 0.9), v = rnd(60, 160);
        particles.push({ x: s.x + dir * Math.cos(a) * R, y: s.y + Math.sin(a) * R, vx: dir * v, vy: rnd(-25, 25), life: 0.5, color: pickN(s.hue.core), nw: true });
      }
    }
  } else if (A.id === "kilonova" && !evt.merged) evt.T.fall(evt, k);   // cleared before the merger: they fall together now
  else if (Math.random() < dt * 90 * k) {         // light and dust fall back into the star
    const a = rnd(0, Math.PI * 2), r = rnd(40, 150);
    particles.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 2, vy: -Math.sin(a) * r * 2, life: 0.45, color: "#7fe8ff", nw: true });
  }
  if (A.t >= secs) arriveNext();
  return false;
}
// where the next act's star shows, far off: the pulsar where the two stars met, the black hole at the bottom
function nextStarSpot() {
  const nx = STAR.acts.find(([lo]) => lo > starPos(wave));
  return nx && nx[2] === "blackhole" ? { x: FW * AREAS.events.blackhole.spot[0], y: PH - 20 } : { x: crashSpot().x, y: 46 };
}
// where the two dying stars meet
const crashSpot = () => ({ x: FW * STAR.crash[0], y: STAR.crash[1] });
// the star's middle on the field (the dying stars': where they meet)
const starCentre = () => arrival && arrival.id === "leap" ? (evt && evt.id === "supernova" ? crashSpot() : nextStarSpot()) : arrival && arrival.id === "supernova" || evt && evt.id === "supernova" ? crashSpot() : evt && evt.x != null ? { x: evt.x, y: evt.y } : starAt([16, 16]);
// the next sector starts behind the flash
function arriveNext() {
  const A = arrival;
  sweepLoot(true); endEvent(); star.carry = null;
  if (A.id === "blackhole") { ship.x = FW / 2; ship.y = PH * 0.7; ship.a = 0; }
  ship.vx = ship.vy = 0; ship.over = 0;
  setRoute(wave + 1); codexSee("area." + area.id);
  raiders = []; comets = []; flitters = []; particles = []; popups = []; blastRings = [];
  makeStars(); nextSector(true);
  if (isBossWave(wave)) bossT = STAR.bossSecs; else { routeBanner(); bannerTimer += STAR.fade; }
  ship.inv = Math.max(ship.inv, AREAS.safeSecs);
  A.out = true; A.t = 0;
  if (A.id === "supernova" || A.id === "kilonova" || A.id === "leap") sfx.supernova(); else sfx.cometBlast();
}
// where the boss comes from: the Spindle bursts out of the collision and streaks off to one side, the Maw forms by its corner.
// The Harrow keeps its own entrance: you are the one who arrived.
function arrivalBoss(b) {
  if (!arrival) return;
  const left = star.side === "left";
  if (b.kind === "spindle") { b.dir = left ? 1 : -1; b.x = crashSpot().x; }
  else if (b.kind === "maw") {
    const x = FW * (left ? 0.2 : 0.8);
    if (!ship || wdist(x, b.y, ship.x, ship.y) > 80) { b.x = b.tx = x; }
  }
}

// ---------- drawing ----------
// over the field: the scene, then the light or dark clearing from the boss's sector
function drawArrival() {
  const A = arrival;
  if (!A) return;
  const secs = STAR.arrive[A.id], k = clamp(A.t / (A.out ? STAR.fade : secs), 0, 1), far = Math.hypot(FW, PH);
  if (A.id === "blackhole") {
    // its shadow swallows the field, then opens again round your ship
    const c = A.out ? { x: FW / 2, y: PH * 0.7 } : starCentre(), r = A.out ? k * k * far : Math.pow(clamp((k - 0.35) / 0.6, 0, 1), 2) * far;
    ctx.fillStyle = "#000000"; ctx.beginPath();
    if (A.out) ctx.rect(0, TOP, FW, PH);
    ctx.arc(c.x, c.y + TOP, r, 0, Math.PI * 2, A.out); ctx.fill();
    if (r > 1 && r < far) { ctx.globalAlpha = 0.8; ctx.strokeStyle = "#ffcf7a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c.x, c.y + TOP, r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
    return;
  }
  const nova = A.id === "supernova", col = nova ? "#ffd9a0" : A.id === "kilonova" ? "#fff0c0" : "#dffaff";
  if (!A.out) {
    const c = starCentre(), q = clamp((k - 0.6) / 0.4, 0, 1);
    evGlow(c.x, c.y + TOP, 60 + k * far * 0.7, [[0, rgba(nova ? "#ffcf7a" : "#7fe8ff", 0.7)], [1, "rgba(0,0,0,0)"]], k, true);
    if (!nova) for (let i = 0; i < 3; i++) { ctx.globalAlpha = k; pixRing(c.x, c.y, (1 - (k * 3 + i / 3) % 1) * 90, "#7fe8ff", 60, 1, time * 4); }   // rings falling in
    ctx.globalAlpha = q * q; ctx.fillStyle = col; ctx.fillRect(0, TOP, FW, PH); ctx.globalAlpha = 1;
    return;
  }
  ctx.globalAlpha = Math.pow(1 - k, 1.5); ctx.fillStyle = col; ctx.fillRect(0, TOP, FW, PH);
  const c = A.from;   // a harmless ring of light runs out over the new field
  if (nova) {                                       // the collision's shockwave: a deep front of fire
    ctx.globalCompositeOperation = "lighter";
    for (const [d, w, hue, al] of [[70, 60, "#a0206a", 0.3], [38, 40, "#ff4a2a", 0.5], [14, 20, "#ffb347", 0.75], [2, 5, "#ffffff", 1]]) {
      const r = k * (far + 100) - d;
      if (r <= 0) continue;
      ctx.globalAlpha = al * (1 - k * 0.5); ctx.strokeStyle = hue; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(c.x, c.y + TOP, r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    return;
  }
  ctx.globalAlpha = 1 - k; ctx.strokeStyle = "#a58cff"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(c.x, c.y + TOP, k * far, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
}
// the sky of a boss fight and of an act's opening wave: the next act's star, far off. It flickers brighter while the
// gate to it is open. Looks only.
function drawStarBackdrop() {
  if (state === "title" || depot || slide || bonus || starAct(wave)) return;
  const nx = STAR.acts.find(([lo]) => lo > starPos(wave));
  if (!nx) return;
  const a = evt ? 1 - evt.fade : 1;                 // the merged star stays through the fight; its remnant shows as it fades
  if (a <= 0) return;
  const c = nextStarSpot(), x = Math.round(c.x), y = Math.round(c.y) + TOP;
  if (paths && !paths.autoDepot && !(Math.floor(time * 14) % 5)) evGlow(x, y, 40, [[0, "rgba(255,255,255,0.5)"], [0.3, "rgba(150,160,255,0.25)"], [1, "rgba(60,60,255,0)"]], 0.8, true);
  if (nx[2] === "pulsar") {
    evGlow(x, y, 16 + hivePulse * 4, [[0, "rgba(220,250,255,0.6)"], [0.4, "rgba(110,210,255,0.25)"], [1, "rgba(30,90,255,0)"]], 0.8 * a, true);
    if (a < 1) return;
    ctx.fillStyle = "#ffffff"; if (FINE > 1) fineDisc(x, y - TOP, 1.3, "#ffffff"); else ctx.fillRect(x - 1, y - 1, 2, 2);
  } else {
    evGlow(x, y, 18, [[0, "rgba(255,190,110,0.5)"], [0.5, "rgba(140,70,220,0.25)"], [1, "rgba(20,0,40,0)"]], 0.8);
    ctx.fillStyle = "#000000"; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
  }
}
