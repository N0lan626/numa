import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACHIEVEMENTS, achievementProgress, type AchStats } from '../src/domain/achievements';
import { ALL_PAIRS, pairMastery } from '../src/domain/mastery';
import { computeSkills } from '../src/domain/skills';
import { addDays, computeStreak, localDay, weekDays } from '../src/domain/streak';
import { adaptLevel, answerXp, levelFromXp, levelInfo, sessionBonusXp, xpAtLevel } from '../src/domain/xp';
import { computeWeakPoints, type AnswerSample } from '../src/domain/weakness';
import { buildPairStats } from '../src/domain/mastery';

test('niveaux : barème cohérent (passer du niveau n au suivant coûte 100·n)', () => {
  assert.equal(levelFromXp(0), 1);
  assert.equal(levelFromXp(99), 1);
  assert.equal(levelFromXp(100), 2);
  assert.equal(levelFromXp(299), 2);
  assert.equal(levelFromXp(300), 3);
  assert.equal(xpAtLevel(3), 300);
  const i = levelInfo(153);
  assert.equal(i.level, 2);
  assert.equal(i.title, 'Novice');
  assert.equal(i.xpInLevel, 53);
  assert.equal(i.levelCost, 200);
  assert.equal(i.next?.title, 'Apprenti');
  for (let xp = 0; xp < 60000; xp += 37) {
    const l = levelFromXp(xp);
    assert.ok(xpAtLevel(l) <= xp && xp < xpAtLevel(l + 1), `xp ${xp}`);
  }
});

test('XP : réponses, bonus de session, difficulté adaptative', () => {
  assert.equal(answerXp(false, 3, 1000, 5000), 0);
  assert.equal(answerXp(true, 1, 1000, 3000), 9);
  assert.equal(answerXp(true, 1, 4000, 3000), 6);
  assert.equal(sessionBonusXp(4, 4), 0);
  assert.equal(sessionBonusXp(10, 8), 10);
  assert.equal(sessionBonusXp(10, 9), 20);
  assert.equal(adaptLevel(2, 9, 10), 3);
  assert.equal(adaptLevel(2, 5, 10), 1);
  assert.equal(adaptLevel(2, 7, 10), 2);
  assert.equal(adaptLevel(5, 10, 10), 5);
  assert.equal(adaptLevel(1, 0, 10), 1);
  assert.equal(adaptLevel(2, 1, 3), 2);
});

test('séries : calcul à partir des jours réellement entraînés', () => {
  const t = '2026-12-20';
  assert.deepEqual(computeStreak([], t), { current: 0, best: 0 });
  assert.deepEqual(computeStreak(['2026-12-20'], t), { current: 1, best: 1 });
  assert.deepEqual(computeStreak(['2026-12-19', '2026-12-18'], t), { current: 2, best: 2 }); // pas encore fait aujourd'hui
  assert.deepEqual(computeStreak(['2026-12-17', '2026-12-18'], t), { current: 0, best: 2 }); // série rompue
  assert.deepEqual(computeStreak(['2026-12-20', '2026-12-19', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'], t), { current: 2, best: 4 });
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
});

test('semaine : du lundi au dimanche', () => {
  const w = weekDays('2026-12-20'); // dimanche
  assert.equal(w[0], '2026-12-14');
  assert.equal(w[6], '2026-12-20');
  assert.equal(weekDays('2026-12-14')[0], '2026-12-14');
  assert.equal(localDay(new Date(2026, 11, 5, 23, 59).getTime()), '2026-12-05');
});

test('maîtrise des tables : 4 états', () => {
  const ok = (ms: number) => ({ correct: true, timeMs: ms });
  const ko = (ms: number) => ({ correct: false, timeMs: ms });
  assert.equal(ALL_PAIRS.length, 66);
  assert.equal(pairMastery([]).state, 'unseen');
  assert.equal(pairMastery([ok(2000)]).state, 'learning');
  assert.equal(pairMastery([ok(2000), ok(2500), ok(3000), ok(2000)]).state, 'mastered');
  assert.equal(pairMastery([ok(7000), ok(7000), ok(7000), ok(7000)]).state, 'learning'); // juste mais lent
  assert.equal(pairMastery([ok(2000), ko(3000), ko(3000)]).state, 'weak');
  assert.equal(pairMastery([ko(2000), ko(2000)]).state, 'weak');
  assert.equal(pairMastery([ko(2000), ok(2000), ok(2000), ok(2000), ok(2000)]).state, 'learning');
  // les anciennes erreurs sortent de la fenêtre
  const old = [ko(3000), ko(3000), ...Array.from({ length: 8 }, () => ok(2500))];
  assert.equal(pairMastery(old).state, 'mastered');
  const stats = buildPairStats([{ a: 8, b: 7, correct: true, timeMs: 2000 }, { a: 7, b: 8, correct: true, timeMs: 2000 }]);
  assert.equal(stats.get('7x8')?.attempts, 2);
  assert.equal(stats.size, 66);
});

const sample = (p: Partial<AnswerSample>): AnswerSample => ({
  exercise: 'eclair', family: 'add', prompt: '1 + 1', correct: true, timeMs: 2000, level: 1, at: 0, qjson: null, ...p,
});

test('points faibles : rien sans données suffisantes', () => {
  const few = Array.from({ length: 19 }, () => sample({ correct: false }));
  assert.deepEqual(computeWeakPoints(few, new Map(), 0), { ready: false, items: [] });
});

test('points faibles : famille, table et erreur récurrente détectées', () => {
  const now = 1_000_000;
  const samples: AnswerSample[] = [];
  for (let i = 0; i < 12; i++) samples.push(sample({ family: 'div', exercise: 'eclair', prompt: `${i + 10} ÷ 2`, correct: i % 3 === 0, at: now - 1000 + i }));
  for (let i = 0; i < 12; i++) samples.push(sample({ family: 'add', prompt: `${i} + 1`, correct: true, at: now - 500 + i }));
  const q = { exercise: 'eclair', family: 'div', tag: 'div', level: 1, kind: 'number', prompt: '238 ÷ 7', answer: '34', answerLabel: '34', allowNegative: false, targetMs: 3000 };
  samples.push(sample({ family: 'div', prompt: '238 ÷ 7', correct: false, at: now - 20, qjson: JSON.stringify(q) }));
  samples.push(sample({ family: 'div', prompt: '238 ÷ 7', correct: false, at: now - 10, qjson: JSON.stringify(q) }));
  const pairs = buildPairStats([
    { a: 7, b: 8, correct: false, timeMs: 5000 },
    { a: 7, b: 8, correct: false, timeMs: 5000 },
  ]);
  const { ready, items } = computeWeakPoints(samples, pairs, now);
  assert.ok(ready);
  const keys = items.map((i) => i.key);
  assert.ok(keys.includes('pair:7x8'));
  assert.ok(keys.includes('family:div'));
  assert.ok(keys.some((k) => k.startsWith('prompt:')));
  assert.ok(!keys.includes('family:add'));
  assert.ok(items.every((_, i) => i === 0 || (items[i - 1] as { score: number }).score >= (items[i] as { score: number }).score));
});

test('compétences : calculées sur les performances réelles', () => {
  assert.deepEqual(computeSkills([]), { calcul: null, logique: null, vitesse: null, memoire: null });
  const good = Array.from({ length: 50 }, () => ({ exercise: 'eclair', correct: true, timeMs: 1500, level: 3 }));
  const s = computeSkills(good);
  assert.equal(s.calcul, 100);
  assert.ok((s.vitesse ?? 0) > 60);
  assert.equal(s.logique, null);
  const bad = Array.from({ length: 50 }, () => ({ exercise: 'vraifaux', correct: false, timeMs: 3000, level: 2 }));
  assert.equal(computeSkills(bad).logique, 0);
  const mem = Array.from({ length: 10 }, () => ({ exercise: 'flash', correct: true, timeMs: 4000, level: 5 }));
  assert.equal(computeSkills(mem).memoire, 100);
});

test('succès : 14 badges avec progression', () => {
  assert.equal(ACHIEVEMENTS.length, 14);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, 14);
  const base: AchStats = { sessions: 0, answers: 0, streakBest: 0, bestAccuracy: 0, perfectSessions: 0, bestRate: 0, exercisesTried: 0, tablesMastered: 0, tipsMastered: 0, level: 1 };
  assert.ok(ACHIEVEMENTS.every((a) => !achievementProgress(a, base).done));
  const full: AchStats = { sessions: 5, answers: 1500, streakBest: 30, bestAccuracy: 100, perfectSessions: 2, bestRate: 40, exercisesTried: 11, tablesMastered: 66, tipsMastered: 30, level: 10 };
  assert.ok(ACHIEVEMENTS.every((a) => achievementProgress(a, full).done));
  const p = achievementProgress(ACHIEVEMENTS.find((a) => a.id === 'poly')!, { ...base, exercisesTried: 5 });
  assert.equal(p.current, 5);
  assert.equal(p.def.target, 11);
});
