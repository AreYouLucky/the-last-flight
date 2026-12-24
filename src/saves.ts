import { type Kit, readKit } from './flight/equipment.ts';
import { NORMAL, SENSITIVITIES, STEERINGS, type Steering } from './steering.ts';

// No game title in the keys, so a rename does not wipe anyone's progress.
const BEST = 'chicken-3d.best-points';
/** Before there were points, a flight was worth its metres. */
const OLD_BEST = 'chicken-3d.best-metres';
const STORY = 'chicken-3d.story-seen';
const KIT = 'chicken-3d.kit';
const NAME = 'chicken-3d.name';
const PLAYER = 'chicken-3d.player';
const WARDROBE = 'chicken-3d.wardrobe';
const MISSIONS = 'chicken-3d.missions';
const HOME = 'chicken-3d.been-home';
const MUSIC = 'chicken-3d.music';
const SOUND = 'chicken-3d.sound';
const VOLUMES = 'chicken-3d.volumes';
const STEERING = 'chicken-3d.steering';
const SENSITIVITY = 'chicken-3d.sensitivity';
const STEERED = 'chicken-3d.steered-by';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // Storage is blocked, for example in some private windows.
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The game still plays without saving.
  }
}

/** This player's secret on the leaderboard. Never shown to anyone. */
export function playerId(): string {
  const saved = read(PLAYER);
  if (saved && /^[0-9a-f-]{36}$/.test(saved)) return saved;
  // Not crypto.randomUUID: it is missing when testing over plain http on a phone.
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
  write(PLAYER, id);
  return id;
}
export const loadName = () => read(NAME) ?? '';
export const saveName = (name: string) => write(NAME, name);

export const loadKit = (): Kit => readKit(readJson(KIT));
export const saveKit = (kit: Kit) => write(KIT, JSON.stringify(kit));

export function loadBest(): number {
  const saved = Number(read(BEST) ?? read(OLD_BEST));
  return Number.isFinite(saved) && saved > 0 ? Math.floor(saved) : 0;
}
export const saveBest = (points: number) => write(BEST, String(points));
export const soundOn = () => read(SOUND) !== 'off';
export const saveSound = (on: boolean) => write(SOUND, on ? 'on' : 'off');
/** How loud everything is, and the music and the effects in it: from 0 to 10. */
export type Volumes = Record<'all' | 'music' | 'effects', number>;
export const LOUDEST = 10;
export function loadVolumes(): Volumes {
  const saved = readJson(VOLUMES) as Partial<Volumes> | null;
  const read = (name: keyof Volumes) => {
    const volume = saved?.[name];
    return Number.isInteger(volume) && volume! >= 0 && volume! <= LOUDEST ? volume! : LOUDEST;
  };
  // Silence is saved on its own, so the volume is still there when the sound comes back.
  return { all: Math.max(1, read('all')), music: read('music'), effects: read('effects') };
}
export const saveVolumes = (volumes: Volumes) => write(VOLUMES, JSON.stringify(volumes));
/** How this player steers, or null if they never chose. */
export const loadSteering = (): Steering | null => STEERINGS.find(({ id }) => id === read(STEERING))?.id ?? null;
export const saveSteering = (steering: Steering) => write(STEERING, steering);
export function loadSensitivity(): number {
  const saved = Number(read(SENSITIVITY) ?? NORMAL);
  return saved in SENSITIVITIES ? saved : NORMAL;
}
export const saveSensitivity = (sensitivity: number) => write(SENSITIVITY, String(sensitivity));
/** True once this way of steering has been explained. */
export const knowsSteering = (steering: Steering) => (read(STEERED) ?? '').split(' ').includes(steering);
export const markSteering = (steering: Steering) => {
  if (!knowsSteering(steering)) write(STEERED, `${read(STEERED) ?? ''} ${steering}`.trim());
};
/** The track the player picked, or null for the mix. */
export const loadTrack = () => read(MUSIC);
export const saveTrack = (id: string | null) => write(MUSIC, id ?? 'mix');
/** Anything that was saved as JSON, or null if there is nothing usable. */
function readJson(key: string): unknown {
  try {
    return JSON.parse(read(key) ?? 'null');
  } catch {
    return null;
  }
}
export const loadWardrobe = () => readJson(WARDROBE);
export const saveWardrobe = (state: unknown) => write(WARDROBE, JSON.stringify(state));
export const loadMissions = () => readJson(MISSIONS);
export const saveMissions = (state: unknown) => write(MISSIONS, JSON.stringify(state));
/** True once he has joined the birds. */
export const beenHome = () => read(HOME) === 'yes';
export const markHome = () => write(HOME, 'yes');
export const storySeen = () => read(STORY) === 'yes';
export const markStorySeen = () => write(STORY, 'yes');
