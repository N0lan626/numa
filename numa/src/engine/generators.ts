import { MINUS, fmtInt, paren, sup } from './format';
import { type Arith, clampLevel, evalOp, makeArith, pairOf } from './arith';
import { type Rng, pick, randInt, shuffle } from './rng';
import { targetFor } from './targets';
import type { Choice, ExerciseKey, GenOpts, Op, Question } from './types';

export const OP_SYMBOL: Record<Op, string> = { add: '+', sub: MINUS, mul: '×', div: '÷' };
export const ALL_OPS: Op[] = ['add', 'sub', 'mul', 'div'];

interface NumArgs {
  exercise: ExerciseKey;
  family: string;
  tag: string;
  level: number;
  prompt: string;
  caption?: string;
  answer: number;
  pair?: [number, number];
  allowNegative?: boolean;
}

export function numQ(a: NumArgs): Question {
  return {
    exercise: a.exercise,
    family: a.family,
    tag: a.tag,
    level: a.level,
    kind: 'number',
    prompt: a.prompt,
    caption: a.caption,
    answer: String(a.answer),
    answerLabel: fmtInt(a.answer),
    allowNegative: a.allowNegative ?? false,
    pair: a.pair,
    targetMs: targetFor(a.exercise, a.level),
  };
}

interface ChoiceArgs {
  exercise: ExerciseKey;
  family: string;
  tag: string;
  level: number;
  prompt: string;
  caption?: string;
  choices: Choice[];
  answerId: string;
}

export function choiceQ(a: ChoiceArgs): Question {
  const label = a.choices.find((c) => c.id === a.answerId)?.label ?? a.answerId;
  return {
    exercise: a.exercise,
    family: a.family,
    tag: a.tag,
    level: a.level,
    kind: 'choice',
    prompt: a.prompt,
    caption: a.caption,
    answer: a.answerId,
    answerLabel: label,
    choices: a.choices,
    allowNegative: false,
    targetMs: targetFor(a.exercise, a.level),
  };
}

const exprOf = (ar: Arith): string => `${fmtInt(ar.a)} ${OP_SYMBOL[ar.op]} ${fmtInt(ar.b)}`;
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/* 1 ─ Calcul éclair */
export function genEclair(rng: Rng, level: number, opts: GenOpts = {}): Question {
  const pool: Op[] = opts.op ? [opts.op] : opts.ops && opts.ops.length ? opts.ops : ALL_OPS;
  const op = pick(rng, pool);
  const ar = makeArith(rng, op, level);
  const pair = pairOf(ar.op, ar.a, ar.b);
  // À partir du niveau 2, une question sur trois cache un opérande : « ? ÷ 6 = 24 »
  const blank = clampLevel(level) >= 2 && rng() < 0.3;
  let prompt = exprOf(ar);
  let answer = ar.result;
  if (blank) {
    const sym = OP_SYMBOL[ar.op];
    if (rng() < 0.5) {
      prompt = `? ${sym} ${fmtInt(ar.b)} = ${fmtInt(ar.result)}`;
      answer = ar.a;
    } else {
      prompt = `${fmtInt(ar.a)} ${sym} ? = ${fmtInt(ar.result)}`;
      answer = ar.b;
    }
  }
  const q = numQ({
    exercise: 'eclair',
    family: op,
    tag: pair ? `mul:${pair[0]}x${pair[1]}` : op,
    level,
    prompt,
    answer,
    pair,
  });
  return blank ? { ...q, blank: true } : q;
}

/* 2 ─ Tables */
const TABLE_A: number[][] = [[2, 3, 4, 5], range(2, 7), range(2, 10), range(2, 12), range(6, 12)];
const TABLE_B: [number, number][] = [[2, 10], [2, 10], [2, 10], [2, 12], [6, 12]];

export function genTables(rng: Rng, level: number, opts: GenOpts = {}): Question {
  const l = clampLevel(level) - 1;
  let a: number;
  let b: number;
  if (opts.pair) {
    [a, b] = rng() < 0.5 ? opts.pair : [opts.pair[1], opts.pair[0]];
  } else {
    a = pick(rng, TABLE_A[l] as number[]);
    const [lo, hi] = TABLE_B[l] as [number, number];
    b = randInt(rng, lo, hi);
    if (rng() < 0.5) [a, b] = [b, a];
  }
  const pair: [number, number] = [Math.min(a, b), Math.max(a, b)];
  return numQ({
    exercise: 'tables',
    family: 'mul',
    tag: `mul:${pair[0]}x${pair[1]}`,
    level,
    prompt: `${a} × ${b}`,
    answer: a * b,
    pair,
  });
}

/* 3 ─ Pourcentages */
const PCTS: number[][] = [
  [10, 50],
  [10, 20, 25, 50, 75],
  [5, 10, 15, 20, 25, 30, 40, 60, 75],
  [5, 12, 15, 25, 35, 45, 60, 80, 90],
  [2, 3, 8, 12, 15, 18, 22, 35, 45, 55, 65],
];
const PCT_BASE_MAX = [200, 400, 600, 1000, 1200];
type PctType = 'of' | 'discount' | 'increase' | 'whatpct';

export function genPourcentages(rng: Rng, level: number): Question {
  const l = clampLevel(level);
  const p = pick(rng, PCTS[l - 1] as number[]);
  const step = 100 / gcd(100, p);
  const kMin = Math.max(1, Math.ceil(20 / step));
  const kMax = Math.max(kMin, Math.floor((PCT_BASE_MAX[l - 1] as number) / step));
  const base = step * randInt(rng, kMin, kMax);
  const v = (base * p) / 100;
  const types: PctType[] =
    l === 1 ? ['of'] : l === 2 ? ['of', 'discount'] : ['of', 'discount', 'increase', 'whatpct'];
  const type = pick(rng, types);
  const common = { exercise: 'pourcentages' as const, family: 'pct', tag: `pct:${type}`, level };
  switch (type) {
    case 'of':
      return numQ({ ...common, prompt: `${p} % de ${fmtInt(base)}`, answer: v });
    case 'discount':
      return numQ({ ...common, prompt: `${fmtInt(base)} € ${MINUS} ${p} %`, caption: 'Prix après remise', answer: base - v });
    case 'increase':
      return numQ({ ...common, prompt: `${fmtInt(base)} € + ${p} %`, caption: 'Prix après hausse', answer: base + v });
    case 'whatpct':
      return numQ({ ...common, prompt: `${fmtInt(v)} est quel % de ${fmtInt(base)} ?`, answer: p });
  }
}

/* 4 ─ Carrés & racines */
const SQ_RANGE: [number, number][] = [[2, 12], [11, 20], [13, 30], [21, 50], [31, 99]];
const ROOT_MAX = [12, 20, 30, 50, 60];

function powChoices(level: number): [number, number][] {
  const out: [number, number][] = [];
  const add = (base: number, from: number, to: number) => range(from, to).forEach((e) => out.push([base, e]));
  if (level <= 3) {
    add(2, 2, 8);
    add(3, 2, 4);
    add(10, 2, 3);
    range(2, 5).forEach((n) => out.push([n, 3]));
  } else if (level === 4) {
    add(2, 2, 10);
    add(3, 2, 5);
    add(5, 2, 4);
    add(10, 2, 4);
    range(2, 10).forEach((n) => out.push([n, 3]));
  } else {
    add(2, 2, 12);
    add(3, 2, 5);
    add(5, 2, 4);
    add(10, 2, 5);
    range(2, 12).forEach((n) => out.push([n, 3]));
  }
  return out;
}

export function genCarres(rng: Rng, level: number, opts: GenOpts = {}): Question {
  const l = clampLevel(level);
  const types: ('square' | 'root' | 'pow')[] = l <= 2 ? ['square', 'root'] : ['square', 'root', 'pow'];
  const type = opts.sqType ?? pick(rng, types);
  const common = { exercise: 'carres' as const, level };
  if (type === 'square') {
    const [lo, hi] = SQ_RANGE[l - 1] as [number, number];
    const n = randInt(rng, lo, hi);
    return numQ({ ...common, family: 'sq', tag: 'sq', prompt: `${n}²`, answer: n * n });
  }
  if (type === 'root') {
    const n = randInt(rng, 2, ROOT_MAX[l - 1] as number);
    return numQ({ ...common, family: 'root', tag: 'root', prompt: `√${fmtInt(n * n)}`, answer: n });
  }
  const [base, exp] = pick(rng, powChoices(l));
  return numQ({ ...common, family: 'pow', tag: 'pow', prompt: `${base}${sup(exp)}`, answer: base ** exp });
}

/* 5 ─ Vrai ou faux */
function wrongResult(rng: Rng, r: number): number {
  const units = r % 10 === 0 ? 1 : r % 10;
  const deltas = [1, -1, 2, -2, 10, -10, units, -units, 5, -5];
  for (let i = 0; i < 30; i++) {
    const w = r + pick(rng, deltas);
    if (w !== r && w >= 0) return w;
  }
  return r + 1;
}

export function genVraiFaux(rng: Rng, level: number): Question {
  const op = pick(rng, ALL_OPS);
  const ar = makeArith(rng, op, level);
  const isTrue = rng() < 0.5;
  const shown = isTrue ? ar.result : wrongResult(rng, ar.result);
  return choiceQ({
    exercise: 'vraifaux',
    family: 'tf',
    tag: `tf:${op}`,
    level,
    prompt: `${exprOf(ar)} = ${fmtInt(shown)}`,
    choices: [
      { id: 'true', label: 'Vrai' },
      { id: 'false', label: 'Faux' },
    ],
    answerId: isTrue ? 'true' : 'false',
  });
}

/* 6 ─ Signe manquant */
const matches = (o: Op, a: number, b: number, c: number): boolean =>
  o === 'div' ? b !== 0 && a % b === 0 && a / b === c : evalOp(o, a, b) === c;

export function genSigne(rng: Rng, level: number): Question {
  let chosen: Arith | undefined;
  for (let i = 0; i < 40; i++) {
    const ar = makeArith(rng, pick(rng, ALL_OPS), level);
    chosen = chosen ?? ar;
    if (ALL_OPS.filter((o) => matches(o, ar.a, ar.b, ar.result)).length === 1) {
      chosen = ar;
      break;
    }
  }
  const ar = chosen as Arith;
  return choiceQ({
    exercise: 'signe',
    family: 'sign',
    tag: `sign:${ar.op}`,
    level,
    prompt: `${fmtInt(ar.a)} ? ${fmtInt(ar.b)} = ${fmtInt(ar.result)}`,
    choices: ALL_OPS.map((o) => ({ id: o, label: OP_SYMBOL[o] })),
    answerId: ar.op,
  });
}

/* 7 ─ Comparaison */
const CLOSE = [0.5, 0.3, 0.15, 0.08, 0.04];

export function genComparaison(rng: Rng, level: number): Question {
  const l = clampLevel(level);
  const op = pick(rng, l <= 2 ? (['mul', 'add'] as Op[]) : (['mul', 'add', 'sub'] as Op[]));
  let A = makeArith(rng, op, l);
  let B = makeArith(rng, op, l);
  for (let i = 0; i < 60; i++) {
    A = makeArith(rng, op, l);
    B = makeArith(rng, op, l);
    const d = Math.abs(A.result - B.result);
    if (d > 0 && d / Math.max(A.result, B.result) <= (CLOSE[l - 1] as number)) break;
  }
  if (A.result === B.result) {
    const a = B.a + 1;
    B = { ...B, a, result: evalOp(op, a, B.b) };
  }
  return choiceQ({
    exercise: 'comparaison',
    family: 'cmp',
    tag: 'cmp',
    level,
    prompt: 'Le plus grand ?',
    choices: [
      { id: 'a', label: exprOf(A) },
      { id: 'b', label: exprOf(B) },
    ],
    answerId: A.result > B.result ? 'a' : 'b',
  });
}

/* 8 ─ Calcul en chaîne (de gauche à droite) */
const CHAIN_MAG = [20, 60, 99, 150, 250];
const CHAIN_TERMS = [3, 3, 4, 5, 5];

export function genChaine(rng: Rng, level: number): Question {
  const l = clampLevel(level);
  const mag = CHAIN_MAG[l - 1] as number;
  let value = randInt(rng, 10, mag);
  const parts = [fmtInt(value)];
  for (let i = 1; i < (CHAIN_TERMS[l - 1] as number); i++) {
    const pool: Op[] = l >= 3 ? ['add', 'sub', 'mul', 'div'] : ['add', 'sub'];
    let op = pick(rng, pool);
    let n = 0;
    if (op === 'mul') {
      const k = randInt(rng, 2, 4);
      if (value > 0 && value * k <= mag * 4) n = k;
      else op = 'add';
    }
    if (op === 'div') {
      const ds = range(2, 9).filter((d) => value >= d && value % d === 0);
      if (ds.length) n = pick(rng, ds);
      else op = 'sub';
    }
    if (op === 'sub') {
      if (value >= 2) n = randInt(rng, 2, Math.min(mag, value));
      else op = 'add';
    }
    if (op === 'add') {
      n = randInt(rng, 2, mag);
      if (value + n > mag * 3) {
        op = 'sub';
        n = randInt(rng, 2, Math.min(mag, value));
      }
    }
    value = op === 'add' ? value + n : op === 'sub' ? value - n : op === 'mul' ? value * n : value / n;
    parts.push(`${OP_SYMBOL[op]} ${fmtInt(n)}`);
  }
  return numQ({
    exercise: 'chaine',
    family: 'chain',
    tag: 'chain',
    level,
    prompt: parts.join(' '),
    caption: 'De gauche à droite',
    answer: value,
  });
}

/* 9 ─ Pair ou impair */
const PAR_RANGE: [number, number][] = [[2, 20], [11, 99], [101, 999], [101, 9999], [1001, 99999]];

export function genParite(rng: Rng, level: number): Question {
  const l = clampLevel(level);
  const [lo, hi] = PAR_RANGE[l - 1] as [number, number];
  const op = pick(rng, l <= 2 ? (['add', 'sub', 'mul'] as Op[]) : (['add', 'sub', 'mul', 'mul'] as Op[]));
  let a = randInt(rng, lo, hi);
  let b = randInt(rng, lo, hi);
  if (op === 'sub' && a < b) [a, b] = [b, a];
  let prompt = `${fmtInt(a)} ${OP_SYMBOL[op]} ${fmtInt(b)}`;
  let result = evalOp(op, a, b);
  if (l === 5 && op === 'mul') {
    const c = randInt(rng, lo, hi);
    const plus = rng() < 0.5;
    prompt += ` ${plus ? '+' : MINUS} ${fmtInt(c)}`;
    result = plus ? result + c : result - c;
  }
  return choiceQ({
    exercise: 'parite',
    family: 'par',
    tag: `par:${op}`,
    level,
    prompt,
    caption: 'Pair ou impair ?',
    choices: [
      { id: 'even', label: 'Pair' },
      { id: 'odd', label: 'Impair' },
    ],
    answerId: Math.abs(result) % 2 === 0 ? 'even' : 'odd',
  });
}

/* 10 ─ Nombres relatifs */
const REL_RANGE = [10, 20, 30, 50, 99];
const REL_MUL = [9, 9, 12, 12, 12];

export function genRelatifs(rng: Rng, level: number): Question {
  const l = clampLevel(level);
  const R = REL_RANGE[l - 1] as number;
  const M = REL_MUL[l - 1] as number;
  const ops: Op[] = l === 1 ? ['add', 'sub'] : l === 2 ? ['add', 'sub', 'mul'] : ['add', 'sub', 'mul', 'div'];
  const op = pick(rng, ops);
  let a = 0;
  let b = 0;
  for (let i = 0; i < 60; i++) {
    if (op === 'add' || op === 'sub') {
      a = randInt(rng, -R, R);
      b = randInt(rng, -R, R);
      if (b !== 0 && (a < 0 || b < 0)) break;
    } else if (op === 'mul') {
      a = randInt(rng, -M, M);
      b = randInt(rng, -M, M);
      if (Math.abs(a) >= 2 && Math.abs(b) >= 2 && (a < 0 || b < 0)) break;
    } else {
      const q = randInt(rng, -M, M);
      const d = randInt(rng, 2, M) * (rng() < 0.5 ? -1 : 1);
      a = q * d;
      b = d;
      if (Math.abs(q) >= 2 && (a < 0 || b < 0)) break;
    }
  }
  return numQ({
    exercise: 'relatifs',
    family: 'rel',
    tag: `rel:${op}`,
    level,
    prompt: `${fmtInt(a)} ${OP_SYMBOL[op]} ${paren(b)}`,
    answer: evalOp(op, a, b),
    allowNegative: true,
  });
}

/* 11 ─ Mémoire flash */
const FLASH_DIGITS = [3, 4, 5, 6, 7];
const FLASH_MS = [1600, 2000, 2400, 2800, 3200];

export function genFlash(rng: Rng, level: number): Question {
  const l = clampLevel(level);
  const digits = FLASH_DIGITS[l - 1] as number;
  let value = String(randInt(rng, 1, 9));
  for (let i = 1; i < digits; i++) value += String(randInt(rng, 0, 9));
  return {
    exercise: 'flash',
    family: 'flash',
    tag: `flash:${digits}`,
    level,
    kind: 'flash',
    prompt: value,
    caption: 'Retenez ce nombre',
    answer: value,
    answerLabel: value,
    allowNegative: false,
    flash: { value, showMs: FLASH_MS[l - 1] as number },
    targetMs: targetFor('flash', l),
  };
}

/** Utilitaire pour les choix numériques (astuces d'estimation). */
export function numericChoices(rng: Rng, answer: number, distractors: number[]): Choice[] {
  const uniq = Array.from(new Set(distractors.filter((d) => d !== answer && d > 0))).slice(0, 3);
  return shuffle(rng, [answer, ...uniq]).map((n) => ({ id: String(n), label: fmtInt(n) }));
}
