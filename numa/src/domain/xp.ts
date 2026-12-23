/** XP gagnés pour une réponse : rien si fausse, sinon base + niveau + bonus de vitesse. */
export function answerXp(correct: boolean, level: number, timeMs: number, targetMs: number): number {
  if (!correct) return 0;
  return 4 + 2 * level + (timeMs <= targetMs ? 3 : 0);
}

/** Bonus de fin de session (au moins 5 réponses). */
export function sessionBonusXp(answered: number, correct: number): number {
  if (answered < 5) return 0;
  return 10 + (correct / answered >= 0.9 ? 10 : 0);
}

/** XP cumulés nécessaires pour ATTEINDRE le niveau n (passer de n à n+1 coûte 100·n). */
export const xpAtLevel = (n: number): number => 50 * n * (n - 1);

export function levelFromXp(xp: number): number {
  const safe = Math.max(0, xp);
  let n = Math.max(1, Math.floor((1 + Math.sqrt(1 + 0.08 * safe)) / 2));
  while (xpAtLevel(n + 1) <= safe) n++;
  while (n > 1 && xpAtLevel(n) > safe) n--;
  return n;
}

export const TITLES: { from: number; title: string }[] = [
  { from: 1, title: 'Initié' },
  { from: 2, title: 'Novice' },
  { from: 3, title: 'Apprenti' },
  { from: 5, title: 'Calculateur' },
  { from: 8, title: 'Adepte' },
  { from: 12, title: 'Expert' },
  { from: 16, title: 'Maître' },
  { from: 22, title: 'Prodige' },
  { from: 30, title: 'Légende' },
];

export function titleForLevel(level: number): string {
  let t = (TITLES[0] as { title: string }).title;
  for (const e of TITLES) if (level >= e.from) t = e.title;
  return t;
}

export interface LevelInfo {
  level: number;
  title: string;
  xp: number;
  xpInLevel: number;
  levelCost: number;
  progress: number;
  next: { level: number; title: string } | null;
}

export function levelInfo(xp: number): LevelInfo {
  const level = levelFromXp(xp);
  const xpInLevel = xp - xpAtLevel(level);
  const levelCost = 100 * level;
  const nextTitle = TITLES.find((t) => t.from > level);
  return {
    level,
    title: titleForLevel(level),
    xp,
    xpInLevel,
    levelCost,
    progress: Math.min(1, xpInLevel / levelCost),
    next: nextTitle ? { level: nextTitle.from, title: nextTitle.title } : null,
  };
}

/** Difficulté adaptative : ≥ 85 % → niveau +1, < 55 % → niveau −1 (6 réponses minimum). */
export function adaptLevel(current: number, correct: number, total: number): number {
  if (total < 6) return current;
  const acc = correct / total;
  if (acc >= 0.85) return Math.min(5, current + 1);
  if (acc < 0.55) return Math.max(1, current - 1);
  return current;
}
