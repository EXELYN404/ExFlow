import { api } from './api';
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
export const publishSite = (files: Record<string, string>, slug?: string) => {
  if (!cloudEnabled()) throw new Error('Publish ke web butuh server cloud yang aktif');
  return post<{ url: string; slug: string }>('/api/publish', { files, slug });
};

const TEXT_ASSET = /\.(html?|css|js|mjs|json|svg|txt|md|webmanifest)$/i;

/** Pulls every text file of the project so the published site keeps its CSS and JS. */
export async function collectProjectFiles(projectId: string): Promise<Record<string, string>> {
  const listing = await api.get<{ files: { path: string; content: string }[] }>(
    `/projects/${projectId}/files`,
  );
  const files: Record<string, string> = {};
  for (const item of listing.files.filter((file) => TEXT_ASSET.test(file.path)).slice(0, 80)) {
    if (item.content) files[item.path] = item.content;
  }
  if (!files['index.html']) {
    const entry = await api.get<{ content: string }>(
      `/projects/${projectId}/file?path=${encodeURIComponent('index.html')}`,
    );
    if (entry.content) files['index.html'] = entry.content;
  }
  return files;
}
