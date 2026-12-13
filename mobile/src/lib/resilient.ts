/**
 * Try the network first, fall back to whatever was stored when it fails.
 *
 * Kept free of storage and React so the policy itself can be executed in tests;
 * the AsyncStorage adapter lives in `api/cache.ts`.
 */
export type FallbackResult<T> = { value: T; cached: boolean };

export async function withFallback<T>(
  load: () => Promise<T>,
  readStored: () => Promise<T | null>
): Promise<FallbackResult<T>> {
  try {
    return { value: await load(), cached: false };
  } catch (error) {
    const stored = await readStored();
    if (stored !== null) {
      return { value: stored, cached: true };
    }
    throw error;
  }
}
