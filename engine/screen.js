"use strict";
/* =====================================================================
   NOVA ENGINE — SCREEN
   The game's logical screen: a 240 x 256 base screen (menus, shop and
   cards are drawn for it) in the middle of a field that fills the iPad
   (FW x FH game pixels, NOVA_CONFIG.pixelScale css px each, or
   pixelScaleDuo on the iPhone Duo's inner display).
   ===================================================================== */
const CFG = NOVA_CONFIG;

const CELL = 8, COLS = 30, ROWS = 32;
const W = COLS * CELL, H = ROWS * CELL;      // 240 x 256: the base screen (title, shop, cards and menus are drawn for it)
// The game screen covers the whole device screen (CAB.full): the field is FW x FH
// logical px at the pixel size the base screen would get, and the 240 x 256
// screens sit in its middle, OX, OY in.
let FW = W, FH = H;
const TOP = CELL;                            // play area starts under the HUD row
let PH = FH - TOP;                           // play area height
let OX = 0, OY = 0;
// The 240 x 256 screens (title, shop, Hangar, cards, game over and the menu
// pages) are drawn US times bigger than the field, so their buttons make good
// tap targets: US is the biggest whole number that still fits the field.
// UX, UY: where that bigger screen's top left sits on the field.
let US = 1, UX = 0, UY = 0;
// size of one game pixel in css px: NOVA_CONFIG.pixelScale, or pixelScaleDuo on the
// iPhone Duo's inner display (matched by its size in device pixels). Read at
// every layout, so folding or unfolding picks the right one. Bigger screens get a bigger field.
function pixelCss() {
  const d = CFG.duoScreen, dpr = window.devicePixelRatio || 1;
  if (d && CFG.pixelScaleDuo > 0) {
    const a = Math.round(screen.width * dpr), b = Math.round(screen.height * dpr);
    const lo = Math.min(a, b), hi = Math.max(a, b), tol = 6;
    if (Math.abs(lo - Math.min(d.w, d.h)) <= tol && Math.abs(hi - Math.max(d.w, d.h)) <= tol) return CFG.pixelScaleDuo;
  }
  return CFG.pixelScale;
}
const GAME_ID = "meteor-mayhem"; // retain the save namespace so existing progress carries forward
const SCORE_KEY = "arcade." + GAME_ID + ".scores";

const cvs = document.getElementById("c");
const fieldCtx = cvs.getContext("2d");
let ctx = fieldCtx;                          // where drawing goes: the field, or the 240 x 256 screen while it is drawn
const uiC = document.createElement("canvas"); // the 240 x 256 screen, drawn here and then scaled onto the field
uiC.width = W; uiC.height = H;
const uiCtx = uiC.getContext("2d");
cvs.width = W; cvs.height = H;
fieldCtx.imageSmoothingEnabled = false; uiCtx.imageSmoothingEnabled = false;

const warned = new Set();
function warnOnce(msg) { if (!warned.has(msg)) { warned.add(msg); try { console.warn("NOVA config: " + msg); } catch (e) {} } }

// the field fills the screen: resize it, keep the base screen centered (game code reacts in onScreenSize)
function setScreenSize(w, h) {
  FW = w; FH = h; PH = FH - TOP; OX = Math.floor((FW - W) / 2); OY = Math.floor((FH - H) / 2);
  US = Math.max(1, Math.floor(Math.min(FW / W, FH / H)));
  UX = Math.floor((FW - W * US) / 2); UY = Math.floor((FH - H * US) / 2);
  cvs.width = FW; cvs.height = FH; fieldCtx.imageSmoothingEnabled = false;
  if (typeof onScreenSize === "function") onScreenSize();
}
// a point on the field -> the same point on the 240 x 256 screen
const toBox = (x, y) => ({ x: (x - UX) / US, y: (y - UY) / US });
// fit the canvas to the screen, then lay out the touch controller around it
function layoutScreen() {
  fitScreen(cvs, pixelCss(), setScreenSize, W, H);   // phones: pixels shrink so the 240 x 256 screens fit whole
  touchLayout();
}
window.addEventListener("resize", layoutScreen);
window.addEventListener("orientationchange", () => setTimeout(layoutScreen, 120));
