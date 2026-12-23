import { type AchStats, type AchievementDef, ACHIEVEMENTS, allProgress, achievementProgress } from '../domain/achievements';
import { type PairStat, buildPairStats, countMastered } from '../domain/mastery';
import { type SkillScores, computeSkills } from '../domain/skills';
import { addDays, computeStreak, localDay, weekDays, type Streak } from '../domain/streak';
import { type LevelInfo, levelFromXp, levelInfo } from '../domain/xp';
import { type AnswerSample, computeWeakPoints } from '../domain/weakness';
import type { WeakPoint } from '../engine';
import { getLevels, getTipProgress, loadSettings, type Settings, type TipProgress } from './repo';
import type { Db } from './types';

const ANSWERED = 'EXISTS (SELECT 1 FROM answers a WHERE a.session_id = s.id)';

/* ───────── Briques communes (toujours dérivées des réponses enregistrées) ───────── */

export async function getTotalXp(db: Db): Promise<number> {
  const r = await db.getFirstAsync<{ xp: number }>(
    'SELECT (SELECT COALESCE(SUM(xp), 0) FROM answers) + (SELECT COALESCE(SUM(bonus_xp), 0) FROM sessions) AS xp',
  );
  return r?.xp ?? 0;
}

export async function getXpOnDay(db: Db, day: string): Promise<number> {
  const r = await db.getFirstAsync<{ xp: number }>(
    'SELECT (SELECT COALESCE(SUM(xp), 0) FROM answers WHERE day = ?) + (SELECT COALESCE(SUM(bonus_xp), 0) FROM sessions WHERE day = ?) AS xp',
    [day, day],
  );
  return r?.xp ?? 0;
}

export async function getActiveDays(db: Db): Promise<string[]> {
  const rows = await db.getAllAsync<{ day: string }>(`SELECT DISTINCT s.day AS day FROM sessions s WHERE ${ANSWERED}`);
  return rows.map((r) => r.day);
}

export async function getAnswerSamples(db: Db, limit = 2000): Promise<AnswerSample[]> {
  const rows = await db.getAllAsync<{
    exercise: string;
    family: string;
    prompt: string;
    correct: number;
    timeMs: number;
    level: number;
    at: number;
    qjson: string | null;
  }>(
    `SELECT exercise, family, prompt, correct, time_ms AS timeMs, level, answered_at AS at, qjson
     FROM answers ORDER BY id DESC LIMIT ?`,
    [limit],
  );
  return rows.reverse().map((r) => ({ ...r, correct: r.correct === 1 }));
}

export async function getPairStats(db: Db): Promise<Map<string, PairStat>> {
  const rows = await db.getAllAsync<{ a: number; b: number; correct: number; timeMs: number }>(
    'SELECT pair_a AS a, pair_b AS b, correct, time_ms AS timeMs FROM answers WHERE pair_a IS NOT NULL ORDER BY id ASC',
  );
  return buildPairStats(rows.map((r) => ({ ...r, correct: r.correct === 1 })));
}

async function countAnswersBetween(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM answers WHERE day >= ? AND day <= ?', [from, to]);
  return r?.n ?? 0;
}

/* ───────── Succès ───────── */

export async function getAchStats(db: Db, now = Date.now()): Promise<AchStats> {
  const today = localDay(now);
  const [sessions, answers, perSession, tried, tips, xp, days, pairs] = await Promise.all([
    db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM sessions s WHERE s.completed = 1 AND ${ANSWERED}`),
    db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM answers'),
    db.getAllAsync<{ mode: string; target: number; started_at: number; ended_at: number | null; n: number; c: number }>(
      `SELECT s.mode, s.target, s.started_at, s.ended_at, COUNT(a.id) AS n, SUM(a.correct) AS c
       FROM sessions s JOIN answers a ON a.session_id = s.id
       WHERE s.completed = 1 GROUP BY s.id HAVING n >= 10`,
    ),
    db.getFirstAsync<{ n: number }>("SELECT COUNT(DISTINCT exercise) AS n FROM answers WHERE exercise != 'tips'"),
    db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM tip_progress WHERE mastered = 1'),
    getTotalXp(db),
    getActiveDays(db),
    getPairStats(db),
  ]);
  let bestAccuracy = 0;
  let perfectSessions = 0;
  let bestRate = 0;
  for (const s of perSession) {
    bestAccuracy = Math.max(bestAccuracy, Math.round((100 * s.c) / s.n));
    if (s.c === s.n) perfectSessions++;
    if (s.n >= 12) {
      const ms = s.mode === 'time' ? s.target * 1000 : Math.max(15000, (s.ended_at ?? s.started_at) - s.started_at);
      bestRate = Math.max(bestRate, Math.round(s.c / (ms / 60000)));
    }
  }
  return {
    sessions: sessions?.n ?? 0,
    answers: answers?.n ?? 0,
    streakBest: computeStreak(days, today).best,
    bestAccuracy,
    perfectSessions,
    bestRate,
    exercisesTried: tried?.n ?? 0,
    tablesMastered: countMastered(pairs),
    tipsMastered: tips?.n ?? 0,
    level: levelFromXp(xp),
  };
}

export async function getUnlocked(db: Db): Promise<Record<string, number>> {
  const rows = await db.getAllAsync<{ id: string; unlocked_at: number }>('SELECT id, unlocked_at FROM achievements');
  return Object.fromEntries(rows.map((r) => [r.id, r.unlocked_at]));
}

/** Enregistre les succès nouvellement atteints et les renvoie (pour l'animation de déblocage). */
export async function evaluateAchievements(db: Db, now = Date.now()): Promise<AchievementDef[]> {
  const [stats, unlocked] = await Promise.all([getAchStats(db, now), getUnlocked(db)]);
  const fresh = ACHIEVEMENTS.filter((d) => !unlocked[d.id] && achievementProgress(d, stats).done);
  for (const d of fresh) {
    await db.runAsync('INSERT OR IGNORE INTO achievements(id, unlocked_at) VALUES(?, ?)', [d.id, now]);
  }
  return fresh;
}

/* ───────── Écran « Aujourd'hui » ───────── */

export interface TodayData {
  settings: Settings;
  today: string;
  sessionsToday: number;
  xpToday: number;
  streak: Streak;
  week: { day: string; label: string; done: boolean; isToday: boolean }[];
  last: { exercise: string; at: number } | null;
  best: { correct: number; exercise: string; mode: string; target: number } | null;
  calc7: number;
  calcPrev7: number;
  weak: { ready: boolean; count: number };
}

const WEEK_LABELS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export async function loadToday(db: Db, now = Date.now()): Promise<TodayData> {
  const today = localDay(now);
  const [settings, days, xpToday, sessionsToday, last, best, calc7, calcPrev7, samples, pairs] = await Promise.all([
    loadSettings(db),
    getActiveDays(db),
    getXpOnDay(db, today),
    db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM sessions s WHERE s.day = ? AND ${ANSWERED}`, [today]),
    db.getFirstAsync<{ exercise: string; at: number }>(
      `SELECT s.exercise AS exercise, COALESCE(s.ended_at, s.started_at) AS at FROM sessions s WHERE ${ANSWERED} ORDER BY s.id DESC LIMIT 1`,
    ),
    db.getFirstAsync<{ exercise: string; mode: string; target: number; c: number }>(
      `SELECT s.exercise AS exercise, s.mode AS mode, s.target AS target, SUM(a.correct) AS c, COUNT(a.id) AS n
       FROM sessions s JOIN answers a ON a.session_id = s.id
       GROUP BY s.id HAVING n >= 5 ORDER BY c DESC, n ASC LIMIT 1`,
    ),
    countAnswersBetween(db, addDays(today, -6), today),
    countAnswersBetween(db, addDays(today, -13), addDays(today, -7)),
    getAnswerSamples(db),
    getPairStats(db),
  ]);
  const set = new Set(days);
  const weak = computeWeakPoints(samples, pairs, now);
  return {
    settings,
    today,
    sessionsToday: sessionsToday?.n ?? 0,
    xpToday,
    streak: computeStreak(days, today),
    week: weekDays(today).map((day, i) => ({ day, label: WEEK_LABELS[i] as string, done: set.has(day), isToday: day === today })),
    last: last ?? null,
    best: best ? { correct: best.c, exercise: best.exercise, mode: best.mode, target: best.target } : null,
    calc7,
    calcPrev7,
    weak: { ready: weak.ready, count: weak.items.length },
  };
}

/* ───────── Écran « Entraînement » ───────── */

export interface TrainingData {
  settings: Settings;
  levels: Record<string, number>;
  weak: { ready: boolean; items: WeakPoint[] };
  tips: Record<string, TipProgress>;
}

export async function loadTraining(db: Db, now = Date.now()): Promise<TrainingData> {
  const [settings, levels, samples, pairs, tips] = await Promise.all([
    loadSettings(db),
    getLevels(db),
    getAnswerSamples(db),
    getPairStats(db),
    getTipProgress(db),
  ]);
  return { settings, levels, weak: computeWeakPoints(samples, pairs, now), tips };
}

/* ───────── Écran « Progrès » ───────── */

export interface ProgressData {
  level: LevelInfo;
  totals: { calculs: number; sessions: number; accuracy: number | null };
  daily: { day: string; count: number }[];
  last7: number;
  prev7: number;
  skills: SkillScores;
  pairs: Map<string, PairStat>;
  achievements: ReturnType<typeof allProgress>;
  unlocked: Record<string, number>;
}

export async function loadProgress(db: Db, now = Date.now()): Promise<ProgressData> {
  const today = localDay(now);
  const from = addDays(today, -29);
  const [xp, totals, sessions, daily, last7, prev7, skillRows, pairs, ach, unlocked] = await Promise.all([
    getTotalXp(db),
    db.getFirstAsync<{ n: number; c: number | null }>('SELECT COUNT(*) AS n, SUM(correct) AS c FROM answers'),
    db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM sessions s WHERE ${ANSWERED}`),
    db.getAllAsync<{ day: string; c: number }>('SELECT day, COUNT(*) AS c FROM answers WHERE day >= ? GROUP BY day', [from]),
    countAnswersBetween(db, addDays(today, -6), today),
    countAnswersBetween(db, addDays(today, -13), addDays(today, -7)),
    db.getAllAsync<{ exercise: string; correct: number; timeMs: number; level: number }>(
      'SELECT exercise, correct, time_ms AS timeMs, level FROM answers ORDER BY id DESC LIMIT 5000',
    ),
    getPairStats(db),
    getAchStats(db, now),
    getUnlocked(db),
  ]);
  const byDay = new Map(daily.map((d) => [d.day, d.c]));
  const n = totals?.n ?? 0;
  return {
    level: levelInfo(xp),
    totals: { calculs: n, sessions: sessions?.n ?? 0, accuracy: n > 0 ? (totals?.c ?? 0) / n : null },
    daily: Array.from({ length: 30 }, (_, i) => {
      const day = addDays(from, i);
      return { day, count: byDay.get(day) ?? 0 };
    }),
    last7,
    prev7,
    skills: computeSkills(skillRows.map((r) => ({ ...r, correct: r.correct === 1 }))),
    pairs,
    achievements: allProgress(ach),
    unlocked,
  };
}

/* ───────── Fin de session ───────── */

export interface SummaryData {
  session: { id: number; exercise: string; tipId: string | null; mode: 'time' | 'count'; target: number; level: number };
  total: number;
  correct: number;
  avgMs: number;
  xp: number;
  bonusXp: number;
  previousBest: number | null;
  wrong: { prompt: string; expected: string; given: string }[];
  xpTotal: number;
}

export async function loadSummary(db: Db, id: number): Promise<SummaryData | null> {
  const s = await db.getFirstAsync<{ id: number; exercise: string; tip_id: string | null; mode: 'time' | 'count'; target: number; level: number; bonus_xp: number }>(
    'SELECT id, exercise, tip_id, mode, target, level, bonus_xp FROM sessions WHERE id = ?',
    [id],
  );
  if (!s) return null;
  const [agg, wrong, prev, xpTotal] = await Promise.all([
    db.getFirstAsync<{ n: number; c: number | null; t: number | null; xp: number | null }>(
      'SELECT COUNT(*) AS n, SUM(correct) AS c, AVG(time_ms) AS t, SUM(xp) AS xp FROM answers WHERE session_id = ?',
      [id],
    ),
    db.getAllAsync<{ prompt: string; expected: string; given: string }>(
      'SELECT prompt, expected_label AS expected, given FROM answers WHERE session_id = ? AND correct = 0 ORDER BY id LIMIT 5',
      [id],
    ),
    db.getFirstAsync<{ best: number | null }>(
      `SELECT MAX(c) AS best FROM (
         SELECT SUM(a.correct) AS c FROM sessions s JOIN answers a ON a.session_id = s.id
         WHERE s.exercise = ? AND s.mode = ? AND s.target = ? AND s.id <> ? GROUP BY s.id)`,
      [s.exercise, s.mode, s.target, id],
    ),
    getTotalXp(db),
  ]);
  return {
    session: { id: s.id, exercise: s.exercise, tipId: s.tip_id, mode: s.mode, target: s.target, level: s.level },
    total: agg?.n ?? 0,
    correct: agg?.c ?? 0,
    avgMs: agg?.t ?? 0,
    xp: (agg?.xp ?? 0) + s.bonus_xp,
    bonusXp: s.bonus_xp,
    previousBest: prev?.best ?? null,
    wrong,
    xpTotal,
  };
}
