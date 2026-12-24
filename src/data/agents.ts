import type { AgentId } from '../lib/types';

export type AgentMeta = {
  id: AgentId;
  name: string;
  strength: string;
  tagline: string;
  logo: 'kilo' | 'opencode' | 'openhands';
};

export const AGENTS: AgentMeta[] = [
  {
    id: 'kilo',
    name: 'Kilo',
    strength: 'UI cepat',
    tagline: 'Menulis halaman dan komponen dengan tempo cepat.',
    logo: 'kilo',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    strength: 'Struktur',
    tagline: 'Merapikan folder, memecah file, menjaga konsistensi.',
    logo: 'opencode',
  },
  {
    id: 'openhands',
    name: 'OpenHands',
    strength: 'Fitur penuh',
    tagline: 'Mengerjakan alur lengkap dan memperbaiki error.',
    logo: 'openhands',
  },
];

export const agentMeta = (id: AgentId): AgentMeta => AGENTS.find((a) => a.id === id) ?? AGENTS[0];
