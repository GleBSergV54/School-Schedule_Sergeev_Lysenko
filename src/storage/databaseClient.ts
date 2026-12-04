import type { Homework } from '../types';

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

export async function putHomework(items: Homework[]): Promise<void> {
  const response = await fetch('/api/homework', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ items }),
  });
  if (!response.ok) throw new Error('api');
}
