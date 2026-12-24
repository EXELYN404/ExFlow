import { useState } from 'react';
import { ChevronRight, FileCode2, FileText, Folder, FolderOpen } from 'lucide-react';
import type { TreeNode } from '../lib/types';
import { formatBytes } from './Ui';

function sortNodes(nodes: TreeNode[] = []): TreeNode[] {
  return [...nodes].sort((a, b) => {
    if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

function fileIcon(name: string) {
  if (/\.(tsx?|jsx?|css|json|html|svg)$/.test(name)) return FileCode2;
  return FileText;
}

function Row({
  node,
  depth,
  open,
  toggle,
  selected,
  onSelect,
}: {
  node: TreeNode;
  depth: number;
  open: Record<string, boolean>;
  toggle: (path: string) => void;
  selected: string | null;
  onSelect: (node: TreeNode) => void;
}) {
  const isDir = node.type === 'dir';
  const expanded = isDir ? (open[node.path] ?? depth < 1) : false;
  const Icon = isDir ? (expanded ? FolderOpen : Folder) : fileIcon(node.name);
  const active = selected === node.path;

  return (
    <div>
      <button
        type="button"
        onClick={() => (isDir ? toggle(node.path) : onSelect(node))}
        className={`flex w-full items-center gap-1.5 rounded-[8px] py-[5px] pr-2 text-left transition ${
          active ? 'bg-elevated' : 'hover:bg-elevated/70'
        }`}
        style={{ paddingLeft: 6 + depth * 13 }}
      >
        {isDir ? (
          <ChevronRight
            size={12}
            className={`shrink-0 text-silver transition-transform ${expanded ? 'rotate-90' : ''}`}
          />
        ) : (
          <span className="w-3 shrink-0" />
        )}
        <Icon size={13} className={`shrink-0 ${isDir ? 'text-ink/70' : 'text-muted'}`} strokeWidth={1.9} />
        <span
          className={`min-w-0 flex-1 truncate text-[11.5px] ${
            active ? 'font-medium text-ink' : isDir ? 'font-medium text-ink/85' : 'text-muted'
          }`}
        >
          {node.name}
        </span>
        {!isDir && <span className="shrink-0 text-[9.5px] tabular-nums text-silver">{formatBytes(node.size)}</span>}
      </button>
      {isDir && expanded && (
        <div>
          {sortNodes(node.children).map((child) => (
            <Row
              key={child.path}
              node={child}
              depth={depth + 1}
              open={open}
              toggle={toggle}
              selected={selected}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function FileTree({
  root,
  selected,
  onSelect,
}: {
  root: TreeNode | null;
  selected: string | null;
  onSelect: (node: TreeNode) => void;
}) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  if (!root) {
    return <p className="px-2 py-3 text-[11.5px] text-silver">Struktur folder belum dimuat.</p>;
  }
  const toggle = (path: string) =>
    setOpen((current) => ({ ...current, [path]: !(current[path] ?? path.split('/').length <= 1) }));

  return (
    <div className="min-h-0">
      {sortNodes(root.children).map((child) => (
        <Row
          key={child.path}
          node={child}
          depth={0}
          open={open}
          toggle={toggle}
          selected={selected}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
