export const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

export type CalendarDate = {
  month: number;
  day: number;
  key: string;
};

export function calendarDate(date: Date = new Date()): CalendarDate {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const pad = (value: number) => String(value).padStart(2, '0');
  return { month, day, key: `${pad(month)}-${pad(day)}` };
}

export function longDate(date: Date = new Date()): string {
  return `${date.getDate()} de ${MONTHS_ES[date.getMonth()]} de ${date.getFullYear()}`;
}

export function monthName(month: number): string {
  return MONTHS_ES[month - 1] ?? '';
}

/** "Hoy es el Día X y el Día Y" — the same wording the notification will use. */
export function sentenceFor(names: string[]): string {
  if (names.length === 0) {
    return 'Hoy no hay ningún día internacional registrado';
  }
  if (names.length === 1) {
    return `Hoy es ${names[0]}`;
  }
  const [last, ...rest] = [...names].reverse();
  return `Hoy es ${rest.reverse().join(', ')} y ${last}`;
}
