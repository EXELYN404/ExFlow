import { useEffect, useState } from 'react';
import { History, Loader2, RotateCcw, X } from 'lucide-react';
import { api } from '../lib/api';

type Snapshot = { id: string; created: number };

const when = (ms: number) =>
  ms > 0
    ? new Date(ms).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Versi lama';

export function SnapshotSheet({
  projectId,
  projectName,
  onClose,
  onRestored,
}: {
  projectId: string;
  projectName: string;
  onClose: () => void;
  onRestored: () => void;
}) {
  const [items, setItems] = useState<Snapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.get<{ snapshots: Snapshot[] }>(`/projects/${projectId}/snapshots`);
      setItems([...(data.snapshots ?? [])].sort((a, b) => b.created - a.created));
      setNote('');
    } catch (cause) {
      setNote(cause instanceof Error ? cause.message : 'Gagal membaca versi');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const restore = async (snapshot: Snapshot) => {
    setBusy(snapshot.id);
    setNote('');
    try {
      await api.post(`/projects/${projectId}/snapshot/restore`, { snapshot: snapshot.id });
      onRestored();
      await load();
      setNote(`Proyek dikembalikan ke ${when(snapshot.created)}`);
    } catch (cause) {
      setNote(cause instanceof Error ? cause.message : 'Gagal memulihkan');
    } finally {
      setBusy('');
    }
  };

  const checkpoint = async () => {
    setBusy('new');
    try {
      await api.post(`/projects/${projectId}/snapshot`, {});
      await load();
      setNote('Checkpoint baru tersimpan');
    } catch (cause) {
      setNote(cause instanceof Error ? cause.message : 'Gagal membuat checkpoint');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center">
      <div className="flex max-h-[80vh] w-full max-w-[460px] flex-col overflow-hidden rounded-t-[20px] bg-canvas shadow-2xl sm:rounded-[20px]">
        <div className="flex items-center gap-2 border-b border-hairline px-4 py-3">
          <History size={14} className="text-silver" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold text-ink">Undo Versi</p>
            <p className="truncate text-[10px] text-silver">{projectName}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full bg-elevated p-1.5 text-muted">
            <X size={13} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          <p className="px-1 pb-2 text-[10px] leading-relaxed text-muted">
            ExFlow menyimpan salinan folder proyek sebelum setiap permintaan ke agen. Maksimal sepuluh versi terakhir.
          </p>

          {loading && (
            <div className="grid place-items-center py-8">
              <Loader2 size={14} className="animate-spin text-silver" />
            </div>
          )}

          {!loading && items.length === 0 && (
            <p className="rounded-[12px] bg-surface px-3 py-4 text-center text-[11px] text-muted">
              Belum ada versi tersimpan untuk proyek ini.
            </p>
          )}

          <div className="space-y-1.5">
            {items.map((snapshot, index) => (
              <div key={snapshot.id} className="flex items-center gap-2 rounded-[12px] bg-surface px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-medium text-ink">{when(snapshot.created)}</p>
                  <p className="text-[9.5px] text-silver">{index === 0 ? 'Versi terbaru' : `${index + 1} versi lalu`}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void restore(snapshot)}
                  disabled={Boolean(busy)}
                  className="flex shrink-0 items-center gap-1 rounded-full bg-elevated px-2.5 py-1 text-[10px] font-medium text-ink disabled:opacity-50"
                >
                  {busy === snapshot.id ? <Loader2 size={10} className="animate-spin" /> : <RotateCcw size={10} />}
                  Pulihkan
                </button>
              </div>
            ))}
          </div>

          {note && <p className="mt-2 px-1 text-[10px] text-silver">{note}</p>}
        </div>

        <div className="border-t border-hairline px-3 py-3">
          <button
            type="button"
            onClick={() => void checkpoint()}
            disabled={Boolean(busy)}
            className="flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-elevated py-2 text-[11px] font-semibold text-ink disabled:opacity-50"
          >
            {busy === 'new' ? <Loader2 size={11} className="animate-spin" /> : <History size={11} />}
            Buat checkpoint sekarang
          </button>
        </div>
      </div>
    </div>
  );
}
