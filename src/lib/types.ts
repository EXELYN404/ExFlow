export type ProjectStatus = 'active' | 'done';

export type Project = {
  id: string;
  name: string;
  owner: string;
  stack: string;
  brief: string;
  status: ProjectStatus;
  created: number;
  updated: number;
  files: number;
  runs: number;
};

export type TreeNode = {
  name: string;
  path: string;
  type: 'dir' | 'file';
  size?: number;
  children?: TreeNode[];
};

export type TreeResponse = {
  files: number;
  tree: TreeNode;
};

export type FileResponse = {
  path: string;
  content: string;
  size: number;
};

export type ProjectFile = {
  path: string;
  content: string;
  size: number;
};

export type Provider = {
  id: string;
  name: string;
  base_url: string;
  key_url: string;
};

export type Settings = {
  provider: string;
  base_url: string;
  model: string;
  agent: string;
  has_key: boolean;
  key_masked: string;
  connected: boolean;
  last_error: string;
  last_test_at: number;
};

export type ModelEntry = {
  id: string;
  name: string;
  provider: string;
  model: string;
  base: string;
  is_free: boolean;
  badge: 'FREE' | 'PRO';
  description: string;
  ready?: boolean;
  needs_key?: boolean;
};

export type ModelGroup = { id: 'free' | 'paid'; label: string; models: ModelEntry[] };

export type AgentId = 'kilo' | 'opencode' | 'openhands';
export type AgentMode = 'exelyn' | AgentId;

export type ToolEvent = {
  name: string;
  path: string;
  ok: boolean;
  detail: string;
};

export type Source = { title: string; url: string; snippet?: string };

export type ChatMessage = {
  id: string;
  role: 'user' | 'agent' | 'system';
  text: string;
  at: number;
  tools?: ToolEvent[];
  sources?: Source[];
  meta?: string;
};

export type Session = {
  provider: string;
  mode: 'free' | 'key' | 'oauth';
  model: string;
  connected: boolean;
  name: string;
  email: string;
  quota_limit: number;
  quota_used: number;
  has_key: boolean;
  key_masked: string;
  free_model: string;
  free_base: string;
  nvidia: boolean;
  nvidia_model?: string;
  search_engine: string;
};

export type AuthProvider = { id: string; label: string; configured: boolean };

export type AgentSession = {
  agent: AgentId;
  name: string;
  connected: boolean;
  own_key: boolean;
  pending: boolean;
  oauth: boolean;
  login_mode: 'oauth' | 'page';
  login_url: string;
  provider: string;
  model: string;
  key_masked: string;
  account: string;
  account_email: string;
};

export type AgentConnection = {
  id: AgentId;
  name: string;
  provider: string;
  own_key: boolean;
  has_key: boolean;
  key_masked: string;
  model: string;
  ready: boolean;
};

export type ResearchReply = {
  ok: boolean;
  answer: string;
  model: string;
  provider: string;
  searched: boolean;
  search_engine: string;
  sources: Source[];
};

export type AppNotice = {
  maintenance: boolean;
  notice: string;
  notes: string;
};

export type RunState = {
  status: string;
  tools: ToolEvent[];
  plan?: string;
  live?: string;
};
