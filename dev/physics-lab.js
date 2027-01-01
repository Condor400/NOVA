"use strict";
(() => {
  const $=id=>document.getElementById(id), sky=$('sky').getContext('2d'), graph=$('plot').getContext('2d');
  sky.scale(2,2);graph.scale(2,2);
  const colors=['#9fb2cb','#61ead6'], names=['Launch to 95%','Stop','Reserve used to stop','Reverse to 95%','Coast after 1 s'];
  const fields=[
    ['mass','Mass',.5,3,.01],['thrust','Thrust',50,400,5],['power','Power',3000,50000,100],
    ['topSpeed','Cruise · px/s',60,300,1],['drag','Drag',0,1,.01],['coastBrake','Coast brake',-1,2,.05],
    ['fuel','Reserve capacity',.5,10,.1],['fuelRegen','Reactor rating',.1,10,.1],['startingReserve','Starting reserve %',0,100,1],
    ['roundRate','Gun volleys / s',0,8,.25],['boltRate','Signature bolts / s',0,3,.25],
    ['push','Forward ×',.5,2,.05],['fuelEfficiency','Fuel efficiency ×',.5,1.75,.01],['brakeSave','Brake fuel saving',0,.9,.01],['regen','Brake recovery',0,.5,.01],
    ['turn','Lateral ×',.5,2.5,.01],['reverse','Reverse ×',.5,3,.01],['gravity','Field · px/s²',0,500,5]];
  let h,base,p,runs,index=0,playing=true,start=0,dirty=true,rows;
  let phases=[], phaseNodes=[], total=720, timeline=[], bounds={};
  SHIPS.forEach((ship,i)=>$('hull').add(new Option(ship.name+" · "+(ship.archetype||ship.hull),i)));
  function setup(){
    h=SHIPS[+$('hull').value];base=flightLab.stock(h);p={...base};
    rows=SPR[h.sprite].rows;
    $('params').replaceChildren();
    for(const [key,label,min,max,step] of fields){
      const box=document.createElement('div');
      box.innerHTML='<label for="lab-'+key+'">'+label+'<output>'+p[key]+'</output></label>'+
        '<input type="range" id="lab-'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+p[key]+'">';
      const slider=box.querySelector('input');
      slider.oninput=()=>{
        p[key]=+slider.value;box.querySelector('output').value=slider.value;
        dirty=true;
      };
      $('params').append(box);
    }
    replay();
  }
  function preset(mode){
    if(mode==='custom')return;
    phases=[{mode,seconds:4}];
    if(mode!=='coast')phases.push({mode:'coast',seconds:2});
    renderSequence();replay();
  }
  function changeSequence(){
    $('mode').value='custom';renderSequence();replay();wake();
  }
  function renderSequence(){
    timeline=flightLab.sequence(phases);
    total=timeline.at(-1).end;
    $('duration').textContent=(total/120).toFixed(1)+' seconds';
    $('time').max=total;
    $('addPhase').disabled=$('addCoast').disabled=phases.length>=6;
    $('sequence').replaceChildren();phaseNodes=[];
    phases.forEach((phase,i)=>{
      const box=document.createElement('div');box.className='phase';
      box.innerHTML='<span class="phase-num">'+(i+1)+'</span>'+
        '<select aria-label="Maneuver '+(i+1)+'">'+flightLab.modes.map(k=>'<option value="'+k+'">'+flightLab.labels[k]+'</option>').join('')+'</select>'+
        '<input data-duration aria-label="Duration in seconds for maneuver '+(i+1)+'" type="number" min=".5" max="8" step=".5">'+
        '<button data-up aria-label="Move earlier">↑</button><button data-down aria-label="Move later">↓</button><button data-remove aria-label="Remove maneuver">×</button>'+
        '<div class="phase-throttle" data-throttle-row><span>Throttle</span><input data-throttle type="range" min="0" max="100" step="5" aria-label="Throttle percentage for maneuver '+(i+1)+'"><output data-throttle-value></output></div>';
      const select=box.querySelector('select'), duration=box.querySelector('[data-duration]');
      select.value=phase.mode;duration.value=phase.seconds;
      const throttle=box.querySelector('[data-throttle]'), throttleVal=box.querySelector('[data-throttle-value]');
      const throttleRow=box.querySelector('[data-throttle-row]');
      throttleRow.hidden=phase.mode==='coast'||phase.mode==='well';
      throttle.value=Math.round((phase.throttle??1)*100);throttleVal.textContent=throttle.value+'%';
      throttle.oninput=()=>{throttleVal.textContent=throttle.value+'%'};
      throttle.onchange=()=>{phase.throttle=Number(throttle.value)/100;changeSequence()};
      select.onchange=()=>{phase.mode=select.value;changeSequence()};
      duration.onchange=()=>{
        const v=Number(duration.value);
        phase.seconds=Number.isFinite(v)&&duration.value!==''?clamp(Math.round(v*2)/2,.5,8):phase.seconds;
        changeSequence();
      };
      const up=box.querySelector('[data-up]'),down=box.querySelector('[data-down]'),remove=box.querySelector('[data-remove]');
      up.disabled=i===0;down.disabled=i===phases.length-1;remove.disabled=phases.length===1;
      up.onclick=()=>{if(i>0){[phases[i-1],phases[i]]=[phases[i],phases[i-1]];changeSequence()}};
      down.onclick=()=>{if(i+1<phases.length){[phases[i+1],phases[i]]=[phases[i],phases[i+1]];changeSequence()}};
      remove.onclick=()=>{if(phases.length>1){phases.splice(i,1);changeSequence()}};
      $('sequence').append(box);phaseNodes.push(box);
    });
  }
  function append(mode){if(phases.length<6){phases.push({mode,seconds:2});changeSequence()}}
  function replay(){dirty=true;index=0;setPlay(true)}
  function setPlay(on){playing=on;start=performance.now()-index*1000/120;$('play').textContent=on?'Pause':index===total?'Replay':'Play'}
  function refresh(){
    runs=[base,p].map(settings=>flightLab.compare(h,settings,phases));bounds={};
    $('results').innerHTML=names.map((name,i)=>'<tr><td>'+name+'</td><td>'+runs[0].metrics[i]+'</td><td>'+runs[1].metrics[i]+'</td></tr>').join('');
    const fmt=q=>q.endSpeed.toFixed(1)+' px/s<span>'+q.distance.toFixed(0)+' px · '+q.fuel.toFixed(2)+' reserve</span><span>Draw '+q.draw.toFixed(1)+' / Rec '+q.recovered.toFixed(1)+' kEU</span><span>Weapons '+q.weapon.toFixed(1)+' kEU</span>';
    $('phaseResults').innerHTML=phases.map((q,i)=>'<tr><td>'+flightLab.labels[q.mode]+'<span>'+q.seconds.toFixed(1)+' s</span></td><td>'+fmt(runs[0].phases[i])+'</td><td>'+fmt(runs[1].phases[i])+'</td></tr>').join('');
    const keys=[['Engine draw','totalDraw'],['Weapon draw','totalWeapon'],['Reactor generated','totalReactor'],['Brake recovered','totalRecovered'],['Unused surplus','totalSpill'],['Positive engine work','totalWork'],['Drag losses','totalDrag'],['Governor losses','totalGovernor'],['Gravity work','totalGravity']];
    $('energyTotals').innerHTML=keys.map(([label,key])=>'<tr><td>'+label+'</td>'+runs.map(r=>'<td>'+r.frames.at(-1)[key].toFixed(2)+'</td>').join('')+'</tr>').join('');
    const fit=fitClean({},h.id),w=shipGun(h,fit), st={...computeStats({ship:h,fit}),...p}, C=w.charged;
    const quote=(cost)=> (cost/1000).toFixed(1)+' kEU ('+(100*cost/(st.fuel*PHYS.regenRef)).toFixed(1)+'% of reserve)';
    $('weaponQuote').textContent=(C?.only?'Gun bolt':'Gun volley')+': '+quote(weaponEnergyCost(st,w,C?.only?C:null,C?.only?1:Math.max(1,w.count||1)))+
      (C&&!C.only?' · Signature: '+quote(weaponEnergyCost(st,w,C)):'')+' · Flight reserve '+Math.round(PHYS.energy.weapons.reserveFloor*100)+'%';
    const abilities=[...new Set([h.starter||CFG.loadout.starter,...(h.abilities||[])])].map(id=>CFG.abilities.find(A=>A.id===id)).filter(abilityEnergyEnabled);
    if(abilities.length) $('weaponQuote').textContent+=' · Ability: '+abilities.map(A=>A.label+' '+quote(abilityEnergyCost(A))).join(' / ');
    $('note').textContent='Reactor output falls as demanded engine force rises. Fuel efficiency scales conversion efficiency, brake saving reduces impulse overhead, and regeneration recovers only engine-removed kinetic energy. Weapon rates are requested volleys per second, ignoring hit-loading and shot slots; denied volleys are counted, not queued.';
    dirty=false;
  }
  function line(c,x,y,u,v,color,width=1){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  function arrow(f,x,y,color,offset=0){
    const len=Math.hypot(x,y);
    if(len<.1)return;
    const a=Math.atan2(y,x),l=Math.min(100,16+len*.33);
    sky.save();sky.translate(f.x,f.y);sky.rotate(a);sky.translate(0,offset);
    line(sky,14,0,l,0,color,2.5);
    for(const d of [-5,5])line(sky,l-7,d,l,0,color,2);
    sky.restore();
  }
  function paint(){
    const f=runs[1].frames[index], metric=$('metric').value;
    $('time').value=index;
    phaseNodes.forEach((node,i)=>node.className=i===f.stage?'phase current':'phase');
    $('read').textContent=(index/120).toFixed(2)+' s · '+flightLab.labels[phases[f.stage].mode]+'　'+f.speed.toFixed(1)+' px/s　'+f.acc.toFixed(1)+' px/s²　Reserve '+f.reservePct.toFixed(1)+'%';
    $('reserveFill').style.width=f.reservePct+'%';
    $('energyRead').innerHTML=[['Reserve',f.fuel.toFixed(2)+' / '+p.fuel.toFixed(2)],['Kinetic energy',f.kinetic.toFixed(2)+' kEU'],['Engine draw',f.drawRate.toFixed(2)+' kEU/s'],['Reactor',f.reactorRate.toFixed(2)+' kEU/s'],['Weapon draw',f.totalWeapon.toFixed(2)+' kEU'],['Volleys fired / denied',f.firedVolleys+' / '+f.deniedVolleys],['Brake recovery',f.recoveryRate.toFixed(2)+' kEU/s'],['Net reserve flow',f.netRate.toFixed(2)+' kEU/s'],['Power use',f.powerUse.toFixed(1)+'%'],['Delivered throttle',f.throttle.toFixed(0)+'%'+(f.dry?' · reserve limited':'')]].map(([label,value])=>'<div>'+label+'<b>'+value+'</b></div>').join('');
    sky.clearRect(0,0,600,300);
    for(let x=0;x<600;x+=25)for(let y=0;y<300;y+=25){sky.fillStyle='#24374e';sky.fillRect(x,y,2,2)}
    if(phases[f.stage].mode==='well'){
      for(const r of [160,90,40,12]){
        sky.beginPath();sky.arc(300,150,r,0,Math.PI*2);sky.strokeStyle='#8561ce';sky.lineWidth=1;sky.stroke();sky.fillStyle='#8862ef20';sky.fill();
      }
    }
    if(!bounds[metric]){let low=0,high=1;for(const r of runs)for(const v of r.frames){low=Math.min(low,v[metric]);high=Math.max(high,v[metric]);}bounds[metric]=[Math.floor(low),Math.ceil(high)];}
    const [lo,hi]=bounds[metric];
    const X=i=>53+530*i/total,Y=n=>122-104*(n-lo)/(hi-lo);
    graph.clearRect(0,0,600,150);graph.fillStyle='#aec3df';graph.font='15px monospace';
    for(const n of new Set([hi,lo,0])){
      line(graph,53,Y(n),583,Y(n),'#35425c');graph.fillText(n,5,Y(n)+5)
    }
    const secs=total/120, interval=secs<=8?1:secs<=16?2:secs<=32?4:8;
    for(let i=0;i<=secs;i+=interval)graph.fillText(i+'s',X(i*120)-9,144);
    timeline.forEach((q,i)=>{
      const left=X(q.start),right=X(q.end);
      if(q.mode==='coast'){graph.fillStyle='#61ead614';graph.fillRect(left,10,right-left,115)}
      if(i)line(graph,left,10,left,125,'#829ab566');
    });
    runs.forEach(({frames},j)=>{
      for(const c of [sky,graph]){
        c.beginPath();c.setLineDash(j?[]:[5,5]);c.strokeStyle=colors[j];c.lineWidth=j?2:1.5;
        frames.forEach((v,i)=>{
          if(c===graph){if(i===total||i%Math.max(1,Math.floor(total/1000))===0)c.lineTo(X(i),Y(v[metric]));}
          else if(i<=index){
            const prev=frames[i-1];
            if(!prev||Math.abs(v.x-prev.x)>300||Math.abs(v.y-prev.y)>150)c.moveTo(v.x,v.y);
            else c.lineTo(v.x,v.y);
          }
        });
        c.stroke();c.setLineDash([]);
      }
    });
    line(graph,X(index),10,X(index),125,'#ffffff99');
    graph.fillStyle=colors[1];graph.beginPath();graph.arc(X(index),Y(f[metric]),4,0,Math.PI*2);graph.fill();
    arrow(f,f.vx,f.vy,colors[1]);arrow(f,f.tx,f.ty,'#f7b755',5);arrow(f,f.dx,f.dy,'#fa7796',-5);arrow(f,f.gx,f.gy,'#bb98ff');
    sky.save();sky.translate(f.x,f.y);sky.rotate(f.a);
    rows.forEach((row,y)=>[...row].forEach((v,x)=>{
      if(v==='.'||v===' ')return;
      sky.fillStyle=({W:'#fff',D:'#526e96',G:'#61ead6',A:'#bcdcff','#':'#486184'})[v]||'#8cc6ff';
      sky.fillRect(2*x-row.length,2*y-rows.length,2,2);
    }));
    sky.restore();
  }
  function tick(now){
    if(dirty)refresh();
    if(playing){
      index=clamp(Math.round((now-start)*.12),0,total);
      if(index===total)setPlay(false);
    }
    paint();
    if(playing)requestAnimationFrame(tick);
    else active=false;
  }
  let active=false;
  function wake(){if(!active){active=true;requestAnimationFrame(tick)}}
  $('hull').onchange=setup;$('reset').onclick=setup;$('mode').onchange=()=>preset($('mode').value);
  $('addPhase').onclick=()=>append('launch');$('addCoast').onclick=()=>append('coast');
  $('restart').onclick=replay;
  $('play').onclick=()=>{if(index===total)index=0;setPlay(!playing)};
  $('time').oninput=()=>{index=+$('time').value;setPlay(false)};
  for(const type of ['input','change','click'])document.addEventListener(type,wake);
  $('fleet').innerHTML=SHIPS.map(ship=>{
    const stock=flightLab.stock(ship), results=flightLab.compare(ship,stock,'launch');
    const n=results.frames.findIndex(f=>f.speed>=100);
    return '<tr><td>'+ship.name+'<span style="display:block;color:#9fb2cb;font-size:12px">'+ship.archetype+'</span></td><td>'+stock.mass.toFixed(2)+'</td><td>'+stock.topSpeed.toFixed(0)+'</td><td>'+(n<0?'—':(n/120).toFixed(2))+'</td><td>'+results.metrics[1].replace(' s','')+'</td><td>'+results.metrics[4].replace(' px/s','')+'</td></tr>';
  }).join('');
  preset($('mode').value==='custom'?'reverse':$('mode').value);setup();wake();
})();

(()=>{
  const $=id=>document.getElementById(id), cv=$("shotSky"), ctx=cv.getContext("2d");
  const defs=[["speed","Muzzle · px/s",60,600,5,150],["life","Base life · s",.15,4,.05,1],
    ["drift","Ship drift · px/s",-400,400,5,120],["angle","Fire angle · °",-180,180,5,0],
    ["inherit","Inheritance",0,1,.05,1],["drag","Shot drag / s",0,3,.05,0],
    ["gravity","Well bend",0,800,10,180],["c","c · px/s",250,1000,25,500]];
  let p={};
  function draw(){
    const v={...p,fixedRange:$("shotFixed").checked!==false,relativistic:$("shotRel").checked!==false};
    const r=labProjectile(v), ref=labProjectile({...v,drift:0,gravity:0,drag:0});
    const all=[...r.points,...ref.points,r.well], xs=all.map(q=>q.x),ys=all.map(q=>q.y);
    const x0=Math.min(...xs,-30),x1=Math.max(...xs,30),y0=Math.min(...ys,-100),y1=Math.max(...ys,100);
    const scale=Math.min(1080/(x1-x0),350/(y1-y0)), X=x=>60+(x-x0)*scale,Y=y=>45+(y-y0)*scale;
    ctx.clearRect(0,0,1200,440);
    ctx.strokeStyle="#46356c";ctx.beginPath();ctx.arc(X(r.well.x),Y(r.well.y),150*scale,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle="#bb98ff";ctx.beginPath();ctx.arc(X(r.well.x),Y(r.well.y),6,0,Math.PI*2);ctx.fill();
    for(const [data,color] of [[ref,"#9fb2cb"],[r,"#61ead6"]]){
      ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();data.points.forEach((q,i)=>i?ctx.lineTo(X(q.x),Y(q.y)):ctx.moveTo(X(q.x),Y(q.y)));ctx.stroke();
      const end=data.points.at(-1);ctx.fillStyle=color;ctx.beginPath();ctx.arc(X(end.x),Y(end.y),5,0,Math.PI*2);ctx.fill();
    }
    $("shotRead").textContent="Muzzle "+r.muzzle.toFixed(1)+" px/s  ·  World launch "+r.launch.toFixed(1)+" px/s  ·  Life "+r.life.toFixed(2)+" s  ·  Travel "+r.distance.toFixed(1)+" px  ·  Displacement "+r.range.toFixed(1)+" px  ·  Final "+r.finalSpeed.toFixed(1)+" px/s";
  }
  function setup(){
    $("shotControls").replaceChildren();
    for(const [key,label,min,max,step,value] of defs){
      p[key]=value;const box=document.createElement("div");box.innerHTML='<label>'+label+'<output>'+value+'</output></label><input aria-label="'+label+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'">';
      const slider=box.querySelector("input");slider.oninput=()=>{p[key]=+slider.value;box.querySelector("output").value=slider.value;draw();};$("shotControls").append(box);
    }
    $("shotFixed").checked=true;$("shotRel").checked=true;draw();
  }
  $("shotReset").onclick=setup;$("shotFixed").onchange=$("shotRel").onchange=draw;setup();
})();
