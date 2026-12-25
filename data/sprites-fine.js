"use strict";
/* =====================================================================
   NOVA — FINE SPRITES
   ---------------------------------------------------------------------
   The same sprites with 3 x 3 dots for every pixel, drawn instead of the
   ones in sprites.js when the field is fine (CFG.graphics.finePixels 3, or
   ?fine=1 in the page's address). A sprite without fine art keeps its
   normal look, so they can be added one at a time.

   The name is the one in SPRITES, and the grid is exactly 3 times as wide
   and tall (9x9 becomes 27x27). The hitbox, engine nozzles, gun muzzles
   and wing racks still come from the normal sprite, so keep the shapes
   alike. Each sprite brings its own colors ("player" and "violet" work).
   ===================================================================== */
const FINE_SPRITES = {

	ship_sparrowCompact: {
		rows: [ // SPARROW
			"............113............",
			"............113............",
			"............123............",
			"...........21234...........",
			"...........12243...........",
			"...........12243...........",
			"..........2122434..........",
			"..........1223443..........",
			"..........12cCd43..........",
			"..........12cCd43..........",
			".........212cCd434.........",
			".........122cCd443.........",
			".........124cCd543.........",
			"........2124cCd5434........",
			".......21245dde65434.......",
			"......2v23456e76554V4......",
			".....2vV23456676554wV4.....",
			"....1vVV23458896554wwV3....",
			"...1vVVw23458896554bwwV3...",
			"..1vVVwb34568897655xbwwV3..",
			".1vVVwwb34567787655xbbwwV3.",
			"1vVVwwbb34567887655xxbbwwV3",
			"1VVwwbb8.456788765.9xxbbww3",
			"1Vwbb88..457879865..99xxbw3",
			"3wb8......5786986......9xb5",
			"5b8.......87pOp89.......9x6",
			"68.........8pOp9.........97"
		],
		colors: {
			1: "#ffffff", 2: "#e8faff", 3: "#cbdcea", 4: "#a9c0d6", 5: "#869db4", 6: "#62798f", 7: "#465a72", 8: "#2c3a52", 9: "#1c273b", // hull, light to dark
			c: "#c8f8ff", C: "player", d: "#2a8fb8", e: "#1f5a96", // canopy
			v: "#cdbfff", V: "violet", w: "#7d68d6", b: "#5c45b4", x: "#3e2d85", // wing trim
			O: "#ffb04a", p: "#d9702a" // engine
		}
	},
};
