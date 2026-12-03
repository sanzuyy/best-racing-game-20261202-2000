// Mirage GP — car physics. One step function moves a car: throttle and brake change
// forward speed, steering turns the heading, and the velocity keeps a lateral slide
// that grip bleeds away — that slide is the drift. Off the asphalt the car drags and
// grips less, and the track edge pushes it back with a scrape.
import { CAR, TRACK } from './config.js';
import { nearestOnTrack } from './track.js';

export function makeCar(x, y, angle) {
  return {
    x, y, angle,
    vx: 0, vy: 0,
    speed: 0,
    offTrack: false,
    drifting: false,
    scraping: false,
    boost: 0,
    spin: 0,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Advance one car by dt seconds. `drive` is { throttle: -1..1, steer: -1..1 }.
 * Returns nothing; mutates the car in place.
 */
export function stepCar(car, drive, track, dt) {
  const near = nearestOnTrack(track, car.x, car.y);
  car.offTrack = near.dist > TRACK.halfWidth;
  const grip = car.offTrack ? CAR.offTrackGrip : CAR.grip;
  const drag = car.offTrack ? CAR.offTrackDrag : CAR.drag;

  // Forward speed along the heading.
  const hx = Math.cos(car.angle);
  const hy = Math.sin(car.angle);
  let forward = car.vx * hx + car.vy * hy;

  if (drive.throttle > 0) forward += CAR.accel * drive.throttle * dt;
  else if (drive.throttle < 0) {
    if (forward > 20) forward -= CAR.brake * dt;
    else forward -= CAR.accel * 0.5 * dt;
  }
  if (car.boost > 0) {
    forward += 260 * dt;
    car.boost -= dt;
  }
  forward -= forward * drag * dt;
  if (forward > CAR.maxSpeed) forward = CAR.maxSpeed;
  if (forward < -CAR.maxReverse) forward = -CAR.maxReverse;
  if (drive.throttle === 0 && Math.abs(forward) < 4) forward = 0;

  // Steering bites harder the faster the car goes, but never below a floor:
  // a slow car pinned against the wall must still be able to turn away.
  const steerAuthority = Math.max(0.35, Math.min(Math.abs(forward) / 140, 1));
  car.angle += drive.steer * CAR.turnRate * steerAuthority * Math.sign(forward || 1) * dt;

  // Rebuild velocity: forward along the new heading, lateral slide decaying by grip.
  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  let lx = car.vx - hx * forward;
  let ly = car.vy - hy * forward;
  const decay = Math.exp(-grip * dt);
  lx *= decay;
  ly *= decay;
  car.vx = nx * forward + lx;
  car.vy = ny * forward + ly;
  car.speed = Math.hypot(car.vx, car.vy);
  car.drifting = Math.hypot(lx, ly) > 130 && car.speed > 240;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Track edge: push the car back onto the asphalt and bleed speed with a scrape.
  const after = nearestOnTrack(track, car.x, car.y);
  const limit = TRACK.halfWidth + 14;
  car.scraping = false;
  if (after.dist > limit) {
    const p = track.points[after.index];
    const dx = car.x - p[0];
    const dy = car.y - p[1];
    const d = Math.hypot(dx, dy) || 1;
    const push = after.dist - limit;
    car.x -= (dx / d) * push;
    car.y -= (dy / d) * push;
    // Kill most of the outward velocity component and scrub a little speed,
    // but leave enough slide that the car can ride along the wall and recover.
    const ox = dx / d;
    const oy = dy / d;
    const outward = car.vx * ox + car.vy * oy;
    if (outward > 0) {
      car.vx -= ox * outward * 0.7;
      car.vy -= oy * outward * 0.7;
    }
    car.speed = Math.hypot(car.vx, car.vy);
    car.scraping = car.speed > 120;
  }
}

export { wrapAngle };
