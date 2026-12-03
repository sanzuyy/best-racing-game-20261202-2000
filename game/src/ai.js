// Mirage GP — opponent brains. Each AI racer chases a point up the track ahead of
// it, steers toward that point, brakes for sharp bends, and eases off when it is
// running away from the player (rubber-banding keeps the field close). The same
// steering also drives the player car in screenshot scenes.
import { RACE, TRACK } from './config.js';
import { alongAt, nearestOnTrack, pointAt } from './track.js';
import { wrapAngle } from './physics.js';

export function makeAi(offset, skill) {
  return { offset, skill, target: 0 };
}

/** Steering + throttle for one AI car this step. */
export function aiDrive(car, ai, track, playerProgress, myProgress, dt) {
  const near = nearestOnTrack(track, car.x, car.y);
  const ahead = alongAt(track, near.index) + RACE.aiLookahead + car.speed * 0.35;
  const [tx, ty] = pointAt(track, ahead);
  // Lateral offset: each racer holds its own line through the corners.
  const h = track.headings[near.index];
  const nx = Math.cos(h + Math.PI / 2);
  const ny = Math.sin(h + Math.PI / 2);
  const gx = tx + nx * ai.offset;
  const gy = ty + ny * ai.offset;

  const want = Math.atan2(gy - car.y, gx - car.x);
  const diff = wrapAngle(want - car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Brake when the bend ahead is sharp and the car is carrying real speed.
  // The threshold sits high so the field keeps its pace through the sweepers
  // and only sheds speed for the hairpin.
  const bendIndex = (near.index + 40) % track.points.length;
  const sharp = track.bend[bendIndex] > 0.55;
  let throttle = 1;
  if (sharp && car.speed > 420) throttle = 0.5;
  else if (Math.abs(diff) > RACE.aiBrakeAngle && car.speed > 340) throttle = 0.6;

  // Rubber-band: a car far ahead of the player loses a little top pace.
  const gap = myProgress - playerProgress;
  if (gap > 900) throttle = Math.min(throttle, 0.82);
  if (gap < -900) throttle = Math.min(throttle, 1);

  return { throttle: throttle * ai.skill, steer };
}

/** Autopilot for the player car in screenshot scenes: same brain, no rubber-band. */
export function autopilotDrive(car, track) {
  const near = nearestOnTrack(track, car.x, car.y);
  const ahead = alongAt(track, near.index) + 200 + car.speed * 0.4;
  const [tx, ty] = pointAt(track, ahead);
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = wrapAngle(want - car.angle);
  const bendIndex = (near.index + 40) % track.points.length;
  const sharp = track.bend[bendIndex] > 0.55;
  let throttle = 1;
  if (sharp && car.speed > 420) throttle = 0.5;
  else if (Math.abs(diff) > 0.6 && car.speed > 340) throttle = 0.6;
  return { throttle, steer: Math.max(-1, Math.min(1, diff * 2.4)) };
}
