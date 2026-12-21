"use strict";
/* =====================================================================
   NOVA ENGINE — SOUND
   Plays NOVA's sounds by name (data/sounds.js) through shared/audio.js,
   and gives every ship its own sounds.
   ===================================================================== */
// play a sound from the library (SOUNDS) or a game event (SOUND_EVENTS), both in
// data/sounds.js. pitch scales every frequency, volMul every volume.
// The same sound started again within SOUND_REPEAT_GAP seconds is skipped: ten meteors breaking
// in one frame play one crack, not ten stacked copies (louder, clipping, and ten times the voices).
const SOUND_REPEAT_GAP = 0.03, soundLast = {};
// Returns the notes it started (or null), for stopNotes() or shotSound().
function playSound(name, pitch = 1, volMul = 1) {
  if (!actx || muted || !name) return null;
  const now = performance.now() / 1000;
  if (now - (soundLast[name] ?? -1) < SOUND_REPEAT_GAP) return null;
  soundLast[name] = now;
  const notes = SOUNDS[name] || SOUNDS[SOUND_EVENTS[name]];
  if (!notes) { warnOnce("unknown sound '" + name + "'"); return null; }
  return playNotes(notes, pitch, volMul);
}
// Dec 2026 (Connor): a shot's sound ends with the shot. shotSound(notes, shots) ties a fire sound to the
// shots fired with it; when the last of them is gone (it hit something, was used up or ran out)
// shotGone() fades the rest of the sound out fast instead of letting it ring on.
// Only long sounds are cut (Connor, Dec 21 2026): a fire sound shorter than SHOT_SOUND_CUT_MIN seconds
// always plays out, so quick blips keep their full snap; longer ones (like laser2) end with the shot.
const SHOT_SOUND_CUT_MIN = 0.3;
function shotSound(notes, list) {
  if (!notes || !notes.length || !list.length) return;
  let end = 0;
  for (const p of notes) end = Math.max(end, p.end);
  if (end - actx.currentTime < SHOT_SOUND_CUT_MIN) return;
  const snd = { notes, n: list.length };
  for (const s of list) s.snd = snd;
}
function shotGone(s) {
  const snd = s.snd;
  if (!snd) return;
  s.snd = null;
  if (--snd.n <= 0) stopNotes(snd.notes);
}
// the live shots of a list; the sound of every shot that is gone stops with it
function shotsLive(list) {
  const out = [];
  for (const s of list) { if (s.life > 0) out.push(s); else if (s.snd) shotGone(s); }
  return out;
}
const sfx = {};                                  // sfx.boss() etc.: every game event and every library sound
for (const k of Object.keys(SOUNDS).concat(Object.keys(SOUND_EVENTS))) sfx[k] = () => playSound(k);
for (const k in SOUND_EVENTS) if (!SOUNDS[SOUND_EVENTS[k]]) warnOnce("sound event " + k + " plays unknown sound '" + SOUND_EVENTS[k] + "'");

// ----- ship sounds: from the ship's hull class and weapon (see data/sounds.js) -----
// slots: fire, thrust, boost, hit, death, ability. ability: null = the ability's own sound.
function shipSoundName(slot, hull, fallback) {
  let own = null;
  if (hull) {
    if (slot === "fire") { const w = CFG.weapons[hull.weapon]; own = w && w.sound; }
    else own = (HULL_SOUNDS[hull.hull] || {})[slot];
  }
  return own || fallback || SHIP_SOUND_DEFAULTS[slot] || null;
}
function shipSfx(slot, fallback, pitch, volMul) { return playSound(shipSoundName(slot, hullNow(), fallback), pitch, volMul); }
// check the config's names once
for (const [id, w] of Object.entries(CFG.weapons)) if (w.sound && !SOUNDS[w.sound]) warnOnce("weapon " + id + " has unknown sound '" + w.sound + "'");
for (const [id, set] of Object.entries(HULL_SOUNDS)) for (const slot in set) if (set[slot] && !SOUNDS[set[slot]]) warnOnce("hull " + id + " has unknown " + slot + " sound '" + set[slot] + "'");
for (const h of CFG.ships) if (h.hull && !HULL_SOUNDS[h.hull]) warnOnce("ship " + h.name + " has unknown hull '" + h.hull + "'");
try { localStorage.removeItem("arcade." + GAME_ID + ".shipSounds"); } catch (e) {}   // picks from the old SOUNDS page no longer apply
