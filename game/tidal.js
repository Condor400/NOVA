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
    const F = E.tidal.fed; return { ...E.jet, w: E.jet.w * F.w, on: E.jet.on * F.on * (f > 1 ? F.last : 1) };
  },
  draw(v, E) {
    const s = v.tide, T = E.tidal;
    if (!s || s.gone) return;
    const a = v.fade;
    if (s.P.length > 1 && s.grown > 0) {
      ctx.globalCompositeOperation = "lighter"; ctx.lineCap = ctx.lineJoin = "round";
      ctx.beginPath(); for (const p of s.P) ctx.lineTo(p.x, p.y + TOP);
      const fl = 0.9 + 0.1 * Math.sin(time * 17);
      for (const [w, col, al] of [[T.w + 9, "#c0301a", 0.22], [T.w + 2, "#ff7a2a", 0.4], [T.w * 0.5, "#ffd890", 0.8]]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.globalAlpha = a * al * fl; ctx.stroke(); }
      ctx.setLineDash([7, 19]); ctx.lineDashOffset = -time * 90 % 26;     // clumps running in along it
      ctx.lineWidth = T.w * 0.75; ctx.strokeStyle = "#ffffff"; ctx.globalAlpha = a * 0.7; ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    } else if (s.out <= 0) {                         // no ribbon yet: a faint line where it will go
      const O = v.stage.star.orbit;
      ctx.globalAlpha = a * 0.22; ctx.strokeStyle = "#9fc4ff"; ctx.lineWidth = 1; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.ellipse(v.x, v.y + TOP, O[0], O[1], 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    EV_TYPES.kilonova.star(s.x, s.y, a, ["#2a5cff", "#8fc8ff", "#eaf4ff"], 0.5 + 0.5 * s.k, time * 5 * v.dir);
    if (s.grazing > 0 && ship && ship.alive) { ctx.globalAlpha = Math.min(1, s.grazing / 0.15); pixRing(ship.x, ship.y, 8, Math.floor(time * 20) % 2 ? "#ffffff" : "#ffc861", 12, 1, -time * 8); ctx.globalAlpha = 1; }
  },
};
