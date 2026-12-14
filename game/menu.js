"use strict";
/* NOVA: menu
   The standalone game menu: How to Play, settings, controls, save editor. */

// ---------- standalone game menu ----------
// Game-specific instructions and display settings for the standalone menu
const MENU = {
  hud: () => pal().hud,
  // saved: score, lives, wave, every meteor where it is, rank, abilities, orbiters and the run's boons;
  // the ship comes back in the middle, blinking safe
  save: () => {
    const lost = state === "dying";
    const lv = lost ? lives - 1 : lives;
    if (lv <= 0) return null;
    const s = { score, lives: lv, wave, nextLife, rank: lost ? Math.max(0, rank - 1) : rank, run: lost ? 0 : cleanRun, lost: lost || waveLost,
      s1: s1Charges, s1Kills, orb: orbiters.map(o => o.cls), last: lastUsed, iron: ironUsed, gems: gemsGot, pr: prSaveRun() };
    if (clearing || (raidersLeft <= 0 && !boss && bossT <= 0)) { s.wave = wave + 1; s.lost = false; s.iron = false; }
    else s.left = raidersLeft;
    s.rocks = rocks.map(r => [r.size, Math.round(r.x), Math.round(r.y), +r.vx.toFixed(1), +r.vy.toFixed(1), r.seed, r.iron ? r.hp : 0]);
    return s;
  },
  load: s => {
    prResuming = true;
    startGame();
    prLoadRun(s.pr);
    score = s.score; lives = s.lives; wave = s.wave; nextLife = s.nextLife;
    rank = clamp(s.rank | 0, 0, RANK_MAX); cleanRun = Math.max(0, s.run | 0); waveLost = !!s.lost;
    statsDirty();
    s1Charges = clamp(s.s1 == null ? CFG.charge.start : s.s1 | 0, 0, s1Max()); s1Kills = clamp(s.s1Kills | 0, 0, s1Need() - 1);
    lastUsed = !!s.last; ironUsed = !!s.iron; gemsGot = Math.max(0, s.gems | 0);
    orbiters = [];                                   // old saves keep a count, new ones each orbiter's class
    if (Array.isArray(s.orb)) s.orb.slice(0, MAX_ORBITERS).forEach(c => addOrbiter(c)); else for (let k = clamp(s.orb | 0, 0, MAX_ORBITERS); k > 0; k--) addOrbiter();
    spawnWave();
    if (s.rocks) rocks = s.rocks.map(([sz, x, y, vx, vy, seed, ih], size) => (size = clamp(sz | 0, 0, XL), { size, x, y, vx, vy, seed, spin: rnd(0, SPIN_FRAMES), spinV: rnd(-6, 6) * (rockTier(size) + 1.5) * 0.6, nv: 0,
      iron: ih > 0, hp: ih > 0 ? clamp(ih | 0, 1, IRON_HP[size]) : 1, flash: 0 }));
    if (s.left != null) raidersLeft = clamp(s.left | 0, 0, waveRaiders(wave));
  },
  saveLine: s => "WAVE " + s.wave + "   SCORE " + String(s.score).padStart(6, "0"),
  howTo: [
    { title: "SHOP AND RANK", text: [
      "#NOVA SHARDS",
      "Everything you score earns Nova Shards: 1 for every 120 points, plus bonuses for clean waves, raider takedowns, no-thrust clears and gem collection. Shards are earned by playing.",
      "It is saved at the end of every wave and at game over, so losing a ship never loses it.",
      "#NOVA ARMORY",
      "Open FLEET on the title screen to acquire and equip Nova frames. Each frame carries its own built-in boons.",
      "Open NOVA ARMORY to improve your frame, weapons and systems. Tap an upgrade once to inspect it, then again to buy it. Under ABILITIES, select the ability held in your slot.",
      "CHARMS are modules: buy each once, then equip up to six. One socket unlocks at Pilot Rank 4; additional sockets unlock at ranks 10, 12, 14, 16 and 18.",
      "#PILOT RANK",
      "Every piece you break fills your Pilot Rank, which never goes down. It unlocks charm sockets (up to six), warp starts, and advanced abilities.",
      "WARP START begins a game at wave 6, 11 or 16 with bonus points, rank 1 and an orbiter. Each needs its rank and a best wave that high.",
      "#NOVA FLEET",
      "There are no boon cards in a mission: each Nova frame carries its own boons. COMET and PULSE are agile; WRAITH favors drift and precision; AEGIS and STARFORGE are armored specialist frames.",
    ] },
    { title: "HOW TO PLAY", text: [
      "#GOAL",
      "Each sector sends raiders at you: reduce the number shown under RANK to clear it. Meteors drift across a sky that wraps around at every edge. Breaking them earns gems: every gem gives points and Nova Shards. Small pieces fly off the edge for good.",
      "Big meteors split into two medium ones, medium into two small ones, and small ones crumble away.",
      "#CONTROLS",
      "NOVA fills the whole screen. The see-through pad and FIRE button float over the bottom of it.",
      "Put a finger down on the pad and drag a little: your ship turns to point the way you dragged.",
      "Drag farther to fire the engine. Lift your finger to coast.",
      "Hold the FIRE button beside the pad to keep firing. Double tap anywhere on the field (off the touchpad) to warp right to that spot (every 4 seconds).",
      "The small slot above FIRE holds your equipped ability (NOVA PULSE by default). Tap it to activate it.",
      "Keyboard: left and right turn, up thrusts, Space fires, 1 uses the ability, down or Shift warps, P pauses, Esc opens this menu, M mutes.",
      "#EARN YOUR POWER",
      "Clear a wave without losing a ship to raise your weapon RANK (up to 3, top left under the score). Losing a ship drops one rank.",
      "RANK 1 and up: your shots go through small meteors. RANK 3: 3 more shots at a time and much faster fire.",
      "Every 2nd clean sector in a row also brings a SENTINEL DRONE, up to 4.",
      "#TIPS",
      "Your ship drifts after you let go. Short bursts of thrust are easier to control.",
      "After you lose a ship, the next one waits for a clear spot in the middle and blinks safe for 2 seconds.",
      "A new large meteor joins every 2 sectors, up to 8. Flitters and additional raiders join as sectors advance. On a bigger screen (iPad) the sky is bigger, with more of everything. Reserve frames come from the NOVA ARMORY and Emergency Frame boon.",
      "#SPEED BONUS",
      "Meteors and Flitters you break while flying fast pay more: x2 from about half your top speed, x4 near top speed. The SPD meter beside the stick shows it, with the bonus under it; the marks are where each bonus starts.",
    ] },
    { title: "DEBRIS", cards: [
      { name: "XL METEOR", pts: ROCK_POINTS[XL] + "   FROM WAVE " + MET.xlFromWave, fps: 8, scale: 1, art: () => menuSpin(XL), lines: ["HUGE AND SLOW. SPLITS INTO TWO BIG METEORS."] },
      { name: "BIG METEOR", pts: String(ROCK_POINTS[0]), fps: 10, scale: 2, art: () => menuSpin(0), lines: ["SLOW. SPLITS INTO TWO MEDIUM METEORS."] },
      { name: "MEDIUM METEOR", pts: String(ROCK_POINTS[1]), fps: 12, scale: 2, art: () => menuSpin(1), lines: ["FASTER. SPLITS INTO TWO SMALL METEORS."] },
      { name: "SMALL METEOR", pts: String(ROCK_POINTS[2]), fps: 14, scale: 2, art: () => menuSpin(2), lines: ["QUICK AND HARD TO HIT. CRUMBLES AWAY, SOMETIMES LEAVING A GEM. IT DOES NOT WRAP: ONCE IT FLIES OFF THE EDGE IT IS GONE."] },
      { name: "GEM", pts: String(CFG.stats.gemPoints.base) + "+", scale: 2, art: () => sprite("gem", pal()), lines: ["COLLECT IT FOR SALVAGE, ABILITY CHARGE, DRONE ENERGY AND OCCASIONAL SHIELD RECHARGE."] },
    ] },
    { title: "RAIDERS", cards: [
      { name: "MANTA", boss: true, pts: String(ENEMIES.manta.points), art: () => [sprite("manta0", pal()), sprite("manta1", pal())], lines: ["A BIG ALIEN SHIP. CRUISES ACROSS AND FIRES SINGLE SHOTS IN RANDOM DIRECTIONS."] },
      { name: "NEEDLE", boss: true, pts: String(ENEMIES.needle.points), fps: 8, art: () => [sprite("needle0", pal()), sprite("needle1", pal())], lines: ["SMALL AND QUICK. AIMS STRAIGHT AT YOU, AND GETS SHARPER AS YOU SCORE."] },
      { name: "FLITTER", pts: FLIT.points + "   FROM WAVE " + FLIT.fromWave, fps: 6, scale: 3, art: () => [sprite("flit0", pal()), sprite("flit1", pal())], lines: ["TINY MOTHS OF LIGHT THAT FLUTTER AT YOU IN FLOCKS. ONE HIT EACH. A METEOR SWATS THEM TOO. THEY CHARGE YOUR EQUIPPED NOVA SYSTEM."] },
    ] },
    { title: "MORE RAIDERS", cards: [
      { name: "SKIMMER", pts: ENEMIES.skimmer.points + "   FROM WAVE " + ENEMIES.skimmer.fromWave, fps: 6, scale: 3, art: () => [sprite("skimmer0", pal()), sprite("skimmer1", pal())], lines: ["WEAVES UP AND DOWN AND SHOOTS AT YOU. MANTAS AND SKIMMERS CAN COME IN GROUPS OF 2 OR 3."] },
      { name: "LANCER", pts: ENEMIES.lancer.points + "   FROM WAVE " + ENEMIES.lancer.fromWave, fps: 6, scale: 3, art: () => [sprite("lancer0", pal()), sprite("lancer1", pal())], lines: ["NO GUN. IT BLINKS, THEN DASHES STRAIGHT AT YOU. MOVE WHEN IT BLINKS."] },
      { name: "WARDEN", pts: ENEMIES.layer.points + "   FROM WAVE " + ENEMIES.layer.fromWave, fps: 4, scale: 3, art: () => [sprite("layer0", pal()), sprite("layer1", pal())], lines: ["A SLOW ARMORED SHIP. TAKES " + ENEMIES.layer.hp + " SHOTS AND FIRES ONE SLOW SHOT AT YOU."] },
    ] },
    { title: "THE HARROW", cards: [
      { name: BOSS.name, boss: true, pts: BOSS.points + " X WAVE / " + BOSS.every, fps: 4, art: () => [sprite("harrow0", pal()), sprite("harrow1", pal())], lines: ["A BOSS SHIP EVERY " + BOSS.every + "TH WAVE. IT TAKES " + BOSS.hp + " HITS (MORE EACH TIME IT RETURNS; A NOVA PULSE DOES " + ABILITIES[0].bossDamage + "). IT FIRES ONE AIMED SHOT AT A TIME AND SOMETIMES CALLS " + BOSS.flitters + " FLITTERS. THE WAVE ENDS ONCE IT IS DOWN."] },
      { name: "COMET", pts: COMET.points + "   FROM WAVE " + COMET.fromWave, scale: 3, art: () => rockSprite(8, 77, 0, pal()), lines: ["A FAST METEOR THAT STREAKS STRAIGHT ACROSS ONCE. A BLINKING DOT AT THE EDGE WARNS YOU FIRST. IT SMASHES METEORS IN ITS WAY."] },
    ] },
    { title: "YOUR SHIP", cards: [
      { name: "YOUR SHIP", fps: 8, art: () => Array.from({ length: 16 }, (_, i) => shipSprite(pal(), i / 16 * Math.PI * 2, SHIPS[0].id)), lines: ["TURNS, THRUSTS AND FIRES. EACH FRAME'S BOONS SET ITS STATS. NOVA FLEET FRAMES: " + SHIPS.slice(1).map(h => h.name).join(", ") + "."] },
      { name: "WARP", art: () => menuWarpArt(), lines: ["THE WARP ABILITY PHASE-SKIPS YOU TO THE SAFEST SPOT NEARBY. IT RECHARGES ON ITS OWN AFTER EACH JUMP."] },
      { name: "ORBITER", fps: 8, scale: 3, art: () => menuOrbitArt(), lines: ["CIRCLES YOUR SHIP AND BLOCKS ONE CONTACT HIT. UP TO 4. ATTACK DRONES FIRE AT NEARBY THREATS; SHIELD DRONES NEVER FIRE BUT RECHARGE YOUR SHIELD. PICK YOUR DRONE CLASSES IN THE HANGAR."] },
    ] },
    { title: "NOVA SYSTEMS", cards: ABILITIES.map(a => ({ name: a.name, scale: 3, art: () => slotArt(a.id, ABILITY_ART[a.id]),
      pts: (a.rank || 1) > 1 ? "UNLOCK: PILOT RANK " + a.rank : "CHARGES THROUGH COMBAT", lines: [a.help || a.desc] })) },
  ],
};
function slotArt(key, rows) {       // a touchpad slot icon, for the How to Play page
  const p = pal();
  return menuCanvas("icon" + key + p.id, 7, 7, g => rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === ".") return;
    g.fillStyle = c === "W" ? "#ffffff" : p.plHi; g.fillRect(x, y, 1, 1);
  })));
}
function menuOrbitArt() {
  const p = pal();
  const sh = shipSprite(p, 0), orb = sprite("orbiter", p, false), size = sh.width + 10, mid = size / 2;
  return Array.from({ length: 8 }, (_, k) => menuCanvas("orbit" + p.id + k, size, size, g => {
    g.drawImage(sh, Math.round(mid - sh.width / 2), Math.round(mid - sh.height / 2));
    const a = k / 8 * Math.PI * 2;
    g.drawImage(orb, Math.round(mid - orb.width / 2 + Math.cos(a) * 9), Math.round(mid - orb.height / 2 + Math.sin(a) * 9));
  }));
}
function menuSpin(size, iron) { return Array.from({ length: SPIN_FRAMES }, (_, f) => rockSprite(ROCK_SIZES[size], 2, f, iron ? ironPal(pal()) : pal())); }
function menuWarpArt() {
  const p = pal();
  const sh = shipSprite(p, 0), size = sh.width, mid = Math.floor(size / 2);
  return [0, 1, 2].map(k => menuCanvas("warp" + p.id + k, size, size, g => {
    g.globalAlpha = 1 - k * 0.3; g.drawImage(sh, 0, 0);
    g.globalAlpha = 1; g.fillStyle = "#ffffff";
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.fillRect(Math.round(mid + Math.cos(a) * (3 + k * 2)), Math.round(mid + Math.sin(a) * (3 + k * 2)), 1, 1); }
  }));
}

// ==== standalone game menu ====
// Standalone pause menu. It pauses the game and provides local achievements,
// display settings, touch controls, and the game's own instructions.
const MENU_ITEM_H = 20;          // height of one menu row (logical px)
const MENU_SAVE_DAYS = 30;       // a saved game older than this is dropped
const MENU_SAVE_KEY = "arcade." + GAME_ID + ".save";
// the menu's buttons: [label, what it does]; RESUME reads CLOSE on the title screen, RETURN TO TITLE only shows in a game
const MENU_ITEMS = [["RESUME", () => menuClose()], ["ACHIEVEMENTS", () => menuGo("ach")], ["PROFILE EDITOR", () => menuGo("profile")],
  ["SETTINGS", () => menuGo("set")], ["CONTROLS", () => menuGo("pad")], ["SOUNDS", () => menuGo("snd")], ["HOW TO PLAY", () => menuGo("howto")],
  ["RETURN TO TITLE", () => menuReturnToTitle()]];
for (const [k, v] of Object.entries({ ",": "000000000010100", "(": "001010010010001", ")": "100010010010100",
  "?": "111001010000010", "<": "001010100010001", ">": "100010001010100", "%": "101001010100101" })) if (!FONT[k]) FONT[k] = v;   // a few extra glyphs for menu text
const mnuC = document.createElement("canvas");
mnuC.width = cvs.width; mnuC.height = cvs.height;  // a CAB.full game's screen is bigger than W x H
mnuC.style.cssText = "position:fixed;z-index:3;pointer-events:none;image-rendering:pixelated;image-rendering:crisp-edges";
document.body.appendChild(mnuC);
const mg = mnuC.getContext("2d");
mg.imageSmoothingEnabled = false;
(function () {
  const st = document.createElement("style");
  st.textContent = ".arcade-menu-open .arrowpad{visibility:hidden}";   // game-made DOM controls hide while the menu is up
  document.head.appendChild(st);
})();
const mnu = { open: false, view: "main", sel: 0, page: 0, profileTab: 0, pausedIt: false, t: 0, save: null, swipe: null };
window.arcadeMenuOpen = false;

// where the menu pages sit: the main menu under its button, every other page in the
// middle of the screen; all of them drawn US times bigger (engine/screen.js)
let menuOX = 0, menuOY = 0;
const menuPageOX = () => mnu.view === "main" ? 0 : Math.max(0, Math.floor((cvs.width - W * US) / 2));
const menuPageOY = () => mnu.view === "main" ? 0 : Math.max(0, Math.floor((cvs.height - H * US) / 2));

const menuPlaying = () => state !== "title" && state !== "gameover";
const menuItemsForView = () => menuPlaying() ? MENU_ITEMS : [["CLOSE", MENU_ITEMS[0][1]]].concat(MENU_ITEMS.slice(1, -1));
function menuOpen(view) {
  if (!mnu.open) {
    mnu.pausedIt = false;
    if (menuPlaying() && !paused) { paused = true; mnu.pausedIt = true; }
    touchReset();
  }
  mnu.open = true; mnu.view = view || "main"; mnu.sel = 0; mnu.page = 0; mnu.t = 0;
  window.arcadeMenuOpen = true; document.body.classList.add("arcade-menu-open");
  if (mnu.view === "main") beep(660);
}
function menuClose() {
  mnu.open = false; window.arcadeMenuOpen = false; document.body.classList.remove("arcade-menu-open");
  if (mnu.pausedIt) paused = false;
  mnu.pausedIt = false;
  touchReset();
  beep(440);
}
function menuGo(view) { mnu.view = view; mnu.page = 0; mnu.sel = 0; beep(880); }

// ----- saving and resuming -----
function menuReadSave() {
  try {
    const r = JSON.parse(localStorage.getItem(MENU_SAVE_KEY) || "null");
    if (r && r.v === 1 && r.data && Date.now() - r.at < MENU_SAVE_DAYS * 864e5) return r;
  } catch (e) {}
  menuDropSave();
  return null;
}
function menuDropSave() { try { localStorage.removeItem(MENU_SAVE_KEY); } catch (e) {} }
function menuResume() {
  const r = mnu.save;
  mnu.save = null; menuDropSave();
  let ok = false;
  try { MENU.load(r.data); ok = true; } catch (e) {}
  if (ok) {
    playStart = Date.now() - (r.secs || 0) * 1000;
    earnedThisGame = Array.isArray(r.earned) ? r.earned : [];
    achStat = r.stat && typeof r.stat === "object" ? r.stat : {};
    runSt = r.run && typeof r.run === "object" && r.run.v === 1 ? r.run : null;
    if (score > hi) hi = score;
    paused = false;
  }
  mnu.pausedIt = false; menuClose();
}
// ----- drawing helpers (the 3x5 font from the cabinet section) -----
function mText(s, x, y, col, sc, align) {
  sc = sc || 1;
  const w = textWidth(s, sc);
  if (align === "center") x = Math.round(x - w / 2); else if (align === "right") x -= w;
  drawText(mg, s, x, y, col, sc);
}
function mBox(x, y, w, h, edge, fill) {
  mg.fillStyle = fill || "#000000"; mg.fillRect(x, y, w, h);
  mg.fillStyle = edge;
  mg.fillRect(x, y, w, 1); mg.fillRect(x, y + h - 1, w, 1); mg.fillRect(x, y, 1, h); mg.fillRect(x + w - 1, y, 1, h);
}
function mButton(x, y, w, h, label, col, on) {

  mBox(x, y, w, h, on ? "#ffffff" : col, on ? mixHex(col, "#000000", 0.45) : "#000000");
  mText(label, x + w / 2, y + Math.floor((h - 5) / 2), on ? "#ffffff" : col, 1, "center");
}
const menuHud = () => { try { return MENU.hud(); } catch (e) { return "#ffffff"; } };
const inR = (q, x, y, w, h) => q.x >= x && q.x < x + w && q.y >= y && q.y < y + h;
const MENU_ICON = ["#######", ".......", "#######", ".......", "#######"];
function menuIcon(x, y, col) {
  mg.fillStyle = col;
  MENU_ICON.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === "#") mg.fillRect(x + i, y + j, 1, 1); });
}
// a sub-page's frame: title, and the X at the top left that leaves the page
const SUB = { x: 6, y: 10, w: 228, h: 238 };
function menuFrame(title, col) {
  mBox(SUB.x, SUB.y, SUB.w, SUB.h, col);
  mBox(SUB.x + 2, SUB.y + 2, SUB.w - 4, SUB.h - 4, mixHex(col, "#000000", 0.6));
  mg.fillStyle = col; mg.fillRect(SUB.x, SUB.y, SUB.w, 15);
  mBox(SUB.x + 2, SUB.y + 2, 40, 11, "#000000", mixHex(col, "#000000", 0.55));
  mText("< BACK", SUB.x + 22, SUB.y + 5, "#ffffff", 1, "center");
  mText(title, W / 2 + 18, SUB.y + 5, "#000000", 1, "center");

}

// ----- How to Play pages -----
// MENU.howTo pages: { title, text: ["#HEADING", "line", ...] } (split over as many
// pages as it needs), { title, cards: [card, ...] }, or { title, draw(g, t, x, y, w, h) }.
// card: { name, art: () => canvas | [frames], pts, lines: [...], boss, fps, col }
const HT = { x: 8, y: 22, w: 224, h: 206 };
const HT_H = 206;                                 // page height on the game screen alone
let menuPageCache = null;
const MH = H;                                      // menu pages are drawn for the 240 x 256 screen
let menuSizeKey = "";
function menuSetTall() {                          // keep the menu canvas the size of the game canvas
  const key = cvs.width + "x" + cvs.height;
  if (key === menuSizeKey) return;
  menuSizeKey = key; menuPageCache = null;
  mnuC.width = cvs.width; mnuC.height = cvs.height; mg.imageSmoothingEnabled = false;
  menuLastPos = "";
}
// how tall a boss picture may be: big when alone, and bosses that share a page
// grow into the room the taller manual gives them
function bossBig(bosses, rest) {
  if (rest.length) return 56;
  if (bosses.length < 2) return 110;
  const text = bosses.reduce((s, c) => s + 30 + (c.pts ? 8 : 0) + wrapText(c.lines || [], 52).length * 7, 0);
  return Math.max(56, Math.min(110, Math.floor((HT.h - 8 - text) / bosses.length) - 6));
}
// height a set of cards needs (smallest gaps), to see if two pages fit on one
function cardsNeed(cards) {
  const bosses = cards.filter(c => c.boss), rest = cards.filter(c => !c.boss);
  let h = 2;
  for (const c of bosses) {
    const img = menuArt(c);
    if (img) {
      const big = bossBig(bosses, rest);
      h += img.height * Math.max(1, Math.min(8, Math.floor((HT.w - 20) / img.width), Math.floor(big / img.height))) + 12;
    }
    h += 12 + (c.pts ? 8 : 0) + wrapText(c.lines || [], 52).length * 7 + 6;
  }
  if (rest.length) h += cardsLay(rest).total + 2 * rest.length;
  return h;
}
function menuPages() {
  if (menuPageCache) return menuPageCache;
  const out = [];
  for (const pg of MENU.howTo || []) {
    if (!pg.text) {
      // pages of cards with the same title share one page when they fit the taller manual
      const prev = out[out.length - 1], lone = cs => cs.length === 1 && cs[0].boss;
      if (pg.cards && prev && prev.cards && prev.title === pg.title && !lone(pg.cards) && !lone(prev.cards)
        && cardsNeed(prev.cards.concat(pg.cards)) <= HT.h - 4) { out[out.length - 1] = Object.assign({}, prev, { cards: prev.cards.concat(pg.cards) }); continue; }
      out.push(pg); continue;
    }
    // lay the text out, then cut it into pages, before a heading where possible
    const rows = [];
    for (const line of pg.text) {
      if (line[0] === "#") { if (rows.length) rows.push({ gap: 4 }); rows.push({ head: line.slice(1) }); }
      else for (const l of wrapText([line], Math.floor((HT.w - 4) / 4))) rows.push({ t: l });
      if (line[0] !== "#") rows.push({ gap: 3 });
    }
    const rowH = r => r.head ? 9 : r.gap ? r.gap : 7;
    let cur = [], h = 0;
    const flush = () => { while (cur.length && cur[cur.length - 1].gap) cur.pop(); if (cur.length) out.push({ title: pg.title, rows: cur }); cur = []; h = 0; };
    rows.forEach((r, i) => {
      if (!cur.length && r.gap) return;
      // a heading that would leave no room for its first lines starts a new page
      const need = r.head ? rowH(r) + 7 * Math.min(3, rows.slice(i + 1).findIndex(x => x.head || x.gap) + 1 || 3) : rowH(r);
      if (h + need > HT.h - 4) flush();
      if (!cur.length && r.gap) return;
      cur.push(r); h += rowH(r);
    });
    flush();
  }
  menuPageCache = out;
  return out;
}
function menuArt(card) {
  let a = null;
  try { a = card.art ? card.art() : null; } catch (e) { a = null; }
  if (!a) return null;
  const frames = Array.isArray(a) ? a : [a];
  return frames[Math.floor(mnu.t * (card.fps || 4)) % frames.length];
}
// a small canvas drawn by fn(g), for How to Play art that isn't a sprite (cached by key)
const menuArtCache = new Map();
function menuCanvas(key, w, h, fn) {
  let c = menuArtCache.get(key);
  if (c) return c;
  c = document.createElement("canvas"); c.width = w; c.height = h;
  try { fn(c.getContext("2d")); } catch (e) {}
  menuArtCache.set(key, c);
  return c;
}
// the card list's layout: one art column for the page, wide enough for the widest picture
function cardsLay(rest) {
  const imgs = rest.map(c => menuArt(c));
  const kOf = (c, img) => c.scale || Math.max(1, Math.min(4, Math.floor(36 / img.width), Math.floor(30 / img.height)));
  const artW = Math.max(40, ...rest.map((c, i) => imgs[i] ? imgs[i].width * kOf(c, imgs[i]) + 6 : 0));
  const chars = Math.floor((HT.w - artW - 10) / 4);
  const rowsOf = c => wrapText(c.lines || [], chars);
  const hOf = (c, i) => Math.max(28, 7 + rowsOf(c).length * 7 + 4, imgs[i] ? imgs[i].height * kOf(c, imgs[i]) + 6 : 0);
  const total = rest.reduce((s, c, i) => s + hOf(c, i), 0);
  return { imgs, kOf, artW, rowsOf, hOf, total };
}
const menuCol = (c, col) => typeof c.col === "function" ? c.col() : c.col || col;
function drawCards(cards, col) {
  const bosses = cards.filter(c => c.boss), rest = cards.filter(c => !c.boss);
  let y = HT.y + 2;
  if (!rest.length) y += Math.max(0, Math.floor((HT.h - 4 - cardsNeed(cards)) / 2));   // a page of bosses sits in the middle
  for (const c of bosses) {                       // bosses: big, animated, gently bobbing
    const img = menuArt(c);
    const big = bossBig(bosses, rest);
    if (img) {
      const k = Math.max(1, Math.min(8, Math.floor((HT.w - 20) / img.width), Math.floor(big / img.height)));
      const bw = img.width * k, bh = img.height * k, bx = Math.round(W / 2 - bw / 2);
      const bob = Math.round(Math.sin(mnu.t * 3) * 2);
      const glow = 0.14 + 0.08 * Math.sin(mnu.t * 5);
      mg.globalAlpha = glow; mg.fillStyle = menuCol(c, col); mg.fillRect(bx - 4, y + 2, bw + 8, bh + 4); mg.globalAlpha = 1;
      mg.drawImage(img, bx, y + 4 + bob, bw, bh);
      y += bh + 12;
    }
    mText(c.name, W / 2, y, menuCol(c, col), 2, "center"); y += 12;
    if (c.pts) { mText(c.pts, W / 2, y, "#ffffff", 1, "center"); y += 8; }
    for (const l of wrapText(c.lines || [], 52)) { mText(l, W / 2, y, "#cccccc", 1, "center"); y += 7; }
    y += 6;
  }
  const n = rest.length;
  if (!n) return;
  const { imgs, kOf, artW, rowsOf, hOf, total } = cardsLay(rest);
  const room = HT.y + HT.h - y;
  const gap = Math.max(2, Math.min(10, Math.floor((room - total) / n)));
  rest.forEach((c, i) => {
    const h = hOf(c, i), img = imgs[i];
    mg.fillStyle = mixHex(menuCol(c, col), "#000000", 0.8); mg.fillRect(HT.x + 2, y, artW, h - 2);
    if (img) {
      const k = kOf(c, img);
      mg.drawImage(img, Math.round(HT.x + 2 + artW / 2 - img.width * k / 2), Math.round(y + (h - 2) / 2 - img.height * k / 2), img.width * k, img.height * k);
    }
    const tx = HT.x + artW + 8;
    mText(c.name, tx, y + 1, menuCol(c, col), 1);
    if (c.pts) mText(c.pts, HT.x + HT.w - 2, y + 1, "#ffffff", 1, "right");
    rowsOf(c).forEach((l, j) => mText(l, tx, y + 9 + j * 7, "#cccccc", 1));
    y += h + gap;
  });
}
function drawHowTo(col) {
  const pages = menuPages(), n = pages.length;
  mnu.page = clamp(mnu.page, 0, Math.max(0, n - 1));
  const pg = pages[mnu.page] || { title: "HOW TO PLAY", rows: [] };
  mg.fillStyle = "#000000"; mg.fillRect(0, 0, W, MH);
  mg.fillStyle = mixHex(col, "#000000", 0.82); mg.fillRect(0, 0, W, 16);
  mg.fillStyle = col; mg.fillRect(0, 16, W, 1);
  mBox(2, 2, 40, 12, col, "#000000"); mText("< BACK", 22, 5, "#ffffff", 1, "center");   // top left: BACK leaves the manual
  mText(pg.title || "HOW TO PLAY", W / 2, 6, "#ffffff", 1, "center");

  if (pg.rows) {
    let y = HT.y + 2;
    for (const r of pg.rows) {
      if (r.head) { mText(r.head, HT.x + 2, y, col, 1); mg.fillStyle = mixHex(col, "#000000", 0.5); mg.fillRect(HT.x + 2, y + 6, textWidth(r.head, 1), 1); y += 9; }
      else if (r.gap) y += r.gap;
      else { mText(r.t, HT.x + 2, y, "#ffffff", 1); y += 7; }
    }
  } else if (pg.cards) drawCards(pg.cards, col);
  else if (pg.draw) { try { pg.draw(mg, mnu.t, HT.x, HT.y, HT.w, HT.h, col); } catch (e) {} }
  // footer: page arrows and dots
  const fy = MH - 24;
  mg.fillStyle = col; mg.fillRect(0, fy - 2, W, 1);
  mButton(6, fy + 2, 52, 18, "< PREV", col, false);
  mButton(W - 58, fy + 2, 52, 18, "NEXT >", col, false);
  if (mnu.page === 0) { mg.fillStyle = "rgba(0,0,0,0.7)"; mg.fillRect(6, fy + 2, 52, 18); }
  if (mnu.page >= n - 1) { mg.fillStyle = "rgba(0,0,0,0.7)"; mg.fillRect(W - 58, fy + 2, 52, 18); }
  const dw = Math.min(10, Math.floor(100 / Math.max(1, n)));
  for (let i = 0; i < n; i++) { mg.fillStyle = i === mnu.page ? "#ffffff" : mixHex(col, "#000000", 0.4); mg.fillRect(Math.round(W / 2 - n * dw / 2 + i * dw + 1), fy + 6, dw - 3, 3); }
  mText((mnu.page + 1) + "/" + n, W / 2, fy + 13, "#888888", 1, "center");
}
function howToTap(q) {
  const n = menuPages().length, fy = MH - 24;
  if (q.y < 16 && q.x < 44) { menuGo("main"); return; }
  if (inR(q, 0, fy, 64, 24)) { if (mnu.page > 0) { mnu.page--; beep(700); } return; }
  if (inR(q, W - 64, fy, 64, 24)) { if (mnu.page < n - 1) { mnu.page++; beep(900); } return; }
}

// ----- the other pages -----
const ACH_ICON = ["..#..", ".###.", "#####", ".###.", ".#.#."];
function drawAchPage(col) {
  const got = ACHIEVEMENTS.filter(a => unlocked[a.id]).length;
  menuFrame("ACHIEVEMENTS " + got + "/" + ACHIEVEMENTS.length, col);
  const rh = 27, per = achPerPage(), pages = Math.ceil(ACHIEVEMENTS.length / per);
  mnu.page = clamp(mnu.page, 0, pages - 1);
  if (pages > 1) {                                  // more than fit: pages with arrows at the bottom
    const fy = SUB.y + SUB.h - 20;
    mButton(SUB.x + 6, fy, 52, 16, "< PREV", col, false);
    mButton(SUB.x + SUB.w - 58, fy, 52, 16, "NEXT >", col, false);
    if (mnu.page === 0) { mg.fillStyle = "rgba(0,0,0,0.7)"; mg.fillRect(SUB.x + 6, fy, 52, 16); }
    if (mnu.page >= pages - 1) { mg.fillStyle = "rgba(0,0,0,0.7)"; mg.fillRect(SUB.x + SUB.w - 58, fy, 52, 16); }
    mText((mnu.page + 1) + "/" + pages, W / 2, fy + 6, "#888888", 1, "center");
  }
  ACHIEVEMENTS.slice(mnu.page * per, mnu.page * per + per).forEach((a, k) => {
    const i = mnu.page * per + k;
    const y = SUB.y + 19 + k * rh, has = !!unlocked[a.id];
    mBox(SUB.x + 6, y, SUB.w - 12, rh - 3, has ? "#62eaff" : "#444444", has ? "#071b2a" : "#000000");
    const sc = 2, ix = SUB.x + 11, iy = y + 7;
    mg.fillStyle = has ? (Math.floor(mnu.t * 3 + i) % 6 ? "#62eaff" : "#ffffff") : "#333333";
    ACH_ICON.forEach((r, j) => { for (let k = 0; k < 5; k++) if (r[k] === "#") mg.fillRect(ix + k * sc, iy + j * sc, sc, sc); });
    mText(a.name, SUB.x + 26, y + 4, has ? "#62eaff" : "#888888", 1);
    for (const [j, l] of wrapText([a.desc || ""], 46).slice(0, 2).entries()) mText(l, SUB.x + 26, y + 11 + j * 6, has ? "#ffffff" : "#666666", 1);
    if (has) mText("GOT", SUB.x + SUB.w - 10, y + 4, "#62eaff", 1, "right");
  });
}
const SET_ROWS = [
  { key: "trim", title: "TRIM COLOR", opts: ["auto"].concat(Object.keys(CAB_TRIMS)) },
];
function setLayout() {          // every option's button, in logical px
  const out = [];
  let y = SUB.y + 22;
  for (const row of SET_ROWS) {
    y += 10;
    const n = row.opts.length, cols = row.key === "trim" ? 5 : n > 3 ? 3 : n;
    const bw = Math.floor((SUB.w - 16 - (cols - 1) * 4) / cols), bh = row.key === "trim" ? 18 : 20;
    row.opts.forEach((o, i) => out.push({ row, o, x: SUB.x + 8 + (i % cols) * (bw + 4), y: y + Math.floor(i / cols) * (bh + 4), w: bw, h: bh }));
    y += Math.ceil(n / cols) * (bh + 4) + 6;
  }
  return out;
}
function drawSetPage(col) {
  menuFrame("SETTINGS", col);
  const cur = cabSettings();
  let lastRow = null;
  for (const b of setLayout()) {
    if (b.row !== lastRow) { lastRow = b.row; mText(b.row.title, SUB.x + 8, b.y - 9, col, 1); }
    const on = (cur[b.row.key] || b.row.opts[0]) === b.o;

    mBox(b.x, b.y, b.w, b.h, on ? "#ffffff" : "#555555", "#000000");
    if (b.row.key === "trim") {
      if (b.o === "auto") { mText("AUTO", b.x + b.w / 2, b.y + 7, on ? "#ffffff" : "#aaaaaa", 1, "center"); }
      else { mg.fillStyle = CAB_TRIMS[b.o]; mg.fillRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6); }
    } else mText(b.o, b.x + b.w / 2, b.y + 8, on ? "#ffffff" : "#aaaaaa", 1, "center");
    if (on) { mg.fillStyle = "#ffffff"; mg.fillRect(b.x + 1, b.y + 1, b.w - 2, 1); mg.fillRect(b.x + 1, b.y + b.h - 2, b.w - 2, 1); }
  }
  mText("THE CONTROLLER'S COLOR CHANGES", W / 2, SUB.y + SUB.h - 18, "#888888", 1, "center");
  mText("AS YOU TAP. SAVED ON THIS DEVICE.", W / 2, SUB.y + SUB.h - 10, "#888888", 1, "center");
}
function setTap(q) {
  const b = setLayout().find(b => inR(q, b.x, b.y, b.w, b.h));
  if (!b) return;
  const cur = cabSettings();
  cur[b.row.key] = b.o; cur.t = Date.now();      // local settings timestamp
  try { localStorage.setItem(CAB_SET_KEY, JSON.stringify(cur)); } catch (e) {}
  beep(1046);
  touch.key = ""; touchDraw();
}
// ----- CONTROLS: the touchpad's layout (this game) and drag sensitivity (every game) -----
function padPageLayout() {      // every button, in logical px
  const out = [], list = padLayoutList();
  const cols = Math.min(3, list.length), bw = Math.floor((SUB.w - 16 - (cols - 1) * 4) / cols), bh = 46;
  let y = SUB.y + 32;
  list.forEach((k, i) => out.push({ kind: "layout", o: k, x: SUB.x + 8 + (i % cols) * (bw + 4), y: y + Math.floor(i / cols) * (bh + 4), w: bw, h: bh }));
  y += Math.ceil(list.length / cols) * (bh + 4) + 20;
  const n = PAD_SENS.length, sw = Math.floor((SUB.w - 16 - (n - 1) * 4) / n);
  for (let i = 0; i < n; i++) out.push({ kind: "sens", o: i, x: SUB.x + 8 + i * (sw + 4), y, w: sw, h: 20 });
  return out;
}
function padMiniIcon(art, x, y, col) {
  const dark = mixHex(col, "#000000", 0.45);
  art.forEach((row, ry) => [...row].forEach((ch, rx) => {
    if (ch === ".") return;
    mg.fillStyle = ch === "O" ? col : ch === "D" ? dark : "#ffffff";
    mg.fillRect(x + rx, y + ry, 1, 1);
  }));
}
function drawPadPage(col) {
  menuFrame("CONTROLS", col);
  const cur = padLayoutName(), step = padSensStep();
  let lastKind = null;
  for (const b of padPageLayout()) {
    if (b.kind !== lastKind) { lastKind = b.kind; mText(b.kind === "layout" ? "STICK SIDE" : "DRAG SENSITIVITY", SUB.x + 8, b.y - 10, col, 1); }
    const on = b.kind === "layout" ? b.o === cur : b.o === step;

    mBox(b.x, b.y, b.w, b.h, on ? "#ffffff" : "#555555", "#000000");
    if (on) { mg.fillStyle = "#ffffff"; mg.fillRect(b.x + 1, b.y + 1, b.w - 2, 1); mg.fillRect(b.x + 1, b.y + b.h - 2, b.w - 2, 1); }
    if (b.kind === "sens") { mText(String(b.o + 1), b.x + b.w / 2, b.y + 8, on ? "#ffffff" : "#aaaaaa", 1, "center"); continue; }
    // a little picture of the pad: one slab, or two halves with their own icons
    const halves = PAD_LAYOUTS[b.o].halves, px = b.x + 5, py = b.y + 5, pw = b.w - 10, ph = 24;
    const slab = (x, w, kind) => {
      mg.fillStyle = mixHex(col, "#000000", 0.8); mg.fillRect(x, py, w, ph);
      const n = kind === "fire" ? cabSlotCount() : 0;   // ability slots above the button
      for (let i = 0; i < n; i++) {
        const sw = Math.floor((w - 2 - (n - 1)) / n);
        mg.fillStyle = on ? mixHex(col, "#000000", 0.45) : "#444444"; mg.fillRect(x + 1 + i * (sw + 1), py + 1, sw, 4);
      }
      padMiniIcon(kind === "fire" ? CAB_FIRE_ICON : CAB_ICON, Math.round(x + (w - 13) / 2), py + (n ? 9 : 6), on ? col : "#888888");
    };
    if (halves[0] !== "fire" && halves[1] !== "fire") slab(px, pw, halves[0]);
    else {
      const hw = Math.round((pw - 2) * (halves[0] === "fire" ? 0.4 : 0.6));
      slab(px, hw, halves[0]); slab(px + hw + 2, pw - hw - 2, halves[1]);
    }
    mText(PAD_LAYOUTS[b.o].name, b.x + b.w / 2, b.y + b.h - 10, on ? "#ffffff" : "#aaaaaa", 1, "center");
  }
  const sens = padPageLayout().filter(b => b.kind === "sens"), sy = sens[0].y + sens[0].h + 4;
  mText("SLOW", sens[0].x, sy, "#888888", 1);
  mText("FAST", sens[sens.length - 1].x + sens[sens.length - 1].w, sy, "#888888", 1, "right");
  const tips = { movefire: "DRAG THE STICK ON THE LEFT TO STEER, FARTHER TO THRUST. HOLD FIRE ON THE RIGHT.",
    firemove: "DRAG THE STICK ON THE RIGHT TO STEER, FARTHER TO THRUST. HOLD FIRE ON THE LEFT." };
  const slotTip = " THE TWO BUTTONS ABOVE FIRE ARE YOUR TWO ABILITIES (PICK THEM IN THE ARMORY).";
  const tip = wrapText([(tips[cur] || "") + slotTip], 52);
  tip.forEach((l, i) => mText(l, W / 2, sy + 18 + i * 8, "#ffffff", 1, "center"));
  mText("LAYOUT IS SAVED FOR THIS GAME.", W / 2, SUB.y + SUB.h - 18, "#888888", 1, "center");
  mText("SENSITIVITY IS SAVED ON THIS DEVICE.", W / 2, SUB.y + SUB.h - 10, "#888888", 1, "center");
}
function padTap(q) {
  const b = padPageLayout().find(b => inR(q, b.x, b.y, b.w, b.h));
  if (!b) return;
  beep(1046);
  if (b.kind === "layout") padSetLayout(b.o); else padSetSens(b.o);
}
// ----- SOUNDS: pick each ship's sound for every slot (saved on this device) -----
const SND_SLOTS = Object.keys(SHIP_SOUND_DEFAULTS);
const SND_ROW = i => ({ y: SUB.y + 44 + i * 25 });
const SND_SHIP_PREV = { x: SUB.x + 8, y: SUB.y + 20, w: 24, h: 18 }, SND_SHIP_NEXT = { x: SUB.x + SUB.w - 32, y: SUB.y + 20, w: 24, h: 18 };
const SND_RESET = { x: SUB.x + 8, y: SUB.y + SUB.h - 26, w: 100, h: 18 };
const sndShip = () => SHIPS[clamp(mnu.sndShip == null ? Math.max(0, SHIPS.findIndex(h => h.id === prShop.s2)) : mnu.sndShip, 0, SHIPS.length - 1)];
const sndBtns = i => { const y = SND_ROW(i).y; return { prev: { x: 64, y, w: 22, h: 20 }, next: { x: 160, y, w: 22, h: 20 }, play: { x: 188, y, w: 40, h: 20 } }; };
function drawSoundPage(col) {
  menuFrame("SOUNDS", col);
  const h = sndShip();
  mButton(SND_SHIP_PREV.x, SND_SHIP_PREV.y, SND_SHIP_PREV.w, SND_SHIP_PREV.h, "<", col, false);
  mButton(SND_SHIP_NEXT.x, SND_SHIP_NEXT.y, SND_SHIP_NEXT.w, SND_SHIP_NEXT.h, ">", col, false);
  mText(h.name, W / 2, SND_SHIP_PREV.y + 4, "#ffffff", 1, "center");
  mText(h.id === prShop.s2 ? "YOUR SHIP" : "SHIP", W / 2, SND_SHIP_PREV.y + 11, "#888888", 1, "center");
  SND_SLOTS.forEach((slot, i) => {
    const b = sndBtns(i), name = shipSoundName(slot, h) || "-";
    mText(slot.toUpperCase(), 12, b.prev.y + 7, col, 1);
    mButton(b.prev.x, b.prev.y, b.prev.w, b.prev.h, "<", col, false);
    mButton(b.next.x, b.next.y, b.next.w, b.next.h, ">", col, false);
    mText(name.replace(/([a-z])([A-Z0-9])/g, "$1 $2").toUpperCase().replace(/_/g, " ").slice(0, 17), (b.prev.x + b.prev.w + b.next.x) / 2, b.prev.y + 7, "#ffffff", 1, "center");
    mButton(b.play.x, b.play.y, b.play.w, b.play.h, "PLAY", col, true);
  });
  mButton(SND_RESET.x, SND_RESET.y, SND_RESET.w, SND_RESET.h, "RESET ALL", col, false);
  mText("SAVED ON THIS DEVICE", SUB.x + SUB.w - 8, SND_RESET.y + 7, "#888888", 1, "right");
}
function soundTap(q) {
  const h = sndShip(), k = SHIPS.indexOf(h);
  if (prIn(q, SND_SHIP_PREV)) { mnu.sndShip = (k + SHIPS.length - 1) % SHIPS.length; beep(700); return; }
  if (prIn(q, SND_SHIP_NEXT)) { mnu.sndShip = (k + 1) % SHIPS.length; beep(900); return; }
  if (prIn(q, SND_RESET)) { resetShipSounds(); beep(660); return; }
  const names = soundNames();
  SND_SLOTS.forEach((slot, i) => {
    const b = sndBtns(i), cur = names.indexOf(shipSoundName(slot, h));
    if (prIn(q, b.play)) playSound(shipSoundName(slot, h));
    else if (prIn(q, b.prev)) setShipSound(h.id, slot, names[(cur + names.length - 1) % names.length]);
    else if (prIn(q, b.next)) setShipSound(h.id, slot, names[(cur + 1) % names.length]);
  });
}
function menuBox() { return { x: 4, y: 12, w: 150, h: 18 + menuItemsForView().length * MENU_ITEM_H + (menuPlaying() ? 12 : 4) }; }
function drawMain(col) {
  const b = menuBox();
  mBox(b.x, b.y, b.w, b.h, col);
  mBox(b.x + 2, b.y + 2, b.w - 4, b.h - 4, mixHex(col, "#000000", 0.6));
  mg.fillStyle = col; mg.fillRect(b.x, b.y, b.w, 14);
  mText(menuPlaying() ? "PAUSED" : "MENU", b.x + b.w / 2, b.y + 5, "#000000", 1, "center");
  menuItemsForView().forEach(([label], i) => {           // every item is its own button, with a gap between them
    const y = b.y + 17 + i * MENU_ITEM_H;
    mBox(b.x + 4, y, b.w - 8, MENU_ITEM_H - 3, i === 0 ? col : "#555555", "#000000");
    mText(label, b.x + 9, y + 4, i === 0 ? col : "#ffffff", 2);
  });
  if (menuPlaying()) mText("GAME PAUSED", b.x + b.w / 2, b.y + b.h - 9, "#888888", 1, "center");
}
function mainPick(i) { const it = menuItemsForView()[i]; if (it) it[1](); }
function menuReturnToTitle() {
  // Bank earned salvage before leaving; do not record an abandoned run as a completed run.
  if (state === "play" || state === "dying") {
    try { prWaveReached(wave); prBank(); } catch (e) {}
  }
  prChoice = null; prShopOpen = false; paused = false;
  state = "title"; ship = null; runSt = null; runSummary = null;
  shots = []; eshots = []; rocks = []; raiders = []; mines = []; comets = [];
  gems = []; particles = []; popups = []; boss = null; orbiters = []; flitters = [];
  mnu.pausedIt = false; menuClose();
}
// ----- local NOVA profile / save editor -----
const PROFILE_TABS = ["RES", "FLEET", "CHARMS", "UPGR", "STATS", "DATA"];
const profileCol = () => menuHud();
function profileDraw(col) {
  menuFrame("NOVA PROFILE", col);
  const tabs = PROFILE_TABS, tw = 35;
  tabs.forEach((t, i) => {
    const x = 9 + i * 37, on = mnu.profileTab === i;
    mBox(x, 28, tw, 13, on ? "#ffffff" : col, on ? col : "#000000");
    mText(t, x + tw/2, 32, on ? "#ffffff" : col, 1, "center");

  });
  const tab = mnu.profileTab;
  if (tab === 0) {
    mText("NOVA SHARDS", 16, 50, "#62eaff", 1);
    mText(String(prBankN), 16, 64, "#ffffff", 2);
    mButton(148, 48, 28, 17, "-", col, true); mButton(181, 48, 40, 17, "+1K", col, true);
    mButton(148, 70, 28, 17, "-", col, true); mButton(181, 70, 40, 17, "+10K", col, true);
    mText("PILOT XP", 16, 101, "#a58cff", 1);
    mText(String(prRankXP), 16, 115, "#ffffff", 2);
    mButton(148, 99, 28, 17, "-", col, true); mButton(181, 99, 40, 17, "+1K", col, true);
    mText("BEST WAVE", 16, 145, "#62eaff", 1);
    mText(String(prBest), 16, 159, "#ffffff", 2);
    mButton(148, 143, 28, 17, "-", col, true); mButton(181, 143, 40, 17, "+10", col, true);
    mText("ACTIVE ABILITY", 16, 184, "#a58cff", 1);
    mButton(105, 178, 116, 19, (PROG.slot1.find(a=>a.id===prShop.s1)||PROG.slot1[0]).name, col, true);
  } else if (tab === 1) {
    mText("SELECT ACTIVE FRAME", W/2, 48, col, 1, "center");
    SHIPS.forEach((h, i) => {
      const y = 62 + i * 22, owned = shipOwned(h.id), active = prShop.s2 === h.id;
      mBox(13, y, 214, 19, active ? "#ffffff" : col, active ? "#17303a" : "#000000");
      mText(h.name, 19, y+6, active ? "#ffffff" : owned ? col : "#777777", 1);
      mText(owned ? (active ? "ACTIVE" : "SELECT") : "LOCKED", 219, y+6, owned ? "#ffffff" : "#777777", 1, "right");

    });
    mButton(18, 198, 96, 17, "UNLOCK ALL", col, false);
  } else if (tab === 2) {
    mText("TAP TO OWN / EQUIP (MAX 6)", W/2, 48, col, 1, "center");
    PROG.charms.forEach((c, i) => {
      const y = 62 + i * 22, own = prShop.own.includes(c.id), eq = prShop.eq.includes(c.id);
      mBox(13, y, 214, 19, eq ? "#ffffff" : col, eq ? "#17303a" : "#000000");
      mText(c.name, 19, y+6, eq ? "#ffffff" : own ? col : "#777777", 1);
      mText(eq ? "EQUIPPED" : own ? "OWNED" : "LOCKED", 219, y+6, own ? "#ffffff" : "#777777", 1, "right");

    });
    mButton(18, 198, 96, 17, "UNLOCK ALL", col, false);
  } else if (tab === 3) {
    mText("- AND + CHANGE A RANK", W/2, 48, col, 1, "center");
    PROG.tracks.forEach((t, i) => {
      const y = 62 + i * 22, n = tr(t.id);
      mBox(13, y, 214, 19, col, "#000000");
      mText(t.name, 18, y+6, "#ffffff", 1);
      mText(n + "/" + t.max, 150, y+6, "#62eaff", 1, "right");
      mButton(160, y+1, 26, 17, "-", col, true); mButton(192, y+1, 32, 17, "+", col, true);

    });
  } else if (tab === 4) {
    mText("LOCAL RECORDS", W/2, 50, col, 1, "center");
    mText("HIGH SCORE  " + hi, 18, 70, "#ffffff", 1);
    mButton(160, 65, 26, 17, "-", col, true); mButton(190, 65, 32, 17, "+1K", col, true);
    mText("BEST WAVE   " + prBest, 18, 87, "#ffffff", 1);
    mText("PILOT RANK  " + prRank(), 18, 104, "#ffffff", 1);
    mText("ACHIEVEMENTS  " + Object.keys(unlocked).length + "/" + ACHIEVEMENTS.length, 18, 121, "#ffffff", 1);
    mButton(18, 145, 96, 18, "MAX ACHIEVEMENTS", col, false);
    mButton(126, 145, 96, 18, "CLEAR RUNS", col, false);
    mText("RUN HISTORY IS STORED LOCALLY", W/2, 184, "#888888", 1, "center");
  } else {
    mText("SAVE BACKUP / RESTORE", W/2, 50, col, 1, "center");
    mButton(18, 68, 204, 22, "EXPORT PROFILE JSON", col, true);
    mButton(18, 98, 204, 22, "IMPORT PROFILE JSON", col, true);
    mButton(18, 128, 204, 22, "RESET PROGRESSION", col, false);
    mText("EXPORT BEFORE IMPORT OR RESET", W/2, 171, "#888888", 1, "center");
    mText("BACKUP INCLUDES SHARDS, FLEET,", W/2, 183, "#888888", 1, "center");
    mText("CHARMS, UPGRADES, SCORES + RUNS", W/2, 193, "#888888", 1, "center");
  }
  mText("TAP BACK TO CLOSE", W/2, SUB.y + SUB.h - 10, "#888888", 1, "center");
}
function profileExport() {
  const keys = [PR_BANK_KEY, PR_SHOP_KEY, PR_RANK_KEY, SCORE_KEY, RUNS_KEY, UNLOCK_KEY];
  const data = { app: "NOVA", version: 1, exportedAt: new Date().toISOString(), data: {} };
  keys.forEach(k => { try { data.data[k] = JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { data.data[k] = localStorage.getItem(k); } });
  try { window.prompt("Copy this NOVA profile backup:", JSON.stringify(data)); } catch (e) { alert("Profile export is unavailable in this WebView."); }
}
function profileImport() {
  let raw = "";
  try { raw = window.prompt("Paste a NOVA profile backup JSON:", "") || ""; } catch (e) {}
  if (!raw) return;
  try {
    const obj = JSON.parse(raw), d = obj && obj.data;
    if (obj.app !== "NOVA" || obj.version !== 1 || !d || typeof d !== "object") throw new Error("Invalid NOVA backup");
    const bank = Math.max(0, Math.floor(Number(d[PR_BANK_KEY]) || 0));
    const rank = d[PR_RANK_KEY] || {}, shop = d[PR_SHOP_KEY] || {};
    const own = Array.isArray(shop.own) ? shop.own.filter(id => PROG.charms.some(c => c.id === id) || SHIP_IDS.includes(id)) : [];
    const eq = Array.isArray(shop.eq) ? shop.eq.filter(id => PROG.charms.some(c => c.id === id) && own.includes(id)).slice(0, 6) : [];
    const safeShop = { r: {}, own, eq, s1: PROG.slot1.some(a => a.id === shop.s1) ? shop.s1 : PROG.slot1[0].id,
      s3: PROG.slot1.some(a => a.id === shop.s3) && shop.s3 !== shop.s1 ? shop.s3 : PROG.slot1.find(a => a.id !== shop.s1).id,
      s2: SHIP_IDS.includes(shop.s2) && (shop.s2 === SHIPS[0].id || own.includes(shop.s2)) ? shop.s2 : SHIPS[0].id,
      warp: clamp(shop.warp | 0, 0, PROG.warp.length) };
    PROG.tracks.forEach(t => safeShop.r[t.id] = clamp((shop.r && shop.r[t.id]) | 0, 0, t.max));
    prBankN = bank; prShop = safeShop; prRankXP = Math.max(0, Math.floor(Number(rank.xp) || 0));
    prBest = Math.max(0, Math.floor(Number(rank.best) || 0)); prSave();
    const scoresIn = Array.isArray(d[SCORE_KEY]) ? d[SCORE_KEY].filter(Number.isFinite).sort((a,b)=>b-a).slice(0,5) : [];
    scores = scoresIn; hi = Math.max(scores[0] || 0, 0); localStorage.setItem(SCORE_KEY, JSON.stringify(scores));
    [RUNS_KEY, UNLOCK_KEY].forEach(k => { if (d[k] != null) localStorage.setItem(k, JSON.stringify(d[k])); });
    unlocked = d[UNLOCK_KEY] && typeof d[UNLOCK_KEY] === "object" ? d[UNLOCK_KEY] : {};
    alert("NOVA profile imported.");
  } catch (e) { alert("Import failed: " + (e.message || "invalid backup")); }
}
function profileTap(q) {
  const col = profileCol();
  for (let i=0;i<PROFILE_TABS.length;i++) if (inR(q, 9+i*37, 28, 35, 13)) { mnu.profileTab=i; beep(880); return; }
  const tab=mnu.profileTab;
  if (tab===0) {
    if (inR(q,148,48,28,17)) prBankN=Math.max(0,prBankN-1000);
    else if (inR(q,181,48,40,17)) prBankN+=1000;
    else if (inR(q,148,70,28,17)) prBankN=Math.max(0,prBankN-10000);
    else if (inR(q,181,70,40,17)) prBankN+=10000;
    else if (inR(q,148,99,28,17)) prRankXP=Math.max(0,prRankXP-1000);
    else if (inR(q,181,99,40,17)) prRankXP+=1000;
    else if (inR(q,148,143,28,17)) prBest=Math.max(0,prBest-10);
    else if (inR(q,181,143,40,17)) prBest+=10;
    else if (inR(q,105,178,116,19)) {
      const i=PROG.slot1.findIndex(a=>a.id===prShop.s1), next=PROG.slot1[(i+1+PROG.slot1.length)%PROG.slot1.length];
      const needRank=next.rank||1; let needXP=0; for(let r=1;r<needRank;r++) needXP+=PR_RANK_BASE+PR_RANK_STEP*r;
      prRankXP=Math.max(prRankXP,needXP); if (prShop.s3===next.id) prShop.s3=prShop.s1; prShop.s1=next.id;
    }
    else return; prSave();
  } else if (tab===1) {
    if (inR(q,18,198,96,17)) { prShop.own=[...new Set([...prShop.own,...SHIP_IDS])]; prSave(); return; }
    const i=Math.floor((q.y-62)/22); if(i<0||i>=SHIPS.length||!inR(q,13,62+i*22,214,19)) return;
    const h=SHIPS[i]; if(!prShop.own.includes(h.id)&&h.id!==SHIPS[0].id) return;
    prShop.s2=h.id; prSave();
  } else if (tab===2) {
    if (inR(q,18,198,96,17)) { prShop.own=[...new Set([...prShop.own,...PROG.charms.map(c=>c.id)])]; prSave(); return; }
    const i=Math.floor((q.y-62)/22); if(i<0||i>=PROG.charms.length||!inR(q,13,62+i*22,214,19)) return;
    const id=PROG.charms[i].id;
    if(!prShop.own.includes(id)) prShop.own.push(id);
    if(prShop.eq.includes(id)) prShop.eq=prShop.eq.filter(x=>x!==id);
    else { if(prShop.eq.length>=6) prShop.eq.shift(); prShop.eq.push(id); }
    prSave();
  } else if (tab===3) {
    const i=Math.floor((q.y-62)/22); if(i<0||i>=PROG.tracks.length) return;
    const t=PROG.tracks[i], old=tr(t.id), y=62+i*22;
    if (inR(q,160,y+1,26,17)) prShop.r[t.id]=clamp(old-1,0,t.max);
    else if (inR(q,192,y+1,32,17)) prShop.r[t.id]=clamp(old+1,0,t.max);
    else return;
    prSave(); statsDirty();
  } else if (tab===4) {
    if(inR(q,160,65,26,17)) { hi=Math.max(0,hi-1000); scores[0]=hi; scores=scores.filter(Number.isFinite).sort((a,b)=>b-a).slice(0,5); localStorage.setItem(SCORE_KEY,JSON.stringify(scores)); }
    else if(inR(q,190,65,32,17)) { hi+=1000; scores=[hi,...scores.filter(n=>n!==hi)].sort((a,b)=>b-a).slice(0,5); localStorage.setItem(SCORE_KEY,JSON.stringify(scores)); }
    else if(inR(q,18,145,96,18)) { ACHIEVEMENTS.forEach(a=>unlocked[a.id]=Date.now()); localStorage.setItem(UNLOCK_KEY,JSON.stringify(unlocked)); }
    else if(inR(q,126,145,96,18)) localStorage.setItem(RUNS_KEY,"[]");
  } else {
    if(inR(q,18,68,204,22)) profileExport();
    else if(inR(q,18,98,204,22)) profileImport();
    else if(inR(q,18,128,204,22) && confirm("Reset NOVA progression, scores, achievements and run history? Export a backup first if needed.")) {
      [PR_BANK_KEY,PR_SHOP_KEY,PR_RANK_KEY,SCORE_KEY,RUNS_KEY,UNLOCK_KEY].forEach(k=>localStorage.removeItem(k));
      prLoad(); scores=[]; hi=0; unlocked={}; alert("NOVA progression reset.");
    }
  }
  beep(880);
}

function drawResume(col) {
  const r = mnu.save, x = 20, y = 70, w = 200, h = 112;
  mBox(x, y, w, h, col);
  mBox(x + 2, y + 2, w - 4, h - 4, mixHex(col, "#000000", 0.6));
  mText("WELCOME BACK!", W / 2, y + 10, col, 2, "center");
  mText("YOU HAVE A SAVED GAME", W / 2, y + 30, "#ffffff", 1, "center");
  mText(r.line || "", W / 2, y + 40, "#62eaff", 1, "center");
  mButton(x + 12, y + 58, w - 24, 20, "RESUME", col, true);
  mButton(x + 12, y + 84, w - 24, 18, "NEW GAME", col, false);
}
function resumeTap(q) {
  const x = 20, y = 70, w = 200;
  if (inR(q, x + 12, y + 56, w - 24, 24)) { beep(1046); menuResume(); return; }
  if (inR(q, x + 12, y + 82, w - 24, 22)) { mnu.save = null; menuDropSave(); menuClose(); }
}

// ----- frame: follow the game canvas, draw the button or the open menu -----
let menuLastPos = "";
function menuFrameLoop(now) {
  menuSetTall();
  const pos = cvs.style.left + cvs.style.top + cvs.style.width + cvs.style.height;
  if (pos !== menuLastPos) {
    menuLastPos = pos;
    mnuC.style.left = cvs.style.left; mnuC.style.top = cvs.style.top;
    mnuC.style.width = cvs.style.width; mnuC.style.height = cvs.style.height;
  }
  mnu.t += 1 / 60;
  mg.clearRect(0, 0, mnuC.width, mnuC.height);
  const col = menuHud();
  if (!mnu.open) {
    mg.fillStyle = "#000000"; mg.fillRect(0, 0, 10, 8);
    menuIcon(1, 1, col);
  } else {
    mg.fillStyle = mnu.view === "howto" ? "#000000" : "rgba(0,0,0,0.6)"; mg.fillRect(0, 0, mnuC.width, mnuC.height);
    if (mnu.view !== "howto") { mg.fillStyle = "#000000"; mg.fillRect(0, 0, 10, 8); menuIcon(1, 1, "#ffffff"); }
    menuOX = menuPageOX(); menuOY = menuPageOY();
    mg.save(); mg.translate(menuOX, menuOY); mg.scale(US, US);
    if (mnu.view === "main") drawMain(col);
    else if (mnu.view === "ach") drawAchPage(col);
    else if (mnu.view === "set") drawSetPage(col);
    else if (mnu.view === "pad") drawPadPage(col);
    else if (mnu.view === "snd") drawSoundPage(col);
    else if (mnu.view === "profile") profileDraw(col);
    else if (mnu.view === "howto") drawHowTo(col);
    else if (mnu.view === "resume" && mnu.save) drawResume(col);
    mg.restore(); menuOX = menuOY = 0;
  }
  requestAnimationFrame(menuFrameLoop);
}
function menuXY(e) {
  const r = cvs.getBoundingClientRect();
  return { x: (e.clientX - r.left) * cvs.width / r.width, y: (e.clientY - r.top) * cvs.height / r.height };
}
// a tap on an open menu (q on the W x H page). Only buttons do anything: taps
// elsewhere are ignored, so a stray touch never closes a page or starts a game.
function menuTap(q) {
  const v = mnu.view;
  if (v === "resume") { resumeTap(q); return; }
  if (v === "howto") { howToTap(q); return; }
  if (v === "main") {
    const b = menuBox(), i = Math.floor((q.y - b.y - 17) / MENU_ITEM_H), dy = (q.y - b.y - 17) % MENU_ITEM_H;
    if (q.x >= b.x + 4 && q.x < b.x + b.w - 4 && i >= 0 && i < menuItemsForView().length && dy < MENU_ITEM_H - 3) mainPick(i);
    return;
  }
  if (inR(q, SUB.x, SUB.y, 44, 15)) { menuGo("main"); return; }        // < BACK
  if (v === "profile") profileTap(q);
  else if (v === "set") setTap(q);
  else if (v === "pad") padTap(q);
  else if (v === "snd") soundTap(q);
  else if (v === "ach") achTap(q);
}
// the achievements page shows 8 to a page, or 7 and page arrows when a game has more
const achPerPage = () => ACHIEVEMENTS.length > 8 ? 7 : 8;
function achTap(q) {
  const pages = Math.ceil(ACHIEVEMENTS.length / achPerPage()), fy = SUB.y + SUB.h - 20;
  if (pages < 2) return;
  if (inR(q, SUB.x + SUB.w - 58, fy, 52, 16) && mnu.page < pages - 1) { mnu.page++; beep(900); }
  else if (inR(q, SUB.x + 6, fy, 52, 16) && mnu.page > 0) { mnu.page--; beep(700); }
}
window.addEventListener("pointerdown", e => {
  try { unlockAudio(); } catch (err) {}
  const q = menuXY(e);
  if (!mnu.open) {
    if (q.y >= -14 && q.y < 22 && q.x >= -14 && q.x < 32) {            // the menu button, top left
      e.stopImmediatePropagation();
      menuOpen("main");
    }
    return;
  }
  e.stopImmediatePropagation();
  if (q.y < 22 && q.x < 32 && mnu.view !== "howto") { if (mnu.view === "main") menuClose(); else menuGo("main"); return; }   // the menu button again
  const pq = { x: (q.x - menuPageOX()) / US, y: (q.y - menuPageOY()) / US };     // on the W x H page
  mnu.swipe = mnu.view === "howto" ? { id: e.pointerId, x: e.clientX, y: e.clientY, q: pq } : null;
  if (mnu.view !== "howto") menuTap(pq);
}, { capture: true, passive: false });
window.addEventListener("pointerup", e => {
  if (!mnu.open || !mnu.swipe || mnu.swipe.id !== e.pointerId) return;
  const r = cvs.getBoundingClientRect(), dx = (e.clientX - mnu.swipe.x) * cvs.width / r.width / US;
  const q = mnu.swipe.q;
  mnu.swipe = null;
  const n = menuPages().length;
  if (dx < -24) { if (mnu.page < n - 1) { mnu.page++; beep(900); } }
  else if (dx > 24) { if (mnu.page > 0) { mnu.page--; beep(700); } }
  else howToTap(q);
}, true);
