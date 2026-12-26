import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { agentSocketUrl, researchSocketUrl, api, openExternal, previewUrl, saveExport } from './api';
import { createZip } from './zip';
import { licenseToken } from '../components/LicenseGate';
import { fetchNotice } from './license';
import type {
  AgentConnection,
  AgentId,
  AgentMode,
  AuthProvider,
  ChatMessage,
  ModelEntry,
  ModelGroup,
  Project,
  ProjectFile,
  AppNotice,
  Provider,
  ResearchReply,
  RunState,
  Session,
  Settings,
  ToolEvent,
  TreeNode,
  TreeResponse,
} from './types';

type NewProjectInput = { name: string; owner: string; brief: string };

type Health = { ok: boolean; projects: number; engine: string } | null;

type Store = {
  projects: Project[];
  active: Project[];
  done: Project[];
  loading: boolean;
  error: string | null;
  health: Health;
  selected: Project | null;
  selectedId: string | null;
  selectProject: (id: string) => void;
  tree: TreeNode | null;
  refresh: () => Promise<void>;
  refreshTree: (id?: string) => Promise<void>;
  createProject: (input: NewProjectInput) => Promise<Project | null>;
  updateStatus: (id: string, status: 'active' | 'done') => Promise<void>;
  deleteProject: (id: string) => Promise<boolean>;
  exportProject: (id: string) => Promise<string | null>;
  previewSrc: (id: string) => string;
  settings: Settings;
  providers: Provider[];
  models: ModelEntry[];
  modelGroups: ModelGroup[];
  preferredModel: string;
  pickModel: (id: string) => Promise<void>;
  setAgentModel: (agent: AgentId, id: string) => Promise<void>;
  saveSettings: (payload: Record<string, unknown>) => Promise<Settings | null>;
  testConnection: () => Promise<{ ok: boolean; message: string }>;
  loadModels: () => Promise<ModelEntry[]>;
  agent: AgentId;
  setAgent: (id: AgentId) => void;
  mode: AgentMode;
  setMode: (mode: AgentMode) => void;
  session: Session | null;
  authProviders: AuthProvider[];
  startLogin: (provider: string) => Promise<void>;
  signOut: () => Promise<void>;
  saveKey: (key: string) => Promise<{ ok: boolean; message: string }>;
  refreshSession: () => Promise<void>;
  agents: AgentConnection[];
  refreshAgents: () => Promise<void>;
  saveAgentKey: (agent: AgentId, key: string) => Promise<{ ok: boolean; message: string }>;
  clearAgentKey: (agent: AgentId) => Promise<void>;
  loginPending: string | null;
  draft: string;
  setDraft: (value: string) => void;
  messages: ChatMessage[];
  run: RunState | null;
  streaming: boolean;
  running: boolean;
  runPrompt: (prompt?: string) => Promise<void>;
  stopRun: () => void;
  clearChat: () => void;
  toast: string | null;
  notify: (message: string) => void;
  notice: AppNotice;
  progress: string[];
  completeModule: (id: string) => Promise<void>;
};

const StoreContext = createContext<Store | null>(null);

const DEFAULT_SETTINGS: Settings = {
  provider: '',
  base_url: '',
  model: '',
  agent: 'kilo',
  has_key: false,
  key_masked: '',
  connected: false,
  last_error: '',
  last_test_at: 0,
};

const chatKey = (id: string) => `exflow.chat.${id}`;
const MODE_KEY = 'exflow.mode';
const RESEARCH_KEY = 'chat';
const SEARCH_LABEL: Record<string, string> = {
  tavily: 'Tavily',
  searx: 'SearXNG',
  bing: 'Bing',
  ddg: 'DuckDuckGo',
};
const searchMeta = (engine: string) => (engine ? `Sumber web · ${SEARCH_LABEL[engine] ?? engine}` : '');
const roomKey = (mode: AgentMode, agent: AgentId, project: string | null) =>
  mode === 'exelyn' ? RESEARCH_KEY : `agent.${agent}.${project ?? 'none'}`;

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

export function ExFlowProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<Health>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tree, setTree] = useState<TreeNode | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [models, setModels] = useState<ModelEntry[]>([]);
  const [modelGroups, setModelGroups] = useState<ModelGroup[]>([]);
  const [preferredModel, setPreferredModelState] = useState<string>(() => {
    try {
      return localStorage.getItem('exflow.preferred_model') || '';
    } catch {
      return '';
    }
  });
  const [agent, setAgentState] = useState<AgentId>('kilo');
  const [mode, setModeState] = useState<AgentMode>(() => {
    const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem(MODE_KEY);
    return saved === 'exelyn' || saved === 'kilo' || saved === 'opencode' || saved === 'openhands' ? saved : 'exelyn';
  });
  const [session, setSession] = useState<Session | null>(null);
  const [agents, setAgents] = useState<AgentConnection[]>([]);
  const [authProviders, setAuthProviders] = useState<AuthProvider[]>([]);
  const [loginPending, setLoginPending] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [run, setRun] = useState<RunState | null>(null);
  const [notice, setNotice] = useState<AppNotice>({ maintenance: false, notice: '', notes: '' });
  const [streaming, setStreaming] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [progress, setProgress] = useState<string[]>([]);

  const socketRef = useRef<WebSocket | null>(null);
  const stopRef = useRef(false);
  const runRef = useRef<RunState | null>(null);
  const loadedFor = useRef<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    let alive = true;
    const load = () => {
      void fetchNotice().then((next) => {
        if (alive) setNotice(next);
      });
    };
    load();
    const timer = window.setInterval(load, 5 * 60 * 1000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  const pushRun = useCallback((next: RunState | null) => {
    runRef.current = next;
    setRun(next);
  }, []);

  const liveTick = run !== null && selectedId ? selectedId : '';
  useEffect(() => {
    if (!liveTick) return;
    let stop = false;
    const id = window.setInterval(async () => {
      if (stop) return;
      try {
        const res = await api.get<{ text: string }>(`/agent/live?project=${encodeURIComponent(liveTick)}`);
        const current = runRef.current;
        if (!current || stop) return;
        const text = (res.text ?? '').trim();
        if (!text || text === current.live) return;
        pushRun({ ...current, live: text });
      } catch {
        /* engine busy: keep the last text */
      }
    }, 400);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [liveTick, pushRun]);

  const append = useCallback((message: Omit<ChatMessage, 'id' | 'at'>) => {
    setMessages((prev) => [
      ...prev,
      { ...message, id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: Date.now() },
    ]);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const list = await api.get<Project[]>('/projects');
      setProjects(list);
      setError(null);
      setSelectedId((prev) => {
        if (prev && list.some((item) => item.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshTree = useCallback(async (id?: string) => {
    const target = id ?? selectedId;
    if (!target) {
      setTree(null);
      return;
    }
    try {
      const res = await api.get<TreeResponse>(`/projects/${target}/tree`);
      setTree(res.tree);
    } catch {
      setTree(null);
    }
  }, [selectedId]);

  const checkHealth = useCallback(async () => {
    try {
      const res = await api.get<{ status: string; projects: number; engine: string }>('/health');
      setHealth({ ok: res.status === 'ok', projects: res.projects, engine: res.engine });
    } catch {
      setHealth({ ok: false, projects: 0, engine: '' });
    }
  }, []);

  const agentRunning = run !== null;
  useEffect(() => {
    if (!agentRunning) return;
    const id = window.setInterval(() => {
      void refresh();
      void refreshTree();
    }, 4000);
    return () => window.clearInterval(id);
  }, [agentRunning, refresh, refreshTree]);

  const loadSettings = useCallback(async () => {
    try {
      const res = await api.get<Settings>('/settings');
      setSettings(res);
      if (res.agent === 'kilo' || res.agent === 'opencode' || res.agent === 'openhands') {
        setAgentState(res.agent);
      }
    } catch (err) {
      setError(errorText(err));
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      setSession(await api.get<Session>('/auth/session'));
    } catch {
      setSession(null);
    }
  }, []);

  const refreshAgents = useCallback(async () => {
    try {
      const res = await api.get<{ agents: AgentConnection[] }>('/agents');
      setAgents(res.agents);
    } catch {
      setAgents([]);
    }
  }, []);

  const loadAuthProviders = useCallback(async () => {
    try {
      const res = await api.get<{ providers: AuthProvider[] }>('/auth/providers');
      setAuthProviders(res.providers);
    } catch {
      setAuthProviders([]);
    }
  }, []);

  const loadProviders = useCallback(async () => {
    try {
      setProviders(await api.get<Provider[]>('/providers'));
    } catch {
      setProviders([]);
    }
  }, []);

  useEffect(() => {
    void refresh();
    void loadSettings();
    void loadProviders();
    void loadAuthProviders();
    void refreshSession();
    void refreshAgents();
    void checkHealth();
    const timer = window.setInterval(() => void checkHealth(), 20000);
    return () => window.clearInterval(timer);
  }, [refresh, loadSettings, loadProviders, loadAuthProviders, refreshSession, refreshAgents, checkHealth]);

  // Login finishes in the system browser; poll the engine until the token lands.
  useEffect(() => {
    if (!loginPending) return;
    const timer = window.setInterval(() => {
      void api
        .get<Session>('/auth/session')
        .then((next) => {
          setSession(next);
          if (next.mode === 'oauth' || next.mode === 'key') {
            setLoginPending(null);
            notify(`Terhubung sebagai ${next.name || next.email || next.provider}`);
          }
        })
        .catch(() => undefined);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [loginPending, notify]);

  const conversationKey = roomKey(mode, agent, selectedId);

  useEffect(() => {
    void refreshTree(selectedId ?? undefined);
  }, [selectedId, refreshTree]);

  useEffect(() => {
    if (!conversationKey) {
      loadedFor.current = null;
      setMessages([]);
      return;
    }
    if (runRef.current) {
      loadedFor.current = conversationKey;
      return;
    }
    try {
      const raw = localStorage.getItem(chatKey(conversationKey));
      const parsed = raw ? JSON.parse(raw) : [];
      setMessages(Array.isArray(parsed) ? parsed : []);
    } catch {
      setMessages([]);
    }
    loadedFor.current = conversationKey;
  }, [conversationKey]);

  useEffect(() => {
    if (!conversationKey || loadedFor.current !== conversationKey) return;
    try {
      localStorage.setItem(chatKey(conversationKey), JSON.stringify(messages.slice(-80)));
    } catch {
      /* storage full */
    }
  }, [messages, conversationKey]);

  const loadProgress = useCallback(async () => {
    try {
      const res = await api.get<{ modules: { id: string }[] }>('/progress');
      setProgress(res.modules.map((item) => item.id));
    } catch {
      setProgress([]);
    }
  }, []);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  const selectProject = useCallback((id: string) => setSelectedId(id), []);

  const createProject = useCallback(
    async (input: NewProjectInput) => {
      try {
        const created = await api.post<Project>('/projects', input);
        await refresh();
        setSelectedId(created.id);
        notify(`Proyek ${created.name} dibuat`);
        return created;
      } catch (err) {
        notify(errorText(err));
        return null;
      }
    },
    [refresh, notify],
  );

  const updateStatus = useCallback(
    async (id: string, status: 'active' | 'done') => {
      try {
        await api.post<Project>(`/projects/${id}/status`, { status });
        await refresh();
        notify(status === 'done' ? 'Ditandai selesai' : 'Dibuka kembali');
      } catch (err) {
        notify(errorText(err));
      }
    },
    [refresh, notify],
  );

  const deleteProject = useCallback(
    async (id: string) => {
      try {
        await api.del<{ ok: boolean }>(`/projects/${id}`);
        localStorage.removeItem(chatKey(id));
        if (selectedId === id) setSelectedId(null);
        await refresh();
        notify('Proyek dihapus dari disk');
        return true;
      } catch (err) {
        notify(errorText(err));
        return false;
      }
    },
    [refresh, notify, selectedId],
  );

  const exportProject = useCallback(
    async (id: string) => {
      try {
        const res = await api.get<{ files: ProjectFile[] }>(`/projects/${id}/files`);
        if (!res.files.length) {
          notify('Proyek belum punya file');
          return null;
        }
        const bytes = createZip(res.files.map((file) => ({ path: file.path, content: file.content })));
        const name = await saveExport(`${id}.zip`, bytes);
        notify(`${res.files.length} file diekspor`);
        return name;
      } catch (err) {
        notify(errorText(err));
        return null;
      }
    },
    [notify],
  );

  const saveSettings = useCallback(
    async (payload: Record<string, unknown>) => {
      try {
        const res = await api.post<Settings>('/settings', payload);
        setSettings(res);
        return res;
      } catch (err) {
        notify(errorText(err));
        return null;
      }
    },
    [notify],
  );

  const testConnection = useCallback(async () => {
    try {
      const res = await api.post<{ ok: boolean; message: string }>('/settings/test', {});
      await loadSettings();
      return { ok: res.ok, message: res.message };
    } catch (err) {
      await loadSettings();
      return { ok: false, message: errorText(err) };
    }
  }, [loadSettings]);

  const loadModels = useCallback(async () => {
    try {
      const res = await api.get<{ models: ModelEntry[]; groups: ModelGroup[]; preferred: string }>('/models');
      setModels(res.models);
      setModelGroups(res.groups);
      if (res.preferred) setPreferredModelState((prev) => prev || res.preferred);
      return res.models;
    } catch (err) {
      notify(errorText(err));
      setModels([]);
      setModelGroups([]);
      return [];
    }
  }, [notify]);

  useEffect(() => {
    void loadModels();
  }, [loadModels]);

  const pickModel = useCallback(
    async (id: string) => {
      setPreferredModelState(id);
      try {
        localStorage.setItem('exflow.preferred_model', id);
      } catch {
        /* storage full */
      }
      try {
        await api.post('/models/preferred', { model_id: id });
      } catch {
        /* offline: the local choice still applies */
      }
    },
    [],
  );

  const setAgentModel = useCallback(
    async (agentId: AgentId, id: string) => {
      try {
        const res = await api.post<{ warning?: string; agents: AgentConnection[] }>(`/agents/${agentId}/model`, {
          model_id: id,
        });
        setAgents(res.agents);
        notify(res.warning || `Model ${id} dipakai untuk ${agentId}`);
      } catch (err) {
        notify(errorText(err));
      }
    },
    [notify],
  );

  const setAgent = useCallback(
    (id: AgentId) => {
      setAgentState(id);
      void saveSettings({ agent: id });
    },
    [saveSettings],
  );

  const setMode = useCallback(
    (next: AgentMode) => {
      setModeState(next);
      try {
        localStorage.setItem(MODE_KEY, next);
      } catch {
        /* storage blocked */
      }
      if (next !== 'exelyn') setAgent(next);
    },
    [setAgent],
  );

  const startLogin = useCallback(
    async (provider: string) => {
      try {
        const res = await api.get<{ url: string }>(`/auth/start?provider=${encodeURIComponent(provider)}`);
        setLoginPending(provider);
        notify('Selesaikan login di browser, aplikasi menunggu otomatis');
        await openExternal(res.url);
      } catch (err) {
        const message = errorText(err);
        notify(message);
        setLoginPending(null);
        throw new Error(message);
      }
    },
    [notify],
  );

  const signOut = useCallback(async () => {
    try {
      setSession(await api.post<Session>('/auth/logout', {}));
      await loadSettings();
      notify('Keluar dari akun, kembali ke mode gratis');
    } catch (err) {
      notify(errorText(err));
    }
  }, [loadSettings, notify]);

  const saveKey = useCallback(
    async (key: string) => {
      try {
        const res = await api.post<{ ok: boolean; message: string }>('/settings/key', { api_key: key });
        await refreshSession();
        await loadSettings();
        notify(res.message);
        return { ok: res.ok, message: res.message };
      } catch (err) {
        const message = errorText(err);
        notify(message);
        return { ok: false, message };
      }
    },
    [loadSettings, notify, refreshSession],
  );

  const saveAgentKey = useCallback(
    async (agentId: AgentId, key: string) => {
      try {
        const res = await api.post<{ ok: boolean; message: string; agents: AgentConnection[] }>(
          `/agents/${agentId}/key`,
          { api_key: key },
        );
        setAgents(res.agents);
        notify(res.message);
        await refreshSession();
        return { ok: res.ok, message: res.message };
      } catch (err) {
        const message = errorText(err);
        notify(message);
        return { ok: false, message };
      }
    },
    [notify, refreshSession],
  );

  const clearAgentKey = useCallback(
    async (agentId: AgentId) => {
      try {
        const res = await api.post<{ agents: AgentConnection[] }>(`/agents/${agentId}/clear`, {});
        setAgents(res.agents);
        notify('Kunci agen diputus');
      } catch (err) {
        notify(errorText(err));
      }
    },
    [notify],
  );

  const stopRun = useCallback(() => {
    stopRef.current = true;
    if (mode !== 'exelyn' && selectedId) {
      void api.post('/agent/cancel', { project: selectedId }).catch(() => undefined);
    }
    socketRef.current?.close();
    socketRef.current = null;
    setStreaming(false);
    pushRun(null);
    append({ role: 'system', text: 'Dihentikan oleh pengguna.' });
    notify('Dihentikan');
  }, [mode, selectedId, notify, pushRun, append]);

  const clearChat = useCallback(() => {
    setMessages([]);
    localStorage.removeItem(chatKey(roomKey(mode, agent, selectedId)));
  }, [selectedId, mode, agent]);

  const runPrompt = useCallback(
    async (prompt?: string) => {
      const text = (prompt ?? draft).trim();
      if (!text) return;
      if (runRef.current) {
        notify('Agent masih bekerja');
        return;
      }
      if (notice.maintenance) {
        append({ role: 'system', text: notice.notice || 'Aplikasi sedang dalam perawatan. Coba lagi beberapa saat lagi.' });
        notify('Mode perawatan aktif');
        return;
      }
      stopRef.current = false;
      if (mode === 'exelyn') {
        const history = messages
          .filter((item) => item.role === 'user' || item.role === 'agent')
          .slice(-10)
          .map((item) => ({ role: item.role === 'user' ? 'user' : 'assistant', content: item.text }));
        setDraft('');
        append({ role: 'user', text });
        pushRun({ status: 'Menyambung ke model…', tools: [] });

        let reply: ChatMessage | null = null;
        const upsertReply = (next: ChatMessage) => {
          reply = next;
          setMessages((prev) => {
            if (prev.some((item) => item.id === next.id)) {
              return prev.map((item) => (item.id === next.id ? next : item));
            }
            return [...prev, next];
          });
        };
        const patchReply = (patch: Partial<ChatMessage> | ((item: ChatMessage) => Partial<ChatMessage>)) => {
          if (!reply) return;
          upsertReply({ ...reply, ...(typeof patch === 'function' ? patch(reply) : patch) });
        };
        const startReply = (patch: Partial<ChatMessage>) => {
          const id = `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          upsertReply({ id, role: 'agent', text: '', at: Date.now(), ...patch });
        };

        let settled = false;
        let gotDelta = false;
        let lastWsError = '';
        const socket = new WebSocket(researchSocketUrl());
        socketRef.current = socket;

        const finish = () => {
          settled = true;
          socketRef.current = null;
          setStreaming(false);
          pushRun(null);
        };

        const restFallback = async () => {
          if (settled || stopRef.current) return;
          settled = true;
          try {
            socket.close();
          } catch {
            /* already closed */
          }
          try {
            const res = await api.post<ResearchReply>('/research', {
              question: text,
              messages: history,
              project: selectedId,
              license_token: licenseToken(),
            });
            const patch = {
              text: res.answer,
              sources: res.sources,
              meta: res.searched ? searchMeta(res.search_engine) : '', 
            };
            if (reply) patchReply(patch);
            else startReply(patch);
          } catch (err) {
            append({ role: 'system', text: lastWsError || errorText(err) });
          }
          setStreaming(false);
          pushRun(null);
        };

        socket.onopen = () => {
          setStreaming(true);
          socket.send(JSON.stringify({ question: text, messages: history, project: selectedId, license_token: licenseToken() }));
        };

        socket.onmessage = (event) => {
          let data: { t?: string; text?: string; sources?: ChatMessage['sources']; model?: string; provider?: string; searched?: boolean; search_engine?: string };
          try {
            data = JSON.parse(String(event.data));
          } catch {
            return;
          }
          if (data.t === 'status') {
            pushRun({ status: data.text ?? 'Menulis jawaban…', tools: [] });
            return;
          }
          if (data.t === 'meta') {
            if (data.sources?.length) patchReply({ sources: data.sources });
            return;
          }
          if (data.t === 'delta') {
            const piece = data.text ?? '';
            if (!piece) return;
            gotDelta = true;
            setStreaming(true);
            if (!reply) startReply({ text: piece });
            else patchReply((item) => ({ text: item.text + piece }));
            return;
          }
          if (data.t === 'done') {
            const meta = data.searched ? searchMeta(data.search_engine ?? '') : '';
            if (!reply) startReply({ text: data.text ?? '', meta });
            else patchReply({ text: data.text || undefined, meta });
            finish();
            return;
          }
          if (data.t === 'error') {
            lastWsError = data.text ?? '';
            if (gotDelta) {
              patchReply({ meta: data.text ?? 'Koneksi terputus' });
              finish();
            } else {
              void restFallback();
            }
          }
        };

        socket.onerror = () => void restFallback();
        socket.onclose = () => {
          if (stopRef.current) {
            finish();
            return;
          }
          if (!settled) void restFallback();
        };
        return;
      }
      if (!selectedId) {
        notify('Pilih proyek dulu');
        return;
      }
      if (session && !settings.has_key && session.mode !== 'free') {
        notify('Hubungkan akun atau pakai mode gratis dulu');
        return;
      }
      setDraft('');
      append({ role: 'user', text });
      pushRun({ status: 'Menyambung ke engine Lyn…', tools: [] });

      const socket = new WebSocket(agentSocketUrl());
      socketRef.current = socket;

      const finish = () => {
        socketRef.current = null;
        pushRun(null);
        void refreshTree(selectedId);
        void refresh();
      };

      socket.onopen = () => {
        socket.send(JSON.stringify({ project: selectedId, prompt: text, agent, model: preferredModel || undefined }));
      };

      socket.onmessage = (event) => {
        let data: { t?: string; text?: string; name?: string; path?: string; ok?: boolean; detail?: string };
        try {
          data = JSON.parse(String(event.data));
        } catch {
          return;
        }
        const kind = data.t ?? '';
        if (kind === 'start' || kind === 'status') {
          const current = runRef.current ?? { status: '', tools: [] };
          pushRun({ status: data.text ?? '', tools: current.tools, plan: current.plan, live: current.live });
          return;
        }
        if (kind === 'tool') {
          const current = runRef.current ?? { status: '', tools: [] };
          const tool: ToolEvent = {
            name: data.name ?? 'tool',
            path: data.path ?? '',
            ok: Boolean(data.ok),
            detail: data.detail ?? '',
          };
          pushRun({ status: current.status, tools: [...current.tools, tool], plan: current.plan, live: '' });
          return;
        }
        if (kind === 'prd') {
          const current = runRef.current ?? { status: '', tools: [] };
          pushRun({ status: 'Rencana siap · mulai menulis', tools: current.tools, plan: data.text ?? '', live: current.live });
          return;
        }
        if (kind === 'message') {
          append({ role: 'agent', text: data.text ?? '', tools: runRef.current?.tools ?? [] });
          const current = runRef.current ?? { status: '', tools: [] };
          pushRun({ status: 'Memproses hasil…', tools: current.tools, plan: current.plan, live: '' });
          return;
        }
        if (kind === 'done') {
          if (data.text) append({ role: 'system', text: data.text });
          finish();
          return;
        }
        if (kind === 'error') {
          append({ role: 'system', text: data.text ?? 'Terjadi kesalahan' });
          finish();
        }
      };

      socket.onerror = () => {
        append({ role: 'system', text: 'Koneksi ke engine Lyn gagal. Pastikan engine berjalan di port 12001.' });
        finish();
      };

      socket.onclose = () => {
        if (socketRef.current === socket) finish();
      };
    },
    [draft, selectedId, settings, agent, mode, messages, session, append, pushRun, notify, refreshTree, refresh, preferredModel],
  );

  const completeModule = useCallback(
    async (id: string) => {
      const next = progress.includes(id) ? progress : [...progress, id];
      setProgress(next);
      try {
        await api.post<{ modules: { id: string }[] }>('/progress', {
          modules: next.map((value) => ({ id: value })),
        });
      } catch (err) {
        notify(errorText(err));
      }
    },
    [progress, notify],
  );

  const active = useMemo(() => projects.filter((p) => p.status !== 'done'), [projects]);
  const done = useMemo(() => projects.filter((p) => p.status === 'done'), [projects]);
  const selected = useMemo(() => projects.find((p) => p.id === selectedId) ?? null, [projects, selectedId]);

  const value: Store = {
    projects,
    active,
    done,
    loading,
    error,
    health,
    selected,
    selectedId,
    selectProject,
    tree,
    refresh,
    refreshTree,
    createProject,
    updateStatus,
    deleteProject,
    exportProject,
    previewSrc: previewUrl,
    settings,
    providers,
    models,
    modelGroups,
    preferredModel,
    pickModel,
    setAgentModel,
    saveSettings,
    testConnection,
    loadModels,
    agent,
    setAgent,
    mode,
    setMode,
    session,
    authProviders,
    startLogin,
    signOut,
    saveKey,
    refreshSession,
    agents,
    refreshAgents,
    saveAgentKey,
    clearAgentKey,
    loginPending,
    draft,
    setDraft,
    messages,
    run,
    streaming,
    running: run !== null,
    runPrompt,
    stopRun,
    clearChat,
    toast,
    notify,
    notice,
    progress,
    completeModule,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useExFlow(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useExFlow must be used inside ExFlowProvider');
  return ctx;
}
