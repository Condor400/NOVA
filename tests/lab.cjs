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
  return {getContext:()=>canvas,add(){},append(){},replaceChildren(){},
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
assert(nodes.results.innerHTML.includes('0.750 s'));
assert(nodes.fleet.innerHTML.includes('DRIFTER'));
console.log('Lab checks passed');
