"use strict";
/* NOVA asset viewer: the SPRITE EDITOR (its own tab, or ✎ EDIT on any sprite).
   Paint the pixel rows of any sprite in data/sprites.js, or make a new one,
   and see it as the game draws it (turned through the 32 headings for a ship,
   both frames for an enemy, tinted with any sector palette).
   - SAVE keeps it in MY SPRITES on this device (localStorage "nova.dev.mysprites").
   - COPY CODE copies its entry for SPRITES in data/sprites.js.
   - ADD TO GAME (in Scriptable, through NOVA-assets.js) writes it into
     data/sprites.js: an existing sprite gets its rows (and colors, if you changed
     them) replaced in place, comments kept; a new one goes in a "my sprites"
     section at the end of SPRITES. The old file is backed up first.
   - USE ON SHIP (ship_* sprites) sets that ship's sprite in data/config/ships.js.
   ART: FINE edits the art the game draws (data/sprites-fine.js, 3 x 3 dots for
   every pixel); ART: NORMAL edits data/sprites.js, which still sets the hitbox,
   nozzles, muzzles and wing racks. A sprite with no fine art gets a
   smoothed copy of its normal art to start from.
   Colors are the letters of the sprite's colors map. Ship sprites with no map
   use the fleet's colors (PALETTE.shipColors in data/palette.js): on those, a
   color change or + FLEET COLOR goes to the fleet, for every such ship, and
   ADD TO GAME writes it into data/palette.js too; THIS SHIP ONLY gives the
   ship a map of its own instead. Tokens work as in the game: "#rrggbb", "player",
   "violet", "pal.<key>", "enemy.<id>[.hi|.dark|.deep]".
   viewer.js calls novaSpriteEditor.mount() when the tab opens. */
window.novaSpriteEditor = (function () {
  const DRAFT = "nova.dev.spriteeditor", MINE = "nova.dev.mysprites";
  const NORMAL_FILE = "data/sprites.js", FINE_FILE = "data/sprites-fine.js", CONFIG = "data/config/ships.js", PAL_FILE = "data/palette.js", FLEET = "nova.dev.fleetcolors";
  const HEADER = "  // ---------------- my sprites (made in the asset viewer's SPRITE EDITOR) ----------------";
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const EDIT_KEY = "__spriteEditor";              // the draft's name in SPRITES while it is drawn
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const copy = o => JSON.parse(JSON.stringify(o));
  const validName = n => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(n || "") && n !== EDIT_KEY;
  const TAU = Math.PI * 2;

  // the open sprite's file and table: the normal art's or the fine art's
  const fileNow = () => ed.fine ? FINE_FILE : NORMAL_FILE;
  const tableOf = fine => fine ? FINE_SPRITES : SPRITES;
  const frameNames = (key, pair) => pair ? [key + "0", key + "1"] : [key];
  const hasArt = (key, pair, fine) => frameNames(key, pair).every(n => tableOf(fine)[n]);
  const mineKey = e => e.key + (e.fine ? "@fine" : "");       // its name in MY SPRITES
  const mineName = k => k.replace("@fine", " (fine)");
  const FK = 3;                                   // fine dots per pixel, each way (data/sprites-fine.js)

  // ed: { key, fine, pair (two frames: key0 + key1), frames: [rows[]], f, colors: {letter: token} | null (= ship colors),
  //       colorsDirty, isNew }
  let mine = load(MINE, {});
  let ed = load(DRAFT, null);
  let api = null, root = null, tool = "pen", mirror = false, letter = "A", status = "", armed = "", newForm = false;
  let undo = [], redo = [], shipTarget = "", onion = true, zoom = 1, brush = 1, viewAt = null;     // viewAt: how far a zoomed grid is scrolled (null = its middle)
  const keep = () => store(DRAFT, ed);
  // the fleet's ship colors with your unsaved changes (null = none)
  let fleet = load(FLEET, null);
  const fleetNow = () => fleet || PALETTE.shipColors;
  const fleetDirty = () => !!fleet && JSON.stringify(fleet) !== JSON.stringify(PALETTE.shipColors);
  const keepFleet = () => { if (fleet && !fleetDirty()) fleet = null; store(FLEET, fleet); };
  if (fleet && !fleetDirty()) keepFleet();

  // ---------- reading sprites ----------
  // the pairs (<name>0 + <name>1) and singles in SPRITES (or FINE_SPRITES), for the picker
  function spriteList(fine) {
    const T = tableOf(fine), keys = Object.keys(T).filter(k => k !== EDIT_KEY), out = [];
    for (const k of keys) {
      if (/1$/.test(k) && T[k.slice(0, -1) + "0"]) continue;
      if (/0$/.test(k) && T[k.slice(0, -1) + "1"]) out.push({ key: k.slice(0, -1), pair: true });
      else out.push({ key: k, pair: false });
    }
    return out;
  }
  function fromGame(key, pair, fine) {
    const defs = frameNames(key, pair).map(n => tableOf(fine)[n]);
    if (!defs[0] || (pair && !defs[1])) return null;
    const w = Math.max(...defs.map(d => Math.max(...d.rows.map(r => r.length))));
    return { key, pair, fine: !!fine, f: 0, isNew: false, colorsDirty: false,
      frames: defs.map(d => d.rows.map(r => r.padEnd(w, "."))),
      colors: defs[0].colors ? copy(defs[0].colors) : null };
  }
  function open(key, pair, fine) {
    const saved = mine[key + (fine ? "@fine" : "")];
    const e = saved && saved.pair === !!pair ? copy(saved) : fromGame(key, pair, fine);
    if (!e) return false;
    if (saved && !hasArt(key, pair, fine)) e.isNew = true;
    start(e, saved ? "Opened your saved copy from MY SPRITES." : "");
    return true;
  }
  // put a sprite on the grid, with nothing to undo
  function start(e, msg) { ed = e; undo = []; redo = []; armed = ""; newForm = false; status = msg; zoom = 1; viewAt = null; pickLetter(); keep(); build(); }
  // rows with FK x FK dots for every letter, diagonal steps smoothed (smoothGrid in engine/fine.js)
  function fineRowsOf(rows) {
    const w = rows[0].length, h = rows.length, g = new Uint32Array(w * h);
    rows.forEach((r, y) => { for (let x = 0; x < w; x++) g[y * w + x] = r[x] === "." ? 0 : r.charCodeAt(x); });
    const out = smoothGrid(g, w, h);
    return Array.from({ length: h * FK }, (_, y) => Array.from(out.subarray(y * w * FK, (y + 1) * w * FK), c => c ? String.fromCharCode(c) : ".").join(""));
  }
  // fine art to start from: the normal art (e), smoothed, with a color map of its own
  const fineFrom = e => ({ key: e.key, pair: e.pair, fine: true, f: 0, isNew: !hasArt(e.key, e.pair, true), colorsDirty: true, frames: e.frames.map(fineRowsOf), colors: copy(e.colors || fleetNow()) });
  // the ART buttons: the same sprite's other art
  function toArt(fine) {
    if (ed.fine === !!fine) return;
    const { key, pair } = ed;
    if (open(key, pair, fine)) return;
    if (!fine) return say(key + " only has fine art.");
    start(fineFrom(ed), key + " has no fine art yet. This is its normal art, smoothed: paint on it, then SAVE or ADD TO GAME.");
  }
  function remake() {
    const n = mine[ed.key] && mine[ed.key].pair === ed.pair ? mine[ed.key] : fromGame(ed.key, ed.pair, false);
    if (!n) return say(ed.key + " has no normal art to start from.");
    snap();
    const e = fineFrom(n);
    ed.frames = e.frames; ed.colors = e.colors; ed.colorsDirty = true;
    pickLetter(); changed(); build(); say("Started over from the normal art, smoothed (UNDO brings your art back).");
  }
  const colorsNow = () => ed.colors || fleetNow();
  const isLit = () => ed.fine && !!(FINE_SPRITES[ed.key] || {}).heights;   // turned and lit by its height map (litSprite)
  const onFleet = () => !ed.colors;            // a ship sprite on the fleet's colors
  const isShip = () => ed.key.startsWith("ship_");
  const W = () => ed.frames[0][0].length, H = () => ed.frames[0].length;
  function pickLetter() { const c = colorsNow(); if (!(letter in c)) letter = Object.keys(c)[0] || "A"; }

  // ---------- editing ----------
  const state = () => JSON.stringify({ frames: ed.frames, colors: ed.colors, colorsDirty: ed.colorsDirty, fleet });
  function snap() { undo.push(state()); if (undo.length > 80) undo.shift(); redo = []; }
  function restore(s) { const o = JSON.parse(s); ed.frames = o.frames; ed.colors = o.colors; ed.colorsDirty = o.colorsDirty; fleet = o.fleet; keepFleet(); if (ed.f >= ed.frames.length) ed.f = 0; }
  function changed() { armed = ""; keep(); refresh(); }
  const rowsNow = () => ed.frames[ed.f];
  function setPx(x, y, ch) {
    const rows = rowsNow();
    if (y < 0 || y >= rows.length || x < 0 || x >= rows[y].length || rows[y][x] === ch) return false;
    rows[y] = rows[y].slice(0, x) + ch + rows[y].slice(x + 1);
    return true;
  }
  function paint(x, y, ch) {
    const o = (brush - 1) >> 1;                 // the brush's middle dot is the one you touch
    let a = false;
    for (let j = y - o; j < y - o + brush; j++) for (let i = x - o; i < x - o + brush; i++) {
      a = setPx(i, j, ch) || a;
      if (mirror) a = setPx(W() - 1 - i, j, ch) || a;
    }
    return a;
  }
  function fill(x, y, ch) {
    const rows = rowsNow(), from = rows[y] && rows[y][x];
    if (from == null || from === ch) return;
    const q = [[x, y]], seen = new Set();
    while (q.length) {
      const [px, py] = q.pop(), k = px + "," + py;
      if (seen.has(k) || px < 0 || py < 0 || px >= W() || py >= H() || rows[py][px] !== from) continue;
      seen.add(k); setPx(px, py, ch);
      q.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
  }
  function shift(dx, dy) {
    snap();
    ed.frames[ed.f] = rowsNow().map((r, y, all) => {
      const src = all[(y - dy + all.length) % all.length];
      return src.split("").map((_, x) => src[(x - dx + src.length) % src.length]).join("");
    });
    changed();
  }
  function flipArt(h) {
    snap();
    ed.frames[ed.f] = h ? rowsNow().map(r => r.split("").reverse().join("")) : rowsNow().slice().reverse();
    changed();
  }
  // grow or shrink: ships stay square and centered (a ring of pixels at a time), the rest change at the right / bottom
  function resize(dw, dh) {
    snap();
    ed.frames = ed.frames.map(rows => {
      let r = rows.slice();
      if (isShip()) {
        const d = dw;   // +1 adds a ring, -1 takes one off
        if (d > 0) { r = r.map(s => "." + s + "."); const blankRow = ".".repeat(r[0].length); r = [blankRow].concat(r, [blankRow]); }
        else if (r.length > 3) r = r.slice(1, -1).map(s => s.slice(1, -1));
        return r;
      }
      if (dw > 0) r = r.map(s => s + ".");
      if (dw < 0 && r[0].length > 1) r = r.map(s => s.slice(0, -1));
      if (dh > 0) r.push(".".repeat(r[0].length));
      if (dh < 0 && r.length > 1) r.pop();
      return r;
    });
    changed(); build();
  }
  // a color change goes to the sprite's own map, or to the fleet's colors for a ship on them
  function setColor(k, tok, noSnap) {
    if (!noSnap) snap();
    if (onFleet()) { fleet = fleet || copy(PALETTE.shipColors); fleet[k] = tok; keepFleet(); }
    else { ed.colors[k] = tok; ed.colorsDirty = true; }
    armed = ""; keep();
  }
  function addColor() {
    const c = colorsNow(), k = LETTERS.split("").find(l => !(l in c));
    if (!k) return say("Every letter is used.");
    setColor(k, "#ff00ff"); letter = k; changed(); build();
    if (onFleet()) say("Fleet color " + k + " added. Pick its color, paint with it, then ADD TO GAME puts it in data/palette.js for every ship.");
  }
  // fleet-colored ship sprites (in the game, plus the one open) that paint with letter k
  const fleetUsers = k => Object.keys(SPRITES).filter(n => n.startsWith("ship_") && !SPRITES[n].colors && n !== ed.key && SPRITES[n].rows.some(r => r.includes(k)));
  function dropColor(k) {
    if (ed.frames.some(rows => rows.some(r => r.includes(k)))) return say("Letter " + k + " is still painted. Paint over it first (FILL helps).");
    if (onFleet()) { const u = fleetUsers(k); if (u.length) return say("Fleet color " + k + " is used by " + u.join(", ") + ", so it stays."); }
    snap();
    if (onFleet()) { fleet = fleet || copy(PALETTE.shipColors); delete fleet[k]; keepFleet(); }
    else { delete ed.colors[k]; ed.colorsDirty = true; }
    pickLetter(); changed(); build();
  }
  // a ship's own colors (a copy of the fleet's), or back to the fleet's
  function ownColors() { snap(); ed.colors = copy(fleetNow()); ed.colorsDirty = true; changed(); build(); say(ed.key + " has its own colors now: color changes stay on this ship."); }
  function backToFleet() {
    const used = new Set(ed.frames.flat().join("").replace(/\./g, "")), miss = [...used].filter(k => !(k in fleetNow()));
    if (miss.length) return say("The fleet has no color " + miss.join(", ") + ". Paint over it, or add it as a FLEET COLOR first.");
    snap(); ed.colors = null; ed.colorsDirty = true; pickLetter(); changed(); build(); say(ed.key + " uses the fleet's colors again.");
  }
  // data/palette.js with the fleet's colors changed: values in place (comments kept), new letters at the end
  function fleetFileText(t) {
    const s = t.indexOf("shipColors:");
    if (s < 0) return null;
    const open = t.indexOf("{", s), close = matchClose(t, open);
    if (close < 0) return null;
    let body = t.slice(open + 1, close);
    const old = PALETTE.shipColors, now = fleetNow();
    const line = k => new RegExp("(^|\\n)([ \\t]*)" + k + "\\s*:\\s*(\"[^\"]*\"|'[^']*')([ \\t]*,)?[^\\n]*");
    for (const k of Object.keys(old)) {
      const re = line(k);
      if (!re.test(body)) return null;
      if (!(k in now)) body = body.replace(re, "");
      else if (now[k] !== old[k]) body = body.replace(re, (m, nl, ind, v) => m.replace(v, q(now[k])));
    }
    const add = Object.keys(now).filter(k => !(k in old));
    if (add.length) {
      const cut = body.lastIndexOf("\n");      // before the closing brace's line
      const ind = (/\n([ \t]*)\S/.exec(body) || [, "    "])[1];
      body = body.slice(0, cut).replace(/("[^"]*"|'[^']*')([ \t]*)(\/\/[^\n]*)?$/, (m, v, sp, c) => v + "," + sp + (c || ""))
        + add.map(k => "\n" + ind + keyText(k) + ": " + q(now[k]) + ",        // added in the SPRITE EDITOR").join("") + body.slice(cut);
    }
    return t.slice(0, open + 1) + body + t.slice(close);
  }

  // ---------- making a new sprite ----------
  // ships turn about their center, so they are square: pad the shorter side on both ends
  function square(rows) {
    const w = rows[0].length, h = rows.length, n = Math.max(w, h);
    const l = Math.floor((n - w) / 2), t = Math.floor((n - h) / 2);
    const out = rows.map(r => ".".repeat(l) + r + ".".repeat(n - w - l));
    const blankRow = ".".repeat(n);
    return Array.from({ length: t }, () => blankRow).concat(out, Array.from({ length: n - h - t }, () => blankRow));
  }
  function makeNew(name, kind, w, h, fromCurrent) {
    if (!validName(name)) return say("The name must be letters, digits or _ and can't start with a digit.");
    if (kind === "ship" && !name.startsWith("ship_")) name = "ship_" + name;
    const pair = kind === "enemy";
    const taken = pair ? (SPRITES[name + "0"] || SPRITES[name + "1"] || SPRITES[name]) : (SPRITES[name] || SPRITES[name + "0"]);
    if (taken || mine[name]) return say(name + " is taken. Pick another name, or open it from the list.");
    w = Math.max(1, Math.min(64, w | 0)); h = kind === "ship" ? w : Math.max(1, Math.min(64, h | 0));
    const blankRows = Array.from({ length: h }, () => ".".repeat(w));
    let frames = pair ? [blankRows, blankRows.slice()] : [blankRows];
    let colors = kind === "ship" ? null : kind === "enemy" ? ENEMY_KEYS("manta") : { W: "#ffffff", A: "#a9c0d6", D: "#62798f", K: "#2c3a52" };
    if (fromCurrent && ed && ed.fine) return say("A new sprite starts with its normal art. Switch to ART: NORMAL and copy that; its fine art comes after.");
    if (fromCurrent && ed) {
      const src = ed.frames.map(r => r.slice());
      frames = pair ? [src[0], (src[1] || src[0]).slice()] : [src[ed.f]];
      colors = ed.colors ? copy(ed.colors) : (kind === "ship" ? null : copy(PALETTE.shipColors));
      if (kind === "ship") frames = frames.map(square);
    }
    start({ key: name, pair, fine: false, f: 0, isNew: true, colorsDirty: !!colors, frames, colors },
      "New sprite " + name + (pair ? " (frames " + name + "0 and " + name + "1)" : "") + ". Paint it, then SAVE or ADD TO GAME. ART: FINE then makes its fine art from it.");
  }

  // ---------- the code for data/sprites.js or data/sprites-fine.js ----------
  const q = s => JSON.stringify(s);
  const keyText = k => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : q(k);
  function colorsCode(c) { return "{ " + Object.entries(c).map(([k, v]) => keyText(k) + ": " + q(v)).join(", ") + " }"; }
  function entryCode(name, rows, colors) {
    return "  " + name + ": { rows: [\n" + rows.map(r => "    " + q(r)).join(",\n") + " ]" + (colors ? ",\n    colors: " + colorsCode(colors) : "") + " },";
  }
  const names = () => frameNames(ed.key, ed.pair);
  const allCode = () => names().map((n, i) => entryCode(n, ed.frames[i], ed.colors)).join("\n");

  // scanning the file's text: skips strings and comments
  function skipStr(t, i) { const qc = t[i]; for (i++; i < t.length && t[i] !== qc; i++) if (t[i] === "\\") i++; return i; }
  function matchClose(t, i) {                 // t[i] is ( [ or {; returns the index of its match
    let depth = 0;
    for (; i < t.length; i++) {
      const c = t[i];
      if (c === '"' || c === "'" || c === "`") { i = skipStr(t, i); continue; }
      if (c === "/" && t[i + 1] === "/") { i = t.indexOf("\n", i); if (i < 0) return -1; continue; }
      if (c === "/" && t[i + 1] === "*") { i = t.indexOf("*/", i + 2) + 1; if (i <= 0) return -1; continue; }
      if (c === "(" || c === "[" || c === "{") depth++;
      else if ((c === ")" || c === "]" || c === "}") && --depth === 0) return i;
    }
    return -1;
  }
  function valueEnd(t, i) {                   // from the start of a value: the index of the , or } that ends it
    let depth = 0;
    for (; i < t.length; i++) {
      const c = t[i];
      if (c === '"' || c === "'" || c === "`") { i = skipStr(t, i); continue; }
      if (c === "/" && t[i + 1] === "/") { i = t.indexOf("\n", i); if (i < 0) return -1; continue; }
      if (c === "/" && t[i + 1] === "*") { i = t.indexOf("*/", i + 2) + 1; if (i <= 0) return -1; continue; }
      if (c === "(" || c === "[" || c === "{") depth++;
      else if (c === ")" || c === "]" || c === "}") { if (depth === 0) return i; depth--; }
      else if (c === "," && depth === 0) return i;
    }
    return -1;
  }
  function spritesBlock(t) {
    const s = t.indexOf(ed.fine ? "const FINE_SPRITES = {" : "const SPRITES = {");
    if (s < 0) return null;
    const open = t.indexOf("{", s), close = matchClose(t, open);
    return close < 0 ? null : { open, close };
  }
  // an entry in SPRITES: { start, open, close } (open/close = its braces)
  function findEntry(t, bl, name) {
    const re = new RegExp("\\n([ \\t]*)" + name.replace(/\$/g, "\\$") + "\\s*:\\s*\\{", "g");
    re.lastIndex = bl.open;
    let m;
    while ((m = re.exec(t)) && m.index < bl.close) {
      const open = m.index + m[0].length - 1, close = matchClose(t, open);
      if (close > 0) return { start: m.index + 1, open, close };
    }
    return null;
  }
  // put the draft's rows (and colors, if changed) into one entry's text
  function patchEntry(t, e, rows, colors, writeColors) {
    const body = t.slice(e.open, e.close + 1);
    const rm = /rows\s*:\s*\[/.exec(body);
    if (!rm) return null;
    const ro = e.open + rm.index + rm[0].length - 1, rc = matchClose(t, ro);
    const inner = t.slice(ro, rc), first = inner.indexOf('"'), last = inner.lastIndexOf('"');
    if (first < 0) return null;
    const ind = (/\n([ \t]*)"/.exec(inner) || [, "    "])[1];
    const rowsText = rows.map(q).join(",\n" + ind);
    let out = t.slice(0, ro + first) + rowsText + t.slice(ro + last + 1);
    if (!writeColors) return out;
    // the colors, as a literal map (the old value, e.g. ENEMY_KEYS("raider"), gives way to it)
    const delta = rowsText.length - (last + 1 - first);
    const close2 = e.close + delta, open2 = e.open;
    const body2 = out.slice(open2, close2 + 1), cm = /(^|[\s,{])colors\s*:\s*/.exec(body2);
    if (!colors) {                           // back on the fleet's colors: take the map out
      if (!cm) return out;
      const from = open2 + cm.index + cm[1].length, ve = valueEnd(out, open2 + cm.index + cm[0].length);
      return out.slice(0, from).replace(/,\s*$/, "") + (out[ve] === "}" ? " " : "") + out.slice(ve);
    }
    if (cm) {
      const vs = open2 + cm.index + cm[0].length, ve = valueEnd(out, vs);
      return out.slice(0, vs) + colorsCode(colors) + out.slice(ve);
    }
    const rc2 = matchClose(out, ro);        // no colors yet: add them after the rows
    return out.slice(0, rc2 + 1) + ",\n    colors: " + colorsCode(colors) + out.slice(rc2 + 1);
  }
  function inFile() {
    const t = (api.FILES || {})[fileNow()]; if (!t) return false;
    const bl = spritesBlock(t); return !!bl && names().every(n => findEntry(t, bl, n));
  }
  function nextFileText() {
    const FILE = fileNow();
    let t = (api.FILES || {})[FILE];
    if (t == null) return { err: FILE + " wasn't passed in. " + (ed.fine ? "Copy the newest NOVA-assets.js into the Scriptable folder and relaunch it." : "Relaunch NOVA-assets.js.") };
    let bl = spritesBlock(t);
    if (!bl) return { err: "Couldn't find the sprites in " + FILE + "." };
    const found = names().map(n => findEntry(t, bl, n));
    if (found.every(Boolean)) {
      for (let i = names().length - 1; i >= 0; i--) {   // the later entry first, so the earlier one's place holds
        const e = findEntry(t, spritesBlock(t), names()[i]);
        const next = patchEntry(t, e, ed.frames[i], ed.colors, ed.colorsDirty);
        if (next == null) return { err: "Couldn't read the rows of " + names()[i] + " in " + FILE + "." };
        t = next;
      }
      return { text: t, replaced: true };
    }
    if (found.some(Boolean)) return { err: "Only some of " + names().join(" / ") + " are in " + FILE + ". Rename this one." };
    let head = t.slice(0, bl.close).replace(/\s*$/, "").replace(/([}\])])$/, "$1,");      // the last entry may have no comma
    if (!t.slice(bl.open, bl.close).includes(HEADER.trim())) head += "\n\n" + HEADER;
    return { text: head + "\n" + allCode() + "\n" + t.slice(bl.close) };
  }
  // fine art must be exactly FK times the normal art's size; "" = it is (or it has no normal art)
  function sizeProblem() {
    for (const [i, n] of names().entries()) {
      const s = SPRITES[n];
      if (!s) { if (FINE_SPRITES[n]) continue; return "ADD TO GAME the normal art of " + ed.key + " first (ART: NORMAL)."; }
      const w = Math.max(...s.rows.map(r => r.length)) * FK, h = s.rows.length * FK;
      if (ed.frames[i][0].length !== w || ed.frames[i].length !== h) return "Not saved: " + n + "'s normal art is " + w / FK + " x " + h / FK + ", so its fine art must be " + w + " x " + h + ". START FROM NORMAL ART makes one that fits.";
    }
    return "";
  }
  function addToGame() {
    if (!api.CAN_SAVE) return say("ADD TO GAME works when you open the viewer with NOVA-assets.js in Scriptable. Here, use COPY CODE.");
    const FILE = fileNow(), size = ed.fine ? sizeProblem() : "";
    if (size) return say(size);
    const r = nextFileText();
    if (r.err) return say(r.err);
    try { new Function(r.text); } catch (e) { return say("That would break " + FILE + " (" + e.message + "). Nothing was saved."); }
    let palText = null;
    if (fleetDirty()) {
      const pt = (api.FILES || {})[PAL_FILE];
      if (pt == null) return say("data/palette.js wasn't passed in. Relaunch NOVA-assets.js.");
      palText = fleetFileText(pt);
      if (palText == null) return say("Couldn't find every fleet color in shipColors in data/palette.js. Nothing was saved.");
      try { new Function(palText); } catch (e) { return say("That would break data/palette.js (" + e.message + "). Nothing was saved."); }
    }
    if (armed !== "add") { armed = "add"; status = (r.replaced ? "Tap again to replace " : "Tap again to add ") + names().join(" and ") + " in " + FILE + (palText ? " and save the fleet colors in data/palette.js" : "") + " (the old files are backed up)."; return refresh(); }
    armed = "";
    say("Saving...");
    const palSaved = palText ? api.saveFile(PAL_FILE, palText) : Promise.resolve({ ok: true });
    palSaved.then(pres => {
      if (!pres.ok) return say("Couldn't save data/palette.js: " + pres.msg + ". Nothing else was saved.");
      if (palText) {
        api.FILES[PAL_FILE] = palText;
        const sc = PALETTE.shipColors, now = copy(fleet);
        for (const k of Object.keys(sc)) delete sc[k];
        Object.assign(sc, now); fleet = null; keepFleet();
      }
      return api.saveFile(FILE, r.text);
    }).then(res => {
      if (!res) return;
      if (!res.ok) return say("Couldn't save: " + res.msg);
      api.FILES[FILE] = r.text;
      if (ed.fine) names().forEach((n, i) => { FINE_SPRITES[n] = Object.assign({}, FINE_SPRITES[n], { rows: ed.frames[i].slice(), colors: copy(ed.colors) }); });
      else names().forEach((n, i) => { SPRITES[n] = ed.colors ? { rows: ed.frames[i].slice(), colors: copy(ed.colors) } : { rows: ed.frames[i].slice() }; });
      ed.isNew = false; ed.colorsDirty = false; keep();
      if (typeof spriteCache !== "undefined") spriteCache.clear();
      if (api.changed) api.changed();
      const fineToo = !ed.fine && hasArt(ed.key, ed.pair, true);
      say("Saved in " + FILE + (palText ? " (fleet colors in data/palette.js)" : "") + ". Relaunch NOVA to see it in the game." + (r.replaced ? "" : isShip() ? " Use USE ON SHIP to fly it." : " To put it in the game, ask Claude (or set a sprite name in data/).")
        + (fineToo ? " The game draws its fine art, so switch to ART: FINE to change how it looks" + (names().some((n, i) => FINE_SPRITES[n].rows.length !== ed.frames[i].length * FK || FINE_SPRITES[n].rows[0].length !== W() * FK) ? " (its size no longer fits, so remake it there)." : ".") : ""));
      build();
    });
  }
  // USE ON SHIP: set ships[].sprite in data/config/ships.js
  function useOnShip() {
    const hull = SHIPS.find(h => h.id === shipTarget);
    if (!hull) return say("Pick a ship first.");
    if (!api.CAN_SAVE) return say("USE ON SHIP works in Scriptable. Here, set sprite: \"" + ed.key + "\" on " + hull.name + " in data/config/ships.js.");
    if (!SPRITES[ed.key] || (ed.isNew && !ed.fine)) return say("ADD TO GAME first, so data/sprites.js has " + ed.key + ".");
    const t = (api.FILES || {})[CONFIG];
    if (t == null) return say("data/config/ships.js wasn't passed in. Copy NOVA-assets.js from the NOVA folder to the Scriptable folder again, then relaunch it.");
    const sec = /\n\s*ships:\s*\[/.exec(t);                     // the ship's entry: from its name to the next ship's
    const nm = /\bname:\s*["']([^"']*)["']/g;
    nm.lastIndex = sec ? sec.index : t.length;
    let m = nm.exec(t);
    while (m && m[1] !== hull.name) m = nm.exec(t);
    if (!m) return say("Couldn't find " + hull.name + " in data/config/ships.js.");
    const after = nm.exec(t), sm = /\bsprite:\s*["']([^"']*)["']/g;
    sm.lastIndex = m.index;
    const s = sm.exec(t);
    if (!s || (after && s.index > after.index)) return say("Couldn't find " + hull.name + "'s sprite in data/config/ships.js.");
    if (s[1] === ed.key) return say(hull.name + " already uses " + ed.key + ".");
    if (armed !== "ship") { armed = "ship"; status = "Tap again to give " + hull.name + " the sprite " + ed.key + " (was " + s[1] + ") in data/config/ships.js."; return refresh(); }
    armed = "";
    const next = t.slice(0, s.index) + "sprite: \"" + ed.key + "\"" + t.slice(s.index + s[0].length);
    say("Saving...");
    api.saveFile(CONFIG, next).then(res => {
      if (!res.ok) return say("Couldn't save: " + res.msg);
      api.FILES[CONFIG] = next; hull.sprite = ed.key;
      if (typeof spriteCache !== "undefined") spriteCache.clear();
      if (api.changed) api.changed();
      say(hull.name + " now uses " + ed.key + " (data/config/ships.js). Relaunch NOVA to fly it.");
    });
  }
  function saveMine() {
    if (!validName(ed.key)) return say("The name must be letters, digits or _.");
    mine[mineKey(ed)] = copy(ed); store(MINE, mine);
    armed = ""; status = ed.key + " saved in MY SPRITES on this device." + (api.CAN_SAVE ? " ADD TO GAME puts it in " + fileNow() + "." : " COPY CODE and paste it to Claude to put it in the game.");
    build();
  }
  function copyCode() {
    const t = allCode(), code = root.querySelector(".seCode");
    const fallback = () => { code.focus(); code.select(); code.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} code.blur();
      say(ok ? "Copied. Paste it into " + fileNow() + ", or to Claude." : "Select the code below and copy it."); };
    try { navigator.clipboard.writeText(t).then(() => say("Copied. Paste it into " + fileNow() + ", or to Claude."), fallback); } catch (e) { fallback(); }
  }

  // ---------- drawing ----------
  const pal = () => (api && api.pal && api.pal()) || PALETTES[0];
  function resolved() { const c = colorsNow(), out = {}; for (const k in c) out[k] = colorOf(c[k], pal()); return out; }
  function drawGrid(cv) {
    const box = cv.parentNode.getBoundingClientRect();
    const w = W(), h = H(), cell = Math.max(ed.fine ? 2 : 4, Math.floor(Math.min((box.width - 8) / w, (box.height - 8) / h))) * zoom;
    const d = Math.min(window.devicePixelRatio || 1, Math.sqrt(8e6 / (cell * w * cell * h)));      // zoomed in: no more dots than an iPad's canvas takes
    cv.style.width = cell * w + "px"; cv.style.height = cell * h + "px";
    cv.width = Math.round(cell * w * d); cv.height = Math.round(cell * h * d);
    cv._cell = cell;
    const g = cv.getContext("2d"), z = cell * d, cols = resolved(), rows = rowsNow();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const col = cols[rows[y][x]];
      g.fillStyle = col || ((x + y) % 2 ? "#141924" : "#0d1119");
      g.fillRect(Math.floor(x * z), Math.floor(y * z), Math.ceil(z), Math.ceil(z));
    }
    if (ed.pair && onion) {                  // GHOST: the other frame, faint, to line up the animation
      const other = ed.frames[1 - ed.f];
      g.globalAlpha = 0.25;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rows[y][x] === "." && cols[other[y][x]]) { g.fillStyle = cols[other[y][x]]; g.fillRect(Math.floor(x * z), Math.floor(y * z), Math.ceil(z), Math.ceil(z)); }
      g.globalAlpha = 1;
    }
    g.strokeStyle = "rgba(255,255,255,0.10)"; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i <= w; i++) { g.moveTo(Math.round(i * z) + 0.5, 0); g.lineTo(Math.round(i * z) + 0.5, cv.height); }
    for (let j = 0; j <= h; j++) { g.moveTo(0, Math.round(j * z) + 0.5); g.lineTo(cv.width, Math.round(j * z) + 0.5); }
    g.stroke();
    if (ed.fine) {                           // brighter lines round the game's pixels
      g.strokeStyle = "rgba(255,255,255,0.22)"; g.beginPath();
      for (let i = 0; i <= w; i += FK) { g.moveTo(Math.round(i * z) + 0.5, 0); g.lineTo(Math.round(i * z) + 0.5, cv.height); }
      for (let j = 0; j <= h; j += FK) { g.moveTo(0, Math.round(j * z) + 0.5); g.lineTo(cv.width, Math.round(j * z) + 0.5); }
      g.stroke();
    }
    g.strokeStyle = mirror ? "rgba(98,234,255,0.7)" : "rgba(98,234,255,0.25)"; g.lineWidth = Math.max(1, d);   // the center lines
    g.beginPath(); g.moveTo(cv.width / 2, 0); g.lineTo(cv.width / 2, cv.height);
    if (isShip()) { g.moveTo(0, cv.height / 2); g.lineTo(cv.width, cv.height / 2); }
    g.stroke();
  }
  // the preview: the game's own sprite() / shipSprite() on the draft
  const editHull = { id: "__view_" + EDIT_KEY, name: "EDIT", sprite: EDIT_KEY };   // "__view_" so the SOUNDS tab skips it
  function drawPreview(cv, t) {
    if (!cv.isConnected) return;
    const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
    const g = cv.getContext("2d"), p = pal();
    g.fillStyle = "#000006"; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = p.star || STAR_COLOR;
    for (let i = 0; i < 40; i++) g.fillRect(((i * 7919) % 1000) / 1000 * cv.width | 0, ((i * 104729) % 997) / 997 * cv.height | 0, 2, 2);
    let imgs;
    const keepFine = FINE;
    try {
      FINE = ed.fine ? FK : 1;                 // the art being edited, whatever the viewer's ART button says
      const fr = ed.pair ? Math.floor(t * 4) % 2 : ed.f;
      if (ed.fine) FINE_SPRITES[EDIT_KEY] = SPRITES[EDIT_KEY] = { rows: ed.frames[fr], colors: ed.colors, heights: (FINE_SPRITES[ed.key] || {}).heights };
      if (isLit()) {
        spriteCache.clear();
        imgs = [litSprite(EDIT_KEY, p, 0), litSprite(EDIT_KEY, p, Math.floor(t * 6) % HEADINGS / HEADINGS * TAU)];
      } else if (isShip()) {
        if (!ed.fine) SPRITES[EDIT_KEY] = { rows: ed.frames[0], colors: colorsNow() };
        if (!SHIPS.includes(editHull)) SHIPS.push(editHull);
        spriteCache.clear();
        const head = Math.floor(t * 6) % HEADINGS;
        imgs = [shipSprite(p, 0, editHull.id, null, true), shipSprite(p, head / HEADINGS * TAU, editHull.id, null, true)];
      } else {
        if (!ed.fine) SPRITES[EDIT_KEY] = { rows: ed.frames[fr], colors: colorsNow() };
        spriteCache.clear();
        imgs = [sprite(EDIT_KEY, p, false, true), sprite(EDIT_KEY, p, true, true)];
      }
    } catch (e) { g.fillStyle = "#ff8080"; g.font = 12 * d + "px sans-serif"; g.fillText("Could not draw: " + e.message, 6 * d, 16 * d); return; }
    finally { FINE = keepFine; }
    // game size (pixelScale), then 2x and 4x of that
    const scale = (CFG.pixelScale || 1.65) * d / (imgs[0].fine || 1), mw = Math.max(...imgs.map(c => c.width)), mh = Math.max(...imgs.map(c => c.height));
    const zs = [scale, scale * 2, scale * 4], gap = 10 * d;
    let x = gap;
    g.imageSmoothingEnabled = false;
    g.font = Math.round(10 * d) + "px ui-monospace, Menlo, monospace"; g.textAlign = "center";
    zs.forEach((z, i) => {
      const img = imgs[i === 2 ? 1 : 0], zz = Math.max(1, Math.min(Math.round(z), Math.floor((cv.height - 18 * d) / mh)));
      const w = img.width * zz, h = img.height * zz, y = Math.round((cv.height - mh * zz) / 2);
      if (x + w > cv.width) return;
      g.drawImage(img, Math.round(x), y + Math.round((mh - img.height) * zz / 2), w, h);
      g.fillStyle = "#7f93b3"; g.fillText(i === 0 ? "GAME" : i === 1 ? "x2" : isShip() || isLit() ? "TURNING" : "FLIPPED", x + w / 2, cv.height - 4 * d);
      x += Math.max(w, mw * zz) + gap;
    });
  }

  // ---------- the panel ----------
  const el = (t, p, k) => api.el(t, p, k);
  const b = (label, act, cls) => el("button", { className: cls || "", textContent: label, onclick: act });
  let raf = 0, t0 = performance.now();
  function mount(box, a) {
    api = a;
    root = el("div", { className: "spriteEd" });
    box.innerHTML = ""; box.append(root);
    if (!ed || !ed.frames) { const first = spriteList()[0]; ed = first ? fromGame(first.key, first.pair) : null; }
    if (ed) pickLetter();
    build();
    cancelAnimationFrame(raf);
    let last = 0;
    const loop = now => { raf = requestAnimationFrame(loop); if (now - last < 90) return; last = now; if (!root || !root.isConnected || root.offsetParent === null) return; const pv = root.querySelector(".sePv"); if (pv) drawPreview(pv, (now - t0) / 1000); };
    raf = requestAnimationFrame(loop);
  }
  function build() {
    if (!root || !api) return;
    root.innerHTML = "";
    if (!ed) { root.append(el("div", { className: "sub", textContent: "No sprites found." })); return; }

    // the sprite: pick one, make a new one
    const sel = el("select", { className: "sePick" });
    const list = spriteList(ed.fine), id = ed.key + "|" + (ed.pair ? 1 : 0);
    if (ed.isNew && !list.some(s => s.key === ed.key)) sel.append(el("option", { value: id, textContent: ed.key + " (new)" }));
    for (const s of list) sel.append(el("option", { value: s.key + "|" + (s.pair ? 1 : 0), textContent: s.pair ? s.key + "0 / " + s.key + "1" : s.key }));
    const mineNew = Object.keys(mine).filter(k => !hasArt(mine[k].key, mine[k].pair, mine[k].fine) && k !== mineKey(ed));
    for (const k of mineNew) sel.append(el("option", { value: "mine|" + k, textContent: mineName(k) + " (my sprites, new)" }));
    sel.value = id;
    sel.onchange = () => {
      const [k, p] = sel.value.split("|");
      if (k === "mine") { start(Object.assign(copy(mine[p]), { isNew: true }), ""); return; }
      open(k, p === "1", ed.fine);
    };
    root.append(el("div", { className: "row" }, [el("span", { className: "lab", textContent: "SPRITE" }), sel,
      el("span", { className: "lab", textContent: "ART" }), b("FINE", () => toArt(true), ed.fine ? "on" : ""), b("NORMAL", () => toArt(false), ed.fine ? "" : "on"),
      b("+ NEW", () => { newForm = !newForm; build(); }, newForm ? "on" : ""),
      b("REVERT", () => { if (ed.isNew) return say("A new sprite has nothing to go back to."); snap(); const g = fromGame(ed.key, ed.pair, ed.fine); ed.frames = g.frames; ed.colors = g.colors; ed.colorsDirty = false; pickLetter(); changed(); build(); say("Back to the art in " + fileNow() + " (UNDO brings your edit back)."); }),
      el("span", { className: "lab", textContent: W() + " x " + H() + (ed.fine ? " dots" : "") + (ed.pair ? "  ·  2 frames" : "") + (ed.colors ? "" : "  ·  fleet colors") })]));
    const note = ed.fine ? "The game draws this art, with 3 x 3 dots for every pixel (brighter lines). Its hitbox, engines, guns and wing racks come from the normal art."
      : hasArt(ed.key, ed.pair, true) ? "The game draws this sprite's fine art. This normal art sets its hitbox, engines (E), guns (N) and wing racks, and is what ?fine=0 shows." : "This sprite has no fine art yet, so the game draws it as it is here.";
    root.append(el("div", { className: "sub", textContent: note }));
    if (newForm) {
      const nm = el("input", { type: "text", className: "seName", placeholder: "name", autocapitalize: "off", autocorrect: "off", spellcheck: false });
      const kinds = [["ship", "SHIP (square, turns)"], ["enemy", "ENEMY (2 frames)"], ["single", "OTHER (pickup, orbiter, HUD)"]];
      let kind = isShip() ? "ship" : ed.pair ? "enemy" : "single";
      const wIn = el("input", { type: "number", className: "seNum", value: ed.fine ? W() / FK : W(), min: 1, max: 64 }), hIn = el("input", { type: "number", className: "seNum", value: ed.fine ? H() / FK : H(), min: 1, max: 64 });
      const kindRow = el("span", {});
      const drawKinds = () => { kindRow.innerHTML = ""; kinds.forEach(([k, l]) => kindRow.append(b(l, () => { kind = k; drawKinds(); hIn.disabled = k === "ship"; }, kind === k ? "on" : ""))); };
      drawKinds(); hIn.disabled = kind === "ship";
      root.append(el("div", { className: "row seNew" }, [el("span", { className: "lab", textContent: "NEW" }), nm, kindRow,
        el("span", { className: "lab", textContent: "W" }), wIn, el("span", { className: "lab", textContent: "H" }), hIn,
        b("MAKE BLANK", () => makeNew(nm.value.trim(), kind, +wIn.value, +hIn.value, false), "on"),
        b("MAKE A COPY OF THIS", () => makeNew(nm.value.trim(), kind, W(), H(), true))]));
    }

    // the grid, the tools, the colors and the preview
    const grid = el("canvas", { className: "seGrid" });
    const gridBox = el("div", { className: "seGridBox" }, [grid]);
    const tools = el("div", { className: "seTools" }, [
      el("div", { className: "lab", textContent: "TOOL" }),
      el("div", { className: "seRow" }, [["pen", "✎ PEN"], ["erase", "ERASE"], ["fill", "FILL"], ["pick", "PICK"], ["pan", "MOVE VIEW"]].map(([k, l]) => b(l, () => { tool = k; build(); }, tool === k ? "on" : ""))),
      el("div", { className: "seRow" }, [b("BRUSH " + brush + " x " + brush, () => { brush = brush % 3 + 1; build(); }),
        b("ZOOM x" + zoom, () => { zoom = zoom === 4 ? 1 : zoom * 2; viewAt = null; if (zoom === 1 && tool === "pan") tool = "pen"; build(); }, zoom > 1 ? "on" : "")]),
      el("div", { className: "seRow" }, [b("MIRROR ↔", () => { mirror = !mirror; build(); }, mirror ? "on" : ""),
        b("UNDO", () => { if (!undo.length) return; redo.push(state()); restore(undo.pop()); pickLetter(); changed(); build(); }),
        b("REDO", () => { if (!redo.length) return; undo.push(state()); restore(redo.pop()); pickLetter(); changed(); build(); })]),
      el("div", { className: "lab", textContent: "MOVE ART" }),
      el("div", { className: "seRow" }, [b("←", () => shift(-1, 0)), b("↑", () => shift(0, -1)), b("↓", () => shift(0, 1)), b("→", () => shift(1, 0)),
        b("FLIP ↔", () => flipArt(true)), b("FLIP ↕", () => flipArt(false))]),
      el("div", { className: "lab", textContent: ed.fine ? "SIZE (always 3 x the normal art)" : isShip() ? "SIZE (stays square)" : "SIZE" }),
      el("div", { className: "seRow" }, ed.fine ? [b("START FROM NORMAL ART", remake)] : isShip() ? [b("− RING", () => resize(-1, 0)), b("+ RING", () => resize(1, 0))]
        : [b("W −", () => resize(-1, 0)), b("W +", () => resize(1, 0)), b("H −", () => resize(0, -1)), b("H +", () => resize(0, 1))]),
    ]);
    if (ed.pair) tools.append(el("div", { className: "lab", textContent: "FRAME" }),
      el("div", { className: "seRow" }, [b("FRAME 0", () => { ed.f = 0; keep(); build(); }, ed.f === 0 ? "on" : ""), b("FRAME 1", () => { ed.f = 1; keep(); build(); }, ed.f === 1 ? "on" : ""),
        b("COPY TO FRAME " + (1 - ed.f), () => { snap(); ed.frames[1 - ed.f] = rowsNow().slice(); changed(); }),
        b("GHOST", () => { onion = !onion; build(); }, onion ? "on" : "")]));

    // colors: tap one to paint with it; its token, the color picker or the R G B sliders change it everywhere.
    // While a color is being changed nothing is rebuilt, only updated in place (a rebuild closed the iPad's color picker).
    const cols = colorsNow(), sw = el("div", { className: "seSw" });
    for (const k of Object.keys(cols)) {
      sw.append(el("button", { className: "seColor" + (letter === k && tool !== "erase" ? " on" : ""), onclick: () => { letter = k; if (tool !== "pen" && tool !== "fill") tool = "pen"; build(); } },
        [el("i", { style: "background:" + colorOf(cols[k], pal()) }), el("span", { textContent: k })]));
      sw.lastChild.dataset.k = k;
    }
    sw.append(b(onFleet() ? "+ FLEET COLOR" : "+ COLOR", addColor));
    const hexOf = tok => { const h = colorOf(tok, pal()); return /^#[0-9a-fA-F]{6}$/.test(h || "") ? h.toLowerCase() : "#ffffff"; };
    const tokIn = el("input", { type: "text", className: "seTok", value: cols[letter] || "", autocapitalize: "off", autocorrect: "off", spellcheck: false });
    const picker = el("input", { type: "color", className: "seHex", value: hexOf(cols[letter]) });
    const sliders = [0, 1, 2].map(() => el("input", { type: "range", min: 0, max: 255, step: 1, className: "seRgb" }));
    const sliderVals = sliders.map(() => el("span", { className: "seRgbVal" }));
    let busy = false;                           // one undo step per drag, not per tick
    const live = (tok, from) => {
      if (!busy) { snap(); busy = true; }
      setColor(letter, tok, true);
      const h = hexOf(tok);
      const btnI = sw.querySelector('[data-k="' + letter + '"] i'); if (btnI) btnI.style.background = colorOf(tok, pal());
      if (from !== tokIn) tokIn.value = tok;
      if (from !== picker) picker.value = h;
      if (from !== sliders) sliders.forEach((sl, i) => { sl.value = parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); });
      sliders.forEach((sl, i) => { sliderVals[i].textContent = sl.value; });
      refresh();
    };
    const done = () => { busy = false; };
    sliders.forEach((sl, i) => { sl.value = parseInt(hexOf(cols[letter]).slice(1 + i * 2, 3 + i * 2), 16); sliderVals[i].textContent = sl.value; });
    tokIn.onchange = () => { const v = tokIn.value.trim(); if (v) { live(v, tokIn); done(); } };
    picker.oninput = () => live(picker.value, picker);
    picker.onchange = () => { live(picker.value, picker); done(); };
    const toHex = () => "#" + sliders.map(sl => (+sl.value).toString(16).padStart(2, "0")).join("");
    sliders.forEach(sl => { sl.oninput = () => live(toHex(), sliders); sl.onchange = done; });
    const fleetNote = !isShip() ? "" : onFleet() ? " (the fleet's: a change here changes every ship on fleet colors)" : " (this ship's own)";
    const colorBox = el("div", { className: "seCols" }, [
      el("div", { className: "lab", textContent: "COLORS" + fleetNote }), sw,
      el("div", { className: "seRow" }, [el("span", { className: "lab", textContent: letter + " =" }), tokIn, picker, b("✕ " + letter, () => dropColor(letter))]),
      el("div", { className: "seRgbBox" }, ["R", "G", "B"].map((c, i) => el("div", { className: "seRgbRow" }, [el("span", { className: "lab", textContent: c }), sliders[i], sliderVals[i]]))),
      el("div", { className: "sub", textContent: "#rrggbb, player, violet, pal.gem (follows the sector palette), enemy.manta.dark ..." }),
    ].concat(isShip() && !ed.fine ? [el("div", { className: "seRow" }, [onFleet() ? b("THIS SHIP ONLY: OWN COLORS", ownColors) : b("BACK TO FLEET COLORS", backToFleet)]
      .concat(fleetDirty() ? [el("span", { className: "lab", textContent: "fleet colors changed, not saved yet" }), b("UNDO FLEET CHANGES", () => { snap(); fleet = null; keepFleet(); pickLetter(); changed(); build(); })] : []))] : []));
    const pv = el("canvas", { className: "sePv" });
    const side = el("div", { className: "seSide" }, [tools, colorBox, el("div", { className: "seRow" }, [el("span", { className: "lab", textContent: "IN THE GAME" }),
      b("PALETTE: " + palName(), () => { if (api.nextPal) api.nextPal(); build(); })]), pv]);
    root.append(el("div", { className: "seMain" }, [gridBox, side]));

    // keep it
    const ships = SHIPS.filter(h => !String(h.id).startsWith("__"));
    const shipSel = el("select", { className: "sePick" }, [el("option", { value: "", textContent: "pick a ship" })].concat(ships.map(h => el("option", { value: h.id, textContent: h.name + " (" + h.sprite + ")" }))));
    shipSel.value = shipTarget; shipSel.onchange = () => { shipTarget = shipSel.value; armed = ""; refresh(); };
    root.append(el("div", { className: "row" }, [
      b("SAVE", saveMine), b("COPY CODE", copyCode),
      el("button", { className: "seAdd", textContent: "ADD TO GAME", onclick: addToGame }),
    ].concat(isShip() ? [el("span", { className: "sep" }), el("span", { className: "lab", textContent: "USE ON SHIP" }), shipSel, el("button", { className: "seUse", textContent: "USE", onclick: useOnShip })] : [])));
    root.append(el("div", { className: "seStatus" }));
    const mineKeys = Object.keys(mine);
    if (mineKeys.length) root.append(el("div", { className: "row" }, [el("span", { className: "lab", textContent: "MY SPRITES" })].concat(mineKeys.map(k => el("span", { className: "seMine" }, [
      b(mineName(k), () => { const e = copy(mine[k]); if (!hasArt(e.key, e.pair, e.fine)) e.isNew = true; start(e, "Opened " + mineName(k) + " from MY SPRITES."); }),
      b("✕", () => { if (armed !== "del:" + k) { armed = "del:" + k; return say("Tap ✕ again to delete " + mineName(k) + " from MY SPRITES (the game's copy stays)."); } armed = ""; delete mine[k]; store(MINE, mine); status = ""; build(); }),
    ])))));
    root.append(el("textarea", { className: "seCode", readOnly: true, rows: 4 }));

    // painting: tap or drag on the grid
    let down = false, from = null;
    const at = e => { const r = grid.getBoundingClientRect(), c = grid._cell || 1; return [Math.floor((e.clientX - r.left) / c), Math.floor((e.clientY - r.top) / c)]; };
    const act = (e, first) => {
      const [x, y] = at(e);
      if (x < 0 || y < 0 || x >= W() || y >= H()) return;
      if (tool === "pick") { const ch = rowsNow()[y][x]; if (ch !== ".") { letter = ch; tool = "pen"; build(); } return; }
      if (first) snap();
      if (tool === "fill") { fill(x, y, letter); changed(); drawGrid(grid); return; }
      if (paint(x, y, tool === "erase" ? "." : letter)) { keep(); drawGrid(grid); }
    };
    grid.addEventListener("pointerdown", e => { e.preventDefault(); down = true; from = [e.clientX + gridBox.scrollLeft, e.clientY + gridBox.scrollTop]; try { grid.setPointerCapture(e.pointerId); } catch (x) {} if (tool !== "pan") act(e, true); });
    grid.addEventListener("pointermove", e => { if (down && tool === "pan") { gridBox.scrollLeft = from[0] - e.clientX; gridBox.scrollTop = from[1] - e.clientY; viewAt = [gridBox.scrollLeft, gridBox.scrollTop]; return; } if (down && (tool === "pen" || tool === "erase")) act(e, false); });
    const up = () => { if (down) { down = false; armed = ""; refresh(); } };
    grid.addEventListener("pointerup", up); grid.addEventListener("pointercancel", up);
    requestAnimationFrame(() => {
      drawGrid(grid);
      [gridBox.scrollLeft, gridBox.scrollTop] = viewAt || [(gridBox.scrollWidth - gridBox.clientWidth) / 2, (gridBox.scrollHeight - gridBox.clientHeight) / 2];
    });
    gridBox._grid = grid;
    refresh();
  }
  const palName = () => { const p = pal(); return p.name ? p.name.toUpperCase() : "SECTOR " + ((p.id || 0) + 1); };
  function refresh() {
    if (!root || !ed) return;
    const code = root.querySelector(".seCode"); if (code) code.value = allCode();
    const grid = root.querySelector(".seGrid"); if (grid && grid._cell) drawGrid(grid);
    const st = root.querySelector(".seStatus"); if (st) st.textContent = status;
    const add = root.querySelector(".seAdd");
    if (add) { add.disabled = !api.CAN_SAVE; add.textContent = armed === "add" ? (inFile() ? "REPLACE " + ed.key + "?" : "ADD " + ed.key + "?") : "ADD TO GAME"; add.className = "seAdd" + (armed === "add" ? " on" : ""); }
    const use = root.querySelector(".seUse");
    if (use) { use.disabled = !api.CAN_SAVE || !shipTarget; use.textContent = armed === "ship" ? "USE IT?" : "USE"; use.className = "seUse" + (armed === "ship" ? " on" : ""); }
  }
  const say = s => { status = s; refresh(); };
  window.addEventListener("resize", () => { if (root && root.isConnected) { const g = root.querySelector(".seGrid"); if (g) drawGrid(g); } });

  return { mount, open, refresh: () => build() };
})();
