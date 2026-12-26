import { api, isTauri } from './api';

export type UpdateInfo = {
  ok: boolean;
  available: boolean;
  current: string;
  latest?: string;
  notes?: string;
  url?: string;
  size?: number;
  published_at?: string;
  message?: string;
};

export type UpdateStage =
  | 'idle'
  | 'checking'
  | 'available'
  | 'uptodate'
  | 'downloading'
  | 'installing'
  | 'permission'
  | 'done'
  | 'error';

const DISMISS_KEY = 'exflow.update.dismissed';

export async function appVersion(): Promise<string> {
  if (isTauri) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<string>('app_version');
    } catch {
      return __APP_VERSION__;
    }
  }
  return __APP_VERSION__;
}

export async function checkForUpdate(): Promise<UpdateInfo> {
  const current = await appVersion();
  return api.get<UpdateInfo>(`/update/check?current=${encodeURIComponent(current)}`);
}

/** Only Android can install an APK on top of itself. */
export function canSelfUpdate(): boolean {
  if (!isTauri) return false;
  return /Android/i.test(navigator.userAgent);
}

export async function downloadApk(
  info: UpdateInfo,
  onProgress: (received: number, total: number) => void,
): Promise<string> {
  if (!info.url) throw new Error('Rilis ini tidak menyertakan berkas APK');
  const { invoke } = await import('@tauri-apps/api/core');
  const { listen } = await import('@tauri-apps/api/event');
  const unlisten = await listen<{ received: number; total: number }>('update:progress', (event) => {
    onProgress(event.payload.received, event.payload.total);
  });
  try {
    const version = (info.latest ?? 'update').replace(/[^\w.-]/g, '');
    return await invoke<string>('download_update', {
      url: info.url,
      name: `ExFlow-${version}.apk`,
      expected: info.size ?? 0,
    });
  } finally {
    unlisten();
  }
}

export type InstallResult = { started: boolean; needsPermission: boolean };

/** Stop the sidecar before Android replaces files in the app directory. */
export async function prepareUpdate(): Promise<void> {
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('prepare_update');
}

export async function installApk(path: string): Promise<InstallResult> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<InstallResult>('plugin:installer|install_apk', { path });
}

export async function openInstallSettings(): Promise<void> {
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('plugin:installer|open_install_settings');
}

/** The user said "later": keep quiet for this version until tomorrow. */
export function dismissUpdate(version?: string) {
  try {
    localStorage.setItem(
      DISMISS_KEY,
      JSON.stringify({ version: version ?? '', at: Date.now() }),
    );
  } catch {
    /* storage disabled */
  }
}

export function isDismissed(version?: string): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw) as { version: string; at: number };
    const day = 24 * 60 * 60 * 1000;
    return saved.version === (version ?? '') && Date.now() - saved.at < day;
  } catch {
    return false;
  }
}

export function formatSize(size = 0) {
  if (!size) return '';
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

/** Release notes arrive as markdown bullets; keep the readable lines only. */
export function noteLines(notes?: string): string[] {
  if (!notes) return [];
  return notes
    .split('\n')
    .map((line) => line.replace(/^[-*+]\s+/, '').replace(/^#+\s*/, '').replace(/\r/g, '').trim())
    .filter((line) => line.length > 0)
    .slice(0, 6);
}
