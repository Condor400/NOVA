// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: red; icon-glyph: sf:formfitting.gamecontroller.fill;
const fm = FileManager.iCloud();
const path = fm.joinPath(
  fm.documentsDirectory(),
  "NOVA.html"
);

if (!fm.fileExists(path)) {
  throw new Error("NOVA.html not found.");
}

if (fm.isFileStoredIniCloud(path)) {
  await fm.downloadFileFromiCloud(path);
}

const web = new WebView();
await web.loadFile(path);
await web.present(true);