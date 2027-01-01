// Run from the repository root with node tests/lab.cjs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=path=>fs.readFileSync(path,'utf8');
const ctx=vm.createContext({console,assert,localStorage:{getItem:()=>null},
  addEventListener(){},document:{querySelectorAll:()=>[]},performance});
ctx.window=ctx;
for(const [,path] of read('physics-lab.html').matchAll(/src="([\w./-]+\.js)"/g)){
  if(path!=='dev/physics-lab.js')vm.runInContext(read(path),ctx,{filename:path});
}
vm.runInContext(`{
 for(const h of SHIPS){
   const p=flightLab.stock(h);
   for(const mode of ['launch','coast','reverse','turn','well']){
     const frames=flightLab.run(h,p,mode);
     assert.equal(frames.length,481);
     for(const f of frames) assert(Object.values(f).every(Number.isFinite));
     if(mode==='coast')assert(frames.every(f=>f.tx===0&&f.ty===0));
     if(mode==='well')assert(frames.some(f=>f.gy>0));
   }
   const fast=flightLab.run(h,{...p,reverse:3},'reverse');
   const slow=flightLab.run(h,{...p,reverse:1},'reverse');
   assert(fast.findIndex(f=>f.vx<=0)<slow.findIndex(f=>f.vx<=0));
   assert.deepEqual(p,flightLab.stock(h));
 }
 const h=SHIPS[0], p=flightLab.stock(h);
 const proj={speed:150,life:1,drift:120,angle:0,inherit:1,drag:0,gravity:0,c:500,relativistic:true,fixedRange:true};
 const baseShot=labProjectile(proj);
 assert(baseShot.launch>150 && baseShot.launch<270);
 assert(Math.abs(baseShot.distance-baseShot.launch*baseShot.life)<1e-6);
 const bent=labProjectile({...proj,gravity:300});
 assert(bent.points.at(-1).y>0);
 const slowed=labProjectile({...proj,drag:1});
 assert(slowed.finalSpeed<baseShot.finalSpeed);
 assert.equal(PHYS.projectiles.drag,0);

 const byName=Object.fromEntries(SHIPS.map(ship=>[ship.name,flightLab.stock(ship)]));
 assert.equal(new Set(SHIPS.map(ship=>ship.archetype)).size,SHIPS.length);
 assert(byName.COMET.topSpeed>byName.SPARROW.topSpeed);
 assert(byName.WRAITH.drag<byName.SPARROW.drag);
 assert(byName.PULSE.mass<byName.CONDOR.mass);
 const low=flightLab.run(h,{...p,fuelEfficiency:.8},'launch');
 const high=flightLab.run(h,{...p,fuelEfficiency:1.2},'launch');
 assert(high[120].fuel>low[120].fuel);
 assert.equal(high[120].speed,low[120].speed);
 const weakRegen=flightLab.run(h,{...p,regen:0},'reverse');
 const strongRegen=flightLab.run(h,{...p,regen:.3},'reverse');
 assert(strongRegen[60].fuel>weakRegen[60].fuel);
 assert.equal(strongRegen[60].speed,weakRegen[60].speed);
 const boost=computeStats({ship:h,fit:fitClean({},h.id),runBoons:{engine:10}});
 const normal=computeStats({ship:h,fit:fitClean({},h.id)});
 assert(boost.thrust>normal.thrust && boost.power===normal.power);
 const speedBoost=computeStats({ship:h,fit:fitClean({},h.id),runBoons:{velocity:10}});
 assert(speedBoost.topSpeed>normal.topSpeed && speedBoost.power>normal.power && speedBoost.thrust===normal.thrust);
 const lowThrottle=flightLab.run(h,p,[{mode:'launch',seconds:2,throttle:.25}]);
 const highThrottle=flightLab.run(h,p,[{mode:'launch',seconds:2,throttle:1}]);
 assert(lowThrottle.at(-1).totalDraw<highThrottle.at(-1).totalDraw);
 assert(lowThrottle.at(-1).speed<highThrottle.at(-1).speed);
 const empty=flightLab.run(h,{...p,startingReserve:0,fuelRegen:.1},'launch');
 assert(empty[0].throttle<50 && empty[0].limited===1);
 assert(empty.every(f=>f.fuel>=0 && f.fuel<=p.fuel));
 assert(empty.at(-1).speed<highThrottle.at(-1).speed);
 const coastEnergy=flightLab.run(h,{...p,startingReserve:0},'coast');
 assert(coastEnergy.at(-1).totalRecovered===0 && coastEnergy.at(-1).totalDraw===0);
 assert(coastEnergy.at(-1).fuel>0 && coastEnergy.at(-1).totalDrag>0);
 const crossing=energyQuote({},10000,-100,200,1,{fuelEfficiency:1,brakeSave:.65,regen:.15},false);
 assert(Math.abs(crossing.removed-crossing.work)<1e-8);
 assert(Math.abs(crossing.recovered-crossing.removed*.15)<1e-8);
 const forward=energyQuote({},10000,100,100,1,{fuelEfficiency:1,brakeSave:.65,regen:.15},false);
 assert.equal(forward.recovered,0);
 assert(forward.draw>=forward.work);
 for(const hull of SHIPS){
   const spec=flightLab.stock(hull);
   for(const reserve of [0,20,100]){
     const frames=flightLab.run(hull,{...spec,startingReserve:reserve},[{mode:'launch',seconds:4},{mode:'reverse',seconds:3},{mode:'coast',seconds:2}]);
     const a=frames[0], b=frames.at(-1);
     assert(frames.every(f=>f.fuel>=0&&f.fuel<=spec.fuel+1e-9));
     assert(Math.abs((b.fuel-a.fuel)*PHYS.regenRef/1000-(b.totalReactor+b.totalRecovered-b.totalDraw-b.totalSpill))<1e-6);
     assert(Math.abs(b.kinetic-a.kinetic-(b.totalWork-b.totalBrake-b.totalDrag-b.totalGovernor+b.totalGravity))<1e-6);
   }
 }
 // New balance: every stock gun, including the unused standalone launcher,
 // can fire from a full reserve; even on a high-damage stock hull.
 const E=PHYS.energy.weapons;
 assert.equal(E.roundCost,4000);assert.equal(E.boltCost,10000);
 for(const hull of SHIPS){
   const fit=fitClean({},hull.id), st=computeStats({ship:hull,fit});
   for(const w of Object.values(WEAPONS)){
     const cap=st.fuel*PHYS.regenRef*(1-E.reserveFloor);
     if(!w.charged?.only)assert(weaponEnergyCost(st,w,null,Math.max(1,w.count||1))<=cap);
     if(w.charged)assert(weaponEnergyCost(st,w,w.charged)<=cap);
   }
 }
 const combat=[{mode:'launch',seconds:4},{mode:'reverse',seconds:4},{mode:'coast',seconds:3}];
 const rate=1/(computeStats({ship:h,fit:fitClean({},h.id)}).fireGap*shipGun(h,fitClean({},h.id)).gapMul);
 const heavy=flightLab.run(h,{...p,roundRate:rate,boltRate:.5},combat);
 const prices=[E.roundCost,E.boltCost];
 E.roundCost=1200;E.boltCost=4800;
 const cheap=flightLab.run(h,{...p,roundRate:rate,boltRate:.5},combat);
 [E.roundCost,E.boltCost]=prices;
 assert(heavy.at(-1).deniedVolleys>cheap.at(-1).deniedVolleys);
 assert(heavy.at(-1).firedVolleys<cheap.at(-1).firedVolleys);
 assert(heavy.at(-1).totalWeapon>cheap.at(-1).totalWeapon);
 const shooting=flightLab.run(h,{...p,roundRate:8,startingReserve:20,fuelRegen:.1},'launch');
 const aa=shooting[0],bb=shooting.at(-1);
 assert(bb.totalWeapon>0 && bb.firedVolleys>0 && bb.deniedVolleys>0);
 assert(Math.abs((bb.fuel-aa.fuel)*PHYS.regenRef/1000-(bb.totalReactor+bb.totalRecovered-bb.totalDraw-bb.totalWeapon-bb.totalSpill))<1e-6);
 const phases=[{mode:'launch',seconds:2},{mode:'coast',seconds:2},{mode:'reverse',seconds:2},{mode:'turn',seconds:1},{mode:'well',seconds:1},{mode:'coast',seconds:1}];
 const combined=flightLab.run(h,p,phases), prefix=flightLab.run(h,p,phases.slice(0,1));
 assert.equal(combined.length,1081);
 for(const key of ['x','y','vx','vy','fuel','distance'])assert.equal(combined[240][key],prefix[240][key]);
 assert(combined[240].speed>0);
 assert(combined.slice(240,480).every(f=>f.tx===0&&f.ty===0));
 assert(combined[480].speed<combined[240].speed);
 assert(combined[480].fuel>=combined[240].fuel);
 assert.equal(combined[480].stage,2);
 assert.equal(combined.at(-1).stage,5);
 const end=combined.at(-1), begin=combined[0];
 assert(Math.abs((end.fuel-begin.fuel)*PHYS.regenRef/1000-(end.totalReactor+end.totalRecovered-end.totalDraw-end.totalSpill))<1e-7);
 assert(Math.abs(end.kinetic-begin.kinetic-(end.totalWork-end.totalBrake-end.totalDrag-end.totalGovernor+end.totalGravity))<1e-6);

 const metrics=flightLab.phaseMetrics(combined,phases);
 assert.equal(metrics.length,6);
 assert(metrics[1].distance>0 && metrics[1].fuel<=0);
 assert.throws(()=>flightLab.sequence([]));
 assert.throws(()=>flightLab.sequence([{mode:'unknown',seconds:2}]));
 assert.equal(flightLab.compare(SHIPS[0],flightLab.stock(SHIPS[0]),'reverse').metrics[1],'0.617 s');
}`,ctx);
// Smoke-test controls with a recording canvas. The real browser handles pointer events.
let tick, strokes=0;
const nodes={}, listeners={};
const canvas=new Proxy({stroke(){strokes++}},{get:(o,k)=>o[k]||(()=>{})});
function element(){
  const items={};
  return {style:{},getContext:()=>canvas,add(){},append(){},replaceChildren(){},
    querySelector:k=>items[k]??=(element())};
}
Object.assign(ctx.document,{getElementById:id=>nodes[id]??=element(),
  createElement:element,addEventListener:(type,fn)=>listeners[type]=fn});
Object.assign(ctx,{Option:function(){},requestAnimationFrame:fn=>tick=fn});
for(const [id,value] of Object.entries({hull:'0',mode:'reverse',metric:'vx'}))
  ctx.document.getElementById(id).value=value;
vm.runInContext(read('dev/physics-lab.js'),ctx);
tick(performance.now()+1000);
assert(strokes>0);
nodes.time.value=74; nodes.time.oninput(); tick(performance.now());
assert(nodes.read.textContent.includes('0.62 s'));
nodes.mode.value='well';nodes.mode.onchange();listeners.change();tick(performance.now()+6100);
assert.equal(nodes.play.textContent,'Replay');
assert.equal(nodes.time.max,720);
nodes.addPhase.onclick();tick(performance.now());
assert.equal(nodes.time.max,960);
nodes.addCoast.onclick();tick(performance.now());
assert.equal(nodes.time.max,1200);
assert(nodes.phaseResults.innerHTML.includes('Forward burn'));
nodes.time.value=1100;nodes.time.oninput();tick(performance.now());
assert(nodes.read.textContent.includes('Coast'));
nodes.hull.value='1';nodes.hull.onchange();listeners.change();tick(performance.now());
assert(nodes.results.innerHTML.includes('0.742 s'));
assert(nodes.fleet.innerHTML.includes('DRIFTER'));
assert(nodes.energyRead.innerHTML.includes('Reactor'));
assert(nodes.energyTotals.innerHTML.includes('Brake recovered'));
assert(nodes.energyTotals.innerHTML.includes('Weapon draw'));
assert(nodes.weaponQuote.textContent.includes('kEU'));
assert(nodes.shotRead.textContent.includes('World launch'));
console.log('Lab checks passed');
