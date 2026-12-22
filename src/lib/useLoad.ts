import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { getDb } from '../db/client';
import type { Db } from '../db/types';

/** Recharge les données depuis SQLite à chaque fois que l'écran reprend le focus. */
export function useLoad<T>(loader: (db: Db) => Promise<T>): { data: T | null; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [tick, setTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getDb()
        .then((db) => loader(db))
        .then((d) => alive && setData(d))
        .catch(() => undefined);
      return () => {
        alive = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loader, tick]),
  );
  return { data, reload: () => setTick((t) => t + 1) };
}
