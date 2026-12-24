import { useEffect, useMemo, useState } from 'react';
import { Download, FileText, Plus, Trash2, X } from 'lucide-react';
import { isTauri } from '../lib/api';
import { blobToBase64 } from '../lib/documents';
import { buildInvoice, defaultInvoice, documentNumber, type InvoiceInput } from '../lib/invoice';

const FIELD =
  'w-full rounded-[10px] bg-elevated px-2.5 py-1.5 text-[11.5px] text-ink outline-none placeholder:text-silver';

export function InvoiceSheet({ projectName, onClose }: { projectName: string; onClose: () => void }) {
  const [input, setInput] = useState<InvoiceInput>(() => defaultInvoice(projectName));
  const [url, setUrl] = useState('');
  const [state, setState] = useState('');
  const blob = useMemo(() => buildInvoice(input), [input]);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  const patch = (next: Partial<InvoiceInput>) => setInput((prev) => ({ ...prev, ...next }));

  const patchItem = (index: number, next: Partial<InvoiceInput['items'][number]>) =>
    setInput((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === index ? { ...item, ...next } : item)),
    }));

  const save = async () => {
    const name = `${input.number}.pdf`;
    if (isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const path = await invoke<string>('save_document_file', {
          filename: name,
          base64Data: await blobToBase64(blob),
          mimeType: 'application/pdf',
        });
        setState(`Tersimpan di ${path}`);
      } catch (cause) {
        setState(cause instanceof Error ? cause.message : 'Gagal menyimpan');
      }
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setState(`Diunduh sebagai ${name}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center">
      <div className="flex max-h-[92vh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-[20px] bg-canvas shadow-2xl sm:rounded-[20px]">
        <div className="flex items-center gap-2 border-b border-hairline px-4 py-3">
          <FileText size={14} className="text-silver" />
          <p className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink">Penawaran / Invoice</p>
          <button type="button" onClick={onClose} className="rounded-full bg-elevated p-1.5 text-muted">
            <X size={13} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <div className="mb-2 grid grid-cols-2 gap-1.5">
            {(['quote', 'invoice'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => patch({ kind, number: documentNumber(kind) })}
                className={`rounded-[10px] py-1.5 text-[11px] font-semibold ${
                  input.kind === kind ? 'bg-ink text-canvas' : 'bg-elevated text-muted'
                }`}
              >
                {kind === 'quote' ? 'Penawaran' : 'Invoice'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <label className="text-[9.5px] uppercase tracking-[0.1em] text-silver">
              Nomor
              <input className={`${FIELD} mt-1`} value={input.number} onChange={(e) => patch({ number: e.target.value })} />
            </label>
            <label className="text-[9.5px] uppercase tracking-[0.1em] text-silver">
              Klien
              <input className={`${FIELD} mt-1`} value={input.client} onChange={(e) => patch({ client: e.target.value })} />
            </label>
            <label className="text-[9.5px] uppercase tracking-[0.1em] text-silver">
              Tanggal
              <input type="date" className={`${FIELD} mt-1`} value={input.date} onChange={(e) => patch({ date: e.target.value })} />
            </label>
            <label className="text-[9.5px] uppercase tracking-[0.1em] text-silver">
              Jatuh tempo
              <input type="date" className={`${FIELD} mt-1`} value={input.due} onChange={(e) => patch({ due: e.target.value })} />
            </label>
          </div>

          <p className="mt-3 text-[9.5px] uppercase tracking-[0.1em] text-silver">Item</p>
          <div className="mt-1 space-y-1.5">
            {input.items.map((item, index) => (
              <div key={index} className="flex items-center gap-1.5">
                <input
                  className={`${FIELD} flex-1`}
                  value={item.description}
                  onChange={(e) => patchItem(index, { description: e.target.value })}
                  placeholder="Deskripsi pekerjaan"
                />
                <input
                  className={`${FIELD} w-[52px] text-right`}
                  type="number"
                  value={item.qty}
                  onChange={(e) => patchItem(index, { qty: Number(e.target.value) })}
                />
                <input
                  className={`${FIELD} w-[92px] text-right`}
                  type="number"
                  value={item.price}
                  onChange={(e) => patchItem(index, { price: Number(e.target.value) })}
                />
                <button
                  type="button"
                  onClick={() => patch({ items: input.items.filter((_, i) => i !== index) })}
                  className="rounded-full bg-elevated p-1.5 text-muted"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => patch({ items: [...input.items, { description: '', qty: 1, price: 0 }] })}
            className="mt-1.5 flex items-center gap-1 rounded-full bg-elevated px-2 py-1 text-[10px] text-muted"
          >
            <Plus size={10} /> Tambah item
          </button>

          <div className="mt-3 grid grid-cols-2 gap-1.5">
            <label className="text-[9.5px] uppercase tracking-[0.1em] text-silver">
              Pajak %
              <input
                className={`${FIELD} mt-1`}
                type="number"
                value={input.taxPercent}
                onChange={(e) => patch({ taxPercent: Number(e.target.value) })}
              />
            </label>
            <label className="text-[9.5px] uppercase tracking-[0.1em] text-silver">
              Penandatangan
              <input className={`${FIELD} mt-1`} value={input.signer} onChange={(e) => patch({ signer: e.target.value })} />
            </label>
          </div>

          <label className="mt-2 block text-[9.5px] uppercase tracking-[0.1em] text-silver">
            Catatan
            <textarea
              className={`${FIELD} mt-1 h-16 resize-none`}
              value={input.notes}
              onChange={(e) => patch({ notes: e.target.value })}
            />
          </label>

          <p className="mt-3 text-[9.5px] uppercase tracking-[0.1em] text-silver">Pratinjau</p>
          <iframe title="Pratinjau dokumen" src={url} className="mt-1 h-[300px] w-full rounded-[12px] border-0 bg-white" />
        </div>

        <div className="border-t border-hairline px-4 py-3">
          <button
            type="button"
            onClick={() => void save()}
            className="flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-ink py-2.5 text-[12px] font-semibold text-canvas"
          >
            <Download size={12} /> Simpan PDF ke HP
          </button>
          {state && <p className="mt-1.5 truncate text-center text-[9.5px] text-silver">{state}</p>}
        </div>
      </div>
    </div>
  );
}
