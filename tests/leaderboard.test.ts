import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { STAGES, TUNING } from '../src/config.ts';
import { cleanName } from '../src/board.ts';
import { EQUIPMENT, SLOTS } from '../src/flight/equipment.ts';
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
  await db.exec('reset role; truncate public.flights; set role anon;');
});

test('a player keeps one row with their best flight', async () => {
  assert.equal(await submit(ANA, 'Ana', 500), 1);
  assert.equal(await submit(BEN, 'Ben', 900, 40, 'swallow'), 1);
  assert.equal(await submit(ANA, 'Ana', 300, 20, 'albatross'), 2);
  assert.deepEqual(await board(), [{ name: 'Ben', points: 900, wings: 'swallow' }, { name: 'Ana', points: 500, wings: 'canvas' }]);
  assert.equal(await submit(ANA, '  Ana   Reyes ', 1200, 50, 'albatross'), 1);
  assert.deepEqual((await board())[0], { name: 'Ana Reyes', points: 1200, wings: 'albatross' });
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
  await assert.rejects(submit(ANA, 'Ana', 9000, 60, 'canvas', 1000), /impossible_flight/);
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
  for (const slot of SLOTS) {
    const { rows } = await db.query<{ rule: string }>(
      `select pg_get_constraintdef(oid) as rule from pg_constraint where conname = 'flights_${slot}_check'`,
    );
    for (const item of EQUIPMENT[slot]) assert.match(rows[0].rule, new RegExp(`'${item.id}'`));
  }
  const fastest = SLOTS.reduce<number>((speed, slot) => speed * Math.max(...EQUIPMENT[slot].map((item) => item.effects.speed ?? 1)), TUNING.difficulty.speed.end * TUNING.firework.speed * Math.max(...STAGES.map((stage) => stage.speed * stage.fastest)));
  assert.ok(fastest <= 130, `the fastest kit flies ${fastest} m/s`);
});
