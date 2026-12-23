export const MINUS = '−';
const NNBSP = '\u202F';

export function fmtInt(n: number): string {
  const s = String(Math.abs(Math.trunc(n))).replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
  return (n < 0 ? MINUS : '') + s;
}

export function fmtDecimal(n: number, digits = 1): string {
  return n.toFixed(digits).replace('.', ',');
}

/** "3,2 s" */
export function fmtSeconds(ms: number): string {
  return `${fmtDecimal(ms / 1000, 1)} s`;
}

export function paren(n: number): string {
  return n < 0 ? `(${fmtInt(n)})` : fmtInt(n);
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export function sup(n: number): string {
  return String(n)
    .split('')
    .map((c) => SUP[Number(c)] ?? c)
    .join('');
}

export function plural(n: number, one: string, many: string): string {
  return Math.abs(n) <= 1 ? one : many;
}
