import * as SQLite from 'expo-sqlite';
import { migrate } from './schema';
import type { Db } from './types';

let dbPromise: Promise<Db> | null = null;

/** Ouvre (une seule fois) la base locale et applique les migrations. */
export function getDb(): Promise<Db> {
  dbPromise ??= (async () => {
    const raw = await SQLite.openDatabaseAsync('calcul-mental.db');
    await raw.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    const db = raw as unknown as Db;
    await migrate(db);
    return db;
  })();
  return dbPromise;
}
