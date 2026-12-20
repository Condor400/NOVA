"use strict";
/* NOVA asset viewer (dev tool, opened by NOVA-assets.js)
   Every sprite, ship, enemy, boss, orbiter, meteor, shot, icon, palette and
   sound, drawn by the game's own code (engine/render.js, game/draw.js) from
   the game's own data, so new art shows up here without touching this file.
   Pick a tab, tap an asset, then zoom, turn, tint with a sector palette,
   animate, or see every frame at once (SHEET). */
(function () {
  const TAU = Math.PI * 2;
  const $ = id => document.getElementById(id);
  const el = (tag, props, kids) => { const e = Object.assign(document.createElement(tag), props || {}); (kids || []).forEach(k => e.append(k)); return e; };
  const blank = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const SAVE = "nova.dev.assets";
  muted = false;                                       // the game's mute switch doesn't apply here

  // ---------- names from the config ----------
  const enemyBySprite = {};
  for (const [id, e] of Object.entries(ENEMY_DATA.enemies || {})) enemyBySprite[e.sprite || id] = e;
  const bossBySprite = {};
  for (const id of ENEMY_DATA.bossOrder || []) {
    const b = id === "harrow" ? ENEMY_DATA.boss : ENEMY_DATA[id];
    if (b) bossBySprite[b.sprite || id] = b;
  }
  if (ENEMY_DATA.boss && !bossBySprite[ENEMY_DATA.boss.sprite]) bossBySprite[ENEMY_DATA.boss.sprite] = ENEMY_DATA.boss;
  const EXTRA_NAMES = { flit: "FLITTER" };
  const orbiterBySprite = {};
  for (const [id, o] of Object.entries((ENEMY_DATA.orbiters || {}).classes || {})) orbiterBySprite[o.sprite] = Object.assign({ id }, o);

  // ---------- helpers ----------
  const colorsOf = (def, p) => {                       // [letter, token, resolved color] for each letter the rows use
    const used = new Set(def.rows.join("").split("")), src = def.colors || PALETTE.shipColors, out = [];
    for (const k in src) if (used.has(k)) out.push([k, src[k], colorOf(src[k], p)]);
    return out;
  };
  const sizeOf = def => Math.max(...def.rows.map(r => r.length)) + " x " + def.rows.length;
  // a game draw function (uses the global ctx) into a w x h canvas
  function drawInto(w, h, fn) {
    const c = blank(w, h), g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    const keep = [ctx, FW, FH, PH];
    ctx = g; FW = w; FH = h; PH = h;
    try { fn(g); } finally { [ctx, FW, FH, PH] = keep; }
    return c;
  }
  function iconCanvas(rows, map) {
    const c = blank(rows[0].length, rows.length), g = c.getContext("2d");
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const col = map[r[x]]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } } });
    return c;
  }

  // ---------- the assets ----------
  // each: { id, name, cat, sub, render(p, st) -> canvas, sheet: [st...], fps, turn: "ship"|"free",
  //         def (sprite rows, for colors), info: [lines], sounds: [[label, name]] }
  // st: { t (s), heading (0..31), flip, frame }
  const CATS = ["SHIPS", "ENEMIES", "BOSSES", "ORBITERS", "PICKUPS", "METEORS", "SHOTS", "ICONS", "PALETTES", "SOUNDS"];
  const assets = [];
  const add = a => assets.push(Object.assign({ sheet: [{}], fps: 0, turn: "free", info: [], sounds: [] }, a));

  // ships: the config's ships first, then any ship_* sprite no ship uses yet
  const shipSprites = Object.keys(SPRITES).filter(k => k.startsWith("ship_"));
  const shipList = SHIPS.map(h => ({ h, spr: h.sprite }));
  for (const s of shipSprites) if (!SHIPS.some(h => h.sprite === s)) shipList.push({ h: null, spr: s });
  for (const { h, spr } of shipList) {
    const def = SPRITES[spr];
    if (!def) continue;
    const tmp = { id: "__view_" + spr, name: spr, sprite: spr };   // a stand-in hull for sprites no ship uses
    const hid = h ? h.id : tmp.id;
    if (!h) SHIPS.push(tmp);                            // shipSprite looks the hull up in SHIPS
    const snd = [];
    if (h) for (const slot of ["fire", "thrust", "boost", "hit", "death"]) { const n = shipSoundName(slot, h); if (n) snd.push([slot.toUpperCase() + ": " + n, n]); }
    if (h && h.weapon && WEAPONS[h.weapon] && WEAPONS[h.weapon].charged && WEAPONS[h.weapon].charged.sound) snd.push(["CHARGED: " + WEAPONS[h.weapon].charged.sound, WEAPONS[h.weapon].charged.sound]);
    add({
      id: "ship:" + spr, cat: "SHIPS", name: h ? h.name : spr.toUpperCase(), sub: spr + (h ? "  ·  " + h.id : "  ·  no ship uses it yet"),
      def, turn: "ship", fps: 8,
      render: (p, st) => shipSprite(p, (st.heading || 0) / HEADINGS * TAU, hid),
      sheet: Array.from({ length: HEADINGS }, (_, i) => ({ heading: i })),
      info: h ? [h.cls + (h.lines ? "  ·  " + h.lines.join(" ") : ""), "weapon " + (h.weapon || "-") + "  ·  hull " + (h.hull || "-") + "  ·  orbiters " + ((h.orbiters || []).join(", ") || "none")] : [],
      sounds: snd,
    });
  }

  // two-frame sprites (<name>0, <name>1): enemies and bosses
  const pairs = Object.keys(SPRITES).filter(k => /0$/.test(k) && SPRITES[k.slice(0, -1) + "1"]).map(k => k.slice(0, -1));
  for (const base of pairs) {
    const boss = bossBySprite[base], en = enemyBySprite[base], def = SPRITES[base + "0"];
    const hum = en && en.hum;
    add({
      id: "pair:" + base, cat: boss ? "BOSSES" : "ENEMIES", name: (boss && boss.name) || (en && en.name) || EXTRA_NAMES[base] || base.toUpperCase(),
      sub: base + "0 / " + base + "1  ·  " + sizeOf(def), def, fps: 4,
      render: (p, st) => sprite(base + ((st.frame || 0) % 2), p, !!st.flip),
      sheet: [{ frame: 0 }, { frame: 1 }],
      info: [en ? "hp " + en.hp + "  ·  speed " + en.speed + "  ·  r " + en.r + "  ·  ai " + en.ai + (en.fromWave ? "  ·  from wave " + en.fromWave : "") : "",
             boss ? "hp " + boss.hp + " (+" + boss.hpStep + " a return)" : "",
             (boss || en || {}).lore || ""].filter(Boolean),
      sounds: hum ? [["ENGINE HUM", { hum }]].concat(boss ? [["BOSS: bossOminous", "boss"], ["HIT", "bossHit"], ["DOWN", "bossDown"]] : [["ARRIVE", "enemy"], ["HIT", "raiderHit"]])
                  : boss ? [["BOSS", "boss"], ["HIT", "bossHit"], ["DOWN", "bossDown"]] : [],
    });
  }

  // single sprites: orbiters, then the rest (pickups, HUD) and any new sprite
  const inPairs = k => /[01]$/.test(k) && pairs.includes(k.slice(0, -1));
  for (const k of Object.keys(SPRITES)) {
    if (k.startsWith("ship_") || inPairs(k)) continue;
    const def = SPRITES[k], orb = orbiterBySprite[k];
    add({
      id: "spr:" + k, cat: k.startsWith("orbiter_") ? "ORBITERS" : "PICKUPS", name: orb ? orb.name : k.toUpperCase(), sub: k + "  ·  " + sizeOf(def), def,
      render: (p, st) => sprite(k, p, !!st.flip),
      info: orb ? ["targets " + (orb.targets || "-") + (orb.power ? "  ·  power " + orb.power : "") + (orb.range ? "  ·  range " + orb.range : "")] : [],
      sounds: k === "gem" ? [["PICK UP", "gem"]] : orb ? [["JOIN", "orbiter"], ["SHOT", "orbShot"], ["LOST", "orbLost"]] : [],
    });
  }
  if (typeof drawCrate === "function") add({
    id: "crate", cat: "PICKUPS", name: "SALVAGE CRATE", sub: "drawCrate() in game/draw.js  ·  7 x 7 (+ blink ring)", fps: 8,
    render: (p, st) => drawInto(17, 17, () => { time = st.t || 0; drawCrate({ x: 8, y: 8 }); }),
    sheet: [{ t: 0 }, { t: 0.26 }], sounds: [["CRATE", "crate"]],
  });

  // meteors: every size, 16 spin frames, any seed
  const sizes = (LEVELS.meteors && LEVELS.meteors.sizes) || [24, 13, 7, 36];
  const sizeName = ["BIG", "MEDIUM", "SMALL", "XL"];
  sizes.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]).forEach(([s, i]) => add({
    id: "rock:" + i, cat: "METEORS", name: (sizeName[i] || "SIZE " + i) + " METEOR", sub: s + " px  ·  rockSprite() in engine/render.js  ·  " + SPIN_FRAMES + " spin frames", fps: 8, seeded: true,
    render: (p, st) => rockSprite(s, st.seed || 1, (st.frame || 0) % SPIN_FRAMES, p),
    sheet: Array.from({ length: SPIN_FRAMES }, (_, f) => ({ frame: f })),
    info: ["shades: rockHi, rock, rockLo, crater of the palette (tap PALETTE to change)"],
    sounds: [["BREAK", ["big", "mid", "small", "big"][i] || "big"], ["CHIP", "chip"]],
  }));

  // shots: every look in CFG.looks, drawn by SHOT_STYLES in game/draw.js, flying
  const lookUsers = {};
  for (const [id, w] of Object.entries(WEAPONS)) {
    if (w.look) (lookUsers[w.look] = lookUsers[w.look] || []).push(w.name || id);
    if (w.charged && w.charged.look) (lookUsers[w.charged.look] = lookUsers[w.charged.look] || []).push((w.charged.name || "charged") + " (" + (w.name || id) + ")");
  }
  if (typeof drawShot === "function") for (const [look, L] of Object.entries(LOOKS)) add({
    id: "shot:" + look, cat: "SHOTS", name: look.toUpperCase(), sub: "style " + L.style + "  ·  CFG.looks." + look, fps: 30, turn: "shot",
    render: (p, st) => drawInto(32, 32, () => {
      time = st.t || 0;
      const a = (st.heading || 0) / HEADINGS * TAU, v = 220;   // heading 0 = flying up, like the ship's nose
      drawShot({ x: 16, y: 16, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, look, l0: 0.3, nvFx: look === "novaBolt" ? 1 : 0, nvPhase: 0 }, p);   // b47: the Nova Bolt look (the Hunter Bolt draws it plain)
    }),
    sheet: Array.from({ length: 8 }, (_, i) => ({ t: i / 30 })),
    def: { rows: [Object.keys(L).filter(k => k !== "style" && k !== "len" && k !== "w").map((k, i) => String.fromCharCode(97 + i)).join("")],
           colors: Object.fromEntries(Object.entries(L).filter(([k]) => k !== "style" && k !== "len" && k !== "w").map(([k, v], i) => [String.fromCharCode(97 + i), v])),
           names: Object.keys(L).filter(k => k !== "style" && k !== "len" && k !== "w") },
    info: [lookUsers[look] ? "used by " + lookUsers[look].join(", ") : "", L.len ? "length " + L.len + (L.w ? "  ·  width " + L.w : "") : ""].filter(Boolean),
  });

  // menu icons and ability slot art
  for (const [k, rows] of Object.entries(ICONS)) add({
    id: "icon:" + k, cat: "ICONS", name: k.toUpperCase(), sub: "ICONS." + k + "  ·  " + rows[0].length + " x " + rows.length + "  ·  # = button color, w = white",
    render: p => iconCanvas(rows, { "#": p.hud || PLAYER_COL, w: "#ffffff" }),
  });
  for (const [k, rows] of Object.entries(ABILITY_ART)) add({
    id: "abil:" + k, cat: "ICONS", name: "ABILITY: " + k.toUpperCase(), sub: "ABILITY_ART." + k + "  ·  W = white, C = accent",
    render: () => iconCanvas(rows, { W: "#ffffff", C: PLAYER_COL }),
  });

  // ---------- state ----------
  const S = Object.assign({ cat: "SHIPS", sel: {}, zoom: 0, pal: 0, anim: true, sheet: false, grid: false, bg: 0, flip: false, turn: 0, seed: 1 }, (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch (e) { return {}; } })());
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} };
  if (!CATS.includes(S.cat)) S.cat = "SHIPS";
  if (!PALETTES[S.pal]) S.pal = 0;
  const pal = () => PALETTES[S.pal] || PALETTES[0];
  const inCat = c => assets.filter(a => a.cat === c);
  const current = () => { const l = inCat(S.cat); return l.find(a => a.id === S.sel[S.cat]) || l[0]; };
  const BGS = ["SPACE", "BLACK", "CHECKER", "GREY"];
  const palName = (p, i) => p.name ? p.name.toUpperCase() : "SECTOR " + (i + 1);
  const palAreas = i => {
    const found = [];
    const scan = o => { if (!o || typeof o !== "object") return; if (Array.isArray(o)) return o.forEach(scan); if ("palette" in o && o.name) { const p = o.palette; if (p === i || p === PALETTES[i].name) found.push(o.name); } for (const k in o) if (o[k] && typeof o[k] === "object") scan(o[k]); };
    scan(AREAS);
    return [...new Set(found)];
  };

  // ---------- the stage ----------
  const stage = $("stage"), sg = stage.getContext("2d");
  let pinch = null, t0 = performance.now();
  function fitStage() {
    const r = stage.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    stage.width = Math.max(1, Math.round(r.width * d)); stage.height = Math.max(1, Math.round(r.height * d));
  }
  const stars = Array.from({ length: 140 }, (_, i) => [((i * 7919) % 1000) / 1000, ((i * 104729) % 997) / 997, i % 5 === 0]);
  function drawBg(w, h) {
    sg.fillStyle = ["#000006", "#000", "#000", "#3a3f4a"][S.bg]; sg.fillRect(0, 0, w, h);
    if (S.bg === 0) for (const [x, y, b] of stars) { sg.fillStyle = b ? "#ffffff" : pal().star || STAR_COLOR; sg.fillRect(Math.floor(x * w), Math.floor(y * h), b ? 3 : 2, b ? 3 : 2); }
    if (S.bg === 2) { const q = 16 * (window.devicePixelRatio || 1); for (let y = 0; y < h; y += q) for (let x = 0; x < w; x += q) if (((x + y) / q) % 2 === 0) { sg.fillStyle = "#1c1f26"; sg.fillRect(x, y, q, q); } }
  }
  function autoZoom(c, boxW, boxH) { return Math.max(1, Math.floor(Math.min(boxW / c.width, boxH / c.height) * 0.7)); }
  function blit(c, cx, cy, z, rot) {
    sg.save(); sg.imageSmoothingEnabled = false;
    sg.translate(Math.round(cx), Math.round(cy));
    if (rot) sg.rotate(rot);
    const w = c.width * z, h = c.height * z, x = Math.round(-w / 2), y = Math.round(-h / 2);
    sg.drawImage(c, x, y, w, h);
    if (S.grid && z >= 4) {
      sg.strokeStyle = "rgba(255,255,255,0.12)"; sg.lineWidth = 1; sg.beginPath();
      for (let i = 0; i <= c.width; i++) { sg.moveTo(x + i * z + 0.5, y); sg.lineTo(x + i * z + 0.5, y + h); }
      for (let j = 0; j <= c.height; j++) { sg.moveTo(x, y + j * z + 0.5); sg.lineTo(x + w, y + j * z + 0.5); }
      sg.stroke();
    }
    sg.restore();
  }
  function stateNow(a, t) {
    const st = { t, flip: S.flip, seed: S.seed, heading: ((S.turn % HEADINGS) + HEADINGS) % HEADINGS, frame: 0 };
    if (S.anim && a.fps) {
      if (a.turn === "ship") st.heading = (st.heading + Math.floor(t * a.fps)) % HEADINGS;
      else st.frame = Math.floor(t * a.fps);
    }
    return st;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const a = current(), w = stage.width, h = stage.height, t = (now - t0) / 1000;
    if (!a || S.cat === "SOUNDS" || !w) return;
    drawBg(w, h);
    const p = pal(), d = window.devicePixelRatio || 1;
    const freeRot = a.turn === "free" ? (S.turn % HEADINGS) / HEADINGS * TAU : 0;
    try {
      if (S.sheet) {
        const st0 = stateNow(a, t), cells = a.sheet.map(s => a.render(p, Object.assign({}, st0, { t: s.t != null ? s.t : st0.t }, s)));
        const n = cells.length, cols = Math.ceil(Math.sqrt(n * w / h)), rows = Math.ceil(n / cols);
        const cw = w / cols, ch = h / rows, mw = Math.max(...cells.map(c => c.width)), mh = Math.max(...cells.map(c => c.height));
        const z = S.zoom ? Math.max(1, Math.round(S.zoom * d / 2)) : Math.max(1, Math.floor(Math.min(cw / mw, ch / mh) * 0.8));
        cells.forEach((c, i) => {
          const cx = (i % cols + 0.5) * cw, cy = (Math.floor(i / cols) + 0.5) * ch;
          blit(c, cx, cy, z, freeRot);
          sg.fillStyle = "#7f93b3"; sg.font = Math.round(10 * d) + "px ui-monospace, Menlo, monospace"; sg.textAlign = "left";
          sg.fillText(String(i), (i % cols) * cw + 4 * d, Math.floor(i / cols) * ch + 12 * d);
        });
      } else {
        const c = a.render(p, stateNow(a, t));
        const z = S.zoom ? Math.round(S.zoom * d) : autoZoom(c, w, h);
        blit(c, w / 2, h / 2, z, freeRot);
        sg.fillStyle = "#7f93b3"; sg.font = Math.round(11 * d) + "px ui-monospace, Menlo, monospace"; sg.textAlign = "right";
        sg.fillText("x" + Math.round(z / d) + "  ·  " + c.width + " x " + c.height + " px", w - 8 * d, h - 8 * d);
      }
    } catch (e) {
      sg.fillStyle = "#ff8080"; sg.font = Math.round(13 * d) + "px sans-serif"; sg.textAlign = "left";
      sg.fillText("Could not draw: " + e.message, 10 * d, 20 * d);
    }
  }

  // pinch to zoom, drag sideways to turn
  stage.addEventListener("touchstart", e => {
    const a = current(), d = window.devicePixelRatio || 1;
    const z0 = S.zoom || (a ? Math.round(autoZoom(a.render(pal(), stateNow(a, 0)), stage.width, stage.height) / d) : 8);
    if (e.touches.length === 2) pinch = { dist: Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY), z0 };
    else pinch = { x: e.touches[0].clientX, turn0: S.turn };
    e.preventDefault();
  }, { passive: false });
  stage.addEventListener("touchmove", e => {
    if (!pinch) return;
    if (e.touches.length === 2 && pinch.dist) {
      const dd = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      S.zoom = Math.max(1, Math.min(48, Math.round(pinch.z0 * dd / pinch.dist)));
    } else if (pinch.x != null) {
      S.turn = pinch.turn0 + Math.round((e.touches[0].clientX - pinch.x) / 12);
    }
    e.preventDefault(); renderCtrl();
  }, { passive: false });
  stage.addEventListener("touchend", () => { pinch = null; save(); });

  // ---------- sounds ----------
  function play(what) {
    unlockAudio();
    if (what && what.hum) { what.hum.forEach((f, i) => tone(f, 0.12, "triangle", 0.05, null, i * 0.2)); return; }
    if (Array.isArray(what)) { playNotes(what); return; }
    playSound(what);
  }
  const soundBtn = (label, what) => el("button", { className: "snd", textContent: "▶ " + label, onclick: () => play(what) });
  function renderSounds() {
    const box = $("sounds"); box.innerHTML = "";
    const section = (title, items) => { if (!items.length) return; box.append(el("h3", { textContent: title }), el("div", { className: "row" }, items)); };
    for (const h of SHIPS) {
      if (String(h.id).startsWith("__view_")) continue;
      section(h.name + " (" + (h.hull || "-") + " hull, " + (h.weapon || "-") + ")",
        ["fire", "thrust", "boost", "hit", "death"].map(s => { const n = shipSoundName(s, h); return n ? soundBtn(s + ": " + n, n) : null; }).filter(Boolean));
    }
    section("GAME EVENTS", Object.entries(SOUND_EVENTS).map(([ev, n]) => soundBtn(ev + ": " + n, n)));
    section("RAIDER ENGINE HUMS", Object.entries(ENEMY_DATA.enemies || {}).filter(([, e]) => e.hum).map(([, e]) => soundBtn(e.name, { hum: e.hum })));
    section("EVERY SOUND IN THE LIBRARY (" + Object.keys(SOUNDS).length + ")", Object.keys(SOUNDS).map(n => soundBtn(n, n)));
  }

  // ---------- the page ----------
  function renderTabs() {
    const tabs = $("tabs"); [...tabs.querySelectorAll("button")].forEach(b => b.remove());
    for (const c of CATS) {
      const n = c === "SOUNDS" ? Object.keys(SOUNDS).length : c === "PALETTES" ? PALETTES.length : inCat(c).length;
      tabs.append(el("button", { className: S.cat === c ? "on" : "", textContent: c + " " + n, onclick: () => { S.cat = c; save(); renderAll(); } }));
    }
  }
  function thumbFor(c, size) {
    c = cropped(c);
    const t = blank(size, size), g = t.getContext("2d"), z = Math.max(1, Math.floor(Math.min(size / c.width, size / c.height)));
    g.imageSmoothingEnabled = false;
    g.drawImage(c, Math.floor((size - c.width * z) / 2), Math.floor((size - c.height * z) / 2), c.width * z, c.height * z);
    return t;
  }
  // the part of a canvas that has pixels (shots sit in the middle of a big empty box)
  function cropped(c) {
    if (!c.width || !c.height) return c;
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    if (x1 < 0) return c;
    const pad = 1, w = x1 - x0 + 1 + pad * 2, h = y1 - y0 + 1 + pad * 2, o = blank(w, h);
    o.getContext("2d").drawImage(c, x0 - pad, y0 - pad, w, h, 0, 0, w, h);
    return o;
  }
  function renderList() {
    const list = $("list"); list.innerHTML = "";
    if (S.cat === "PALETTES") {
      PALETTES.forEach((p, i) => {
        const c = blank(8, 8), g = c.getContext("2d");
        ["rockHi", "rock", "rockLo", "crater", "gem", "hud", "plHi", "flit"].forEach((k, j) => { g.fillStyle = p[k] || "#000"; g.fillRect((j % 4) * 2, Math.floor(j / 4) * 4, 2, 4); });
        const b = el("button", { className: "thumb" + (S.pal === i ? " on" : ""), onclick: () => { S.pal = i; save(); renderAll(); } }, [thumbFor(c, 64), el("span", { textContent: palName(p, i) })]);
        list.append(b);
      });
      return;
    }
    const a0 = current();
    for (const a of inCat(S.cat)) {
      let c; try { c = a.render(pal(), { heading: 0, t: 0, seed: S.seed }); } catch (e) { c = blank(1, 1); }
      list.append(el("button", { className: "thumb" + (a === a0 ? " on" : ""), onclick: () => { S.sel[S.cat] = a.id; save(); renderAll(); } }, [thumbFor(c, 64), el("span", { textContent: a.name })]));
    }
  }
  function btn(label, on, act) { return el("button", { className: on ? "on" : "", textContent: label, onclick: () => { act(); save(); renderCtrl(); renderInfo(); } }); }
  function renderCtrl() {
    const box = $("ctrl"); box.innerHTML = "";
    const a = current();
    if (S.cat === "SOUNDS") return;
    const sep = () => el("span", { className: "sep" });
    box.append(el("span", { className: "lab", textContent: "ZOOM" }),
      btn("−", false, () => { S.zoom = Math.max(1, (S.zoom || 8) - (S.zoom > 12 ? 4 : S.zoom > 4 ? 2 : 1)); }),
      btn(S.zoom ? "x" + S.zoom : "FIT", !S.zoom, () => { S.zoom = 0; }),
      btn("+", false, () => { S.zoom = Math.min(48, (S.zoom || 8) + (S.zoom >= 12 ? 4 : S.zoom >= 4 ? 2 : 1)); }),
      sep(),
      el("span", { className: "lab", textContent: a && a.turn === "ship" ? "HEADING " + (((S.turn % HEADINGS) + HEADINGS) % HEADINGS) + "/32" : "TURN" }),
      btn("⟲", false, () => { S.turn -= a && a.turn === "free" ? HEADINGS / 4 : 1; }),
      btn("0", false, () => { S.turn = 0; }),
      btn("⟳", false, () => { S.turn += a && a.turn === "free" ? HEADINGS / 4 : 1; }),
      sep(),
      btn("ANIMATE", S.anim, () => { S.anim = !S.anim; t0 = performance.now(); }),
      btn("SHEET", S.sheet, () => { S.sheet = !S.sheet; }),
      btn("FLIP", S.flip, () => { S.flip = !S.flip; }),
      btn("GRID", S.grid, () => { S.grid = !S.grid; }),
      btn("BG: " + BGS[S.bg], false, () => { S.bg = (S.bg + 1) % BGS.length; }),
      btn("PALETTE: " + palName(pal(), S.pal), false, () => { S.pal = (S.pal + 1) % PALETTES.length; renderList(); }));
    if (a && a.seeded) box.append(btn("NEW SHAPE (" + S.seed + ")", false, () => { S.seed = 1 + Math.floor(Math.random() * 999); renderList(); }));
  }
  function swatch(label, color) { const s = el("span", { className: "sw" }); s.append(el("i", { style: "background:" + color }), label); return s; }
  function renderInfo() {
    const box = $("info"); box.innerHTML = "";
    if (S.cat === "PALETTES") {
      const p = pal(), areas = palAreas(S.pal);
      box.append(el("h2", { textContent: palName(p, S.pal) }), el("div", { className: "sub", textContent: "PALETTE.palettes[" + S.pal + "]" + (areas.length ? "  ·  used by " + areas.join(", ") : "") + "  ·  every tab now draws with this palette" }));
      for (const k in p) if (typeof p[k] === "string" && p[k][0] === "#") box.append(swatch(k + " " + p[k], p[k]));
      box.append(el("div", { className: "sub", textContent: "Fixed colors" }));
      box.append(swatch("player " + PLAYER_COL, PLAYER_COL), swatch("violet " + VIOLET, VIOLET));
      for (const [id, c] of Object.entries(ENEMY_COL)) box.append(swatch(id + " " + c.join(" "), c[0]));
      box.append(el("div", { className: "sub", textContent: "Ship letters (PALETTE.shipColors)" }));
      for (const [k, v] of Object.entries(PALETTE.shipColors)) box.append(swatch(k + " " + v, colorOf(v, p)));
      return;
    }
    const a = current();
    if (!a) return;
    box.append(el("h2", { textContent: a.name }), el("div", { className: "sub", textContent: a.sub }));
    for (const line of a.info) box.append(el("div", { className: "sub", textContent: line }));
    if (a.def) {
      const row = el("div");
      if (a.def.names) Object.entries(a.def.colors).forEach(([k, v], i) => { const col = colorOf(v, pal()); row.append(swatch(a.def.names[i] + " " + (v === col ? v : v + " " + col), col)); });
      else for (const [k, tok, col] of colorsOf(a.def, pal())) row.append(swatch(k + " " + (tok === col ? col : tok + " " + col), col));
      box.append(row);
    }
    if (a.sounds.length) box.append(el("div", {}, a.sounds.map(([l, n]) => soundBtn(l, n))));
  }
  function renderAll() {
    const snd = S.cat === "SOUNDS";
    $("list").style.display = snd ? "none" : "";
    $("view").style.display = snd ? "none" : "";
    $("sounds").style.display = snd ? "block" : "none";
    renderTabs(); renderList(); renderCtrl(); renderInfo();
    if (snd) renderSounds();
    fitStage();
  }
  window.addEventListener("resize", fitStage);
  window.addEventListener("orientationchange", () => setTimeout(fitStage, 150));
  renderAll();
  requestAnimationFrame(frame);
})();
