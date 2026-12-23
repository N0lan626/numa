/** Présélections de session : ajouter une durée ou un nombre de questions = ajouter une valeur ici. */
export const TIME_PRESETS = [30, 45, 90] as const;
export const COUNT_PRESETS = [10, 20] as const;

export type SessionMode = 'time' | 'count';

export interface SessionParams {
  /** identifiant d'exercice, "focus" (points faibles) ou "tips" (astuce) */
  exercise: string;
  mode: SessionMode;
  target: number;
  tip?: string;
}

export const presetLabel = (mode: SessionMode, target: number): string => (mode === 'time' ? `${target} s` : `${target} questions`);

export function sessionHref(p: SessionParams) {
  return {
    pathname: '/session',
    params: { exercise: p.exercise, mode: p.mode, target: String(p.target), ...(p.tip ? { tip: p.tip } : {}) },
  } as const;
}
