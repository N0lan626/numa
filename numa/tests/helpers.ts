/** Évaluateur indépendant des moteurs : relit le texte affiché à l'écran. */
export const norm = (s: string): string =>
  s.replace(/[\u202F\u00A0]/g, '').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/');

export function evalExpr(s: string): number {
  const e = norm(s).trim();
  if (!/^[0-9+\-*/(). ]+$/.test(e)) throw new Error(`Expression non évaluable : ${s}`);
  return Function(`"use strict"; return (${e});`)() as number;
}

/** Évaluation de gauche à droite (calcul en chaîne). */
export function evalLeftToRight(s: string): number {
  const tokens = norm(s).trim().split(/\s+/);
  let v = Number(tokens[0]);
  for (let i = 1; i < tokens.length; i += 2) {
    const n = Number(tokens[i + 1]);
    const op = tokens[i];
    v = op === '+' ? v + n : op === '-' ? v - n : op === '*' ? v * n : v / n;
  }
  return v;
}

const SUP: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };

export function evalPower(prompt: string): number | null {
  const m = norm(prompt).match(/^(\d+)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/);
  if (!m) return null;
  const exp = (m[2] as string).split('').map((c) => SUP[c]).join('');
  return Number(m[1]) ** Number(exp);
}
