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
// "../../" taken out of its paths, so they work from the NOVA folder).
// Don't edit that file (it is rebuilt every time); edit dev/assets/.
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
fm.writeString(out, fm.readString(src).split('src="../../').join('src="'));

// loadFile (not loadHTML) so the page can load the game's files by relative path.
const web = new WebView();
await web.loadFile(out);
await web.present(true);
