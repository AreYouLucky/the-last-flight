import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { STAGES, TUNING } from '../src/config.ts';
import { cleanName } from '../src/board.ts';
import { today } from '../src/flight/daily.ts';
import { BOARD_SLOTS, EQUIPMENT, FIRST_KIT, handlingOf } from '../src/flight/equipment.ts';
import { openDatabase } from '../supabase/local.ts';

let db: PGlite;
const ANA = '00000000-0000-4000-8000-00000000000a';
const BEN = '00000000-0000-4000-8000-00000000000b';

/** Sends a flight the way the game does: as a visitor who isn't signed in. */
async function submit(player: string, name: string | null, points: number, seconds = points / 25, wings = 'canvas', metres = points): Promise<number> {
  const { rows } = await db.query<{ place: number }>(
    'select public.submit_flight($1, $2, $3, $4, $5, $6, $7, $8, $9) as place',
    [player, name, points, metres, seconds, wings, 'clockwork', 'feathers', 'goggles'],
  );
  return rows[0].place;
}
const board = async () => (await db.query<{ name: string }>('select name, points, wings from public.flights order by points desc, flown_at')).rows;

before(async () => {
  db = await openDatabase();
});
beforeEach(async () => {
  await db.exec('reset role; truncate public.flights, public.daily_flights, public.rush_flights, public.challenges; set role anon;');
});

test('a player keeps one row with their best flight', async () => {
  assert.equal(await submit(ANA, 'Ana', 500), 1);
  assert.equal(await submit(BEN, 'Ben', 900, 40, 'swallow'), 1);
  assert.equal(await submit(ANA, 'Ana', 300, 20, 'albatross'), 2);
  assert.deepEqual(await board(), [{ name: 'Ben', points: 900, wings: 'swallow' }, { name: 'Ana', points: 500, wings: 'canvas' }]);
  assert.equal(await submit(ANA, '  Ana   Reyes ', 1200, 50, 'albatross'), 1);
  assert.deepEqual((await board())[0], { name: 'Ana Reyes', points: 1200, wings: 'albatross' });
});

test('a new name in the profile changes the name and nothing else', async () => {
  await submit(ANA, 'Ana', 500);
  await submit(BEN, 'Ben', 900);
  // What `renamePlayer` sends.
  assert.equal(await submit(ANA, 'Annie', 1, 1, 'swallow', 1), 2);
  assert.deepEqual(await board(), [{ name: 'Ben', points: 900, wings: 'canvas' }, { name: 'Annie', points: 500, wings: 'canvas' }]);
});

test('points decide the order, not metres', async () => {
  await submit(ANA, 'Ana', 1500, 60, 'canvas', 1400);
  assert.equal(await submit(BEN, 'Ben', 2100, 60, 'canvas', 1200), 1);
  assert.deepEqual((await board()).map(({ name }) => name), ['Ben', 'Ana']);
});

test('flights saved before there were points keep their place', async () => {
  const old = new PGlite();
  await old.exec('create role anon nologin; create role authenticated nologin;');
  const read = (name: string) => readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8');
  await old.exec(await read('20261224000000_leaderboard.sql'));
  await old.query(`select public.submit_flight('${ANA}', 'Ana', 700, 30, 'canvas', 'clockwork', 'feathers', 'goggles')`);
  await old.exec(await read('20261224120000_points.sql'));
  const saved = [{ name: 'Ana', points: 700, metres: 700 }];
  assert.deepEqual((await old.query('select name, points, metres from public.flights')).rows, saved);
  await old.exec(await read('20261225000000_stages.sql'));
  assert.deepEqual((await old.query('select name, points, metres from public.flights')).rows, saved);
  await old.exec(await read('20261225120000_daily.sql'));
  assert.deepEqual((await old.query('select name, points, metres from public.flights')).rows, saved);
  await old.exec(await read('20261227000000_rush_and_races.sql'));
  assert.deepEqual((await old.query('select name, points, metres from public.flights')).rows, saved);
});

test('visitors cannot write to the table or read the secret player ids', async () => {
  await submit(ANA, 'Ana', 500);
  for (const query of [
    `insert into public.flights (player, name, points, metres, seconds, wings, engine, tail, head) values ('${BEN}', 'Ben', 9999, 9999, 1, 'canvas', 'clockwork', 'feathers', 'goggles')`,
    'update public.flights set points = 1',
    'delete from public.flights',
    'truncate public.flights',
    'select player from public.flights',
    'select * from public.flights',
  ]) {
    await assert.rejects(db.query(query), /permission denied/, query);
  }
  assert.equal((await board()).length, 1);
});

test('impossible flights and bad names are refused', async () => {
  await assert.rejects(submit(ANA, 'Ana', 5000, 20), /impossible_flight/);
  await assert.rejects(submit(ANA, 'Ana', 0, 20), /impossible_flight/);
  // More points than there are coins for, or fewer than the distance.
  await assert.rejects(submit(ANA, 'Ana', 61_000, 60, 'canvas', 1000), /impossible_flight/);
  assert.equal(await submit(BEN, 'Ben', 30_000, 130, 'canvas', 7000), 1, 'a great flight through every stage');
  await db.exec('reset role; truncate public.flights; set role anon;');
  await assert.rejects(submit(ANA, 'Ana', 500, 60, 'canvas', 1000), /impossible_flight/);
  await assert.rejects(submit(ANA, 'Ana', 500, 20, 'rocket'), /check constraint/);
  for (const name of ['', 'A', ' ', 'x'.repeat(17), '<b>hi</b>', '-Ana', null]) {
    await assert.rejects(submit(ANA, name, 500), /bad_name/, String(name));
  }
  assert.equal((await board()).length, 0);
});

test('the game and the database agree on names', async () => {
  for (const name of ['Ana', "O'Neil", 'Niño', 'José R.', '小鸟', 'x_1-2', 'A', '<b>', '!!', 'x'.repeat(17)]) {
    const allowed = await submit(ANA, name, 500).then(() => true, () => false);
    assert.equal(cleanName(name) !== null, allowed, name);
  }
  assert.equal(cleanName('  Ana   Reyes '), 'Ana Reyes');
});

test('a flood of new players is slowed down, but known players can still save', async () => {
  const id = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
  for (let i = 0; i < 40; i++) await submit(id(i), `Bot ${i}`, 100 + i);
  await assert.rejects(submit(id(99), 'Bot 99', 100), /too_busy/);
  assert.equal(await submit(id(0), 'Bot 0', 5000), 1);
});

test('the database knows every item, and no equipment beats its speed limit', async () => {
  for (const slot of BOARD_SLOTS) {
    const { rows } = await db.query<{ rule: string }>(
      `select pg_get_constraintdef(oid) as rule from pg_constraint where conname = 'flights_${slot}_check'`,
    );
    for (const item of EQUIPMENT[slot]) assert.match(rows[0].rule, new RegExp(`'${item.id}'`));
  }
  // Every item at its best level.
  const levels = Object.fromEntries(BOARD_SLOTS.flatMap((slot) => EQUIPMENT[slot].map(({ id }) => [id, TUNING.upgrades.most])));
  const speed = handlingOf({ ...FIRST_KIT, wings: 'swallow', engine: 'kettle', levels }).speed;
  const fastest = speed * TUNING.difficulty.speed.end * TUNING.firework.speed * Math.max(...STAGES.map((stage) => stage.speed * stage.fastest));
  assert.ok(fastest <= 130, `the fastest kit flies ${fastest} m/s`);
});

/** Sends a daily flight. The database knows by itself what day it is in the Philippines. */
async function submitDaily(player: string, name: string, points: number, day = today(), metres = points): Promise<number> {
  const { rows } = await db.query<{ place: number }>(
    'select public.submit_daily_flight($1, $2, $3, $4, $5, $6) as place', [day, player, name, points, metres, metres / 25],
  );
  return rows[0].place;
}
const dayAt = (days: number) => today(Date.now() + days * 24 * 3600_000);

test('every day has its own leaderboard, with one row for each player', async () => {
  assert.equal(await submitDaily(ANA, 'Ana', 500), 1);
  assert.equal(await submitDaily(BEN, 'Ben', 900), 1);
  assert.equal(await submitDaily(ANA, 'Ana', 300), 2);
  assert.equal(await submitDaily(ANA, 'Ana Reyes', 1200), 1);
  // A flight that began before midnight counts for the day before.
  assert.equal(await submitDaily(BEN, 'Ben', 700, dayAt(-1)), 1);
  const best = async (day: string) => (await db.query('select name, points from public.daily_flights where day = $1 order by points desc', [day])).rows;
  assert.deepEqual(await best(today()), [{ name: 'Ana Reyes', points: 1200 }, { name: 'Ben', points: 900 }]);
  assert.deepEqual(await best(dayAt(-1)), [{ name: 'Ben', points: 700 }]);
  assert.equal((await board()).length, 0, 'the normal leaderboard stays as it was');
});

test('the daily leaderboard is as safe as the normal one', async () => {
  for (const day of [dayAt(-2), dayAt(1), null]) await assert.rejects(submitDaily(ANA, 'Ana', 500, day as string), /day_over/);
  await assert.rejects(submitDaily(ANA, 'Ana', 61_000, today(), 1000), /impossible_flight/);
  await assert.rejects(submitDaily(ANA, '<b>', 500), /bad_name/);
  await submitDaily(ANA, 'Ana', 500);
  for (const query of [
    `insert into public.daily_flights (day, player, name, points, metres, seconds) values (now(), '${BEN}', 'Ben', 9999, 9999, 1)`,
    'update public.daily_flights set points = 1',
    'delete from public.daily_flights',
    'select player from public.daily_flights',
  ]) await assert.rejects(db.query(query), /permission denied/, query);
});

test('daily: a flood of new players is slowed down', async () => {
  const id = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
  for (let i = 0; i < 40; i++) await submitDaily(id(i), `Bot ${i}`, 100 + i);
  await assert.rejects(submitDaily(id(99), 'Bot 99', 100), /too_busy/);
  assert.equal(await submitDaily(id(0), 'Bot 0', 5000), 1);
});

async function submitRush(player: string, name: string, seconds: number, wings = 'canvas'): Promise<number> {
  const { rows } = await db.query<{ place: number }>('select public.submit_rush($1, $2, $3, $4) as place', [player, name, seconds, wings]);
  return rows[0].place;
}

test('boss rush: the fastest time wins, and a slower one changes nothing but the name', async () => {
  assert.equal(await submitRush(ANA, 'Ana', 412.345), 1);
  assert.equal(await submitRush(BEN, 'Ben', 390, 'swallow'), 1);
  assert.equal(await submitRush(ANA, 'Ana R', 500, 'albatross'), 2);
  const rows = async () => (await db.query('select name, seconds::float as seconds, wings from public.rush_flights order by seconds')).rows;
  assert.deepEqual(await rows(), [{ name: 'Ben', seconds: 390, wings: 'swallow' }, { name: 'Ana R', seconds: 412.35, wings: 'canvas' }]);
  assert.equal(await submitRush(ANA, 'Ana R', 380, 'albatross'), 1);
  assert.equal((await rows()).length, 2);
});

test('the boss rush board is as safe as the others', async () => {
  for (const seconds of [0, 59, 4000]) await assert.rejects(submitRush(ANA, 'Ana', seconds), /impossible_flight/);
  await assert.rejects(submitRush(ANA, '<b>', 400), /bad_name/);
  await assert.rejects(submitRush(ANA, 'Ana', 400, 'rocket'), /check constraint/);
  await submitRush(ANA, 'Ana', 400);
  for (const query of [
    `insert into public.rush_flights (player, name, seconds, wings) values ('${BEN}', 'Ben', 61, 'canvas')`,
    'update public.rush_flights set seconds = 61',
    'delete from public.rush_flights',
    'select player from public.rush_flights',
  ]) await assert.rejects(db.query(query), /permission denied/, query);
});

const PACKED = 'Ab_-9'.repeat(40);
const make = async (player: string, name = 'Ana', points = 1234, flight = PACKED) =>
  (await db.query<{ id: string }>('select public.make_challenge($1, $2, $3, $4) as id', [player, name, points, flight])).rows[0].id;
const open = async (id: string) => (await db.query<{ race: unknown }>('select public.open_challenge($1) as race', [id])).rows[0].race;

test('a race can be opened with its link, and with nothing else', async () => {
  const id = await make(ANA);
  assert.match(id, /^[a-z0-9]{10}$/);
  assert.deepEqual(await open(id), { name: 'Ana', points: 1234, flight: PACKED });
  assert.equal(await open('nothing000'), null);
  for (const query of ['select id from public.challenges', 'select * from public.challenges', 'delete from public.challenges', 'update public.challenges set points = 1']) {
    await assert.rejects(db.query(query), /permission denied/, query);
  }
  await assert.rejects(make(ANA, '<b>'), /bad_name/);
  for (const flight of ['short', 'x'.repeat(60_001), '<script>alert(1)</script>....']) await assert.rejects(make(ANA, 'Ana', 1234, flight), /check constraint/);
  await assert.rejects(make(ANA, 'Ana', 0), /check constraint/);
});

test('races don\'t fill up the database', async () => {
  const ids: string[] = [];
  for (let i = 0; i < 12; i++) ids.push(await make(ANA));
  await db.exec('reset role');
  assert.equal((await db.query('select id from public.challenges')).rows.length, 10);
  await db.exec("update public.challenges set made_at = now() - interval '91 days'");
  await db.exec('set role anon');
  const fresh = await make(BEN, 'Ben');
  await db.exec('reset role');
  assert.deepEqual((await db.query('select id from public.challenges')).rows, [{ id: fresh }]);
  await db.exec('set role anon');
  for (let i = 0; i < 39; i++) await make(`00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
  await assert.rejects(make(ANA), /too_busy/);
});
