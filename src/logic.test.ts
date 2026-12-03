import { describe, expect, it } from 'vitest';
import { groupByPair, schedule } from './data';
import { buildSeed } from './data/seed';
import {
  addDays,
  defaultDueDate,
  nextSchoolDay,
  normalizeDueDate,
  plural,
  previousSchoolDay,
  startOfWeekMonday,
  weekdayIndex,
} from './lib/dates';
import { bucketOf, foreignScheduleSource, safeHttpUrl } from './lib/homeworkLogic';
import { lessonTimings } from './lib/timing';
import { STORAGE_KEY, decideLoad, loadHomework, parseStore, saveHomework, type Kv } from './storage/homeworkStore';
import type { Homework } from './types';

function memory(): Kv & { dump(): string | null } {
  const map = new Map<string, string>();
  return {
    getItem: (key) => (map.has(key) ? map.get(key)! : null),
    setItem: (key, value) => {
      map.set(key, value);
    },
    dump: () => map.get(STORAGE_KEY) ?? null,
  };
}

function sample(today: string): Homework {
  return {
    id: 'custom-1',
    slotId: 'mon-p1',
    lessonDate: today,
    subject: 'Математика',
    subjectKey: 'math',
    pair: 1,
    startsAt: '08:30',
    endsAt: '10:05',
    text: 'Повторить параграф',
    dueDate: today,
    link: '',
    note: '',
    done: false,
    createdAt: '2026-12-03T00:00:00.000Z',
  };
}

describe('даты', () => {
  const monday = startOfWeekMonday('2026-12-03');

  it('неделя начинается с понедельника', () => {
    expect(weekdayIndex(monday)).toBe(1);
    expect(weekdayIndex('2026-12-03')).toBe(4);
  });

  it('пропускает воскресенье', () => {
    const saturday = addDays(monday, 5);
    const sunday = addDays(monday, 6);
    expect(nextSchoolDay(saturday)).toBe(addDays(monday, 7));
    expect(previousSchoolDay(sunday)).toBe(saturday);
    expect(previousSchoolDay(monday)).toBe(addDays(monday, -2));
    expect(normalizeDueDate(sunday)).toBe(addDays(monday, 7));
  });

  it('ставит срок по умолчанию не раньше сегодня и не на воскресенье', () => {
    const sunday = addDays(monday, 6);
    expect(defaultDueDate(addDays(monday, 4), sunday)).toBe(addDays(monday, 7));
    expect(defaultDueDate(monday, addDays(monday, 3))).toBe(addDays(monday, 3));
  });

  it('склоняет числа', () => {
    expect(plural(1, 'задание', 'задания', 'заданий')).toBe('задание');
    expect(plural(2, 'задание', 'задания', 'заданий')).toBe('задания');
    expect(plural(5, 'задание', 'задания', 'заданий')).toBe('заданий');
    expect(plural(11, 'задание', 'задания', 'заданий')).toBe('заданий');
    expect(plural(21, 'задание', 'задания', 'заданий')).toBe('задание');
  });
});

describe('расписание', () => {
  const monday = startOfWeekMonday('2026-12-03');

  it('показывает подгруппы и отмену', () => {
    const tuesday = schedule.lessonsOn(addDays(monday, 1));
    expect(tuesday.filter((lesson) => lesson.subjectKey === 'english')).toHaveLength(2);
    expect(groupByPair(tuesday).find((group) => group.pair === 3)?.lessons).toHaveLength(2);

    const wednesday = schedule.lessonsOn(addDays(monday, 2));
    expect(wednesday.find((lesson) => lesson.subjectKey === 'cs')?.cancelled).toBe(true);
    expect(schedule.lessonsOn(addDays(monday, 6))).toEqual([]);
  });

  it('отмечает текущую и следующую пару, включая обе подгруппы', () => {
    const thursday = addDays(monday, 3);
    const lessons = schedule.lessonsOn(thursday);
    const atNine = lessonTimings(thursday, lessons, new Date(2026, 11, 3, 9, 0, 0));
    expect(atNine[lessons[0].id]).toBe('now');
    expect(atNine[lessons[1].id]).toBe('later');

    const early = lessonTimings(thursday, lessons, new Date(2026, 11, 3, 8, 0, 0));
    expect(early[lessons[0].id]).toBe('next');

    const atHalf = lessonTimings(thursday, lessons, new Date(2026, 11, 3, 12, 30, 0));
    const subgroups = lessons.filter((lesson) => lesson.pair === 3);
    expect(subgroups.map((lesson) => atHalf[lesson.id])).toEqual(['now', 'now']);

    const atFour = lessonTimings(thursday, lessons, new Date(2026, 11, 3, 16, 0, 0));
    expect(lessons.every((lesson) => atFour[lesson.id] === 'past' || lesson.cancelled)).toBe(true);
  });
});

describe('примеры заданий', () => {
  const monday = startOfWeekMonday('2026-12-03');
  const days = [monday, addDays(monday, 3), addDays(monday, 5), addDays(monday, 6)];

  it('на любой день недели закрывает все четыре состояния', () => {
    for (const today of days) {
      const items = buildSeed(today);
      expect(items.map((item) => item.id).sort()).toEqual(['seed-done', 'seed-overdue', 'seed-soon', 'seed-today']);
      expect(items.map((item) => bucketOf(item, today)).sort()).toEqual(['done', 'overdue', 'soon', 'today']);
      const keys = items.map((item) => `${item.lessonDate}#${item.slotId}`);
      expect(new Set(keys).size).toBe(keys.length);
      for (const item of items) {
        const slot = schedule.lessonsOn(item.lessonDate).find((lesson) => lesson.id === item.slotId);
        expect(slot?.cancelled).toBe(false);
        expect(slot?.subject).toBe(item.subject);
      }
    }
  });
});

describe('хранилище', () => {
  it('пустой ключ получает примеры, пустой список не затирается', () => {
    const today = '2026-12-03';
    const fresh = decideLoad(null, today);
    expect(fresh.shouldWrite).toBe(true);
    expect(fresh.items).toHaveLength(4);

    const empty = decideLoad(JSON.stringify({ version: 1, items: [] }), today);
    expect(empty).toEqual({ items: [], shouldWrite: false });

    expect(decideLoad('{', today).shouldWrite).toBe(true);
    expect(decideLoad(JSON.stringify({ version: 2, items: [] }), today).shouldWrite).toBe(true);
  });

  it('сохраняет запись и читает её после повторной загрузки', () => {
    const kv = memory();
    const today = '2026-12-03';
    const first = loadHomework(today, kv);
    expect(first.persistent).toBe(true);
    expect(first.items).toHaveLength(4);
    expect(kv.dump()).toContain('seed-today');

    const custom = sample(today);
    expect(saveHomework([custom], kv)).toBe(true);
    expect(loadHomework(today, kv).items).toEqual([custom]);
  });

  it('оставляет годные записи и переписывает битые', () => {
    const today = '2026-12-03';
    const good = sample(today);
    expect(parseStore(JSON.stringify({ version: 1, items: [good, { id: 'bad' }] }))).toEqual({
      items: [good],
      shouldWrite: true,
    });
  });
});

describe('ссылки и конфигурация', () => {
  it('оставляет только http и https', () => {
    expect(safeHttpUrl('https://example.com/demo-zadanie')).toBe('https://example.com/demo-zadanie');
    expect(safeHttpUrl('http://example.com/a')).toBe('http://example.com/a');
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('тетрадь')).toBeNull();
    expect(safeHttpUrl('')).toBeNull();
  });

  it('считает чужим любой источник, кроме demo', () => {
    expect(foreignScheduleSource(undefined)).toBe(false);
    expect(foreignScheduleSource('')).toBe(false);
    expect(foreignScheduleSource(' demo ')).toBe(false);
    expect(foreignScheduleSource('api')).toBe(true);
  });
});
