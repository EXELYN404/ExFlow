import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Check, ChevronRight, KeyRound, Loader2, RefreshCw, Zap } from 'lucide-react';
import { Sheet } from './Ui';
import { AgentLogo, GitHubMark, GoogleMark } from './Logos';
import { agentMeta } from '../data/agents';
import { useExFlow } from '../lib/store';
import { api, openExternal } from '../lib/api';
import type { AgentId, AgentSession } from '../lib/types';

const providerName = (id: string) =>
  id === 'openrouter'
    ? 'OpenRouter'
    : id === 'gemini'
      ? 'Gemini'
      : id === 'opencode'
        ? 'OpenCode'
        : id === 'nvidia'
          ? 'NVIDIA'
          : id === 'free'
            ? 'rute gratis'
            : id || 'custom';

export function AgentAuthSheet({
  agent,
  open,
  onClose,
}: {
  agent: AgentId;
  open: boolean;
  onClose: () => void;
}) {
  const { session, saveAgentKey, clearAgentKey, refreshAgents, notify } = useExFlow();
  const [state, setState] = useState<AgentSession | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const meta = agentMeta(agent);
  const connected = Boolean(state?.connected);
  const who = state?.account_email || state?.account || meta.name;
  const accountKey = Boolean(session && session.mode !== 'free' && session.has_key);

  const load = useCallback(async () => {
    try {
      setState(await api.get<AgentSession>(`/agents/${agent}/session`));
    } catch {
      /* engine offline: keep the last known state */
    }
  }, [agent]);

  useEffect(() => {
    if (!open) return;
    setShowKey(false);
    setKey('');
    setResult(null);
    setWaiting(false);
    void load();
  }, [open, agent, load]);

  // The login finishes in the browser; the engine stores the token and this poll flips the card.
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => void load(), 3000);
    return () => window.clearInterval(timer);
  }, [open, load]);

  useEffect(() => {
    if (!waiting || !connected) return;
    setWaiting(false);
    void refreshAgents();
    notify(`Terhubung sebagai ${who}`);
  }, [waiting, connected, who, notify, refreshAgents]);

  const startLogin = async () => {
    setBusy(true);
    setResult(null);
    try {
      const res = await api.post<{ mode: 'oauth' | 'page'; url: string; message: string }>(
        `/agents/${agent}/login`,
        {},
      );
      setWaiting(true);
      setResult({ ok: true, message: res.message });
      await openExternal(res.url);
    } catch (err) {
      setResult({ ok: false, message: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await clearAgentKey(agent);
    setResult({ ok: true, message: `${meta.name} kembali memakai rute gratis.` });
    await load();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Masuk ke ${meta.name}`}
      subtitle="Hubungkan akun resmi agar agen menulis file dengan kuota milikmu."
    >
      <div className="space-y-3">
        <div className="flex items-center gap-3 rounded-[16px] border border-[#27272A] bg-[#0B0B0D] p-3">
          <AgentLogo agent={meta} size={42} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate text-[12.5px] font-semibold text-ink">
              {connected ? (
                <>
                  <Check size={12} className="shrink-0 text-success" strokeWidth={3} />
                  <span className="truncate">Terhubung sebagai {who}</span>
                </>
              ) : (
                'Belum tersambung'
              )}
            </p>
            <p className="mt-0.5 truncate text-[10.5px] text-muted">
              {connected
                ? `${providerName(state?.provider ?? '')} · ${state?.model || 'model otomatis'} · ${state?.key_masked ?? ''}`
                : 'Belum tersambung, memakai rute gratis ExFlow.'}
            </p>
          </div>
          {connected && (
            <button
              type="button"
              onClick={logout}
              className="shrink-0 rounded-full border border-[#27272A] px-3 py-1.5 text-[10.5px] font-medium text-muted transition hover:text-ink active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/15"
            >
              Keluar
            </button>
          )}
        </div>

        <div className="rounded-[16px] border border-[#27272A] bg-[#0B0B0D] p-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.07] text-ink">
              <Zap size={12} strokeWidth={2.4} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold text-ink">{meta.login.free.label}</p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{meta.login.free.hint}</p>
            </div>
            {connected ? (
              <button
                type="button"
                onClick={logout}
                className="shrink-0 rounded-full bg-white/[0.07] px-2.5 py-1 text-[10px] font-semibold text-ink transition active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/15"
              >
                Pakai
              </button>
            ) : (
              <span className="shrink-0 rounded-full bg-white/[0.07] px-2.5 py-1 text-[10px] font-semibold text-ink">
                Bawaan
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={startLogin}
          disabled={busy}
          className="flex w-full items-center gap-3 rounded-[16px] border border-[#27272A] bg-[#0B0B0D] p-3 text-left transition hover:bg-white/[0.03] active:scale-[0.995] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/15"
        >
          <AgentLogo agent={meta} size={34} />
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] font-semibold text-ink">{meta.login.label}</span>
            <span className="mt-0.5 block truncate text-[10px] text-muted">{meta.login.hint}</span>
          </span>
          {meta.login.methods.length > 0 && (
            <span className="flex shrink-0 items-center gap-1.5">
              {meta.login.methods.includes('google') && <GoogleMark size={16} />}
              {meta.login.methods.includes('github') && <GitHubMark size={16} />}
            </span>
          )}
          {busy ? (
            <Loader2 size={14} className="shrink-0 animate-spin text-muted" />
          ) : (
            <ChevronRight size={14} className="shrink-0 text-silver" />
          )}
        </button>

        {waiting && !connected && (
          <div className="flex items-start gap-2 rounded-[14px] border border-[#27272A] bg-[#0B0B0D] px-3 py-2.5">
            <Loader2 size={12} className="mt-[2px] animate-spin text-muted" />
            <div className="min-w-0 flex-1">
              <p className="text-[10.5px] leading-relaxed text-muted">
                Menunggu login selesai di browser. Aplikasi memeriksa sesi tiap 3 detik dan menutup
                sendiri begitu akun terdeteksi.
              </p>
              <button
                type="button"
                onClick={() => void openExternal(meta.login.page)}
                className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/15"
              >
                <RefreshCw size={10} /> Buka ulang halaman login
              </button>
            </div>
          </div>
        )}

        {result && (
          <p
            className={`flex items-start gap-1.5 rounded-[12px] px-3 py-2 text-[10.5px] leading-relaxed ${
              result.ok ? 'bg-white/[0.06] text-muted' : 'bg-danger/10 text-danger'
            }`}
          >
            {result.ok ? (
              <Check size={11} className="mt-[2px] shrink-0 text-success" />
            ) : (
              <AlertCircle size={11} className="mt-[2px] shrink-0" />
            )}
            {result.message}
          </p>
        )}

        {accountKey && !connected && (
          <p className="px-1 text-[10px] leading-relaxed text-silver">
            Akun {providerName(session?.provider ?? '')} aktif dipakai bersama. Login di atas hanya untuk
            memberi {meta.name} kuota terpisah.
          </p>
        )}

        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowKey((value) => !value)}
            className="flex items-center gap-1.5 text-[10.5px] font-medium text-silver transition hover:text-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/15"
          >
            <KeyRound size={11} />
            {showKey ? 'Sembunyikan API Key manual' : 'Atau gunakan API Key manual (Opsional)'}
          </button>

          {showKey && (
            <div className="mt-2 space-y-2 rounded-[16px] border border-[#27272A] bg-[#0B0B0D] p-3">
              <input
                type="password"
                value={key}
                onChange={(event) => setKey(event.target.value)}
                placeholder="sk-or-… / AIza… / sk-…"
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-[12px] bg-elevated px-3 py-2 font-mono text-[11.5px] text-ink outline-none placeholder:text-silver transition focus:bg-white/[0.09]"
              />
              <p className="text-[9.5px] leading-relaxed text-silver">
                Kunci diuji ke provider sebelum disimpan, lalu hanya dipakai {meta.name}. Kunci nvapi-
                khusus Exelyn Research dan tidak bisa dipakai di sini.
              </p>
              <button
                type="button"
                disabled={busy || key.trim().length < 8}
                onClick={async () => {
                  setBusy(true);
                  const res = await saveAgentKey(agent, key.trim());
                  setResult(res);
                  if (res.ok) {
                    setKey('');
                    await load();
                  }
                  setBusy(false);
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-ink px-3 py-2 text-[11.5px] font-semibold text-canvas transition active:scale-[.99] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/15"
              >
                {busy ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                Simpan & uji
              </button>
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}
