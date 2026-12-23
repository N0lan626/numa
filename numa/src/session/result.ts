import type { AchievementDef } from '../domain/achievements';

/** Résultat « éphémère » de la dernière session (succès débloqués, niveau). Les chiffres, eux, sont relus en base. */
export interface LastResult {
  sessionId: number;
  xpBefore: number;
  unlocked: AchievementDef[];
  levelBefore: number | null;
  levelAfter: number | null;
  tipMastered: boolean;
}

let last: LastResult | null = null;
export const setLastResult = (r: LastResult | null): void => {
  last = r;
};
export const getLastResult = (): LastResult | null => last;
