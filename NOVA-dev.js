// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: orange; icon-glyph: sf:hammer.fill;

// NOVA developer launcher: the game plus the developer menu (dev/ folder).
// NOVA.html can also load dev/ itself: DEVELOPER MENU in the game menu's SETTINGS.
// Expected layout in iCloud Drive:
//   Scriptable/NOVA-dev.js              this script
//   Scriptable/NOVA/NOVA.html           the game page (the same one NOVA.js opens)
//   Scriptable/NOVA/dev/*.js            the developer tools: log.js loads first, then the rest
//   Scriptable/NOVA/data, shared, engine, game   as for NOVA.js
// Each launch writes NOVA/NOVA-dev.html: NOVA.html with the dev/ scripts added.
// Don't edit that file (it is rebuilt every time); edit NOVA.html and dev/.
// This launcher has its own save (arcade.meteor-mayhem-dev.*), so nothing done here changes
// your real career or the Home Screen widget. The first launch copies your career into it.
const fm = FileManager.iCloud();
const dir = fm.joinPath(fm.documentsDirectory(), "NOVA");
const path = fm.joinPath(dir, "NOVA.html");
const devPath = fm.joinPath(dir, "NOVA-dev.html");

if (!fm.fileExists(path)) {
  throw new Error("NOVA/NOVA.html not found.");
}

// Check the folders by their exact names, so "Dev" instead of "dev" is caught.
const names = fm.listContents(dir);
for (const folder of ["data", "shared", "engine", "game", "dev"]) {
  if (names.includes(folder)) continue;
  const near = names.find(n => n.toLowerCase() === folder);
  throw new Error(near
    ? "Rename the folder NOVA/" + near + " to NOVA/" + folder + " (lowercase)."
    : "NOVA/" + folder + " not found. Copy the " + folder + " folder next to NOVA.html.");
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

// Runs in the page before the game loads: switch to the dev save, and fill it the first time.
// The run history and a game in progress stay with the real save.
function devSave() {
  window.NOVA_DEV_SAVE = true;                       // read by engine/screen.js
  const REAL = "arcade.meteor-mayhem.", DEV = "arcade.meteor-mayhem-dev.", DONE = "nova.dev.savecopied";
  try {
    if (!localStorage.getItem(DONE)) {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
      for (const k of keys) {
        const name = k.indexOf(REAL) === 0 ? k.slice(REAL.length) : "";
        if (name && name !== "runs" && name !== "save") localStorage.setItem(DEV + name, localStorage.getItem(k));
      }
      localStorage.setItem(DONE, "1");
    }
    // both saves share the device's storage, so dev keeps a shorter run history
    const runs = JSON.parse(localStorage.getItem(DEV + "runs") || "[]");
    if (Array.isArray(runs) && runs.length > 100) localStorage.setItem(DEV + "runs", JSON.stringify(runs.slice(0, 100)));
  } catch (e) { console.error("dev save: " + e); }
}

// Build NOVA-dev.html: dev/log.js at the top of <head> (so it catches errors in
// the game's files as they load), every other dev/*.js at the end of <body>
// in name order (after the game has started; they hook into it).
// RETIRED: dev files that were taken out; skipped if an old copy is still in the folder.
const RETIRED = ["profile.js"];      // the old profile editor (now PROFILE in the game menu, game/profile.js)
const devFiles = fm.listContents(fm.joinPath(dir, "dev")).filter(n => n.endsWith(".js") && !RETIRED.includes(n)).sort();
const tag = n => '<script src="dev/' + n + '"></script>';
let html = fm.readString(path);
if (devFiles.includes("log.js")) html = html.replace(/<head>/i, "<head>\n" + tag("log.js"));
let rest = devFiles.filter(n => n !== "log.js").map(tag).join("\n");
// custom abilities (custom/abilities/*.js), after the game like the dev tools
const customDir = fm.joinPath(dir, "custom/abilities");
if (fm.isDirectory(customDir)) {
  const custom = fm.listContents(customDir).filter(n => n.endsWith(".js")).sort();
  if (custom.length) rest += "\n" + custom.map(n => '<script src="custom/abilities/' + n + '"></script>').join("\n");
}
html = html.replace(/<\/body>/i, "<!-- developer tools (added by NOVA-dev.js) -->\n" + rest + "\n</body>");
html = html.replace(/<head>/i, () => "<head>\n<script>(" + devSave.toString() + ")();</script>");
html = html.replace(/<title>[^<]*<\/title>/i, "<title>NOVA DEV</title>");
fm.writeString(devPath, html);

// loadFile (not loadHTML) so the page can load its scripts by relative path.
const web = new WebView();
await web.loadFile(devPath);
await web.present(true);
