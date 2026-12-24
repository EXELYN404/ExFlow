import { licenseServerUrl } from './license';
import { licenseToken } from '../components/LicenseGate';

export const cloudEnabled = () => Boolean(licenseServerUrl);

async function post<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${licenseServerUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...body, session_token: licenseToken() }),
  });
  const data = (await res.json().catch(() => ({}))) as T & { ok?: boolean; message?: string };
  if (!res.ok || data.ok === false) throw new Error(data.message ?? 'Permintaan gagal');
  return data;
}

/** Managed free pool: students never need their own API key. */
export const askManagedPool = (prompt: string) =>
  post<{ answer: string; provider: string; remaining: number }>('/api/agent/proxy', { prompt });

/** Publishes a static bundle and returns the shareable URL. */
export const publishSite = (files: Record<string, string>, slug?: string) =>
  post<{ url: string; slug: string }>('/api/publish', { files, slug });
