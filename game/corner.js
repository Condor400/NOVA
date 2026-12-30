"use strict";
/* NOVA: what a star fires into the field
   The red giant throws its embers from its corner (waves 7 to 9, `attack` in AREAS.events.supernova.stages), and the small neutron star of Nova
   Prime's missions its flares from wherever it drifts (CFG.pulsar.blocks). The black hole of Harbinger's missions throws meteors, plasma and flares from
   its corner (AREAS.events.blackhole.blocks). By kind:
     fan     rows of glowing shards or embers spread over the whole field, each row in the gaps of the one before
     stream  the hole spits a stream of plasma that sweeps across your ship
     flares  a neutron star's or quasar's giant flare: a few narrow wedges, one after the other, each marked where your ship was
     hurl    the hole slings hot meteors at your ship
   The pulsar's beams and the quasar's jets are in game/events.js. */

// is the star of event `id` in a corner in sector w? (0 no, 1 its own corner, -1 the other one)
function cornerOf(id, w = wave) {
  const a = starAct(w), E = id === "pulsar" ? PULSAR : id === "blackhole" ? AREAS.events.blackhole : null;
  return E && a && a.event === id ? stageAt(E, a, w).corner || 0 : 0;
}
// inset: px in from both edges
const cornerSpot = (side, inset) => ({ x: (star.side === "left") === (side > 0) ? inset : FW - inset, y: inset });
const holeInset = () => { const I = AREAS.events.blackhole.inset; return clamp(evShort() * I[0], I[1], I[2]); };

const CORNER = {
  start(v, colors) { v.atk = { ph: "off", t: v.stage.attack.first, lanes: [], n: 0 }; v.shards = []; v.wedges = []; v.cols = colors; },
  // the field as the star sees it: from angle lo, a quarter turn
  lo: v => v.x < FW / 2 ? 0 : Math.PI / 2,
  aim: v => Math.atan2(ship.y - v.y, ship.x - v.x),
  // how far through its warning it is, 0..1 (0: none)
  warning: v => v.atk && v.atk.ph === "warn" ? clamp(1 - v.atk.t / v.stage.attack.warn, 0.02, 1) : 0,

  update(v, dt, live) {
    const A = v.stage.attack, q = v.atk;
    if (!A || !q) return;
    if (!live) {                                     // the wave is won: what is still flying fizzles out
      for (const s of v.shards) spark(s.x, s.y, v.cols[1], 4, 30);
      v.shards.length = v.wedges.length = 0; q.ph = "off"; q.t = 99;
      return;
    }
    q.t -= dt;
    if (q.ph === "off" && q.t <= 0 && ship && ship.alive) { q.ph = "warn"; q.t = A.warn; q.n = 0; this[A.kind + "Mark"](v, A, q); sfx.pulsarWarn(); }
    else if (q.ph === "warn" && q.t <= 0) { q.ph = "on"; q.t = 0; addShake(1.5); sfx.cometBlast(); }
    if (q.ph === "on" && q.t <= 0) {
      q.t += this[A.kind](v, A, q);
      if (++q.n >= A.n) { q.ph = "off"; q.t = rnd(A.every[0], A.every[1]); }
    }
    this.fly(v, A, dt);
    if (v.wedges.length) this.burn(v, A, dt);
  },

  // ---------- fan ----------
  fanMark(v, A, q) {
    const lo = this.lo(v), gap = Math.PI / 2 / A.lanes, off = ((this.aim(v) - lo) % gap + gap) % gap;      // one lane runs right through your ship
    q.gap = gap; q.lanes = [];
    for (let i = 0; i < A.lanes; i++) q.lanes.push(lo + off + i * gap);
  },
  fan(v, A, q) {
    for (const a of q.lanes) this.shard(v, a + (q.n % 2) * q.gap / 2, A);
    if (q.n) sfx.cometBlast();
    return A.gap;
  },
  // ---------- stream ----------
  streamMark(v, A, q) { q.way = Math.random() < 0.5 ? 1 : -1; q.a = this.aim(v); q.lanes = [q.a - A.arc / 2, q.a + A.arc / 2]; },
  stream(v, A, q) { this.shard(v, q.a + q.way * A.arc * (q.n / (A.n - 1) - 0.5), A); return A.gap; },

  shard(v, a, A) {
    const c = Math.cos(a), s = Math.sin(a), R = (v.h || v.coreR) + 2;
    v.shards.push({ x: v.x + c * R, y: v.y + s * R, vx: c * A.speed, vy: s * A.speed, sd: Math.random() * 99 });
  },
  // shards fly straight. One costs a shield or your ship, kills aliens (your kills) and burns up medium meteors; bigger ones stop it
  fly(v, A, dt) {
    for (const s of v.shards) {
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.x < -9 || s.x > FW + 9 || s.y < -9 || s.y > PH + 9) { s.gone = true; continue; }
      if (shipFree() && Math.hypot(ship.x - s.x, ship.y - s.y) < A.r + shipR() - 1.5 && evHurt(A.cause)) { s.gone = true; spark(s.x, s.y, v.cols[1], 10, 60); continue; }
      for (let i = rocks.length - 1; i >= 0; i--) {
        const r = rocks[i];
        if (wdist(r.x, r.y, s.x, s.y) > ROCK_SIZES[r.size] / 2 - 1 + A.r) continue;
        spark(s.x, s.y, v.cols[1], 6, 45); s.gone = true;
        if (!isBigRock(r.size)) scoreBreak(i, s.vx * 0.2, s.vy * 0.2, []); else r.flash = 0.05;
        break;
      }
      if (s.gone) continue;
      for (const e of raiders.slice()) if (raiderSafe(e) && !e.boss && wdist(e.x, wrapY(e.y), s.x, s.y) < A.r + enemyRadius(e)) { spark(e.x, wrapY(e.y), v.cols[1], 10, 50); killEnemy(e, true); s.gone = true; break; }
      for (const f of flitters.slice()) if (wdist(f.x, f.y, s.x, s.y) < A.r + 2) killFlitter(f, true);
    }
    if (v.shards.some(s => s.gone)) v.shards = v.shards.filter(s => !s.gone);
  },

  // ---------- flares ----------
  flaresMark(v, A) { this.wedge(v, A, A.warn); },
  // the first wedge was marked with the warning; every later one is marked where your ship is now
  flares(v, A, q) { if (q.n && ship && ship.alive) { this.wedge(v, A, A.warn); sfx.novaTick(); } return A.gap; },
  wedge(v, A, warn) { v.wedges.push({ th: this.aim(v), warn, R: 0 }); },
  burn(v, A, dt) {
    const far = Math.hypot(FW, PH) + 30;
    for (const w of v.wedges) {
      if (w.warn > 0) { w.warn -= dt; if (w.warn <= 0) { w.R = v.h || v.coreR; addShake(1.5); sfx.cometBlast(); } continue; }
      const R0 = w.R; w.R += A.speed * dt;
      const hit = (x, y) => { const d = Math.hypot(x - v.x, y - v.y); return d > R0 && d <= w.R && Math.abs(angTo(w.th, Math.atan2(y - v.y, x - v.x))) < A.arc / 2; };
      const ux = Math.cos(w.th), uy = Math.sin(w.th);
      if (shipFree() && ship.inv <= 0 && !novaShield() && hit(ship.x, ship.y)) {     // like a sun's flare: your shield, or fuel and a shove
        if (guardUp) hurt(A.cause || "magnetar flare");
        else {
          ship.vx += ux * A.push; ship.vy += uy * A.push; ship.fuel = Math.max(0, ship.fuel - S().fuel * A.fuel);
          spark(ship.x, ship.y, v.cols[1], 14, 60); popup(ship.x, ship.y - 10, "FUEL LOST"); shipSfx("hit"); statPower(A.cause || "magnetar flare");
        }
      }
      for (let i = rocks.length - 1; i >= 0; i--) {  // rock is no cover: medium meteors burn up, bigger ones are nudged along
        const r = rocks[i];
        if (!hit(r.x, r.y)) continue;
        if (isBigRock(r.size)) { r.vx += ux * A.rock; r.vy += uy * A.rock; } else scoreBreak(i, ux * 40, uy * 40, []);
      }
      for (const s of eshots) if (hit(s.x, s.y)) s.life = 0;
      for (const f of flitters.slice()) if (hit(f.x, f.y)) killFlitter(f, true);
    }
    v.wedges = v.wedges.filter(w => w.R < far);
  },

  // ---------- hurl ----------
  hurlMark(v, A, q) { const a = this.aim(v); q.lanes = A.sizes.map((_, i) => a + (i - (A.sizes.length - 1) / 2) * A.spread); },
  hurl(v, A, q) {
    const full = rocks.length >= rockTarget() * MET.maxPieces;
    q.lanes.forEach((a, i) => {
      const size = full ? MID : A.sizes[i], c = Math.cos(a), s = Math.sin(a), R = v.h + ROCK_SIZES[size] / 2 + 2, r = makeRock(size, v.x + c * R, v.y + s * R);
      r.vx = c * A.speed; r.vy = s * A.speed; r.hurl = A.fly; rocks.push(r);
      spark(r.x, r.y, "#ffb347", 8, 60);
    });
    v.gulp = 0.35;
    return A.gap || 0;
  },
  // meteors on their way out of the hole: too fast for its pull, and they flatten the aliens in their way (your kills)
  hurled(dt) {
    for (let i = rocks.length - 1; i >= 0; i--) {
      const r = rocks[i];
      if (!(r.hurl > 0)) continue;
      r.hurl -= dt;
      const rad = ROCK_SIZES[r.size] / 2 - 1;
      if (Math.random() < dt * 60) particles.push({ x: r.x + rnd(-rad, rad) * 0.6, y: r.y + rnd(-rad, rad) * 0.6, vx: r.vx * 0.1, vy: r.vy * 0.1, life: 0.45, color: pickN(["#fff3c4", "#ffb347", "#ff6a3a"]) });
      for (const e of raiders.slice()) if (raiderSafe(e) && !e.boss && wdist(e.x, wrapY(e.y), r.x, r.y) < rad + enemyRadius(e)) { spark(e.x, wrapY(e.y), "#ffb347", 12, 60); killEnemy(e, true); }
      for (const f of flitters.slice()) if (wdist(f.x, f.y, r.x, r.y) < rad + 2) killFlitter(f, true);
      if (r.hurl <= 0) breakRock(i, 0, 0, []);       // burnt out: they don't stay on the field
    }
  },

  // ---------- drawing ----------
  // under the meteors: the star's light over the field, and the marked wedges
  back(v) {
    const [deep, main, pale] = v.cols, y = v.y + TOP, A = v.stage.attack;
    if (!v.wedges.length) return;
    const far = Math.hypot(FW, PH), h = A.arc / 2, a = v.fade;
    ctx.save(); ctx.beginPath(); ctx.rect(0, TOP, FW, PH); ctx.clip();
    for (const w of v.wedges) {
      const on = w.warn <= 0, k = on ? 1 : clamp(1 - w.warn / A.warn, 0, 1), r0 = on ? Math.max(0, w.R - 40) : 0;
      ctx.globalAlpha = a * (on ? 0.13 : 0.06 + 0.12 * k * (Math.floor(time * 10) % 2 ? 1 : 0.6)); ctx.fillStyle = main;
      ctx.beginPath(); ctx.arc(v.x, y, far, w.th - h, w.th + h); ctx.arc(v.x, y, r0, w.th + h, w.th - h, true); ctx.closePath(); ctx.fill();
      for (const s of [-h, h]) evLine(v.x + Math.cos(w.th + s) * r0, y + Math.sin(w.th + s) * r0, v.x + Math.cos(w.th + s) * far, y + Math.sin(w.th + s) * far, 1, pale, a * (0.2 + 0.45 * k));
    }
    ctx.restore(); ctx.globalAlpha = 1;
  },
  front(v) {
    const [deep, main, pale] = v.cols, A = v.stage.attack, q = v.atk, k = this.warning(v), a = v.fade, y = v.y + TOP;
    ctx.save(); ctx.beginPath(); ctx.rect(0, TOP, FW, PH); ctx.clip();
    if (k && A.kind !== "flares") {                  // the warning: dashes creep out along every line it will fire down
      const R = (v.h || v.coreR) + 6, L = R + (A.kind === "fan" ? 150 : Math.hypot(FW, PH)) * Math.min(1, k * 1.6);
      ctx.strokeStyle = Math.floor(time * 14) % 2 ? "#ffffff" : main; ctx.lineWidth = 1; ctx.lineCap = "butt"; ctx.setLineDash([3, 5]); ctx.lineDashOffset = -time * 30; ctx.globalAlpha = a * (0.25 + 0.5 * k);
      ctx.beginPath(); for (const n of q.lanes) { ctx.moveTo(v.x + Math.cos(n) * R, y + Math.sin(n) * R); ctx.lineTo(v.x + Math.cos(n) * L, y + Math.sin(n) * L); } ctx.stroke();
      ctx.setLineDash([]);
      evGlow(v.x, y, R * (1.6 + 1.4 * k), [[0, rgba(pale, 0.7)], [0.5, rgba(main, 0.35)], [1, rgba(deep, 0)]], a * k * (v.h ? 0.6 : 0.4), true);
    }
    for (const w of v.wedges) if (w.warn <= 0) {     // the front: a deep swell of light under a crest of hot specks
      const h = A.arc / 2;
      STARFX.add(); ctx.lineCap = "butt"; ctx.globalAlpha = a;
      STARFX.soft(v.x, y, w.R - 46, w.R + 3, [[0, rgba(deep, 0)], [0.5, rgba(deep, 0.4)], [0.82, rgba(main, 0.7)], [0.95, "#ffffff"], [1, rgba(pale, 0)]], w.th - h, w.th + h);
      const n = Math.round(clamp(w.R * A.arc * 0.5, 20, 130));
      for (let i = 0; i < n; i++) {
        const an = w.th + (STARFX.hash(i + 40) - 0.5) * A.arc, d = Math.pow(STARFX.hash(i + 600), 1.4) * 52, r = Math.max(0, w.R - d + rnd(-1, 1));
        ctx.globalAlpha = a * (1 - d / 60) * rnd(0.5, 1); ctx.fillStyle = d < 8 ? "#ffffff" : d < 26 ? pale : main; pip(v.x + Math.cos(an) * r, y + Math.sin(an) * r, d < 16 ? 1.33 : 1);
      }
      STARFX.done();
    }
    if (v.shards.length) {                           // a white-hot lump in a glow, dragging a tail of specks
      for (const s of v.shards) evGlow(s.x, s.y + TOP, A.r * 3.2, [[0, "#ffffff"], [0.22, pale], [0.42, rgba(main, 0.7)], [1, rgba(deep, 0)]], a, true);
      STARFX.add();
      for (const s of v.shards) {
        const l = Math.hypot(s.vx, s.vy), ux = s.vx / l, uy = s.vy / l;
        for (let i = 0; i < 9; i++) {
          const t = (STARFX.hash(i + s.sd) + time * 2.2) % 1, d = A.r + t * 20, o = (STARFX.hash(i * 3 + s.sd) - 0.5) * A.r * 1.8 * (1 - t);
          ctx.globalAlpha = a * (1 - t); ctx.fillStyle = t < 0.3 ? pale : t < 0.65 ? main : deep; pip(s.x - ux * d - uy * o, s.y - uy * d + ux * o + TOP, t < 0.4 ? 1.33 : 1);
        }
      }
      STARFX.done();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  },
};
