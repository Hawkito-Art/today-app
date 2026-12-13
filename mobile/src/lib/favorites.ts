import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import type { DaySummary } from '@/api/types';
import { isSaved, parseStored, toggleInList } from '@/lib/favorites-state';

const STORAGE_KEY = 'favorites:v1';

let snapshot: DaySummary[] = [];
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return snapshot;
}

async function persist() {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // The in-memory list stays usable for this session; the next toggle retries.
  }
}

/** Reads storage once per launch. Safe to call from every screen. */
export async function hydrateFavorites(): Promise<void> {
  if (hydrated) {
    return;
  }
  hydrated = true;

  try {
    snapshot = parseStored(await AsyncStorage.getItem(STORAGE_KEY));
  } catch {
    snapshot = [];
  }
  emit();
}

export async function toggleFavorite(day: DaySummary): Promise<void> {
  snapshot = toggleInList(snapshot, day);
  emit();
  await persist();
}

/**
 * Favourites as external state: the heart in a detail screen and the Favoritos
 * tab observe the same list without prop drilling or a context provider.
 */
export function useFavoriteStore() {
  const favorites = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    void hydrateFavorites();
  }, []);

  return {
    favorites,
    isFavorite: (id: number) => isSaved(favorites, id),
    toggleFavorite,
  };
}
