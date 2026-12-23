const pad = (n: number) => String(n).padStart(2, '0');

/** Jour local au format YYYY-MM-DD. */
export function localDay(ts: number = Date.now()): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function dayToUtc(day: string): number {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
}

export function addDays(day: string, delta: number): string {
  const d = new Date(dayToUtc(day) + delta * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export interface Streak {
  current: number;
  best: number;
}

/** Série calculée uniquement à partir des jours réellement entraînés. */
export function computeStreak(days: string[], today: string): Streak {
  const set = new Set(days);
  if (set.size === 0) return { current: 0, best: 0 };
  const sorted = Array.from(set).sort();
  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    run = addDays(sorted[i - 1] as string, 1) === sorted[i] ? run + 1 : 1;
    if (run > best) best = run;
  }
  let cursor = set.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, best };
}

/** Semaine en cours, du lundi au dimanche. */
export function weekDays(today: string): string[] {
  const dow = (new Date(dayToUtc(today)).getUTCDay() + 6) % 7; // lundi = 0
  const monday = addDays(today, -dow);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}
