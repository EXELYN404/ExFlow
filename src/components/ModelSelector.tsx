import { useState } from 'react';
import { Check, ChevronDown, Cpu } from 'lucide-react';
import { Sheet } from './Ui';
import type { ModelEntry, ModelGroup } from '../lib/types';

const providerLabel = (id: string) =>
  id === 'free'
    ? 'ExFlow'
    : id === 'openhands'
      ? 'OpenHands'
      : id === 'opencode'
        ? 'OpenCode'
        : id === 'openrouter'
          ? 'OpenRouter'
          : id === 'gemini'
            ? 'Gemini'
            : id === 'custom'
              ? 'Direct'
              : id || 'custom';

export function FreeBadge({ small }: { small?: boolean }) {
  return (
    <span
      className={`shrink-0 rounded-full bg-success/15 font-semibold uppercase tracking-[0.06em] text-success ${
        small ? 'px-1.5 py-[1px] text-[8.5px]' : 'px-2 py-[2px] text-[9px]'
      }`}
    >
      Free
    </span>
  );
}

export function ModelPill({ model, onClick }: { model: ModelEntry | undefined; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-w-0 items-center gap-1.5 rounded-full bg-elevated px-2.5 py-1 text-[10.5px] font-medium text-ink transition active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/15"
    >
      <Cpu size={10} className="shrink-0 text-muted" />
      <span className="truncate">{model?.name ?? 'Pilih model'}</span>
      {model?.is_free && <FreeBadge small />}
      <ChevronDown size={10} className="shrink-0 text-muted" />
    </button>
  );
}

export function ModelSelector({
  groups,
  value,
  onPick,
  open,
  onClose,
  title = 'Pilih model',
}: {
  groups: ModelGroup[];
  value: string;
  onPick: (id: string) => void;
  open: boolean;
  onClose: () => void;
  title?: string;
}) {
  const all = groups.flatMap((group) => group.models);
  const current = all.find((item) => item.id === value);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle="Model gratis di urutan atas. Model berbayar memakai kredit akun Anda."
    >
      <div className="space-y-3">
        {groups.map((group) => (
          <div key={group.id}>
            <div className="mb-1.5 flex items-center gap-2 px-1">
              <span
                className={`h-1.5 w-1.5 rounded-full ${group.id === 'free' ? 'bg-success' : 'bg-silver'}`}
              />
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-silver">
                {group.label}
              </p>
              <span className="h-px flex-1 bg-hairline" />
            </div>
            <div className="space-y-1">
              {group.models.map((model) => {
                const active = model.id === value || (!current && model.id === all[0]?.id);
                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => {
                      onPick(model.id);
                      onClose();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-left transition ${
                      active ? 'bg-white/[0.07]' : 'bg-surface'
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[12px] font-semibold text-ink">{model.name}</span>
                        {model.is_free && <FreeBadge small />}
                        {model.needs_key && (
                          <span className="shrink-0 rounded-full bg-warn/15 px-1.5 py-[1px] text-[8.5px] font-semibold uppercase tracking-[0.06em] text-warn">
                            Butuh kunci
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] text-muted">
                        {providerLabel(model.provider)} · {model.needs_key ? 'Isi kunci di Pengaturan dulu' : model.description}
                      </span>
                    </span>
                    {active && <Check size={14} className="shrink-0 text-ink" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

export function useModelPicker() {
  const [open, setOpen] = useState(false);
  return { open, setOpen };
}
