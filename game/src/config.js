// LAST EMBER — Survive the Hollow Night.
// Every tuning number, colour and name in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. All times are seconds, all speeds px per second,
// the simulation runs at a fixed 60 Hz (see STEP).

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full day lasts 120 s: 75 s of daylight to gather, 45 s of night to survive. */
export const DAY_SECONDS = 75;
export const NIGHT_SECONDS = 45;
export const DAY_LENGTH = DAY_SECONDS + NIGHT_SECONDS;
/** Five nights to survive: dawn of day 6 (600 s) is the win. */
export const NIGHTS_TO_WIN = 5;
export const WIN_TIME = NIGHTS_TO_WIN * DAY_LENGTH;

/** Ash the Emberkeeper. */
export const PLAYER = {
  radius: 16,
  speed: 150,
  maxHp: 100,
  maxHunger: 100,
  /** Hunger lost per second while the sun is up / while the wolves are out. */
  hungerDrainDay: 0.5,
  hungerDrainNight: 2 / 3,
  /** Health lost per second once hunger hits zero. */
  starveDamagePerSecond: 2,
  /** Health regained per second standing inside firelight with food in the belly. */
  healPerSecond: 2,
  axeDamage: 10,
  axeRange: 46,
  swingCooldown: 0.45,
  /** Seconds one chop (or pick, or refuel) takes. */
  chopTime: 0.5,
  /** How close Ash must stand to a pine, boulder, bush or campfire to work it. */
  gatherRange: 72,
};

/** A Hollow Wolf. */
export const WOLF = {
  hp: 30,
  speed: 95,
  biteDamage: 12,
  biteRange: 40,
  biteCooldown: 1,
  /** How far an axe hit knocks a wolf back, in pixels. */
  knockback: 14,
  /** Wolves stop this far outside a campfire's light and circle it instead. */
  circleOffset: 20,
};

/** What a pine, a boulder and a berry bush give up. */
export const NODE = {
  pine: { hp: 3, wood: 1, label: 'PINE' },
  boulder: { hp: 2, stone: 1, label: 'BOULDER' },
  bush: { hp: 1, berries: 2, label: 'BERRY BUSH' },
};

/** Crafting recipes: what a build costs and what it does. */
export const RECIPE = {
  campfire: {
    wood: 5,
    stone: 3,
    /** Seconds of burn a fresh campfire starts with. */
    fuel: 60,
    /** The safe radius of its light, in pixels. */
    lightRadius: 170,
    /** Seconds of burn one wood buys when refuelling. */
    fuelPerWood: 20,
    /** A campfire never holds more burn than this. */
    maxFuel: 120,
  },
  wall: { wood: 4, hp: 30 },
};

/** How many of each resource node the Hollow grows. */
export const WORLD_GEN = { pines: 14, boulders: 8, bushes: 10 };

/** Score: a survived dawn is worth the most, then a driven-off wolf, then a build, then each gathered resource. */
export const SCORE = { perDawn: 100, perGathered: 2, perBuild: 15, perWolfDrivenOff: 25 };

/** Dusk forest art direction: deep indigo night, amber firelight, teal moss. */
export const PALETTE = {
  backdrop: '#0d1120',
  skyDayTop: '#3b4a7d',
  skyDayHorizon: '#e8875a',
  skyNightTop: '#0a0e22',
  skyNightHorizon: '#1d2447',
  groundDay: '#2e4a33',
  groundNight: '#14231a',
  moss: '#4a7a52',
  pine: '#1e3d2b',
  pineLit: '#2f6b41',
  trunk: '#4a3220',
  boulder: '#8a8f98',
  boulderDark: '#5d636e',
  berry: '#c94f5e',
  bush: '#2c5a34',
  fireCore: '#ffd76a',
  fireMid: '#ff9a3d',
  fireEdge: '#ff5e2b',
  ember: '#ffb347',
  wolf: '#7d8390',
  wolfDark: '#565c68',
  wolfEye: '#ffb347',
  playerCloak: '#e8873d',
  playerHood: '#b85c1e',
  playerSkin: '#f0c8a0',
  axe: '#c8ccd4',
  wall: '#7a5230',
  wallDark: '#5a3a20',
  panel: '#141b2e',
  panelEdge: '#2c3a5c',
  text: '#f5ead6',
  muted: '#9aa5c0',
  hp: '#e5534b',
  hunger: '#ffb347',
  good: '#7fd08a',
  danger: '#ff6b5e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'last-ember.best';

/** The world Ash wakes up in, and the names the game uses for its own things. */
export const WORLD_NAME = 'Emberwood Hollow';
export const GAME_TITLE = 'LAST EMBER';
export const GAME_SUBTITLE = 'Survive the Hollow Night';
export const PLAYER_NAME = 'ASH the Emberkeeper';
export const WOLF_NAME = 'Hollow Wolf';
export const FIRE_NAME = 'the Last Ember';
