import { POWERS } from './pickups.ts';
import type { Flight, Happening } from './flight.ts';
import { isWild } from './weather.ts';

export type Goal = 'coins' | 'smash' | 'far' | 'close' | 'wild' | 'powers' | 'fireworks' | 'gushes' | 'eagle';

interface Kind {
  /** What it takes, one step harder each time. After the last step it stays there. */
  steps: number[];
  text: (goal: number) => string;
}

const metres = (count: number) => `${count.toLocaleString('en')} m`;
const some = (count: number, one: string, many: string) => (count === 1 ? one : `${count} ${many}`);

/** Everything a mission can ask for. All but `far` add up over several flights. */
const KINDS: Record<Goal, Kind> = {
  coins: { steps: [20, 40, 80, 150], text: (n) => `Collect ${n} coins` },
  far: { steps: [300, 600, 1000, 1500, 2200, 3000, 4000], text: (n) => `Fly ${metres(n)} in one flight` },
  gushes: { steps: [2, 5, 8, 12], text: (n) => `Ride ${n} wind gushes` },
  fireworks: { steps: [2, 5, 8, 12], text: (n) => `Light ${n} fireworks` },
  smash: { steps: [3, 6, 10, 16], text: (n) => `Smash ${n} obstacles` },
  close: { steps: [2, 4, 8, 12], text: (n) => `Make ${n} close calls` },
  powers: { steps: [2, 4, 6, 10], text: (n) => `Catch ${n} power eggs` },
  wild: { steps: [200, 400, 700, 1200], text: (n) => `Fly ${metres(n)} in a storm, sandstorm or snow` },
  eagle: { steps: [1, 2, 3], text: (n) => `Beat ${some(n, 'a boss', 'bosses')}` },
};
const GOALS = Object.keys(KINDS) as Goal[];

/** How many he has at a time. */
export const MISSIONS = 3;

export interface Mission {
  goal: Goal;
  need: number;
  have: number;
}

/** What is saved: the missions he has, and how often he finished each kind. */
export interface MissionState {
  active: Mission[];
  done: Partial<Record<Goal, number>>;
}

export const missionText = ({ goal, need }: Mission) => KINDS[goal].text(need);

const count = (value: unknown) => (Number.isFinite(value) && (value as number) > 0 ? Math.floor(value as number) : 0);

/** Three goals at a time. Each one that is finished makes room for a new one. */
export class Missions {
  readonly active: Mission[] = [];
  readonly done: Partial<Record<Goal, number>> = {};
  private flownBefore = 0;

  /** Takes anything, such as an old or damaged save, and fills it up to three missions. */
  constructor(saved: unknown = null) {
    const { active, done } = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<Record<keyof MissionState, unknown>>;
    for (const goal of GOALS) {
      const times = count((done as MissionState['done'] | undefined)?.[goal]);
      if (times > 0) this.done[goal] = times;
    }
    for (const mission of Array.isArray(active) ? active : []) {
      const goal = GOALS.find((known) => known === mission?.goal);
      if (!goal || this.active.length === MISSIONS || this.active.some((other) => other.goal === goal)) continue;
      const need = this.needFor(goal);
      this.active.push({ goal, need, have: Math.min(need - 1, count(mission.have)) });
    }
    while (this.active.length < MISSIONS) this.active.push(this.fresh());
  }

  get state(): MissionState {
    return { active: this.active, done: this.done };
  }

  /** How many he has finished in all. */
  get total(): number {
    return Object.values(this.done).reduce((sum, times) => sum + times, 0);
  }

  /** Coins for finishing the next one. */
  get reward(): number {
    return Math.min(100, 25 + this.total * 5);
  }

  /** Call when a new flight starts. */
  start(): void {
    this.flownBefore = 0;
    for (const mission of this.active) if (mission.goal === 'far') mission.have = 0;
  }

  /** Counts what just happened. Returns the missions that are now finished, each with its reward. */
  follow(flight: Flight, news: readonly Happening[]): { mission: Mission; reward: number }[] {
    const now = flight.metres;
    const flown = Math.max(0, now - this.flownBefore);
    this.flownBefore = now;
    const times = (...kinds: Happening['kind'][]) => news.filter(({ kind }) => kinds.includes(kind)).length;
    const added = (goal: Goal): number => {
      switch (goal) {
        case 'coins': return times('coin');
        case 'smash': return times('smash');
        case 'close': return times('close');
        case 'powers': return times(...POWERS);
        case 'fireworks': return times('fire');
        case 'gushes': return times('gush');
        case 'eagle': return times('won');
        case 'wild': return isWild(flight.conditions.sky) ? flown : 0;
        case 'far': return flown;
      }
    };
    const finished: { mission: Mission; reward: number }[] = [];
    this.active.forEach((mission, i) => {
      mission.have = Math.min(mission.need, mission.have + added(mission.goal));
      if (mission.have < mission.need) return;
      finished.push({ mission, reward: this.reward });
      this.done[mission.goal] = (this.done[mission.goal] ?? 0) + 1;
      this.active[i] = this.fresh();
      // It is about the whole flight, so what he already flew counts.
      if (this.active[i].goal === 'far') this.active[i].have = Math.min(now, this.active[i].need - 1);
    });
    return finished;
  }

  private needFor(goal: Goal): number {
    const { steps } = KINDS[goal];
    return steps[Math.min(steps.length - 1, this.done[goal] ?? 0)];
  }

  /** The kind he has finished least often, in the order of the list, so the easy ones come first. */
  private fresh(): Mission {
    const free = GOALS.filter((goal) => !this.active.some((mission) => mission.goal === goal));
    const goal = free.reduce((a, b) => ((this.done[b] ?? 0) < (this.done[a] ?? 0) ? b : a));
    return { goal, need: this.needFor(goal), have: 0 };
  }
}
