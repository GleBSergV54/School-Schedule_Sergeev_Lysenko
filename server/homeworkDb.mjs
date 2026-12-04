import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ITEMS = 500;

const INSERT = `
  INSERT INTO homework (
    id, slot_id, lesson_date, subject, subject_key, pair, starts_at, ends_at,
    text, due_date, link, note, done, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

function textField(value, max) {
  return typeof value === 'string' && value.length <= max;
}

export function validateHomeworkList(items) {
  if (!Array.isArray(items)) return 'Список заданий должен быть массивом.';
  if (items.length > MAX_ITEMS) return 'Слишком много заданий.';
  const ids = new Set();
  for (const item of items) {
    if (!item || typeof item !== 'object') return 'В списке есть пустая запись.';
    if (!textField(item.id, 80) || item.id.length === 0) return 'У записи нет идентификатора.';
    if (ids.has(item.id)) return 'В списке повторяется идентификатор.';
    ids.add(item.id);
    if (!textField(item.slotId, 80)) return 'У записи нет пары.';
    if (!textField(item.lessonDate, 10) || !DATE.test(item.lessonDate)) return 'Некорректная дата пары.';
    if (!textField(item.subject, 120)) return 'Некорректный предмет.';
    if (!textField(item.subjectKey, 80)) return 'Некорректный ключ предмета.';
    if (!Number.isInteger(item.pair) || item.pair < 1 || item.pair > 20) return 'Некорректный номер пары.';
    if (!textField(item.startsAt, 8) || !textField(item.endsAt, 8)) return 'Некорректное время пары.';
    if (!textField(item.text, 1000) || item.text.length === 0) return 'Пустой текст задания.';
    if (!textField(item.dueDate, 10) || !DATE.test(item.dueDate)) return 'Некорректный срок сдачи.';
    if (!textField(item.link, 300) || !textField(item.note, 300)) return 'Слишком длинная ссылка или заметка.';
    if (typeof item.done !== 'boolean') return 'Некорректная отметка выполнения.';
    if (!textField(item.createdAt, 40) || item.createdAt.length === 0) return 'Некорректная дата создания.';
  }
  return null;
}

function toHomework(row) {
  return {
    id: row.id,
    slotId: row.slot_id,
    lessonDate: row.lesson_date,
    subject: row.subject,
    subjectKey: row.subject_key,
    pair: row.pair,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    text: row.text,
    dueDate: row.due_date,
    link: row.link,
    note: row.note,
    done: row.done === 1,
    createdAt: row.created_at,
  };
}

export function createHomeworkDb(filePath) {
  mkdirSync(dirname(filePath), { recursive: true });
  const db = new DatabaseSync(filePath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS homework (
      id TEXT PRIMARY KEY,
      slot_id TEXT NOT NULL,
      lesson_date TEXT NOT NULL,
      subject TEXT NOT NULL,
      subject_key TEXT NOT NULL,
      pair INTEGER NOT NULL,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      text TEXT NOT NULL,
      due_date TEXT NOT NULL,
      link TEXT NOT NULL,
      note TEXT NOT NULL,
      done INTEGER NOT NULL CHECK (done IN (0, 1)),
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const insert = db.prepare(INSERT);
  const selectAll = db.prepare('SELECT * FROM homework ORDER BY lesson_date, pair, id');
  const selectMeta = db.prepare(`SELECT value FROM meta WHERE key = 'initialized'`);
  const markReady = db.prepare(`
    INSERT INTO meta (key, value) VALUES ('initialized', '1')
    ON CONFLICT(key) DO UPDATE SET value = '1'
  `);

  return {
    filePath,
    isInitialized() {
      const row = selectMeta.get();
      return row?.value === '1';
    },
    list() {
      return selectAll.all().map(toHomework);
    },
    replace(items) {
      const error = validateHomeworkList(items);
      if (error) return { ok: false, error };
      db.exec('BEGIN IMMEDIATE');
      try {
        db.exec('DELETE FROM homework');
        for (const item of items) {
          insert.run(
            item.id,
            item.slotId,
            item.lessonDate,
            item.subject,
            item.subjectKey,
            item.pair,
            item.startsAt,
            item.endsAt,
            item.text,
            item.dueDate,
            item.link,
            item.note,
            item.done ? 1 : 0,
            item.createdAt,
          );
        }
        markReady.run();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      return { ok: true, items: selectAll.all().map(toHomework) };
    },
    close() {
      db.close();
    },
  };
}
