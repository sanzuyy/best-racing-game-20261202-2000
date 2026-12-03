// Mirage GP — the Canyon Circuit. The track is a closed loop: a handful of control
// points joined by a Catmull-Rom spline, sampled into a dense centreline. Everything
// about racing on it — where a car is along the lap, whether it is off the asphalt,
// where the next waypoint is — comes from this centreline.
import { TRACK, WORLD } from './config.js';

// Control points of the loop, clockwise, in world coordinates. The long bottom
// straight holds the start/finish line; the top-left sweeper and the right-hand
// hairpin are the corners that reward braking early.
const CONTROL = [
  [300, 1300], [300, 520], [520, 300], [1020, 250], [1420, 310],
  [1720, 470], [2100, 400], [2200, 700], [1990, 920], [2100, 1220],
  [1800, 1410], [1220, 1350], [920, 1460], [600, 1400],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline and its cumulative lengths. */
export function buildTrack() {
  const n = CONTROL.length;
  const points = [];
  const per = Math.floor(TRACK.samples / n);
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j += 1) {
      points.push(catmullRom(p0, p1, p2, p3, j / per));
    }
  }
  const cum = [0];
  for (let i = 1; i <= points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i % points.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[points.length];
  // Tangent (heading) at each sample, for AI steering and car placement.
  const headings = points.map((p, i) => {
    const q = points[(i + 1) % points.length];
    return Math.atan2(q[1] - p[1], q[0] - p[0]);
  });
  // Curvature ahead: how sharply the track bends, so AI knows when to brake.
  const bend = points.map((p, i) => {
    const a = headings[(i - 1 + points.length) % points.length];
    const b = headings[(i + 12) % points.length];
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  });
  return { points, cum, length, headings, bend };
}

/** Nearest centreline sample to (x, y); returns { index, dist, along }. */
export function nearestOnTrack(track, x, y) {
  let best = 0;
  let bestD = Infinity;
  // Coarse pass over every 8th sample, then refine around the winner.
  for (let i = 0; i < track.points.length; i += 8) {
    const p = track.points[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -8; k <= 8; k += 1) {
    const i = (best + k + track.points.length) % track.points.length;
    const p = track.points[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  const along = (track.cum[best] / track.length) * track.length;
  return { index: best, dist: Math.sqrt(bestD), along };
}

/** Distance along the lap (0..length) for a centreline sample index. */
export function alongAt(track, index) {
  return track.cum[index];
}

/** A point on the centreline at a given distance along the lap. */
export function pointAt(track, along) {
  const total = track.length;
  let a = ((along % total) + total) % total;
  let lo = 0;
  let hi = track.cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid] <= a) lo = mid; else hi = mid;
  }
  const p = track.points[lo];
  const q = track.points[(lo + 1) % track.points.length];
  const seg = track.cum[lo + 1] - track.cum[lo] || 1;
  const t = (a - track.cum[lo]) / seg;
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
}

/** Starting grid slots: two columns behind the start line. */
export function gridSlots(track) {
  const slots = [];
  for (let i = 0; i < 6; i += 1) {
    const back = 46 + Math.floor(i / 2) * 52;
    const side = i % 2 === 0 ? -26 : 26;
    const [cx, cy] = pointAt(track, track.length - back);
    const h = track.headings[0];
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    slots.push({ x: cx + nx * side, y: cy + ny * side, angle: h });
  }
  return slots;
}

/** World-space scatter for desert decoration (rocks, cacti) kept off the asphalt. */
export function scatterDecor(track, count, rand) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 40) {
    guard += 1;
    const x = 60 + rand() * (WORLD.width - 120);
    const y = 60 + rand() * (WORLD.height - 120);
    if (nearestOnTrack(track, x, y).dist > TRACK.halfWidth + 70) {
      out.push({ x, y, kind: rand() < 0.55 ? 'rock' : 'cactus', size: 8 + rand() * 18, seed: rand() });
    }
  }
  return out;
}
