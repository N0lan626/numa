import { TIP_MASTERY_RATIO, TIP_PRACTICE_COUNT } from '../data/tips';
import { sessionBonusXp, adaptLevel } from '../domain/xp';
import { localDay } from '../domain/streak';
import { EXERCISE_BY_ID, type ExerciseId, type Op, type Question } from '../engine';
import type { Db } from './types';

/* ───────── Réglages ───────── */

export interface Settings {
  dailyGoal: number;
  prefMode: 'time' | 'count';
  prefTarget: number;
  sounds: boolean;
  haptics: boolean;
  eclairOps: Op[];
  lastExercise: ExerciseId;
}

export const DEFAULT_SETTINGS: Settings = {
  dailyGoal: 3,
  prefMode: 'time',
  prefTarget: 45,
  sounds: true,
  haptics: true,
  eclairOps: ['add', 'sub', 'mul', 'div'],
  lastExercise: 'eclair',
};

export async function loadSettings(db: Db): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (!(r.key in DEFAULT_SETTINGS)) continue;
    try {
      out[r.key] = JSON.parse(r.value);
    } catch {
      /* valeur illisible : on garde le défaut */
    }
  }
  return out as unknown as Settings;
}

export async function saveSetting<K extends keyof Settings>(db: Db, key: K, value: Settings[K]): Promise<void> {
  await db.runAsync('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [
    key,
    JSON.stringify(value),
  ]);
}

/* ───────── Niveaux par exercice ───────── */

export async function getLevels(db: Db): Promise<Record<string, number>> {
  const rows = await db.getAllAsync<{ exercise: string; level: number }>('SELECT exercise, level FROM exercise_levels');
  const out: Record<string, number> = {};
  for (const id of Object.keys(EXERCISE_BY_ID)) out[id] = 1;
  for (const r of rows) out[r.exercise] = r.level;
  return out;
}

async function setLevel(db: Db, exercise: string, level: number): Promise<void> {
  await db.runAsync(
    'INSERT INTO exercise_levels(exercise, level) VALUES(?, ?) ON CONFLICT(exercise) DO UPDATE SET level = excluded.level',
    [exercise, level],
  );
}

/* ───────── Sessions et réponses ───────── */

const uid = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export interface NewSession {
  exercise: string;
  tipId?: string;
  mode: 'time' | 'count';
  target: number;
  level: number;
}

export async function startSession(db: Db, s: NewSession, now = Date.now()): Promise<number> {
  const r = await db.runAsync(
    `INSERT INTO sessions(uid, exercise, tip_id, mode, target, level, started_at, day, updated_at)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [uid(), s.exercise, s.tipId ?? null, s.mode, s.target, s.level, now, localDay(now), now],
  );
  return r.lastInsertRowId;
}

export async function recordAnswer(
  db: Db,
  sessionId: number,
  q: Question,
  given: string,
  correct: boolean,
  timeMs: number,
  xp: number,
  now = Date.now(),
): Promise<void> {
  await db.runAsync(
    `INSERT INTO answers(uid, session_id, exercise, family, tag, level, prompt, expected, expected_label, given,
                         correct, time_ms, xp, pair_a, pair_b, answered_at, day, qjson)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      uid(),
      sessionId,
      q.exercise,
      q.family,
      q.tag,
      q.level,
      q.prompt,
      q.answer,
      q.answerLabel,
      given,
      correct ? 1 : 0,
      Math.round(timeMs),
      xp,
      q.pair ? q.pair[0] : null,
      q.pair ? q.pair[1] : null,
      now,
      localDay(now),
      correct ? null : JSON.stringify(q),
    ],
  );
}

export interface FinishResult {
  answered: number;
  correct: number;
  bonusXp: number;
  levelBefore: number | null;
  levelAfter: number | null;
}

export async function finishSession(db: Db, sessionId: number, now = Date.now()): Promise<FinishResult> {
  const sess = await db.getFirstAsync<{ exercise: string }>('SELECT exercise FROM sessions WHERE id = ?', [sessionId]);
  const agg = await db.getFirstAsync<{ n: number; c: number | null }>(
    'SELECT COUNT(*) AS n, SUM(correct) AS c FROM answers WHERE session_id = ?',
    [sessionId],
  );
  const answered = agg?.n ?? 0;
  const correct = agg?.c ?? 0;
  const bonusXp = sessionBonusXp(answered, correct);
  await db.runAsync('UPDATE sessions SET ended_at = ?, bonus_xp = ?, completed = 1, updated_at = ? WHERE id = ?', [
    now,
    bonusXp,
    now,
    sessionId,
  ]);
  let levelBefore: number | null = null;
  let levelAfter: number | null = null;
  if (sess && sess.exercise in EXERCISE_BY_ID) {
    levelBefore = (await getLevels(db))[sess.exercise] ?? 1;
    levelAfter = adaptLevel(levelBefore, correct, answered);
    if (levelAfter !== levelBefore) await setLevel(db, sess.exercise, levelAfter);
  }
  return { answered, correct, bonusXp, levelBefore, levelAfter };
}

export async function deleteSession(db: Db, sessionId: number): Promise<void> {
  await db.runAsync('DELETE FROM answers WHERE session_id = ?', [sessionId]);
  await db.runAsync('DELETE FROM sessions WHERE id = ?', [sessionId]);
}

/* ───────── Astuces ───────── */

export interface TipProgress {
  tipId: string;
  attempts: number;
  best: number;
  mastered: boolean;
}

export async function getTipProgress(db: Db): Promise<Record<string, TipProgress>> {
  const rows = await db.getAllAsync<{ tip_id: string; attempts: number; best: number; mastered: number }>(
    'SELECT tip_id, attempts, best, mastered FROM tip_progress',
  );
  const out: Record<string, TipProgress> = {};
  for (const r of rows) out[r.tip_id] = { tipId: r.tip_id, attempts: r.attempts, best: r.best, mastered: r.mastered === 1 };
  return out;
}

/** Une astuce est maîtrisée si une série complète de 8 calculs atteint 75 % de réussite. */
export async function recordTipPractice(db: Db, tipId: string, correct: number, total: number, now = Date.now()): Promise<boolean> {
  const prev = await db.getFirstAsync<{ best: number; mastered: number }>('SELECT best, mastered FROM tip_progress WHERE tip_id = ?', [tipId]);
  const passed = total >= TIP_PRACTICE_COUNT && correct / total >= TIP_MASTERY_RATIO;
  const mastered = (prev?.mastered === 1 || passed) ? 1 : 0;
  const best = Math.max(prev?.best ?? 0, total >= TIP_PRACTICE_COUNT ? correct : 0);
  await db.runAsync(
    `INSERT INTO tip_progress(tip_id, attempts, best, mastered, updated_at) VALUES(?, 1, ?, ?, ?)
     ON CONFLICT(tip_id) DO UPDATE SET attempts = attempts + 1, best = excluded.best, mastered = excluded.mastered, updated_at = excluded.updated_at`,
    [tipId, best, mastered, now],
  );
  return mastered === 1 && prev?.mastered !== 1;
}

/* ───────── Réinitialisation ───────── */

/** Efface toutes les statistiques ; les réglages sont conservés. */
export async function resetStats(db: Db): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync(
      'DELETE FROM answers; DELETE FROM sessions; DELETE FROM tip_progress; DELETE FROM achievements; DELETE FROM exercise_levels;',
    );
  });
}
