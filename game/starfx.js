"use strict";
/* NOVA: how the dive acts' stars, plasma and lightning are drawn (game/kilonova.js, game/tidal.js, game/magnetar.js)
   Same recipe as the dying suns and the black hole's disk in game/events.js: soft light underneath, and the shape itself made
   of hundreds of small hot specks that boil, stream and cool. Nothing here changes the game, only what it looks like.
   Specks that belong to a shape take their place from hash(), so they flow along it and need no list of their own. */
const STARFX = {
  HUES: {                                            // white-hot to cool: [pale, core, main, deep]
    blue: ["#f2f8ff", "#a8d4ff", "#5a9cff", "#2a3cd8"],
    violet: ["#faf2ff", "#d0b4ff", "#9a6cff", "#4a20c0"],
    gold: ["#fff6d8", "#ffd98a", "#ff9a3a", "#c0301a"],
    neutron: ["#f4fbff", "#a6dcff", "#4f8cff", "#2430c4"],
    rose: ["#fff0ea", "#ffc08a", "#ff5a8c", "#8a0a5a"],
  },
  hash(n) { const z = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return z - Math.floor(z); },
  ramp: (cols, k) => cols[Math.max(0, Math.min(cols.length - 1, Math.floor(k * cols.length)))],
  add() { ctx.globalCompositeOperation = "lighter"; ctx.lineCap = ctx.lineJoin = "round"; },
  done() { ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; },

  // a neutron star, small and fierce: corona, boiling disc, fire looping off it and a dotted magnetic field.
  // R: px of its disc. o: { turn: its field's angle, pull: [angle, 0..1] = stretched toward something, heat: 0..1 brighter }
  star(x, y, a, hue, R, o = {}) {
    const [pale, core, main, deep] = hue, Y = y + TOP, heat = o.heat || 0, turn = o.turn || 0, S = o.pull, fl = 0.92 + 0.08 * Math.sin(time * 19 + x);
    evGlow(x, Y, R * (5 + 2 * heat) + hivePulse * 5, [[0, rgba(core, 0.7)], [0.22, rgba(main, 0.34)], [0.55, rgba(deep, 0.13)], [1, rgba(deep, 0)]], a * fl, true);
    this.dipole(x, y, a * 0.8, [core, main], R * 4.2, turn, 1);
    ctx.save(); ctx.translate(x, Y);
    if (S) { ctx.rotate(S[0]); ctx.translate(R * 0.2 * S[1], 0); ctx.scale(1 + 0.45 * S[1], 1 - 0.12 * S[1]); }
    evGlow(0, 0, R * 1.25, [[0, "#ffffff"], [0.42, pale], [0.74, core], [1, rgba(main, 0)]], a);
    ctx.restore();
    ctx.globalAlpha = a;
    const n = Math.round(R * 2.2);
    for (let i = 0; i < n; i++) {                    // boiling surface
      const an = rnd(0, Math.PI * 2), d = R * Math.sqrt(Math.random()) * 0.95;
      ctx.fillStyle = Math.random() < 0.45 ? "#ffffff" : Math.random() < 0.5 ? core : main; pip(x + Math.cos(an) * d, Y + Math.sin(an) * d, 0.67);
    }
    for (let p = 0; p < 3; p++) {                    // prominences
      const b = time * 0.7 + p * 2.1, r = R * (0.42 + 0.16 * Math.sin(time * 2.3 + p)), cx = x + Math.cos(b) * R, cy = Y + Math.sin(b) * R;
      for (let j = 0; j <= 9; j++) { const an = b - Math.PI / 2 + j / 9 * Math.PI; ctx.fillStyle = j % 3 ? main : pale; pip(cx + Math.cos(an) * r, cy + Math.sin(an) * r, 0.67); }
    }
    ctx.globalAlpha = 1;
  },
  // the lone neutron star (waves 6 and 7): a small, dense ball that whirls on a leaning axis. Its crust is specks fixed to the
  // ball, so they stream across it; two hot caps, off the axis, flash round with every turn, and its rim sheds light.
  // R: px of its disc. o: { roll: how far it has turned, dir: which way, heat: 0..1 brighter, hue: one of HUES (none: neutron) }
  neutron(x, y, a, R, o = {}) {
    const [pale, core, main, deep] = o.hue || this.HUES.neutron, Y = y + TOP, roll = (o.roll || 0) * (o.dir || 1), dir = o.dir || 1, heat = o.heat || 0, lean = 0.42 * dir + 0.06 * Math.sin(time * 0.9);
    const ca = Math.cos(lean), sa = Math.sin(lean), H = this.hash, small = R < 5;
    // a spot on the ball (lat, lon) -> where it shows, and how squarely it faces us (< 0: round the back)
    const at = (lat, lon, r) => { const c = Math.cos(lat), u = Math.sin(lon) * c * r * 1.05, w = -Math.sin(lat) * r * 0.97; return [x + u * ca - w * sa, Y + u * sa + w * ca, Math.cos(lon) * c]; };
    evGlow(x, Y, R * (4.4 + 1.2 * heat), [[0, rgba(core, 0.6)], [0.24, rgba(main, 0.36)], [0.55, rgba(deep, 0.16)], [1, rgba(deep, 0)]], a, true);
    this.add();
    const ring = (from, n) => {                      // light flung off its equator, trailing the turn: the far half first, then the near half
      for (let i = 0; i < n; i++) {
        const k = (H(i + 60) + time * (0.5 + 0.4 * H(i + 160))) % 1, an = H(i + 260) * 6.283 + roll * 0.5 - dir * k * 2.2, s = Math.cos(an);
        if (s > 0 !== from) continue;
        const r = R * (1.15 + 1.5 * k), u = Math.sin(an) * r, w = s * r * 0.3;
        ctx.globalAlpha = a * (from ? 0.9 : 0.5) * (1 - k); ctx.fillStyle = i % 5 ? this.ramp([core, main, deep], k) : "#ffffff";
        pip(x + u * ca - w * sa, Y + u * sa + w * ca, k < 0.35 ? 1 : 0.67);
      }
    };
    ring(false, small ? 24 : 110);
    for (const s of [1, -1]) for (let i = 0; i < (small ? 5 : 26); i++) {      // a wisp streaming off each pole
      const k = (H(i + 400) + time * 1.1) % 1, d = R * (0.9 + 1.7 * k), w = (H(i + 500) - 0.5) * R * (0.25 + 0.9 * k);
      ctx.globalAlpha = a * 0.7 * (1 - k); ctx.fillStyle = this.ramp([pale, core, main], k); pip(x + w * ca + s * d * sa, Y + w * sa - s * d * ca, 0.67);
    }
    this.done();
    ctx.save(); ctx.translate(x, Y); ctx.rotate(lean); ctx.scale(1.05, 0.97);     // the ball: it bulges a little at the waist, and its rim is bluer than its face
    evGlow(0, 0, R * 1.12, [[0, "#e6f5ff"], [0.4, core], [0.78, main], [0.88, rgba(main, 0.75)], [1, rgba(main, 0)]], a);
    ctx.restore();
    for (let i = 0, n = small ? 26 : Math.min(900, Math.round(R * R * 5)); i < n; i++) {
      const lat = Math.asin(H(i + 900) * 1.9 - 0.95), [px, py, f] = at(lat, H(i + 1300) * 6.283 + roll, R * 0.97), band = Math.sin(lat * 7 + H(i) * 1.4);
      if (f < 0.08) continue;
      ctx.globalAlpha = a * Math.min(1, 0.25 + f); ctx.fillStyle = band > 0.35 ? (i % 3 ? "#ffffff" : pale) : band > -0.35 ? core : i % 2 ? main : deep;
      pip(px, py, R > 14 ? 1 : 0.67);
    }
    for (const s of [1, -1]) {                       // the hot caps at its magnetic poles
      const [px, py, f] = at(0.62 * s, roll + (s > 0 ? 0 : Math.PI), R * 0.9);
      if (f > 0) evGlow(px, py, R * (0.4 + 0.45 * f), [[0, "#ffffff"], [0.3, "rgba(255,220,250,0.75)"], [1, "rgba(200,140,255,0)"]], a * Math.min(1, f * 1.6), true);
    }
    this.add(); ring(true, small ? 24 : 110); this.done();
  },
  // dust falling in on three arms, wound round by the spin: soft light under a stream of specks that heat up as they near the star.
  // ang: how far the arms have turned. light: false leaves out the soft light (arms too long for it to run together)
  inflow(x, y, a, cols, r0, r1, ang, dir, light = true) {
    const Y = y + TOP, arm = (s, r) => ang * dir + s * 2.094 - dir * 2.3 * Math.log(r / r0);
    this.add();
    if (light) for (let s = 0; s < 3; s++) for (let j = 0; j < 9; j++) {
      const k = j / 9, r = r0 * Math.pow(r1 / r0, 0.25 + 0.7 * k), an = arm(s, r);
      evGlow(x + Math.cos(an) * r, Y + Math.sin(an) * r, 7 + 20 * k, [[0, rgba(cols[2], 0.2)], [1, rgba(cols[3], 0)]], a * (1 - 0.75 * k), true);
    }
    this.add();
    for (let i = 0; i < 420; i++) {
      const k = 1 - (this.hash(i + 30) + time * (0.1 + 0.07 * this.hash(i + 830))) % 1, r = r0 * Math.pow(r1 / r0, 0.12 + 0.88 * Math.pow(k, 0.8)), off = this.hash(i + 1630) - 0.5;
      const an = arm(i % 3, r) + off * Math.abs(off) * 3.2;
      ctx.globalAlpha = a * Math.min(1, (1 - k) * 5) * (0.95 - 0.6 * k) * (0.6 + 0.4 * this.hash(i + Math.floor(time * 6))); ctx.fillStyle = i % 9 ? this.ramp(cols, 0.12 + k * 0.85) : "#ffffff";
      pip(x + Math.cos(an) * r, Y + Math.sin(an) * r, k < 0.55 ? 1 : 0.67);
    }
    this.done();
  },
  // magnetic field lines out of one pole and into the other, both sides, as specks running along them. way: which way they run
  dipole(x, y, a, cols, L, turn, way, shells = 2, gap = 3.4, line = 0) {
    const ca = Math.cos(turn), sa = Math.sin(turn);
    for (let s = 1; s <= shells; s++) {
      const l = L * s / shells, n = Math.max(6, Math.round(l * 1.9 / gap)), at = t => { const q = Math.sin(t), r = l * q * q; return [r * Math.cos(t), r * q]; };
      for (const side of [1, -1]) {
        if (line) {
          ctx.globalAlpha = a * line; ctx.strokeStyle = cols[0]; ctx.beginPath();
          for (let i = 0; i <= 40; i++) { const [u, w] = at(0.12 + (Math.PI - 0.24) * i / 40); ctx.lineTo(x + u * ca - w * side * sa, y + u * sa + w * side * ca + TOP); }
          ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = a * line * 0.35; ctx.lineWidth = 4; ctx.stroke();
        }
        for (let i = 0; i < n; i++) {
          const k = ((i + time * way * side * 5) / n % 1 + 1) % 1, [u, w] = at(0.12 + (Math.PI - 0.24) * k), hot = i % 4 === 0;
          ctx.globalAlpha = a * (hot ? 0.95 : 0.5) * (1.1 - 0.35 * s / shells); ctx.fillStyle = hot ? "#ffffff" : cols[i % 2];
          pip(x + u * ca - w * side * sa, y + u * sa + w * side * ca + TOP, line ? hot ? 1.67 : 1 : 0.67);
        }
      }
    }
    ctx.globalAlpha = 1;
  },
  // a disk of specks on a slanted orbit, like the black hole's. front: the half on our side
  disk(x, y, a, cols, r0, r1, n, dir, tilt, front) {
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    this.add();
    for (let i = 0; i < n; i++) {
      const k = Math.pow(this.hash(i), 1.5), r = r0 + (r1 - r0) * k, an = this.hash(i + 500) * 6.283 + dir * time * 5 / Math.pow(1 + 3 * k, 1.5), s = Math.sin(an);
      if (s > 0 !== front) continue;
      const lx = Math.cos(an) * r, ly = s * r * 0.36;
      ctx.globalAlpha = a * (front ? 1 : 0.65) * (1 - 0.5 * k); ctx.fillStyle = i % 11 ? this.ramp(cols, 0.15 + k) : "#ffffff";
      pip(x + lx * ct - ly * st, y + lx * st + ly * ct + TOP, k < 0.12 ? 1.33 : 0.67 + 0.33 * (i % 2));
    }
    this.done();
  },
  // a star's wake round its orbit: specks shed behind it that spread and cool. flat: the orbit's height over its width (1 = a circle)
  wake(cx, cy, r, ang, dir, a, hue, len, seed, flat = 1) {
    this.add();
    ctx.save(); ctx.translate(cx, cy + TOP); ctx.scale(1, flat);
    ctx.lineCap = "butt";
    for (let j = 0; j < 12; j++) {                   // the soft light under them
      const k = 1 - j / 12, a0 = ang - dir * len * 0.7 * j / 12, a1 = a0 - dir * len * 0.7 / 12, w = 4 + 8 * k;
      ctx.globalAlpha = a * 0.55 * k * k; this.soft(0, 0, r - w, r + w, [[0, rgba(hue[3], 0)], [0.5, rgba(hue[2], 1)], [1, rgba(hue[3], 0)]], Math.min(a0, a1), Math.max(a0, a1));
    }
    ctx.restore();
    for (let i = 0; i < 170; i++) {
      const k = (this.hash(i + seed) + time * (0.18 + 0.1 * this.hash(i + seed + 200))) % 1, an = ang - dir * k * len, w = (this.hash(i + seed + 400) - 0.5) * (8 + 20 * k), R = r + w;
      ctx.globalAlpha = a * (1 - k) * 0.95; ctx.fillStyle = i % 6 ? this.ramp(hue, k * 1.15) : "#ffffff";
      pip(cx + Math.cos(an) * R, cy + Math.sin(an) * R * flat + TOP, k < 0.25 ? 1.33 : k < 0.6 ? 1 : 0.67);
    }
    this.done();
  },
  // two arms of light winding out from a pair at angle ang, r0 px out, to r1
  arms(cx, cy, r0, r1, ang, dir, a, cols) {
    this.add();
    for (let s = 0; s < 2; s++) for (let j = 0; j < 46; j++) {
      const k = ((j + time * 6) / 46) % 1, r = r0 + (r1 - r0) * k, an = ang + s * Math.PI - dir * 4.4 * Math.pow(k, 0.8) + (this.hash(j + s * 60) - 0.5) * 0.12;
      ctx.globalAlpha = a * Math.sin(Math.PI * Math.min(1, k * 4 + 0.1) / 2) * (1 - k); ctx.fillStyle = this.ramp(cols, k);
      pip(cx + Math.cos(an) * r, cy + Math.sin(an) * r + TOP, j % 5 ? 1 : 1.33);
    }
    this.done();
  },
  // a ripple in space: a soft swell under a shimmering dotted crest, brighter in four quarters that turn as it runs out
  ripple(q, a) {
    const y = q.y + TOP, n = Math.round(clamp(q.r * 1.1, 24, 300)), t = time * 2;
    this.add();
    ctx.lineCap = "butt"; ctx.globalAlpha = a;
    this.soft(q.x, y, q.r - 18, q.r + 8, [[0, "rgba(60,40,200,0)"], [0.5, "rgba(70,70,230,0.2)"], [0.75, "rgba(120,170,255,0.42)"], [1, "rgba(90,120,255,0)"]]);
    for (let i = 0; i < n; i++) {
      const an = i / n * Math.PI * 2, hot = 0.5 + 0.5 * Math.sin(an * 4 + t), c = Math.cos(an), s = Math.sin(an), r = q.r + (this.hash(i + 77) - 0.5) * 4 + Math.sin(an * 8 - t * 3) * 1.2;
      ctx.globalAlpha = a * (0.15 + 0.85 * hot) * (0.4 + 0.6 * this.hash(i + Math.floor(time * 8))); ctx.fillStyle = hot > 0.6 ? "#ffffff" : "#a8c8ff"; pip(q.x + c * r, y + s * r, hot > 0.6 ? 1.33 : 1);
      if (i % 2) { const r2 = q.r - 5 - 6 * this.hash(i); if (r2 > 0) { ctx.globalAlpha = a * 0.5 * hot; ctx.fillStyle = "#9a7cff"; pip(q.x + c * r2, y + s * r2, 0.67); } }
    }
    this.done();
  },
  // a ring with soft edges, from r0 to r1 px out: stops = [[0..1 across it, css color], ...]. Set ctx.globalAlpha first
  soft(x, y, r0, r1, stops, a0 = 0, a1 = Math.PI * 2) {
    const lo = Math.max(0, r0);
    if (r1 <= lo) return;
    const g = ctx.createRadialGradient(x, y, lo, x, y, r1);
    for (const [o, c] of stops) { const q = (r0 + (r1 - r0) * o - lo) / (r1 - lo); if (q >= 0) g.addColorStop(Math.min(1, q), c); }      // rounding can put the last stop a hair past 1, which throws
    ctx.strokeStyle = g; ctx.lineWidth = r1 - lo; ctx.beginPath(); ctx.arc(x, y, (lo + r1) / 2, a0, a1); ctx.stroke();
  },
  // a front of fire running out, r px from (x, y): white-hot edge, molten gold and crimson behind it, torn into fingers that trail inward
  fire(x, y, r, a) {
    const n = Math.round(clamp(r * 0.9, 40, 220)), hue = this.HUES.gold;
    this.add(); ctx.lineCap = "butt"; ctx.globalAlpha = a;
    this.soft(x, y, r - 64, r + 3, [[0, "rgba(90,26,122,0)"], [0.3, "rgba(150,30,90,0.2)"], [0.6, "rgba(224,60,26,0.42)"], [0.82, "rgba(255,140,40,0.7)"], [0.94, "rgba(255,226,150,0.95)"], [0.965, "#ffffff"], [1, "rgba(255,200,120,0)"]]);
    for (const [col, al, w, k] of [["#c0301a", 0.35, 2.4, 1], ["#ff9a3a", 0.5, 1.4, 0.7], ["#fff0c0", 0.7, 0.8, 0.4]]) {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const an = (i + this.hash(i)) / n * Math.PI * 2, l = (12 + 46 * Math.pow(this.hash(i + 300), 2)) * k * (0.8 + 0.2 * Math.sin(time * 11 + i)), r1 = r - 3, r0 = Math.max(0, r1 - l), c = Math.cos(an), s = Math.sin(an), b = (this.hash(i + 900) - 0.5) * 0.05;
        ctx.moveTo(x + c * r1, y + s * r1); ctx.lineTo(x + Math.cos(an + b) * r0, y + Math.sin(an + b) * r0);
      }
      ctx.lineWidth = w; ctx.strokeStyle = col; ctx.globalAlpha = a * al; ctx.stroke();
    }
    for (let i = 0; i < n * 2; i++) {                // sparks in the fire, and a few thrown ahead of it
      const an = this.hash(i + 40) * 6.283, d = i % 9 ? Math.pow(this.hash(i + 600), 1.3) * 66 : -this.hash(i + 600) * 7, q = r - d;
      if (q <= 0) continue;
      ctx.globalAlpha = a * (1 - Math.abs(d) / 72) * rnd(0.5, 1); ctx.fillStyle = this.ramp(hue, Math.abs(d) / 66); pip(x + Math.cos(an) * q, y + Math.sin(an) * q, d < 20 ? 1.33 : 1);
    }
    this.done();
  },
  // lightning from (x0, y0) to (x1, y1), bowed sideways by bow px, with forks. k: how much of it has grown
  bolt(x0, y0, x1, y1, bow, k, a, cols, hot) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, tick = Math.floor(time * 20), n = Math.max(6, Math.round(L / 9)), P = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n * k, pin = Math.min(1, i / 2, (n - i) / 2), h = Math.sin(t * Math.PI) * bow + ((this.hash(i + tick * 7.7) * 2 - 1) * 4 + (this.hash((i >> 2) + tick * 3.1) * 2 - 1) * 5) * pin;
      P.push([x0 + dx * t + nx * h, y0 + dy * t + ny * h + TOP]);
    }
    this.add();
    ctx.beginPath(); for (const p of P) ctx.lineTo(p[0], p[1]);
    for (const [w, col, al] of [[hot ? 12 : 8, cols[3], 0.3], [hot ? 4.5 : 2.6, cols[2], 0.5], [hot ? 1.8 : 1, "#ffffff", 0.95]]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.globalAlpha = a * al; ctx.stroke(); }
    ctx.beginPath();                                 // forks that reach out and die
    for (let f = 0; f < (hot ? 7 : 4); f++) {
      const p = P[1 + Math.floor(this.hash(f + tick * 1.7) * (n - 1))], side = this.hash(f + tick) < 0.5 ? 1 : -1; let [x, y] = p, an = Math.atan2(dy, dx) + side * 0.8;
      ctx.moveTo(x, y);
      for (let j = 0; j < 3; j++) { an += (this.hash(f * 5 + j + tick) - 0.5) * 1.3; const s = 3 + 5 * this.hash(f + j * 3 + tick); x += Math.cos(an) * s; y += Math.sin(an) * s; ctx.lineTo(x, y); }
    }
    ctx.lineWidth = 0.8; ctx.strokeStyle = cols[1]; ctx.globalAlpha = a * 0.75; ctx.stroke();
    for (let i = 0; i < n * 1.5; i++) {              // sparks shaken off it
      const p = P[Math.floor(Math.random() * P.length)]; ctx.globalAlpha = a * rnd(0.3, 1); ctx.fillStyle = Math.random() < 0.4 ? "#ffffff" : cols[1]; pip(p[0] + rnd(-6, 6), p[1] + rnd(-6, 6), 0.67);
    }
    this.done();
  },
};
