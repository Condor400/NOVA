"use strict";
/* =====================================================================
   NOVA DATA: THE SHIPYARD (Hangar, SHIPYARD tab)
   Paint jobs, color swatches, trims and mastery stripes. The page itself
   and the painting are in game/shipyard.js. Paint never changes stats.
   ===================================================================== */
const SHIPYARD = {

	// Ships you can paint: yours by hull id, the allies (ally: true) by the sprite their entry in "abilities" (data/config/abilities.js)
	// is drawn with. An ally keeps one look whichever ship it flies with. stock: its normal colors, when they are not the
	// first paint job; they stand in for the job named in stockJob. The numbers say where trim and stripes go on the ship's fine art
	// (data/sprites-fine.js), in dots; "out" is dots out from the center line.
	ships: {
		hull_sparrow: {
			edge: [[6, 13], [13, 21]],  // the wing's front edge, as [out, row] points
			wing: [6, 13],              // the wing starts and ends this far out
			tip: 10,                    // WINGTIPS trim starts this far out
			tail: 21,                   // TAIL trim starts at this row
			wingStripes: [2, 6],        // stripes 1 and 2: rows behind the wing's front edge
			noseStripe: [4, 3],         // stripe 3: [row, how far out it reaches]
			tailStripe: [21, 4]         // stripe 4: the same, round the engine
		},
		hull_condor: {
			edge: [[8, 17], [19, 28]], wing: [9, 19], tip: 15, tail: 32,
			wingStripes: [3, 8], noseStripe: [6, 4], tailStripe: [28, 5]
		},
		ship_wingman: {
			ally: true, name: "WINGMAN",
			stock: { hull: "#8fd4a4", glow: "#2ab86a", trim: "#5dff8a", glass: "#1f6a46", engine: "#ffb04a" }, stockJob: "ESCORT",
			edge: [[5, 10], [10, 15], [13, 19]], wing: [6, 13], tip: 10, tail: 20,
			wingStripes: [2, 6], noseStripe: [6, 3], tailStripe: [18, 4]
		},
		ship_gunship: {
			ally: true, name: "GUNSHIP",
			edge: [[8, 20], [15, 23], [25, 34]], wing: [10, 25], tip: 19, tail: 38,
			wingStripes: [4, 9], noseStripe: [5, 3], tailStripe: [39, 7]
		}
	},

	// the mastery levels that each add a stripe (an ally gets one with each of its ranks, data/config/allies.js)
	stripesAt: [3, 5, 7, 10],
	stripeColors: [                 // lowest to highest; mastery: the ship mastery level that unlocks it (none: always open); on an ally, the rank with that stripe
		{ id: "bronze", name: "BRONZE", color: "#d08a4a" },
		{ id: "silver", name: "SILVER", color: "#c8d4e4" },
		{ id: "gold", name: "GOLD", color: "#ffd23a" },
		{ id: "platinum", name: "PLATINUM", color: "#f4f8ff" },
		{ id: "purple", name: "NOVA PURPLE", color: "#a58cff", mastery: 7 },
		{ id: "blue", name: "NOVA BLUE", color: "#62eaff", mastery: 10 }
	],
	stripeStart: "gold",

	trims: [
		{ id: "none", name: "NO TRIM" },
		{ id: "tips", name: "WINGTIPS" },
		{ id: "edge", name: "EDGE" },
		{ id: "tail", name: "TAIL" },
		{ id: "wings", name: "WINGS" }
	],

	// The five colors of a paint job. The hull is one solid color; the trim color shows only with a trim.
	// The first job is the ship's normal look.
	slots: [
		{ id: "hull", name: "HULL" },
		{ id: "glow", name: "GLOW" },
		{ id: "trim", name: "TRIM" },
		{ id: "glass", name: "CANOPY" },
		{ id: "engine", name: "ENGINE" }
	],
	jobs: [
		{ name: "FLEET", paint: { hull: "#a9c0d6", glow: "#62eaff", trim: "#a58cff", glass: "#1f5a96", engine: "#ffb04a" } },
		{ name: "VIOLET WING", paint: { hull: "#b9aee6", glow: "#a58cff", trim: "#7c5cff", glass: "#3d2a8c", engine: "#c69cff" } },
		{ name: "BLUE WING", paint: { hull: "#9fbcf0", glow: "#4f8dff", trim: "#2f62e0", glass: "#123a9c", engine: "#62eaff" } },
		{ name: "AMETHYST", paint: { hull: "#8f7ad8", glow: "#62eaff", trim: "#4a2fa8", glass: "#2a1a6a", engine: "#ffb04a" } },
		{ name: "ROYAL", paint: { hull: "#6a4fd0", glow: "#c8b8ff", trim: "#62eaff", glass: "#1c1250", engine: "#ff9cf0" } },
		{ name: "COBALT", paint: { hull: "#4f7fe0", glow: "#62eaff", trim: "#a58cff", glass: "#10265e", engine: "#ffb04a" } },
		{ name: "MIDNIGHT", paint: { hull: "#3f55a8", glow: "#a58cff", trim: "#62eaff", glass: "#0e1740", engine: "#62eaff" } },
		{ name: "FROST", paint: { hull: "#dbe6f4", glow: "#4f8dff", trim: "#a58cff", glass: "#1f5a96", engine: "#62eaff" } },
		{ name: "ESCORT", paint: { hull: "#8fd4a4", glow: "#5dff8a", trim: "#2ab86a", glass: "#1f6a46", engine: "#ffb04a" } },
		{ name: "REDLINE", paint: { hull: "#d9554c", glow: "#ffe08a", trim: "#ffffff", glass: "#3a1f3d", engine: "#ffb04a" } },
		{ name: "NIGHT OPS", paint: { hull: "#56607f", glow: "#ff5a6e", trim: "#8a94b8", glass: "#141a33", engine: "#ff7a3a" } },
		{ name: "VETCH HIDE", paint: { hull: "#8c6cdc", glow: "#5dff8a", trim: "#ffb03a", glass: "#2f2262", engine: "#9dffb0" } },
		{ name: "SOLAR", paint: { hull: "#e8b23c", glow: "#ffffff", trim: "#ff7a3a", glass: "#5a2c14", engine: "#ffe08a" } },
		{ name: "ICE", paint: { hull: "#7fb8ea", glow: "#ffffff", trim: "#62eaff", glass: "#124a80", engine: "#c8f6ff" } },
		{ name: "GEM", paint: { hull: "#e27ac8", glow: "#ffffff", trim: "#ff4fd8", glass: "#5c1252", engine: "#ffd4f5" } }
	],

	// hull colors with their own nine tones, light to dark (any other hull color gets its tones worked out)
	hullTones: {
		"#8fd4a4": ["#ffffff", "#e2ffe8", "#b8ecc6", "#8fd4a4", "#6cb384", "#4c8a62", "#36684a", "#24402e", "#16291d"],
		"#b9aee6": ["#ffffff", "#efebfb", "#d4cdf0", "#b9aee6", "#9890c4", "#726f9e", "#54557f", "#393c63", "#22243f"]
	},

	// COLORS page: eight families of eight shades
	swatches: [
		["#ffffff", "#dbe6f4", "#a9c0d6", "#8a94b8", "#56607f", "#3a4562", "#232c45", "#141a33"], // greys
		["#ffc4bc", "#ff8a80", "#ff5a6e", "#d9554c", "#b8322f", "#8a2028", "#5e1a2c", "#3a1f3d"], // reds
		["#ffe08a", "#ffd23a", "#e8b23c", "#ffb04a", "#ff7a3a", "#c8562a", "#8a3a1c", "#5a2c14"], // golds and oranges
		["#e2ffe8", "#9dffb0", "#5dff8a", "#8fd4a4", "#2ab86a", "#1f8a50", "#1f6a46", "#14402c"], // greens
		["#c8f6ff", "#8ff0ff", "#62eaff", "#2ec4d8", "#2a8fb8", "#1c6a88", "#124a60", "#0c3040"], // cyans
		["#9fbcf0", "#7fb8ea", "#4f8dff", "#4f7fe0", "#2f62e0", "#1f5a96", "#123a9c", "#10265e"], // blues
		["#c8b8ff", "#a58cff", "#b9aee6", "#8c6cdc", "#7c5cff", "#6a4fd0", "#4a2fa8", "#2a1a6a"], // violets
		["#ffd4f5", "#ff9cf0", "#ff4fd8", "#e27ac8", "#c23a9c", "#96287a", "#5c1252", "#3a1038"]  // pinks
	]
};
