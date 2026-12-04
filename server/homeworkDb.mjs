import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword, newSessionToken, verifyPassword } from './passwords.mjs';

export const DEMO_LOGIN = 'teacher';
export const DEMO_PASSWORD = 'demo';
export const DEMO_TEACHER_NAME = 'Кузнецова М. А.';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ITEMS = 500;

const INSERT = `
  INSERT INTO homework (
    id, slot_id, lesson_date, subject, subject_key, pair, starts_at, ends_at,
    text, due_date, link, note, done, created_at, teacher_name
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
    teacherName: row.teacher_name ?? '',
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
    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY,
      login TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      teacher_id TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );
  `);
  const columns = db.prepare('PRAGMA table_info(homework)').all();
  if (!columns.some((column) => column.name === 'teacher_name')) {
    db.exec(`ALTER TABLE homework ADD COLUMN teacher_name TEXT NOT NULL DEFAULT ''`);
  }
  const teacherCount = db.prepare('SELECT COUNT(*) AS n FROM teachers').get();
  if (teacherCount.n === 0) {
    const password = hashPassword(DEMO_PASSWORD);
    try {
      db.prepare(
        `INSERT INTO teachers (id, login, name, password_salt, password_hash) VALUES (?, ?, ?, ?, ?)`,
      ).run('demo-teacher', DEMO_LOGIN, DEMO_TEACHER_NAME, password.salt, password.hash);
    } catch (error) {
      if (!String(error).includes('UNIQUE')) throw error;
    }
  }

  const insert = db.prepare(INSERT);
  const selectAll = db.prepare('SELECT * FROM homework ORDER BY lesson_date, pair, id');
  const selectOne = db.prepare('SELECT * FROM homework WHERE id = ?');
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
            typeof item.teacherName === 'string' ? item.teacherName : '',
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
    insertOne(item, teacherName) {
      const error = validateHomeworkList([{ ...item, teacherName }]);
      if (error) return { ok: false, error };
      if (selectOne.get(item.id)) return { ok: false, error: 'Такое задание уже есть.' };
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
        teacherName,
      );
      if (!this.isInitialized()) markReady.run();
      return { ok: true, item: toHomework(selectOne.get(item.id)) };
    },
    updateOne(id, fields) {
      const current = selectOne.get(id);
      if (!current) return { ok: false, error: 'Задание не найдено.' };
      const next = {
        ...toHomework(current),
        text: fields.text,
        dueDate: fields.dueDate,
        link: fields.link,
        note: fields.note,
      };
      const error = validateHomeworkList([next]);
      if (error) return { ok: false, error };
      db.prepare(
        `UPDATE homework SET text = ?, due_date = ?, link = ?, note = ? WHERE id = ?`,
      ).run(next.text, next.dueDate, next.link, next.note, id);
      return { ok: true, item: toHomework(selectOne.get(id)) };
    },
    deleteOne(id) {
      const result = db.prepare('DELETE FROM homework WHERE id = ?').run(id);
      if (result.changes === 0) return { ok: false, error: 'Задание не найдено.' };
      return { ok: true };
    },
    login(login, password) {
      if (typeof login !== 'string' || typeof password !== 'string') return null;
      const row = db.prepare('SELECT * FROM teachers WHERE login = ?').get(login.trim());
      if (!row || !verifyPassword(password, row.password_salt, row.password_hash)) return null;
      const token = newSessionToken();
      const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare('INSERT INTO sessions (token, teacher_id, expires_at) VALUES (?, ?, ?)').run(token, row.id, expires);
      return { token, teacher: { login: row.login, name: row.name } };
    },
    logout(token) {
      if (typeof token !== 'string' || token.length === 0) return;
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    },
    teacherByToken(token) {
      if (typeof token !== 'string' || token.length === 0) return null;
      const row = db.prepare(
        `SELECT teachers.login AS login, teachers.name AS name
         FROM sessions JOIN teachers ON teachers.id = sessions.teacher_id
         WHERE sessions.token = ? AND sessions.expires_at > ?`,
      ).get(token, new Date().toISOString());
      if (!row) return null;
      return { login: row.login, name: row.name };
    },
    close() {
      db.close();
    },
  };
}
