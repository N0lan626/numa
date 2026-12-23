import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXERCISES, FAMILY_FOCUS, generateFocused, generateQuestion, grade, mulberry32, shouldAutoSubmit, type ExerciseId, type Question } from '../src/engine';
import { evalExpr, evalLeftToRight, evalPower, norm } from './helpers';

const N = 400;

function verify(q: Question): void {
  const p = norm(q.prompt).split(" ").join("").split("\n").join("");
  switch (q.exercise) {
    case 'eclair':
    case 'tables':
      if (q.prompt.includes('?')) {
        assert.ok(q.blank, q.prompt);
        const [lhs, rhs] = norm(q.prompt).replace('?', q.answer).split('=') as [string, string];
        assert.equal(evalExpr(lhs), evalExpr(rhs), q.prompt);
      } else assert.equal(evalExpr(q.prompt), Number(q.answer), q.prompt);
      break;
    case 'pourcentages': {
      let m: RegExpMatchArray | null;
      if ((m = p.match(/^(\d+)%de(\d+)$/))) assert.equal((Number(m[1]) * Number(m[2])) / 100, Number(q.answer));
      else if ((m = p.match(/^(\d+)€-(\d+)%$/))) assert.equal(Math.round(Number(m[1]) * (100 - Number(m[2]))) / 100, Number(q.answer));
      else if ((m = p.match(/^(\d+)€\+(\d+)%$/))) assert.equal(Math.round(Number(m[1]) * (100 + Number(m[2]))) / 100, Number(q.answer));
      else if ((m = p.match(/^(\d+)estquel%de(\d+)\?$/))) assert.equal((Number(m[1]) * 100) / Number(m[2]), Number(q.answer));
      else assert.fail(`prompt inconnu : ${q.prompt}`);
      break;
    }
    case 'carres': {
      const pw = evalPower(q.prompt);
      if (pw !== null) assert.equal(pw, Number(q.answer));
      else if (p.startsWith('√')) assert.equal(Math.sqrt(Number(p.slice(1))), Number(q.answer));
      else assert.fail(`prompt inconnu : ${q.prompt}`);
      break;
    }
    case 'chaine':
      assert.equal(evalLeftToRight(q.prompt), Number(q.answer), q.prompt);
      break;
    case 'relatifs':
      assert.equal(evalExpr(q.prompt), Number(q.answer), q.prompt);
      assert.ok(q.allowNegative);
      break;
    case 'vraifaux': {
      const [lhs, rhs] = norm(q.prompt).split('=') as [string, string];
      assert.equal(evalExpr(lhs) === Number(rhs), q.answer === 'true', q.prompt);
      break;
    }
    case 'signe': {
      const m = p.match(/^(\d+)\?(\d+)=(\d+)$/) as RegExpMatchArray;
      const [a, b, c] = [Number(m[1]), Number(m[2]), Number(m[3])];
      const ok = { add: a + b === c, sub: a - b === c, mul: a * b === c, div: a / b === c };
      const valid = Object.entries(ok).filter(([, v]) => v).map(([k]) => k);
      assert.deepEqual(valid, [q.answer], q.prompt);
      break;
    }
    case 'comparaison': {
      const [A, B] = (q.choices ?? []).map((c) => evalExpr(c.label)) as [number, number];
      assert.notEqual(A, B);
      assert.equal(A > B ? 'a' : 'b', q.answer);
      break;
    }
    case 'parite':
      assert.equal(Math.abs(evalExpr(q.prompt)) % 2 === 0 ? 'even' : 'odd', q.answer, q.prompt);
      break;
    case 'flash':
      assert.equal(q.answer, q.flash?.value);
      assert.match(q.answer, /^[1-9]\d{2,6}$/);
      break;
    default:
      assert.fail(`exercice inattendu ${q.exercise}`);
  }
}

for (const ex of EXERCISES) {
  test(`${ex.id} : génération et correction sur tous les niveaux`, () => {
    const rng = mulberry32(42);
    for (let level = 1; level <= 5; level++) {
      for (let i = 0; i < N; i++) {
        const q = generateQuestion(ex.id, level, rng);
        assert.equal(q.exercise, ex.id);
        assert.ok(q.prompt.length > 0 && q.targetMs > 0);
        verify(q);
        if (q.kind === 'choice') assert.ok(q.choices?.some((c) => c.id === q.answer));
        else {
          assert.ok(Number.isInteger(Number(q.answer)), `entier : ${q.prompt}`);
          if (!q.allowNegative) assert.ok(Number(q.answer) >= 0, `positif : ${q.prompt}`);
        }
        assert.equal(grade(q, q.answer), true);
      }
    }
  });
}

test('grade : rejette les saisies fausses ou invalides', () => {
  const q = generateQuestion('tables', 2, mulberry32(1));
  assert.equal(grade(q, String(Number(q.answer) + 1)), false);
  assert.equal(grade(q, ''), false);
  assert.equal(grade(q, '-'), false);
  assert.equal(grade(q, 'abc'), false);
  const rel = generateQuestion('relatifs', 3, mulberry32(7));
  assert.equal(grade(rel, rel.answer), true);
  assert.equal(grade(rel, String(Number(rel.answer) + 1)), false);
});

test('génération déterministe avec une graine', () => {
  const a = Array.from({ length: 30 }, (_, i) => generateQuestion('eclair', 3, mulberry32(i)).prompt);
  const b = Array.from({ length: 30 }, (_, i) => generateQuestion('eclair', 3, mulberry32(i)).prompt);
  assert.deepEqual(a, b);
});

test('toutes les opérations et les deux signes apparaissent', () => {
  const rng = mulberry32(3);
  const ops = new Set(Array.from({ length: 300 }, () => generateQuestion('eclair', 2, rng).family));
  assert.deepEqual([...ops].sort(), ['add', 'div', 'mul', 'sub']);
  const only = Array.from({ length: 50 }, () => generateQuestion('eclair', 2, rng, { ops: ['div'] }).family);
  assert.ok(only.every((f) => f === 'div'));
  const rel = Array.from({ length: 300 }, () => Number(generateQuestion('relatifs', 3, rng).answer));
  assert.ok(rel.some((n) => n < 0) && rel.some((n) => n > 0));
});

test('tables : suivi de la case (a, b) normalisée', () => {
  const rng = mulberry32(9);
  for (let i = 0; i < 200; i++) {
    const q = generateQuestion('tables', 4, rng);
    assert.ok(q.pair && q.pair[0] <= q.pair[1] && q.pair[0] >= 2 && q.pair[1] <= 12);
    assert.equal(q.tag, `mul:${q.pair[0]}x${q.pair[1]}`);
  }
  const f = generateFocused({ kind: 'pair', pair: [7, 8] }, 3, rng);
  assert.deepEqual(f.pair, [7, 8]);
  assert.equal(f.answer, '56');
});

test('entraînement ciblé : chaque famille produit une question valide', () => {
  const rng = mulberry32(11);
  for (const family of Object.keys(FAMILY_FOCUS)) {
    const q = generateFocused({ kind: 'family', family }, 2, rng);
    assert.ok(q.prompt);
    verify(q);
  }
  const op = generateFocused({ kind: 'family', family: 'div' }, 3, rng);
  assert.equal(op.family, 'div');
});

test('le niveau augmente réellement la difficulté (tables, flash)', () => {
  const rng = mulberry32(5);
  const avg = (lvl: number) => {
    let s = 0;
    for (let i = 0; i < 300; i++) s += Number(generateQuestion('tables', lvl, rng).answer);
    return s / 300;
  };
  assert.ok(avg(1) < avg(3) && avg(3) < avg(5));
  const lvl: ExerciseId = 'flash';
  assert.equal(generateQuestion(lvl, 1, rng).answer.length, 3);
  assert.equal(generateQuestion(lvl, 5, rng).answer.length, 7);
});

test('calculs à trou : présents dès le niveau 2, jamais au niveau 1', () => {
  const rng = mulberry32(8);
  const lvl1 = Array.from({ length: 300 }, () => generateQuestion('eclair', 1, rng));
  assert.ok(lvl1.every((q) => !q.blank && !q.prompt.includes('?')));
  const lvl3 = Array.from({ length: 300 }, () => generateQuestion('eclair', 3, rng));
  const blanks = lvl3.filter((q) => q.blank);
  assert.ok(blanks.length > 50 && blanks.length < 150);
  assert.ok(blanks.every((q) => q.prompt.split('?').length === 2 && Number(q.answer) > 0));
});

const fake = (answer: string, allowNegative = false, kind: 'number' | 'choice' | 'flash' = 'number') =>
  ({ kind, answer, allowNegative }) as unknown as Question;

test('validation auto : au bon nombre de chiffres, juste ou faux (250 + 150 = 400)', () => {
  const q = fake('400');
  assert.equal(shouldAutoSubmit(q, '4'), false);
  assert.equal(shouldAutoSubmit(q, '40'), false); // « 40 » ne fait rien
  assert.equal(shouldAutoSubmit(q, '400'), true); // juste
  assert.equal(shouldAutoSubmit(q, '5'), false);
  assert.equal(shouldAutoSubmit(q, '50'), false); // « 50 » ne fait rien
  assert.equal(shouldAutoSubmit(q, '500'), true); // faux, mais validé
  assert.equal(shouldAutoSubmit(q, ''), false);
  assert.equal(shouldAutoSubmit(fake('7'), '3'), true); // une seule réponse à un chiffre
  assert.equal(shouldAutoSubmit(fake('0'), '0'), true);
  assert.equal(shouldAutoSubmit(fake('42', false, 'flash'), '41'), true);
  assert.equal(shouldAutoSubmit(fake('true', false, 'choice'), 'true'), false);
});

test('validation auto : nombres négatifs', () => {
  const neg = fake('-56', true);
  assert.equal(shouldAutoSubmit(neg, '5'), false);
  assert.equal(shouldAutoSubmit(neg, '56'), false); // il manque le signe
  assert.equal(shouldAutoSubmit(neg, '-5'), false);
  assert.equal(shouldAutoSubmit(neg, '-56'), true);
  assert.equal(shouldAutoSubmit(neg, '-58'), true); // faux mais complet
  const pos = fake('56', true);
  assert.equal(shouldAutoSubmit(pos, '56'), true);
  assert.equal(shouldAutoSubmit(pos, '57'), true);
  assert.equal(shouldAutoSubmit(pos, '-56'), true); // mauvais signe : validé faux
  assert.equal(shouldAutoSubmit(pos, '5'), false);
});

test('validation auto : sur de vraies questions, la bonne réponse valide, la saisie courte non', () => {
  const rng = mulberry32(77);
  for (const ex of EXERCISES) {
    for (let i = 0; i < 100; i++) {
      const q = generateQuestion(ex.id, 1 + (i % 5), rng);
      if (q.kind === 'choice') continue;
      assert.equal(shouldAutoSubmit(q, q.answer), true, q.prompt);
      const body = q.answer.replace('-', '');
      if (body.length > 1) assert.equal(shouldAutoSubmit(q, q.answer.slice(0, -1)), false, q.prompt);
    }
  }
});
