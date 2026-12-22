export type ExerciseId =
  | 'eclair'
  | 'tables'
  | 'pourcentages'
  | 'carres'
  | 'vraifaux'
  | 'signe'
  | 'comparaison'
  | 'chaine'
  | 'parite'
  | 'relatifs'
  | 'flash';

/** Identifiant d'exercice stocké en base (les astuces ont leur propre valeur). */
export type ExerciseKey = ExerciseId | 'tips';

export type Op = 'add' | 'sub' | 'mul' | 'div';
export type Level = 1 | 2 | 3 | 4 | 5;
export const MAX_LEVEL = 5;

export interface Choice {
  id: string;
  label: string;
}

export interface Question {
  exercise: ExerciseKey;
  /** Famille d'opération (add, sub, mul, div, pct, sq, …) — sert aux statistiques. */
  family: string;
  /** Clé fine (ex. "mul:7x8") — sert aux points faibles. */
  tag: string;
  level: number;
  kind: 'number' | 'choice' | 'flash';
  prompt: string;
  caption?: string;
  /** Réponse attendue : nombre en texte, ou id du choix. */
  answer: string;
  /** Réponse lisible pour la correction. */
  answerLabel: string;
  choices?: Choice[];
  allowNegative: boolean;
  pair?: [number, number];
  /** le prompt contient « ? » : l'inconnue est un opérande (ex. « ? ÷ 6 = 24 ») */
  blank?: boolean;
  flash?: { value: string; showMs: number };
  targetMs: number;
}

export interface GenOpts {
  /** Opérations autorisées pour le calcul éclair. */
  ops?: Op[];
  /** Opération imposée. */
  op?: Op;
  pair?: [number, number];
  sqType?: 'square' | 'root' | 'pow';
}

export type FocusTarget =
  | { kind: 'pair'; pair: [number, number] }
  | { kind: 'family'; family: string }
  | { kind: 'question'; question: Question };

export interface WeakPoint {
  key: string;
  label: string;
  detail: string;
  score: number;
  target: FocusTarget;
}
