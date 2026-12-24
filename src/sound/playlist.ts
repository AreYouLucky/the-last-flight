/** Everything in a random order, then again in another order. Never the same one twice in a row. */
export class Playlist<T> {
  private readonly all: readonly T[];
  private readonly random: () => number;
  private waiting: T[] = [];
  private last: T | null = null;

  constructor(all: readonly T[], random: () => number = Math.random) {
    this.all = all;
    this.random = random;
  }

  next(): T {
    if (this.waiting.length === 0) {
      this.waiting = [...this.all];
      for (let i = this.waiting.length - 1; i > 0; i -= 1) {
        const other = Math.floor(this.random() * (i + 1));
        [this.waiting[i], this.waiting[other]] = [this.waiting[other], this.waiting[i]];
      }
      // Taken from the end.
      if (this.waiting.at(-1) === this.last) this.waiting.reverse();
    }
    this.last = this.waiting.pop()!;
    return this.last;
  }
}
