const WEEKDAY_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'] as const;
const MONTH_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'] as const;

export function parseISO(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function toISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayISO(now = new Date()): string {
  return toISO(now);
}

export function addDays(iso: string, amount: number): string {
  const date = parseISO(iso);
  date.setDate(date.getDate() + amount);
  return toISO(date);
}

export function weekdayIndex(iso: string): number {
  return parseISO(iso).getDay();
}

export function isSchoolDay(iso: string): boolean {
  return weekdayIndex(iso) !== 0;
}

export function nextSchoolDay(iso: string): string {
  let date = addDays(iso, 1);
  while (!isSchoolDay(date)) date = addDays(date, 1);
  return date;
}

export function previousSchoolDay(iso: string): string {
  let date = addDays(iso, -1);
  while (!isSchoolDay(date)) date = addDays(date, -1);
  return date;
}

/** Срок по умолчанию: следующий учебный день после пары, но не раньше сегодня. Воскресенье сдвигается на понедельник. */
export function defaultDueDate(lessonDate: string, today: string): string {
  let due = nextSchoolDay(lessonDate);
  if (due < today) due = today;
  return normalizeDueDate(due);
}

export function normalizeDueDate(due: string): string {
  if (!isSchoolDay(due)) return nextSchoolDay(due);
  return due;
}

export function startOfWeekMonday(iso: string): string {
  const date = parseISO(iso);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return toISO(date);
}

export function weekdayShort(iso: string): string {
  return WEEKDAY_SHORT[weekdayIndex(iso)];
}

export function dayMonthShort(iso: string): string {
  const date = parseISO(iso);
  return `${date.getDate()} ${MONTH_SHORT[date.getMonth()]}`;
}

export function formatLong(iso: string): string {
  const formatted = new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(parseISO(iso));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatLessonWhen(iso: string): string {
  const date = parseISO(iso);
  const month = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(date);
  return `${WEEKDAY_SHORT[date.getDay()]}, ${month}`;
}

export function toMinutes(hhmm: string): number {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
}

export function plural(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
