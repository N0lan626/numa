export type DbParam = string | number | null;

/** Sous-ensemble de l'API expo-sqlite utilisé par l'app (permet aussi de tester avec node:sqlite). */
export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: DbParam[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getAllAsync<T>(sql: string, params?: DbParam[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: DbParam[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
