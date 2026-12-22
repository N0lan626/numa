import { EXERCISE_BY_ID, targetFor, type ExerciseKey } from '../engine';

export interface SkillSample {
  exercise: string;
  correct: boolean;
  timeMs: number;
  level: number;
}

export type SkillId = 'calcul' | 'logique' | 'vitesse' | 'memoire';
export type SkillScores = Record<SkillId, number | null>;

export const SKILL_LABEL: Record<SkillId, string> = {
  calcul: 'Calcul',
  logique: 'Logique',
  vitesse: 'Vitesse',
  memoire: 'Mémoire',
};

const confidence = (n: number, full: number) => 0.5 + 0.5 * Math.min(1, n / full);

function groupOf(exercise: string): 'calcul' | 'logique' | 'memoire' | null {
  if (exercise === 'tips') return 'calcul';
  return (EXERCISE_BY_ID as Record<string, { group: 'calcul' | 'logique' | 'memoire' } | undefined>)[exercise]?.group ?? null;
}

/** Exactitude pondérée par la difficulté, atténuée tant que les données sont rares. */
function accuracyScore(samples: SkillSample[], minN: number, fullN: number): number | null {
  if (samples.length < minN) return null;
  let num = 0;
  let den = 0;
  for (const s of samples) {
    const w = 0.6 + 0.1 * s.level;
    den += w;
    if (s.correct) num += w;
  }
  return Math.round(100 * (num / den) * confidence(samples.length, fullN));
}

export function computeSkills(samples: SkillSample[]): SkillScores {
  const calcul = samples.filter((s) => groupOf(s.exercise) === 'calcul');
  const logique = samples.filter((s) => groupOf(s.exercise) === 'logique');
  const memo = samples.filter((s) => s.exercise === 'flash');

  // Vitesse : temps cible / temps réel sur les bonnes réponses (hors mémoire flash)
  const timed = samples.filter((s) => s.correct && s.exercise !== 'flash' && s.timeMs > 0);
  let vitesse: number | null = null;
  if (timed.length >= 5) {
    const mean =
      timed.reduce((sum, s) => {
        const ratio = targetFor(s.exercise as ExerciseKey, s.level) / s.timeMs;
        return sum + Math.min(ratio, 1.33) / 1.33;
      }, 0) / timed.length;
    vitesse = Math.round(100 * mean * confidence(timed.length, 40));
  }

  // Mémoire : réussite pondérée par la longueur du nombre retenu (niveau 5 = 7 chiffres)
  let memoire: number | null = null;
  if (memo.length >= 3) {
    const mean = memo.reduce((sum, s) => sum + (s.correct ? (s.level + 2) / 7 : 0), 0) / memo.length;
    memoire = Math.round(100 * Math.min(1, mean) * confidence(memo.length, 10));
  }

  return {
    calcul: accuracyScore(calcul, 5, 50),
    logique: accuracyScore(logique, 5, 50),
    vitesse,
    memoire,
  };
}
