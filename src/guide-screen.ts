import { TUNING } from './config.ts';
import { type Item, type Kept, POWER_NAMES, type Carried, type Power, type Timed } from './flight/pickups.ts';
import type { Pictured } from './ui.ts';
import { make } from './workshop-screen.ts';

type Guided = Power | 'firework';

const t = TUNING;
const lasts = ({ seconds }: { seconds: number }) => `${seconds} seconds`;

/** What each power does, in one line. The numbers come from the game itself, so they are always right. */
const USED: Record<'firework' | Carried | Item, string> = {
  firework: 'Shoots you forward. Nothing can hurt you.',
  sword: 'Slices everything ahead.',
  shield: `Nothing can hurt you for ${lasts(t.shield)}.`,
  bomb: 'Drop it to clear everything below you.',
  boomerang: 'Flies out and back, and hits enemies both ways.',
  tilaok: 'One loud crow, and every enemy ahead falls.',
  decoy: `Enemies chase a wooden chick for ${lasts(t.decoy)}.`,
  hook: 'Swings you safely past what is ahead.',
  rocket: 'Pulls you very fast. Press again to let go before it explodes!',
  gun: `Skips the next ${t.gun.metres} metres.`,
};
const INSTANT: Record<Timed | 'push' | 'clone' | 'balut', string> = {
  push: 'Shoves away everything ahead.',
  clone: `Two clones for ${lasts(t.clone)}. If you crash, one takes over.`,
  chili: `You breathe fire for ${lasts(t.chili)}.`,
  corn: `Shoots at animals for ${lasts(t.corn)}.`,
  slow: `Everything but your steering slows down for ${lasts(t.slow)}.`,
  tiny: `You are smaller for ${lasts(t.tiny)}, so gaps are easier.`,
  fiesta: `Enemies turn into coins for ${lasts(t.fiesta)}.`,
  magnet: `Pulls in coins for ${lasts(t.magnet)}.`,
  golden: `Everything is worth double for ${lasts(t.golden)}.`,
  egg: `Carry it for ${lasts(t.egg)} without a hit: ${t.egg.points} points.`,
  lantern: `Lights up the dark for ${lasts(t.lantern)}.`,
  balut: 'A surprise. Usually good. Usually.',
};
const SAVES: Record<Kept | 'rebirth', string> = {
  rebirth: 'One more heart.',
  eggshell: 'Takes one hit, and its pieces hit enemies nearby.',
  hatch: 'Crash, and you hatch once more.',
};

const GROUPS: { title: string; about: string; powers: Partial<Record<Guided, string>> }[] = [
  { title: 'You choose when', about: 'Take it, then press its button. Weapons hurt bosses too.', powers: USED },
  { title: 'Starts right away', about: 'Fly through it, and it works.', powers: INSTANT },
  { title: 'Saves you', about: 'Works by itself when you need it.', powers: SAVES },
];
/** On a computer each button has a key. */
const keyOf = (kind: Guided): string => (kind === 'firework' ? 'Space' : kind === 'sword' ? 'Q' : kind === 'shield' ? 'E' : kind in USED ? 'R' : '');
const nameOf = (kind: Guided): string => (kind === 'firework' ? 'Firework' : kind === 'rebirth' ? 'Extra heart' : POWER_NAMES[kind].replace('!', ''));

/** Everything the guide explains, for the tests. */
export const GUIDED = GROUPS.flatMap(({ powers }) => Object.keys(powers)) as Guided[];

/** Writes the guide into `place`, once. `picture` puts the picture of a power on an element when there is time. */
export function fillGuide(place: HTMLElement, picture: (kind: Pictured, place: HTMLElement) => void): void {
  if (place.childElementCount > 0) return;
  for (const { title, about, powers } of GROUPS) {
    const list = make('ul');
    for (const [kind, does] of Object.entries(powers) as [Guided, string][]) {
      const line = make('li');
      const icon = make('i');
      const text = make('div');
      const name = make('strong', '', nameOf(kind));
      if (keyOf(kind)) name.append(make('kbd', '', keyOf(kind)));
      text.append(name, make('span', '', does));
      line.append(icon, text);
      list.append(line);
      picture(kind, icon);
    }
    place.append(make('h3', '', title), make('p', '', about), list);
  }
}
