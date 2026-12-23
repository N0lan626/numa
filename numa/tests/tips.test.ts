import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fmtInt, grade, mulberry32 } from '../src/engine';
import { TIPS, TIP_CATEGORIES, tipQuestion, tipsOfCategory } from '../src/data/tips';
import { evalExpr, norm } from './helpers';

test('30 astuces réparties comme annoncé', () => {
  assert.equal(TIPS.length, 30);
  assert.equal(new Set(TIPS.map((t) => t.id)).size, 30);
  const counts = Object.fromEntries(TIP_CATEGORIES.map((c) => [c.id, tipsOfCategory(c.id).length]));
  assert.deepEqual(counts, { multiplier: 8, carres: 4, additionner: 4, soustraire: 4, diviser: 4, pourcentages: 4, estimer: 2 });
});

test('chaque astuce : contenu complet, exemple et résultat cohérents', () => {
  for (const t of TIPS) {
    assert.ok(t.title && t.summary, t.id);
    assert.equal(t.steps.length, 3, t.id);
    assert.ok(t.special.length >= 1, t.id);
    const e = norm(t.example.expr);
    if (/^[\d+\-*/ ]+$/.test(e)) assert.equal(evalExpr(e), t.example.value, `${t.id} : ${t.example.expr}`);
    const m = /^(\d+)²$/.exec(e);
    if (m) assert.equal(Number(m[1]) ** 2, t.example.value, t.id);
    const pct = /^(\d+)%de(\d+)$/.exec(e);
    if (pct) assert.equal((Number(pct[1]) * Number(pct[2])) / 100, t.example.value, t.id);
    const res = t.steps.map(norm).find((s) => /^(Résultat|Total|Prix final):?/.test(s) || /^Résultat/.test(s));
    if (res && /^Résultat:/.test(res)) assert.equal(res.replace(/^Résultat:/, ''), String(t.example.value), `${t.id} : étape finale`);
    assert.ok(fmtInt(t.example.value).length > 0);
  }
});

test('chaque astuce : exercices d’entraînement valides', () => {
  const rng = mulberry32(21);
  for (const t of TIPS) {
    for (let i = 0; i < 150; i++) {
      const q = tipQuestion(t, rng);
      assert.equal(q.exercise, 'tips');
      assert.equal(q.tag, `tip:${t.id}`);
      if (q.kind === 'choice') {
        assert.equal(q.choices?.length, 4, t.id);
        assert.ok(q.choices?.some((c) => c.id === q.answer), t.id);
        assert.equal(new Set(q.choices?.map((c) => c.id)).size, 4, t.id);
      } else {
        assert.ok(Number.isInteger(Number(q.answer)) && Number(q.answer) >= 0, `${t.id} : ${q.prompt}`);
        const e = norm(q.prompt);
        if (/^[\d+\-*/ ]+$/.test(e)) assert.equal(evalExpr(e), Number(q.answer), `${t.id} : ${q.prompt}`);
        const sq = /^(\d+)²$/.exec(e);
        if (sq) assert.equal(Number(sq[1]) ** 2, Number(q.answer));
        const pc = /^(\d+)%de(\d+)$/.exec(e);
        if (pc) assert.equal((Number(pc[1]) * Number(pc[2])) / 100, Number(q.answer), q.prompt);
        const rm = /^(\d+)€-(\d+)%$/.exec(e);
        if (rm) assert.equal(Number(rm[1]) * (1 - Number(rm[2]) / 100), Number(q.answer), q.prompt);
      }
      assert.ok(grade(q, q.answer));
    }
  }
});
