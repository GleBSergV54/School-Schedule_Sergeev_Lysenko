import { StatusBadge } from './StatusBadge';
import {
  EMPTY_FILTER,
  FILTERS,
  bucketOf,
  countBuckets,
  duePhrase,
  matchesFilter,
  safeHttpUrl,
  sortHomework,
} from '../lib/homeworkLogic';
import { formatLessonWhen } from '../lib/dates';
import type { PeriodWord } from './DaySchedule';
import type { Homework, TaskFilter } from '../types';

type HomeworkInboxProps = {
  items: Homework[];
  today: string;
  filter: TaskFilter;
  onFilter: (filter: TaskFilter) => void;
  onToggle: (id: string) => void;
  onEdit: (item: Homework) => void;
  onDelete: (item: Homework) => void;
  onShow: (item: Homework) => void;
  onReset: () => void;
  hint: string;
  canAssign: boolean;
  periodWord: PeriodWord;
};

export function HomeworkInbox({
  items,
  today,
  filter,
  onFilter,
  onToggle,
  onEdit,
  onDelete,
  onShow,
  onReset,
  hint,
  canAssign,
  periodWord,
}: HomeworkInboxProps) {
  const counts = countBuckets(items, today);
  const visible = sortHomework(
    items.filter((item) => matchesFilter(item, filter, today)),
    today,
  );

  return (
    <section className="inbox" aria-labelledby="inbox-title">
      <div className="inbox-head">
        <h2 id="inbox-title">Задания</h2>
        <p className="hint">{hint}</p>
      </div>
      <div className="filters" role="group" aria-label="Фильтр заданий">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={filter === item.id ? 'filter is-selected' : 'filter'}
            aria-pressed={filter === item.id}
            onClick={() => onFilter(item.id)}
          >
            {item.label}
            <span className="filter-count">{counts[item.id]}</span>
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="empty">{EMPTY_FILTER[filter]}</p>
      ) : (
        <ul className="task-list">
          {visible.map((item) => {
            const bucket = bucketOf(item, today);
            const href = safeHttpUrl(item.link);
            return (
              <li key={item.id} className={`task-card is-${bucket}`}>
                <div className="task-top">
                  <StatusBadge bucket={bucket} />
                  <p className="task-when">
                    {formatLessonWhen(item.lessonDate)} · {item.pair} {periodWord} · {item.startsAt}
                  </p>
                </div>
                <h3 className="task-subject">{item.subject}</h3>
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
                  <span>{duePhrase(item.dueDate, today, item.done)}</span>
                </p>
                <div className="task-actions">
                  <label className="check">
                    <input type="checkbox" checked={item.done} onChange={() => onToggle(item.id)} />
                    <span>{item.done ? 'Выполнено' : 'Отметить выполненным'}</span>
                  </label>
                  <button type="button" className="btn btn-ghost" onClick={() => onShow(item)}>
                    {periodWord === 'урок' ? 'К уроку' : 'К паре'}
                  </button>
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
        <div className="inbox-foot">
          <button type="button" className="btn btn-ghost" onClick={onReset}>
            Вернуть примеры
          </button>
          <p className="hint">Кнопка заменяет текущие записи демонстрационными. Перед этим будет вопрос.</p>
        </div>
      ) : null}
    </section>
  );
}
