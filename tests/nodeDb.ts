import { DatabaseSync } from 'node:sqlite';
import type { Db, DbParam } from '../src/db/types';

/** Adaptateur node:sqlite → interface Db (mêmes requêtes que sur iPhone). */
export function openTestDb(): Db {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const p = (params?: DbParam[]) => (params ?? []) as never[];
  return {
    async execAsync(sql) {
      raw.exec(sql);
    },
    async runAsync(sql, params) {
      const r = raw.prepare(sql).run(...p(params));
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    async getAllAsync<T>(sql: string, params?: DbParam[]) {
      return raw.prepare(sql).all(...p(params)) as unknown as T[];
    },
    async getFirstAsync<T>(sql: string, params?: DbParam[]) {
      return (raw.prepare(sql).get(...p(params)) as unknown as T | undefined) ?? null;
    },
    async withTransactionAsync(task) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
}
