import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHomeworkDb } from './homeworkDb.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const defaultFile = join(root, 'data', 'lyceum.sqlite');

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

/** @returns {Promise<boolean>} true, если запрос обработан как API */
export async function handleApi(req, res) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  if (url.pathname === '/api/health') {
    const db = getDb();
    send(res, 200, { ok: true, database: 'sqlite', file: 'data/lyceum.sqlite', initialized: db.isInitialized() });
    return true;
  }
  if (url.pathname !== '/api/homework') return false;

  if (req.method === 'GET') {
    const db = getDb();
    send(res, 200, { initialized: db.isInitialized(), items: db.isInitialized() ? db.list() : [] });
    return true;
  }

  if (req.method === 'PUT') {
    let raw = '';
    try {
      raw = await readBody(req, 1_000_000);
    } catch (error) {
      const tooLarge = error && typeof error === 'object' && error.code === 'too-large';
      send(res, tooLarge ? 413 : 400, { error: tooLarge ? 'Слишком большой запрос.' : 'Не удалось прочитать запрос.' });
      return true;
    }
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      send(res, 400, { error: 'Нужен JSON.' });
      return true;
    }
    if (!data || !Array.isArray(data.items)) {
      send(res, 400, { error: 'Нужен список заданий.' });
      return true;
    }
    const result = getDb().replace(data.items);
    if (!result.ok) {
      send(res, 400, { error: result.error });
      return true;
    }
    send(res, 200, { initialized: true, items: result.items });
    return true;
  }

  res.setHeader('allow', 'GET, PUT');
  send(res, 405, { error: 'Метод не поддерживается.' });
  return true;
}
