export type MasteryState = 'unseen' | 'learning' | 'mastered' | 'weak';

export interface Attempt {
  correct: boolean;
  timeMs: number;
}

export interface PairStat {
  state: MasteryState;
  attempts: number;
  correct: number;
  accuracy: number;
  avgMs: number;
  /** 0..1 : exactitude, vitesse et régularité combinées */
  score: number;
}

const WINDOW = 8;

/** Toutes les cases de la grille (2..12 → 66 calculs distincts). */
export const ALL_PAIRS: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let a = 2; a <= 12; a++) for (let b = a; b <= 12; b++) out.push([a, b]);
  return out;
})();

export const pairKey = (a: number, b: number): string => `${Math.min(a, b)}x${Math.max(a, b)}`;

/** `attempts` doit être trié du plus ancien au plus récent. */
export function pairMastery(attempts: Attempt[]): PairStat {
  const recent = attempts.slice(-WINDOW);
  const n = recent.length;
  if (n === 0) return { state: 'unseen', attempts: 0, correct: 0, accuracy: 0, avgMs: 0, score: 0 };
  const correctN = recent.filter((x) => x.correct).length;
  const accuracy = correctN / n;
  const avgMs = recent.reduce((s, x) => s + x.timeMs, 0) / n;
  const last3 = recent.slice(-3);
  const last3Ok = last3.length >= 3 && last3.every((x) => x.correct);
  const last2Wrong = n >= 2 && recent.slice(-2).every((x) => !x.correct);

  const speed = Math.min(1, Math.max(0, 1 - (avgMs - 2000) / 7000));
  const regularity = last3.filter((x) => x.correct).length / last3.length;
  const score = 0.5 * accuracy + 0.3 * speed + 0.2 * regularity;

  let state: MasteryState = 'learning';
  if (n >= 4 && accuracy >= 0.9 && avgMs <= 4500 && last3Ok) state = 'mastered';
  else if ((n >= 2 && accuracy < 0.6) || last2Wrong || (n >= 3 && avgMs > 9000)) state = 'weak';
  return { state, attempts: attempts.length, correct: correctN, accuracy, avgMs, score };
}

export function buildPairStats(rows: { a: number; b: number; correct: boolean; timeMs: number }[]): Map<string, PairStat> {
  const grouped = new Map<string, Attempt[]>();
  for (const r of rows) {
    const k = pairKey(r.a, r.b);
    const list = grouped.get(k) ?? [];
    list.push({ correct: r.correct, timeMs: r.timeMs });
    grouped.set(k, list);
  }
  const out = new Map<string, PairStat>();
  for (const [a, b] of ALL_PAIRS) {
    const k = pairKey(a, b);
    out.set(k, pairMastery(grouped.get(k) ?? []));
  }
  return out;
}

export function countMastered(stats: Map<string, PairStat>): number {
  let n = 0;
  for (const s of stats.values()) if (s.state === 'mastered') n++;
  return n;
}
