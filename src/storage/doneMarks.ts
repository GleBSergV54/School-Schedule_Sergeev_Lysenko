import type { Homework } from '../types';

const DONE_KEY = 'lyceum-dz.done.v1';

function readMarks(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(DONE_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as unknown;
    if (!data || typeof data !== 'object') return {};
    const marks: Record<string, boolean> = {};
    for (const [id, done] of Object.entries(data)) {
      if (typeof done === 'boolean') marks[id] = done;
    }
    return marks;
  } catch {
    return {};
  }
}

/** Отметка «выполнено» живёт в браузере ученика и не меняет задание учителя у остальных. */
export function applyDoneMarks(items: Homework[]): Homework[] {
  const marks = readMarks();
  return items.map((item) => (marks[item.id] === undefined ? item : { ...item, done: marks[item.id] }));
}

export function rememberDone(id: string, done: boolean) {
  const marks = readMarks();
  marks[id] = done;
  localStorage.setItem(DONE_KEY, JSON.stringify(marks));
}

export function clearDoneMarks() {
  localStorage.removeItem(DONE_KEY);
}
