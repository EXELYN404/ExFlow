export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const ENGINE_PORT = 12001;

/** In the APK the WebView is not served by the engine, so it talks to it directly. */
const engineOrigin = () => (isTauri ? `http://127.0.0.1:${ENGINE_PORT}` : '');

const HOST_KEY = 'exflow.host_base';

/** Empty means the engine on this device owns the room. */
export function getHostBase(): string {
  try {
    return (localStorage.getItem(HOST_KEY) ?? '').trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function setHostBase(value: string): string {
  const typed = value.trim().replace(/\/+$/, '');
  // Members type the address printed on the invite card, which has no scheme.
  const clean = typed && !/^https?:\/\//i.test(typed) ? `http://${typed}` : typed;
  try {
    if (clean) localStorage.setItem(HOST_KEY, clean);
    else localStorage.removeItem(HOST_KEY);
  } catch {
    /* storage full */
  }
  return clean;
}

async function call<T>(method: string, path: string, body?: unknown, base?: string | null): Promise<T> {
  const url = `/api${path}`;
  const target = base === undefined ? getHostBase() : (base ?? '');
  let text: string;
  if (isTauri) {
    const { invoke } = await import('@tauri-apps/api/core');
    text = await invoke<string>('lyn_request', {
      method,
      path: url,
      body: body === undefined ? null : JSON.stringify(body),
      base: target || null,
    });
  } else {
    const res = await fetch(target ? `${target}${url}` : url, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    text = await res.text();
    if (!res.ok) {
      let message = text || res.statusText;
      try {
        const parsed = JSON.parse(text);
        message = parsed.message || parsed.error || message;
      } catch {
        /* plain text error */
      }
      throw new Error(message);
    }
  }
  if (!text) return undefined as T;
  const data = JSON.parse(text);
  if (data && typeof data === 'object' && 'error' in data) {
    throw new Error(String((data as { message?: string }).message ?? (data as { error: string }).error));
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => call<T>('GET', path),
  post: <T>(path: string, body: unknown) => call<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => call<T>('PUT', path, body),
  del: <T>(path: string) => call<T>('DELETE', path),
};

/** Always the engine on this device, even when the room lives on another one. */
export const localApi = {
  get: <T>(path: string) => call<T>('GET', path, undefined, null),
  post: <T>(path: string, body: unknown) => call<T>('POST', path, body, null),
};

/** Address other devices on the same network can use; empty outside the APK. */
export async function lanAddress(): Promise<string> {
  if (!isTauri) return '';
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return (await invoke<string | null>('lan_address')) ?? '';
  } catch {
    return '';
  }
}

export const previewUrl = (id: string) => `${engineOrigin()}/preview/${id}/index.html`;

export function agentSocketUrl(): string {
  if (isTauri) return `ws://127.0.0.1:${ENGINE_PORT}/ws/agent`;
  const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${window.location.host}/ws/agent`;
}

export function researchSocketUrl(): string {
  if (isTauri) return `ws://127.0.0.1:${ENGINE_PORT}/ws/research`;
  const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${window.location.host}/ws/research`;
}

export async function openExternal(url: string): Promise<void> {
  if (isTauri) {
    const { openUrl } = await import('@tauri-apps/plugin-opener');
    await openUrl(url);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function saveExport(name: string, bytes: Uint8Array): Promise<string> {
  if (isTauri) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke<string>('save_export', { name, bytes: Array.from(bytes) });
  }
  const blob = new Blob([bytes as BlobPart], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name.endsWith('.zip') ? name : `${name}.zip`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return link.download;
}
