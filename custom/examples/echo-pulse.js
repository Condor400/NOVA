"use strict";
/* NOVA custom ability: ECHO PULSE (an example; copy it to start your own)
   Files in custom/abilities/ are loaded by NOVA.js and NOVA-dev.js after the
   game, so they can use any game function. This folder (custom/examples/) is
   not loaded. In NOVA-assets.js, ABILITIES > NEW ABILITY starts from this file.

   addAbility({...}) takes:
     id        unique, lowercase (saves and run stats use it)
     name      shown in the menus; label: the button's short name
     desc      one line; help: the How to Play text
     art       7 rows of 7 for the button: W white, C cyan accent, . empty
     sound     a name from data/sounds.js, played when it fires
     cooldown  seconds; leave it out and it uses charges like Nova Pulse
     ships     ship ids that get it, on button slot 0 or 1 (default 1)
     use(A)    fires it. A is this object, with your numbers on it.
               Return false when it can't fire (nothing is spent), or an
               effect { update(dt), draw(p) } that runs every frame until
               update returns false.
   Handy game functions: startMiniNova(A, x, y) (a blast ring that breaks meteors
   and destroys raiders: A needs radius, secs, push, bossDamage), pixRing(x, y, r,
   color, dots), ship (x, y, angle), rocks, raiders, boss, playSound(name). */
addAbility({
  id: "echo", name: "ECHO PULSE", label: "ECHO",
  desc: "THREE NOVA RINGS, EACH WIDER THAN THE LAST",
  help: "YOUR FRAME RINGS LIKE A BELL: THREE SHOCKWAVES BURST FROM IT ONE AFTER ANOTHER, EACH ONE WIDER, BREAKING METEORS AND DESTROYING RAIDERS.",
  art: ["...W...", "..C.C..", ".C.W.C.", "W.WWW.W", ".C.W.C.", "..C.C..", "...W..."],
  sound: "novaPull",
  cooldown: 14,
  ships: [],                       // e.g. ["hull_arrow"] puts it on Nova Prime's second button
  slot: 1,
  // the three rings: when (s after firing) and how big
  rings: [{ at: 0, radius: 40 }, { at: 0.35, radius: 70 }, { at: 0.7, radius: 100 }],
  secs: 0.4, push: 40, bossDamage: 1,

  use(A) {
    if (!ship || !ship.alive) return false;
    let t = 0, next = 0;
    return {
      update(dt) {
        t += dt;
        while (next < A.rings.length && t >= A.rings[next].at) {
          const r = A.rings[next++];
          startMiniNova({ id: A.id, radius: r.radius, secs: A.secs, push: A.push, bossDamage: A.bossDamage }, ship.x, ship.y);
        }
        return next < A.rings.length;    // done once the last ring is out (the game draws the rings)
      },
      draw(p) {
        if (Math.floor(t * 20) % 2) pixRing(ship.x, ship.y, 6, "#ffffff", 16);   // the frame glows while it rings
      },
    };
  },
});
