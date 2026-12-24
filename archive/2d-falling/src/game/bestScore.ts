// No game title in the key, so a rename does not wipe saved scores.
const KEY = 'chick-flight.best-metres';

export function loadBest(): number {
  try {
    const saved = Number(localStorage.getItem(KEY));
    return Number.isFinite(saved) && saved > 0 ? Math.floor(saved) : 0;
  } catch {
    return 0; // Storage is blocked, for example in some private windows.
  }
}

export function saveBest(metres: number): void {
  try {
    localStorage.setItem(KEY, String(metres));
  } catch {
    // The game still plays without a saved best.
  }
}
