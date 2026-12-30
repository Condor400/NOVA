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
    // b63 (Connor: gems should be one color everywhere and stand out): hot magenta, the one color nothing
    // else on the field uses (aliens are green/amber/white, shots cyan, meteors grey)
    gem: "#ff4fd8",
    // [main, dark, hi, deep] for each hostile (16-bit sprites shade with all four)
    enemy: {
      // b62 the Vetch: these are each caste's CORE color (the shell is shared, VETCH_KEYS in sprites.js).
      // Shooters green, the rammer amber, the commander white. Red is kept for the deadly tell ring only.
      manta:   ["#5dff8a", "#1f9a48", "#c8ffd8", "#0c4420"],
      needle:  ["#eaff5a", "#8a9a1e", "#faffc8", "#3a420a"],
      skimmer: ["#a8ff4a", "#5a9a1e", "#e4ffc0", "#244408"],
      lancer:  ["#ffb03a", "#a8601a", "#ffe0a8", "#4a2808"],
      layer:   ["#f4f0ff", "#a89ad8", "#ffffff", "#3a2e6a"],
      flitter: ["#9dffb0", "#3aa858", "#e0ffe8", "#14441e"],
      boss:    ["#f4f0ff", "#a89ad8", "#ffffff", "#3a2e6a"],   // b76: the Harrow's commander core (white = command, like the Overseer)
      maw:     ["#ff7a3a", "#a8401a", "#ffc8a0", "#561a08"],
      spindle: ["#ffb03a", "#a8601a", "#ffe0a8", "#4a2808"],   // b76: the bonded Spindle's amber pilot core (amber = hunter)
      gyre:    ["#ff9a3a", "#a8541a", "#ffd8b0", "#4a2208"],   // b65: the Gyre alpha (its rim cores and shots)
      bombard: ["#7dffc0", "#2a9a72", "#e0fff2", "#0e4030"],   // the Bombard (its bridge core, torpedoes and exhaust)
      marauder: ["#ffb03a", "#a8601a", "#ffe8c0", "#4a2808"],  // the Marauder (its core, guns and exhaust)
      hauler: ["#ffe45a", "#a88a1e", "#fffad0", "#4a3c08"],    // the Hauler (its core, engines and cable)
      mirage: ["#a8a0ff", "#5a50c0", "#eceaff", "#1e1a50"],    // the Mirage (its core and projectors)
      firebrand: ["#ff7a2a", "#b03a10", "#ffe0a0", "#4a1606"], // the Firebrand (its core and the fire it leaves)
      stalker: ["#ff6a2a", "#a83a12", "#ffc8a0", "#4a1808"],   // b82: the Stalker alpha (amber-red hunter core, its lunge trail)
      mender:  ["#5ff0e0", "#228a84", "#d8fffa", "#0c3a38"],   // b71: the Mender caste (cyan core, its tendrils)
      courier: ["#ff8ae6", "#a83a90", "#ffd4f5", "#4a0e44"],   // the courier: lit by the iridium in its sacs
      relay:   ["#62eaff", "#2a8aa8", "#d8faff", "#0e3c4c"],
      pylon:   ["#ffe066", "#a8902a", "#fff4c0", "#4a3a08"],   // b23: the Spindle's dash pylons (its colors)
    },
    flame: ["player", "#ffffff", "violet"],            // engine flame, hot to cool
  },

  // The palettes: the title screen and menus, then one per act (AREAS.acts picks them by name). Meteors shade between
  // rockHi, rock, rockLo and crater (the in-between tones are mixed from these): dark grey with a faint tint, so aliens stand out.
  // nebula: the two colors of the clouds behind the act; keep them dark so shots stay easy to see
  // gem: one hot magenta everywhere (PALETTE.colors.gem names it for code that has no palette)
  palettes: [
    { rock:"#4a4d53", rockHi:"#8d9198", rockLo:"#26282d", crater:"#121316", pl:"#e8faff", plHi:"#55eaff", star:"#648cff", gem:"#ff4fd8", hud:"#62eaff", flit:"#b58aff", manta:"#9a8cff", nebula:["#14264e", "#241a52"] },
    { name: "act1", rock:"#524b46", rockHi:"#968c82", rockLo:"#2b2724", crater:"#151211", pl:"#fff6e8", plHi:"#ffcf5a", star:"#c89a5a", gem:"#ff4fd8", hud:"#ffc06a", flit:"#ff9a6a", manta:"#ffb05a", nebula:["#3a1c0a", "#3a0f14"] },
    { name: "act2", rock:"#454e54", rockHi:"#86949c", rockLo:"#23292d", crater:"#101417", pl:"#eaffff", plHi:"#6fffe0", star:"#5ab4e0", gem:"#ff4fd8", hud:"#72e4f4", flit:"#72cfff", manta:"#68dfff", nebula:["#0a2c44", "#0c3a3a"] },
    { name: "act3", rock:"#4b4851", rockHi:"#8f8b98", rockLo:"#27252c", crater:"#121115", pl:"#f6eaff", plHi:"#c86cff", star:"#8a5ad8", gem:"#ff4fd8", hud:"#c49aff", flit:"#ff79d8", manta:"#e08aff", nebula:["#1c0e38", "#08060f"] },
    { name: "ember", rock:"#524545", rockHi:"#968482", rockLo:"#2b2323", crater:"#151010", pl:"#fff0ea", plHi:"#ff9a5a", star:"#c86a5a", gem:"#ff4fd8", hud:"#ff9a7a", flit:"#ffb06a", manta:"#ffa04a", nebula:["#420c12", "#2a0818"] },
    { name: "nova", rock:"#474a56", rockHi:"#898ea0", rockLo:"#24262f", crater:"#101117", pl:"#f2f4ff", plHi:"#ffd98a", star:"#6a8ae0", gem:"#ff4fd8", hud:"#9fbcff", flit:"#b09aff", manta:"#8fb4ff", nebula:["#101c4c", "#24103c"] },
    { name: "white", rock:"#4e4d4a", rockHi:"#9a9890", rockLo:"#292826", crater:"#131312", pl:"#ffffff", plHi:"#ffe9a8", star:"#d8cfb0", gem:"#ff4fd8", hud:"#ffe6a8", flit:"#ffb88a", manta:"#ffd07a", nebula:["#33291a", "#1c2438"] },
  ],
  // how rich the nebula is in each wave of an act, the boss's last (1 = the colors above)
  actDepth: [0.7, 0.85, 1, 1.12, 1.25],

  // the ore-rich fast meteor: each one takes one of these at random, never the same twice in a row. Its trail runs
  // from the first color at the head to the last at the tail; the 3rd and 4th also color its halo, sparks and burst.
  // Keep clear of alien green, danger red and iridium's magenta.
  oreMeteors: [
    ["#ffffff", "#c8f6ff", "#7fe0ff", "#3fa8ff", "#2a6cff"],   // blue
    ["#ffffff", "#e6d8ff", "#bc96ff", "#9360ff", "#6a34f0"],   // violet
    ["#ffffff", "#c4fff4", "#52f0dc", "#14c4b8", "#0a8c98"],   // teal
    ["#ffffff", "#fff2b8", "#ffd84a", "#f0ac1c", "#b87a10"],   // gold
    ["#ffffff", "#c4fff4", "#52f0dc", "#9360ff", "#4a5cff"],   // aurora: teal into violet and blue
    ["#ffffff", "#fff2b8", "#ffd84a", "#b478ff", "#5a4cff"],   // twilight: gold into violet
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
    N: "#ffe08a",        // gun muzzle (b80: shots leave from these pixels)
  },
};
