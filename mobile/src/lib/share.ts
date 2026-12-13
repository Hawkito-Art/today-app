import { Share } from 'react-native';

import type { DayDetail } from '@/api/types';
import { monthName } from '@/lib/dates';
import { excerpt } from '@/lib/text';

/** Plain text, no attachments: `react-native`'s Share needs no extra module. */
export function shareMessage(day: DayDetail): string {
  const lines = [`${day.name} — ${day.day} de ${monthName(day.month)}`];
  const body = excerpt(day.why ?? day.summary ?? '');

  if (body) {
    lines.push('', body);
  }
  if (day.url) {
    lines.push('', day.url);
  }

  return lines.join('\n');
}

export async function shareDay(day: DayDetail): Promise<void> {
  try {
    await Share.share({ message: shareMessage(day) });
  } catch {
    // Dismissing the sheet is not an error worth interrupting the user for.
  }
}
