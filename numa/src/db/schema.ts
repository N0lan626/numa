import type { Db } from './types';

/**
 * Migrations successives : MIGRATIONS[i] fait passer la base de la version i à i+1.
 * Chaque session / réponse a un `uid` global et un `updated_at` : de quoi préparer
 * une future synchronisation multi-appareils sans changer le modèle.
 */
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL UNIQUE,
    exercise TEXT NOT NULL,
    tip_id TEXT,
    mode TEXT NOT NULL,
    target INTEGER NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    day TEXT NOT NULL,
    bonus_xp INTEGER NOT NULL DEFAULT 0,
    completed INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX idx_sessions_day ON sessions(day);

  CREATE TABLE answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL UNIQUE,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    exercise TEXT NOT NULL,
    family TEXT NOT NULL,
    tag TEXT NOT NULL,
    level INTEGER NOT NULL,
    prompt TEXT NOT NULL,
    expected TEXT NOT NULL,
    expected_label TEXT NOT NULL,
    given TEXT NOT NULL,
    correct INTEGER NOT NULL,
    time_ms INTEGER NOT NULL,
    xp INTEGER NOT NULL,
    pair_a INTEGER,
    pair_b INTEGER,
    answered_at INTEGER NOT NULL,
    day TEXT NOT NULL,
    qjson TEXT
  );
  CREATE INDEX idx_answers_session ON answers(session_id);
  CREATE INDEX idx_answers_day ON answers(day);
  CREATE INDEX idx_answers_pair ON answers(pair_a, pair_b);

  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE exercise_levels (exercise TEXT PRIMARY KEY, level INTEGER NOT NULL);
  CREATE TABLE tip_progress (
    tip_id TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL DEFAULT 0,
    best INTEGER NOT NULL DEFAULT 0,
    mastered INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE achievements (id TEXT PRIMARY KEY, unlocked_at INTEGER NOT NULL);
  `,
];

export async function migrate(db: Db): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let i = current; i < MIGRATIONS.length; i++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[i] as string);
      await db.execAsync(`PRAGMA user_version = ${i + 1}`);
    });
  }
}
