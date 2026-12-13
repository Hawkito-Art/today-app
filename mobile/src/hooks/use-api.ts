import { useCallback, useEffect, useRef, useState } from 'react';

import { api } from '@/api/client';
import type { DayDetail, DayList } from '@/api/types';

const CACHE_TTL_MS = 5 * 60 * 1000;

type CacheEntry = { at: number; value: unknown };
const cache = new Map<string, CacheEntry>();

type AsyncState<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
};

function useAsync<T>(key: string, load: () => Promise<T>) {
  const loadRef = useRef(load);
  loadRef.current = load;

  const [state, setState] = useState<AsyncState<T>>(() => {
    const hit = cache.get(key);
    return {
      data: (hit?.value as T) ?? null,
      error: null,
      loading: hit === undefined,
    };
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const cached = cache.get(key);
    if (attempt === 0 && cached && Date.now() - cached.at < CACHE_TTL_MS) {
      setState({ data: cached.value as T, error: null, loading: false });
      return;
    }

    let cancelled = false;
    setState((previous) => ({ ...previous, loading: true, error: null }));

    loadRef
      .current()
      .then((value) => {
        if (cancelled) return;
        cache.set(key, { at: Date.now(), value });
        setState({ data: value, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState((previous) => ({
          data: previous.data,
          error: error instanceof Error ? error.message : 'Error inesperado',
          loading: false,
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [key, attempt]);

  const refresh = useCallback(() => {
    cache.delete(key);
    setAttempt((value) => value + 1);
  }, [key]);

  return { ...state, refresh };
}

export function useDaysByDate(month: number, day: number) {
  const padded = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return useAsync<DayList>(`date:${padded}`, () => api.daysByDate(month, day));
}

export function useDaysByMonth(month: number) {
  return useAsync<DayList>(`month:${month}`, () => api.daysByMonth(month));
}

export function useDay(id: number) {
  return useAsync<DayDetail>(`day:${id}`, () => api.day(id));
}

/**
 * Debounced search. Keeps the previous results on screen while the next query
 * resolves, so the list does not flash empty on every keystroke.
 */
export function useSearchDays(query: string) {
  const [debounced, setDebounced] = useState(query.trim());

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const active = debounced.length >= 2;
  const result = useAsync<DayList>(active ? `search:${debounced.toLowerCase()}` : 'search:idle', () =>
    active ? api.search(debounced) : Promise.resolve({ count: 0, items: [] })
  );

  return { ...result, active, query: debounced };
}
