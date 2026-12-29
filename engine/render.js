"use strict";
/* =====================================================================
   NOVA ENGINE — RENDERING
   Colors, cached pixel sprites (enemies, the ship at CFG.shipHeadings headings and
   spinning meteors), the game's text and drawing across the wrap.
   ===================================================================== */
// ---------- colors (see PALETTE in data/palette.js) ----------
const PALETTES = PALETTE.palettes;
PALETTES.forEach((p, i) => p.id = i);
const PLAYER_COL = PALETTE.colors.player, VIOLET = PALETTE.colors.violet;
const ENEMY_COL = PALETTE.colors.enemy;
const STAR_COLOR = PALETTES[0].star;              // wave 1 background stars, kept every wave
// a config color: "#rrggbb", "player", "violet", "pal.<key>" or "enemy.<id>[.dark|.hi|.deep]"
const ENEMY_SHADE = { dark: 1, hi: 2, deep: 3 };
function colorOf(token, p) {
  if (typeof token !== "string" || token[0] === "#") return token;
  if (token === "player") return PLAYER_COL;
  if (token === "violet") return VIOLET;
  if (token.startsWith("pal.")) return (p || PALETTES[0])[token.slice(4)];
  if (token.startsWith("enemy.")) { const [, id, shade] = token.split("."), c = ENEMY_COL[id] || ENEMY_COL.manta; return c[ENEMY_SHADE[shade] || 0] || c[0]; }
  warnOnce("unknown color '" + token + "'");
  return token;
}

// ---------- single dots ----------
// a position rounded to the field's grid: whole game pixels, or thirds of one while the field is fine
const snap = FINE > 1 ? v => Math.round(v * FINE) / FINE : Math.round;
// a dot size px wide (whole or not, on a fine field), with rounded corners when it is big and the field is fine
function pip(x, y, size) {
  if (FINE === 1) { ctx.fillRect(Math.round(x), Math.round(y), size, size); return; }
  const q = 1 / FINE, n = Math.max(1, Math.round(size * FINE)), s = n * q;
  x = snap(x + (size < 1 ? (1 - size) / 2 : 0) - 0.5); y = snap(y + (size < 1 ? (1 - size) / 2 : 0) - 0.5);
  if (n < 5) { ctx.fillRect(x, y, s, s); return; }
  ctx.fillRect(x + q, y, s - 2 * q, s); ctx.fillRect(x, y + q, s, s - 2 * q);
}

// ---------- pixel sprites (rows and colors in SPRITES, data/sprites.js) ----------
const SPR = SPRITES;
const spriteCache = new Map();
// a sprite's fine art (data/sprites-fine.js), or null while the field has normal pixels
const fineArt = name => FINE > 1 && typeof FINE_SPRITES !== "undefined" && FINE_SPRITES[name] || null;
// fine: use its fine art if it has any and the field is fine (the canvas then has .fine dots per game pixel)
function sprite(name, p, flip, fine) {
  const art = fine && fineArt(name), k = name + "|" + p.id + "|" + (flip ? 1 : 0) + (art ? "|F" : "");
  let c = spriteCache.get(k);
  if (c) return c;
  const def = art || SPR[name];
  if (!def) { warnOnce("unknown sprite '" + name + "'"); return document.createElement("canvas"); }
  const w = Math.max(...def.rows.map(r => r.length));
  c = document.createElement("canvas");
  c.width = w; c.height = def.rows.length; c.fine = art ? FINE : 1;
  const g = c.getContext("2d");
  def.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const tok = def.colors[row[x]];
      if (!tok) continue;
      g.fillStyle = colorOf(tok, p);
      g.fillRect(flip ? w - 1 - x : x, y, 1, 1);
    }
  });
  spriteCache.set(k, c);
  return c;
}

// a ship's normal rows (hitbox, engines, guns), with the parts it is fitted with (game/parts.js)
function shipRows(hull) {
  const fit = typeof shipFit === "function" ? shipFit(hull) : null;
  return fit ? fitArt(fit).plain : (SPR[hull.sprite] || SPR.ship_arrow).rows;
}

// The ship sprite turned to one of CFG.shipHeadings headings (nearest-pixel, so it stays crisp).
const HEADINGS = Math.max(8, Math.round(CFG.shipHeadings) || 32);
// rows of letters (a square), colored by colors, turned to heading f of HEADINGS; pad: empty dots added around it, room to turn without clipping
function turnRows(rows, colors, f, pad) {
  const n = rows.length, half = (n - 1) / 2, out = n + 2 * pad, oh = (out - 1) / 2;
  const a = f / HEADINGS * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
  const c = document.createElement("canvas");
  c.width = c.height = out;
  const g = c.getContext("2d");
  for (let y = 0; y < out; y++) for (let x = 0; x < out; x++) {
    // look at 4 points inside each pixel so thin parts survive the turn
    let col = null;
    for (const [ox, oy] of [[0, 0], [-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
      const dx = x + ox - oh, dy = y + oy - oh;
      const sx = Math.round(ca * dx + sa * dy + half), sy = Math.round(-sa * dx + ca * dy + half);
      if (sx < 0 || sy < 0 || sx >= n || sy >= n) continue;
      col = colors[rows[sy][sx]];
      if (col) break;
    }
    if (!col) continue;
    g.fillStyle = col; g.fillRect(x, y, 1, 1);
  }
  return c;
}
// spr (b83): turn this sprite instead of the hull's (the Wingmen's escort Sparrow)
// fine: the sprite's fine art (FINE_SPRITES) when it has any and the field is fine; its canvas then has .fine dots per game pixel
function shipSprite(p, angle, hid, spr, fine) {
  const hull = spr ? { id: "spr:" + spr, sprite: spr, name: spr } : SHIPS.find(h => h.id === hid) || hullNow();
  const f = ((Math.round(angle / (Math.PI * 2) * HEADINGS) % HEADINGS) + HEADINGS) % HEADINGS;
  const art = fine && fineArt(hull.sprite), own = typeof yardArt === "function" ? yardArt(spr || hull.id, !!art) : null;   // own: your parts, paint, trim and stripes (game/shipyard.js)
  const k = (art ? "shipF|" : "shipR|") + hull.id + "|" + p.id + "|" + f + (own ? "|" + own.key : "");
  let c = spriteCache.get(k);
  if (c) return c;
  const def = own || art || SPR[hull.sprite] || SPR.ship_arrow, colors = {}, K = art ? FINE : 1;
  if (!SPR[hull.sprite]) warnOnce("ship " + hull.name + " has unknown sprite '" + hull.sprite + "'");
  const pal16 = def.colors || PALETTE.shipColors;
  for (const key in pal16) colors[key] = colorOf(pal16[key], p);
  if (!colors.N && PALETTE.shipColors.N) colors.N = colorOf(PALETTE.shipColors.N, p);   // gun muzzles (b80) on ships with their own colors
  c = turnRows(def.rows, colors, f, 2 * K); c.fine = K;
  spriteCache.set(k, c);
  return c;
}

// A fine sprite with a height map (FINE_SPRITES, drawn facing right), turned to the nearest heading and lit from the top
// left whichever way it faces: its shell and steel get lighter or darker with the slope, its cores glow the same.
// hit: all white, for a hit flash.
const LIT_RAMPS = ["123456789", "abdefgh"];
function litSprite(name, p, angle, hit) {
  const f = ((Math.round(angle / (Math.PI * 2) * HEADINGS) % HEADINGS) + HEADINGS) % HEADINGS, k = "lit|" + name + "|" + p.id + "|" + f + (hit ? "|h" : "");
  let c = spriteCache.get(k);
  if (c) return c;
  const def = FINE_SPRITES[name], n = def.rows.length, half = (n - 1) / 2, a = f / HEADINGS * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
  if (!def.slopes) {                                 // the slopes of its height map, worked out once
    const H = (x, y) => x < 0 || y < 0 || x >= n || y >= n ? 0 : parseInt(def.heights[y][x], 36) / 2;
    const soft = (x, y) => (H(x, y) * 2 + H(x - 1, y) + H(x + 1, y) + H(x, y - 1) + H(x, y + 1)) / 6;
    def.slopes = def.rows.map((r, y) => Array.from(r, (_, x) => [(soft(x + 1, y) - soft(x - 1, y)) / 2, (soft(x, y + 1) - soft(x, y - 1)) / 2]));
  }
  c = document.createElement("canvas");
  c.width = c.height = n; c.fine = FINE;
  const g = c.getContext("2d");
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = x - half, dy = y - half, sx = Math.round(ca * dx + sa * dy + half), sy = Math.round(-sa * dx + ca * dy + half);
    if (sx < 0 || sy < 0 || sx >= n || sy >= n) continue;
    let ch = def.rows[sy][sx];
    if (!def.colors[ch]) continue;
    const ramp = LIT_RAMPS.find(r => r.includes(ch));
    if (ramp) {
      const [u, v] = def.slopes[sy][sx], gx = u * ca - v * sa, gy = u * sa + v * ca;
      const l = (0.5 * gx + 0.68 * gy + 0.62) / Math.sqrt(gx * gx + gy * gy + 1);
      ch = ramp[clamp(Math.round(ramp.indexOf(ch) - (l - 0.62) * 5), 0, ramp.length - 1)];
    }
    g.fillStyle = hit ? "#ffffff" : colorOf(def.colors[ch], p); g.fillRect(x, y, 1, 1);
  }
  spriteCache.set(k, c);
  return c;
}
// a filled disc in fine steps, centered at (x, y) in play space
function fineDisc(x, y, r, color) {
  const R = r * FINE, cx = Math.round(x * FINE - 0.5), cy = Math.round((y + TOP) * FINE - 0.5);
  ctx.fillStyle = color;
  for (let j = -Math.floor(R); j <= R; j++) { const w = Math.round(Math.sqrt(R * R - j * j)); ctx.fillRect((cx - w) / FINE, (cy + j) / FINE, (2 * w + 1) / FINE, 1 / FINE); }
}

// Meteors: each has a lumpy outline from its own seed, craters, and
// light from the top-left. Drawn pixel by pixel into 16 spin frames.
const SPIN_FRAMES = 16;
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; };
}
const rockShapes = new Map();
function rockShape(size, seed) {
  const k = size + "|" + seed;
  let sh = rockShapes.get(k);
  if (sh) return sh;
  const r = seeded(seed * 7919 + size * 31);
  const n = size > 20 ? 11 : size > 10 ? 9 : 7;
  const radii = [];
  for (let i = 0; i < n; i++) radii.push(0.72 + r() * 0.28);
  const craters = [];
  const nc = size > 20 ? 4 : size > 10 ? 2 : 0;
  for (let i = 0; i < nc; i++) {
    const a = r() * Math.PI * 2, d = r() * 0.5;
    craters.push({ a, d, cr: size > 20 ? 1.6 + r() * 1.6 : 1.1 + r() * 0.6 });
  }
  sh = { radii, craters };
  rockShapes.set(k, sh);
  return sh;
}
// fine: painted with FINE x FINE dots per game pixel when the field is fine
function rockSprite(size, seed, frame, p, fine) {
  if (fine && FINE > 1) return fineRock(size, seed, frame, p);
  const k = "rock|" + size + "|" + seed + "|" + frame + "|" + p.id;
  let c = spriteCache.get(k);
  if (c) return c;
  const sh = rockShape(size, seed), n = sh.radii.length;
  const R = size / 2, rot = frame / SPIN_FRAMES * Math.PI * 2;
  const radiusAt = ang => {
    let t = (((ang - rot) / (Math.PI * 2)) % 1 + 1) % 1 * n;
    const i = Math.floor(t), f = t - i;
    return R * (sh.radii[i % n] * (1 - f) + sh.radii[(i + 1) % n] * f);
  };
  const inside = (x, y) => Math.hypot(x, y) <= radiusAt(Math.atan2(y, x));
  c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const ctr = (size - 1) / 2;
  // 16-bit shading: five tones from the palette's four (light from the top left), dithered between bands
  const lit = mixHex(p.rock, p.rockHi, 0.45), dim = mixHex(p.rock, p.rockLo, 0.5);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = x - ctr, dy = y - ctr;
    if (!inside(dx, dy)) continue;
    const edgeTL = !inside(dx - 1, dy - 1), edgeBR = !inside(dx + 1, dy + 1);
    const l = -(dx + dy) / (R * 1.41);                   // 1 at the top left, -1 at the bottom right
    let col;
    if (edgeBR) col = p.rockLo;
    else if (edgeTL) col = p.rockHi;
    else if (l > 0.35) col = dither(x, y, (l - 0.35) * 2.5) ? lit : p.rock;
    else if (l > -0.15) col = p.rock;
    else if (l > -0.45) col = dither(x, y, (-0.15 - l) * 3.3) ? dim : p.rock;
    else col = dither(x, y, (-0.45 - l) * 2.5) ? p.rockLo : dim;
    for (const cr of sh.craters) {
      const cx = Math.cos(cr.a + rot) * cr.d * R, cy = Math.sin(cr.a + rot) * cr.d * R;
      const ox = dx - cx, oy = dy - cy, d = Math.hypot(ox, oy);
      if (d > cr.cr) continue;
      if (d > cr.cr - 0.9) col = ox + oy > 0.6 ? p.rockHi : ox + oy < -0.6 ? p.crater : dim;   // lit far rim, dark near rim
      else col = ox + oy > 0 ? dim : p.crater;                                                  // floor: shadow on the lit side
    }
    g.fillStyle = col; g.fillRect(x, y, 1, 1);
  }
  spriteCache.set(k, c);
  return c;
}

// ---------- fine meteors ----------
// The same outline as rockShape(), as a real surface: a height map (a dome, soft lumps, craters) kept as slopes. Every spin frame turns the slopes and lights them from the top left, so the light stays
// put while the rock turns.
// Corners of an outline that came out too pointed, by "size|seed": [corner, its new radius, radius of the dips beside it].
const ROUND_TIPS = { "50|1": [7, 0.86, 0.8] };
const reliefs = new Map();
function rockRelief(size, seed) {
  const k = size + "|" + seed;
  let M = reliefs.get(k);
  if (M) { reliefs.delete(k); reliefs.set(k, M); return M; }              // used again: now the newest
  const sh = rockShape(size, seed), n = size * FINE, c = (n - 1) / 2, R = n / 2, r = seeded(seed * 104729 + size * 131 + 7), m = sh.radii.length, tip = ROUND_TIPS[k], radii = sh.radii.slice();
  if (tip) { radii[tip[0]] = tip[1]; radii[tip[0] - 1] = radii[tip[0] + 1] = tip[2]; }
  const G = 32, grid = Float32Array.from({ length: G * G }, r);          // smooth noise, 0..1
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), tx = x - xi, ty = y - yi, sx = tx ** 3 * (tx * (tx * 6 - 15) + 10), sy = ty ** 3 * (ty * (ty * 6 - 15) + 10);
    const a = (yi & 31) * G, b = ((yi + 1) & 31) * G, i = xi & 31, j = (xi + 1) & 31;
    return (grid[a + i] * (1 - sx) + grid[a + j] * sx) * (1 - sy) + (grid[b + i] * (1 - sx) + grid[b + j] * sx) * sy;
  };
  // craters: a few middling ones, then many small pits, all long or lopsided and some worn shallow
  const cr = [];
  const add = (count, lo, hi, far) => {
    for (let i = 0, t = 0; i < count && t < count * 6; t++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * far * R, q = { x: Math.cos(a) * d, y: Math.sin(a) * d, r: lo + r() * (hi - lo) };
      if (cr.some(o => Math.hypot(o.x - q.x, o.y - q.y) < (o.r + q.r) * 1.1)) continue;
      cr.push(q); i++;
    }
  };
  if (size < 10) add(2, R * 0.2, R * 0.28, 0.5);
  else {
    add(size > 45 ? 5 : size > 20 ? 3 : 2, R * 0.12, R * 0.18, 0.72);
    add(size > 45 ? 9 : size > 20 ? 5 : 2, Math.max(2.2, R * 0.07), Math.max(2.8, R * 0.11), 0.85);
    if (size > 20) add(size > 45 ? 26 : size > 30 ? 14 : 5, 1.6, Math.max(2.4, R * 0.05), 0.9);
  }
  for (const o of cr) {                                                   // k: depth, long: how stretched, along the angle a
    const a = r() * Math.PI;
    o.k = 1 - r() * 0.4; o.long = 1.05 + r() * 0.35; o.ca = Math.cos(a); o.sa = Math.sin(a); o.a3 = r() * 6.28; o.a5 = r() * 6.28;
  }
  const H = new Float32Array(n * n), inn = new Uint8Array(n * n), gx = new Float32Array(n * n), gy = new Float32Array(n * n);
  const f1 = 2.6 / R, f2 = Math.max(6 / R, 1 / 14), f3 = 1 / 6, rough = size < 20 ? 0.3 : 0.5;
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
    if (d > R + 4) { H[i] = 0; continue; }
    const t = ((Math.atan2(dy, dx) / (Math.PI * 2)) % 1 + 1) % 1 * m, a = Math.floor(t), f = t - a;
    const g = tip && Math.abs(t - tip[0]) < 1 ? 0.5 - 0.5 * Math.cos(f * Math.PI) : f;      // a rounded corner eases in and out
    const edge = R * (radii[a % m] * (1 - g) + radii[(a + 1) % m] * g);
    const q = d / edge;
    inn[i] = x > 0 && y > 0 && x < n - 1 && y < n - 1 && d <= edge + (noise(dx * f3 + 40, dy * f3 + 40) - 0.5) * 2.2 ? 1 : 0;      // a slightly rough outline
    let h = Math.sqrt(Math.max(0, 1 - Math.min(1, q) ** 2.6)) * R * 0.5;
    H[i] = h + (noise(dx * f1 + 9, dy * f1 + 9) - 0.5) * R * 0.24 + (noise(dx * f2 + 70, dy * f2) - 0.5) * rough * 2.6 + (noise(dx * f3, dy * f3 + 90) - 0.5) * rough;
  }
  for (const o of cr) {                                                   // press each crater in: steep sides, a flat floor, hardly any rim
    const w = o.r * 2.2, x1 = Math.min(n - 1, Math.floor(c + o.x + w)), y1 = Math.min(n - 1, Math.floor(c + o.y + w));
    for (let y = Math.max(0, Math.ceil(c + o.y - w)); y <= y1; y++) for (let x = Math.max(0, Math.ceil(c + o.x - w)); x <= x1; x++) {
      const dx = x - c - o.x, dy = y - c - o.y, u = (dx * o.ca + dy * o.sa) / o.long, v = (dy * o.ca - dx * o.sa) * o.long ** 0.6, an = Math.atan2(v, u);
      const e = Math.hypot(u, v) / o.r / (1 + Math.sin(an * 3 + o.a3) * 0.07 + Math.sin(an * 5 + o.a5) * 0.03);
      if (e > 1.3) continue;
      H[y * n + x] += (e < 1 ? (e ** 2.5 - 1) * o.r * 0.7 * o.k : 0) + Math.exp(-(((e - 1) / 0.2) ** 2)) * o.r * 0.04;
      if (e < 1 && inn[y * n + x]) inn[y * n + x] = 2;
    }
  }
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    const i = y * n + x;
    gx[i] = (H[i + 1] - H[i - 1]) / 2; gy[i] = (H[i + n] - H[i - n]) / 2;
  }
  M = { n, inn, gx, gy };                                                // inn: 0 outside, 1 rock, 2 in a crater
  if (reliefs.size > 60) reliefs.delete(reliefs.keys().next().value);
  reliefs.set(k, M);
  return M;
}
// Works out the next meteor surface that isn't ready yet, biggest first: called once a frame on the title screen and between
// waves, so that a new meteor doesn't hold up a fight. sizes in px, seeds 0 to seeds - 1.
let reliefsReady = 0;
function warmReliefs(sizes, seeds) {
  if (FINE < 2 || reliefsReady >= sizes.length * seeds) return;
  const k = reliefsReady++, bySize = sizes.slice().sort((a, b) => b - a);
  rockRelief(bySize[Math.floor(k / seeds)], k % seeds);
}
// the painted frames, oldest dropped first once they take more than ROCK_CACHE dots
const fineRocks = new Map(), ROCK_CACHE = 8e6;
let fineRockDots = 0;
function fineRock(size, seed, frame, p) {
  const k = size + "|" + seed + "|" + frame + "|" + p.id;
  let c = fineRocks.get(k);
  if (c) { fineRocks.delete(k); fineRocks.set(k, c); return c; }        // used again: now the newest
  const M = rockRelief(size, seed), n = M.n, ctr = (n - 1) / 2, rot = frame / SPIN_FRAMES * Math.PI * 2, ca = Math.cos(rot), sa = Math.sin(rot);
  const tones = [p.crater, mixHex(p.crater, p.rockLo, 0.6), p.rockLo, mixHex(p.rock, p.rockLo, 0.5), p.rock, mixHex(p.rock, p.rockHi, 0.45), p.rockHi, mixHex(p.rockHi, "#ffffff", 0.3)]
    .map(h => { const v = parseInt(h.slice(1), 16); return (255 << 24 | (v & 255) << 16 | (v & 0xff00) | v >> 16) >>> 0; });
  c = document.createElement("canvas");
  c.width = c.height = n; c.fine = FINE;
  const g = c.getContext("2d"), img = g.createImageData(n, n), D = new Uint32Array(img.data.buffer), T = tones.length;
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const dx = x - ctr, dy = y - ctr, bx = Math.round(dx * ca + dy * sa + ctr), by = Math.round(dy * ca - dx * sa + ctr);
    if (bx < 0 || by < 0 || bx >= n || by >= n) continue;
    const j = by * n + bx;
    if (!M.inn[j]) continue;
    const u = M.gx[j] * ca - M.gy[j] * sa, v = M.gx[j] * sa + M.gy[j] * ca;           // the slope, turned with the rock
    const l = (0.5 * u + 0.55 * v + 0.67) / Math.sqrt(u * u + v * v + 1);              // the light: top left, a little above
    const s = (l * 0.74 + 0.05) * T + ((BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * 0.45, lo = M.inn[j] > 1 ? 0 : 2;   // only craters go darker than the shadow side
    D[i] = tones[s < lo ? lo : s >= T ? T - 1 : s | 0];
  }
  g.putImageData(img, 0, 0);
  fineRocks.set(k, c); fineRockDots += n * n;
  for (const [ok, o] of fineRocks) {
    if (fineRockDots <= ROCK_CACHE || o === c) break;
    fineRocks.delete(ok); fineRockDots -= o.width * o.height; o.width = o.height = 0;
  }
  return c;
}

// text on the game screen (the 3x5 font in shared/pixels.js)
const text = (str, x, y, color, sc = 1, align = "left") => drawText(ctx, str, x, y, color, sc, align);

// draw an image centered at (x, y) in play space, with copies across the wrap edges
// a sprite centered on (x, y) in play space, no wrap; fine art moves in fine steps
function drawCentered(img, x, y) {
  const K = img.fine || 1, w = img.width / K, h = img.height / K;
  ctx.drawImage(img, Math.round((x - w / 2) * K) / K, Math.round((y - h / 2) * K) / K + TOP, w, h);
}
function drawWrapped(img, x, y) {
  const K = img.fine || 1, w = img.width / K, h = img.height / K;     // fine art moves in fine steps too
  const left = Math.round((x - w / 2) * K) / K, top = Math.round((y - h / 2) * K) / K + TOP;
  const xs = [left], ys = [top];
  if (left < 0) xs.push(left + FW); else if (left + w > FW) xs.push(left - FW);
  if (top < TOP) ys.push(top + PH); else if (top + h > FH) ys.push(top - PH);
  for (const dx of xs) for (const dy of ys) ctx.drawImage(img, dx, dy, w, h);
}
// a ring of pixels in play space (wraps)
// size = dot size in px (centered), rot = angle offset in radians (pass time to spin),
// jitter = max random radial offset in px for a ragged, sparky ring
function pixRing(cx, cy, r, color, n, size = 1, rot = 0, jitter = 0, sq = 1, part = 1) {   // sq: squash it up and down (an ellipse); part: how much of the ring to draw, from rot on
  ctx.fillStyle = color;
  if (FINE > 1 && size === 1) { n *= 2; size = 2 / FINE; }      // a fine field: twice the dots, each smaller
  const half = (size - 1) / 2;
  for (let i = 0; i < n * part; i++) {
    const a = rot + i / n * Math.PI * 2;
    const rr = jitter ? r + (Math.random() * 2 - 1) * jitter : r;
    pip(wrapX(cx + Math.cos(a) * rr) - half, wrapY(cy + Math.sin(a) * rr * sq) - half + TOP, size);
  }
}
