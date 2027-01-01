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

// Integrate one short step. Only engine work against drift can earn a refund.
// Star overspeed has its own recovery budget in steer().
function physicsMove(s, st, throttle, dt, h = hullNow(), m = massOf(h)) {
  const c = PHYS.c, top = st.topSpeed;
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
  if (throttle > 0) {
    const hx = Math.sin(s.a), hy = -Math.cos(s.a);
    const along = hx*s.vx + hy*s.vy;
    let force = st.thrust * throttle * sailForce(along, v, h);
    if (along > 0) {
      force = Math.min(force, shipPower(st, h) / along);
      // Ease the radial component into rated speed. Never erase external speed.
      const fade = clamp((top-v)/(PHYS.taper*top), 0, 1);
      const hold = drag * (v / along) * Math.max(0, 1 - extra/top);
      force = Math.min(force, hold + Math.max(0, force-hold)*fade);
    }
    if (trace) { trace.tx = hx*force; trace.ty = hy*force; }
    const impulse = force * dt;
    if (along < 0 && !s.starEnergy && throttle > FUEL.cruise && v >= FUEL.brakeMinSpeed) {
      // Difference of relativistic energies after drag, up to zero nose momentum.
      const opp = -along * remaining, used = Math.min(opp, impulse);
      const p2 = px*px + py*py, removed = used*(2*opp-used);
      const energy = removed / (Math.sqrt(m*m+p2/(c*c)) + Math.sqrt(m*m+(p2-removed)/(c*c)));
      const refund = Math.min(s.burnStep || 0, (st.regen ?? PHYS.regen) * energy / PHYS.regenRef);
      s.fuel = Math.min(st.fuel, s.fuel + refund);
      if (refund) statFuel(-refund, 0, false);
    }
    px += hx*impulse; py += hy*impulse;
  }
  const n = Math.sqrt(m*m + (px*px+py*py)/(c*c));
  s.vx = px/n; s.vy = py/n;
  if (throttle > 0) {
    const cap = Math.max(v, top), speed = Math.hypot(s.vx,s.vy);
    if (speed > cap) { s.vx *= cap/speed; s.vy *= cap/speed; }
  }
}

// Subdivide long frames without repeating AI, spawning, sound or rendering.
function flightStep(s, st, want, dt, h = hullNow(), mass = massOf(h)) {
  const count = Math.max(1, Math.ceil(dt * PHYS.hz - 1e-8)), step = dt/count;
  let throttle = 0, dx = 0, dy = 0;
  for (let i=0; i<count; i++) {
    throttle = fuelThrottle(s, want, step, st);
    physicsMove(s, st, throttle, step, h, mass);
    // The event grants the boost; bleed it off continuously above cruise.
    // A later gravity pull or collision can still contribute its own velocity.
    if (s.over > 0) {
      s.overHold = Math.max(0, (s.overHold || 0) - step);
      const speed = Math.hypot(s.vx, s.vy), extra = Math.max(0, speed - st.topSpeed);
      const loss = s.overHold > 0 ? 0 : Math.min(extra, s.over, (s.overDecay || 0) * step);
      if (loss > 0) { s.vx *= (speed-loss)/speed; s.vy *= (speed-loss)/speed; }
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
  const share = clamp(C?.inherit ?? w.inherit ?? 1, 0, 1);
  return along > 0 ? Math.max(share, 1 - 0.75*speed/along) : share;
}
