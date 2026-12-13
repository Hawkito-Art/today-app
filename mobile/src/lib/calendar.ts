/** Monday-first weekday initials, as calendars are written in Spanish. */
export const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;

/**
 * Lay a month out as Monday-first weeks, padding the edges with nulls.
 *
 * Days are stored as month/day pairs, so the year only matters for February in
 * leap years and for the label; it is a parameter to keep this testable.
 */
export function monthCells(month: number, year: number = new Date().getFullYear()): (number | null)[] {
  const firstWeekday = new Date(year, month - 1, 1).getDay(); // 0 = Sunday
  const leadingBlanks = (firstWeekday + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();

  const cells: (number | null)[] = Array(leadingBlanks).fill(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(day);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function weeksOf(cells: (number | null)[]): (number | null)[][] {
  const weeks: (number | null)[][] = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }
  return weeks;
}

export function shiftMonth(month: number, delta: number): number {
  return (((month - 1 + delta) % 12) + 12) % 12 + 1;
}
