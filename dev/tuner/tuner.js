"use strict";
/* NOVA tuner: the page (tuner.html)
   SHIPS and GUNS show every value of dev/tune-data.js with - and + (hold to keep going) or typed in, what it gives, and
   the damage numbers of dev/tuner/damage.js. COMPARE puts every ship, or every gun on one ship, side by side.
   The changes are the ones of the developer menu's TUNE tab, so the game flies with them while that menu is ON. */

const $new = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids.flat().filter(k => k != null)); return e; };
const btn = (label, act, o) => $new("button", Object.assign({ type: "button", textContent: label, onclick: act }, o));
const n1 = v => !Number.isFinite(v) ? "-" : v >= 100 ? String(Math.round(v)) : v.toFixed(v < 10 ? 2 : 1).replace(/\.?0+$/, "");

// ----- what is on the page (kept for the next visit) -----
const VIEW_KEY = "nova.tuner";
const view = { tab: "ships", ship: hullNow().id, partShip: "hull_sparrow", gun: Object.keys(WEAPONS)[0], on: SHIPS[0].id, build: "yours", heavy: true, px: 80, cmp: "ships", sort: "overBolt" };
try { const v = JSON.parse(localStorage.getItem(VIEW_KEY) || "{}"); for (const k in view) if (typeof v[k] === typeof view[k]) view[k] = v[k]; } catch (e) {}
const shipBy = id => SHIPS.find(h => h.id === id);
for (const k of ["ship", "on"]) if (!shipBy(view[k])) view[k] = SHIPS[0].id;
if (!WEAPONS[view.gun]) view.gun = Object.keys(WEAPONS)[0];
if (!FIT_SHIPS.includes(view.partShip)) view.partShip = FIT_SHIPS[0];
if (typeof TUNER_LINK !== "undefined" && TUNER_LINK[2]) { view.tab = "parts"; view.partShip = TUNER_LINK[2]; }
if (!["ships", "guns", "parts", "compare"].includes(view.tab)) view.tab = "ships";
if (!["stock", "yours", "max"].includes(view.build)) view.build = "yours";
view.px = clamp(view.px, 10, 400);
const keepView = () => { try { localStorage.setItem(VIEW_KEY, JSON.stringify(view)); } catch (e) {} };

// ----- pictures, drawn by the game -----
function shipPic(h) { const c = $new("canvas"), s = shipSprite(pal(), 0, h.id, null, true), k = s.width; c.width = c.height = k; c.getContext("2d").drawImage(s, 0, 0); return c; }
function shotPic(look) {                          // cut to what is drawn, since a round is only a few pixels
  const size = 60, big = $new("canvas"), c = $new("canvas"), keep = ctx;
  big.width = big.height = size * FINE; big.fine = FINE;
  ctx = big.getContext("2d", { willReadFrequently: true }); ctx.scale(FINE, FINE); ctx.imageSmoothingEnabled = false;
  try { drawShot({ x: size / 2, y: size / 2 - TOP, vx: 0, vy: -220, look, l0: 0.3, life: 0.3, nvFx: 0, nvPhase: 0 }, pal()); } catch (e) { console.warn("tuner picture " + look + ": " + e.message); }
  const px = ctx.getImageData(0, 0, big.width, big.height).data, n = big.width;
  ctx = keep;
  let x0 = n, x1 = 0, y0 = n, y1 = 0;
  for (let i = 0; i < n * n; i++) if (px[i * 4 + 3]) { const x = i % n, y = Math.floor(i / n); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = c.width = c.height = Math.max(24, x1 - x0 + 3, y1 - y0 + 3);
  if (x1 >= x0) c.getContext("2d").drawImage(big, Math.round((x0 + x1 + 1 - k) / 2), Math.round((y0 + y1 + 1 - k) / 2), k, k, 0, 0, k, k);
  return c;
}

// ----- the values as rows; each returns { el, update } and is built once, so a held button is never replaced under a finger -----
const HOLD = { wait: 400, every: 80, fast: 15, jump: 5 };
function holdBtn(label, name, step) {
  let t = 0, held = false;
  const stop = () => { clearTimeout(t); t = 0; };
  const b = btn(label, () => { if (held) { held = false; return; } step(1); }, { ariaLabel: name });
  b.addEventListener("pointerdown", () => {
    stop(); held = false; let n = 0;
    const go = () => { if (b.disabled) return; held = true; step(++n > HOLD.fast ? HOLD.jump : 1); t = setTimeout(go, HOLD.every); };
    t = setTimeout(go, HOLD.wait);
  });
  for (const e of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(e, stop);
  return b;
}
function valueRow(it, v, now) {                    // now(): { h, st } the notes are worked out with
  const set = n => { tuneSet(it, v, n); refresh(); };
  const label = $new("span"), note = $new("small"), name = $new("div", { className: "name" }, label, note);
  const undo = btn("↺", () => set(v.base(it)), { className: "undo", ariaLabel: "Put " + v.label + " back", title: "Put it back" });
  const el = $new("div", { className: "row" }, name);
  let show;
  if (v.pick) {
    const pick = btn("CHOOSE", () => listOpen(it, v), { className: "wide" });
    if (v.pick === "sound") {
      const play = btn("▶", () => hear(tuneGet(it, v)), { ariaLabel: "Play " + v.label });
      el.append(undo, play, pick); show = cur => { play.disabled = !cur; };
    } else { el.append(undo, btn("TUNE", () => openGun(tuneId(tuneGunOf(it)), it.id), { className: "wide" }), pick); show = () => {}; }
  } else if (v.on) {
    const sw = btn("", () => set(tuneGet(it, v) ? 0 : 1), { className: "wide", ariaLabel: v.label });
    el.append(undo, sw); show = cur => { sw.textContent = cur ? "ON" : "OFF"; sw.disabled = !cur && !tuneFits(it, v, 1); sw.classList.toggle("on", !!cur); };
  } else {
    const step = d => k => set(tuneGet(it, v) + d * v.step * k);
    const less = holdBtn("−", "Less " + v.label, step(-1)), more = holdBtn("+", "More " + v.label, step(1));
    const box = $new("input", { type: "text", inputMode: v.min < 0 ? "text" : "decimal", autocomplete: "off", ariaLabel: v.label });      // the number pad has no minus sign
    box.onfocus = () => box.select();
    box.onchange = () => { const n = parseFloat(box.value.replace(",", ".").replace("−", "-")); if (Number.isFinite(n)) set(n); else refresh(); };
    box.onkeydown = e => { if (e.key === "Enter") box.blur(); };
    el.append(undo, less, box, more);
    const past = (cur, d) => !tuneFits(it, v, tuneRound(cur + d * v.step));      // over the points
    show = (cur, off) => { less.disabled = off || cur <= v.min || past(cur, -1); more.disabled = off || cur >= v.max || past(cur, 1); box.disabled = off; if (document.activeElement !== box || +box.value !== cur) box.value = cur; };
  }
  return { el, update() {
    const { h, st, o } = now(), cur = tuneGet(it, v), off = !tuneUsable(it, v), diff = !off && tuneChanged(it, v), was = v.base(it);
    label.textContent = v.label; label.className = diff ? "tuned" : "";
    note.textContent = (v.pick ? tuneName(v, cur) : v.note(it, h, st, o).toLowerCase()) + (diff ? "  (changed from " + (v.pick ? tuneName(v, was) : v.on ? (was ? "on" : "off") : was) + ")" : "");
    el.style.display = tuneIsGun(it) && !tuneModeVisible(it, v) ? "none" : "";
    el.classList.toggle("off", off); undo.classList.toggle("no", !diff); show(cur, off);
  } };
}
function valueCard(title, it, vals, now) {
  const rows = vals.map(v => valueRow(it, v, now));
  return { el: $new("section", { className: "card" }, $new("h3", { textContent: title }), rows.map(r => r.el)), update() { rows.forEach(r => r.update()); } };
}

// ----- the settings of the numbers -----
function seg(opts, key, after) {
  const all = opts.map(([id, label]) => btn(label, () => { view[key] = id; keepView(); (after || refresh)(); }));
  return { el: $new("div", { className: "seg" }, all), update() { all.forEach((b, i) => { b.classList.toggle("on", view[key] === opts[i][0]); b.ariaPressed = String(view[key] === opts[i][0]); }); } };
}
function numberOpts() {
  const parts = [seg([["stock", "STOCK"], ["yours", "YOUR SAVE"], ["max", "MAXED"]], "build"), seg([[false, "ALIEN"], [true, "BOSS, ELITE"]], "heavy")];
  const px = $new("input", { type: "range", min: 10, max: 400, step: 5, ariaLabel: "Distance to the target" }), says = $new("span");
  px.oninput = () => { view.px = +px.value; keepView(); refresh(); };
  return { el: $new("div", { className: "opts" }, parts.map(p => p.el), $new("label", { className: "dist" }, says, px)),
    update() { parts.forEach(p => p.update()); px.value = view.px; says.textContent = "AT " + view.px + " PX"; } };
}
const target = () => ({ px: view.px, heavy: view.heavy });

// ----- the DAMAGE card: the same gun with and without signature bolts, in and out of OVERDRIVE -----
const DMG_ROWS = [
  ["Damage/s, rounds only", (R, B) => R.dps.toFixed(1), "big"],
  ["Damage/s, with bolts", (R, B) => B.dps.toFixed(1), "big"],
  ["Bolts add", (R, B) => !B.bolts ? "-" : R.dps ? (B.dps >= R.dps ? "+" : "") + Math.round((B.dps / R.dps - 1) * 100) + "%" : B.dps ? "all of it" : "-"],
  ["Bolts a minute", (R, B) => n1(B.bolts)],
  ["Rounds a second", (R, B) => n1(R.rate) + (R.held ? " *" : "")],
  ["Seconds between shots", (R, B) => R.gap.toFixed(3)],
  ["Shots on screen", (R, B) => String(R.room)],
];
const DMG_HITS = [
  ["Damage a hit", r => r.dmg ? n1(r.dmg) : "-", (r, C) => C ? n1(r.bDmg) : "-"],
  ["Range, px", r => r.dmg ? String(Math.round(r.range)) : "-", (r, C) => C ? Math.round(r.bRange) + (C.toEdge ? " +" : "") : "-"],
];
function damageCard(get) {                         // get(): { h, st, gun }, worked out with the values as they are when it is called
  const el = $new("section", { className: "card" });
  return { el, update() {
    const work = () => { const g = get(); return { ...dmgAll(g.gun, g.st, { ...target(), ship: g.h }), C: g.gun.charged }; };
    const a = work(), was = dmgShipped(work), h = get().h;
    const cell = f => { const x = f(a), y = f(was); return $new("td", {}, x, x !== y ? $new("small", { textContent: "was " + y }) : null); };
    const head = (...t) => $new("tr", {}, t.map(x => $new("th", { textContent: x })));
    el.replaceChildren($new("h3", { textContent: "DAMAGE" }),
      $new("table", {}, head("", "NORMAL", "OVERDRIVE"), DMG_ROWS.map(([name, f, cls]) => $new("tr", { className: cls || "" }, $new("td", { textContent: name }),
        cell(q => f(q.round, q.bolt)), cell(q => f(q.overRound, q.overBolt))))),
      $new("table", {}, head("", "ROUND", "BOLT"), DMG_HITS.map(([name, r, b]) => $new("tr", {}, $new("td", { textContent: name }), cell(q => r(q.round)), cell(q => b(q.round, q.C))))));
    const notes = ["One target, every shot hits, ship standing still. Splash is not counted."];
    if (!a.round.hits) notes.unshift("Out of range: the rounds stop short of " + view.px + " px.");
    if (a.round.held || a.overRound.held) notes.push("* The limit of shots on screen slows it down at this distance.");
    if (!a.C) notes.push("This gun has no signature bolt.");
    else if (a.C.toEdge) notes.push("+ A bolt fired nearer the edge than that still flies all the way to it.");
    el.append(...notes.map(t => $new("p", { className: "note", textContent: t })));
  } };
}
// every stat as the game works it out
function statsCard(get) {
  const el = $new("section", { className: "card stats" });
  return { el, update() {
    const st = get().st, was = dmgShipped(() => get().st);
    el.replaceChildren($new("h3", { textContent: "ALL STATS" }), $new("table", {}, STAT_IDS.map(id => $new("tr", {}, $new("td", { textContent: tuneStatName(id) }),
      $new("td", { className: st[id] !== was[id] ? "tuned" : "", textContent: devNum(st[id]) + (statAtMax(id, st[id]) ? " (limit)" : "") + (st[id] !== was[id] ? "  (was " + devNum(was[id]) + ")" : "") })))));
  } };
}

// the points of a ship or gun against its cap
function pointsLine(it) {
  const says = $new("b"), fill = $new("i"), el = $new("div", { className: "points" }, says, $new("div", { className: "bar" }, fill));
  return { el, update() {
    const p = tunePoints(it), cap = tuneCap(it), over = p > cap;
    el.hidden = cap === Infinity;
    says.textContent = tunePointsText(it) + (over ? ", OVER ITS CAP" : ""); el.classList.toggle("over", over);
    fill.style.width = clamp(p / cap * 100, 0, 100) + "%";
  } };
}

// ----- the pages -----
// ----- PARTS: balance any fitted part, without buying it or changing the player's builds -----
const previewFits = {};
let editSlot = "nose";
function previewFit(h) { return previewFits[h.id] || (previewFits[h.id] = tuneCopy(yardFit(h.id) || fitClean({}, h.id))); }
function partPreview(h, fit) {
  const base = view.build === "yours" ? shipBuild(h) : view.build === "max" ? fullBuild(h) : {};
  const o = { ...base, ship: h, fit, orbs: [] };
  return { h, o, st: computeStats(o), gun: shipGun(h, fit) };
}
function partNumber(p, v) {
  const box = $new("input", { type: "number", min: v.min, max: v.max, step: v.step, ariaLabel: v.key });
  const set = n => { if (Number.isFinite(n)) tuneSet(p, v, n); refresh(); };
  box.onchange = () => set(box.value === "" ? tuneGet(p, v) : +box.value);
  const undo = btn("↺", () => set(v.base(p)), { className: "undo", title: "Restore " + v.key });
  const el = $new("div", { className: "part-value" }, box, undo);
  return { el, update() {
    const cur = tuneGet(p, v), diff = tuneChanged(p, v);
    if (document.activeElement !== box || +box.value !== cur) box.value = cur;
    box.classList.toggle("tuned", diff); undo.classList.toggle("no", !diff);
    box.title = diff ? "Shipped: " + v.base(p) : v.key;
  } };
}
// Signed point estimate from the current ship pricing. Not a part cap; no refund cap, art or signature-bolt price.
function partEstimate(boons, mass) {
  const prices = CFG.points.ships.price;
  const cost = (price, x) => {
    if (price == null) return 0;
    const [a, from, b] = Array.isArray(price) ? price : [price, Infinity, price];
    const at = (from < 0 ? x < from : x > from) ? from : x;
    return a * at + b * (x - at);
  };
  return Object.entries(boons).reduce((n, [k, v]) => n + cost(prices["boons." + k], v), cost(prices.mass, mass));
}
function partReopen() { const scroll = main.scrollTop; open(); main.scrollTop = scroll; }
function partsPage(h) {
  const fit = previewFit(h), slot = editSlot, p = FIT_PART[fit[slot][0]], lvl = fit[slot][1], editable = tunePartIs(p);
  const now = () => partPreview(h, fit), choose = (s, id, lv) => {
    if (legendFull(fit, id)) return;
    fit[s] = [id, clamp(lv, 1, partMax(id))]; editSlot = s; partReopen();
  };
  const setLevels = n => { for (const [s, [id]] of Object.entries(fit)) fit[s] = [id, Math.min(n, partMax(id))]; partReopen(); };
  const loadFit = () => { previewFits[h.id] = tuneCopy(yardFit(h.id) || fitClean({}, h.id)); partReopen(); };
  const picker = $new("section", { className: "card" }, $new("h3", { textContent: "PREVIEW BUILD" }),
    $new("div", { className: "seg" }, btn("ALL L1", () => setLevels(1)), btn("ALL MAX", () => setLevels(FIT_MAX)), btn("YOUR FIT", loadFit)),
    $new("p", { className: "note", textContent: "Pick any part and level, including unowned parts. This preview never changes your saved fit; the two-legendary limit still applies." }));
  for (const [s, [id, lv]] of Object.entries(fit)) {
    const select = $new("select", { ariaLabel: s + " part" }, fitChoices(h.id, s).map(q =>
      $new("option", { value: q.id, textContent: q.name + (q.legend ? " ★" : ""), disabled: legendFull(fit, q.id) })));
    select.value = id; select.onchange = () => choose(s, select.value, lv);
    const level = $new("select", { ariaLabel: s + " level" }, Array.from({ length: partMax(id) }, (_, i) =>
      $new("option", { value: String(i + 1), textContent: "L" + (i + 1) })));
    level.value = String(lv); level.onchange = () => choose(s, id, +level.value);
    picker.append($new("div", { className: "part-fit" }, btn(SHIP_PARTS.slots.find(q => q.id === s).name, () => { editSlot = s; partReopen(); }, { className: s === slot ? "on" : "" }), select, level));
  }
  const editor = $new("section", { className: "card" }, $new("h3", { textContent: fitName(p) + (p.legend ? " ★" : "") + " · LEVEL " + lvl }));
  const fields = [], editRows = new Set();
  if (editable) {
    const mass = partNumber(p, TUNE_PART_VAL.mass); fields.push(mass);
    const reset = btn("RESET PART", () => { tuneReset([p]); partReopen(); }, { className: "warn" });
    editor.append($new("p", { className: "note", textContent: "Edit the base boon levels, growth per upgrade, and one-time bonuses at each milestone. Zero removes that contribution. Edits apply to the part definition, not just this preview." }),
      $new("div", { className: "part-fit" }, $new("span", { textContent: "Mass change" }), mass.el, reset));
    const prefixes = ["boons", "grow", ...Array.from({ length: FIT_MAX - 1 }, (_, i) => "at." + (i + 2))];
    const table = $new("table", { className: "part-edit" }, $new("tr", {}, ["BOON", "L1", "PER LEVEL", ...prefixes.slice(2).map(k => "AT L" + k.slice(3))].map(k => $new("th", { textContent: k }))));
    const addRow = b => {
      if (editRows.has(b.id)) return;
      editRows.add(b.id);
      const row = prefixes.map(k => partNumber(p, TUNE_PART_VAL[k + "." + b.id]));
      fields.push(...row);
      table.append($new("tr", {}, $new("td", { textContent: b.id }), ...row.map(f => $new("td", {}, f.el))));
    };
    BOONS.forEach(b => { if (prefixes.some(k => { const v = TUNE_PART_VAL[k + "." + b.id]; return tuneGet(p, v) !== 0 || tuneChanged(p, v); })) addRow(b); });
    const add = $new("select", { ariaLabel: "Add a boon" }, $new("option", { value: "", textContent: "ADD BOON…" }), BOONS.map(b => $new("option", { value: b.id, textContent: b.id })));
    add.onchange = () => { if (BOON[add.value]) addRow(BOON[add.value]); add.value = ""; refresh(); };
    editor.append($new("div", { className: "scroll" }, table), add);
  } else {
    editor.append($new("p", { className: "note", textContent: "Main guns are not leveled. Tune this weapon on the GUNS page; this ship keeps its own signature bolt." }),
      btn("TUNE GUN", () => { const w = now().gun; openGun(tuneId(tuneIsGun(w) ? w : Object.getPrototypeOf(w)), h.id); }));
  }
  const levels = $new("section", { className: "card" }), totals = $new("section", { className: "card" });
  const opts = numberOpts(), stats = statsCard(now), damage = damageCard(now);
  parts = [opts, { update() {
    fields.forEach(f => f.update());
    const lvls = Array.from({ length: partMax(p.id) }, (_, i) => i + 1);
    const sums = lvls.map(n => fitBoons({ [slot]: [p.id, n] }));
    const builds = lvls.map(n => partPreview(h, { ...fit, [slot]: [p.id, n] }));
    const tr = (name, values) => $new("tr", {}, $new("td", { textContent: name }), values.map((v, i) => $new("td", { className: lvls[i] === lvl ? "tuned" : "", textContent: typeof v === "number" ? devNum(v) : String(v) })));
    const changed = STAT_IDS.filter(id => builds.some(g => g.st[id] !== builds[0].st[id]));
    levels.replaceChildren($new("h3", { textContent: "UPGRADE LEVELS" }),
      $new("div", { className: "scroll" }, $new("table", {},
        $new("tr", {}, $new("th", { textContent: "CUMULATIVE BOONS" }), lvls.map(n => $new("th", { textContent: "L" + n }))),
        BOONS.filter(b => sums.some(a => a[b.id])).map(b => tr(b.id, sums.map(a => a[b.id] || 0))),
        tr("Est. points", sums.map(a => partEstimate(a, p.mass || 0))),
        $new("tr", {}, $new("th", { textContent: "RESULTING SHIP STATS" }), lvls.map(n => $new("th", { textContent: "L" + n }))),
        changed.map(id => tr(tuneStatName(id), builds.map(g => g.st[id]))),
        tr("Fire gap (s)", builds.map(g => g.st.fireGap * (g.gun.gapMul || 1))),
        tr("Range (px)", builds.map(g => g.st.shotSpeed * g.st.shotLife * (g.gun.speedMul || 1) * (g.gun.lifeMul || 1))))),
      $new("p", { className: "note", textContent: "Points are signed estimates using current ship-boon prices, without the refund cap, silhouette or signature-bolt value. No cap is enforced." }));
    const g = now(), mass = massOf(h, fit), boons = fitBoons(fit);
    totals.replaceChildren($new("h3", { textContent: "FULL BUILD" }),
      $new("p", { textContent: "Mass " + devNum(mass) + " · Launch " + devNum(g.st.thrust * (h.sail ? h.sail.push : 1) / mass) + " px/s² · Part points ≈ " + devNum(Object.values(fit).reduce((a, [id, n]) => a + partEstimate(fitBoons({ [FIT_PART[id].slot]: [id, n] }), FIT_PART[id].mass || 0), 0)) }),
      $new("p", { className: "note", textContent: "All fitted part boons: " + Object.entries(boons).filter(([, n]) => n).map(([k, n]) => k + " " + (n > 0 ? "+" : "") + n).join(", ") }),
      $new("p", { className: "note", textContent: "Preview excludes orbiters and in-run buffs. STOCK / YOUR SAVE / MAXED sets mastery and permanent upgrades; the chosen part levels stay as selected." }));
  } }, stats, damage];
  return [$new("div", { className: "head" }, $new("div", { className: "grow" }, $new("h2", { textContent: h.name + " PARTS" }))), opts.el,
    $new("div", { className: "part-cards" }, picker, editor, levels, totals, stats.el, damage.el)];
}

let parts = [];                                    // what refresh() brings up to date
function resetBtn(it) {
  const b = btn("RESET", () => { tuneReset([it]); refresh(); }, { className: "warn" });
  return { el: b, update() { b.disabled = !tuneIsTuned(it); } };
}
function shipPage(h) {
  const now = () => dmgBuild(h, view.build), reset = resetBtn(h), points = pointsLine(h), opts = numberOpts(), sub = $new("div", { className: "dim" });
  const info = { update() {
    const g = now(), own = tuneGunOf(h);
    sub.textContent = h.cls + "  ·  rating " + shipRating(g.st, h, g.gun) + "  ·  " + g.gun.name + (WEAPONS[h.weapon] !== own && view.build !== "stock" ? " (fitted in the Shipyard, instead of " + WEAPONS[h.weapon].name + ")" : "");
  } };
  const cards = [damageCard(now), ...TUNE_PAGES.map(p => valueCard(p.name === "OTHER" ? "ABILITY, SALVAGE" : p.name, h, p.vals, now)), statsCard(now)];
  parts = [reset, points, opts, info, ...cards];
  return [$new("div", { className: "head" }, shipPic(h), $new("div", { className: "grow" }, $new("h2", { textContent: h.name }), sub, points.el), reset.el), opts.el, $new("div", { className: "cards" }, cards.map(c => c.el))];
}
function gunPage(w) {
  const h = () => shipBy(view.on), now = () => { const g = dmgBuild(h(), view.build); return { ...g, gun: w }; };
  const on = $new("select", { ariaLabel: "Ship the numbers are for", onchange: () => { view.on = on.value; keepView(); refresh(); } },
    SHIPS.map(x => $new("option", { value: x.id, textContent: "ON " + x.name })));
  const reset = resetBtn(w), points = pointsLine(w), opts = numberOpts(), sub = $new("div", { className: "dim" });
  opts.el.prepend(on);
  const info = { update() {
    const users = SHIPS.filter(x => tuneGunOf(x) === w).map(x => x.name);
    on.value = view.on; sub.textContent = (w.charged ? "Signature bolt: " + w.charged.name + "  ·  " : "") + (users.length ? "flown by " + users.join(", ") : "on no ship right now");
  } };
  const cards = [damageCard(now), ...TUNE_GUN_PAGES.map(p => [p, tuneGunAllRows(w, p)]).filter(([, vals]) => vals.length)
    .map(([p, vals]) => valueCard({ BOLT: "SIGNATURE BOLT", "BOLT 2": "SIGNATURE BOLT, AIM AND EXTRAS" }[p.name] || p.name, w, vals, now))];
  parts = [reset, points, opts, info, ...cards];
  return [$new("div", { className: "head" }, shotPic(w.look), w.charged ? shotPic(w.charged.look) : null, $new("div", { className: "grow" }, $new("h2", { textContent: w.name }), sub, points.el), reset.el),
    opts.el, $new("div", { className: "cards" }, cards.map(c => c.el))];
}
// COMPARE: { id, name, get(row), dir: 1 more is better, -1 less is better, 0 neither }
const CMP = [
  { id: "round", name: "ROUNDS\nDMG/S", get: r => Math.round(r.d.round.dps * 10) / 10, dir: 1 },
  { id: "bolt", name: "+ BOLTS\nDMG/S", get: r => Math.round(r.d.bolt.dps * 10) / 10, dir: 1 },
  { id: "overRound", name: "OVERDRIVE\nROUNDS", get: r => Math.round(r.d.overRound.dps * 10) / 10, dir: 1 },
  { id: "overBolt", name: "OVERDRIVE\n+ BOLTS", get: r => Math.round(r.d.overBolt.dps * 10) / 10, dir: 1 },
  { id: "perMin", name: "BOLTS\nA MINUTE", get: r => r.d.bolt.bolts, dir: 1 },
  { id: "gap", name: "FIRE GAP\nSECONDS", get: r => r.d.round.gap, dir: -1 },
  { id: "range", name: "RANGE\nPX", get: r => r.d.round.range || r.d.round.bRange, dir: 1 },
  { id: "room", name: "SHOTS ON\nSCREEN", get: r => r.d.round.room, dir: 1 },
  { id: "launch", name: "LAUNCH\nPX/S/S", ship: true, get: r => r.st.thrust * (r.h.sail ? r.h.sail.push : 1) / massOf(r.h, r.o.fit), dir: 1 },
  { id: "speed", name: "TOP SPEED\nPX/S", ship: true, get: r => r.st.topSpeed, dir: 1 },
  { id: "turn", name: "TURN\nRAD/S", ship: true, get: r => r.st.turnRate, dir: 1, stat: "turnRate" },
  { id: "drag", name: "DRAG", ship: true, get: r => r.st.drag, dir: 0 },
  { id: "fuel", name: "FUEL\nSECONDS", ship: true, get: r => r.st.fuel, dir: 1 },
  { id: "size", name: "HITBOX\nPX", ship: true, get: r => r.st.hitRadius, dir: -1 },
  { id: "mass", name: "MASS", ship: true, get: r => massOf(r.h, r.o.fit), dir: 0 },
  { id: "points", name: "POINTS", get: r => tunePoints(r.it), dir: 0 },
  { id: "rating", name: "RATING", ship: true, get: r => shipRating(r.st, r.h, r.gun), dir: 1 },
];
function comparePage() {
  const which = seg([["ships", "EVERY SHIP"], ["guns", "EVERY GUN"]], "cmp", open), opts = numberOpts(), guns = view.cmp === "guns";
  const on = $new("select", { ariaLabel: "Ship that carries the guns", onchange: () => { view.on = on.value; keepView(); refresh(); } }, SHIPS.map(x => $new("option", { value: x.id, textContent: "ON " + x.name })));
  opts.el.prepend(which.el, ...(guns ? [on] : []));
  const cols = CMP.filter(c => !guns || !c.ship), table = $new("table", { className: "cmp" });
  const rows = () => (guns ? TUNE_GUNS.map(w => ({ ...dmgBuild(shipBy(view.on), view.build), gun: w, it: w, name: w.name })) : SHIPS.map(h => ({ ...dmgBuild(h, view.build), it: h, name: h.name })))
    .map(r => { const q = { ...r, d: dmgAll(r.gun, r.st, { ...target(), ship: r.h }) }; return { it: r.it, name: r.name, vals: cols.map(c => c.get(q)) }; });
  parts = [which, opts, { update() {
    on.value = view.on;
    const all = rows(), was = new Map(dmgShipped(rows).map(r => [r.it, r])), k = Math.max(0, cols.findIndex(c => c.id === view.sort)), dir = cols[k].dir || 1;
    all.sort((a, b) => (b.vals[k] - a.vals[k]) * dir);
    const best = cols.map((c, i) => c.dir ? all.reduce((m, r) => c.dir > 0 ? Math.max(m, r.vals[i]) : Math.min(m, r.vals[i]), c.dir > 0 ? -Infinity : Infinity) : null);
    table.replaceChildren($new("tr", {}, $new("th", {}, $new("button", { type: "button", disabled: true, textContent: guns ? "GUN" : "SHIP" })), cols.map((c, i) => $new("th", { className: i === k ? "on" : "" }, btn(c.name, () => { view.sort = c.id; keepView(); refresh(); })))),
      ...all.map(r => $new("tr", {}, $new("td", {}, btn(r.name, () => guns ? openGun(tuneId(r.it), view.on) : openShip(r.it.id), { className: tuneIsTuned(r.it) ? "tuned" : "" })),
        r.vals.map((v, i) => { const w = was.get(r.it).vals[i]; return $new("td", { className: n1(v) === n1(best[i]) ? "best" : "" }, n1(v), cols[i].stat && statAtMax(cols[i].stat, v) ? $new("small", { textContent: "limit" }) : null, n1(v) !== n1(w) ? $new("small", { textContent: "was " + n1(w) }) : null); }))));
  } }];
  return [opts.el, $new("div", { className: "scroll" }, table),
    $new("p", { className: "note", textContent: "Tap a heading to sort, a name to tune it. Green is the best in its column. Damage is to one target that every shot hits, without splash; orbiters are not in the gun's numbers. Any ship can buy Overdrive at a depot." })];
}

// ----- the frame around them -----
const main = $new("main", { id: "main" }), list = $new("nav", { id: "list" }), bar = $new("header", { id: "bar" });
const openShip = id => { view.tab = "ships"; view.ship = id; open(); };
const openGun = (id, on) => { view.tab = "guns"; view.gun = id; if (on) view.on = on; open(); };
const tabs = [["ships", "SHIPS"], ["guns", "GUNS"], ["parts", "PARTS"], ["compare", "COMPARE"]].map(([id, label]) => [id, btn(label, () => { view.tab = id; open(); })]);
const changesBtn = btn("", changesOpen);
let listed = "", listBtns = [];
function drawList() {
  list.hidden = view.tab === "compare"; list.style.display = list.hidden ? "none" : "";
  if (listed === view.tab) return;
  listed = view.tab;
  listBtns = (view.tab === "guns" ? TUNE_GUNS : view.tab === "ships" ? SHIPS : view.tab === "parts" ? SHIPS.filter(h => FIT_SHIPS.includes(h.id)) : []).map(it => {
    const gun = tuneIsGun(it), name = $new("span", { textContent: it.name });
    return [it, name, btn("", () => gun ? openGun(tuneId(it), (SHIPS.find(h => tuneGunOf(h) === it) || shipBy(view.on)).id) : view.tab === "parts" ? (view.partShip = it.id, open()) : openShip(it.id))];
  });
  list.replaceChildren(...listBtns.map(([it, name, b]) => { b.append(tuneIsGun(it) ? shotPic(it.look) : shipPic(it), $new("div", {}, name, $new("small", { textContent: tuneIsGun(it) ? (it.charged || {}).name || "NO SIGNATURE BOLT" : it.cls }))); return b; }));
}
function open() {                                  // build the page picked
  keepView(); drawList();
  main.replaceChildren(...(view.tab === "ships" ? shipPage(shipBy(view.ship)) : view.tab === "guns" ? gunPage(WEAPONS[view.gun]) : view.tab === "parts" ? partsPage(shipBy(view.partShip)) : comparePage()).filter(Boolean));
  main.scrollTop = 0;
  refresh();
  const cur = listBtns.find(([it]) => tuneId(it) === (view.tab === "guns" ? view.gun : view.tab === "parts" ? view.partShip : view.ship));
  if (cur && !list.hidden) cur[2].scrollIntoView({ block: "nearest", inline: "nearest" });
}
const changeCount = () => tuneAll().reduce((n, it) => n + Object.keys(tuneDiff(it)).length, 0);
function refresh() {                               // bring its numbers up to date
  parts.forEach(p => p.update());
  for (const [id, b] of tabs) b.classList.toggle("on", view.tab === id);
  for (const [it, name, b] of listBtns) { name.className = (view.tab === "parts" ? SHIP_PARTS.parts[it.id].some(p => tuned.parts[p.id]) : tuneIsTuned(it)) ? "tuned" : ""; b.classList.toggle("on", tuneId(it) === (tuneIsGun(it) ? view.gun : view.tab === "parts" ? view.partShip : view.ship)); }
  const n = changeCount();
  changesBtn.textContent = "CHANGES (" + n + ")"; changesBtn.classList.toggle("warn", n > 0);
}

// ----- pages over the page -----
let over = null;
function overClose() { if (over) over.remove(); over = null; }
function overOpen(title, ...kids) {
  overClose();
  over = $new("div", { id: "over", onclick: e => { if (e.target === over) overClose(); } }, $new("div", { role: "dialog", ariaLabel: title }, $new("div", { className: "top" }, $new("h2", { textContent: title }), btn("DONE", overClose)), kids));
  document.body.append(over);
}
window.addEventListener("keydown", e => { if (e.key === "Escape") overClose(); });
function hear(name) { unlockAudio(); muted = false; if (name) playSound(name); }      // PLAY is heard here even when the game is muted
function listOpen(it, v) {
  const names = v.pick === "weapon" ? Object.keys(WEAPONS) : (v.none ? [""] : []).concat(Object.keys(SOUNDS)), all = [];
  const mark = () => all.forEach(([n, b]) => b.classList.toggle("on", n === tuneGet(it, v)));
  for (const n of names) all.push([n, btn(tuneName(v, n), () => { tuneSet(it, v, n); if (v.pick === "sound") hear(n); refresh(); mark(); })]);
  overOpen(it.name + ": " + v.label, v.pick === "sound" ? $new("div", { className: "dim", textContent: "Tap one to hear it and use it." }) : null, $new("div", { className: "grid" }, all.map(a => a[1])));
  mark();
  const cur = all.find(([n]) => n === tuneGet(it, v)); if (cur) cur[1].scrollIntoView({ block: "center" });
}
const devOn = () => { try { return localStorage.getItem("nova.devMode") === "1"; } catch (e) { return false; } };
function changesOpen() {
  const n = changeCount(), text = $new("textarea", { readOnly: true, spellcheck: false, value: n ? tuneText() : "Nothing is changed: every value is as data/config/ has it.", ariaLabel: "The changes" });
  const says = $new("div", { className: "dim" }), dev = btn("", () => { try { localStorage.setItem("nova.devMode", devOn() ? "0" : "1"); } catch (e) {} mark(); });
  let stored = false;
  try { stored = !n || !!localStorage.getItem(TUNE_KEY); } catch (e) {}
  const mark = () => {
    const on = devOn() || TUNER_FROM === "NOVA-dev.html";
    dev.textContent = "DEVELOPER MENU: " + (on ? "ON" : "OFF"); dev.classList.toggle("on", on); dev.disabled = TUNER_FROM === "NOVA-dev.html";
    says.textContent = !stored ? "This browser didn't keep the changes, so the game won't see them. Copy them before you close the page."
      : on ? "The game on this device flies with these changes. Copy them and paste them to Claude to make them permanent."
      : "The game only uses these changes while its developer menu is ON. Copy them and paste them to Claude to make them permanent.";
  };
  const copy = btn("COPY", () => {
    const old = () => { text.focus(); text.select(); text.setSelectionRange(0, text.value.length); let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} copy.textContent = ok ? "COPIED" : "SELECT AND COPY IT"; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text.value).then(() => { copy.textContent = "COPIED"; }, old); else old();
  }, { className: "on", disabled: !n });
  const reset = btn("RESET ALL", () => { if (reset.textContent !== "SURE?") { reset.textContent = "SURE?"; return; } tuneReset(tuneAll()); refresh(); overClose(); }, { className: "warn", disabled: !n });
  mark();
  overOpen("CHANGES", says, text, $new("div", { className: "foot" }, copy, reset, dev));
}

bar.append($new("h1", { textContent: "NOVA TUNER" }), ...tabs.map(t => t[1]), $new("span", { className: "gap" }), changesBtn);
if (TUNER_FROM) bar.append(btn("BACK TO GAME", () => { location.href = TUNER_FROM; }));
document.getElementById("app").append(bar, $new("div", { id: "body" }, list, main));
for (const e of ["gesturestart", "contextmenu"]) document.addEventListener(e, ev => { if (!(ev.target.closest && ev.target.closest("input, textarea"))) ev.preventDefault(); });
tuneOnReload = () => view.tab === "parts" ? open() : refresh();
open();
