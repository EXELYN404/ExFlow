import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import mammoth from 'mammoth';
import { isTauri } from '../lib/api';
import { MIME, blobToBase64, buildDocument, fileName, readWorkbook, type DocSpec } from '../lib/documents';

type Sheet = { names: string[]; rows: (string | number)[][] };

const LABEL: Record<DocSpec['kind'], string> = {
  pdf: 'PDF',
  xlsx: 'XLSX',
  docx: 'DOCX',
  csv: 'CSV',
};

export function DocumentCard({ spec }: { spec: DocSpec }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [active, setActive] = useState(0);
  const [html, setHtml] = useState('');
  const [state, setState] = useState('');

  useEffect(() => {
    let alive = true;
    let objectUrl = '';
    void (async () => {
      try {
        const built = await buildDocument(spec);
        if (!alive) return;
        setBlob(built);
        if (spec.kind === 'pdf') {
          objectUrl = URL.createObjectURL(built);
          setUrl(objectUrl);
        } else if (spec.kind === 'docx') {
          const result = await mammoth.convertToHtml({ arrayBuffer: await built.arrayBuffer() });
          if (alive) setHtml(result.value);
        } else {
          const parsed = await readWorkbook(built);
          if (alive) setSheets(parsed);
        }
      } catch (cause) {
        if (alive) setState(cause instanceof Error ? cause.message : 'Gagal membuat dokumen');
      }
    })();
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [spec]);

  const name = useMemo(() => fileName(spec), [spec]);

  const download = async () => {
    if (!blob) return;
    if (isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const path = await invoke<string>('save_document_file', {
          filename: name,
          base64Data: await blobToBase64(blob),
          mimeType: MIME[spec.kind],
        });
        setState(`Tersimpan di ${path}`);
      } catch (cause) {
        setState(cause instanceof Error ? cause.message : 'Gagal menyimpan');
      }
      return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  };

  const rows = sheets[active]?.rows ?? [];
  const columns = Math.max(1, ...rows.map((row) => row.length));

  return (
    <div className="mt-2 overflow-hidden rounded-[14px] bg-white/[0.04] p-2">
      <div className="mb-2 flex items-center gap-2 px-1">
        {spec.kind === 'xlsx' || spec.kind === 'csv' ? <FileSpreadsheet size={12} className="text-silver" /> : <FileText size={12} className="text-silver" />}
        <p className="min-w-0 flex-1 truncate text-[11px] font-semibold text-ink">{spec.title || name}</p>
        <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.1em] text-silver">
          {LABEL[spec.kind]}
        </span>
      </div>

      {!blob && !state && (
        <div className="grid h-[120px] place-items-center rounded-[10px] bg-canvas/60">
          <Loader2 size={14} className="animate-spin text-silver" />
        </div>
      )}

      {state && !blob && <p className="rounded-[10px] bg-danger/10 px-2 py-1.5 text-[10px] text-danger">{state}</p>}

      {blob && spec.kind === 'pdf' && (
        <iframe title={name} src={url} className="h-[280px] w-full rounded-[10px] border-0 bg-white" />
      )}

      {blob && spec.kind === 'docx' && (
        <div
          className="max-h-[280px] overflow-y-auto rounded-[10px] bg-white px-4 py-3 text-[11.5px] leading-relaxed text-[#1f1f23] [&_h1]:mb-2 [&_h1]:text-[15px] [&_h1]:font-semibold [&_h2]:mb-1.5 [&_h2]:mt-3 [&_h2]:text-[12.5px] [&_h2]:font-semibold [&_li]:ml-4 [&_li]:list-disc [&_p]:mb-1.5"
          dangerouslySetInnerHTML={{ __html: html || '<p>Memuat…</p>' }}
        />
      )}

      {blob && (spec.kind === 'xlsx' || spec.kind === 'csv') && (
        <div className="overflow-hidden rounded-[10px] bg-white">
          {sheets.length > 1 && (
            <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-black/10 bg-[#f4f4f5] px-1.5 py-1">
              {sheets.map((sheet, index) => (
                <button
                  key={sheet.names[0]}
                  type="button"
                  onClick={() => setActive(index)}
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-medium ${
                    index === active ? 'bg-[#18181b] text-white' : 'text-[#52525b]'
                  }`}
                >
                  {sheet.names[0]}
                </button>
              ))}
            </div>
          )}
          <div className="max-h-[260px] overflow-auto">
            <table className="w-full border-collapse text-[10px] text-[#1f1f23]">
              <tbody>
                {rows.slice(0, 60).map((row, rowIndex) => (
                  <tr key={rowIndex} className={rowIndex === 0 ? 'bg-[#f4f4f5] font-semibold' : 'even:bg-[#fafafa]'}>
                    {Array.from({ length: columns }).map((_, cellIndex) => (
                      <td key={cellIndex} className="whitespace-nowrap border border-black/10 px-1.5 py-1">
                        {row[cellIndex] ?? ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => void download()}
        disabled={!blob}
        className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-[10px] bg-ink py-2 text-[11px] font-semibold text-canvas transition active:scale-[0.99] disabled:opacity-40"
      >
        <Download size={11} /> Unduh File ({LABEL[spec.kind]})
      </button>
      {state && blob && <p className="mt-1 truncate px-1 text-[9.5px] text-silver">{state}</p>}
    </div>
  );
}
