import type { ExerciseKey } from './types';

/** Temps cible (ms) par niveau 1..5 : sert au bonus de vitesse et à la compétence « Vitesse ». */
const TARGETS: Record<ExerciseKey, number[]> = {
  eclair: [3000, 4500, 6500, 8500, 11000],
  tables: [2500, 3000, 3500, 4000, 4000],
  pourcentages: [4000, 5000, 6500, 8000, 10000],
  carres: [3000, 4000, 5500, 7000, 9000],
  vraifaux: [3500, 4500, 6000, 7500, 9500],
  signe: [3500, 4500, 6000, 7500, 9500],
  comparaison: [4000, 5000, 6500, 8000, 10000],
  chaine: [6000, 8000, 10000, 12000, 15000],
  parite: [2500, 3000, 3500, 4000, 4500],
  relatifs: [3500, 4500, 6000, 7500, 9500],
  flash: [4000, 5000, 6000, 7000, 8000],
  tips: [4500, 4500, 4500, 4500, 4500],
};

export function targetFor(exercise: ExerciseKey, level: number): number {
  const row = TARGETS[exercise] ?? TARGETS.eclair;
  const i = Math.min(Math.max(Math.round(level), 1), 5) - 1;
  return row[i] as number;
}
