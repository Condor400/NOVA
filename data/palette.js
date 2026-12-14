"use strict";
/* =====================================================================
   NOVA — COLORS AND PALETTES
   ---------------------------------------------------------------------
   A sprite or config color can be:
     "#rrggbb"            a fixed color
     "player", "violet"   PALETTE.colors.player / .violet
     "pal.<key>"          a key of the current sector palette (changes by wave)
     "enemy.<id>"         that hostile's main color; add .hi, .dark or .deep
                          for its light, shadow and deepest shade
   ===================================================================== */
const PALETTE = {
  colors: {
    player: "#62eaff",                                 // NOVA cyan: ship accents, shots, sparks, orbiters
    violet: "#a58cff",
    // [main, dark, hi, deep] for each hostile (16-bit sprites shade with all four)
    enemy: {
      manta:   ["#ff63c8", "#a52d86", "#ffb8e8", "#561248"],
      needle:  ["#b7ff62", "#548d26", "#e8ffbc", "#24420e"],
      skimmer: ["#5dffbf", "#228c70", "#c4ffe9", "#0d4438"],
      lancer:  ["#6d91ff", "#334eaa", "#c2d2ff", "#18245e"],
      layer:   ["#d5e5f5", "#71869c", "#ffffff", "#36425a"],
      flitter: ["#d28cff", "#7445b0", "#f2d8ff", "#382064"],
      boss:    ["#ff557c", "#a52649", "#ffb4c6", "#561026"],
    },
    flame: ["player", "#ffffff", "violet"],            // engine flame, hot to cool
  },

  // sector palettes, cycled by wave. Meteors shade between rockHi, rock,
  // rockLo and crater (the in-between tones are mixed from these).
  palettes: [
    { rock:"#38536b", rockHi:"#8cb9d4", rockLo:"#172b42", crater:"#0b1727", pl:"#e8faff", plHi:"#55eaff", star:"#648cff", gem:"#6ffff0", hud:"#62eaff", flit:"#b58aff", manta:"#9a8cff" },
    { rock:"#493f72", rockHi:"#a99bdf", rockLo:"#211b3d", crater:"#100d25", pl:"#f0eaff", plHi:"#a58cff", gem:"#70f5ff", hud:"#b69aff", flit:"#ff79d8", manta:"#c28aff" },
    { rock:"#315d68", rockHi:"#83d2d0", rockLo:"#15333e", crater:"#091e29", pl:"#eaffff", plHi:"#6fffe0", gem:"#9dfff2", hud:"#72f4e8", flit:"#72cfff", manta:"#68dfff" },
  ],

  // the letters in every ship sprite (SPRITES, ship_*), light to dark
  shipColors: {
    W: "#ffffff",        // white: the brightest edge
    A: "#e8faff",        // hull, lit side
    M: "#a9c0d6",        // hull, middle tone
    D: "#62798f",        // hull, shadow side
    K: "#2c3a52",        // hull, deepest shade and seams
    C: "player",         // NOVA cyan accent
    c: "#2a8fb8",        // cyan accent in shadow
    G: "#1f5a96",        // canopy glass
    B: "violet",         // violet trim
    b: "#5c45b4",        // violet trim in shadow
    E: "#ffb04a",        // engine glow
  },
};
