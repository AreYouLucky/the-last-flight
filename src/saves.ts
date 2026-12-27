import { type Kit, readKit } from './flight/equipment.ts';
import { readPages } from './flight/pages.ts';
import { NORMAL, SENSITIVITIES, STEERINGS, type Steering } from './steering.ts';

// No game title in the keys, so a rename does not wipe anyone's progress.
const BEST = 'chicken-3d.best-points';
/** Before there were points, a flight was worth its metres. */
const OLD_BEST = 'chicken-3d.best-metres';
/** The day of the last daily flight, and the most points on it. */
const DAILY = 'chicken-3d.daily';
const RUSH = 'chicken-3d.rush';
const STORY = 'chicken-3d.story-seen';
const KIT = 'chicken-3d.kit';
const NAME = 'chicken-3d.name';
const PLAYER = 'chicken-3d.player';
/** The leaderboards this player is on. */
const ON_BOARDS = 'chicken-3d.on-boards';
const WARDROBE = 'chicken-3d.wardrobe';
const MISSIONS = 'chicken-3d.missions';
const HOME = 'chicken-3d.been-home';
const PAGES = 'chicken-3d.pages';
const MUSIC = 'chicken-3d.music';
const SOUND = 'chicken-3d.sound';
const VOLUMES = 'chicken-3d.volumes';
const STEERING = 'chicken-3d.steering';
const SENSITIVITY = 'chicken-3d.sensitivity';
const STEERED = 'chicken-3d.steered-by';
const TAUGHT = 'chicken-3d.taught';
const VIBRATION = 'chicken-3d.vibration';
const VISITS = 'chicken-3d.visits';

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
export function saveName(name: string): void {
  write(ON_BOARDS, JSON.stringify(loadOnBoards()));
  write(NAME, name);
}
/** Whether they have a flight on the leaderboard of all time, and the day of their last one on a daily leaderboard. */
export function loadOnBoards(): { all: boolean; day: string | null; rush: boolean } {
  const saved = readJson(ON_BOARDS) as { all?: unknown; day?: unknown; rush?: unknown } | null;
  // Before this was saved, a name was only kept after a flight was saved.
  if (!saved) return { all: loadName() !== '', day: null, rush: false };
  return { all: saved.all === true, day: typeof saved.day === 'string' ? saved.day : null, rush: saved.rush === true };
}
export const markOnBoard = (board: Partial<ReturnType<typeof loadOnBoards>>) => write(ON_BOARDS, JSON.stringify({ ...loadOnBoards(), ...board }));

export const loadKit = (): Kit => readKit(readJson(KIT));
export const saveKit = (kit: Kit) => write(KIT, JSON.stringify(kit));

export function loadBest(): number {
  const saved = Number(read(BEST) ?? read(OLD_BEST));
  return Number.isFinite(saved) && saved > 0 ? Math.floor(saved) : 0;
}
export const saveBest = (points: number) => write(BEST, String(points));
/** The most points in the daily flight of this day. */
export function loadDaily(day: string): number {
  const saved = readJson(DAILY) as { day?: unknown; points?: unknown } | null;
  return saved?.day === day && Number.isInteger(saved.points) ? Math.max(0, saved.points as number) : 0;
}
export const saveDaily = (day: string, points: number) => write(DAILY, JSON.stringify({ day, points }));
/** The best boss rush: how many bosses he beat, and how fast. */
export function loadRush(): { bosses: number; seconds: number } {
  const saved = readJson(RUSH) as { bosses?: unknown; seconds?: unknown } | null;
  const sound = Number.isInteger(saved?.bosses) && Number(saved?.seconds) > 0;
  return sound ? { bosses: Number(saved!.bosses), seconds: Number(saved!.seconds) } : { bosses: 0, seconds: 0 };
}
export const saveRush = (best: { bosses: number; seconds: number }) => write(RUSH, JSON.stringify(best));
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
/** True once they have taken off, for any kind of flight. */
export const hasFlown = () => read(STEERED) !== null || loadBest() > 0;
/** True once they have been through the lesson. */
export const isTaught = () => read(TAUGHT) === 'yes';
export const markTaught = () => write(TAUGHT, 'yes');
export const vibrationOn = () => read(VIBRATION) !== 'off';
export const saveVibration = (on: boolean) => write(VIBRATION, on ? 'on' : 'off');
/** The daily gifts. */
export const loadVisits = () => readJson(VISITS);
export const saveVisits = (state: unknown) => write(VISITS, JSON.stringify(state));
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
/** How many pages of his notebook he has found. */
export const loadPages = () => readPages(readJson(PAGES));
export const savePages = (count: number) => write(PAGES, String(count));
export const storySeen = () => read(STORY) === 'yes';
export const markStorySeen = () => write(STORY, 'yes');
