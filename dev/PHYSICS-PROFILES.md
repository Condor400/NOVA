# NOVA Physics 2.0 fleet profiles (balance 257)

Each existing ship has an archetype, base mass, propulsion stats and directional sail profile in data/config/ships.js. IDs, weapons, rotation stats, slots, unlocks and progression classes remain unchanged.

Flight fields override the shared stat base before fitted-part, boon, mastery and temporary modifiers. Power is an independently configurable stat. Velocity Core explicitly adds cruise speed and power together; Ion Engine increases thrust only. Glide upgrades change drag without changing power. A cruise target is a rated speed; a hull with insufficient power or high drag may settle below it.

Fuel efficiency divides full-burn tank consumption. The existing cruise and refill rules remain in place. Brake saving scales with how directly thrust opposes drift. Brake recovery uses the energy removed by the engine impulse, excluding passive drag, and cannot refund more than the substep consumed. Stellar overspeed recovery retains its separate budget.

The Physics Lab compares standard fittings and rated cruise speeds, and provides a 0–100 benchmark across all hulls. It assumes instant heading changes at phase boundaries. Use the in-game Test Flight to evaluate turning and touch controls.

Tests from the repository root:

- node tests/physics.cjs
- node tests/gravity.cjs
- node tests/lab.cjs

These are headless checks; balance and actual rendering performance require device playtests.
