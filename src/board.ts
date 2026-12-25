import type { Kit } from './flight/equipment.ts';

/** The leaderboard, kept in Supabase. See docs/GO_LIVE.md for how to connect it. */
const URL_BASE = (import.meta.env?.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
/** The publishable key. It is made to be seen: the database decides what it may do. */
const KEY = import.meta.env?.VITE_SUPABASE_KEY ?? '';

export const boardConnected = URL_BASE !== '' && KEY !== '';

export interface Entry {
  name: string;
  points: number;
  metres: number;
  /** Not on the daily board, where everyone wears the same. */
  wings?: string;
}

export interface Submission {
  player: string;
  name: string;
  points: number;
  metres: number;
  seconds: number;
  kit: Kit;
  /** Set for a daily flight, which has a board of its own. */
  day?: string | null;
}

export const NAME_HELP = 'Use 2 to 16 letters or numbers.';

/** Tidies a name, or returns null if it can't go on the board. The database checks the same rule. */
export function cleanName(typed: string): string | null {
  const name = typed.normalize('NFC').trim().replace(/\s+/g, ' ');
  return /^[\p{L}\p{N}][\p{L}\p{N} _.'-]{1,15}$/u.test(name) ? name : null;
}

async function ask(path: string, options: RequestInit = {}): Promise<unknown> {
  const response = await fetch(`${URL_BASE}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: KEY, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  const answer: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error((answer as { message?: string } | null)?.message ?? `Status ${response.status}`);
  return answer;
}

export async function bestFlights(): Promise<Entry[]> {
  return (await ask('flights?select=name,points,metres,wings&order=points.desc,flown_at.asc&limit=20')) as Entry[];
}

export async function bestToday(day: string): Promise<Entry[]> {
  return (await ask(`daily_flights?select=name,points,metres&day=eq.${day}&order=points.desc,flown_at.asc&limit=20`)) as Entry[];
}

/** True if this went wrong because the script for the daily flight was not run in Supabase yet. */
export const isMissing = (error: unknown) => error instanceof Error && /could not find|does not exist|not found/i.test(error.message);

/** Changes a player's name on a leaderboard they are on. Sends the shortest flight there is: it never replaces a better one, but the name always changes. */
export const renamePlayer = (player: string, name: string, kit: Kit, day: string | null) => submitFlight({ player, name, kit, day, points: 1, metres: 1, seconds: 1 });

/** Sends a flight and returns the player's place on the board. */
export async function submitFlight({ player, name, points, metres, seconds, kit, day }: Submission): Promise<number> {
  if (day) {
    return Number(await ask('rpc/submit_daily_flight', {
      method: 'POST',
      body: JSON.stringify({
        p_day: day, p_player: player, p_name: name, p_points: points, p_metres: metres, p_seconds: Math.round(seconds * 100) / 100,
      }),
    }));
  }
  const place = await ask('rpc/submit_flight', {
    method: 'POST',
    body: JSON.stringify({
      p_player: player, p_name: name, p_points: points, p_metres: metres,
      p_seconds: Math.round(seconds * 100) / 100,
      p_wings: kit.wings, p_engine: kit.engine, p_tail: kit.tail, p_head: kit.head,
    }),
  });
  return Number(place);
}
