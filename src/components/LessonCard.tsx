import { StatusBadge } from './StatusBadge';
import { IconPlus } from './Icons';
import { bucketOf, duePhrase, safeHttpUrl } from '../lib/homeworkLogic';
import type { Homework, LessonSlot, LessonTiming } from '../types';

type LessonCardProps = {
  lesson: LessonSlot;
  date: string;
  today: string;
  timing: LessonTiming | null;
  homework: Homework[];
  highlighted: boolean;
  onAdd: () => void;
  onEdit: (item: Homework) => void;
  onDelete: (item: Homework) => void;
  onToggle: (id: string) => void;
  canAssign: boolean;
};

export function LessonCard({
  lesson,
  date,
  today,
  timing,
  homework,
  highlighted,
  onAdd,
  onEdit,
  onDelete,
  onToggle,
  canAssign,
}: LessonCardProps) {
  const elementId = `lesson-${date}-${lesson.id}`;
  return (
    <article
      id={elementId}
      className={`lesson${highlighted ? ' is-target' : ''}${lesson.cancelled ? ' is-cancelled' : ''}`}
      data-subject={lesson.subjectKey}
      aria-labelledby={`${elementId}-title`}
    >
      <div className="lesson-top">
        <h4 id={`${elementId}-title`} className={lesson.cancelled ? 'subject is-cancelled' : 'subject'}>
          {lesson.subject}
        </h4>
        {lesson.cancelled ? (
          <span className="flag flag-cancelled">Отменено</span>
        ) : timing === 'now' ? (
          <span className="flag flag-now">Идёт сейчас</span>
        ) : timing === 'next' ? (
          <span className="flag flag-next">Следующая</span>
        ) : timing === 'past' ? (
          <span className="flag flag-past">Пара прошла</span>
        ) : null}
      </div>
      <p className="meta">
        {lesson.teacher}
        <span aria-hidden="true"> · </span>
        кабинет {lesson.room}
        {lesson.group ? (
          <>
            <span aria-hidden="true"> · </span>
            подгруппа {lesson.group}
          </>
        ) : null}
      </p>

      <section className="hw" aria-label={`Домашнее задание, ${lesson.subject}`}>
        <h5>Домашнее задание</h5>
        {lesson.cancelled ? (
          <p className="hint">
            {canAssign
              ? 'Пара отменена. Если задание всё же оставили — его можно записать сюда.'
              : 'Пара отменена. Если учитель оставил задание, оно появится здесь.'}
          </p>
        ) : null}
        {homework.length === 0 ? (
          <p className="empty">
            {canAssign
              ? 'Пока ничего не записано. Задайте задание, чтобы срок был рядом с этой парой.'
              : 'Учитель пока не задал ничего на эту пару.'}
          </p>
        ) : (
          <ul className="hw-list">
            {homework.map((item) => {
              const bucket = bucketOf(item, today);
              const href = safeHttpUrl(item.link);
              return (
                <li key={item.id} className={`hw-item is-${bucket}`}>
                  <p className="hw-text">{item.text}</p>
                  {item.teacherName ? <p className="hw-note">Задал: {item.teacherName}</p> : null}
                  {item.note ? <p className="hw-note">{item.note}</p> : null}
                  {item.link ? (
                    href ? (
                      <a className="text-link" href={href} target="_blank" rel="noreferrer noopener">
                        Открыть ссылку
                      </a>
                    ) : (
                      <p className="hw-note">Ссылка: {item.link}</p>
                    )
                  ) : null}
                  <p className="hw-due">
                    <StatusBadge bucket={bucket} />
                    <span>{duePhrase(item.dueDate, today, item.done)}</span>
                  </p>
                  <div className="hw-actions">
                    <label className="check">
                      <input type="checkbox" checked={item.done} onChange={() => onToggle(item.id)} />
                      <span>{item.done ? 'Выполнено' : 'Отметить выполненным'}</span>
                    </label>
                    {canAssign ? (
                      <>
                        <button type="button" className="btn btn-ghost" onClick={() => onEdit(item)}>
                          Изменить
                        </button>
                        <button type="button" className="btn btn-ghost" onClick={() => onDelete(item)}>
                          Удалить
                        </button>
                      </>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {canAssign ? (
          <button type="button" className="btn btn-add" onClick={onAdd}>
            <IconPlus />
            Задать задание
          </button>
        ) : null}
      </section>
    </article>
  );
}
