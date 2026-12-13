/**
 * Pure reminder planning: which notification fires when, and what it says.
 *
 * Kept free of Expo and storage imports so the whole thing can be executed and
 * asserted outside a device. The scheduling glue lives in `notifications.ts`.
 */

export type ReminderSettings = {
  enabled: boolean;
  hour: number;
  minute: number;
};

export const DEFAULT_SETTINGS: ReminderSettings = { enabled: false, hour: 9, minute: 0 };

/**
 * A repeating DAILY trigger repeats the same text forever, so it cannot say
 * "today is X". Instead the app pre-schedules one notification per upcoming day
 * and rewrites the horizon every time it opens.
 */
export const HORIZON_DAYS = 30;

export type UpcomingDate = { date: Date; dateKey: string };

export type ReminderPlan = {
  dateKey: string;
  fireAt: Date;
  names: string[];
};

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function dateKeyOf(date: Date): string {
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Real calendar dates from today, so DST and year rollovers take care of themselves. */
export function upcomingDates(now: Date, horizonDays: number = HORIZON_DAYS): UpcomingDate[] {
  const dates: UpcomingDate[] = [];
  for (let offset = 0; offset < horizonDays; offset += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    dates.push({ date, dateKey: dateKeyOf(date) });
  }
  return dates;
}

export function planReminders(
  namesByDate: Record<string, string[]>,
  settings: Pick<ReminderSettings, 'hour' | 'minute'>,
  now: Date,
  horizonDays: number = HORIZON_DAYS
): ReminderPlan[] {
  const plans: ReminderPlan[] = [];

  for (const { date, dateKey } of upcomingDates(now, horizonDays)) {
    const names = namesByDate[dateKey];
    if (!names || names.length === 0) {
      continue;
    }

    const fireAt = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      settings.hour,
      settings.minute,
      0,
      0
    );

    // Today's slot may already be gone; never schedule something in the past.
    if (fireAt.getTime() <= now.getTime()) {
      continue;
    }

    plans.push({ dateKey, fireAt, names });
  }

  return plans;
}

export function reminderTitle(names: string[]): string {
  if (names.length === 0) {
    return 'Un día internacional';
  }
  if (names.length === 1) {
    return `Hoy es ${names[0]}`;
  }
  return `Hoy es ${names[0]} y ${names.length - 1} más`;
}

function clampInteger(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

export function normalizeSettings(value: unknown): ReminderSettings {
  if (typeof value !== 'object' || value === null) {
    return DEFAULT_SETTINGS;
  }

  const raw = value as Partial<ReminderSettings>;
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_SETTINGS.enabled,
    hour: clampInteger(raw.hour, 0, 23, DEFAULT_SETTINGS.hour),
    minute: clampInteger(raw.minute, 0, 59, DEFAULT_SETTINGS.minute),
  };
}

export function parseSettings(raw: string | null): ReminderSettings {
  if (!raw) {
    return DEFAULT_SETTINGS;
  }

  try {
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_SETTINGS;
  }
}
