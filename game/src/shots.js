// Mirage GP — the screenshot scenes behind ?shot=start|race|finish. Each one plays
// the real race forward from a fresh grid for a fixed number of steps, with the
// player car driven by the autopilot, so the frame is what a real race looks like
// and the same seed always gives the same frame.
import { PHASE_COUNTDOWN, PHASE_RACE, startRace, stepRace } from './race.js';
import { autopilotDrive } from './ai.js';
import { SCREEN_DONE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;
const RACE_SECONDS = 24;
const DRIFT_SECONDS = 42;
const FINISH_LIMIT_SECONDS = 420;

/**
 * Set `race` to the named scene (start, race, drift or finish; any other name is
 * start) and return the screen to draw over it. The drift scene runs the race
 * longer, into the twisty middle of the circuit where the cars slide.
 */
export function stageShot(name, race) {
  startRace(race);
  if (name !== 'race' && name !== 'finish' && name !== 'drift') {
    return { screen: SCREEN_TITLE };
  }
  // Run the countdown through, then race with the autopilot at the wheel.
  const limit = name === 'finish' ? FINISH_LIMIT_SECONDS : name === 'drift' ? DRIFT_SECONDS : RACE_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    if (race.phase === PHASE_COUNTDOWN) {
      stepRace(race, { throttle: 0, steer: 0 }, STEP);
      continue;
    }
    if (race.phase !== PHASE_RACE) break;
    const player = race.racers[0];
    stepRace(race, autopilotDrive(player.car, race.track), STEP);
  }
  if (race.phase === 'done') return { screen: SCREEN_DONE };
  return { screen: SCREEN_PLAY };
}
