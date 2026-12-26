import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  ChevronDown,
  ExternalLink,
  FileCode2,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Terminal,
  LogIn,
  KeyRound,
  Square,
  SquareTerminal,
} from 'lucide-react';
import { AGENTS, agentMeta } from '../data/agents';
import { isTauri } from '../lib/api';
import { useExFlow } from '../lib/store';
import type { AgentId, AgentMode, ChatMessage, ToolEvent } from '../lib/types';
import { DocumentCard } from '../components/DocumentCard';
import { parseDocuments, type DocSpec } from '../lib/documents';

const DEMO_SPECS: DocSpec[] = [
  { kind: 'pdf', title: 'Laporan Penjualan Maret', blocks: [
    { type: 'heading', text: 'Ringkasan Eksekutif' },
    { type: 'text', text: 'Penjualan naik 18% dibanding Februari dengan total Rp 142.500.000 dari 96 transaksi.' },
    { type: 'heading', text: 'Temuan' },
    { type: 'bullet', text: 'Produk terlaris: Paket Kelas A (34 unit).' },
    { type: 'bullet', text: 'Rata-rata nilai transaksi Rp 1.484.000.' },
  ] },
  { kind: 'xlsx', title: 'Rekap Siswa Kelas', sheets: [
    { name: 'Kelas A', rows: [['No', 'Nama', 'Nilai'], [1, 'Ani', 88], [2, 'Budi', 92]] },
    { name: 'Kelas B', rows: [['No', 'Nama', 'Nilai'], [1, 'Citra', 79], [2, 'Dewi', 85]] },
  ] },
  { kind: 'docx', title: 'Surat Undangan Rapat', blocks: [
    { type: 'heading', text: 'Kepada Yth. Orang Tua Siswa' },
    { type: 'text', text: 'Kami mengundang Bapak/Ibu pada rapat evaluasi belajar tanggal 12 Januari 2027 pukul 09.00 WIB.' },
    { type: 'bullet', text: 'Membawa buku laporan belajar.' },
  ] },
  { kind: 'csv', title: 'Daftar Hadir', sheets: [{ name: 'Hadir', rows: [['No', 'Nama', 'Status'], [1, 'Ani', 'Hadir'], [2, 'Budi', 'Izin']] }] },
];
import { AgentLogo } from '../components/Logos';
import { Segmented, Sheet } from '../components/Ui';
import { ConnectionSheet } from '../components/ConnectionSheet';
import { AgentAuthSheet } from '../components/AgentAuthSheet';
import { SnapshotSheet } from '../components/SnapshotSheet';
import { CopyButton, RichText } from '../components/Code';
import { ModelPill, ModelSelector } from '../components/ModelSelector';

const AGENT_SUGGESTIONS = ['Rapikan struktur folder', 'Ubah desain lebih modern', 'Perbaiki error di console'];
const RESEARCH_SUGGESTIONS = [
  'Cara install Vite + React terbaru',
  'Struktur folder proyek Tauri v2',
  'Bedanya state dan props di React',
];

function ToolList({ tools }: { tools: ToolEvent[] }) {
  if (!tools.length) return null;
  return (
    <ul className="mt-2 space-y-1 bg-white/[0.04] rounded-[10px] p-2">
      {tools.map((tool, index) => (
        <li key={`${tool.path}-${index}`} className="flex items-start gap-1.5">
          <FileCode2
            size={11}
            className={`mt-[2px] shrink-0 ${tool.ok ? 'text-success' : 'text-danger'}`}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-mono text-[10px] text-ink">
              {tool.name} {tool.path}
            </span>
            {tool.detail && (
              <span className="block truncate text-[9.5px] text-silver">{tool.detail}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

const prose = (text: string) => {
  const cleaned = text.replace(/<tool[\s\S]*?<\/tool>/g, '').replace(/<tool[^>]*>[\s\S]*$/g, '').trim();
  if (cleaned) return cleaned;
  return text.includes('<tool') ? 'Menulis file lewat alat agen.' : text;
};

function Avatar({ mode, size = 26 }: { mode: AgentMode; size?: number }) {
  if (mode === 'exelyn') {
    return (
      <span
        className="grid shrink-0 place-items-center rounded-[9px] bg-elevated text-ink shadow-pill"
        style={{ width: size, height: size }}
      >
        <Terminal size={Math.round(size * 0.52)} strokeWidth={2} />
      </span>
    );
  }
  return <AgentLogo agent={agentMeta(mode)} size={size} />;
}

function Bubble({ message, mode }: { message: ChatMessage; mode: AgentMode }) {
  const documents = parseDocuments(message.text ?? '');
  if (message.role === 'system') {
    return (
      <p className="mx-auto max-w-[92%] rounded-full bg-elevated px-3 py-1 text-center text-[10.5px] leading-relaxed text-muted">
        {message.text}
      </p>
    );
  }

  if (message.role === 'user') {
    return (
      <div className="group flex flex-col items-end gap-1">
        <div className="max-w-[86%] select-text whitespace-pre-wrap rounded-[16px] rounded-br-[6px] bg-ink px-3 py-2 text-[12.5px] leading-relaxed text-canvas">
          {message.text}
        </div>
        <CopyButton value={message.text} label="Salin" className="opacity-70 group-hover:opacity-100" />
      </div>
    );
  }

  return (
    <div className="group flex items-start gap-2">
      <Avatar mode={mode} size={26} />
      <div className="min-w-0 max-w-[86%] rounded-[16px] rounded-tl-[6px] bg-surface px-3 py-2 shadow-card">
        <div className="select-text">
          <RichText text={prose(documents.text)} />
        </div>
        {documents.specs.map((spec, index) => (
          <DocumentCard key={`${spec.kind}-${index}`} spec={spec} />
        ))}
        {message.tools && <ToolList tools={message.tools} />}
        {message.sources && message.sources.length > 0 && (
          <div className="mt-2 space-y-1 rounded-[10px] bg-white/[0.04] p-2">
            <p className="flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-silver">
              <Search size={9} /> Sumber
            </p>
            {message.sources.map((source, index) => (
              <a
                key={`${source.url}-${index}`}
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="block truncate text-[10px] text-muted underline decoration-white/20 underline-offset-2 transition hover:text-ink"
              >
                {source.title || source.url}
              </a>
            ))}
          </div>
        )}
        {message.meta && <p className="mt-1.5 font-mono text-[9px] text-silver">{message.meta}</p>}
        <div className="mt-1.5 flex justify-end">
          <CopyButton
            value={prose(documents.text)}
            label="Salin"
            className="opacity-70 group-hover:opacity-100"
          />
        </div>
      </div>
    </div>
  );
}

const modeName = (mode: AgentMode) => (mode === 'exelyn' ? 'Exelyn Research' : agentMeta(mode).name);

export function AgentPage() {
  const {
    modelGroups,
    preferredModel,
    pickModel,
    setAgentModel,
    mode,
    setMode,
    agent,
    session,
    startLogin,
    signOut,
    saveKey,
    loginPending,
    projects,
    selected,
    selectProject,
    messages,
    run,
    streaming,
    running,
    draft,
    setDraft,
    runPrompt,
    stopRun,
    clearChat,
    previewSrc,
    notify,
    agents,
    refreshTree,
  } = useExFlow();

  const [view, setView] = useState<'chat' | 'preview'>('chat');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [authAgent, setAuthAgent] = useState<AgentId | null>(null);
  const [modeOpen, setModeOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);
  const [device, setDevice] = useState<'phone' | 'desktop'>('phone');
  const [reloadKey, setReloadKey] = useState(0);
  const scroller = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, run]);

  const accountKey = Boolean(session && session.mode !== 'free' && session.has_key);
  const current = mode === 'exelyn' ? null : agents.find((item) => item.id === mode) ?? null;

  const entryLabel = () => {
    if (mode === 'exelyn') return session?.nvidia ? 'NVIDIA riset' : 'Riset gratis';
    if (current?.own_key) return `Kunci ${current.name}`;
    if (accountKey) return session?.name || session?.email || 'Akun';
    return `Masuk ${modeName(mode)}`;
  };

  const canSend = !running && draft.trim().length > 0 && (mode === 'exelyn' || Boolean(selected));
  const suggestions = mode === 'exelyn' ? RESEARCH_SUGGESTIONS : AGENT_SUGGESTIONS;

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 px-4 pb-2 pt-3 lg:gap-2.5 lg:px-5 lg:pb-6">
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => setModeOpen(true)}
          className="flex min-w-0 items-center gap-1.5 rounded-full bg-elevated py-1 pl-1 pr-2 transition active:scale-[.98]"
        >
          <Avatar mode={mode} size={22} />
          <span className="truncate text-[11.5px] font-semibold tracking-[-0.01em] text-ink">
            {modeName(mode)}
          </span>
          <ChevronDown size={12} className="shrink-0 text-silver" />
        </button>

        <button
          type="button"
          onClick={() => setProjectOpen(true)}
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-elevated px-2 py-1.5 transition active:scale-[.98]"
        >
          <span className="grid h-4 w-4 shrink-0 place-items-center rounded-[5px] bg-ink text-[8px] font-semibold text-canvas">
            {selected ? selected.name.slice(0, 1).toUpperCase() : '+'}
          </span>
          <span className="min-w-0 flex-1 truncate text-left text-[10.5px] font-medium text-ink">
            {selected ? selected.name : 'Pilih proyek'}
          </span>
          <ChevronDown size={11} className="shrink-0 text-silver" />
        </button>

        <button
          type="button"
          onClick={() => (mode === 'exelyn' ? setSettingsOpen(true) : setAuthAgent(mode))}
          className="flex shrink-0 items-center gap-1 rounded-full bg-elevated py-1.5 pl-2 pr-1.5 transition active:scale-[.98]"
        >
          {current?.own_key || accountKey || (mode === 'exelyn' && session?.nvidia) ? (
            <KeyRound size={11} className="text-silver" />
          ) : (
            <LogIn size={11} className="text-silver" />
          )}
          <span className="max-w-[92px] truncate text-[10px] font-medium text-muted">{entryLabel()}</span>
        </button>

        {mode !== 'exelyn' && selected && (
          <button
            type="button"
            onClick={() => setSnapshotsOpen(true)}
            title="Undo versi proyek"
            className="flex shrink-0 items-center gap-1 rounded-full bg-elevated py-1.5 pl-2 pr-1.5 transition active:scale-[.98]"
          >
            <History size={11} className="text-silver" />
            <span className="text-[10px] font-medium text-muted">Undo</span>
          </button>
        )}
      </div>

      {snapshotsOpen && selected && (
        <SnapshotSheet
          projectId={selected.id}
          projectName={selected.name}
          onClose={() => setSnapshotsOpen(false)}
          onRestored={() => void refreshTree(selected.id)}
        />
      )}

      <Segmented
        className="shrink-0"
        value={view}
        onChange={setView}
        size="sm"
        options={[
          { value: 'chat', label: 'Chat' },
          { value: 'preview', label: 'Live Preview' },
        ]}
      />

      {view === 'chat' ? (
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[18px] bg-surface shadow-card">
          <div className="flex shrink-0 items-center gap-1 px-2.5 py-2">
            <span className="mr-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-silver">Ruang</span>
            <button
              type="button"
              onClick={() => setMode('exelyn')}
              className={`rounded-full px-2.5 py-1 text-[10.5px] font-medium transition ${
                mode === 'exelyn' ? 'bg-ink text-canvas' : 'bg-elevated text-muted hover:text-ink'
              }`}
            >
              Chat
            </button>
            <button
              type="button"
              onClick={() => setMode(agent)}
              className={`rounded-full px-2.5 py-1 text-[10.5px] font-medium transition ${
                mode === 'exelyn' ? 'bg-elevated text-muted hover:text-ink' : 'bg-ink text-canvas'
              }`}
            >
              Agent
            </button>
            <span className="ml-auto min-w-0 truncate text-[9.5px] text-silver">
              {mode === 'exelyn' ? 'Exelyn Research' : `${modeName(mode)}${selected ? ` · ${selected.name}` : ''}`}
            </span>
          </div>
          <div ref={scroller} className="min-h-0 flex-1 space-y-2.5 overflow-y-auto bg-elevated/40 p-3">
            {messages.length === 0 && (
              <div className="grid h-full place-items-center px-4 text-center">
                <div>
                  {mode === 'exelyn' ? (
                    <Terminal size={20} className="mx-auto text-ink" strokeWidth={1.8} />
                  ) : (
                    <SquareTerminal size={18} className="mx-auto text-silver" />
                  )}
                  <p className="mt-2 text-[12px] font-medium text-ink">
                    {mode === 'exelyn' ? 'Tanya apa saja soal kode' : 'Belum ada percakapan'}
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                    {mode === 'exelyn'
                      ? 'Jawaban disertai contoh kode berwarna dan sumber web bila pertanyaannya butuh data terbaru.'
                      : selected
                        ? `Tulis instruksi untuk ${modeName(mode)}. Setiap file ditulis langsung ke disk.`
                        : 'Pilih proyek dulu untuk menulis file.'}
                  </p>
                </div>
              </div>
            )}
            {messages.map((message) => (
              <Bubble key={message.id} message={message} mode={mode} />
            ))}
            {run && !streaming && (
              <div className="flex items-start gap-2">
                <Avatar mode={mode} size={26} />
                <div className="min-w-0 max-w-[86%] rounded-[16px] rounded-tl-[6px] bg-surface px-3 py-2 shadow-card">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink">
                    <Loader2 size={11} className="animate-spin" /> {run.status || 'Bekerja…'}
                  </p>
                  {run.live && (
                    <div className="mt-2 rounded-[12px] bg-elevated/70 px-2.5 py-2">
                      <p className="mb-1 flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-silver">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink" /> Sedang menyusun
                      </p>
                      <pre className="max-h-[168px] overflow-y-auto whitespace-pre-wrap break-words font-mono text-[10.5px] leading-relaxed text-muted">
                        {run.live.length > 1400 ? `…${run.live.slice(-1400)}` : run.live}
                        <span className="ml-0.5 inline-block h-3 w-[2px] animate-pulse bg-ink align-middle" />
                      </pre>
                    </div>
                  )}
                  {run.plan && (
                    <details className="mt-1.5 rounded-[10px] bg-elevated px-2.5 py-1.5">
                      <summary className="cursor-pointer text-[10px] font-medium uppercase tracking-[0.1em] text-silver">
                        Rencana permintaan ini
                      </summary>
                      <p className="mt-1 whitespace-pre-wrap text-[10.5px] leading-relaxed text-muted">{run.plan}</p>
                    </details>
                  )}
                  <ToolList tools={run.tools} />
                </div>
              </div>
            )}
          </div>

          {new URLSearchParams(window.location.search).get('demo') === 'docs' && (
            <div className="space-y-2 px-1 pb-2">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-silver">Demo pratinjau dokumen</p>
              {DEMO_SPECS.map((spec) => (
                <DocumentCard key={spec.kind} spec={spec} />
              ))}
            </div>
          )}

          <div className="bg-surface p-2">
            <div className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void runPrompt(suggestion)}
                  disabled={running || (mode !== 'exelyn' && !selected)}
                  className="shrink-0 rounded-full bg-elevated px-2.5 py-1 text-[10.5px] font-medium text-muted transition active:scale-95 disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
            {mode !== 'exelyn' && (
              <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
                <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-silver">
                  Model
                </span>
                <ModelPill
                  model={
                    modelGroups
                      .flatMap((group) => group.models)
                      .find((item) => item.id === preferredModel) ?? modelGroups[0]?.models[0]
                  }
                  onClick={() => setModelOpen(true)}
                />
              </div>
            )}
            <div className="flex items-end gap-2 rounded-[14px] bg-elevated p-1.5">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void runPrompt();
                  }
                }}
                rows={1}
                placeholder={
                  mode === 'exelyn'
                    ? 'Tanya apa saja soal kode…'
                    : selected
                      ? `Instruksi untuk ${modeName(mode)}…`
                      : 'Pilih proyek dulu'
                }
                className="max-h-24 min-h-[38px] flex-1 resize-none bg-transparent px-2 py-[9px] text-[12.5px] leading-relaxed text-ink outline-none placeholder:text-silver"
              />
              {running ? (
                <button
                  type="button"
                  onClick={stopRun}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-danger text-white transition active:scale-95"
                  aria-label="Hentikan"
                >
                  <Square size={12} fill="currentColor" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void runPrompt()}
                  disabled={!canSend}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-canvas transition active:scale-95 disabled:bg-hairline disabled:text-silver"
                  aria-label="Kirim prompt"
                >
                  <ArrowUp size={15} strokeWidth={2.4} />
                </button>
              )}
            </div>
            <div className="mt-1.5 flex items-center justify-between px-1">
              <p className="text-[9px] leading-relaxed text-silver">
                {mode === 'exelyn'
                  ? 'Jawaban bisa keliru, cek sumbernya.'
                  : 'Enter mengirim · Shift+Enter baris baru'}
              </p>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearChat}
                  className="text-[9px] font-medium text-silver transition hover:text-ink"
                >
                  Bersihkan riwayat
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[18px] bg-surface shadow-card">
          <div className="flex shrink-0 items-center justify-between px-3 py-2">
            <span className="truncate font-mono text-[10px] text-muted">
              {selected ? `${selected.id}/index.html` : 'index.html'}
            </span>
            <div className="flex items-center gap-1">
              <div className="mr-1 flex items-center rounded-full bg-elevated p-0.5">
                {(['phone', 'desktop'] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setDevice(item)}
                    className={`rounded-full px-2 py-0.5 text-[9.5px] font-medium capitalize transition ${
                      device === item ? 'bg-surface text-ink shadow-sm' : 'text-muted'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
              {selected && !isTauri && (
                <a
                  href={previewSrc(selected.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="grid h-6 w-6 place-items-center rounded-full text-muted transition hover:bg-elevated"
                  aria-label="Buka di tab baru"
                >
                  <ExternalLink size={11} />
                </a>
              )}
              <button
                type="button"
                onClick={() => setReloadKey((key) => key + 1)}
                className="grid h-6 w-6 place-items-center rounded-full text-muted transition hover:bg-elevated"
                aria-label="Muat ulang preview"
              >
                <RefreshCw size={11} />
              </button>
            </div>
          </div>
          <div className="grid min-h-0 flex-1 place-items-center bg-elevated/60 p-2">
            {selected ? (
              <iframe
                key={`${selected.id}-${reloadKey}`}
                title="Live preview"
                src={previewSrc(selected.id)}
                sandbox="allow-scripts allow-forms allow-popups allow-same-origin"
                className={`h-full min-h-[320px] w-full rounded-[12px] bg-white transition-all ${
                  device === 'phone' ? 'max-w-[300px]' : ''
                }`}
              />
            ) : (
              <div className="grid h-full w-full place-items-center rounded-[12px] bg-surface text-center">
                <div>
                  <AlertCircle size={18} className="mx-auto text-silver" />
                  <p className="mt-2 text-[11.5px] font-medium text-ink">Belum ada proyek dipilih</p>
                  <p className="mt-0.5 text-[10.5px] text-muted">Preview memuat index.html asli proyek.</p>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <AgentAuthSheet
        agent={authAgent ?? 'kilo'}
        open={authAgent !== null}
        onClose={() => setAuthAgent(null)}
      />

      <ConnectionSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        session={session}
        loginPending={loginPending}
        startLogin={startLogin}
        signOut={signOut}
        saveKey={saveKey}
      />

      <Sheet
        open={modeOpen}
        onClose={() => setModeOpen(false)}
        title="Pilih mode"
        subtitle="Satu asisten riset, tiga agent penulis file."
      >
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('exelyn');
              setModeOpen(false);
            }}
            className={`relative flex w-full items-center gap-3 overflow-hidden rounded-[14px]  px-3 py-2.5 text-left transition ${
              mode === 'exelyn' ? 'bg-white/[0.07]' : 'bg-surface'
            }`}
          >
            <Avatar mode="exelyn" size={30} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-semibold text-ink">Exelyn Research</span>
              <span className="block truncate text-[10.5px] text-muted">
                Tanya jawab kode + pencarian web
              </span>
            </span>
            {mode === 'exelyn' && (
              <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-ink" />
            )}
            {mode === 'exelyn' && <Check size={15} className="text-ink" />}
          </button>

          {AGENTS.map((item) => {
            const state = agents.find((entry) => entry.id === item.id);
            const own = Boolean(state?.own_key);
            return (
              <div
                key={item.id}
                className={`relative flex items-center gap-2 overflow-hidden rounded-[14px]  px-3 py-2.5 ${
                  mode === item.id ? 'bg-white/[0.07]' : 'bg-surface'
                }`}
              >
                {mode === item.id && (
                  <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-ink" />
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMode(item.id);
                    setModeOpen(false);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <AgentLogo agent={item} size={30} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-semibold text-ink">{item.name}</span>
                    <span className="block truncate text-[10.5px] text-muted">
                      {own
                        ? `${state?.key_masked} · ${state?.model}`
                        : accountKey
                          ? `Ikut akun ${session?.name || session?.email || ''}`.trim()
                          : `${item.strength} · rute gratis`}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModeOpen(false);
                    setAuthAgent(item.id);
                  }}
                  className="shrink-0 rounded-full bg-elevated px-2.5 py-1 text-[10px] font-medium text-ink transition active:scale-95"
                >
                  {own ? 'Kelola' : 'Masuk'}
                </button>
              </div>
            );
          })}
        </div>
      </Sheet>

      <ModelSelector
        groups={modelGroups}
        value={preferredModel}
        open={modelOpen}
        onClose={() => setModelOpen(false)}
        onPick={(id) => {
          void pickModel(id);
          if (mode !== 'exelyn') void setAgentModel(mode, id);
        }}
        title={`Model untuk ${modeName(mode)}`}
      />

      <Sheet
        open={projectOpen}
        onClose={() => setProjectOpen(false)}
        title="Pilih proyek"
        subtitle="Agen menulis file ke folder proyek yang dipilih."
      >
        <div className="space-y-1.5">
          {projects.map((project) => (
            <button
              key={project.id}
              type="button"
              onClick={() => {
                selectProject(project.id);
                setProjectOpen(false);
                notify(`Bekerja pada ${project.name}`);
              }}
              className={`relative flex w-full items-center gap-3 overflow-hidden rounded-[14px]  px-3 py-2.5 text-left transition ${
                project.id === selected?.id ? 'bg-white/[0.07]' : 'bg-surface'
              }`}
            >
              <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-ink text-[10px] font-semibold text-canvas">
                {project.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium text-ink">{project.name}</span>
                <span className="block truncate text-[10.5px] text-muted">
                  {project.files} file · {project.owner}
                </span>
              </span>
              {project.id === selected?.id && (
                <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-ink" />
              )}
              {project.id === selected?.id && <Check size={15} className="text-ink" />}
            </button>
          ))}
          {projects.length === 0 && (
            <div className="rounded-[12px] bg-elevated px-3 py-3">
              <p className="text-[11.5px] text-muted">Belum ada proyek di disk.</p>
              <p className="mt-1 flex items-center gap-1 text-[10.5px] text-silver">
                <Plus size={10} /> Buat proyek dari tab Proyek.
              </p>
            </div>
          )}
        </div>
      </Sheet>
    </div>
  );
}
