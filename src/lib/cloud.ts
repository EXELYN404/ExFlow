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

const TEXT_ASSET = /\.(html?|css|js|mjs|json|svg|txt|md|webmanifest)$/i;

/** Pulls every text file of the project so the published site keeps its CSS and JS. */
export async function collectProjectFiles(projectId: string): Promise<Record<string, string>> {
  const listing = await fetch(`/api/projects/${projectId}/files`).then((res) => res.json());
  const paths: string[] = Array.isArray(listing?.files)
    ? listing.files.map((f: { path?: string } | string) => (typeof f === 'string' ? f : f.path ?? '')).filter(Boolean)
    : [];
  const files: Record<string, string> = {};
  for (const path of paths.filter((p) => TEXT_ASSET.test(p)).slice(0, 80)) {
    const body = await fetch(`/api/projects/${projectId}/file?path=${encodeURIComponent(path)}`).then((res) => res.text());
    if (body) files[path] = body;
  }
  if (!files['index.html']) {
    files['index.html'] = await fetch(`/preview/${projectId}/index.html`).then((res) => res.text());
  }
  return files;
}
