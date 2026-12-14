"use strict";
/* =====================================================================
   NOVA ENGINE — SOUND
   Plays NOVA's sounds by name (data/sounds.js) through shared/audio.js,
   and gives every ship its own sounds.
   ===================================================================== */
// play a sound from the library (SOUNDS) or a game event (SOUND_EVENTS), both in
// data/sounds.js. pitch scales every frequency, volMul every volume.
function playSound(name, pitch = 1, volMul = 1) {
  if (!actx || muted || !name) return;
  const notes = SOUNDS[name] || SOUNDS[SOUND_EVENTS[name]];
  if (!notes) { warnOnce("unknown sound '" + name + "'"); return; }
  playNotes(notes, pitch, volMul);
}
const sfx = {};                                  // sfx.boss() etc.: every game event and every library sound
for (const k of Object.keys(SOUNDS).concat(Object.keys(SOUND_EVENTS))) sfx[k] = () => playSound(k);
for (const k in SOUND_EVENTS) if (!SOUNDS[SOUND_EVENTS[k]]) warnOnce("sound event " + k + " plays unknown sound '" + SOUND_EVENTS[k] + "'");

// ----- ship sounds: each ship names its sounds (NOVA_CONFIG.ships[].sounds) -----
// slots: fire, thrust, boost, hit, death, ability. Missing slots use SHIP_SOUND_DEFAULTS.
// Changes made on the fly (setShipSound) are kept on this device.
const SHIP_SOUND_KEY = "arcade." + GAME_ID + ".shipSounds";
function shipSoundName(slot, hull, fallback) {
  const own = hull && hull.sounds && hull.sounds[slot];
  return own || fallback || SHIP_SOUND_DEFAULTS[slot] || null;
}
function shipSfx(slot, fallback, pitch, volMul) { playSound(shipSoundName(slot, hullNow(), fallback), pitch, volMul); }
function loadShipSounds() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SHIP_SOUND_KEY) || "{}") || {}; } catch (e) {}
  for (const h of CFG.ships) {
    if (!h.baseSounds) h.baseSounds = Object.assign({}, h.sounds);   // the config's own sounds, for RESET
    h.sounds = Object.assign({}, h.baseSounds, saved[h.id]);
    for (const slot in h.sounds) if (h.sounds[slot] && !SOUNDS[h.sounds[slot]]) {
      warnOnce("ship " + h.name + " has unknown " + slot + " sound '" + h.sounds[slot] + "'"); delete h.sounds[slot];
    }
  }
}
// setShipSound("hull_dart", "fire", "railgun"): change one ship's sound now and remember it.
// name null puts the ship's own config sound back next time the game loads.
window.setShipSound = (shipId, slot, name) => {
  const h = CFG.ships.find(x => x.id === shipId);
  if (!h || !(slot in SHIP_SOUND_DEFAULTS) || (name != null && !SOUNDS[name])) return false;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SHIP_SOUND_KEY) || "{}") || {}; } catch (e) {}
  saved[shipId] = Object.assign({}, saved[shipId], { [slot]: name || undefined });
  try { localStorage.setItem(SHIP_SOUND_KEY, JSON.stringify(saved)); } catch (e) {}
  if (name) h.sounds[slot] = name; else if (h.baseSounds[slot]) h.sounds[slot] = h.baseSounds[slot]; else delete h.sounds[slot];
  playSound(name);
  return true;
};
loadShipSounds();
// resetShipSounds(): forget every on-the-fly change and put the config's sounds back
window.resetShipSounds = () => { try { localStorage.removeItem(SHIP_SOUND_KEY); } catch (e) {} loadShipSounds(); };
window.soundNames = () => Object.keys(SOUNDS);
