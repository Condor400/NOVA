"use strict";
/* =====================================================================
   NOVA: THE DATA CHECK
   ---------------------------------------------------------------------
   Loads before every other data file. It makes NOVA_CONFIG, which the
   files in data/config/ fill, and novaDataCheck(), which a page calls
   after its data files. If one of them has a typo, a message names it and
   nothing is saved, so a half-loaded game can't touch your progress.
   A new data file needs a line in NOVA_DATA.
   ===================================================================== */
const NOVA_CONFIG = {};

// what each file (in data/) must have made. A mistake in it is an error here, or a text that says what is wrong
const NOVA_DATA = {
	"config/stats.js": () => !!NOVA_CONFIG.stats,
	"config/ships.js": () => !!NOVA_CONFIG.ships,
	"config/weapons.js": () => !!NOVA_CONFIG.weapons,
	"config/weapon-effects.js": () => !!NOVA_CONFIG.looks,
	"config/abilities.js": () => !!NOVA_CONFIG.abilities,
	"config/game.js": () => !!NOVA_CONFIG.pixelScale,
	"config/text.js": () => {
		if (!NOVA_CONFIG.shipIds) return false;
		const s = NOVA_CONFIG.ships.find(h => !NOVA_CONFIG.shipIds[h.name]);
		return !s || "The ship " + s.name + " (ships.js) has no entry in shipIds.";
	},
	"palette.js": () => !!PALETTE,
	"sprites.js": () => !!(SPRITES && ICONS && ABILITY_ART && MISSILE_ART),
	"sprites-fine.js": () => !!FINE_SPRITES,
	"sounds.js": () => !!(SOUNDS && SOUND_EVENTS && MUSIC),
	"config/enemies.js": () => !!ENEMY_DATA,
	"config/levels.js": () => !!LEVELS,
	"config/areas.js": () => !!AREAS,
	"config/pilot.js": () => !!PILOT,
	"config/salvage.js": () => !!SALVAGE,
	"shipyard.js": () => !!SHIPYARD,
	"config/parts.js": () => !!SHIP_PARTS,
	"parts-art.js": () => {
		const ids = Object.values(SHIP_PARTS.parts).flat().map(p => p.id), lost = Object.keys(PART_ART).find(id => !ids.includes(id));
		return !lost || "It has art for " + lost + ", but config/parts.js has no part with that id.";
	},
	"config/allies.js": () => !!ALLIES
};

// Where the browser says each error is. Opened as a file (Scriptable), a page isn't told, so there the message only names the file
const novaDataErrors = [];
window.addEventListener("error", e => {
	if (e.filename && e.lineno) novaDataErrors.push({ file: e.filename.split(/[?#]/)[0], line: e.lineno, msg: String(e.message).replace(/^Uncaught /, "") });
});

// true when every data file this page loads is fine. Only the first broken one is named: it can break the ones after it
function novaDataCheck() {
	for (const tag of document.querySelectorAll("script[src]")) {
		const file = (/(?:^|\/)data\/([^?#]+)/.exec(tag.getAttribute("src")) || [])[1];
		if (!NOVA_DATA[file]) continue;
		let ok = false;
		try { ok = NOVA_DATA[file](); } catch (e) {}
		if (ok === true) continue;
		const at = novaDataErrors.find(e => e.file.endsWith("/data/" + file));
		novaDataStop("data/" + file, ok || (at ? "Line " + at.line + ": " + at.msg : ""));
		return false;
	}
	return true;
}

function novaDataStop(file, why) {
	for (const k of ["setItem", "removeItem", "clear"]) {
		try { Object.defineProperty(Storage.prototype, k, { value: () => {}, writable: false, configurable: false }); } catch (e) {}
	}
	window.requestAnimationFrame = () => 0;            // the game loop never starts
	const box = document.createElement("div");
	box.id = "novaDataError";
	box.style.cssText = "position:fixed;inset:0;z-index:40;box-sizing:border-box;overflow:auto;background:#07060f;color:#fff;font:17px/1.5 Menlo,monospace;" +
		"padding:calc(32px + env(safe-area-inset-top)) 28px 32px;white-space:pre-wrap;overflow-wrap:anywhere";
	const line = (text, css) => { const d = document.createElement("div"); d.textContent = text; d.style.cssText = css; box.append(d); };
	line("NOVA can't start: there is a mistake in", "color:#a3a1c0");
	line(file, "color:#ffd23a;font-size:24px;font-weight:bold;margin:6px 0 18px");
	if (why) line(why, "color:#ff8a8a;margin-bottom:18px");
	line("It is often a missing comma, quote or bracket in the last thing you changed, or just above it. If you changed nothing, the file may not have finished downloading." +
		"\n\nYour progress is safe. Fix the file, then open NOVA again.", "");
	document.body.append(box);
}
