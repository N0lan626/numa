import { type Rng, randInt } from './rng';
import type { Op } from './types';

export interface Arith {
  op: Op;
  a: number;
  b: number;
  result: number;
}

export const clampLevel = (l: number): number => Math.min(5, Math.max(1, Math.round(l)));

type R = [number, number];
const ADD: [R, R][] = [
  [[2, 20], [2, 20]],
  [[10, 99], [10, 99]],
  [[100, 999], [10, 99]],
  [[100, 999], [100, 999]],
  [[1000, 9999], [100, 999]],
];
const MUL: [R, R][] = [
  [[2, 9], [2, 9]],
  [[2, 12], [2, 12]],
  [[12, 40], [3, 9]],
  [[11, 30], [11, 30]],
  [[21, 99], [11, 29]],
];
/** [diviseur, quotient] */
const DIV: [R, R][] = [
  [[2, 9], [2, 9]],
  [[2, 12], [2, 12]],
  [[2, 9], [11, 50]],
  [[3, 19], [12, 60]],
  [[6, 25], [15, 99]],
];

export function evalOp(op: Op, a: number, b: number): number {
  switch (op) {
    case 'add':
      return a + b;
    case 'sub':
      return a - b;
    case 'mul':
      return a * b;
    case 'div':
      return a / b;
  }
}

/** Les deux facteurs sont dans les tables 2..12 → on suit la maîtrise de cette case. */
export function pairOf(op: Op, a: number, b: number): [number, number] | undefined {
  if (op !== 'mul') return undefined;
  if (a < 2 || a > 12 || b < 2 || b > 12) return undefined;
  return [Math.min(a, b), Math.max(a, b)];
}

/** Opération à résultat entier, sans résultat négatif. */
export function makeArith(rng: Rng, op: Op, level: number): Arith {
  const l = clampLevel(level) - 1;
  switch (op) {
    case 'add': {
      const [ra, rb] = ADD[l] as [R, R];
      const a = randInt(rng, ra[0], ra[1]);
      const b = randInt(rng, rb[0], rb[1]);
      return { op, a, b, result: a + b };
    }
    case 'sub': {
      const [ra, rb] = ADD[l] as [R, R];
      let a = randInt(rng, ra[0], ra[1]);
      let b = randInt(rng, rb[0], rb[1]);
      if (a === b) a += randInt(rng, 1, 9);
      if (a < b) [a, b] = [b, a];
      return { op, a, b, result: a - b };
    }
    case 'mul': {
      const [ra, rb] = MUL[l] as [R, R];
      const a = randInt(rng, ra[0], ra[1]);
      const b = randInt(rng, rb[0], rb[1]);
      return { op, a, b, result: a * b };
    }
    case 'div': {
      const [rd, rq] = DIV[l] as [R, R];
      const d = randInt(rng, rd[0], rd[1]);
      const q = randInt(rng, rq[0], rq[1]);
      return { op, a: d * q, b: d, result: q };
    }
  }
}
