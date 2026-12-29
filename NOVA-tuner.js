// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: cyan; icon-glyph: sf:slider.horizontal.3;

// NOVA tuner launcher: every value of the ships and weapons, with damage numbers, on a page of its own (tuner.html).
// Expected layout in iCloud Drive:
//   Scriptable/NOVA-tuner.js            this script
//   Scriptable/NOVA/tuner.html          the page
//   Scriptable/NOVA/dev, data, shared, engine, game   as for NOVA-dev.js
// It changes no file. The changes are kept on this device, and the game flies with them while its developer menu is ON.
const fm = FileManager.iCloud();
const dir = fm.joinPath(fm.documentsDirectory(), "NOVA");
const path = fm.joinPath(dir, "tuner.html");
if (!fm.fileExists(path)) throw new Error("NOVA/tuner.html not found.");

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

// loadFile (not loadHTML) so the page can load its scripts by relative path.
const web = new WebView();
await web.loadFile(path);
await web.present(true);
