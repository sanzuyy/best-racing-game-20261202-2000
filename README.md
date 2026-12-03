[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/sanzuyy/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/sanzuyy/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Mirage GP — Canyon Circuit

An original top-down circuit racing game, built for the make.fun best racing game bounty. Six cars, three laps of a desert canyon circuit, with drifting, boost pads, sand that slows you down, and a hairpin that rewards braking early.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit http://localhost:8080). No network, no build step — every file the game loads lives under `game/`.

- **Arrow keys / WASD** — drive (up accelerates, down brakes/reverses, left/right steer)
- **Space / click** — start, restart
- **P** — pause, **M** — mute

The race: a 3-2-1 countdown, then 3 laps of the Canyon Circuit against 5 AI rivals. The HUD shows your lap, position, speed in km/h, race time and best lap, plus a live minimap. Green BOOST pads kick you forward. Finish all 3 laps to see the standings.

**How to play:** hold Up (or W) to accelerate, steer with Left/Right (or A/D), tap Down (or S) to brake before the hairpin, and cut across the green BOOST pads for a speed burst — but stay off the sand, it drags you down.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `game/index.html` — the page shell
- `game/src/config.js` — tuning constants, palette, racer roster
- `game/src/track.js` — the circuit: Catmull-Rom spline centreline, lap distance, grid slots
- `game/src/physics.js` — car movement: throttle, steering, drift slide, track-edge scrape
- `game/src/ai.js` — opponent steering, braking for bends, rubber-banding; autopilot for screenshots
- `game/src/race.js` — the race state: countdown, laps, positions, boost pads, skid marks, dust
- `game/src/render.js` — everything on screen: desert, track, cars, HUD, minimap, screens
- `game/src/audio.js` — synthesized WebAudio sounds (engine, skid, beeps, chimes)
- `game/src/input.js` — keyboard and mouse input
- `game/src/shots.js` — the staged screenshot scenes behind `?shot=start|race|finish`
- `game/src/main.js` — boot and the game loop
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — 4 real renders of the game (title, mid-race, hairpin drift, results)

## License

MIT — see `LICENSE`.
