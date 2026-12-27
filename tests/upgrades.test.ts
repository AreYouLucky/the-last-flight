import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STAGES, TUNING } from '../src/config.ts';
import { EQUIPMENT, FIRST_KIT, type Kit, SLOTS, costOf, handlingOf, heartsOf, improve, itemIn, levelOf, plainHandling, readKit } from '../src/flight/equipment.ts';
import { Flight } from '../src/flight/flight.ts';
import { seeded, stepFairly } from './pilot.ts';

const { most } = TUNING.upgrades;
const everything = SLOTS.flatMap((slot) => EQUIPMENT[slot].map((item) => ({ slot, item })));
const best = Object.fromEntries(everything.map(({ item }) => [item.id, most]));

test('coins make every item better, up to the last level', () => {
  for (const { slot, item } of everything) {
    let kit: Kit = { ...FIRST_KIT, [slot]: item.id };
    if (item.upgrade === '') {
      assert.equal(costOf(kit, item), null);
      continue;
    }
    if (item.price) {
      assert.equal(levelOf(kit, item), 0);
      assert.equal(costOf(kit, item), item.price);
      kit = improve(kit, item);
    }
    let last = item.price ?? 0;
    for (let level = 1; level < most; level++) {
      const [before, cost] = [handlingOf(kit), costOf(kit, item)];
      assert.equal(levelOf(kit, item), level);
      assert.ok(cost! > (level === 1 ? 0 : last), `${item.id} level ${level + 1} costs ${cost}`);
      last = cost!;
      kit = improve(kit, item);
      const after = handlingOf(kit);
      for (const key of Object.keys(after) as (keyof typeof after)[]) {
        const gain = (after[key] - before[key]) * (['sink', 'wind', 'wet', 'murk'].includes(key) ? -1 : 1);
        assert.ok(gain >= -1e-9, `${item.id} level ${level + 1} makes ${key} worse`);
      }
      assert.notDeepEqual(after, before);
    }
    assert.equal(costOf(kit, item), null);
  }
});

test('armor adds hearts, and the best level one more', () => {
  const wear = (armor: string, level: number): Kit => ({ ...FIRST_KIT, armor, levels: { [armor]: level } });
  assert.equal(new Flight(FIRST_KIT).hearts, TUNING.hearts.first);
  for (const [armor, hearts] of [['padded', 1], ['iron', 2], ['scale', 3]] as const) {
    assert.equal(heartsOf(wear(armor, 1)), hearts);
    assert.equal(heartsOf(wear(armor, most)), hearts + 1);
    const flight = new Flight(wear(armor, 1), seeded(1));
    assert.equal(flight.hearts, TUNING.hearts.first + hearts);
    for (let i = 0; i < 9; i++) flight.grant('rebirth');
    assert.equal(flight.hearts, TUNING.hearts.most + hearts);
  }
});

test('a save keeps the levels, and armor he did not pay for comes off', () => {
  const mine: Kit = { ...FIRST_KIT, armor: 'iron', levels: { iron: 2, kite: 5 } };
  assert.deepEqual(readKit(JSON.parse(JSON.stringify(mine))), mine);
  assert.equal(readKit({ ...mine, levels: {} }).armor, 'none');
  assert.deepEqual(readKit({ ...mine, levels: { iron: 99, kite: -1, none: 3, hat: 2, canvas: 'x' } }).levels, { iron: most });
  // From before there were upgrades.
  assert.deepEqual(readKit({ wings: 'swallow', engine: 'kettle', tail: 'kite', head: 'lamp', canvas: 1, trim: 2 }), { ...FIRST_KIT, wings: 'swallow', engine: 'kettle', tail: 'kite', head: 'lamp', canvas: 1, trim: 2 });
});

test('the course stays the same, so better equipment makes it easier', () => {
  const kit: Kit = { ...FIRST_KIT, tail: 'kite', levels: best };
  assert.deepEqual(plainHandling(kit), handlingOf({ ...kit, levels: {} }));
  const [plain, better] = [{ ...kit, levels: {} }, kit].map((one) => new Flight(one, seeded(4)));
  assert.deepEqual(better.obstacles.slice(0, 2).map(({ path }) => path), plain.obstacles.slice(0, 2).map(({ path }) => path));
});

test('there is always a way through with the best equipment and the heaviest armor', () => {
  const kits: Kit[] = [
    { ...FIRST_KIT, levels: best },
    { ...FIRST_KIT, wings: 'swallow', engine: 'propeller', tail: 'rudder', levels: best },
    { ...FIRST_KIT, wings: 'albatross', engine: 'kettle', head: 'rainhat', levels: best },
    { ...FIRST_KIT, armor: 'iron', levels: { iron: 1 } },
    { ...FIRST_KIT, wings: 'albatross', engine: 'kettle', head: 'rainhat', armor: 'iron', levels: { iron: 1 } },
    { ...FIRST_KIT, wings: 'swallow', engine: 'kettle', head: 'lamp', armor: 'scale', levels: { scale: 1 } },
  ];
  for (const kit of kits) {
    for (let seed = 1; seed <= 8; seed++) {
      const flight = new Flight(kit, seeded(seed * 17));
      if (seed > 5) flight.bonus = STAGES[seed - 4].from - 500;
      while (flight.at < 5_000) {
        stepFairly(flight);
        assert.ok(!flight.crashed, `${SLOTS.map((slot) => itemIn(slot, kit[slot]).id).join(' ')}, seed ${seed}: crashed at ${flight.metres} m in ${flight.conditions.sky}`);
      }
    }
  }
});
