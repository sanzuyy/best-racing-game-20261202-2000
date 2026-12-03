// Mirage GP — tuning constants. One place for every number the game balances on:
// canvas size, world size, track width, car handling, race length and colours.
export const VIEW = { width: 1280, height: 800 };

export const WORLD = { width: 2400, height: 1600 };

export const TRACK = {
  halfWidth: 58,
  samples: 720,
  laps: 3,
  boostPads: [0.18, 0.52, 0.83],
};

export const CAR = {
  length: 34,
  width: 18,
  maxSpeed: 560,
  maxReverse: 140,
  accel: 420,
  brake: 700,
  drag: 0.35,
  offTrackDrag: 1.5,
  grip: 6.0,
  offTrackGrip: 2.2,
  turnRate: 2.9,
};

export const RACE = {
  countdown: 3,
  racers: 6,
  aiLookahead: 170,
  aiBrakeAngle: 0.55,
};

// Desert canyon palette: sand, rock, asphalt, curbs and six distinct car paints.
export const COLORS = {
  sand: '#d9a860',
  sandDark: '#c08d46',
  rock: '#8a5a34',
  cactus: '#3f7d44',
  asphalt: '#3c3f46',
  asphaltEdge: '#2b2e34',
  curbRed: '#d23c2e',
  curbWhite: '#f2ede2',
  centreLine: '#e8d24a',
  startLine: '#f5f2e8',
  boost: '#37e0c8',
  hudBg: 'rgba(12, 14, 20, 0.72)',
  hudText: '#f5f2e8',
  hudAccent: '#ffb03a',
};

export const RACERS = [
  { name: 'YOU', color: '#ffcf3d', dark: '#c78f00', number: 7 },
  { name: 'SABLE', color: '#e8443a', dark: '#8f1f18', number: 12 },
  { name: 'KOBO', color: '#3a86ff', dark: '#174a9e', number: 23 },
  { name: 'IVY', color: '#3ddc78', dark: '#147a3c', number: 5 },
  { name: 'ORCHID', color: '#b06df0', dark: '#5e2b96', number: 41 },
  { name: 'ASH', color: '#e8e8e8', dark: '#7d7d7d', number: 88 },
];

export const BEST_KEY = 'mirage-gp-best-lap';
