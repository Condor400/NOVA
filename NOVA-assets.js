// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: purple; icon-glyph: sf:paintpalette.fill;

// NOVA asset viewer: every sprite, ship, enemy, boss, orbiter, meteor, shot,
// icon, palette and sound, drawn by the game's own code from data/ and engine/.
// Expected layout in iCloud Drive:
//   Scriptable/NOVA-assets.js            this script
//   Scriptable/NOVA/dev/assets/          the viewer (viewer.html, viewer.js, stubs.js)
//   Scriptable/NOVA/data, shared, engine, game   as for NOVA.js
// Each launch writes NOVA/NOVA-assets.html from dev/assets/viewer.html (with
// "../../" taken out of its paths, so they work from the NOVA folder, and the
// text of the ability files, data/sounds.js, data/sprites.js, data/sprites-fine.js and data/palette.js added so the
// ABILITIES tab can show and edit them, the SOUND MAKER can add sounds and the
// SPRITE EDITOR can save sprites).
// Don't edit that file (it is rebuilt every time); edit dev/assets/.
// SAVE in the ABILITIES tab (and ADD TO GAME in the SOUND MAKER and SPRITE EDITOR) writes the file here in iCloud Drive, after copying
// the old version to NOVA/backups/. Only data/, game/, engine/ and
// custom/abilities/ .js files can be written.
const fm = FileManager.iCloud();
const dir = fm.joinPath(fm.documentsDirectory(), "NOVA");
const src = fm.joinPath(dir, "dev/assets/viewer.html");
const out = fm.joinPath(dir, "NOVA-assets.html");

// Check the folders by their exact names, so "Data" instead of "data" is caught.
const names = fm.listContents(dir);
for (const folder of ["data", "shared", "engine", "game", "dev"]) {
  if (names.includes(folder)) continue;
  const near = names.find(n => n.toLowerCase() === folder);
  throw new Error(near
    ? "Rename the folder NOVA/" + near + " to NOVA/" + folder + " (lowercase)."
    : "NOVA/" + folder + " not found. Copy the " + folder + " folder into NOVA.");
}

// Make sure every file in the NOVA folder is on the device.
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
await downloadAll(dir);

if (!fm.fileExists(src)) {
  throw new Error("NOVA/dev/assets/viewer.html not found. Copy the dev/assets folder into NOVA/dev.");
}
// the files the ABILITIES tab shows and edits
const files = {};
for (const f of ["data/config/ships.js", "data/config/abilities.js", "data/sounds.js", "data/sprites.js", "data/sprites-fine.js", "data/palette.js", "game/abilities.js", "game/beacons.js", "game/player.js", "game/draw.js"]) {
  const p = fm.joinPath(dir, f);
  if (fm.fileExists(p)) files[f] = fm.readString(p);
}
for (const folder of ["custom/abilities", "custom/examples"]) {
  const d = fm.joinPath(dir, folder);
  if (!fm.isDirectory(d)) continue;
  for (const n of fm.listContents(d).filter(n => n.endsWith(".js")).sort()) files[folder + "/" + n] = fm.readString(fm.joinPath(d, n));
}
const inject = "<script>window.NOVA_FILES = " + JSON.stringify(files).replace(/<\//g, "<\\/") + "; window.NOVA_CAN_SAVE = true;</script>";
let html = fm.readString(src).split('src="../../').join('src="');
html = html.replace(/<\/head>/i, () => inject + "\n</head>");   // a function, so "$" in the files is left alone
fm.writeString(out, html);

// NOVA-preview.html: the game for the ABILITIES tab's preview pane (NOVA.html with
// dev/assets/preview.js first, and your custom abilities). It never saves progress.
{
  let pv = fm.readString(fm.joinPath(dir, "NOVA.html"));
  pv = pv.replace(/<head>/i, () => '<head>\n<script src="dev/assets/preview.js"></script>');
  const cdir = fm.joinPath(dir, "custom/abilities");
  const custom = fm.isDirectory(cdir) ? fm.listContents(cdir).filter(n => n.endsWith(".js")).sort() : [];
  if (custom.length) pv = pv.replace(/<\/body>/i, () => custom.map(n => '<script src="custom/abilities/' + n + '"></script>').join("\n") + "\n</body>");
  fm.writeString(fm.joinPath(dir, "NOVA-preview.html"), pv);
}

// loadFile (not loadHTML) so the page can load the game's files by relative path.
const web = new WebView();
await web.loadFile(out);
let open = true;
web.present(true).then(() => { open = false; });

// Saving: a SAVE in the page waits in a queue; this checks it about once a second
// (novaTakeSave answers at once, so the viewer never waits on this script), writes
// the file and tells the page (novaSaved).
const WRITABLE = /^(data|data\/config|game|engine|custom\/abilities)\/[A-Za-z0-9_.\-]+\.js$/;
function stamp() { const d = new Date(), z = n => String(n).padStart(2, "0"); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + "-" + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()); }
const wait = ms => new Promise(r => Timer.schedule(ms, false, r));
while (open) {
  await wait(800);
  if (!open) break;
  let req = "";
  try { req = await web.evaluateJavaScript("typeof novaTakeSave === 'function' ? novaTakeSave() : ''"); } catch (e) { continue; }
  if (!req) continue;
  let reply;
  try {
    const { id, path, text } = JSON.parse(req);
    if (!WRITABLE.test(path) || path.includes("..")) throw new Error("can't write " + path);
    const target = fm.joinPath(dir, path);
    if (fm.fileExists(target)) {
      const bdir = fm.joinPath(dir, "backups");
      if (!fm.isDirectory(bdir)) fm.createDirectory(bdir, true);
      fm.writeString(fm.joinPath(bdir, path.split("/").join("_").replace(/\.js$/, "") + "." + stamp() + ".js"), fm.readString(target));
    } else {
      const parent = target.slice(0, target.lastIndexOf("/"));
      if (!fm.isDirectory(parent)) fm.createDirectory(parent, true);
    }
    fm.writeString(target, text);
    reply = { id, ok: true };
  } catch (e) {
    let id = null; try { id = JSON.parse(req).id; } catch (x) {}
    reply = { id, ok: false, msg: String(e.message || e) };
  }
  try { await web.evaluateJavaScript("novaSaved(" + JSON.stringify(reply) + ")"); } catch (e) {}
}
