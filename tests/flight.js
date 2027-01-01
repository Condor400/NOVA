// Run in a fresh NOVA.html tab via the console, or inject with Playwright.
// Isolated full-tank trials, stock hulls with current fittings, no rotation time.
(() => {
  if (state !== "title") throw Error("Start at the title screen");
  const rows = [];
  for (const h of SHIPS) {
    const st = computeStats({ship:h, fit:shipFit(h)}), m = massOf(h);
    for (const hz of [30,60,120]) {
      const dt = 1/hz, top = st.topSpeed;
      function trial(v, throttle, done) {
        const s = {x:0,y:0,vx:v, vy:0, a:Math.PI/2, fuel:st.fuel, fuelWait:0};
        let t=0;
        while (!done(s,t) && t<12) {
          flightStep(s,st,throttle,dt,h,m);
          t+=dt;
          if (!Number.isFinite(s.vx+s.vy+s.fuel)) throw Error(h.name);
        }
        return {t:+t.toFixed(3), speed:+s.vx.toFixed(2), fuel:+(st.fuel-s.fuel).toFixed(3)};
      }
      const stop = trial(-top,1,s=>s.vx>=0);
      rows.push({ship:h.name,hz,top,m,stop:stop.t,burn:stop.fuel,
        launch95:trial(0,1,s=>s.vx>=.95*top).t,
        reverse95:trial(-top,1,s=>s.vx>=.95*top).t,
        coast1:trial(top,0,(_,t)=>t>=1-dt/2).speed});
    }
  }
  console.table(rows);
  return rows;
})()
