"use strict";
/* NOVA: magnetic extras for the neutron star (EV_TYPES.pulsar in game/events.js runs them)
   CURVED SHOTS (stage.field, wave 22): its field bends every shot sideways, and flips every few seconds.
   TETHERS (stage.tether, wave 24): lightning grabs meteors, swings them round the star and throws them.
   THE CRUST (any stage with burst, waves 9 and 24): it cracks open before a magnetic burst.
   Tuning: `dive` in the stages of CFG.pulsar, data/config.js. */
const MAGNETAR = {
  FIELD_COL: { "1": "#62eaff", "-1": "#ff8adf" },    // which way shots bend: 1 = to their right, -1 = to their left
  update(v, dt, live) {
    if (v.stage.field) this.field(v, v.stage.field, dt, live);
    if (v.stage.tether) this.tethers(v, v.stage.tether, dt, live);
  },

  // ---------- curved shots ----------
  field(v, F, dt, live) {
    if (!v.mag) v.mag = { way: v.dir, t: F.every, flash: 0 };
    const m = v.mag;
    m.t -= dt; m.flash = Math.max(0, m.flash - dt * 2);
    if (m.t <= -PULSAR.waitMax) this.flip(v, F);     // no heartbeat came: it flips on the clock
    if (!live) return;
    for (const list of [shots, eshots]) for (const q of list) {
      const d = Math.hypot(q.x - v.x, q.y - v.y);
      if (d >= v.reach) continue;
      const sp = Math.hypot(q.vx, q.vy);
      if (!(sp > 0)) continue;
      const a = m.way * F.shots * (1 - d / v.reach) / sp * dt, c = Math.cos(a), s = Math.sin(a), vx = q.vx;     // it turns, and keeps its speed
      q.vx = vx * c - q.vy * s; q.vy = vx * s + q.vy * c;
      if (d < v.E.coreR) q.life = 0;
    }
  },
  flip(v, F) {
    const m = v.mag; m.way = -m.way; m.t = F.every; m.flash = 1; sfx.pulsarWarn();
    if (!v.flipSeen) { v.flipSeen = true; popup(v.x, v.y - 16, "THE FIELD FLIPS"); }
  },
  beat(v) { if (v.mag && v.mag.t <= 0) this.flip(v, v.stage.field); },
  // the field: loops out of both poles, with specks running round them the way shots will turn
  drawField(v) {
    const m = v.mag, F = v.stage.field;
    if (!m) return;
    const soon = m.t < F.warn, way = soon && Math.floor(time * 10) % 2 ? -m.way : m.way, col = this.FIELD_COL[way], a = v.fade, tilt = v.dir * time * 0.15;
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    for (const s of [0, Math.PI]) for (let i = 1; i <= 3; i++) {
      const R = v.reach * 0.3 * i, an = tilt + s, cx = v.x + Math.cos(an) * R / 2, cy = v.y + Math.sin(an) * R / 2 + TOP;
      ctx.strokeStyle = col;
      for (const [w, al] of m.flash > 0 ? [[6, 0.25 * m.flash], [1, 0.6 + 0.4 * m.flash]] : [[1, 0.6]]) { ctx.globalAlpha = a * al * (1.15 - i * 0.2); ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(cx, cy, R / 2, R * 0.3, an, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = "#ffffff"; ctx.globalAlpha = a * 0.8;
      for (let k = 0; k < 2 + i; k++) {
        const t = way * time * 2.2 / i + k / (2 + i) * Math.PI * 2, ex = Math.cos(t) * R / 2, ey = Math.sin(t) * R * 0.3;
        pip(cx + ex * Math.cos(an) - ey * Math.sin(an), cy + ex * Math.sin(an) + ey * Math.cos(an), 1.3);
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  },

  // ---------- tethers ----------
  // a tether: { r: its meteor, ph: "grab" | "swing" | "thrown", t: s left in it, R: how far out, a: its angle, w: its turn }
  tethers(v, T, dt, live) {
    if (!v.teth) { v.teth = []; v.nextTeth = T.first; }
    if (!live) { v.teth.length = 0; return; }
    v.nextTeth -= dt;
    if (v.nextTeth <= 0 && v.teth.filter(q => q.ph !== "thrown").length < T.most) {
      const r = this.pick(v, T);
      v.nextTeth = r ? rnd(T.every[0], T.every[1]) : 0.5;
      if (r) { v.teth.push({ r, ph: "grab", t: T.grab }); sfx.pulsarBeam(); if (!v.tethSeen) { v.tethSeen = true; popup(r.x, r.y - 12, "TETHERED"); } }
    }
    for (const q of v.teth) {
      const r = q.r;
      if (!rocks.includes(r)) { if (q.ph !== "thrown") spark(r.x, r.y, v.stage.colors[1], 16, 70); q.t = -1; q.ph = "cut"; continue; }     // broken: the tether snaps
      q.t -= dt;
      if (q.ph === "grab") {
        if (q.t > 0) continue;
        const dx = r.x - v.x, dy = r.y - v.y;
        q.ph = "swing"; q.t = T.swing; q.R = Math.hypot(dx, dy); q.a = Math.atan2(dy, dx); q.w = (dx * r.vy - dy * r.vx) / (q.R * q.R);
      }
      if (q.ph === "swing") {
        const to = clamp(q.R, T.orbit[0], Math.min(T.orbit[1], evShort() / 2 - 24));
        q.w += clamp(v.dir * T.speed / q.R - q.w, -T.spinUp * dt, T.spinUp * dt);
        const most = T.speed / q.R * 1.1; q.w = clamp(q.w, -most, most); q.a += q.w * dt; q.R += clamp(to - q.R, -60 * dt, 60 * dt);
        r.x = wrapX(v.x + Math.cos(q.a) * q.R); r.y = wrapY(v.y + Math.sin(q.a) * q.R);
        r.vx = -Math.sin(q.a) * q.w * q.R; r.vy = Math.cos(q.a) * q.w * q.R;
        if (q.t <= 0) { q.ph = "thrown"; q.t = T.fly; const k = T.throw / (Math.hypot(r.vx, r.vy) || 1); r.vx *= k; r.vy *= k; sfx.cometBlast(); }
      } else if (q.t <= 0) {                         // the throw is spent: it drifts on
        const sp = Math.hypot(r.vx, r.vy); if (sp > T.after) { r.vx *= T.after / sp; r.vy *= T.after / sp; }
        continue;
      }
      if (q.ph === "thrown" && Math.random() < dt * 50) particles.push({ x: r.x + rnd(-5, 5), y: r.y + rnd(-5, 5), vx: 0, vy: 0, life: 0.4, color: "#6ae0ff" });
      const rad = ROCK_SIZES[r.size] / 2 - 1;        // it flattens the aliens it hits: your kills
      for (const e of raiders.slice()) if (raiderSafe(e) && !e.boss && wdist(e.x, wrapY(e.y), r.x, r.y) < rad + enemyRadius(e)) { spark(e.x, wrapY(e.y), "#ffffff", 12, 60); killEnemy(e, true); }
      for (const f of flitters.slice()) if (wdist(f.x, f.y, r.x, r.y) < rad + 2) killFlitter(f, true);
    }
    v.teth = v.teth.filter(q => q.t > 0);
  },
  // the nearest medium meteor in reach (or a big one if there is none), never one right beside your ship
  pick(v, T) {
    let best = null, bd = 1e9;
    for (const r of rocks) {
      if (r.size > 1 || v.teth.some(q => q.r === r)) continue;
      const d = Math.hypot(r.x - v.x, r.y - v.y);
      if (d < 30 || d > T.reach || ship && ship.alive && wdist(r.x, r.y, ship.x, ship.y) < T.clear) continue;
      const k = d + (r.size === 0 ? 1000 : 0);
      if (k < bd) { bd = k; best = r; }
    }
    return best;
  },
  // a jagged arc from the star to each meteor, bowed outward. It flickers as it grabs and blazes just before it lets go
  drawTethers(v) {
    const T = v.stage.tether, [deep, main, pale] = ["#1a6ae0", "#6ae0ff", "#e8fcff"];     // blue, unlike its deadly beams: a tether only holds the meteor
    for (const q of v.teth || []) {
      if (q.ph !== "grab" && q.ph !== "swing") continue;
      const r = q.r, dx = r.x - v.x, dy = r.y - v.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, tick = Math.floor(time * 18);
      const grab = q.ph === "grab" ? 1 - q.t / T.grab : 1, hot = q.ph === "swing" && q.t < T.warn;
      if (q.ph === "grab" && tick % 3 === 0) continue;
      const n = Math.max(5, Math.round(L / 14)), bow = Math.min(26, L * 0.16) * -v.dir * grab;
      ctx.beginPath(); ctx.moveTo(v.x, v.y + TOP);
      for (let i = 1; i <= n; i++) {
        const t = i / n * grab, e = i === n ? 0 : 1, z = Math.sin(i * 12.9898 + tick * 78.233) * 43758.5453, h = ((z - Math.floor(z)) * 2 - 1) * 7 * e + Math.sin(t * Math.PI) * bow;
        ctx.lineTo(v.x + dx * t + nx * h, v.y + dy * t + ny * h + TOP);
      }
      ctx.globalCompositeOperation = "lighter"; ctx.lineCap = ctx.lineJoin = "round";
      for (const [w, col, al] of [[hot ? 9 : 5, deep, 0.35], [hot ? 4 : 2, main, 0.6], [hot ? 1.6 : 0.8, "#ffffff", 0.9]]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.globalAlpha = v.fade * al * (0.35 + 0.65 * grab); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (grab === 1) { const R = ROCK_SIZES[r.size] / 2; evGlow(r.x, r.y + TOP, R + (hot ? 14 : 8), [[0, rgba(main, 0)], [R / (R + 14), rgba(main, 0.05)], [0.8, rgba(hot ? pale : main, hot ? 0.6 : 0.3)], [1, rgba(deep, 0)]], v.fade, true); }
    }
  },

  // ---------- the crust ----------
  // k: 0..1 through the warning before a magnetic burst: a dark crust swells over the star and white-hot cracks split it
  drawCrust(v, k) {
    const [deep, main] = v.stage.colors, R = 4 + 6 * Math.min(1, k * 1.6), x = v.x, y = v.y + TOP, a = v.fade;
    evGlow(x, y, R * 3, [[0, rgba(main, 0.7)], [0.4, rgba(deep, 0.35)], [1, rgba(deep, 0)]], a * k, true);
    ctx.globalAlpha = a; ctx.fillStyle = "#1c0a2e"; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {                    // each crack: three jagged steps from the middle to (then past) the rim
      const a0 = i / 7 * Math.PI * 2 + v.roll * 0.05, len = R * (0.3 + 0.75 * k) * (1 + (i % 3) * 0.12);
      ctx.moveTo(x, y);
      for (let j = 1; j <= 3; j++) { const an = a0 + Math.sin(i * 5.1 + j * 2.7) * 0.45, r = len * j / 3; ctx.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); }
    }
    for (const [w, col, al] of [[1.9, main, 0.6], [0.5 + 0.5 * k, "#ffffff", 1]]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.globalAlpha = a * al * (0.4 + 0.6 * k); ctx.stroke(); }
    ctx.globalAlpha = 1;
  },
};
