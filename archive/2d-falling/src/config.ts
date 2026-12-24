/**
 * Every value worth tweaking lives here. Save the file while `npm run dev` is
 * running and the game reloads with the new numbers.
 *
 * Units: distances are in game pixels (the game is 720 wide), speeds in pixels
 * per second, accelerations in pixels per second squared.
 */

/** The game's name. It may change before launch: change it here only. */
export const GAME_TITLE = 'The Last Flight';

export const TUNING = {
  /** How hard the chick is pulled down until he reaches the current fall speed. */
  gravity: 1400,

  steering: {
    /** How quickly he picks up sideways speed. Higher = snappier, lower = floatier. */
    acceleration: 2600,
    /** Fastest sideways speed. */
    maxSpeed: 560,
    /** How quickly he stops drifting after you let go. Lower = longer glide. */
    drag: 1500,
    /** How far he leans when gliding at full speed, in degrees. */
    maxTilt: 28,
  },

  /** Each `start` value drifts towards its `end` value the further he falls. */
  difficulty: {
    /** Metres fallen when the game is halfway from `start` to `end`. Lower = gets hard sooner. */
    halfwayMetres: 600,
    fallSpeed: { start: 520, end: 1000 },
    /** Width of the opening beside or between branches. He is about 56 wide. */
    gapWidth: { start: 300, end: 170 },
    /** Seconds of falling between one row of branches and the next. */
    secondsBetweenRows: { start: 1.35, end: 0.9 },
  },

  branches: {
    thickness: 36,
    /** Chance (0 to 1) that a row has branches on both sides instead of one. */
    bothSidesChance: 0.5,
    /** Clear fall before the first row. */
    firstRowDistance: 1300,
    /**
     * Share (0 to 1) of what the steering can really cover that the course may
     * ask for between two rows. Keep it under about 0.8 so gaps stay reachable.
     */
    reach: 0.65,
  },

  chick: {
    /** Drawn size, and the smaller circle that counts as a hit. */
    radius: 28,
    hitRadius: 24,
    /** His height on the screen, from 0 (top) to 1 (bottom). Lower = see further ahead. */
    screenHeight: 0.24,
  },

  /** The hop off the ledge at the start of a run. */
  jump: { up: 420, sideways: 480 },

  /** Pixels per metre, for the score only. */
  pixelsPerMetre: 50,

  /** Presses are ignored for this long after a crash, so steering taps don't skip the score. */
  restartDelayMs: 300,
} as const;

/** Layout of the game world. The height grows to match taller phone screens. */
export const WORLD = {
  width: 720,
  minHeight: 1280,
  wallWidth: 44,
} as const;

/** Grey-box colours. Only the chick has a colour of his own. */
export const COLORS = {
  sky: 0xd5d9de,
  skyMark: 0xc6cbd2,
  wall: 0x7d848e,
  wallMark: 0x68707a,
  branch: 0x3c424b,
  chick: 0xf2b01e,
  wings: 0x8a5a2b,
  text: '#23272e',
  panel: 0xf4f5f7,
} as const;
