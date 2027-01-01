"use strict";
const flightLab = (() => {
  function stock(h) {
    const fit = fitClean({}, h.id), st = computeStats({ship:h,fit});
    const w = h.sail || PHYS.profiles[h.hull] || PHYS.profiles.standard;
    return {mass:massOf(h,fit),thrust:st.thrust,power:shipPower(st,h),topSpeed:st.topSpeed,
      drag:h.glideDrag ?? st.drag,coastBrake:st.coastBrake,push:w.push,turn:w.turn,reverse:w.reverse ?? w.turn,
      fuelEfficiency:st.fuelEfficiency,brakeSave:st.brakeSave,regen:st.regen,gravity:190};
  }
  const modes = ['launch','reverse','turn','well','coast'];
  const labels = {launch:'Forward burn',reverse:'Reverse burn',turn:'Lateral burn',well:'Gravity flyby',coast:'Coast'};
  function sequence(input) {
    const rows = typeof input === 'string' ? [{mode:input,seconds:4}] : input;
    if (!Array.isArray(rows) || !rows.length || rows.length > 6) throw Error('Use 1–6 maneuvers');
    let end = 0;
    return rows.map(({mode,seconds}) => {
      if (!modes.includes(mode) || !Number.isFinite(seconds) || seconds < .5 || seconds > 8) throw Error('Invalid maneuver or duration');
      const start = end;
      end += Math.round(seconds*120);
      return {mode,start,end};
    });
  }
  function run(h, p, input) {
    const stages=sequence(input), mode=stages[0].mode;
    const st = {...computeStats({ship:h, fit:fitClean({},h.id)}),...p};
    const hull = {...h,glideDrag:p.drag,sail:{...h.sail,push:p.push ?? h.sail?.push ?? 1,turn:p.turn,reverse:p.reverse}};
    const firstWell = mode==='well', reverse = mode==='reverse';
    const s = {x:firstWell?115:reverse?380:120,y:firstWell?95:mode==='turn'?245:150,
      vx:mode==='launch'?0:p.topSpeed,vy:0,a:Math.PI/2,
      fuel:st.fuel,fuelWait:0,forceTrace:{}};
    const frames=[], dt=1/120, source={x:300,y:150};
    let stage=0,distance=0;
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
        frames.push({...prev,x,y,vx,vy,a,speed,fuel,distance,stage});
        break;
      }
      if (g) fieldKick(s,g,p.gravity,dt,0,1,PHYS.c*.95);
      flightStep(s,st,action==='well'||action==='coast'?0:1,dt,hull,p.mass);
      const ax=(s.vx-vx)/dt,ay=(s.vy-vy)/dt;
      frames.push({x,y,vx,vy,fuel,a,speed,ax,acc:Math.hypot(ax,ay),distance,stage,
        gx:gx*p.mass,gy:gy*p.mass,...s.forceTrace});
      distance+=Math.hypot(wdx(s.x-x),wdy(s.y-y));
    }
    return frames;
  }
  function phaseMetrics(frames, input) {
    return sequence(input).map(({mode,start,end})=>{
      const a=frames[start], b=frames[end];
      return {mode, startSpeed:a.speed,endSpeed:b.speed,fuel:a.fuel-b.fuel,distance:b.distance-a.distance};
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
