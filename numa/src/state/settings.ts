import { useSyncExternalStore } from 'react';
import { DEFAULT_SETTINGS, loadSettings, saveSetting, type Settings } from '../db/repo';
import type { Db } from '../db/types';

let current: Settings = DEFAULT_SETTINGS;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export async function initSettings(db: Db): Promise<void> {
  current = await loadSettings(db);
  emit();
}

export const getSettings = (): Settings => current;

export async function updateSettings(db: Db, patch: Partial<Settings>): Promise<void> {
  current = { ...current, ...patch };
  emit();
  for (const k of Object.keys(patch) as (keyof Settings)[]) {
    await saveSetting(db, k, current[k] as never);
  }
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
  );
}
