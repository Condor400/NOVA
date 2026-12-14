// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: red; icon-glyph: sf:formfitting.gamecontroller.fill;
const fm = FileManager.iCloud();
const dir = fm.joinPath(fm.documentsDirectory(), "NOVA");
const path = fm.joinPath(dir, "NOVA.html");

if (!fm.fileExists(path)) {
  throw new Error("NOVA/NOVA.html not found.");
}

// Make sure every file in the NOVA folder is on the device,
// so any images, sounds or scripts the game loads are available too.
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

const web = new WebView();
await web.loadFile(path);
await web.present(true);
