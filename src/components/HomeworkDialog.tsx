import { useState, type FormEvent } from 'react';
import { Modal } from './Modal';
import { formatLong, normalizeDueDate } from '../lib/dates';
import type { PeriodWord } from './DaySchedule';
import type { EditorDraft } from '../types';

type HomeworkDialogProps = {
  draft: EditorDraft;
  periodWord: PeriodWord;
  onClose: () => void;
  onSave: (fields: { text: string; dueDate: string; link: string; note: string; shiftedSunday: boolean }) => void;
};

export function HomeworkDialog({ draft, periodWord, onClose, onSave }: HomeworkDialogProps) {
  const [text, setText] = useState(draft.text);
  const [dueDate, setDueDate] = useState(draft.dueDate);
  const [link, setLink] = useState(draft.link);
  const [note, setNote] = useState(draft.note);
  const [error, setError] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Напишите, что задали.');
      return;
    }
    if (!dueDate) {
      setError('Укажите срок сдачи.');
      return;
    }
    const normalized = normalizeDueDate(dueDate);
    onSave({
      text: trimmed,
      dueDate: normalized,
      link: link.trim(),
      note: note.trim(),
      shiftedSunday: normalized !== dueDate,
    });
  }

  return (
    <Modal
      title={draft.mode === 'create' ? 'Новое задание' : 'Изменить задание'}
      titleId="homework-dialog-title"
      onClose={onClose}
    >
      <p className="hint">
        {draft.subject}. {formatLong(draft.lessonDate)}. {draft.pair} {periodWord}, {draft.startsAt}–{draft.endsAt}.
      </p>
      <form onSubmit={submit}>
        <label className="field">
          <span>Что задали</span>
          <textarea
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              if (error) setError('');
            }}
            maxLength={1000}
            rows={4}
            required
            autoComplete="off"
            placeholder="Например: §12, задачи 4–6"
          />
        </label>
        <label className="field">
          <span>Срок сдачи</span>
          <input
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            required
          />
          <p className="hint">
            Для новой записи по умолчанию стоит следующий учебный день после пары. Если выбрать воскресенье, срок
            сдвинется на понедельник.
          </p>
        </label>
        <label className="field">
          <span>Ссылка, если есть</span>
          <input
            type="text"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            maxLength={300}
            autoComplete="off"
            placeholder="https://"
          />
        </label>
        <label className="field">
          <span>Заметка</span>
          <input
            type="text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={300}
            autoComplete="off"
            placeholder="Необязательно"
          />
        </label>
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="btn btn-primary">
            Сохранить
          </button>
        </div>
      </form>
    </Modal>
  );
}
