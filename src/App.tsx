import { useEffect, useState } from 'react';
import { ArrowUpRight, FolderKanban, GraduationCap, Info, Package, RefreshCw, SquareTerminal, Users } from 'lucide-react';
import { ExFlowProvider, useExFlow } from './lib/store';
import { KelasPage } from './pages/KelasPage';
import { ProjekPage } from './pages/ProjekPage';
import { AgentPage } from './pages/AgentPage';
import { RuangPage } from './pages/RuangPage';
import { BrandMark } from './components/Logos';
import { Sheet, Toast } from './components/Ui';
import { UpdateDialog } from './components/UpdateSheet';
import { LicenseGate, licenseToken } from './components/LicenseGate';
import {
  appVersion,
  canSelfUpdate,
  checkForUpdate,
  dismissUpdate,
  isDismissed,
  type UpdateInfo,
} from './lib/update';

type Tab = 'kelas' | 'proyek' | 'agent' | 'ruang';

const TABS: { id: Tab; label: string; icon: typeof GraduationCap }[] = [
  { id: 'kelas', label: 'Kelas', icon: GraduationCap },
  { id: 'proyek', label: 'Proyek', icon: FolderKanban },
  { id: 'agent', label: 'Agent', icon: SquareTerminal },
  { id: 'ruang', label: 'Ruang', icon: Users },
];

function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const listener = (event: MediaQueryListEvent) => setWide(event.matches);
    query.addEventListener('change', listener);
    return () => query.removeEventListener('change', listener);
  }, []);
  return wide;
}

function TabBar({
  tab,
  onChange,
  badge,
}: {
  tab: Tab;
  onChange: (tab: Tab) => void;
  badge: number;
}) {
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(env(safe-area-inset-bottom),10px)]">
      <div className="pointer-events-auto flex w-full max-w-[420px] items-center gap-1 rounded-[22px] glass-nav p-1.5 shadow-pill">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              aria-current={active}
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-[16px] py-1.5 text-[9.5px] font-medium transition-all duration-200 ${
                active ? 'bg-ink text-canvas' : 'text-muted'
              }`}
            >
              <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
              {item.label}
              {item.id === 'proyek' && badge > 0 && !active && (
                <span className="absolute right-[22%] top-1 h-1.5 w-1.5 rounded-full bg-ink" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function Shell() {
  const [active, setActive] = useState(() => Boolean(licenseToken()));
  const { active: activeProjects, selected, toast, projects, health, notice } = useExFlow();
  const [tab, setTab] = useState<Tab>(() => {
    const query = new URLSearchParams(window.location.search).get('tab');
    return query === 'proyek' || query === 'agent' || query === 'ruang' ? query : 'kelas';
  });
  const [about, setAbout] = useState(false);
  const [version, setVersion] = useState('');
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const wide = useWide();

  useEffect(() => {
    appVersion().then(setVersion).catch(() => setVersion(''));
  }, []);

  const runCheck = async (quiet: boolean) => {
    if (!quiet) setChecking(true);
    try {
      const result = await checkForUpdate();
      setUpdate(result);
      if (result.available && (!quiet || !isDismissed(result.latest))) setUpdateOpen(true);
    } catch (cause) {
      if (!quiet) {
        setUpdate({
          ok: false,
          available: false,
          current: version,
          message: cause instanceof Error ? cause.message : 'Gagal memeriksa pembaruan',
        });
      }
    } finally {
      if (!quiet) setChecking(false);
    }
  };

  useEffect(() => {
    const first = window.setTimeout(() => void runCheck(true), 1800);
    const repeat = window.setInterval(() => void runCheck(true), 30 * 60 * 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(repeat);
    };
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (tab === 'kelas') url.searchParams.delete('tab');
    else url.searchParams.set('tab', tab);
    window.history.replaceState(null, '', url);
  }, [tab]);

  if (!active) {
    return <LicenseGate onActive={() => setActive(true)} />;
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-canvas">
      <header className="glass-bar z-40 shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="flex h-[58px] items-center gap-3 px-4 lg:px-6">
          <BrandMark size={30} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-none tracking-[-0.02em] text-ink">ExFlow</p>
            <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.18em] text-silver">
              Vibe Coding Workspace
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAbout(true)}
            className="relative grid h-8 w-8 place-items-center rounded-full bg-elevated text-muted transition active:scale-95"
            aria-label="Pengaturan ExFlow"
          >
            {update?.available && (
              <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-success" />
            )}
            <Info size={14} />
          </button>
        </div>
      </header>

      {notice.notice && (
        <div className="flex shrink-0 items-start gap-2 border-b border-hairline bg-elevated px-4 py-2">
          <span className="mt-[3px] h-1.5 w-1.5 shrink-0 rounded-full bg-ink" />
          <p className="text-[10.5px] leading-relaxed text-muted">{notice.notice}</p>
        </div>
      )}

      {notice.maintenance && (
        <div className="shrink-0 border-b border-hairline bg-elevated px-4 py-1.5 text-[10.5px] text-warn">
          Mode perawatan aktif. Agen baru bisa dijalankan setelah perawatan selesai.
        </div>
      )}

      {health && !health.ok && (
        <div className="shrink-0 border-b border-hairline bg-elevated px-4 py-1.5 text-[10.5px] text-danger">
          Engine Lyn tidak merespons di 127.0.0.1:12001. Jalankan ulang aplikasi.
        </div>
      )}

      <main className="relative min-h-0 flex-1">
        {wide && tab === 'ruang' ? (
          <div className="h-full overflow-hidden pb-[calc(env(safe-area-inset-bottom)+70px)]">
            <RuangPage />
          </div>
        ) : wide ? (
          <div className="grid h-full grid-cols-3 gap-1 bg-canvas">
            <div className="min-h-0 overflow-y-auto">
              <KelasPage />
            </div>
            <div className="min-h-0 overflow-y-auto">
              <ProjekPage />
            </div>
            <div className="min-h-0 overflow-y-auto">
              <AgentPage />
            </div>
          </div>
        ) : (
          tab === 'agent' ? (
            <div className="h-full overflow-hidden pb-[calc(env(safe-area-inset-bottom)+74px)]">
              <AgentPage />
            </div>
          ) : tab === 'ruang' ? (
            <div className="h-full overflow-hidden pb-[calc(env(safe-area-inset-bottom)+74px)]">
              <RuangPage />
            </div>
          ) : (
            <div className="h-full overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+88px)]">
              {tab === 'kelas' && <KelasPage />}
              {tab === 'proyek' && <ProjekPage />}
            </div>
          )
        )}
      </main>

      <TabBar tab={tab} onChange={setTab} badge={activeProjects.length} />
      <Toast message={toast} />

      <Sheet
        open={about}
        onClose={() => setAbout(false)}
        title="Pengaturan"
        subtitle="Pembaruan aplikasi, versi, dan mesin ExFlow."
      >
        <div className="space-y-2">
          <div className="rounded-[16px] bg-surface shadow-card p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-silver">Versi aplikasi</p>
                <p className="mt-1 text-[15px] font-semibold leading-none text-ink">
                  {version ? `v${version}` : '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void runCheck(false)}
                disabled={checking}
                className="flex items-center gap-1.5 rounded-full bg-elevated px-3 py-2 text-[11.5px] font-medium text-ink transition active:scale-95 disabled:opacity-60"
              >
                <RefreshCw size={12} className={checking ? 'animate-spin' : ''} />
                {checking ? 'Memeriksa…' : 'Periksa'}
              </button>
            </div>

            {update?.available ? (
              <button
                type="button"
                onClick={() => setUpdateOpen(true)}
                className="mt-3 flex w-full items-center gap-3 rounded-[14px] bg-elevated px-3 py-2.5 text-left transition active:scale-[0.99]"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-canvas">
                  <ArrowUpRight size={14} strokeWidth={2.6} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-semibold text-ink">
                    Pembaruan {update.latest} tersedia
                  </span>
                  <span className="mt-0.5 block text-[11px] text-muted">
                    Pasang di dalam aplikasi, data tetap aman.
                  </span>
                </span>
              </button>
            ) : (
              <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
                {update?.message
                  ? update.message
                  : update?.ok
                    ? canSelfUpdate()
                      ? 'Kamu memakai versi terbaru.'
                      : 'Kamu memakai versi terbaru. Pembaruan dipasang di dalam APK Android.'
                    : 'Periksa apakah ada rilis ExFlow terbaru.'}
              </p>
            )}
          </div>
          <div className="rounded-[16px] bg-surface shadow-card p-3">
            <p className="text-[11px] font-semibold text-ink">UI</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              Vite + React + Tailwind, dirender di dalam Android WebView (Tauri v2). Tidak ada UI native
              terpisah, satu sumber tampilan untuk HP dan layar lebar.
            </p>
          </div>
          <div className="rounded-[16px] bg-surface shadow-card p-3">
            <p className="text-[11px] font-semibold text-ink">Engine</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              Lyn 1.3 dikompilasi menjadi binary native. Menangani folder proyek nyata, struktur file,
              penyimpanan kunci provider, dan eksekusi alat agen.
            </p>
          </div>
          <div className="rounded-[16px] bg-surface shadow-card p-3">
            <p className="text-[11px] font-semibold text-ink">Jembatan</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              Rust menjalankan Lyn sebagai sidecar dan meneruskan panggilan UI lewat localhost HTTP
              serta WebSocket. WebView tidak membuka akses filesystem langsung.
            </p>
          </div>
          <div className="flex items-center justify-between rounded-[16px] bg-elevated px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink">
              <Package size={12} /> {projects.length} proyek · {activeProjects.length} aktif
            </span>
            <span className="text-[10px] text-silver">
              {selected ? selected.id : 'belum ada folder'}
            </span>
          </div>
        </div>
      </Sheet>

      <UpdateDialog
        open={updateOpen}
        info={update}
        onClose={() => setUpdateOpen(false)}
        onLater={() => {
          dismissUpdate(update?.latest);
          setUpdateOpen(false);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ExFlowProvider>
      <Shell />
    </ExFlowProvider>
  );
}
