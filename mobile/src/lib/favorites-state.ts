import type { DaySummary } from '@/api/types';

/** Pure list operations, kept free of storage so they can be executed in tests. */

export function toggleInList(list: DaySummary[], day: DaySummary): DaySummary[] {
  return list.some((item) => item.id === day.id)
    ? list.filter((item) => item.id !== day.id)
    : [...list, day];
}

export function isSaved(list: DaySummary[], id: number): boolean {
  return list.some((item) => item.id === id);
}

/** Chronological, so the list reads like a calendar and not like insertion order. */
export function sortByDate(list: DaySummary[]): DaySummary[] {
  return [...list].sort(
    (a, b) => a.month - b.month || a.day - b.day || a.name.localeCompare(b.name)
  );
}

/** Tolerates a corrupted or older payload instead of throwing on launch. */
export function parseStored(raw: string | null): DaySummary[] {
  if (!raw) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is DaySummary =>
        typeof item === 'object' && item !== null && typeof (item as DaySummary).id === 'number'
    );
  } catch {
    return [];
  }
}
