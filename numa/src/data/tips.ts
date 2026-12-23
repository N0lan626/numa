import { choiceQ, numQ, numericChoices } from '../engine/generators';
import { fmtInt } from '../engine/format';
import { type Rng, pick, randInt } from '../engine/rng';
import type { Question } from '../engine/types';

export type TipCategoryId = 'multiplier' | 'additionner' | 'soustraire' | 'diviser' | 'pourcentages' | 'carres' | 'estimer';

export interface TipCategory {
  id: TipCategoryId;
  title: string;
  /** "t:×" = glyphe texte, sinon icône Ionicons */
  icon: string;
  sample: string;
  family: string;
}

export const TIP_CATEGORIES: TipCategory[] = [
  { id: 'multiplier', title: 'Multiplier', icon: 't:×', sample: '34 × 11 = 374', family: 'mul' },
  { id: 'carres', title: 'Carrés', icon: 't:x²', sample: '35² = 1 225', family: 'sq' },
  { id: 'additionner', title: 'Additionner', icon: 't:+', sample: '457 + 99 = 556', family: 'add' },
  { id: 'soustraire', title: 'Soustraire', icon: 't:−', sample: '83 − 9 = 74', family: 'sub' },
  { id: 'diviser', title: 'Diviser', icon: 't:÷', sample: '345 ÷ 5 = 69', family: 'div' },
  { id: 'pourcentages', title: 'Pourcentages', icon: 't:%', sample: '15 % de 80 = 12', family: 'pct' },
  { id: 'estimer', title: 'Estimer', icon: 't:≈', sample: '4,8 × 19,7 ≈ 100', family: 'est' },
];

export interface PracticeQ {
  prompt: string;
  answer: number;
  /** options numériques (réponse incluse) : question à choix */
  choices?: number[];
}

export interface Tip {
  id: string;
  category: TipCategoryId;
  title: string;
  summary: string;
  steps: string[];
  example: { expr: string; value: number };
  special: string[];
  practice: (rng: Rng) => PracticeQ;
}

export const TIP_PRACTICE_COUNT = 8;
/** Une astuce est maîtrisée avec au moins 6 bonnes réponses sur 8. */
export const TIP_MASTERY_RATIO = 0.75;

const mulBy = (k: number, lo: number, hi: number) => (rng: Rng): PracticeQ => {
  const a = randInt(rng, lo, hi);
  return { prompt: `${fmtInt(a)} × ${k}`, answer: a * k };
};
const addK = (k: number, lo: number, hi: number) => (rng: Rng): PracticeQ => {
  const a = randInt(rng, lo, hi);
  return { prompt: `${fmtInt(a)} + ${k}`, answer: a + k };
};
const subK = (k: number, lo: number, hi: number) => (rng: Rng): PracticeQ => {
  const a = randInt(rng, lo, hi);
  return { prompt: `${fmtInt(a)} − ${k}`, answer: a - k };
};
const divBy = (d: number, qLo: number, qHi: number) => (rng: Rng): PracticeQ => {
  const q = randInt(rng, qLo, qHi);
  return { prompt: `${fmtInt(d * q)} ÷ ${d}`, answer: q };
};

const RAW_TIPS: Tip[] = [
  /* ── Multiplier ── */
  {
    id: 'mul11', category: 'multiplier', title: 'Multiplier par 11',
    summary: 'Écartez les deux chiffres et glissez leur somme au milieu.',
    steps: ['34 × 11 : écartez les chiffres → 3 _ 4', 'Au milieu, leur somme : 3 + 4 = 7', 'Résultat : 374'],
    example: { expr: '34 × 11', value: 34 * 11 },
    special: ['Somme ≥ 10 ? Reportez la retenue : 78 × 11 → 7 (15) 8 → 858'],
    practice: mulBy(11, 12, 99),
  },
  {
    id: 'mul5', category: 'multiplier', title: 'Multiplier par 5',
    summary: 'Multipliez par 10, puis prenez la moitié.',
    steps: ['48 × 5 : calculez 48 × 10 = 480', 'Prenez la moitié : 480 ÷ 2 = 240', 'Résultat : 240'],
    example: { expr: '48 × 5', value: 48 * 5 },
    special: ['Nombre impair : 35 × 5 → 350 ÷ 2 = 175'],
    practice: mulBy(5, 12, 98),
  },
  {
    id: 'mul25', category: 'multiplier', title: 'Multiplier par 25',
    summary: 'Multipliez par 100, puis divisez par 4.',
    steps: ['36 × 25 : calculez 36 × 100 = 3 600', 'Divisez par 4 : 3 600 ÷ 4 = 900', 'Résultat : 900'],
    example: { expr: '36 × 25', value: 36 * 25 },
    special: ['Comptez les quarts : 44 × 25 → 44 ÷ 4 = 11 → 11 × 100 = 1 100'],
    practice: mulBy(25, 12, 60),
  },
  {
    id: 'mul9', category: 'multiplier', title: 'Multiplier par 9',
    summary: 'Multipliez par 10, puis retranchez le nombre.',
    steps: ['46 × 9 : calculez 46 × 10 = 460', 'Retranchez 46 : 460 − 46 = 414', 'Résultat : 414'],
    example: { expr: '46 × 9', value: 46 * 9 },
    special: ['Pour 99, multipliez par 100 puis retranchez le nombre'],
    practice: mulBy(9, 12, 80),
  },
  {
    id: 'mul99', category: 'multiplier', title: 'Multiplier par 99',
    summary: 'Multipliez par 100, puis retranchez le nombre.',
    steps: ['37 × 99 : calculez 37 × 100 = 3 700', 'Retranchez 37 : 3 700 − 37 = 3 663', 'Résultat : 3 663'],
    example: { expr: '37 × 99', value: 37 * 99 },
    special: ['Même idée pour 101 : 37 × 101 = 3 700 + 37 = 3 737'],
    practice: mulBy(99, 12, 60),
  },
  {
    id: 'mul4', category: 'multiplier', title: 'Multiplier par 4',
    summary: 'Doublez, puis doublez encore.',
    steps: ['37 × 4 : doublez → 37 × 2 = 74', 'Doublez encore : 74 × 2 = 148', 'Résultat : 148'],
    example: { expr: '37 × 4', value: 37 * 4 },
    special: ['Pour × 8, doublez une troisième fois : 37 × 8 = 296'],
    practice: mulBy(4, 13, 99),
  },
  {
    id: 'mul50', category: 'multiplier', title: 'Multiplier par 50',
    summary: 'Multipliez par 100, puis prenez la moitié.',
    steps: ['38 × 50 : calculez 38 × 100 = 3 800', 'Prenez la moitié : 3 800 ÷ 2 = 1 900', 'Résultat : 1 900'],
    example: { expr: '38 × 50', value: 38 * 50 },
    special: ['Nombre impair : 27 × 50 → 2 700 ÷ 2 = 1 350'],
    practice: mulBy(50, 12, 90),
  },
  {
    id: 'mul15', category: 'multiplier', title: 'Multiplier par 15',
    summary: 'Ajoutez ×10 et la moitié de ×10.',
    steps: ['24 × 15 : calculez 24 × 10 = 240', 'Prenez la moitié : 240 ÷ 2 = 120', 'Additionnez : 240 + 120 = 360'],
    example: { expr: '24 × 15', value: 24 * 15 },
    special: ['Nombre impair : 31 × 15 → 310 + 155 = 465'],
    practice: mulBy(15, 12, 60),
  },

  /* ── Additionner ── */
  {
    id: 'add99', category: 'additionner', title: 'Ajouter 99',
    summary: 'Ajoutez 100, puis retirez 1.',
    steps: ['457 + 99 : ajoutez 100 → 557', 'Retirez 1 : 557 − 1 = 556', 'Résultat : 556'],
    example: { expr: '457 + 99', value: 457 + 99 },
    special: ['Pour + 98, retirez 2 : 457 + 98 = 555'],
    practice: addK(99, 120, 980),
  },
  {
    id: 'add-round', category: 'additionner', title: 'Arrondir puis compenser',
    summary: 'Arrondissez un terme à la dizaine, puis corrigez.',
    steps: ['47 + 38 : arrondissez 38 à 40 (+ 2)', 'Additionnez : 47 + 40 = 87', 'Corrigez : 87 − 2 = 85'],
    example: { expr: '47 + 38', value: 47 + 38 },
    special: ['Vers le bas aussi : 63 + 21 → 63 + 20 + 1 = 84'],
    practice: (rng) => {
      const a = randInt(rng, 21, 89);
      const b = randInt(rng, 2, 8) * 10 + pick(rng, [6, 7, 8, 9]);
      return { prompt: `${a} + ${b}`, answer: a + b };
    },
  },
  {
    id: 'add-split', category: 'additionner', title: 'Dizaines puis unités',
    summary: 'Additionnez séparément les dizaines et les unités.',
    steps: ['47 + 36 : dizaines → 40 + 30 = 70', 'Unités : 7 + 6 = 13', 'Total : 70 + 13 = 83'],
    example: { expr: '47 + 36', value: 47 + 36 },
    special: ['À trois chiffres, procédez par centaines, dizaines, unités'],
    practice: (rng) => {
      const a = randInt(rng, 21, 79);
      const b = randInt(rng, 21, 79);
      return { prompt: `${a} + ${b}`, answer: a + b };
    },
  },
  {
    id: 'add-transfer', category: 'additionner', title: 'Compléter la dizaine',
    summary: 'Prenez à un terme pour compléter l’autre.',
    steps: ['56 + 28 : il manque 4 à 56 pour faire 60', 'Prenez 4 à 28 : 28 − 4 = 24', 'Additionnez : 60 + 24 = 84'],
    example: { expr: '56 + 28', value: 56 + 28 },
    special: ['Idéal quand un terme finit par 6, 7, 8 ou 9'],
    practice: (rng) => {
      const a = randInt(rng, 2, 8) * 10 + pick(rng, [6, 7, 8, 9]);
      const b = randInt(rng, 15, 79);
      return { prompt: `${a} + ${b}`, answer: a + b };
    },
  },

  /* ── Soustraire ── */
  {
    id: 'sub9', category: 'soustraire', title: 'Soustraire 9',
    summary: 'Retirez 10, puis ajoutez 1.',
    steps: ['83 − 9 : retirez 10 → 73', 'Ajoutez 1 : 73 + 1 = 74', 'Résultat : 74'],
    example: { expr: '83 − 9', value: 83 - 9 },
    special: ['Pour − 8, ajoutez 2 : 83 − 8 → 73 + 2 = 75'],
    practice: subK(9, 30, 199),
  },
  {
    id: 'sub99', category: 'soustraire', title: 'Soustraire 99',
    summary: 'Retirez 100, puis ajoutez 1.',
    steps: ['352 − 99 : retirez 100 → 252', 'Ajoutez 1 : 252 + 1 = 253', 'Résultat : 253'],
    example: { expr: '352 − 99', value: 352 - 99 },
    special: ['Pour − 98, ajoutez 2 après avoir retiré 100'],
    practice: subK(99, 200, 900),
  },
  {
    id: 'sub-shift', category: 'soustraire', title: 'Décaler les deux termes',
    summary: 'Ajoutez la même quantité aux deux nombres : l’écart ne change pas.',
    steps: ['83 − 47 : ajoutez 3 aux deux termes', 'Cela donne 86 − 50', 'Résultat : 36'],
    example: { expr: '83 − 47', value: 83 - 47 },
    special: ['Cherchez le décalage qui rend le second terme rond'],
    practice: (rng) => {
      const b = randInt(rng, 2, 6) * 10 + pick(rng, [6, 7, 8, 9]);
      const a = b + randInt(rng, 12, 45);
      return { prompt: `${a} − ${b}`, answer: a - b };
    },
  },
  {
    id: 'sub-up', category: 'soustraire', title: 'Compter vers le haut',
    summary: 'Cherchez ce qu’il faut ajouter au petit nombre pour atteindre le grand.',
    steps: ['100 − 37 : de 37 à 40, il faut 3', 'De 40 à 100, il faut 60', 'Total : 3 + 60 = 63'],
    example: { expr: '100 − 37', value: 100 - 37 },
    special: ['Pratique pour rendre la monnaie ou calculer un écart d’âge'],
    practice: (rng) => {
      const a = pick(rng, [100, 200, 500, 1000]);
      let b = randInt(rng, 11, a - 11);
      if (b % 10 === 0) b += 3;
      return { prompt: `${fmtInt(a)} − ${b}`, answer: a - b };
    },
  },

  /* ── Diviser ── */
  {
    id: 'div5', category: 'diviser', title: 'Diviser par 5',
    summary: 'Doublez, puis divisez par 10.',
    steps: ['345 ÷ 5 : doublez → 345 × 2 = 690', 'Divisez par 10 : 690 ÷ 10 = 69', 'Résultat : 69'],
    example: { expr: '345 ÷ 5', value: 345 / 5 },
    special: ['Le résultat est entier si le nombre finit par 0 ou 5'],
    practice: divBy(5, 12, 199),
  },
  {
    id: 'div25', category: 'diviser', title: 'Diviser par 25',
    summary: 'Multipliez par 4, puis divisez par 100.',
    steps: ['350 ÷ 25 : multipliez par 4 → 1 400', 'Divisez par 100 : 1 400 ÷ 100 = 14', 'Résultat : 14'],
    example: { expr: '350 ÷ 25', value: 350 / 25 },
    special: ['Divisible par 25 si le nombre finit par 00, 25, 50 ou 75'],
    practice: divBy(25, 4, 60),
  },
  {
    id: 'div4', category: 'diviser', title: 'Diviser par 4',
    summary: 'Prenez la moitié, deux fois.',
    steps: ['268 ÷ 4 : moitié → 268 ÷ 2 = 134', 'Moitié encore : 134 ÷ 2 = 67', 'Résultat : 67'],
    example: { expr: '268 ÷ 4', value: 268 / 4 },
    special: ['Pour ÷ 8, une troisième moitié : 536 → 268 → 134 → 67'],
    practice: divBy(4, 12, 150),
  },
  {
    id: 'div-factor', category: 'diviser', title: 'Diviser en deux temps',
    summary: 'Décomposez le diviseur en facteurs plus simples.',
    steps: ['252 ÷ 6 : 6 = 2 × 3', 'Divisez par 2 : 252 ÷ 2 = 126', 'Divisez par 3 : 126 ÷ 3 = 42'],
    example: { expr: '252 ÷ 6', value: 252 / 6 },
    special: ['Même idée : ÷ 12 = ÷ 3 puis ÷ 4, ÷ 15 = ÷ 3 puis ÷ 5'],
    practice: (rng) => {
      const d = pick(rng, [6, 8, 12, 14, 15, 18]);
      const q = randInt(rng, 6, 40);
      return { prompt: `${fmtInt(d * q)} ÷ ${d}`, answer: q };
    },
  },

  /* ── Pourcentages ── */
  {
    id: 'pct10', category: 'pourcentages', title: 'Calculer 10 %',
    summary: 'Divisez par 10.',
    steps: ['10 % de 350 : divisez par 10', '350 ÷ 10 = 35', 'Résultat : 35'],
    example: { expr: '10 % de 350', value: 35 },
    special: ['20 % = 2 × 10 %, et 5 % = la moitié de 10 %'],
    practice: (rng) => {
      const n = randInt(rng, 4, 99) * 10;
      return { prompt: `10 % de ${fmtInt(n)}`, answer: n / 10 };
    },
  },
  {
    id: 'pct15', category: 'pourcentages', title: 'Calculer 15 %',
    summary: '10 % + la moitié de 10 %.',
    steps: ['15 % de 80 : 10 % de 80 = 8', '5 % = la moitié : 4', 'Total : 8 + 4 = 12'],
    example: { expr: '15 % de 80', value: 12 },
    special: ['Même méthode pour un pourboire de 15 % : 10 % + 5 %'],
    practice: (rng) => {
      const n = randInt(rng, 2, 20) * 20;
      return { prompt: `15 % de ${fmtInt(n)}`, answer: (n * 15) / 100 };
    },
  },
  {
    id: 'pct-swap', category: 'pourcentages', title: 'Inverser les termes',
    summary: 'x % de y est égal à y % de x.',
    steps: ['4 % de 75 : difficile tel quel', 'Inversez : 75 % de 4', '75 % de 4 = 3, donc 4 % de 75 = 3'],
    example: { expr: '4 % de 75', value: 3 },
    special: ['Utile quand l’un des nombres est « rond » : 25, 50, 75'],
    practice: (rng) => {
      const p = pick(rng, [4, 8, 12, 16, 20]);
      const n = pick(rng, [25, 50, 75, 125, 150, 175]);
      return { prompt: `${p} % de ${n}`, answer: (p * n) / 100 };
    },
  },
  {
    id: 'pct-discount', category: 'pourcentages', title: 'Calculer une remise',
    summary: 'Calculez le pourcentage, puis retirez-le du prix.',
    steps: ['60 € − 20 % : 10 % de 60 = 6', '20 % = 2 × 6 = 12', 'Prix final : 60 − 12 = 48'],
    example: { expr: '60 € − 20 %', value: 48 },
    special: ['− 25 % : retirez un quart ; − 50 % : divisez par 2'],
    practice: (rng) => {
      const n = randInt(rng, 2, 15) * 20;
      const p = pick(rng, [10, 20, 25, 30, 40, 50]);
      return { prompt: `${fmtInt(n)} € ${'−'} ${p} %`, answer: n - (n * p) / 100 };
    },
  },

  /* ── Carrés ── */
  {
    id: 'sq5', category: 'carres', title: 'Carré d’un nombre en 5',
    summary: 'Multipliez le chiffre des dizaines par le suivant, puis écrivez 25.',
    steps: ['35² : retirez le 5 → 3', 'Multipliez par le suivant : 3 × 4 = 12', 'Écrivez 25 à la suite : 1 225'],
    example: { expr: '35²', value: 35 * 35 },
    special: ['95² → 9 × 10 = 90 → 9 025'],
    practice: (rng) => {
      const n = randInt(rng, 1, 9) * 10 + 5;
      return { prompt: `${n}²`, answer: n * n };
    },
  },
  {
    id: 'sq50', category: 'carres', title: 'Carré proche de 50',
    summary: '(50 + k)² = 2 500 + 100 k + k².',
    steps: ['53² = (50 + 3)²', '2 500 + 100 × 3 = 2 800', 'Ajoutez 3² = 9 : 2 809'],
    example: { expr: '53²', value: 53 * 53 },
    special: ['Sous 50 : 47² = 2 500 − 300 + 9 = 2 209'],
    practice: (rng) => {
      let n = randInt(rng, 43, 57);
      if (n === 50) n = 52;
      return { prompt: `${n}²`, answer: n * n };
    },
  },
  {
    id: 'sq-around', category: 'carres', title: 'Produit autour d’une dizaine',
    summary: '(n − 1) × (n + 1) = n² − 1.',
    steps: ['29 × 31 : 29 et 31 encadrent 30', '30² = 900', 'Retirez 1 : 899'],
    example: { expr: '29 × 31', value: 29 * 31 },
    special: ['Écart de 2 : 28 × 32 = 30² − 2² = 896'],
    practice: (rng) => {
      const n = randInt(rng, 12, 60);
      return { prompt: `${n - 1} × ${n + 1}`, answer: n * n - 1 };
    },
  },
  {
    id: 'sq-split', category: 'carres', title: 'Décomposer le carré',
    summary: '(a + b)² = a² + 2ab + b².',
    steps: ['23² = (20 + 3)²', '20² + 2 × 20 × 3 = 400 + 120', 'Ajoutez 3² = 9 : 529'],
    example: { expr: '23²', value: 23 * 23 },
    special: ['Fin en 9 ou 1 : 29² = (30 − 1)² = 900 − 60 + 1 = 841'],
    practice: (rng) => {
      let n = randInt(rng, 12, 39);
      if (n % 5 === 0) n += 1;
      return { prompt: `${n}²`, answer: n * n };
    },
  },

  /* ── Estimer ── */
  {
    id: 'est-round', category: 'estimer', title: 'Arrondir les facteurs',
    summary: 'Arrondissez chaque nombre à un repère simple, puis calculez.',
    steps: ['4,8 × 19,7 : arrondissez à 5 et à 20', 'Calculez : 5 × 20 = 100', 'Estimation : environ 100'],
    example: { expr: '4,8 × 19,7 ≈', value: 100 },
    special: ['Servez-vous-en pour repérer un résultat aberrant avant de vous fier à un calcul'],
    practice: (rng) => {
      const A = randInt(rng, 2, 9);
      const B = randInt(rng, 2, 9) * 10;
      const a = (A * 10 - randInt(rng, 1, 3)) / 10;
      const b = (B * 10 + randInt(rng, 1, 4)) / 10 - (rng() < 0.5 ? 0.6 : 0);
      const answer = A * Math.round(b);
      const dec = (x: number) => x.toFixed(1).replace('.', ',');
      return {
        prompt: `${dec(a)} × ${dec(b)} ≈ ?`,
        answer,
        choices: [answer, answer * 2, Math.max(1, Math.round(answer / 2)), answer * 10],
      };
    },
  },
  {
    id: 'est-sqrt', category: 'estimer', title: 'Estimer une racine carrée',
    summary: 'Encadrez le nombre entre deux carrés parfaits.',
    steps: ['√50 : cherchez les carrés proches', '49 = 7² est tout proche de 50', 'Estimation : environ 7'],
    example: { expr: '√50 ≈', value: 7 },
    special: ['√80 est entre 8 (64) et 9 (81) : plus proche de 9'],
    practice: (rng) => {
      const k = randInt(rng, 4, 14);
      const n = k * k + randInt(rng, 1, Math.max(1, Math.floor(k / 2)));
      return { prompt: `√${n} ≈ ?`, answer: k, choices: [k, k - 1, k + 1, k + 2] };
    },
  },
];

const thin = (s: string) => s.replace(/(\d) (\d{3})(?!\d)/g, '$1\u202F$2');

export const TIPS: Tip[] = RAW_TIPS.map((t) => ({
  ...t,
  steps: t.steps.map(thin),
  special: t.special.map(thin),
}));

export const TIP_BY_ID: Record<string, Tip> = Object.fromEntries(TIPS.map((t) => [t.id, t]));

/** « 35² = 1 225 » : ligne d'exemple affichée dans les listes. */
export const exampleLine = (t: Tip): string =>
  t.example.expr.endsWith('≈') ? `${t.example.expr} ${fmtInt(t.example.value)}` : `${t.example.expr} = ${fmtInt(t.example.value)}`;

export const tipsOfCategory = (c: TipCategoryId): Tip[] => TIPS.filter((t) => t.category === c);

export function tipQuestion(tip: Tip, rng: Rng): Question {
  const p = tip.practice(rng);
  const family = (TIP_CATEGORIES.find((c) => c.id === tip.category) as TipCategory).family;
  const common = { exercise: 'tips' as const, family, tag: `tip:${tip.id}`, level: 2, prompt: p.prompt };
  if (p.choices) {
    return choiceQ({
      ...common,
      choices: numericChoices(rng, p.answer, p.choices.filter((c) => c !== p.answer)),
      answerId: String(p.answer),
    });
  }
  return numQ({ ...common, answer: p.answer });
}
