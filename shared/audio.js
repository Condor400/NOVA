"use strict";
/* =====================================================================
   Retro Arcade: audio shared by every game. Web Audio chiptune blips:
   tone() and noise() play one note, playNotes() plays a sound written
   as a list of notes (see a game's sounds file). Muting is shared by
   every game (arcade.muted). Browsers only allow sound after a tap, so
   call unlockAudio() from a touch handler.
   ===================================================================== */
let actx = null, muted = false, noiseBuf = null;
// Voice cap: at most AUDIO_MAX_VOICES sounds play at once (a game can set it lower or higher).
// A sound is everything one playNotes() call starts, with all its parts, or one lone tone() or noise().
// A big chain of explosions used to start dozens of oscillators together, which crackles on iOS.
// When full, the sound that ends soonest is faded out fast (5 ms), all its parts together, to make room.
let AUDIO_MAX_VOICES = 16;
let voices = [];                                 // { end, parts: [{ end, g, src }] } for every sound still playing or waiting to
let voiceGrab = null;                            // while set (playNotes), new notes join this sound instead of making their own
function voiceRoom() {
  const now = actx.currentTime;
  voices = voices.filter(v => v.end > now);
  while (voices.length >= AUDIO_MAX_VOICES) {
    let k = 0;
    for (let i = 1; i < voices.length; i++) if (voices[i].end < voices[k].end) k = i;
    for (const p of voices.splice(k, 1)[0].parts) {
      try { p.g.gain.cancelScheduledValues(now); p.g.gain.setTargetAtTime(0, now, 0.005); p.src.stop(now + 0.03); } catch (e) {}
    }
  }
}
function voiceTake(t, end, g, src) {
  const part = { end, g, src };
  if (voiceGrab) { voiceGrab.parts.push(part); voiceGrab.end = Math.max(voiceGrab.end, end); return; }
  voiceRoom();
  voices.push({ end, parts: [part] });
}
try { muted = localStorage.getItem("arcade.muted") === "1"; } catch (e) {}
function unlockAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
  } catch (e) {}
}
function tone(freq, dur, type = "square", vol = 0.05, slideTo = null, delay = 0) {
  if (!actx || muted) return;
  const t = actx.currentTime + delay;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(actx.destination);
  voiceTake(t, t + dur + 0.02, g, o);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.12, freq = 2000, delay = 0) {
  if (!actx || muted) return;
  if (!noiseBuf) {
    noiseBuf = actx.createBuffer(1, Math.floor(actx.sampleRate * 0.6), actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = actx.currentTime + delay;
  const src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = noiseBuf; f.type = "lowpass"; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(actx.destination);
  voiceTake(t, t + dur, g, src);
  src.start(t); src.stop(t + dur);
}
// play a list of notes together: { tone, dur, wave, vol, slide, at },
// { noise, vol, filter, at } or { arp: [Hz...], dur, wave, vol, step, slide, at }.
// pitch scales every frequency, volMul every volume.
// Returns the notes it started, so the sound can be cut short with stopNotes().
function playNotes(notes, pitch = 1, volMul = 1) {
  if (!actx || muted || !notes) return null;
  voiceRoom();
  const grab = voiceGrab = { end: 0, parts: [] };
  try { playNoteList(notes, pitch, volMul); } finally { voiceGrab = null; }
  if (grab.parts.length) voices.push(grab);
  return grab.parts;
}
// fade out (time constant in seconds) the notes that playNotes() started; notes still waiting to start stay silent
function stopNotes(list, fade = 0.012) {
  if (!actx || !list) return;
  const now = actx.currentTime;
  for (const v of list) {
    if (v.end <= now) continue;
    try { v.g.gain.cancelScheduledValues(now); v.g.gain.setTargetAtTime(0, now, fade); v.src.stop(now + fade * 5); } catch (e) {}
  }
}
function playNoteList(notes, pitch, volMul) {
  for (const n of notes) {
    const at = n.at || 0, vol = (n.vol != null ? n.vol : 0.05) * volMul;
    if (n.noise != null) noise(n.noise, vol, n.filter || 2000, at);
    else if (n.arp) n.arp.forEach((f, i) => tone(f * pitch, n.dur, n.wave || "square", vol, n.slide ? f * pitch * n.slide : null, at + i * (n.step || 0)));
    else tone(n.tone * pitch, n.dur, n.wave || "square", vol, n.slide ? n.slide * pitch : null, at);
  }
}
// a short square blip for menus and buttons
function beep(freq, dur = 0.06) { tone(freq, dur, "square", 0.04); }
function toggleMute() {
  muted = !muted;
  try { localStorage.setItem("arcade.muted", muted ? "1" : "0"); } catch (e) {}
}
// iOS keeps audio locked until a touch ends: unlock on every tap
window.addEventListener("pointerdown", unlockAudio, true);
window.addEventListener("touchend", unlockAudio, true);
