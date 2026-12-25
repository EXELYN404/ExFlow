import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';

export type DocKind = 'pdf' | 'xlsx' | 'docx' | 'csv';

export interface DocBlock {
  type?: 'heading' | 'text' | 'bullet' | 'separator' | 'table';
  text?: string;
  headers?: string[];
  rows?: (string | number)[][];
}

export interface DocSheet {
  name?: string;
  rows: (string | number)[][];
}

export interface DocSpec {
  kind: DocKind;
  title: string;
  filename?: string;
  blocks?: DocBlock[];
  sheets?: DocSheet[];
}

export const MIME: Record<DocKind, string> = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  csv: 'text/csv',
};

const BLOCK = /```(?:exflow[-_]doc|exflow|json)[ \t]*\n([\s\S]*?)```/g;
// Tool calls are machine instructions, never chat prose.
const TOOL = /<tool[\s\S]*?<\/tool>/g;
const TOOL_OPEN = /<tool[^>]*>[\s\S]*$/;

export function parseDocuments(text: string): { specs: DocSpec[]; text: string } {
  const specs: DocSpec[] = [];
  const stripped = text.replace(BLOCK, (_, body: string) => {
    try {
      const parsed = JSON.parse(body) as DocSpec;
      if (parsed?.kind && MIME[parsed.kind]) specs.push(parsed);
      else return _;
    } catch {
      return _;
    }
    return '';
  });
  return { specs, text: stripped.replace(TOOL, '').replace(TOOL_OPEN, '').replace(/\n{3,}/g, '\n\n').trim() };
}

export function fileName(spec: DocSpec): string {
  if (spec.filename) return spec.filename;
  const slug = (spec.title || 'dokumen')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'dokumen';
  return `${slug}.${spec.kind}`;
}

function cells(block: DocBlock): string[][] {
  const rows = (block.rows ?? []).map((row) => (Array.isArray(row) ? row : [row]).map((cell) => String(cell ?? '')));
  const headers = (block.headers ?? []).map((cell) => String(cell ?? ''));
  return headers.length ? [headers, ...rows] : rows;
}

function blocksOf(spec: DocSpec): DocBlock[] {
  if (spec.blocks?.length) return spec.blocks;
  const rows = spec.sheets?.[0]?.rows ?? [];
  return rows.map((row) => ({ type: 'text' as const, text: row.join(' | ') }));
}

async function pdf(spec: DocSpec): Promise<Blob> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const width = doc.internal.pageSize.getWidth();
  const margin = 56;
  let y = margin;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.splitTextToSize(spec.title || 'Dokumen', width - margin * 2).forEach((line: string) => {
    doc.text(line, margin, y);
    y += 24;
  });
  y += 8;
  doc.setDrawColor(200);
  doc.line(margin, y, width - margin, y);
  y += 22;
  for (const block of blocksOf(spec)) {
    const bottom = () => doc.internal.pageSize.getHeight() - margin;
    if (block.type === 'separator') {
      y += 4;
      doc.setDrawColor(220);
      doc.line(margin, y, width - margin, y);
      y += 16;
      continue;
    }
    if (block.type === 'table') {
      const rows = cells(block);
      if (!rows.length) continue;
      const columns = Math.max(...rows.map((row) => row.length));
      const columnWidth = (width - margin * 2) / columns;
      const rowHeight = 18;
      rows.forEach((row, index) => {
        if (y + rowHeight > bottom()) {
          doc.addPage();
          y = margin;
        }
        if (index === 0 && block.headers?.length) {
          doc.setFillColor(244, 244, 246);
          doc.rect(margin, y - 12, width - margin * 2, rowHeight, 'F');
        }
        doc.setFont('helvetica', index === 0 && block.headers?.length ? 'bold' : 'normal');
        doc.setFontSize(9.5);
        row.forEach((cell, column) => {
          const text = doc.splitTextToSize(cell, columnWidth - 10)[0] ?? '';
          doc.text(text, margin + column * columnWidth + 4, y);
        });
        y += rowHeight;
      });
      doc.setDrawColor(225);
      doc.line(margin, y - 14, width - margin, y - 14);
      y += 10;
      continue;
    }
    const text = block.text ?? '';
    if (!text.trim()) continue;
    const bullet = block.type === 'bullet';
    doc.setFont('helvetica', block.type === 'heading' ? 'bold' : 'normal');
    doc.setFontSize(block.type === 'heading' ? 13 : 11);
    const indent = bullet ? margin + 14 : margin;
    const lines = doc.splitTextToSize(`${bullet ? '•  ' : ''}${text}`, width - margin * 2 - (bullet ? 14 : 0));
    for (const line of lines) {
      if (y > bottom()) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, indent, y);
      y += block.type === 'heading' ? 19 : 16;
    }
    if (block.type === 'heading') y += 4;
  }
  return doc.output('blob');
}

async function sheetBlob(spec: DocSpec, bookType: 'xlsx' | 'csv'): Promise<Blob> {
  const workbook = XLSX.utils.book_new();
  const sheets = spec.sheets?.length ? spec.sheets : [{ name: 'Sheet1', rows: [[spec.title]] }];
  sheets.forEach((sheet, index) => {
    const worksheet = XLSX.utils.aoa_to_sheet(sheet.rows?.length ? sheet.rows : [['']]);
    XLSX.utils.book_append_sheet(workbook, worksheet, (sheet.name || `Sheet${index + 1}`).slice(0, 31));
  });
  if (bookType === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(workbook.Sheets[workbook.SheetNames[0]]);
    return new Blob([csv], { type: MIME.csv });
  }
  const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return new Blob([buffer], { type: MIME.xlsx });
}

async function word(spec: DocSpec): Promise<Blob> {
  const children: (Paragraph | Table)[] = [
    new Paragraph({ text: spec.title || 'Dokumen', heading: HeadingLevel.HEADING_1 }),
  ];
  for (const block of blocksOf(spec)) {
    if (block.type === 'table') {
      const rows = cells(block);
      if (!rows.length) continue;
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: rows.map(
            (row, index) =>
              new TableRow({
                tableHeader: index === 0 && Boolean(block.headers?.length),
                children: row.map(
                  (cell) =>
                    new TableCell({
                      shading: index === 0 && block.headers?.length ? { fill: 'F4F4F6' } : undefined,
                      children: [new Paragraph({ children: [new TextRun({ text: cell, bold: index === 0 && Boolean(block.headers?.length), size: 20 })] })],
                    }),
                ),
              }),
          ),
        }),
      );
      children.push(new Paragraph({ text: '' }));
      continue;
    }
    const text = block.text ?? '';
    if (!text.trim()) continue;
    children.push(
      new Paragraph({
        heading: block.type === 'heading' ? HeadingLevel.HEADING_2 : undefined,
        bullet: block.type === 'bullet' ? { level: 0 } : undefined,
        children: [new TextRun({ text, size: block.type === 'heading' ? 26 : 22 })],
      }),
    );
  }
  return Packer.toBlob(new Document({ sections: [{ children }] }));
}

export async function buildDocument(spec: DocSpec): Promise<Blob> {
  if (spec.kind === 'pdf') return pdf(spec);
  if (spec.kind === 'docx') return word(spec);
  return sheetBlob(spec, spec.kind);
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  buffer.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

export async function readWorkbook(blob: Blob): Promise<{ names: string[]; rows: (string | number)[][] }[]> {
  const workbook = XLSX.read(await blob.arrayBuffer(), { type: 'array' });
  return workbook.SheetNames.map((name) => ({
    names: [name],
    rows: XLSX.utils.sheet_to_json<(string | number)[]>(workbook.Sheets[name], { header: 1, blankrows: false }),
  }));
}
