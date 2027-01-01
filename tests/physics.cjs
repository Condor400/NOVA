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
  for(const hull of SHIPS){
    startTestFlight(hull);
    const w=gunWeapon();
    for(const C of [null,w.charged].filter((c,i)=>!i||c)){
      ship.vx=300; ship.vy=0;
      gunShot(w,C,5,5,Math.PI/2);
      const shot=shots.at(-1);
      assert(shot.vx>300 && Number.isFinite(shot.life) && shot.life>0);
    }
    for(let i=0;i<120;i++){ frameNo++; update(1/60); }
    assert(Number.isFinite(ship.x+ship.y+ship.vx+ship.vy));
    endTestFlight();
  }
}`,ctx);
