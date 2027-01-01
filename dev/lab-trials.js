"use strict";
const flightLab = (() => {
  function stock(h) {
    const fit = fitClean({}, h.id), st = computeStats({ship:h,fit});
    const w = h.sail || PHYS.profiles[h.hull] || PHYS.profiles.standard;
    return {mass:massOf(h,fit),thrust:st.thrust,power:shipPower(st,h),topSpeed:st.topSpeed,
      drag:h.glideDrag ?? st.drag,coastBrake:st.coastBrake,turn:w.turn,reverse:w.reverse ?? w.turn,gravity:190};
  }
  function run(h, p, mode) {
    const st = {...computeStats({ship:h, fit:fitClean({},h.id)}),...p};
    const hull = {...h,glideDrag:p.drag,sail:{...h.sail,push:h.sail?.push ?? 1,turn:p.turn,reverse:p.reverse}};
    const well = mode==='well', reverse = mode==='reverse';
    const s = {x:well?115:reverse?380:120,y:well?95:mode==='turn'?245:150,
      vx:mode==='launch'?0:p.topSpeed,vy:0,a:reverse?-Math.PI/2:mode==='turn'?0:Math.PI/2,
      fuel:st.fuel,fuelWait:0,forceTrace:{}};
    const frames=[], dt=1/120, source={x:300,y:150};
    for(let i=0;i<=480;i++){
      const vx=s.vx,vy=s.vy, x=s.x,y=s.y,fuel=s.fuel;
      const g=well && gravitySample(source,x,y,160,1,12);
      const gx=g?g.ux*g.f*p.gravity:0, gy=g?g.uy*g.f*p.gravity:0;
      if (g) fieldKick(s,g,p.gravity,dt,0,1,PHYS.c*.95);
      flightStep(s,st,well||mode==='coast'?0:1,dt,hull,p.mass);
      const ax=(s.vx-vx)/dt,ay=(s.vy-vy)/dt;
      frames.push({x,y,vx,vy,fuel,a:s.a,speed:Math.hypot(vx,vy),ax,acc:Math.hypot(ax,ay),
        gx:gx*p.mass,gy:gy*p.mass,...s.forceTrace});
    }
    return frames;
  }
  function compare(h,p,mode) {
    const cache={};
    const trial=k=>cache[k] ||= run(h,p,k);
    const r=trial('reverse'), stop=r.findIndex(f=>f.vx<=0);
    const time=i=>i<0?'—':(i/120).toFixed(3)+' s';
    return {frames:trial(mode),metrics:[
      time(trial('launch').findIndex(f=>f.vx>=.95*p.topSpeed)), time(stop),
      stop<0?'—':(r[0].fuel-r[stop].fuel).toFixed(3)+' s',
      time(r.findIndex(f=>f.vx<=-.95*p.topSpeed)),
      trial('coast')[120].speed.toFixed(1)+' px/s']};
  }
  return {stock,run,compare};
})();
