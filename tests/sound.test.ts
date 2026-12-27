import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import type { EffectName } from '../src/sound/effects.ts';

// Vite turns a recording into its address. Node has to be told.
registerHooks({
  load: (url, context, next) => (
    /\.(wav|mp3)(\?|$)/.test(url) ? { format: 'module', source: `export default ${JSON.stringify(url)};`, shortCircuit: true } : next(url, context)),
});
const { EFFECTS } = await import('../src/sound/effects.ts');

/** More sources than any effect needs. One that never stops making them freezes the game. */
const MOST = 1000;

/** Just enough of an audio context to count what an effect plays, and how long. */
function pretend() {
  const played = { sources: 0, end: 0 };
  const param = () => new Proxy({ value: 0 }, { get: (own, key) => (key in own ? own[key as 'value'] : () => param()), set: () => true });
  const node = (): unknown => new Proxy({} as Record<string, unknown>, {
    get: (own, key: string) => {
      if (key === 'connect') return (to: unknown) => to;
      if (key === 'start') {
        return () => {
          played.sources += 1;
          if (played.sources > MOST) throw new Error('it never ends');
        };
      }
      if (key === 'stop') return (at: number) => { played.end = Math.max(played.end, at); };
      return own[key] ??= param();
    },
  });
  const context = new Proxy({} as Record<string, unknown>, {
    get: (_, key: string) => {
      if (key === 'sampleRate') return 8000;
      if (key === 'currentTime') return 0;
      if (key === 'createBuffer') return (_channels: number, length: number) => ({ length, duration: length / 8000, getChannelData: () => new Float32Array(length) });
      return () => node();
    },
  });
  return { context: context as unknown as BaseAudioContext, out: node() as AudioNode, played };
}

test('every sound in the game comes to an end', () => {
  for (const name of Object.keys(EFFECTS) as EffectName[]) {
    const { context, out, played } = pretend();
    assert.doesNotThrow(() => EFFECTS[name](context, out, 0), name);
    assert.ok(played.sources > 0, `${name} makes a sound`);
    assert.ok(played.end < 12, `${name} takes ${played.end} s`);
  }
});
