# NEON SWARM

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/nimble-ibis-68/neon-swarm/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/nimble-ibis-68/neon-swarm/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000

A neon space shooter built for the [make.fun best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000): dodge the swarm, chain kills for combo multipliers, grab power-ups, and survive the waves.

## Play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open http://localhost:8080).

- **Move:** mouse or WASD / arrow keys
- **Fire:** hold Space or click (Space toggles auto-fire)
- **Pause:** P or Esc — **Mute:** M

Three enemy kinds — drifters that fall straight, weavers that sine across the screen, shooters that stop and fire back. Kills build a combo multiplier (up to x8); kills made close to your ship pay double. Enemies drop power-ups: **S** spread shot, **H** shield, **R** rapid fire. Three lives; the best score is saved locally.

## Screenshots

| | |
| --- | --- |
| Title screen | Wave 2 in action |
| Wave 5 bullet storm | Game over with final score |

See `screenshots/` (the first by name is the cover).

## Layout

- `game/` — the playable game as static files, no network requests, no build step
- `game/src/` — the source, one job per file: `config.js` (tuning), `random.js` (seeded RNG), `input.js` (keyboard/mouse/touch), `enemies.js` (the three behaviours), `powerups.js`, `world.js` (state machine, spawning, collisions, scoring), `render.js` (all drawing and HUD), `audio.js` (WebAudio bleeps), `shots.js` (screenshot staging), `main.js` (fixed 1/60 loop)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `shots.json` — the four screenshot scenes (`?shot=start|play|wave|end&seed=N`)
- `shot.mjs` — the screenshot and play-test driver (Chrome DevTools Protocol)

## License

MIT — see `LICENSE`.
