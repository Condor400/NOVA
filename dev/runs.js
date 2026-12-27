"use strict";
/* NOVA dev: run stats
   The developer menu's RUNS tab: lifetime totals, the run history, and
   COPY buttons that put the stats on the clipboard for analysis (JSON with
   everything, or CSV with one row per run). The game records the stats itself
   (game/core.js, run stats); this file only reads them. Loaded by NOVA-dev.js, or by NOVA.html (SETTINGS). */

const DEV_RUNS_PER = 8;
function devRunsLoad() {
  try { const a = JSON.parse(localStorage.getItem(RUNS_KEY) || "[]"); return Array.isArray(a) ? a.filter(r => r && typeof r === "object") : []; } catch (e) { return []; }
}
function devRunsClear() {
  try { localStorage.setItem(RUNS_KEY, "[]"); localStorage.removeItem(LIFE_KEY); localStorage.removeItem(LOG_KEY); } catch (e) {}
  mileStart();
  devPage = 0;
}
const devShipName = id => ((SHIPS.find(h => h.id === id) || {}).name || id || "?").toUpperCase();
const devAbName = id => ((ABILITIES.find(a => a.id === id) || {}).name || id || "").toUpperCase();
const devHM = secs => { secs = secs | 0; const h = Math.floor(secs / 3600), m = Math.floor(secs / 60) % 60; return h ? h + "H " + m + "M" : m + "M " + (secs % 60) + "S"; };
const devPct = (a, b) => b > 0 ? Math.round(a * 100 / b) + "%" : "-";
const devTop = (o, n) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, n);
const devSum = o => Object.values(o || {}).reduce((s, v) => s + (+v || 0), 0);

// ----- the tab -----
function devRunsButtons(B, half) {
  half(186, 0, "COPY ALL (JSON)", devRunsCopyJSON);
  half(186, 1, "COPY RUNS (CSV)", devRunsCopyCSV);
  const pages = Math.max(1, Math.ceil(devRunsLoad().length / DEV_RUNS_PER));
  B.push({ x: 18, y: 214, w: 40, h: 16, label: "<", act: () => { devPage = Math.max(0, devPage - 1); }, off: devPage <= 0 });
  B.push({ x: 182, y: 214, w: 40, h: 16, label: ">", act: () => { devPage = Math.min(pages - 1, devPage + 1); }, off: devPage >= pages - 1 });
}
function devRunsDraw(col) {
  const L = statLifeLoad(), runs = devRunsLoad(), dim = "#aaaaaa";
  const deaths = devSum(L.dc);
  mText("LIFETIME  " + L.runs + " RUNS (" + L.quits + " QUIT, " + L.devRuns + " DEV)  " + devHM(L.secs), 14, 46, col, 1);
  mText("AVG WAVE " + (L.runs ? (L.reach / L.runs).toFixed(1) : "-") + "  AVG SCORE " + (L.runs ? Math.round(L.score / L.runs) : "-") +
    "  KILLS " + L.kills, 14, 55, dim, 1);
  mText("ACCURACY " + devPct(L.sh, L.sf) + "  " + CURRENCY + " " + (L.pu.gem | 0) + "/" + L.gd + "  LIVES LOST " + deaths, 14, 64, dim, 1);
  mText(("DEATHS: " + (devTop(L.dc, 3).map(([k, v]) => k.toUpperCase() + " " + v).join("  ") || "NONE")).slice(0, 53), 14, 73, dim, 1);
  mText(("ORB KILLS " + (L.orbKills | 0) + "  ORB LOST " + (L.orbLost | 0) + "  SHIELDS " + (L.shields | 0) + "  LAST LIGHT " + (L.lastLight | 0)).slice(0, 53), 14, 82, dim, 1);
  // the run list, newest first
  mText("DATE", 14, 95, col, 1); mText("SHIP", 62, 95, col, 1); mText("WAVE", 124, 95, col, 1, "right");
  mText("SCORE", 164, 95, col, 1, "right"); mText("TIME", 196, 95, col, 1, "right"); mText("END", 226, 95, col, 1, "right");
  if (!runs.length) mText("NO RUNS YET", W / 2, 109, "#888888", 1, "center");
  runs.slice(devPage * DEV_RUNS_PER, (devPage + 1) * DEV_RUNS_PER).forEach((r, i) => {
    const y = 105 + i * 9, d = new Date(r.t || 0), m = r.m || {};
    const dev = r.dv && Object.keys(r.dv).length, c = dev ? "#ff9060" : r.end === "quit" ? "#888888" : "#ffffff";
    mText((d.getMonth() + 1) + "/" + d.getDate() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"), 14, y, c, 1);
    mText(m.ship ? devShipName(m.ship).slice(0, 10) : "(OLD)", 62, y, c, 1);
    mText(String(r.r || 0), 124, y, c, 1, "right");
    mText(String(r.s || 0), 164, y, c, 1, "right");
    mText(devHM(r.secs).replace(" ", ""), 196, y, c, 1, "right");
    mText(dev ? "DEV" : r.end === "quit" ? "QUIT" : r.end === "home" ? "HOME" : "DIED", 226, y, c, 1, "right");
  });
  const pages = Math.max(1, Math.ceil(runs.length / DEV_RUNS_PER));
  mText((devPage + 1) + "/" + pages + "   ORANGE: CHEATS OR TUNING", W / 2, 219, "#888888", 1, "center");
  const G = mileLoad(), now = mileTotals();
  if (G) mText("PROGRESS LOG: " + G.ev.length + " ENTRIES IN " + (now.waves - G.start.waves) + " WAVES", W / 2, 207, "#b8ff6a", 1, "center");
}

// ----- export -----
// The JSON to paste: the progress log and the profile as it is now (game/milestones.js), lifetime totals, then runs, newest
// first, as many as fit in DEV_EXPORT_MAX letters. Empty lists and what is there twice are left out of the runs.
const DEV_EXPORT_MAX = 250000;
function devRunsExport() {
  const all = devRunsLoad(), runs = [], ships = new Set(), empty = v => v == null || v === "" || typeof v === "object" && !Object.values(v).some(x => !empty(x));
  const D = { app: "NOVA", kind: "run-stats", exportedAt: new Date().toISOString(), ver: statVer(), log: mileLoad(), now: mileNow(), life: statLifeLoad(), older: 0, runs };
  let size = JSON.stringify(D).length;
  for (const r of all) {
    const q = {}, m = { ...r.m }, key = JSON.stringify([m.ver, m.ship, m.pt, m.up, m.mast]);
    if (m.st && ships.has(key)) m.st = "same";       // the stats of a newer run in the same ship, parts and mastery
    for (const k in r) if (!["lo", "p", "c", "m"].includes(k) && !empty(r[k])) q[k] = r[k];
    q.m = m;
    const n = JSON.stringify(q).length + 1;
    if (size + n > DEV_EXPORT_MAX) break;
    size += n; runs.push(q); ships.add(key);
  }
  D.older = all.length - runs.length;
  return { text: JSON.stringify(D), runs: runs.length, older: D.older };
}
function devRunsCopyJSON() {
  const { text, runs, older } = devRunsExport();
  profIO("backup", { title: "RUN STATS (JSON)", text,
    note: "Your progress log, lifetime totals and " + (older ? "the newest " + runs + " runs (" + older + " older ones are left out to keep it short)" : "every run") + ", " + Math.ceil(text.length / 1000) + " KB. Tap COPY and paste it into the chat." });
}
const DEV_CSV_COLS = ["date", "end", "dev", "ver", "ship", "ability1", "ability2", "wingman", "charms", "mastery", "rank", "warp", "startWave", "wave", "wavesCleared",
  "score", "secs", "kills", "livesLost", "topDeath", "elites", "bossFights", "bossKills", "bossSecs", "ab1Uses", "ab1Fizz", "ab1Waste", "ab2Uses", "ab2Fizz", "ab2Waste", "wingmanUses",
  "shots", "shotHits", "accuracy", "gemsDropped", "gemsGot", "gemsExpired", "depotVisits", "depotBuys", "depotGems", "fuelBurn", "fuelDrySecs", "fuelDry", "gemsEarned", "gemsSpent", "gemsBanked", "gemsLost", "crates", "partsKept", "xp", "extraShips", "extraShipsWasted", "medals",
  "orbKills", "orbKillsMeteor", "orbKillsEnemy", "orbLost", "orbLostMeteor", "orbLostShot", "orbLostFlitter",
  "shieldsBroken", "shieldShip", "shieldPlate", "shieldOrbiter", "lastLight", "bossOrbKills", "bossOrbLost", "bossShields", "bossLastLight",
  "scoreMeteor", "scoreRaider", "scoreElite", "scoreBoss", "scoreComet", "scoreFlitter", "scoreGem", "scoreMedal", "areas", "heat",
  "device", "field", "avgSpeed", "avgSpeedPct", "maxSpeed", "thrustPct", "coastPct", "stillPct", "firePct",
  "gunShots", "gunHits", "gunAccuracy", "sigShots", "sigHits", "sigAccuracy",
  "gunAliens", "gunLarvae", "gunMeteors", "sigAliens", "sigLarvae", "sigMeteors", "ab1Aliens", "ab1Larvae", "ab1Meteors", "ab2Aliens", "ab2Larvae", "ab2Meteors", "wingmanAliens", "wingmanLarvae", "wingmanMeteors",
  "killsBy", "bossDamageBy", "miniBossDamageBy", "gunKillsDuring", "savedFrom", "losses", "bosses", "miniBosses", "depotItems", "wins",
  "iridiumFrom", "vaultPaid", "vaultEnd", "usesFrom", "usesLeft", "coresGot", "coresFromJobs", "coresWasted", "streakSecs", "fastMeteorsShot", "fastMeteorsMissed", "streaksLost", "streakLockSecs",
  "allyWaves", "allySecs", "allyDown", "contracts", "missions", "xpFrom", "masteryEnd", "masteryXP", "depotParts"];
// the v 5 columns (economy, uses, streak, ally); blank for older runs
function devV5(r) {
  if (!(r.v >= 5)) return Array(22).fill("");
  const list = o => Object.entries(o || {}).map(([k, v]) => k.replace(/ /g, "_") + ":" + v).join(" "), sg = r.sg || [[]];
  return [list(r.gi), list(r.vi), r.vb, list(r.au), r.ul, ...r.co, sg[0].map(v => v | 0).join("/"), ...sg.slice(1), ...r.al,
    (r.jb || []).map(j => j[0] + "@" + j[1] + ":" + (j[4] ? "paid" : j[2] + "of" + j[3])).join(" "),
    (r.mi || []).map(a => (a[0] ? a[0] + "." + a[1] + (a[3] ? ":won" : ":not_won") : "none")).join(" "), list(r.xb), ...(r.mx || ["", ""]),
    (r.dg || []).map(p => p[0] + "@" + p[1] + ":" + (p[2] ? "kept" : "lost")).join(" ")];
}
// the v 4 columns (sources, flight, fights); blank for older runs. Lists read "name:value name:value"
function devV4(r) {
  const m = r.m || {};
  const dp = (r.dp || []).map(d => d[0] + "@" + d[2]).join(" ");
  const fights = a => (a || []).map(b => b[0] + "@" + b[1] + ":" + b[2] + "s" + (b[4] === 2 ? ":driven off" : b[4] ? "" : ":not killed")).join(" ");
  if (!(r.v >= 4)) return Array(36).fill("").concat([fights(r.bs), "", dp]);
  const by = r.by || {}, gs = r.gs || [0, 0, 0, 0], sc = m.scr || [], und = s => String(s).replace(/ /g, "_");
  const list = o => Object.entries(o).filter(e => e[1]).sort((a, b) => b[1] - a[1]).map(([k, v]) => und(k) + ":" + v).join(" ");
  const col = i => Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v[i]]));
  const fl = (r.waves || []).map(w => w[13]).filter(f => f && f.length), T = fl.reduce((s, f) => s + f[0], 0);
  const avg = i => T ? Math.round(fl.reduce((s, f) => s + f[i] * f[0], 0) / T) : "";
  const three = src => (by[src] || [0, 0, 0]).slice(0, 3), ab = i => m.ab && m.ab[i] ? three("ab " + m.ab[i]) : ["", "", ""];
  const acc = (a, b) => b ? (a / b).toFixed(3) : "";
  return [sc[0] || "", sc.length ? sc[1] + "x" + sc[2] : "", avg(1), avg(2), fl.length ? Math.max(...fl.map(f => f[3])) : "", avg(4), avg(5), avg(6), avg(7),
    gs[0], gs[1], acc(gs[1], gs[0]), gs[2], gs[3], acc(gs[3], gs[2]),
    ...three("gun"), ...three("sig"), ...ab(0), ...ab(1), ...ab(2),
    list(Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v[0] + v[1] + v[2]]))), list(col(3)), list(col(4)), list(r.du || {}),
    Object.entries(r.sv || {}).map(([k, o]) => list(Object.fromEntries(Object.entries(o).map(([c, v]) => [k + ">" + c, v])))).join(" "),
    (r.hits || []).map(h => und(h[3] ? h[3] + " shot" : h[0]) + "@" + h[1]).join(" "), fights(r.bs), fights(r.as), dp];
}
// orbiter kills / losses, shields broken and Last Lights (records before v 3 only have the
// power-up counts: orbiter kills and the breakdowns are left blank for them)
function devDefence(r) {
  const pu = r.pu || {}, bs = r.bs || [], ev = r.ev, okt = r.okt || {}, olt = r.olt || {}, sbs = r.sbs || {};
  if (!ev) return ["", "", "", pu["orbiter block"] | 0, "", "", "", pu["bulwark shield"] | 0, "", "", "", pu["last light"] | 0, "", "", "", ""];
  const met = Object.keys(okt).filter(k => / meteor$/.test(k)).reduce((s, k) => s + okt[k], 0);
  const boss = i => bs.reduce((s, b) => s + (b[i] | 0), 0);
  return [ev[0] | 0, met, (ev[0] | 0) - met, ev[1] | 0, olt.meteor | 0, olt.shot | 0, olt.flitter | 0,
    ev[2] | 0, sbs.ship | 0, sbs.plate | 0, sbs.orbiter | 0, ev[3] | 0, boss(6), boss(7), boss(8), boss(9)];
}
function devRunCSVRow(r) {
  if (r.ab && r.ab.length === 2 && r.m && r.m.ab) r = { ...r, ab: [r.ab[0], [], r.ab[1]], m: { ...r.m, ab: [r.m.ab[0], "", r.m.ab[1]] } };   // one ability and the ally: no ability 2
  const m = r.m || {}, ab = r.ab || [[], []], ss = r.ss || {}, bs = r.bs || [], dp = r.dp || [], waves = r.waves || [];
  const q = v => { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const top = devTop(r.dc, 1)[0];
  const medals = Object.keys(r.x || {}).filter(k => k.indexOf("medal ") === 0).reduce((s, k) => s + r.x[k], 0);
  const row = [new Date(r.t || 0).toISOString(), r.end || "dead", Object.keys(r.dv || {}).join("+"), m.ver || "", m.ship || "", m.ab ? m.ab[0] : "", m.ab ? m.ab[1] : "", (m.ab || [])[2] || "",
    (m.ch || []).join("+"), m.mast || "", m.rk || "", m.warp || "", r.r0, r.r, r.w, r.s, r.secs, r.k, devSum(r.dc), top ? top[0] : "", devSum(r.el),
    bs.length, bs.filter(b => b[4]).length, bs.reduce((s, b) => s + b[2], 0),
    (ab[0] || [])[0] | 0, (ab[0] || [])[1] | 0, (ab[0] || [])[2] | 0, (ab[1] || [])[0] | 0, (ab[1] || [])[1] | 0, (ab[1] || [])[2] | 0, (ab[2] || [])[0] | 0,
    r.sf | 0, r.sh | 0, r.sf ? (r.sh / r.sf).toFixed(3) : "", r.gd | 0, (r.pu || {}).gem | 0, r.gx | 0, r.dvis | 0, dp.length, dp.reduce((s, d) => s + d[1], 0),
    r.fu ? r.fu[0] : "", r.fu ? r.fu[1] : "", r.fu ? r.fu[2] : "",
    ...[0, 1, 2, 3].map(i => (r.gm || [])[i] | 0), (r.cr || []).length, (r.cr || []).filter(c => c[3] === 1).length, r.xp | 0, r.xl | 0, r.xw | 0, medals,
    ...devDefence(r),
    ss.meteor | 0, ss.raider | 0, ss.elite | 0, ss.boss | 0, ss.comet | 0, ss.flitter | 0, ss.gem | 0, ss.medal | 0,
    waves.map(w => w[7] || "").join(" "), waves.map(w => w[8] || "-").join(" "), ...devV4(r), (r.wn || []).length, ...devV5(r)];
  return row.map(q).join(",");
}
function devRunsCopyCSV() {
  const runs = devRunsLoad();
  const text = [DEV_CSV_COLS.join(",")].concat(runs.map(devRunCSVRow)).join("\n");
  profIO("backup", { title: "RUN STATS (CSV)", text,
    note: "One row per run, newest first. Tap COPY and paste it into Numbers or a spreadsheet. COPY ALL (JSON) has every wave, hit and boss fight." });
}
