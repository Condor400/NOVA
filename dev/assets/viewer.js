"use strict";
/* NOVA asset viewer (dev tool, opened by NOVA-assets.js)
   Every sprite, ship, enemy, boss, orbiter, meteor, shot, icon, palette and
   sound, drawn by the game's own code (engine/render.js, game/draw.js) from
   the game's own data, so new art shows up here without touching this file.
   It shows the fine art (data/sprites-fine.js, engine/fine.js) like the game;
   the ART button switches to the normal art and back.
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
  const dotsOf = c => c.fine || 1;                     // a picture's dots per game pixel
  const FULL_FINE = FINE;                              // the game's own setting, for the ART button
  const fineOf = name => typeof FINE_SPRITES !== "undefined" && FINE_SPRITES[name] || null;
  // a game draw function (uses the global ctx) into a canvas of w x h game pixels
  function drawInto(w, h, fn) {
    const c = blank(w * FINE, h * FINE), g = c.getContext("2d");
    c.fine = FINE; g.scale(FINE, FINE);
    g.imageSmoothingEnabled = false;
    const keep = [ctx, FW, FH, PH];
    ctx = g; FW = w; FH = h; PH = h;
    try { fn(g); } finally { [ctx, FW, FH, PH] = keep; }
    return c;
  }
  function iconCanvas(rows, map) {
    if (FINE > 1) { const c = fineRows(rows, ch => map[ch] || null); c.fine = FINE; return c; }     // smoothed, as on the game's screens
    const c = blank(rows[0].length, rows.length), g = c.getContext("2d");
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const col = map[r[x]]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } } });
    return c;
  }

  // ---------- the assets ----------
  // each: { id, name, cat, sub, render(p, st) -> canvas, sheet: [st...], fps, turn: "ship"|"free",
  //         def (sprite rows, for colors), art (its name in FINE_SPRITES), info: [lines], sounds: [[label, name]] }
  // st: { t (s), heading (0..31), flip, frame }
  const CATS = ["SHIPS", "ENEMIES", "BOSSES", "ORBITERS", "PICKUPS", "METEORS", "SHOTS", "ABILITIES", "ICONS", "PALETTES", "SOUNDS", "SPRITE EDITOR"];
  const EDITOR = "SPRITE EDITOR";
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
    if (h && h.weapon && WEAPONS[h.weapon] && WEAPONS[h.weapon].charged && WEAPONS[h.weapon].charged.flySound) snd.push(["IN FLIGHT: " + WEAPONS[h.weapon].charged.flySound, WEAPONS[h.weapon].charged.flySound]);
    add({
      id: "ship:" + spr, cat: "SHIPS", name: h ? h.name : spr.toUpperCase(), sub: spr + (h ? "  ·  " + h.id : "  ·  no ship uses it yet"),
      def, art: spr, turn: "ship", fps: 8, edit: { key: spr },
      render: (p, st) => {
        const a = (st.heading || 0) / HEADINGS * TAU, spr = shipSprite(p, a, hid, null, true);
        if (!S.exhaust) return spr;
        const n = Math.max(spr.width / dotsOf(spr), 35) | 1, c = (n - 1) / 2;   // room for the longest flame on any heading
        return drawInto(n, n, () => { time = st.t || 0; drawExhaust(c, c, a, EXHAUST[S.exhaust][1], p, hid); drawWrapped(spr, c, c); });
      },
      sheet: Array.from({ length: HEADINGS }, (_, i) => ({ heading: i })),
      info: h ? [h.cls + ((CFG.shipLines || {})[h.id] ? "  ·  " + CFG.shipLines[h.id] : ""), "weapon " + (h.weapon || "-") + "  ·  hull " + (h.hull || "-") + "  ·  orbiters " + ((h.orbiters || []).join(", ") || "none")] : [],
      sounds: snd,
    });
  }

  // the SHIPS tab's EXHAUST button: [label, thrust 0..1] drawn by the game's drawExhaust (game/draw.js)
  const EXHAUST = [["OFF", 0], ["HALF", 0.5], ["FULL", 1]];

  // two-frame sprites (<name>0, <name>1): enemies and bosses
  const pairs = Object.keys(SPRITES).filter(k => /0$/.test(k) && SPRITES[k.slice(0, -1) + "1"]).map(k => k.slice(0, -1));
  for (const base of pairs) {
    const boss = bossBySprite[base], en = enemyBySprite[base], def = SPRITES[base + "0"];
    const hum = en && en.hum;
    add({
      id: "pair:" + base, cat: boss ? "BOSSES" : "ENEMIES", name: (boss && boss.name) || (en && en.name) || EXTRA_NAMES[base] || base.toUpperCase(),
      sub: base + "0 / " + base + "1  ·  " + sizeOf(def), def, art: base + "0", fps: 4, edit: { key: base, pair: true },
      render: (p, st) => {
        const img = sprite(base + ((st.frame || 0) % 2), p, !!st.flip, true);
        if (!boss || !boss.plates || st.bare) return img;   // b76: a boss with plates (the Harrow) is shown with them on
        const K = dotsOf(img), w = img.width / K;
        return drawInto(w, img.height / K, g => {
          const put = (im, x, y) => { const k = dotsOf(im), iw = im.width / k; g.drawImage(im, x, y, iw, im.height / k); };
          put(img, 0, 0);
          for (const P of boss.plates) { const im = sprite(P.sprite, p, !!P.flip !== !!st.flip, true); put(im, st.flip ? w - P.x - im.width / dotsOf(im) : P.x, P.y); }
        });
      },
      sheet: boss && boss.plates ? [{ frame: 0 }, { frame: 1 }, { frame: 0, bare: true }] : [{ frame: 0 }, { frame: 1 }],
      info: [en ? "hp " + en.hp + "  ·  speed " + en.speed + "  ·  r " + en.r + "  ·  ai " + en.ai + (en.fromWave ? "  ·  from wave " + en.fromWave : "") : "",
             boss ? "hp " + boss.hp + " (+" + boss.hpStep + " a return)" : "",
             (boss || en || {}).lore || ""].filter(Boolean),
      sounds: hum ? [["ENGINE HUM", { hum }]].concat(boss ? [["BOSS: bossOminous", "boss"], ["HIT", "bossHit"], ["DOWN", "bossDown"]] : [["ARRIVE", "enemy"], ["HIT", "raiderHit"]])
                  : boss ? [["BOSS", "boss"], ["HIT", "bossHit"], ["DOWN", "bossDown"]] : [],
    });
  }

  // the alphas (mini bosses drawn in code, game/alphas.js): the Gyre, Connor's saucer.
  // ANIMATE spins its rim cores and plays a run every 4 s: the red tell, then a hit flash.
  const GY = (ENEMY_DATA.alphas || {}).gyre;
  if (GY && typeof gyreBody === "function") {
    const gyreAt = (st, mode) => drawInto(44, 32, () => {
      const t = st.t || 0, ph = mode || "";
      const cyc = t % 4, tell = ph === "tell" || (!ph && cyc >= 3 && cyc < 3 + GY.tell), hit = ph === "hit" || (!ph && cyc >= 3.6 && cyc < 3.7);
      time = t; hivePulse = !ph && t % 1 < 0.08 ? 1 : 0;
      const g = { spin: (st.spin != null ? st.spin : t * GY.spin), flash: hit ? 0.1 : 0, st: tell ? "tell" : "stalk", stT: tell ? GY.tell - (ph ? GY.tell * 0.6 : cyc - 3) : 0, rage: ph === "rage" };
      if (tell && typeof drawTell === "function") drawTell(22, 16, GY.r, 1 - g.stT / GY.tell);
      gyreBody(g, GY, 22, 16);
    });
    add({
      id: "alpha:gyre", cat: "BOSSES", name: GY.name + " (SAUCER)", sub: "alpha (mini boss)  ·  gyreBody() in game/alphas.js  ·  ENEMY_DATA.alphas.gyre", art: "alpha_gyre", edit: { key: "alpha_gyre", fineOnly: true }, fps: 1,
      render: (p, st) => gyreAt(st, st.mode),
      sheet: Array.from({ length: 6 }, (_, i) => ({ spin: i / 6 * TAU / GY.cores, mode: "still" })).concat([{ mode: "tell", spin: 0 }, { mode: "hit", spin: 0 }, { mode: "rage", spin: 0, t: 1 / 16 }]),
      info: ["hp " + GY.hp + " (+" + GY.hpStep + " a return)  ·  r " + GY.r + "  ·  top " + GY.top + " px/s  ·  turn " + GY.turn + " rad/s  ·  " + GY.cores + " rim cores",
             "leads sectors " + Object.keys(ENEMY_DATA.alphas.schedule).filter(w => ENEMY_DATA.alphas.schedule[w] === "gyre").join(", ") + " of each expedition  ·  runs of " + GY.burst + " shots",
             "ANIMATE plays a run every 4 s (red tell, then a hit flash)  ·  SHEET: core spin, tell, hit, phase 2", GY.lore || ""].filter(Boolean),
      sounds: [["ARRIVE", "comet"], ["HIT", "raiderHit"], ["DOWN", "big"]],
    });
  }

  // the big elites, the Marauder and the Bombard (marauderBody / bombardBody in game/alphas.js). ANIMATE turns them
  // round; SHEET: headings, the tell, a hit, and each one stalled.
  const AL = ENEMY_DATA.alphas || {};
  const alphaView = (k, bodyFn, make, info) => {
    const D = AL[k];
    if (!D || typeof bodyFn !== "function") return;
    const at = st => drawInto(44, 36, () => {
      const t = st.t || 0, ph = st.mode || "", cyc = t % 4, tell = ph === "tell" || (!ph && cyc >= 3 && cyc < 3 + D.tell);
      time = t; hivePulse = !ph && t % 1 < 0.08 ? 1 : 0;
      const g = make(D, st.h != null ? st.h : t * 0.6, ph, cyc);
      g.flash = ph === "hit" ? 0.1 : 0; g.tell = tell; g.tellK = tell ? (ph ? 0.4 : (cyc - 3) / D.tell) : 0;
      if (tell && typeof drawTell === "function") drawTell(22, 18, D.r, g.tellK);
      bodyFn(g, D, 22, 18);
    });
    add({ id: "alpha:" + k, cat: "BOSSES", name: D.name, sub: "alpha (mini boss)  ·  game/alphas.js  ·  ENEMY_DATA.alphas." + k, art: "alpha_" + k, edit: { key: "alpha_" + k, fineOnly: true }, fps: 1,
      render: (p, st) => at(st),
      sheet: Array.from({ length: 4 }, (_, i) => ({ h: i / 4 * TAU, mode: "still" })).concat([{ mode: "tell", h: 0 }, { mode: "hit", h: 0 }, { mode: "open", h: 0.8 }]),
      info: info(D).concat([D.lore || ""]).filter(Boolean),
      sounds: [["ARRIVE", "comet"], ["HIT", "raiderHit"], ["DOWN", "big"]] });
  };
  if (typeof marauderBody === "function") alphaView("marauder", marauderBody,
    (D, h, ph, cyc) => ({ a: h, gun: 1, burn: ph === "open" ? 0 : 1, st: ph === "open" ? "stall" : ph === "tell" || (!ph && cyc >= 3 && cyc < 3 + D.tell) ? "tell" : "run", bats: [0, 1].map(() => ({ hp: ph === "open" ? 0 : D.gunHp, flash: 0 })) }),
    D => ["hp " + D.hp + " (+" + D.hpStep + " a return)  ·  top " + D.top + " px/s  ·  broadsides of " + D.shots + "  ·  2 batteries x " + D.gunHp + " hits  ·  hot stern x" + D.sternMul,
          "ANIMATE turns it, red tell every 4 s  ·  SHEET: headings, tell, hit, both batteries out (stalled)"]);
  if (typeof bombardBody === "function") alphaView("bombard", bombardBody,
    (D, h, ph) => ({ a: h, burn: ph === "open" ? 0 : 1, st: ph === "open" ? "stall" : "run" }),
    D => ["hp " + D.hp + " (+" + D.hpStep + " a return)  ·  top " + D.top + " px/s  ·  pairs of torpedoes at " + D.torpSpeed.join("-") + " px/s, turning " + D.torpTurn + " rad/s",
          "ANIMATE turns it, red tell every 4 s  ·  SHEET: headings, tell, hit, stalled"]);
  for (const [k, body] of [["hauler", haulerBody], ["mirage", mirageBody], ["firebrand", firebrandBody]]) alphaView(k, body,
    (D, h, ph) => ({ a: h, burn: ph === "open" ? 0 : 1, st: ph === "open" ? "stall" : ph === "tell" ? "tell" : "run", tank: 0 }),
    D => ["hp " + D.hp + " (+" + D.hpStep + " a return)  ·  top " + D.top + " px/s", "ANIMATE turns it, red tell every 4 s  ·  SHEET: headings, tell, hit, stalled"]);
  // b82: the Stalker (stalkerBody); SHEET's last frame shows it cloaked (only its shimmer)
  if (typeof stalkerBody === "function") alphaView("stalker", stalkerBody,
    (D, h, ph) => ({ a: h, nz: 0, cloak: ph === "open" ? 1 : 0, st: ph === "open" ? "stalk" : "in" }),
    D => ["hp " + D.hp + " (+" + D.hpStep + " a return)  ·  top " + D.top + " px/s  ·  lunge " + D.lunge + " px/s  ·  dazed " + D.dazeSecs + " s after each lunge",
          "ANIMATE turns it, red tell every 4 s  ·  SHEET: headings, tell, hit, cloaked"]);

  // single sprites: orbiters, then the rest (pickups, HUD) and any new sprite
  const inPairs = k => /[01]$/.test(k) && pairs.includes(k.slice(0, -1));
  for (const k of Object.keys(SPRITES)) {
    if (k.startsWith("ship_") || inPairs(k)) continue;
    const def = SPRITES[k], orb = orbiterBySprite[k];
    add({
      id: "spr:" + k, cat: k.startsWith("orbiter_") ? "ORBITERS" : "PICKUPS", name: orb ? orb.name : k.toUpperCase(), sub: k + "  ·  " + sizeOf(def), def, art: k, edit: { key: k },
      render: (p, st) => sprite(k, p, !!st.flip, true),
      info: orb ? [orb.power ? "power " + orb.power : "adds " + Object.keys(orb.mods || {}).join(", ")] : [],
      sounds: k === "gem" ? [["PICK UP", "gem"]] : orb ? [["JOIN", "orbiter"], ["LOST", "orbLost"]] : [],
    });
  }
  if (typeof drawCrate === "function") add({
    id: "crate", cat: "PICKUPS", name: "SALVAGE CRATE", sub: "drawCrate() in game/draw.js  ·  7 x 7 (+ blink ring)", art: "crate0", edit: { key: "crate", pair: true, fineOnly: true }, fps: 8,
    render: (p, st) => drawInto(17, 17, () => { time = st.t || 0; drawCrate({ x: 8, y: 8 }); }),
    sheet: [{ t: 0 }, { t: 0.26 }], sounds: [["CRATE", "crate"]],
  });

  // meteors: every size, 16 spin frames, any seed
  const sizes = (LEVELS.meteors && LEVELS.meteors.sizes) || [24, 13, 7, 36];
  const sizeName = ["BIG", "MEDIUM", "SMALL", "XL", "HUGE", "COLOSSAL"];
  sizes.map((s, i) => [s, i]).filter(([, i]) => i !== 2).sort((a, b) => b[0] - a[0]).forEach(([s, i]) => add({
    id: "rock:" + i, cat: "METEORS", name: (sizeName[i] || "SIZE " + i) + " METEOR", sub: s + " px  ·  rockSprite() in engine/render.js  ·  " + SPIN_FRAMES + " spin frames", fps: 8, seeded: true,
    render: (p, st) => rockSprite(s, st.seed || 1, (st.frame || 0) % SPIN_FRAMES, p, true),
    sheet: Array.from({ length: SPIN_FRAMES }, (_, f) => ({ frame: f })),
    info: ["shades: rockHi, rock, rockLo, crater of the palette (tap PALETTE to change)"],
    sounds: [["BREAK", ["big", "mid", "small", "big", "big", "big"][i] || "big"], ["CHIP", "chip"]],
  }));

  // shots: every look in CFG.looks, drawn by SHOT_STYLES in game/draw.js, flying
  const lookUsers = {}, lookSpeed = {};        // lookSpeed: px/s of the first gun that uses it, on a base ship
  const baseShot = (CFG.stats.shotSpeed || {}).base || 180;
  for (const [id, w] of Object.entries(WEAPONS)) {
    if (w.look) { (lookUsers[w.look] = lookUsers[w.look] || []).push(w.name || id); if (!lookSpeed[w.look]) lookSpeed[w.look] = baseShot * (w.speedMul || 1); }
    if (w.charged && w.charged.look) {
      (lookUsers[w.charged.look] = lookUsers[w.charged.look] || []).push((w.charged.name || "charged") + " (" + (w.name || id) + ")");
      if (!lookSpeed[w.charged.look]) lookSpeed[w.charged.look] = baseShot * (w.speedMul || 1) * (w.charged.speedMul || 1);
    }
  }
  if (CFG.shatterShot && CFG.shatterShot.look && !lookSpeed[CFG.shatterShot.look]) lookSpeed[CFG.shatterShot.look] = CFG.shatterShot.speed;
  // which signature trail (CFG.sigFx, game/sigfx.js) each look gets in the game
  const lookFx = {};
  for (const w of Object.values(WEAPONS)) if (w.charged && w.charged.look && w.charged.fx && !lookFx[w.charged.look]) lookFx[w.charged.look] = w.charged.fx;
  for (const C of Object.values(CFG.bolts || {})) if (!lookFx[C.look]) lookFx[C.look] = C.fx;
  for (const w of Object.values(WEAPONS)) if (w.look && w.fx && !lookFx[w.look]) lookFx[w.look] = w.fx;
  // A shot flying across a fw x fh field at v px/s, run like the game: it moves in small steps,
  // sheds its trail (the Nova Bolt afterimage, signature trails) and wraps at the edges.
  // heading 0 = to the right, TURN steers it.
  let fly = null;
  const SUB = 1 / 120;
  function withField(fw, fh, fn) { const keep = [FW, FH, PH]; FW = fw; FH = fh; PH = fh; try { return fn(); } finally { [FW, FH, PH] = keep; } }
  function flyShot(look, p, t, fw, fh, heading, v, run) {
    const key = [look, fw, fh, heading, v].join("|");
    const ang = heading / HEADINGS * TAU, dx = Math.cos(ang), dy = Math.sin(ang);
    if (!fly || fly.key !== key) {
      novaAfterimages = []; if (typeof sigClear === "function") sigClear();
      const nv = look === "novaBolt" ? 1 : 0;
      fly = { key, t, s: { x: fw / 2 - dx * fw * 0.45, y: fh / 2 - dy * fh * 0.45, vx: dx * v, vy: dy * v, look, l0: 0.3, life: 1e9,
        nvFx: nv, nvPhase: 0, nvEmit: 0.025, fx: lookFx[look] || null } };
    }
    const s = fly.s;
    withField(fw, fh, () => {
      let dt = run ? Math.min(0.05, Math.max(0, t - fly.t)) : 0;
      fly.t = t; time = t;
      while (dt > 1e-6) {
        const step = Math.min(SUB, dt); dt -= step;
        s.x = wrapX(s.x + s.vx * step); s.y = wrapY(s.y + s.vy * step);
        if (s.nvFx && typeof novaAfterTrail === "function") novaAfterTrail(s, step);
        if (s.fx && typeof sigTrail === "function") sigTrail(s, step);
        if (typeof updateSigFx === "function") updateSigFx(step);
      }
    });
    return drawInto(fw, fh, () => {             // the game's order: trails under the shot, sparks over it
      if (typeof drawSigFx === "function") drawSigFx(0);
      if (typeof drawNovaAfterimages === "function") drawNovaAfterimages();
      drawShot(s, p);
      if (typeof drawSigFx === "function") drawSigFx(1);
    });
  }
  if (typeof drawShot === "function") for (const [look, L] of Object.entries(LOOKS)) add({
    id: "shot:" + look, cat: "SHOTS", name: look.toUpperCase(), sub: "style " + L.style + "  ·  CFG.looks." + look, fps: 30, turn: "shot",
    fly: look, gameSpeed: Math.round(lookSpeed[look] || baseShot),
    render: (p, st) => drawInto(32, 32, () => {
      time = st.t || 0;
      const a = (st.heading || 0) / HEADINGS * TAU, v = 220;   // heading 0 = flying up, like the ship's nose
      drawShot({ x: 16, y: 16, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, look, l0: 0.3, nvFx: look === "novaBolt" ? 1 : 0, nvPhase: 0 }, p);   // b47: the Nova Bolt look (the Hunter Bolt draws it plain)
    }),
    sheet: Array.from({ length: 8 }, (_, i) => ({ t: i / 30 })),
    def: { rows: [Object.keys(L).filter(k => k !== "style" && k !== "len" && k !== "w").map((k, i) => String.fromCharCode(97 + i)).join("")],
           colors: Object.fromEntries(Object.entries(L).filter(([k]) => k !== "style" && k !== "len" && k !== "w").map(([k, v], i) => [String.fromCharCode(97 + i), v])),
           names: Object.keys(L).filter(k => k !== "style" && k !== "len" && k !== "w") },
    info: [lookUsers[look] ? "used by " + lookUsers[look].join(", ") : "", "in game about " + Math.round(lookSpeed[look] || baseShot) + " px/s on a base ship (upgrades make it faster)", L.len ? "length " + L.len + (L.w ? "  ·  width " + L.w : "") : ""].filter(Boolean),
  });

  // abilities: the built-in ones (CFG.abilities) and your own (custom/abilities/*.js, from NOVA-assets.js)
  const FILES = window.NOVA_FILES || {}, CAN_SAVE = !!window.NOVA_CAN_SAVE;
  const artCanvas = rows => iconCanvas(rows && rows.length ? rows : ["......."], { W: "#ffffff", C: PLAYER_COL });
  // the game functions behind each built-in type (game/abilities.js, game/player.js, game/draw.js)
  const TYPE_CODE = {
    pulse: ["useNova", "novaPullOne", "updateNovaPull", "updateNova", "novaBlast", "novaRingR", "novaLensAt", "drawLensed"],
    seekers: ["useStorm", "stormPickTarget", "launchShard", "shardStrike", "updateSeekers"],
    beam: ["useLance", "lanceTarget", "lanceOn", "lanceStrike", "updateLance"],
    arc: ["useArc", "arcNext", "arcChain", "updateArcField"],
    ram: ["useDrive", "updateDrive"],
    warp: ["doWarp", "warpBeside", "warpClear", "startMiniNova", "updateMiniNovas"],
    custom: ["addAbility", "useCustom", "updateCustomFx", "drawCustomFx"],
    wing: ["useWing", "wingHunt", "wingGoal", "wingKeep", "wingFight", "wingLead", "wingAvoid", "wingTarget", "wingShoot", "wingTouch", "wingHit", "wingLeave", "updateWingmen", "updateAlly", "drawWingmen"],
    decoy: ["useDecoy", "asDecoy", "hurtReal", "decoyPop", "moveDecoy", "updateDecoy", "decoyBar", "drawDecoy"],
    stasis: ["useStasis", "stasisCatch", "stasisRelease", "updateStasis", "drawStasis"],
    beacon: ["useBeacon", "beaconAt", "beaconWells", "moveBeacon", "updateBeacons", "beaconWork", "beaconSlow", "drawBeacons"],
    overdrive: ["useOverdrive", "updateOverdrive", "drawOverdrive"],
  };
  const SHARED_CODE = ["useSlot", "abilityReady", "abHitRaider", "slotInfo"];
  for (const A of CFG.abilities || []) add({
    id: "abil:" + A.id, cat: "ABILITIES", name: A.name, sub: "type " + A.type + "  ·  data/config/abilities.js", ability: A,
    render: () => artCanvas(ABILITY_ART[A.id]),
    pieces: [{ label: "SETTINGS", file: "data/config/abilities.js", find: t => findConfig(t, A.id) }]
      .concat((TYPE_CODE[A.type] || []).concat(SHARED_CODE).map(fn => ({ label: fn + "()", fn }))),
  });
  for (const f of Object.keys(FILES).filter(f => f.startsWith("custom/abilities/"))) addCustom(f);
  function addCustom(f, draft) {
    const txt = draft || FILES[f] || "", art = (txt.match(/art:\s*\[([^\]]*)\]/) || [])[1];
    const rows = art ? (art.match(/"[^"]*"|'[^']*'/g) || []).map(q => q.slice(1, -1)) : [];
    const name = (txt.match(/name:\s*["']([^"']+)/) || [])[1] || f.split("/").pop();
    const a = { id: "abil:" + f, cat: "ABILITIES", name, sub: "your ability  ·  " + f, file: f,
      render: () => artCanvas(rows), pieces: [{ label: f.split("/").pop(), file: f, whole: true }] };
    const i = assets.findIndex(x => x.id === a.id);
    if (i >= 0) assets[i] = Object.assign({}, assets[i], a); else add(a);
  }

  // menu icons (the ability button art is under ABILITIES)
  for (const [k, rows] of Object.entries(ICONS)) add({
    id: "icon:" + k, cat: "ICONS", name: k.toUpperCase(), sub: "ICONS." + k + "  ·  " + rows[0].length + " x " + rows.length + "  ·  # = button color, w = white",
    render: p => iconCanvas(rows, { "#": p.hud || PLAYER_COL, w: "#ffffff" }),
  });

  // ---------- state ----------
  const S = Object.assign({ cat: "SHIPS", sel: {}, zoom: 0, pal: 0, anim: true, exhaust: 0, normal: false, sheet: false, grid: false, bg: 0, flip: false, turn: 0, seed: 1 }, (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch (e) { return {}; } })());
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} };
  if (!CATS.includes(S.cat)) S.cat = "SHIPS";
  if (!PALETTES[S.pal]) S.pal = 0;
  if (!EXHAUST[S.exhaust]) S.exhaust = 0;
  // S.normal: show the normal art (what the game draws with ?fine=0) instead of the fine art
  function setArt() { FINE = S.normal ? 1 : FULL_FINE; spriteCache.clear(); fineArtCache.clear(); exhaustMountCache.clear(); }
  setArt();
  const pal = () => (viewPal = PALETTES[S.pal] || PALETTES[0]);
  pal();
  const shotSpeed = a => S.shotV || a.gameSpeed || 180;     // S.shotV 0 = the gun's own speed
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
  // zooms are screen dots per game pixel. Fine art needs a multiple of its dots per pixel, or its dots come out uneven
  const evenZoom = (z, K) => z >= K ? Math.round(z / K) * K : Math.max(1, Math.round(z));
  function autoZoom(c, boxW, boxH, fill = 0.7) { const K = dotsOf(c); return Math.max(1, Math.floor(Math.min(boxW / c.width, boxH / c.height) * fill)) * K; }
  function blit(c, cx, cy, z, rot) {
    sg.save(); sg.imageSmoothingEnabled = false;
    sg.translate(Math.round(cx), Math.round(cy));
    if (rot) sg.rotate(rot);
    const K = dotsOf(c), q = z / K, w = c.width * q, h = c.height * q, x = Math.round(-w / 2), y = Math.round(-h / 2);
    sg.drawImage(c, x, y, w, h);
    if (S.grid && z >= 4) {                    // the art's dots, and brighter lines round whole game pixels when it is fine
      const lines = (step, style) => {
        sg.strokeStyle = style; sg.lineWidth = 1; sg.beginPath();
        for (let i = 0; i <= c.width; i += step) { sg.moveTo(x + i * q + 0.5, y); sg.lineTo(x + i * q + 0.5, y + h); }
        for (let j = 0; j <= c.height; j += step) { sg.moveTo(x, y + j * q + 0.5); sg.lineTo(x + w, y + j * q + 0.5); }
        sg.stroke();
      };
      if (q >= 4) lines(1, "rgba(255,255,255,0.12)");
      if (K > 1) lines(K, "rgba(255,255,255,0.22)");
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
    if (!a || S.cat === "SOUNDS" || S.cat === "ABILITIES" || S.cat === EDITOR || !w) return;
    drawBg(w, h);
    const p = pal(), d = window.devicePixelRatio || 1;
    const freeRot = a.turn === "free" ? (S.turn % HEADINGS) / HEADINGS * TAU : 0;
    try {
      if (S.sheet) {
        const st0 = stateNow(a, t), cells = a.sheet.map(s => a.render(p, Object.assign({}, st0, { t: s.t != null ? s.t : st0.t }, s)));
        const n = cells.length, cols = Math.ceil(Math.sqrt(n * w / h)), rows = Math.ceil(n / cols);
        const cw = w / cols, ch = h / rows, K = dotsOf(cells[0]), mw = Math.max(...cells.map(c => c.width)), mh = Math.max(...cells.map(c => c.height));
        const z = S.zoom ? evenZoom(S.zoom * d / 2, K) : autoZoom({ width: mw, height: mh, fine: K }, cw, ch, 0.8);
        cells.forEach((c, i) => {
          const cx = (i % cols + 0.5) * cw, cy = (Math.floor(i / cols) + 0.5) * ch;
          blit(c, cx, cy, z, freeRot);
          sg.fillStyle = "#7f93b3"; sg.font = Math.round(10 * d) + "px ui-monospace, Menlo, monospace"; sg.textAlign = "left";
          sg.fillText(String(i), (i % cols) * cw + 4 * d, Math.floor(i / cols) * ch + 12 * d);
        });
      } else {
        if (a.fly) {                               // the shot flies across the stage at S.shotSpeed px/s (game px)
          const z = evenZoom((S.zoom || 4) * d, FINE), fw = Math.ceil(w / z), fh = Math.ceil(h / z);
          const c = flyShot(a.fly, p, t, fw, fh, ((S.turn % HEADINGS) + HEADINGS) % HEADINGS, shotSpeed(a), S.anim);
          blit(c, w / 2, h / 2, z, 0);
          sg.fillStyle = "#7f93b3"; sg.font = Math.round(11 * d) + "px ui-monospace, Menlo, monospace"; sg.textAlign = "right";
          sg.fillText("x" + Math.round(z / d) + "  ·  " + shotSpeed(a) + " px/s", w - 8 * d, h - 8 * d);
          return;
        }
        const c = a.render(p, stateNow(a, t));
        const K = dotsOf(c), z = S.zoom ? evenZoom(S.zoom * d, K) : autoZoom(c, w, h);
        blit(c, w / 2, h / 2, z, freeRot);
        sg.fillStyle = "#7f93b3"; sg.font = Math.round(11 * d) + "px ui-monospace, Menlo, monospace"; sg.textAlign = "right";
        sg.fillText("x" + Math.round(z / d) + "  ·  " + Math.round(c.width / K) + " x " + Math.round(c.height / K) + " px" + (K > 1 ? "  ·  " + c.width + " x " + c.height + " dots" : ""), w - 8 * d, h - 8 * d);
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
  // in the SOUNDS tab, "TAP A SOUND BELOW TO: EDIT IT HERE" loads it into the SOUND MAKER (dev/assets/soundmaker.js)
  const maker = window.novaSoundMaker;
  const spriteEd = window.novaSpriteEditor;          // the SPRITE EDITOR tab (dev/assets/spriteeditor.js)
  const soundBtn = (label, what) => el("button", { className: "snd", textContent: "▶ " + label,
    onclick: () => maker && S.cat === "SOUNDS" && maker.tapEdit() ? maker.edit(typeof what === "string" ? what : label, what) : play(what) });
  function renderSounds() {
    const box = $("sounds"); box.innerHTML = "";
    if (maker) maker.mount(box, { el, saveFile, FILES, CAN_SAVE });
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


  // ---------- ABILITIES: see, edit and save the code ----------
  // finds code in a file's text: { start, end } or null. Skips strings and comments when matching braces.
  function skipTo(t, i, open, close) {          // t[i] === open; returns the index just past its match
    let depth = 0;
    for (; i < t.length; i++) {
      const c = t[i];
      if (c === '"' || c === "'" || c === "`") { const q = c; for (i++; i < t.length && t[i] !== q; i++) if (t[i] === "\\") i++; continue; }
      if (c === "/" && t[i + 1] === "/") { i = t.indexOf("\n", i); if (i < 0) return -1; continue; }
      if (c === "/" && t[i + 1] === "*") { i = t.indexOf("*/", i + 2) + 1; if (i <= 0) return -1; continue; }
      if (c === open) depth++;
      else if (c === close && --depth === 0) return i + 1;
    }
    return -1;
  }
  function findFunction(t, name) {
    const m = new RegExp("(^|\\n)function " + name + "\\s*\\(").exec(t);
    if (!m) return null;
    const start = m.index + m[1].length, paren = t.indexOf("(", start), after = skipTo(t, paren, "(", ")");
    const brace = after > 0 ? t.indexOf("{", after) : -1, end = brace > 0 ? skipTo(t, brace, "{", "}") : -1;
    return end > 0 ? { start, end } : null;
  }
  function findConfig(t, id) {
    const sec = t.search(/\n[ \t]*abilities: \[\s*\n/);        // the section, not a ship's abilities pair
    if (sec < 0) return null;
    const re = new RegExp("\\{\\s*id:\\s*[\"']" + id + "[\"']", "g");
    re.lastIndex = sec;
    const m = re.exec(t);
    if (!m) return null;
    const end = skipTo(t, m.index, "{", "}");
    return end > 0 ? { start: m.index, end } : null;
  }
  const CODE_FILES = ["game/abilities.js", "game/beacons.js", "game/player.js", "game/draw.js", "game/combat.js"];
  // where a piece is now: { file, start, end, text } (or { text, readOnly } when the file isn't here)
  function locate(pc) {
    if (pc.whole) return FILES[pc.file] != null ? { file: pc.file, start: 0, end: FILES[pc.file].length, text: FILES[pc.file] } : null;
    if (pc.fn) for (const f of CODE_FILES) { if (FILES[f] == null) continue; const r = findFunction(FILES[f], pc.fn); if (r) return Object.assign({ file: f, text: FILES[f].slice(r.start, r.end) }, r); }
    if (pc.file && FILES[pc.file] != null) { const r = pc.find(FILES[pc.file]); if (r) return Object.assign({ file: pc.file, text: FILES[pc.file].slice(r.start, r.end) }, r); }
    return null;
  }
  const drafts = {};                           // unsaved edits, by ability + piece
  let saveQ = [], saveId = 0;
  const pending = {};
  // NOVA-assets.js asks for the next waiting SAVE about once a second ("" = none)
  window.novaTakeSave = () => saveQ.length ? JSON.stringify(saveQ.shift()) : "";
  window.novaSaved = r => { const p = pending[r.id]; delete pending[r.id]; if (p) p(r); };
  function saveFile(path, text) {
    return new Promise(res => {
      const req = { id: ++saveId, path, text };
      pending[req.id] = res;
      saveQ.push(req);
    });
  }
  // curly quotes, smart dashes, odd spaces and HTML entities (from chat copies) back to plain code
  function plainCode(t) {
    return t.replace(/[\u2018\u2019\u201A\u2032]/g, "'").replace(/[\u201C\u201D\u201E\u2033]/g, '"')
      .replace(/[\u2013\u2014\u2212]/g, "-").replace(/\u2026/g, "...").replace(/[\u00A0\u2007\u202F]/g, " ").replace(/[\u200B\uFEFF]/g, "")
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  }
  function syntaxError(text, pc) {
    try { new Function(pc.whole ? text : "return (" + text + "\n)"); return null; } catch (e) { return e.message; }
  }
  let codeStatus = "", codeFor = null;
  function renderCode() {
    const box = $("codeTop"), body = $("codeBody"); box.innerHTML = ""; body.innerHTML = "";
    const a = current();
    if (!a) return;
    if (codeFor !== a.id) { codeFor = a.id; codeStatus = ""; }
    const pcs = a.pieces || [];
    S.piece = S.piece || {};
    const pc = pcs.find(x => x.label === S.piece[a.id]) || pcs[0];
    const head = el("div", { className: "codeHead" });
    head.append(el("h2", { textContent: a.name }));
    const A = a.ability, desc = A && (A.desc || ((CFG.abilityText || {})[A.id] || {}).desc);
    head.append(el("div", { className: "sub", textContent: a.sub + (desc ? "  ·  " + desc : "") }));
    const ships = SHIPS.filter(h => A && ((h.abilities || []).includes(A.id) || (h.starter || CFG.loadout.starter) === A.id || h.wingman === A.id || (h.allies || []).some(q => q.id === A.id))).map(h => h.name);
    if (A) head.append(el("div", { className: "sub", textContent: ships.length ? "on " + ships.join(", ") : "no ship carries it" }));
    const row = el("div", { className: "pieces" });
    for (const x of pcs) row.append(el("button", { className: x === pc ? "on" : "", textContent: x.label + (drafts[a.id + "|" + x.label] != null ? " •" : ""), onclick: () => { S.piece[a.id] = x.label; codeStatus = ""; save(); renderCode(); } }));
    row.append(el("button", { textContent: "+ NEW ABILITY", onclick: newAbility }));
    head.append(row);
    box.append(head);
    if (!pc) return;
    const loc = locate(pc), key = a.id + "|" + pc.label;
    const ta = el("textarea", { spellcheck: false, autocapitalize: "off", autocomplete: "off", wrap: "off" });
    ta.setAttribute("autocorrect", "off"); ta.setAttribute("autocapitalize", "off"); ta.setAttribute("spellcheck", "false");
    ta.setAttribute("inputmode", "text"); ta.setAttribute("data-gramm", "false");
    if (drafts[key] != null) drafts[key] = plainCode(drafts[key]);
    ta.value = drafts[key] != null ? drafts[key] : loc ? loc.text : (pc.fn ? "// " + pc.fn + "() isn't in the files this viewer was given." : "// Open the viewer with NOVA-assets.js in Scriptable to see and edit this code.");
    ta.readOnly = !loc && !pc.whole;
    const bar = el("div", { className: "codeBar" });
    const status = el("span", { className: "lab", textContent: codeStatus || (loc ? "NOVA/" + loc.file + (pc.whole ? "" : "  ·  line " + (FILES[loc.file].slice(0, loc.start).split("\n").length)) : "") });
    const changed = () => drafts[key] != null && (!loc || drafts[key] !== loc.text);
    const saveBtn = el("button", { textContent: "SAVE", disabled: !CAN_SAVE });
    const undoBtn = el("button", { textContent: "UNDO CHANGES" });
    const setStatus = (msg, bad) => { codeStatus = msg; status.textContent = msg; status.style.color = bad ? "#ff8080" : ""; };
    // iOS Smart Punctuation turns quotes and dashes curly, and code copied from a chat can come
    // with &lt; &gt; &amp; in it: put plain ASCII back as you type or paste, keeping the caret
    const fixText = () => {
      const v = ta.value, n = plainCode(v);
      if (n !== v) { const p = ta.selectionStart - (v.length - n.length); ta.value = n; ta.selectionStart = ta.selectionEnd = Math.max(0, p); }
      drafts[key] = ta.value;
    };
    ta.oninput = fixText;
    ta.addEventListener("paste", () => setTimeout(fixText, 0));
    ta.onkeydown = e => { if (e.key === "Tab") { e.preventDefault(); const p = ta.selectionStart; ta.setRangeText("  ", p, ta.selectionEnd, "end"); drafts[key] = ta.value; } };
    undoBtn.onclick = () => { delete drafts[key]; codeStatus = ""; renderCode(); renderList(); };
    bar.append(el("button", { textContent: "CHECK", onclick: () => { const err = syntaxError(ta.value, pc); setStatus(err ? "Syntax error: " + err : "No syntax errors.", !!err); } }), undoBtn, saveBtn, status);
    saveBtn.onclick = async () => {
      if (!changed()) { setStatus("Nothing changed."); return; }
      const err = syntaxError(ta.value, pc);
      if (err) { setStatus("Not saved. Syntax error: " + err, true); return; }
      const file = loc ? loc.file : pc.file, old = FILES[file] || "";
      if (loc && old.slice(loc.start, loc.end) !== loc.text) { setStatus("Not saved: the file changed. Undo and try again.", true); return; }
      const text = loc ? old.slice(0, loc.start) + ta.value + old.slice(loc.end) : ta.value;
      setStatus("Saving...");
      const r = await saveFile(file, text);
      if (!r.ok) { setStatus("Not saved: " + r.msg, true); return; }
      FILES[file] = text; delete drafts[key];
      if (pc.whole) addCustom(file);
      setStatus("Saved NOVA/" + file + " (old copy in NOVA/backups). Relaunch NOVA to play it.");
      renderList(); renderCode();
    };
    bar.prepend(el("button", { textContent: "▶ PREVIEW", onclick: () => preview(a) }),
                el("button", { textContent: $("pvBox").classList.contains("off") ? "SHOW PREVIEW" : "HIDE PREVIEW", onclick: e => { const off = $("pvBox").classList.toggle("off"); e.target.textContent = off ? "SHOW PREVIEW" : "HIDE PREVIEW"; } }));
    body.append(ta, bar);
    if (!CAN_SAVE) setStatus("View only here: SAVE works when you open this with NOVA-assets.js in Scriptable.");
  }

  // ---------- the ability preview (dev/assets/preview.js runs the game in the frame) ----------
  let pvReady = false, pvSent = "[]", pvQueued = null, pvEdited = false;
  const pvStatus = (msg, bad) => { const s = $("pvStatus"); s.textContent = msg; s.classList.toggle("bad", !!bad); };
  function pvLoad() {
    const f = $("pv");
    pvReady = false; pvSent = "[]";
    f.src = f.dataset.src + (f.src ? "?" + Date.now() : "");
    pvStatus("Loading the game...");
  }
  window.addEventListener("message", e => {
    const m = e.data;
    if (!m || !m.novaPreview || e.source !== $("pv").contentWindow) return;
    if (m.novaPreview === "ready") { pvReady = true; pvStatus("Tap ▶ PREVIEW to fire the ability."); if (pvQueued) { const q = pvQueued; pvQueued = null; pvSend(q); } }
    else if (m.novaPreview === "ok") pvStatus(m.msg + (pvEdited ? ", with your unsaved edits" : "") + ". Tap ▶ PREVIEW to replay.");
    else pvStatus(m.msg, m.novaPreview === "error");
  });
  // the edits to send: every unsaved piece of this ability (a custom ability always sends its file)
  function pvPatches(a) {
    const out = [];
    for (const pc of a.pieces || []) {
      const d = drafts[a.id + "|" + pc.label];
      if (pc.whole) { const t = d != null ? d : FILES[pc.file]; if (t) out.push({ kind: "file", text: t }); }
      else if (d != null && pc.fn) out.push({ kind: "fn", text: d });
      else if (d != null) out.push({ kind: "config", id: a.ability.id, text: d });
    }
    return out;
  }
  function pvSend(msg) {
    const pj = JSON.stringify(msg.patches.filter(p => p.kind !== "file"));
    if (pvSent !== "[]" && pj !== pvSent) { pvQueued = msg; pvLoad(); return; }   // edits were undone or changed: start from the files again
    pvSent = pj;
    $("pv").contentWindow.postMessage(msg, "*");
    pvStatus("Firing...");
  }
  const pvPieceEdited = a => (a.pieces || []).some(pc => drafts[a.id + "|" + pc.label] != null);
  function preview(a) {
    $("pvBox").classList.remove("off");
    const patches = pvPatches(a);
    let id = a.ability ? a.ability.id : null;
    if (!id) { const t = (patches.find(p => p.kind === "file") || {}).text || ""; id = (t.match(/id:\s*["']([^"']+)/) || [])[1]; }
    for (const p of patches) { const err = syntaxError(p.text, { whole: p.kind !== "config" }); if (err) { pvStatus("Your edit has a syntax error, so nothing was previewed: " + err, true); return; } }
    const msg = { novaPreview: "fire", id, patches };
    pvEdited = patches.some(p => p.kind !== "file") || (pvPieceEdited(a));
    if (!$("pv").src) { pvQueued = msg; pvLoad(); return; }
    if (!pvReady) { pvQueued = msg; return; }
    pvSend(msg);
  }
  function newAbility() {
    let n = 1;
    while (FILES["custom/abilities/my-ability-" + n + ".js"] != null || assets.some(a => a.file === "custom/abilities/my-ability-" + n + ".js")) n++;
    const f = "custom/abilities/my-ability-" + n + ".js";
    const tpl = FILES["custom/examples/echo-pulse.js"] || 'addAbility({\n  id: "mine", name: "MY ABILITY", label: "MINE", cooldown: 10, ships: [],\n  art: ["...W...", "...W...", "...W...", "WWWWWWW", "...W...", "...W...", "...W..."],\n  use(A) {\n    if (!ship || !ship.alive) return false;\n    startMiniNova({ id: A.id, radius: 60, secs: 0.4, push: 40, bossDamage: 1 }, ship.x, ship.y);\n  },\n});\n';
    const text = tpl.replace(/id:\s*"echo"/, 'id: "mine' + n + '"').replace(/name:\s*"ECHO PULSE"/, 'name: "MY ABILITY ' + n + '"').replace(/label:\s*"ECHO"/, 'label: "MINE' + n + '"');
    FILES[f] = "";                              // not on disk yet: SAVE writes it
    addCustom(f, text);
    const a = assets.find(x => x.file === f);
    a.name = "MY ABILITY " + n;
    drafts[a.id + "|" + f.split("/").pop()] = text;
    S.sel.ABILITIES = a.id; codeFor = a.id; codeStatus = "New file, not saved yet. Edit it, then SAVE writes NOVA/" + f + ".";
    renderTabs(); renderList(); renderCode();
  }

  // ---------- the page ----------
  function renderTabs() {
    const tabs = $("tabs"); [...tabs.querySelectorAll("button")].forEach(b => b.remove());
    for (const c of CATS) {
      const n = c === "SOUNDS" ? Object.keys(SOUNDS).length : c === "PALETTES" ? PALETTES.length : inCat(c).length;
      tabs.append(el("button", { className: S.cat === c ? "on" : "", textContent: c === EDITOR ? "✎ " + c : c + " " + n, onclick: () => { S.cat = c; save(); renderAll(); } }));
    }
  }
  function thumbFor(c, size) {
    c = cropped(c);
    size *= Math.max(1, Math.round(window.devicePixelRatio || 1));
    const t = blank(size, size), g = t.getContext("2d"), fit = Math.min(size / c.width, size / c.height), z = fit < 1 ? fit : Math.floor(fit);
    g.imageSmoothingEnabled = fit < 1;                  // too big for the button: shrunk smoothly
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
      list.append(el("button", { className: "thumb" + (a === a0 ? " on" : ""), onclick: () => { S.sel[S.cat] = a.id; if (a.fly) S.shotV = 0; save(); renderAll(); } }, [thumbFor(c, 64), el("span", { textContent: a.name })]));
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
      el("span", { className: "lab", textContent: a && a.turn === "ship" ? "HEADING " + (((S.turn % HEADINGS) + HEADINGS) % HEADINGS) + "/" + HEADINGS : "TURN" }),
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
    if (a && a.fly && !S.sheet) box.append(el("span", { className: "sep" }), el("span", { className: "lab", textContent: "SPEED PX/S" }),
      btn("−", false, () => { S.shotV = Math.max(10, shotSpeed(a) - (shotSpeed(a) > 200 ? 20 : 10)); }),
      btn(String(shotSpeed(a)), false, () => {}),
      btn("+", false, () => { S.shotV = Math.min(2000, shotSpeed(a) + (shotSpeed(a) >= 200 ? 20 : 10)); }),
      btn("GAME " + a.gameSpeed, !S.shotV || S.shotV === a.gameSpeed, () => { S.shotV = 0; }));
    if (a && a.turn === "ship") box.append(el("span", { className: "sep" }),
      btn("EXHAUST: " + EXHAUST[S.exhaust][0], S.exhaust > 0, () => { S.exhaust = (S.exhaust + 1) % EXHAUST.length; renderList(); }));
    if (FULL_FINE > 1) box.append(el("span", { className: "sep" }),
      btn(S.normal ? "ART: NORMAL" : "ART: FINE", !S.normal, () => { S.normal = !S.normal; setArt(); renderList(); }));
    if (a && a.seeded) box.append(btn("NEW SHAPE (" + S.seed + ")", false, () => { S.seed = 1 + Math.floor(Math.random() * 999); renderList(); }));
    if (a && a.edit && spriteEd && !(a.edit.fineOnly && S.normal)) box.append(el("span", { className: "sep" }), el("button", { className: "on", textContent: "✎ EDIT SPRITE",
      onclick: () => { S.cat = EDITOR; save(); renderAll(); spriteEd.open(a.edit.key, !!a.edit.pair, !S.normal && !!fineOf(a.art)); } }));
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
    const art = a.art && FINE > 1 ? fineOf(a.art) : null, def = art || a.def;
    if (a.art && FINE > 1) box.append(el("div", { className: "sub", textContent: art ? "fine art " + sizeOf(art) + " dots  ·  " + a.art + " in data/sprites-fine.js" : "no fine art yet: the game draws the normal sprite" }));
    if (def) {
      const row = el("div");
      if (def.names) Object.entries(def.colors).forEach(([k, v], i) => { const col = colorOf(v, pal()); row.append(swatch(def.names[i] + " " + (v === col ? v : v + " " + col), col)); });
      else for (const [k, tok, col] of colorsOf(def, pal())) row.append(swatch(k + " " + (tok === col ? col : tok + " " + col), col));
      box.append(row);
    }
    if (a.sounds.length) box.append(el("div", {}, a.sounds.map(([l, n]) => soundBtn(l, n))));
  }
  function renderAll() {
    const snd = S.cat === "SOUNDS", ab = S.cat === "ABILITIES", se = S.cat === EDITOR;
    $("list").style.display = snd || se ? "none" : "";
    $("view").style.display = snd || ab || se ? "none" : "";
    $("sprites").style.display = se ? "block" : "none";
    $("sounds").style.display = snd ? "block" : "none";
    $("code").style.display = ab ? "flex" : "none";
    pal(); renderTabs(); renderList();
    if (ab) { renderCode(); if (!$("pv").src) pvLoad(); } else { renderCtrl(); renderInfo(); }
    if (snd) renderSounds();
    if (se && spriteEd) spriteEd.mount($("sprites"), { el, saveFile, FILES, CAN_SAVE, pal, changed: () => renderTabs(),
      nextPal: () => { S.pal = (S.pal + 1) % PALETTES.length; save(); } });
    fitStage();
  }
  window.addEventListener("resize", fitStage);
  window.addEventListener("orientationchange", () => setTimeout(fitStage, 150));
  renderAll();
  requestAnimationFrame(frame);
})();
