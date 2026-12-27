"use strict";
/* NOVA: wormholes
   How a wormhole's mouth looks, and the one that opens between waves to take you to the next sector (AREAS.mouth in
   data/areas.js; game/paths.js decides where and when). The linked pair inside a wave is EV_TYPES.wormholes in game/events.js.
   The trip is a slide (game/paths.js) with slide.hole set: you spiral in, the far sector opens out of the mouth until it
   fills the field, and you come out of another mouth there. */
const MOUTH = AREAS.mouth;
const HOLE_HUES = { supernova: "gold", kilonova: "blue", pulsar: "blue", blackhole: "violet" };       // the light in it is the light of the star ahead
const holeHue = w => { const a = starAct(w); return STARFX.HUES[a && HOLE_HUES[a.event] || "blue"]; };
// where the mouth opens for a gate side
function mouthAt(side) {
  const y = Math.round(PH * MOUTH.sideY);
  return side === "left" ? { x: MOUTH.inset, y } : side === "right" ? { x: FW - MOUTH.inset, y } : { x: Math.round(FW / 2), y: MOUTH.topY };
}

// ---------- the open mouth ----------
// it draws the ship in; true once the ship is inside
function mouthPull(g, dt) {
  const c = mouthAt(g.side), dx = c.x - ship.x, dy = c.y - ship.y, d = Math.hypot(dx, dy) || 1;
  if (d < MOUTH.r * MOUTH.enter) return true;
  if (d < MOUTH.pullR) { const f = MOUTH.pull * (1 - d / MOUTH.pullR) * dt / d; ship.vx += dx * f; ship.vy += dy * f; }
  return false;
}
// the slide through it. (ex, ey): where the ship ends up, flying (dx, dy)
function holeSlide(g, old, sx, sy, ex, ey, dx, dy) {
  const c = mouthAt(g.side), m = 14;
  return { t: 0, dx, dy, old, sx, sy, ex, ey, hole: { x: c.x, y: c.y, hue: holeHue(wave), out: false, dir: 1, far: Math.hypot(Math.max(c.x, FW - c.x), Math.max(c.y, PH - c.y)) + 12,
    x2: clamp(ex - dx * MOUTH.exitPx, m, FW - m), y2: clamp(ey - dy * MOUTH.exitPx, m, PH - m) } };
}
const holeIn = () => clamp(slide.t / MOUTH.inSecs, 0, 1), holeOut = () => clamp((slide.t - MOUTH.inSecs) / MOUTH.outSecs, 0, 1);
// px the far sector has opened to round the mouth
const holeIris = () => { const k = clamp((holeIn() - 0.35) / 0.65, 0, 1); return k * k * slide.hole.far; };
// one frame of the trip; true when it is over
function updateHole(dt) {
  const s = slide, H = s.hole, k = holeIn();
  updateParticles(dt);
  if (k < 1) {
    const a = Math.atan2(s.sy - H.y, s.sx - H.x) + H.dir * k * k * 5, d = Math.hypot(s.sx - H.x, s.sy - H.y) * (1 - k) * (1 - k);
    const x = H.x + Math.cos(a) * d, y = H.y + Math.sin(a) * d;
    if (Math.hypot(x - ship.x, y - ship.y) > 0.05) ship.a = Math.atan2(x - ship.x, -(y - ship.y));
    ship.x = x; ship.y = y;
    return false;
  }
  const q = holeOut(), e = 1 - (1 - q) * (1 - q);
  ship.x = H.x2 + (s.ex - H.x2) * e; ship.y = H.y2 + (s.ey - H.y2) * e; ship.a = Math.atan2(s.dx, -s.dy);
  if (!H.out) { H.out = true; spark(H.x2, H.y2, H.hue[1], 22, 90, 0.5); spark(H.x2, H.y2, "#ffffff", 10, 60, 0.4); shipSfx("boost"); }
  return q >= 1;
}
// how big the ship looks on its way through
const holeScale = () => !slide || !slide.hole ? 1 : holeIn() < 1 ? Math.max(0.05, 1 - Math.pow(holeIn(), 1.5)) : clamp(0.2 + holeOut() * 2.4, 0, 1);

// ---------- drawing ----------
// a mouth R px across its lip: light and dust spiraling in, a white-hot lip, and a throat you can see down into.
// dir: which way it turns. from: the point it is seen from (the throat leans away from it)
function drawMouth(x, y, R, a, hue, dir = 1, from = null) {
  if (R < 1 || a <= 0) return;
  const F = STARFX, Y = y + TOP, [pale, core, main, deep] = hue, fl = 0.93 + 0.07 * Math.sin(time * 13 + x);
  evGlow(x, Y, R * 3.3, [[0, rgba(core, 0.6)], [0.3, rgba(main, 0.36)], [0.6, rgba(deep, 0.16)], [1, rgba(deep, 0)]], a * fl, true);
  F.add();
  for (let i = 0, n = Math.round(R * 11); i < n; i++) {              // three arms of dust winding in, cool to white-hot
    const k = (F.hash(i) + time * (0.16 + 0.12 * F.hash(i + 700))) % 1, q = Math.pow(1 - k, 1.5), r = R * (1.02 + 1.9 * q);
    const an = i % 3 * 2.094 + (F.hash(i + 300) - 0.5) * (0.5 + 1.1 * q) + dir * (time * 0.8 - 2.7 * Math.log(r / R));
    ctx.globalAlpha = a * Math.min(1, k * 4) * (0.35 + 0.65 * k); ctx.fillStyle = i % 9 ? F.ramp(hue, q * 1.25) : "#ffffff";
    pip(x + Math.cos(an) * r, Y + Math.sin(an) * r, k > 0.75 ? 1.33 : k > 0.4 ? 1 : 0.67);
  }
  F.done();
  // the throat: rings of light rushing up out of the dark, round the glow of the far side
  let lx = 0, ly = 0;
  if (from) { const dx = x - from.x, dy = y - from.y, d = Math.hypot(dx, dy) || 1, l = R * 0.32 * Math.min(1, d / 120); lx = dx / d * l; ly = dy / d * l; }
  ctx.save(); ctx.beginPath(); ctx.arc(x, Y, R, 0, Math.PI * 2); ctx.clip();
  ctx.globalAlpha = a; ctx.fillStyle = "#030208"; ctx.fillRect(x - R, Y - R, R * 2, R * 2);
  evGlow(x + lx, Y + ly, R * 0.95, [[0, "#ffffff"], [0.12, pale], [0.3, rgba(main, 0.7)], [0.65, rgba(deep, 0.4)], [1, rgba(deep, 0)]], a * fl);
  F.add();
  for (let j = 0; j < 6; j++) {
    const d = (j / 6 + time * 0.45) % 1, r = R * (0.12 + 0.88 * d * d), cx = x + lx * (1 - d), cy = Y + ly * (1 - d), n = Math.round(8 + r * 1.5);
    for (let i = 0; i < n; i++) {
      const an = (i + F.hash(i + j * 40) * 0.8) / n * 6.283 + dir * (time * 1.4 + d * 2.2);
      ctx.globalAlpha = a * d * (0.25 + 0.75 * F.hash(i + j * 90)); ctx.fillStyle = i % 5 ? F.ramp(hue, 1.1 - d * 0.9) : "#ffffff";
      pip(cx + Math.cos(an) * r, cy + Math.sin(an) * r, d > 0.6 ? 1 : 0.67);
    }
  }
  F.done(); ctx.restore();
  drawLip(x, y, R, a, hue, dir);
}
// the white-hot edge, with light running round it
function drawLip(x, y, R, a, hue, dir) {
  const F = STARFX, Y = y + TOP, w = Math.min(7, 2 + R * 0.14), n = Math.round(clamp(R * 5, 30, 420));
  F.add(); ctx.lineCap = "butt"; ctx.globalAlpha = a;
  F.soft(x, Y, R - w, R + w, [[0, rgba(hue[3], 0)], [0.35, rgba(hue[2], 0.5)], [0.5, "#ffffff"], [0.65, rgba(hue[1], 0.6)], [1, rgba(hue[2], 0)]]);
  for (let i = 0; i < n; i++) {
    const an = F.hash(i + 40) * 6.283 + dir * time * (1.2 + F.hash(i + 80)), hot = 0.5 + 0.5 * Math.sin(an * 2 - dir * time * 3), r = R + (F.hash(i + 160) - 0.35) * w * 1.6;
    ctx.globalAlpha = a * (0.25 + 0.75 * hot); ctx.fillStyle = hot > 0.6 ? "#ffffff" : hue[i % 3]; pip(x + Math.cos(an) * r, Y + Math.sin(an) * r, i % 4 ? 0.67 : 1.33);
  }
  F.done();
}
// the mouth to the next wave, with what waits behind it: its name, area, multiplier and heat
function drawExitMouth(g, open) {
  const c = mouthAt(g.side), w = wave + 1, e = open * open * (3 - 2 * open);
  drawMouth(c.x, c.y, MOUTH.r * e, e, holeHue(w), 1, ship);
  if (open < 1) return;
  const al = g.side === "right" ? "right" : "left", lx = c.x + (al === "left" ? 1 : -1) * MOUTH.labelX, col = g.area.col;
  let ly = Math.max(TOP + 11, Math.round(c.y - 20) + TOP);
  const line = (t, tc) => { text(t, lx, ly, tc, 1, al); ly += 8; };
  line("WAVE " + w, "#ffffff"); line(rowName(w) || g.area.name, EVENT_COL); line(g.area.name, col);
  const mt = "SCORE " + mulText(g.mods.score), pw = g.heat.length * 5, tw = mt.length * 4;
  const x0 = al === "left" ? lx : lx - tw - pw - (pw ? 2 : 0);
  text(mt, x0, ly, "#ffffff");
  for (let k = 0; k < g.heat.length; k++) drawHeatPip(x0 + tw + 2 + k * 5, ly, g.heat[k]);
  ly += 8;
  if (g.heat.length) for (const h of g.heat) line(h.name, HEAT_COL); else line(g.area.desc, "#9a98b8");
}
// draw the sector you leave, and the one ahead inside the opening mouth. far, near: what draws each of them
function holeSplit(near, far) {
  const H = slide.hole, r = holeIris();
  if (r >= H.far) { far(); return; }
  const cut = out => { ctx.save(); ctx.beginPath(); if (out) ctx.rect(0, TOP, FW + 1, PH + 1); ctx.arc(H.x, H.y + TOP, r, 0, Math.PI * 2, out); ctx.clip(); };
  if (r < 1) { near(); return; }
  cut(true); near(); ctx.restore();
  cut(false); far(); ctx.restore();
}
function drawHoleTrip(drawLayer) {
  const s = slide, H = s.hole, r = holeIris(), shut = 1 - clamp((holeOut() - 0.35) / 0.65, 0, 1);
  holeSplit(() => drawLayer(s.old.stars, s.old.rocks, s.old.pal, 0, 0),
    () => { drawLayer(stars, rocks, pal(), 0, 0); drawMouth(H.x2, H.y2, MOUTH.r * shut, shut, H.hue, H.dir, { x: s.ex, y: s.ey }); });
  if (r < MOUTH.r) drawMouth(H.x, H.y, MOUTH.r, 1, H.hue, H.dir, ship);
  else if (r < H.far) drawLip(H.x, H.y, r, 1, H.hue, H.dir);
}
