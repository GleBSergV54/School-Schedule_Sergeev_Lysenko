import { LessonCard } from './LessonCard';
import { groupByPair } from '../data';
import { plural, weekdayIndex } from '../lib/dates';
import type { Homework, LessonSlot, LessonTiming } from '../types';

type DayScheduleProps = {
  date: string;
  today: string;
  lessons: LessonSlot[];
  timings: Record<string, LessonTiming | null>;
  homework: Homework[];
  targetId: string | null;
  onAdd: (lesson: LessonSlot) => void;
  onEdit: (item: Homework) => void;
  onDelete: (item: Homework) => void;
  canAssign: boolean;
  onToggle: (id: string) => void;
};

export function DaySchedule({
  date,
  today,
  lessons,
  timings,
  homework,
  targetId,
  onAdd,
  onEdit,
  onDelete,
  onToggle,
  canAssign,
}: DayScheduleProps) {
  if (lessons.length === 0) {
    return (
      <div className="empty-day">
        <h3>В этот день пар нет</h3>
        <p>
          {weekdayIndex(date) === 0
            ? 'Воскресенье выходной. Листайте к учебному дню: задания никуда не денутся и останутся в списке.'
            : 'На эту дату в демонстрационном расписании занятий нет. Задания на другие дни остаются в списке.'}
        </p>
      </div>
    );
  }

  const groups = groupByPair(lessons);
  return (
    <div className="day">
      {groups.map((group) => {
        const split =
          group.lessons.length > 1
            ? ` · ${group.lessons.length} ${plural(group.lessons.length, 'подгруппа', 'подгруппы', 'подгрупп')}`
            : '';
        return (
          <section key={`${group.pair}-${group.start}`} className="pair" aria-label={`${group.pair} пара, ${group.start}–${group.end}${split}`}>
            <h3 className="pair-title">
              <span className="pair-index">{group.pair} пара</span>
              <span className="pair-time">
                {group.start}–{group.end}
              </span>
              {split ? <span className="pair-split">{split.replace(' · ', '')}</span> : null}
            </h3>
            {group.lessons.map((lesson) => (
              <LessonCard
                key={lesson.id}
                lesson={lesson}
                date={date}
                today={today}
                timing={timings[lesson.id] ?? null}
                highlighted={targetId === `lesson-${date}-${lesson.id}`}
                homework={homework
                  .filter((item) => item.lessonDate === date && item.slotId === lesson.id)
                  .sort((a, b) => a.createdAt.localeCompare(b.createdAt))}
                onAdd={() => onAdd(lesson)}
                onEdit={onEdit}
                onDelete={onDelete}
                onToggle={onToggle}
                canAssign={canAssign}
              />
            ))}
          </section>
        );
      })}
    </div>
  );
}
