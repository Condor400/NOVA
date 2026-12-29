"use strict";
/* NOVA asset viewer: the SOUND MAKER (top of the SOUNDS tab).
   Build a sound out of notes in the same format as data/sounds.js
   ({ tone, dur, wave, vol, slide, at }, { noise, vol, filter, at },
   { arp: [Hz...], dur, wave, vol, step, slide, at }, plus the EFFECTS listed at
   the top of data/sounds.js: vibrato, tremolo, envelope, FM, chorus, pulse
   width, filter sweep, echo, crush), hear it, and keep it:
   - SAVE keeps it in MY SOUNDS on this device (localStorage "nova.dev.mysounds").
   - COPY CODE copies the line for data/sounds.js.
   - ADD TO GAME (in Scriptable, through NOVA-assets.js) writes the line into
     SOUNDS in data/sounds.js: it replaces a sound of the same name, or goes in a
     "my sounds" section at the end. The old file is backed up first.
   START FROM makes a new random sound of a kind; EDIT on any sound in the tab
   loads it here. viewer.js calls novaSoundMaker.mount() from renderSounds(). */
window.novaSoundMaker = (function () {
  const DRAFT = "nova.dev.soundmaker", MINE = "nova.dev.mysounds";
  const WAVES = ["square", "pulse", "triangle", "sawtooth", "sine"];
  const WAVE_COL = { square: "#62eaff", pulse: "#ff7fb0", triangle: "#9dff8a", sawtooth: "#ffb05a", sine: "#d79bff" };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const r = (a, b) => a + Math.random() * (b - a);
  const ri = (a, b) => Math.round(r(a, b));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const copy = o => JSON.parse(JSON.stringify(o));

  let mine = load(MINE, {});
  let cur = load(DRAFT, null) || { name: "mySound1", notes: [{ tone: 1200, dur: 0.08, wave: "square", vol: 0.03, slide: 400 }] };
  let api = null, root = null, tapEdit = false, autoPlay = true, armed = "", status = "";
  for (const [n, notes] of Object.entries(mine)) if (!SOUNDS[n]) SOUNDS[n] = notes;   // so playSound finds them
  const keep = () => store(DRAFT, cur);

  // ---------- the sliders: [key, label, min, max, log?, step, unit, off-at-min?] ----------
  const F = {
    tone:   ["tone", "PITCH", 20, 6000, true, 1, "Hz"],
    slide:  ["slide", "SLIDE TO", 20, 6000, true, 1, "Hz", true],
    dur:    ["dur", "LENGTH", 0.01, 3, true, 0.001, "s"],
    vol:    ["vol", "VOLUME", 0.002, 0.15, true, 0.001, ""],
    at:     ["at", "START AT", 0, 1.5, false, 0.005, "s"],
    noise:  ["noise", "LENGTH", 0.01, 3, true, 0.001, "s"],
    filter: ["filter", "BRIGHTNESS", 80, 9000, true, 1, "Hz"],
    step:   ["step", "NOTE GAP", 0.01, 0.4, true, 0.001, "s"],
    aslide: ["slide", "BEND EACH", 0.25, 4, true, 0.01, "x", true],
    // effects (shared/audio.js builds them only for notes that use them)
    pw:       ["pw", "PULSE WIDTH", 0.05, 0.5, false, 0.01, ""],
    vib:      ["vib", "VIB DEPTH", 2, 1200, true, 1, "cents"],
    vibRate:  ["vibRate", "VIB SPEED", 0.5, 30, true, 0.1, "Hz"],
    trem:     ["trem", "TREM DEPTH", 0.05, 1, false, 0.01, ""],
    tremRate: ["tremRate", "TREM SPEED", 0.5, 40, true, 0.1, "Hz"],
    fm:       ["fm", "FM DEPTH", 0.05, 20, true, 0.01, "x"],
    fmRatio:  ["fmRatio", "FM RATIO", 0.25, 8, true, 0.01, "x"],
    detune:   ["detune", "CHORUS", 1, 100, true, 1, "cents"],
    atk:      ["atk", "ATTACK", 0.001, 1, true, 0.001, "s", true],
    dec:      ["dec", "DECAY", 0.005, 1, true, 0.001, "s"],
    sus:      ["sus", "SUSTAIN", 0.02, 1, false, 0.01, "", true],
    rel:      ["rel", "RELEASE", 0.005, 1, true, 0.001, "s"],
    sweep:    ["sweep", "SWEEP TO", 80, 9000, true, 1, "Hz", true],
    q:        ["q", "SHARPNESS", 0.3, 20, true, 0.1, ""],
    echo:     ["echo", "ECHO GAP", 0.02, 0.6, true, 0.001, "s"],
    echoes:   ["echoes", "REPEATS", 1, 8, false, 1, ""],
    echoVol:  ["echoVol", "ECHO LEVEL", 0.1, 0.9, false, 0.01, ""],
    crush:    ["crush", "CRUSH BITS", 1, 8, false, 1, "", true],
    drive:    ["drive", "DRIVE", 1, 30, true, 0.1, "", true],
  };
  // effect buttons on each note: tap to turn on (with these starting values) or off
  const FX = [
    { id: "VIBRATO",  kinds: ["tone", "arp"], keys: ["vib", "vibRate"], on: { vib: 30, vibRate: 6 } },
    { id: "TREMOLO",  kinds: ["tone", "arp", "noise"], keys: ["trem", "tremRate"], on: { trem: 0.6, tremRate: 10 } },
    { id: "ENVELOPE", kinds: ["tone", "arp", "noise"], keys: ["atk", "dec", "sus", "rel"], on: { atk: 0.02, dec: 0.06, sus: 0.5, rel: 0.06 } },
    { id: "FM",       kinds: ["tone", "arp"], keys: ["fm", "fmRatio"], on: { fm: 1.5, fmRatio: 2 } },
    { id: "CHORUS",   kinds: ["tone", "arp"], keys: ["detune"], on: { detune: 12 } },
    { id: "SWEEP",    kinds: ["noise"], keys: ["sweep", "q"], on: { sweep: 300, q: 1 } },
    { id: "ECHO",     kinds: ["tone", "arp", "noise"], keys: ["echo", "echoes", "echoVol"], on: { echo: 0.12, echoes: 2, echoVol: 0.5 } },
    { id: "CRUSH",    kinds: ["tone", "arp", "noise"], keys: ["crush", "drive"], on: { crush: 4 } },
  ];
  const FX_KEYS = ["pw"].concat(...FX.map(g => g.keys));
  const fxOn = (g, n) => g.keys.some(k => n[k] != null);
  const FTYPES = [["lowpass", "LOW PASS"], ["bandpass", "BAND PASS"], ["highpass", "HIGH PASS"]];
  const FIELDS = { tone: ["tone", "slide", "dur", "vol", "at"], noise: ["noise", "filter", "vol", "at"], arp: ["dur", "step", "aslide", "vol", "at"] };
  const kindOf = n => n.noise != null ? "noise" : n.arp ? "arp" : "tone";
  const DEFAULTS = {
    tone: () => ({ tone: 880, dur: 0.1, wave: "square", vol: 0.03 }),
    noise: () => ({ noise: 0.2, vol: 0.05, filter: 1500 }),
    arp: () => ({ arp: [523, 659, 784], dur: 0.08, wave: "square", vol: 0.03, step: 0.06 }),
  };
  function toKind(n, k) {
    const at = n.at, vol = n.vol;
    const out = DEFAULTS[k]();
    if (k !== "noise" && n.wave) out.wave = n.wave;
    if (k === "tone" && n.arp) out.tone = n.arp[0];
    if (k === "arp" && n.tone) out.arp = [n.tone, Math.round(n.tone * 1.26), Math.round(n.tone * 1.5)];
    if (vol != null) out.vol = vol;
    if (at) out.at = at;
    return out;
  }

  // ---------- the code line, in data/sounds.js's own style ----------
  const num = (v, d) => String(+(+v).toFixed(d));
  function noteCode(n) {
    const k = kindOf(n), p = [];
    if (k === "noise") {
      p.push("noise: " + num(n.noise, 3), "vol: " + num(n.vol, 3));
      if (n.filter) p.push("filter: " + Math.round(n.filter));
    } else {
      p.push(k === "arp" ? "arp: [" + n.arp.map(f => Math.round(f)).join(", ") + "]" : "tone: " + Math.round(n.tone));
      p.push("dur: " + num(n.dur, 3), 'wave: "' + (n.wave || "square") + '"', "vol: " + num(n.vol, 3));
      if (k === "arp") p.push("step: " + num(n.step || 0, 3));
      if (n.slide) p.push("slide: " + (k === "arp" ? num(n.slide, 2) : Math.round(n.slide)));
    }
    if (k === "noise" && n.fType && n.fType !== "lowpass") p.push('fType: "' + n.fType + '"');
    for (const key of FX_KEYS) {
      if (n[key] == null || (key === "pw" && n.wave !== "pulse")) continue;
      p.push(key + ": " + (["sweep", "echoes", "crush", "vib", "detune"].includes(key) ? Math.round(n[key]) : num(n[key], 3)));
    }
    if (n.at) p.push("at: " + num(n.at, 3));
    return "{ " + p.join(", ") + " }";
  }
  const codeLine = (name, notes) => "  " + (name + ":").padEnd(20) + " [" + notes.map(noteCode).join(", ") + "],";
  // the notes as the game will read them (rounded like the code line)
  const clean = notes => notes.map(n => Function('"use strict"; return (' + noteCode(n) + ")")());
  // a sound can't take a game event's name (playSound would play it instead of the event's sound)
  const validName = n => /^[A-Za-z_][A-Za-z0-9_]*$/.test(n) && !(SOUND_EVENTS[n] && !SOUNDS[n]);

  // ---------- making sounds ----------
  const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093];
  const GEN = {
    LASER: () => { const f = ri(900, 2600), w = pick(["square", "sawtooth", "square", "triangle"]);
      const a = [{ tone: f, dur: r(0.05, 0.16), wave: w, vol: r(0.02, 0.035), slide: Math.round(f * r(0.15, 0.45)) }];
      if (Math.random() < 0.5) a.push({ tone: Math.round(f * r(0.5, 0.8)), dur: r(0.03, 0.08), wave: pick(WAVES), vol: r(0.012, 0.022), slide: Math.round(f * r(0.2, 0.4)), at: r(0.02, 0.05) });
      return a; },
    BLAST: () => { const L = r(0.3, 0.9);
      const a = [{ noise: L, vol: r(0.06, 0.1), filter: ri(500, 1600) }, { tone: ri(55, 130), dur: L * r(0.6, 1), wave: "sawtooth", vol: r(0.035, 0.06), slide: ri(25, 45) }];
      if (Math.random() < 0.5) a.push({ noise: r(0.08, 0.15), vol: r(0.03, 0.05), filter: ri(2500, 5000) });
      return a; },
    PICKUP: () => { const i = ri(4, 10), n = ri(2, 4), stepUp = pick([1, 2, 2, 3]);
      return [{ arp: Array.from({ length: n }, (_, k) => SCALE[Math.min(SCALE.length - 1, i + k * stepUp)]), dur: r(0.06, 0.12), wave: pick(["square", "sine", "triangle"]), vol: r(0.025, 0.045), step: r(0.04, 0.07) }]; },
    HIT: () => [{ noise: r(0.06, 0.16), vol: r(0.05, 0.09), filter: ri(1500, 4500) }, { tone: ri(250, 700), dur: r(0.06, 0.14), wave: pick(["square", "sawtooth"]), vol: r(0.025, 0.04), slide: ri(60, 160) }],
    "POWER UP": () => Math.random() < 0.5
      ? [{ arp: SCALE.slice(ri(0, 4)).filter((_, k) => k % 2 === 0).slice(0, ri(4, 6)), dur: r(0.08, 0.12), wave: pick(["triangle", "square"]), vol: r(0.035, 0.055), step: r(0.05, 0.09) }]
      : [{ tone: ri(150, 300), dur: r(0.25, 0.5), wave: pick(["square", "triangle"]), vol: r(0.03, 0.05), slide: ri(1200, 2400) }, { tone: ri(1500, 2500), dur: r(0.1, 0.2), wave: "sine", vol: r(0.02, 0.03), at: r(0.2, 0.4) }],
    ZAP: () => { const f = ri(1500, 2600);
      return [{ tone: f, dur: r(0.03, 0.05), wave: "square", vol: r(0.02, 0.03), slide: Math.round(f * r(0.25, 0.4)) },
        { tone: ri(700, 1100), dur: r(0.04, 0.06), wave: "sawtooth", vol: r(0.015, 0.025), slide: ri(1400, 2200), at: r(0.03, 0.04) },
        { tone: ri(1200, 1800), dur: r(0.04, 0.07), wave: "square", vol: r(0.012, 0.02), slide: ri(250, 450), at: r(0.07, 0.09) }]; },
    SIREN: () => { const f = ri(500, 1100);
      return [{ tone: f, dur: r(0.4, 0.9), wave: pick(["square", "pulse", "triangle"]), pw: r(0.1, 0.3), vol: r(0.025, 0.04), slide: Math.round(f * r(0.7, 1.4)), vib: ri(150, 500), vibRate: r(3, 9), atk: r(0.01, 0.05), dec: r(0.03, 0.1), sus: r(0.6, 0.9), rel: r(0.05, 0.15) }]; },
    WOBBLE: () => [{ tone: ri(80, 220), dur: r(0.4, 0.9), wave: pick(["sawtooth", "square", "pulse"]), pw: r(0.1, 0.4), vol: r(0.035, 0.055), slide: ri(50, 160), trem: r(0.6, 1), tremRate: r(6, 18), detune: ri(6, 20), dec: r(0.03, 0.1), sus: r(0.6, 0.9), rel: r(0.05, 0.15) }],
    BELL: () => { const f = pick(SCALE.slice(5));
      return [{ tone: f, dur: r(0.4, 0.9), wave: "sine", vol: r(0.035, 0.05), fm: r(0.8, 3), fmRatio: pick([1.4, 2, 2.76, 3.5]), echo: r(0.1, 0.2), echoes: ri(1, 3), echoVol: r(0.3, 0.5) }]; },
    BLIP: () => [{ tone: ri(500, 1500), dur: r(0.03, 0.08), wave: pick(["square", "triangle", "sine"]), vol: r(0.03, 0.045) }],
    WARP: () => [{ tone: ri(120, 260), dur: r(0.2, 0.35), wave: "sine", vol: r(0.05, 0.08), slide: ri(1500, 2600) }, { tone: ri(1800, 3000), dur: r(0.2, 0.35), wave: pick(["sine", "triangle"]), vol: r(0.03, 0.045), slide: ri(250, 500), at: r(0.1, 0.18) }],
    RANDOM: () => Array.from({ length: ri(1, 3) }, (_, k) => {
      const kind = pick(["tone", "tone", "tone", "noise", "arp"]), w = pick(WAVES);
      if (kind === "noise") return { noise: r(0.05, 0.5), vol: r(0.03, 0.08), filter: ri(200, 6000), at: k ? r(0, 0.15) : 0 };
      if (kind === "arp") return { arp: Array.from({ length: ri(2, 5) }, () => pick(SCALE)), dur: r(0.05, 0.15), wave: w, vol: r(0.02, 0.045), step: r(0.03, 0.1), at: k ? r(0, 0.15) : 0 };
      const f = Math.round(Math.exp(r(Math.log(60), Math.log(3000))));
      const n = { tone: f, dur: r(0.03, 0.4), wave: w, vol: r(0.02, 0.05), at: k ? r(0, 0.15) : 0 };
      if (Math.random() < 0.75) n.slide = Math.round(Math.exp(r(Math.log(40), Math.log(4000))));
      if (w === "pulse") n.pw = r(0.08, 0.45);
      if (Math.random() < 0.25) Object.assign(n, { vib: ri(20, 300), vibRate: r(3, 14) });
      if (Math.random() < 0.2) Object.assign(n, { trem: r(0.3, 1), tremRate: r(4, 20) });
      return n;
    }),
  };
  function mutate(notes) {
    const j = v => v * r(0.85, 1.15);
    return notes.map(n => {
      const m = Object.assign({}, n);
      for (const k of ["tone", "slide", "dur", "vol", "noise", "filter", "step"]) if (typeof m[k] === "number") m[k] = j(m[k]);
      if (m.at) m.at = j(m.at);
      if (m.arp) m.arp = m.arp.map(f => Math.round(j(f)));
      if (kindOf(m) === "arp" && m.slide) m.slide = clamp(m.slide, 0.25, 4);
      return fix(m);
    });
  }
  // keep every number inside its slider
  function fix(n) {
    const k = kindOf(n);
    for (const f of FIELDS[k].concat(FX_KEYS)) { const [key, , lo, hi] = F[f]; if (typeof n[key] === "number") n[key] = clamp(n[key], lo, hi); }
    if (n.wave !== "pulse") delete n.pw;
    if (n.arp) n.arp = n.arp.map(f => clamp(Math.round(f), 20, 8000));
    return n;
  }

  // ---------- hearing it ----------
  function hear(notes) { unlockAudio(); playNotes(clean(notes)); }
  function asNotes(what) {
    if (what && what.hum) return what.hum.map((f, i) => ({ tone: f, dur: 0.12, wave: "triangle", vol: 0.05, at: i * 0.2 }));
    if (Array.isArray(what)) return copy(what);
    return copy(SOUNDS[what] || SOUNDS[SOUND_EVENTS[what]] || []);
  }
  // EDIT on a sound in the tab: load it into the maker
  function edit(name, what) {
    const notes = asNotes(what);
    if (!notes.length) return;
    const real = typeof what === "string" ? (SOUNDS[what] ? what : SOUND_EVENTS[what]) : null;
    cur = { name: real || (validName(name) ? name : "mySound"), notes: notes.map(fix), from: real || null };
    armed = ""; status = real ? "Editing " + real + ". ADD TO GAME replaces it in data/sounds.js; rename it to keep both." : "";
    keep(); build(); hear(cur.notes);
    if (root) root.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ---------- the panel ----------
  const el = (t, p, k) => api.el(t, p, k);
  const b = (label, act, cls) => el("button", { className: cls || "", textContent: label, onclick: act });
  function mount(box, a) {
    api = a;
    root = el("div", { className: "maker" });
    box.append(root);
    build();
  }
  function build() {
    if (!root) return;
    root.innerHTML = "";
    root.append(el("h3", { textContent: "SOUND MAKER" }));

    const name = el("input", { type: "text", value: cur.name, className: "mkName", autocapitalize: "off", autocorrect: "off", spellcheck: false, placeholder: "soundName" });
    name.oninput = () => { cur.name = name.value.trim(); armed = ""; keep(); refresh(); };
    root.append(el("div", { className: "row" }, [
      el("span", { className: "lab", textContent: "NAME" }), name,
      b("▶ PLAY", () => hear(cur.notes), "on"),
      b("SAVE", saveMine),
      b("COPY CODE", copyCode),
      el("button", { className: "addGame", textContent: "ADD TO GAME", onclick: addToGame }),
    ]));
    root.append(el("div", { className: "row" }, [el("span", { className: "lab", textContent: "START FROM" })]
      .concat(Object.keys(GEN).map(k => b(k, () => { cur = { name: cur.name, notes: GEN[k]().map(n => fix(roundNote(n))) }; armed = ""; keep(); build(); hear(cur.notes); })))
      .concat([el("span", { className: "sep" }), b("MUTATE", () => { cur.notes = mutate(cur.notes).map(roundNote); keep(); build(); hear(cur.notes); }),
        b(autoPlay ? "PLAY ON CHANGE: ON" : "PLAY ON CHANGE: OFF", () => { autoPlay = !autoPlay; build(); }, autoPlay ? "on" : "")])));

    const tl = el("canvas", { className: "mkTime" });
    root.append(tl);

    const cards = el("div", { className: "mkNotes" });
    cur.notes.forEach((n, i) => cards.append(card(n, i)));
    root.append(cards);
    root.append(el("div", { className: "row" }, [el("span", { className: "lab", textContent: "ADD A NOTE" }),
      b("+ TONE", () => addNote("tone")), b("+ NOISE", () => addNote("noise")), b("+ ARP", () => addNote("arp"))]));

    const code = el("textarea", { className: "mkCode", readOnly: true, rows: 2 });
    root.append(code);
    root.append(el("div", { className: "mkStatus" }));

    const names = Object.keys(mine);
    if (names.length) {
      root.append(el("h3", { textContent: "MY SOUNDS (" + names.length + ", on this device)" }));
      root.append(el("div", { className: "row" }, names.map(n => el("span", { className: "mkMine" }, [
        b("▶ " + n, () => hear(mine[n]), "snd"),
        b("EDIT", () => { cur = { name: n, notes: copy(mine[n]) }; armed = ""; status = ""; keep(); build(); }),
        b("✕", () => { if (armed !== "del:" + n) { armed = "del:" + n; status = "Tap ✕ again to delete " + n + " from MY SOUNDS."; refresh(); return; }
          delete mine[n]; store(MINE, mine); armed = ""; status = n + " deleted."; build(); }),
      ]))));
    }
    root.append(el("h3", { textContent: "TAP A SOUND BELOW TO" }), el("div", { className: "row" }, [
      b("PLAY IT", () => { tapEdit = false; build(); }, tapEdit ? "" : "on"),
      b("EDIT IT HERE", () => { tapEdit = true; build(); }, tapEdit ? "on" : ""),
    ]));
    refresh();
  }
  const roundNote = n => Function('"use strict"; return (' + noteCode(n) + ")")();
  function addNote(k) { const n = DEFAULTS[k](); const end = Math.max(0, ...cur.notes.map(len)); if (cur.notes.length) n.at = +end.toFixed(3); cur.notes.push(fix(n)); keep(); build(); changed(); }
  function card(n, i) {
    const k = kindOf(n), c = el("div", { className: "mkCard" });
    c.append(el("div", { className: "mkHead" }, [
      el("span", { className: "mkNum", textContent: "#" + (i + 1) }),
      ...["tone", "noise", "arp"].map(kk => b(kk.toUpperCase(), () => { if (kk === k) return; cur.notes[i] = fix(toKind(n, kk)); keep(); build(); changed(); }, kk === k ? "on" : "")),
      el("span", { className: "grow" }),
      b("▶", () => hear([Object.assign({}, n, { at: 0 })])),
      b("COPY", () => { cur.notes.splice(i + 1, 0, copy(n)); keep(); build(); }),
      b("✕", () => { if (cur.notes.length < 2) return; cur.notes.splice(i, 1); keep(); build(); changed(); }),
    ]));
    if (k !== "noise") c.append(el("div", { className: "mkWaves" }, WAVES.map(w => {
      const x = b(w.toUpperCase(), () => { n.wave = w; if (w === "pulse" && n.pw == null) n.pw = 0.25; fix(n); keep(); build(); changed(); }, (n.wave || "square") === w ? "on" : "");
      x.style.borderLeft = "4px solid " + WAVE_COL[w];
      return x;
    })));
    if (k === "arp") {
      const t = el("input", { type: "text", value: n.arp.map(Math.round).join(" "), className: "mkArp", inputMode: "decimal" });
      t.onchange = () => { const a = t.value.split(/[^0-9.]+/).map(Number).filter(v => v >= 20 && v <= 8000); if (a.length) { n.arp = a.map(Math.round); keep(); refresh(); changed(); } t.value = n.arp.join(" "); };
      c.append(el("div", { className: "mkRow" }, [el("span", { className: "mkLab", textContent: "NOTES Hz" }), t]));
    }
    if (k === "noise") c.append(el("div", { className: "mkWaves" }, FTYPES.map(([t, lab]) =>
      b(lab, () => { if (t === "lowpass") delete n.fType; else n.fType = t; keep(); build(); changed(); }, (n.fType || "lowpass") === t ? "on" : ""))));
    for (const f of FIELDS[k]) c.append(slider(n, F[f]));
    if (n.wave === "pulse") c.append(slider(n, F.pw));
    const groups = FX.filter(g => g.kinds.includes(k));
    c.append(el("div", { className: "mkWaves mkFx" }, [el("span", { className: "mkLab", textContent: "EFFECTS" })].concat(groups.map(g =>
      b(g.id, () => { if (fxOn(g, n)) for (const key of g.keys) delete n[key]; else Object.assign(n, g.on); keep(); build(); changed(); }, fxOn(g, n) ? "on" : "")))));
    for (const g of groups) if (fxOn(g, n)) for (const key of g.keys) c.append(slider(n, F[key]));
    return c;
  }
  function slider(n, [key, label, lo, hi, log, step, unit, offAtMin]) {
    const to = v => log ? (Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)) : (v - lo) / (hi - lo);
    const from = p => log ? Math.exp(Math.log(lo) + p * (Math.log(hi) - Math.log(lo))) : lo + p * (hi - lo);
    const has = n[key] != null && n[key] !== 0;
    const s = el("input", { type: "range", min: 0, max: 1000, step: 1, value: has ? Math.round(to(clamp(n[key], lo, hi)) * 1000) : 0 });
    const v = el("span", { className: "mkVal" });
    const show = () => { v.textContent = key === "at" && !n.at ? "0 s" : n[key] == null || (offAtMin && !n[key]) ? "OFF" : (step >= 1 ? Math.round(n[key]) : num(n[key], step < 0.01 ? 3 : 2)) + (unit ? " " + unit : ""); };
    s.oninput = () => {
      const p = s.value / 1000;
      if (offAtMin && p === 0) delete n[key];
      else if (key === "at" && p === 0) delete n.at;
      else { let x = from(p); x = step >= 1 ? Math.round(x) : Math.round(x / step) * step; n[key] = x; }
      show(); keep(); refresh();
    };
    s.onchange = changed;
    show();
    return el("div", { className: "mkRow" }, [el("span", { className: "mkLab", textContent: label }), s, v]);
  }
  const changed = () => { if (autoPlay) hear(cur.notes); };
  const len = n => (n.at || 0) + (n.echo ? n.echo * Math.min(8, n.echoes || 2) : 0) + (n.noise != null ? n.noise : n.arp ? (n.arp.length - 1) * (n.step || 0) + n.dur : n.dur);

  // the timeline: time across, pitch up (log), one color per wave, noise as grey bands
  function drawTime(c) {
    const d = window.devicePixelRatio || 1, w = c.clientWidth || 600, h = c.clientHeight || 90;
    c.width = Math.round(w * d); c.height = Math.round(h * d);
    const g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0);
    g.fillStyle = "#03050a"; g.fillRect(0, 0, w, h);
    const T = Math.max(0.3, ...cur.notes.map(len)) * 1.05, X = t => 6 + t / T * (w - 12);
    const lo = Math.log(30), hi = Math.log(6000), Y = f => h - 6 - (Math.log(clamp(f, 30, 6000)) - lo) / (hi - lo) * (h - 12);
    g.font = "10px ui-monospace, Menlo, monospace"; g.fillStyle = "#3d4b66"; g.strokeStyle = "#141c2c";
    for (const f of [100, 1000, 4000]) { g.beginPath(); g.moveTo(0, Y(f) + 0.5); g.lineTo(w, Y(f) + 0.5); g.stroke(); g.fillText(f >= 1000 ? f / 1000 + "k" : String(f), 2, Y(f) - 2); }
    for (let t = 0.1; t < T; t += 0.1) { g.fillRect(X(t), h - 4, 1, 4); }
    g.textAlign = "right"; g.fillText(num(T / 1.05, 2) + " s", w - 4, 11); g.textAlign = "left";
    const line = (t0, dur, f0, f1, col, vol, n) => {
      g.strokeStyle = col; g.lineWidth = 1.5 + clamp(vol / 0.06, 0, 1) * 3; g.beginPath();
      const K = n.vib || n.trem ? 64 : 16;
      for (let k = 0; k <= K; k++) {
        const q = k / K, tt = q * dur;
        let f = f1 ? f0 * Math.pow(f1 / f0, q) : f0;
        if (n.vib) f *= Math.pow(2, n.vib / 1200 * Math.sin(2 * Math.PI * (n.vibRate || 6) * tt));
        const x = X(t0 + tt), y = Y(f); k ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    };
    for (const n0 of cur.notes) for (let e = 0; e <= (n0.echo ? Math.min(8, n0.echoes || 2) : 0); e++) {
      const n = e ? Object.assign({}, n0, { at: (n0.at || 0) + e * n0.echo }) : n0, at = n.at || 0, k = kindOf(n);
      g.globalAlpha = e ? Math.pow(n0.echoVol != null ? n0.echoVol : 0.5, e) : 1;
      if (k === "noise") {
        g.fillStyle = "rgba(180,190,210," + (0.12 + clamp(n.vol / 0.1, 0, 1) * 0.3) + ")";
        g.fillRect(X(at), Y(n.filter || 2000), X(at + n.noise) - X(at), h - 6 - Y(n.filter || 2000));
      } else if (k === "arp") n.arp.forEach((f, i) => line(at + i * (n.step || 0), n.dur, f, n.slide ? f * n.slide : null, WAVE_COL[n.wave || "square"], n.vol, n));
      else line(at, n.dur, n.tone, n.slide, WAVE_COL[n.wave || "square"], n.vol, n);
    }
    g.globalAlpha = 1;
  }
  function refresh() {
    if (!root) return;
    const tl = root.querySelector(".mkTime"); if (tl) drawTime(tl);
    const code = root.querySelector(".mkCode"); if (code) code.value = codeLine(cur.name || "?", cur.notes);
    const st = root.querySelector(".mkStatus");
    if (st) { st.textContent = !validName(cur.name) ? (SOUND_EVENTS[cur.name] ? cur.name + " is a game event's name. Pick another name." : "The name must be letters, digits or _ and can't start with a digit.") : status; st.className = "mkStatus" + (validName(cur.name) ? "" : " bad"); }
    const add = root.querySelector(".addGame");
    if (add) { add.disabled = !api.CAN_SAVE; add.textContent = armed === "add" ? (inFile(cur.name) ? "REPLACE " + cur.name + "?" : "ADD " + cur.name + "?") : "ADD TO GAME"; add.className = "addGame" + (armed === "add" ? " on" : ""); }
  }
  const say = s => { status = s; refresh(); };

  function saveMine() {
    if (!validName(cur.name)) return refresh();
    mine[cur.name] = clean(cur.notes); store(MINE, mine);
    if (!api.CAN_SAVE || !inFile(cur.name)) SOUNDS[cur.name] = mine[cur.name];
    armed = ""; status = cur.name + " saved in MY SOUNDS on this device." + (api.CAN_SAVE ? " ADD TO GAME puts it in data/sounds.js." : " COPY CODE and paste it to Claude to put it in the game.");
    build();
  }
  function copyCode() {
    const t = codeLine(cur.name, cur.notes), code = root.querySelector(".mkCode");
    const fallback = () => { code.focus(); code.select(); code.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} code.blur();
      say(ok ? "Copied. Paste it into SOUNDS in data/sounds.js, or to Claude." : "Select the code above and copy it."); };
    try { navigator.clipboard.writeText(t).then(() => say("Copied. Paste it into SOUNDS in data/sounds.js, or to Claude."), fallback); } catch (e) { fallback(); }
  }

  // ---------- ADD TO GAME: write the line into SOUNDS in data/sounds.js ----------
  const FILE = "data/sounds.js", HEADER = "  // -------- my sounds (made in the asset viewer's SOUND MAKER) --------";
  function block(text) { const s = text.indexOf("const SOUNDS = {"); if (s < 0) return null; const e = text.indexOf("\n};", s); return e < 0 ? null : { s, e }; }
  const lineRe = name => new RegExp("^([ \\t]*)" + name + ":[ \\t]*\\[.*\\],([^\\n]*)$", "m");
  function inFile(name) {
    const t = (api.FILES || {})[FILE]; if (!t || !validName(name)) return false;
    const bl = block(t); return !!bl && lineRe(name).test(t.slice(bl.s, bl.e));
  }
  function addToGame() {
    if (!api.CAN_SAVE) return say("ADD TO GAME works when you open the viewer with NOVA-assets.js in Scriptable. Here, use COPY CODE.");
    if (!validName(cur.name)) return refresh();
    const text = (api.FILES || {})[FILE];
    if (text == null) return say("data/sounds.js wasn't passed in. Relaunch NOVA-assets.js.");
    const bl = block(text);
    if (!bl) return say("Couldn't find const SOUNDS = { ... }; in data/sounds.js.");
    if (armed !== "add") { armed = "add"; status = inFile(cur.name) ? "Tap again to replace " + cur.name + " in data/sounds.js (the old file is backed up)." : "Tap again to add " + cur.name + " to data/sounds.js."; return refresh(); }
    armed = "";
    const line = codeLine(cur.name, cur.notes), body = text.slice(bl.s, bl.e), re = lineRe(cur.name);
    let next;
    if (re.test(body)) next = text.slice(0, bl.s) + body.replace(re, (m, ind, tail) => line.replace(/^ */, ind) + tail) + text.slice(bl.e);
    else next = text.slice(0, bl.e) + (body.includes(HEADER) ? "" : "\n\n" + HEADER) + "\n" + line + text.slice(bl.e);
    say("Saving...");
    api.saveFile(FILE, next).then(res => {
      if (!res.ok) return say("Couldn't save: " + res.msg);
      api.FILES[FILE] = next; SOUNDS[cur.name] = clean(cur.notes);
      say("Saved in data/sounds.js. Relaunch NOVA to hear it in the game. To give it a job (a gun, a hull, a game event), ask Claude, or set its name in data/config/weapons.js or data/sounds.js.");
    });
  }

  return { mount, edit, tapEdit: () => tapEdit, refresh };
})();
