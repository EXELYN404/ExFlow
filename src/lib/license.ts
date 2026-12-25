import { api } from './api';

/**
 * Central license server (Cloudflare Worker). When unset the app activates
 * against the local Lyn engine, which keeps development and offline use working.
 */
export const licenseServerUrl = (
  (import.meta.env.VITE_LICENSE_SERVER_URL as string | undefined) ?? ''
).replace(/\/+$/, '');

export type Activation = { token: string; code: string; name: string };

const isOffline = (cause: unknown) =>
  cause instanceof TypeError || (cause instanceof Error && /fetch|network/i.test(cause.message));

async function remoteActivate(input: { code: string; device_id: string; name: string }): Promise<Activation> {
  const res = await fetch(`${licenseServerUrl}/api/license/activate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code: input.code, device_id: input.device_id, student_name: input.name }),
  });
  const data = (await res.json().catch(() => ({}))) as { token?: string; code?: string; name?: string; message?: string };
  if (!res.ok || !data.token) throw new Error(data.message ?? 'Aktivasi gagal');
  return { token: data.token, code: data.code ?? input.code, name: data.name ?? input.name };
}

/**
 * Activation belongs to the license server. The engine only holds a local code
 * store for development, and its "kode tidak dikenal" reply hides the real
 * problem (an unreachable server), so never fall back to it in a build that has
 * a server configured.
 */
export async function activateLicense(input: { code: string; device_id: string; name: string }): Promise<Activation> {
  if (!licenseServerUrl) return api.post<Activation>('/license/activate', input);
  try {
    return await remoteActivate(input);
  } catch (cause) {
    if (!isOffline(cause)) throw cause;
    throw new Error(`Server lisensi tidak terjangkau (${licenseServerUrl}). Periksa koneksi lalu coba lagi.`);
  }
}

/** Offline-tolerant session check: an unreachable server keeps the stored session valid. */
export async function sessionValid(token: string): Promise<boolean> {
  if (!token) return false;
  if (licenseServerUrl) {
    try {
      const res = await fetch(`${licenseServerUrl}/api/license/check?token=${encodeURIComponent(token)}`);
      return res.ok;
    } catch {
      return true;
    }
  }
  try {
    const res = await api.get<{ valid: boolean }>(`/license/check?token=${encodeURIComponent(token)}`);
    return res.valid;
  } catch {
    return false;
  }
}

/** Operator flags from the license worker: maintenance switch and in-app announcement. */
export async function fetchNotice(): Promise<{ maintenance: boolean; notice: string; notes: string }> {
  const empty = { maintenance: false, notice: '', notes: '' };
  if (!licenseServerUrl) return empty;
  try {
    const res = await fetch(`${licenseServerUrl}/api/app/notice`);
    if (!res.ok) return empty;
    const data = (await res.json()) as { maintenance?: boolean; notice?: string; notes?: string };
    return { maintenance: Boolean(data.maintenance), notice: data.notice ?? '', notes: data.notes ?? '' };
  } catch {
    return empty;
  }
}
