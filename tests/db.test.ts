import assert from 'node:assert/strict';
import { test } from 'node:test';
import { migrate } from '../src/db/schema';
import { finishSession, getLevels, loadSettings, recordAnswer, recordTipPractice, resetStats, saveSetting, startSession, deleteSession, getTipProgress } from '../src/db/repo';
import { evaluateAchievements, getTotalXp, getXpOnDay, loadProgress, loadSummary, loadToday, loadTraining } from '../src/db/stats';
import { answerXp } from '../src/domain/xp';
import { localDay } from '../src/domain/streak';
import { generateQuestion, grade, mulberry32 } from '../src/engine';
import type { Db } from '../src/db/types';
import { openTestDb } from './nodeDb';

const DAY = 86400000;

/** Joue une session complète comme le ferait l'écran de session. */
async function play(db: Db, opts: { exercise?: 'tables' | 'eclair' | 'flash'; n: number; okRatio: number; at: number; seed: number; level?: number }) {
  const rng = mulberry32(opts.seed);
  const exercise = opts.exercise ?? 'eclair';
  const id = await startSession(db, { exercise, mode: 'count', target: opts.n, level: opts.level ?? 1 }, opts.at);
  let t = opts.at;
  for (let i = 0; i < opts.n; i++) {
    const q = generateQuestion(exercise, opts.level ?? 1, rng);
    const wantCorrect = i / opts.n < opts.okRatio;
    const given = wantCorrect ? q.answer : String(Number(q.answer) + 1);
    const correct = grade(q, given);
    t += 2500;
    await recordAnswer(db, id, q, given, correct, 2500, answerXp(correct, q.level, 2500, q.targetMs), t);
  }
  const res = await finishSession(db, id, t + 100);
  return { id, res };
}

test('migration : schéma créé, idempotent, versionné', async () => {
  const db = openTestDb();
  await migrate(db);
  await migrate(db);
  const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  assert.equal(v?.user_version, 1);
  const tables = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
  assert.deepEqual(tables.map((t) => t.name).sort(), ['achievements', 'answers', 'exercise_levels', 'sessions', 'settings', 'tip_progress']);
});

test('réglages : valeurs par défaut puis persistance', async () => {
  const db = openTestDb();
  await migrate(db);
  assert.equal((await loadSettings(db)).dailyGoal, 3);
  await saveSetting(db, 'dailyGoal', 5);
  await saveSetting(db, 'sounds', false);
  await saveSetting(db, 'eclairOps', ['add', 'mul']);
  const s = await loadSettings(db);
  assert.equal(s.dailyGoal, 5);
  assert.equal(s.sounds, false);
  assert.deepEqual(s.eclairOps, ['add', 'mul']);
  await saveSetting(db, 'dailyGoal', 2);
  assert.equal((await loadSettings(db)).dailyGoal, 2);
});

test('session complète : XP, résumé, niveaux cohérents avec les réponses', async () => {
  const db = openTestDb();
  await migrate(db);
  const now = new Date(2026, 11, 20, 12, 0).getTime();
  const { id, res } = await play(db, { n: 10, okRatio: 0.9, at: now, seed: 1 });
  assert.equal(res.answered, 10);
  assert.equal(res.correct, 9);
  assert.equal(res.bonusXp, 20);
  assert.equal(res.levelAfter, 2); // 90 % → niveau supérieur
  assert.equal((await getLevels(db)).eclair, 2);

  const sum = await loadSummary(db, id);
  assert.ok(sum);
  assert.equal(sum.total, 10);
  assert.equal(sum.correct, 9);
  assert.equal(sum.wrong.length, 1);
  const raw = await db.getFirstAsync<{ xp: number }>('SELECT SUM(xp) AS xp FROM answers WHERE session_id = ?', [id]);
  assert.equal(sum.xp, (raw?.xp ?? 0) + 20);
  assert.equal(await getTotalXp(db), sum.xp);
  assert.equal(await getXpOnDay(db, localDay(now)), sum.xp);
  assert.equal(sum.previousBest, null);

  const second = await play(db, { n: 10, okRatio: 0.5, at: now + 60000, seed: 2, level: 2 });
  const sum2 = await loadSummary(db, second.id);
  assert.equal(sum2?.previousBest, 9);
});

test('abandon sans réponse : la session est supprimée', async () => {
  const db = openTestDb();
  await migrate(db);
  const id = await startSession(db, { exercise: 'eclair', mode: 'time', target: 30, level: 1 });
  await deleteSession(db, id);
  assert.equal((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM sessions'))?.n, 0);
});

test('aujourd’hui : série, objectif, semaine et tendance calculés depuis les sessions', async () => {
  const db = openTestDb();
  await migrate(db);
  const now = new Date(2026, 11, 20, 15, 0).getTime();
  for (const back of [3, 2, 1, 0]) await play(db, { n: 6, okRatio: 1, at: now - back * DAY, seed: 10 + back });
  await play(db, { n: 6, okRatio: 1, at: now + 3600000, seed: 99 });
  const t = await loadToday(db, now);
  assert.equal(t.streak.current, 4);
  assert.equal(t.streak.best, 4);
  assert.equal(t.sessionsToday, 2);
  assert.equal(t.week.length, 7);
  assert.equal(t.week.filter((d) => d.done).length, 4);
  assert.ok(t.week[6]?.isToday);
  assert.equal(t.calc7, 30);
  assert.equal(t.calcPrev7, 0);
  assert.equal(t.xpToday, await getXpOnDay(db, localDay(now)));
  assert.equal(t.last?.exercise, 'eclair');
  assert.equal(t.best?.correct, 6);
  assert.equal(t.weak.ready, true); // 30 réponses ≥ seuil de 20
});

test('progrès : activité 30 jours, totaux, compétences, grille des tables', async () => {
  const db = openTestDb();
  await migrate(db);
  const now = new Date(2026, 11, 20, 10, 0).getTime();
  for (let i = 0; i < 6; i++) await play(db, { exercise: 'tables', n: 20, okRatio: 1, at: now - i * 60000, seed: 30 + i });
  const p = await loadProgress(db, now);
  assert.equal(p.totals.calculs, 120);
  assert.equal(p.totals.sessions, 6);
  assert.equal(p.totals.accuracy, 1);
  assert.equal(p.daily.length, 30);
  assert.equal(p.daily[29]?.count, 120);
  assert.equal(p.daily.reduce((s, d) => s + d.count, 0), 120);
  assert.ok((p.skills.calcul ?? 0) > 0);
  assert.equal(p.skills.memoire, null);
  assert.equal(p.pairs.size, 66);
  const seen = [...p.pairs.values()].filter((s) => s.state !== 'unseen').length;
  assert.ok(seen > 10);
  assert.equal(p.achievements.length, 14);
  assert.ok(p.level.xp > 0);
});

test('succès : débloqués une seule fois, selon les données réelles', async () => {
  const db = openTestDb();
  await migrate(db);
  const now = new Date(2026, 11, 20, 10, 0).getTime();
  assert.deepEqual(await evaluateAchievements(db, now), []);
  await play(db, { n: 10, okRatio: 1, at: now, seed: 5 });
  const first = (await evaluateAchievements(db, now)).map((a) => a.id).sort();
  assert.deepEqual(first, ['acc90', 'first', 'perfect']);
  assert.deepEqual(await evaluateAchievements(db, now), []);
  for (let i = 0; i < 9; i++) await play(db, { n: 10, okRatio: 1, at: now + (i + 1) * 60000, seed: 50 + i });
  const more = (await evaluateAchievements(db, now)).map((a) => a.id);
  assert.ok(more.includes('calc100'));
});

test('astuces : maîtrise après 6/8, jamais perdue, progression enregistrée', async () => {
  const db = openTestDb();
  await migrate(db);
  assert.equal(await recordTipPractice(db, 'mul11', 5, 8), false);
  assert.equal((await getTipProgress(db)).mul11?.mastered, false);
  assert.equal(await recordTipPractice(db, 'mul11', 6, 8), true);
  assert.equal(await recordTipPractice(db, 'mul11', 2, 8), false);
  const p = (await getTipProgress(db)).mul11;
  assert.equal(p?.mastered, true);
  assert.equal(p?.best, 6);
  assert.equal(p?.attempts, 3);
  await recordTipPractice(db, 'mul5', 4, 4);
  assert.equal((await getTipProgress(db)).mul5?.mastered, false); // série incomplète
});

test('points faibles : absents sans données, puis détectés', async () => {
  const db = openTestDb();
  await migrate(db);
  const now = new Date(2026, 11, 20, 10, 0).getTime();
  await play(db, { exercise: 'tables', n: 10, okRatio: 0, at: now, seed: 1 });
  assert.equal((await loadTraining(db, now)).weak.ready, false);
  assert.equal((await loadTraining(db, now)).weak.items.length, 0);
  await play(db, { exercise: 'tables', n: 20, okRatio: 0, at: now + 100000, seed: 2 });
  const w = await loadTraining(db, now + 200000);
  assert.equal(w.weak.ready, true);
  assert.ok(w.weak.items.length > 0);
  assert.ok(w.weak.items.some((i) => i.target.kind === 'pair'));
});

test('réinitialisation : statistiques effacées, réglages conservés', async () => {
  const db = openTestDb();
  await migrate(db);
  await saveSetting(db, 'dailyGoal', 4);
  await play(db, { n: 10, okRatio: 1, at: Date.now(), seed: 3 });
  await recordTipPractice(db, 'mul11', 8, 8);
  await resetStats(db);
  for (const t of ['answers', 'sessions', 'tip_progress', 'achievements', 'exercise_levels']) {
    assert.equal((await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`))?.n, 0, t);
  }
  assert.equal(await getTotalXp(db), 0);
  assert.equal((await loadSettings(db)).dailyGoal, 4);
});
