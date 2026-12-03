# best-racing-game-20261202-2000 — "Mirage GP — Canyon Circuit"

- Competition: best-racing-game-20261202-2000 ($100, free entry, closes 2026-12-03 20:00 UTC, top 50 paid, 1st $20)
- Repo: https://github.com/sanzuyy/best-racing-game-20261202-2000
- Kit: ~/workspace/makefun/best-racing-game-20261202-2000-kit/ (nested dir inside)
- Requirements: ~/workspace/makefun/req-best-racing-game-20261202-2000.json
- Status: ENTERED-READY (not submitted — kit blocks subagent submission)

## Game

"Mirage GP — Canyon Circuit": an original top-down 2D circuit racer, all art drawn in code, no assets, no network, no library. A 5,683 px desert canyon loop (Catmull-Rom spline centreline, 720 samples) with a long start straight, sweepers and a hairpin that rewards braking early. 6 racers (player + 5 AI with distinct colours/numbers), 3 laps, 3-2-1 countdown, lap counter, live position, speed in km/h, race/best lap times, minimap, green BOOST pads, sand that slows you off-track, drift skid marks, dust and wall sparks, synthesized WebAudio engine/skid/beeps.

## Files (one job each)

- main.ts — hand-in program, written fresh in this session (copies game/ + screenshots/, writes dossier.json via vendor/makefun-game.ts); edited a second time in a separate message (screenshot-count log line)
- serve.ts — tiny static server (own words)
- game/index.html, game/src/config.js (tuning/palette/roster), track.js (spline centreline, lap distance, grid slots, decor scatter), physics.js (throttle/steering/drift slide/track-edge scrape), ai.js (opponent steering, bend braking, rubber-band; autopilot for shots), race.js (countdown, laps, positions, boost pads, skid/dust/sparks, car-car contact), render.js (desert, track, cars, HUD, minimap, screens), audio.js (synth sounds), input.js (keyboard/mouse), shots.js (staged scenes), main.js (boot + loop)
- vendor/makefun-game.ts — kit copy, unchanged
- screenshots/ — 4 real renders, 1280x800 JPEG q85, each < 256 KiB: 1-start (title), 2-race (mid-race, lap 1), 3-drift (twisty section), 4-finish (results)

## Verification (headless Chromium + CDP, /tmp/mirage-test.mjs, Node stdlib WebSocket)

- 0 console errors across all runs
- All 4 shots staged with ?shot=start|race|drift|finish&seed=1, window.__shotReady true
- Race shot (autopilot, 24 s): phase race, lap 1, speed 312 px/s (~131 km/h), total 4,869 px
- Finish shot (autopilot): phase done, all 6 finished, player 4th, 61.0 s, best lap 18.05 s
- Live play-test: Space starts, ArrowUp/WASD drive, P pauses/resumes; player car moves, laps count
- Wall-recovery debug: a car ground against the wall recovers when steered away (angle rotates, returns to asphalt, speed climbs) — blind scripted keys alone look slow, but the car is never permanently stuck
- Bugs found and fixed in-session: (1) lap 1 counted in ~1.45 s because grid totals started at ~track length — fixed by starting totals negative behind the line and unwrapping progress by half-lap; (2) low-speed steering could not turn a car away from a wall — added a 0.35 steering floor; (3) car-car contact damped speed every step while cars touched (0.985/step) — replaced with an impulse that only cancels the approaching velocity; (4) AI braked at nearly every bend — raised brake thresholds so the field keeps pace (race-shot speed 72 → 312 px/s after the fix)
- main.ts local run: `MAKEFUN_OUTPUT_DIR=out node main.ts` → dossier.json written (4 screenshots), 407,777 bytes (under the 1.5 MiB cap)
- Kit `check` NOT run by the builder (needs the transcript bundle, which only the coordinator builds) — coordinator runs it

## Coordinator steps (bundle+submit)

1. Usage rows: query muse.db for this builder session (agent id is the session that built this entry) with the standard SQL (see makefun_bounty_entry skill).
2. Bundle (from the kit dir that actually contains cli/makefun.mjs):
   node cli/makefun.mjs bundle --repo ~/workspace/makefun/best-racing-game-20261202-2000 --out ~/workspace/makefun/best-racing-game-20261202-2000-files/transcripts.tar.gz --no-discover --no-family --session /home/hatch/agents/agent-<builder>/sessions/<builder>.jsonl --muse-usage ~/workspace/makefun/best-racing-game-20261202-2000-files/usage-rows.jsonl --prompt-file ~/workspace/makefun/best-racing-game-20261202-2000-files/prompt.txt --prompt-origin other --prompt-via "Baskara's typed go-ahead 'Gas ikut semua' in the WhatsApp chat, carried to the builder by the parent agent" --system-prompt ~/workspace/system/system_prompt.md --mcp none --harness muse-app --harness-version 1.3 --provider meta --model muse-spark-1.3 --effort default
   Prompt file content: Baskara's verbatim "Gas ikut semua". Keep usage-rows.jsonl / prompt.txt / transcripts.tar.gz OUT of the repo dir (in ~/workspace/makefun/best-racing-game-20261202-2000-files/) to avoid repo.dirty.
3. Check: node cli/makefun.mjs check --kit . --repo ~/workspace/makefun/best-racing-game-20261202-2000 --transcripts ~/workspace/makefun/best-racing-game-20261202-2000-files/transcripts.tar.gz — expect 0 failed (if thinking_revised fails, a fix agent must edit main.ts and/or a game file in a separate message, then re-bundle with both sessions).
4. Submit: node cli/makefun.mjs submit --competition best-racing-game-20261202-2000 --repo-url https://github.com/sanzuyy/best-racing-game-20261202-2000 --commit <COMMIT_SHA_BELOW> --title "Mirage GP — Canyon Circuit" --bundle ~/workspace/makefun/best-racing-game-20261202-2000-files/transcripts.tar.gz --keypair ~/workspace/makefun/makefun-keypair.json
5. Verify via makefun status --submission <id>; record the claim code in this STATUS.md only (never in chat).
6. Blind round: next round cutoff 2026-12-03 14:00 UTC; entry counts from the round after its grade finishes. Closes 2026-12-03 20:00 UTC.

## Commit

- Commit SHA: (filled by the builder after push — see below)
