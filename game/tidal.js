"use strict";
/* NOVA: the TIDAL DISRUPTION (the black hole's act on dives)
   A neutron star is caught in orbit round the black hole. From the act's second sector the hole tears a ribbon of plasma off
   it that spirals in; in the last one every lap it completes feeds the quasar's jets, until the hole swallows it.
   EV_TYPES.blackhole (game/events.js) runs this for a stage that has `star`. Tuning: `dive` in its stages and `tidal`, AREAS.events.blackhole. */
const TIDAL = {
  start(v) {
    v.tide = { a: v.dir > 0 ? Math.PI : 0, turned: 0, x: 0, y: 0, vx: 0, vy: 0, k: 1, grown: 0, P: [], out: 0, graze: 0, grazes: 0, grazing: 0, gone: false };
    this.place(v, 0);
  },
  // k: the size of its orbit (1 = full, 0 = swallowed). The orbit is seen at a slant, so it is wider than it is high
  at(v, a, k) { const O = v.stage.star.orbit; return { x: v.x + Math.cos(a) * O[0] * k, y: v.y + Math.sin(a) * O[1] * k }; },
  place(v, dt) {
    const s = v.tide, p = this.at(v, s.a, s.k);
    if (dt > 0) { s.vx = (p.x - s.x) / dt; s.vy = (p.y - s.y) / dt; }
    s.x = p.x; s.y = p.y;
  },
  // the ribbon's middle line, from the star in to the hole: matter further in runs ahead of the star
  trace(v, T) {
    const s = v.tide, O = v.stage.star.orbit, end = v.h * 1.2 / O[0], n = 26;
    s.P.length = 0;
    for (let i = 0; i <= n; i++) {
      const q = i / n * s.grown, k = s.k + (end - s.k) * Math.pow(q, 0.8);
      s.P.push(this.at(v, s.a + v.dir * q * T.wind, Math.max(k, Math.min(end, s.k))));
    }
  },
  // px from (x, y) to the ribbon's middle line
  near(s, x, y) {
    let best = 1e9;
    for (let i = 1; i < s.P.length; i++) {
      const a = s.P[i - 1], b = s.P[i], dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      best = Math.min(best, Math.hypot(x - a.x - dx * t, y - a.y - dy * t));
    }
    return best;
  },
  update(v, E, dt, live) {
    const s = v.tide, T = E.tidal, M = v.stage.star;
    if (!s || s.gone) return;
    const da = Math.PI * 2 / M.secs * dt * (s.out > 0 ? 2.5 : 1), laps = Math.floor(s.turned / (Math.PI * 2));
    s.a += v.dir * da; s.turned += da;
    this.place(v, dt);
    if (s.out > 0) {                                 // falling in
      s.out -= dt; s.k = Math.pow(clamp(s.out / T.fallSecs, 0, 1), 0.6);
      if (s.out <= 0) { this.swallowed(v, E, live); return; }
    }
    if (M.ribbon) { if (v.t > T.first) s.grown = Math.min(1, s.grown + dt / T.growSecs); this.trace(v, T); }
    if (!live) return;
    if (M.laps && s.out <= 0 && Math.floor(s.turned / (Math.PI * 2)) > laps) {
      if (laps + 1 >= M.laps) { s.out = T.fallSecs; bannerText = "THE STAR IS FALLING IN"; bannerText2 = "ONE LAST JET IS COMING"; bannerTimer = 2.2; sfx.pulsarWarn(); }
      else { v.fed = 1; popup(v.x, v.y - v.h - 16, "JETS CHARGED"); sfx.swallow(); v.gulp = 0.35; }
    }
    if (v.t > T.first && shipFree() && Math.hypot(ship.x - s.x, ship.y - s.y) < T.coreR + shipR()) {
      evHurt("neutron star");
      if (ship.alive) {                              // it throws you clear, away from the hole
        const a = Math.atan2(ship.y - s.y, ship.x - s.x), d = T.coreR + shipR() + 2;
        ship.x = wrapX(s.x + Math.cos(a) * d); ship.y = wrapY(s.y + Math.sin(a) * d); ship.vx = Math.cos(a) * T.fling; ship.vy = Math.sin(a) * T.fling;
      }
    }
    s.grazing = Math.max(0, s.grazing - dt);
    if (!M.ribbon || s.grown <= 0) return;
    const W = T.w / 2, far = M.orbit[0] + 20;
    const on = (x, y, r) => Math.hypot(x - v.x, y - v.y) < far + r && Math.hypot(x - v.x, y - v.y) > v.h && this.near(s, x, y) < W + r;
    for (let i = rocks.length - 1; i >= 0; i--) { const r = rocks[i]; if (r.size === SMALL && on(r.x, r.y, 3)) { spark(r.x, r.y, "#ffb347", 5, 40); scoreBreak(i, 0, 0, "beam"); } }
    for (const e of raiders.slice()) if (raiderSafe(e) && !e.boss && on(e.x, wrapY(e.y), enemyRadius(e))) { spark(e.x, wrapY(e.y), "#ffb347", 10, 50); killEnemy(e, true); }
    for (const f of flitters.slice()) if (on(f.x, f.y, 2)) killFlitter(f, true);
    for (const q of eshots) if (on(q.x, q.y, 0)) q.life = 0;
    if (Math.random() < dt * 40) { const p = pickN(s.P); particles.push({ x: p.x, y: p.y, vx: rnd(-25, 25), vy: rnd(-25, 25), life: 0.35, color: Math.random() < 0.5 ? "#fff3c4" : "#ff9a4a", nw: true }); }
    if (!shipFree()) return;
    if (on(ship.x, ship.y, shipR() - 1)) evHurt("plasma ribbon");
    else if (on(ship.x, ship.y, shipR() - 1 + T.graze.w)) {   // GRAZE: riding its edge charges your abilities
      if (s.grazeLap !== laps) { s.grazeLap = laps; s.grazes = 0; }
      if (s.grazes >= T.graze.most) return;
      s.graze += dt; s.grazing = 0.15;
      while (s.graze >= T.graze.every) { s.graze -= T.graze.every; s.grazes++; chargeSlot1(T.graze.charge); }
      if (!s.grazed) { s.grazed = true; popup(ship.x, ship.y - 10, "GRAZE: CHARGING"); }
    }
  },
  swallowed(v, E, live) {
    v.tide.gone = true; v.tide.P.length = 0;
    v.T.swallow(v, E, v.x + v.h, v.y, "#ffc861", E.tidal.meal);
    addShake(3); sfx.cometBlast();
    if (live && v.stage.jets) { v.fed = 2; if (v.jet.ph === "off") v.jet.t = 0; }
  },
  // the jets' numbers for the next burn: fed by the star, they are wider and burn longer. The warning never gets shorter
  jet(v, E) {
    const f = v.fed; v.fed = 0;
    if (!f) return E.jet;
    const F = E.tidal.fed; return { ...E.jet, w: E.jet.w * F.w, on: E.jet.on * F.on * (f > 1 ? F.last : 1), fed: true };
  },
  draw(v, E) {
    const s = v.tide, T = E.tidal;
    if (!s || s.gone) return;
    const a = v.fade, O = v.stage.star.orbit, H = STARFX.HUES, on = s.P.length > 1 && s.grown > 0;
    if (on) this.drawRibbon(v, T, a);
    else if (s.out <= 0) {                           // no ribbon yet: a dotted line where it will go, and the first wisps coming off the star
      ctx.fillStyle = "#9fc4ff"; ctx.globalAlpha = a * 0.3;
      for (let i = 0; i < 90; i++) { const p = this.at(v, i / 90 * Math.PI * 2, 1); pip(p.x, p.y + TOP, 0.67); }
      STARFX.add();
      for (let i = 0; i < 70; i++) {
        const k = (STARFX.hash(i) + time * 0.3) % 1, p = this.at(v, s.a - v.dir * k * 0.9, 1 - 0.28 * k * k + (STARFX.hash(i + 70) - 0.5) * 0.16 * k);
        ctx.globalAlpha = a * (1 - k) * 0.9; ctx.fillStyle = STARFX.ramp(H.blue, k); pip(p.x, p.y + TOP, k < 0.3 ? 1.33 : 1);
      }
      STARFX.done();
    }
    STARFX.star(s.x, s.y, a, H.blue, 3.5 + 3 * s.k, { turn: time * 1.8 * v.dir, heat: on ? 0.4 : 0, pull: [Math.atan2(v.y - s.y, v.x - s.x), on ? 0.6 + 0.4 * (1 - s.k) : 0.25] });
    if (s.grazing > 0 && ship && ship.alive) { ctx.globalAlpha = Math.min(1, s.grazing / 0.15); pixRing(ship.x, ship.y, 8, Math.floor(time * 20) % 2 ? "#ffffff" : "#ffc861", 12, 1, -time * 8); ctx.globalAlpha = 1; }
  },
  // the ribbon in the colors of the hole's disk: violet and red off the star, orange, gold, white-hot at the horizon.
  // Its glow is as wide as it burns; strands and clumps of specks run in along it, faster and faster
  drawRibbon(v, T, a) {
    const s = v.tide, P = s.P, n = P.length - 1, O = v.stage.star.orbit, W = T.w / 2, H = STARFX.hash;
    const g = ctx.createRadialGradient(v.x, v.y + TOP, v.h, v.x, v.y + TOP, O[0]);
    for (const [o, c] of [[0, "#fff6d8"], [0.18, "#ffc861"], [0.45, "#ff7a3a"], [0.75, "#d0407a"], [1, "#8a6cff"]]) g.addColorStop(o, c);
    const at = (q, off) => {                         // a point q (0..1) along it, off px to the side
      const f = clamp(q, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), p = P[i], r = P[i + 1], dx = r.x - p.x, dy = r.y - p.y, l = Math.hypot(dx, dy) || 1, t = f - i;
      return [p.x + dx * t - dy / l * off, p.y + dy * t + dx / l * off + TOP];
    };
    STARFX.add(); ctx.strokeStyle = g;
    ctx.beginPath(); for (const p of P) ctx.lineTo(p.x, p.y + TOP);
    const fl = 0.9 + 0.1 * Math.sin(time * 17);
    for (const [w, al] of [[T.w + 15, 0.05], [T.w + 11, 0.06], [T.w + 7, 0.09], [T.w + 3, 0.15], [T.w, 0.3]]) { ctx.lineWidth = w; ctx.globalAlpha = a * al * fl; ctx.stroke(); }
    for (let k = 0; k < 3; k++) {                    // strands wound round each other
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) { const q = i / 60, p = at(q, Math.sin(q * 15 - time * 9 + k * 2.1) * W * 0.8 * Math.min(1, q * 6)); ctx.lineTo(p[0], p[1]); }
      ctx.lineWidth = k ? 1 : 1.6; ctx.globalAlpha = a * 0.75; ctx.stroke();
    }
    const cols = ["#fff6d8", "#ffc861", "#ff7a3a", "#e0508a", "#a08cff"];
    for (let i = 0; i < 300; i++) {
      const clump = Math.floor(H(i) * 9) / 9, k = (clump + H(i + 300) * 0.075 + time * 0.3) % 1, q = Math.pow(k, 1.25), wide = (H(i + 600) - 0.5) * 2, p = at(q, wide * W * (i % 4 ? 0.95 : 1.8));
      const d = Math.hypot(p[0] - v.x, p[1] - v.y - TOP) / O[0];
      ctx.globalAlpha = a * (i % 4 ? 1 : 0.6); ctx.fillStyle = i % 5 ? STARFX.ramp(cols, d) : "#ffffff"; pip(p[0], p[1], i % 4 ? 1.33 : 0.67);
    }
    for (let i = 0; i < 50; i++) {                   // the far side of the star is let go: a faint tail drifting out
      const k = (H(i + 40) + time * 0.25) % 1, p = this.at(v, s.a - v.dir * k * 0.8, s.k * (1 + 0.3 * k + (H(i + 90) - 0.5) * 0.12 * k));
      ctx.globalAlpha = a * (1 - k) * 0.6; ctx.fillStyle = k < 0.3 ? "#a8d4ff" : "#6a5cff"; pip(p.x, p.y + TOP, 0.67);
    }
    STARFX.done();
  },
  // a jet the star has fed: golden strands wound round it and knots of its plasma racing out
  drawFed(x, y, dx, dy, r0, L, w, a) {
    STARFX.add();
    for (const s of [0, Math.PI]) {
      ctx.beginPath();
      for (let r = r0; r <= L; r += 4) { const o = Math.sin(r / 13 - time * 26 + s) * Math.min(w / 2, (r - r0) * 0.4); ctx.lineTo(x + dx * r - dy * o, y + dy * r + dx * o); }
      ctx.lineWidth = 3; ctx.strokeStyle = "#ff8a3a"; ctx.globalAlpha = a * 0.4; ctx.stroke(); ctx.lineWidth = 1.2; ctx.strokeStyle = "#ffe0a0"; ctx.globalAlpha = a; ctx.stroke();
    }
    for (let i = 0; i < 170; i++) {
      const knot = Math.floor(STARFX.hash(i) * 7) / 7, k = (knot + STARFX.hash(i + 200) * 0.06 + time * 1.3) % 1, r = r0 + (L - r0) * k, o = (STARFX.hash(i + 400) - 0.5) * w * (i % 5 ? 0.9 : 1.6);
      ctx.globalAlpha = a * (i % 5 ? 0.95 : 0.5); ctx.fillStyle = i % 3 ? "#ffd98a" : "#ffffff"; pip(x + dx * r - dy * o, y + dy * r + dx * o, i % 3 ? 1.33 : 1.67);
    }
    STARFX.done();
  },
};
