// Mirage GP — boot and the one loop. Input is read every frame, the race advances
// in fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, race, paused and results.
//
// ?seed=N fixes the desert decoration. ?shot=start|race|finish (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRace, PHASE_COUNTDOWN, PHASE_DONE, PHASE_RACE, startRace, stepRace } from './race.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_DONE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

// A small seeded random so the desert decoration is stable per seed.
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = createRace(mulberry32(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// Test hook: the live state, so a headless check can read lap, speed and phase.
window.__mirage = { race, step: STEP };

function runShot(name) {
  const scene = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastCountdown = -1;

  function readBest() {
    try {
      return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '') || null;
    } catch {
      return null;
    }
  }

  function saveBest(value) {
    try {
      window.localStorage.setItem(BEST_KEY, String(value));
    } catch {
      // Storage can be off: the best lap then lasts this visit only.
    }
  }

  if (readBest()) race.bestLap = readBest();

  function announce(message) {
    status.textContent = message;
  }

  function beginRace() {
    audio.unlock();
    startRace(race);
    lastCountdown = -1;
    screen = SCREEN_PLAY;
    announce('Mirage GP. Three laps of the Canyon Circuit.');
  }

  function finishRace() {
    screen = SCREEN_DONE;
    if (race.bestLap) saveBest(race.bestLap);
    announce(`Race over. Best lap ${race.bestLap ? race.bestLap.toFixed(2) : '--'} seconds.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions.mute) audio.toggle();
    if (actions.confirm && (screen === SCREEN_TITLE || screen === SCREEN_DONE)) beginRace();
    else if (actions.pause && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions.confirm && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    if (race.phase === PHASE_COUNTDOWN) {
      const events = stepRace(race, { throttle: 0, steer: 0 }, STEP);
      if (race.countdown !== lastCountdown) {
        lastCountdown = race.countdown;
        audio.countdown(race.countdown === 0);
      }
      if (events.go) audio.countdown(true);
      return;
    }
    const events = stepRace(race, input.drive(), STEP);
    const player = race.racers[0];
    audio.engine(Math.min(1, player.car.speed / 560), player.car.drifting);
    if (events.lap) audio.chime();
    if (events.finish) audio.chime();
    if (events.scrape) audio.thud();
    if (race.phase === PHASE_DONE) finishRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(race, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Mirage GP. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
