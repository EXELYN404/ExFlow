import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  AtSign,
  Bot,
  Brain,
  Check,
  ChevronDown,
  Copy,
  DoorOpen,
  Hash,
  Lock,
  Radio,
  QrCode,
  RefreshCw,
  Users,
  X,
  Clock,
} from 'lucide-react';
import { api, getHostBase, isTauri, lanAddress, localApi, setHostBase } from '../lib/api';
import { cloudEnabled, collectProjectFiles, publishSite } from '../lib/cloud';
import { DocumentCard } from '../components/DocumentCard';
import { parseDocuments } from '../lib/documents';
import { useExFlow } from '../lib/store';
import { FreeBadge, ModelSelector } from '../components/ModelSelector';
import { CodeViewer, TaskBoard } from '../components/RoomPanels';
import { RichText } from '../components/Code';
import { QRCodeSVG } from 'qrcode.react';
import { Segmented, Sheet } from '../components/Ui';
import { AgentLogo } from '../components/Logos';
import { AGENTS } from '../data/agents';
import type { AgentId } from '../lib/types';

type Role = 'owner' | 'member' | 'viewer';

type Member = {
  id: string;
  user_id: string;
  name: string;
  role: Role;
  online: boolean;
  preferred_model?: string;
};

type ToolCall = { kind?: string; name: string; path: string; ok: boolean; detail?: string; text?: string };

type RoomMessage = {
  id: string;
  sender_type: 'human' | 'agent' | 'system';
  user_id: string;
  user_name: string;
  agent?: string;
  agent_model?: string;
  model_label?: string;
  is_free_model?: boolean;
  content: string;
  prompt?: string;
  thinking_log?: string;
  live?: string;
  tool_calls?: ToolCall[];
  status: 'queued' | 'streaming' | 'done' | 'error' | 'cancelled' | 'interrupted';
  resumed_by?: string;
  created_at: number;
};

type RoomLock = { file_path: string; locked_by_agent: string; locked_by_user: string; expires_at: number };

type RoomPayload = {
  room: { id: string; project_id: string; name: string; invite_code: string; mode: string; status: string };
  me: Member;
  members: Member[];
  messages: RoomMessage[];
  locks: RoomLock[];
  queue: { status: string; message_id?: string; executor_name?: string; executor_mode?: string }[];
  public_url: string;
};

type Identity = { id: string; name: string };

const IDENTITY_KEY = 'exflow.room_identity';
const ROOM_KEY = 'exflow.room_id';

function loadIdentity(): Identity | null {
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Identity;
    return parsed?.id && parsed?.name ? parsed : null;
  } catch {
    return null;
  }
}

function saveIdentity(identity: Identity) {
  try {
    localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
  } catch {
    /* storage full */
  }
}

const newUserId = () =>
  `u_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

const timeOf = (ms: number) =>
  new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

function AgentBubble({
  message,
  writable,
  onResume,
  executor,
}: {
  message: RoomMessage;
  writable: boolean;
  onResume: (message: RoomMessage) => void;
  executor?: string;
}) {
  const [open, setOpen] = useState(false);
  const documents = parseDocuments(message.content ?? '');
  const tools = (message.tool_calls ?? []).filter((tool) => Boolean(tool.name));
  const plan = (message.tool_calls ?? []).find((tool) => tool.kind === 'prd')?.text ?? '';
  const busy = message.status === 'streaming' || message.status === 'queued';

  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-elevated text-ink">
        <Bot size={13} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-silver">
          <span className="font-semibold text-ink">{message.model_label || message.agent || 'Agent'}</span>
          {message.is_free_model && <FreeBadge small />}
          <span>· dipicu {message.user_name}</span>
          {executor && <span>· dijalankan {executor}</span>}
          {message.resumed_by && <span>· dilanjutkan {message.resumed_by}</span>}
          <span>· {timeOf(message.created_at)}</span>
        </div>

        {message.prompt && (
          <p className="mt-1 rounded-[10px] bg-elevated px-2.5 py-1.5 text-[10.5px] leading-relaxed text-muted">
            {message.prompt}
          </p>
        )}

        <div className="mt-1.5 rounded-[14px] bg-surface px-3 py-2.5">
          {message.content ? (
            <div className="text-[12.5px] leading-relaxed text-ink">
              <RichText text={documents.text} />
              {!documents.text && !documents.specs.length && (
                <p className="text-[12px] text-muted">
                  {message.status === 'error'
                    ? 'Berhenti sebelum menulis balasan.'
                    : message.status === 'interrupted'
                      ? 'Berhenti sebelum menulis hasil.'
                      : message.status === 'cancelled'
                        ? 'Dihentikan sebelum menulis hasil.'
                        : 'Menulis file lewat alat agen.'}
                </p>
              )}
              {documents.specs.map((spec, index) => (
                <DocumentCard key={`${spec.kind}-${index}`} spec={spec} />
              ))}
            </div>
          ) : (
            <p className="text-[12px] text-muted">
              {message.status === 'queued'
                ? 'Menunggu giliran…'
                : message.status === 'interrupted'
                  ? 'Belum ada hasil.'
                  : message.status === 'cancelled'
                    ? 'Dihentikan sebelum menulis hasil.'
                    : 'Menulis…'}
            </p>
          )}

          {busy && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[10px] text-silver">
              <span className="h-1.5 w-1.5 animate-pulseSoft rounded-full bg-warn" />
              {message.thinking_log || 'Bekerja'}
            </p>
          )}

          {busy && message.live && (
            <pre className="mt-1.5 max-h-[132px] overflow-y-auto whitespace-pre-wrap break-words rounded-[10px] bg-elevated/70 px-2 py-1.5 font-mono text-[10px] leading-relaxed text-muted">
              {message.live.length > 900 ? `…${message.live.slice(-900)}` : message.live}
            </pre>
          )}

          {!busy && (message.status === 'cancelled' || message.status === 'error') && message.thinking_log && (
            <p className="mt-1.5 text-[10.5px] text-muted">{message.thinking_log}</p>
          )}

          {!busy && message.thinking_log && message.status !== 'cancelled' && message.status !== 'error' && (
            <div className="mt-1.5">
              <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className="flex items-center gap-1 text-[10px] font-medium text-silver"
              >
                <ChevronDown
                  size={11}
                  className={`transition ${open ? 'rotate-180' : ''}`}
                />
                Proses berpikir
              </button>
              {open && (
                <p className="mt-1 whitespace-pre-wrap rounded-[10px] bg-elevated px-2.5 py-2 text-[10.5px] leading-relaxed text-muted">
                  {message.thinking_log}
                </p>
              )}
            </div>
          )}

          {message.status === 'interrupted' && (
            <div className="mt-2 flex items-center gap-2 border-t border-hairline pt-2">
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-warn/10 px-2 py-0.5 text-[9.5px] font-medium text-warn">
                <Clock size={10} /> Terputus
              </span>
              <span className="min-w-0 flex-1 truncate text-[10px] text-muted">
                {message.thinking_log || 'Pemanggil berhenti di tengah jalan.'}
              </span>
              {writable && (
                <button
                  type="button"
                  onClick={() => onResume(message)}
                  className="shrink-0 rounded-full bg-ink px-2.5 py-1 text-[10px] font-semibold text-canvas transition active:scale-95"
                >
                  Lanjutkan
                </button>
              )}
            </div>
          )}

          {plan && (
            <details className="mt-2 border-t border-hairline pt-1.5">
              <summary className="cursor-pointer text-[10px] font-medium uppercase tracking-[0.1em] text-silver">
                Rencana permintaan ini
              </summary>
              <p className="mt-1 whitespace-pre-wrap text-[10.5px] leading-relaxed text-muted">{plan}</p>
            </details>
          )}

          {tools.length > 0 && (
            <div className="mt-2 space-y-1 border-t border-hairline pt-1.5">
              {tools.slice(-6).map((tool, index) => (
                <p key={`${tool.path}-${index}`} className="flex items-center gap-1.5 text-[10px] text-muted">
                  <span className={tool.ok ? 'text-success' : 'text-danger'}>
                    {tool.ok ? <Check size={10} /> : '×'}
                  </span>
                  <span className="font-mono text-[9.5px] text-silver">{tool.name}</span>
                  <span className="truncate font-mono text-[9.5px]">{tool.path}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function RuangPage() {
  const { projects, selected, modelGroups, preferredModel, pickModel } = useExFlow();
  const [identity, setIdentity] = useState<Identity | null>(loadIdentity);
  const [hostBase, setHostBaseState] = useState(() => getHostBase());
  const [hostDraft, setHostDraft] = useState(() => {
    const host = new URLSearchParams(window.location.search).get('host')?.trim();
    return host || getHostBase();
  });
  const [nameDraft, setNameDraft] = useState('');
  const [roomId, setRoomId] = useState<string>(() => localStorage.getItem(ROOM_KEY) || '');
  const [data, setData] = useState<RoomPayload | null>(null);
  const [error, setError] = useState('');
  const [code, setCode] = useState(() => {
    const room = new URLSearchParams(window.location.search).get('room')?.trim();
    return room ? room.toUpperCase() : '';
  });
  const [mode, setMode] = useState<'lan' | 'tunnel'>('lan');
  const [projectId, setProjectId] = useState(selected?.id ?? '');
  const [projectOpen, setProjectOpen] = useState(false);
  const [lan, setLan] = useState('');
  const [roomName, setRoomName] = useState('');
  const [text, setText] = useState('');
  const [mention, setMention] = useState<AgentId | null>(null);
  const [agent, setAgent] = useState<AgentId>('kilo');
  const [agentOpen, setAgentOpen] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const [modelOpen, setModelOpen] = useState(false);
  const [pane, setPane] = useState<'chat' | 'team' | 'live'>('chat');
  const [right, setRight] = useState<'preview' | 'code' | 'tasks'>('preview');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const [qrOpen, setQrOpen] = useState(false);
  const scroller = useRef<HTMLDivElement | null>(null);

  const target = projects.find((project) => project.id === projectId) ?? selected ?? projects[0] ?? null;
  // Android builds have no cloudflared binary, so the tunnel switch would lie.
  const canTunnel = !/Android/i.test(navigator.userAgent);

  useEffect(() => {
    if (!projectId && target) setProjectId(target.id);
  }, [projectId, target]);

  useEffect(() => {
    if (!isTauri) return;
    let live = true;
    void lanAddress().then((value) => {
      if (live) setLan(value);
    });
    return () => {
      live = false;
    };
  }, []);
  const [previewError, setPreviewError] = useState('');
  const [published, setPublished] = useState('');
  const previewRef = useRef<HTMLIFrameElement>(null);
  const [previewDoc, setPreviewDoc] = useState('');

  // The engine serves the preview from another origin inside the APK, so the app
  // loads the HTML itself and injects a reporter before rendering it inline.
  useEffect(() => {
    if (right !== 'preview' || !data?.room.project_id) return;
    let cancelled = false;
    // The project lives on the host, so its preview is served from there.
    const origin = getHostBase() || (isTauri ? 'http://127.0.0.1:12001' : '');
    const base = `${origin}/preview/${data.room.project_id}/index.html`;
    const baseTag = `<base href="${origin}/preview/${data.room.project_id}/">`;
    void fetch(base)
      .then((res) => res.text())
      .then((html) => {
        if (cancelled) return;
        const reporter = `<script>
(function () {
  var send = function (kind, message) {
    try { parent.postMessage({ exflow: 'preview-error', kind: kind, message: String(message).slice(0, 600) }, '*'); } catch (e) {}
  };
  window.onerror = function (m, f, l) { send('error', m + ' @ ' + f + ':' + l); };
  window.addEventListener('unhandledrejection', function (e) { send('promise', e.reason); });
  var original = console.error;
  console.error = function () { send('console', Array.prototype.join.call(arguments, ' ')); original.apply(console, arguments); };
})();
</script>`;
        const injected = baseTag + reporter;
        setPreviewDoc(html.includes('</head>') ? html.replace('</head>', injected + '</head>') : injected + html);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [right, data?.room.project_id, hostBase]);

  useEffect(() => {
    if (right !== 'preview') return;
    const onMessage = (event: MessageEvent) => {
      const payload = event.data as { exflow?: string; message?: string } | null;
      if (payload?.exflow === 'preview-error' && payload.message) setPreviewError(payload.message);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [right, data?.room.project_id, hostBase]);

  const [memory, setMemory] = useState<{ context: string; memory: string } | null>(null);

  useEffect(() => {
    if (!data || !identity) return;
    let alive = true;
    api
      .get<{ context: string; memory: string }>(`/rooms/${data.room.id}/context?user_id=${identity.id}`)
      .then((res) => {
        if (alive) setMemory(res);
      })
      .catch(() => {
        if (alive) setMemory(null);
      });
    return () => {
      alive = false;
    };
  }, [data?.room.id, identity, data?.messages.length]);

  const running = data?.messages.find((m) => m.status === 'streaming' || m.status === 'queued') ?? null;

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running?.id]);

  const elapsed = (from: number) => {
    const total = Math.max(0, Math.floor((clock - from) / 1000));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  };

  const current = useMemo(
    () => modelGroups.flatMap((group) => group.models).find((item) => item.id === preferredModel) ?? modelGroups[0]?.models[0],
    [modelGroups, preferredModel],
  );

  const load = useCallback(async () => {
    if (!roomId || !identity) return;
    try {
      const res = await api.get<RoomPayload>(`/rooms/${roomId}?user_id=${identity.id}&since=0`);
      if (!res?.room?.id || !res?.me?.id) {
        localStorage.removeItem(ROOM_KEY);
        setRoomId('');
        setData(null);
        setError('Room tidak ada lagi di perangkat ini');
        return;
      }
      setData(res);
      setError('');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Room tidak bisa dimuat';
      if (/bukan anggota/i.test(message)) {
        localStorage.removeItem(ROOM_KEY);
        setRoomId('');
        setData(null);
      }
      setError(message);
    }
  }, [roomId, identity]);

  // Sequential polling: the engine answers one request at a time, and an agent
  // run holds that slot, so overlapping timers would queue up behind it.
  useEffect(() => {
    if (!roomId || !identity) return;
    let cancelled = false;
    let timer = 0;
    const tick = async () => {
      await load();
      if (cancelled) return;
      timer = window.setTimeout(tick, document.hidden ? 5000 : 1200);
    };
    void tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [roomId, identity, load]);

  useEffect(() => {
    if (pane !== 'chat') return;
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [data?.messages.length, pane]);

  const join = async (invite: string) => {
    if (!identity) return;
    setBusy(true);
    setError('');
    const previousHost = getHostBase();
    const host = setHostBase(hostDraft);
    setHostBaseState(host);
    try {
      const res = await api.post<RoomPayload>('/rooms/join', {
        invite_code: invite.trim(),
        user_id: identity.id,
        user_name: identity.name,
      });
      localStorage.setItem(ROOM_KEY, res.room.id);
      setRoomId(res.room.id);
      setData(res);
    } catch (cause) {
      setHostBase(previousHost);
      setHostBaseState(previousHost);
      setError(cause instanceof Error ? cause.message : 'Gagal bergabung');
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    if (!identity) return;
    const project = projectId || target?.id || '';
    if (!project) {
      setError('Pilih proyek dulu sebelum membuat room');
      return;
    }
    setBusy(true);
    setError('');
    setHostBase('');
    setHostBaseState('');
    try {
      const res = await api.post<RoomPayload>('/rooms', {
        project_id: project,
        name: roomName,
        user_id: identity.id,
        user_name: identity.name,
        mode: canTunnel ? mode : 'lan',
      });
      if (!res?.room?.id) throw new Error('Engine tidak mengembalikan room');
      localStorage.setItem(ROOM_KEY, res.room.id);
      setRoomId(res.room.id);
      setData(res);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal membuat room');
    } finally {
      setBusy(false);
    }
  };

  // A room that lives on another device runs its turns here, with this
  // device's model and key, and writes back through the host.
  const runHere = (roomId: string, messageId: string, agentId: string, modelId: string) => {
    const host = getHostBase();
    if (!host || !identity) return false;
    void localApi
      .post('/rooms/exec', {
        host,
        room_id: roomId,
        user_id: identity.id,
        user_name: identity.name,
        message_id: messageId,
        agent: agentId,
        model_id: modelId,
      })
      .catch(() => {
        /* the host marks the run interrupted when the lease expires */
      });
    return true;
  };

  const send = async () => {
    if (!identity || !data || !text.trim() || busy) return;
    if (mention && running) {
      setError('Agen lain sedang bekerja di room ini. Tunggu sampai selesai, lalu panggil lagi.');
      return;
    }
    const body = { user_id: identity.id, text: text.trim(), model_id: preferredModel, agent: mention ?? agent };
    setBusy(true);
    const draft = text;
    setText('');
    try {
      if (mention) {
        const device = !!getHostBase();
        const created = await api.post<{ message?: { id?: string } }>(`/rooms/${data.room.id}/agent`, {
          ...body,
          executor: device ? 'device' : 'host',
        });
        if (device && created?.message?.id) runHere(data.room.id, created.message.id, body.agent, body.model_id);
        setMention(null);
      } else {
        await api.post(`/rooms/${data.room.id}/message`, { user_id: identity.id, text: body.text });
      }
      await load();
    } catch (cause) {
      setText(draft);
      setError(cause instanceof Error ? cause.message : 'Pesan gagal dikirim');
    } finally {
      setBusy(false);
    }
  };

  const resumeRun = async (message: RoomMessage) => {
    if (!identity || !data) return;
    try {
      await api.post(`/rooms/${data.room.id}/resume`, { user_id: identity.id, message_id: message.id });
      runHere(data.room.id, message.id, message.agent ?? agent, message.agent_model ?? preferredModel);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal melanjutkan pekerjaan');
    }
  };

  const cancelRun = async () => {
    if (!identity || !data) return;
    try {
      await api.post(`/rooms/${data.room.id}/cancel`, { user_id: identity.id });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menghentikan agen');
    }
  };

  const setRole = async (memberId: string, role: Role) => {
    if (!identity || !data) return;
    try {
      const res = await api.post<RoomPayload>(`/rooms/${data.room.id}/role`, {
        user_id: identity.id,
        member_id: memberId,
        role,
      });
      setData(res);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Peran gagal diubah');
    }
  };

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(''), 1500);
    } catch {
      setError('Salin manual: ' + value);
    }
  };

  if (!identity) {
    return (
      <div className="mx-auto w-full max-w-[420px] px-4 pb-28 pt-6">
        <div className="rounded-[22px] bg-surface p-5 shadow-card">
          <p className="text-[15px] font-semibold text-ink">Nama tampilan</p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            Nama ini terlihat oleh tim di room. Tidak perlu akun, cukup nama.
          </p>
          <input
            value={nameDraft}
            onChange={(event) => setNameDraft(event.target.value)}
            placeholder="Misal: Ana"
            className="mt-3 w-full rounded-[12px] bg-elevated px-3 py-2.5 text-[13px] text-ink outline-none placeholder:text-silver"
          />
          <button
            type="button"
            onClick={() => {
              const name = nameDraft.trim();
              if (name.length < 2) return;
              const next = { id: newUserId(), name };
              saveIdentity(next);
              setIdentity(next);
            }}
            className="mt-3 w-full rounded-[12px] bg-ink py-2.5 text-[12.5px] font-semibold text-canvas active:scale-[0.99]"
          >
            Lanjut
          </button>
        </div>
      </div>
    );
  }

  if (!roomId || !data) {
    return (
      <div className="mx-auto w-full max-w-[460px] px-4 pb-28 pt-5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-silver">Ruang kolaborasi</p>
        <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-ink">Kerja bareng tim</h1>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">
          Satu workspace, satu antrean agen. Host menjalankan room, anggota lain masuk dengan kode undangan.
        </p>

        <div className="mt-4 rounded-[20px] bg-surface p-4 shadow-card">
          <p className="text-[12.5px] font-semibold text-ink">Buat room (host)</p>
          <label className="mt-2 block text-[10px] font-semibold uppercase tracking-[0.1em] text-silver">
            Proyek
          </label>
          <button
            type="button"
            onClick={() => setProjectOpen(true)}
            className="mt-1 flex w-full items-center gap-2 rounded-[12px] bg-elevated px-3 py-2.5 text-left active:scale-[0.995]"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] text-ink">{target?.name ?? 'Belum ada proyek'}</span>
              {target && (
                <span className="mt-0.5 block truncate text-[10px] text-silver">
                  {target.stack} · {target.files} file · {target.status === 'done' ? 'selesai' : 'aktif'}
                </span>
              )}
            </span>
            <ChevronDown size={13} className="shrink-0 text-muted" />
          </button>

          <label className="mt-2.5 block text-[10px] font-semibold uppercase tracking-[0.1em] text-silver">
            Nama room
          </label>
          <input
            value={roomName}
            onChange={(event) => setRoomName(event.target.value)}
            placeholder="Toko Sepatu Sprint"
            className="mt-1 w-full rounded-[12px] bg-elevated px-3 py-2.5 text-[12.5px] text-ink outline-none placeholder:text-silver"
          />

          {canTunnel ? (
            <div className="mt-3">
              <Segmented
                value={mode}
                onChange={(next) => setMode(next)}
                options={[
                  { value: 'lan', label: 'LAN / Hotspot' },
                  { value: 'tunnel', label: 'Online (tunnel)' },
                ]}
              />
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                {mode === 'lan'
                  ? 'Perangkat harus di jaringan yang sama. Kode undangan tetap berlaku.'
                  : 'Host membuka tunnel publik agar tim bisa masuk dari jaringan lain.'}
              </p>
            </div>
          ) : (
            <div className="mt-3 rounded-[12px] bg-elevated px-3 py-2.5">
              <p className="text-[11px] font-semibold text-ink">Alamat host</p>
              {lan ? (
                <button
                  type="button"
                  onClick={() => void copy(`http://${lan}:12001`, 'host')}
                  className="mt-1.5 w-full rounded-[10px] bg-canvas py-2 font-mono text-[12px] text-ink active:scale-[0.995]"
                >
                  {copied === 'host' ? 'Tersalin' : `http://${lan}:12001`}
                </button>
              ) : (
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                  Room tetap bisa dibagikan lewat kode undangan atau QR setelah dibuat. Alamat host
                  hanya perlu diisi bila anggota menjalankan room dari perangkat lain.
                </p>
              )}
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                Anggota mengetik alamat ini di kolom alamat host. Tanpa login selain kode undangan,
                jadi bagikan hanya di jaringan tepercaya.
              </p>
            </div>
          )}

          <button
            type="button"
            disabled={busy || projects.length === 0}
            onClick={() => void create()}
            className="mt-3 w-full rounded-[12px] bg-ink py-2.5 text-[12.5px] font-semibold text-canvas disabled:opacity-40"
          >
            {busy ? 'Membuat…' : 'Buat room'}
          </button>
        </div>

        <Sheet
          open={projectOpen}
          onClose={() => setProjectOpen(false)}
          title="Pilih proyek"
          subtitle="Room memakai folder proyek ini sebagai workspace bersama."
        >
          {projects.length === 0 ? (
            <div className="rounded-[14px] bg-elevated px-4 py-5 text-center">
              <p className="text-[12px] font-medium text-ink">Workspace masih kosong</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Buat proyek dulu di tab Projek, lalu kembali ke sini untuk membuka room.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {projects.map((project) => {
                const active = project.id === target?.id;
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => {
                      setProjectId(project.id);
                      setProjectOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left transition ${
                      active ? 'bg-elevated' : 'bg-elevated/40 active:bg-elevated'
                    }`}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-canvas text-[10px] font-semibold tracking-[0.04em] text-ink">
                      {project.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-medium text-ink">{project.name}</span>
                      <span className="mt-0.5 block truncate text-[10px] text-silver">
                        {project.stack} · {project.files} file · {project.runs} run ·{' '}
                        {project.status === 'done' ? 'selesai' : 'aktif'}
                      </span>
                    </span>
                    {active && <Check size={14} className="shrink-0 text-success" />}
                  </button>
                );
              })}
            </div>
          )}
        </Sheet>

        <div className="mt-3 rounded-[20px] bg-surface p-4 shadow-card">
          <p className="text-[12.5px] font-semibold text-ink">Gabung room</p>
          <div className="mt-2 flex gap-2">
            <input
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="Kode undangan"
              className="min-w-0 flex-1 rounded-[12px] bg-elevated px-3 py-2.5 font-mono text-[13px] tracking-[0.12em] text-ink outline-none placeholder:font-sans placeholder:tracking-normal placeholder:text-silver"
            />
            <button
              type="button"
              disabled={busy || code.trim().length < 4}
              onClick={() => void join(code)}
              className="rounded-[12px] bg-elevated px-3.5 text-[12px] font-semibold text-ink disabled:opacity-40"
            >
              Gabung
            </button>
          </div>
          <label className="mt-2.5 block text-[10px] font-semibold uppercase tracking-[0.1em] text-silver">
            Alamat host
          </label>
          <input
            value={hostDraft}
            onChange={(event) => setHostDraft(event.target.value)}
            placeholder="192.168.1.5:12001"
            className="mt-1 w-full rounded-[12px] bg-elevated px-3 py-2.5 font-mono text-[12px] text-ink outline-none placeholder:font-sans placeholder:text-silver"
          />
          <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
            Kosongkan bila room ada di perangkat ini. Isi alamat yang tertera di kartu undangan host,
            lalu pekerjaan dijalankan di perangkat Anda sendiri.
          </p>
        </div>

        {error && <p className="mt-3 text-[11.5px] leading-relaxed text-danger">{error}</p>}
      </div>
    );
  }

  const role = (data.me.role ?? 'viewer') as Role;
  const writable = role === 'owner' || role === 'member';
  const inviteLink = data.public_url
    ? `${data.public_url.replace(/\/$/, '')}/app/index.html`
    : lan
      ? `http://${lan}:12001/app/index.html`
      : '';
  const joinUrl = data.public_url
    ? `${data.public_url.replace(/\/$/, '')}/app/index.html?room=${data.room.invite_code}`
    : lan
      ? `http://${lan}:12001/?room=${data.room.invite_code}&host=${lan}:12001`
      : `${window.location.origin}/?room=${data.room.invite_code}`;

  const team = (
    <div className="space-y-3">
      <div className="rounded-[16px] bg-surface p-3">
        <p className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-silver">
          <Users size={11} /> Anggota · {data.members.length}
        </p>
        <div className="mt-2 space-y-1">
          {data.members.map((member) => (
            <div key={member.id} className="flex items-center gap-2">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  member.online ? 'bg-success' : 'bg-hairline'
                }`}
              />
              <span className="min-w-0 flex-1 truncate text-[11.5px] text-ink">
                {member.name}
                {member.user_id === identity.id && <span className="text-silver"> · kamu</span>}
              </span>
              {role === 'owner' && member.user_id !== identity.id ? (
                <select
                  value={member.role}
                  onChange={(event) => void setRole(member.id, event.target.value as Role)}
                  className="rounded-full bg-elevated px-1.5 py-0.5 text-[9px] text-muted outline-none"
                >
                  <option value="member">member</option>
                  <option value="viewer">viewer</option>
                </select>
              ) : (
                <span className="rounded-full bg-elevated px-1.5 py-0.5 text-[9px] text-muted">
                  {member.role}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-[16px] bg-surface p-3">
        <p className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-silver">
          <Hash size={11} /> Undangan
        </p>
        <button
          type="button"
          onClick={() => void copy(data.room.invite_code, 'code')}
          className="mt-2 w-full rounded-[10px] bg-elevated py-2 font-mono text-[15px] tracking-[0.3em] text-ink"
        >
          {data.room.invite_code}
        </button>
        {inviteLink && (
          <button
            type="button"
            onClick={() => void copy(inviteLink, 'link')}
            className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-[10px] bg-elevated py-1.5 text-[10px] text-muted"
          >
            {copied === 'link' ? <Check size={10} /> : <Copy size={10} />}
            {copied === 'link' ? 'Tautan tersalin' : 'Salin tautan publik'}
          </button>
        )}
        <button
          type="button"
          onClick={() => setQrOpen(true)}
          className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-[10px] bg-elevated py-1.5 text-[10px] text-muted"
        >
          <QrCode size={10} /> Tampilkan QR undangan
        </button>
        <p className="mt-1.5 text-[9.5px] leading-relaxed text-silver">
          {data.room.mode === 'tunnel'
            ? 'Mode online: anggota lain membuka tautan ini dari jaringan mana pun.'
            : lan
              ? 'Mode LAN: buka tautan ini dari perangkat lain di Wi-Fi yang sama, lalu masukkan kode undangan.'
              : 'Mode cloud: bagikan kode undangan atau QR. Anggota membuka aplikasi ini lalu memasukkan kode.'}
        </p>
        <Sheet
          open={qrOpen}
          onClose={() => setQrOpen(false)}
          title="QR undangan"
          subtitle="Pindai dari perangkat lain, lalu tekan Gabung."
        >
          <div className="flex flex-col items-center rounded-[16px] bg-elevated p-4">
            <div className="rounded-[12px] bg-white p-3">
              <QRCodeSVG value={joinUrl} size={176} level="M" />
            </div>
            <p className="mt-3 font-mono text-[15px] tracking-[0.3em] text-ink">{data.room.invite_code}</p>
            <button
              type="button"
              onClick={() => void copy(joinUrl, 'qr-link')}
              className="mt-2 w-full rounded-[10px] bg-canvas py-2 text-[10.5px] text-muted"
            >
              {copied === 'qr-link' ? 'Tautan tersalin' : 'Salin tautan undangan'}
            </button>
            <p className="mt-2 text-center text-[10px] leading-relaxed text-silver">
              {lan
                ? 'Pastikan kedua perangkat berada di Wi-Fi yang sama.'
                : 'Tautan memakai alamat aplikasi ini. Anggota tetap perlu kode undangan.'}
            </p>
          </div>
        </Sheet>
      </div>

      <div className="rounded-[16px] bg-surface p-3">
        <p className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-silver">
          <Brain size={11} /> Memori room
        </p>
        {memory?.memory?.trim() ? (
          <p className="mt-1.5 max-h-40 overflow-y-auto whitespace-pre-wrap text-[10px] leading-relaxed text-muted">
            {memory.memory}
          </p>
        ) : (
          <p className="mt-1.5 text-[10.5px] leading-relaxed text-silver">
            Belum ada catatan. Memori terisi otomatis setiap kali agen menyelesaikan tugas di proyek ini.
          </p>
        )}
        {memory?.context?.trim() ? (
          <p className="mt-2 border-t border-hairline pt-2 text-[9.5px] leading-relaxed text-silver">
            {memory.context.split('\n').filter(Boolean).length} baris percakapan terakhir ikut dibaca agen.
          </p>
        ) : null}
      </div>

      <div className="rounded-[16px] bg-surface p-3">
        <p className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-silver">
          <Lock size={11} /> Kunci file
        </p>
        {data.locks.length === 0 ? (
          <p className="mt-1.5 text-[10.5px] text-silver">Tidak ada file terkunci.</p>
        ) : (
          <div className="mt-1.5 space-y-1">
            {data.locks.map((lock) => (
              <p key={lock.file_path} className="truncate font-mono text-[9.5px] text-muted">
                {lock.file_path} · {lock.locked_by_agent}
              </p>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          localStorage.removeItem(ROOM_KEY);
          setRoomId('');
          setData(null);
        }}
        className="flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-surface py-2 text-[10.5px] text-muted"
      >
        <DoorOpen size={11} /> Keluar dari tampilan room
      </button>
    </div>
  );

  const chat = (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={scroller} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {data.messages.length === 0 && (
          <div className="mt-10 text-center">
            <Radio size={18} className="mx-auto text-silver" />
            <p className="mt-2 text-[12px] text-muted">Room siap. Mulai diskusi atau panggil agen.</p>
          </div>
        )}
        {data.messages.map((message) =>
          message.sender_type === 'agent' ? (
            <AgentBubble
              key={message.id}
              message={message}
              writable={writable}
              onResume={resumeRun}
              executor={data?.queue.find((q) => q.message_id === message.id && q.executor_mode === 'device')?.executor_name}
            />
          ) : (
            <div key={message.id} className="flex gap-2.5">
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-elevated text-[10px] font-semibold text-ink">
                {(message.user_name || '?').slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="text-[10px] text-silver">
                  <span className="font-semibold text-ink">{message.user_name || 'Sistem'}</span> ·{' '}
                  {timeOf(message.created_at)}
                </p>
                <p className="mt-1 rounded-[14px] bg-surface px-3 py-2 text-[12.5px] leading-relaxed text-ink">
                  {message.content}
                </p>
              </div>
            </div>
          ),
        )}
      </div>

      <div className="shrink-0 border-t border-hairline px-2.5 pb-2.5 pt-2">
        {writable ? (
          <>
            {running && (
              <div className="mb-1.5 flex items-center gap-1.5 rounded-[10px] bg-elevated px-2.5 py-1.5">
                <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-warn" />
                <span className="min-w-0 flex-1 truncate text-[10px] text-muted">
                  <span className="font-semibold text-ink">{running.model_label || running.agent || 'Agen'}</span>{' '}
                  sedang bekerja{running.user_name ? ` · dipanggil ${running.user_name}` : ''}
                </span>
                <span className="shrink-0 font-mono text-[9.5px] text-silver">{elapsed(running.created_at)}</span>
              </div>
            )}

            {mention && (
              <div className="mb-1.5 flex items-center gap-1.5">
                <span className="flex min-w-0 items-center gap-1.5 rounded-full bg-white/[0.07] py-1 pl-1 pr-1.5 text-[10px] font-medium text-ink">
                  <AgentLogo agent={AGENTS.find((item) => item.id === mention) ?? AGENTS[0]} size={16} />
                  <span className="truncate">{AGENTS.find((item) => item.id === mention)?.name}</span>
                  <button
                    type="button"
                    onClick={() => setModelOpen(true)}
                    className="flex min-w-0 items-center gap-1 rounded-full bg-white/[0.06] px-1.5 py-0.5 text-muted"
                  >
                    <span className="max-w-[104px] truncate">{current?.name ?? 'Model'}</span>
                    <ChevronDown size={9} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMention(null)}
                    aria-label="Batalkan panggilan agen"
                    className="grid h-4 w-4 place-items-center rounded-full bg-white/10 text-muted"
                  >
                    <X size={9} />
                  </button>
                </span>
                <span className="truncate text-[9.5px] text-silver">
                  {running ? 'Tunggu giliran' : 'Agen memakai konteks room ini'}
                </span>
              </div>
            )}

            <div className="flex items-end gap-1.5 rounded-[14px] bg-elevated p-1.5">
              <button
                type="button"
                onClick={() => setAgentOpen(true)}
                aria-label="Panggil agen"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-muted transition active:scale-95"
              >
                <AtSign size={15} />
              </button>
              <textarea
                value={text}
                onChange={(event) => {
                  const next = event.target.value;
                  if (/(^|\s)@$/.test(next)) {
                    setText(next.replace(/@$/, ''));
                    setAgentOpen(true);
                    return;
                  }
                  setText(next);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
                rows={1}
                placeholder={
                  mention
                    ? `Tugas untuk ${AGENTS.find((item) => item.id === mention)?.name ?? 'agen'}…`
                    : 'Tulis pesan, atau @ agen'
                }
                className="max-h-28 min-h-[34px] flex-1 resize-none bg-transparent px-1 py-1.5 text-[12.5px] text-ink outline-none placeholder:text-silver"
              />
              <button
                type="button"
                disabled={busy || !text.trim() || (Boolean(mention) && Boolean(running))}
                onClick={() => void send()}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-ink text-canvas disabled:opacity-30"
              >
                <ArrowUp size={15} strokeWidth={2.4} />
              </button>
            </div>
          </>
        ) : (
          <p className="rounded-[12px] bg-elevated px-3 py-2 text-center text-[10.5px] text-muted">
            Anda viewer. Chat dan pemicu agen dikunci oleh engine.
          </p>
        )}
      </div>
    </div>
  );

  const magicFix = async () => {
    if (!identity || !data || !previewError || !writable) return;
    const text = `Error terdeteksi di Live Preview. Perbaiki lalu jalankan ulang:\n\n${previewError}`;
    setPreviewError('');
    const device = !!getHostBase();
    try {
      const created = await api.post<{ message?: { id?: string } }>(`/rooms/${data.room.id}/agent`, {
        user_id: identity.id,
        text,
        model_id: preferredModel,
        agent,
        executor: device ? 'device' : 'host',
      });
      if (device && created?.message?.id) runHere(data.room.id, created.message.id, agent, preferredModel);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal memanggil agen');
    }
  };

  const publish = async () => {
    if (!data) return;
    try {
      const files = await collectProjectFiles(data.room.project_id);
      const res = await publishSite(files, data.room.project_id);
      setPublished(res.url);
      await navigator.clipboard?.writeText(res.url).catch(() => undefined);
    } catch (cause) {
      setPublished(cause instanceof Error ? `Gagal: ${cause.message}` : 'Gagal publish');
    }
  };

  const live = (
    <div className="flex min-h-0 flex-1 flex-col p-2">
      <Segmented
        value={right}
        onChange={setRight}
        options={[
          { value: 'preview', label: 'Preview' },
          { value: 'code', label: 'Kode' },
          { value: 'tasks', label: 'Tugas' },
        ]}
      />
      <div className="mt-1.5 flex min-h-0 flex-1 flex-col">
        {right === 'preview' && (
          <>
            {previewError && writable && !running && (
              <button
                type="button"
                onClick={() => void magicFix()}
                className="mb-1.5 w-full rounded-[10px] bg-elevated px-3 py-2 text-left text-[10.5px] font-semibold text-ink"
              >
                Error terdeteksi — Klik untuk Perbaiki Otomatis
                <span className="mt-0.5 block truncate font-normal text-silver">{previewError}</span>
              </button>
            )}
            <iframe
              ref={previewRef}
              title="Live preview"
              srcDoc={previewDoc || undefined}
              src={previewDoc ? undefined : `/preview/${data.room.project_id}/index.html`}
              className="min-h-0 w-full flex-1 rounded-[12px] border-0 bg-white"
            />
            <button
              type="button"
              onClick={() => void load()}
              className="mt-1.5 flex items-center justify-center gap-1.5 rounded-[10px] bg-surface py-1.5 text-[10px] text-muted"
            >
              <RefreshCw size={10} /> Muat ulang
            </button>
            {cloudEnabled() && (
              <button
                type="button"
                onClick={() => void publish()}
                className="mt-1.5 flex items-center justify-center gap-1.5 rounded-[10px] bg-surface py-1.5 text-[10px] text-muted"
              >
                Publish ke Web
              </button>
            )}
            {published && (
              <p className="mt-1 truncate text-center text-[9.5px] text-silver">{published}</p>
            )}
          </>
        )}
        {right === 'code' && <CodeViewer projectId={data.room.project_id} />}
        {right === 'tasks' && <TaskBoard projectId={data.room.project_id} />}
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row lg:gap-3 lg:px-4 lg:pb-3 lg:pt-1">
      <aside className="hidden w-[228px] shrink-0 overflow-y-auto lg:block">{team}</aside>

      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-none bg-canvas lg:rounded-[18px] lg:bg-surface/40">
        <div className="flex shrink-0 items-center gap-2 border-b border-hairline px-3 py-2">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-elevated text-[9px] font-semibold text-ink">
            {data.room.name.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-semibold text-ink">{data.room.name}</p>
            <p className="truncate text-[9px] text-silver">
              {data.room.project_id} · {data.members.length} anggota · {role}
              {hostBase ? ` · host ${hostBase.replace(/^https?:\/\//, '')}` : ' · di perangkat ini'}
            </p>
          </div>
          {data.queue.some((item) => item.status === 'running') && writable ? (
            <button
              type="button"
              onClick={() => void cancelRun()}
              className="rounded-full bg-danger/15 px-2 py-0.5 text-[9.5px] font-semibold text-danger"
            >
              Hentikan
            </button>
          ) : (
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                data.queue.some((item) => item.status === 'running') ? 'bg-warn' : 'bg-success'
              }`}
            />
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col lg:hidden">
          {pane === 'chat' ? chat : pane === 'team' ? <div className="p-3">{team}</div> : live}
        </div>
        <div className="hidden min-h-0 flex-1 lg:flex">{chat}</div>

        <div className="shrink-0 border-t border-hairline px-2 py-1.5 lg:hidden">
          <Segmented
            value={pane}
            onChange={setPane}
            options={[
              { value: 'chat', label: 'Chat' },
              { value: 'team', label: 'Tim' },
              { value: 'live', label: 'Preview' },
            ]}
          />
        </div>
      </section>

      <aside className="hidden w-[300px] shrink-0 lg:flex lg:flex-col">{live}</aside>

      {error && (
        <p className="absolute bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-danger/15 px-3 py-1.5 text-[10.5px] text-danger">
          {error}
        </p>
      )}

      <Sheet
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        title="Panggil agen"
        subtitle="Pilih agen dulu, lalu pilih modelnya."
      >
        <div className="space-y-1.5">
          {AGENTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMention(item.id);
                setAgent(item.id);
                setAgentOpen(false);
                setModelOpen(true);
              }}
              className="flex w-full items-center gap-3 rounded-[14px] bg-surface px-3 py-2.5 text-left transition active:scale-[.99]"
            >
              <AgentLogo agent={item} size={30} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-semibold text-ink">{item.name}</span>
                <span className="block truncate text-[10.5px] text-muted">{item.tagline}</span>
              </span>
              {mention === item.id ? (
                <Check size={13} className="shrink-0 text-ink" />
              ) : (
                <ChevronDown size={12} className="shrink-0 -rotate-90 text-silver" />
              )}
            </button>
          ))}
        </div>
        <p className="mt-2 px-1 text-[9.5px] leading-relaxed text-silver">
          Agen membaca seluruh percakapan room dan memori proyek, jadi semua anggota memakai konteks yang sama.
        </p>
      </Sheet>

      <ModelSelector
        groups={modelGroups}
        value={preferredModel}
        open={modelOpen}
        onClose={() => setModelOpen(false)}
        onPick={(id) => void pickModel(id)}
        title="Model untuk pesan ini"
      />
    </div>
  );
}
