"use strict";
/* NOVA: magnetic extras for the neutron star (EV_TYPES.pulsar in game/events.js runs them)
   CURVED SHOTS (stage.field, wave 22): its field bends every shot sideways, and flips every few seconds.
   TETHERS (stage.tether, wave 24 and the magnetar block of a mission): lightning grabs meteors, swings them round the star and throws them.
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
      if (d < v.coreR) q.life = 0;
    }
  },
  flip(v, F) {
    const m = v.mag; m.way = -m.way; m.t = F.every; m.flash = 1; sfx.pulsarWarn();
  },
  beat(v) { if (v.mag && v.mag.t <= 0) this.flip(v, v.stage.field); },
  // the field: lines out of one pole and into the other, with specks running round them the way shots will turn. It whips out as it flips
  drawField(v) {
    const m = v.mag, F = v.stage.field;
    if (!m) return;
    const soon = m.t < F.warn, way = soon && Math.floor(time * 10) % 2 ? -m.way : m.way, col = this.FIELD_COL[way], a = v.fade, tilt = v.dir * time * 0.15, f = m.flash;
    if (f > 0) evGlow(v.x, v.y + TOP, 60 + 50 * (1 - f), [[0, rgba(col, 0.55)], [0.5, rgba(col, 0.16)], [1, rgba(col, 0)]], a * f, true);
    STARFX.add();
    STARFX.dipole(v.x, v.y, a * (0.8 + 0.2 * f), [col, way > 0 ? "#3a9cff" : "#c04aff"], v.reach * (0.9 + 0.12 * Math.sin(f * Math.PI)), tilt, way * 1.6, 4, 7, 0.34 + 0.4 * f);
    STARFX.done();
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
      if (r) { v.teth.push({ r, ph: "grab", t: T.grab }); sfx.pulsarBeam(); }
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
        const cor = v.stage.corner, to = clamp(q.R, T.orbit[0], Math.min(T.orbit[1], cor ? evShort() * 0.75 : evShort() / 2 - 24));
        if (cor) {                                   // from a corner it swings to and fro over the field, turning back short of the edges
          const m = clamp((ROCK_SIZES[r.size] / 2 + 14) / q.R, 0.1, 0.6), lo = CORNER.lo(v) + m, hi = CORNER.lo(v) + Math.PI / 2 - m;
          q.way = q.a < lo ? 1 : q.a > hi ? -1 : q.way || (q.a < (lo + hi) / 2 ? 1 : -1);
        }
        q.w += clamp((q.way || v.dir) * T.speed / q.R - q.w, -T.spinUp * dt, T.spinUp * dt);
        const most = T.speed / q.R * 1.1; q.w = clamp(q.w, -most, most); q.a += q.w * dt; q.R += clamp(to - q.R, -60 * dt, 60 * dt);
        r.x = wrapX(v.x + Math.cos(q.a) * q.R); r.y = wrapY(v.y + Math.sin(q.a) * q.R);
        r.vx = -Math.sin(q.a) * q.w * q.R; r.vy = Math.cos(q.a) * q.w * q.R;
        if (q.t <= 0) { q.ph = "thrown"; q.t = T.fly; const k = T.throw / (Math.hypot(r.vx, r.vy) || 1); r.vx *= k; r.vy *= k; sfx.cometBlast(); }
      } else if (q.t <= 0) {                         // the throw is spent: it drifts on
        const sp = Math.hypot(r.vx, r.vy); if (sp > T.after) { r.vx *= T.after / sp; r.vy *= T.after / sp; }
        continue;
      }
      r.free = 0.1;                                  // it keeps the tether's speed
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
      if (d < (v.stage.corner ? T.orbit[0] : 30) || d > T.reach || ship && ship.alive && wdist(r.x, r.y, ship.x, ship.y) < T.clear) continue;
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
      const r = q.r, L = Math.hypot(r.x - v.x, r.y - v.y) || 1, tick = Math.floor(time * 18);
      const grab = q.ph === "grab" ? 1 - q.t / T.grab : 1, hot = q.ph === "swing" && q.t < T.warn;
      if (q.ph === "grab" && tick % 3 === 0) continue;
      STARFX.bolt(v.x, v.y, r.x, r.y, Math.min(26, L * 0.16) * -v.dir * grab, grab, v.fade * (0.35 + 0.65 * grab), [pale, "#a8f0ff", main, deep], hot);
      if (grab < 1) continue;
      const R = ROCK_SIZES[r.size] / 2;              // the meteor in its grip: a glow, and arcs crawling over it
      evGlow(r.x, r.y + TOP, R + (hot ? 16 : 10), [[0, rgba(main, 0)], [R / (R + 16), rgba(main, 0.08)], [0.8, rgba(hot ? pale : main, hot ? 0.5 : 0.22)], [1, rgba(deep, 0)]], v.fade, true);
      STARFX.add(); ctx.beginPath();
      for (let i = 0; i < (hot ? 6 : 3); i++) {
        let an = STARFX.hash(i + tick * 0.37) * 6.283;
        for (let j = 0; j < 5; j++) { const d = R + 1 + STARFX.hash(i * 7 + j + tick) * 4, x = r.x + Math.cos(an) * d, y = r.y + Math.sin(an) * d + TOP; if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); an += 0.22; }
      }
      ctx.lineWidth = hot ? 1.4 : 0.9; ctx.strokeStyle = hot ? "#ffffff" : "#a8f0ff"; ctx.globalAlpha = v.fade * 0.9; ctx.stroke(); STARFX.done();
    }
  },

  // ---------- the crust ----------
  // the star's crust as a picture, R0 dots in radius: plates lit from the top left, split along their seams.
  // One for each of 8 steps of the cracking (made when first needed)
  crusts: new Map(),
  crust(colors, step) {
    const key = colors[1] + step, old = this.crusts.get(key);
    if (old) return old;
    const R0 = 36, S = R0 * 2 + 2, c = document.createElement("canvas"), g = c.getContext("2d"), H = STARFX.hash, k = (step + 1) / 8, sites = [];
    c.width = c.height = S;
    for (let i = 0; i < 17; i++) { const r = R0 * Math.sqrt((i + 0.5) / 17), a = i * 2.4 + H(i) * 0.7; sites.push([Math.cos(a) * r, Math.sin(a) * r, H(i + 30)]); }
    const [deep, main, pale] = colors, dot = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x - S / 2 + 0.5, dy = y - S / 2 + 0.5, d = Math.hypot(dx, dy);
      if (d > R0) continue;
      const wx = dx + Math.sin(dy * 0.55) * 1.6, wy = dy + Math.sin(dx * 0.6) * 1.6; let a = 1e9, b = 1e9, id = 0;
      for (let i = 0; i < 17; i++) { const q = Math.hypot(wx - sites[i][0], wy - sites[i][1]); if (q < a) { b = a; a = q; id = i; } else if (q < b) b = q; }
      const seam = (b - a) / 2, z = Math.sqrt(1 - d * d / (R0 * R0)), lit = clamp((-dx * 0.5 - dy * 0.6) / R0 + z * 0.55, 0, 1), open = 0.4 + 2.5 * k - 0.9 * H(id + 60);     // some plates come loose sooner
      if (seam < open * 0.45) dot(x, y, "#ffffff"); else if (seam < open * 0.8) dot(x, y, pale); else if (seam < open * 1.25) dot(x, y, main); else if (seam < open * 1.25 + 1.4 * k) dot(x, y, deep);
      else { const t = 0.35 + 0.65 * lit + (H(x + y * 91) - 0.5) * 0.12 + sites[id][2] * 0.12; dot(x, y, "rgb(" + (74 * t | 0) + "," + (44 * t | 0) + "," + (104 * t | 0) + ")"); }
    }
    this.crusts.set(key, c);
    return c;
  },
  // k: 0..1 through the warning before a magnetic burst: the star swells, and its crust splits along glowing seams
  // body: px of a round star it covers (none: the bright point, which swells)
  drawCrust(v, k, body = 0) {
    const [deep, main, pale] = v.stage.colors, H = STARFX.hash, shake = k > 0.6 ? 0.67 : 0, R = body ? body * (1 + 0.1 * k) : 5 + 7 * Math.min(1, k * 1.6), x = v.x + rnd(-shake, shake), y = v.y + TOP + rnd(-shake, shake), a = v.fade;
    evGlow(x, y, R * (3 + 1.5 * k), [[0, rgba(main, 0.8)], [0.3, rgba(main, 0.45)], [0.5, rgba(deep, 0.25)], [1, rgba(deep, 0)]], a * (0.4 + 0.6 * k), true);
    const img = this.crust(v.stage.colors, Math.min(7, Math.floor(k * 8))), w = img.width * R / 36;
    ctx.globalAlpha = body ? a * Math.min(1, k * 3) : a; ctx.drawImage(img, snap(x - w / 2), snap(y - w / 2), w, w);
    STARFX.add();
    for (let i = 0; i < 110 * k; i++) {              // light and dust jetting out of the cracks
      const q = (H(i) + time * 1.4) % 1, an = (i % 9) / 9 * 6.283 + H(i % 9) * 0.6 + (H(i + 90) - 0.5) * 0.22, r = R + q * R * 2;
      ctx.globalAlpha = a * k * (1 - q); ctx.fillStyle = i % 3 ? q < 0.4 ? pale : main : "#ffffff"; pip(x + Math.cos(an) * r, y + Math.sin(an) * r, q < 0.4 ? 1 : 0.67);
    }
    STARFX.done();
  },
};
