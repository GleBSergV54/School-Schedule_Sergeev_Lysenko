import { formatLessonWhen, plural } from './dates';
import type { Homework, TaskFilter } from '../types';

export type OpenBucket = Exclude<TaskFilter, 'all'>;

const RANK: Record<OpenBucket, number> = {
  overdue: 0,
  today: 1,
  soon: 2,
  done: 3,
};

export const FILTERS: { id: TaskFilter; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'overdue', label: 'Просрочено' },
  { id: 'today', label: 'Сегодня' },
  { id: 'soon', label: 'Скоро' },
  { id: 'done', label: 'Выполнено' },
];

export const STATUS_LABEL: Record<OpenBucket, string> = {
  overdue: 'Просрочено',
  today: 'Сдать сегодня',
  soon: 'Срок впереди',
  done: 'Выполнено',
};

export const EMPTY_FILTER: Record<TaskFilter, string> = {
  all: 'Заданий пока нет. Добавьте первое под любой парой в расписании.',
  overdue: 'Просроченных нет. Если срок прошёл, задание появится здесь, пока вы не отметите его выполненным.',
  today: 'На сегодня сдавать нечего.',
  soon: 'Ближайших сроков нет. У нового задания срок встаёт на следующий учебный день — его можно изменить.',
  done: 'Выполненных заданий пока нет. Отметьте карточку галочкой «Выполнено».',
};

export function bucketOf(item: Homework, today: string): OpenBucket {
  if (item.done) return 'done';
  if (item.dueDate < today) return 'overdue';
  if (item.dueDate === today) return 'today';
  return 'soon';
}

export function matchesFilter(item: Homework, filter: TaskFilter, today: string): boolean {
  if (filter === 'all') return true;
  return bucketOf(item, today) === filter;
}

export function countBuckets(items: Homework[], today: string): Record<TaskFilter, number> {
  const counts: Record<TaskFilter, number> = { all: items.length, soon: 0, today: 0, overdue: 0, done: 0 };
  for (const item of items) counts[bucketOf(item, today)] += 1;
  return counts;
}

export function sortHomework(items: Homework[], today: string): Homework[] {
  return [...items].sort((a, b) => {
    const byBucket = RANK[bucketOf(a, today)] - RANK[bucketOf(b, today)];
    if (byBucket !== 0) return byBucket;
    if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.lessonDate !== b.lessonDate) return a.lessonDate.localeCompare(b.lessonDate);
    if (a.pair !== b.pair) return a.pair - b.pair;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function duePhrase(due: string, today: string, done: boolean): string {
  const when = formatLessonWhen(due);
  if (done || due < today) return `Срок был ${when}`;
  if (due === today) return `Сдать сегодня, ${when}`;
  return `Сдать до ${when}`;
}

export function openHomeworkPhrase(count: number): string {
  if (count === 0) return 'Невыполненных заданий нет.';
  const word = plural(count, 'задание', 'задания', 'заданий');
  const verb = plural(count, 'не сделано', 'не сделаны', 'не сделано');
  return `${count} ${word} ещё ${verb}.`;
}

export function lessonCountPhrase(count: number): string {
  if (count === 0) return 'Занятий нет.';
  return `${count} ${plural(count, 'занятие', 'занятия', 'занятий')}.`;
}

export function safeHttpUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.toString();
  } catch {
    return null;
  }
  return null;
}

export function foreignScheduleSource(value: string | undefined): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed !== 'demo';
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `hw-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
