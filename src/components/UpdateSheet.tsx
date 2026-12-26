import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Download, Loader2, ShieldCheck } from 'lucide-react';
import { BrandMark } from './Logos';
import { openExternal } from '../lib/api';
import {
  canSelfUpdate,
  downloadApk,
  formatSize,
  installApk,
  noteLines,
  openInstallSettings,
  prepareUpdate,
  type UpdateInfo,
} from '../lib/update';

type Stage = 'available' | 'downloading' | 'permission' | 'installing' | 'error' | 'done';

export function UpdateDialog({
  open,
  info,
  onClose,
  onLater,
}: {
  open: boolean;
  info: UpdateInfo | null;
  onClose: () => void;
  onLater: () => void;
}) {
  const [stage, setStage] = useState<Stage>('available');
  const [received, setReceived] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [asked, setAsked] = useState(false);
  const pathRef = useRef<string>('');

  useEffect(() => {
    if (!open) return;
    setStage('available');
    setReceived(0);
    setError('');
    setAsked(false);
    pathRef.current = '';
  }, [open, info?.latest]);

  useEffect(() => {
    if (open) setTotal(info?.size ?? 0);
  }, [open, info?.size]);

  if (!open || !info?.available) return null;

  const notes = noteLines(info.notes);
  const pct = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0;

  const start = async () => {
    if (!canSelfUpdate()) {
      if (info.url) void openExternal(info.url);
      return;
    }
    setStage('downloading');
    setError('');
    setReceived(0);
    try {
      const path = await downloadApk(info, (got, size) => {
        setReceived(got);
        if (size > 0) setTotal(size);
      });
      pathRef.current = path;
      await install(path);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setStage('error');
    }
  };

  const install = async (path: string) => {
    setStage('installing');
    try {
      await prepareUpdate();
      const result = await installApk(path);
      if (result.needsPermission) {
        setAsked(true);
        setStage('permission');
        return;
      }
      setStage('done');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setStage('error');
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" role="dialog" aria-modal>
      <button
        type="button"
        aria-label="Tutup"
        onClick={stage === 'downloading' || stage === 'installing' ? undefined : onClose}
        className="absolute inset-0 animate-fade bg-black/65 backdrop-blur-[3px]"
      />
      <div className="relative z-10 max-h-[90vh] w-full animate-sheet overflow-y-auto rounded-t-[30px] bg-surface shadow-lift sm:max-w-[430px] sm:rounded-[28px]">
        <div className="relative overflow-hidden px-5 pb-4 pt-6">
          <div
            className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full opacity-70 blur-2xl"
            style={{ background: 'radial-gradient(circle, rgba(255,255,255,.13), transparent 68%)' }}
          />
          <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-hairline sm:hidden" />
          <div className="flex items-center gap-3">
            <div className="relative">
              <BrandMark size={44} />
              <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-ink text-canvas">
                <Download size={11} strokeWidth={2.6} />
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-silver">
                Pembaruan ExFlow
              </p>
              <h2 className="mt-1 text-[19px] font-semibold leading-tight tracking-[-0.02em] text-ink">
                Versi {info.latest} siap dipasang
              </h2>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-[16px] bg-elevated px-3 py-2.5">
            <span className="text-[11.5px] font-medium text-muted">Terpasang</span>
            <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[11px] font-semibold text-ink">
              {info.current}
            </span>
            <ArrowRight size={13} className="text-silver" />
            <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-canvas">
              {info.latest}
            </span>
            <span className="ml-auto text-[11px] text-silver">{formatSize(info.size)}</span>
          </div>
        </div>

        {notes.length > 0 && (
          <div className="px-5 pb-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-silver">Yang baru</p>
            <ul className="mt-2 space-y-1.5">
              {notes.map((line) => (
                <li key={line} className="flex gap-2 text-[12.5px] leading-relaxed text-muted">
                  <Check size={13} className="mt-[3px] shrink-0 text-ink" strokeWidth={2.6} />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {stage === 'downloading' && (
          <div className="px-5 pb-4">
            <div className="flex items-baseline justify-between text-[11.5px]">
              <span className="font-medium text-ink">Mengunduh pembaruan</span>
              <span className="tabular-nums text-silver">
                {formatSize(received)} / {formatSize(total || info.size)}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-elevated">
              <div
                className="h-full rounded-full bg-ink transition-[width] duration-200"
                style={{ width: `${Math.max(pct, 3)}%` }}
              />
            </div>
          </div>
        )}

        {stage === 'permission' && (
          <div className="mx-5 mb-4 rounded-[16px] bg-elevated p-3.5">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
              <ShieldCheck size={13} /> Izinkan pemasangan
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
              Android meminta izin sekali untuk memasang pembaruan dari ExFlow. Aktifkan
              “Izinkan dari sumber ini”, lalu kembali dan tekan Lanjutkan.
            </p>
          </div>
        )}

        {stage === 'installing' && (
          <div className="mx-5 mb-4 flex items-center gap-2.5 rounded-[16px] bg-elevated px-3.5 py-3">
            <Loader2 size={15} className="animate-spin text-ink" />
            <p className="text-[12px] text-muted">Membuka pemasang paket Android…</p>
          </div>
        )}

        {stage === 'done' && (
          <div className="mx-5 mb-4 flex items-center gap-2.5 rounded-[16px] bg-elevated px-3.5 py-3">
            <Check size={15} className="text-success" strokeWidth={2.8} />
            <p className="text-[12px] text-muted">
              Pemasang terbuka. Setujui untuk memperbarui ExFlow tanpa menghapus data.
            </p>
          </div>
        )}

        {stage === 'error' && (
          <div className="mx-5 mb-4 rounded-[16px] bg-elevated px-3.5 py-3">
            <p className="text-[12px] leading-relaxed text-danger">{error}</p>
          </div>
        )}

        <div className="space-y-2 px-5 pb-[max(env(safe-area-inset-bottom),18px)] pt-1">
          {stage === 'available' && (
            <>
              <button
                type="button"
                onClick={start}
                className="flex w-full items-center justify-center gap-2 rounded-[15px] bg-ink py-3.5 text-[14px] font-semibold text-canvas transition active:scale-[0.99]"
              >
                <Download size={15} strokeWidth={2.5} />{' '}
                {canSelfUpdate() ? 'Perbarui sekarang' : 'Unduh APK'}
              
              </button>
              {!canSelfUpdate() && (
                <p className="pb-1 text-center text-[11px] leading-relaxed text-silver">
                  Pemasangan otomatis berjalan di dalam APK Android. Di browser, berkas APK diunduh
                  dulu.
                </p>
              )}
              <button
                type="button"
                onClick={onLater}
                className="w-full rounded-[15px] bg-elevated py-3 text-[13px] font-medium text-muted transition active:scale-[0.99]"
              >
                Update nanti
              </button>
            </>
          )}

          {stage === 'permission' && (
            <>
              <button
                type="button"
                onClick={() => {
                  openInstallSettings().catch(() => undefined);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-[15px] bg-ink py-3.5 text-[14px] font-semibold text-canvas transition active:scale-[0.99]"
              >
                <ShieldCheck size={15} strokeWidth={2.5} /> Buka pengaturan izin
              </button>
              <button
                type="button"
                onClick={() => install(pathRef.current)}
                className="w-full rounded-[15px] bg-elevated py-3 text-[13px] font-medium text-muted transition active:scale-[0.99]"
              >
                {asked ? 'Lanjutkan pemasangan' : 'Coba lagi'}
              </button>
            </>
          )}

          {stage === 'error' && (
            <>
              <button
                type="button"
                onClick={start}
                className="w-full rounded-[15px] bg-ink py-3.5 text-[14px] font-semibold text-canvas transition active:scale-[0.99]"
              >
                Coba lagi
              </button>
              {info.url && (
                <button
                  type="button"
                  onClick={() => void openExternal(info.url!)}
                  className="flex w-full items-center justify-center gap-2 rounded-[15px] bg-elevated py-3 text-[13px] font-medium text-ink transition active:scale-[0.99]"
                >
                  <Download size={14} /> Unduh manual di browser
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-[15px] bg-elevated py-3 text-[13px] font-medium text-muted transition active:scale-[0.99]"
              >
                Tutup
              </button>
            </>
          )}

          {(stage === 'downloading' || stage === 'installing' || stage === 'done') && (
            <button
              type="button"
              disabled={stage === 'downloading' || stage === 'installing'}
              onClick={onClose}
              className="w-full rounded-[15px] bg-elevated py-3 text-[13px] font-medium text-muted transition active:scale-[0.99] disabled:opacity-45"
            >
              {stage === 'downloading' ? 'Mengunduh…' : 'Tutup'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
