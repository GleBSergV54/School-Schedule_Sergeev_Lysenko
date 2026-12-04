import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createHomeworkDb, DEMO_LOGIN, DEMO_PASSWORD, DEMO_TEACHER_NAME } from './homeworkDb.mjs';
import { closeDb, handleApi } from './handleApi.mjs';

function sample(id = 'hw-1') {
  return {
    id,
    slotId: 'mon-p1',
    lessonDate: '2026-12-03',
    subject: 'Математика',
    subjectKey: 'math',
    pair: 1,
    startsAt: '08:30',
    endsAt: '09:15',
    text: '№ 10',
    dueDate: '2026-12-04',
    link: '',
    note: '',
    done: false,
    createdAt: '2026-12-03T08:00:00.000Z',
  };
}

test('пустая база не считается заполненной, пустой список сохраняется', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lyceum-db-'));
  const db = createHomeworkDb(join(dir, 'nested', 'lyceum.sqlite'));
  try {
    assert.equal(db.isInitialized(), false);
    assert.deepEqual(db.list(), []);

    const saved = db.replace([sample()]);
    assert.equal(saved.ok, true);
    assert.equal(db.isInitialized(), true);
    assert.equal(saved.items[0].done, false);
    assert.equal(saved.items[0].subject, 'Математика');

    const cleared = db.replace([]);
    assert.equal(cleared.ok, true);
    assert.deepEqual(cleared.items, []);
    assert.equal(db.isInitialized(), true);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('битая запись не затирает уже лежащие задания', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lyceum-db-'));
  const db = createHomeworkDb(join(dir, 'lyceum.sqlite'));
  try {
    assert.equal(db.replace([sample()]).ok, true);
    const rejected = db.replace([{ id: 'bad' }]);
    assert.equal(rejected.ok, false);
    assert.equal(db.list().length, 1);
    assert.equal(db.list()[0].id, 'hw-1');
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('файл базы читается после повторного открытия', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lyceum-db-'));
  const file = join(dir, 'lyceum.sqlite');
  const first = createHomeworkDb(file);
  first.replace([sample('keep')]);
  first.close();
  const second = createHomeworkDb(file);
  try {
    assert.equal(second.isInitialized(), true);
    assert.equal(second.list()[0].id, 'keep');
    assert.equal(second.list()[0].text, '№ 10');
  } finally {
    second.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('API отдаёт задания и принимает новый список', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lyceum-api-'));
  closeDb();
  process.env.LYCEUM_DB = join(dir, 'lyceum.sqlite');
  const server = createServer((req, res) => {
    handleApi(req, res).catch((error) => {
      console.error(error);
      res.statusCode = 500;
      res.end();
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    const fresh = await fetch(`${base}/api/homework`).then((response) => response.json());
    assert.deepEqual(fresh, { initialized: false, items: [] });

    const saved = await fetch(`${base}/api/homework`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items: [sample('api-1')] }),
    });
    assert.equal(saved.status, 200);
    const body = await saved.json();
    assert.equal(body.items[0].done, false);

    const again = await fetch(`${base}/api/homework`).then((response) => response.json());
    assert.equal(again.initialized, true);
    assert.equal(again.items[0].id, 'api-1');

    const bad = await fetch(`${base}/api/homework`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items: [{ id: 'nope' }] }),
    });
    assert.equal(bad.status, 401);
    const after = await fetch(`${base}/api/homework`).then((response) => response.json());
    assert.equal(after.items[0].id, 'api-1');
  } finally {
    closeDb();
    delete process.env.LYCEUM_DB;
    await new Promise((resolve) => server.close(resolve));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('учитель входит и задаёт задание, ученик без входа не может', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lyceum-teacher-'));
  closeDb();
  process.env.LYCEUM_DB = join(dir, 'lyceum.sqlite');
  const server = createServer((req, res) => {
    handleApi(req, res).catch((error) => {
      console.error(error);
      res.statusCode = 500;
      res.end();
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    const denied = await fetch(`${base}/api/homework`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ item: sample('secret') }),
    });
    assert.equal(denied.status, 401);

    const wrong = await fetch(`${base}/api/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login: DEMO_LOGIN, password: 'nope' }),
    });
    assert.equal(wrong.status, 401);

    const logged = await fetch(`${base}/api/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login: DEMO_LOGIN, password: DEMO_PASSWORD }),
    });
    assert.equal(logged.status, 200);
    const teacher = await logged.json();
    assert.equal(teacher.teacher.name, DEMO_TEACHER_NAME);
    const cookie = logged.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');

    const created = await fetch(`${base}/api/homework`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ item: sample('from-teacher') }),
    });
    assert.equal(created.status, 200);
    const body = await created.json();
    assert.equal(body.item.teacherName, DEMO_TEACHER_NAME);

    const list = await fetch(`${base}/api/homework`).then((response) => response.json());
    assert.equal(list.items[0].id, 'from-teacher');
    assert.equal(list.items[0].teacherName, DEMO_TEACHER_NAME);
  } finally {
    closeDb();
    delete process.env.LYCEUM_DB;
    await new Promise((resolve) => server.close(resolve));
    rmSync(dir, { recursive: true, force: true });
  }
});
