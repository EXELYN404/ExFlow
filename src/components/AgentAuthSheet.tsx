import { useEffect, useState } from 'react';
import { AlertCircle, Check, KeyRound, Loader2, LogOut } from 'lucide-react';
import { Sheet } from './Ui';
import { AgentLogo } from './Logos';
import { agentMeta } from '../data/agents';
import { useExFlow } from '../lib/store';
import type { AgentId } from '../lib/types';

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
  const { agents, session, startLogin, loginPending, saveAgentKey, clearAgentKey, authProviders } =
    useExFlow();
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const meta = agentMeta(agent);
  const state = agents.find((item) => item.id === agent);
  const openRouterReady = authProviders.some((p) => p.id === 'openrouter' && p.configured);
  const accountKey = Boolean(session && session.mode !== 'free' && session.has_key);

  useEffect(() => {
    if (!open) return;
    setKey('');
    setBusy(false);
    setResult(null);
  }, [open, agent]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Masuk ke ${meta.name}`}
      subtitle="Agen menulis file ke folder proyek lewat model yang kamu pilih di sini."
    >
      <div className="space-y-3">
        <div className="flex items-center gap-2.5 rounded-[16px] border border-hairline bg-elevated p-3">
          <AgentLogo agent={meta} size={34} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold text-ink">
              {state?.own_key
                ? `Kunci sendiri · ${providerName(state.provider)}`
                : accountKey
                  ? `Ikut akun · ${providerName(session?.provider ?? '')}`
                  : 'Rute gratis'}
            </p>
            <p className="truncate text-[10.5px] text-muted">
              {state?.own_key
                ? `${state.key_masked} · ${state.model}`
                : accountKey
                  ? `Akun ${session?.name || session?.email || providerName(session?.provider ?? '')} dipakai untuk agen ini`
                  : 'Kuota bersama, bisa habis. Sambungkan akun untuk kuota sendiri.'}
            </p>
          </div>
        </div>

        {state?.own_key && (
          <button
            type="button"
            onClick={async () => {
              await clearAgentKey(agent);
              setResult({ ok: true, message: `${meta.name} kembali memakai akun/rute bersama.` });
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-2 text-[11.5px] font-medium text-ink transition active:scale-[.99]"
          >
            <LogOut size={12} /> Putus kunci {meta.name}
          </button>
        )}

        <div className="space-y-2">
          <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
            Akun provider
          </p>
          <button
            type="button"
            onClick={async () => {
              try {
                await startLogin('openrouter');
              } catch (err) {
                setResult({ ok: false, message: err instanceof Error ? err.message : String(err) });
              }
            }}
            disabled={busy || loginPending !== null || !openRouterReady}
            className="flex w-full items-center gap-2.5 rounded-[14px] border border-hairline bg-surface px-3 py-2.5 text-left transition active:scale-[.99] disabled:opacity-60"
          >
            <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] bg-elevated text-[8px] font-bold tracking-tight text-ink ring-1 ring-hairline">
              OR
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12.5px] font-semibold text-ink">Masuk dengan OpenRouter</span>
              <span className="block text-[10px] text-muted">
                {openRouterReady
                  ? 'OAuth PKCE, satu akun untuk semua agen'
                  : 'Belum dikonfigurasi di engine (GOOGLE/OPENROUTER client).'}
              </span>
            </span>
            {loginPending === 'openrouter' && <Loader2 size={14} className="animate-spin text-muted" />}
          </button>
          {loginPending === 'openrouter' && (
            <p className="flex items-center gap-1.5 rounded-[12px] bg-elevated px-3 py-2 text-[10.5px] text-muted">
              <Loader2 size={11} className="animate-spin" /> Menunggu login selesai di browser.
            </p>
          )}
        </div>

        <div className="space-y-2 rounded-[16px] border border-hairline bg-surface p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink">
            <KeyRound size={12} className="text-silver" /> API key khusus {meta.name}
          </p>
          <input
            type="password"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            placeholder="sk-or-… / AIza… / sk-…"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-[12px] border border-hairline bg-elevated px-3 py-2 font-mono text-[11.5px] text-ink outline-none placeholder:text-silver focus:border-ink/30"
          />
          <p className="text-[9.5px] leading-relaxed text-silver">
            Kunci diuji ke provider sebelum disimpan, lalu hanya dipakai agen ini. Kunci nvapi- khusus
            Exelyn Research dan tidak bisa dipakai di sini.
          </p>
          <button
            type="button"
            disabled={busy || key.trim().length < 8}
            onClick={async () => {
              setBusy(true);
              const res = await saveAgentKey(agent, key.trim());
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
      </div>
    </Sheet>
  );
}
