// Run from the repository root with node tests/parts.cjs.
const vm = require('node:vm'), fs = require('node:fs'), read = p => fs.readFileSync(p, 'utf8');
const mock = new Proxy(function(){}, { get: (t,k) => k === Symbol.toPrimitive ? () => 1 : k === 'length' ? 0 : mock, apply: () => mock, construct: () => mock });
const storage = new Map();
const ctx = vm.createContext({ console, assert: require('node:assert/strict'), getComputedStyle: mock,
  document: mock, Image: mock, localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v) },
  navigator: { userAgent: 'test' }, innerWidth: 900, innerHeight: 600, devicePixelRatio: 1,
  addEventListener(){}, requestAnimationFrame(){}, performance, location: { search: '' }, URLSearchParams, matchMedia: mock, screen: mock, setTimeout(){} });
ctx.window = ctx.self = ctx.top = ctx;
// Run the same data check, at the same point in the script load order as NOVA.html.
const html = read('NOVA.html'), scriptPaths = text => [...text.matchAll(/src="([\w./-]+\.js)"/g)].map(([,p]) => p);
const scripts = scriptPaths(html), checkAt = html.indexOf('<script>novaDataCheck();</script>');
ctx.assert(checkAt >= 0, 'NOVA.html must run its startup data check');
const beforeCheck = scriptPaths(html.slice(0, checkAt)).length;
for (const [i,p] of scripts.entries()) {
  vm.runInContext(read(p), ctx, { filename: p, timeout: 2000 });
  if (i + 1 === beforeCheck) {
    // Provide the actual script srcs; the generic DOM mock otherwise returns no tags.
    ctx.document = { querySelectorAll: () => scripts.map(src => ({ getAttribute: () => src })) };
    vm.runInContext(`{
      const stop = novaDataStop;
      novaDataStop = (file, why) => { throw new Error(file + ': ' + why); };
      assert.equal(novaDataCheck(), true);
      novaDataStop = stop;
    }`, ctx);
    ctx.document = mock;
  }
}
vm.runInContext(`{
  assert.equal(FIT_SHIPS.length, 2);
  assert.equal(SHIP_PARTS.maxLevel, undefined);
  assert.equal(SHIP_PARTS.levelPrice, undefined);
  for (const shipId of FIT_SHIPS) {
    const h = SHIPS.find(h => h.id === shipId), standard = fitClean({}, shipId);
    const physical = FIT_SLOTS.filter(s => s !== "weapon");
    const legendary = [];
    for (const slot of physical) {
      const choices = fitChoices(shipId, slot);
      assert.equal(choices.length, 2);
      assert(choices[0].standard && choices[1].legend);
      assert(partOwns(choices[0].id));
      legendary.push(choices[1]);
      for (const p of choices) {
        assert(!p.grow && !p.at);
        const f = fitWith(standard, p.id);
        assert.equal(f[slot][1], 1);
        assert.deepEqual(fitBoons({ [slot]: [p.id, 5] }), fitBoons({ [slot]: [p.id, 1] }));
        assert(Object.values(computeStats({ ship: h, fit: f })).every(Number.isFinite));
        assert(fitArt(f).fine.length > 0);
      }
    }
    assert.equal(fitChoices(shipId, "weapon").length, 10);
    assert.equal(orbSlots(standard), shipId === "hull_sparrow" ? 1 : 2);
    const saved = Object.fromEntries(physical.map((slot,i) => [slot,[legendary[i].id,5]]));
    saved.weapon = ["retired_weapon", 5];
    const resumed = fitClean(saved,shipId);
    assert(Object.values(resumed).every(([id,n]) => FIT_PART[id] && n === 1));
    assert.equal(Object.values(resumed).filter(([id]) => FIT_PART[id].legend).length, SHIP_PARTS.legendMax);
    assert.equal(resumed.weapon[0],standard.weapon[0]);
    const cleaned = partOwnedClean({ [legendary[0].id]: 5, [standard.nose[0]]: 3, retired: 5 });
    assert.deepEqual(cleaned,{ [legendary[0].id]: 1 });
    assert.equal(buildClean({ nose: "retired", core: legendary[1].id },shipId).nose,standard.nose[0]);
    // Each legal physical combination can render and calculate stats, including its signature weapon.
    for (let i=0;i<legendary.length;i++) for (let j=i+1;j<legendary.length;j++) {
      const f = fitWith(fitWith(standard,legendary[i].id),legendary[j].id);
      assert(fitArt(f).plain.length > 0);
      assert(shipGun(h,f).charged);
      assert(Object.values(computeStats({ship:h,fit:f})).every(Number.isFinite));
    }
  }
  const id = FIT_SHIPS[0];
  yardShip = yardSel = id; partSlot = "nose";
  const choices = fitChoices(id,partSlot), legend = choices[1].id;
  const initial = 20;
  prBankN = initial;
  partBuy(legend); assert.equal(prBankN,initial); // locked
  pilot.wins[choices[1].legend] = { n: 1, best: 10, deep: 15 };
  partBuy(legend);
  assert.equal(prBankN,initial-SHIP_PARTS.legendPrice);
  assert.equal(fitOf(yard[id]).nose[0],legend);
  partBuy(legend); assert.equal(prBankN,initial-SHIP_PARTS.legendPrice); // cannot level up or pay twice
  partFit(choices[0].id); assert.equal(fitOf(yard[id]).nose[0],choices[0].id);
  partFit(legend); assert.equal(fitOf(yard[id]).nose[0],legend);
  yardLoad(); assert(partOwns(legend)); assert.equal(fitOf(yard[id]).nose[0],legend);
  // UI has exactly two physical cards, a single action, and no level controls.
  for (const wide of [false,true]) for (const slot of FIT_SLOTS.filter(s=>s!=="weapon")) {
    partSlot=slot; partPick="";
    const list=[];
    partsButtons({ body:{ x:0,y:0,w:450,h:300 }, wide, btn:30,g:3 },(r,act,o)=>list.push(o));
    assert.equal(list.filter(o=>o.part).length,2);
    assert.equal(list.filter(o=>/LEVEL/.test(o.label)||o.pips!=null).length,0);
    assert(!/LEVEL/.test(partCompare().note));
  }
}`,ctx);
for(const p of ["dev/log.js","dev/menu.js","dev/runs.js","dev/tools.js","dev/tune-data.js","dev/tune.js","dev/record.js"]) vm.runInContext(read(p),ctx,{filename:p});
vm.runInContext(`{
  assert(TUNE_PARTS.every(p=>p.slot!=="weapon"));
  assert(TUNE_PART_VALS.every(v=>v.key==="mass"||v.key.startsWith("boons.")));
  const h=SHIPS[0], f=fitClean({},h.id), p=FIT_PART[f.nose[0]], v=TUNE_PART_VAL["boons.engine"];
  const stock=computeStats({ship:h,fit:f}).thrust;
  tuneSet(p,v,10,true);
  assert(computeStats({ship:h,fit:f}).thrust>stock);
  tuneReset([p]);
  assert.equal(computeStats({ship:h,fit:f}).thrust,stock);
}`,ctx);
console.log("Fixed ship parts, old saves, shop and tuner checks passed");
