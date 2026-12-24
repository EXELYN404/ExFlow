import { useState } from 'react';
import kiloCode from '../assets/logos/kilo-code.svg';
import opencodeLogo from '../assets/logos/opencode.svg';
import openHandsLogo from '../assets/logos/openhands.svg';
import googleLogo from '../assets/logos/google.svg';
import githubLogo from '../assets/logos/github.svg';
import type { AgentMeta } from '../data/agents';

export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <rect x="0.5" y="0.5" width="31" height="31" rx="9" fill="#08080A" stroke="rgba(255,255,255,.22)" />
      <path
        d="M13.6 8.6 9.4 14l4.2 5.4M18.4 8.6 22.6 14l-4.2 5.4"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M7.2 20.9 14.9 22.9v3.6L7.2 24.5z" fill="#FFFFFF" />
      <path d="M24.8 20.9 17.1 22.9v3.6l7.7-2z" fill="#FFFFFF" />
    </svg>
  );
}

const LOGO_SRC = {
  kilo: kiloCode,
  opencode: opencodeLogo,
  openhands: openHandsLogo,
} as const;

const LOGO_NAME = {
  kilo: 'Kilo',
  opencode: 'OpenCode',
  openhands: 'OpenHands',
} as const;

function FallbackMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path
        d="M11 7.5 6.5 16 11 24.5M21 7.5 25.5 16 21 24.5"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M18.6 9.2 12.8 16h4.2l-2.4 6.8 6.6-8.6h-4.3z" fill="#FFFFFF" />
    </svg>
  );
}

/** Kilo's mark is dark on transparent, the other two are light: each gets a fitting tile. */
export function AgentLogo({ agent, size = 44 }: { agent: AgentMeta; size?: number }) {
  const [broken, setBroken] = useState(false);
  const dark = agent.logo !== 'kilo';
  const ratio = agent.logo === 'opencode' ? 0.74 : 0.58;
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-[10px] ${
        dark ? 'bg-[#0B0B0D] ring-1 ring-white/12' : 'border border-hairline bg-white'
      }`}
      style={{ width: size, height: size }}
    >
      {broken ? (
        <FallbackMark size={size * 0.62} />
      ) : (
        <img
          src={LOGO_SRC[agent.logo]}
          alt={LOGO_NAME[agent.logo]}
          onError={() => setBroken(true)}
          style={{ width: size * ratio }}
          className="object-contain"
        />
      )}
    </span>
  );
}

export function AgentWordmark({ agent }: { agent: AgentMeta }) {
  const [broken, setBroken] = useState(false);
  const dark = agent.logo !== 'kilo';
  return (
    <span
      className={`flex items-center justify-center rounded-[7px] px-1.5 py-1 ${
        dark ? 'bg-[#0B0B0D] ring-1 ring-white/12' : 'border border-hairline bg-white'
      }`}
    >
      {broken ? (
        <span className="text-[9.5px] font-semibold tracking-tight text-white">{agent.name}</span>
      ) : (
        <img
          src={LOGO_SRC[agent.logo]}
          alt={LOGO_NAME[agent.logo]}
          onError={() => setBroken(true)}
          className="max-h-[14px] max-w-[64px] object-contain"
        />
      )}
    </span>
  );
}

export function GoogleMark({ size = 18 }: { size?: number }) {
  return <img src={googleLogo} alt="Google" width={size} height={size} className="object-contain" />;
}

export function GitHubMark({ size = 18 }: { size?: number }) {
  return <img src={githubLogo} alt="GitHub" width={size} height={size} className="object-contain" />;
}
