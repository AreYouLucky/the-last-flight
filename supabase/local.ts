/**
 * A stand-in for Supabase on this computer, to try the leaderboard without an
 * account: `npm run board`. It runs the real database script in a small Postgres
 * and forgets everything when it stops. Not for going live.
 */
import { readFile, readdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { PGlite } from '@electric-sql/pglite';

/** A fresh database with the same roles as Supabase, and our tables in it. */
export async function openDatabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `);
  const folder = new URL('./migrations/', import.meta.url);
  for (const file of (await readdir(folder)).sort()) await db.exec(await readFile(new URL(file, folder), 'utf8'));
  return db;
}

async function serve(port: number): Promise<void> {
  const db = await openDatabase();
  await db.exec('set role anon');

  createServer(async (request, response) => {
    const reply = (status: number, body: unknown) => {
      response.writeHead(status, {
        'content-type': 'application/json',
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'apikey, content-type',
      });
      response.end(JSON.stringify(body));
    };
    try {
      const url = new URL(request.url ?? '/', 'http://localhost');
      if (request.method === 'OPTIONS') return reply(200, null);
      if (request.method === 'GET' && url.pathname === '/rest/v1/flights') {
        const { rows } = await db.query(
          'select name, points, metres, wings from public.flights order by points desc, flown_at limit $1',
          [Number(url.searchParams.get('limit') ?? 20)],
        );
        return reply(200, rows);
      }
      if (request.method === 'GET' && url.pathname === '/rest/v1/daily_flights') {
        const { rows } = await db.query(
          'select name, points, metres from public.daily_flights where day = $1 order by points desc, flown_at limit $2',
          [(url.searchParams.get('day') ?? '').replace('eq.', ''), Number(url.searchParams.get('limit') ?? 20)],
        );
        return reply(200, rows);
      }
      if (request.method === 'POST' && url.pathname === '/rest/v1/rpc/submit_daily_flight') {
        let body = '';
        for await (const part of request) body += part;
        const f = JSON.parse(body);
        const { rows } = await db.query<{ place: number }>(
          'select public.submit_daily_flight($1, $2, $3, $4, $5, $6) as place',
          [f.p_day, f.p_player, f.p_name, f.p_points, f.p_metres, f.p_seconds],
        );
        return reply(200, rows[0].place);
      }
      if (request.method === 'POST' && url.pathname === '/rest/v1/rpc/submit_flight') {
        let body = '';
        for await (const part of request) body += part;
        const f = JSON.parse(body);
        const { rows } = await db.query<{ place: number }>(
          'select public.submit_flight($1, $2, $3, $4, $5, $6, $7, $8, $9) as place',
          [f.p_player, f.p_name, f.p_points, f.p_metres, f.p_seconds, f.p_wings, f.p_engine, f.p_tail, f.p_head],
        );
        return reply(200, rows[0].place);
      }
      return reply(404, { message: 'Not found' });
    } catch (error) {
      return reply(400, { message: error instanceof Error ? error.message : String(error) });
    }
  }).listen(port, () => console.log(`Practice leaderboard on http://localhost:${port}`));
}

if (import.meta.main) await serve(54321);
