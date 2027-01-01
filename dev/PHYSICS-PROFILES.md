# NOVA Physics 2.0 fleet profiles (balance 258)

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
