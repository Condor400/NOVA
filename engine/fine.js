"use strict";
/* =====================================================================
   NOVA ENGINE: FINE DRAWING
   What the game draws by code instead of from a sprite, for a field with FINE x FINE dots per game pixel:
   shots, missiles, letters, icons and the big wrecks. Used only while FINE > 1 (engine/screen.js).
   Each picture is painted once, kept, and drawn with .fine dots per game pixel like the art in FINE_SPRITES.
   ===================================================================== */

// ---------- the store ----------
const fineArtCache = new Map(), FINE_ART_MAX = 3000;
// the picture kept under key; make() paints it the first time
function fineKeep(key, make) {
  let c = fineArtCache.get(key);
  if (!c) {
    if (fineArtCache.size >= FINE_ART_MAX) fineArtCache.delete(fineArtCache.keys().next().value);    // full: only the oldest goes
    c = make(); c.fine = FINE; fineArtCache.set(key, c);
  }
  return c;
}
function fineCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

// ---------- big pixels to fine ones ----------
// a grid of values made 3 times finer: diagonal steps are rounded off, straight edges stay straight (Scale3x)
function smoothGrid(src, w, h) {
  const out = new Uint32Array(w * h * 9), W3 = w * 3;
  const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = at(x - 1, y - 1), b = at(x, y - 1), c = at(x + 1, y - 1), d = at(x - 1, y), e = at(x, y), f = at(x + 1, y), g = at(x - 1, y + 1), h2 = at(x, y + 1), i = at(x + 1, y + 1);
    const o = (y * W3 + x) * 3, db = d === b && b !== f && d !== h2, bf = b === f && b !== d && f !== h2, dh = d === h2 && d !== b && h2 !== f, hf = h2 === f && d !== h2 && b !== f;
    out[o] = db ? d : e; out[o + 1] = (db && e !== c) || (bf && e !== a) ? b : e; out[o + 2] = bf ? f : e;
    out[o + W3] = (db && e !== g) || (dh && e !== a) ? d : e; out[o + W3 + 1] = e; out[o + W3 + 2] = (bf && e !== i) || (hf && e !== c) ? f : e;
    out[o + 2 * W3] = dh ? d : e; out[o + 2 * W3 + 1] = (dh && e !== i) || (hf && e !== g) ? h2 : e; out[o + 2 * W3 + 2] = hf ? f : e;
  }
  return out;
}
// "#rrggbb" as one pixel of a canvas's data
const dotOf = col => { const n = parseInt(col.slice(1, 7), 16); return (255 << 24 | (n & 255) << 16 | (n & 0xff00) | n >> 16) >>> 0; };
// rows of letters, colored by colAt(letter, x, y) (null = empty), as a picture 3 times finer; twice: 9 times finer, for big letters
function fineRows(rows, colAt, twice) {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  let G = new Uint32Array(w * h), K = 3;
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = colAt(r[x], x, y); if (c) G[y * w + x] = dotOf(c); } });
  G = smoothGrid(G, w, h);
  if (twice) { G = smoothGrid(G, w * 3, h * 3); K = 9; }
  const c = fineCanvas(w * K, h * K), g = c.getContext("2d"), img = g.createImageData(c.width, c.height);
  new Uint32Array(img.data.buffer).set(G); g.putImageData(img, 0, 0);
  return c;
}
// an icon given as rows, drawn with its top left at (x, y), sc game pixels to a letter
function drawFineRows(g, key, rows, colAt, x, y, sc = 1) {
  const c = fineKeep(key + (sc > 2 ? "|2" : ""), () => fineRows(rows, colAt, sc > 2)), K = sc > 2 ? 9 : 3;
  g.drawImage(c, x, y, c.width / K * sc, c.height / K * sc);
}
// a letter of the 3x5 font (drawText in shared/pixels.js)
function drawFineGlyph(g, ch, bits, x, y, color, sc) {
  drawFineRows(g, "abc" + ch + color, [0, 3, 6, 9, 12].map(i => bits.slice(i, i + 3)), b => b === "1" ? color : null, x, y, sc);
  if (!"BDEFLPR5".includes(ch)) return;               // these keep a square left side, so a D never reads as an O
  const q = sc / 3;
  g.fillStyle = color; g.fillRect(x, y, q, q); if (ch !== "5") g.fillRect(x, y + sc * 5 - q, q, q);
}

// ---------- simple shapes ----------
// a button or panel: rounded corners, and a thin line of light along the top inside its edge
function fineBox(g, x, y, w, h, fill, edge) {
  const q = 1 / FINE, r2 = 1;
  g.fillStyle = edge;
  g.fillRect(x + 2 * q, y, w - 4 * q, h); g.fillRect(x, y + 2 * q, w, h - 4 * q); g.fillRect(x + q, y + q, w - 2 * q, h - 2 * q);
  g.fillStyle = fill;
  g.fillRect(x + r2, y + r2, w - 2 * r2, h - 2 * r2);
  if (w < 8 || h < 8) return;
  g.fillStyle = edge; for (const X of [x + r2, x + w - r2 - q]) for (const Y of [y + r2, y + h - r2 - q]) g.fillRect(X, Y, q, q);
  g.fillStyle = "rgba(255,255,255,0.1)"; g.fillRect(x + r2 + q, y + r2, w - 2 * r2 - 2 * q, q);
}
// a five-pointed star, r px from its middle (x, y) to its points
function fineStar(g, x, y, r, col) {
  g.fillStyle = col; g.beginPath();
  for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, d = k % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  g.fill();
}
// a filled arrowhead in play space pixels: its flat side at x, its tip n px further along dir (1 right, -1 left)
function fineArrow(x, y, dir, n) {
  const q = 1 / FINE, N = n * FINE;
  for (let k = 0; k < N; k++) { const h = Math.round((N - k) * 0.95); ctx.fillRect(snap(x) + (dir > 0 ? k : -k - 1) * q, snap(y) + (0.5 - h) * q, q, (2 * h - 1) * q); }
}
// a chevron with its tip at (x, y), pointing along (dx, dy)
function fineChevron(x, y, dx, dy, r) {
  for (let k = -r * FINE; k <= r * FINE; k++) { const u = k / FINE, b = Math.abs(u); pip(x + (dx ? -dx * b : u), y + (dy ? -dy * b : u), 1); }
}
// a four-point sparkle
function fineSparkle(x, y, r, col) {
  const q = 1 / FINE, X = snap(x - q / 2), Y = snap(y - q / 2) + TOP, n = Math.round(r * FINE), m = n >> 1;
  ctx.fillStyle = col;
  ctx.fillRect(X - n * q, Y, (2 * n + 1) * q, q); ctx.fillRect(X, Y - n * q, q, (2 * n + 1) * q);
  ctx.fillRect(X - m * q, Y - q, (2 * m + 1) * q, 3 * q); ctx.fillRect(X - q, Y - m * q, 3 * q, (2 * m + 1) * q);
}

// ---------- shots ----------
// One painter per style in SHOT_STYLES (game/draw.js). It is asked for each dot: f = px ahead of the shot's middle, w = px to
// its side, (x, y) = the same spot unturned, n = the animation frame. It puts the color in SD.c and the opacity in SD.a.
// round: true = it looks the same whichever way it flies, so one picture does for every heading.
const SD = { c: null, a: 1 };
const dab = (c, a = 1) => { SD.c = c; SD.a = a; };
const taper = (f, w, len, hw) => f > 0 ? Math.hypot(f, w) / hw : f < -len ? 9 : Math.abs(w) / (hw * Math.pow(1 + f / len, 0.6) + 0.01);
function paintStreak(f, w, len, hw, head, trail, glow) {
  const d = taper(f, w, len, hw);
  if (d < 1) dab(f > -hw * 1.2 && d < 0.75 ? head : d < 0.45 && f > -len * 0.6 ? mixHex(trail, head, 0.55) : trail, 1 - 0.55 * Math.max(0, -f / len));
  else if (glow && taper(f, w, len, hw + 0.7) < 1) dab(glow, 0.4);
}
const FINE_SHOTS = {
  bolt: { r: 5, paint(f, w, x, y, C) { paintStreak(f, w, 3.6, 1.05, C.head, C.trail || C.head); } },
  dot: { r: 3, round: true, paint(f, w, x, y, C) { const d = Math.hypot(f, w); if (d < 0.6) dab("#ffffff"); else if (d < 1.2) dab(C.head); } },
  plasma: { r: 7, paint(f, w, x, y, C) {
    const d = Math.hypot(f, w);
    if (d < 1.05) dab(C.head); else if (taper(f, w, 4.4, 1.7) < 1) dab(C.mid); else if (taper(f, w, 6.3, 1.1) < 1) dab(C.tail, 0.8);
  } },
  streak: { r: L => (L.len || 4) + (L.w || 1) + 2, paint(f, w, x, y, C, L) { paintStreak(f, w, (L.len || 4) + (L.w || 1) / 2, (L.w || 1) * 0.5 + 0.2, C.head, C.trail || C.head, C.glow); } },
  slug: { r: 7, paint(f, w, x, y, C) {
    const d = Math.hypot(f, w), l = Math.hypot(x + 0.6, y + 0.6);
    if (d < 1.75) dab(l < 0.65 ? C.head : l < 1.5 ? mixHex(C.mid, C.head, 0.45) : d > 1.4 ? C.trail : C.mid);
    else if (taper(f, w, 5.8, 1.2) < 1) dab(f > -3 ? C.mid : C.trail, 0.85 + f * 0.08);
  } },
  ring: { r: 5, round: true, frames: 12, fps: 24, paint(f, w, x, y, C, L, n) {
    const d = Math.hypot(x, y), r = 2.5 + 0.45 * Math.sin(n / 12 * Math.PI * 4), a = Math.atan2(y, x) * 3 + n / 12 * Math.PI * 2;
    if (d < 0.8) dab(C.core); else if (d < 1.2) dab(C.glow, 0.7); else if (Math.abs(d - r) < 0.45) dab(Math.sin(a) > 0.55 ? C.core : C.ring); else if (Math.abs(d - r) < 0.95) dab(C.glow, 0.35);
  } },
  ore: { r: 8, frames: 6, fps: 30, paint(f, w, x, y, C, L, n) {
    const v = w - Math.sin(f * 1.5 + n / 6 * Math.PI * 2) * Math.min(0.9, Math.max(0, -f) * 0.3), d = Math.hypot(f, w);
    if (d < 0.8) dab("#ffffff"); else if (d < 1.3) dab(C.head); else if (taper(f, v, 4, 1.1) < 1) dab(C.mid); else if (taper(f, v, 6.5, 0.9) < 1) dab(C.trail, 0.9);
  } },
  glob: { r: 8, frames: 6, fps: 24, paint(f, w, x, y, C, L, n) {
    const t = n / 6 * Math.PI * 2, d = Math.hypot(f, w), edge = 2.05 + 0.2 * Math.sin(Math.atan2(w, f) * 3 + t);     // the head's edge boils
    const v = w - Math.sin(f * 1.1 + t) * Math.min(0.8, Math.max(0, -f - 1) * 0.3);                                    // the tail licks
    if (Math.hypot(f - 0.3, w) < 0.85) dab(C.head); else if (d < edge - 0.65) dab(C.mid); else if (d < edge) dab(C.trail);
    else if (taper(f, v, 4.2, 1.1) < 1) dab(C.mid, 0.9); else if (taper(f, v, 6.5, 1.7) < 1) dab(C.trail, 0.85 + f * 0.07);
    else if (d < edge + 0.7) dab(C.trail, 0.35);
  } },
  nova: { r: 8, paint(f, w, x, y, C) {
    const d = Math.hypot(f, w);
    if (d < 0.8) dab(C.core); else if (d < 1.7) dab(C.mid); else if (d < 2.4) dab(C.glow, 0.5); else if (taper(f, w, 7.5, 1.1) < 1) dab(C.trail, 1 + f / 8);
  } },
  bird: { r: 9, frames: 12, fps: 50, paint(f, w, x, y, C, L, n) {
    const b = Math.abs(w), sweep = 0.75 + 0.45 * Math.sin(n / 12 * Math.PI * 2), lead = 0.6 - b * sweep + b * b * 0.03, th = 2 - b * 0.27;     // the wing: its front edge, and how deep it is
    const body = Math.hypot((f + 0.6) / 3.3, w / 0.85);
    if (body < 1) dab(f < -2.2 ? C.wing : C.head);
    else if (b < 5.8 && f < lead && f > lead - th) dab(b > 3.4 ? C.tip : f > lead - 0.5 ? C.head : C.wing);
    else if (b < 6.6 && f < lead + 0.7 && f > lead - th - 0.9) dab(C.glow, 0.3);
  } },
  // broad wings that beat slowly, their tips split into three feathers, and a fanned tail
  raptor: { r: 13, frames: 12, fps: 23, paint(f, w, x, y, C, L, n) {
    const b = Math.abs(w), sweep = 0.32 + 0.26 * Math.sin(n / 12 * Math.PI * 2), lead = 2.2 - b * sweep - b * b * 0.012, th = 4.3 - b * 0.16, q = lead - f;     // q: how far behind the wing's front edge
    const tail = f < -2.5 && f > -6.4 && b < 0.5 + (-2.5 - f) * 0.5;
    if (Math.hypot((f - 0.4) / 5, w / 1.15) < 1) dab(f < -2.4 ? C.wing : C.head);
    else if (b < 6.4 && q > 0 && q < th) dab(q < 0.8 ? C.head : q < th * 0.62 ? C.wing : C.tip);
    else if (b >= 6.4 && b < 10.6 - Math.floor(q / 1.35) * 0.9 && q > 0 && q < 3.9 && q % 1.35 < 0.95) dab(q < 1.35 ? C.wing : C.tip);     // the feathers
    else if (tail) dab(f < -5.2 ? C.tip : C.wing);
    else if (b < 11 && q > -0.8 && q < th + 0.9) dab(C.glow, 0.3);
  } },
  // the field of a magnet, r = R sin^2 of the angle off its axis, which turns; half a turn looks like the start
  magnetar: { r: 8, round: true, frames: 16, fps: 36, paint(f, w, x, y, C, L, n) {
    const d = Math.hypot(x, y), t = Math.atan2(y, x) - n / 16 * Math.PI, q = Math.sin(t) * Math.sin(t);
    if (d < 0.9) dab(C.core); else if (d < 1.6) dab(C.mid); else if (d < 2.3) dab(C.rim);
    else if (Math.abs(d - 7 * q) < 0.45) dab(C.loop, 0.95); else if (Math.abs(d - 4.6 * q) < 0.35) dab(C.rim, 0.8);
    else if (d < 3.4) dab(C.glow, 0.45);
  } },
  // an enemy's shot: a round one, r px out, or a boss's barb
  blob: { r: 6, round: true, frames: 2, fps: 16, paint(f, w, x, y, C, L, n) {
    const d = Math.hypot(x, y), r = L.big + 1.45;
    if (d < r * 0.5) dab("#ffffff"); else if (d < r - 0.35) dab(n ? mixHex(C.head, "#ffffff", 0.6) : C.head); else if (d < r) dab(C.trail);
  } },
  barb: { r: 8, frames: 2, fps: 16, paint(f, w, x, y, C, L, n) {
    const e = f - 1.4, d = f > 0 ? Math.abs(w) / (1.15 * Math.max(0, 1 - e / 1) * 0.6 + 0.01) : taper(f, w, 6.4, 1.15);    // a needle point in front
    if (f > 2.4 || d >= 1) return;
    dab(f > -1.4 && d < (n ? 0.95 : 0.65) ? "#ffffff" : f > -3.6 ? C.head : C.trail);
  } },
};
function drawFineShot(x, y, vx, vy, style, L, key, p) {
  const S = FINE_SHOTS[style] || FINE_SHOTS.dot, N = 64, k = S.round ? 0 : ((Math.round(Math.atan2(vy, vx) / (Math.PI * 2) * N) % N) + N) % N;
  const n = S.frames ? Math.floor(time * S.fps) % S.frames : 0;
  drawCentered(fineKeep("shot" + key + "|" + p.id + "|" + k + "|" + n, () => {
    const R = Math.ceil((typeof S.r === "function" ? S.r(L) : S.r) * FINE), c = fineCanvas(2 * R + 1, 2 * R + 1), g = c.getContext("2d"), C = {};
    for (const t in L) if (t !== "style" && typeof L[t] === "string") C[t] = colorOf(L[t], p);
    const ca = Math.cos(k / N * Math.PI * 2), sa = Math.sin(k / N * Math.PI * 2);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const X = i / FINE, Y = j / FINE;
      SD.c = null; S.paint(X * ca + Y * sa, Y * ca - X * sa, X, Y, C, L, n);
      if (SD.c) { g.globalAlpha = clamp(SD.a, 0, 1); g.fillStyle = SD.c; g.fillRect(i + R, j + R, 1, 1); }
    }
    return c;
  }), x, y);
}
// a missile (MISSILE_ART) smoothed, shaded round like a tube, and turned to angle a (0 = up)
function fineMissile(look, a, frame) {
  const N = 64, k = ((Math.round(a / (Math.PI * 2) * N) % N) + N) % N;
  return fineKeep("missile" + look + "|" + k + "|" + frame, () => {
    const M = MISSILE_ART[look], art = fineKeep("missileArt" + look + "|" + frame, () => {
      const c = fineRows(M.art[frame], ch => M.cols[ch] || null), g = c.getContext("2d");
      g.globalCompositeOperation = "source-atop";
      const light = g.createLinearGradient(0, 0, c.width, 0);
      light.addColorStop(0, "rgba(255,255,255,0.3)"); light.addColorStop(0.45, "rgba(255,255,255,0)"); light.addColorStop(1, "rgba(0,0,20,0.45)");
      g.fillStyle = light; g.fillRect(0, 0, c.width, c.height);
      return c;
    });
    const w = art.width, h = art.height, n = Math.ceil(Math.hypot(w, h)) | 1, half = (n - 1) / 2, th = k / N * Math.PI * 2, cos = Math.cos(th), sin = Math.sin(th);
    const src = new Uint32Array(art.getContext("2d").getImageData(0, 0, w, h).data.buffer), c = fineCanvas(n, n), g = c.getContext("2d"), img = g.createImageData(n, n), D = new Uint32Array(img.data.buffer);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const ox = x - half, oy = y - half, u = Math.round(ox * cos + oy * sin + (w - 1) / 2), v = Math.round(-ox * sin + oy * cos + (h - 1) / 2);
      if (u >= 0 && v >= 0 && u < w && v < h) D[y * n + x] = src[v * w + u];
    }
    g.putImageData(img, 0, 0);
    return c;
  });
}
// a motor's flame: from (x, y) back along (-dx, -dy), len px long and half px wide on each side, colors from hot to cool
function fineFlame(x, y, dx, dy, len, half, cols) {
  for (let k = Math.round(len * FINE); k >= 0; k--) {
    const f = k / (len * FINE + 1), r = (half + 0.75) * Math.sqrt(1 - f) * (0.85 + Math.random() * 0.3), at = [x - dx * k / FINE, y - dy * k / FINE - TOP];
    ctx.globalAlpha = 1 - f * 0.55;
    fineDisc(at[0], at[1], r, cols[Math.min(cols.length - 1, Math.floor((f + 0.25) * cols.length))]);
    if (f < 0.6) fineDisc(at[0], at[1], r * 0.45, cols[Math.floor(f * cols.length)]);
  }
  ctx.globalAlpha = 1;
}

// ---------- wrecks, haulers and boxes ----------
// Light on something painted from flat blocks: every edge where a color ends gets a bright dot row on top and a dark one
// under it, and plain plating gets a faint grain.
function finePlating(c, grain = 0.05) {
  const w = c.width, h = c.height, g = c.getContext("2d"), img = g.getImageData(0, 0, w, h), D = new Uint32Array(img.data.buffer), S = D.slice(), B = img.data;
  const lum = i => { const v = S[i]; return (v & 255) + (v >> 8 & 255) + (v >> 16 & 255); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!(S[i] >>> 24)) continue;
    const up = y ? S[i - w] : 0, dn = y < h - 1 ? S[i + w] : 0, n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, r = n - Math.floor(n);
    let k = 1 + (r - 0.5) * grain * 2;
    if (up !== S[i] && (!(up >>> 24) || lum(i - w) < lum(i))) k *= 1.35; else if (dn !== S[i] && (!(dn >>> 24) || lum(i + w) < lum(i))) k *= 0.68;
    for (let q = 0; q < 3; q++) B[i * 4 + q] = Math.min(255, B[i * 4 + q] * k);
  }
  g.putImageData(img, 0, 0);
  return c;
}
// the derelict's dots over its blocks (EV_TYPES.derelict.paint, game/events.js): panel seams, rivets, scorches and lit window panes
function fineWreck(c, W, H, R) {
  const g = c.getContext("2d"), q = 1 / FINE, dot = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  g.globalCompositeOperation = "source-atop";
  for (let x = 16; x < W - 28; x += 3.5) { dot(snap(x), 9, q, H - 18, "rgba(0,0,0,0.28)"); for (let y = 11; y < H - 10; y += 2) dot(snap(x) + q, y, q, q, "rgba(255,255,255,0.22)"); }
  for (const y of [12, H / 2, H - 13]) dot(14, snap(y), W - 40, q, "rgba(0,0,0,0.35)");
  for (let i = 0; i < 26; i++) {                         // scorches and scratches
    const x = 4 + R(i + 200) * (W - 10), y = 3 + R(i + 230) * (H - 6), n = 2 + R(i + 260) * 5;
    for (let k = 0; k < n * FINE; k++) dot(snap(x + k * q), snap(y + k * q * (R(i + 290) - 0.5)), q, q, i % 3 ? "rgba(0,0,0,0.4)" : "rgba(200,210,230,0.35)");
  }
  g.globalCompositeOperation = "source-over";
  return finePlating(c, 0.07);
}
// the convoy's hauler (EV_TYPES.convoy, game/events.js), flying right; its middle is the picture's middle
function fineHauler(w, hit) {
  return fineKeep("hauler" + w + hit, () => {
    const hw = w / 2, h = 19, c = fineCanvas((w + 4) * FINE, h * FINE), g = c.getContext("2d"), q = 1 / FINE;
    g.scale(FINE, FINE); g.translate(hw + 2, 9);
    const px = (x, y, a, b, col) => { g.fillStyle = hit ? "#ffffff" : col; g.fillRect(snap(x), snap(y), a, b); };
    const pods = ["#ffb347", "#3fd0b0"], np = Math.floor((w - 16) / 6);
    for (let i = 0; i < np; i++) for (const s of [0, 1]) {                                // cargo pods, strapped above and below
      const x = -hw + 6 + i * 6, y = s ? 3 : -7, ph = s ? 4 : 5, col = pods[(i + s) % 2];
      px(x, y + q, 5, ph - 2 * q, col); px(x + q, y, 5 - 2 * q, ph, col);
      px(x + q, y + q, 5 - 2 * q, q, mixHex(col, "#ffffff", 0.6)); px(x + q, y + ph - 2 * q, 5 - 2 * q, q, mixHex(col, "#000000", 0.45));
      for (const k of [1.33, 3.33]) px(x + k, y, q, ph, mixHex(col, "#000000", 0.5));
      px(x + 2, y + 1.66, 1, 1, mixHex(col, "#ffffff", 0.35));
    }
    px(-hw + 3, -2, w - 9, 5, "#c8d8ec");                                              // body
    px(-hw + 3, -2, w - 9, q, "#ffffff"); px(-hw + 3, 1, w - 9, 2, "#9fb0c8"); px(-hw + 3, 2.33, w - 9, 2 * q, "#6a7c96");
    for (let x = -hw + 5; x < hw - 7; x += 2) { px(x, -1.66, q, 4.33, "#8a9cb6"); px(x + 1, -0.33, q, q, "#5a6a84"); }
    for (let k = 0; k < 6 * FINE; k++) { const t = 1 - k / (6 * FINE), b = Math.round(2.4 * Math.sqrt(t) * FINE); px(hw - 6 + k * q, 0.33 - b * q, q, (2 * b + 1) * q, "#c8d8ec"); px(hw - 6 + k * q, 0.33 - b * q, q, q, "#ffffff"); px(hw - 6 + k * q, 0.33 + b * q, q, q, "#6a7c96"); }   // a rounded nose
    px(hw - 5, -1.33, 2.33, 1.33, "#1f7fc0"); px(hw - 5, -1.33, 2.33, q, "#9fe8ff"); px(hw - 4, -1, 1, 2 * q, "#3fc8ff");      // cockpit
    px(-hw, -3, 4, 7, "#6a7c96"); px(-hw, -3, 4, q, "#a8b8d0"); px(-hw, 3.66, 4, q, "#3c4a60"); px(-hw + 3, -3, q, 7, "#3c4a60");   // engines
    for (const y of [-2.33, 1.33]) { px(-hw, y, 1.33, 2, "#2a3446"); px(-hw, y + q, 1, 1.33, "#dffaff"); }
    return c;
  });
}
// a container on the derelict's racks: ribbed, with a label (col null = blown open)
function fineCrate(col, w, h, hurt) {
  return fineKeep("rackBox" + col + w + "x" + h + hurt, () => {
    const c = fineCanvas(w * FINE, h * FINE), g = c.getContext("2d"), W = c.width, H = c.height, dot = (x, y, a, b, k) => { g.fillStyle = k; g.fillRect(x, y, a, b); };
    if (!col) {                                          // torn open: a dark hold with bent walls
      dot(0, 0, W, H, "#4a505e"); dot(2, 2, W - 4, H - 3, "#0c0e12"); dot(0, 0, W, 1, "#7a8296");
      for (let x = 5; x < W - 4; x += 6) dot(x, 3, 1, H - 5, "#1c2028");
      for (const [x, n] of [[3, 3], [9, 5], [16, 2], [22, 4]]) dot(x, 1, 2, n, "#5e6577");
      return c;
    }
    const hi = mixHex(col, "#ffffff", 0.5), lo = mixHex(col, "#000000", 0.3), deep = mixHex(col, "#000000", 0.6);
    dot(0, 0, W, H, col); dot(0, 0, W, 1, hi); dot(0, H - 2, W, 2, lo); dot(0, H - 1, W, 1, deep); dot(0, 0, 1, H, hi); dot(W - 1, 0, 1, H, deep);
    for (let x = 4; x < W - 2; x += 4) { dot(x, 2, 1, H - 4, lo); dot(x + 1, 2, 1, H - 4, hi); }
    dot(3, 5, 9, 6, deep); dot(4, 6, 7, 4, "#e8eef6"); dot(5, 7, 5, 1, deep); dot(5, 9, 3, 1, deep);    // the label
    if (hurt) for (let k = 0; k < 9; k++) dot(16 + k % 5 + (k >> 2), 2 + k, 2, 2, k % 3 ? "#000000" : deep);   // cracked
    return c;
  });
}
// a supply pod: a canister with a lit window, in its kind's color
function finePod(col, lit) {
  return fineKeep("pod" + col + lit, () => fineRows(["..ddd..", ".dhhhd.", "dhcccld", "dcwwwld", "dhcccld", ".dllld.", "..ddd.."],
    ch => ({ d: "#1a2433", h: mixHex(col, "#ffffff", 0.6), c: col, l: mixHex(col, "#000000", 0.35), w: lit ? "#ffffff" : mixHex(col, "#ffffff", 0.75) })[ch] || null));
}
// the Supply Depot's station: turning arms with docks at their ends round a ring-shaped hub
function drawFineStation(d, R) {
  const a = d.t * 0.8, hub = R * 0.4, x = d.x, y = d.y, q = 1 / FINE;
  for (let k = 0; k < 4; k++) {
    const c = Math.cos(a + k * Math.PI / 2), s = Math.sin(a + k * Math.PI / 2), on = Math.floor(d.t * 4 + k) % 2;
    for (let r = hub; r < R - 1; r += 0.5) {
      const seam = Math.floor(r) % 3 === 0;
      fineDisc(x + c * r, y + s * r, 1.15, seam ? "#2f474c" : "#4a6a70");
    }
    for (let r = hub; r < R - 1; r += q) fineDisc(x + c * r - 0.45, y + s * r - 0.45, 0.35, "#7fa4aa");
    for (let v = -2.4; v <= 2.4; v += 0.4) fineDisc(x + c * (R - 1.2) - s * v, y + s * (R - 1.2) + c * v, 0.8, "#9fc4c8");       // the dock
    fineDisc(x + c * R, y + s * R, 1.1, on ? "#ffffff" : "#6ffff0");
  }
  for (const [r, col] of [[hub + 0.7, "#16292d"], [hub + 0.3, "#8fd8d4"], [hub - 0.5, "#2a4a50"], [hub * 0.66, "#6ffff0"], [hub * 0.52, "#2f8a88"]]) fineDisc(x, y, r, col);
  for (let k = 0; k < 10; k++) { const w = -a * 1.5 + k / 10 * Math.PI * 2; fineDisc(x + Math.cos(w) * (hub * 0.8), y + Math.sin(w) * (hub * 0.8), 0.4, (k + Math.floor(d.t * 3)) % 5 ? "#bffff8" : "#ffffff"); }   // windows
  fineDisc(x, y, hub * 0.3, "#e8fffd");
}
