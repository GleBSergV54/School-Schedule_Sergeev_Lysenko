import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHomeworkDb } from './homeworkDb.mjs';
import { dateInPeriod, isClassName, lessonsForDate, loadClassSchedule, periodOf } from './lyceumSchedule.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const defaultFile = join(root, 'data', 'lyceum.sqlite');
const COOKIE = 'lyceum.session';

let database;

export function databasePath() {
  return process.env.LYCEUM_DB || defaultFile;
}

export function getDb() {
  if (!database) database = createHomeworkDb(databasePath());
  return database;
}

export function closeDb() {
  if (!database) return;
  database.close();
  database = undefined;
}

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(payload);
}

function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function sessionCookie(token, maxAge) {
  return `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

function currentTeacher(req) {
  return getDb().teacherByToken(readCookie(req, COOKIE));
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('too-large'), { code: 'too-large' }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJson(req, res) {
  let raw = '';
  try {
    raw = await readBody(req, 1_000_000);
  } catch (error) {
    const tooLarge = error && typeof error === 'object' && error.code === 'too-large';
    send(res, tooLarge ? 413 : 400, { error: tooLarge ? 'Слишком большой запрос.' : 'Не удалось прочитать запрос.' });
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    send(res, 400, { error: 'Нужен JSON.' });
    return null;
  }
}

/** @returns {Promise<boolean>} true, если запрос обработан как API */
export async function handleApi(req, res) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  const db = () => getDb();

  if (url.pathname === '/api/lyceum/schedule') {
    if (req.method !== 'GET') {
      res.setHeader('allow', 'GET');
      send(res, 405, { error: 'Метод не поддерживается.' });
      return true;
    }
    const date = url.searchParams.get('date') || '';
    const className = (url.searchParams.get('class') || '11-1').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      send(res, 400, { error: 'Нужна дата в формате ГГГГ-ММ-ДД.' });
      return true;
    }
    if (!isClassName(className)) {
      send(res, 400, { error: 'Такое имя класса запрашивать нельзя.' });
      return true;
    }
    try {
      const schedule = await loadClassSchedule(className);
      const bounds = periodOf(schedule);
      const covered = dateInPeriod(schedule, date);
      send(res, 200, {
        className,
        date,
        source: 'lyceum',
        periodStart: bounds.start,
        periodEnd: bounds.end,
        covered,
        lessons: covered ? lessonsForDate(schedule, className, date) : [],
      });
    } catch {
      send(res, 502, { error: 'Расписание лицея сейчас недоступно.' });
    }
    return true;
  }

  if (url.pathname === '/api/health') {
    send(res, 200, { ok: true, database: 'sqlite', file: 'data/lyceum.sqlite', initialized: db().isInitialized() });
    return true;
  }

  if (url.pathname === '/api/session' && req.method === 'GET') {
    send(res, 200, { teacher: currentTeacher(req) });
    return true;
  }

  if (url.pathname === '/api/login' && req.method === 'POST') {
    const data = await readJson(req, res);
    if (!data) return true;
    const session = db().login(data.login, data.password);
    if (!session) {
      send(res, 401, { error: 'Неверный логин или пароль.' });
      return true;
    }
    res.setHeader('set-cookie', sessionCookie(session.token, 7 * 24 * 60 * 60));
    send(res, 200, { teacher: session.teacher });
    return true;
  }

  if (url.pathname === '/api/logout' && req.method === 'POST') {
    db().logout(readCookie(req, COOKIE));
    res.setHeader('set-cookie', sessionCookie('', 0));
    send(res, 200, { ok: true });
    return true;
  }

  const one = url.pathname.match(/^\/api\/homework\/([^/]+)$/);
  if (one) {
    const teacher = currentTeacher(req);
    if (!teacher) {
      send(res, 401, { error: 'Войдите как учитель.' });
      return true;
    }
    const id = decodeURIComponent(one[1]);
    if (req.method === 'PATCH') {
      const data = await readJson(req, res);
      if (!data) return true;
      const result = db().updateOne(id, data);
      if (!result.ok) {
        send(res, 400, { error: result.error });
        return true;
      }
      send(res, 200, { item: result.item });
      return true;
    }
    if (req.method === 'DELETE') {
      const result = db().deleteOne(id);
      if (!result.ok) {
        send(res, 404, { error: result.error });
        return true;
      }
      send(res, 200, { ok: true });
      return true;
    }
    res.setHeader('allow', 'PATCH, DELETE');
    send(res, 405, { error: 'Метод не поддерживается.' });
    return true;
  }

  if (url.pathname !== '/api/homework') return false;

  if (req.method === 'GET') {
    send(res, 200, { initialized: db().isInitialized(), items: db().isInitialized() ? db().list() : [] });
    return true;
  }

  if (req.method === 'POST') {
    const teacher = currentTeacher(req);
    if (!teacher) {
      send(res, 401, { error: 'Войдите как учитель, чтобы задать задание.' });
      return true;
    }
    const data = await readJson(req, res);
    if (!data) return true;
    const result = db().insertOne(data.item, teacher.name);
    if (!result.ok) {
      send(res, 400, { error: result.error });
      return true;
    }
    send(res, 200, { item: result.item });
    return true;
  }

  if (req.method === 'PUT') {
    const data = await readJson(req, res);
    if (!data) return true;
    if (!data || !Array.isArray(data.items)) {
      send(res, 400, { error: 'Нужен список заданий.' });
      return true;
    }
    if (db().isInitialized() && !currentTeacher(req)) {
      send(res, 401, { error: 'Войдите как учитель, чтобы менять задания.' });
      return true;
    }
    const result = db().replace(data.items);
    if (!result.ok) {
      send(res, 400, { error: result.error });
      return true;
    }
    send(res, 200, { initialized: true, items: result.items });
    return true;
  }

  res.setHeader('allow', 'GET, POST, PUT');
  send(res, 405, { error: 'Метод не поддерживается.' });
  return true;
}
