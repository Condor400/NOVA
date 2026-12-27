// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: red; icon-glyph: sf:formfitting.gamecontroller.fill;

// NOVA launcher. Expected layout in iCloud Drive:
//   Scriptable/NOVA.js                 this script
//   Scriptable/NOVA/NOVA.html          the game page
//   Scriptable/NOVA/data/*.js          config, palette, sprites, sounds, enemies, levels, areas, pilot, salvage
//   Scriptable/NOVA/engine/*.js        NOVA's screen, rendering, sound and input
//   Scriptable/NOVA/shared/*           styles and code shared by every arcade game
//   Scriptable/NOVA/game/*.js          the gameplay and menus
//   Scriptable/NOVA/custom/abilities/*.js   your own abilities (optional; see custom/examples/)
//   Scriptable/NOVA-stats.json         career stats for the widget (written by this script, outside the repo folder)
// Home Screen widget: add a Scriptable widget (any size), then pick NOVA as its script.
// Claude widget: run NOVA-link.js once. After that this script sends your career when you close the game.
// Folder names must be lowercase ("data", "shared", "engine", "game"): NOVA.html
// loads them by those names, and file names are case-sensitive.
const fm = FileManager.iCloud();
const dir = fm.joinPath(fm.documentsDirectory(), "NOVA");
const path = fm.joinPath(dir, "NOVA.html");

const statsPath = fm.joinPath(fm.documentsDirectory(), "NOVA-stats.json");

// Make sure every file in the NOVA folder is on the device,
// so the scripts, styles and any images or sounds the game loads are available.
async function downloadAll(folder) {
  for (const name of fm.listContents(folder)) {
    if (name === ".git") continue;
    const p = fm.joinPath(folder, name);
    if (fm.isDirectory(p)) {
      await downloadAll(p);
    } else if (!fm.isFileDownloaded(p)) {
      await fm.downloadFileFromiCloud(p);
    }
  }
}

// ---------- the game ----------
async function play() {
  if (!fm.fileExists(path)) {
    throw new Error("NOVA/NOVA.html not found.");
  }

  // Check the folders by their exact names, so "Data" instead of "data" is caught.
  const names = fm.listContents(dir);
  for (const folder of ["data", "shared", "engine", "game"]) {
    if (names.includes(folder)) continue;
    const near = names.find(n => n.toLowerCase() === folder);
    throw new Error(near
      ? "Rename the folder NOVA/" + near + " to NOVA/" + folder + " (lowercase)."
      : "NOVA/" + folder + " not found. Copy the " + folder + " folder next to NOVA.html.");
  }

  await downloadAll(dir);

  // Custom abilities: with any custom/abilities/*.js, write NOVA/NOVA-custom.html (NOVA.html
  // with those files added after the game) and open that instead. Don't edit that file.
  let page = path;
  const customDir = fm.joinPath(dir, "custom/abilities");
  const customFiles = fm.isDirectory(customDir) ? fm.listContents(customDir).filter(n => n.endsWith(".js")).sort() : [];
  if (customFiles.length) {
    const tags = customFiles.map(n => '<script src="custom/abilities/' + n + '"></script>').join("\n");
    page = fm.joinPath(dir, "NOVA-custom.html");
    fm.writeString(page, fm.readString(path).replace(/<\/body>/i, "<!-- custom abilities (added by NOVA.js) -->\n" + tags + "\n</body>"));
  }

  // loadFile (not loadHTML) so the page can load data/, shared/, engine/ and game/ by relative path.
  const web = new WebView();
  await web.loadFile(page);
  await saveStats(web);        // what earlier sessions earned, in case Scriptable was closed mid-game
  const early = sendCareer();  // runs while the game opens
  await web.present(true);
  await early;
  await saveStats(web);        // what this session earned
  await sendCareer();
}

// ---------- career stats ----------
// Runs inside the game page, where the save is. Uses the game's own functions, so ranks,
// names and ship art always match the game. Returns JSON text.
function readCareer() {
  const ri = prRankInfo(), h = hullNow(), lv = masteryLv(h.id), top = lv >= masteryMax(), xp = masteryXP(h.id);
  const lo = MAST.need[lv - 1], L = statLifeLoad(), sum = o => Object.keys(o).reduce((n, k) => n + (o[k] | 0), 0);
  const c = shipSprite(PALETTES[0], 0, h.id), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, px = [];
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4;
    if (d[i + 3] > 127) px.push([x, y, "#" + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, "0")).join("")]);
  }
  return JSON.stringify({
    v: 1, at: Date.now(), xp: prRankXP, rank: ri.rank, title: rankTitle(ri.rank), into: Math.floor(ri.into), need: ri.need,
    ship: { name: h.name, lv, max: top, part: top ? 1 : (xp - lo) / (MAST.need[lv] - lo), px },
    best: prBest, hi, wins: SHIPS.reduce((n, x) => n + winsOf(x.id).n, 0),
    kills: L.kills, runs: L.runs, secs: L.secs, medals: sum(pilot.medals),
    chal: pilot.chal.map(q => ({ text: chalText(q), n: Math.min(Math.floor(q.prog), chalGoal(q)), of: chalGoal(q) })),
    fleet: SHIPS.map(x => ({ name: x.name, lv: masteryLv(x.id), own: shipOwned(x.id) })),
    font: FONT,
  });
}
async function loadStats() {
  if (!fm.fileExists(statsPath)) return null;
  try {
    if (!fm.isFileDownloaded(statsPath)) await fm.downloadFileFromiCloud(statsPath);
    return JSON.parse(fm.readString(statsPath));
  } catch (e) { return null; }
}
// a problem here is only logged: it must never stop the game
async function saveStats(web) {
  try {
    const now = JSON.parse(await web.evaluateJavaScript("(" + readCareer.toString() + ")()"));
    const old = await loadStats(), device = Device.model();
    if (old && old.device !== device && old.xp > now.xp) return;   // a newer pilot on another device doesn't replace your career
    const plain = s => JSON.stringify({ ...s, at: 0, sent: 0, device: 0 });
    now.device = device;
    now.sent = !!old && !!old.sent && plain(old) === plain(now);    // nothing new since the last send
    fm.writeString(statsPath, JSON.stringify(now));
  } catch (e) { console.error("NOVA widget stats not saved: " + e); }
}
// Send the career to the arcade Worker, for the Claude widget. Does nothing until NOVA-link.js
// has linked this device. If it fails (offline), it is sent the next time NOVA opens.
async function sendCareer() {
  try {
    if (!Keychain.contains("NOVA_CAREER_ID") || !Keychain.contains("NOVA_CAREER_KEY")) return;
    const s = await loadStats();
    if (!s || s.sent) return;
    const { font, device, sent, v, at, ...career } = s;
    const req = new Request("https://arcade-board.ft8c8stpzf.workers.dev/career");
    req.method = "POST";
    req.headers = { "Content-Type": "application/json" };
    req.timeoutInterval = 10;
    req.body = JSON.stringify({ pid: Keychain.get("NOVA_CAREER_ID"), key: Keychain.get("NOVA_CAREER_KEY"), career });
    const res = await req.loadJSON();
    if (!res.ok) throw new Error(res.error || "no answer");
    fm.writeString(statsPath, JSON.stringify({ ...s, sent: true }));
  } catch (e) { console.error("NOVA career not sent: " + e); }
}

// ---------- the widget ----------
const VIOLET = "#a58cff", CYAN = "#62eaff", GOLD = "#ffd23a", WHITE = "#ffffff", DIM = "#a3a1c0";
const SIZES = { small: [158, 158], medium: [338, 158], large: [338, 354], extraLarge: [700, 338] };
const short = n => n < 10000 ? String(n) : n < 999500 ? (n / 1000).toFixed(n < 99950 ? 1 : 0).replace(".0", "") + "K" : (n / 1e6).toFixed(1).replace(".0", "") + "M";
const hours = s => s < 3600 ? Math.floor(s / 60) + "M" : (s / 3600).toFixed(s < 36000 ? 1 : 0) + "H";

function pen(w, h, opaque) {
  const c = new DrawContext();
  c.size = new Size(w, h); c.opaque = opaque; c.respectScreenScale = true;
  const box = (x, y, bw, bh, col, a = 1) => { c.setFillColor(new Color(col, a)); c.fillRect(new Rect(x, y, bw, bh)); };
  return { c, box };
}
// deep space, behind everything: the same stars every time
function space(w, h) {
  const { c, box } = pen(w, h, true);
  box(0, 0, w, h, "#07060f");
  const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], P = 4;      // a dithered nebula, low on the right
  for (let y = 0; y < h / P; y++) for (let x = 0; x < w / P; x++) {
    const k = 0.75 - Math.hypot((x * P - w) / (h * 1.1), (y * P - h) / (h * 0.9));
    if ((B[(y & 3) * 4 + (x & 3)] + 0.5) / 16 < k) box(x * P, y * P, P, P, "#120d2b");
  }
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < w * h / 1300; i++) box(Math.floor(rnd() * w / 2) * 2, Math.floor(rnd() * h / 2) * 2, 2, 2, rnd() < 0.15 ? VIOLET : WHITE, 0.12 + rnd() * 0.3);
  return c.getImage();
}
// everything in front, on a clear ground so it also works on tinted Home Screens
function hud(family, S) {
  const [w, h] = SIZES[family], { c, box } = pen(w, h, false);
  const wide = (t, sc) => String(t).length * 4 * sc - sc;
  const text = (t, x, y, col, sc = 2, align = "left") => {                       // the game's 3x5 pixel font
    t = String(t).toUpperCase();
    if (align === "right") x -= wide(t, sc); else if (align === "center") x -= wide(t, sc) / 2;
    for (let i = 0; i < t.length; i++) { const f = S.font[t[i]]; if (f) for (let p = 0; p < 15; p++) if (f[p] === "1") box(x + (i * 4 + p % 3) * sc, y + Math.floor(p / 3) * sc, sc, sc, col); }
  };
  const fit = (t, room, sizes) => sizes.find(sc => wide(t, sc) <= room) || sizes[sizes.length - 1];
  const bar = (x, y, bw, part, col, bh = 6) => { box(x, y, bw, bh, col, 0.22); if (part > 0) box(x, y, Math.max(2, Math.round(bw * Math.min(1, part))), bh, col); };
  const ship = (cx, cy, room) => {                                               // your ship, pixel for pixel
    const xs = S.ship.px.map(p => p[0]), ys = S.ship.px.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
    const nw = Math.max(...xs) - x0 + 1, nh = Math.max(...ys) - y0 + 1, sc = Math.floor(room / Math.max(nw, nh));
    const ox = Math.round(cx - nw * sc / 2), oy = Math.round(cy - nh * sc / 2);
    for (const [x, y, col] of S.ship.px) box(ox + (x - x0) * sc, oy + (y - y0) * sc, sc, sc, col);
  };
  const stat = (x, y, label, value, col = WHITE) => { text(value, x, y, col, 3); text(label, x, y + 21, DIM, 2); };
  const M = 16;

  if (family === "small") {
    ship(M + 32, M + 32, 66);
    text("RANK", w - M, M + 2, DIM, 2, "right");
    text(S.rank, w - M, M + 18, WHITE, 5, "right");
    text(S.title, M, 92, VIOLET, fit(S.title, w - 2 * M, [3, 2.5, 2]));
    bar(M, 113, w - 2 * M, S.into / S.need, VIOLET);
    const sec = "SECTOR " + S.best, won = S.wins + (S.wins === 1 ? " WIN" : " WINS"), sc = fit(sec + "  " + won, w - 2 * M, [2, 1.75, 1.5]);
    text(sec, M, 131, WHITE, sc);
    text(won, w - M, 131, S.wins ? GOLD : DIM, sc, "right");
    return c.getImage();
  }
  // pilot card: the ship on the left, rank and the three big numbers on the right
  const card = (x, y, cw) => {
    ship(x + 44, y + 44, 88);
    text(S.ship.name, x + 44, y + 98, CYAN, 2, "center");
    text(S.ship.max ? "MASTERED" : "MASTERY " + S.ship.lv, x + 44, y + 113, S.ship.max ? GOLD : DIM, 2, "center");
    const rx = x + 108, rw = cw - 108;
    text(S.title, rx, y + 1, VIOLET, fit(S.title, rw, [4, 3.5, 3]));
    text("RANK " + S.rank, rx, y + 28, WHITE, 2);
    text(short(S.need - S.into) + " XP TO GO", rx + rw, y + 28, DIM, 2, "right");
    bar(rx, y + 45, rw, S.into / S.need, VIOLET);
    stat(rx, y + 77, "SECTOR", S.best);
    stat(rx + rw * 0.36, y + 77, "WINS", S.wins, S.wins ? GOLD : WHITE);
    stat(rx + rw * 0.62, y + 77, "HI SCORE", short(S.hi), CYAN);
  };
  const totals = (x, y, tw) => [["KILLS", short(S.kills)], ["RUNS", short(S.runs)], ["MEDALS", short(S.medals)], ["FLOWN", hours(S.secs)]]
    .forEach(([l, v], i) => stat(x + i * tw * 0.27, y, l, v));
  const quests = (x, y, qw, gap) => S.chal.slice(0, 3).forEach((q, i) => {
    const yy = y + i * gap, n = short(q.n) + "/" + short(q.of), done = q.n >= q.of;
    text(q.text, x, yy, WHITE, fit(q.text, qw - wide(n, 2) - 10, [2, 1.75, 1.5]));
    text(n, x + qw, yy, done ? GOLD : CYAN, 2, "right");
    bar(x, yy + 16, qw, q.n / q.of, done ? GOLD : CYAN, 5);
  });
  if (family === "medium") card(M, 17, w - 2 * M);
  else if (family === "large") {
    card(M, 18, w - 2 * M);
    box(M, 157, w - 2 * M, 2, VIOLET, 0.3);
    totals(M, 173, w - 2 * M);
    box(M, 220, w - 2 * M, 2, VIOLET, 0.3);
    quests(M, 237, w - 2 * M, 37);
  } else {
    const half = (w - 2 * 20 - 36) / 2;
    card(20, 50, half);
    box(20, 210, half, 2, VIOLET, 0.3);
    totals(20, 240, half);
    text("CHALLENGES", w - 20 - half, 50, VIOLET, 3);
    quests(w - 20 - half, 92, half, 72);
  }
  return c.getImage();
}

async function makeWidget() {
  const w = new ListWidget(), S = await loadStats(), family = config.widgetFamily || "medium";
  w.url = URLScheme.forRunningScript();                                          // a tap starts the game
  const line = (t, size, col, bold) => { const l = w.addText(t); l.font = bold ? Font.boldMonospacedSystemFont(size) : Font.mediumMonospacedSystemFont(size); if (col) l.textColor = new Color(col); l.lineLimit = 1; l.minimumScaleFactor = 0.6; return l; };
  if (family.startsWith("accessory")) {                                          // Lock Screen
    if (family === "accessoryInline") line(S ? "NOVA rank " + S.rank + ", sector " + S.best : "NOVA", 14);
    else if (family === "accessoryCircular") { w.addAccessoryWidgetBackground = true; line("RANK", 10).centerAlignText(); line(S ? String(S.rank) : "-", 22, null, true).centerAlignText(); }
    else { line(S ? S.title : "NOVA", 15, null, true); line(S ? "Rank " + S.rank + ", " + short(S.need - S.into) + " XP to go" : "Play once to start", 13); if (S) line("Sector " + S.best + ", " + S.wins + (S.wins === 1 ? " win" : " wins"), 13); }
    return w;
  }
  const size = SIZES[family] ? family : "medium", [iw, ih] = SIZES[size];
  w.backgroundColor = new Color("#07060f");
  w.backgroundImage = space(iw, ih);
  if (!S) { line("NOVA", 22, VIOLET, true); w.addSpacer(6); const l = line("Play once to load your career.", 13, WHITE); l.lineLimit = 3; return w; }
  w.setPadding(0, 0, 0, 0);
  const img = w.addImage(hud(size, S));
  img.centerAlignImage(); img.applyFittingContentMode();
  return w;
}

if (config.runsInWidget || config.runsInAccessoryWidget) {
  Script.setWidget(await makeWidget());
  Script.complete();
} else {
  await play();
}
