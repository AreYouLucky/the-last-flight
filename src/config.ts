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
    halfwayMetres: 750,
    speed: { start: 25, end: 46 },
    /** Free space around the safe way through each obstacle. His wings reach about 1.6. */
    clearance: { start: 3.3, end: 2.08 },
    /** Seconds of flying between one obstacle and the next. */
    secondsBetween: { start: 1.85, end: 1.1 },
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
  joins: { crows: 250, piranhas: 450, bats: 650, goblins: 900, fire: 1200, lightning: 1600, pairs: 2400 },
  /** The chance of a pair, at first and after a very long flight. */
  pairs: { start: 0.22, end: 0.65 },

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
    sets: { eagle: 10, dragon: 5, medusa: 5, aliens: 5, yeti: 5, zeus: 5, poseidon: 5, nomads: 5, airship: 6, king: 6, queen: 6, witch: 8, rival: 8 },
    /** The last attacks of the eagle are a storm, with gusts of wind that push him this hard for about a second. */
    storm: 4,
    gust: 5,
    /** The rival is the first boss after this score. After that he comes back like the others. */
    rival: 8000,
    /** How often a ring turns up in a fight. Through it he sends the next attack back. The witch can't be hurt in any other way. */
    ring: 0.2,
    /** An attack that is sent back hits the boss after so many seconds. */
    returns: 0.6,
    /** For so many seconds a firework lights up the dark around the queen. */
    flare: 5,
    /** How many metres before he gets there the whales leap out of the water. */
    leap: 30,
    /** How long Medusa turns him to stone. */
    freeze: 0.2,
    /** How many attacks a boss loses when he hits it with a firework or another weapon. */
    wound: 2,
    /** It shows that it is about to attack for so many seconds. Then it can't be hit. Between attacks it can. */
    warn: 0.5,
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
   * After so many obstacles two portals open, one on each side of the way and `aside` from it. One is safe and one is
   * risky. They lead to another world for about `seconds`, where most ways have coins. After every warp nothing can hurt
   * him for `safe` seconds, and when he comes back the next `clear` metres are empty.
   */
  warp: {
    first: { least: 7, most: 10 }, rest: { least: 14, most: 20 }, aside: 4.6, seconds: 13, coins: 0.7, safe: 1, clear: 45,
    /** How often the safe portal is a coin rush, how long that is, and how often the risky one leads to the secret level. */
    gold: 0.35, rush: 10, glitch: 0.04,
    /** Upside down he falls up, this fast. In space he hardly falls, and every push carries him far. */
    fallsUp: 4, space: { sink: 0.1, settle: 0.45 },
    /** A red portal is an ambush: a boss with so many attacks. The time portal repeats the last seconds. */
    ambush: 4, rewind: 10,
    /** Coins for beating an ambush once he has every rare part. */
    spare: 100,
    /** The horns of the traffic push him this hard. */
    horn: 5,
    /** Behind the mirror everything counts this many times. */
    mirror: 2,
    /** So many portals in a row without a hit, and everything counts `worth` times until he is hit, but not longer than so many seconds. */
    chain: { portals: 3, worth: 3, seconds: 30 },
  },

  /** All bosses, one after another. They are as hard as they are at this score, and he starts with so many hearts. */
  rush: { score: 2600, hearts: 5 },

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
    coins: 0.62,
    coinsInTrail: 5,
    fireworks: 0.14,
    gushes: 0.14,
  },
  /** A power turns up every so many seconds of flying, and always right before a boss. The first one comes a little sooner. */
  drops: { least: 15, most: 20, first: 9 },
  /** How often a power is each kind, compared with the others. The lantern only comes at night. */
  powerShares: {
    push: 3, clone: 3, rebirth: 3, sword: 2.4, shield: 2.4,
    bomb: 3, chili: 3, boomerang: 3, tilaok: 2.6,
    eggshell: 3, decoy: 2.6, hatch: 1.6,
    slow: 3, boots: 3, tiny: 2.4, hook: 2.6,
    magnet: 2.4, golden: 2, egg: 2.4, fiesta: 2.6,
    corn: 2.2, balut: 3, rocket: 2.4, gun: 2.4, lantern: 5,
  },

  /** On top of one point for every metre. */
  points: {
    coin: 10, gush: 20, smash: 25, push: 10, slice: 10, corn: 10, close: 15, home: 500, warp: 200, risk: 300, glitch: 1500, page: 100, blast: 10, stun: 10, sent: 50,
    boss: {
      eagle: 450, dragon: 400, medusa: 400, aliens: 400, yeti: 350, zeus: 450, poseidon: 450, nomads: 350, airship: 400, king: 400, queen: 450, witch: 600, rival: 800,
    },
  },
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

  /**
   * Equipment gets better with coins, up to level `most`. Each level adds this share to what an item does well, and takes this share
   * off what it does badly. `costs` are the prices of level 2, 3 and so on. Good armor costs more: see `EQUIPMENT`.
   */
  upgrades: { most: 5, better: 0.1, milder: 0.15, costs: [250, 600, 1_400, 3_000] },

  /** He holds at most so many of the things that the round button uses, the newest first. */
  items: { most: 3 },
  /** The last second of every power flashes. */
  ending: 1,

  /** The egg falls for so many seconds. Then it clears everything lower than him, this many metres ahead. */
  bomb: { falls: 0.4, metres: 110 },
  /** He breathes fire this far, and this wide around him. */
  chili: { seconds: 3, metres: 48, wide: 3.4 },
  /** Flies so many metres out and back, and hits what is this close to it. It comes back wider. */
  boomerang: { seconds: 1.3, metres: 80, out: 4, back: 9 },
  /** Everything alive this many metres ahead drops out of the sky. */
  tilaok: { metres: 140 },
  /** Takes one hit. The pieces hit enemies this near. */
  eggshell: { metres: 60, safe: 1.4 },
  /** Enemies fly at the wooden chick for so many seconds, from this many metres ahead. */
  decoy: { seconds: 7, metres: 60 },
  /** After a crash he hatches once more, and nothing can hurt him for a while. */
  hatch: { safe: 3, metres: 60 },
  /** Bounces off heads. Every bounce is worth `points` more than the one before. */
  boots: { seconds: 10, points: 25, up: 9 },
  /** A swing on the rope: this much faster, for so many seconds. */
  hook: { seconds: 1.5, speed: 1.55, safeAfter: 0.5 },
  /** Carry the golden egg this long without a hit, and it is worth so many points. */
  egg: { seconds: 12, points: 400 },
  /** Enemies turn into coins, this many metres ahead. */
  fiesta: { seconds: 5, metres: 90 },
  /** The chance that the balut does him good. */
  balut: { good: 0.65 },
  /** What a bad balut does: left is right, or he is as heavy as a stone. */
  dizzy: { seconds: 4 },
  heavy: { seconds: 4, sink: 4.5 },
  /** Opens an entrance right in front of him and an exit this many metres further. Nothing in between can hurt him. */
  gun: { metres: 95, opens: 0.45 },
  /** Pulls him along this much faster. Let go in time: after so many seconds it explodes. Holding on longer pays more. */
  rocket: { seconds: 3.2, speed: 2.1, safeAfter: 1, points: 200 },

  /** Everything around him slows down to this share of its speed. He steers as fast as ever. */
  slow: { seconds: 3, speed: 0.5 },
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
  ...START, from: 3000, name: 'Danger zone!', worth: 1.5, speed: 1.13, clearance: 0.89, seconds: 0.83, reach: 0.69, rescues: 0.6, pairs: 0.45,
  rage: { extra: 4, more: 0.2, rest: 0.6, aims: 0.4, furious: 2 },
};
const MOVING: Stage = {
  ...DANGER, from: 7500, name: 'Moving gaps!', speed: 1.16, seconds: 0.82, reach: 0.7, slides: 0.6,
  rage: { extra: 6, more: 0.3, rest: 0.45, aims: 0.55, furious: 3 },
};
const NIGHT: Stage = {
  ...MOVING, from: 10000, name: 'Night flight!', worth: 2, rescues: 0.5, slides: 0.5, bolts: 0.18, dark: 1,
  rage: { extra: 9, more: 0.4, rest: 0.3, aims: 0.7, furious: 4 },
};
const NIGHTMARE: Stage = {
  ...NIGHT, from: 15000, name: 'Nightmare!', speed: 1.2, clearance: 0.87, seconds: 0.8, faster: 0.055, fastest: 1.23,
  reach: 0.7, rescues: 0.4, pairs: 0.75, triples: 0.45, slides: 0.65, eagles: 2, dread: 1,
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
