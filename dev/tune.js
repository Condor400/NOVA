"use strict";
/* NOVA dev: tuning
   The developer menu's TUNE tab: change any ship's boons, mass, growth, glide, sail, weapon and sounds, and each
   weapon's own values and sounds, with buttons. COPY CHANGES lists what differs from data/config/, to be written into
   it. BIG PAGE opens the same values, with damage numbers, on a page of their own (tuner.html).
   A run flown on a tuned ship or gun is marked "tune" in the run stats, with the changes in m.tune.
   The values and the changes are in dev/tune-data.js. Loaded by NOVA-dev.js, or by NOVA.html (SETTINGS). */

// ----- run stats: mark a run once it is flown on a tuned ship or gun -----
const tuneGameUpdate = update;
update = function (dt) {
  tuneGameUpdate(dt);
  if (state !== "play" || !runSt) return;
  const h = hullNow(), w = tuneGunOf(h), id = tuneId(w);
  const fitted = Object.values(shipFit(h) || {}).map(([id]) => FIT_PART[id]).filter(p => tuned.parts[p.id]);
  if (!tuned.ships[h.id] && !tuned.weapons[id] && !fitted.length && !tuneIsTuned(PHYS_TUNE)) return;
  statFlag("tune");
  runSt.m.tune = Object.assign(tuneDiff(h), Object.fromEntries(Object.entries(tuneDiff(w)).map(([k, d]) => ["weapons." + id + "." + k, d])),
    ...fitted.map(p => Object.fromEntries(Object.entries(tuneDiff(p)).map(([k, d]) => ["parts." + p.id + "." + k, d]))),
    Object.fromEntries(Object.entries(tuneDiff(PHYS_TUNE)).map(([k,d])=>["physics."+k,d])));
};

// ----- the tab: a ship's pages, its weapon's pages (tuneInGun), or a list to choose from (tuneList) -----
let tuneShipId = "", tunePage = 0, tuneGunPage = 0, tuneInGun = false, tuneList = null, tuneSure = "", tuneSureT = 0, tuneHold = null;
const tuneShip = () => SHIPS.find(h => h.id === tuneShipId) || hullNow();
const tuneIt = () => tuneInGun ? tuneGunOf(tuneShip()) : tuneShip();
const tuneRows = it => tuneInGun ? tuneGunRows(it, TUNE_GUN_PAGES[tuneGunPage]) : TUNE_PAGES[tunePage].vals;
const TUNE_ROW_Y = i => 76 + i * 17, TUNE_ORANGE = "#ffb43a";
const TUNE_HOLD = { wait: 400, every: 80, fast: 15, jump: 5 };   // holding - or +: ms before it repeats, ms between steps, steps before it speeds up, steps at once then
const TUNE_LIST_ROWS = 10, TUNE_LIST_PER = TUNE_LIST_ROWS * 2;   // a list page: two columns
function tuneListOpen(it, v) {
  const names = v.pick === "weapon" ? Object.keys(WEAPONS) : (v.none ? [""] : []).concat(Object.keys(SOUNDS));
  tuneList = { it, v, names, page: Math.max(0, Math.floor(names.indexOf(tuneGet(it, v)) / TUNE_LIST_PER)) };
}
function tuneListButtons(B) {
  const { it, v, names, page } = tuneList, pages = Math.ceil(names.length / TUNE_LIST_PER), cur = tuneGet(it, v);
  B.push({ x: 14, y: 44, w: 44, h: 14, label: "< DONE", act: () => { tuneList = null; } });
  names.slice(page * TUNE_LIST_PER, (page + 1) * TUNE_LIST_PER).forEach((n, i) => B.push({ x: i < TUNE_LIST_ROWS ? 14 : 123, y: 62 + (i % TUNE_LIST_ROWS) * 15, w: 105, h: 14,
    label: tuneName(v, n), on: n === cur, quiet: v.pick === "sound", act: () => { tuneSet(it, v, n); if (v.pick === "sound") playSound(n); } }));
  if (pages < 2) return;
  B.push({ x: 14, y: 216, w: 62, h: 16, label: "<", off: page <= 0, act: () => { tuneList.page--; } });
  B.push({ x: 166, y: 216, w: 62, h: 16, label: ">", off: page >= pages - 1, act: () => { tuneList.page++; } });
}
function tuneButtons(B) {
  if (tuneList) { tuneListButtons(B); return; }
  const h = tuneShip(), it = tuneIt(), n = SHIPS.indexOf(h), pages = tuneInGun ? TUNE_GUN_PAGES : TUNE_PAGES, at = tuneInGun ? tuneGunPage : tunePage;
  const pw = Math.floor((214 - pages.length + 1) / pages.length);
  const ship = d => () => { tuneShipId = SHIPS[(n + d + SHIPS.length) % SHIPS.length].id; tuneSure = ""; };
  if (tuneInGun) B.push({ x: 14, y: 44, w: 34, h: 14, label: "< SHIP", act: () => { tuneInGun = false; tuneSure = ""; } });
  else B.push({ x: 14, y: 44, w: 34, h: 14, label: "<", act: ship(-1) }, { x: 194, y: 44, w: 34, h: 14, label: ">", act: ship(1) });
  pages.forEach((p, i) => B.push({ x: 14 + i * (pw + 1), y: 60, w: pw, h: 13, label: p.name.slice(0,4), act: () => { if (tuneInGun) tuneGunPage = i; else tunePage = i; }, on: i === at }));
  tuneRows(it).forEach((v, i) => {
    const y = TUNE_ROW_Y(i), cur = tuneGet(it, v), off = !tuneUsable(it, v);
    if (v.pick) {
      if (v.pick === "weapon") B.push({ x: 122, y, w: 36, h: 15, label: "TUNE", act: () => { tuneInGun = true; tuneSure = ""; } });
      else B.push({ x: 122, y, w: 36, h: 15, label: "PLAY", quiet: true, off: !cur, act: () => playSound(cur) });
      B.push({ x: 162, y, w: 36, h: 15, label: "CHOOSE", act: () => tuneListOpen(it, v) });
    } else if (v.on) B.push({ x: 122, y, w: 76, h: 15, label: cur ? "ON" : "OFF", off: !cur && !tuneFits(it, v, 1), act: () => tuneSet(it, v, cur ? 0 : 1), on: !!cur });
    else for (const d of [-1, 1]) B.push({ x: d < 0 ? 122 : 174, y, w: 24, h: 15, label: d < 0 ? "-" : "+", off: off || (d < 0 ? cur <= v.min : cur >= v.max) || !tuneFits(it, v, tuneRound(cur + d * v.step)),
      act: () => tuneSet(it, v, tuneGet(it, v) + d * v.step), hold: k => tuneSet(it, v, tuneGet(it, v) + d * v.step * k) });
    if (tuneChanged(it, v) && !off) B.push({ x: 202, y, w: 26, h: 15, label: "RESET", act: () => tuneSet(it, v, v.base(it)) });
  });
  if (!tuneInGun && pages[at].name === "FLIGHT" && tuneRows(it).length < 8 && FIT_SHIPS.includes(h.id)) B.push({
    x: 14, y: 195, w: 214, h: 15, label: "EDIT PARTS (BIG PAGE)", act: () => {
      location.href = "tuner.html#" + (location.pathname.split("/").pop() || "NOVA.html") + ":parts:" + h.id;
    }
  });
  // the two big resets ask for a second tap
  const sure = (id, label, act) => ({ label: tuneSure === id ? "SURE?" : label, on: tuneSure === id, act: () => {
    if (tuneSure === id) { tuneSure = ""; act(); } else { tuneSure = id; tuneSureT = performance.now(); }
  } });
  const all = tuneAll(), any = all.some(tuneIsTuned);
  B.push(Object.assign({ x: 14, y: 216, w: 48, h: 16, off: !tuneIsTuned(it) }, sure("one", tuneInGun ? "RESET GUN" : "RESET SHIP", () => tuneReset([it]))));
  B.push(Object.assign({ x: 65, y: 216, w: 46, h: 16, off: !any }, sure("all", "RESET ALL", () => tuneReset(all))));
  B.push({ x: 114, y: 216, w: 64, h: 16, label: "COPY CHANGES", off: !any, act: () => profIO("backup", { title: "TUNING", text: tuneText(),
    note: "Every value that differs from the config files. Tap COPY and paste it to Claude to make it permanent." }) });
  // the tuner page, which comes back to this one. A run in progress is saved as the page closes, for RESUME
  B.push({ x: 181, y: 216, w: 47, h: 16, label: "BIG PAGE", act: () => { location.href = "tuner.html#" + (location.pathname.split("/").pop() || "NOVA.html"); } });
}
function tuneDrawList() {
  const { it, v, names, page } = tuneList, pages = Math.ceil(names.length / TUNE_LIST_PER);
  mText(it.name + ": " + v.label, 142, 45, "#ffffff", 1, "center");
  mText(v.pick === "sound" ? "TAP TO HEAR AND USE IT" + (muted ? " (SOUND IS OFF)" : "") : "TAP TO FLY WITH IT", 142, 53, "#888888", 1, "center");
  if (pages > 1) mText((page + 1) + "/" + pages, W / 2, 222, "#888888", 1, "center");
}
function tuneDraw(col) {
  if (tuneList) { tuneDrawList(); return; }
  const h = tuneShip(), it = tuneIt(), st = computeStats(shipBuild(h));   // with the upgrades and mastery you have now
  if (tuneSure && performance.now() - tuneSureT > 3000) tuneSure = "";
  const lit = tuneIsTuned(it), on = tuneInGun ? SHIPS.filter(x => tuneGunOf(x) === it).map(x => x.name) : [];
  mText(it.name + (lit ? " (TUNED)" : ""), W / 2, 45, lit ? TUNE_ORANGE : "#ffffff", 1, "center");
  const cap = tuneCap(it), pts = cap === Infinity ? "" : "  " + Math.round(tunePoints(it)) + "/" + cap + " PTS";
  mText((on.length > 1 ? (on.length > 2 ? "SHARED BY " + on.length + " SHIPS" : "ON " + on.join(", ")) : tuneInGun ? "NUMBERS ARE ON " + h.name
    : h !== hullNow() ? "NOT THE SHIP YOU FLY" : devInRun() ? "YOU ARE FLYING IT" : "YOUR HANGAR PICK") + pts, W / 2, 53, tunePoints(it) > cap ? TUNE_ORANGE : "#888888", 1, "center");
  const rows = tuneRows(it);
  if (!rows.length) mText("THIS GUN HAS NO SIGNATURE BOLT", W / 2, 100, "#888888", 1, "center");
  rows.forEach((v, i) => {
    const y = TUNE_ROW_Y(i) + 2, off = !tuneUsable(it, v), diff = !off && tuneChanged(it, v), was = v.base(it);
    mText(v.label + (diff ? v.pick ? "  CHANGED" : "  WAS " + (v.on ? (was ? "ON" : "OFF") : was) : ""), 14, y, off ? "#555555" : diff ? TUNE_ORANGE : "#ffffff", 1);
    mText(v.pick ? tuneName(v, tuneGet(it, v)) : v.note(it, h, st), 14, y + 7, off ? "#444444" : "#888888", 1);
    if (!v.on && !v.pick) mText(off ? "-" : String(tuneGet(it, v)), 160, y + 3, off ? "#555555" : diff ? TUNE_ORANGE : "#ffffff", 1, "center");
  });
  tuneRepeat();
}
// - or + held down: devMenuTap starts it with the button it hit, tuneDraw runs it, lifting the finger ends it
function tuneHoldStart(b) { tuneHold = b.hold ? { x: b.x, y: b.y, n: 0, next: performance.now() + TUNE_HOLD.wait } : null; }
function tuneRepeat() {
  const H = tuneHold, now = performance.now();
  if (!H || now < H.next) return;
  const b = devButtons().find(b => b.hold && b.x === H.x && b.y === H.y);
  if (!b || b.off) { tuneHold = null; return; }
  H.next = now + TUNE_HOLD.every;
  b.hold(++H.n > TUNE_HOLD.fast ? TUNE_HOLD.jump : 1);
}
for (const e of ["pointerup", "pointercancel", "blur"]) window.addEventListener(e, () => { tuneHold = null; }, true);


// Direct engine tuning: no boon point cap. The current hull is preselected;
// global pages use the same persisted TUNE diff and copy/reset workflow.
let physPage=0, physHullId="";
const physHull=()=>SHIPS.find(h=>h.id===physHullId)||hullNow();
const physIt=()=>PHYS_PAGES[physPage].hull?physHull():PHYS_TUNE;
function physButtons(B){
  const page=PHYS_PAGES[physPage], it=physIt(), h=physHull(), n=SHIPS.indexOf(h);
  const pw=Math.floor((214-PHYS_PAGES.length+1)/PHYS_PAGES.length);
  PHYS_PAGES.forEach((p,i)=>B.push({x:14+i*(pw+1),y:60,w:pw,h:13,label:p.name,on:i===physPage,act:()=>physPage=i}));
  if(page.hull)for(const d of [-1,1])B.push({x:d<0?14:194,y:44,w:34,h:14,label:d<0?"<":">",act:()=>physHullId=SHIPS[(n+d+SHIPS.length)%SHIPS.length].id});
  page.vals.forEach((v,i)=>{
    const y=TUNE_ROW_Y(i), cur=tuneGet(it,v), off=!tuneUsable(it,v);
    if(v.on)B.push({x:122,y,w:76,h:15,label:cur?"ON":"OFF",on:!!cur,off,act:()=>tuneSet(it,v,cur?0:1,true)});
    else for(const d of [-1,1])B.push({x:d<0?122:174,y,w:24,h:15,label:d<0?"-":"+",off:off||(d<0?cur<=v.min:cur>=v.max),act:()=>tuneSet(it,v,cur+d*v.step,true),hold:k=>tuneSet(it,v,tuneGet(it,v)+d*k*v.step,true)});
    if(tuneChanged(it,v))B.push({x:202,y,w:26,h:15,label:"RESET",act:()=>tuneSet(it,v,v.base(it),true)});
  });
  B.push({x:14,y:216,w:90,h:16,label:"RESET PAGE",off:!page.vals.some(v=>tuneChanged(it,v)),act:()=>{for(const v of page.vals)tuneSet(it,v,v.base(it),true);}});
  B.push({x:114,y:216,w:114,h:16,label:"COPY CHANGES",act:()=>profIO("backup",{title:"PHYSICS TUNING",text:tuneText(),note:"All tuning changes from shipped configuration."})});
}
function physDraw(){
  const page=PHYS_PAGES[physPage], it=physIt(), h=physHull(), st=computeStats(shipBuild(h));
  mText(it.name+(tuneIsTuned(it)?" (TUNED)":""),W/2,45,"#ffffff",1,"center");
  mText(page.hull?"HULL BASES BEFORE UPGRADES":"GLOBAL ENGINE SETTINGS",W/2,53,"#888888",1,"center");
  page.vals.forEach((v,i)=>{
    const y=TUNE_ROW_Y(i)+2, off=!tuneUsable(it,v), diff=tuneChanged(it,v);
    mText(v.label,14,y,off?"#555555":diff?TUNE_ORANGE:"#ffffff",1);
    const key=v.key.startsWith("flight.")?v.key.slice(7):null;
    mText(key?"LIVE "+devNum(st[key])+" / "+v.note(it,h,st):v.note(it,h,st),14,y+7,off?"#444444":"#888888",1);
    if(!v.on)mText(String(tuneGet(it,v)),160,y+3,off?"#555555":diff?TUNE_ORANGE:"#ffffff",1,"center");
  });
  tuneRepeat();
}
