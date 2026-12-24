import { useEffect, useState } from 'react';
import { FolderKanban, GraduationCap, Info, Package, Wand2 } from 'lucide-react';
import { ExFlowProvider, useExFlow } from './lib/store';
import { KelasPage } from './pages/KelasPage';
import { ProjekPage } from './pages/ProjekPage';
import { AgentPage } from './pages/AgentPage';
import { BrandMark } from './components/Logos';
import { Dot, Sheet, Toast } from './components/Ui';

type Tab = 'kelas' | 'proyek' | 'agent';

const TABS: { id: Tab; label: string; icon: typeof GraduationCap }[] = [
  { id: 'kelas', label: 'Kelas', icon: GraduationCap },
  { id: 'proyek', label: 'Proyek', icon: FolderKanban },
  { id: 'agent', label: 'Agent', icon: Wand2 },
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
      <div className="pointer-events-auto flex w-full max-w-[420px] items-center gap-1 rounded-[22px] border border-white/10 glass-nav p-1.5 shadow-pill">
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
  const { active, selected, toast, projects, health } = useExFlow();
  const [tab, setTab] = useState<Tab>(() => {
    const query = new URLSearchParams(window.location.search).get('tab');
    return query === 'proyek' || query === 'agent' ? query : 'kelas';
  });
  const [about, setAbout] = useState(false);
  const wide = useWide();

  useEffect(() => {
    const url = new URL(window.location.href);
    if (tab === 'kelas') url.searchParams.delete('tab');
    else url.searchParams.set('tab', tab);
    window.history.replaceState(null, '', url);
  }, [tab]);

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-canvas">
      <header className="glass-bar z-40 shrink-0 border-b border-white/10 pt-[env(safe-area-inset-top)]">
        <div className="flex h-[58px] items-center gap-3 px-4 lg:px-6">
          <BrandMark size={30} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-none tracking-[-0.02em] text-ink">ExFlow</p>
            <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.18em] text-silver">
              Vibe Coding Workspace
            </p>
          </div>
          <div className="hidden items-center gap-1.5 rounded-full border border-hairline bg-surface px-2.5 py-1 sm:flex">
            <Dot tone={health?.ok ? 'ok' : 'warn'} />
            <span className="text-[10px] font-medium text-muted">
              {health?.ok ? 'Engine aktif' : 'Engine tidak terjangkau'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAbout(true)}
            className="grid h-8 w-8 place-items-center rounded-full border border-hairline bg-surface text-muted transition active:scale-95"
            aria-label="Tentang ExFlow"
          >
            <Info size={14} />
          </button>
        </div>
      </header>

      <main className="relative min-h-0 flex-1">
        {wide ? (
          <div className="grid h-full grid-cols-3 divide-x divide-hairline bg-canvas">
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
          ) : (
            <div className="h-full overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+88px)]">
              {tab === 'kelas' && <KelasPage />}
              {tab === 'proyek' && <ProjekPage />}
            </div>
          )
        )}
      </main>

      {!wide && <TabBar tab={tab} onChange={setTab} badge={active.length} />}
      <Toast message={toast} />

      <Sheet
        open={about}
        onClose={() => setAbout(false)}
        title="Tentang ExFlow"
        subtitle="Satu sumber UI, engine native Lyn, host Rust."
      >
        <div className="space-y-2">
          <div className="rounded-[16px] border border-hairline bg-surface p-3">
            <p className="text-[11px] font-semibold text-ink">UI</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              Vite + React + Tailwind, dirender di dalam Android WebView (Tauri v2). Tidak ada UI native
              terpisah, satu sumber tampilan untuk HP dan layar lebar.
            </p>
          </div>
          <div className="rounded-[16px] border border-hairline bg-surface p-3">
            <p className="text-[11px] font-semibold text-ink">Engine</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              Lyn 1.3 dikompilasi menjadi binary native. Menangani folder proyek nyata, struktur file,
              penyimpanan kunci provider, dan eksekusi alat agen.
            </p>
          </div>
          <div className="rounded-[16px] border border-hairline bg-surface p-3">
            <p className="text-[11px] font-semibold text-ink">Jembatan</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              Rust menjalankan Lyn sebagai sidecar dan meneruskan panggilan UI lewat localhost HTTP
              serta WebSocket. WebView tidak membuka akses filesystem langsung.
            </p>
          </div>
          <div className="flex items-center justify-between rounded-[16px] bg-elevated px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink">
              <Package size={12} /> {projects.length} proyek · {active.length} aktif
            </span>
            <span className="text-[10px] text-silver">
              {selected ? selected.id : 'belum ada folder'}
            </span>
          </div>
        </div>
      </Sheet>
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
