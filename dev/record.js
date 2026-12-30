"use strict";
/* NOVA dev: the flight recorder
   The developer menu's REC tab. While it is on, every run is recorded: the thumb stick, FIRE, flicks and ability buttons,
   and ten times a second the ship and what is close to it. SHARE makes a file of it for Claude, so a test bot can be
   made to fly the way you do. It only reads the game: nothing here changes a run. Test flights are left out.
   Kept on this device in a database of its own (IndexedDB), not with the save: the newest REC_KEEP runs.
   Loaded by NOVA-dev.js, or by NOVA.html (SETTINGS).

   A recording is a list of whole numbers (Int16), row after row. Each row: its kind, ms since the row before, then
     1 STICK   bits (1 thumb on the stick, 2 FIRE held), direction (rad x 1000, screen angle), drag (game units x 10)
     2 SHIP    x, y, vx, vy (x 16), heading (rad x 1000), throttle (x 100), fuel (0-1 x 1000), bits (REC_BITS), n, then n things:
               kind x 256 + radius x 2, x and y from the ship (x 16), vx, vy (x 16)
     3 EVENT   name, value (wave n, flick: bolts loaded, star: seconds left x 10 ...)
   Kinds and names are places in the recording's `names`. The clock stands still while the game is paused. */

const REC_KEEP = 8, REC_HZ = 10, REC_NEAR = 16, REC_CHUNK = 30000, REC_FLUSH = 20;   // runs, looks a second, things a look, numbers a chunk, secs between saves
const REC_BITS = { alive: 1, safe: 2, clearing: 4, shield: 8, bolt: 16, gates: 32 };
const rec = { list: [], ready: false, db: null, cur: null, buf: new Int16Array(REC_CHUNK + 256), n: 0, clock: 0, row: 0, look: 0, save: 0, stick: null, star: "", err: "" };
const recInt = v => Math.max(-32768, Math.min(32767, Math.round(v) || 0));

// ----- storage: "recs" holds each recording's description, "chunks" its numbers under [id, place] -----
// without a database (some web views have none) recordings last until the game closes
const recMem = new Map();
function recStore(names, fn) {
  if (!rec.db) return;
  try {
    const t = rec.db.transaction(names, "readwrite");
    t.onabort = () => { rec.err = "COULDN'T SAVE: " + String(t.error && t.error.name || "NO ROOM").toUpperCase(); };
    fn(t);
  } catch (e) { rec.err = "COULDN'T SAVE: " + String(e.name).toUpperCase(); }
}
(function recOpen() {
  const done = () => { rec.ready = true; };
  try {
    const q = indexedDB.open("nova.flight." + GAME_ID, 1);
    q.onupgradeneeded = () => { q.result.createObjectStore("recs", { keyPath: "id" }); q.result.createObjectStore("chunks"); };
    q.onerror = done;
    q.onsuccess = () => {
      rec.db = q.result;
      const g = rec.db.transaction("recs").objectStore("recs").getAll();
      g.onsuccess = () => { rec.list = g.result.sort((a, b) => b.id - a.id); done(); };
      g.onerror = done;
    };
  } catch (e) { done(); }
})();
function recDrop(M) {
  rec.list = rec.list.filter(m => m !== M); recMem.delete(M.id);
  recStore(["recs", "chunks"], t => { t.objectStore("recs").delete(M.id); t.objectStore("chunks").delete(IDBKeyRange.bound([M.id, 0], [M.id, Infinity])); });
}
// what is in the buffer goes to the device
function recFlush() {
  const M = rec.cur;
  rec.save = 0;
  if (!M || !rec.n) return;
  const part = rec.buf.slice(0, rec.n), at = M.chunks++;
  rec.n = 0; M.size += part.length * 2; M.secs = Math.round(M.secs0 + rec.clock / 1000);
  if (rec.db) recStore(["recs", "chunks"], t => { t.objectStore("chunks").put(part, [M.id, at]); t.objectStore("recs").put(M); });
  else recMem.set(M.id, (recMem.get(M.id) || []).concat([part]));
}
function recParts(M) {
  if (!rec.db) return Promise.resolve(recMem.get(M.id) || []);
  return new Promise((ok, no) => {
    const q = rec.db.transaction("chunks").objectStore("chunks").getAll(IDBKeyRange.bound([M.id, 0], [M.id, Infinity]));
    q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
  });
}

// ----- recording -----
function recRow(kind, vals) {
  const t = Math.round(rec.clock);
  rec.buf[rec.n++] = kind; rec.buf[rec.n++] = Math.min(32767, t - rec.row); rec.row = t;
  for (const v of vals) rec.buf[rec.n++] = recInt(v);
  if (rec.n >= REC_CHUNK) recFlush();
}
function recName(s) {
  const L = rec.cur.names, i = L.indexOf(s);
  return i >= 0 ? i : L.length < 127 ? L.push(s) - 1 : 0;       // 127: a kind shares its number with the radius
}
const recEvent = (name, v = 0) => { if (rec.cur) recRow(3, [recName(name), v]); };
// a run began, or one from before was resumed: it goes on in the recording it had
function recStart() {
  const old = rec.list.find(m => m.id === runSt.t);
  rec.n = rec.clock = rec.row = rec.look = rec.save = 0; rec.stick = null; rec.star = ""; rec.err = "";
  if (old) { rec.cur = old; old.secs0 = old.secs; recEvent("resume", wave); }
  else {
    const st = S(), w = gunWeapon();
    rec.cur = { id: runSt.t, v: 1, ver: statVer(), ship: hullNow().id, gun: w.name || "", screen: statScreen(), field: [FW, PH], names: ["?"],
      stats: { topSpeed: st.topSpeed, thrust: st.thrust, turnRate: st.turnRate * CTL.stickTurnRatio,   // as flown: the stat times the stick's ratio
        shotSpeed: st.shotSpeed * (w.speedMul || 1), shotLife: st.shotLife * (w.lifeMul || 1), fireGap: st.fireGap, r: shipR() },
      stick: { dead: STICK_DEAD, thrust: STICK_THRUST, full: STICK_FULL, max: STICK_MAX, sens: padSensStep(), side: padLayoutName() },
      waves: [wave, wave], secs: 0, secs0: 0, size: 0, chunks: 0 };
    rec.list.unshift(rec.cur);
    for (const M of rec.list.slice(REC_KEEP)) recDrop(M);
    recEvent("wave", wave);
  }
}
function recStop() { recFlush(); rec.cur = null; }
// what is close: [name, x, y from the ship, vx, vy, radius], the nearest first. Bosses, mini bosses and stars are always in
function recNear() {
  const all = [], big = [], s = ship;
  const add = (name, o, r, y = o.y) => all.push([name, wdx(o.x - s.x), wdy(y - s.y), o.vx || 0, o.vy || 0, r]);
  const must = (name, o, r) => big.push([name, o.x - s.x, o.y - s.y, o.vx || 0, o.vy || 0, r]);
  for (const o of rocks) add("rock " + o.size + (o.iron ? " iron" : ""), o, ROCK_SIZES[o.size] / 2 - 1);
  for (const o of raiders) add(o.kind + (o.elite ? " elite" : ""), o, enemyRadius(o), o.escort ? o.y : wrapY(o.y));
  for (const o of eshots) if (o.life > 0) add("shot", o, 1.5);
  for (const o of flitters) if (!o.dead) add("flitter", o, 3.5);
  for (const o of comets) if (!(o.warn > 0)) add("comet", o, 4);
  for (const o of mines) add("mine", o, 4);
  for (const o of gems) add("gem", o, 4);
  if (boss) must("boss " + boss.kind, boss, bossDef().w / 2);
  for (const o of alphaList()) must("alpha " + o.kind, o, o.D.r || 0);
  for (const v of [evt, enc]) if (v) {
    if (Number.isFinite(v.x) && Number.isFinite(v.y)) must("event " + v.id, v, 0);
    if (v.twin && Number.isFinite(v.twin.x)) must("event " + v.id + " twin", v.twin, 0);
    for (const o of Array.isArray(v.shards) ? v.shards : []) add("shard", o, 4);
  }
  const far = o => Math.hypot(o[1], o[2]) - o[5];
  return big.concat(all.sort((a, b) => far(a) - far(b))).slice(0, REC_NEAR);
}
function recLook() {
  const s = ship;
  if (evt) {                                       // the star's phase: fuse, blast, warn, on ...
    const v = evt, key = "star " + [v.id, v.ph, v.twin && v.twin.ph, v.jet && v.jet.ph].filter(Boolean).join(" ");
    if (key !== rec.star) { rec.star = key; recEvent(key, Number.isFinite(v.left) ? v.left * 10 : 0); }
  } else if (rec.star) { rec.star = ""; recEvent("star gone"); }
  if (!s) return;
  const B = REC_BITS, bits = (s.alive ? B.alive : 0) | (s.inv > 0 ? B.safe : 0) | (clearing ? B.clearing : 0) | (guardUp ? B.shield : 0) | (sigLoaded() ? B.bolt : 0) | (paths || depot ? B.gates : 0);
  const near = s.alive ? recNear() : [], row = [s.x * 16, s.y * 16, s.vx * 16, s.vy * 16, s.a * 1000, (s.thrust || 0) * 100, fuelFrac() * 1000, bits, near.length];
  for (const o of near) row.push(recName(o[0]) * 256 + Math.min(255, Math.round(o[5] * 2)), o[1] * 16, o[2] * 16, o[3] * 16, o[4] * 16);
  recRow(2, row);
}
// the stick and FIRE as the game reads them: at once when a thumb lands or lifts, else when the stick has moved, 30 times a second at most
function recStick() {
  const st = touchStick(), bits = (st ? 1 : 0) | (touchFireHeld() ? 2 : 0), a = st ? Math.round(Math.atan2(st.dy, st.dx) * 1000) : 0, len = st ? Math.round(st.len * 10) : 0, L = rec.stick;
  if (L && L[0] === bits && (rec.clock - L[3] < 33 || Math.abs(L[1] - a) < 15 && Math.abs(L[2] - len) < 5)) return;
  rec.stick = [bits, a, len, rec.clock];
  recRow(1, [bits, a, len]);
}
function recTick(dt) {
  if (rec.cur && (!runSt || runSt.t !== rec.cur.id || !DEV.rec)) recStop();
  if (!DEV.rec || !rec.ready || !runSt || testFly) return;
  if (!rec.cur) recStart();
  rec.clock += dt * 1000 * DEV.speed; rec.look += dt * DEV.speed; rec.save += dt;
  const M = rec.cur;
  if (wave !== M.waves[1]) { M.waves[1] = wave; recEvent("wave", wave); }
  if (FW !== M.field[0] || PH !== M.field[1]) { M.field = [FW, PH]; recEvent("field " + Math.round(FW) + "x" + Math.round(PH)); }
  if (!slide && !arrival && !depotOpen && !prChoice) {
    recStick();
    if (rec.look >= 1 / REC_HZ) { rec.look %= 1 / REC_HZ; recLook(); }
  }
  if (rec.save >= REC_FLUSH) recFlush();
}
// a mistake in here must never cost the run a frame: it turns the recorder off until the game is reopened
let recBroken = false;
function recTry(fn) {
  if (recBroken) return;
  try { fn(); } catch (e) { recBroken = true; rec.cur = null; rec.err = "STOPPED BY AN ERROR"; console.error("flight recorder: " + (e && e.stack || e)); }
}

// ----- hooks into the game -----
const recGameTick = statTick;
statTick = function (dt) { recGameTick(dt); recTry(() => recTick(dt)); };          // once a frame, after everything moved
const recGameHurt = hurt;
hurt = function (cause) { if (state === "play" && !DEV.god) recTry(() => recEvent((guardUp ? "shield " : "hit ") + cause)); return recGameHurt(cause); };
const recFlick = touch.cfg.flick.use, recUse = touch.cfg.use;
touch.cfg.flick.use = () => { recTry(() => recEvent("flick", sigLoaded())); recFlick(); };
touch.cfg.use = i => { recTry(() => recEvent(["ability", "ally", "big ability"][i])); recUse(i); };
document.addEventListener("visibilitychange", () => { if (document.hidden) recTry(recFlush); });
window.addEventListener("pagehide", () => recTry(recFlush));

// ----- the tab -----
const recMB = n => n >= 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.ceil(n / 1000) + " KB";
function recButtons(B, half) {
  B.push({ x: 18, y: 50, w: 204, h: 17, label: "RECORD MY RUNS: " + devOnOff(DEV.rec), on: DEV.rec, act: () => { DEV.rec = !DEV.rec; devSave(); if (!DEV.rec) recTry(recStop); } });
  const none = !rec.list.length;
  half(71, 0, "SHARE NEWEST", () => recShare(rec.list.slice(0, 1)), { off: none });
  half(71, 1, "SHARE ALL (" + rec.list.length + ")", () => recShare(rec.list.slice()), { off: none });
  half(205, 1, "DELETE ALL", () => { recTry(recStop); rec.list.slice().forEach(recDrop); }, { off: none });
}
function recDraw(col) {
  const gray = "#888888";
  mText("DATE", 18, 98, col, 1); mText("SHIP", 70, 98, col, 1); mText("WAVES", 150, 98, col, 1, "right"); mText("TIME", 186, 98, col, 1, "right"); mText("SIZE", 222, 98, col, 1, "right");
  if (!rec.list.length) mText("NO RUNS RECORDED YET", W / 2, 116, gray, 1, "center");
  rec.list.forEach((M, i) => {
    const y = 109 + i * 10, d = new Date(M.id), c = M === rec.cur ? "#ff6060" : "#ffffff";
    mText((d.getMonth() + 1) + "/" + d.getDate() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"), 18, y, c, 1);
    mText(devShipName(M.ship).slice(0, 10), 70, y, c, 1);
    mText(M.waves[0] + "-" + M.waves[1], 150, y, c, 1, "right");
    mText(devHM(M.secs).replace(" ", ""), 186, y, c, 1, "right");
    mText(recMB(M.size), 222, y, c, 1, "right");
  });
  mText(rec.err || "THE NEWEST " + REC_KEEP + " RUNS ARE KEPT. RED: THIS RUN.", W / 2, 193, rec.err ? "#ff6060" : gray, 1, "center");
}

// ----- the file -----
async function recPack(M) {
  const parts = await recParts(M), raw = new Blob(parts);
  let out = raw, gz = false;
  if (typeof CompressionStream === "function") { out = await new Response(raw.stream().pipeThrough(new CompressionStream("gzip"))).blob(); gz = true; }
  const data = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(",")[1] || ""); f.onerror = () => no(f.error); f.readAsDataURL(out); });
  return { ...M, gz, data, run: devRunsLoad().find(r => r.t === M.id) || (runSt && runSt.t === M.id ? { ...runSt, end: "flying" } : null) };   // still flying: its stats so far
}
// the file is made first and the buttons come after it: iPadOS only opens its share sheet straight from a tap
async function recShare(list) {
  recTry(recFlush);
  if (profBox) profBox.remove();
  const col = menuHud(), box = document.createElement("div");
  box.className = "nova-io";
  box.style.cssText = "position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.8);font:bold 13px Menlo,monospace;color:#fff";
  box.innerHTML = '<div style="width:min(92vw,560px);background:#060a14;border:2px solid ' + col + ';padding:14px;box-sizing:border-box">' +
    '<div style="color:' + col + ';margin-bottom:8px">FLIGHT RECORDING</div><div class="msg" style="min-height:36px;margin-bottom:12px;font-weight:normal"></div>' +
    '<div style="display:flex;gap:8px;justify-content:flex-end"><button data-act="share" hidden>SHARE FILE</button><button data-act="copy" hidden>COPY</button><button data-act="close">DONE</button></div></div>';
  box.querySelectorAll("button").forEach(b => { const c = b.dataset.act === "close" ? "#666" : col; b.style.cssText = "font:bold 13px Menlo,monospace;padding:9px 14px;background:#000;color:#fff;border-radius:0;border:2px solid " + c; });
  document.body.appendChild(box); profBox = box;
  const msg = box.querySelector(".msg"), say = s => { msg.textContent = s; };
  let text = "", file = null;
  box.addEventListener("click", e => {
    const act = e.target && e.target.dataset && e.target.dataset.act;
    if (act === "close") { box.remove(); if (profBox === box) profBox = null; }
    else if (act === "copy") { try { navigator.clipboard.writeText(text).then(() => say("Copied. Paste it into the chat."), () => say("Copying didn't work here.")); } catch (err) { say("Copying didn't work here."); } }
    else if (act === "share") {
      const save = () => {                         // no share sheet: a plain download
        const a = document.createElement("a"), url = URL.createObjectURL(file);
        a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
        say("Saved as " + file.name + ". Attach it in the chat.");
      };
      if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).then(() => say("Shared."), err => { if (err.name !== "AbortError") save(); });
      else save();
    }
  });
  say("Packing...");
  try {
    const recs = [];
    for (const M of list) recs.push(await recPack(M));
    text = JSON.stringify({ app: "NOVA", kind: "flight", exportedAt: new Date().toISOString(), recs });
    file = new File([text], "nova-flight-" + new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-") + ".json", { type: "application/json" });
    say(list.length + (list.length > 1 ? " runs, " : " run, ") + recMB(text.length) + ". Tap SHARE FILE and pick Save to Files, then attach the file in the chat.");
    box.querySelectorAll("[hidden]").forEach(b => { b.hidden = false; });
  } catch (e) { say("Couldn't pack the recording: " + (e && e.message || e)); }
}
