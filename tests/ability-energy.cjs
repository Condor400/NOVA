const vm=require('vm'),fs=require('fs'),read=p=>fs.readFileSync(p,'utf8');
const mock=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>1:k==='length'?0:mock,apply:()=>mock,construct:()=>mock});
const ctx=vm.createContext({console:{...console,table:()=>{}},getComputedStyle:mock,document:mock,Image:mock,localStorage:{getItem:()=>null,setItem(){}},navigator:{userAgent:"test"},innerWidth:900,innerHeight:600,devicePixelRatio:1,addEventListener(){},requestAnimationFrame(){},performance,location:{search:''},URLSearchParams,matchMedia:mock,screen:mock,setTimeout(){}});
ctx.window=ctx.self=ctx.top=ctx;
for(const [,p] of read('NOVA.html').matchAll(/src="([\w./-]+\.js)"/g)){
 let s=read(p);
 vm.runInContext(s,ctx,{filename:p,timeout:2000});
}
ctx.assert=require('node:assert/strict');
vm.runInContext(`{
  const E=PHYS.energy.abilities, close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+" != "+b);
  const h=SHIPS.find(h=>abilityChoices(h).includes("nova")), st=computeStats(shipBuild(h));
  assert(h);
  for(const A of ABILITIES){
    assert.equal(abilityEnergyEnabled(A),Object.keys(E.costs).includes(A.id),A.id);
    if(!abilityEnergyEnabled(A))assert.equal(spendAbilityEnergy({fuel:0},st,A),0);
  }
  const A=abilityById("nova"), cost=abilityEnergyCost(A), q={fuel:st.fuel};
  assert.equal(spendAbilityEnergy(q,st,A),cost);close(q.fuel,st.fuel-cost/PHYS.regenRef);
  q.fuel=st.fuel*E.reserveFloor+cost/PHYS.regenRef-0.0001;
  const before=q.fuel;assert.equal(spendAbilityEnergy(q,st,A),-1);close(q.fuel,before);
  q.fuel=st.fuel*E.reserveFloor+cost/PHYS.regenRef;
  assert.equal(spendAbilityEnergy(q,st,A),cost);close(q.fuel,st.fuel*E.reserveFloor);
  for(const h of SHIPS){
    const st=computeStats(shipBuild(h));
    for(const A of ABILITIES.filter(A=>abilityEnergyEnabled(A)&&(A.heavy||abilityChoices(h).includes(A.id))))
      assert(abilityEnergyAffordable({fuel:st.fuel},st,A),h.id+" cannot activate "+A.id+" at full reserve "+st.fuel);
  }
  prRun.s2=h.id;prRun.ab="nova";state="play";statsDirty();ship=newShip();paused=false;clearing=false;prChoice=null;paths=null;slide=null;
  abUses=0;abCores=0;useWait=0;nova=null;
  assert.equal(slotAbility(0).id,"nova");
  const full=S().fuel; ship.fuel=full;
  const use=ABILITY_TYPES.pulse;
  ABILITY_TYPES.pulse=()=>false;
  assert(abilityReady(0));useSlot(0);close(ship.fuel,full);assert.equal(useWait,0);
  ABILITY_TYPES.pulse=()=>true;
  useSlot(0);close(ship.fuel,full-cost/PHYS.regenRef);assert.equal(abUses,0);assert.equal(useWait,E.gap);
  assert(!abilityReady(0));useWait=0;ship.fuel=0;assert(!abilityReady(0));useSlot(0);close(ship.fuel,0);
  assert.equal(abGive(1,"test"),1);close(ship.fuel,cost*E.rewardMul/PHYS.regenRef);
  heavy=["arc"];ship.fuel=0;assert(!abilityReady(HEAVY_SLOT));useSlot(HEAVY_SLOT);assert.equal(heavy.length,1);
  ship.fuel=full;const oldArc=ABILITY_TYPES.arc;ABILITY_TYPES.arc=()=>true;
  assert(abilityReady(HEAVY_SLOT));useSlot(HEAVY_SLOT);assert.equal(heavy.length,0);close(ship.fuel,full-E.costs.arc/PHYS.regenRef);
  ABILITY_TYPES.arc=oldArc;ABILITY_TYPES.pulse=use;
  E.on=false;assert.equal(abilityEnergyEnabled(A),false);assert.equal(spendAbilityEnergy(ship,S(),A),0);
  E.on=true;
}`,ctx);
console.log("Ability energy checks passed");
