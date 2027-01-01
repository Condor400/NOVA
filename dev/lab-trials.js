"use strict";
const flightLab = (() => {
  function stock(h) {
    const fit = fitClean({}, h.id), st = computeStats({ship:h,fit});
    const w = h.sail || PHYS.profiles[h.hull] || PHYS.profiles.standard;
    return {mass:massOf(h,fit),thrust:st.thrust,power:shipPower(st,h),topSpeed:st.topSpeed,
      drag:h.glideDrag ?? st.drag,coastBrake:st.coastBrake,push:w.push,turn:w.turn,reverse:w.reverse ?? w.turn,
      fuel:st.fuel,fuelRegen:st.fuelRegen,startingReserve:100,fuelEfficiency:st.fuelEfficiency,brakeSave:st.brakeSave,regen:st.regen,gravity:190,roundRate:0,boltRate:0};
  }
  const modes = ['launch','reverse','turn','well','coast'];
  const labels = {launch:'Forward burn',reverse:'Reverse burn',turn:'Lateral burn',well:'Gravity flyby',coast:'Coast'};
  function sequence(input) {
    const rows = typeof input === 'string' ? [{mode:input,seconds:4}] : input;
    if (!Array.isArray(rows) || !rows.length || rows.length > 6) throw Error('Use 1–6 maneuvers');
    let end = 0;
    return rows.map(({mode,seconds,throttle=1}) => {
      if (!modes.includes(mode) || !Number.isFinite(seconds) || seconds < .5 || seconds > 8) throw Error('Invalid maneuver or duration');
      if(!Number.isFinite(throttle)||throttle<0||throttle>1)throw Error('Invalid throttle');
      const start = end;
      end += Math.round(seconds*120);
      return {mode,start,end,throttle:mode==='well'||mode==='coast'?0:throttle};
    });
  }
  function run(h, p, input) {
    const stages=sequence(input), mode=stages[0].mode;
    const st = {...computeStats({ship:h, fit:fitClean({},h.id)}),...p};
    const hull = {...h,glideDrag:p.drag,sail:{...h.sail,push:p.push ?? h.sail?.push ?? 1,turn:p.turn,reverse:p.reverse}};
    const firstWell = mode==='well', reverse = mode==='reverse';
    const s = {x:firstWell?115:reverse?380:120,y:firstWell?95:mode==='turn'?245:150,
      vx:mode==='launch'?0:p.topSpeed,vy:0,a:Math.PI/2,
      fuel:st.fuel*(p.startingReserve??100)/100,dry:p.startingReserve===0,fuelWait:0,forceTrace:{}};
    const frames=[], dt=1/120, source={x:300,y:150};
    let stage=0,distance=0,nextRound=0,nextBolt=0;
    const w=shipGun(h,fitClean({},h.id)), C=w.charged;
    const rate=Math.max(0,p.roundRate||0), boltRate=C&&!C.only?Math.max(0,p.boltRate||0):0;
    const totals={totalDraw:0,totalReactor:0,totalRecovered:0,totalSpill:0,totalWork:0,totalBrake:0,totalDrag:0,totalGovernor:0,totalGravity:0,totalWeapon:0,firedVolleys:0,deniedVolleys:0};
    // Display kEU and kEU/s. The game itself integrates unscaled energy units.
    const rateKeys={totalDraw:'draw',totalReactor:'reactor',totalRecovered:'recovered',totalSpill:'spill',totalWork:'work',totalBrake:'brakeWork',totalDrag:'dragLoss',totalGovernor:'governorLoss'};

    const total=stages.at(-1).end;
    for(let i=0;i<=total;i++){
      if (stage+1<stages.length && i===stages[stage].end) stage++;
      const action=stages[stage].mode;
      // Turn instantly at the stage boundary, relative to the existing drift.
      // No position, velocity or fuel reset. Coast and flyby leave the nose alone.
      if(i===stages[stage].start){
        const heading=Math.hypot(s.vx,s.vy)>.001?Math.atan2(s.vx,-s.vy):s.a;
        if(action==='launch')s.a=heading;
        if(action==='reverse')s.a=heading+Math.PI;
        if(action==='turn')s.a=heading-Math.PI/2;
      }
      const vx=s.vx,vy=s.vy, x=s.x,y=s.y,fuel=s.fuel;
      const g=action==='well' && gravitySample(source,x,y,160,1,12);
      const gx=g?g.ux*g.f*p.gravity:0, gy=g?g.uy*g.f*p.gravity:0;
      const a=s.a, speed=Math.hypot(vx,vy);
      // The final sample is the exact end state, with the last interval's forces.
      if(i===total){
        const prev=frames.at(-1);
        frames.push({...prev,x,y,vx,vy,a,speed,fuel,distance,stage,reservePct:100*fuel/st.fuel,kinetic:kineticEnergy(speed,p.mass)/1000,...totals});
        break;
      }
      if (g) fieldKick(s,g,p.gravity,dt,0,1,PHYS.c*.95);
      const gravityWork=(kineticEnergy(Math.hypot(s.vx,s.vy),p.mass)-kineticEnergy(speed,p.mass))/dt;
      const delivered=flightStep(s,st,stages[stage].throttle,dt,hull,p.mass);
      let spent=0,fired=0,denied=0;
      const attempt=(bolt,count)=>{
        const cost=spendWeaponEnergy(s,st,w,bolt,count);
        if(cost<0)denied++;else{spent+=cost;fired++;}
      };
      if(rate&&i*dt+1e-9>=nextRound){attempt(C?.only?C:null,C?.only?1:Math.max(1,w.count||1));nextRound+=1/rate;}
      if(boltRate&&i*dt+1e-9>=nextBolt){attempt(C,1);nextBolt+=1/boltRate;}
      const ax=(s.vx-vx)/dt,ay=(s.vy-vy)/dt;
      frames.push({x,y,vx,vy,fuel,a,speed,ax,acc:Math.hypot(ax,ay),distance,stage,
        gx:gx*p.mass,gy:gy*p.mass,...s.forceTrace,
        kinetic:kineticEnergy(speed,p.mass)/1000,reservePct:100*fuel/st.fuel,
        drawRate:s.forceTrace.draw/1000,reactorRate:s.forceTrace.reactor/1000,
        recoveryRate:s.forceTrace.recovered/1000,workRate:s.forceTrace.work/1000,brakeRate:s.forceTrace.brakeWork/1000,
        weaponRate:spent/dt/1000,netRate:(s.forceTrace.reservePower-spent/dt)/1000,dragRate:s.forceTrace.dragLoss/1000,gravityRate:gravityWork/1000,
        throttle:delivered*100,...totals});
      totals.totalWeapon+=spent/1000;totals.firedVolleys+=fired;totals.deniedVolleys+=denied;
      for(const [totalKey,rateKey] of Object.entries(rateKeys))totals[totalKey]+=s.forceTrace[rateKey]*dt/1000;
      totals.totalGovernor+=s.forceTrace.overspeedLoss*dt/1000;
      totals.totalGravity+=gravityWork*dt/1000;
      distance+=Math.hypot(wdx(s.x-x),wdy(s.y-y));
    }
    return frames;
  }
  function phaseMetrics(frames, input) {
    return sequence(input).map(({mode,start,end})=>{
      const a=frames[start], b=frames[end];
      return {mode, startSpeed:a.speed,endSpeed:b.speed,fuel:a.fuel-b.fuel,distance:b.distance-a.distance,
        draw:b.totalDraw-a.totalDraw,weapon:b.totalWeapon-a.totalWeapon,reactor:b.totalReactor-a.totalReactor,recovered:b.totalRecovered-a.totalRecovered,spill:b.totalSpill-a.totalSpill};
    });
  }
  function compare(h,p,mode) {
    const cache={};
    const trial=k=>cache[k] ||= run(h,p,k);
    const r=trial('reverse'), stop=r.findIndex(f=>f.vx<=0);
    const time=i=>i<0?'—':(i/120).toFixed(3)+' s';
    const frames=run(h,p,mode);
    return {frames,phases:phaseMetrics(frames,mode),metrics:[
      time(trial('launch').findIndex(f=>f.vx>=.95*p.topSpeed)), time(stop),
      stop<0?'—':(r[0].fuel-r[stop].fuel).toFixed(3)+' s',
      time(r.findIndex(f=>f.vx<=-.95*p.topSpeed)),
      trial('coast')[120].speed.toFixed(1)+' px/s']};
  }
  return {stock,run,compare,sequence,labels,modes,phaseMetrics};
})();

// The gun physics helpers are shared with gameplay; temporarily isolate the
// preview parameters, then restore all global flight configuration.
function labProjectile(p) {
  const old=PHYS.projectiles, oldC=PHYS.c;
  PHYS.projectiles={...old,relativistic:p.relativistic,fixedRange:p.fixedRange,inherit:p.inherit,drag:p.drag};
  PHYS.c=p.c;
  try{
    const st={shotSpeed:p.speed,shotLife:p.life,shotRange:(p.fixedRange?STAT_DEFS.shotSpeed.base:p.speed)*p.life};
    const w={}, angle=p.angle*Math.PI/180, muzzle=projectileMuzzle(st,w,null);
    const q={x:0,y:0,g:1,...projectileVelocity({vx:p.drift,vy:0},Math.cos(angle),Math.sin(angle),muzzle,w,null)};
    const launch=Math.hypot(q.vx,q.vy), life=projectileLife(st,w,null,muzzle);
    const points=[{x:0,y:0}], dt=1/120, well={x:160,y:65};
    let distance=0;
    for(let t=0;t<life-1e-9;){
      const step=Math.min(dt,life-t), g=gravitySample(well,q.x,q.y,150,1,8);
      gravityBend(q,g.ux,g.uy,g.f*p.gravity*step);
      const travel=projectileTravel(q,step);
      q.x+=q.vx*travel;q.y+=q.vy*travel;distance+=Math.hypot(q.vx,q.vy)*travel;
      const decay=Math.exp(-p.drag*step);q.vx*=decay;q.vy*=decay;t+=step;
      points.push({x:q.x,y:q.y});
    }
    return {points,launch,muzzle,life,distance,finalSpeed:Math.hypot(q.vx,q.vy),range:Math.hypot(q.x,q.y),well};
  }finally{PHYS.projectiles=old;PHYS.c=oldC;}
}
