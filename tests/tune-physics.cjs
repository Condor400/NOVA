const vm=require('vm'),fs=require('fs'),read=p=>fs.readFileSync(p,'utf8');
const mock=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>1:k==='length'?0:mock,apply:()=>mock,construct:()=>mock});
const ctx=vm.createContext({console:{...console,table:()=>{}},getComputedStyle:mock,document:mock,Image:mock,localStorage:{getItem:()=>null,setItem(){}},navigator:{userAgent:"test"},innerWidth:900,innerHeight:600,devicePixelRatio:1,addEventListener(){},requestAnimationFrame(){},performance,location:{search:''},URLSearchParams,matchMedia:mock,screen:mock,setTimeout(){}});
ctx.window=ctx.self=ctx.top=ctx;
for(const [,p] of read('NOVA.html').matchAll(/src="([\w./-]+\.js)"/g)){
 let s=read(p);
 vm.runInContext(s,ctx,{filename:p,timeout:2000});
}
ctx.assert = require('node:assert/strict');
ctx.novaDevMode=true;
ctx.window.addEventListener=()=>{};
for(const p of ["dev/log.js","dev/menu.js","dev/runs.js","dev/tools.js","dev/tune-data.js","dev/tune.js","dev/record.js"])vm.runInContext(read(p),ctx,{filename:p});
vm.runInContext(`{
const h=SHIPS[0], baseline=computeStats({ship:h}), original=h.sail.reverse;
const p=PHYS_TUNE;
const energy=PHYS_GLOBAL_MAP["energy.forceCost"];
tuneSet(p,energy,80,true);
assert.equal(PHYS.energy.forceCost,80);
assert(tuneText().includes("energy.forceCost"));
const thrust=TUNE_VAL["flight.thrust"];
tuneSet(h,thrust,200,true);
assert.equal(computeStats({ship:h}).thrust,200);
assert.equal(h.sail.reverse,original);
const cost=PHYS_GLOBAL_MAP["energy.weapons.roundCost"];
tuneSet(p,cost,2000,true);assert.equal(PHYS.energy.weapons.roundCost,2000);
const abCost=PHYS_GLOBAL_MAP["energy.abilities.costs.nova"];
tuneSet(p,abCost,25000,true);assert.equal(abilityEnergyCost(abilityById("nova")),25000);
const gun=WEAPONS.blaster, scale=TUNE_GUN_VAL.energyMul;
tuneSet(gun,scale,1.2,true);assert.equal(gun.energyMul,1.2);
tuneReset([h,p,gun]);assert.equal(PHYS.energy.weapons.roundCost,cost.base(p));
assert.equal(computeStats({ship:h}).thrust,baseline.thrust);
assert.equal(PHYS.energy.forceCost,energy.base(p));
assert.equal(PHYS.energy.abilities.costs.nova,abCost.base(p));
for(let i=0;i<PHYS_PAGES.length;i++){physPage=i;const b=[];physButtons(b);assert(b.length>10);physDraw();}
}`,ctx);
console.log("Dev physics tuning checks passed");
