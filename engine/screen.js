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
// size of one game pixel in css px: NOVA_CONFIG.pixelScale, pixelScaleDuo on the
// iPhone Duo's inner display, or pixelScaleSmall on its front screen and phones
// (matched by the window's short side, CFG.duoScreen / CFG.smallScreen).
// Read at every layout, so folding or unfolding picks the right one.
// ?scale=1.75 in the page's address overrides them all, for trying sizes out (1 to 3).
const SCALE_TRY = parseFloat((/[?&]scale=([\d.]+)/.exec(location.search) || [])[1]);
function pixelCss() {
  if (SCALE_TRY >= 1 && SCALE_TRY <= 3) return SCALE_TRY;
  const d = CFG.duoScreen, short = Math.min(window.innerWidth, window.innerHeight);
  if (d && CFG.pixelScaleDuo > 0 && short >= d.shortMin && short <= d.shortMax) return CFG.pixelScaleDuo;
  const sm = CFG.smallScreen;
  if (sm && CFG.pixelScaleSmall > 0 && short <= sm.shortMax) return CFG.pixelScaleSmall;
  return CFG.pixelScale;
}
// The field's canvas has FINE x FINE dots for every game pixel. Positions and sizes stay in game pixels (the
// context is scaled), so ordinary art looks the same and only the art in FINE_SPRITES shows the extra detail.
// SETTINGS, ART STYLE: CLASSIC draws the plain sprites with one dot per game pixel (kept on this device in ART_KEY).
// Only the drawing changes. ?fine=0 or ?fine=1 in the page's address wins over the setting.
const ART_KEY = "nova.art";
const FINE = (() => {
  const full = Math.max(1, Math.round(CFG.graphics.finePixels) || 1), ask = /[?&]fine=([01])\b/.exec(location.search);
  if (ask) return ask[1] === "1" ? 3 : 1;
  try { if (localStorage.getItem(ART_KEY) === "classic") return 1; } catch (e) {}
  return full;
})();
// retain the save namespace so existing progress carries forward.
// NOVA-dev.js sets NOVA_DEV_SAVE, so its runs and cheats go in a save of their own.
const GAME_ID = window.NOVA_DEV_SAVE ? "meteor-mayhem-dev" : "meteor-mayhem";
const SCORE_KEY = "arcade." + GAME_ID + ".scores";

const cvs = document.getElementById("c");
const fieldCtx = cvs.getContext("2d", { alpha: false });      // nothing shows through the field, so the browser need not blend it
let ctx = fieldCtx;                          // where drawing goes: the field, or the 240 x 256 screen while it is drawn
const uiC = document.createElement("canvas"); // the 240 x 256 screen, drawn here and then scaled onto the field
uiC.width = W * FINE; uiC.height = H * FINE; uiC.fine = cvs.fine = FINE;      // .fine: dots per pixel, for the letters (drawText)
const uiCtx = uiC.getContext("2d");
uiCtx.scale(FINE, FINE);
cvs.width = W * FINE; cvs.height = H * FINE;
fieldCtx.scale(FINE, FINE);
fieldCtx.imageSmoothingEnabled = false; uiCtx.imageSmoothingEnabled = false;
// did anything land on the 240 x 256 screen this frame? In plain flight nothing does, and laying it over the field is skipped
let uiUsed = false;
for (const m of ["fillRect", "strokeRect", "fill", "stroke", "drawImage", "putImageData"]) {
  const f = uiCtx[m];
  uiCtx[m] = function (...a) { uiUsed = true; return f.apply(this, a); };
}

const warned = new Set();
function warnOnce(msg) { if (!warned.has(msg)) { warned.add(msg); try { console.warn("NOVA config: " + msg); } catch (e) {} } }

// the field fills the screen: resize it, keep the base screen centered (game code reacts in onScreenSize)
function setScreenSize(w, h) {
  FW = w; FH = h; PH = FH - TOP; OX = Math.floor((FW - W) / 2); OY = Math.floor((FH - H) / 2);
  US = Math.max(1, Math.floor(Math.min(FW / W, FH / H)));
  UX = Math.floor((FW - W * US) / 2); UY = Math.floor((FH - H * US) / 2);
  cvs.width = FW * FINE; cvs.height = FH * FINE; fieldCtx.scale(FINE, FINE); fieldCtx.imageSmoothingEnabled = false;
  if (typeof onScreenSize === "function") onScreenSize();
}
// a point on the field -> the same point on the 240 x 256 screen
const toBox = (x, y) => ({ x: (x - UX) / US, y: (y - UY) / US });
// The top edge (CFG.topEdge). In Scriptable on an iPad the field starts right under the status bar, beside the
// X and share buttons: HUD_IN is how far (game px) the top row's ends move in to clear them, and HUD_TAP how deep
// Scriptable's button row is. That row keeps every touch that lands on it, all the way across, so the menu and
// speaker buttons sit right under it, below the X and the share button. Both are 0 everywhere else.
let HUD_IN = 0, HUD_TAP = 0;
// where the corner buttons are drawn: how far the middle is from the side of the field, and the top
const cornerBtn = () => HUD_TAP ? { x: Math.round(HUD_IN / 2), y: HUD_TAP + 5 } : { x: 5, y: 0 };
const CORNER_BACK = "rgba(0,0,0,0.6)";     // behind them when they sit over the field, so they show against a bright sun
// is a point on the field on the corner button (right: the speaker, otherwise the menu)?
function onCorner(x, y, right) {
  const d = right ? FW - x : x;
  return y >= -14 && y < (HUD_TAP ? HUD_TAP + 30 : 22) && d >= -14 && d < (HUD_TAP ? HUD_IN : 32);
}
function fieldTop(sT) {
  const E = CFG.topEdge;
  let bar = 0, top = sT;
  if (E && Math.min(window.innerWidth, window.innerHeight) >= E.shortMin) {
    if (location.protocol === "file:") { if (E.barHeight > 0 && sT > E.barHeight) bar = E.barHeight; }
    else if (navigator.standalone && sT > 0) top += E.blur;
  }
  HUD_IN = bar ? Math.ceil(E.buttonWidth / pixelCss()) : 0;
  HUD_TAP = Math.ceil(bar / pixelCss());
  return top - bar;
}
// fit the canvas to the screen, then lay out the touch controller around it
function layoutScreen() {
  fitScreen(cvs, pixelCss(), setScreenSize, W, H, { landFillBottom: true, fine: FINE, top: fieldTop });   // landscape: the field runs under the home bar too   // phones: pixels shrink so the 240 x 256 screens fit whole
  touchLayout();
}
window.addEventListener("resize", layoutScreen);
window.addEventListener("orientationchange", () => setTimeout(layoutScreen, 120));
// Safari (and folding phones) sometimes change the window without a resize event,
// e.g. at launch or when a toolbar comes and goes: the game then sits small in a
// corner, or the page scrolls and the field slides up. These catch most of it,
// and checkScreen() (every half second from the frame loop) catches the rest.
if (window.visualViewport) { visualViewport.addEventListener("resize", layoutScreen); visualViewport.addEventListener("scroll", checkScreen); }
window.addEventListener("pageshow", () => setTimeout(layoutScreen, 50));
document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(layoutScreen, 50); });
let screenCheckAt = 0;
function checkScreen() {
  const vv = window.visualViewport;
  if (window.scrollX || window.scrollY || (vv && (vv.offsetTop || vv.offsetLeft))) window.scrollTo(0, 0);
  if (!screenGeo || window.innerWidth !== screenGeo.vw || window.innerHeight !== screenGeo.vh) layoutScreen();
}
// called every frame; looks at the window twice a second
function screenWatch(now) { if (now - screenCheckAt > 500) { screenCheckAt = now; checkScreen(); } }
