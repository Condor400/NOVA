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
// Folder names must be lowercase ("data", "shared", "engine", "game"): NOVA.html
// loads them by those names, and file names are case-sensitive.
const fm = FileManager.iCloud();
const dir = fm.joinPath(fm.documentsDirectory(), "NOVA");
const path = fm.joinPath(dir, "NOVA.html");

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
await downloadAll(dir);

// loadFile (not loadHTML) so the page can load data/, shared/, engine/ and game/ by relative path.
const web = new WebView();
await web.loadFile(path);
await web.present(true);
