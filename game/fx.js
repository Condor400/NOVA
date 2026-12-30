"use strict";
/* NOVA: shared visual effects
   Explosions (blast), screen shake, the soft glow under bright things, and the sky (star layers and
   the sector's nebula). Looks only: nothing here changes how the game plays. Tuned in CFG.graphics. */
const GFX = CFG.graphics;

// ---------- explosions ----------
// a spark's colors over its life: a hot start, its own color, then dark
const fadeRamps = new Map();
function fadeRamp(col) {
  let r = fadeRamps.get(col);
  if (!r) fadeRamps.set(col, r = [mixHex(col, "#ffffff", 0.6), mixHex(col, "#ffffff", 0.2), col, col, mixHex(col, "#000000", 0.4), mixHex(col, "#000000", 0.7)]);
  return r;
}
const FIRE_RAMP = ["#ffffff", "#ffe9a8", "#ffc04a", "#f07a20", "#8a3414", "#3c160a"];
// something breaks apart at (x, y): a flash, chunks of it in its own colors, cooling sparks and, from
// r = 20 up, a shock ring. r: about its radius in px. shake: how hard the screen shakes (px, 0 = not at all)
function blast(x, y, r, cols, shake = 0) {
  const B = GFX.blasts;
  if (shake) addShake(shake);
  if (!(B > 0)) return;
  particles.push({ x, y, vx: 0, vy: 0, life: 0.13, max: 0.13, color: cols[0], flash: Math.max(3, r * 0.8) });
  for (let k = Math.min(18, Math.round(r * 0.7 * B)); k > 0; k--) {
    const a = rnd(0, Math.PI * 2), v = rnd(15, 40) + r * rnd(0.5, 2.5), life = rnd(0.4, 0.9);
    particles.push({ x: x + Math.cos(a) * r * 0.3, y: y + Math.sin(a) * r * 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life,
      drag: 1.2, size: r > 9 && k % 3 === 0 ? 3 : 2, color: cols[k % cols.length] });
  }
  for (let k = Math.min(26, Math.round(r * B)); k > 0; k--) {
    const a = rnd(0, Math.PI * 2), v = rnd(50, 120) + r * 3, life = rnd(0.25, 0.6);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, drag: 4, color: "#ffc04a", ramp: FIRE_RAMP });
  }
  if (r >= 20) blastRings.push({ x, y, t: 0, life: 0.3, r: r * 1.5, col: cols[0] });
}
// one particle with a lifespan (max): it cools along its ramp, and chunks shrink as they go
function drawFading(q, lens) {
  const k = clamp(1 - q.life / q.max, 0, 0.999), ramp = q.ramp || (q.ramp = fadeRamp(q.color)), col = ramp[Math.floor(k * ramp.length)];
  if (q.flash) {                                     // the flash: a white disc that collapses inside its own light
    const r = Math.max(1, Math.round(q.flash * (1 - k * 0.7))), x = Math.round(q.x), y = Math.round(q.y) + TOP;
    ctx.globalCompositeOperation = "lighter";
    glowAt(q.x, q.y, q.flash * 2.4, q.color, 1 - k * 0.6);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    ctx.fillStyle = k < 0.5 ? "#ffffff" : ramp[1];
    if (FINE > 1) { fineDisc(q.x, q.y, q.flash * (1 - k * 0.7), ctx.fillStyle); return; }
    for (let j = -r; j <= r; j++) { const w = Math.floor(Math.sqrt(r * r - j * j + 0.5)); ctx.fillRect(x - w, y + j, w * 2 + 1, 1); }
    return;
  }
  if (lens) { drawLensed(q.x, q.y, col, NFX.lens.particles); return; }
  ctx.fillStyle = col;
  if (FINE > 1) { const s = Math.max(0.34, (q.size > 1 ? q.size : 1) * (1.25 - k)); pip(q.x + 0.5 - s / 2, q.y + 0.5 - s / 2 + TOP, s); return; }
  const s = q.size > 1 ? Math.max(1, Math.round(q.size * (1.25 - k))) : 1;
  ctx.fillRect(Math.round(q.x - (s - 1) / 2), Math.round(q.y - (s - 1) / 2) + TOP, s, s);
}

// ---------- screen shake ----------
const shake = { amp: 0, x: 0, y: 0, t: 0 };
const calmScreen = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };   // the device's Reduce Motion setting
function addShake(px) { if (!calmScreen.matches) shake.amp = Math.min(4, Math.max(shake.amp, px * GFX.shake)); }
function updateShake(dt) {
  if (shake.amp <= 0) return;
  shake.amp -= dt * 7; shake.t -= dt;
  if (shake.amp <= 0.3) { shake.amp = shake.x = shake.y = 0; return; }
  if (shake.t <= 0) { shake.t = 1 / 30; shake.x = Math.round(rnd(-1, 1) * shake.amp); shake.y = Math.round(rnd(-1, 1) * shake.amp); }
}

// ---------- glow ----------
// a soft round halo, painted once per color and size
const glowCache = new Map();
function glowSprite(col, r) {
  const k = col + r;
  let c = glowCache.get(k);
  if (c) return c;
  if (glowCache.size > 300) glowCache.clear();
  c = document.createElement("canvas"); c.width = c.height = r * 2 * FINE;
  const g = c.getContext("2d");
  g.scale(FINE, FINE);
  const f = g.createRadialGradient(r, r, 0, r, r, r);
  for (const [o, a] of [[0, 0.75], [0.25, 0.42], [0.55, 0.13], [1, 0]]) f.addColorStop(o, rgba(col, a));
  g.fillStyle = f; g.fillRect(0, 0, r * 2, r * 2);
  glowCache.set(k, c);
  return c;
}
// (the caller sets "lighter" and puts globalAlpha back)
function glowAt(x, y, r, col, a) {
  r = Math.round(r);
  if (a <= 0.02 || r < 1 || typeof col !== "string" || col[0] !== "#") return;
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(glowSprite(col, r), snap(x) - r, snap(y) - r + TOP, r * 2, r * 2);
}
// the halos of everything bright, under the things themselves and over the meteors, which catch the light
function drawGlows(p) {
  const G = GFX.glow;
  if (!(G > 0) || state === "title") return;
  ctx.globalCompositeOperation = "lighter";
  for (const g of gems) if (g.life >= 1.5) glowAt(g.x, g.y, g.crate || g.core ? 13 : 10, g.crate ? "#ffd23a" : g.core ? CORE_COL : p.gem, G * 0.7);
  for (const e of raiders) {                         // alien cores, brighter on the hive's heartbeat
    if (e.age < RAID.safeSecs) continue;
    glowAt(e.x, e.escort ? e.y : wrapY(e.y), enemyRadius(e) * 2.2, raiderCol(e.kind), G * (0.4 + hivePulse * 0.4));
  }
  for (const f of flitters) if (f.age >= FLIT_SAFE) glowAt(f.x, f.y, 6, ENEMY_COL.flitter[0], G * 0.5);
  for (const g of alphaList()) if (!(g.cloak > 0.1) && !g.jump) glowAt(g.x, g.y, g.D.r * 2, ENEMY_COL[g.kind][0], G * (0.4 + hivePulse * 0.3));
  for (const g of alphaList()) if (g.im) for (const m of g.im) if (m.on) glowAt(m.x, m.y, g.D.r * 2, ENEMY_COL[g.kind][0], G * (0.4 + hivePulse * 0.3));   // holograms glow like the real one
  if (boss && !boss.ghost && !(boss.warp > 0)) glowAt(boss.x, boss.y, 34, (ENEMY_COL[boss.kind] || ENEMY_COL.boss)[0], G * (0.35 + hivePulse * 0.35));
  for (const c of comets) if (!(c.warn > 0)) {
    const f = c.look === "sun" ? cometTail(c.x, c.y).flare : 0;   // a comet flaring near a sun
    glowAt(c.x, c.y, 16 + 14 * f, c.courier ? ENEMY_COL.courier[0] : c.ore ? c.cols[3] : c.look === "shard" ? "#cfe4ff" : c.look === "torn" ? "#ffb060" : "#ffcf9a", G * (c.look === "shard" || c.look === "torn" ? 1 : 0.7 + 0.5 * f));
  }
  for (const s of shots) {
    if (s.nvFx) continue;                            // the Nova Bolt has its own light
    const L = LOOKS[s.look] || LOOKS.bolt;
    glowAt(s.x, s.y, s.c ? 11 : 7, colorOf(L.glow || L.mid || L.trail || L.head, p), G * 0.8);
  }
  if (ship && ship.alive && state === "play" && ship.warping <= 0 && kineticReady(sigGun())) {   // at top speed: the loaded HOT ROUNDS burn on their racks, or a single one under the frame
    const n = sigStack(), loaded = sigLoaded();
    for (let k = 0; k < n; k++) if ((k - rackNext + n) % n < loaded) { const q = rackAt(ship, n > 1 ? k : -1); glowAt(q.x, q.y, 9, "#ffb43a", 0.75 + 0.25 * Math.sin(time * 30 + k * 2)); }
  }
  for (const s of seekers) if (!(s.wait > 0)) glowAt(s.x, s.y, 7, p.gem, G * 0.7);
  for (const s of eshots) glowAt(s.x, s.y, 7 + (s.big || 0) * 3, s.barb ? (ENEMY_COL[s.col] || ENEMY_COL.boss)[0] : raiderCol(s.k), G * 0.8);
  if (ship && ship.alive && state === "play" && ship.warping <= 0) {
    if (ship.thrust > 0) glowAt(ship.x - Math.sin(ship.a) * 9, ship.y + Math.cos(ship.a) * 9, 13, PLAYER_COL, G * (0.3 + 0.5 * ship.thrust) * holeScale());
    orbiters.forEach((o, i) => { const q = orbPos(i); glowAt(q.x, q.y, 6, PLAYER_COL, G * 0.4 * holeScale()); });
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
}

// ---------- the sky ----------
// sky: how far you have flown; every layer slides against it by its own drift, so near stars pass faster
const sky = { x: 0, y: 0 };
const skyMod = (v, n) => { const m = Math.floor(v) % n; return m < 0 ? m + n : m; };
const skyAt = (v, n) => FINE > 1 ? skyMod(v * FINE, n * FINE) / FINE : skyMod(v, n);      // the same in the field's own steps
function updateSky(dt) {
  const f = ship && ship.alive && state === "play";
  sky.x += (GFX.idleDrift + (f ? ship.vx : 0)) * dt; sky.y += (f ? ship.vy : 0) * dt;
}
const scaleHex = (c, k) => "#" + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("");
// the sector's nebula: two colors (palettes[].nebula, richer toward the act's boss: PALETTE.actDepth) through tiling noise, dithered into a few dark bands.
// Painted once per sector and size, and kept on the sector's star list.
function nebulaFor(list, p) {
  if (list.neb && list.nebKey === p.id && list.neb.width === FW && list.neb.height === PH) return list.neb;
  const STEP = 8, gw = Math.ceil(FW / STEP) + 1, gh = Math.ceil(PH / STEP) + 1, LV = 6, HU = 4;
  const field = base => {                            // smooth noise from 0 to 1 at every STEP px, the same at opposite edges
    const out = new Float32Array(gw * gh), r = PH / FW;
    let amp = 0.55;
    for (let o = 0; o < 3; o++, amp *= 0.5) {
      const nx = base << o, ny = Math.max(2, Math.round(nx * r)), v = Float32Array.from({ length: nx * ny }, () => Math.random());
      for (let j = 0; j < gh; j++) {
        const fy = j * STEP / PH * ny, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = (y0 % ny) * nx, b = ((y0 + 1) % ny) * nx;
        for (let i = 0; i < gw; i++) {
          const fx = i * STEP / FW * nx, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), c = x0 % nx, d = (x0 + 1) % nx;
          out[j * gw + i] += amp * ((v[a + c] * (1 - sx) + v[a + d] * sx) * (1 - sy) + (v[b + c] * (1 - sx) + v[b + d] * sx) * sy);
        }
      }
    }
    // stretched to the full 0..1, so no sector comes out nearly empty
    let lo = Infinity, hi = -Infinity;
    for (const n of out) { if (n < lo) lo = n; if (n > hi) hi = n; }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
    return out;
  };
  const dens = field(3), hue = field(2), lut = [], rich = state === "title" ? 1 : PALETTE.actDepth[actStep(wave)] || 1, [ca, cb] = (p.nebula || PALETTES[0].nebula).map(c => scaleHex(c, rich));
  for (let h = 0; h < HU; h++) for (let l = 0; l <= LV; l++) {
    const n = parseInt(mixHex("#000000", mixHex(ca, cb, h / (HU - 1)), Math.min(1, l / LV * GFX.nebula)).slice(1), 16);
    lut.push([n >> 16, (n >> 8) & 255, n & 255]);
  }
  const c = document.createElement("canvas"); c.width = FW; c.height = PH;
  const g = c.getContext("2d"), img = g.createImageData(FW, PH), D = img.data;
  const at = (f, i, tx, ty) => (f[i] * (1 - tx) + f[i + 1] * tx) * (1 - ty) + (f[i + gw] * (1 - tx) + f[i + gw + 1] * tx) * ty;
  for (let y = 0, q = 0; y < PH; y++) {
    const j = Math.floor(y / STEP), ty = y / STEP - j;
    for (let x = 0; x < FW; x++, q += 4) {
      const i = Math.floor(x / STEP), tx = x / STEP - i, n = j * gw + i, b = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const l = Math.floor(clamp((at(dens, n, tx, ty) - 0.32) * 1.5, 0, 1) * (LV - 0.01) + b), h = Math.floor(clamp((at(hue, n, tx, ty) - 0.25) * 2, 0, 1) * (HU - 1.01) + b);
      const k = lut[h * (LV + 1) + l];
      D[q] = k[0]; D[q + 1] = k[1]; D[q + 2] = k[2]; D[q + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  list.neb = c; list.nebKey = p.id;
  return c;
}
// a sector's nebula over the whole field, shifted by (ox, oy) px; it tiles, so it has no edge
function drawNebula(list, p, ox, oy, a = 1) {
  if (!(GFX.nebula > 0)) return;
  const c = nebulaFor(list, p), sx = skyMod(Math.floor(sky.x * GFX.nebulaDrift - ox), FW), sy = skyMod(Math.floor(sky.y * GFX.nebulaDrift - oy), PH);
  ctx.globalAlpha = a;
  for (const x of [-sx, FW - sx]) for (const y of [-sy, PH - sy]) ctx.drawImage(c, x, y + TOP, FW, PH);
  ctx.globalAlpha = 1;
}
// the sector change: the old clouds melt into the new ones while both glide along with the slide, more
// slowly than the meteors since they are far away. No seam: each covers the whole field
function drawNebulaSlide() {
  if (slide.hole) { holeSplit(() => drawNebula(slide.old.stars, slide.old.pal, 0, 0), () => drawNebula(stars, pal(), 0, 0)); return; }
  const e = slideEase(), s = slide, x = -s.dx * FW * GFX.nebulaSlide, y = -s.dy * PH * GFX.nebulaSlide;
  drawNebula(s.old.stars, s.old.pal, x * e, y * e);
  drawNebula(stars, pal(), x * (e - 1), y * (e - 1), e);
}
// The soft part of the sky: black, the nebula and the widest glows of the sector's event (their sky(), game/events.js).
// On a fine field it is put together with one dot per game pixel and laid over the field in one smooth copy: nothing in
// it is sharp, and a full-size layer for each part would be the costliest thing in the frame.
let skyLow = null;
function drawSky(p) {
  const parts = () => { if (slide) drawNebulaSlide(); else drawNebula(stars, p, 0, 0); drawRemnantSky(); drawEventSky(); };
  if (FINE === 1) { parts(); return; }
  if (!skyLow) skyLow = document.createElement("canvas").getContext("2d", { alpha: false });
  const c = skyLow.canvas, main = ctx;
  if (c.width !== FW + 1 || c.height !== PH + 1) { c.width = FW + 1; c.height = PH + 1; }     // one spare row and column for the part-pixel shift below
  skyLow.setTransform(1, 0, 0, 1, 0, -TOP); skyLow.imageSmoothingEnabled = false;
  skyLow.globalAlpha = 1; skyLow.globalCompositeOperation = "source-over";
  skyLow.fillStyle = "#000"; skyLow.fillRect(0, TOP, FW + 1, PH + 1);
  ctx = skyLow;
  try { parts(); } finally { ctx = main; }
  const part = v => { v *= GFX.nebulaDrift; return slide ? 0 : Math.floor((v - Math.floor(v)) * FINE) / FINE; };     // the clouds drift in the field's own steps
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(c, -part(sky.x), TOP - part(sky.y), FW + 1, PH + 1);
  ctx.imageSmoothingEnabled = false;
}
