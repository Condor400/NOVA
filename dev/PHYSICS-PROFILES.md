# NOVA Physics 2.0 fleet profiles (balance 261)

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

## Shared weapon energy (260)

Normal rounds and signature bolts debit the same reserve after propulsion. Prices are authored energy units per emitted projectile (1,200 round, 4,800 bolt by default) scaled by muzzle-speed squared contribution, damage, and weapon energyMul. Speed inheritance does not affect the price. Multi-round volleys are atomic; failed attempts neither spawn projectiles nor spend energy nor consume signature loading. Overdrive bolts use an adjustable discount and still do not consume stored hits. The default 10% reserve floor applies only to weapons, not propulsion. Existing abilities and ally/orbiter launches are unchanged. A separately tunable capacitor is deferred; signature loading continues to use its hit-based meter. Weapon demand is included in gross reserve draw and additionally recorded in run counters.

PHYS > GUNS exposes the weapon energy model, costs, scaling, minimum flight reserve, Overdrive multiplier and retry time. TUNE > MOT/BMOT exposes each gun's energy price multiplier. The HUD shows NRG %, a reserve floor mark, CHG/REC/USE/LIM/WPN status and a brief amber FIRE warning on denied attempts; legacy fuel mode retains FUEL. The Lab simulates requested weapon volleys at independently adjustable rates during propulsion stages; it reports spend, fired, denied and reserve effects. It does not simulate hit-loading, on-screen caps, combat or Overdrive.


## Weapon energy balance (261)

Base round draw rises from 1,200 to 4,000 EU (3.33x); signature draw from 4,800 to 10,000 EU (2.08x). All existing main gun and signature definitions inherit this rebalance. Prices are calibrated against the latest base reserve of 3 units (54 kEU), higher muzzle speeds and stronger signature bolt damage. Speed/damage scaling, the 10% propulsion protection, and reactor/engine constants are unchanged. Stock full-reserve affordability is checked across all gun/hull combinations. Sustained maneuvering and firing now produces earlier weapon denials; coasting can still support regular fire because the reactor recharges continuously. The Lab and gun tuner display the actual per-volley prices. Abilities, allies and orbiters are not connected to this budget.

## Combat ability energy (262)

Equipped Nova Pulse, Phase Warp, Shard Storm, Photon Lance, Arc Discharge, Comet Drive, Stasis Field and Overdrive now debit the propulsion/gun reserve once on successful activation. Costs are 26/22/28/24/32/30/32/20 kEU respectively. Equipped versions no longer consume bought uses; they require sufficient energy, a 5 s minimum activation gap and the existing busy/target checks. Depot-only heavy copies still consume their purchased item as well as energy. The 10% activation floor protects flight energy; it does not limit propulsion. Decoys, beacons, allies, and orbiters retain their existing resource rules. Existing boss damage caps remain unchanged.

Ability-use rewards for an energy-powered equipped ability restore up to 50% of its activation price instead of adding a use; the reserve caps recovery. Cores still combine in the existing quantities and can wait at full reserve. The launch bay does not sell uses for a full-energy ability. Depot charge services restore energy instead. The HUD shows the kEU price and readiness ring; the Lab shows estimated activation costs by hull but does not yet simulate abilities. The dev PHYS tabs ABIL and COST expose the model toggle, gap, reserve floor, reward fraction and all eight costs. Existing stored uses remain in legacy saves but are not spent while the energy model is enabled. Run saves now persist the reserve (older saves default to a full tank).
