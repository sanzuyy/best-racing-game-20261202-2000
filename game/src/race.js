// Mirage GP — the race itself. Holds every racer, the countdown, lap counting,
// positions, timers, boost pads, skid marks and dust. One step advances the whole
// race; the renderer only reads this state.
import { CAR, COLORS, RACE, RACERS, TRACK } from './config.js';
import { buildTrack, gridSlots, nearestOnTrack, pointAt, scatterDecor } from './track.js';
import { makeCar, stepCar } from './physics.js';
import { aiDrive, makeAi } from './ai.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_DONE = 'done';

export function createRace(rand) {
  const track = buildTrack();
  const decor = scatterDecor(track, 90, rand);
  const slots = gridSlots(track);
  const racers = RACERS.map((spec, i) => ({
    spec,
    car: makeCar(slots[i].x, slots[i].y, slots[i].angle),
    ai: i === 0 ? null : makeAi([-30, -12, 8, 26, -22][i - 1], [0.97, 0.95, 0.93, 0.9, 0.88][i - 1]),
    lap: 1,
    progress: 0,
    total: 0,
    finished: false,
    finishTime: null,
    lapStart: 0,
    lapTimes: [],
    lastPad: -1,
  }));
  const pads = TRACK.boostPads.map((f) => {
    const [x, y] = pointAt(track, track.length * f);
    return { x, y, frac: f, lit: 0 };
  });
  // Grid slots sit just behind the start line, so every racer's total progress
  // starts negative: the first lap only counts after actually crossing the line.
  racers.forEach((racer) => {
    const near = nearestOnTrack(track, racer.car.x, racer.car.y);
    racer.total = near.along - track.length;
  });
  return {
    track,
    decor,
    pads,
    racers,
    phase: PHASE_TITLE,
    countdown: RACE.countdown,
    countdownT: 0,
    raceTime: 0,
    skids: [],
    dust: [],
    sparks: [],
    bestLap: null,
    message: '',
    messageT: 0,
  };
}

function totalProgress(racer, track) {
  const near = nearestOnTrack(track, racer.car.x, racer.car.y);
  // Unwrap the along-lap distance so it grows monotonically across the line:
  // the new total must stay within half a lap of the previous one, whatever
  // its sign (totals start negative, behind the start line).
  const along = near.along;
  let total = (racer.lap - 1) * track.length + along;
  const half = track.length / 2;
  if (total < racer.total - half) total += track.length;
  if (total > racer.total + half) total -= track.length;
  return total;
}

export function startRace(race) {
  const slots = gridSlots(race.track);
  race.racers.forEach((racer, i) => {
    racer.car = makeCar(slots[i].x, slots[i].y, slots[i].angle);
    racer.lap = 1;
    racer.progress = 0;
    racer.total = 0;
    racer.finished = false;
    racer.finishTime = null;
    racer.lapTimes = [];
    racer.lapStart = 0;
    racer.lastPad = -1;
  });
  // Same as at creation: totals start negative, behind the start line.
  race.racers.forEach((racer) => {
    const near = nearestOnTrack(race.track, racer.car.x, racer.car.y);
    racer.total = near.along - race.track.length;
  });
  race.phase = PHASE_COUNTDOWN;
  race.countdown = RACE.countdown;
  race.countdownT = 0;
  race.raceTime = 0;
  race.skids = [];
  race.dust = [];
  race.sparks = [];
  race.bestLap = null;
  race.message = '';
  race.messageT = 0;
}

/** Positions right now, best first, by total progress (finished cars by time). */
export function standings(race) {
  return [...race.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
}

function addSkid(race, car) {
  const back = 14;
  const bx = car.x - Math.cos(car.angle) * back;
  const by = car.y - Math.sin(car.angle) * back;
  const px = Math.cos(car.angle + Math.PI / 2);
  const py = Math.sin(car.angle + Math.PI / 2);
  race.skids.push({
    x1: bx + px * 7, y1: by + py * 7,
    x2: bx - px * 7, y2: by - py * 7,
    life: 1,
  });
  if (race.skids.length > 420) race.skids.splice(0, race.skids.length - 420);
}

function addDust(race, car) {
  race.dust.push({
    x: car.x - Math.cos(car.angle) * 12 + (Math.random() - 0.5) * 16,
    y: car.y - Math.sin(car.angle) * 12 + (Math.random() - 0.5) * 16,
    r: 3 + Math.random() * 5,
    life: 1,
  });
  if (race.dust.length > 160) race.dust.splice(0, race.dust.length - 160);
}

function addSparks(race, car) {
  for (let i = 0; i < 3; i += 1) {
    race.sparks.push({
      x: car.x + (Math.random() - 0.5) * 20,
      y: car.y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 160,
      vy: (Math.random() - 0.5) * 160,
      life: 0.4,
    });
  }
  if (race.sparks.length > 120) race.sparks.splice(0, race.sparks.length - 120);
}

/**
 * Advance the race by dt. `playerDrive` is the player's { throttle, steer }.
 * Returns an event mask: { beep, go, lap, finish, scrape } for the sound layer.
 */
export function stepRace(race, playerDrive, dt) {
  const events = { beep: 0, go: false, lap: false, finish: false, scrape: false };
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdownT += dt;
    const shown = RACE.countdown - Math.floor(race.countdownT);
    if (shown !== race.countdown) {
      race.countdown = shown;
      events.beep = shown > 0 ? 1 : 2;
    }
    if (race.countdownT >= RACE.countdown) {
      race.phase = PHASE_RACE;
      events.go = true;
    }
    return events;
  }
  if (race.phase !== PHASE_RACE) return events;

  race.raceTime += dt;
  const player = race.racers[0];
  const playerTotal = player.total;

  race.racers.forEach((racer) => {
    const drive = racer.ai
      ? aiDrive(racer.car, racer.ai, race.track, playerTotal, racer.total, dt)
      : playerDrive;
    stepCar(racer.car, drive, race.track, dt);
    racer.total = totalProgress(racer, race.track);
    racer.progress = racer.total - (racer.lap - 1) * race.track.length;

    // Boost pads: crossing one inside the track lights it and kicks the car.
    race.pads.forEach((pad, i) => {
      const d = Math.hypot(racer.car.x - pad.x, racer.car.y - pad.y);
      if (d < 42 && racer.lastPad !== i) {
        racer.lastPad = i;
        racer.car.boost = 0.9;
        pad.lit = 1;
      } else if (d >= 90 && racer.lastPad === i) {
        racer.lastPad = -1;
      }
    });

    if (racer.car.drifting) addSkid(race, racer.car);
    if (racer.car.offTrack && racer.car.speed > 120) addDust(race, racer.car);
    if (racer.car.scraping) {
      addSparks(race, racer.car);
      if (racer === player) events.scrape = true;
    }

    // Lap line: total progress passing a whole lap boundary.
    const lapNow = Math.floor(racer.total / race.track.length) + 1;
    if (lapNow > racer.lap) {
      const lapTime = race.raceTime - racer.lapStart;
      racer.lapTimes.push(lapTime);
      racer.lapStart = race.raceTime;
      racer.lap = lapNow;
      if (racer === player) {
        events.lap = true;
        if (!race.bestLap || lapTime < race.bestLap) race.bestLap = lapTime;
        if (racer.lap > TRACK.laps) {
          racer.finished = true;
          racer.finishTime = race.raceTime;
          events.finish = true;
        } else {
          race.message = `LAP ${racer.lap}/${TRACK.laps}`;
          race.messageT = 1.6;
        }
      } else if (racer.lap > TRACK.laps && !racer.finished) {
        racer.finished = true;
        racer.finishTime = race.raceTime;
      }
    }
  });

  // Car-to-car contact: overlapping cars push each other apart so they cannot
  // drive through one another, and a bump scrubs a little speed off both.
  for (let i = 0; i < race.racers.length; i += 1) {
    for (let j = i + 1; j < race.racers.length; j += 1) {
      const a = race.racers[i].car;
      const b = race.racers[j].car;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 30;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        // Only cancel the part of the relative velocity that drives the cars
        // into each other (a soft bump, not a speed drain while they touch).
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          const impulse = -rel * 0.6;
          a.vx -= ux * impulse * 0.5;
          a.vy -= uy * impulse * 0.5;
          b.vx += ux * impulse * 0.5;
          b.vy += uy * impulse * 0.5;
        }
      }
    }
  }

  // A straggler AI that falls a full lap behind the player is waved through
  // (keeps the field close for the whole race).
  race.racers.forEach((racer) => {
    if (racer.ai && playerTotal - racer.total > race.track.length * 0.9) {
      racer.ai.skill = Math.min(1.05, racer.ai.skill + 0.01);
    }
  });

  race.pads.forEach((pad) => { if (pad.lit > 0) pad.lit = Math.max(0, pad.lit - dt * 1.5); });
  race.skids.forEach((s) => { s.life -= dt * 0.12; });
  race.skids = race.skids.filter((s) => s.life > 0);
  race.dust.forEach((d) => { d.life -= dt * 1.4; d.r += dt * 14; });
  race.dust = race.dust.filter((d) => d.life > 0);
  race.sparks.forEach((s) => { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; });
  race.sparks = race.sparks.filter((s) => s.life > 0);
  if (race.messageT > 0) race.messageT -= dt;

  if (race.racers.every((r) => r.finished)) race.phase = PHASE_DONE;
  return events;
}
