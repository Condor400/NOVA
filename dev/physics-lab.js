"use strict";
(() => {
  const $=id=>document.getElementById(id), sky=$('sky').getContext('2d'), graph=$('plot').getContext('2d');
  sky.scale(2,2);graph.scale(2,2);
  const colors=['#9fb2cb','#61ead6'], names=['Launch to 95%','Stop','Fuel to stop','Reverse to 95%','Coast after 1 s'];
  const fields=[
    ['mass','Mass',.5,3,.05],['thrust','Thrust',50,400,5],['power','Power',3000,50000,500],
    ['topSpeed','Cruise · px/s',60,300,5],['drag','Drag',0,1,.01],['coastBrake','Coast brake',-1,2,.05],
    ['turn','Lateral ×',.5,2.5,.05],['reverse','Reverse ×',.5,3,.05],['gravity','Field · px/s²',0,500,5]];
  let h,base,p,runs,index=0,playing=true,start=0,dirty=true,rows;
  SHIPS.forEach((ship,i)=>$('hull').add(new Option(ship.name,i)));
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
        if(key==='gravity') $('mode').value='well';
        dirty=true;
      };
      $('params').append(box);
    }
    replay();
  }
  function replay(){dirty=true;index=0;setPlay(true)}
  function setPlay(on){playing=on;start=performance.now()-index*1000/120;$('play').textContent=on?'Pause':index===480?'Replay':'Play'}
  function refresh(){
    runs=[base,p].map(settings=>flightLab.compare(h,settings,$('mode').value));
    $('results').innerHTML=names.map((name,i)=>'<tr><td>'+name+'</td><td>'+runs[0].metrics[i]+'</td><td>'+runs[1].metrics[i]+'</td></tr>').join('');
    $('note').textContent='Power stays fixed as thrust changes. Each tune uses its own cruise target. Field strength applies only to the flyby.';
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
    $('read').textContent=(index/120).toFixed(2)+' s　'+f.speed.toFixed(1)+' px/s　'+f.acc.toFixed(1)+' px/s²　Fuel '+f.fuel.toFixed(2)+' s';
    sky.clearRect(0,0,600,300);
    for(let x=0;x<600;x+=25)for(let y=0;y<300;y+=25){sky.fillStyle='#24374e';sky.fillRect(x,y,2,2)}
    if($('mode').value==='well'){
      for(const r of [160,90,40,12]){
        sky.beginPath();sky.arc(300,150,r,0,Math.PI*2);sky.strokeStyle='#8561ce';sky.lineWidth=1;sky.stroke();sky.fillStyle='#8862ef20';sky.fill();
      }
    }
    const values=runs.flatMap(r=>r.frames.map(v=>v[metric]));
    const hi=Math.ceil(Math.max(1,...values)),lo=Math.floor(Math.min(0,...values));
    const X=i=>53+530*i/480,Y=n=>122-104*(n-lo)/(hi-lo);
    graph.clearRect(0,0,600,150);graph.fillStyle='#aec3df';graph.font='15px monospace';
    for(const n of new Set([hi,lo,0])){
      line(graph,53,Y(n),583,Y(n),'#35425c');graph.fillText(n,5,Y(n)+5)
    }
    for(let i=0;i<=4;i++)graph.fillText(i+'s',X(i*120)-9,144);
    runs.forEach(({frames},j)=>{
      for(const c of [sky,graph]){
        c.beginPath();c.setLineDash(j?[]:[5,5]);c.strokeStyle=colors[j];c.lineWidth=j?2:1.5;
        frames.forEach((v,i)=>{
          if(c===graph)c.lineTo(X(i),Y(v[metric]));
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
      index=clamp(Math.round((now-start)*.12),0,480);
      if(index===480)setPlay(false);
    }
    paint();
    if(playing)requestAnimationFrame(tick);
    else active=false;
  }
  let active=false;
  function wake(){if(!active){active=true;requestAnimationFrame(tick)}}
  $('hull').onchange=setup;$('reset').onclick=setup;$('mode').onchange=replay;
  $('restart').onclick=replay;
  $('play').onclick=()=>{if(index===480)index=0;setPlay(!playing)};
  $('time').oninput=()=>{index=+$('time').value;setPlay(false)};
  for(const type of ['input','change','click'])document.addEventListener(type,wake);
  setup();wake();
})();
