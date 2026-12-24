import { useEffect, useMemo, useState } from 'react';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import json from 'highlight.js/lib/languages/json';
import bash from 'highlight.js/lib/languages/bash';
import 'highlight.js/styles/github-dark.css';
import { api } from '../lib/api';
import type { TreeNode } from '../lib/types';

hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('css', css);
hljs.registerLanguage('json', json);
hljs.registerLanguage('bash', bash);

const langOf = (path: string) => {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'js' || ext === 'mjs' || ext === 'jsx') return 'javascript';
  if (ext === 'ts' || ext === 'tsx') return 'typescript';
  if (ext === 'html' || ext === 'svg' || ext === 'xml') return 'xml';
  if (ext === 'css') return 'css';
  if (ext === 'json') return 'json';
  if (ext === 'sh') return 'bash';
  return '';
};

function flatten(node: TreeNode | null, out: string[] = []): string[] {
  if (!node) return out;
  for (const child of node.children ?? []) {
    if (child.type === 'file') out.push(child.path);
    else flatten(child, out);
  }
  return out;
}

export function CodeViewer({ projectId }: { projectId: string }) {
  const [files, setFiles] = useState<string[]>([]);
  const [path, setPath] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    void api
      .get<{ tree: TreeNode }>(`/projects/${projectId}/tree`)
      .then((res) => {
        const list = flatten(res.tree);
        setFiles(list);
        setPath((prev) => prev || list[0] || '');
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Folder tidak terbaca'));
  }, [projectId]);

  useEffect(() => {
    if (!path) return;
    void api
      .get<{ content: string }>(`/projects/${projectId}/file?path=${encodeURIComponent(path)}`)
      .then((res) => {
        setContent(res.content);
        setError('');
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'File tidak terbaca'));
  }, [projectId, path]);

  const html = useMemo(() => {
    if (!content) return '';
    const lang = langOf(path);
    try {
      return lang ? hljs.highlight(content, { language: lang }).value : hljs.highlightAuto(content).value;
    } catch {
      return content.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c] ?? c);
    }
  }, [content, path]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <select
        value={path}
        onChange={(event) => setPath(event.target.value)}
        className="mb-1.5 w-full rounded-[10px] bg-elevated px-2 py-1.5 font-mono text-[10px] text-ink outline-none"
      >
        {files.length === 0 && <option value="">Tidak ada file</option>}
        {files.map((file) => (
          <option key={file} value={file}>
            {file}
          </option>
        ))}
      </select>
      {error ? (
        <p className="p-2 text-[10.5px] text-danger">{error}</p>
      ) : (
        <pre className="min-h-0 flex-1 overflow-auto rounded-[10px] bg-[#0d1117] p-2 text-[10px] leading-[1.55]">
          <code className="hljs bg-transparent p-0" dangerouslySetInnerHTML={{ __html: html }} />
        </pre>
      )}
    </div>
  );
}

type TaskPhase = { title: string; items: { done: boolean; text: string }[] };

function parseTasks(markdown: string): TaskPhase[] {
  const phases: TaskPhase[] = [];
  let current: TaskPhase | null = null;
  for (const line of markdown.split('\n')) {
    const heading = line.match(/^##\s+(.*)$/);
    if (heading) {
      current = { title: heading[1].replace(/^Phase\s*/i, 'Fase '), items: [] };
      phases.push(current);
      continue;
    }
    const item = line.match(/^\s*-\s+\[( |x|X)\]\s+(.*)$/);
    if (item && current) {
      current.items.push({ done: item[1].toLowerCase() === 'x', text: item[2] });
    }
  }
  return phases.filter((phase) => phase.items.length > 0);
}

export function TaskBoard({ projectId }: { projectId: string }) {
  const [phases, setPhases] = useState<TaskPhase[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    void api
      .get<{ content: string }>(`/projects/${projectId}/file?path=docs%2FTASKS.md`)
      .then((res) => {
        setPhases(parseTasks(res.content));
        setError('');
      })
      .catch(() => setError('docs/TASKS.md belum ada di proyek ini'));
  }, [projectId]);

  if (error) return <p className="p-2 text-[10.5px] text-silver">{error}</p>;

  const total = phases.reduce((sum, phase) => sum + phase.items.length, 0);
  const done = phases.reduce((sum, phase) => sum + phase.items.filter((item) => item.done).length, 0);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <p className="mb-1.5 text-[10px] text-silver">
        {done}/{total} tugas selesai
      </p>
      <div className="space-y-2">
        {phases.map((phase) => {
          const phaseDone = phase.items.filter((item) => item.done).length;
          return (
            <div key={phase.title} className="rounded-[10px] bg-surface px-2 py-1.5">
              <p className="flex items-center justify-between text-[10px] font-semibold text-ink">
                <span className="truncate">{phase.title}</span>
                <span className="ml-2 shrink-0 text-[9px] font-normal text-silver">
                  {phaseDone}/{phase.items.length}
                </span>
              </p>
              <div className="mt-1 space-y-0.5">
                {phase.items.map((item, index) => (
                  <p key={`${phase.title}-${index}`} className="flex gap-1.5 text-[9.5px] leading-relaxed">
                    <span className={item.done ? 'text-success' : 'text-silver'}>
                      {item.done ? '✓' : '○'}
                    </span>
                    <span className={item.done ? 'text-silver' : 'text-ink'}>{item.text}</span>
                  </p>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
