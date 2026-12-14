"use strict";
/* =====================================================================
   NOVA ENGINE — SCREEN
   The game's logical screen: a 240 x 256 base screen (menus, shop and
   cards are drawn for it) in the middle of a field that fills the iPad
   (FW x FH game pixels, NOVA_CONFIG.pixelScale css px each).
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
const PIXEL_CSS = CFG.pixelScale;            // size of one game pixel in css px (NOVA_CONFIG.pixelScale); bigger screens get a bigger field
const GAME_ID = "meteor-mayhem"; // retain the save namespace so existing progress carries forward
const SCORE_KEY = "arcade." + GAME_ID + ".scores";

const cvs = document.getElementById("c");
const ctx = cvs.getContext("2d");
cvs.width = W; cvs.height = H;
ctx.imageSmoothingEnabled = false;

const warned = new Set();
function warnOnce(msg) { if (!warned.has(msg)) { warned.add(msg); try { console.warn("NOVA config: " + msg); } catch (e) {} } }

// the field fills the screen: resize it, keep the base screen centered (game code reacts in onScreenSize)
function setScreenSize(w, h) {
  FW = w; FH = h; PH = FH - TOP; OX = Math.floor((FW - W) / 2); OY = Math.floor((FH - H) / 2);
  cvs.width = FW; cvs.height = FH; ctx.imageSmoothingEnabled = false;
  if (typeof onScreenSize === "function") onScreenSize();
}
// fit the canvas to the screen, then lay out the touch controller around it
function layoutScreen() {
  fitScreen(cvs, PIXEL_CSS, setScreenSize);
  touchLayout();
}
window.addEventListener("resize", layoutScreen);
window.addEventListener("orientationchange", () => setTimeout(layoutScreen, 120));
