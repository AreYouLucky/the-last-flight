import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Playlist } from '../src/sound/playlist.ts';
import { seeded } from './pilot.ts';

test('the mix plays everything before it repeats, and never the same track twice in a row', () => {
  for (let seed = 1; seed <= 50; seed += 1) {
    const all = ['a', 'b', 'c', 'd'];
    const playlist = new Playlist(all, seeded(seed));
    const played = Array.from({ length: 40 }, () => playlist.next());
    for (let round = 0; round < 10; round += 1) {
      assert.deepEqual(played.slice(round * 4, round * 4 + 4).sort(), all);
    }
    for (let i = 1; i < played.length; i += 1) assert.notEqual(played[i], played[i - 1], `seed ${seed}, track ${i}`);
  }
});

test('a mix of one track just goes on', () => {
  const playlist = new Playlist(['only']);
  assert.equal(playlist.next(), 'only');
  assert.equal(playlist.next(), 'only');
});
