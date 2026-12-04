import { useEffect } from 'react';
import { IconChevron } from './Icons';
import { addDays, dayMonthShort, formatLong, startOfWeekMonday, weekdayShort } from '../lib/dates';
import { lessonCountPhrase, openHomeworkPhrase } from '../lib/homeworkLogic';

type DateNavProps = {
  date: string;
  today: string;
  undoneDates: Set<string>;
  lessonCount: number;
  openHomework: number;
  loading: boolean;
  onChange: (date: string) => void;
};

export function DateNav({ date, today, undoneDates, lessonCount, openHomework, loading, onChange }: DateNavProps) {
  const days = Array.from({ length: 7 }, (_, index) => addDays(startOfWeekMonday(date), index));

  useEffect(() => {
    const scroller = document.querySelector('.week');
    const chip = document.getElementById(`day-${date}`);
    if (!scroller || !chip || !(scroller instanceof HTMLElement)) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const left = chip.offsetLeft - (scroller.clientWidth - chip.clientWidth) / 2;
    scroller.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
  }, [date]);

  return (
    <nav className="date-nav" aria-label="Дата расписания">
      <div className="date-row">
        <button type="button" className="icon-btn" onClick={() => onChange(addDays(date, -1))} aria-label="Предыдущий день">
          <IconChevron direction="left" />
        </button>
        <div className="date-heading">
          <h2>{formatLong(date)}</h2>
          <p className="day-summary">
            {loading
              ? 'Открываю расписание лицея…'
              : `${lessonCountPhrase(lessonCount)} ${lessonCount > 0 ? openHomeworkPhrase(openHomework) : 'Можно посмотреть задания на другие дни.'}`}
          </p>
        </div>
        <button type="button" className="icon-btn" onClick={() => onChange(addDays(date, 1))} aria-label="Следующий день">
          <IconChevron direction="right" />
        </button>
      </div>
      <div className="date-tools">
        <button type="button" className="btn btn-ghost" onClick={() => onChange(today)}>
          Сегодня
        </button>
        <label className="date-pick">
          <span>Календарь</span>
          <input
            type="date"
            value={date}
            onChange={(event) => {
              if (event.target.value) onChange(event.target.value);
            }}
          />
        </label>
      </div>
      <div className="week">
        {days.map((day) => {
          const selected = day === date;
          const isToday = day === today;
          const hasTasks = undoneDates.has(day);
          const label = [
            formatLong(day),
            isToday ? 'сегодня' : '',
            hasTasks ? 'есть невыполненные задания' : '',
          ]
            .filter(Boolean)
            .join(', ');
          return (
            <button
              key={day}
              id={`day-${day}`}
              type="button"
              className={`day-chip${selected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
              aria-pressed={selected}
              aria-label={label}
              onClick={() => onChange(day)}
            >
              <span className="chip-wd">{isToday ? 'сегодня' : weekdayShort(day)}</span>
              <span className="chip-date">
                {dayMonthShort(day)}
                {hasTasks ? ' · дз' : ''}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
