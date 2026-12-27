"use strict";
/* NOVA dev: error log
   Loads first (in <head>, before the game) so it also catches errors in the
   game's own files while they load. Every error and console warning goes
   into DEV_LOG (shown on the LOG tab of the developer menu), and an error
   pops up a red box at the bottom of the screen: tap its X to hide it.
   Loaded by NOVA-dev.js, or by NOVA.html (SETTINGS). */

const DEV_LOG = [];                 // newest last: { t: seconds since load, kind, msg }
const DEV_LOG_MAX = 80;
const DEV_T0 = Date.now();
let devToastOn = true;              // the red error box (VIEW tab: ERROR POPUPS)
try { const d = JSON.parse(localStorage.getItem("nova.dev") || "{}"); if (d && d.toasts === false) devToastOn = false; } catch (e) {}

// the newest errors are also kept on the device, so they are still in the LOG after the game was closed ("last time")
const DEV_KEPT = "nova.dev.errors", DEV_KEEP = 10;
try {
  for (const m of JSON.parse(localStorage.getItem(DEV_KEPT) || "[]")) DEV_LOG.push({ t: 0, kind: "error", msg: "last time: " + m, old: 1 });
  localStorage.removeItem(DEV_KEPT);
} catch (e) {}
function devKeep() {
  try { localStorage.setItem(DEV_KEPT, JSON.stringify(DEV_LOG.filter(l => l.kind === "error" && !l.old).slice(-DEV_KEEP).map(l => l.msg.slice(0, 300)))); } catch (e) {}
}

function devLog(kind, msg) {
  msg = String(msg == null ? "" : msg).replace(/\s+/g, " ").trim();
  const last = DEV_LOG[DEV_LOG.length - 1];
  if (last && last.kind === kind && last.msg === msg) { last.n = (last.n || 1) + 1; }    // the same error every frame counts up
  else {
    DEV_LOG.push({ t: (Date.now() - DEV_T0) / 1000, kind, msg });
    if (DEV_LOG.length > DEV_LOG_MAX) DEV_LOG.shift();
    if (kind === "error") devKeep();
  }
  if (kind === "error") devToast();
}
const devFile = src => String(src || "").split("/").slice(-2).join("/");   // ".../NOVA/game/menu.js" -> "game/menu.js"

window.addEventListener("error", e => {
  if (e.message) devLog("error", e.message + (e.filename ? "  (" + devFile(e.filename) + ":" + e.lineno + ")" : ""));
  else if (e.target && e.target.src) devLog("error", "could not load " + devFile(e.target.src));   // a missing script file
}, true);
window.addEventListener("unhandledrejection", e => devLog("error", "promise: " + ((e.reason && e.reason.message) || e.reason)));
for (const k of ["error", "warn"]) {
  const orig = console[k];
  console[k] = function (...a) {
    devLog(k === "warn" ? "warn" : "error", a.map(x => x && x.message ? x.message : typeof x === "object" ? JSON.stringify(x) : String(x)).join(" "));
    return orig.apply(console, a);
  };
}

// ----- the red error box (plain HTML, so it shows even when the game fails to start) -----
let devToastEl = null;
function devToast() {
  if (!devToastOn) return;
  if (!document.body) { document.addEventListener("DOMContentLoaded", devToast, { once: true }); return; }
  if (!devToastEl) {
    devToastEl = document.createElement("div");
    devToastEl.style.cssText = "position:fixed;left:8px;right:8px;bottom:8px;z-index:50;pointer-events:none;" +
      "background:rgba(120,0,0,0.92);color:#fff;font:12px/1.35 Menlo,monospace;padding:8px 44px 8px 10px;border:2px solid #ff6060;" +
      "max-height:30vh;overflow:hidden;white-space:pre-wrap;word-break:break-word";
    const x = document.createElement("div");
    x.textContent = "X";
    x.style.cssText = "position:absolute;right:0;top:0;width:40px;height:36px;line-height:36px;text-align:center;font:bold 18px Menlo,monospace;pointer-events:auto";
    x.id = "devToastX";
    devToastEl.appendChild(document.createElement("span"));
    devToastEl.appendChild(x);
    document.body.appendChild(devToastEl);
  }
  const errs = DEV_LOG.filter(l => l.kind === "error" && !l.old);
  devToastEl.firstChild.textContent = "DEV: " + errs.length + " error" + (errs.length === 1 ? "" : "s") + " (developer menu > LOG)\n" +
    errs.slice(-3).map(l => l.msg + (l.n > 1 ? "  x" + l.n : "")).join("\n");
  devToastEl.style.display = "block";
}
function devToastHide() { if (devToastEl) devToastEl.style.display = "none"; }
// registered before the game's own touch handlers, so a tap on the X never reaches the game
window.addEventListener("pointerdown", e => {
  if (e.target && e.target.id === "devToastX") { e.stopImmediatePropagation(); e.preventDefault(); devToastHide(); }
}, { capture: true, passive: false });
