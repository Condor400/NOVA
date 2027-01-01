"use strict";
/* NOVA dev: the developer menu
   Adds DEVELOPER to the game menu (title screen and pause menu). Its tabs:
   CHEATS, SPAWN, WAVE, MEDALS, VIEW, STATS, RUNS (run history, lifetime totals,
   export for analysis: dev/runs.js), LOG, UNLOCK (vault iridium, XP, fleet,
   trying ship upgrades, achievements) and TUNE (each ship's and weapon's values and sounds: dev/tune.js) and
   REC (the flight recorder: dev/record.js). Backup, restore and erase are on the game's own
   PROFILE page (game/profile.js). Only buttons act. Loaded by NOVA-dev.js, or by NOVA.html (SETTINGS). */

if (!FONT[":"]) FONT[":"] = "000010000010000";   // a colon, for "GOD MODE: ON"
const DEV_TABS = ["CHEATS", "SPAWN", "WAVE", "MEDALS", "VIEW", "STATS", "RUNS", "LOG", "UNLOCK", "TUNE", "PHYS", "REC"];
const DEV_TAB_SHORT = { CHEATS: "CHT", SPAWN: "SPWN", MEDALS: "MEDL", STATS: "STAT", UNLOCK: "UNLK" };   // 11 tabs: 4 letters fit
const DEV_TAB_X = i => 10 + i * 18, DEV_TAB_W = 17;
const DEV_CHEAT_TABS = ["CHEATS", "SPAWN", "WAVE", "MEDALS"];   // a run that used these is marked as a dev run
let devTab = 0, devPage = 0;
const devOnOff = v => v ? "ON" : "OFF";

// every button on the current tab: { x, y, w, h, label, act, on (highlighted), off (greyed out: can't be used now) }
function devButtons() {
  const B = [], run = devInRun(), play = state === "play", alive = devAlive();
  const row = (y, label, act, o = {}) => B.push(Object.assign({ x: 18, y, w: 204, h: 17, label, act }, o));
  const half = (y, i, label, act, o = {}) => B.push(Object.assign({ x: i ? 122 : 18, y, w: 100, h: 17, label, act }, o));
  const third = (y, i, label, act, o = {}) => B.push(Object.assign({ x: 18 + i * 69, y, w: 66, h: 17, label, act }, o));
  const toggle = (y, label, key) => row(y, label + ": " + devOnOff(DEV[key]), () => { DEV[key] = !DEV[key]; devSave(); }, { on: DEV[key] });
  const tab = DEV_TABS[devTab];
  if (tab === "CHEATS") {
    toggle(50, "GOD MODE", "god");
    toggle(71, "INFINITE ABILITIES", "inf");
    toggle(92, "ONE-HIT KILLS", "oneHit");
    row(113, "GAME SPEED: " + DEV.speed + "X", () => { DEV.speed = DEV_SPEEDS[(DEV_SPEEDS.indexOf(DEV.speed) + 1) % DEV_SPEEDS.length]; }, { on: DEV.speed !== 1 });
    half(142, 0, "+1 SHIP", devAddLife, { off: !run });
    half(142, 1, "LOSE A SHIP", devLoseShip, { off: !alive });
    half(163, 0, "FILL ABILITIES", devFillAbilities, { off: !run });
    half(163, 1, "REFILL ORBITERS", devFillOrbiters, { off: !alive });
    half(184, 0, "+1000 SCORE", () => devAddScore(1000), { off: !run });
    half(184, 1, "+10000 SCORE", () => devAddScore(10000), { off: !run });
    half(205, 0, "SHIP: " + hullNow().name, devNextShip, { off: !run });
    half(205, 1, "BIG: " + (devHeavy ? abilityById(devHeavy).name : "NONE"), devNextHeavy, { off: !run });
  } else if (tab === "SPAWN") {
    const kinds = Object.keys(ENEMIES).filter(k => !ENEMIES[k].bossOnly);   // relays only fly with the Harrow
    kinds.forEach((k, i) => third(58 + Math.floor(i / 3) * 20, i % 3, ENEMIES[k].name || k, () => devSpawnRaider(k), { off: !play }));
    let y = 58 + Math.ceil(kinds.length / 3) * 20;
    ENEMY_DATA.bossOrder.forEach((k, i) => third(y, i, BOSS_TYPES[k].short, () => devSpawnBoss(k), { off: !play || !!boss }));
    y += 19;
    // b70 (rows 19 apart so the alpha row fits); b82: the mini bosses, then the big elites, then COMET and FLITTERS
    // fill the rest of the row (ELITE moved down beside it so the page still fits)
    const AK = ENEMY_DATA.alphas ? ENEMY_DATA.alphas.order.concat(ENEMY_DATA.alphas.bigElites ? ENEMY_DATA.alphas.bigElites.kinds : []) : [];
    const SP = AK.map(k => [ENEMY_DATA.alphas[k].name.replace(/^THE /, "").replace("BROOD ", "").replace("SIEGE ", ""), () => devSpawnAlpha(k), { off: !play || !!alpha || !!boss }])
      .concat([["COMET", devSpawnComet, { off: !play }], ["COURIER", devSpawnCourier, { off: !play }], ["FLITTERS", devSpawnFlock, { off: !play }]]);
    SP.forEach((b, i) => third(y + Math.floor(i / 3) * 19, i % 3, b[0], b[1], b[2]));
    y += Math.ceil(SP.length / 3) * 19 + 3;
    third(y, 0, "COLOSSAL", () => devSpawnRock(COLOSSAL), { off: !run });
    third(y, 1, "HUGE", () => devSpawnRock(HUGE), { off: !run });
    third(y, 2, "XL METEOR", () => devSpawnRock(XL), { off: !run });
    y += 19;
    third(y, 0, "BIG", () => devSpawnRock(0), { off: !run });
    third(y, 1, "MEDIUM", () => devSpawnRock(1), { off: !run });
    y += 19;
    third(y, 0, "IRON BIG", () => devSpawnRock(0, true), { off: !run });
    third(y, 1, CURRENCY, devSpawnGem, { off: !alive });
    third(y, 2, "ELITE", devSpawnElite, { off: !play });
    y += 22;
    half(y, 0, "CLEAR METEORS", devClearRocks, { off: !run });
    half(y, 1, "CLEAR RAIDERS", devClearRaiders, { off: !run });
  } else if (tab === "WAVE") {
    B.push({ x: 18, y: 66, w: 30, h: 17, label: "-10", act: () => { DEV.wave = Math.max(1, DEV.wave - 10); devSave(); } });
    B.push({ x: 52, y: 66, w: 30, h: 17, label: "-1", act: () => { DEV.wave = Math.max(1, DEV.wave - 1); devSave(); } });
    B.push({ x: 158, y: 66, w: 30, h: 17, label: "+1", act: () => { DEV.wave++; devSave(); } });
    B.push({ x: 192, y: 66, w: 30, h: 17, label: "+10", act: () => { DEV.wave += 10; devSave(); } });
    row(92, run ? "JUMP TO WAVE " + DEV.wave : "START A GAME AT WAVE " + DEV.wave, () => { devGoWave(DEV.wave); menuClose(); }, { on: true });
    half(113, 1, "BONUS WAVE", () => { devBonus(); menuClose(); }, { off: !play || !!paths || !!slide || !!depot || !!arrival });
    half(113, 0, "NEXT BOSS (" + (Math.ceil((run ? wave + 1 : DEV.wave) / BOSS.every) * BOSS.every) + ")", () => {
      DEV.wave = Math.ceil((run ? wave + 1 : DEV.wave) / BOSS.every) * BOSS.every; devSave(); devGoWave(DEV.wave); menuClose();
    });
    row(134, "ENDLESS WAVE 1: " + devOnOff(devEndlessOn()), devToggleEndless, { on: devEndlessOn(), off: !devEndlessCanToggle() });
    row(155, "FINISH THIS WAVE", () => { devFinishWave(); menuClose(); }, { off: !play || clearing });
    row(176, "RESTART THIS WAVE", () => { devGoWave(wave); menuClose(); }, { off: !run });
    half(218, 0, "SUPPLY DEPOT", () => { devDepot(); menuClose(); }, { off: !play });
    half(218, 1, "+10 " + CURRENCY, () => { gemPurse += 10; }, { off: !run });
    half(197, 0, "AREA: " + (area.short || area.name), () => {             // try each area (no heat); restarts the wave in it
      const i = AREAS.types.indexOf(area); setArea(AREAS.types[(i + 1) % AREAS.types.length].id, []);
      if (run) devGoWave(wave);
    }, { off: !run });
    // b38: try each sector event (tap for the next; restarts the wave with it; NONE clears it)
    const evs = AREAS.heat.filter(h => h.event && !h.bonusWave), cur = areaHeat.find(h => h.event);
    half(197, 1, "EVENT: " + (cur ? cur.short || cur.name : "NONE"), () => {
      const i = cur ? evs.indexOf(cur) : -1, nx = evs[i + 1];
      setArea(area.id, areaHeat.filter(h => !h.event).map(h => h.id).concat(nx ? [nx.id] : []));
      evSkipRoll = !nx;                            // b70: NONE means none (waves roll their own event now)
      if (run) devGoWave(wave);
    }, { off: !run || isBossWave(wave) });
  } else if (tab === "MEDALS") {                   // award any medal now (in a run), and pilot shortcuts
    // 4 columns of small buttons (45+ medals); in a run the medal floats up over your ship
    PILOT.medals.forEach((m, i) => B.push({ x: 18 + (i % 4) * 51, y: 46 + Math.floor(i / 4) * 13, w: 49, h: 12,
      label: m.name.length > 11 ? m.name.slice(0, 11) : m.name, act: () => ship && ship.alive ? medal(m.id, ship.x, ship.y - 8) : medal(m.id), off: !run }));
    const y = 46 + Math.ceil(PILOT.medals.length / 4) * 13 + 4;
    third(y, 0, "+500 XP", () => { prXP(500); prSave(); pilotSave(); }, { off: !run });
    third(y, 1, "MASTERY +1", devMasteryUp);
    third(y, 2, "FINISH CHAL", () => chalDone(0));
  } else if (tab === "UNLOCK") {                   // progress shortcuts (the old profile editor's cheats)
    half(50, 0, "+100 VAULT " + CURRENCY, () => { prBankN += 100; prSave(); });
    half(50, 1, "+1000 VAULT " + CURRENCY, () => { prBankN += 1000; prSave(); });
    half(71, 0, "+1000 XP", () => { prRankXP += 1000; prSave(); });
    half(71, 1, "+10000 XP", () => { prRankXP += 10000; prSave(); });
    half(92, 0, "BEST WAVE +10", () => { prBest += 10; prSave(); });
    half(92, 1, "HIGH SCORE +10K", () => { hi += 10000; scores = [hi].concat(scores).sort((a, b) => b - a).slice(0, 5); try { localStorage.setItem(SCORE_KEY, JSON.stringify(scores)); } catch (e) {} });
    half(121, 0, "UNLOCK ALL SHIPS", () => { prShop.own = [...new Set([...prShop.own, ...SHIP_IDS])]; prSave(); });
    half(121, 1, "TRACKED +1 PART", devGivePart);     // b41: the tracked (or first unbuilt) blueprint's next missing part
    half(142, 0, "+20 " + CURRENCY + " IN RUN", () => { gemPurse += 20; }, { off: !run });
    half(142, 1, "DROP CRATE", () => { if (ship) dropCrate(ship.x, ship.y - 24, "harrow"); }, { off: !run });
    // fly with every upgrade the ship can have (data/config/abilities.js shipUpgrades), until the game is reopened; nothing is saved
    half(163, 0, "SHIP UPGRADES: " + devOnOff(upgradeTry), () => { upgradeTry = !upgradeTry; statFlag("upgrades"); statsDirty(); }, { on: upgradeTry });
    half(163, 1, "+10 SCRAP", () => { prScrap += 10; prSave(); });
    // every ship part at its top level, for this session; a run under way takes the change at once
    half(184, 0, "ALL SHIP PARTS: " + devOnOff(fitTry), () => { fitTry = !fitTry; if (run) { prRun.fit = yardFit(prRun.s2); prRun.orb = prRun.fit && yardOrbs(prRun.s2); } statFlag("parts"); statsDirty(); }, { on: fitTry });
    half(184, 1, "ALL ACHIEVEMENTS", () => { ACHIEVEMENTS.forEach(a => unlocked[a.id] = unlocked[a.id] || Date.now()); try { localStorage.setItem(UNLOCK_KEY, JSON.stringify(unlocked)); } catch (e) {} });
    // every ally in ships[].allies can be picked, at its top rank and with every bolt, without building or paying (this session)
    half(205, 0, "ALLIES MAXED: " + devOnOff(allyTry), () => { allyTry = !allyTry; statFlag("allies"); }, { on: allyTry });
    half(205, 1, "CLEAR ALL RUN STATS", devRunsClear);
  } else if (tab === "VIEW") {
    toggle(50, "HITBOXES", "hit");
    half(71, 0, "RANGES: " + DEV_RANGES[DEV.ranges], () => { DEV.ranges = (DEV.ranges + 1) % DEV_RANGES.length; devSave(); }, { on: DEV.ranges > 0 });
    half(71, 1, "AIM LINE: " + DEV_AIMS[DEV.aim], () => { DEV.aim = (DEV.aim + 1) % DEV_AIMS.length; devSave(); }, { on: DEV.aim > 0 });
    ["info", "toasts"].forEach((key, i) => half(92, i, ["INFO OVERLAY", "ERROR POPUPS"][i] + ": " + devOnOff(DEV[key]), () => { DEV[key] = !DEV[key]; devSave(); }, { on: DEV[key] }));
    // b57: compare the new ship physics (CFG.physics) with the old flight model; kept on this device
    row(113, "SHIP PHYSICS: " + (CFG.physics.on ? "NEW" : "OLD"), () => { CFG.physics.on = DEV.physics = !CFG.physics.on; devSave(); }, { on: CFG.physics.on });
  } else if (tab === "STATS") {
    const pages = Math.ceil(STAT_IDS.length / DEV_STATS_PER);
    if (pages > 1) {
      B.push({ x: 18, y: 214, w: 40, h: 16, label: "<", act: () => { devPage = (devPage + pages - 1) % pages; } });
      B.push({ x: 182, y: 214, w: 40, h: 16, label: ">", act: () => { devPage = (devPage + 1) % pages; } });
    }
  } else if (tab === "RUNS") {
    devRunsButtons(B, half);
  } else if (tab === "TUNE") {
    tuneButtons(B);
  } else if (tab === "PHYS") {
    physButtons(B);
  } else if (tab === "REC") {
    recButtons(B, half);
  } else if (tab === "LOG") {
    B.push({ x: 18, y: 214, w: 60, h: 16, label: "CLEAR", act: () => { DEV_LOG.length = 0; devToastHide(); devPage = 0; } });
    const pages = Math.max(1, Math.ceil(devLogLines().length / DEV_LOG_PER));
    if (pages > 1) {
      B.push({ x: 132, y: 214, w: 40, h: 16, label: "<", act: () => { devPage = Math.max(0, devPage - 1); } });
      B.push({ x: 182, y: 214, w: 40, h: 16, label: ">", act: () => { devPage = Math.min(pages - 1, devPage + 1); } });
    }
  }
  return B;
}

// ----- the STATS and LOG tabs' text -----
const DEV_STATS_PER = 34, DEV_LOG_PER = 18, DEV_LOG_CHARS = 51;
function devLogLines() {                          // newest first, wrapped to the page
  const out = [];
  for (const l of DEV_LOG.slice().reverse()) {
    const head = (l.kind === "error" ? "ERR " : "WARN ") + l.t.toFixed(0) + "S" + (l.n > 1 ? " X" + l.n : "") + ": ";
    let s = head + l.msg.toUpperCase();
    const col = l.kind === "error" ? "#ff6060" : "#ffcc40";
    while (s.length) { out.push({ s: s.slice(0, DEV_LOG_CHARS), col }); s = s.slice(DEV_LOG_CHARS); }
  }
  return out;
}
function devDrawTab(col) {
  const tab = DEV_TABS[devTab];
  if (tab === "SPAWN") {
    mText(state === "play" ? "RAIDERS (THE WAVE WAITS FOR THEM)" : "START A GAME TO SPAWN", W / 2, 47, state === "play" ? col : "#888888", 1, "center");
  } else if (tab === "WAVE") {
    mText(devInRun() ? "NOW: WAVE " + wave + "   RAIDERS LEFT " + raidersLeft : "PICK A WAVE", W / 2, 45, col, 1, "center");
    mText(!devEndlessCanToggle() ? (wave === 1 ? "RESTART WAVE 1 FIRST" : "JUMP TO WAVE 1 FIRST") : "DEV RUNS STILL SAVE " + CURRENCY + ", XP AND BEST WAVE.", W / 2, 55, "#888888", 1, "center");
    mText(String(DEV.wave), W / 2, 69, "#ffffff", 2, "center");
    mText((DEV.wave % BOSS.every === 0 ? "HARROW WAVE" : "") , W / 2, 84, "#ff9060", 1, "center");
  } else if (tab === "VIEW") {
    mText("HITBOXES: WHITE SHIP, ORANGE METEORS,", 18, 136, "#888888", 1);
    mText("RED RAIDERS AND SHOTS, PINK FLITTERS,", 18, 144, "#888888", 1);
    mText("BLUE COMETS AND ORBITERS, GREEN LOOT.", 18, 152, "#888888", 1);
    mText("MINI BOSSES: RED YOUR SHOTS HIT, YELLOW", 18, 160, "#888888", 1);
    mText("DOUBLE DAMAGE, PURPLE RAMS YOU.", 18, 168, "#888888", 1);
    mText("DIM: CAN'T HIT OR BE HIT YET.", 18, 176, "#888888", 1);
    mText("RANGES: 50, 100 AND 200 PX FROM THE SHIP.", 18, 187, "#888888", 1);
    mText("BOLTS: YELLOW SEEK, ORANGE CLOSE RANGE.", 18, 195, "#888888", 1);
    mText("AIM LINE: A SHOT'S PATH AND PX AT THIS SPEED.", 18, 203, "#888888", 1);
    mText("INFO: FPS, COUNTS, TIMERS, CHARGES.", 18, 214, "#888888", 1);
    mText("ERROR POPUPS: A RED BOX ON EVERY ERROR.", 18, 222, "#888888", 1);
  } else if (tab === "STATS") {
    const st = S(), ids = STAT_IDS.slice(devPage * DEV_STATS_PER, (devPage + 1) * DEV_STATS_PER);
    mText(hullNow().name + (devInRun() ? " (THIS RUN)" : " (HANGAR PICK)"), W / 2, 47, col, 1, "center");
    ids.forEach((id, i) => {
      const x = i < DEV_STATS_PER / 2 ? 14 : 122, y = 58 + (i % (DEV_STATS_PER / 2)) * 9;
      const lab = (STAT_DEFS[id].label || id).toUpperCase().slice(0, 15);
      mText(lab, x, y, "#aaaaaa", 1);
      mText(devNum(st[id]), x + 104, y, "#ffffff", 1, "right");
    });
    const pages = Math.ceil(STAT_IDS.length / DEV_STATS_PER);
    if (pages > 1) mText((devPage + 1) + "/" + pages, W / 2, 219, "#888888", 1, "center");
  } else if (tab === "RUNS") {
    devRunsDraw(col);
  } else if (tab === "TUNE") {
    tuneDraw(col);
  } else if (tab === "PHYS") {
    physDraw();
  } else if (tab === "REC") {
    recDraw(col);
  } else if (tab === "LOG") {
    const lines = devLogLines();
    if (!lines.length) mText("NO ERRORS OR WARNINGS", W / 2, 60, "#888888", 1, "center");
    lines.slice(devPage * DEV_LOG_PER, (devPage + 1) * DEV_LOG_PER).forEach((l, i) => mText(l.s, 13, 48 + i * 9, l.col, 1));
  }
}

function devMenuDraw(col) {
  menuFrame("DEVELOPER", col);
  DEV_TABS.forEach((t, i) => {                     // the tabs across the top
    const x = DEV_TAB_X(i), on = devTab === i;
    mBox(x, 28, DEV_TAB_W, 13, on ? "#ffffff" : col, on ? col : "#000000");
    mText(DEV_TAB_SHORT[t] || t, x + DEV_TAB_W / 2, 32, on ? "#ffffff" : col, 1, "center");
  });
  devDrawTab(col);
  for (const b of devButtons()) {
    if (b.off) { mBox(b.x, b.y, b.w, b.h, "#444444", "#000000"); mText(b.label, b.x + b.w / 2, b.y + Math.floor((b.h - 5) / 2), "#555555", 1, "center"); }
    else mButton(b.x, b.y, b.w, b.h, b.label, col, !!b.on);
  }
  mText(novaDevMode ? "TURN THIS OFF IN SETTINGS" : "DEV BUILD (NOVA-DEV.JS)", W / 2, SUB.y + SUB.h - 10, "#666666", 1, "center");
}
function devMenuTap(q) {
  for (let i = 0; i < DEV_TABS.length; i++) if (inR(q, DEV_TAB_X(i), 28, DEV_TAB_W, 13)) {
    devTab = i; devPage = 0; beep(880); return;
  }
  const b = devButtons().find(b => inR(q, b.x, b.y, b.w, b.h));
  if (!b || b.off) return;
  b.act(); if (!b.quiet) beep(1046);
  tuneHoldStart(b);                                // the TUNE tab's - and + repeat while held
  if (DEV_TABS[devTab] === "UNLOCK" && b.act !== devRunsClear) { statMile("dev", b.label, 0); statFlag("unlock"); }
  else if (b.act === devMasteryUp || b.label === "FINISH CHAL") statMile("dev", b.label, 0);
  if (devInRun() && DEV_CHEAT_TABS.includes(DEV_TABS[devTab])) statFlag(DEV_TABS[devTab].toLowerCase());
}

MENU_VIEWS.dev = { draw: devMenuDraw, tap: devMenuTap };
MENU_ITEMS.splice(MENU_ITEMS.length - 1, 0, ["DEVELOPER", () => menuGo("dev")]);   // before RETURN TO TITLE

// b41: give the tracked blueprint (or the first unbuilt one) its next missing part, banked
function devGivePart() {
  const h = SHIPS.find(x => x.id === salv.track) || SHIPS.find(x => SALVAGE.ships[x.id] && !shipOwned(x.id) && shipState(x.id) !== "ready");
  const P = h && blueprint(h.id).find(p => !hasPart(h.id, p.id));
  if (!P) return;
  (salv.parts[h.id] = salv.parts[h.id] || []).push(P.id); salvSave(); statFlag("parts");
}

