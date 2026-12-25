import { useEffect, useMemo, useState } from 'react';
import { InvoiceSheet } from '../components/InvoiceSheet';
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileCode2,
  FileText,
  FolderKanban,
  Loader2,
  Plus,
  RotateCcw,
  ScrollText,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { useExFlow } from '../lib/store';
import type { FileResponse, Project, TreeNode } from '../lib/types';
import { FileTree } from '../components/FileTree';
import { CodeBlock, languageFor } from '../components/Code';
import { Field, Segmented, Sheet, inputClass } from '../components/Ui';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

const shortDate = (ms: number) =>
  new Date(ms).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: '2-digit' });

function ProjectCard({
  project,
  selected,
  onSelect,
}: {
  project: Project;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`relative w-full overflow-hidden rounded-[16px] p-3.5 text-left shadow-card transition active:scale-[.995] ${
        selected ? 'bg-white/[0.07]' : 'bg-surface hover:bg-white/[0.04]'
      }`}
    >
      {selected && <span className="absolute inset-y-3 left-0 w-[2.5px] rounded-full bg-ink" />}
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-ink text-[12px] font-semibold text-canvas">
          {initials(project.name)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-ink">{project.name}</p>
            <span className="shrink-0 text-[10px] text-silver">{shortDate(project.updated)}</span>
          </div>
          <p className="truncate text-[11px] text-muted">{project.owner}</p>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pl-[52px]">
        <span className="rounded-full  px-2 py-0.5 text-[10px] font-medium text-muted">
          {project.files} file
        </span>
        <span className="rounded-full  px-2 py-0.5 text-[10px] text-muted">
          {project.runs} run
        </span>
        {project.status === 'done' && (
          <span className="flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-medium text-success">
            <CheckCircle2 size={10} /> Selesai
          </span>
        )}
      </div>
    </button>
  );
}

export function ProjekPage() {
  const [invoiceProject, setInvoiceProject] = useState<Project | null>(null);
  const {
    projects,
    active,
    done,
    loading,
    error,
    selected,
    selectProject,
    tree,
    refreshTree,
    createProject,
    updateStatus,
    deleteProject,
    exportProject,
    notify,
    prdTick,
  } = useExFlow();

  const [filter, setFilter] = useState<'active' | 'done'>('active');
  const [newOpen, setNewOpen] = useState(false);
  const [form, setForm] = useState({ name: '', owner: '', brief: '' });
  const [busy, setBusy] = useState<'export' | 'create' | 'delete' | null>(null);
  const [file, setFile] = useState<FileResponse | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [prd, setPrd] = useState<{ exists: boolean; text: string } | null>(null);
  const [prdBusy, setPrdBusy] = useState(false);
  const [prdOpen, setPrdOpen] = useState(false);

  const list = filter === 'active' ? active : done;

  useEffect(() => {
    setFile(null);
    setPrd(null);
    setPrdOpen(false);
    if (!selected?.id) return;
    let alive = true;
    api
      .get<{ exists: boolean; text: string }>(`/projects/${selected.id}/prd`)
      .then((res) => {
        if (alive) setPrd(res);
      })
      .catch(() => {
        if (alive) setPrd({ exists: false, text: '' });
      });
    return () => {
      alive = false;
    };
  }, [selected?.id, prdTick]);

  const makePrd = async () => {
    if (!selected) return;
    setPrdBusy(true);
    try {
      const res = await api.post<{ exists: boolean; text: string }>(`/projects/${selected.id}/prd`, {
        prompt: selected.brief ?? '',
      });
      setPrd(res);
      setPrdOpen(true);
      notify('Rencana dibuat');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyusun rencana');
    } finally {
      setPrdBusy(false);
    }
  };

  const totals = useMemo(
    () => ({
      files: projects.reduce((sum, project) => sum + project.files, 0),
      runs: projects.reduce((sum, project) => sum + project.runs, 0),
    }),
    [projects],
  );

  const openFile = async (node: TreeNode) => {
    if (!selected || node.type === 'dir') return;
    setFileLoading(true);
    try {
      const res = await api.get<FileResponse>(
        `/projects/${selected.id}/file?path=${encodeURIComponent(node.path)}`,
      );
      setFile(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal membaca file');
      setFile(null);
    } finally {
      setFileLoading(false);
    }
  };

  const submit = async () => {
    if (!form.name.trim()) {
      notify('Nama proyek wajib diisi');
      return;
    }
    setBusy('create');
    const created = await createProject({
      name: form.name.trim(),
      owner: form.owner.trim() || 'Pribadi',
      brief: form.brief.trim(),
    });
    setBusy(null);
    if (created) {
      setNewOpen(false);
      setForm({ name: '', owner: '', brief: '' });
      setFilter('active');
    }
  };

  const remove = async () => {
    if (!selected) return;
    if (!window.confirm(`Hapus "${selected.name}" dari disk? Tindakan ini permanen.`)) return;
    setBusy('delete');
    await deleteProject(selected.id);
    setBusy(null);
  };

  return (
    <div className="space-y-3 px-4 pb-6 pt-3 lg:px-5">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-[9px] bg-ink text-canvas">
            <FolderKanban size={15} strokeWidth={2} />
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-silver">
            Folder nyata
          </span>
        </div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-ink">Proyek</h1>
        <p className="max-w-[46ch] text-[12.5px] leading-relaxed text-muted">
          Setiap proyek adalah folder di perangkat ini. Tidak ada contoh bawaan.
        </p>
      </header>

      <section className="grid grid-cols-3 gap-1.5">
        {[
          { label: 'Proyek', value: String(projects.length) },
          { label: 'File', value: String(totals.files) },
          { label: 'Run agen', value: String(totals.runs) },
        ].map((stat) => (
          <div key={stat.label} className="rounded-[12px] bg-surface shadow-card px-2.5 py-2">
            <p className="text-[9.5px] font-medium uppercase tracking-[0.1em] text-silver">{stat.label}</p>
            <p className="mt-0.5 text-[14px] font-semibold text-ink">{stat.value}</p>
          </div>
        ))}
      </section>

      <div className="flex items-center gap-2">
        <Segmented
          className="flex-1"
          value={filter}
          onChange={setFilter}
          size="sm"
          options={[
            { value: 'active', label: 'Aktif', count: active.length },
            { value: 'done', label: 'Selesai', count: done.length },
          ]}
        />
        <button
          type="button"
          onClick={() => setNewOpen(true)}
          className="flex shrink-0 items-center gap-1 rounded-full bg-ink px-3 py-2 text-[11.5px] font-medium text-canvas transition active:scale-95"
        >
          <Plus size={13} /> Baru
        </button>
      </div>

      {error && (
        <p className="rounded-[12px] bg-danger/10 px-3 py-2 text-[11px] text-danger">
          Engine tidak menjawab: {error}
        </p>
      )}

      {loading ? (
        <div className="grid place-items-center rounded-[16px] bg-surface shadow-card py-10">
          <Loader2 size={16} className="animate-spin text-silver" />
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-[16px] border border-dashed border-white/[0.09] bg-surface/50 px-4 py-8 text-center">
          <FolderKanban size={20} className="mx-auto text-silver" />
          <p className="mt-2 text-[12.5px] font-medium text-ink">
            {filter === 'active' ? 'Belum ada proyek aktif' : 'Belum ada proyek selesai'}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Buat proyek baru untuk memulai folder kerja kosong.
          </p>
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="mt-3 inline-flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-[11px] font-semibold text-canvas transition active:scale-95"
          >
            <Plus size={12} /> Buat proyek
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {list.map((project) => (
            <div key={project.id} className="space-y-1">
              <ProjectCard
                project={project}
                selected={project.id === selected?.id}
                onSelect={() => selectProject(project.id)}
              />
              <button
                type="button"
                onClick={() => setInvoiceProject(project)}
                className="flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-elevated py-1.5 text-[10.5px] font-medium text-muted transition active:scale-[0.99] hover:text-ink"
              >
                <FileText size={11} /> Buat Penawaran / Invoice PDF
              </button>
            </div>
          ))}
        </div>
      )}

      {invoiceProject && (
        <InvoiceSheet projectName={invoiceProject.name} onClose={() => setInvoiceProject(null)} />
      )}

      {selected && (
        <section className="space-y-2.5 rounded-[16px] bg-surface p-3 shadow-card">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-ink">{selected.name}</p>
              <p className="truncate font-mono text-[10px] text-silver">{selected.id}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={async () => {
                  setBusy('export');
                  await exportProject(selected.id);
                  setBusy(null);
                }}
                disabled={busy !== null}
                className="grid h-8 w-8 place-items-center rounded-full  text-muted transition active:scale-95 disabled:opacity-50"
                aria-label="Ekspor zip"
              >
                {busy === 'export' ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              </button>
              <button
                type="button"
                onClick={() => void updateStatus(selected.id, selected.status === 'done' ? 'active' : 'done')}
                className="grid h-8 w-8 place-items-center rounded-full  text-muted transition active:scale-95"
                aria-label={selected.status === 'done' ? 'Buka kembali' : 'Tandai selesai'}
              >
                {selected.status === 'done' ? <RotateCcw size={13} /> : <CheckCircle2 size={13} />}
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={busy !== null}
                className="grid h-8 w-8 place-items-center rounded-full  text-danger transition active:scale-95 disabled:opacity-50"
                aria-label="Hapus proyek"
              >
                {busy === 'delete' ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
              </button>
            </div>
          </div>

          {selected.brief && (
            <p className="rounded-[12px] bg-elevated px-3 py-2 text-[11.5px] leading-relaxed text-muted">
              {selected.brief}
            </p>
          )}

          <div className="rounded-[12px] bg-elevated px-3 py-2.5">
            <div className="flex items-center gap-1.5">
              <ScrollText size={11} className="text-muted" />
              <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-silver">Rencana terakhir</span>
              <button
                type="button"
                onClick={() => void makePrd()}
                disabled={prdBusy}
                className="ml-auto flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-1 text-[10px] font-medium text-ink transition active:scale-95 disabled:opacity-50"
              >
                {prdBusy ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />}
                {prd?.exists ? 'Susun ulang' : 'Susun rencana'}
              </button>
            </div>
            {prd?.exists ? (
              <>
                <p
                  className={`mt-1.5 whitespace-pre-wrap text-[11.5px] leading-relaxed text-muted ${
                    prdOpen ? '' : 'line-clamp-[9]'
                  }`}
                >
                  {prd.text}
                </p>
                <button
                  type="button"
                  onClick={() => setPrdOpen((prev) => !prev)}
                  className="mt-1 text-[10px] font-medium text-silver transition hover:text-ink"
                >
                  {prdOpen ? 'Ringkas' : 'Baca semua'}
                </button>
              </>
            ) : (
              <p className="mt-1.5 text-[11px] leading-relaxed text-silver">
                {prdBusy
                  ? 'Menyusun rencana dari permintaan ini.'
                  : 'Belum ada rencana. Setiap permintaan yang kamu kirim menyusun rencananya sendiri.'}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between px-0.5">
            <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-silver">File</p>
            <button
              type="button"
              onClick={() => void refreshTree(selected.id)}
              className="flex items-center gap-1 text-[10px] font-medium text-muted transition hover:text-ink"
            >
              <RotateCcw size={10} /> Muat ulang
            </button>
          </div>

          <div className="overflow-hidden rounded-[12px] ">
            <FileTree root={tree} selected={file?.path ?? null} onSelect={openFile} />
          </div>

          <div className="rounded-[12px] bg-elevated/60 p-2">
            {fileLoading ? (
              <div className="grid h-[120px] place-items-center">
                <Loader2 size={15} className="animate-spin text-silver" />
              </div>
            ) : file ? (
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 px-1">
                  <FileCode2 size={11} className="text-muted" />
                  <span className="truncate font-mono text-[10px] text-muted">{file.path}</span>
                  <span className="ml-auto shrink-0 text-[9.5px] text-silver">{file.size} B</span>
                </div>
                <CodeBlock
                  code={file.content}
                  language={languageFor(file.path)}
                  label={file.path}
                  maxHeight="260px"
                />
              </div>
            ) : (
              <p className="px-1 py-6 text-center text-[11px] text-muted">
                Pilih file untuk melihat isinya.
              </p>
            )}
          </div>

          <a
            href={`/preview/${selected.id}/index.html`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-full  px-3 py-2 text-[11.5px] font-medium text-ink transition active:scale-[.99]"
          >
            <ArrowUpRight size={12} /> Buka preview
          </a>
        </section>
      )}

      <Sheet
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Proyek baru"
        subtitle="Engine Lyn membuat foldernya langsung di perangkat."
        footer={
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy !== null}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-3 text-[13px] font-medium text-canvas transition active:scale-[.99] disabled:opacity-60"
          >
            {busy === 'create' ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Buat folder proyek
          </button>
        }
      >
        <div className="space-y-3">
          <Field label="Nama proyek">
            <input
              className={inputClass}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Toko Bunga"
            />
          </Field>
          <Field label="Pemilik" hint="opsional">
            <input
              className={inputClass}
              value={form.owner}
              onChange={(event) => setForm({ ...form, owner: event.target.value })}
              placeholder="Pribadi"
            />
          </Field>
          <Field label="Permintaan awal" hint="opsional">
            <textarea
              className={`${inputClass} min-h-[88px] resize-none`}
              value={form.brief}
              onChange={(event) => setForm({ ...form, brief: event.target.value })}
              placeholder="Contoh: wallet kripto tema gelap dengan grafik portofolio dan panel kirim."
            />
          </Field>
          <p className="px-0.5 text-[10.5px] leading-relaxed text-silver">
            Folder dibuat kosong. Struktur file dan rencana ditentukan agen dari permintaanmu.
          </p>
        </div>
      </Sheet>
    </div>
  );
}
