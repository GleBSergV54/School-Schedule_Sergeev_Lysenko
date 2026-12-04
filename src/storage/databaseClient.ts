import type { Homework, LessonSlot } from '../types';

export type RemoteHomework = {
  initialized: boolean;
  items: Homework[];
};

export async function fetchHomework(signal?: AbortSignal): Promise<RemoteHomework> {
  const response = await fetch('/api/homework', { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('api');
  const data = (await response.json()) as RemoteHomework;
  if (!data || typeof data.initialized !== 'boolean' || !Array.isArray(data.items)) throw new Error('api');
  return data;
}

export type TeacherSession = {
  login: string;
  name: string;
};

async function apiError(response: Response, fallback: string): Promise<never> {
  let message = fallback;
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data.error === 'string' && data.error.length > 0) message = data.error;
  } catch {
    message = fallback;
  }
  throw new Error(message);
}

export async function putHomework(items: Homework[]): Promise<void> {
  const response = await fetch('/api/homework', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ items }),
  });
  if (!response.ok) await apiError(response, 'Не удалось записать задания.');
}

export async function fetchSession(signal?: AbortSignal): Promise<TeacherSession | null> {
  const response = await fetch('/api/session', { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('api');
  const data = (await response.json()) as { teacher?: TeacherSession | null };
  return data.teacher ?? null;
}

export async function loginTeacher(login: string, password: string): Promise<TeacherSession> {
  const response = await fetch('/api/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ login, password }),
  });
  if (!response.ok) await apiError(response, 'Неверный логин или пароль.');
  const data = (await response.json()) as { teacher: TeacherSession };
  return data.teacher;
}

export async function logoutTeacher(): Promise<void> {
  const response = await fetch('/api/logout', { method: 'POST' });
  if (!response.ok) throw new Error('api');
}

export async function createHomework(item: Homework): Promise<Homework> {
  const response = await fetch('/api/homework', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ item }),
  });
  if (!response.ok) await apiError(response, 'Не удалось задать задание.');
  const data = (await response.json()) as { item: Homework };
  return data.item;
}

export async function updateHomework(
  id: string,
  fields: { text: string; dueDate: string; link: string; note: string },
): Promise<Homework> {
  const response = await fetch(`/api/homework/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(fields),
  });
  if (!response.ok) await apiError(response, 'Не удалось изменить задание.');
  const data = (await response.json()) as { item: Homework };
  return data.item;
}

export type LyceumDay = {
  className: string;
  date: string;
  source: 'lyceum';
  periodStart: string | null;
  periodEnd: string | null;
  covered: boolean;
  lessons: LessonSlot[];
};

export async function fetchLyceumDay(date: string, className: string, signal?: AbortSignal): Promise<LyceumDay> {
  const query = new URLSearchParams({ date, class: className });
  const response = await fetch(`/api/lyceum/schedule?${query}`, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('lyceum');
  const data = (await response.json()) as LyceumDay;
  if (!data || data.source !== 'lyceum' || !Array.isArray(data.lessons)) throw new Error('lyceum');
  return data;
}

export async function deleteHomework(id: string): Promise<void> {
  const response = await fetch(`/api/homework/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!response.ok) await apiError(response, 'Не удалось удалить задание.');
}
