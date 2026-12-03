import type { LessonSlot, ScheduleSource } from '../types';

/**
 * Демонстрационное расписание на неделю.
 * Повторяется каждый понедельник–субботу. Это не выгрузка с сайта лицея:
 * предметы, преподаватели, кабинеты и время пар вымышлены.
 * Отменённая пара и деление на подгруппы оставлены как в реальном дневнике,
 * чтобы прототип умел их показать.
 */

export const DEMO_CLASS = '11-1';

const TIMES: Record<number, [string, string]> = {
  1: ['08:30', '10:05'],
  2: ['10:15', '11:50'],
  3: ['12:10', '13:45'],
  4: ['14:00', '15:35'],
};

type Draft = {
  id: string;
  weekday: number;
  pair: number;
  subject: string;
  subjectKey: string;
  teacher: string;
  room: string;
  group?: string;
  cancelled?: boolean;
};

function slot(draft: Draft): LessonSlot {
  const [start, end] = TIMES[draft.pair];
  return {
    id: draft.id,
    weekday: draft.weekday,
    pair: draft.pair,
    start,
    end,
    subject: draft.subject,
    subjectKey: draft.subjectKey,
    teacher: draft.teacher,
    room: draft.room,
    group: draft.group ?? '',
    cancelled: draft.cancelled ?? false,
  };
}

const SLOTS: LessonSlot[] = [
  slot({ id: 'mon-p1', weekday: 1, pair: 1, subject: 'Математика', subjectKey: 'math', teacher: 'Петрова Е. В.', room: '215' }),
  slot({ id: 'mon-p2', weekday: 1, pair: 2, subject: 'Физика', subjectKey: 'physics', teacher: 'Соколов И. П.', room: '118' }),
  slot({ id: 'mon-p3', weekday: 1, pair: 3, subject: 'Информатика', subjectKey: 'cs', teacher: 'Кузнецова М. А.', room: '314' }),
  slot({ id: 'mon-p4', weekday: 1, pair: 4, subject: 'Русский язык', subjectKey: 'russian', teacher: 'Орлова Н. Г.', room: '204' }),

  slot({ id: 'tue-p1', weekday: 2, pair: 1, subject: 'Компьютерное проектирование', subjectKey: 'cad', teacher: 'Белов Д. А.', room: '401' }),
  slot({ id: 'tue-p2', weekday: 2, pair: 2, subject: 'Методы решения физических задач', subjectKey: 'physics-methods', teacher: 'Соколов И. П.', room: '118' }),
  slot({ id: 'tue-p3a', weekday: 2, pair: 3, subject: 'Иностранный язык', subjectKey: 'english', teacher: 'Смирнова О. Л.', room: '220', group: '11-1А' }),
  slot({ id: 'tue-p3b', weekday: 2, pair: 3, subject: 'Иностранный язык', subjectKey: 'english', teacher: 'Браун А. С.', room: '221', group: '11-1Б' }),
  slot({ id: 'tue-p4', weekday: 2, pair: 4, subject: 'История', subjectKey: 'history', teacher: 'Волков П. Р.', room: '109' }),

  slot({ id: 'wed-p1', weekday: 3, pair: 1, subject: 'Химия', subjectKey: 'chemistry', teacher: 'Морозова Т. К.', room: '305' }),
  slot({ id: 'wed-p2', weekday: 3, pair: 2, subject: 'Математика', subjectKey: 'math', teacher: 'Петрова Е. В.', room: '215' }),
  slot({ id: 'wed-p3', weekday: 3, pair: 3, subject: 'Информатика', subjectKey: 'cs', teacher: 'Кузнецова М. А.', room: '314', cancelled: true }),
  slot({ id: 'wed-p4', weekday: 3, pair: 4, subject: 'Литература', subjectKey: 'literature', teacher: 'Орлова Н. Г.', room: '204' }),

  slot({ id: 'thu-p1', weekday: 4, pair: 1, subject: 'Компьютерное проектирование', subjectKey: 'cad', teacher: 'Белов Д. А.', room: '401' }),
  slot({ id: 'thu-p2', weekday: 4, pair: 2, subject: 'Методы решения физических задач', subjectKey: 'physics-methods', teacher: 'Соколов И. П.', room: '118' }),
  slot({ id: 'thu-p3a', weekday: 4, pair: 3, subject: 'Иностранный язык', subjectKey: 'english', teacher: 'Смирнова О. Л.', room: '220', group: '11-1А' }),
  slot({ id: 'thu-p3b', weekday: 4, pair: 3, subject: 'Иностранный язык', subjectKey: 'english', teacher: 'Браун А. С.', room: '221', group: '11-1Б' }),
  slot({ id: 'thu-p4', weekday: 4, pair: 4, subject: 'Информатика', subjectKey: 'cs', teacher: 'Кузнецова М. А.', room: '314' }),

  slot({ id: 'fri-p1', weekday: 5, pair: 1, subject: 'Информатика', subjectKey: 'cs', teacher: 'Кузнецова М. А.', room: '314' }),
  slot({ id: 'fri-p2', weekday: 5, pair: 2, subject: 'Физика', subjectKey: 'physics', teacher: 'Соколов И. П.', room: '118' }),
  slot({ id: 'fri-p3', weekday: 5, pair: 3, subject: 'Компьютерное проектирование', subjectKey: 'cad', teacher: 'Белов Д. А.', room: '401' }),
  slot({ id: 'fri-p4', weekday: 5, pair: 4, subject: 'Обществознание', subjectKey: 'social', teacher: 'Лебедева И. О.', room: '112' }),

  slot({ id: 'sat-p1', weekday: 6, pair: 1, subject: 'Математика', subjectKey: 'math', teacher: 'Петрова Е. В.', room: '215' }),
  slot({ id: 'sat-p2', weekday: 6, pair: 2, subject: 'Химия', subjectKey: 'chemistry', teacher: 'Морозова Т. К.', room: '305' }),
];

export const demoSchedule: ScheduleSource = {
  id: 'demo',
  label: 'Демонстрационное расписание',
  lessonsOn(dateIso: string): LessonSlot[] {
    const weekday = new Date(
      Number(dateIso.slice(0, 4)),
      Number(dateIso.slice(5, 7)) - 1,
      Number(dateIso.slice(8, 10)),
    ).getDay();
    return SLOTS.filter((lesson) => lesson.weekday === weekday).sort((a, b) => a.pair - b.pair || a.id.localeCompare(b.id));
  },
};

export type PairGroup = {
  pair: number;
  start: string;
  end: string;
  lessons: LessonSlot[];
};

export function groupByPair(lessons: LessonSlot[]): PairGroup[] {
  const groups: PairGroup[] = [];
  for (const lesson of lessons) {
    const last = groups[groups.length - 1];
    if (last && last.pair === lesson.pair && last.start === lesson.start) {
      last.lessons.push(lesson);
    } else {
      groups.push({ pair: lesson.pair, start: lesson.start, end: lesson.end, lessons: [lesson] });
    }
  }
  return groups;
}
