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
  wings: string;
}

export interface Submission {
  player: string;
  name: string;
  points: number;
  metres: number;
  seconds: number;
  kit: Kit;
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

/** Sends a flight and returns the player's place on the board. */
export async function submitFlight({ player, name, points, metres, seconds, kit }: Submission): Promise<number> {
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
