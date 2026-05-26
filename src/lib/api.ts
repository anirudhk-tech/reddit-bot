import type { ProviderInfo, RunRequest, RunResponse } from '../../shared/types';

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`${res.status} ${res.statusText}${text ? `: ${text}` : ''}`);
  }
  return (await res.json()) as T;
}

export function getRecent(): Promise<string[]> {
  return jsonFetch<string[]>('/api/recent');
}

export function getProviders(): Promise<ProviderInfo[]> {
  return jsonFetch<ProviderInfo[]>('/api/providers');
}

export function runAnalysis(body: RunRequest): Promise<RunResponse> {
  return jsonFetch<RunResponse>('/api/run', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}
