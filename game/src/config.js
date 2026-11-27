// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
// The turkey auto-runs to the right; the world scrolls left under it. Distance is measured in
// metres (50 px = 1 m); reaching GOAL_M metres means the turkey reached the forest and escaped.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels of world per metre of escape. */
export const PX_PER_M = 50;

/** Metres to the forest: reach this and the turkey escapes. */
export const GOAL_M = 1200;

export const PLAYER = {
  x: 240,
  width: 64,
  height: 56,
  duckHeight: 34,
  jumpV: 980,
  gravity: 2600,
  invulnerable: 1.5,
  coyote: 0.09,
  jumpBuffer: 0.12,
};

export const LIVES = 3;

export const RUN = {
  speedStart: 340,
  speedPerSecond: 7,
  speedMax: 720,
};

/** The farmer's threat: hits add danger, clean running bleeds it off; 100 means caught. */
export const DANGER = { perHit: 32, decayPerSecond: 5, warnAt: 70 };

export const OBSTACLE = {
  fence: { width: 26, height: 46 },
  hay: { width: 74, height: 64 },
  oven: { width: 84, height: 112 },
};

export const KNIFE = {
  width: 56,
  height: 16,
  /** Extra rightward speed over the scroll, so a thrown knife visibly closes in. */
  extraSpeed: 330,
  /** How many knives a volley throws, growing with the level. */
  perLevel: 4,
};

export const CORN = { size: 26, points: 10 };

/** Seconds of play per level; speeds and spawn rates stop growing at the last level. */
export const LEVEL = { seconds: 12, max: 12 };

/** How many world objects can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 96;

export const PALETTE = {
  backdrop: '#2b1a12',
  skyTop: '#ffd166',
  skyMid: '#f4845f',
  skyLow: '#e76f51',
  sun: '#fff3c4',
  cloud: '#ffe8c9',
  hillFar: '#c98a4b',
  hillNear: '#b5763a',
  barn: '#a44a3f',
  barnRoof: '#7c352e',
  barnTrim: '#f4ead8',
  silo: '#9aa0a8',
  tree: '#5b6b3a',
  treeDark: '#46542c',
  fence: '#7a4a26',
  groundTop: '#7da05c',
  ground: '#8a5a33',
  groundDark: '#6f4525',
  dirt: '#5d3a20',
  player: '#8a5230',
  playerDark: '#6f3f22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c0392b', '#f4a259'],
  head: '#e8e4da',
  beak: '#f08c1e',
  wattle: '#e5534b',
  leg: '#e8a33c',
  farmerShirt: '#b23a48',
  farmerPlaid: '#7c1d2b',
  farmerSkin: '#e8b98a',
  farmerHat: '#e9c46a',
  farmerHatBand: '#7a4a26',
  farmerPants: '#3d5a80',
  farmerBeard: '#f4ead8',
  knife: '#d7dce3',
  knifeEdge: '#f4f6f8',
  knifeHandle: '#5d3a20',
  oven: '#3a3a40',
  ovenDoor: '#ff7b24',
  ovenGlow: '#ffb347',
  hay: '#e8c15a',
  hayDark: '#c99a2e',
  corn: '#f2c94c',
  cornHusk: '#5b8c3e',
  panel: '#2b1a12',
  panelEdge: '#e8a33c',
  text: '#fff6e5',
  muted: '#e8cfae',
  heart: '#e5534b',
  heartEmpty: '#5d3a20',
  barBack: '#3a2418',
  barFill: '#7da05c',
  barForest: '#2e7d32',
  popup: '#fff3c4',
  dust: '#d9b48a',
  feather: '#e8a33c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
