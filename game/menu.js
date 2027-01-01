"use strict";
/* NOVA: menu
   The standalone game menu: How to Play, settings, controls. PROFILE is in
   game/profile.js; the developer menu lives in dev/ and loads with NOVA-dev.js, or in
   NOVA.html when DEVELOPER MENU is ON in SETTINGS. */

// ---------- standalone game menu ----------
// Game-specific instructions and display settings for the standalone menu
const MENU = {
  hud: () => pal().hud,
  // saved: score, lives, wave, every meteor where it is, abilities, orbiters and the run's boons;
  // the ship comes back in the middle, blinking safe
  save: () => {
    const lost = state === "dying";
    const lv = lost ? lives - 1 : lives;
    if (lv <= 0) return null;
    if (bonus && !clearing && bonus.save) return { ...bonus.save, lives: lv, sm: sigMeter };   // in a bonus wave: RESUME starts it again
    const s = { score, lives: lv, wave, nextLife, run: lost ? 0 : cleanRun, lost: lost || waveLost,
      uses: abUses, hv: heavy, cores: abCores + gems.filter(g => g.core && g.life > 0).length, wait: Math.round(useWait), energy: lost ? null : ship?.fuel, ally: Math.round(allyWait()), orb: orbiters.map(o => [o.cls, o.slot]), last: lastUsed, cw: lastCometWave, cr: [lastCourierWave, fastDebt], sm: sigMeter, pr: prSaveRun(),
      purse: gemPurse, pp: pursePart.concat(gems.filter(g => g.crate && g.life > 0).map(g => [g.crate.ship, g.crate.part, g.crate.src])), hg: haulGems, shop: depotShop, buffs: runBuffs, timed: depotTimed, dpt: depotParts, dr: gemDrawn, star: starSave(),
      job: depotJob, intel: depotIntel, mis: missionSave(), blk: diveMission ? null : blocks, leg: [legends, legendAt], bn: [bonusAt], won: [missionWon, missionParts] };   // job, intel: the contract and the counter items
    // the wave is already won (its gate or the depot is up): RESUME brings you back to the gate of
    // this same wave (between), not straight into the next one, which skipped a wave number in the run stats
    if (clearing || (raidersLeft <= 0 && !boss && bossT <= 0 && !alphaBusy())) { s.between = 1; s.lost = false; }
    else s.left = raidersLeft;
    s.rocks = rocks.map(r => [r.size, Math.round(r.x), Math.round(r.y), +r.vx.toFixed(1), +r.vy.toFixed(1), r.seed, r.iron ? r.hp : 0]);
    return s;
  },
  load: s => {
    prResuming = true;
    startGame();
    prLoadRun(s.pr);
    score = s.score; lives = s.lives; wave = s.wave; nextLife = s.nextLife;
    cleanRun = Math.max(0, s.run | 0); waveLost = !!s.lost;
    statsDirty();
    abUses = clamp(s.uses == null ? CFG.loadout.freeUses : s.uses | 0, 0, useCap()); useWait = clamp(s.wait | 0, 0, Math.max(CFG.loadout.useGap,PHYS.energy.abilities.gap)); abCores = Math.max(0, s.cores | 0);
    heavy = Array.isArray(s.hv) ? s.hv.filter(id => ABILITIES.some(A => A.heavy && A.id === id)).slice(0, CFG.loadout.heavyMax) : [];
    const ally = allyTuned(slotAbility(ALLY_SLOT));
    allyTimer = ally ? clamp(s.ally | 0, 0, ally.recharge || 0) : 0;
    lastUsed = !!s.last;
    orbiters = [];                                   // the ship's orbiters still flying; an old save gets the ship's full set
    const list = shipOrbiters();                     // keep only ones that still match the ship's list (older saves: its full set)
    if (Array.isArray(s.orb) && s.orb.every(Array.isArray) && s.orb.every(([c, k]) => list[k | 0] === orbClass(c))) s.orb.forEach(([c, k]) => addOrbiter(c, k)); else fillOrbiters();
    sigMeter = Math.max(0, +s.sm || 0); sigPace = 0; boltSeen = -1;
    lastCometWave = s.cw != null ? s.cw | 0 : wave - 1;
    [lastCourierWave, fastDebt] = Array.isArray(s.cr) ? s.cr.map(n => Math.max(0, n | 0)) : [wave - 1, 0];
    missionLoad(s.mis, s.blk);
    setRoute(wave);
    starLoad(s.star);                                // the corner star: its corner, how big the black hole is
    gemPurse = Math.max(0, s.purse | 0); haulGems = Math.max(0, s.hg | 0); depotShop = Array.isArray(s.shop) ? [s.shop[0] | 0, s.shop[1] | 0] : [0, 0];
    pursePart = Array.isArray(s.pp) ? s.pp.filter(r => Array.isArray(r) && salvPart(r[0], r[1])).slice(0, 40) : [];
    gemDrawn = Array.isArray(s.dr) ? [s.dr[0] | 0, Math.max(0, s.dr[1] | 0)] : [0, 0];
    depotTimed = {}; for (const it of DEPOT.items) if (it.waves && s.timed && s.timed[it.give] > 0) depotTimed[it.give] = Math.min(s.timed[it.give] | 0, wave + it.waves);
    depotParts = Array.isArray(s.dpt) ? s.dpt.filter(r => Array.isArray(r) && ((DEPOT_ITEM[r[0]] || {}).part || brokerPart(r[0]))).map(r => [r[0], r[1] | 0, r[2] ? 1 : 0]) : [];
    runBuffs = {}; if (s.buffs && typeof s.buffs === "object") for (const k in s.buffs) if (DEPOT_ITEM[k]) runBuffs[k] = clamp(s.buffs[k] | 0, 0, DEPOT_ITEM[k].max);
    const [lg, ld] = Array.isArray(s.leg) ? s.leg : [];
    legends = {}; for (const k in lg || {}) if (LEGEND[k]) legends[k] = clamp(lg[k] | 0, 0, AREAS.legendary.max);
    legendAt = Math.max(0, ld | 0);
    const sj = s.job, J = sj && JOB[sj.id];
    depotJob = J ? { id: sj.id, n: clamp(sj.n | 0, 0, J.need), done: !!sj.done } : null;
    depotIntel = [].concat(s.intel || []).filter(k => INTEL[k] && k !== "cost");
    if (Array.isArray(s.won) && Array.isArray(s.won[1])) { missionWon = String(s.won[0] || ""); missionParts = s.won[1].map(String); }
    statsDirty();
    Object.assign(ship, launchSpot((starAct(wave) || {}).event));   // clear of a pulsar or a black hole
    spawnWave(); routeBanner();
    if(Number.isFinite(s.energy))ship.fuel=clamp(s.energy,0,S().fuel);
    mergeCores();
    if (s.rocks) rocks = s.rocks.filter(q => (q[0] | 0) !== OLD_SMALL).map(([sz, x, y, vx, vy, seed, ih], size) => (size = clamp(sz | 0, 0, ROCK_MAX), { size, x, y, vx, vy, seed, spin: rnd(0, SPIN_FRAMES), spinV: rockSpin(size), nv: 0,
      iron: ih > 0, hp: ih > 0 ? clamp(ih | 0, 1, IRON_HP[size]) : (MET.hp[size] || 1), flash: 0 }));
    if (s.left != null) raidersLeft = clamp(s.left | 0, 0, waveRaiders(wave));
    if (s.between) {                                 // saved after the wave was won: wait at its gate again
      raidersLeft = 0; boss = null; bossT = 0; flitQ = 0; cometDue = false; cometLeft = 0; endEvent();   // its event is over too
      clearing = true; clearTimer = 0.6; bannerTimer = 0;
      if (Array.isArray(s.bn)) { bonusAt = s.bn[0] | 0; }
    }
  },
  saveLine: s => "WAVE " + s.wave + "   SCORE " + String(s.score).padStart(6, "0"),
  howTo: [
    { title: CURRENCY + " AND RANK", text: [
      "#" + CURRENCY,
      CURRENCY + " is NOVA's only currency, and it is rare. Only FAST METEORS, alien couriers, mini bosses, big elites and bosses carry it. What you pick up goes into your PURSE, counted at the top left. It floats for " + CFG.stats.gemLife.base + " seconds, and once a wave is won all the loot left on the field flies to your ship.",
      "The purse is at risk: GAME OVER or quitting loses all of it. BANK it at the depot after sector 15, or win the game, to move it into your VAULT, where it is safe for good.",
      "The only bank before the end is the depot after SECTOR " + EXPED.sectors + ". From there on, what you pick up counts X" + EXPED.haul + " if you beat SECTOR " + LAST_SECTOR + ", and beating it banks everything you carry.",
      "The purse pays for extra ships, ability uses and repairs at the depots. The vault pays for new frames in the HANGAR. Pilot Ranks and challenges pay straight into the vault.",
      "#SHIPS",
      "Open FLEET on the title screen to equip Nova frames. New frames are not bought: each one is rebuilt from five named parts found in SALVAGE CRATES. Bosses, elite raiders, convoys, derelicts, pulsars and the dying star drop them. A crate's part rides in your purse until the depot after SECTOR " + EXPED.sectors + ", which banks it for you. A frame's gun and signature parts only come from its favoured source (see its BLUEPRINT). TRACK a blueprint to pull hull and engine parts toward it. A part you already have becomes SCRAP, and scrap or vault iridium can FABRICATE a missing part. Some depots have a PARTS BROKER that sells a missing hull or engine for purse iridium, yours once you beat SECTOR " + EXPED.sectors + ", or SECTOR " + LAST_SECTOR + " if you bought it after that. With all five banked, ASSEMBLE it for a vault-gem fee. HARBINGER, the PROTOTYPE, and NOVA PRIME, the FLAGSHIP, have six parts each, and none of them come in crates: they are won two at a time on MISSIONS, sectors 16 to 30.",
      "Open FLEET on the title screen to equip Nova frames. Each frame carries its own built-in boons and its own ability.",
      "The CONDOR is a heavy frame that takes parts, paint and trim like the SPARROW, with parts of its own. It has no blueprint: build AEGIS, then unlock it for " + SHIPS.find(h => h.unlock).unlock.price + " vault " + CURRENCY + " in the HANGAR or the SHIPYARD.",
      "LEGENDARY PARTS come from the other ships. Rebuild a ship, fly it from WAVE 1 through WAVE " + EXPED.sectors + ", and its part opens in the SHIPYARD for the SPARROW and the CONDOR. A ship can fly with " + SHIP_PARTS.legendMax + " of them.",
      "#PILOT RANK",
      "Every piece you break fills your Pilot Rank, which never goes down. It unlocks abilities and warp starts.",
      "WARP START begins a game at wave 6, 11 or 16 with bonus points. Each needs its rank and a best wave that high.",
      "Ranks have names, from CADET to FLEET ADMIRAL, and each new rank pays " + CURRENCY + " into your vault. Open PILOT on the title screen to see your rank, challenges, ship mastery and medals.",
      "#MEDALS",
      "Feats in a mission earn medals: multi-kills, kill streaks, long shots, clean and hot sectors, the Harrow and more. Bronze, silver, gold and platinum medals pay more points and XP the harder they are. The PILOT page lists every medal and how to earn it.",
      "#CHALLENGES AND MASTERY",
      "You always have three challenges. Progress carries over between missions, and finishing one pays XP and vault " + CURRENCY + " and brings a new one.",
      "The XP you earn in a ship also levels that ship's MASTERY (shown as M1 to M10 in the Hangar). Each level adds a small perk to that ship only.",
      "At MASTERY 10 a ship can buy its one permanent upgrade, on its INFO page in the HANGAR. " + CFG.shipUpgrades.map(u => u.name + ": " + SHIPS.filter(h => upgradesFor(h).includes(u)).map(h => h.name).join(", ")).join(". ") + ". KINETIC PLATING is always on: medium meteors break on the hull and on orbiters. When a black hole throws you to hyper speed, the hull glows and regular aliens break on it too.",
      "#NOVA FLEET",
      "There are no boon cards in a mission: each Nova frame carries its own boons. COMET and PULSE are agile; WRAITH favors drift and precision; AEGIS and STARFORGE are armored specialist frames. SPARROW and CONDOR carry few boons of their own: parts, bought and leveled in the SHIPYARD, add the rest.",
      "Each frame also has a GROWTH rate (shown on its INFO page): how much it gains from mastery in speed, thrust, fuel, turning, fire rate and range. The SPARROW starter grows at the normal rate, NOVA PRIME (the endgame flagship) grows the most, and the strong fleet frames grow slower. Shields, spare ships and drones never scale.",
      "#YOUR SAVE",
      "Pick PROFILE in the menu (top left) to see your service record. From the title screen it can also BACK UP your save as text you paste somewhere safe, RESTORE a backup, or ERASE all progress for a fresh start. Your settings are never touched.",
    ] },
    { title: "HOW TO PLAY", text: [
      "#GOAL",
      "Each sector sends the Vetch, an alien hive, at you: reduce the ALIENS count at the top left to clear it. Meteors drift across a sky that wraps around at every edge. Shoot down the FAST METEORS that streak across: they carry " + CURRENCY + ", which gives points, goes in your purse (bank it at a depot) and brings back an orbiter you lost.",
      "Big meteors split into a medium one, sometimes two, and medium ones crumble away.",
      "#CONTROLS",
      "NOVA fills the whole screen. The see-through stick and buttons float over the bottom of it.",
      "Put a thumb down in the stick area and drag a little: your ship turns to point the way you dragged. Drag farther to fire the engine. Lift your thumb to coast.",
      "Beside the stick, NRG shows your energy reserve (CHG charging, REC braking recovery, USE drawing power, LIM limited thrust, WPN weapon power denied). THR is throttle and SPD is speed. FUEL appears in legacy mode.",
      "The energy reserve supplies thrust. More engine work draws more energy; the reactor recharges faster when engine load is low. Reverse thrust can recover some kinetic energy until the drift reverses. An empty reserve limits thrust to reactor output until it recovers to a third.",
      "Hold FIRE to keep firing. Flick down on it to launch a SIGNATURE BOLT. Both draw from your reserve; a power-denied bolt stays loaded. A fraction of energy is reserved for flight. The button beside it calls your WINGMAN or GUNSHIP. The one farther up, away from FIRE, uses your ABILITY. A third button shows up out there when you carry a BIG ABILITY from a depot. Your ally is ready when you launch and recharges on a timer once it has gone. One still flying when you clear a wave comes through the wormhole with you, with the time it has left. It is locked in boss sectors. Fly inside the ring round your ally and your engine uses " + Math.round((1 - DRAFT.burn) * 100) + "% less thrust overhead, and for " + DRAFT.secs + " seconds after you leave it.",
      "#SIGNATURE BOLTS",
      "Each ship's gun has a SIGNATURE BOLT. Every round of yours that hits an alien or a boss fills the SIG meter at the top right. Most ships hold " + CFG.sigMeter.stack + ", hidden under the frame. The " + SHIPS.filter(h => boltStack(h) > 1).map(h => h.name).join(", ") + " hold 2, and the loaded ones show as missiles under the wings. FLICK your thumb DOWN on the FIRE side to launch one. With two loaded, flick again for the second. Holding or tapping FIRE never launches them. The COMET's HOT ROUND is the fastest. Launched at top speed, while it glows, it goes off in a large explosion. Misses, waiting and losing a ship take nothing away. Bolts, allies, orbiters and abilities don't fill it.",
      "#YOUR ABILITY",
      "Every ship has one ability of its own. The SPARROW and the CONDOR are the exceptions: they start with " + abilityById(CFG.loadout.starter).name + ", open more as your Pilot Rank rises, and fly with the one you pick in the LAUNCH BAY. Combat abilities spend ship energy; their button shows the price in thousands of EU and fills as energy returns. Decoys and beacons still use charges. For those, the number on its button is how many uses you have left: " + CFG.loadout.freeUses + " is free, and time or kills never bring one back. After each use the button is locked for " + CFG.loadout.useGap + " seconds. A ship holds " + CFG.stats.useMax.base + " uses, some a few more. Buy more before you launch or at a SUPPLY DEPOT. Stronger abilities cost more. All of them together can only take " + Math.round(CFG.abilityBoss.share * 100) + "% of a boss's hull.",
      "#BEACONS AND DECOYS",
      "Most abilities are BEACONS. You drop one, and it works for " + abilityById("rapid").secs + " seconds on whatever is inside its ring. RAPID, FUEL and GUARD help you while you stay inside, and RAPID helps your ally too. WEAK POINT, JAMMER and DRAG weaken aliens, so they fly out ahead of your nose a little way. The white ring inside the edge shows the time left. Gravity pulls on a beacon: near a black hole, a neutron star or a sun it drifts off its spot, and it is lost if it falls in. DECOYS make aliens hunt a hologram instead of you, until its HP is gone.",
      "#BIG ABILITIES",
      ABILITIES.filter(a => a.heavy).map(a => a.name).join(", ").replace(/, ([^,]*)$/, " and $1") + " are sold on the GEAR page of every depot, for any ship. Each one you buy is a single use on its own button and also costs energy to activate. You can carry " + CFG.loadout.heavyMax + ".",
      "You can also earn uses. Every fight you win against a mini boss or a big elite drops an ABILITY CORE, a green ball. A use takes 1 to 3 cores, and the dots under the ability button show how many you have. For energy abilities, that many cores restore energy instead. If your reserve is full, a set waits until you fire.",
      "The LAUNCH BAY also lets you WITHDRAW up to " + CFG.loadout.withdraw + " " + CURRENCY + " from your vault. You can buy " + CFG.loadout.perLaunch + " extra ships or ability uses there. Its INTEL AND JOBS page names the bosses on the way to the first depot, sells a counter item for each and offers two CONTRACTS, which don't count as items. The depots after SECTOR 10 and SECTOR 25 sell more, so it pays to carry " + CURRENCY + " to them. Whatever you carry is lost if you die.",
      "TEST FLIGHT, in the LAUNCH BAY and the SHIPYARD, is a " + CFG.testFlight.secs + " second flight to try a ship. In the SHIPYARD it flies with the part you tapped, even one you don't own. Nothing you do there counts.",
      "The SPARROW and the CONDOR fly with the WINGMAN. Build STARFORGE and they can have the GUNSHIP instead: unlock it once on the ally's pad in the SHIPYARD, then tap ALLY in the LAUNCH BAY to swap. Winning NOVA PRIME's FLEET BEACON on a mission unlocks the PRIME WINGMAN for both, free.",
      "The WINGMAN and the GUNSHIP have a RANK of their own. It grows with every alien they down and every wave you clear after calling them, and each rank adds a stripe and a small upgrade. Tap ALLY in the SHIPYARD to see it, and to buy the SIGNATURE BOLT they fly with.",
      "The menu button is at the top left; the speaker at the top right mutes.",
      "#THE ROUTE",
      "An expedition is three ACTS of five waves. Clear a wave and a WORMHOLE opens: on the LEFT to the second wave, on the RIGHT to the third, at the TOP to the fourth. Fly into it to come out in the next sector. It draws you in when you are close, and nothing can hit you while it is open. After the fourth wave the boss comes to you, and beating it blows you into the next act.",
      "The first wave of acts II and III is a calm one. SUPPLY DEPOTS come after the bosses of SECTORS 10, 15 and 25. Shop there, then LEAVE takes you into the next act.",
      "#THE EXPEDITION",
      "The game is " + LAST_SECTOR + " sectors long. The first " + EXPED.sectors + " are the expedition, which ends on THE HARROW. Beat it and the run is a win. At the depot after it you GO HOME, which banks everything you carry and ends the run, or take a MISSION for sectors " + (EXPED.sectors + 1) + " to " + LAST_SECTOR + ". There is no way home until the end. If you die on it you keep the win but lose what you haven't banked. Beat SECTOR " + LAST_SECTOR + " and the game is complete. Those sectors have harder rules: more aliens on screen, linked WORMHOLES in some waves, mini bosses that bring an elite escort, and new moves from THE SPINDLE and THE MAW. After the bosses of sectors 20 and 25 comes a BONUS WAVE with a LEGENDARY upgrade in it.",
      "#MISSIONS",
      "HARBINGER and NOVA PRIME have three missions each, and every mission wins two of their parts. At the depot after SECTOR " + EXPED.sectors + ", take the next one of either ship: its extra rules hold for all " + EXPED.dive + " sectors, and beating the last boss puts the parts straight on the blueprint, safe for good. You can also fly on without a mission.",
      "Each wormhole shows the wave behind it, its area (OPEN FIELD, ORE BELT, HIVE LANE, COMET STORM, VOID RIFT, QUIET SPACE) and its score multiplier. A few waves have an ELITE GUARD: more elite aliens, for a higher multiplier.",
      "#THE DYING STARS",
      "Two dying suns follow your whole expedition. SECTORS 1 TO 4: a star close to its end. From sector 2 it has a partner, and the two circle the whole field on opposite sides, faster each sector, and both throw FLARES: get out of the burning wedge, or behind a big meteor. A flare takes your shield, or shoves you and burns off fuel if you have none up. In sector 4 one star counts down to a SUPERFLARE: clear the sector first, or be in a big meteor's shadow when it blows (a ring shows round your ship when you are covered), because the blast destroys your ship whatever shields you have. Flying off the edge to get behind the blast burns you too. THE SPINDLE comes out of the light, and one sun keeps throwing flares while you fight it. They can't hurt or stun the boss.",
      "SECTORS 7 TO 9: one sun has swollen into a RED GIANT in a top corner. It throws rows of EMBERS across the field, more of them each sector. Dashed lines show where the first row goes, and each row flies through the gaps of the one before: slip through, then shift. An ember takes your shield or your ship. Big meteors stop them, and they kill aliens for you.",
      "SECTORS 12 TO 14: both suns are back. In sector 12 one of them blows a SHOCKWAVE, in sector 13 both do, one after the other. A shockwave works like a superflare, but only takes your shield, or shoves you and burns off fuel: practice hiding behind big meteors. In sector 14 both blow a real SUPERFLARE, first one, then the other from its own side, so get round your meteor. When that sector is won the suns collide, and THE HARROW comes. Beat it and the last star goes SUPERNOVA, too far off to hurt you.",
      "#THE DEAD STARS",
      "On sectors 16 to 30 other stars take over. NOVA PRIME'S MISSIONS, and flying on without a mission, belong to a NEUTRON STAR. One small star drifts through all of them. Its GRAVITY bends the starlight round it, and shots that pass close curve, yours too. Heavy signature bolts curve less, and light ones, like the SKYLARK, more. It only pulls on your ship up close. Don't touch it. From sector 22 it also throws FLARES down marked wedges, more of them each time. Rock is no cover from a flare, so get out of the wedge. From sector 27 the star drifts faster.",
      "On HARBINGER'S missions SECTORS 16 TO 19 hold the two circling neutron stars, and SECTORS 22 TO 24 a neutron star that bends every shot, then a pulsar, then a magnetar, out in the field. SECTORS 27 TO 29: a BLACK HOLE that pulls harder as it feeds. Stay off its horizon, sling round it for speed and lead aliens into it. A star circles it and trails burning plasma. In sector 29 it is a QUASAR: a JET swings toward you, and a dashed line shows where it will burn. Get off that line.",
      "No wormhole leads to a boss: the star changes, and the boss comes out of it. The last sector before each boss pays bonus points.",
      "#BONUS WAVES",
      "Beat the boss of SECTOR 20 or 25 and a BONUS WAVE follows: no star, no boss, and a derelict or a convoy, in turn. CONVOY AMBUSH: keep a friendly hauler alive until it crosses (or you beat every alien) for points, and for a ship part if it gets there undamaged. It throws out a supply pod or two on the way. Your own shots scrape it a little, so watch your aim. DERELICT FREIGHTER: shoot its containers open for points, a ship part and UPGRADE CACHES (heavy rounds, long scope, afterburner, a shield cell or a power cell). PURPLE containers hold hostile drones, every time.",
      "LEGENDARY DROPS: each bonus wave has one, and it lasts for the rest of the run. It is in the glowing GOLD container of a derelict, or a convoy hands it over when it gets across safely. It is a STARFORGED CYCLER (your gun fires faster) or a SIGNATURE CORE (signature bolts take fewer hits to load and hit harder).",
      "#WORMHOLES",
      "A pair of linked WORMHOLES turns up in sectors 3, 6, 8 and 11. Past sector 15 one can turn up on the calm waves and round the merging stars, never near a pulsar or a black hole. It opens, closes and opens again somewhere else: your shots come out as seeking PORTAL BOLTS, and your ship comes out with a speed kick and a burst that blasts what's near.",
      "#EARN YOUR POWER",
      "Each frame carries its own boons and orbiters, all launched with it. The SPARROW and the CONDOR start with none: level up their CORE to 2 for ORBITER SLOTS, then buy and add orbiters under ORBS on the PARTS page of the SHIPYARD. Lost orbiters come back at the start of the next sector, or with " + CURRENCY + ".",
      "BOLT orbiters (blue) make your SIGNATURE BOLTS load 20% faster each, BREAKER orbiters (orange) make you better at breaking meteors (medium ones throw sparks that break others, big ones may break twice, giants take fewer hits) and SHIELD orbiters recharge your shield. While your shield is up it takes the hits for your orbiters too. COMET has no SHIELD orbiter: it recharges its shield by holding top speed.",
      "#TIPS",
      "Your ship drifts after you let go. Short bursts of thrust are easier to control.",
      "After you lose a ship, the next one waits for a clear spot in the middle and blinks safe for 2 seconds. Your ally and any ability still running carry on for the time they have left.",
      "A new large meteor joins every 2 sectors, up to 8. Flitters and additional raiders join as sectors advance. On a bigger screen (iPad) the sky is bigger, with more of everything.",
      "#SPEED BONUS",
      "Meteors and Flitters you break while flying fast pay more: x2 from about half your top speed, x4 near top speed. The SPD meter beside the stick shows it, with the bonus under it; the marks are where each bonus starts.",
    ] },
    { title: "DEBRIS", cards: [
      { name: "COLOSSAL METEOR", pts: ROCK_POINTS[COLOSSAL] + "   FROM WAVE " + MET.colossal.from, fps: 6, scale: 1, art: () => menuSpin(COLOSSAL), lines: ["A DRIFTING MOUNTAIN. TAKES " + MET.hp[COLOSSAL] + " HITS. BREAKS INTO A HUGE METEOR, SOMETIMES WITH A BIG ONE BESIDE IT."] },
      { name: "HUGE METEOR", pts: ROCK_POINTS[HUGE] + "   FROM WAVE " + MET.huge.from, fps: 7, scale: 1, art: () => menuSpin(HUGE), lines: ["VAST AND SLOW. TAKES " + MET.hp[HUGE] + " HITS. BREAKS INTO AN XL METEOR, SOMETIMES WITH A BIG ONE BESIDE IT."] },
      { name: "XL METEOR", pts: ROCK_POINTS[XL] + "   FROM WAVE " + MET.xlFromWave, fps: 8, scale: 1, art: () => menuSpin(XL), lines: ["HUGE AND SLOW. SPLITS INTO A BIG METEOR, SOMETIMES TWO."] },
      { name: "BIG METEOR", pts: String(ROCK_POINTS[0]), fps: 10, scale: 2, art: () => menuSpin(0), lines: ["SLOW. SPLITS INTO A MEDIUM METEOR, OFTEN TWO."] },
      { name: "MEDIUM METEOR", pts: String(ROCK_POINTS[1]), fps: 12, scale: 2, art: () => menuSpin(1), lines: ["FASTER. ONE HIT AND IT CRUMBLES AWAY."] },
      { name: "COMET", pts: COMET.points + "   FROM WAVE " + COMET.fromWave, scale: 3, art: () => rockSprite(8, 77, 0, pal(), true), lines: ["A FAST METEOR THAT STREAKS ACROSS ONCE. NEAR A NEUTRON STAR IT IS A SPLINTER OF THE STAR, AND ITS PATH CURVES. SHOOT IT DOWN AND IT ALWAYS LEAVES " + CURRENCY + ". A BLINKING DOT AT THE EDGE WARNS YOU FIRST. IT SMASHES THROUGH SHIPS, ALIENS AND MEDIUM METEORS WITHOUT STOPPING; A BIG METEOR STOPS IT AND BURSTS INTO PIECES, AND ANOTHER FAST METEOR COMES IN ITS PLACE. SOME GLOW IN BRIGHT COLORS: RICH IN ORE, THEY LEAVE TWICE AS MUCH."] },
      { name: CURRENCY, pts: String(CFG.stats.gemPoints.base) + "+", scale: 2, art: () => sprite("gem", pal(), false, true), lines: ["THE RAREST METAL THERE IS, AND THE FLEET'S CURRENCY. CARRIED BY COMETS, COURIERS, MINI BOSSES, BIG ELITES AND BOSSES. EACH PIECE ALSO BRINGS BACK AN ORBITER YOUR SHIP LOST THIS SECTOR. WHEN THE WAVE IS WON, WHAT IS LEFT FLIES TO YOU."] },
    ] },
    { title: "ALIENS", cards: [
      { name: "DRONE", boss: true, pts: String(ENEMIES.manta.points), art: () => [sprite("manta0", pal(), false, true), sprite("manta1", pal(), false, true)], lines: ["THE HIVE'S WORKERS. THEY FLOCK, DART AND GLIDE AROUND YOU, SPITTING SINGLE SHOTS IN RANDOM DIRECTIONS. EVERY ALIEN CORE GLOWS ON THE HIVE'S HEARTBEAT."] },
      { name: "STINGER", boss: true, pts: String(ENEMIES.needle.points), fps: 8, art: () => [sprite("needle0", pal(), false, true), sprite("needle1", pal(), false, true)], lines: ["DEADLY. HANGS BACK, AIMS STRAIGHT AT YOU AND GETS SHARPER AS YOU SCORE. A RED RING GROWS AROUND IT JUST BEFORE EVERY SHOT: MOVE THEN. IT SLIPS ASIDE AFTER FIRING."] },
      { name: "LARVA", pts: FLIT.points + "   FROM WAVE " + FLIT.fromWave, fps: 6, scale: 3, art: () => [sprite("flit0", pal(), false, true), sprite("flit1", pal(), false, true)], lines: ["VETCH YOUNG IN A TIGHT SWARM. HARMLESS: FLY THROUGH THEM OR SHOOT ONE AND THE WHOLE CLUMP POPS. LEFT ALONE TOO LONG A SWARM FLASHES, THEN HATCHES INTO A DRONE. THEY CHARGE YOUR ABILITIES."] },
    ] },
    { title: "MORE ALIENS", cards: [
      { name: "WEAVER", pts: ENEMIES.skimmer.points + "   FROM WAVE " + ENEMIES.skimmer.fromWave, fps: 6, scale: 3, art: () => [sprite("skimmer0", pal(), false, true), sprite("skimmer1", pal(), false, true)], lines: ["WEAVES IN ITS OWN RHYTHM AND SHOOTS AT YOU. WEAVERS CIRCLE YOU FROM BOTH SIDES. DRONES AND WEAVERS CAN COME IN GROUPS OF 2 OR 3."] },
      { name: "RAVAGER", pts: ENEMIES.lancer.points + "   FROM WAVE " + ENEMIES.lancer.fromWave, fps: 6, scale: 3, art: () => [sprite("lancer0", pal(), false, true), sprite("lancer1", pal(), false, true)], lines: ["DEADLY. NO GUN: IT HUNTS YOU IN BURSTS. CLOSE IN, ITS MANDIBLES OPEN (A RED RING), THEN IT LUNGES STRAIGHT AT YOU: SIDESTEP, IT BARELY TURNS."] },
      { name: "OVERSEER", pts: ENEMIES.layer.points + "   FROM WAVE " + ENEMIES.layer.fromWave, fps: 4, scale: 3, art: () => [sprite("layer0", pal(), false, true), sprite("layer1", pal(), false, true)], lines: ["A SLOW, ARMORED COMMANDER CASTE. TAKES " + ENEMIES.layer.hp + " SHOTS AND FIRES ONE SLOW SHOT AT YOU. IT LEADS FORMATIONS: KILL IT AND ITS WING BREAKS."] },
    ] },
    { title: "THE HARROW", cards: [
      { name: BOSS.name, boss: true, pts: BOSS.points + " X WAVE / " + BOSS.every, fps: 4, art: () => [sprite("harrow0", pal(), false, true), sprite("harrow1", pal(), false, true)], lines: ["A BOSS COMES EVERY " + BOSS.every + "TH WAVE, IN TURN: THE SPINDLE, THE MAW, THEN THE HARROW, THE HIVE'S COMMANDER AND THE STRONGEST. IT TAKES " + BOSS.hp + " HITS (MORE EACH TIME IT RETURNS; A NOVA PULSE DOES " + (ABILITIES.find(a => a.type === "pulse") || {}).bossDamage + "). " + BOSS.relays.n + " NERVE NODES FEED ITS SHIELD: POP THEM TO HURT IT. ITS DECK LAUNCHES TROOPS, AND EACH BROKEN PHASE SENDS A SQUAD. WHEN ITS CORE FLASHES RED, EVERY DRONE IT COMMANDS FIRES AT YOU AT ONCE: THIN THEM OUT OR HIDE BEHIND A ROCK. IT GROWS STRONGER EACH TIME IT RETURNS."] },
    ] },
    { title: "MORE BOSSES", cards: [
      { name: ENEMY_DATA.maw.name, boss: true, pts: ENEMY_DATA.maw.points + " X BOSS NUMBER", fps: 4, art: () => [sprite("maw0", pal(), false, true), sprite("maw1", pal(), false, true)], lines: ["THE VETCH ELDER. IT WARPS IN, DRIFTS AND FIRES STREAMS OF AIMED BARBS. ITS HIDE TURNS ASIDE MOST FIRE. WHEN RINGS CLOSE IN ON IT, IT IS INHALING: YOUR SHIP IS DRAGGED TOWARD IT AND IT REELS IN A BIG METEOR. SHOOT THE METEOR INTO ITS MOUTH BEFORE THE BREATH ENDS AND IT CHOKES: HIT THE GLOWING CORE. MISS, AND WHEN ITS MOUTH FLASHES RED IT SPITS THE METEOR BACK AT YOU."] },
      { name: ENEMY_DATA.spindle.name, boss: true, pts: ENEMY_DATA.spindle.points + " X BOSS NUMBER", fps: 6, art: () => [sprite("spindle0", pal(), false, true), sprite("spindle1", pal(), false, true)], lines: ["THE FIRST BOSS. IT STREAKS ACROSS THE SKY, THEN HANGS NEAR THE TOP FIRING AIMED PAIRS. NOW AND THEN IT SLIPS OFF THE SIDE AND A RED LINE FLICKERS WHERE IT WILL DASH THROUGH: GET OFF THE LINE. LATER IT CAN DASH TWICE. THE DASH LEAVES SPORE PODS TETHERED TO IT: SHOOT THEM TO SHOCK AND STUN IT, ALL OF THEM TO OVERLOAD IT. THE STAR KEEPS THROWING FLARES AT YOU WHILE YOU FIGHT IT. FLY ALONG ITS WAKE AND YOU GO FASTER THAN YOUR ENGINE CAN."] },
    ] },
    { title: "ELITES AND DEPOTS", text: [
      "#ELITE ALIENS",
      "From wave " + ENEMY_DATA.elites.fromWave + ", an alien sometimes comes as an ELITE, circled by a colored ring. SHIELDED ones take extra hits, SWIFT ones fly and fire faster, and SPLITTING ones break into two Drones. Elites pay double points and XP . Hive Lanes and ELITE GUARD waves bring more of them.",
      "#SUPPLY DEPOTS",
      "There are three: after SECTOR 10, after SECTOR 15 and after SECTOR 25. Each is a calm stop with a station: fly into it to spend what you carry. You can buy " + CFG.loadout.perShop + " items at a stop, but only " + CFG.loadout.perExit + " after SECTOR 15. The other two also sell ALLY OVERHAUL, which recharges your ally twice as fast for 5 waves. The GEAR page sells BIG ABILITIES at every stop. It also holds BLANK parts and weapons after SECTORS 10 and 25: test items that cost " + CURRENCY + " but do nothing yet. A part bought there is yours once you beat SECTOR " + EXPED.sectors + ", or SECTOR " + LAST_SECTOR + " if you bought it after " + EXPED.sectors + ". Lose the run before that and it is lost. Only the depot after SECTOR 15 has a bank. It takes the ship parts from your crates by itself, but you choose whether to BANK your " + CURRENCY + ", and you can also WITHDRAW until you carry " + CFG.loadout.withdraw + ". LEAVE takes you on to the next wave.",
      "The INTEL AND JOBS page names the next boss and how to beat it, and sells one counter item for that fight only. It also offers two CONTRACTS: take one, finish it before the next depot, and that depot fits its reward for free. The last depot has none.",
      "#CODEX",
      "The CODEX is in this menu, in a game or out of one, and on the PILOT page. It has the story and the WEAKNESS of every boss and alien. A boss's entry opens one sector before the fight. A gold dot on the menu button means a new entry is waiting.",
    ] },
    { title: "YOUR SHIP", cards: [
      { name: "YOUR SHIP", fps: 8, art: () => Array.from({ length: 16 }, (_, i) => shipSprite(pal(), i / 16 * Math.PI * 2, SHIPS[0].id, null, true)), lines: ["TURNS, THRUSTS AND FIRES. EACH FRAME'S BOONS SET ITS STATS. NOVA FLEET FRAMES: " + SHIPS.slice(1).map(h => h.name).join(", ") + "."] },
      { name: "WARP", art: () => menuWarpArt(), lines: ["THE WARP ABILITY PHASE-SKIPS YOU RIGHT BESIDE AN ENEMY AND LANDS WITH A MINI NOVA."] },
      { name: "ORBITER", fps: 8, scale: 3, art: () => menuOrbitArt(), lines: ["CIRCLES YOUR SHIP AND BLOCKS ONE CONTACT HIT. MOST FRAMES CARRY THEIR OWN. THE SPARROW AND THE CONDOR GET THEIRS IN THE SHIPYARD. BOLT DRONES LOAD YOUR SIGNATURE BOLTS FASTER, BREAKERS SHOOT METEORS, SHIELD DRONES RECHARGE YOUR SHIELD."] },
    ] },
    { title: "NOVA SYSTEMS", cards: ABILITIES.map(a => ({ name: a.name, scale: 3, art: () => slotArt(a.id, ABILITY_ART[a.id]),
      pts: a.heavy ? "SOLD AT EVERY SUPPLY DEPOT, FOR ANY SHIP" : (a.rank ? "RANK " + a.rank + " ON SPARROW AND CONDOR   " : "") + "ON: " + (SHIPS.filter(h => abilityChoices(h).includes(a.id) || allyChoices(h).includes(a.id)).map(h => h.name).join(", ") || "NO FRAME"), lines: [abilityText(a).help || abilityText(a).desc] })) },
  ],
};
function slotArt(key, rows) {       // a touchpad slot icon, for the How to Play page
  const p = pal();
  if (FINE > 1) return fineKeep("icon" + key + p.id, () => fineRows(rows, c => c === "." ? null : c === "W" ? "#ffffff" : p.plHi));
  return menuCanvas("icon" + key + p.id, 7, 7, g => rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === ".") return;
    g.fillStyle = c === "W" ? "#ffffff" : p.plHi; g.fillRect(x, y, 1, 1);
  })));
}
function menuOrbitArt() {
  const p = pal();
  const sh = shipSprite(p, 0, null, null, true), orb = sprite("orbiter_attack1", p, false, true), K = sh.fine, size = sh.width + 10 * K, mid = size / 2;
  return Array.from({ length: 8 }, (_, k) => menuCanvas("orbit" + p.id + k, size, size, g => {
    g.drawImage(sh, Math.round(mid - sh.width / 2), Math.round(mid - sh.height / 2));
    const a = k / 8 * Math.PI * 2;
    g.drawImage(orb, Math.round(mid - orb.width / 2 + Math.cos(a) * 9 * K), Math.round(mid - orb.height / 2 + Math.sin(a) * 9 * K));
  }, K));
}
function menuSpin(size, iron) { return Array.from({ length: SPIN_FRAMES }, (_, f) => rockSprite(ROCK_SIZES[size], 2, f, iron ? ironPal(pal()) : pal(), true)); }
function menuWarpArt() {
  const p = pal();
  const sh = shipSprite(p, 0, null, null, true), K = sh.fine, size = sh.width, mid = Math.floor(size / 2);
  return [0, 1, 2].map(k => menuCanvas("warp" + p.id + k, size, size, g => {
    g.globalAlpha = 1 - k * 0.3; g.drawImage(sh, 0, 0);
    g.globalAlpha = 1; g.fillStyle = "#ffffff";
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.fillRect(Math.round(mid + Math.cos(a) * (3 + k * 2) * K), Math.round(mid + Math.sin(a) * (3 + k * 2) * K), K, K); }
  }, K));
}

// ==== standalone game menu ====
// Standalone pause menu. It pauses the game and provides local achievements,
// display settings, touch controls, and the game's own instructions.
const MENU_ITEM_H = 20;          // height of one menu row (logical px)
const MENU_SAVE_DAYS = 30;       // a saved game older than this is dropped
const MENU_SAVE_KEY = "arcade." + GAME_ID + ".save";
// the menu's buttons: [label, what it does]; RESUME reads CLOSE on the title screen, RETURN TO TITLE only shows in a game
const MENU_ITEMS = [["RESUME", () => menuClose()], ["CODEX", () => codexOpen("main")], ["ACHIEVEMENTS", () => menuGo("ach")],
  ["SETTINGS", () => menuGo("set")], ["CONTROLS", () => menuGo("pad")], ["HOW TO PLAY", () => menuGo("howto")],
  ["RETURN TO TITLE", () => menuReturnToTitle()]];
const MENU_ITEMS_TEST = [...MENU_ITEMS.slice(0, -1), ["END TEST FLIGHT", () => menuReturnToTitle()]];
for (const [k, v] of Object.entries({ ",": "000000000010100", "(": "001010010010001", ")": "100010010010100",
  "?": "111001010000010", "<": "001010100010001", ">": "100010001010100", "%": "101001010100101", ";": "000010000010100" })) if (!FONT[k]) FONT[k] = v;   // a few extra glyphs for menu text
const mnuC = document.createElement("canvas");
mnuC.width = FW * FINE; mnuC.height = FH * FINE;  // a CAB.full game's screen is bigger than W x H
mnuC.style.cssText = "position:fixed;z-index:3;pointer-events:none;image-rendering:pixelated;image-rendering:crisp-edges";
document.body.appendChild(mnuC);
const mg = mnuC.getContext("2d");
mg.imageSmoothingEnabled = false;
(function () {
  const st = document.createElement("style");
  st.textContent = ".arcade-menu-open .arrowpad{visibility:hidden}";   // game-made DOM controls hide while the menu is up
  document.head.appendChild(st);
})();
// more menu pages, added by other scripts (the dev/ tools): MENU_VIEWS[name] = { draw(col), tap(q), back: a page or a function }
// draw and tap use the 240 x 256 page; back is the page < BACK goes to (the main menu if not set)
const MENU_VIEWS = {};
const mnu = { open: false, view: "main", sel: 0, page: 0, pausedIt: false, t: 0, save: null, swipe: null };
window.arcadeMenuOpen = false;

// where the menu pages sit: the main menu under its button, every other page in the
// middle of the screen; all of them drawn US times bigger (engine/screen.js)
let menuOX = 0, menuOY = 0;
const menuPageOX = () => mnu.view === "main" ? 0 : Math.max(0, Math.floor((FW - W * US) / 2));
const menuPageOY = () => mnu.view === "main" ? HUD_TAP : Math.max(0, Math.floor((FH - H * US) / 2));

const menuPlaying = () => state !== "title" && state !== "gameover";
const menuItemsForView = () => menuPlaying() ? (testFly ? MENU_ITEMS_TEST : MENU_ITEMS) : [["CLOSE", MENU_ITEMS[0][1]]].concat(MENU_ITEMS.slice(1, -1));
function menuOpen(view) {
  if (!mnu.open) {
    mnu.pausedIt = false;
    if (menuPlaying() && !paused) { paused = true; mnu.pausedIt = true; }
    if (menuPlaying()) menuWriteSave();
    touchReset();
  }
  mnu.open = true; mnu.view = view || "main"; mnu.sel = 0; mnu.page = 0; mnu.t = 0;
  window.arcadeMenuOpen = true; document.body.classList.add("arcade-menu-open");
  if (mnu.view === "main") beep(660);
}
function menuClose() {
  mnu.open = false; window.arcadeMenuOpen = false; document.body.classList.remove("arcade-menu-open");
  if (mnu.pausedIt) paused = false;
  mnu.pausedIt = false;
  touchReset();
  beep(440);
}
function menuGo(view) { mnu.view = view; mnu.page = 0; mnu.sel = 0; beep(880); }

// ----- saving and resuming -----
function menuReadSave() {
  try {
    const r = JSON.parse(localStorage.getItem(MENU_SAVE_KEY) || "null");
    if (r && r.v === 1 && r.data && Date.now() - r.at < MENU_SAVE_DAYS * 864e5) return r;
  } catch (e) {}
  menuDropSave();
  return null;
}
function menuDropSave() { if (!testFly) try { localStorage.removeItem(MENU_SAVE_KEY); } catch (e) {} }
// write the game in progress (at each wave start, on pause and when the app is hidden), so
// closing the app mid-run offers RESUME next launch. Game over and RETURN TO TITLE drop it.
function menuWriteSave() {
  if (!menuPlaying() || !ship || testFly) return;
  let data = null;
  try { data = MENU.save(); } catch (e) { return; }
  if (!data) { menuDropSave(); return; }               // the last ship is going down: nothing to come back to
  const r = { v: 1, at: Date.now(), data, line: MENU.saveLine(data), secs: Math.round((Date.now() - playStart) / 1000),
    earned: earnedThisGame.slice(), stat: achStat, run: runSt };
  try { saveItem(MENU_SAVE_KEY, JSON.stringify(r)); } catch (e) {}
}
// NEW GAME instead of RESUME: the saved run goes into the run history as a quit
function menuAbandonSave(r) {
  if (!r || !r.run || typeof r.run !== "object" || !(r.run.v >= 1 && r.run.v <= STAT_V)) return;
  runSt = statNorm(r.run);
  runSt.gm[3] += r.data.purse | 0;                     // what it carried is lost with it
  statsEnd(r.data.score | 0, "quit", r.data);
}
function menuResume() {
  const r = mnu.save;
  mnu.save = null; menuDropSave();
  let ok = false;
  try { MENU.load(r.data); ok = true; } catch (e) {}
  if (ok) {
    playStart = Date.now() - (r.secs || 0) * 1000;
    earnedThisGame = Array.isArray(r.earned) ? r.earned : [];
    achStat = r.stat && typeof r.stat === "object" ? r.stat : {};
    runSt = r.run && typeof r.run === "object" && (r.run.v >= 1 && r.run.v <= STAT_V) ? statNorm(r.run) : null;
    if (runSt) { crateLog = (runSt.cr || []).map(r => r.slice()); statAdd("resume"); if (wave > runSt.r) statWave(wave); }   // an older save that jumped a wave: keep the wave log in step
    if (score > hi) hi = score;
    paused = false;
  }
  mnu.pausedIt = false; menuClose();
}
// ----- drawing helpers (the 3x5 font from the cabinet section) -----
function mText(s, x, y, col, sc, align) {
  sc = sc || 1;
  const w = textWidth(s, sc);
  if (align === "center") x = Math.round(x - w / 2); else if (align === "right") x -= w;
  drawText(mg, s, x, y, col, sc);
}
function mBox(x, y, w, h, edge, fill) {
  if (FINE > 1) { fineBox(mg, x, y, w, h, fill || "#000000", edge); return; }
  mg.fillStyle = fill || "#000000"; mg.fillRect(x, y, w, h);
  mg.fillStyle = edge;
  mg.fillRect(x, y, w, 1); mg.fillRect(x, y + h - 1, w, 1); mg.fillRect(x, y, 1, h); mg.fillRect(x + w - 1, y, 1, h);
}
function mButton(x, y, w, h, label, col, on) {

  mBox(x, y, w, h, on ? "#ffffff" : col, on ? mixHex(col, "#000000", 0.45) : "#000000");
  mText(label, x + w / 2, y + Math.floor((h - 5) / 2), on ? "#ffffff" : col, 1, "center");
}
const menuHud = () => { try { return MENU.hud(); } catch (e) { return "#ffffff"; } };
const inR = (q, x, y, w, h) => q.x >= x && q.x < x + w && q.y >= y && q.y < y + h;
const MENU_ICON = ["#######", ".......", "#######", ".......", "#######"];
function menuIcon(x, y, col) {
  if (FINE > 1) { drawFineRows(mg, "menu" + col, MENU_ICON, ch => ch === "#" ? col : null, x, y); return; }
  mg.fillStyle = col;
  MENU_ICON.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === "#") mg.fillRect(x + i, y + j, 1, 1); });
}
// the menu button in its corner of the field (on black in the score line, on a see-through patch when it sits below it)
function menuCorner(col) {
  const b = cornerBtn();
  mg.fillStyle = HUD_TAP ? CORNER_BACK : "#000000"; mg.fillRect(b.x - 5, b.y, 10, HUD_TAP ? 9 : 8);
  menuIcon(b.x - 4, b.y + 1, col);
  if (codexFresh && !mnu.open && menuPlaying()) { mg.fillStyle = "#ffd23a"; mg.fillRect(b.x + 2, b.y, 3, 3); }   // a new Codex entry waits in the menu
}
// a sub-page's frame: title, and the X at the top left that leaves the page
const SUB = { x: 6, y: 10, w: 228, h: 238 };
function menuFrame(title, col) {
  mBox(SUB.x, SUB.y, SUB.w, SUB.h, col);
  mBox(SUB.x + 2, SUB.y + 2, SUB.w - 4, SUB.h - 4, mixHex(col, "#000000", 0.6));
  mg.fillStyle = col; mg.fillRect(SUB.x, SUB.y, SUB.w, 15);
  mBox(SUB.x + 2, SUB.y + 2, 40, 11, "#000000", mixHex(col, "#000000", 0.55));
  mText("< BACK", SUB.x + 22, SUB.y + 5, "#ffffff", 1, "center");
  mText(title, W / 2 + 18, SUB.y + 5, "#000000", 1, "center");

}

// ----- How to Play pages -----
// MENU.howTo pages: { title, text: ["#HEADING", "line", ...] } (split over as many
// pages as it needs), { title, cards: [card, ...] }, or { title, draw(g, t, x, y, w, h) }.
// card: { name, art: () => canvas | [frames], pts, lines: [...], boss, fps, col }
const HT = { x: 8, y: 22, w: 224, h: 206 };
const HT_H = 206;                                 // page height on the game screen alone
let menuPageCache = null;
const MH = H;                                      // menu pages are drawn for the 240 x 256 screen
let menuSizeKey = "";
let menuFieldKey = "", menuIconKey = "";
function menuSetTall() {                          // keep the menu canvas the size of the game canvas; while the menu is closed, just its icon's
  const field = FW + "x" + FH, w = mnu.open ? FW : cornerBtn().x + 5, h = mnu.open ? FH : cornerBtn().y + 9, key = w + "x" + h;
  if (field !== menuFieldKey) { menuFieldKey = field; menuPageCache = null; }
  if (key === menuSizeKey) return;
  menuSizeKey = key; menuIconKey = "";
  mnuC.width = w * FINE; mnuC.height = h * FINE; mnuC.fine = FINE; mg.scale(FINE, FINE); mg.imageSmoothingEnabled = false;
  menuLastPos = "";
}
// how tall a boss picture may be: big when alone, and bosses that share a page
// grow into the room the taller manual gives them
function bossBig(bosses, rest) {
  if (rest.length) return 56;
  if (bosses.length < 2) return 110;
  const text = bosses.reduce((s, c) => s + 30 + (c.pts ? 8 : 0) + wrapText(c.lines || [], 52).length * 7, 0);
  return Math.max(56, Math.min(110, Math.floor((HT.h - 8 - text) / bosses.length) - 6));
}
// height a set of cards needs (smallest gaps), to see if two pages fit on one
function cardsNeed(cards) {
  const bosses = cards.filter(c => c.boss), rest = cards.filter(c => !c.boss);
  let h = 2;
  for (const c of bosses) {
    const img = menuArt(c);
    if (img) {
      const big = bossBig(bosses, rest);
      h += artH1(img) * Math.max(1, Math.min(8, Math.floor((HT.w - 20) / artW1(img)), Math.floor(big / artH1(img)))) + 12;
    }
    h += 12 + (c.pts ? 8 : 0) + wrapText(c.lines || [], 52).length * 7 + 6;
  }
  if (rest.length) h += cardsLay(rest).total + 2 * rest.length;
  return h;
}
function menuPages() {
  if (menuPageCache) return menuPageCache;
  const out = [];
  for (const pg of MENU.howTo || []) {
    if (!pg.text) {
      // pages of cards with the same title share one page when they fit the taller manual
      const prev = out[out.length - 1], lone = cs => cs.length === 1 && cs[0].boss;
      if (pg.cards && prev && prev.cards && prev.title === pg.title && !lone(pg.cards) && !lone(prev.cards)
        && cardsNeed(prev.cards.concat(pg.cards)) <= HT.h - 4) { out[out.length - 1] = Object.assign({}, prev, { cards: prev.cards.concat(pg.cards) }); continue; }
      // more cards than one page holds run on to the next
      let left = pg.cards || [];
      while (left.length > 1 && cardsNeed(left) > HT.h - 4) {
        let k = left.length - 1;
        while (k > 1 && cardsNeed(left.slice(0, k)) > HT.h - 4) k--;
        out.push(Object.assign({}, pg, { cards: left.slice(0, k) })); left = left.slice(k);
      }
      out.push(pg.cards ? Object.assign({}, pg, { cards: left }) : pg); continue;
    }
    // lay the text out, then cut it into pages, before a heading where possible
    const rows = [];
    for (const line of pg.text) {
      if (line[0] === "#") { if (rows.length) rows.push({ gap: 4 }); rows.push({ head: line.slice(1) }); }
      else for (const l of wrapText([line], Math.floor((HT.w - 4) / 4))) rows.push({ t: l });
      if (line[0] !== "#") rows.push({ gap: 3 });
    }
    const rowH = r => r.head ? 9 : r.gap ? r.gap : 7;
    let cur = [], h = 0;
    const flush = () => { while (cur.length && cur[cur.length - 1].gap) cur.pop(); if (cur.length) out.push({ title: pg.title, rows: cur }); cur = []; h = 0; };
    rows.forEach((r, i) => {
      if (!cur.length && r.gap) return;
      // a heading that would leave no room for its first lines starts a new page
      const need = r.head ? rowH(r) + 7 * Math.min(3, rows.slice(i + 1).findIndex(x => x.head || x.gap) + 1 || 3) : rowH(r);
      if (h + need > HT.h - 4) flush();
      if (!cur.length && r.gap) return;
      cur.push(r); h += rowH(r);
    });
    flush();
  }
  menuPageCache = out;
  return out;
}
function menuArt(card) {
  let a = null;
  try { a = card.art ? card.art() : null; } catch (e) { a = null; }
  if (!a) return null;
  const frames = Array.isArray(a) ? a : [a];
  return frames[Math.floor(mnu.t * (card.fps || 4)) % frames.length];
}
// a picture's size on the page: fine art has .fine dots to a pixel
const artW1 = img => img.width / (img.fine || 1), artH1 = img => img.height / (img.fine || 1);
// a small canvas drawn by fn(g), for How to Play art that isn't a sprite (cached by key)
const menuArtCache = new Map();
function menuCanvas(key, w, h, fn, fine = 1) {     // fine: its dots per menu pixel
  let c = menuArtCache.get(key);
  if (c) return c;
  c = document.createElement("canvas"); c.width = w; c.height = h; c.fine = fine;
  try { fn(c.getContext("2d")); } catch (e) {}
  menuArtCache.set(key, c);
  return c;
}
// the card list's layout: one art column for the page, wide enough for the widest picture
function cardsLay(rest) {
  const imgs = rest.map(c => menuArt(c));
  const kOf = (c, img) => c.scale || Math.max(1, Math.min(4, Math.floor(36 / artW1(img)), Math.floor(30 / artH1(img))));
  const artW = Math.max(40, ...rest.map((c, i) => imgs[i] ? artW1(imgs[i]) * kOf(c, imgs[i]) + 6 : 0));
  const chars = Math.floor((HT.w - artW - 10) / 4);
  const rowsOf = c => wrapText(c.lines || [], chars);
  const hOf = (c, i) => Math.max(28, 7 + rowsOf(c).length * 7 + 4, imgs[i] ? artH1(imgs[i]) * kOf(c, imgs[i]) + 6 : 0);
  const total = rest.reduce((s, c, i) => s + hOf(c, i), 0);
  return { imgs, kOf, artW, rowsOf, hOf, total };
}
const menuCol = (c, col) => typeof c.col === "function" ? c.col() : c.col || col;
function drawCards(cards, col) {
  const bosses = cards.filter(c => c.boss), rest = cards.filter(c => !c.boss);
  let y = HT.y + 2;
  if (!rest.length) y += Math.max(0, Math.floor((HT.h - 4 - cardsNeed(cards)) / 2));   // a page of bosses sits in the middle
  for (const c of bosses) {                       // bosses: big, animated, gently bobbing
    const img = menuArt(c);
    const big = bossBig(bosses, rest);
    if (img) {
      const k = Math.max(1, Math.min(8, Math.floor((HT.w - 20) / artW1(img)), Math.floor(big / artH1(img))));
      const bw = artW1(img) * k, bh = artH1(img) * k, bx = Math.round(W / 2 - bw / 2);
      const bob = Math.round(Math.sin(mnu.t * 3) * 2);
      const glow = 0.14 + 0.08 * Math.sin(mnu.t * 5);
      mg.globalAlpha = glow; mg.fillStyle = menuCol(c, col); mg.fillRect(bx - 4, y + 2, bw + 8, bh + 4); mg.globalAlpha = 1;
      mg.drawImage(img, bx, y + 4 + bob, bw, bh);
      y += bh + 12;
    }
    mText(c.name, W / 2, y, menuCol(c, col), 2, "center"); y += 12;
    if (c.pts) { mText(c.pts, W / 2, y, "#ffffff", 1, "center"); y += 8; }
    for (const l of wrapText(c.lines || [], 52)) { mText(l, W / 2, y, "#cccccc", 1, "center"); y += 7; }
    y += 6;
  }
  const n = rest.length;
  if (!n) return;
  const { imgs, kOf, artW, rowsOf, hOf, total } = cardsLay(rest);
  const room = HT.y + HT.h - y;
  const gap = Math.max(2, Math.min(10, Math.floor((room - total) / n)));
  rest.forEach((c, i) => {
    const h = hOf(c, i), img = imgs[i];
    mg.fillStyle = mixHex(menuCol(c, col), "#000000", 0.8); mg.fillRect(HT.x + 2, y, artW, h - 2);
    if (img) {
      const k = kOf(c, img), iw = artW1(img) * k, ih = artH1(img) * k;
      mg.drawImage(img, Math.round(HT.x + 2 + artW / 2 - iw / 2), Math.round(y + (h - 2) / 2 - ih / 2), iw, ih);
    }
    const tx = HT.x + artW + 8;
    mText(c.name, tx, y + 1, menuCol(c, col), 1);
    if (c.pts) mText(c.pts, HT.x + HT.w - 2, y + 1, "#ffffff", 1, "right");
    rowsOf(c).forEach((l, j) => mText(l, tx, y + 9 + j * 7, "#cccccc", 1));
    y += h + gap;
  });
}
function drawHowTo(col) {
  const pages = menuPages(), n = pages.length;
  mnu.page = clamp(mnu.page, 0, Math.max(0, n - 1));
  const pg = pages[mnu.page] || { title: "HOW TO PLAY", rows: [] };
  mg.fillStyle = "#000000"; mg.fillRect(0, 0, W, MH);
  mg.fillStyle = mixHex(col, "#000000", 0.82); mg.fillRect(0, 0, W, 16);
  mg.fillStyle = col; mg.fillRect(0, 16, W, 1);
  mBox(2, 2, 40, 12, col, "#000000"); mText("< BACK", 22, 5, "#ffffff", 1, "center");   // top left: BACK leaves the manual
  mText(pg.title || "HOW TO PLAY", W / 2, 6, "#ffffff", 1, "center");

  if (pg.rows) {
    let y = HT.y + 2;
    for (const r of pg.rows) {
      if (r.head) { mText(r.head, HT.x + 2, y, col, 1); mg.fillStyle = mixHex(col, "#000000", 0.5); mg.fillRect(HT.x + 2, y + 6, textWidth(r.head, 1), 1); y += 9; }
      else if (r.gap) y += r.gap;
      else { mText(r.t, HT.x + 2, y, "#ffffff", 1); y += 7; }
    }
  } else if (pg.cards) drawCards(pg.cards, col);
  else if (pg.draw) { try { pg.draw(mg, mnu.t, HT.x, HT.y, HT.w, HT.h, col); } catch (e) {} }
  // footer: page arrows and dots
  const fy = MH - 24;
  mg.fillStyle = col; mg.fillRect(0, fy - 2, W, 1);
  mButton(6, fy + 2, 52, 18, "< PREV", col, false);
  mButton(W - 58, fy + 2, 52, 18, "NEXT >", col, false);
  if (mnu.page === 0) { mg.fillStyle = "rgba(0,0,0,0.7)"; mg.fillRect(6, fy + 2, 52, 18); }
  if (mnu.page >= n - 1) { mg.fillStyle = "rgba(0,0,0,0.7)"; mg.fillRect(W - 58, fy + 2, 52, 18); }
  const dw = Math.max(4, Math.min(10, Math.floor(100 / Math.max(1, n))));
  for (let i = 0; i < n; i++) { mg.fillStyle = i === mnu.page ? "#ffffff" : mixHex(col, "#000000", 0.4); mg.fillRect(Math.round(W / 2 - n * dw / 2 + i * dw + 1), fy + 6, Math.max(2, dw - 3), 3); }
  mText((mnu.page + 1) + "/" + n, W / 2, fy + 13, "#888888", 1, "center");
}
function howToTap(q) {
  const n = menuPages().length, fy = MH - 24;
  if (q.y < 16 && q.x < 44) { menuGo("main"); return; }
  if (inR(q, 0, fy, 64, 24)) { if (mnu.page > 0) { mnu.page--; beep(700); } return; }
  if (inR(q, W - 64, fy, 64, 24)) { if (mnu.page < n - 1) { mnu.page++; beep(900); } return; }
}

// ----- the other pages -----
const ACH_ICON = ["..#..", ".###.", "#####", ".###.", ".#.#."];
function drawAchPage(col) {
  const got = ACHIEVEMENTS.filter(a => unlocked[a.id]).length;
  menuFrame("ACHIEVEMENTS " + got + "/" + ACHIEVEMENTS.length, col);
  const rh = 27, per = achPerPage(), pages = Math.ceil(ACHIEVEMENTS.length / per);
  mnu.page = clamp(mnu.page, 0, pages - 1);
  if (pages > 1) {                                  // more than fit: pages with arrows at the bottom
    const fy = SUB.y + SUB.h - 20;
    mButton(SUB.x + 6, fy, 52, 16, "< PREV", col, false);
    mButton(SUB.x + SUB.w - 58, fy, 52, 16, "NEXT >", col, false);
    if (mnu.page === 0) { mg.fillStyle = "rgba(0,0,0,0.7)"; mg.fillRect(SUB.x + 6, fy, 52, 16); }
    if (mnu.page >= pages - 1) { mg.fillStyle = "rgba(0,0,0,0.7)"; mg.fillRect(SUB.x + SUB.w - 58, fy, 52, 16); }
    mText((mnu.page + 1) + "/" + pages, W / 2, fy + 6, "#888888", 1, "center");
  }
  ACHIEVEMENTS.slice(mnu.page * per, mnu.page * per + per).forEach((a, k) => {
    const i = mnu.page * per + k;
    const y = SUB.y + 19 + k * rh, has = !!unlocked[a.id];
    mBox(SUB.x + 6, y, SUB.w - 12, rh - 3, has ? "#62eaff" : "#444444", has ? "#071b2a" : "#000000");
    const sc = 2, ix = SUB.x + 11, iy = y + 7;
    mg.fillStyle = has ? (Math.floor(mnu.t * 3 + i) % 6 ? "#62eaff" : "#ffffff") : "#333333";
    if (FINE > 1) fineStar(mg, ix + 5, iy + 5, 5.8, mg.fillStyle);
    else ACH_ICON.forEach((r, j) => { for (let k = 0; k < 5; k++) if (r[k] === "#") mg.fillRect(ix + k * sc, iy + j * sc, sc, sc); });
    mText(a.name, SUB.x + 26, y + 4, has ? "#62eaff" : "#888888", 1);
    for (const [j, l] of wrapText([a.desc || ""], 46).slice(0, 2).entries()) mText(l, SUB.x + 26, y + 11 + j * 6, has ? "#ffffff" : "#666666", 1);
    if (has) mText("GOT", SUB.x + SUB.w - 10, y + 4, "#62eaff", 1, "right");
  });
}
const SET_ROWS = [
  { key: "trim", title: "TRIM COLOR", opts: ["auto"].concat(Object.keys(CAB_TRIMS)) },
];
// ART STYLE: FINE is set as the page loads (engine/screen.js), so a change reloads it; a run in progress comes back with RESUME
if (Math.round(CFG.graphics.finePixels) > 1) SET_ROWS.push({ key: "art", title: "ART STYLE", opts: ["FINE", "CLASSIC"],
  get: () => FINE > 1 ? "FINE" : "CLASSIC",
  set: o => {
    if (o === (FINE > 1 ? "FINE" : "CLASSIC")) return;
    try { localStorage.setItem(ART_KEY, o.toLowerCase()); } catch (e) { return; }
    const q = location.search.replace(/([?&])fine=[^&]*&?/, "$1").replace(/[?&]$/, "");      // ?fine= in the address would win over the choice
    if (q !== location.search) location.replace(location.pathname + q); else location.reload();
  } });
// DEVELOPER MENU: NOVA.html reads it as it loads, so a change reloads the page (a run in progress comes back
// with RESUME). NOVA-dev.html always has the tools, so it has no switch.
if (typeof DEV_LOG === "undefined" || novaDevMode) SET_ROWS.push({ key: "dev", title: "DEVELOPER MENU", opts: ["OFF", "ON"],
  get: () => novaDevMode ? "ON" : "OFF",
  set: o => {
    if (o === (novaDevMode ? "ON" : "OFF")) return;
    try { localStorage.setItem("nova.devMode", o === "ON" ? "1" : "0"); } catch (e) { return; }
    location.reload();
  } });
function setLayout() {          // every option's button, in logical px
  const out = [];
  let y = SUB.y + 22;
  for (const row of SET_ROWS) {
    y += 10;
    const n = row.opts.length, cols = row.key === "trim" ? 5 : n > 3 ? 3 : n;
    const bw = Math.floor((SUB.w - 16 - (cols - 1) * 4) / cols), bh = row.key === "trim" ? 18 : 20;
    row.opts.forEach((o, i) => out.push({ row, o, x: SUB.x + 8 + (i % cols) * (bw + 4), y: y + Math.floor(i / cols) * (bh + 4), w: bw, h: bh }));
    y += Math.ceil(n / cols) * (bh + 4) + 6;
  }
  return out;
}
function drawSetPage(col) {
  menuFrame("SETTINGS", col);
  const cur = cabSettings();
  let lastRow = null;
  for (const b of setLayout()) {
    if (b.row !== lastRow) { lastRow = b.row; mText(b.row.title, SUB.x + 8, b.y - 9, col, 1); }
    const on = (b.row.get ? b.row.get() : cur[b.row.key] || b.row.opts[0]) === b.o;

    mBox(b.x, b.y, b.w, b.h, on ? "#ffffff" : "#555555", "#000000");
    if (b.row.key === "trim") {
      if (b.o === "auto") { mText("AUTO", b.x + b.w / 2, b.y + 7, on ? "#ffffff" : "#aaaaaa", 1, "center"); }
      else { mg.fillStyle = CAB_TRIMS[b.o]; mg.fillRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6); }
    } else mText(b.o, b.x + b.w / 2, b.y + 8, on ? "#ffffff" : "#aaaaaa", 1, "center");
    if (on) { mg.fillStyle = "#ffffff"; mg.fillRect(b.x + 1, b.y + 1, b.w - 2, 1); mg.fillRect(b.x + 1, b.y + b.h - 2, b.w - 2, 1); }
  }
  mText("THE CONTROLLER'S COLOR CHANGES", W / 2, SUB.y + SUB.h - 18, "#888888", 1, "center");
  mText("AS YOU TAP. SAVED ON THIS DEVICE.", W / 2, SUB.y + SUB.h - 10, "#888888", 1, "center");
}
function setTap(q) {
  const b = setLayout().find(b => inR(q, b.x, b.y, b.w, b.h));
  if (!b) return;
  if (b.row.set) { beep(1046); b.row.set(b.o); return; }
  const cur = cabSettings();
  cur[b.row.key] = b.o; cur.t = Date.now();      // local settings timestamp
  try { localStorage.setItem(CAB_SET_KEY, JSON.stringify(cur)); } catch (e) {}
  beep(1046);
  touch.key = ""; touchDraw();
}
// ----- CONTROLS: the touchpad's layout (this game) and drag sensitivity (every game) -----
function padPageLayout() {      // every button, in logical px
  const out = [], list = padLayoutList();
  const cols = Math.min(3, list.length), bw = Math.floor((SUB.w - 16 - (cols - 1) * 4) / cols), bh = 46;
  let y = SUB.y + 32;
  list.forEach((k, i) => out.push({ kind: "layout", o: k, x: SUB.x + 8 + (i % cols) * (bw + 4), y: y + Math.floor(i / cols) * (bh + 4), w: bw, h: bh }));
  y += Math.ceil(list.length / cols) * (bh + 4) + 20;
  const n = PAD_SENS.length, sw = Math.floor((SUB.w - 16 - (n - 1) * 4) / n);
  for (let i = 0; i < n; i++) out.push({ kind: "sens", o: i, x: SUB.x + 8 + i * (sw + 4), y, w: sw, h: 20 });
  return out;
}
function padMiniIcon(art, x, y, col) {
  const dark = mixHex(col, "#000000", 0.45);
  if (FINE > 1) { drawFineRows(mg, "pad" + art.join("") + col, art, ch => ch === "." ? null : ch === "O" ? col : ch === "D" ? dark : "#ffffff", x, y); return; }
  art.forEach((row, ry) => [...row].forEach((ch, rx) => {
    if (ch === ".") return;
    mg.fillStyle = ch === "O" ? col : ch === "D" ? dark : "#ffffff";
    mg.fillRect(x + rx, y + ry, 1, 1);
  }));
}
function drawPadPage(col) {
  menuFrame("CONTROLS", col);
  const cur = padLayoutName(), step = padSensStep();
  let lastKind = null;
  for (const b of padPageLayout()) {
    if (b.kind !== lastKind) { lastKind = b.kind; mText(b.kind === "layout" ? "STICK SIDE" : "DRAG SENSITIVITY", SUB.x + 8, b.y - 10, col, 1); }
    const on = b.kind === "layout" ? b.o === cur : b.o === step;

    mBox(b.x, b.y, b.w, b.h, on ? "#ffffff" : "#555555", "#000000");
    if (on) { mg.fillStyle = "#ffffff"; mg.fillRect(b.x + 1, b.y + 1, b.w - 2, 1); mg.fillRect(b.x + 1, b.y + b.h - 2, b.w - 2, 1); }
    if (b.kind === "sens") { mText(String(b.o + 1), b.x + b.w / 2, b.y + 8, on ? "#ffffff" : "#aaaaaa", 1, "center"); continue; }
    // a little picture of the pad: one slab, or two halves with their own icons
    const halves = PAD_LAYOUTS[b.o].halves, px = b.x + 5, py = b.y + 5, pw = b.w - 10, ph = 24;
    const slab = (x, w, kind) => {
      mg.fillStyle = mixHex(col, "#000000", 0.8); mg.fillRect(x, py, w, ph);
      const n = kind === "fire" ? cabSlotCount() : 0;   // ability slots above the button
      for (let i = 0; i < n; i++) {
        const sw = Math.floor((w - 2 - (n - 1)) / n);
        mg.fillStyle = on ? mixHex(col, "#000000", 0.45) : "#444444"; mg.fillRect(x + 1 + i * (sw + 1), py + 1, sw, 4);
      }
      padMiniIcon(kind === "fire" ? CAB_FIRE_ICON : CAB_ICON, Math.round(x + (w - 13) / 2), py + (n ? 9 : 6), on ? col : "#888888");
    };
    if (halves[0] !== "fire" && halves[1] !== "fire") slab(px, pw, halves[0]);
    else {
      const hw = Math.round((pw - 2) * (halves[0] === "fire" ? 0.4 : 0.6));
      slab(px, hw, halves[0]); slab(px + hw + 2, pw - hw - 2, halves[1]);
    }
    mText(PAD_LAYOUTS[b.o].name, b.x + b.w / 2, b.y + b.h - 10, on ? "#ffffff" : "#aaaaaa", 1, "center");
  }
  const sens = padPageLayout().filter(b => b.kind === "sens"), sy = sens[0].y + sens[0].h + 4;
  mText("SLOW", sens[0].x, sy, "#888888", 1);
  mText("FAST", sens[sens.length - 1].x + sens[sens.length - 1].w, sy, "#888888", 1, "right");
  const tips = { movefire: "DRAG THE STICK ON THE LEFT TO STEER, FARTHER TO THRUST. HOLD FIRE ON THE RIGHT.",
    firemove: "DRAG THE STICK ON THE RIGHT TO STEER, FARTHER TO THRUST. HOLD FIRE ON THE LEFT." };
  const slotTip = " THE BUTTON BESIDE FIRE CALLS YOUR ALLY, THE ONE FARTHER UP IS YOUR ABILITY. A BIG ABILITY FROM A DEPOT GETS A THIRD.";
  const tip = wrapText([(tips[cur] || "") + slotTip], 52);
  tip.forEach((l, i) => mText(l, W / 2, sy + 18 + i * 8, "#ffffff", 1, "center"));
  mText("LAYOUT IS SAVED FOR THIS GAME.", W / 2, SUB.y + SUB.h - 18, "#888888", 1, "center");
  mText("SENSITIVITY IS SAVED ON THIS DEVICE.", W / 2, SUB.y + SUB.h - 10, "#888888", 1, "center");
}
function padTap(q) {
  const b = padPageLayout().find(b => inR(q, b.x, b.y, b.w, b.h));
  if (!b) return;
  beep(1046);
  if (b.kind === "layout") padSetLayout(b.o); else padSetSens(b.o);
}
function menuBox() { return { x: 4, y: 12, w: 150, h: 18 + menuItemsForView().length * MENU_ITEM_H + (menuPlaying() ? 12 : 4) }; }
function drawMain(col) {
  const b = menuBox();
  mBox(b.x, b.y, b.w, b.h, col);
  mBox(b.x + 2, b.y + 2, b.w - 4, b.h - 4, mixHex(col, "#000000", 0.6));
  mg.fillStyle = col; mg.fillRect(b.x, b.y, b.w, 14);
  mText(menuPlaying() ? "PAUSED" : "MENU", b.x + b.w / 2, b.y + 5, "#000000", 1, "center");
  menuItemsForView().forEach(([label], i) => {           // every item is its own button, with a gap between them
    const y = b.y + 17 + i * MENU_ITEM_H;
    mBox(b.x + 4, y, b.w - 8, MENU_ITEM_H - 3, i === 0 ? col : "#555555", "#000000");
    mText(label, b.x + 9, y + 4, i === 0 ? col : "#ffffff", 2);
    if (label === "CODEX" && codexUnread()) mText(codexUnread() + " NEW", b.x + b.w - 9, y + 6, "#ffd23a", 1, "right");
  });
  if (menuPlaying()) mText("GAME PAUSED", b.x + b.w / 2, b.y + b.h - 9, "#888888", 1, "center");
}
function mainPick(i) { const it = menuItemsForView()[i]; if (it) it[1](); }
function menuReturnToTitle() {
  if (testFly) { menuClose(); endTestFlight(); return; }
  // b40 (Connor): quitting loses the purse (unbanked iridium), like a game over; the run is recorded as a quit.
  menuDropSave();
  if (state === "play" || state === "dying") {
    try { prWaveReached(wave); losePurse("quit"); prSave(); } catch (e) {}
    statsEnd(score, "quit");                         // kept in the run history marked as a quit (for balancing)
  }
  runSt = null; runSummary = null;
  clearField();
  menuClose();
}
// back on the title screen, with an empty field
function clearField() {
  prChoice = null; paused = false;
  state = "title"; ship = null;
  shots = []; eshots = []; rocks = []; raiders = []; mines = []; comets = [];
  gems = []; particles = []; popups = []; boss = null; orbiters = []; flitters = []; blastRings = []; cometDue = false;
  mnu.pausedIt = false;
}

function drawResume(col) {
  const r = mnu.save, x = 20, y = 70, w = 200, h = 112;
  mBox(x, y, w, h, col);
  mBox(x + 2, y + 2, w - 4, h - 4, mixHex(col, "#000000", 0.6));
  mText("WELCOME BACK!", W / 2, y + 10, col, 2, "center");
  mText("YOU HAVE A SAVED GAME", W / 2, y + 30, "#ffffff", 1, "center");
  mText(r.line || "", W / 2, y + 40, "#62eaff", 1, "center");
  mButton(x + 12, y + 58, w - 24, 20, "RESUME", col, true);
  mButton(x + 12, y + 84, w - 24, 18, "NEW GAME", col, false);
}
function resumeTap(q) {
  const x = 20, y = 70, w = 200;
  if (inR(q, x + 12, y + 56, w - 24, 24)) { beep(1046); menuResume(); return; }
  if (inR(q, x + 12, y + 82, w - 24, 22)) { const r = mnu.save; mnu.save = null; menuDropSave(); menuAbandonSave(r); menuClose(); }
}

// ----- frame: follow the game canvas, draw the button or the open menu -----
let menuLastPos = "";
function menuFrameLoop(now) {
  menuSetTall();
  const pos = cvs.style.left + cvs.style.top + cvs.style.width + cvs.style.height;
  if (pos !== menuLastPos) {
    menuLastPos = pos;
    mnuC.style.left = cvs.style.left; mnuC.style.top = cvs.style.top;
    mnuC.style.width = parseFloat(cvs.style.width) * mnuC.width / cvs.width + "px"; mnuC.style.height = parseFloat(cvs.style.height) * mnuC.height / cvs.height + "px";
  }
  mnu.t += 1 / 60;
  const col = menuHud(), iconKey = col + (codexFresh && menuPlaying());
  if (!mnu.open && menuIconKey === iconKey) { requestAnimationFrame(menuFrameLoop); return; }      // closed: only the icon, repainted when its color changes
  menuIconKey = mnu.open ? "" : iconKey;
  mg.clearRect(0, 0, mnuC.width, mnuC.height);
  if (!mnu.open) {
    menuCorner(col);
  } else {
    mg.fillStyle = mnu.view === "howto" ? "#000000" : "rgba(0,0,0,0.6)"; mg.fillRect(0, 0, mnuC.width, mnuC.height);
    if (mnu.view !== "howto") menuCorner("#ffffff");
    menuOX = menuPageOX(); menuOY = menuPageOY();
    mg.save(); mg.translate(menuOX, menuOY); mg.scale(US, US);
    if (mnu.view === "main") drawMain(col);
    else if (mnu.view === "ach") drawAchPage(col);
    else if (mnu.view === "set") drawSetPage(col);
    else if (mnu.view === "pad") drawPadPage(col);
    else if (MENU_VIEWS[mnu.view]) MENU_VIEWS[mnu.view].draw(col);
    else if (mnu.view === "howto") drawHowTo(col);
    else if (mnu.view === "resume" && mnu.save) drawResume(col);
    mg.restore(); menuOX = menuOY = 0;
  }
  requestAnimationFrame(menuFrameLoop);
}
function menuXY(e) {
  const r = cvs.getBoundingClientRect();
  return { x: (e.clientX - r.left) * FW / r.width, y: (e.clientY - r.top) * FH / r.height };
}
// a tap on an open menu (q on the W x H page). Only buttons do anything: taps
// elsewhere are ignored, so a stray touch never closes a page or starts a game.
function menuTap(q) {
  const v = mnu.view;
  if (v === "resume") { resumeTap(q); return; }
  if (v === "howto") { howToTap(q); return; }
  if (v === "main") {
    const b = menuBox(), i = Math.floor((q.y - b.y - 17) / MENU_ITEM_H), dy = (q.y - b.y - 17) % MENU_ITEM_H;
    if (q.x >= b.x + 4 && q.x < b.x + b.w - 4 && i >= 0 && i < menuItemsForView().length && dy < MENU_ITEM_H - 3) mainPick(i);
    return;
  }
  if (inR(q, SUB.x, SUB.y, 44, 15)) { const B = (MENU_VIEWS[v] && MENU_VIEWS[v].back) || "main"; if (typeof B === "function") B(); else menuGo(B); return; }   // < BACK
  if (MENU_VIEWS[v]) MENU_VIEWS[v].tap(q);
  else if (v === "set") setTap(q);
  else if (v === "pad") padTap(q);
  else if (v === "ach") achTap(q);
}
// the achievements page shows 8 to a page, or 7 and page arrows when a game has more
const achPerPage = () => ACHIEVEMENTS.length > 8 ? 7 : 8;
function achTap(q) {
  const pages = Math.ceil(ACHIEVEMENTS.length / achPerPage()), fy = SUB.y + SUB.h - 20;
  if (pages < 2) return;
  if (inR(q, SUB.x + SUB.w - 58, fy, 52, 16) && mnu.page < pages - 1) { mnu.page++; beep(900); }
  else if (inR(q, SUB.x + 6, fy, 52, 16) && mnu.page > 0) { mnu.page--; beep(700); }
}
window.addEventListener("pointerdown", e => {
  try { unlockAudio(); } catch (err) {}
  if (e.target && e.target.closest && e.target.closest(".nova-io")) return;   // the PROFILE backup panel's own text box and buttons
  const q = menuXY(e);
  if (!mnu.open) {
    if (onCorner(q.x, q.y)) {            // the menu button, top left
      e.stopImmediatePropagation();
      menuOpen("main");
    }
    return;
  }
  e.stopImmediatePropagation();
  if (onCorner(q.x, q.y) && mnu.view !== "howto") { if (mnu.view === "main") menuClose(); else menuGo("main"); return; }   // the menu button again
  const pq = { x: (q.x - menuPageOX()) / US, y: (q.y - menuPageOY()) / US };     // on the W x H page
  mnu.swipe = mnu.view === "howto" ? { id: e.pointerId, x: e.clientX, y: e.clientY, q: pq } : null;
  if (mnu.view !== "howto") menuTap(pq);
}, { capture: true, passive: false });
window.addEventListener("pointerup", e => {
  if (!mnu.open || !mnu.swipe || mnu.swipe.id !== e.pointerId) return;
  const r = cvs.getBoundingClientRect(), dx = (e.clientX - mnu.swipe.x) * FW / r.width / US;
  const q = mnu.swipe.q;
  mnu.swipe = null;
  const n = menuPages().length;
  if (dx < -24) { if (mnu.page < n - 1) { mnu.page++; beep(900); } }
  else if (dx > 24) { if (mnu.page > 0) { mnu.page--; beep(700); } }
  else howToTap(q);
}, true);
