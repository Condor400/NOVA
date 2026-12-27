"use strict";
/* NOVA: the KILONOVA (EV_TYPES entry, see game/events.js)
   The dying stars' act on dives: two neutron stars circle each other in the middle of the field, closer every sector, and send
   out ripples that shove you outward and can be ridden. In the act's last sector they merge: be outside the marked ring.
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
  // every frame: the field can change size
  place(v, E, dt) {
    const st = v.stage, r = evShort() * st.orbit[0] * (1 - v.close);
    v.x = FW * E.spot[0]; v.y = st.remnant ? st.y : PH * E.spot[1];
    if (st.remnant && v.y0 != null) v.y += (v.y0 - v.y) * Math.pow(clamp(1 - v.t / st.riseSecs, 0, 1), 2);
    v.s.forEach((s, i) => {
      const a = v.ang + i * Math.PI, x = v.x + Math.cos(a) * r, y = v.y + Math.sin(a) * r;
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
    v.ang += v.dir * Math.PI * 2 / st.orbit[1] * dt * (1 + 7 * v.close);
    if (late) this.fall(v, k);
    this.place(v, E, dt);
    if (v.flash > 0) v.flash -= dt;
    this.ripples(v, E, dt, live, late ? st.ripple + (E.merge.fastest - st.ripple) * Math.sqrt(k) : st.ripple, late);
    if (v.R > 0) this.shell(v, E, dt, live);
    if (!live) return;
    if (st.pull && !v.merged) this.gravity(v, E, st.pull * (1 + 0.4 * k), dt);
    if (st.merge && !v.merged) {
      v.left -= dt;
      if (late && !v.warned) { v.warned = true; bannerText = "THE STARS ARE MERGING"; bannerText2 = "GET OUTSIDE THE RING"; bannerTimer = 2.4; sfx.pulsarWarn(); }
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
          if (ship.over > 15 && !v.rode) { v.rode = true; popup(ship.x, ship.y - 10, "RIDING THE RIPPLE"); }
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
    for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; gems.push({ x: v.x + Math.cos(a) * 24, y: v.y + Math.sin(a) * 24, vx: Math.cos(a) * 45, vy: Math.sin(a) * 45, life: gemLife() }); }
    popup(v.x, v.y - 14, "FORGED: " + n + " " + CURRENCY);
  },
  clear(v, E) {
    if (!v.stage.merge) return;
    if (!v.merged) { medal("outrun"); if (ship) popup(ship.x, ship.y - 12, "OUTRAN IT"); }   // cleared before the merger
    if (!v.paid && !v.hit) this.pay(v, E);
  },

  // ---------- drawing ----------
  sky(v, E) {
    const k = v.R > 0 ? clamp(1 - v.R / Math.hypot(FW, PH), 0, 1) : 0, R = v.stage.remnant ? 90 : evShort() * 0.6;
    evGlow(v.x, v.y + TOP, R, [[0, "rgba(90,130,255,0.24)"], [0.5, "rgba(40,60,190,0.1)"], [1, "rgba(10,20,90,0)"]], v.fade);
    if (v.merged) evGlow(v.x, v.y + TOP, R * (0.7 + 0.8 * k), [[0, "rgba(255,200,90,0.4)"], [0.5, "rgba(255,120,40,0.14)"], [1, "rgba(120,30,10,0)"]], v.fade * (0.45 + 0.55 * k));
  },
  back(v, E) {
    const y = v.y + TOP, a = v.fade, far = Math.hypot(FW, PH) * 0.7;
    ctx.save(); ctx.beginPath(); ctx.rect(0, TOP, FW, PH); ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    for (const q of v.rings) {                       // a soft swell with a thin bright crest
      const f = a * clamp(1 - q.r / far, 0, 1);
      if (f <= 0) continue;
      for (const [d, w, col, al] of [[0, 18, "#2a3cc0", 0.2], [0, 7, "#5a8aff", 0.24], [2, 1, "#dfeaff", 0.65]]) {
        ctx.globalAlpha = f * al; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(q.x, q.y + TOP, q.r + d, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (!v.merged) {                                 // the light each one drags round its orbit
      const r = Math.hypot(v.s[0].x - v.x, v.s[0].y - v.y);
      if (r > 3) v.s.forEach((s, i) => {
        for (let j = 0; j < 6; j++) {
          const a0 = v.ang + i * Math.PI - v.dir * j * 0.2, a1 = a0 - v.dir * 0.2;
          ctx.globalAlpha = a * 0.5 * (1 - j / 6); ctx.strokeStyle = i ? "#a58cff" : "#6ab4ff"; ctx.lineWidth = 4 - j * 0.55;
          ctx.beginPath(); ctx.arc(v.x, y, r, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
        }
      });
    }
    ctx.restore();
    if (v.stage.remnant) EV_TYPES.supernova.plate(a, 60, 8);
  },
  star(x, y, a, cols, size, turn) {
    const [deep, main, pale] = cols, Y = y + TOP;
    evGlow(x, Y, 20 * size + hivePulse * 4, [[0, rgba(pale, 0.9)], [0.25, rgba(main, 0.45)], [1, rgba(deep, 0)]], a, true);
    ctx.strokeStyle = main; ctx.lineWidth = 1;       // its field: loops on both sides, turning with it
    for (const s of [1, -1]) for (const r of [7, 11]) {
      ctx.globalAlpha = a * (r === 7 ? 0.6 : 0.35); ctx.beginPath();
      ctx.ellipse(x + Math.cos(turn) * r * size * s, Y + Math.sin(turn) * r * size * s, r * size, r * size * 0.55, turn, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = a;
    if (FINE > 1) { fineDisc(x, y, 3.4 * size, pale); fineDisc(x, y, 2.5 * size, "#ffffff"); }
    else { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x, Y, 3 * size, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  },
  front(v, E) {
    const a = v.fade, y = v.y + TOP;
    if (this.late(v, E)) {                           // how far the blast is deadly
      const D = this.deadly(E), in_ = ship && ship.alive && Math.hypot(ship.x - v.x, ship.y - v.y) < D, on = Math.floor(time * 8) % 2;
      ctx.globalAlpha = a * 0.05; ctx.fillStyle = "#ff8a3a"; ctx.beginPath(); ctx.arc(v.x, y, D, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = a * (on ? 1 : 0.65); ctx.strokeStyle = in_ && on ? "#ffffff" : "#ff8a3a"; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -time * 12 % 11;
      ctx.beginPath(); ctx.arc(v.x, y, D, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    if (v.merged) this.star(v.x, v.y, a, ["#ff8a3a", "#ffc861", "#fff3c4"], 1.25, time * 3);
    else {
      const cols = [["#2a5cff", "#7fb8ff", "#eaf4ff"], ["#6a3cff", "#b9a0ff", "#f4eaff"]];
      v.s.forEach((s, i) => this.star(s.x, s.y, a, cols[i], 1, time * 5 * v.dir + i));
    }
    if (v.R > 0) {                                   // the shell: white-hot front, molten gold behind it; past the ring it thins out
      const D = this.deadly(E), k = v.R <= D ? 1 : clamp(1 - (v.R - D) / (D * 1.6), 0, 1) * 0.5;
      ctx.save(); ctx.beginPath(); ctx.rect(0, TOP, FW, PH); ctx.clip(); ctx.globalCompositeOperation = "lighter";
      for (const [d, w, col, al] of [[24, 30, "#a0401a", 0.35], [12, 16, "#ff9a2a", 0.45], [5, 8, "#ffd45a", 0.65], [1, 3, "#ffffff", 0.95]]) {
        if (v.R <= d || k <= 0) continue;
        ctx.globalAlpha = a * al * k; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(v.x, y, v.R - d, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      if (v.flash > 0) { ctx.globalAlpha = Math.min(0.45, v.flash * 1.3) * a; ctx.fillStyle = "#fff0c0"; ctx.fillRect(0, TOP, FW, PH); ctx.globalAlpha = 1; }
    }
  },
  hud(v, E) {
    if (v.won || !v.stage.merge || v.merged) return;
    const late = this.late(v, E), col = late ? (Math.floor(time * 8) % 2 ? "#ffffff" : "#ff8a3a") : "#9fc4ff";
    const ty = Math.round(v.y + evShort() * v.stage.orbit[0]) + 16 + TOP;
    text("MERGER", v.x, ty, col, 1, "center"); text(String(Math.max(0, Math.ceil(v.left))), v.x, ty + 8, col, late ? 2 : 1, "center");
  },
};
