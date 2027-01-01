# NOVA Physics 2.0 fleet profiles (balance 259)

Each existing ship has an archetype, base mass, propulsion stats and directional sail profile in data/config/ships.js. IDs, weapons, rotation stats, slots, unlocks and progression classes remain unchanged.

Flight fields override the shared stat base before fitted-part, boon, mastery and temporary modifiers. Power is an independently configurable stat. Velocity Core explicitly adds cruise speed and power together; Ion Engine increases thrust only. Glide upgrades change drag without changing power. A cruise target is a rated speed; a hull with insufficient power or high drag may settle below it.

The energy model retains existing reserve and upgrade fields: fuel is capacity, fuelRegen is reactor rating, and fuelEfficiency scales conversion efficiency. Engine demand is positive mechanical work plus force overhead, divided by efficiency. Brake save reduces only the opposing impulse overhead; regenerative braking recovers a fraction of engine-removed kinetic energy and stops at the minimum momentum along the thrust axis. Passive drag and automatic overspeed decay never earn recovery. Stellar and gravitational boosts can be recovered through actual braking, without a separate stellar refund. The reactor supplies power continuously, with lower output under load, and surplus charges the reserve. At depletion a budget-limited impulse and the existing cruise/restart hysteresis prevent free thrust. Energy units are game units, not joules. PHYS.energy contains provisional tuning constants. The legacy fuel path remains available with PHYS.energy.on=false.

The Lab exposes reactor input, reserve, delivered throttle, energy draw, mechanical work, recovery, losses and energy balance over custom sequences, with adjustable starting reserve and stage throttle.

The Physics Lab compares standard fittings and rated cruise speeds, and provides a 0–100 benchmark across all hulls. It assumes instant heading changes at phase boundaries. Use the in-game Test Flight to evaluate turning and touch controls.

Tests from the repository root:

- node tests/physics.cjs
- node tests/gravity.cjs
- node tests/lab.cjs

These are headless checks; balance and actual rendering performance require device playtests.

## Projectile motion and tuning (259)

Normal guns and signature bolts share the same moving-muzzle launch calculation. Relativistic velocity addition is enabled by default and uses the simulation c. Gun shots do not exceed 0.995c at launch. Existing enemy and ability launches retain their authored speeds. Both sides retain the existing speed-preserving gravity bend, with a global bend multiplier; optional linear drag applies only to gun projectiles. Default drag is zero. The default fixed-range mode preserves the old range budget based on base muzzle speed; turning off fixed range lets shotLife set seconds directly. Signature edge extension remains a separate legacy rule. Collision substeps use measured in-flight velocity rather than the equipped gun's estimated maximum.

Enable Settings > Developer Menu, then Developer > PHYS. DRIVE, SAIL and TANK edit selected hull raw flight bases; WORLD, POWER, FIELD and SHOTS edit global simulation settings. Existing TUNE > gun pages expose speed/life scaling, homing, gravity resistance and the MOT/BMOT pages for normal and charged shot inheritance, drag multiplier and lifetime cap. Edits use existing localStorage tuning diffs, are marked on run records, and can be copied or reset. Global physics changes take effect at the next simulation step; launch-only gun settings affect newly fired projectiles. The standalone Lab also includes an independent projectile preview. Per-event field shapes and authored enemy and ability speed values remain in their config files.

Additional headless checks: node tests/tune-physics.cjs.
