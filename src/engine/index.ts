import {
  genCarres,
  genChaine,
  genComparaison,
  genEclair,
  genFlash,
  genParite,
  genPourcentages,
  genRelatifs,
  genSigne,
  genTables,
  genVraiFaux,
} from './generators';
import type { Rng } from './rng';
import type { ExerciseId, FocusTarget, GenOpts, Op, Question } from './types';

export * from './types';
export { fmtInt, fmtDecimal, fmtSeconds, plural, MINUS } from './format';
export { mulberry32, shuffle, pick, randInt } from './rng';
export type { Rng } from './rng';
export { targetFor } from './targets';
export { OP_SYMBOL, ALL_OPS } from './generators';

export type SkillGroup = 'calcul' | 'logique' | 'memoire';

export interface ExerciseMeta {
  id: ExerciseId;
  title: string;
  subtitle: string;
  /** "t:%" = glyphe texte, sinon nom d'icône Ionicons */
  icon: string;
  group: SkillGroup;
}

export const EXERCISES: ExerciseMeta[] = [
  { id: 'eclair', title: 'Calcul éclair', subtitle: '', icon: 'flash', group: 'calcul' },
  { id: 'tables', title: 'Tables', subtitle: 'Multiplications express', icon: 'grid-outline', group: 'calcul' },
  { id: 'pourcentages', title: 'Pourcentages', subtitle: 'Remises, pourboires, hausses', icon: 't:%', group: 'calcul' },
  { id: 'carres', title: 'Carrés & racines', subtitle: 'Puissances et racines carrées', icon: 't:√x', group: 'calcul' },
  { id: 'vraifaux', title: 'Vrai ou faux', subtitle: 'Jugez l’égalité en un coup d’œil', icon: 'checkmark-circle-outline', group: 'logique' },
  { id: 'signe', title: 'Signe manquant', subtitle: 'Retrouvez l’opération cachée', icon: 't:+/−', group: 'logique' },
  { id: 'comparaison', title: 'Comparaison', subtitle: 'Repérez la plus grande valeur', icon: 't:>', group: 'logique' },
  { id: 'chaine', title: 'Calcul en chaîne', subtitle: 'Enchaînez plusieurs opérations', icon: 'link-outline', group: 'calcul' },
  { id: 'parite', title: 'Pair ou impair', subtitle: 'Anticipez la parité du résultat', icon: 'contrast-outline', group: 'logique' },
  { id: 'relatifs', title: 'Nombres relatifs', subtitle: 'Jonglez avec les négatifs', icon: 't:±', group: 'logique' },
  { id: 'flash', title: 'Mémoire flash', subtitle: 'Retenez un nombre en un éclair', icon: 'eye-outline', group: 'memoire' },
];

export const EXERCISE_BY_ID: Record<ExerciseId, ExerciseMeta> = Object.fromEntries(
  EXERCISES.map((e) => [e.id, e]),
) as Record<ExerciseId, ExerciseMeta>;

export function exerciseTitle(id: string): string {
  return (EXERCISE_BY_ID as Record<string, ExerciseMeta | undefined>)[id]?.title ?? (id === 'tips' ? 'Astuce' : id === 'focus' ? 'Points faibles' : id);
}

export function generateQuestion(exercise: ExerciseId, level: number, rng: Rng = Math.random, opts: GenOpts = {}): Question {
  switch (exercise) {
    case 'eclair':
      return genEclair(rng, level, opts);
    case 'tables':
      return genTables(rng, level, opts);
    case 'pourcentages':
      return genPourcentages(rng, level);
    case 'carres':
      return genCarres(rng, level, opts);
    case 'vraifaux':
      return genVraiFaux(rng, level);
    case 'signe':
      return genSigne(rng, level);
    case 'comparaison':
      return genComparaison(rng, level);
    case 'chaine':
      return genChaine(rng, level);
    case 'parite':
      return genParite(rng, level);
    case 'relatifs':
      return genRelatifs(rng, level);
    case 'flash':
      return genFlash(rng, level);
  }
}

/** Familles de questions → exercice à lancer pour s'y entraîner. */
export const FAMILY_FOCUS: Record<string, { label: string; exercise: ExerciseId; opts?: GenOpts }> = {
  add: { label: 'Additions', exercise: 'eclair', opts: { op: 'add' as Op } },
  sub: { label: 'Soustractions', exercise: 'eclair', opts: { op: 'sub' as Op } },
  mul: { label: 'Multiplications', exercise: 'eclair', opts: { op: 'mul' as Op } },
  div: { label: 'Divisions', exercise: 'eclair', opts: { op: 'div' as Op } },
  pct: { label: 'Pourcentages', exercise: 'pourcentages' },
  sq: { label: 'Carrés', exercise: 'carres', opts: { sqType: 'square' } },
  root: { label: 'Racines', exercise: 'carres', opts: { sqType: 'root' } },
  pow: { label: 'Puissances', exercise: 'carres', opts: { sqType: 'pow' } },
  chain: { label: 'Calculs en chaîne', exercise: 'chaine' },
  rel: { label: 'Nombres relatifs', exercise: 'relatifs' },
  tf: { label: 'Vrai ou faux', exercise: 'vraifaux' },
  sign: { label: 'Signes manquants', exercise: 'signe' },
  cmp: { label: 'Comparaisons', exercise: 'comparaison' },
  par: { label: 'Parité', exercise: 'parite' },
  flash: { label: 'Mémoire flash', exercise: 'flash' },
};

export function generateFocused(target: FocusTarget, level: number, rng: Rng = Math.random): Question {
  switch (target.kind) {
    case 'pair':
      return genTables(rng, level, { pair: target.pair });
    case 'family': {
      const f = FAMILY_FOCUS[target.family] ?? { exercise: 'eclair' as ExerciseId };
      return generateQuestion(f.exercise, level, rng, f.opts ?? {});
    }
    case 'question':
      return { ...target.question };
  }
}

/** Correction fiable : comparaison numérique stricte, ou identifiant de choix. */
export function grade(q: Question, given: string): boolean {
  if (q.kind === 'choice') return given === q.answer;
  if (!/^-?\d+$/.test(given)) return false;
  return Number(given) === Number(q.answer);
}

/**
 * Validation automatique façon Quotient : dès que la saisie compte autant de chiffres que la réponse
 * attendue, on valide — juste ou fausse. Une saisie exactement juste valide toujours.
 * Si la réponse attendue est négative, on attend que le signe soit saisi (sinon on validerait
 * trop tôt un « 5 » alors que l'utilisateur va appuyer sur ±).
 */
export function shouldAutoSubmit(q: Question, typed: string): boolean {
  if (q.kind === 'choice' || typed === '' || typed === '-') return false;
  if (grade(q, typed)) return true;
  const digits = typed.replace('-', '').length;
  if (digits < q.answer.replace('-', '').length) return false;
  if (q.allowNegative && q.answer.startsWith('-') && !typed.startsWith('-')) return false;
  return true;
}
