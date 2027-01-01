"use strict";
/* NOVA dev: tuning, the values and the changes
   Values and changes for ships, weapons and customizable ship parts. Two pages show it: the developer
   menu's TUNE tab (dev/tune.js) and the tuner page (tuner.html). The game reads CFG.ships and CFG.weapons as it plays,
   so most changes are felt at once.
   Only what differs from data/config/ is kept, on this device (localStorage "nova.tune"), and put back at the
   next launch. The game leaves it alone while the developer menu is off.
   Loaded by NOVA-dev.js, NOVA.html (SETTINGS) and tuner.html. */

const devNum = v => typeof v !== "number" ? String(v) : Number.isInteger(v) ? String(v) : v.toFixed(Math.abs(v) < 10 ? 2 : 1);
statVer();                                         // the run stats' version fingerprint is the config as shipped, not the tuned values
const TUNE_KEY = "nova.tune";
const TUNE_SHIP_KEYS = ["boons", "flight", "mass", "growth", "glideDrag", "sail", "weapon", "sounds"];
const tuneCopy = o => JSON.parse(JSON.stringify(o));
// every ship and weapon as data/config/ has it
const TUNE_BASE = Object.fromEntries(SHIPS.map(h => [h.id, tuneCopy(Object.fromEntries(TUNE_SHIP_KEYS.filter(k => h[k] != null).map(k => [k, h[k]])))]));
// Keep the original part definitions separate from the live objects used by fitBoons and fitMass.
const TUNE_PART_KEYS = ["mass", "boons", "grow", "at"];
const TUNE_PARTS = FIT_ALL.filter(p => p.grow);     // fitted weapons are tuned on the GUNS page, not leveled
const TUNE_PART_BASE = Object.fromEntries(TUNE_PARTS.map(p => [p.id, tuneCopy(Object.fromEntries(TUNE_PART_KEYS.filter(k => p[k] != null).map(k => [k, p[k]])))]));
const TUNE_GUN_BASE = tuneCopy(WEAPONS), TUNE_GUN_ID = new Map(Object.entries(WEAPONS).map(([id, w]) => [w, id]));
const TUNE_SAIL = { push: 0.5, turn: 1, reverse: 1, blend: 30 }, TUNE_GLIDE = 0.1;   // what a ship starts from when its sail or long glide is switched on
const TUNE_SEEK = { range: 100, turn: 1, near: 6 };                      // the same for a gun's homing (near: its close turn)

// ----- the values: { key, label, step, min, max, on (an ON/OFF switch), pick ("weapon" or "sound": chosen from a list),
// none (a sound that can be left out), base(it), needs (the switch that must be ON; "!key": OFF), note(it, ship, its stats, its build) }
// "it" is the ship or the weapon the value belongs to -----
const tuneStatName = id => (STAT_DEFS[id].label || id.replace(/([A-Z])/g, " $1")).toUpperCase();
function tuneBoon(b) {
  const mods = Object.entries(b.mods), id = mods[0][0], d = STAT_DEFS[id];
  // a stat that starts at its own minimum can't go lower, so a penalty there does nothing
  const floor = mods.every(([s, m]) => m.add > 0 && STAT_DEFS[s].base <= STAT_DEFS[s].min);
  const when = { shield: " (NEXT SECTOR)", reserve: " (NEXT RUN)" }[b.id];
  return { key: "boons." + b.id, label: b.id, step: 1, min: floor ? 0 : -b.max, max: b.max, on: floor && b.max === 1,
    base: h => (TUNE_BASE[h.id].boons || {})[b.id] || 0,
    note: (h, _, st) => tuneStatName(id) + " " + devNum(st[id]) + (when || (st[id] === d.min && !floor || st[id] === d.max ? " (LIMIT)" : "")) };
}
const TUNE_BODY = [
  { key: "mass", label: "mass", step: 0.05, min: 0.3, max: 3, base: h => TUNE_BASE[h.id].mass || CFG.physics.mass[h.hull] || 1,
    note: (h, _, st, o) => "LAUNCH " + Math.round(st.thrust * (h.sail ? h.sail.push : 1) / massOf(h, o && o.fit)) + " PX/S/S" },
  { key: "growth", label: "growth", step: 0.05, min: 0.05, max: 3, base: h => TUNE_BASE[h.id].growth || 1, note: () => "X MASTERY GAINS" },
  { key: "glide", label: "long glide", on: true, min: 0, max: 1, base: h => +(TUNE_BASE[h.id].glideDrag != null), note: () => "OWN DRAG TO TOP SPEED" },
  { key: "glideDrag", label: "glide drag", step: 0.01, min: 0, max: 1, needs: "glide",
    base: h => TUNE_BASE[h.id].glideDrag != null ? TUNE_BASE[h.id].glideDrag : TUNE_GLIDE, note: (h, _, st) => "ITS NORMAL DRAG: " + devNum(st.drag) },
  { key: "sail", label: "sail", on: true, min: 0, max: 1, base: h => +!!TUNE_BASE[h.id].sail, note: () => "THRUST BY HEADING" },
  ...[["push", 0.02, 0.02, 2, () => "THRUST WITH THE DRIFT"], ["turn", 0.05, 0.05, 2, () => "THRUST ACROSS, AGAINST"], ["blend", 5, 5, 200, () => "PX/S FOR FULL TURN"]]
    .map(([k, step, min, max, note]) => ({ key: "sail." + k, label: "sail " + k, step, min, max, needs: "sail", base: h => (TUNE_BASE[h.id].sail || TUNE_SAIL)[k], note })),
];
const TUNE_SHIP_SOUNDS = [["thrust", "engine"], ["boost", "warp"], ["hit", "shield hit"], ["death", "ship lost"]].map(([slot, label]) =>
  ({ key: "sounds." + slot, label, pick: "sound", base: h => (TUNE_BASE[h.id].sounds || {})[slot] || (HULL_SOUNDS[h.hull] || {})[slot] || SHIP_SOUND_DEFAULTS[slot] }));

// weapon values. d: what a weapon that leaves the value out gets (a function: worked out from the weapon as tuned)
const tuneOwn = (w, key) => key.split(".").reduce((o, k) => o == null ? o : o[k], TUNE_GUN_BASE[TUNE_GUN_ID.get(w)]);
const tuneGunVal = (key, label, step, min, max, d, note, o) => Object.assign({ key, label, step, min, max, note: typeof note === "string" ? () => note : note,
  base: w => { const v = tuneOwn(w, key); return v != null ? v : typeof d === "function" ? d(w) : d; } }, o);
const tuneGunOn = (key, label, d, note) => tuneGunVal(key, label, 1, 0, 1, d, note, { on: true, base: w => { const v = tuneOwn(w, key); return v != null ? +!!v : typeof d === "function" ? d(w) : d; } });
const tuneOf = key => w => tuneGet(w, TUNE_GUN_VAL[key]);          // a signature bolt takes its gun's value when it has none of its own
// a bolt with homing of its own doesn't take the gun's
const tuneOfSeek = (k, none) => w => tuneOwn(w, "charged.seek") ? none : tuneOf("seek." + k)(w);
// a bolt that doesn't home though its gun's rounds do has seek { range: 0, turn: 0 }: shown as OFF, and switched on it starts from the gun's numbers
const tuneSeekOff = w => (tuneOwn(w, "charged.seek") || {}).range === 0;
const tuneBoltSeek = k => ({ needs: "charged.seek", base: w => tuneOwn(w, "charged.seek." + k) || tuneOf("seek." + k)(w) });
const tuneAfterNote = c => (w, h, st) => { const t = tuneOf((c ? "charged." : "") + "seek.after")(w); return t ? "S STRAIGHT FIRST, " + Math.round(t * st.shotSpeed * tuneMul(w, c, "speedMul")) + " PX" : "0 = STEERS AT ONCE"; };
const tuneNearNote = at => w => tuneOf(at + ".near.range")(w) ? "PX FROM THE TARGET'S EDGE" : "0 = NO CLOSE TURN";
// Compare steering by distance at the selected ship's nominal muzzle speed (before drift or gravity).
// Keep the stored rad/s value and point cost unchanged until the new units are adopted.
const tuneTurnNote = key => (w, h, st) => {
  const deg = tuneOf(key)(w) * 180 / Math.PI, spd = st.shotSpeed * tuneMul(w, key.startsWith("charged."), "speedMul");
  const per100 = spd > 0 ? Math.round(deg * 1000 / spd) / 10 : 0;
  return per100 + " DEG/100 PX, " + Math.round(deg) + " DEG/S";
};
const tuneSeekPrefix = c => c ? "charged.seek." : "seek.";
const tuneSeekBase = (w, c) => {
  const b = TUNE_GUN_BASE[TUNE_GUN_ID.get(w)];
  return (c && b.charged && b.charged.seek != null ? b.charged.seek : b.seek) || {};
};
const tuneSeekMode = c => w => {
  if (c && !tuneOwn(w, "charged.seek")) return tuneOf("seek.distance")(w);
  const k = tuneSeekBase(w, c);
  return +(k.turnPer100 != null || k.afterPx != null);
};
const tuneSeekMuzzle = (w, c) => STAT_DEFS.shotSpeed.base * tuneOf("speedMul")(w) * (c ? tuneOf("charged.speedMul")(w) : 1);
const tuneDistanceBase = (c, key) => w => {
  if (c && !tuneOwn(w, "charged.seek") && tuneOf("seek.distance")(w)) return tuneOf("seek." + key)(w);
  const b = TUNE_GUN_BASE[TUNE_GUN_ID.get(w)], k = tuneSeekBase(w, c);
  const speed = STAT_DEFS.shotSpeed.base * (b.speedMul || 1) * (c ? b.charged.speedMul || 1 : 1);
  if (key === "afterPx") return k.afterPx ?? tuneRound((k.after || 0) * speed);
  const K = key === "near.turnPer100" ? k.near || {} : k;
  return K.turnPer100 ?? tuneRound((K.turn ?? (key === "near.turnPer100" ? TUNE_SEEK.near : TUNE_SEEK.turn)) * 180 / Math.PI * 100 / speed);
};
const tuneDistanceSwitch = c => {
  const at = tuneSeekPrefix(c);
  return tuneGunVal(at + "distance", "distance homing", 1, 0, 1, 0, "DEG/100 PX INSTEAD OF DEG/S", { on: true, base: tuneSeekMode(c) });
};
const tuneDistanceRows = c => {
  const at = tuneSeekPrefix(c), note = key => (w, h, st) => Math.round(tuneOf(at + key)(w) * st.shotSpeed * tuneMul(w, c, "speedMul") / 100) + " DEG/S AT MUZZLE SPEED";
  return [
    tuneGunVal(at + "turnPer100", "turn / 100 px", 1, 0, 36000, 0, note("turnPer100"), { needs: at.slice(0, -1), base: tuneDistanceBase(c, "turnPer100"), distanceMode: true }),
    tuneGunVal(at + "afterPx", "homing after px", 5, 0, 10000, 0, "PX BEFORE STEERING", { needs: at.slice(0, -1), base: tuneDistanceBase(c, "afterPx"), distanceMode: true }),
    tuneGunVal(at + "near.turnPer100", "close / 100 px", 5, 0, 120000, 0, note("near.turnPer100"), { needs: at + "near.range", base: tuneDistanceBase(c, "near.turnPer100"), distanceMode: true })
  ];
};
const tuneGravNote = key => w => { const n = tuneOf(key)(w); return n >= 1 ? "STARS DON'T BEND IT" : n ? "STARS BEND IT " + Math.round(Math.abs(n) * 100) + (n < 0 ? "% MORE" : "% LESS") : "STARS BEND IT AS USUAL"; };
const tuneMul = (w, c, k) => (w[k] || 1) * (c ? w.charged[k] || 1 : 1);
const tuneSpeedNote = c => (w, h, st) => Math.round(st.shotSpeed * tuneMul(w, c, "speedMul")) + " PX/S" + (!c && st.shotSpeed * tuneMul(w, c, "speedMul") >= 224.5 ? ", FAST" : "");
const tuneRangeWord = px => px < 120 ? ", TOO SHORT" : px >= 299.5 ? ", SNIPER" : px > 200 ? ", LONG" : "";
const tuneRangeNote = c => (w,h,st) => {const speed=projectileMuzzle(st,w,c?w.charged:null), life=projectileLife(st,w,c?w.charged:null,speed); return Math.round(speed*life)+" PX NOMINAL, "+devNum(life)+" S";};
const TUNE_GUN_SETS = [
  ["ROUND", false, [
    tuneGunVal("gapMul", "fire gap x", 0.05, 0.1, 5, 1, (w, h, st) => devNum(st.fireGap * (w.gapMul || 1)) + " S BETWEEN SHOTS"),
    tuneGunVal("speedMul", "speed x", 0.05, 0.1, 4, 1, tuneSpeedNote(false)),
    tuneGunVal("lifeMul", "life x", 0.05, 0.1, 5, 1, tuneRangeNote(false)),
    tuneGunVal("count", "count", 1, 1, 7, 1, "ROUNDS A SHOT"),
    tuneGunVal("spread", "spread", 0.05, 0, 3, 0, w => "FAN OF " + Math.round((w.spread || 0) * 180 / Math.PI) + " DEGREES"),
    tuneGunVal("alternate", "alternate", 1, 0, 8, 0, "PX LEFT, RIGHT IN TURN"),
    tuneGunVal("pierceHits", "pierce hits", 1, 0, 20, 0, "KILLS IT FLIES THROUGH"),
    tuneGunVal("splash", "splash", 1, 0, 100, 0, "PX BLAST RADIUS"),
  ]],
  ["TRAITS", false, [
    tuneGunVal("heavyDmg", "heavy damage", 1, 0, 10, 0, "MORE TO BOSSES, ELITES"),
    tuneGunVal("closeDmg", "close damage", 1, 0, 10, 0, "MORE AT POINT BLANK"),
    tuneGunVal("closeSecs", "close secs", 0.02, 0, 2, 0, "HOW LONG THAT LASTS"),
    tuneGunVal("crumble", "crumble", 0.05, 0, 1, 0, "CHANCE A PIECE BREAKS"),
    tuneGunVal("gemBonus", "iridium +", 0.05, 0, 1, 0, "CHANCE OF 1 MORE A COMET"),
    tuneGunVal("gravResist", "grav resist", 0.05, -1, 1, 0, tuneGravNote("gravResist")),
  ]],
  ["HOMING", false, [
    tuneGunOn("seek", "homing", 0, "SHOTS TURN TO ENEMIES"),
    tuneDistanceSwitch(false),
    tuneGunVal("seek.range", "homing range", 10, 10, 600, TUNE_SEEK.range, (w, h, st) => "OVER " + Math.min(100, Math.round(100 * tuneOf("seek.range")(w) / (st.shotSpeed * tuneMul(w, false, "speedMul") * st.shotLife * tuneMul(w, false, "lifeMul")))) + "% OF ITS RANGE", { needs: "seek" }),
    tuneGunVal("seek.turn", "homing turn", 0.1, 0.1, 10, TUNE_SEEK.turn, tuneTurnNote("seek.turn"), { needs: "seek" }),
    tuneGunVal("seek.after", "homing after", 0.02, 0, 3, 0, tuneAfterNote(false), { needs: "seek" }),
    tuneGunVal("seek.near.range", "close range", 5, 0, 200, 0, tuneNearNote("seek"), { needs: "seek" }),
    tuneGunVal("seek.near.turn", "close turn", 0.5, 0.5, 30, TUNE_SEEK.near, tuneTurnNote("seek.near.turn"), { needs: "seek.near.range" }),
    ...tuneDistanceRows(false),
  ]],
  ["BOLT", true, [
    tuneGunOn("charged.only", "bolts only", 0, "NO NORMAL ROUNDS"),
    tuneGunVal("charged.rearmHits", "rearm hits", 1, 1, 100, 1, (w, h, st) => devNum(boltHitsNeeded(w, st)) + " HITS ON THIS BUILD", { needs: "!charged.only", whole: true }),
    tuneGunVal("charged.speedMul", "speed x", 0.05, 0.1, 4, 1, tuneSpeedNote(true)),
    tuneGunVal("charged.lifeMul", "life x", 0.05, 0.1, 5, 1, tuneRangeNote(true)),
    tuneGunVal("charged.dmg", "damage", 1, 0, 20, 0, (w, h, st) => "HITS FOR " + (st.damage + (w.charged.dmg | 0))),
    tuneGunVal("charged.pierceHits", "pierce hits", 1, 0, 20, 0, "KILLS IT FLIES THROUGH"),
    tuneGunVal("charged.pad", "size", 0.5, 0, 20, 0, "PX ADDED TO ITS HIT SIZE"),
    tuneGunVal("charged.splash", "splash", 2, 0, 100, 0, "PX BLAST RADIUS"),
  ]],
  ["BOLT 2", true, [
    tuneGunOn("charged.toEdge", "to the edge", 0, "ALWAYS REACHES THE EDGE"),
    tuneGunVal("charged.well.reach", "pull reach", 2, 0, 200, 0, "PX IT DRAWS ENEMIES FROM", { needs: "charged.well" }),
    tuneGunVal("charged.well.secs", "pull secs", 0.02, 0.02, 3, 0.02, "S OF PULL BEFORE THE BLAST", { needs: "charged.well" }),
    tuneGunVal("charged.crumble", "crumble", 0.05, 0, 1, tuneOf("crumble"), "CHANCE A PIECE BREAKS"),
    tuneGunVal("charged.gemBonus", "iridium +", 0.05, 0, 1, tuneOf("gemBonus"), "CHANCE OF 1 MORE A COMET"),
    tuneGunVal("charged.push", "push", 2, 0, 100, 0, "PX IT KNOCKS THINGS BACK"),
    tuneGunVal("charged.pushReach", "push reach", 2, 0, 200, 0, w => tuneOf("charged.pushReach")(w) > tuneOf("charged.splash")(w) ? "PX FROM THE HIT" : "AS FAR AS ITS SPLASH", { needs: "charged.push" }),
    tuneGunVal("charged.gravResist", "grav resist", 0.05, -1, 1, 0, tuneGravNote("charged.gravResist")),
  ]],
  ["BOLT 3", true, [
    Object.assign(tuneGunOn("charged.seek", "homing", 0, "BOLTS TURN TO ENEMIES"), { base: w => tuneSeekOff(w) ? 0 : tuneOwn(w, "charged.seek") ? 1 : tuneOf("seek")(w) }),
    tuneDistanceSwitch(true),
    tuneGunVal("charged.seek.range", "homing range", 10, 10, 600, 0, "PX FROM THE BOLT", tuneBoltSeek("range")),
    tuneGunVal("charged.seek.turn", "homing turn", 0.1, 0.1, 10, 0, tuneTurnNote("charged.seek.turn"), tuneBoltSeek("turn")),
    tuneGunVal("charged.seek.after", "homing after", 0.02, 0, 3, tuneOfSeek("after", 0), tuneAfterNote(true), { needs: "charged.seek" }),
    tuneGunVal("charged.seek.near.range", "close range", 5, 0, 200, tuneOfSeek("near.range", 0), tuneNearNote("charged.seek"), { needs: "charged.seek" }),
    tuneGunVal("charged.seek.near.turn", "close turn", 0.5, 0.5, 30, tuneOfSeek("near.turn", TUNE_SEEK.near), tuneTurnNote("charged.seek.near.turn"), { needs: "charged.seek.near.range" }),
    ...tuneDistanceRows(true),
  ]],
  ["BOLT 4", true, [
    tuneGunVal("charged.overdriveGap", "overdrive gap", 0.05, 0, 20, 0, (w, h, st) => devNum(overdriveBoltGap(w.charged, st) / (ABILITIES.find(A => A.type === "overdrive")?.boltRate || 1)) + " S, FREE VOLLEYS ONLY", { needs: "!charged.only" }),
    tuneGunVal("charged.kinetic.speed", "kinetic from", 5, 0, 400, 0, "PX/S YOU FLY FOR THE BIG BLAST", { needs: "charged.kinetic" }),
    tuneGunVal("charged.kinetic.splash", "kinetic blast", 2, 0, 150, 0, "PX BLAST RADIUS", { needs: "charged.kinetic" }),
  ]],
  ["SOUND", false, [
    { key: "sound", label: "shot", pick: "sound", base: w => tuneOwn(w, "sound") || SHIP_SOUND_DEFAULTS.fire },
    { key: "charged.sound", label: "bolt launch", pick: "sound", none: true, bolt: true, base: w => tuneOwn(w, "charged.sound") || "" },
    { key: "charged.flySound", label: "bolt in flight", pick: "sound", none: true, bolt: true, base: w => tuneOwn(w, "charged.flySound") || "" },
  ]],
];
// the weapon's pages: rows about a signature bolt only on a gun that has one
TUNE_GUN_SETS.push(["MOT",false,[
  tuneGunVal("inherit","inheritance",.05,0,1,1,"SHARE OF SHIP VELOCITY"),
  tuneGunVal("dragMul","drag x",.1,0,5,1,"MULTIPLIES GLOBAL SHOT DRAG"),
  tuneGunVal("maxLife","life cap",.1,.1,12,CFG.physics.maxShotLife,"MAX SECONDS BEFORE EDGE RULE"),
  tuneGunVal("energyMul","energy x",.05,0,5,1,(w,h,st)=>devNum(weaponEnergyCost(st,w,null,Math.max(1,w.count||1))/1000)+" KEU / VOLLEY")
]],["BMOT",true,[
  tuneGunVal("charged.inherit","inheritance",.05,0,1,tuneOf("inherit"),"SHARE OF SHIP VELOCITY"),
  tuneGunVal("charged.dragMul","drag x",.1,0,5,tuneOf("dragMul"),"MULTIPLIES GLOBAL SHOT DRAG"),
  tuneGunVal("charged.maxLife","life cap",.1,.1,12,tuneOf("maxLife"),"MAX SECONDS BEFORE EDGE RULE"),
  tuneGunVal("charged.energyMul","energy x",.05,0,5,1,(w,h,st)=>devNum(weaponEnergyCost(st,w,w.charged)/1000)+" KEU / BOLT")
]]);
const TUNE_GUN_PAGES = TUNE_GUN_SETS.map(([name, bolt, vals]) => ({ name, bolt, vals }));
const tuneGunAllRows = (w, p) => w.charged ? p.vals : p.bolt ? [] : p.vals.filter(v => !v.bolt);
const tuneModeVisible = (w, v) => {
  if (!/^(charged\.)?seek\.(turn|after|near\.turn|turnPer100|afterPx|near\.turnPer100)$/.test(v.key)) return true;
  return !!tuneOf(tuneSeekPrefix(v.key.startsWith("charged.")) + "distance")(w) === !!v.distanceMode;
};
const tuneGunRows = (w, p) => tuneGunAllRows(w, p).filter(v => tuneModeVisible(w, v));
const TUNE_GUN_VALS = TUNE_GUN_PAGES.flatMap(p => p.vals), TUNE_GUN_VAL = Object.fromEntries(TUNE_GUN_VALS.map(v => [v.key, v]));
const TUNE_ROWS = 8;                               // rows that fit on a page
const TUNE_PAGES = [["FLIGHT", ["engine", "velocity", "gyro", "glide", "brake", "fuel", "refill"]], ["BODY", null],
  ["GUN", ["rapid", "range", "barrel", "pierce", "chain"]], ["DEFENSE", ["shield", "compact", "reserve", "recharge"]],
  ["SOUND", null], ["OTHER", ["novac", "surge", "gemluck", "salvage", "bounty"]]]
  .map(([name, ids]) => ({ name, vals: ids ? ids.filter(id => BOON[id]).map(id => tuneBoon(BOON[id])) : name === "BODY" ? TUNE_BODY : TUNE_SHIP_SOUNDS }));
TUNE_PAGES.find(p => p.name === "GUN").vals.unshift({ key: "weapon", label: "weapon", pick: "weapon", base: h => TUNE_BASE[h.id].weapon });
// boons added to data/config/stats.js later show up by themselves: on OTHER, then on pages of their own
for (const b of BOONS) {
  if (TUNE_PAGES.some(p => p.vals.some(v => v.key === "boons." + b.id))) continue;
  let p = TUNE_PAGES[TUNE_PAGES.length - 1];
  if (p.vals.length >= TUNE_ROWS) TUNE_PAGES.push(p = { name: "MORE", vals: [] });
  p.vals.push(tuneBoon(b));
}
// The PHYS tab edits raw hull bases and global engine settings independently
// of the boon point budget. Overrides still mark/export tuned runs.
const PHYS_TUNE = {id:"engine",name:"GLOBAL PHYSICS"};
const PHYS_TUNE_BASE = tuneCopy(PHYS);
const physPath=(o,key)=>key.split(".").reduce((v,k)=>v?.[k],o);
const physRow=(key,label,step,min,max,note)=>({key,label,step,min,max,note:()=>note,
  on:typeof physPath(PHYS_TUNE_BASE,key)==="boolean",base:()=>typeof physPath(PHYS_TUNE_BASE,key)==="boolean"?+physPath(PHYS_TUNE_BASE,key):physPath(PHYS_TUNE_BASE,key)});
const hullRow=(key,label,step,min,max,note)=>({key:"flight."+key,label,step,min,max,note:()=>note,
  base:h=>TUNE_BASE[h.id].flight?.[key]??(key==="power"?h.power??STAT_DEFS[key].base:STAT_DEFS[key].base)});
const reverseRow={key:"sail.reverse",label:"sail reverse",step:.05,min:.05,max:3,needs:"sail",base:h=>TUNE_BASE[h.id].sail?.reverse??TUNE_BASE[h.id].sail?.turn??1,note:()=>"THRUST AGAINST DRIFT"};
const PHYS_PAGES=[
  {name:"DRIVE",hull:true,vals:[hullRow("thrust","thrust",5,20,1000,"FORCE AT FULL THROTTLE"),hullRow("power","power",500,1000,100000,"SUSTAINED MECHANICAL POWER"),hullRow("topSpeed","cruise",5,30,450,"RATED PX/S"),hullRow("drag","drag",.01,.1,3,"PASSIVE RESISTANCE"),hullRow("coastBrake","coast drag",.05,-1,3,"EXTRA COAST RESISTANCE"),TUNE_BODY[0],hullRow("turnRate","rotation",.05,1,3.8,"RAD/S")]},
  {name:"SAIL",hull:true,vals:[...TUNE_BODY.filter(v=>v.key==="glide"||v.key==="glideDrag"||v.key==="sail"||v.key.startsWith("sail.")),reverseRow]},
  {name:"TANK",hull:true,vals:[hullRow("fuel","capacity",.25,.5,20,"RESERVE UNITS"),hullRow("fuelRegen","reactor",.25,.1,20,"BASE RESERVE UNITS/S"),hullRow("fuelEfficiency","efficiency",.05,.25,3,"CONVERSION MULTIPLIER"),hullRow("brakeSave","brake save",.05,0,.9,"IMPULSE OVERHEAD SAVING"),hullRow("regen","brake regen",.025,0,1,"RECOVERABLE WORK"),hullRow("shotSpeed","muzzle speed",5,60,1000,"PX/S BEFORE GUN MULTIPLIERS"),hullRow("shotLife","shot life",.05,.15,5,"BASE RANGE / LIFE")]},
  {name:"WORLD",vals:[physRow("c","speed of light",25,250,1500,"PX/S SIMULATION LIMIT"),physRow("hz","physics hz",30,30,240,"FLIGHT SUBSTEP RATE"),physRow("taper","speed taper",.025,.025,.9,"FRACTION OF CRUISE"),physRow("dragLin","linear drag",.01,0,2,"LINEAR RESISTANCE"),physRow("dragQuad","quad drag",.001,0,.05,"QUADRATIC RESISTANCE"),physRow("overDrag","overspeed drag",.1,0,5,"ASSISTED SPEED LOSS"),physRow("blend","sail blend",5,1,200,"DEFAULT BLEND PX/S")]},
  {name:"POWER",vals:[physRow("energy.on","energy model",1,0,1,"WORK-BASED PROPULSION"),physRow("energy.forceCost","force cost",5,0,300,"OVERHEAD PER IMPULSE"),physRow("energy.driveEfficiency","drive eff",.025,.05,.95,"BASE CONVERSION"),physRow("energy.maxEfficiency","max eff",.025,.05,.99,"EFFICIENCY LIMIT"),physRow("energy.reactorIdle","idle reactor",.025,0,1,"SHARE OF RATING"),physRow("energy.reactorLoaded","loaded reactor",.025,0,1,"SHARE AT FULL LOAD"),physRow("regenRef","reserve scale",1000,1000,60000,"ENERGY PER RESERVE UNIT")]},
  {name:"FIELD",vals:Object.keys(PHYS.gravity).map(k=>physRow("gravity."+k,k,.05,0,2,"FIELD STRENGTH MULTIPLIER"))},
  {name:"SHOTS",vals:[physRow("projectiles.relativistic","relativistic",1,0,1,"VELOCITY COMPOSITION"),physRow("projectiles.inherit","inheritance",.05,0,1,"DEFAULT SHIP VELOCITY SHARE"),physRow("projectiles.fixedRange","fixed range",1,0,1,"OFF = FIXED LIFETIME"),physRow("projectiles.drag","shot drag",.05,0,3,"LINEAR DRAG PER SECOND"),physRow("projectiles.gravity","shot gravity",.05,0,3,"GLOBAL BENDING SCALE"),physRow("maxShotLife","life cap",.25,.25,12,"GLOBAL SECONDS LIMIT"),physRow("projectiles.collisionStep","collision step",.25,1,3,"MAX PX BETWEEN CHECKS")]}
];
PHYS_PAGES.push({name:"GUNS",vals:[
  physRow("energy.weapons.on","weapon energy",1,0,1,"SHARED RESERVE"),
  physRow("energy.weapons.roundCost","round cost",100,0,12000,"ENERGY UNITS / ROUND"),
  physRow("energy.weapons.boltCost","bolt cost",250,0,24000,"ENERGY UNITS / BOLT"),
  physRow("energy.weapons.speedWeight","speed weight",.05,0,1,"MUZZLE SPEED SQUARED SHARE"),
  physRow("energy.weapons.damageWeight","damage weight",.05,0,1,"EXTRA DAMAGE COST"),
  physRow("energy.weapons.reserveFloor","drive reserve",.025,0,.5,"FRACTION KEPT FOR PROPULSION"),
  physRow("energy.weapons.overdriveMul","overdrive x",.05,0,2,"ABILITY BOLT COST X"),
  physRow("energy.weapons.retry","retry time",.025,.025,1,"SECONDS AFTER DENIAL")
]});
PHYS_PAGES.push({name:"ABIL",vals:[
  physRow("energy.abilities.on","ability energy",1,0,1,"SHARED RESERVE"),
  physRow("energy.abilities.gap","ability gap",.5,0,30,"SECONDS AFTER ACTIVATION"),
  physRow("energy.abilities.reserveFloor","drive reserve",.025,0,.5,"FRACTION KEPT FOR PROPULSION"),
  physRow("energy.abilities.rewardMul","core recharge x",.05,0,1,"SHARE OF ACTIVATION ENERGY")
]});
PHYS_PAGES.push({name:"COST",vals:Object.keys(PHYS.energy.abilities.costs).map(id=>physRow("energy.abilities.costs."+id,id,500,0,60000,"ENERGY UNITS / ACTIVATION"))});
const PHYS_GLOBAL_VALS=PHYS_PAGES.filter(p=>!p.hull).flatMap(p=>p.vals);
const PHYS_GLOBAL_MAP=Object.fromEntries(PHYS_GLOBAL_VALS.map(v=>[v.key,v]));
const PHYS_HULL_VALS=PHYS_PAGES.filter(p=>p.hull).flatMap(p=>p.vals).filter(v=>v.key.startsWith("flight.")||v===reverseRow);
const TUNE_VALS = [...TUNE_PAGES.flatMap(p => p.vals),...PHYS_HULL_VALS], TUNE_VAL = Object.fromEntries(TUNE_VALS.map(v => [v.key, v]));

// ----- the changes: ships, weapons and parts, keyed by ID; only values that differ from data/config/ -----
// Part definitions: any boon may be added at level 1, per level, or once at an upgrade milestone.
const tunePartIs = it => Object.prototype.hasOwnProperty.call(TUNE_PART_BASE, it.id) && FIT_PART[it.id] === it;
const tunePartBase = (p, key) => key.split(".").reduce((o, k) => o && o[k], TUNE_PART_BASE[p.id]) ?? 0;
const TUNE_PART_VALS = [
  { key: "mass", label: "mass", min: -0.05, max: 0.5, step: 0.01, base: p => tunePartBase(p, "mass"), note: () => "FLAT MASS CHANGE" },
  ...["boons", "grow", ...Array.from({ length: FIT_MAX - 1 }, (_, i) => "at." + (i + 2))].flatMap(prefix => BOONS.map(b => {
    const key = prefix + "." + b.id;
    return { key, label: b.id, min: -b.max, max: b.max, step: 1, base: p => tunePartBase(p, key), note: () => "" };
  }))
];
const TUNE_PART_VAL = Object.fromEntries(TUNE_PART_VALS.map(v => [v.key, v]));
const tuned = { ships: {}, weapons: {}, parts: {}, physics: {}, boltHits: 1 };
const TUNE_GUNS = Object.values(WEAPONS);
const tuneIsGun = it => TUNE_GUN_ID.has(it);
const tuneIsPhysics = it => it===PHYS_TUNE;
const tuneId = it => TUNE_GUN_ID.get(it) || it.id, tuneSection = it => tuneIsPhysics(it) ? "physics" : tunePartIs(it) ? "parts" : tuneIsGun(it) ? "weapons" : "ships", tuneSec = it => tuned[tuneSection(it)];
const tuneAll = () => [...SHIPS, ...TUNE_GUNS, ...TUNE_PARTS, PHYS_TUNE];
const tuneVals = it => tuneIsPhysics(it) ? PHYS_GLOBAL_VALS : tuneIsGun(it) ? TUNE_GUN_PAGES.flatMap(p => tuneGunAllRows(it, p)) : tunePartIs(it) ? TUNE_PART_VALS : TUNE_VALS;
const tuneVal = (it, key) => (tuneIsPhysics(it) ? PHYS_GLOBAL_MAP : tuneIsGun(it) ? TUNE_GUN_VAL : tunePartIs(it) ? TUNE_PART_VAL : TUNE_VAL)[key];
const tuneRound = v => Math.round(v * 100000) / 100000;
const tuneGet = (it, v) => { const o = tuneSec(it)[tuneId(it)]; return o && o[v.key] != null ? o[v.key] : v.base(it); };
const tuneChanged = (it, v) => tuneGet(it, v) !== v.base(it);
function tuneUsable(it, v) {
  if (tuneIsGun(it) && !tuneModeVisible(it, v)) return false;
  if (!v.needs) return true;
  const not = v.needs[0] === "!", key = not ? v.needs.slice(1) : v.needs, sw = tuneVal(it, key);
  if (sw && !not && !tuneUsable(it, sw)) return false;                             // that switch is itself behind one that is OFF
  return !!(sw ? tuneGet(it, sw) : tuneOwn(it, key)) !== not;                      // no such switch: a part the gun has or hasn't in data/config/ (charged.well)
}
const tuneIsTuned = it => tunePartIs(it) ? !!tuned.parts[it.id] : tuneVals(it).some(v => tuneChanged(it, v));
// what a value may be set to: a number in its range, or a name on its list
const tuneOk = (v, n) => v.pick === "weapon" ? !!WEAPONS[n] : v.pick ? !!SOUNDS[n] || n === "" && !!v.none : Number.isFinite(n);
// put a ship's or weapon's values in CFG: the shipped ones, then its changes
function tuneApply(it) {
  if(tuneIsPhysics(it)){for(const v of PHYS_GLOBAL_VALS){const path=v.key.split("."),k=path.pop(),o=path.reduce((a,b)=>a[b],PHYS); o[k]=v.on?!!tuneGet(it,v):tuneGet(it,v);}}
  else if (tunePartIs(it)) tuneApplyPart(it); else if (tuneIsGun(it)) tuneApplyGun(it); else tuneApplyShip(it);
  statsDirty();
}
function tuneApplyPart(p) {
  const base = tuneCopy(TUNE_PART_BASE[p.id]);
  for (const k of TUNE_PART_KEYS) { if (k in base) p[k] = base[k]; else delete p[k]; }
  for (const [key, n] of Object.entries(tuned.parts[p.id] || {})) {
    const path = key.split("."), leaf = path.pop();
    const obj = path.reduce((o, k) => o[k] || (o[k] = {}), p);
    obj[leaf] = n;
  }
}
function tuneApplyShip(h) {
  for (const k of TUNE_SHIP_KEYS) delete h[k];
  Object.assign(h, tuneCopy(TUNE_BASE[h.id]));
  h.boons = h.boons || {};
  const get = key => tuneGet(h, TUNE_VAL[key]);
  for (const v of TUNE_VALS) {
    if (!tuneChanged(h, v)) continue;
    if(v.key.startsWith("flight."))(h.flight ||= {})[v.key.slice(7)]=tuneGet(h,v);
    if (v.key.startsWith("boons.")) h.boons[v.key.slice(6)] = tuneGet(h, v);
    if (v.key.startsWith("sounds.")) (h.sounds = h.sounds || {})[v.key.slice(7)] = tuneGet(h, v);
  }
  for (const k of ["mass", "growth", "weapon"]) if (tuneChanged(h, TUNE_VAL[k])) h[k] = get(k);
  if (get("glide")) h.glideDrag = get("glideDrag"); else delete h.glideDrag;
  if (get("sail")) h.sail = { ...h.sail, push: get("sail.push"), turn: get("sail.turn"), reverse: get("sail.reverse"), blend: get("sail.blend") }; else delete h.sail;
}
function tuneApplyGun(w) {
  for (const k in w) delete w[k];
  Object.assign(w, tuneCopy(TUNE_GUN_BASE[TUNE_GUN_ID.get(w)]));
  const get = key => tuneGet(w, TUNE_GUN_VAL[key]), seeks = w.charged ? ["", "charged."] : [""];
  for (const v of tuneVals(w)) {
    if (!tuneChanged(w, v) || /seek/.test(v.key)) continue;
    const path = v.key.split("."), k = path.pop(), o = path.reduce((q, s) => q && q[s], w), n = tuneGet(w, v);
    if (!o) continue;
    if (v.on) o[k] = !!n; else if (n === "") delete o[k]; else o[k] = n;
  }
  for (const at of seeks) {
    const o = at ? w.charged : w;
    if (!["seek", "seek.range", "seek.turn", "seek.after", "seek.near.range", "seek.near.turn", "seek.distance", "seek.turnPer100", "seek.afterPx", "seek.near.turnPer100"].some(k => tuneChanged(w, TUNE_GUN_VAL[at + k]))) continue;
    if (get(at + "seek")) {
      const distance = get(at + "seek.distance");
      o.seek = { range: get(at + "seek.range"), turn: get(at + "seek.turn") };
      if (get(at + "seek.near.range")) o.seek.near = { range: get(at + "seek.near.range"), turn: get(at + "seek.near.turn") };
      if (get(at + "seek.after")) o.seek.after = get(at + "seek.after");
      if (distance) {
        o.seek.turnPer100 = get(at + "seek.turnPer100");
        o.seek.afterPx = get(at + "seek.afterPx");
        if (o.seek.near) o.seek.near.turnPer100 = get(at + "seek.near.turnPer100");
      }
    }
    else if (at) o.seek = { range: 0, turn: 0 };   // OFF on the bolt alone: without this it would take the gun's
    else delete o.seek;
  }
}
function tuneSave() { try { localStorage.setItem(TUNE_KEY, JSON.stringify(tuned)); } catch (e) {} }
// ----- points (CFG.points): what a ship's or gun's values are worth next to a plain one, and the most they may be -----
const tuneCap = it => { if (tuneIsPhysics(it)||tunePartIs(it)) return Infinity; const c = CFG.points[tuneIsGun(it) ? "guns" : "ships"].caps[tuneId(it)]; return c == null ? Infinity : c; };
// steps [[from, points for each 1 more], ...]: what x is worth
const tuneWalk = (steps, x) => steps.reduce((sum, [from, p], i) => sum + p * Math.max(0, Math.min(x, i + 1 < steps.length ? steps[i + 1][0] : Infinity) - from), 0);
// key and n: as if that value were n
function tunePoints(it, key, n) {
  if (tuneIsPhysics(it)||tunePartIs(it)) return 0; // part definitions have no enforced point cap
  const P = CFG.points[tuneIsGun(it) ? "guns" : "ships"], get = v => v.key === key ? n : tuneGet(it, v);
  const on = v => { if (!v.needs) return true; const sw = tuneVal(it, v.needs.replace("!", "")); return sw && v.needs[0] !== "!" ? !!get(sw) && on(sw) : tuneUsable(it, v); };
  let up = 0, back = 0;
  const add = (c, key) => { if (c > 0) up += c; else if (!P.noBack.includes(key)) back -= c; };
  for (const v of tuneVals(it)) {
    const p = P.price[v.key];
    if (p == null || !on(v)) continue;
    const [a, from, b] = Array.isArray(p) ? p : [p, Infinity, p];
    let x = get(v) - (v.key === "mass" ? CFG.physics.mass[it.hull] || 1 : v.key === "growth" ? 1 : (P.from || {})[v.key] || 0);
    if (v.key === "gapMul" && x > 0 && STAT_DEFS.shotSpeed.base * STAT_DEFS.shotLife.base * get(TUNE_GUN_VAL.speedMul) * get(TUNE_GUN_VAL.lifeMul) > P.slowFree.range) x = Math.max(0, x - (P.slowFree.gapMul - P.from.gapMul));
    const at = (from < 0 ? x < from : x > from) ? from : x, c = a * at + b * (x - at);
    add(c, v.key);
  }
  if (tuneIsGun(it) && !(it.charged && it.charged.only)) {      // what its rounds do on a plain ship
    const val = k => get(TUNE_GUN_VAL[k]), speed0 = STAT_DEFS.shotSpeed.base, range0 = speed0 * STAT_DEFS.shotLife.base;
    const speed = speed0 * val("speedMul"), range = range0 * val("speedMul") * val("lifeMul");
    add(tuneWalk(P.speed, speed) - tuneWalk(P.speed, speed0)); add(tuneWalk(P.range, range) - tuneWalk(P.range, range0));
    add(tuneWalk(P.life, STAT_DEFS.shotLife.base * val("lifeMul")));
    if (val("seek")) {
      const distance = val("seek.distance"), turn = distance ? val("seek.turnPer100") * speed / 100 : val("seek.turn") * 180 / Math.PI;
      const close = distance ? val("seek.near.turnPer100") * speed / 100 : val("seek.near.turn") * 180 / Math.PI;
      add(tuneWalk(P.homing, turn) * Math.min(1, val("seek.range") / range));
      add(tuneWalk(P.close, close) * Math.min(1, val("seek.near.range") / P.closeFull));
    }
  }
  return Math.round((up - Math.min(CFG.points.back, back)) * 10) / 10;
}
// a value may not take its ship or gun past the cap. One already past it can still come down
const tuneIsDistanceSwitch = v => /^(charged\.)?seek\.distance$/.test(v.key);
// The mode switch seeds a cost-equivalent conversion; the existing point cap still applies to subsequent edits.
const tuneFits = (it, v, n) => { if (tuneIsPhysics(it)||v.key.startsWith("flight.")||v===reverseRow||tunePartIs(it) || tuneIsDistanceSwitch(v)) return true; const p = tunePoints(it, v.key, n); return p <= tuneCap(it) || p <= tunePoints(it); };
const tunePointsText = it => tuneCap(it) === Infinity ? "" : Math.round(tunePoints(it)) + " OF " + tuneCap(it) + " POINTS";
function tuneSet(it, v, n, direct=false) {
  const all = tuneSec(it), id = tuneId(it), o = all[id] || (all[id] = {}), was = tuneGet(it, v);
  if (tuneIsDistanceSwitch(v)) {
    const c = v.key.startsWith("charged."), at = tuneSeekPrefix(c), speed = tuneSeekMuzzle(it, c);
    const entries = [["turnPer100", tuneOf(at + "turn")(it) * 180 / Math.PI * 100 / speed],
      ["afterPx", tuneOf(at + "after")(it) * speed], ["near.turnPer100", tuneOf(at + "near.turn")(it) * 180 / Math.PI * 100 / speed]];
    if (!!n !== !!was) for (const [k, x] of entries) {
      const V = TUNE_GUN_VAL[at + k], val = tuneRound(clamp(x, V.min, V.max));
      if (n && val !== V.base(it)) o[V.key] = val;
      else delete o[V.key];
    }
  }
  if (!v.pick) {
    n = tuneRound(clamp(n, v.min, v.max));
    if (v.whole || tunePartIs(it) && v.key !== "mass") n = Math.round(n);
    // too dear: as near to it as the points go, and back to what it was if not even one step fits. RESET always works
    for (let i = Math.floor(Math.abs(n - was) / v.step + 1e-6); !direct && n !== v.base(it) && !tuneFits(it, v, n); i--) n = i > 0 ? tuneRound(was + Math.sign(n - was) * (i - 1) * v.step) : was;
  }
  if (n === v.base(it)) delete o[v.key]; else o[v.key] = n;
  if (!Object.keys(o).length) delete all[id];
  tuneApply(it); tuneSave();
}
function tuneReset(its) {
  for (const it of its) { delete tuneSec(it)[tuneId(it)]; tuneApply(it); }
  tuneSave();
}
// Convert old saved seconds and gap overrides once. The old base gap and share are frozen at migration.
function tuneMigrateBoltHits(d) {
  if (!d || typeof d !== "object" || d.boltHits === 1) return false;
  for (const [id, o] of Object.entries(d.weapons || {})) {
    const w = TUNE_GUN_BASE[id], C = w && w.charged;
    if (!C || !o || typeof o !== "object") continue;
    const old = o["charged.rearm"], gap = o.gapMul ?? w.gapMul ?? 1;
    if (Number.isFinite(old) || Number.isFinite(o.gapMul)) {
      const secs = Number.isFinite(old) ? old : C.overdriveGap || 0;
      if (!Number.isFinite(o["charged.rearmHits"])) o["charged.rearmHits"] = Math.max(1, Math.round(secs / (0.5 * (gap || 1))));
      if (Number.isFinite(old) && !Number.isFinite(o["charged.overdriveGap"])) o["charged.overdriveGap"] = old;
    }
    delete o["charged.rearm"];
  }
  d.boltHits = 1;
  return true;
}
// read the saved changes; anything the config no longer has, or now has as its own value, is dropped
function tuneLoad() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(TUNE_KEY) || "null"); } catch (e) {}
  const migrated = tuneMigrateBoltHits(d);
  for (const it of tuneAll()) {
    const all = tuneSec(it), id = tuneId(it), from = ((d || {})[tuneSection(it)] || {})[id];
    if (!from) continue;
    const o = all[id] = {}, vals = tuneVals(it);
    for (const v of vals) if (tuneOk(v, from[v.key])) o[v.key] = v.pick ? from[v.key] : (v.whole || tunePartIs(it) && v.key !== "mass") ? Math.round(clamp(from[v.key], v.min, v.max)) : clamp(from[v.key], v.min, v.max);
    for (const v of vals) if (!tuneChanged(it, v)) delete o[v.key];
    if (Object.keys(o).length) tuneApply(it); else delete all[id];
  }
  if (migrated) tuneSave();
}
tuneLoad();
// the changes were made on another page (the game and the tuner open side by side), or this page comes back from the browser's cache
let tuneOnReload = null;                           // called after it
function tuneReload() {
  tuned.ships = {}; tuned.weapons = {}; tuned.parts = {}; tuned.physics = {};
  for (const it of tuneAll()) tuneApply(it);
  tuneLoad();
  if (tuneOnReload) tuneOnReload();
}
window.addEventListener("storage", e => { if (e.key === TUNE_KEY || e.key === null) tuneReload(); });
window.addEventListener("pageshow", e => { if (e.persisted) tuneReload(); });

// the changes of a ship or weapon as { key: [shipped value, tuned value] }: values behind a switch that is OFF are left
// out, and switching one ON lists all of its values
function tuneDiff(it) {
  if (tunePartIs(it)) return Object.fromEntries(Object.entries(tuned.parts[it.id] || {}).map(([k, n]) => [k, [tunePartBase(it, k), n]]));
  const out = {};
  for (const v of tuneVals(it)) {
    if (!tuneUsable(it, v)) continue;
    const sw = v.needs && v.needs[0] !== "!" ? tuneVal(it, v.needs) : null, fresh = sw && !sw.base(it);
    const newDistance = v.distanceMode && tuneChanged(it, TUNE_GUN_VAL[tuneSeekPrefix(v.key.startsWith("charged.")) + "distance"]);
    if (fresh || newDistance || tuneChanged(it, v)) out[v.key] = [fresh || newDistance ? null : v.base(it), tuneGet(it, v)];
  }
  return out;
}
function tuneText() {
  const show = (v, n) => n == null || n === "" ? "none" : v.on && !v.key.startsWith("boons.") ? (n ? "on" : "off") : String(n);
  const out = ["NOVA tuning, balance " + CFG.balance];
  for (const it of tuneAll()) {
    const d = Object.entries(tuneDiff(it));
    if (d.length) out.push("", tuneIsGun(it) ? "WEAPON " + tuneId(it) + " (" + it.name + ")" : tunePartIs(it) ? "PART " + PART_SHIP[it.id] + "." + it.id + " (" + fitName(it) + ")" : it.name,
      ...d.map(([k, [a, b]]) => "  " + k + ": " + show(tuneVal(it, k), a) + " -> " + show(tuneVal(it, k), b)));
  }
  return out.join("\n");
}

const tuneGunOf = h => { const w = shipGun(h); return tuneIsGun(w) ? w : Object.getPrototypeOf(w); };        // a fitted gun (game/parts.js): its own entry
const tuneName = (v, n) => n === "" ? "NONE" : v.pick === "weapon" ? (WEAPONS[n] || {}).name || n : n.replace(/([A-Z]|\d+)/g, " $1").toUpperCase();

