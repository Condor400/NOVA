"use strict";
/* NOVA: the KILONOVA (EV_TYPES entry, see game/events.js)
   The dying stars' act on dives: two neutron stars circle the whole field near its edges, a little closer in and faster every
   sector, and send out ripples from its middle that shove you outward and can be ridden. In the act's last sector they merge: be outside the marked ring.
   The one star they become stays, high up, through the boss's fight. Tuning: AREAS.events.kilonova in data/areas.js. */
EV_TYPES.kilonova = {
  start(v, E) {
    const st = v.stage = starStage("kilonova", E), F = E.merge.fuse;
    v.dir = Math.random() < 0.5 ? 1 : -1; v.ang = rnd(0, Math.PI * 2);
    v.close = st.remnant ? 1 : 0;                    // 0 = on their orbit, 1 = met in the middle
    v.merged = !!st.remnant;                         // the two are one star now
    v.s = [{ x: 0, y: 0, vx: 0, vy: 0 }, { x: 0, y: 0, vx: 0, vy: 0 }];
    v.rings = [];                                    // the ripples on the field: { x, y, r }
    v.next = st.remnant ? 3 : 2;                     // s to the next ripple
    v.fuse = v.left = st.merge ? clamp(F[0] + F[1] * raidersLeft, F[2], F[3]) : Infinity;
    v.R = 0; v.flash = 0; v.outside = false; v.hit = false; v.paid = false; v.warned = false;   // R: how far the merger's shell has run (0: none)
    v.y0 = arrival && arrival.id === "kilonova" ? arrival.from.y : null;    // fresh from the merger: the star climbs from there
    this.place(v, E, 0);
  },
  // the oval they circle on, as [px out sideways, px out up and down]: it fits the field, and shrinks to nothing as they fall together
  oval(v, E) {
    const k = v.stage.orbit[0] * (1 - v.close), [x, y] = E.spot;
    return [FW * Math.min(x, 1 - x) * k, PH * Math.min(y, 1 - y) * k];
  },
  // every frame: the field can change size
  place(v, E, dt) {
    const st = v.stage, [rx, ry] = this.oval(v, E);
    v.x = FW * E.spot[0]; v.y = st.remnant ? st.y : PH * E.spot[1];
    if (st.remnant && v.y0 != null) v.y += (v.y0 - v.y) * Math.pow(clamp(1 - v.t / st.riseSecs, 0, 1), 2);
    v.s.forEach((s, i) => {
      const a = v.ang + i * Math.PI, x = v.x + Math.cos(a) * rx, y = v.y + Math.sin(a) * ry;
      if (dt > 0) { s.vx = (x - s.x) / dt; s.vy = (y - s.y) / dt; }
      s.x = x; s.y = y;
    });
  },
  late: (v, E) => !v.won && !v.merged && v.left <= E.merge.warn,
  deadly: E => evShort() * E.merge.deadly,
  // k: 0 = just starting to fall together, 1 = they touch
  fall(v, k) { v.close = Math.pow(k, 1.6); },
  update(v, E, dt, live) {
    const st = v.stage, late = this.late(v, E), k = late ? clamp(1 - v.left / E.merge.warn, 0, 1) : 0;
    v.ang += v.dir * Math.PI * 2 / st.orbit[1] * dt * (1 + E.merge.whirl * Math.pow(v.close, 3));
    if (late) this.fall(v, k);
    this.place(v, E, dt);
    if (v.flash > 0) v.flash -= dt;
    if (v.cloud && (v.cloud.t += dt) >= v.cloud.secs) v.cloud = null;
    this.ripples(v, E, dt, live, late ? st.ripple + (E.merge.fastest - st.ripple) * Math.sqrt(k) : st.ripple, late);
    if (v.R > 0) this.shell(v, E, dt, live);
    if (!live) return;
    if (st.pull && !v.merged) this.gravity(v, E, st.pull * (1 + 0.4 * k), dt);
    if (st.merge && !v.merged) {
      v.left -= dt;
      if (late && !v.warned) { v.warned = true; sfx.pulsarWarn(); }
      if (v.left <= 0) this.merge(v, E);
    }
    if (!st.remnant && v.t > E.first && shipFree()) for (const s of v.merged ? [v] : v.s) {
      if (Math.hypot(ship.x - s.x, ship.y - s.y) >= E.coreR + shipR()) continue;
      evHurt("neutron star");
      if (ship.alive) {                              // it throws you clear
        const a = Math.atan2(ship.y - s.y, ship.x - s.x), d = E.coreR + shipR() + 2;
        ship.x = wrapX(s.x + Math.cos(a) * d); ship.y = wrapY(s.y + Math.sin(a) * d); ship.vx = Math.cos(a) * E.fling; ship.vy = Math.sin(a) * E.fling;
      }
      break;
    }
  },
  gravity(v, E, g, dt) {
    const G = E.pull.reach, R = clamp(evShort() * G[0], G[1], G[2]);
    const at = o => { const dx = v.x - o.x, dy = v.y - o.y, d = Math.hypot(dx, dy) || 0.01; return { ux: dx / d, uy: dy / d, f: d < R ? (1 - d / R) * Math.min(1, d / 20) : 0 }; };
    if (shipFree()) { const q = at(ship); tugShip(q.ux * g * q.f * dt, q.uy * g * q.f * dt); }
    for (const r of rocks) {
      const q = at(r);
      if (!q.f) continue;
      r.vx += q.ux * g * E.pull.rock * q.f * dt; r.vy += q.uy * g * E.pull.rock * q.f * dt;
      const sp = Math.hypot(r.vx, r.vy); if (sp > 80) { r.vx *= 80 / sp; r.vy *= 80 / sp; }
    }
  },
  // the ripples: made every gap s, they run out over the whole field and shove what the crest passes
  ripples(v, E, dt, live, gap, late) {
    const W = E.ripple, far = Math.hypot(FW, PH) / 2 + 40 + Math.abs(v.y - PH / 2);
    v.next = Math.min(v.next, gap) - dt;
    if (live && v.next <= 0) {
      v.next = gap;
      if (v.rings.length < W.most) { v.rings.push({ x: v.x, y: v.y, r: 4 }); if (late) sfx.novaTick(); else sfx.ripple(); }
    }
    for (const q of v.rings) {
      const r0 = q.r; q.r += W.speed * dt;
      if (!live) continue;
      if (shipFree()) {
        const dx = ship.x - q.x, dy = ship.y - q.y, d = Math.hypot(dx, dy) || 0.01, off = Math.abs(d - q.r);
        if (off < W.half) {
          const p = W.ship * (1 - off / W.half) * dt;
          tugShip(dx / d * p, dy / d * p);
          ship.over = Math.max(ship.over || 0, Math.min(W.over, Math.hypot(ship.vx, ship.vy) - S().topSpeed));
          ship.overDrag = W.drag; ship.overDecay = W.decay; ship.overHold = 0.1;
          if (Math.random() < dt * 40) particles.push({ x: ship.x + rnd(-4, 4), y: ship.y + rnd(-4, 4), vx: -dx / d * 40, vy: -dy / d * 40, life: 0.3, color: "#9fc4ff" });
        }
      }
      for (const r of rocks) { const dx = r.x - q.x, dy = r.y - q.y, d = Math.hypot(dx, dy) || 1; if (d > r0 && d <= q.r) { r.vx += dx / d * W.rock; r.vy += dy / d * W.rock; } }
    }
    v.rings = v.rings.filter(q => q.r < far);
  },
  // how far the ripples move the sky at (x, y), or null (drawLayer in game/draw.js)
  nudge(v, x, y) {
    const W = v.E.ripple;
    let ox = 0, oy = 0;
    for (const q of v.rings) {
      const dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy) || 1, t = (d - q.r) / W.half;
      if (t > 1.5 || t < -1.5) continue;
      const o = W.stars * Math.cos(t * Math.PI / 3) * v.fade / d;
      ox += dx * o; oy += dy * o;
    }
    return ox || oy ? { x: ox, y: oy } : null;
  },
  merge(v, E) {
    v.merged = true; v.close = 1; v.R = 1; v.flash = 0.35; v.next = 3;
    v.outside = !!ship && Math.hypot(ship.x - v.x, ship.y - v.y) > 1; v.hit = false;
    v.cloud = { t: 0, secs: 7, seed: rnd(0, 6) };
    sfx.supernova(); addShake(4); statPower("kilonova");
    spark(v.x, v.y, "#ffe08a", 40, 160, 0.9); spark(v.x, v.y, "#ffffff", 20, 220, 0.6);
  },
  // the merger's shell of gold: inside the ring it burns, outside it only shoves
  shell(v, E, dt, live) {
    const M = E.merge, D = this.deadly(E), R0 = v.R, far = Math.hypot(FW, PH);
    v.R += M.speed * dt;
    const at = (x, y) => { const d = Math.hypot(x - v.x, y - v.y); return d > R0 && d <= v.R ? (d <= D ? 1 : 2) : 0; };   // 1: burns, 2: shoved
    for (let i = 0; i < 4 && R0 < D * 1.4; i++) {    // embers thrown off it
      const a = rnd(0, Math.PI * 2);
      particles.push({ x: v.x + Math.cos(a) * v.R, y: v.y + Math.sin(a) * v.R, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, life: rnd(0.4, 0.9), color: pickN(["#ffffff", "#ffe08a", "#ffc23a", "#ff9a4a"]), nw: true });
    }
    if (live) {
      const d = ship ? Math.hypot(ship.x - v.x, ship.y - v.y) || 1 : 0, was = v.outside;
      if (ship && !ship.alive) v.hit = true;         // lost while it burned: no iridium
      v.outside = !!ship && d > v.R;
      if (shipFree() && was && !v.outside) {
        if (R0 < D && d <= D) { evHurt("kilonova"); if (!ship.alive) v.hit = true; }
        else { ship.vx += (ship.x - v.x) / d * M.push; ship.vy += (ship.y - v.y) / d * M.push; }
      }
      for (const e of raiders.slice()) if (raiderSafe(e) && !e.boss && at(e.x, wrapY(e.y)) === 1) { spark(e.x, wrapY(e.y), "#ffc23a", 12, 60); killEnemy(e, true); }
      for (const f of flitters.slice()) if (at(f.x, f.y) === 1) killFlitter(f, true);
      for (const s of eshots) if (at(s.x, s.y)) s.life = 0;
      for (let i = rocks.length - 1; i >= 0; i--) {
        const r = rocks[i], h = at(r.x, r.y);
        if (!h) continue;
        if (h === 1 && !isBigRock(r.size)) {         // small and medium ones burn to dust
          explode(r.x, r.y, "#ffc23a", 8, 40); addScore(ROCK_POINTS[r.size], "meteor"); statKill(ROCK_NAMES[r.size] + " meteor"); rocks.splice(i, 1); continue;
        }
        const l = Math.hypot(r.x - v.x, r.y - v.y) || 1; r.vx += (r.x - v.x) / l * M.rock; r.vy += (r.y - v.y) / l * M.rock;
      }
      if (v.R > D && !v.paid && !v.hit) this.pay(v, E);
    }
    if (v.R > far) v.R = 0;
  },
  // the iridium it forged, once
  pay(v, E) {
    v.paid = true;
    const n = E.merge.gems, a0 = rnd(0, Math.PI * 2);
    for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; gems.push({ x: v.x + Math.cos(a) * 24, y: v.y + Math.sin(a) * 24, vx: Math.cos(a) * 45, vy: Math.sin(a) * 45, life: gemLife(), src: "kilonova" }); }
  },
  clear(v, E) {
    if (!v.stage.merge) return;
    if (!v.merged) medal("outrun");   // cleared before the merger
    if (!v.paid && !v.hit) this.pay(v, E);
  },

  // ---------- drawing ----------
  sky(v, E) {
    const k = v.R > 0 ? clamp(1 - v.R / Math.hypot(FW, PH), 0, 1) : 0, R = v.stage.remnant ? 90 : evShort() * 0.6;
    evGlow(v.x, v.y + TOP, R, [[0, "rgba(90,130,255,0.24)"], [0.5, "rgba(40,60,190,0.1)"], [1, "rgba(10,20,90,0)"]], v.fade);
    if (!v.merged) return;
    evGlow(v.x, v.y + TOP, R * (0.7 + 0.8 * k), [[0, "rgba(255,200,90,0.4)"], [0.5, "rgba(255,120,40,0.14)"], [1, "rgba(120,30,10,0)"]], v.fade * (0.45 + 0.55 * k));
    const C = v.cloud;                               // the cloud it threw off, in lobes that swell and cool
    if (C) for (let i = 0; i < 7; i++) {
      const q = C.t / C.secs, an = i * 0.9 + C.seed, d = evShort() * (0.1 + 0.3 * Math.sqrt(q)) * (0.7 + 0.5 * STARFX.hash(i));
      evGlow(v.x + Math.cos(an) * d, v.y + Math.sin(an) * d * 0.8 + TOP, evShort() * (0.12 + 0.2 * q), [[0, rgba(i % 2 ? "#ff8a3a" : "#e0407a", 0.3)], [0.6, rgba(i % 2 ? "#a0301a" : "#6a1a8a", 0.13)], [1, "rgba(40,0,40,0)"]], v.fade * Math.pow(1 - q, 1.3) * Math.min(1, C.t * 3), true);
    }
  },
  back(v, E) {
    const a = v.fade, y0 = v.y + TOP, far = Math.hypot(FW, PH) * 0.7;
    ctx.save(); ctx.beginPath(); ctx.rect(0, TOP, FW, PH); ctx.clip();
    for (const q of v.rings) { const f = a * clamp(1 - q.r / far, 0, 1); if (f > 0) STARFX.ripple(q, f); }
    if (!v.merged) {
      const [r, ry] = this.oval(v, E), len = clamp(240 / Math.max(r, 1), 0.6, 1.5), H = STARFX.HUES, hot = v.close > 0.12;
      if (hot) STARFX.arms(v.x, v.y, r + 6, r + evShort() * 0.3, v.ang, v.dir, a * clamp((v.close - 0.12) * 2.5, 0, 1), H.gold);   // light winding off them as they fall together
      if (r > 3) { STARFX.wake(v.x, v.y, r, v.ang, v.dir, a, H.blue, len, 0, ry / r); STARFX.wake(v.x, v.y, r, v.ang + Math.PI, v.dir, a, H.violet, len, 900, ry / r); }
      if (v.close > 0.2) evGlow(v.x, y0, 26 + 44 * v.close, [[0, "rgba(255,226,160,0.85)"], [0.3, "rgba(255,140,50,0.4)"], [1, "rgba(160,30,60,0)"]], a * (v.close - 0.2), true);     // the matter they share, glowing hotter as they touch
    } else STARFX.disk(v.x, v.y, a, STARFX.HUES.gold, 13, v.stage.remnant ? 52 : 64, 200, v.dir, 0.25 * v.dir, false);
    this.drawCloud(v);
    ctx.restore();
    if (v.stage.remnant) EV_TYPES.supernova.plate(a, 60, 8);
  },
  // the merger's debris: gold cooling to red and violet as it spreads
  drawCloud(v) {
    const C = v.cloud;
    if (!C) return;
    const q = C.t / C.secs, far = evShort() * 0.62, cols = ["#ffffff", "#fff0b0", "#ffc23a", "#ff7a2a", "#d0304a", "#7a2ab0"];
    STARFX.add();
    for (let i = 0; i < 420; i++) {
      const s = STARFX.hash(i), an = STARFX.hash(i + 700) * 6.283 + C.seed + Math.sin(q * 3 + s * 9) * 0.12, lump = 0.75 + 0.25 * Math.sin(an * 7 + C.seed), r = far * (0.12 + 0.88 * s) * (1 - Math.exp(-C.t * 1.9)) * lump;
      ctx.globalAlpha = v.fade * Math.pow(1 - q, 1.2) * (0.45 + 0.55 * STARFX.hash(i + Math.floor(time * 9))); ctx.fillStyle = STARFX.ramp(cols, q * 0.8 + s * 0.35);
      const x = v.x + Math.cos(an) * r, y = v.y + Math.sin(an) * r + TOP, sz = i % 5 ? 1 : 1.67;
      pip(x, y, sz); if (i % 3 === 0) { ctx.globalAlpha *= 0.5; pip(x - Math.cos(an) * 3, y - Math.sin(an) * 3, 0.67); }
    }
    STARFX.done();
  },
  front(v, E) {
    const a = v.fade, y = v.y + TOP, H = STARFX.HUES;
    if (this.late(v, E)) {                           // how far the blast is deadly
      const D = this.deadly(E), in_ = ship && ship.alive && Math.hypot(ship.x - v.x, ship.y - v.y) < D, on = Math.floor(time * 8) % 2, col = in_ && on ? "#ffffff" : "#ff8a3a";
      ctx.globalAlpha = a * 0.05; ctx.fillStyle = "#ff8a3a"; ctx.beginPath(); ctx.arc(v.x, y, D, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = a * 0.18; ctx.strokeStyle = "#ff5a2a"; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(v.x, y, D - 3, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = a * (on ? 1 : 0.65); ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -time * 12 % 11;
      ctx.beginPath(); ctx.arc(v.x, y, D, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      STARFX.add();
      for (let i = 0; i < 90; i++) {                 // embers drawn off the ring, in toward the pair
        const k = (STARFX.hash(i) + time * 0.45) % 1, an = STARFX.hash(i + 90) * 6.283 + v.dir * k * 0.6, r = D * (1 - 0.3 * k);
        ctx.globalAlpha = a * (1 - k) * 0.8; ctx.fillStyle = STARFX.ramp(H.gold, k); pip(v.x + Math.cos(an) * r, y + Math.sin(an) * r, 1);
      }
      STARFX.done();
    }
    if (v.merged) {
      STARFX.star(v.x, v.y, a, H.gold, 8, { turn: time * 1.6 * v.dir, heat: v.R > 0 ? 1 : 0.2 });
      STARFX.disk(v.x, v.y, a, H.gold, 13, v.stage.remnant ? 52 : 64, 200, v.dir, 0.25 * v.dir, true);
    } else v.s.forEach((s, i) => STARFX.star(s.x, s.y, a, i ? H.violet : H.blue, 7.5, { turn: v.dir * time * 1.8 + i * 1.3, heat: v.close, pull: [Math.atan2(v.y - s.y, v.x - s.x), clamp(v.close * 1.4, 0, 1)] }));
    if (v.R > 0) {                                   // the shell: the superflare's front of fire, in gold, torn into fingers; past the ring it thins out
      const D = this.deadly(E), k = v.R <= D ? 1 : clamp(1 - (v.R - D) / (D * 1.6), 0, 1) * 0.5;
      ctx.save(); ctx.beginPath(); ctx.rect(0, TOP, FW, PH); ctx.clip();
      if (k > 0) STARFX.fire(v.x, y, v.R, a * k);
      ctx.restore();
      if (v.flash > 0) { ctx.globalAlpha = Math.min(0.45, v.flash * 1.3) * a; ctx.fillStyle = "#fff0c0"; ctx.fillRect(0, TOP, FW, PH); ctx.globalAlpha = 1; }
    }
  },
  hud(v, E) {
    if (v.won || !v.stage.merge || v.merged) return;
    const late = this.late(v, E), col = late ? (Math.floor(time * 8) % 2 ? "#ffffff" : "#ff8a3a") : "#9fc4ff";
    const ty = Math.round(v.y + evShort() * 0.16) + 16 + TOP;
    text("MERGER", v.x, ty, col, 1, "center"); text(String(Math.max(0, Math.ceil(v.left))), v.x, ty + 8, col, late ? 2 : 1, "center");
  },
};
