import { demoSchedule } from './schedule';
import { isSchoolDay, nextSchoolDay, previousSchoolDay } from '../lib/dates';
import type { Homework, LessonSlot } from '../types';

const TEXT: Record<string, string> = {
  math: '№ 214–218. Повторить правила дифференцирования.',
  physics: 'Задача на закон сохранения энергии: решение с рисунком.',
  'physics-methods': 'Задача 3 из классной работы — оформить второй способ решения.',
  cs: 'Лабораторная по сортировке массива. Короткий отчёт в тетради.',
  cad: 'Чертёж кронштейна: вид спереди и сверху, проставить размеры.',
  english: 'Упр. 5, стр. 42. Выписать 8 слов и составить 4 предложения.',
  russian: 'Изложение по тексту из тетради, 120–150 слов.',
  history: '§18, вопросы 1–4 письменно.',
  chemistry: '§15. Уравнения реакций 2 и 4 в тетрадь.',
  literature: 'Прочитать главу и отметить две цитаты для обсуждения.',
  social: '§9. Таблица «ветки власти» в тетради.',
};

function shiftSchoolDays(iso: string, amount: number): string {
  let date = iso;
  const step = amount < 0 ? previousSchoolDay : nextSchoolDay;
  for (let index = 0; index < Math.abs(amount); index += 1) date = step(date);
  return date;
}

function pick(date: string, prefs: number[], avoid: Set<string>): LessonSlot | null {
  const free = demoSchedule
    .lessonsOn(date)
    .filter((lesson) => !lesson.cancelled && !avoid.has(`${date}#${lesson.id}`));
  for (const pair of prefs) {
    const found = free.find((lesson) => lesson.pair === pair);
    if (found) return found;
  }
  return free[0] ?? null;
}

function make(
  id: string,
  lessonDate: string,
  dueDate: string,
  done: boolean,
  prefs: number[],
  avoid: Set<string>,
  extra: { link?: string; note?: string },
): Homework | null {
  const slot = pick(lessonDate, prefs, avoid);
  if (!slot) return null;
  avoid.add(`${lessonDate}#${slot.id}`);
  return {
    id,
    slotId: slot.id,
    lessonDate,
    subject: slot.subject,
    subjectKey: slot.subjectKey,
    pair: slot.pair,
    startsAt: slot.start,
    endsAt: slot.end,
    text: TEXT[slot.subjectKey] ?? 'Задание по теме урока.',
    dueDate,
    link: extra.link ?? '',
    note: extra.note ?? '',
    done,
    createdAt: `${lessonDate}T08:00:00.000Z`,
  };
}

/** Стабильные id, чтобы повторная инициализация в строгом режиме React не плодила разные примеры. */
export function buildSeed(today: string): Homework[] {
  const avoid = new Set<string>();
  const overdueLesson = shiftSchoolDays(today, -2);
  const overdueDue = shiftSchoolDays(today, -1);
  const doneLesson = shiftSchoolDays(today, -3);
  const todayLesson = isSchoolDay(today) ? today : shiftSchoolDays(today, -1);
  const soonLesson = isSchoolDay(today) ? today : nextSchoolDay(today);
  const soonDue = nextSchoolDay(today);

  const items = [
    make('seed-overdue', overdueLesson, overdueDue, false, [1, 2, 3, 4], avoid, {
      note: 'Если номера в тетради другие, оставьте те, что записал учитель.',
    }),
    make('seed-today', todayLesson, today, false, [3, 2, 4, 1], avoid, {}),
    make('seed-soon', soonLesson, soonDue, false, [1, 4, 2, 3], avoid, {
      link: 'https://example.com/demo-zadanie',
    }),
    make('seed-done', doneLesson, overdueDue, true, [2, 4, 1, 3], avoid, {}),
  ];

  return items.filter((item): item is Homework => item !== null);
}
