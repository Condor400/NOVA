"use strict";
/* NOVA dev: profile editor
   Edit the local save: Nova Shards, Pilot XP, best wave, fleet, charms,
   Armory ranks, records, and JSON backup / restore. Opens from the
   developer menu (dev/menu.js). Loaded only by NOVA-dev.js. */

let devProfTab = 0;
// ----- the profile editor page -----
const PROFILE_TABS = ["RES", "FLEET", "CHARMS", "UPGR", "STATS", "DATA"];
const profileCol = () => menuHud();
function profileDraw(col) {
  menuFrame("NOVA PROFILE", col);
  const tabs = PROFILE_TABS, tw = 35;
  tabs.forEach((t, i) => {
    const x = 9 + i * 37, on = devProfTab === i;
    mBox(x, 28, tw, 13, on ? "#ffffff" : col, on ? col : "#000000");
    mText(t, x + tw/2, 32, on ? "#ffffff" : col, 1, "center");

  });
  const tab = devProfTab;
  if (tab === 0) {
    mText("NOVA SHARDS", 16, 50, "#62eaff", 1);
    mText(String(prBankN), 16, 64, "#ffffff", 2);
    mButton(148, 48, 28, 17, "-", col, true); mButton(181, 48, 40, 17, "+1K", col, true);
    mButton(148, 70, 28, 17, "-", col, true); mButton(181, 70, 40, 17, "+10K", col, true);
    mText("PILOT XP", 16, 101, "#a58cff", 1);
    mText(String(prRankXP), 16, 115, "#ffffff", 2);
    mButton(148, 99, 28, 17, "-", col, true); mButton(181, 99, 40, 17, "+1K", col, true);
    mText("BEST WAVE", 16, 145, "#62eaff", 1);
    mText(String(prBest), 16, 159, "#ffffff", 2);
    mButton(148, 143, 28, 17, "-", col, true); mButton(181, 143, 40, 17, "+10", col, true);
    mText("ACTIVE ABILITY", 16, 184, "#a58cff", 1);
    mButton(105, 178, 116, 19, (PROG.slot1.find(a=>a.id===prShop.s1)||PROG.slot1[0]).name, col, true);
  } else if (tab === 1) {
    mText("SELECT ACTIVE FRAME", W/2, 48, col, 1, "center");
    SHIPS.forEach((h, i) => {
      const y = 62 + i * 22, owned = shipOwned(h.id), active = prShop.s2 === h.id;
      mBox(13, y, 214, 19, active ? "#ffffff" : col, active ? "#17303a" : "#000000");
      mText(h.name, 19, y+6, active ? "#ffffff" : owned ? col : "#777777", 1);
      mText(owned ? (active ? "ACTIVE" : "SELECT") : "LOCKED", 219, y+6, owned ? "#ffffff" : "#777777", 1, "right");

    });
    mButton(18, 198, 96, 17, "UNLOCK ALL", col, false);
  } else if (tab === 2) {
    mText("TAP TO OWN / EQUIP (MAX 6)", W/2, 48, col, 1, "center");
    PROG.charms.forEach((c, i) => {
      const y = 62 + i * 22, own = prShop.own.includes(c.id), eq = prShop.eq.includes(c.id);
      mBox(13, y, 214, 19, eq ? "#ffffff" : col, eq ? "#17303a" : "#000000");
      mText(c.name, 19, y+6, eq ? "#ffffff" : own ? col : "#777777", 1);
      mText(eq ? "EQUIPPED" : own ? "OWNED" : "LOCKED", 219, y+6, own ? "#ffffff" : "#777777", 1, "right");

    });
    mButton(18, 198, 96, 17, "UNLOCK ALL", col, false);
  } else if (tab === 3) {
    mText("- AND + CHANGE A RANK", W/2, 48, col, 1, "center");
    PROG.tracks.forEach((t, i) => {
      const y = 62 + i * 22, n = tr(t.id);
      mBox(13, y, 214, 19, col, "#000000");
      mText(t.name, 18, y+6, "#ffffff", 1);
      mText(n + "/" + t.max, 150, y+6, "#62eaff", 1, "right");
      mButton(160, y+1, 26, 17, "-", col, true); mButton(192, y+1, 32, 17, "+", col, true);

    });
  } else if (tab === 4) {
    mText("LOCAL RECORDS", W/2, 50, col, 1, "center");
    mText("HIGH SCORE  " + hi, 18, 70, "#ffffff", 1);
    mButton(160, 65, 26, 17, "-", col, true); mButton(190, 65, 32, 17, "+1K", col, true);
    mText("BEST WAVE   " + prBest, 18, 87, "#ffffff", 1);
    mText("PILOT RANK  " + prRank(), 18, 104, "#ffffff", 1);
    mText("ACHIEVEMENTS  " + Object.keys(unlocked).length + "/" + ACHIEVEMENTS.length, 18, 121, "#ffffff", 1);
    mButton(18, 145, 96, 18, "MAX ACHIEVEMENTS", col, false);
    mButton(126, 145, 96, 18, "CLEAR RUNS", col, false);
    mText("RUN HISTORY IS STORED LOCALLY", W/2, 184, "#888888", 1, "center");
  } else {
    mText("SAVE BACKUP / RESTORE", W/2, 50, col, 1, "center");
    mButton(18, 68, 204, 22, "EXPORT PROFILE JSON", col, true);
    mButton(18, 98, 204, 22, "IMPORT PROFILE JSON", col, true);
    mButton(18, 128, 204, 22, "RESET PROGRESSION", col, false);
    mText("EXPORT BEFORE IMPORT OR RESET", W/2, 171, "#888888", 1, "center");
    mText("BACKUP INCLUDES SHARDS, FLEET,", W/2, 183, "#888888", 1, "center");
    mText("CHARMS, UPGRADES, SCORES + RUNS", W/2, 193, "#888888", 1, "center");
  }
  mText("TAP BACK TO CLOSE", W/2, SUB.y + SUB.h - 10, "#888888", 1, "center");
}
function profileExport() {
  const keys = [PR_BANK_KEY, PR_SHOP_KEY, PR_RANK_KEY, SCORE_KEY, RUNS_KEY, UNLOCK_KEY];
  const data = { app: "NOVA", version: 1, exportedAt: new Date().toISOString(), data: {} };
  keys.forEach(k => { try { data.data[k] = JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { data.data[k] = localStorage.getItem(k); } });
  try { window.prompt("Copy this NOVA profile backup:", JSON.stringify(data)); } catch (e) { alert("Profile export is unavailable in this WebView."); }
}
function profileImport() {
  let raw = "";
  try { raw = window.prompt("Paste a NOVA profile backup JSON:", "") || ""; } catch (e) {}
  if (!raw) return;
  try {
    const obj = JSON.parse(raw), d = obj && obj.data;
    if (obj.app !== "NOVA" || obj.version !== 1 || !d || typeof d !== "object") throw new Error("Invalid NOVA backup");
    const bank = Math.max(0, Math.floor(Number(d[PR_BANK_KEY]) || 0));
    const rank = d[PR_RANK_KEY] || {}, shop = d[PR_SHOP_KEY] || {};
    const own = Array.isArray(shop.own) ? shop.own.filter(id => PROG.charms.some(c => c.id === id) || SHIP_IDS.includes(id)) : [];
    const eq = Array.isArray(shop.eq) ? shop.eq.filter(id => PROG.charms.some(c => c.id === id) && own.includes(id)).slice(0, 6) : [];
    const safeShop = { r: {}, own, eq, s1: PROG.slot1.some(a => a.id === shop.s1) ? shop.s1 : PROG.slot1[0].id,
      s3: PROG.slot1.some(a => a.id === shop.s3) && shop.s3 !== shop.s1 ? shop.s3 : PROG.slot1.find(a => a.id !== shop.s1).id,
      s2: SHIP_IDS.includes(shop.s2) && (shop.s2 === SHIPS[0].id || own.includes(shop.s2)) ? shop.s2 : SHIPS[0].id,
      warp: clamp(shop.warp | 0, 0, PROG.warp.length) };
    PROG.tracks.forEach(t => safeShop.r[t.id] = clamp((shop.r && shop.r[t.id]) | 0, 0, t.max));
    prBankN = bank; prShop = safeShop; prRankXP = Math.max(0, Math.floor(Number(rank.xp) || 0));
    prBest = Math.max(0, Math.floor(Number(rank.best) || 0)); prSave();
    const scoresIn = Array.isArray(d[SCORE_KEY]) ? d[SCORE_KEY].filter(Number.isFinite).sort((a,b)=>b-a).slice(0,5) : [];
    scores = scoresIn; hi = Math.max(scores[0] || 0, 0); localStorage.setItem(SCORE_KEY, JSON.stringify(scores));
    [RUNS_KEY, UNLOCK_KEY].forEach(k => { if (d[k] != null) localStorage.setItem(k, JSON.stringify(d[k])); });
    unlocked = d[UNLOCK_KEY] && typeof d[UNLOCK_KEY] === "object" ? d[UNLOCK_KEY] : {};
    alert("NOVA profile imported.");
  } catch (e) { alert("Import failed: " + (e.message || "invalid backup")); }
}
function profileTap(q) {
  const col = profileCol();
  for (let i=0;i<PROFILE_TABS.length;i++) if (inR(q, 9+i*37, 28, 35, 13)) { devProfTab=i; beep(880); return; }
  const tab=devProfTab;
  if (tab===0) {
    if (inR(q,148,48,28,17)) prBankN=Math.max(0,prBankN-1000);
    else if (inR(q,181,48,40,17)) prBankN+=1000;
    else if (inR(q,148,70,28,17)) prBankN=Math.max(0,prBankN-10000);
    else if (inR(q,181,70,40,17)) prBankN+=10000;
    else if (inR(q,148,99,28,17)) prRankXP=Math.max(0,prRankXP-1000);
    else if (inR(q,181,99,40,17)) prRankXP+=1000;
    else if (inR(q,148,143,28,17)) prBest=Math.max(0,prBest-10);
    else if (inR(q,181,143,40,17)) prBest+=10;
    else if (inR(q,105,178,116,19)) {
      const i=PROG.slot1.findIndex(a=>a.id===prShop.s1), next=PROG.slot1[(i+1+PROG.slot1.length)%PROG.slot1.length];
      const needRank=next.rank||1; let needXP=0; for(let r=1;r<needRank;r++) needXP+=PR_RANK_BASE+PR_RANK_STEP*r;
      prRankXP=Math.max(prRankXP,needXP); if (prShop.s3===next.id) prShop.s3=prShop.s1; prShop.s1=next.id;
    }
    else return; prSave();
  } else if (tab===1) {
    if (inR(q,18,198,96,17)) { prShop.own=[...new Set([...prShop.own,...SHIP_IDS])]; prSave(); return; }
    const i=Math.floor((q.y-62)/22); if(i<0||i>=SHIPS.length||!inR(q,13,62+i*22,214,19)) return;
    const h=SHIPS[i]; if(!prShop.own.includes(h.id)&&h.id!==SHIPS[0].id) return;
    prShop.s2=h.id; prSave();
  } else if (tab===2) {
    if (inR(q,18,198,96,17)) { prShop.own=[...new Set([...prShop.own,...PROG.charms.map(c=>c.id)])]; prSave(); return; }
    const i=Math.floor((q.y-62)/22); if(i<0||i>=PROG.charms.length||!inR(q,13,62+i*22,214,19)) return;
    const id=PROG.charms[i].id;
    if(!prShop.own.includes(id)) prShop.own.push(id);
    if(prShop.eq.includes(id)) prShop.eq=prShop.eq.filter(x=>x!==id);
    else { if(prShop.eq.length>=6) prShop.eq.shift(); prShop.eq.push(id); }
    prSave();
  } else if (tab===3) {
    const i=Math.floor((q.y-62)/22); if(i<0||i>=PROG.tracks.length) return;
    const t=PROG.tracks[i], old=tr(t.id), y=62+i*22;
    if (inR(q,160,y+1,26,17)) prShop.r[t.id]=clamp(old-1,0,t.max);
    else if (inR(q,192,y+1,32,17)) prShop.r[t.id]=clamp(old+1,0,t.max);
    else return;
    prSave(); statsDirty();
  } else if (tab===4) {
    if(inR(q,160,65,26,17)) { hi=Math.max(0,hi-1000); scores[0]=hi; scores=scores.filter(Number.isFinite).sort((a,b)=>b-a).slice(0,5); localStorage.setItem(SCORE_KEY,JSON.stringify(scores)); }
    else if(inR(q,190,65,32,17)) { hi+=1000; scores=[hi,...scores.filter(n=>n!==hi)].sort((a,b)=>b-a).slice(0,5); localStorage.setItem(SCORE_KEY,JSON.stringify(scores)); }
    else if(inR(q,18,145,96,18)) { ACHIEVEMENTS.forEach(a=>unlocked[a.id]=Date.now()); localStorage.setItem(UNLOCK_KEY,JSON.stringify(unlocked)); }
    else if(inR(q,126,145,96,18)) localStorage.setItem(RUNS_KEY,"[]");
  } else {
    if(inR(q,18,68,204,22)) profileExport();
    else if(inR(q,18,98,204,22)) profileImport();
    else if(inR(q,18,128,204,22) && confirm("Reset NOVA progression, scores, achievements and run history? Export a backup first if needed.")) {
      [PR_BANK_KEY,PR_SHOP_KEY,PR_RANK_KEY,SCORE_KEY,RUNS_KEY,UNLOCK_KEY].forEach(k=>localStorage.removeItem(k));
      prLoad(); scores=[]; hi=0; unlocked={}; alert("NOVA progression reset.");
    }
  }
  beep(880);
}

MENU_VIEWS.profile = { draw: profileDraw, tap: profileTap, back: "dev" };
