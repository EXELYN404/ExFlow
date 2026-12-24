import { useEffect, useState } from 'react';
import { ArrowRight, BadgeCheck, KeyRound, ShieldCheck } from 'lucide-react';
import { BrandMark } from './Logos';
import { api } from '../lib/api';
import { Sheet } from './Ui';

const TOKEN_KEY = 'exflow.license_token';
const CODE_KEY = 'exflow.license_code';
const NAME_KEY = 'exflow.license_name';
const DEVICE_KEY = 'exflow.device_id';

export type LicenseState = { valid: boolean; code: string; plan: string; name: string };

export function deviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing && existing.length >= 8) return existing;
    const fresh = `dev-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-6)}`;
    localStorage.setItem(DEVICE_KEY, fresh);
    return fresh;
  } catch {
    return 'dev-unknown';
  }
}

export const licenseToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? '';
  } catch {
    return '';
  }
};

export const licenseCode = () => {
  try {
    return localStorage.getItem(CODE_KEY) ?? '';
  } catch {
    return '';
  }
};

export const licenseName = () => {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
};

function formatCode(raw: string) {
  const body = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^EXFLOW/, '')
    .slice(0, 12);
  const groups = body.match(/.{1,4}/g) ?? [];
  return `EXFLOW-${groups.join('-')}`.replace(/-$/, '');
}

export function LicenseGate({ onActive }: { onActive: () => void }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const token = licenseToken();
    if (!token) return;
    void api
      .get<{ valid: boolean }>(`/license/check?token=${token}`)
      .then((res) => {
        if (res.valid) onActive();
      })
      .catch(() => undefined);
  }, [onActive]);

  const activate = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post<{ token: string; code: string; name: string }>('/license/activate', {
        code: formatCode(code),
        device_id: deviceId(),
        name: name.trim(),
      });
      localStorage.setItem(TOKEN_KEY, res.token);
      localStorage.setItem(CODE_KEY, res.code);
      localStorage.setItem(NAME_KEY, res.name || name.trim());
      onActive();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Aktivasi gagal');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-y-auto bg-canvas px-5 pb-8 pt-[max(env(safe-area-inset-top),28px)]">
      <div className="mx-auto w-full max-w-[430px]">
        <div className="flex items-center gap-2.5">
          <BrandMark size={36} />
          <div>
            <p className="text-[16px] font-semibold leading-none tracking-[-0.02em] text-ink">ExFlow</p>
            <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.18em] text-silver">
              Vibe Coding Workspace
            </p>
          </div>
        </div>

        <h1 className="mt-8 text-[26px] font-semibold leading-tight tracking-[-0.03em] text-ink">
          Aktivasi lisensi
        </h1>
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
          Satu kode untuk satu perangkat. Setelah aktif, aplikasi bekerja penuh secara offline.
        </p>

        <div className="mt-5 rounded-[22px] bg-surface p-4 shadow-card">
          <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-silver">
            <KeyRound size={11} /> Kode lisensi
          </label>
          <input
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 22))}
            placeholder="EXFLOW-XXXX-XXXX-XXXX"
            autoCapitalize="characters"
            spellCheck={false}
            className="mt-2 w-full rounded-[12px] bg-elevated px-3 py-3 text-center font-mono text-[15px] tracking-[0.12em] text-ink outline-none placeholder:text-silver"
          />

          <label className="mt-3 block text-[10px] font-semibold uppercase tracking-[0.12em] text-silver">
            Nama untuk sertifikat
          </label>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nama lengkap"
            className="mt-1.5 w-full rounded-[12px] bg-elevated px-3 py-2.5 text-[12.5px] text-ink outline-none placeholder:text-silver"
          />

          <button
            type="button"
            disabled={busy || code.replace(/-/g, '').length < 16}
            onClick={() => void activate()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-[12px] bg-ink py-3 text-[13px] font-semibold text-canvas disabled:opacity-35"
          >
            {busy ? 'Memeriksa…' : 'Aktivasi Sekarang'}
            {!busy && <ArrowRight size={14} strokeWidth={2.4} />}
          </button>

          <button
            type="button"
            onClick={() => setHelp(true)}
            className="mt-2.5 w-full text-center text-[11px] font-medium text-muted"
          >
            Belum punya kode? Daftar Kelas
          </button>

          {error && <p className="mt-3 text-[11.5px] leading-relaxed text-danger">{error}</p>}
        </div>

        <div className="mt-4 space-y-2">
          <div className="flex items-start gap-2 rounded-[16px] bg-surface px-3 py-2.5">
            <ShieldCheck size={13} className="mt-0.5 shrink-0 text-success" />
            <p className="text-[11px] leading-relaxed text-muted">
              Kode diikat ke perangkat ini (<span className="font-mono text-[10px]">{deviceId()}</span>) dan
              disimpan lokal, jadi tidak perlu internet setiap kali membuka aplikasi.
            </p>
          </div>
          <div className="flex items-start gap-2 rounded-[16px] bg-surface px-3 py-2.5">
            <BadgeCheck size={13} className="mt-0.5 shrink-0 text-muted" />
            <p className="text-[11px] leading-relaxed text-muted">
              Selesaikan 12 modul Kelas untuk membuka sertifikat kelulusan dengan ID unik.
            </p>
          </div>
        </div>
      </div>

      <Sheet open={help} onClose={() => setHelp(false)} title="Cara mendapat kode" subtitle="Kode dibuat per pembeli.">
        <ol className="space-y-2 text-[12px] leading-relaxed text-muted">
          <li>1. Daftar Kelas Vibe Coding ExFlow dan selesaikan pembayaran.</li>
          <li>2. Admin membuat kode unik untuk perangkat Anda.</li>
          <li>3. Masukkan kode di layar aktivasi, lalu aplikasi terbuka penuh.</li>
        </ol>
        <p className="mt-3 rounded-[12px] bg-elevated px-3 py-2 text-[11px] leading-relaxed text-silver">
          Format kode: EXFLOW-XXXX-XXXX-XXXX. Satu kode hanya bisa dipakai di satu perangkat.
        </p>
      </Sheet>
    </div>
  );
}
