import { useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DateNav } from './components/DateNav';
import { DaySchedule } from './components/DaySchedule';
import { HomeworkDialog } from './components/HomeworkDialog';
import { HomeworkInbox } from './components/HomeworkInbox';
import { TeacherLogin } from './components/TeacherLogin';
import { DEMO_CLASS, schedule } from './data';
import { buildSeed } from './data/seed';
import { defaultDueDate, formatLong, plural, todayISO, toISO } from './lib/dates';
import { createId, foreignScheduleSource } from './lib/homeworkLogic';
import { lessonTimings } from './lib/timing';
import {
  createHomework,
  deleteHomework,
  fetchHomework,
  fetchSession,
  loginTeacher,
  logoutTeacher,
  putHomework,
  updateHomework,
  type TeacherSession,
} from './storage/databaseClient';
import { applyDoneMarks, clearDoneMarks, rememberDone } from './storage/doneMarks';
import { STORAGE_KEY, loadHomework, parseStore, saveHomework } from './storage/homeworkStore';
import type { ConfirmState, EditorDraft, Homework, LessonSlot, StorageWhere, TaskFilter } from './types';

type Toast = { text: string; nonce: number };

export function App() {
  const [now, setNow] = useState(() => new Date());
  const today = toISO(now);
  const [stored, setStored] = useState<{ items: Homework[]; where: StorageWhere } | null>(null);
  const [date, setDate] = useState(today);
  const [view, setView] = useState<'schedule' | 'tasks'>('schedule');
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [editor, setEditor] = useState<EditorDraft | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [target, setTarget] = useState<{ id: string; nonce: number } | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [teacher, setTeacher] = useState<TeacherSession | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);

  const lessons = useMemo(() => schedule.lessonsOn(date), [date]);
  const timings = useMemo(() => lessonTimings(date, lessons, now), [date, lessons, now]);
  const items = stored?.items ?? [];
  const undoneDates = useMemo(() => {
    const dates = new Set<string>();
    for (const item of items) {
      if (!item.done) dates.add(item.lessonDate);
    }
    return dates;
  }, [items]);
  const openOnDay = items.filter((item) => item.lessonDate === date && !item.done).length;
  const openTotal = items.filter((item) => !item.done).length;
  const sourceWarning = foreignScheduleSource(import.meta.env.VITE_SCHEDULE_SOURCE);
  const canAssign = stored ? (stored.where === 'sqlite' ? Boolean(teacher) : true) : false;

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancel = false;
    (async () => {
      try {
        const [remote, session] = await Promise.all([
          fetchHomework(controller.signal),
          fetchSession(controller.signal),
        ]);
        if (cancel) return;
        setTeacher(session);
        if (!remote.initialized) {
          const seeded = homeworkForNewDatabase();
          await putHomework(seeded);
          if (cancel) return;
          setStored({ items: applyDoneMarks(seeded), where: 'sqlite' });
          return;
        }
        setStored({ items: applyDoneMarks(remote.items), where: 'sqlite' });
      } catch (error) {
        if (cancel) return;
        if (error instanceof DOMException && error.name === 'AbortError') return;
        const local = loadHomework(todayISO());
        setStored({ items: local.items, where: local.persistent ? 'browser' : 'memory' });
      }
    })();
    return () => {
      cancel = true;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    document.title = `Лицей.ДЗ · ${formatLong(date)}`;
  }, [date]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!target) return;
    const node = document.getElementById(target.id);
    if (!node) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    const id = window.setTimeout(() => setTarget(null), 2400);
    return () => window.clearTimeout(id);
  }, [target]);

  function notify(text: string) {
    setToast({ text, nonce: Date.now() });
  }

  function homeworkForNewDatabase(): Homework[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) return buildSeed(todayISO());
      const parsed = parseStore(raw);
      return parsed ? parsed.items : buildSeed(todayISO());
    } catch {
      return buildSeed(todayISO());
    }
  }

  function recorded(where: StorageWhere): string {
    if (where === 'sqlite') return 'Записано в локальную базу SQLite.';
    if (where === 'browser') return 'Записано в этом браузере.';
    return 'Пока сохранено только на экране.';
  }

  async function commit(next: Homework[], action: string) {
    if (!stored) return;
    if (stored.where === 'sqlite') {
      try {
        await putHomework(next);
        setStored({ items: next, where: 'sqlite' });
        notify(`${action} ${recorded('sqlite')}`);
      } catch {
        setStored({ items: next, where: 'memory' });
        notify('База не записала изменение. Оно пропадёт после закрытия вкладки.');
      }
      return;
    }
    const saved = saveHomework(next);
    setStored({ items: next, where: saved ? 'browser' : 'memory' });
    notify(
      saved
        ? `${action} ${recorded('browser')}`
        : 'Браузер не записал изменение. Оно пропадёт после закрытия вкладки.',
    );
  }

  function toggleDone(id: string) {
    const current = items.find((item) => item.id === id);
    if (!current || !stored) return;
    const nextDone = !current.done;
    const next = items.map((item) => (item.id === id ? { ...item, done: nextDone } : item));
    const action = nextDone ? 'Отмечено выполненным.' : 'Задание снова в работе.';
    if (stored.where === 'sqlite') {
      rememberDone(id, nextDone);
      setStored({ items: next, where: 'sqlite' });
      notify(`${action} Отметка видна только в этом браузере.`);
      return;
    }
    void commit(next, action);
  }

  function openCreate(lesson: LessonSlot) {
    if (!canAssign) {
      setLoginOpen(true);
      return;
    }
    setEditor({
      mode: 'create',
      slotId: lesson.id,
      lessonDate: date,
      subject: lesson.subject,
      subjectKey: lesson.subjectKey,
      pair: lesson.pair,
      startsAt: lesson.start,
      endsAt: lesson.end,
      text: '',
      dueDate: defaultDueDate(date, today),
      link: '',
      note: '',
    });
  }

  function openEdit(item: Homework) {
    setEditor({
      mode: 'edit',
      homeworkId: item.id,
      slotId: item.slotId,
      lessonDate: item.lessonDate,
      subject: item.subject,
      subjectKey: item.subjectKey,
      pair: item.pair,
      startsAt: item.startsAt,
      endsAt: item.endsAt,
      text: item.text,
      dueDate: item.dueDate,
      link: item.link,
      note: item.note,
    });
  }

  function askDelete(item: Homework) {
    const preview = item.text.length > 90 ? `${item.text.slice(0, 90)}…` : item.text;
    setConfirm({ kind: 'delete', id: item.id, preview, subject: item.subject });
  }

  function showInSchedule(item: Homework) {
    setDate(item.lessonDate);
    setView('schedule');
    const exists = schedule.lessonsOn(item.lessonDate).some((lesson) => lesson.id === item.slotId);
    if (!exists) {
      notify('В демонстрационном расписании на эту дату такой пары нет.');
      return;
    }
    setTarget({ id: `lesson-${item.lessonDate}-${item.slotId}`, nonce: Date.now() });
  }

  async function acceptConfirm() {
    if (!confirm || !stored) return;
    const pending = confirm;
    setConfirm(null);
    if (stored.where === 'sqlite') {
      try {
        if (pending.kind === 'delete') {
          await deleteHomework(pending.id);
          setStored({ items: items.filter((item) => item.id !== pending.id), where: 'sqlite' });
          notify('Задание удалено из общей базы.');
        } else {
          const seeded = buildSeed(today);
          clearDoneMarks();
          await putHomework(seeded);
          setStored({ items: seeded, where: 'sqlite' });
          notify('Снова показаны демонстрационные задания.');
        }
      } catch (reason) {
        notify(reason instanceof Error ? reason.message : 'Не удалось изменить задания.');
      }
      return;
    }
    if (pending.kind === 'delete') {
      void commit(
        items.filter((item) => item.id !== pending.id),
        'Задание удалено.',
      );
    } else {
      void commit(buildSeed(today), 'Снова показаны демонстрационные задания.');
    }
  }

  return (
    <>
      <a className="skip" href="#content">
        К содержанию
      </a>
      <header className="topbar">
        <div className="wrap top-inner">
          <div className="brand">
            <span className="logo" aria-hidden="true">
              ДЗ
            </span>
            <div>
              <h1>Лицей.ДЗ</h1>
              <p>Задания рядом с расписанием</p>
            </div>
          </div>
          <div className="account">
            <p className="group-pill">Демо-группа {DEMO_CLASS}</p>
            {teacher ? (
              <>
                <p className="group-pill">{teacher.name}</p>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    void logoutTeacher()
                      .then(() => setTeacher(null))
                      .catch(() => notify('Не удалось выйти.'));
                  }}
                >
                  Выйти
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => setLoginOpen(true)}>
                Войти как учитель
              </button>
            )}
          </div>
        </div>
      </header>
      <div className="note-bar">
        <p className="wrap demo-note">
          Прототип: расписание вымышленное.{' '}
          {!stored
            ? 'Открываю локальную базу SQLite…'
            : stored.where === 'sqlite'
              ? 'Задания лежат в локальной базе SQLite на этом компьютере, файл data/lyceum.sqlite. На сервер лицея они не отправляются.'
              : 'Локальная база недоступна, задания пишутся только в этот браузер и не отправляются на сервер лицея.'}
          {sourceWarning
            ? ' В настройках указан другой источник расписания — прототип его игнорирует и в сеть не ходит.'
            : ''}
        </p>
      </div>
      {stored?.where === 'memory' ? (
        <div className="note-bar note-bar-warn">
          <p className="wrap demo-note">Записи не сохранились. Они пропадут после закрытия вкладки.</p>
        </div>
      ) : null}
      {!stored ? (
        <main id="content" className="wrap layout">
          <p className="empty">Открываю локальную базу…</p>
        </main>
      ) : null}

      <div className="wrap view-switch" role="group" aria-label="Разделы">
        <button
          type="button"
          className={view === 'schedule' ? 'switch is-selected' : 'switch'}
          aria-pressed={view === 'schedule'}
          onClick={() => setView('schedule')}
        >
          Расписание
        </button>
        <button
          type="button"
          className={view === 'tasks' ? 'switch is-selected' : 'switch'}
          aria-pressed={view === 'tasks'}
          onClick={() => setView('tasks')}
        >
          Задания
          <span className="filter-count">{openTotal}</span>
          <span className="sr-only">
            , не выполнено {openTotal} {plural(openTotal, 'задание', 'задания', 'заданий')}
          </span>
        </button>
      </div>

      {stored ? <main id="content" className="wrap layout" data-view={view}>
        <div className="schedule-col">
          <DateNav
            date={date}
            today={today}
            undoneDates={undoneDates}
            lessonCount={lessons.length}
            openHomework={openOnDay}
            onChange={setDate}
          />
          <DaySchedule
            date={date}
            today={today}
            lessons={lessons}
            timings={timings}
            homework={items}
            targetId={target?.id ?? null}
            canAssign={canAssign}
            onAdd={openCreate}
            onEdit={openEdit}
            onDelete={askDelete}
            onToggle={toggleDone}
          />
        </div>
        <aside className="tasks-col" aria-label="Список заданий">
          <HomeworkInbox
            items={items}
            hint={
              stored.where === 'sqlite'
                ? teacher
                  ? 'Вы вошли как учитель. Задание увидят все, кто откроет эту программу.'
                  : 'Задания задаёт учитель. Галочка «выполнено» сохраняется только в этом браузере.'
                : 'Локальная база недоступна. Список виден только в этом браузере.'
            }
            canAssign={canAssign}
            today={today}
            filter={filter}
            onFilter={setFilter}
            onToggle={toggleDone}
            onEdit={openEdit}
            onDelete={askDelete}
            onShow={showInSchedule}
            onReset={() => setConfirm({ kind: 'reset' })}
          />
        </aside>
      </main> : null}

      <footer className="foot">
        <p className="wrap">
          Лицей.ДЗ — учебный прототип. Это не сайт и не дневник лицея НГТУ, с их сервером связи нет.
        </p>
      </footer>

      {toast ? (
        <p className="toast" role="status">
          {toast.text}
        </p>
      ) : null}

      {editor ? (
        <HomeworkDialog
          key={`${editor.mode}-${editor.homeworkId ?? editor.slotId}-${editor.lessonDate}`}
          draft={editor}
          onClose={() => setEditor(null)}
          onSave={(fields) => {
            const sunday = fields.shiftedSunday ? ' Воскресенье пропущено, срок перенесён на понедельник.' : '';
            if (stored?.where === 'sqlite') {
              void (async () => {
                try {
                  if (editor.mode === 'create') {
                    const saved = await createHomework({
                      id: createId(),
                      slotId: editor.slotId,
                      lessonDate: editor.lessonDate,
                      subject: editor.subject,
                      subjectKey: editor.subjectKey,
                      pair: editor.pair,
                      startsAt: editor.startsAt,
                      endsAt: editor.endsAt,
                      text: fields.text,
                      dueDate: fields.dueDate,
                      link: fields.link,
                      note: fields.note,
                      done: false,
                      createdAt: new Date().toISOString(),
                    });
                    setStored({ items: [...items, saved], where: 'sqlite' });
                    notify(`Задание добавлено.${sunday}`);
                  } else if (editor.homeworkId) {
                    const saved = await updateHomework(editor.homeworkId, fields);
                    setStored({
                      items: items.map((item) =>
                        item.id === editor.homeworkId ? { ...saved, done: item.done } : item,
                      ),
                      where: 'sqlite',
                    });
                    notify(`Изменения записаны.${sunday}`);
                  }
                  setEditor(null);
                } catch (reason) {
                  notify(reason instanceof Error ? reason.message : 'Не удалось записать задание.');
                }
              })();
              return;
            }
            if (editor.mode === 'create') {
              const item: Homework = {
                id: createId(),
                slotId: editor.slotId,
                lessonDate: editor.lessonDate,
                subject: editor.subject,
                subjectKey: editor.subjectKey,
                pair: editor.pair,
                startsAt: editor.startsAt,
                endsAt: editor.endsAt,
                text: fields.text,
                dueDate: fields.dueDate,
                link: fields.link,
                note: fields.note,
                done: false,
                createdAt: new Date().toISOString(),
              };
              void commit([...items, item], `Задание добавлено.${sunday}`);
            } else {
              void commit(
                items.map((item) =>
                  item.id === editor.homeworkId
                    ? { ...item, text: fields.text, dueDate: fields.dueDate, link: fields.link, note: fields.note }
                    : item,
                ),
                `Изменения записаны.${sunday}`,
              );
            }
            setEditor(null);
          }}
        />
      ) : null}

      {confirm && stored ? (
        <ConfirmDialog state={confirm} where={stored.where} onCancel={() => setConfirm(null)} onAccept={acceptConfirm} />
      ) : null}
      {loginOpen ? (
        <TeacherLogin
          onClose={() => setLoginOpen(false)}
          onSubmit={loginTeacher}
          onSuccess={(next) => {
            setTeacher(next);
            setLoginOpen(false);
            notify(`Вы вошли как ${next.name}.`);
          }}
        />
      ) : null}
    </>
  );
}
