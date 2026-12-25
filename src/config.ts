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
   * The first boss comes at the score `first`, the others between `least` and `most` points
   * after the one before has gone. In later stages that is times what points are
   * worth. A boss makes so many `sets` of attacks, and more in later stages: see `rage`. It comes from `ahead`
   * metres in front of him, throws feathers and swoops at him.
   */
  bosses: {
    first: 1000,
    rest: { least: 900, most: 2200 },
    ahead: 52,
    sets: { eagle: 7, dragon: 5, medusa: 5, aliens: 5, yeti: 5, zeus: 5, poseidon: 5, nomads: 5 },
    /** How many metres before he gets there the whales leap out of the water. */
    leap: 30,
    /** How long Medusa turns him to stone. */
    freeze: 0.2,
    /** How many attacks a boss loses when he hits it with a firework or a sword. */
    wound: 2,
  },

  /**
   * After a boss he flies through one of three gates, this far `aside` from each other. Time slows
   * down to `speed` for so many `metres` before them. He can get each gift at most so many times.
   */
  gates: {
    aside: 6.2, height: 8, metres: 80, speed: 0.5,
    most: { heart: 3, coins: 3, magnet: 2, firework: Infinity, sword: Infinity, shield: Infinity, luck: 2, small: 2 },
    /** What a gift of luck adds to the share of eggs and fireworks, and what is left of his size with each gift of that. */
    luck: 0.6, small: 0.85,
    /** With the gift of a magnet he always pulls in coins from this far, and further with a second. */
    pull: 13,
  },

  /**
   * After so many obstacles a portal opens beside the way, `aside` from it. It leads to another world for about
   * `seconds`, where most ways have coins. When he comes back nothing can hurt him for `safe` seconds.
   */
  warp: { first: { least: 7, most: 10 }, rest: { least: 14, most: 20 }, aside: 4.6, seconds: 15, coins: 0.7, safe: 2 },

  /** In the daily flight every obstacle counts for this many points, so the same dangers come for everyone. */
  daily: 90,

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
    /** A power. */
    eggs: 0.19,
  },
  /** How often a power is each kind, compared with the others. The lantern only comes at night. */
  powerShares: { push: 6.6, clone: 6, rebirth: 4.6, slow: 2.4, magnet: 2.2, golden: 1.8, tiny: 2.4, corn: 2.4, sword: 3, shield: 3, lantern: 4 },

  /** On top of one point for every metre. */
  points: { coin: 10, gush: 20, smash: 25, push: 10, slice: 10, corn: 10, close: 15, home: 500, warp: 200, boss: { eagle: 300, dragon: 400, medusa: 400, aliens: 400, yeti: 350, zeus: 450, poseidon: 450, nomads: 350 } },
  /** Coins are worth this many times more in wild weather: storm, sandstorm and snow. */
  wildCoins: 2,
  /** Passing an obstacle with less than this much room to spare is a close call. In metres. */
  closeCall: 0.8,
  /**
   * Close calls in a row count more: twice as much for the second, up to `most` times. After
   * passing this many obstacles without one, or a hit, he starts again.
   */
  combo: { most: 5, misses: 3 },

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

  /** He carries these until he uses them, at most so many of each. The sword slices everything this many metres ahead. */
  sword: { most: 2, metres: 200 },
  /** Nothing can hurt him for so many seconds, and what he hits breaks. */
  shield: { most: 2, seconds: 8 },

  /** He starts with `first` hearts. A hit costs one, and then nothing can hurt him for `safe` seconds. A rebirth adds one, up to `most`. */
  hearts: { first: 2, most: 5, safe: 2.5 },

  /** Everything around him slows down to this share of its speed. He steers as fast as ever. */
  slow: { seconds: 4, speed: 0.55 },
  /** Pulls in coins from this many metres ahead. */
  magnet: { seconds: 10, metres: 26 },
  /** Everything is worth this many times more points, on top of the stage. */
  golden: { seconds: 10, worth: 2 },
  /** He shrinks to this share of his size, and takes `growing` seconds to grow back at the end. */
  tiny: { seconds: 8, size: 0.5, growing: 0.6 },
  /** Shoots at animals up to so many metres ahead, once `every` so many seconds. A cob takes `flies` seconds to hit. */
  corn: { seconds: 8, metres: 85, every: 0.2, flies: 0.22 },
  /** Lights up the canyon at night. */
  lantern: { seconds: 12 },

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

/** How much worse the bosses are in a stage. */
export interface Rage {
  /** How many attacks they make on top of their normal ones. */
  extra: number;
  /** How much more they throw at once: 0.5 is half as much again. */
  more: number;
  /** The share of the rest between two attacks that is left. */
  rest: number;
  /** The chance that one of the things they throw is aimed at where he just was. */
  aims: number;
  /** In so many attacks at the end of the fight they are furious, and throw even more. */
  furious: number;
}

/** One part of the flight. It starts at a score, and lasts until the next one. */
export interface Stage {
  /** The score it starts at. */
  from: number;
  /** What to call out. */
  name: string;
  /** Everything is worth this many times more points, distance too. */
  worth: number;
  /** Times the normal speed, free space and seconds between obstacles. */
  speed: number;
  clearance: number;
  seconds: number;
  /** He gets this much faster every 1,000 metres, until he flies `fastest` times as fast. */
  faster: number;
  fastest: number;
  /** Like `course.reach`: how far he may have to steer. Keep it under about 0.8. */
  reach: number;
  /** How often fireworks and eggs turn up, compared with the start. */
  rescues: number;
  /** The least chance of two dangers in one place, and the chance that those get a third. */
  pairs: number;
  triples: number;
  /** The chance that rocks and trunks slide while he flies towards them. */
  slides: number;
  /** The chance of lightning, on top of its normal turn. */
  bolts: number;
  eagles: 1 | 2;
  rage: Rage;
  /** How dark it is, and how red the dark is, from 0 to 1. */
  dark: number;
  dread: number;
}

const START: Stage = {
  from: 0, name: '', worth: 1, speed: 1, clearance: 1, seconds: 1, faster: 0, fastest: 1, reach: TUNING.course.reach,
  rescues: 1, pairs: 0, triples: 0, slides: 0, bolts: 0, eagles: 1, dark: 0, dread: 0,
  rage: { extra: 0, more: 0, rest: 1, aims: 0, furious: 0 },
};
const DANGER: Stage = {
  ...START, from: 3000, name: 'Danger zone!', worth: 1.5, speed: 1.15, clearance: 0.86, seconds: 0.8, reach: 0.7, rescues: 0.5, pairs: 0.5,
  rage: { extra: 4, more: 0.2, rest: 0.6, aims: 0.4, furious: 2 },
};
const MOVING: Stage = {
  ...DANGER, from: 7500, name: 'Moving gaps!', speed: 1.18, seconds: 0.79, reach: 0.72, slides: 0.65,
  rage: { extra: 6, more: 0.3, rest: 0.45, aims: 0.55, furious: 3 },
};
const NIGHT: Stage = {
  ...MOVING, from: 10000, name: 'Night flight!', worth: 2, rescues: 0.4, slides: 0.5, bolts: 0.2, dark: 1,
  rage: { extra: 9, more: 0.4, rest: 0.3, aims: 0.7, furious: 4 },
};
const NIGHTMARE: Stage = {
  ...NIGHT, from: 15000, name: 'Nightmare!', speed: 1.22, clearance: 0.84, seconds: 0.77, faster: 0.06, fastest: 1.3,
  reach: 0.72, rescues: 0.3, pairs: 0.8, triples: 0.5, slides: 0.7, eagles: 2, dread: 1,
  rage: { extra: 12, more: 0.55, rest: 0.15, aims: 0.85, furious: 5 },
};
/** The stages of a flight, in order. Each takes over what the one before it does. */
export const STAGES: readonly Stage[] = [START, DANGER, MOVING, NIGHT, NIGHTMARE];

/** Height of the cliff he jumps from. */
export const CLIFF_HEIGHT = 12;
/** Height of his body above the ground when he stands on it. */
export const STANDING_HEIGHT = 0.62;
/** How far back from the edge he stands before the jump. */
export const TAKE_OFF = 1.6;
