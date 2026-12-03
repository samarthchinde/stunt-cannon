# Submission Sheet — Stunt Cannon (v1.0.0)

- **Title**: Stunt Cannon
- **Short Description**: Launch Stunty from a giant cannon, bounce off trampolines, balloons, and TNT barrels, and fly as far as you can across 4 colorful worlds!
- **How to Play**: Tap once to lock your launch angle, tap again to lock your power (hit the green PERFECT zone for +15% power!), and tap mid-air to fire your rocket boost. Collect coins to upgrade your cannon, suit, and unlock 12 wild hats!
- **Controls**:
  - **Mouse / Touch**: Tap anywhere to lock aim, lock power, and boost in flight.
  - **Keyboard**: `Space` / `Enter` = Tap, `Esc` / `P` = Pause, `M` = Mute.
- **Tags**: `arcade`, `physics`, `launcher`

## QA Checklist
- [x] Portrait 1080x1920 (`FIT` + `CENTER_BOTH`) + desktop landscape support
- [x] Unified `InputRouter` with >= 96x96 logical hit targets
- [x] Custom deterministic 60 Hz fixed-timestep physics
- [x] 4 Biomes (Sunny Meadow, Desert Dunes, Candy Land, Moon Base)
- [x] 6 Upgrades (8 levels each) + 12 Hats/Suits + 3 Daily Missions
- [x] Procedural WebAudio `SoundKit` + dynamic 4-biome music
- [x] Platform adapters (`none`, `poki`, `crazygames`) with ad state machine & adblock fallback
- [x] Automated bot balance, unit tests, and Playwright acceptance tests passing

