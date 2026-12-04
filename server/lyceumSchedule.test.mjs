import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dateInPeriod, isClassName, lessonsForDate } from './lyceumSchedule.mjs';

const schedule = {
  className: '11-1',
  days: [
    {
      dayIndex: 4,
      dayName: 'Пятница',
      lessons: [
        {
          num: 1,
          time: '8:15–9:00',
          subgroups: [{ label: '', subject: 'Геометрия', teacher: 'Мордвинова Н.В.', room: '314' }],
        },
        {
          num: 2,
          time: '9:10–9:55',
          subgroups: [
            { label: 'гр. 1', subject: 'Английский язык', teacher: 'Один', room: '10' },
            { label: 'гр. 2', subject: 'Английский язык', teacher: 'Два', room: '11' },
          ],
        },
      ],
    },
  ],
  changes: {
    class: {
      '11-1|04.12.2026|1': {
        dateStr: '04.12.2026',
        lessonNum: 1,
        subject: 'F',
        teacher: '',
        room: '',
        isCancelled: false,
      },
    },
  },
};

test('пятница берёт уроки лицея и отмечает отмену', () => {
  const lessons = lessonsForDate(schedule, '11-1', '2026-12-04');
  assert.equal(lessons.length, 3);
  assert.equal(lessons[0].cancelled, true);
  assert.equal(lessons[0].subject, 'Геометрия');
  assert.equal(lessons[0].start, '08:15');
  assert.equal(lessons[1].group, 'гр. 1');
  assert.equal(lessons[2].room, '11');
  assert.equal(lessons[0].pair, 1);
});

test('воскресенье пустое', () => {
  assert.deepEqual(lessonsForDate(schedule, '11-1', '2026-12-06'), []);
});

test('замена подставляет предмет, F оставляет исходный и помечает отмену', () => {
  const friday = {
    className: '11-1',
    days: [
      {
        dayIndex: 4,
        lessons: [
          { num: 3, time: '10:15–11:00', subgroups: [{ label: '', subject: 'ОБЗР', teacher: 'Джабиева Е.Ю.', room: '113' }] },
          { num: 7, time: '14:00–14:40', subgroups: [{ label: '', subject: 'Разговор о важном', teacher: 'Пятаева И.Н.', room: '212' }] },
        ],
      },
    ],
    changes: {
      class: {
        '11-1|04.12.2026|3': { subject: 'Физика', teacher: 'Пятаева И.Н.', room: '113', isCancelled: false },
        '11-1|04.12.2026|7': { subject: 'F', teacher: null, room: null, isCancelled: false },
      },
    },
  };
  const lessons = lessonsForDate(friday, '11-1', '2026-12-04');
  assert.equal(lessons[0].subject, 'Физика');
  assert.equal(lessons[0].teacher, 'Пятаева И.Н.');
  assert.equal(lessons[0].cancelled, false);
  assert.equal(lessons[1].subject, 'Разговор о важном');
  assert.equal(lessons[1].cancelled, true);
  assert.equal(lessons[1].room, '212');
});

test('имя класса не пускает произвольный адрес', () => {
  assert.equal(isClassName('11-1'), true);
  assert.equal(isClassName('5а'), true);
  assert.equal(isClassName('../admin'), false);
  assert.equal(isClassName('11-1?week=1'), false);
  assert.equal(isClassName('https://evil.example'), false);
});

test('дата вне опубликованного периода не считается покрытой', () => {
  const bounds = { periodStart: '22.11.2026', periodEnd: '06.12.2026' };
  assert.equal(dateInPeriod(bounds, '2026-12-04'), true);
  assert.equal(dateInPeriod(bounds, '2026-12-07'), false);
});
