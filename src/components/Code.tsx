import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import markdown from 'highlight.js/lib/languages/markdown';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';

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
      className={`flex items-center gap-1 rounded-full border border-hairline bg-elevated px-2 py-1 text-[10px] font-medium text-muted transition active:scale-95 ${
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
    <div className="code-surface overflow-hidden rounded-[12px] border border-hairline">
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
}: {
  code: string;
  language?: string;
  label?: string;
  copyable?: boolean;
  onCopied?: () => void;
  maxHeight?: string;
}) {
  const html = useMemo(() => highlight(code.trimEnd(), language), [code, language]);
  return (
    <div className="code-surface overflow-hidden rounded-[12px] border border-hairline">
      {(label || copyable) && (
        <div className="flex items-center justify-between gap-2 border-b border-hairline px-2.5 py-1.5">
          <span className="truncate font-mono text-[9.5px] uppercase tracking-[0.08em] text-silver">
            {label ?? language}
          </span>
          {copyable && <CopyButton value={code} onCopied={onCopied} />}
        </div>
      )}
      <pre
        className="overflow-auto p-2.5 font-mono text-[10.5px] leading-[1.7]"
        style={{ maxHeight }}
      >
        <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}

/** Splits agent prose into paragraphs and fenced code blocks. */
export function RichText({ text }: { text: string }) {
  const parts = useMemo(() => text.split(/```/), [text]);
  return (
    <div className="space-y-2">
      {parts.map((part, index) => {
        if (index % 2 === 1) {
          const lines = part.replace(/^\n/, '').split('\n');
          const maybeLang = lines[0]?.trim() ?? '';
          const hasLang = /^[a-z]{2,12}$/i.test(maybeLang);
          const code = (hasLang ? lines.slice(1) : lines).join('\n');
          return <CodeBlock key={index} code={code} language={hasLang ? maybeLang.toLowerCase() : 'text'} />;
        }
        const trimmed = part.trim();
        if (!trimmed) return null;
        return (
          <p key={index} className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-ink">
            {trimmed}
          </p>
        );
      })}
    </div>
  );
}
