/**
 * Every value worth tweaking lives here. Save the file while `npm run dev` is
 * running and the game reloads with the new numbers.
 *
 * Units: 1 is one metre, speeds are metres per second. x is left/right, y is
 * up/down, and distance flown goes straight ahead.
 */

/** The game's name. It may change before launch: change it here only. */
export const GAME_TITLE = 'The Last Flight';

/** Where the "Buy me a coffee" button goes. Leave it empty to hide the button. */
export const COFFEE_URL = 'https://buymeacoffee.com/areyolucky';

export const TUNING = {
  steering: {
    /** Fastest sideways and up/down speed. */
    sideSpeed: 14,
    climbSpeed: 11,
    /** How quickly he answers a direction button. Higher = snappier. */
    response: 6,
    /** How quickly he levels out after you let go. Lower = longer glide. */
    settle: 4,
    /** He slowly sinks when you press neither up nor down. */
    sink: 1.2,
  },

  /** Each `start` value drifts towards its `end` value the further he flies. */
  difficulty: {
    /** Metres flown when the game is halfway from `start` to `end`. Lower = gets hard sooner. */
    halfwayMetres: 650,
    speed: { start: 25, end: 45 },
    /** Free space around the safe way through each obstacle. His wings reach about 1.6. */
    clearance: { start: 3.2, end: 1.95 },
    /** Seconds of flying between one obstacle and the next. */
    secondsBetween: { start: 1.8, end: 1.05 },
  },

  course: {
    /** Clear flight before the first obstacle. */
    firstObstacle: 85,
    /**
     * Share (0 to 1) of what the steering can really cover that the course may
     * ask for between two obstacles. Keep it under about 0.8.
     */
    reach: 0.64,
  },

  /** The score at which each danger joins in. `pairs` puts two of them in one place. */
  joins: { crows: 250, piranhas: 450, bats: 650, goblins: 900, fire: 1200, lightning: 1600, pairs: 2200 },
  /** The chance of a pair, at first and after a very long flight. */
  pairs: { start: 0.25, end: 0.7 },

  /**
   * The giant eagle comes at the score `first`, and again every `every` points. It flies `ahead`
   * metres in front of him, throws feathers and swoops at him.
   */
  eagle: { first: 1500, every: 2500, ahead: 52 },

  /** A new place every so many metres. Each one blends into the next. */
  places: { metres: 700, blend: 90 },

  /** He joins the birds after this many metres. */
  home: 5000,

  /** How many metres before he gets there each one makes its move. */
  strike: { lightning: 60, fire: 60, crows: 60, bats: 60, goblins: 52, piranhas: 27 },

  /** The chance of finding each one between two obstacles. Together at most 1. */
  pickups: {
    coins: 0.55,
    coinsInTrail: 5,
    fireworks: 0.13,
    gushes: 0.14,
    /** An egg with a power inside, and how often it is each kind. */
    eggs: 0.12,
    push: 0.4,
    clone: 0.35,
    rebirth: 0.25,
  },

  /** On top of one point for every metre. */
  points: { coin: 10, gush: 20, smash: 25, push: 10, close: 15, eagle: 300, home: 500 },
  /** Coins are worth this many times more in wild weather: storm, sandstorm and snow. */
  wildCoins: 2,
  /** Passing an obstacle with less than this much room to spare is a close call. In metres. */
  closeCall: 0.6,

  firework: {
    /** How many he has at the start, and can carry. */
    first: 1,
    most: 3,
    /** Times the normal speed, and for how many seconds. */
    speed: 1.6,
    seconds: 2.2,
    /** He stays safe this much longer, while he slows down. */
    safeAfter: 0.9,
  },

  /** A gush of wind is a smaller push, and doesn't protect him. */
  gush: { speed: 1.2, seconds: 0.8 },

  /** "Push all" shoves away everything this many metres ahead. */
  push: { metres: 150 },

  /**
   * Two clones fly beside him for a while, this far to each side, and collect things too.
   * When he crashes he becomes one of them, and nothing can hurt him for `safe` seconds.
   */
  clone: { seconds: 12, aside: 3.2, safe: 1.2 },

  /** After a rebirth nothing can hurt him for a moment. */
  rebirth: { safe: 2.5 },

  /** Size of the ball around his body that counts as a hit. Wing tips never count. */
  hitRadius: 0.65,

  /** The space he can fly in. The edges stop him but don't hurt him. */
  bounds: { side: 10, low: 1.6, high: 15 },

  camera: {
    /** How far behind and above him the camera flies. */
    behind: 7.5,
    above: 2.1,
    /** How tightly it follows. Higher = tighter. */
    follow: 7,
  },
} as const;

/** Height of the cliff he jumps from. */
export const CLIFF_HEIGHT = 12;
/** Height of his body above the ground when he stands on it. */
export const STANDING_HEIGHT = 0.62;
/** How far back from the edge he stands before the jump. */
export const TAKE_OFF = 1.6;
