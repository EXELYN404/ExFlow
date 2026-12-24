import { useEffect, useState } from 'react';
import { AlertCircle, Check, ChevronDown, KeyRound, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { Sheet } from './Ui';
import type { Session } from '../lib/types';

type Props = {
  open: boolean;
  onClose: () => void;
  session: Session | null;
  loginPending: string | null;
  startLogin: (provider: string) => Promise<void>;
  signOut: () => Promise<void>;
  saveKey: (key: string) => Promise<{ ok: boolean; message: string }>;
};

const providerLabel = (id: string) =>
  id === 'openrouter' ? 'OpenRouter' : id === 'google' ? 'Google' : id === 'nvidia' ? 'NVIDIA' : id;

export function ConnectionSheet({
  open,
  onClose,
  session,
  loginPending,
  startLogin,
  signOut,
  saveKey,
}: Props) {
  const [showKey, setShowKey] = useState(false);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setKey('');
    setBusy(false);
    setResult(null);
    setShowKey(false);
  }, [open]);

  const connected = Boolean(session && session.mode !== 'free' && session.has_key);
  const name = session?.name || session?.email || (session ? providerLabel(session.provider) : '');
  const signIn = async (provider: string) => {
    try {
      await startLogin(provider);
    } catch (err) {
      setResult({ ok: false, message: err instanceof Error ? err.message : String(err) });
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Koneksi model"
      subtitle="Tanpa setup. Login hanya perlu bila kamu mau kuota lebih besar."
    >
      <div className="space-y-3">
        {session?.mode === 'free' && !connected && (
          <div className="rounded-[16px] border border-success/30 bg-success/[0.08] p-3">
            <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-success">
              <ShieldCheck size={14} /> Siap Digunakan (Mode Gratis Aktif)
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Semua agent bisa langsung dipakai tanpa login. Rute gratis dipilih otomatis dan dicoba
              berurutan, jadi tetap jalan walau satu penyedia sedang penuh.
            </p>
          </div>
        )}

        {session?.nvidia && (
          <div className="flex items-center gap-2 rounded-[14px] border border-hairline bg-surface px-3 py-2">
            <Check size={12} className="shrink-0 text-success" />
            <p className="min-w-0 flex-1 text-[10.5px] leading-relaxed text-muted">
              <span className="font-semibold text-ink">Exelyn Research aktif dengan NVIDIA</span>
              {session.nvidia_model ? ` · ${session.nvidia_model}` : ''} · kunci ini tidak dipakai mode agen.
            </p>
          </div>
        )}

        {connected && (
          <div className="rounded-[16px] border border-hairline bg-elevated p-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-semibold text-canvas">
                {(name || 'A').slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-semibold text-ink">Terhubung sebagai {name}</p>
                <p className="truncate text-[10.5px] text-muted">
                  {session?.email ? `${session.email} · ` : ''}
                  {providerLabel(session?.provider ?? '')} · Kuota Aktif
                </p>
              </div>
              <span className="flex items-center gap-1 rounded-full bg-success/15 px-2 py-1 text-[10px] font-semibold text-success">
                <span className="h-1.5 w-1.5 rounded-full bg-success" /> Live
              </span>
            </div>
            {Boolean(session?.quota_limit) && (
              <p className="mt-2 text-[10.5px] text-muted">
                Pemakaian ${(session!.quota_used / 100).toFixed(2)} dari ${(session!.quota_limit / 100).toFixed(2)}
              </p>
            )}
            <button
              type="button"
              onClick={() => void signOut()}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-2 text-[11.5px] font-medium text-ink transition active:scale-[.99]"
            >
              <LogOut size={12} /> Keluar
            </button>
          </div>
        )}

        <div className="space-y-2">
          <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">Login satu klik</p>

          <button
            type="button"
            onClick={() => void signIn('openrouter')}
            disabled={busy || loginPending !== null}
            className="flex w-full items-center gap-2.5 rounded-[14px] border border-hairline bg-surface px-3 py-2.5 text-left transition active:scale-[.99] disabled:opacity-60"
          >
            <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] bg-elevated text-[8px] font-bold tracking-tight text-ink ring-1 ring-hairline">
              OR
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12.5px] font-semibold text-ink">Hubungkan Akun OpenRouter</span>
              <span className="block text-[10px] text-muted">OAuth PKCE · banyak model gratis</span>
            </span>
            {loginPending === 'openrouter' && <Loader2 size={14} className="animate-spin text-muted" />}
          </button>

          {loginPending && (
            <p className="flex items-center gap-1.5 rounded-[12px] bg-elevated px-3 py-2 text-[10.5px] text-muted">
              <Loader2 size={11} className="animate-spin" /> Menunggu login selesai di browser. Jendela ini
              berubah otomatis.
            </p>
          )}
        </div>

        <div className="rounded-[14px] border border-hairline bg-surface">
          <button
            type="button"
            onClick={() => setShowKey((value) => !value)}
            className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
          >
            <KeyRound size={12} className="shrink-0 text-silver" />
            <span className="flex-1 text-[11px] font-medium text-muted">
              Punya API Key sendiri? Tempel di sini (Opsional)
            </span>
            <ChevronDown
              size={13}
              className={`shrink-0 text-silver transition ${showKey ? 'rotate-180' : ''}`}
            />
          </button>
          {showKey && (
            <div className="space-y-2 border-t border-hairline px-3 py-2.5">
              <input
                type="password"
                value={key}
                onChange={(event) => setKey(event.target.value)}
                placeholder="Tempel API key"
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-[12px] border border-hairline bg-elevated px-3 py-2 font-mono text-[11.5px] text-ink outline-none placeholder:text-silver focus:border-ink/30"
              />
              <p className="text-[9.5px] leading-relaxed text-silver">
                Jenis kunci dikenali otomatis: sk-or-… (OpenRouter), AIza… (Gemini), nvapi-… (NVIDIA).
                Kunci nvapi- hanya dipakai mode Exelyn Research, mode agen tetap memakai kunci sendiri.
              </p>
              <button
                type="button"
                disabled={busy || key.trim().length < 8}
                onClick={async () => {
                  setBusy(true);
                  const res = await saveKey(key.trim());
                  setResult(res);
                  if (res.ok) setKey('');
                  setBusy(false);
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-ink px-3 py-2 text-[11.5px] font-semibold text-canvas transition active:scale-[.99] disabled:opacity-50"
              >
                {busy ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                Simpan & uji
              </button>
            </div>
          )}
        </div>

        {result && (
          <p
            className={`flex items-start gap-1.5 rounded-[12px] px-3 py-2 text-[10.5px] leading-relaxed ${
              result.ok ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
            }`}
          >
            {result.ok ? (
              <Check size={11} className="mt-[2px] shrink-0" />
            ) : (
              <AlertCircle size={11} className="mt-[2px] shrink-0" />
            )}
            {result.message}
          </p>
        )}

        <p className="px-1 text-[9.5px] leading-relaxed text-silver">
          Kunci disimpan oleh engine Lyn di perangkat ini dan tidak pernah ditulis ke kode aplikasi.
        </p>
      </div>
    </Sheet>
  );
}
