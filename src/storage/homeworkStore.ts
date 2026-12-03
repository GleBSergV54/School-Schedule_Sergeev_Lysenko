import { buildSeed } from '../data/seed';
import type { Homework } from '../types';

/** Личное хранилище браузера. Это не сервер лицея и не синхронизация между устройствами. */
export const STORAGE_KEY = 'lyceum-dz.homework.v1';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export type Kv = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type LoadDecision = {
  items: Homework[];
  shouldWrite: boolean;
};

function isHomework(value: unknown): value is Homework {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    typeof item.slotId === 'string' &&
    typeof item.lessonDate === 'string' &&
    DATE.test(item.lessonDate) &&
    typeof item.subject === 'string' &&
    typeof item.subjectKey === 'string' &&
    typeof item.pair === 'number' &&
    typeof item.startsAt === 'string' &&
    typeof item.endsAt === 'string' &&
    typeof item.text === 'string' &&
    typeof item.dueDate === 'string' &&
    DATE.test(item.dueDate) &&
    typeof item.link === 'string' &&
    typeof item.note === 'string' &&
    typeof item.done === 'boolean' &&
    typeof item.createdAt === 'string'
  );
}

export function serialize(items: Homework[]): string {
  return JSON.stringify({ version: 1, items });
}

export function parseStore(raw: string): LoadDecision | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const record = data as { version?: unknown; items?: unknown };
  if (record.version !== 1 || !Array.isArray(record.items)) return null;
  const valid = record.items.filter(isHomework);
  if (valid.length !== record.items.length) {
    if (valid.length === 0) return null;
    return { items: valid, shouldWrite: true };
  }
  return { items: valid, shouldWrite: false };
}

export function decideLoad(raw: string | null, today: string): LoadDecision {
  if (raw === null) return { items: buildSeed(today), shouldWrite: true };
  return parseStore(raw) ?? { items: buildSeed(today), shouldWrite: true };
}

function getLocalStorage(): Kv | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadHomework(today: string, kv?: Kv): { items: Homework[]; persistent: boolean } {
  const store = kv ?? getLocalStorage();
  const decided = decideLoad(store ? safeGet(store) : null, today);
  if (!store) return { items: decided.items, persistent: false };
  if (!decided.shouldWrite) return { items: decided.items, persistent: true };
  return { items: decided.items, persistent: write(store, decided.items) };
}

export function saveHomework(items: Homework[], kv?: Kv): boolean {
  const store = kv ?? getLocalStorage();
  if (!store) return false;
  return write(store, items);
}

function safeGet(store: Kv): string | null {
  try {
    return store.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function write(store: Kv, items: Homework[]): boolean {
  try {
    store.setItem(STORAGE_KEY, serialize(items));
    return true;
  } catch {
    return false;
  }
}
