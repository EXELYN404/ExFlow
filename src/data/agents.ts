import type { AgentId } from '../lib/types';

export type AgentMeta = {
  id: AgentId;
  name: string;
  strength: string;
  tagline: string;
  logo: 'kilo' | 'opencode' | 'openhands';
  login: {
    label: string;
    hint: string;
    page: string;
    methods: ('google' | 'github')[];
    free: { label: string; hint: string };
  };
};

export const AGENTS: AgentMeta[] = [
  {
    id: 'kilo',
    name: 'Kilo',
    strength: 'UI cepat',
    tagline: 'Menulis halaman dan komponen dengan tempo cepat.',
    logo: 'kilo',
    login: {
      label: 'Masuk dengan Akun Kilo',
      hint: 'kilo.ai · login resmi, sesi terdeteksi otomatis',
      page: 'https://app.kilo.ai/users/sign_in',
      methods: [],
      free: {
        label: 'Kilo Auto Free',
        hint: 'Rute gratis ExFlow: tanpa login. Kuota bersama, bisa dibatasi provider.',
      },
    },
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    strength: 'Struktur',
    tagline: 'Merapikan folder, memecah file, menjaga konsistensi.',
    logo: 'opencode',
    login: {
      label: 'Masuk dengan Google / GitHub',
      hint: 'OpenCode Auth · sesi terdeteksi otomatis',
      page: 'https://opencode.ai/console/login',
      methods: ['google', 'github'],
      free: {
        label: 'OpenCode Zen Free',
        hint: 'Rute gratis ExFlow: tanpa login. Kuota bersama, bisa dibatasi provider.',
      },
    },
  },
  {
    id: 'openhands',
    name: 'OpenHands',
    strength: 'Fitur penuh',
    tagline: 'Mengerjakan alur lengkap dan memperbaiki error.',
    logo: 'openhands',
    login: {
      label: 'Masuk dengan OpenHands Cloud',
      hint: 'app.all-hands.dev · OAuth GitHub / GitLab',
      page: 'https://app.all-hands.dev/login',
      methods: ['github'],
      free: {
        label: 'Rute gratis',
        hint: 'Kuota bersama ExFlow, tanpa login. Bisa dibatasi provider.',
      },
    },
  },
];

export const agentMeta = (id: AgentId): AgentMeta => AGENTS.find((a) => a.id === id) ?? AGENTS[0];
