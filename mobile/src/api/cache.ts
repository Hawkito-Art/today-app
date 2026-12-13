import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Read-through cache for API responses, so the app opens with the data it last
 * saw instead of an error screen.
 *
 * Only previously requested paths are available offline; nothing here guesses
 * or prefetches, which keeps the cache proportional to real usage.
 */

const PREFIX = 'api-cache:v1:';
const MAX_ENTRIES = 200;

/** Paths carry `?` and `&`; encoding keeps the storage key boring everywhere. */
function storageKey(path: string): string {
  return PREFIX + encodeURIComponent(path);
}

export type CacheEntry<T> = { at: number; value: T };

export async function readCached<T>(path: string): Promise<CacheEntry<T> | null> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(path));
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<CacheEntry<T>>;
    if (typeof parsed.at !== 'number' || parsed.value === undefined) {
      return null;
    }
    return { at: parsed.at, value: parsed.value as T };
  } catch {
    // A corrupted entry must never stop the app from starting.
    return null;
  }
}

export async function writeCached<T>(path: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKey(path), JSON.stringify({ at: Date.now(), value }));
    await prune();
  } catch {
    // Failing to cache is not a user-visible failure.
  }
}

async function prune(): Promise<void> {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX));
    if (keys.length <= MAX_ENTRIES) {
      return;
    }

    const pairs = await AsyncStorage.multiGet(keys);
    const stamped = pairs.map(([key, raw]) => {
      let at = 0;
      try {
        at = raw ? (JSON.parse(raw).at ?? 0) : 0;
      } catch {
        at = 0;
      }
      return { key, at };
    });

    stamped.sort((a, b) => a.at - b.at);
    const excess = stamped.slice(0, stamped.length - MAX_ENTRIES).map((item) => item.key);
    if (excess.length > 0) {
      await AsyncStorage.multiRemove(excess);
    }
  } catch {
    // Pruning is housekeeping; never let it break a request.
  }
}

export async function clearCache(): Promise<void> {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX));
    if (keys.length > 0) {
      await AsyncStorage.multiRemove(keys);
    }
  } catch {
    // Nothing to recover here either.
  }
}
