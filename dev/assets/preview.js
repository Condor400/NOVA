"use strict";
/* NOVA asset viewer: the ability preview.
   NOVA-assets.js writes NOVA-preview.html (NOVA.html with this file first in <head>), and
   the ABILITIES tab shows it in a frame. It runs the real game with the field kept empty
   and the ship parked in the middle, and fires the ability the viewer asks for, after
   applying its unsaved edits here only (nothing is written to any file).
   Messages from the viewer: { novaPreview: "fire", id, patches: [{ kind: "fn"|"config"|"file", text, id }] }
   Answers: { novaPreview: "ok" | "error" | "note", msg }. */
(function () {
  // This page shares storage with the game: never write the player's progress or saves.
  try {
    const st = Storage.prototype;
    st.setItem = function () {}; st.removeItem = function () {}; st.clear = function () {};
  } catch (e) {}
  const post = (kind, msg) => { try { parent.postMessage({ novaPreview: kind, msg: String(msg || "") }, "*"); } catch (e) {} };
  window.addEventListener("error", e => post("error", (e.message || "error") + (e.lineno ? " (line " + e.lineno + ")" : "")));

  let on = false;
  // keep the field empty and the ship parked, so only the ability's own effects show.
  // Each step on its own, so one that fails (a renamed game variable) doesn't stop the rest.
  const STEPS = [
    () => { if (mnu.open) menuClose(); },
    () => { paused = false; }, () => { prChoice = null; }, () => { prShopOpen = false; },
    () => { depotOpen = false; depot = null; }, () => { paths = null; }, () => { slide = null; }, () => { clearing = false; },
    () => { rocks = []; }, () => { raiders = []; }, () => { flitters = []; }, () => { comets = []; }, () => { mines = []; },
    () => { eshots = []; }, () => { gems = []; }, () => { boss = null; }, () => { flare = null; },
    () => { evt = null; }, () => { wreck = null; }, () => { cometDue = false; },
    () => { raidersLeft = 99; }, () => { bossT = 999; }, () => { cometTimer = 999; }, () => { enemyTimer = 999; },
    () => { rockTimer = 999; }, () => { flitTimer = 999; }, () => { lives = 3; }, () => { bannerTimer = 0; },
    () => { if (state !== "play" || !ship || !ship.alive) { if (state !== "play") startGame(); else { ship = newShip(); state = "play"; } } },
    () => { ship.fuel = S().fuel; ship.dry = false; },
    () => { if (!drive && !(ship.warping > 0) && !warpRequest) { ship.x = FW / 2; ship.y = PH / 2; ship.vx = 0; ship.vy = 0; } },
  ];
  const failed = new Set();
  function hold() {
    STEPS.forEach((f, i) => { try { f(); } catch (e) { if (!failed.has(i)) { failed.add(i); console.warn("preview step " + i + ": " + e.message); } } });
  }
  window.addEventListener("load", () => {
    const orig = window.update;
    window.update = function (dt) { if (on) hold(); orig(dt); if (on) hold(); };
    try { muted = true; } catch (e) {}
    // only the game screen: hide the touch controller and the menu layers
    for (const c of document.querySelectorAll("canvas")) if (c.id !== "c") c.style.display = "none";
    on = true; hold();                              // an empty field from the start, not the title screen
    const tick = () => { if (on) hold(); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    post("ready");
  });

  // apply the viewer's unsaved edits in this page only
  function applyPatch(p) {
    const ev = (0, eval);                           // global scope, like the game's own files
    if (p.kind === "fn") {
      ev(p.text);                                   // replaces the game function of that name
      const name = (p.text.match(/^\s*function\s+([\w$]+)/) || [])[1];
      if (name) for (const k in ABILITY_TYPES) if (ABILITY_TYPES[k] && ABILITY_TYPES[k].name === name) ABILITY_TYPES[k] = window[name];
    } else if (p.kind === "config") {
      const obj = ev("(" + p.text + "\n)"), A = ABILITIES.find(a => a.id === p.id);
      if (!A) throw new Error("no ability '" + p.id + "'");
      for (const k of Object.keys(A)) delete A[k];
      Object.assign(A, obj);
    } else if (p.kind === "file") {
      ev(p.text);                                   // a custom ability file: it calls addAbility again
    }
  }

  function fire(m) {
    for (const p of m.patches || []) {
      try { applyPatch(p); }
      catch (e) { post("error", "Your edit has an error, so the preview stopped: " + e.message); return; }
    }
    try {
      const A = ABILITIES.find(a => a.id === m.id);
      if (!A) { post("error", "No ability '" + m.id + "' in the game" + (m.patches && m.patches.length ? "" : " (a new file needs its id set)")); return; }
      on = true; hold();
      const h = hullNow();
      h.abilities = [A.id];
      nova = null; seekers = []; lance = null; drive = null; arcField = null; arcFxs = []; miniNovas = []; customFx = []; customCd = {};
      warpTimer = 0; warpRequest = false; slotCharges = [9, 9]; slotKills = [0, 0]; ship.inv = 0;
      const before = slotCharges[0];
      useSlot(0);
      const fired = A.cooldown ? (A.type === "warp" ? warpRequest || warpTimer > 0 : (customCd[A.id] || 0) > 0 || customFx.length > 0) : slotCharges[0] < before;
      if (!fired) post("note", A.name + " did not fire: it needs a target, and the preview has none.");
      else post("ok", A.name);
    } catch (e) { post("error", "The preview stopped: " + e.message); }
  }
  window.addEventListener("message", e => { const m = e.data; if (m && m.novaPreview === "fire") fire(m); });
})();
