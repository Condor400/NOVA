const vm=require('vm'),fs=require('fs'),read=p=>fs.readFileSync(p,'utf8');
const mock=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>1:k==='length'?0:mock,apply:()=>mock,construct:()=>mock});
const ctx=vm.createContext({console:{...console,table:()=>{}},getComputedStyle:mock,document:mock,Image:mock,localStorage:{getItem:()=>null,setItem(){}},navigator:{userAgent:"test"},innerWidth:900,innerHeight:600,devicePixelRatio:1,addEventListener(){},requestAnimationFrame(){},performance,location:{search:''},URLSearchParams,matchMedia:mock,screen:mock,setTimeout(){}});
ctx.window=ctx.self=ctx.top=ctx;
for(const [,p] of read('NOVA.html').matchAll(/src="([\w./-]+\.js)"/g)){
 let s=read(p);
 vm.runInContext(s,ctx,{filename:p,timeout:2000});
}
ctx.assert = require('node:assert/strict');
const result=vm.runInContext(`{
  const near = (a,b,eps=1e-7)=>assert(Math.abs(a-b)<eps, a+" != "+b);
  const a={vx:300,vy:0}, b={vx:100,vy:0};
  velocityKick(a,50,0,200); near(a.vx,300);
  velocityKick(b,150,0,200); near(b.vx,200);
  const field={x:300,y:150,s:[{x:200,y:150},{x:400,y:150}]};
  const center=binaryGravity(field,{x:300,y:150},160);
  near(center.ux,0);near(center.uy,0);
  assert(binaryGravity(field,{x:170,y:150},160).ux>0);
  assert(binaryGravity(field,{x:430,y:150},160).ux<0);
  const h=SHIPS[0], st=computeStats(shipBuild(h));
  const outcomes=[];
  for(const hz of [30,60,120]){
    const s={x:0,y:0,vx:st.topSpeed,vy:0,a:Math.PI/2,fuel:st.fuel,fuelWait:0};
    const before=s.vx;
    velocityKick(s,180,0,240);
    const gain=grantOverspeed(s,st.topSpeed,before,240,.18,20,.1,true);
    near(gain,240-before);near(s.vx,240);assert(s.slung===1);
    for(let i=0;i<hz;i++){
      const old=s.vx;
      flightStep(s,st,0,1/hz,h,massOf(h));
      assert(s.vx<=old+1e-7 && s.vx>st.topSpeed);
      assert(old-s.vx<100/hz,"abrupt speed drop");
    }
    outcomes.push({hz,exit:s.vx,remaining:s.over});
  }
  near(outcomes[0].exit,outcomes[2].exit,.01);
  near(outcomes[1].exit,outcomes[2].exit,.01);
  // Real event entry points, with a clean test-flight state.
  startTestFlight(h);
  ship.inv=0;ship.warping=0;
  const top=S().topSpeed,E=AREAS.events.blackhole;
  ship.vx=top;ship.vy=0;
  const v={sling:{...E.sling,max:1.6,least:240},stage:{},R:200,h:12};
  const g={d:35,ux:1,uy:0,f:.8};
  for(let i=0;i<120;i++)EV_TYPES.blackhole.sling(v,E,g,1/120);
  assert(shipSpeed()>top && shipSpeed()<=240+1e-7);
  assert(ship.over>0 && ship.slung===1);
  wave=5;near(gravityPressure(),PHYS.gravity.boss);
  wave=1;alpha=null;alphaT=0;raiders=[];
  near(gravityPressure(),1);
  raiders=[{elite:"test"}];near(gravityPressure(),PHYS.gravity.hunter);
  raiders=[];
  const P={ship:100,rock:0,gem:0,shots:80,swirl:0};
  const star={x:200,y:150,reach:150,coreR:5,dir:1};
  ship.x=100;ship.y=150;ship.vx=0;ship.vy=0;
  shots=[{x:100,y:150,vx:0,vy:100}];eshots=[{...shots[0]}];
  EV_TYPES.pulsar.gravity(star,null,P,1/60);
  assert(ship.vx>0);near(Math.hypot(shots[0].vx,shots[0].vy),100);
  assert(shots[0].vx>eshots[0].vx && eshots[0].vx>0);
  const K=AREAS.events.kilonova;
  ship.x=170;ship.y=150;ship.vx=0;ship.vy=0;
  EV_TYPES.kilonova.gravity(field,K,60,1/60);
  assert(ship.vx>0);
  endTestFlight();
  outcomes;
}`,ctx);
console.table(result);
console.log("Gravity tests passed");
