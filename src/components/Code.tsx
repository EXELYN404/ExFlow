import { useMemo, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import markdown from 'highlight.js/lib/languages/markdown';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import { openExternal } from '../lib/api';

let registered = false;

function ensureLanguages() {
  if (registered) return;
  hljs.registerLanguage('javascript', javascript);
  hljs.registerLanguage('typescript', typescript);
  hljs.registerLanguage('json', json);
  hljs.registerLanguage('xml', xml);
  hljs.registerLanguage('html', xml);
  hljs.registerLanguage('css', css);
  hljs.registerLanguage('bash', bash);
  hljs.registerLanguage('markdown', markdown);
  registered = true;
}

function highlight(code: string, language: string) {
  ensureLanguages();
  const lang = hljs.getLanguage(language) ? language : 'plaintext';
  try {
    return hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
  } catch {
    return code.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char] ?? char);
  }
}

export function languageFor(path: string) {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    json: 'json',
    html: 'html',
    htm: 'html',
    css: 'css',
    svg: 'xml',
    md: 'markdown',
    sh: 'bash',
  };
  return map[ext] ?? 'text';
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

export function CopyButton({
  value,
  label = 'Salin',
  className = '',
  onCopied,
}: {
  value: string;
  label?: string;
  className?: string;
  onCopied?: () => void;
}) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const ok = await copyText(value);
        if (!ok) return;
        setDone(true);
        onCopied?.();
        window.setTimeout(() => setDone(false), 1600);
      }}
      className={`flex items-center gap-1 rounded-full bg-elevated px-2 py-1 text-[10px] font-medium text-muted transition active:scale-95 ${
        done ? 'text-success' : 'hover:text-ink'
      } ${className}`}
    >
      {done ? <Check size={10} strokeWidth={3} /> : <Copy size={10} />}
      {done ? 'Tersalin' : label}
    </button>
  );
}


const SECTION_LABEL = /^(Target|Pengguna|Peran|Produk|Fitur wajib|Batasan|Selesai jika|Halaman|Struktur|Data|Langkah|Isi|Catatan)\s*:/i;

function inlineTokens(text: string, keyPrefix: string) {
  return text.split(/(\[[^\]]+\])/g).map((chunk, index) =>
    chunk.startsWith('[') && chunk.endsWith(']') ? (
      <span key={`${keyPrefix}-${index}`} className="text-muted">
        {chunk}
      </span>
    ) : (
      <span key={`${keyPrefix}-${index}`}>{chunk}</span>
    ),
  );
}

/** Prompt dialect highlighter: section labels, numbered steps, and [placeholders]. */
export function PromptBlock({
  code,
  label = 'prompt',
  copyable = false,
  onCopied,
  maxHeight = 'none',
}: {
  code: string;
  label?: string;
  copyable?: boolean;
  onCopied?: () => void;
  maxHeight?: string;
}) {
  const lines = code.trimEnd().split('\n');
  return (
    <div className="code-surface overflow-hidden rounded-[12px] ">
      <div className="flex items-center justify-between gap-2 border-b border-hairline px-2.5 py-1.5">
        <span className="truncate font-mono text-[9.5px] uppercase tracking-[0.08em] text-silver">{label}</span>
        {copyable && <CopyButton value={code} onCopied={onCopied} />}
      </div>
      <pre
        className="overflow-auto p-2.5 font-mono text-[10.5px] leading-[1.7] text-[#e4e4e7]"
        style={{ maxHeight }}
      >
        <code>
          {lines.map((line, index) => {
            const key = `line-${index}`;
            const section = line.match(SECTION_LABEL);
            const step = line.match(/^(\s*)(\d+[.)])(\s+)/);
            return (
              <span key={key} className="block">
                {section ? (
                  <>
                    <span className="font-semibold text-ink">{section[1]}</span>
                    <span className="font-semibold text-ink">:</span>
                    {inlineTokens(line.slice(section[0].length), key)}
                  </>
                ) : step ? (
                  <>
                    {step[1]}
                    <span className="text-[#FFD60A]">{step[2]}</span>
                    {inlineTokens(line.slice(step[0].length), key)}
                  </>
                ) : (
                  inlineTokens(line, key)
                )}
              </span>
            );
          })}
        </code>
      </pre>
    </div>
  );
}

export function CodeBlock({
  code,
  language = 'text',
  label,
  copyable = false,
  onCopied,
  maxHeight = 'none',
  wrap = false,
}: {
  code: string;
  language?: string;
  label?: string;
  copyable?: boolean;
  onCopied?: () => void;
  maxHeight?: string;
  wrap?: boolean;
}) {
  const html = useMemo(() => highlight(code.trimEnd(), language), [code, language]);
  return (
    <div className="code-surface overflow-hidden rounded-[12px] ">
      {(label || copyable) && (
        <div className="flex items-center justify-between gap-2 border-b border-hairline px-2.5 py-1.5">
          <span className="truncate font-mono text-[9.5px] uppercase tracking-[0.08em] text-silver">
            {label ?? language}
          </span>
          {copyable && <CopyButton value={code} onCopied={onCopied} />}
        </div>
      )}
      <pre
        className={`p-2.5 font-mono leading-[1.7] ${wrap ? 'whitespace-pre-wrap break-words text-[10.8px]' : 'overflow-auto text-[10.5px]'}`}
        style={{ maxHeight, overflowY: maxHeight === 'none' ? undefined : 'auto' }}
      >
        <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}

type Block =
  | { kind: 'p'; text: string; lines: string[] }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'h'; level: number; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'code'; language: string; code: string };

const INLINE_TOKEN = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|\[[^\]]+\]\([^)\s]+\))/;
const BULLET = /^\s*[-*•]\s+/;
const NUMBERED = /^\s*\d+[.)]\s+/;

function renderInline(text: string, keyPrefix: string) {
  const nodes: ReactNode[] = [];
  let rest = text;
  let index = 0;
  while (rest.length > 0) {
    const match = rest.match(INLINE_TOKEN);
    if (!match || match.index === undefined) {
      nodes.push(rest);
      break;
    }
    if (match.index > 0) nodes.push(rest.slice(0, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${index++}`;
    if (token.startsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={key} className="rounded-[5px] bg-white/[0.09] px-1 py-[1px] font-mono text-[11.5px] text-[#ececf2]">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const link = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      const label = link?.[1] ?? token;
      const href = link?.[2] ?? '';
      nodes.push(
        <button
          key={key}
          type="button"
          onClick={() => void openExternal(href)}
          className="text-ink underline decoration-white/30 underline-offset-2 transition hover:decoration-white/70"
        >
          {label}
        </button>,
      );
    } else {
      nodes.push(
        <em key={key} className="italic text-muted">
          {token.slice(1, -1)}
        </em>,
      );
    }
    rest = rest.slice(match.index + token.length);
  }
  return nodes;
}

function parseBlocks(input: string): Block[] {
  const lines = input.replace(/\r/g, '').split('\n');
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let index = 0;

  const flush = () => {
    if (paragraph.length) {
      blocks.push({ kind: 'p', text: paragraph.join(' '), lines: [...paragraph] });
      paragraph = [];
    }
  };

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      flush();
      const language = trimmed.slice(3).trim().toLowerCase();
      const body: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        body.push(lines[index]);
        index += 1;
      }
      index += 1;
      blocks.push({ kind: 'code', language: language || 'text', code: body.join('\n') });
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flush();
      blocks.push({ kind: 'h', level: heading[1].length, text: heading[2] });
      index += 1;
      continue;
    }

    if (BULLET.test(line)) {
      flush();
      const items: string[] = [];
      while (index < lines.length && BULLET.test(lines[index])) {
        items.push(lines[index].replace(BULLET, ''));
        index += 1;
      }
      blocks.push({ kind: 'ul', items });
      continue;
    }

    if (NUMBERED.test(line)) {
      flush();
      const items: string[] = [];
      while (index < lines.length && NUMBERED.test(lines[index])) {
        items.push(lines[index].replace(NUMBERED, ''));
        index += 1;
      }
      blocks.push({ kind: 'ol', items });
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      flush();
      const quoted: string[] = [];
      while (index < lines.length && /^\s*>\s?/.test(lines[index])) {
        quoted.push(lines[index].replace(/^\s*>\s?/, ''));
        index += 1;
      }
      blocks.push({ kind: 'quote', text: quoted.join(' ') });
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flush();
      blocks.push({ kind: 'p', text: '', lines: [] });
      index += 1;
      continue;
    }

    if (!trimmed) {
      flush();
      index += 1;
      continue;
    }

    paragraph.push(trimmed);
    index += 1;
  }

  flush();
  return blocks;
}

/** Renders agent prose: headings, lists, quotes, inline marks and fenced code. */
export function RichText({ text }: { text: string }) {
  const blocks = useMemo(() => parseBlocks(text), [text]);
  return (
    <div className="space-y-2.5 text-[12.6px] leading-[1.7] text-ink">
      {blocks.map((block, index) => {
        const key = `b-${index}`;
        if (block.kind === 'code') {
          return (
            <CodeBlock
              key={key}
              code={block.code}
              language={block.language}
              label={block.language}
              copyable
              maxHeight="280px"
              wrap
            />
          );
        }
        if (block.kind === 'h') {
          return (
            <p
              key={key}
              className={`font-semibold text-white ${block.level <= 2 ? 'text-[13px]' : 'text-[12.5px]'}`}
            >
              {renderInline(block.text, key)}
            </p>
          );
        }
        if (block.kind === 'ul') {
          return (
            <ul key={key} className="space-y-1.5">
              {block.items.map((item, itemIndex) => (
                <li key={`${key}-${itemIndex}`} className="flex gap-2.5">
                  <span className="mt-[8px] h-[3.5px] w-[3.5px] shrink-0 rounded-full bg-white/40" />
                  <span className="min-w-0 flex-1">{renderInline(item, `${key}-${itemIndex}`)}</span>
                </li>
              ))}
            </ul>
          );
        }
        if (block.kind === 'ol') {
          return (
            <ol key={key} className="space-y-1.5">
              {block.items.map((item, itemIndex) => (
                <li key={`${key}-${itemIndex}`} className="flex gap-2">
                  <span className="w-4 shrink-0 pt-[1px] font-mono text-[11px] text-white/40">{itemIndex + 1}.</span>
                  <span className="min-w-0 flex-1">{renderInline(item, `${key}-${itemIndex}`)}</span>
                </li>
              ))}
            </ol>
          );
        }
        if (block.kind === 'quote') {
          return (
            <p key={key} className="rounded-[10px] bg-white/[0.04] px-2.5 py-1.5 text-muted">
              {renderInline(block.text, key)}
            </p>
          );
        }
        if (!block.text) return <span key={key} className="block h-1" />;
        const looksLikeList =
          block.lines.length >= 2 && block.lines.every((line) => /^[A-Z0-9"“].{12,200}[.!?:]$/.test(line));
        if (looksLikeList) {
          return (
            <ul key={key} className="space-y-1.5">
              {block.lines.map((line, itemIndex) => (
                <li key={`${key}-${itemIndex}`} className="flex gap-2.5">
                  <span className="mt-[8px] h-[3.5px] w-[3.5px] shrink-0 rounded-full bg-white/40" />
                  <span className="min-w-0 flex-1">{renderInline(line, `${key}-${itemIndex}`)}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={key} className="whitespace-pre-wrap">
            {renderInline(block.text, key)}
          </p>
        );
      })}
    </div>
  );
}
