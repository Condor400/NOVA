"use strict";
/* NOVA: the Codex
   A page for every boss, alien, area and event: its story, and for the ones you fight, how to beat them. It opens from
   the game menu (so in a paused run too) and from the PILOT page. The texts are lore, weak and deep in data/config/enemies.js,
   and lore in data/config/areas.js. Entries open as you meet them; bosses, mini bosses and castes a little sooner (codexWave). */

// D: the data entry with its texts. art: its sprite's name (none, or one that only exists in fine art: no picture in classic). tab: 0 ALIENS, 1 SPACE
const cxEntry = (key, kind, name, col, D, art, tab = 0) => ({ key, kind, name, col, lore: D.lore, weak: D.weak || [], deep: D.deep || [], art, tab });
const cxCol = k => (ENEMY_COL[k] || ENEMY_COL.manta)[0];
const cxAlpha = (k, kind) => cxEntry("alpha." + k, kind, ENEMY_DATA.alphas[k].name, cxCol(k), ENEMY_DATA.alphas[k], "alpha_" + k);
const CODEX_CASTES = Object.keys(ENEMIES).filter(k => ENEMIES[k].lore && !ENEMIES[k].bossOnly);
const CODEX = [
  ...ENEMY_DATA.bossOrder.map(k => cxEntry("boss." + k, "BOSS", BOSS_TYPES[k].name, (ENEMY_COL[k] || ENEMY_COL.boss)[0], BOSS_TYPES[k], BOSS_TYPES[k].sprite + "0")),
  cxEntry("pylon", "SPINDLE TETHER", "SPORE POD", cxCol("pylon"), ENEMIES.pylon, "pylon0"),
  cxEntry("relay", "HARROW SHIELD", "NERVE NODE", cxCol("relay"), ENEMIES.relay, "relay0"),
  ...ENEMY_DATA.alphas.order.map(k => cxAlpha(k, "MINI BOSS")),
  ...BIG.kinds.map(k => cxAlpha(k, "BIG ELITE")),
  cxEntry("bigelite", "ELITE ALIEN", "BIG ELITES", "#ffd23a", BIG),
  cxEntry("vetch", "ALIEN SPECIES", ENEMY_DATA.vetch.name, ENEMY_DATA.vetch.col, ENEMY_DATA.vetch),
  ...CODEX_CASTES.map(k => cxEntry("caste." + k, "ALIEN CASTE", ENEMIES[k].name, cxCol(k), ENEMIES[k], ENEMIES[k].sprite + "0")),
  cxEntry("larva", "ALIEN YOUNG", "LARVA", cxCol("flitter"), FLIT, "flit0"),
  cxEntry("courier", "ALIEN RUNNER", "COURIER", cxCol("courier"), COMET.courier, "courier"),
  cxEntry("formation", "ALIEN FORMATION", "COMMANDER", "#ffd23a", ENEMY_DATA.formation),
  ...ELITE.affixes.map(a => cxEntry("elite." + a.id, "ELITE ALIEN", a.name + " ELITE", a.col, a)),
  ...AREAS.types.map(a => cxEntry("area." + a.id, "AREA", a.name, a.col, a, "", 1)),
  cxEntry("flare", "COSMIC EVENT", "SOLAR FLARE", "#ffb347", AREAS.events.supernova.flare, "", 1),
  cxEntry("ember", "COSMIC EVENT", "RED GIANT", "#ff6a3a", AREAS.events.supernova.giant, "", 1),
  cxEntry("jet", "COSMIC EVENT", "QUASAR", "#d8b0ff", AREAS.events.blackhole.jet, "", 1),
  cxEntry("tidal", "COSMIC EVENT", "TIDAL DISRUPTION", "#ffb347", AREAS.events.blackhole.tidal, "", 1),
  ...AREAS.heat.filter(h => h.event && AREAS.events[h.event]).map(h => cxEntry("event." + h.event, "SECTOR EVENT", h.short || h.name, AREAS.eventCol, AREAS.events[h.event], "", 1)),
];

// ---------- opening entries ----------
let codexFresh = false;                              // an alien's entry opened since the Codex was last looked at: a dot on the menu button
function codexSee(key) {
  const c = !testFly && !pilot.codex[key] && CODEX.find(c => c.key === key);
  if (!c) return;
  pilot.codex[key] = 2;
  if (c.weak.length) codexFresh = true;
}
const codexUnread = () => CODEX.reduce((n, c) => n + (pilot.codex[c.key] === 2 ? 1 : 0), 0);
// a wave starts: open the pages of who can turn up in it, and of a boss one wave ahead, so there is time to read them
function codexWave() {
  if (state === "title") return;
  codexSee("area." + area.id);
  for (const w of [wave, wave + 1]) if (isBossWave(w)) {
    const k = bossKind(w);
    codexSee("boss." + k);
    if (k === "spindle") codexSee("pylon"); else if (k === "harrow") codexSee("relay");
  }
  for (const k of alphaQ) codexSee("alpha." + k);
  if (!isBossWave(wave)) for (const k of CODEX_CASTES) if (wave >= (ENEMIES[k].fromWave || 1)) codexSee("caste." + k);
}

// ---------- the pages (in the game menu's frame) ----------
let cxTab = 0, cxAt = null, cxBack = "main";         // cxAt: the open entry; cxBack: where the list's BACK goes ("main" or "close")
const CX_TAB = i => ({ x: SUB.x + 6 + i * 109, y: SUB.y + 19, w: 107, h: 14 });
const CX_CELL = (i, n) => {
  const rows = Math.ceil(n / 2), step = Math.min(17, Math.floor((SUB.h - 40) / rows));
  return { x: SUB.x + 6 + (i >= rows ? 109 : 0), y: SUB.y + 37 + (i % rows) * step, w: 107, h: step - 2 };
};
const CX_PREV = { x: SUB.x + 6, y: SUB.y + SUB.h - 20, w: 52, h: 16 }, CX_NEXT = { x: SUB.x + SUB.w - 58, y: SUB.y + SUB.h - 20, w: 52, h: 16 };
const cxList = () => CODEX.filter(c => c.tab === cxTab);
function codexOpen(back) {
  cxBack = back; codexFresh = false;
  if (mnu.open) menuGo("codex"); else { menuOpen("codex"); beep(880); }
}
function cxShow(c) {
  cxAt = c;
  if (pilot.codex[c.key] === 2) { pilot.codex[c.key] = 1; pilotSave(); }
  menuGo("codexEntry");
}
// the open entry's neighbour in its tab, skipping the ones you haven't met
function cxStep(d) {
  const open = cxList().filter(c => pilot.codex[c.key]);
  return open[(open.indexOf(cxAt) + d + open.length) % open.length];
}
MENU_VIEWS.codex = {
  back: () => cxBack === "close" ? menuClose() : menuGo("main"),
  draw(col) {
    menuFrame("CODEX", col);
    ["ALIENS", "SPACE"].forEach((l, i) => {
      const b = CX_TAB(i), news = CODEX.some(c => c.tab === i && pilot.codex[c.key] === 2);
      mButton(b.x, b.y, b.w, b.h, l, news ? "#ffd23a" : col, cxTab === i);
    });
    const list = cxList();
    list.forEach((c, i) => {
      const b = CX_CELL(i, list.length), st = pilot.codex[c.key], ty = b.y + Math.floor((b.h - 5) / 2);
      mBox(b.x, b.y, b.w, b.h, st === 2 ? "#ffd23a" : st ? mixHex(c.col, "#000000", 0.5) : "#26263a", "#0b0b14");
      mText(st ? c.name : "???", b.x + 5, ty, st ? c.col : "#444455");
      if (st === 2) mText("NEW", b.x + b.w - 5, ty, "#ffd23a", 1, "right");
    });
  },
  tap(q) {
    for (let i = 0; i < 2; i++) { const b = CX_TAB(i); if (inR(q, b.x, b.y, b.w, b.h)) { cxTab = i; beep(660); return; } }
    const list = cxList(), i = list.findIndex((c, i) => { const b = CX_CELL(i, list.length); return inR(q, b.x, b.y, b.w, b.h); });
    if (i >= 0 && pilot.codex[list[i].key]) cxShow(list[i]);
  },
};
MENU_VIEWS.codexEntry = {
  back: "codex",
  draw() {
    const c = cxAt, x = SUB.x + 8;
    menuFrame(c.kind, c.col);
    let y = SUB.y + 21;
    const img = c.art && (fineArt(c.art) || SPRITES[c.art]) ? sprite(c.art, pal(), false, true) : null;
    if (img) {
      const k = Math.max(1, Math.min(4, Math.floor(100 / artW1(img)), Math.floor(36 / artH1(img)))), w = artW1(img) * k, h = artH1(img) * k;
      mg.drawImage(img, Math.round(W / 2 - w / 2), y, w, h);
      y += h + 5;
    }
    mText(c.name, W / 2, y, c.col, 2, "center"); y += 16;
    const head = t => { mText(t, x, y, c.col); mg.fillStyle = mixHex(c.col, "#000000", 0.5); mg.fillRect(x, y + 6, SUB.w - 16, 1); y += 10; };
    const weak = c.weak.concat(Math.max(prBest, menuPlaying() ? wave : 0) > EXPED.sectors ? c.deep : []);
    if (weak.length) {
      head("WEAKNESS");
      for (const s of weak) {
        mg.fillStyle = "#ffd23a"; mg.fillRect(x, y + 1, 3, 3);
        for (const l of wrapText([s], 51)) { mText(l, x + 7, y, "#ffffff"); y += 7; }
        y += 2;
      }
      y += 3;
    }
    head("STORY");
    for (const l of wrapText([c.lore || ""], 53)) { mText(l, x, y, "#9a98b8"); y += 7; }
    mButton(CX_PREV.x, CX_PREV.y, CX_PREV.w, CX_PREV.h, "< PREV", c.col, false);
    mButton(CX_NEXT.x, CX_NEXT.y, CX_NEXT.w, CX_NEXT.h, "NEXT >", c.col, false);
  },
  tap(q) {
    if (inR(q, CX_PREV.x, CX_PREV.y, CX_PREV.w, CX_PREV.h)) cxShow(cxStep(-1));
    else if (inR(q, CX_NEXT.x, CX_NEXT.y, CX_NEXT.w, CX_NEXT.h)) cxShow(cxStep(1));
  },
};
