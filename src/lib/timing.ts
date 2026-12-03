import { toISO, toMinutes } from './dates';
import type { LessonSlot, LessonTiming } from '../types';

export function lessonTimings(
  dateIso: string,
  lessons: LessonSlot[],
  now: Date,
): Record<string, LessonTiming | null> {
  const result: Record<string, LessonTiming | null> = {};
  if (toISO(now) !== dateIso) {
    for (const lesson of lessons) result[lesson.id] = null;
    return result;
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  for (const lesson of lessons) {
    if (lesson.cancelled) {
      result[lesson.id] = null;
      continue;
    }
    const start = toMinutes(lesson.start);
    const end = toMinutes(lesson.end);
    if (nowMinutes >= end) result[lesson.id] = 'past';
    else if (nowMinutes >= start) result[lesson.id] = 'now';
    else result[lesson.id] = 'later';
  }

  const anyNow = Object.values(result).includes('now');
  if (!anyNow) {
    const next = lessons.find((lesson) => result[lesson.id] === 'later');
    if (next) {
      for (const lesson of lessons) {
        if (result[lesson.id] === 'later' && lesson.pair === next.pair && lesson.start === next.start) {
          result[lesson.id] = 'next';
        }
      }
    }
  }

  return result;
}
