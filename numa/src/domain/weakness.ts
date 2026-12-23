import { FAMILY_FOCUS, targetFor, type ExerciseKey, type Question, type WeakPoint } from '../engine';
import { fmtSeconds } from '../engine/format';
import { type PairStat, pairKey } from './mastery';

export interface AnswerSample {
  exercise: string;
  family: string;
  prompt: string;
  correct: boolean;
  timeMs: number;
  level: number;
  at: number;
  qjson: string | null;
}

/** En dessous, on n'affiche aucun point faible : les données seraient artificielles. */
export const WEAK_MIN_ANSWERS = 20;
const DAY = 86400000;

const pct = (x: number) => `${Math.round(x * 100)} %`;

/** `samples` : du plus ancien au plus récent. */
export function computeWeakPoints(
  samples: AnswerSample[],
  pairs: Map<string, PairStat>,
  now: number,
): { ready: boolean; items: WeakPoint[] } {
  if (samples.length < WEAK_MIN_ANSWERS) return { ready: false, items: [] };
  const items: WeakPoint[] = [];

  // 1. Tables difficiles
  for (const [key, st] of pairs) {
    if (st.state !== 'weak') continue;
    const [a, b] = key.split('x').map(Number) as [number, number];
    items.push({
      key: `pair:${key}`,
      label: `${a} × ${b}`,
      detail: `${pct(st.accuracy)} de réussite · ${fmtSeconds(st.avgMs)}`,
      score: 0.9 + (1 - st.accuracy) + Math.min(0.3, st.attempts * 0.02),
      target: { kind: 'pair', pair: [a, b] },
    });
  }

  // 2. Opérations globalement mal maîtrisées ou trop lentes
  const byFamily = new Map<string, AnswerSample[]>();
  for (const s of samples) {
    const list = byFamily.get(s.family) ?? [];
    list.push(s);
    byFamily.set(s.family, list);
  }
  for (const [family, all] of byFamily) {
    const focus = FAMILY_FOCUS[family];
    if (!focus) continue;
    const recent = all.slice(-40);
    if (recent.length < 8) continue;
    const accuracy = recent.filter((s) => s.correct).length / recent.length;
    const good = recent.filter((s) => s.correct);
    const ratio = good.length
      ? good.reduce((sum, s) => sum + s.timeMs / targetFor(s.exercise as ExerciseKey, s.level), 0) / good.length
      : 0;
    if (accuracy < 0.75) {
      items.push({
        key: `family:${family}`,
        label: focus.label,
        detail: `${pct(accuracy)} de réussite`,
        score: 0.4 + (1 - accuracy),
        target: { kind: 'family', family },
      });
    } else if (ratio > 1.6) {
      const avg = good.reduce((s, x) => s + x.timeMs, 0) / good.length;
      items.push({
        key: `family:${family}`,
        label: focus.label,
        detail: `Lent · ${fmtSeconds(avg)} en moyenne`,
        score: 0.3 + (ratio - 1.6) * 0.3,
        target: { kind: 'family', family },
      });
    }
  }

  // 3. Erreurs récurrentes (même calcul raté ≥ 2 fois sur 30 jours, dernière tentative fausse)
  const byPrompt = new Map<string, AnswerSample[]>();
  for (const s of samples) {
    if (now - s.at > 30 * DAY || s.exercise === 'flash') continue;
    const k = `${s.exercise}|${s.prompt}`;
    const list = byPrompt.get(k) ?? [];
    list.push(s);
    byPrompt.set(k, list);
  }
  for (const [k, list] of byPrompt) {
    const wrong = list.filter((s) => !s.correct);
    const last = list[list.length - 1] as AnswerSample;
    if (wrong.length < 2 || last.correct) continue;
    const withQ = [...wrong].reverse().find((s) => s.qjson);
    if (!withQ?.qjson) continue;
    let question: Question;
    try {
      question = JSON.parse(withQ.qjson) as Question;
    } catch {
      continue;
    }
    if (question.pair && pairs.get(pairKey(question.pair[0], question.pair[1]))?.state === 'weak') continue;
    items.push({
      key: `prompt:${k}`,
      label: question.prompt,
      detail: `Raté ${wrong.length} fois`,
      score: 0.6 + 0.1 * wrong.length,
      target: { kind: 'question', question },
    });
  }

  items.sort((a, b) => b.score - a.score);
  return { ready: true, items: items.slice(0, 8) };
}
