const vm=require('vm'),fs=require('fs'),read=p=>fs.readFileSync(p,'utf8');
const mock=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>1:k==='length'?0:mock,apply:()=>mock,construct:()=>mock});
const ctx=vm.createContext({console:{...console,table:()=>{}},getComputedStyle:mock,document:mock,Image:mock,localStorage:{getItem:()=>null,setItem(){}},navigator:{userAgent:"test"},innerWidth:900,innerHeight:600,devicePixelRatio:1,addEventListener(){},requestAnimationFrame(){},performance,location:{search:''},URLSearchParams,matchMedia:mock,screen:mock,setTimeout(){}});
ctx.window=ctx.self=ctx.top=ctx;
for(const [,p] of read('NOVA.html').matchAll(/src="([\w./-]+\.js)"/g)){
 let s=read(p);
 vm.runInContext(s,ctx,{filename:p,timeout:2000});
}
let rows=vm.runInContext(read('tests/flight.js'),ctx);
const assert = require('node:assert/strict');
for(const r of rows){
  const ref=rows.find(x=>x.ship===r.ship && x.hz===120);
  for(const key of ['stop','launch95','reverse95']){
    assert(r[key]>0 && r[key]<12 && Math.abs(r[key]-ref[key])<=1/r.hz+.001, r.ship+' '+key);
  }
  assert(Number.isFinite(r.burn) && Math.abs(r.burn-ref.burn)<.04);
  assert.equal(r.coast1,ref.coast1);
}
console.table(rows.filter(r=>r.hz===120));
ctx.assert=assert;
vm.runInContext(`{
  const h=SHIPS[0], st=computeStats(shipBuild(h));
  assert.equal(shipPower(st,h),shipPower({...st,drag:0},h));
  const q={vx:155,vy:25};
  for(let i=0;i<100;i++) gravityBend(q,0,1,30);
  assert(Math.abs(Math.hypot(q.vx,q.vy)-Math.hypot(155,25))<1e-8);
  const g=gravitySample({x:0,y:0},0,0,100);
  assert(Number.isFinite(g.ux+g.uy) && g.ux===0 && g.uy===0);
  assert.equal(gravitySample({x:0,y:0},101,0,100).f,0);
  const s={x:0,y:0,vx:300,vy:0,a:Math.PI/2,fuel:1,over:200,overDrag:.3};
  flightStep(s,st,0,.05,h,massOf(h));
  assert(s.vx>st.topSpeed && s.vx<300);
  assert.equal(shotInheritance({inherit:.25},null,400,100),.8125);
  assert.equal(shotLifeFor({toEdge:true},1,1,1,0,0),1);
  const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+" != "+b);
  const c=PHYS.c, speed=150, shipV={vx:300,vy:0}, w0={};
  const forward=projectileVelocity(shipV,1,0,speed,w0,null);
  close(forward.vx,(300+speed)/(1+300*speed/(c*c)));
  const back=projectileVelocity(shipV,-1,0,speed,w0,null);
  close(back.vx,(300-speed)/(1-300*speed/(c*c)));
  const side=projectileVelocity(shipV,0,1,speed,w0,null);
  close(side.vx,300);close(side.vy,speed*Math.sqrt(1-(300/c)**2));
  const fast=projectileVelocity({vx:490,vy:0},1,0,490,w0,null);
  assert(Math.hypot(fast.vx,fast.vy)<=c*.995+1e-7);
  close(projectileVelocity({vx:0,vy:0},1,0,speed,w0,null).vx,speed);
  const base={shotLife:1,shotRange:150,shotSpeed:300};
  close(projectileLife(base,w0,null,300),.5);
  PHYS.projectiles.fixedRange=false;
  close(projectileLife(base,w0,null,300),1);
  PHYS.projectiles.fixedRange=true;
  close(projectileLife(base,{maxLife:.25},null,300),.25);
  PHYS.projectiles.drag=.5;
  for(const hz of [30,60,120]){
    let q={x:5,y:5,vx:100,vy:0,life:3,g:1};
    for(let i=0;i<hz;i++)moveShots([q],1/hz);
    close(q.vx,100*Math.exp(-.5));
    close(q.x,5+100*(1-Math.exp(-.5))/.5);
  }
  PHYS.projectiles.drag=0;
  shots=[{life:1,vx:300,vy:400}];eshots=[{life:1,vx:800,vy:0}];
  close(maxShotSpeed(),800);
  shots=[];eshots=[];

  // Actual fire paths must charge once per volley, not per visual preview.
  for(const hull of SHIPS){
    startTestFlight(hull);
    const w=gunWeapon(), spec=S(), floor=spec.fuel*PHYS.energy.weapons.reserveFloor;
    const C0=w.charged?.only?w.charged:null, n=C0?1:Math.max(1,w.count||1);
    const expected=weaponEnergyCost(spec,w,C0,n);
    const before=ship.fuel, statBefore=runSt.fu[0];
    shots=[];fire();
    assert.equal(shots.length,n);
    close((before-ship.fuel)*PHYS.regenRef,expected);
    close((runSt.fu[0]-statBefore)*PHYS.regenRef,expected);
    shots=[];ship.fuel=floor;
    fire();assert.equal(shots.length,0);close(ship.fuel,floor);
    assert(ship.weaponBlocked>0);
    if(w.charged&&!w.charged.only){
      const beforeMeter=sigMeter, beforeRack=rackNext;
      boltAsk=1;boltWait=0;updateBolts(1/120);
      assert.equal(shots.length,0);close(sigMeter,beforeMeter);assert.equal(rackNext,beforeRack);
      ship.fuel=spec.fuel;boltAsk=1;boltWait=0;
      const cost=weaponEnergyCost(spec,w,w.charged);
      updateBolts(1/120);assert.equal(shots.length,1);
      close((spec.fuel-ship.fuel)*PHYS.regenRef,cost);
      assert(sigMeter<beforeMeter);
    }
    ship.fuel=spec.fuel;shots=[];
    PHYS.energy.weapons.on=false;
    fire();close(ship.fuel,spec.fuel);assert(shots.length>0);
    PHYS.energy.weapons.on=true;shots=[];
    for(const C of [null,w.charged].filter((c,i)=>!i||c)){
      ship.vx=300; ship.vy=0;
      const previewFuel=ship.fuel;gunShot(w,C,5,5,Math.PI/2);close(ship.fuel,previewFuel);
      const shot=shots.at(-1);
      assert(shot.vx>300 && Number.isFinite(shot.life) && shot.life>0);
    }
    const savedTouchInit=touchInit;let touchConfig;
    try{touchInit=cfg=>{touchConfig=cfg;};novaTouchInit();}
    finally{touchInit=savedTouchInit;}
    ship.weaponBlocked=.2;
    const hud=touchConfig.fuel();
    assert(hud.energy&&hud.blocked&&hud.status==="WPN");
    assert.equal(hud.floor,PHYS.energy.weapons.reserveFloor);
    for(let i=0;i<120;i++){ frameNo++; update(1/60); }
    assert(Number.isFinite(ship.x+ship.y+ship.vx+ship.vy));
    endTestFlight();
  }
}`,ctx);
