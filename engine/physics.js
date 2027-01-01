"use strict";
// NOVA Physics 2.0. Force and momentum use game units. Angles start at north.
// Hull power is independent of drag. Existing hulls use a fixed reference speed.
function shipPower(st, h = hullNow()) {
  return st.power ?? h.power ?? st.thrust * PHYS.powerSpeed;
}

function sailForce(along, speed, h = hullNow()) {
  const w = h.sail || PHYS.profiles[h.hull] || PHYS.profiles.standard;
  const push = w.push ?? 1, turn = w.turn ?? push;
  if (!speed) return push;
  const cos = clamp(along / speed, -1, 1);
  const end = cos >= 0 ? push : (w.reverse ?? turn);
  const scale = turn + (end - turn) * cos * cos;
  return push + (scale - push) * Math.min(1, speed / Math.max(1, w.blend ?? PHYS.blend));
}

// Kinetic energy in game units: stable form of (gamma-1) m c².
function kineticEnergy(speed, mass, c = PHYS.c) {
  const v = Math.min(Math.abs(speed), .995*c);
  const g = 1 / Math.sqrt(1 - (v/c)**2);
  return mass * v*v * g*g / (g+1);
}

// Exact mechanical work of an impulse after passive drag. Split at the
// minimum momentum along the thrust axis, so zero crossing never earns
// recovery on the acceleration into the new direction.
function energyQuote(q, p2, alongP, impulse, m, st, draft) {
  if (!(impulse>0)) { q.removed=q.work=q.draw=q.recovered=0; return q; }
  const E = PHYS.energy, c2 = PHYS.c * PHYS.c, m2 = m*m;
  const braking = Math.min(impulse, Math.max(0, -alongP));
  const pMin = Math.max(0, p2 + braking*(2*alongP+braking));
  const pEnd = Math.max(0, p2 + impulse*(2*alongP+impulse));
  const n0 = Math.sqrt(m2+p2/c2), nMin = Math.sqrt(m2+pMin/c2), nEnd = Math.sqrt(m2+pEnd/c2);
  q.removed = Math.max(0, (p2-pMin)/(n0+nMin));
  q.work = Math.max(0,(pEnd-pMin)/(nEnd+nMin));
  const efficiency = clamp(E.driveEfficiency*(st.fuelEfficiency ?? 1), .05, E.maxEfficiency);
  const cost = E.forceCost * (impulse - braking * clamp(st.brakeSave ?? FUEL.brakeSave,0,.9));
  // Draft reduces propulsion overhead; delivered positive mechanical work
  // always costs at least its energy, even for the most efficient hull.
  q.draw = (q.work + cost*(draft ? DRAFT.burn : 1))/efficiency;
  q.recovered = q.removed * clamp(st.regen ?? PHYS.regen,0,1);
  return q;
}

// Allocate onboard reactor energy plus reserve to the requested impulse.
// A bounded solve is only used when the reserve cannot cover demand.
function energyImpulse(s, st, m, px, py, hx, hy, force, dt) {
  const E=PHYS.energy, unit=PHYS.regenRef, cap=st.fuel*unit;
  const before=clamp(Number.isFinite(s.fuel)?s.fuel:st.fuel,0,st.fuel)*unit;
  const load=clamp(force/Math.max(1,st.thrust),0,1);
  const reactor=st.fuelRegen*(E.reactorIdle+(E.reactorLoaded-E.reactorIdle)*load)*unit*dt;
  const p2=px*px+py*py, alongP=hx*px+hy*py;
  let impulse=force*dt;
  const q=s.energyStep || (s.energyStep={});
  const draft=s.draft>0;
  energyQuote(q,p2,alongP,impulse,m,st,draft);
  const limited=q.draw > before+reactor+q.recovered+1e-9;
  if(limited){
    let low=0, high=impulse;
    for(let i=0;i<12;i++){
      const mid=(low+high)*.5;
      energyQuote(q,p2,alongP,mid,m,st,draft);
      if(q.draw<=before+reactor+q.recovered)low=mid;
      else high=mid;
    }
    impulse=low;
    energyQuote(q,p2,alongP,impulse,m,st,draft);
  }
  const raw=before+reactor+q.recovered-q.draw;
  const after=clamp(raw,0,cap);
  const wasDry=!!s.dry;
  if(limited || (force>0 && after<=1e-7))s.dry=true;
  if(s.dry && after>=cap*FUEL.restart)s.dry=false;
  s.fuel=after/unit;
  s.burnStep=q.draw/unit;
  s.energyRecover=q.recovered/dt;
  const enteredDry=!wasDry && !!s.dry;
  statFuel(q.draw/unit,s.dry?dt:0,enteredDry);
  if(enteredDry)beep(180,.09);
  // Telemetry is optional and only sampled by the Lab. No per-step allocations.
  if(s.forceTrace){
    const t=s.forceTrace;
    t.draw=q.draw/dt; t.reactor=reactor/dt; t.recovered=q.recovered/dt;
    t.work=q.work/dt; t.brakeWork=q.removed/dt; t.spill=Math.max(0,raw-cap)/dt;
    t.reservePower=(after-before)/dt; t.load=load*100; t.limited=limited?1:0;
    t.efficiency=clamp(E.driveEfficiency*(st.fuelEfficiency ?? 1),.05,E.maxEfficiency)*100;
  }
  return impulse;
}

// Integrate one short step. Only engine work against drift earns recovery.
// The old stellar refund remains in steer() only for the legacy mode.
function physicsMove(s, st, throttle, dt, h = hullNow(), m = massOf(h)) {
  const c = PHYS.c, top = st.topSpeed, energy = PHYS.energy?.on;
  if(energy && s.dry)throttle=Math.min(throttle,FUEL.cruise);
  let v = Math.hypot(s.vx, s.vy);
  if (v > .995*c) {
    s.vx *= .995*c/v; s.vy *= .995*c/v;
    v = .995*c;
  }
  const gm = m / Math.sqrt(1 - (v/c)**2);
  const coast = throttle > 0 ? 1 : Math.max(0, 1 + st.coastBrake);
  const k = (h.glideDrag ?? st.drag) / CFG.stats.drag.base;
  // Carry assisted speed independently of the normal glide stat.
  const cruise = Math.min(v, top), extra = v - cruise;
  const resistance = (PHYS.dragLin + PHYS.dragQuad * cruise) * cruise * k +
    extra * PHYS.overDrag;
  const drag = resistance * coast * (extra && s.over > 0 ? (s.overDrag ?? 1) : 1);
  const remaining = v ? Math.max(0, gm - drag * dt / v) : gm;
  let px = remaining * s.vx, py = remaining * s.vy;
  // Optional lab telemetry, before cruise limiting. No allocations during normal play.
  const trace = s.forceTrace;
  if (trace) {
    trace.dx = v ? -drag*s.vx/v : 0;
    trace.dy = v ? -drag*s.vy/v : 0;
    trace.tx = trace.ty = 0;
  }
  const hx = Math.sin(s.a), hy = -Math.cos(s.a);
  const along = hx*s.vx + hy*s.vy;
  let force=0;
  if (throttle > 0) {
    force = st.thrust * throttle * sailForce(along, v, h);
    if (along > 0) {
      force = Math.min(force, shipPower(st, h) / along);
      const fade = clamp((top-v)/(PHYS.taper*top), 0, 1);
      const hold = drag * (v / along) * Math.max(0, 1 - extra/top);
      force = Math.min(force, hold + Math.max(0, force-hold)*fade);
    }
  }
  let impulse=force*dt;
  if (energy) {
    const actual=energyImpulse(s,st,m,px,py,hx,hy,force,dt);
    if(impulse>0)throttle*=actual/impulse;
    impulse=actual;
  } else if (along < 0 && !s.starEnergy && throttle > FUEL.cruise && v >= FUEL.brakeMinSpeed) {
    const opp = -along * remaining, used = Math.min(opp, impulse);
    const p2 = px*px + py*py, removed = used*(2*opp-used);
    const work = removed / (Math.sqrt(m*m+p2/(c*c)) + Math.sqrt(m*m+(p2-removed)/(c*c)));
    const refund = Math.min(s.burnStep || 0, (st.regen ?? PHYS.regen) * work / PHYS.regenRef);
    s.fuel = Math.min(st.fuel, s.fuel + refund);
    if (refund) statFuel(-refund, 0, false);
  }
  if(trace){
    trace.tx=hx*impulse/dt; trace.ty=hy*impulse/dt;
    trace.force=impulse/dt;
    trace.kinetic=kineticEnergy(v,m);
    const p0=gm*v, p1=remaining*v;
    trace.dragLoss=(p0*p0-p1*p1)/(Math.sqrt(m*m+(p0/c)**2)+Math.sqrt(m*m+(p1/c)**2))/dt;
    trace.governorLoss=trace.overspeedLoss=0;
    trace.powerUse=energy?100*trace.work/Math.max(1,shipPower(st,h)):0;
    trace.dry=s.dry?1:0;
  }
  px += hx*impulse; py += hy*impulse;
  const n = Math.sqrt(m*m + (px*px+py*py)/(c*c));
  s.vx = px/n; s.vy = py/n;
  if (throttle > 0) {
    const cap = Math.max(v, top), speed = Math.hypot(s.vx,s.vy);
    if (speed > cap) {
      if(trace)trace.governorLoss=(kineticEnergy(speed,m)-kineticEnergy(cap,m))/dt;
      s.vx *= cap/speed; s.vy *= cap/speed;
    }
  }
  return throttle;
}

// Subdivide long frames without repeating AI, spawning, sound or rendering.
function flightStep(s, st, want, dt, h = hullNow(), mass = massOf(h)) {
  if (!(dt>0)) return 0;
  const count = Math.max(1, Math.ceil(dt * PHYS.hz - 1e-8)), step = dt/count;
  let throttle = 0, dx = 0, dy = 0;
  for (let i=0; i<count; i++) {
    throttle = PHYS.energy?.on ? want : fuelThrottle(s, want, step, st);
    throttle = physicsMove(s, st, throttle, step, h, mass);
    // The event grants the boost; bleed it off continuously above cruise.
    // A later gravity pull or collision can still contribute its own velocity.
    if (s.over > 0) {
      s.overHold = Math.max(0, (s.overHold || 0) - step);
      const speed = Math.hypot(s.vx, s.vy), extra = Math.max(0, speed - st.topSpeed);
      const loss = s.overHold > 0 ? 0 : Math.min(extra, s.over, (s.overDecay || 0) * step);
      if (loss > 0) {
        if(s.forceTrace)s.forceTrace.overspeedLoss=(kineticEnergy(speed,mass)-kineticEnergy(speed-loss,mass))/step;
        s.vx *= (speed-loss)/speed; s.vy *= (speed-loss)/speed;
      }
      s.over = Math.max(0, Math.min(extra-loss, s.over-loss));
    }
    dx += s.vx*step; dy += s.vy*step;
  }
  s.x = wrapX(s.x+dx); s.y = wrapY(s.y+dy);
  return throttle;
}

// Finite fields keep their authored reach and falloff. Soften the direction
// inside the core and use direct coordinates (no pull across a wrap seam).
function gravitySample(source, x, y, radius, exponent = 1, soft = 1) {
  const dx = source.x-x, dy = source.y-y, d = Math.hypot(dx,dy);
  const inv = 1 / Math.max(0.01, soft, d);
  const edge = d < radius ? 1-d/radius : 0;
  return {d, ux:dx*inv, uy:dy*inv, f:exponent === 1 ? edge : edge ? edge**exponent : 0};
}

// Apply an acceleration impulse in world coordinates. An event may limit
// additional speed, but it cannot confiscate momentum granted by another event.
function velocityKick(o, dx, dy, limit = Infinity) {
  const before = Math.hypot(o.vx, o.vy);
  o.vx += dx; o.vy += dy;
  const speed = Math.hypot(o.vx, o.vy), cap = Math.max(before, limit);
  if (speed > cap) { o.vx *= cap/speed; o.vy *= cap/speed; }
  return Math.min(speed, cap);
}

// A bounded radial/swirl acceleration; mass cancels for gravitational fields.
function fieldKick(o, g, strength, dt, swirl = 0, radial = 1, limit = Infinity) {
  if (!g.f || !strength) return Math.hypot(o.vx, o.vy);
  const k = strength * g.f * dt;
  return velocityKick(o, (g.ux*radial + g.uy*swirl)*k, (g.uy*radial - g.ux*swirl)*k, limit);
}

// Two equal-mass wells, with a small barycentric component to retain the
// act's broad attraction. Equal contributions never double the peak strength.
function binaryGravity(v, o, radius, split = .65, soft = 20) {
  const center = gravitySample(v, o.x, o.y, radius, 1, soft);
  const a = gravitySample(v.s[0], o.x, o.y, radius, 1, soft);
  const b = gravitySample(v.s[1], o.x, o.y, radius, 1, soft);
  return { ux: (1-split)*center.ux*center.f + split*.5*(a.ux*a.f+b.ux*b.f),
    uy: (1-split)*center.uy*center.f + split*.5*(a.uy*a.f+b.uy*b.f), f: 1 };
}

// Register a boost from measured speed gain. Keep existing overspeed if
// another source already awarded a larger boost.
function grantOverspeed(o, top, before, limit, drag, decay, hold, slung = false) {
  const speed = Math.hypot(o.vx,o.vy);
  const gain = Math.max(0, Math.min(speed,limit)-Math.max(top,before));
  if (!(gain > 0)) return 0;
  const over = Math.min(speed,limit)-top;
  if (over >= (o.over || 0)) {
    o.over = over; o.overDrag = drag; o.overDecay = decay; o.overHold = hold;
  }
  if (slung) o.slung = 1;
  return gain;
}

function rotateVelocity(q, angle) {
  if (!angle) return;
  const x=q.vx, y=q.vy, c=Math.cos(angle), s=Math.sin(angle);
  q.vx=x*c-y*s; q.vy=x*s+y*c;
}

// Only the transverse component bends a shot. A rotation preserves its speed
// even during close approaches where a large radial impulse could reverse it.
function gravityBend(q, ux, uy, impulse) {
  const vx = q.vx, vy = q.vy, v2 = vx*vx + vy*vy;
  if (!v2 || !impulse) return;
  const angle = clamp((vx*uy-vy*ux)*impulse/v2, -0.5, 0.5);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  q.vx = vx*cos - vy*sin; q.vy = vy*cos + vx*sin;
}

// Keep at least a quarter of muzzle speed as separation along the nose.
// Reverse shots can still drift forward in world space on a fast flyby.
function shotInheritance(w, C, along, speed) {
  const share = clamp(C?.inherit ?? w.inherit ?? PHYS.projectiles.inherit, 0, 1);
  return along > 0 ? Math.max(share, 1 - 0.75*speed/along) : share;
}

// Gun projectiles use a moving muzzle frame, with an optional relativistic
// velocity composition. Ability and enemy launch scripts keep their own speeds.
function projectileMuzzle(st, w, C) {
  const speed = st.shotSpeed * (w.speedMul || 1) * (C?.speedMul || 1);
  return PHYS.projectiles.relativistic ? Math.min(speed, PHYS.c * .995) : speed;
}
function projectileVelocity(s, hx, hy, speed, w, C) {
  const share = shotInheritance(w,C,hx*s.vx+hy*s.vy,speed);
  let x=s.vx*share, y=s.vy*share;
  const c=PHYS.c, cap=c*.995, u=Math.hypot(x,y);
  if (!PHYS.projectiles.relativistic) return {vx:x+hx*speed,vy:y+hy*speed};
  if(u>cap){x*=cap/u;y*=cap/u;}
  const u2=x*x+y*y, dot=speed*(hx*x+hy*y), invGamma=Math.sqrt(1-u2/(c*c));
  const den=1+dot/(c*c), k=1+dot/(c*c*(1+invGamma));
  let vx=(k*x+invGamma*hx*speed)/den, vy=(k*y+invGamma*hy*speed)/den;
  const v=Math.hypot(vx,vy);
  if(v>cap){vx*=cap/v;vy*=cap/v;}
  return {vx,vy};
}
function projectileLife(st,w,C,speed) {
  const lifeMul=(w.lifeMul||1)*(C?.lifeMul||1);
  const nominal=PHYS.projectiles.fixedRange
    ? st.shotRange*(w.speedMul||1)*(C?.speedMul||1)*lifeMul/speed
    : st.shotLife*lifeMul;
  return Math.min(PHYS.maxShotLife,C?.maxLife??w.maxLife??PHYS.maxShotLife,nominal);
}
// Exact linear resistance integration. No drag by default (vacuum).
// The gun's drag multiplier is a launch snapshot; global settings affect live shots.
function projectileTravel(s,dt) {
  const drag=s.g ? Math.max(0,PHYS.projectiles.drag*(s.dragMul??1)) : 0;
  if(!drag)return dt;
  return -Math.expm1(-drag*dt)/drag;
}

// Weapon demand shares the propulsion reserve. This is an authored energy
// price, not projectile mass: regular bolts may represent energy or matter.
// Quote in game energy units; debit once per whole volley, never per preview.
function weaponEnergyEnabled() {
  return PHYS.on && PHYS.energy?.on && PHYS.energy.weapons?.on;
}
function weaponEnergyCost(st,w,C,count=1,overdrive=false) {
  if(!weaponEnergyEnabled())return 0;
  const E=PHYS.energy.weapons;
  const speed=projectileMuzzle(st,w,C)/STAT_DEFS.shotSpeed.base;
  const damage=Math.max(1,st.damage+(C?(C.dmg|0)+(st.boltDamage||0):0));
  const scale=(1+E.speedWeight*(speed*speed-1))*(1+E.damageWeight*(damage-1));
  return Math.max(0,(C?E.boltCost:E.roundCost)*count*scale*Math.max(0,(C||w).energyMul??1)*(C&&overdrive?E.overdriveMul:1));
}
// Returns energy actually spent, or -1 on denial. No gameplay/stat/UI side
// effects beyond the reserve; also used by the offline test Lab.
function spendWeaponEnergy(s,st,w,C,count=1,overdrive=false) {
  const cost=weaponEnergyCost(st,w,C,count,overdrive);
  if(!cost)return 0;
  const unit=PHYS.regenRef, cap=st.fuel, before=clamp(Number.isFinite(s.fuel)?s.fuel:cap,0,cap);
  const floor=cap*PHYS.energy.weapons.reserveFloor;
  if(before-floor+1e-10<cost/unit)return -1;
  s.fuel=Math.max(floor,before-cost/unit);
  return cost;
}

// Combat abilities use the same reserve as the gun and drive. An explicit
// cost opts a custom ability in; ally, decoy and beacon types are excluded.
function abilityEnergyEnabled(A) {
  return !!(PHYS.on && PHYS.energy?.on && PHYS.energy.abilities?.on && A &&
    !["wing","beacon","decoy"].includes(A.type) &&
    (Object.prototype.hasOwnProperty.call(PHYS.energy.abilities.costs,A.id) || Number.isFinite(A.energyCost)));
}
function abilityEnergyCost(A) {
  return abilityEnergyEnabled(A) ? Math.max(0,PHYS.energy.abilities.costs[A.id]??A.energyCost) : 0;
}
function abilityEnergyAvailable(s,st) {
  return Math.max(0,Math.min(s.fuel,st.fuel)-st.fuel*PHYS.energy.abilities.reserveFloor)*PHYS.regenRef;
}
function abilityEnergyAffordable(s,st,A) {
  return !abilityEnergyEnabled(A) || !!s && abilityEnergyAvailable(s,st)+1e-7>=abilityEnergyCost(A);
}
function spendAbilityEnergy(s,st,A) {
  if(!abilityEnergyEnabled(A))return 0;
  if(!abilityEnergyAffordable(s,st,A))return -1;
  const cost=abilityEnergyCost(A);
  if(cost>0)s.fuel=Math.max(st.fuel*PHYS.energy.abilities.reserveFloor,Math.min(s.fuel,st.fuel)-cost/PHYS.regenRef);
  return cost;
}
