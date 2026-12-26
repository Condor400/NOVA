"use strict";
/* NOVA asset viewer: stand-ins for the game globals that engine/render.js,
   engine/sound.js and game/draw.js read (the real ones live in
   engine/screen.js and game/core.js, which need the game screen and loop). */
const CFG = NOVA_CONFIG;
const GAME_ID = "meteor-mayhem";
const SHIPS = CFG.ships, WEAPONS = CFG.weapons, LOOKS = CFG.looks;
let FINE = Math.max(1, Math.round(CFG.graphics.finePixels) || 1);   // dots per game pixel, as in the game; the viewer's ART button sets it to 1 (normal art) and back
let viewPal = null;               // the sector palette picked in the viewer
const pal = () => viewPal || PALETTES[0];
const TOP = 0;                    // no HUD row in the viewer
let FW = 64, FH = 64, PH = 64;    // the size of whatever is being drawn (pixRing wraps on these)
let ctx = null;                   // the canvas the game's draw functions draw on
let time = 0;                     // seconds, for the animated shot styles
let hivePulse = 0;                // the hive's beat glow (game/enemies.js); the Gyre's dome flashes on it
const warned = new Set();
function warnOnce(msg) { if (!warned.has(msg)) { warned.add(msg); try { console.warn("NOVA config: " + msg); } catch (e) {} } }
function hullNow() { return SHIPS[0]; }
