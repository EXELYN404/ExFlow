import { jsPDF } from 'jspdf';

export interface InvoiceItem {
  description: string;
  qty: number;
  price: number;
}

export interface InvoiceInput {
  kind: 'invoice' | 'quote';
  number: string;
  date: string;
  due: string;
  client: string;
  clientAddress: string;
  issuer: string;
  issuerAddress: string;
  items: InvoiceItem[];
  taxPercent: number;
  notes: string;
  signer: string;
}

const rupiah = (value: number) =>
  `Rp ${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value)}`;

const longDate = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
};

export function documentNumber(kind: InvoiceInput['kind'], seed = new Date()) {
  const stamp = `${seed.getFullYear()}${String(seed.getMonth() + 1).padStart(2, '0')}`;
  const serial = String(Math.floor(Math.random() * 900) + 100);
  return `${kind === 'invoice' ? 'INV' : 'QUO'}-${stamp}-${serial}`;
}

export function defaultInvoice(projectName: string): InvoiceInput {
  const today = new Date();
  const due = new Date(today.getTime() + 14 * 86400000);
  return {
    kind: 'quote',
    number: documentNumber('quote', today),
    date: today.toISOString().slice(0, 10),
    due: due.toISOString().slice(0, 10),
    client: 'Nama Klien',
    clientAddress: 'Alamat klien\nKota, kode pos',
    issuer: 'Exelyn Research',
    issuerAddress: 'Jl. Contoh No. 1\nJakarta 12345\nhalo@exelyn.id',
    items: [
      { description: `Pengembangan ${projectName}`, qty: 1, price: 4500000 },
      { description: 'Revisi dan pendampingan 2 minggu', qty: 1, price: 1500000 },
    ],
    taxPercent: 11,
    notes: 'Pembayaran melalui transfer bank. Pelunasan paling lambat pada tanggal jatuh tempo.',
    signer: 'Penanggung Jawab',
  };
}

export function buildInvoice(input: InvoiceInput): Blob {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const left = 56;
  const right = pageWidth - 56;
  const title = input.kind === 'invoice' ? 'INVOICE' : 'PENAWARAN HARGA';
  let y = 64;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(input.issuer, left, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90);
  input.issuerAddress.split('\n').forEach((line, index) => {
    doc.text(line, left, y + 15 + index * 11);
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(20);
  doc.text(title, right, y, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(60);
  doc.text(`No. ${input.number}`, right, y + 16, { align: 'right' });
  doc.text(`Terbit ${longDate(input.date)}`, right, y + 29, { align: 'right' });
  doc.text(`Jatuh tempo ${longDate(input.due)}`, right, y + 42, { align: 'right' });

  y += 66;
  doc.setDrawColor(200);
  doc.setLineWidth(0.7);
  doc.line(left, y, right, y);
  y += 22;

  doc.setFontSize(7.5);
  doc.setTextColor(120);
  doc.text('DITUJUKAN KEPADA', left, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(25);
  doc.text(input.client, left, y + 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90);
  input.clientAddress.split('\n').forEach((line, index) => {
    doc.text(line, left, y + 26 + index * 11);
  });

  y += 26 + input.clientAddress.split('\n').length * 11 + 18;

  const columns = [left, left + 250, left + 320, left + 400, right];
  doc.setFillColor(244, 244, 245);
  doc.rect(left, y - 12, right - left, 22, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(60);
  doc.text('DESKRIPSI', columns[0] + 6, y + 2);
  doc.text('QTY', columns[1], y + 2, { align: 'right' });
  doc.text('HARGA', columns[2], y + 2, { align: 'right' });
  doc.text('JUMLAH', columns[3] + 40, y + 2, { align: 'right' });
  y += 20;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30);
  let subtotal = 0;
  input.items.forEach((item, index) => {
    const line = item.qty * item.price;
    subtotal += line;
    if (index % 2 === 1) {
      doc.setFillColor(250, 250, 250);
      doc.rect(left, y - 10, right - left, 20, 'F');
    }
    const description = doc.splitTextToSize(item.description || '-', 230);
    doc.text(description, columns[0] + 6, y + 2);
    doc.text(String(item.qty), columns[1], y + 2, { align: 'right' });
    doc.text(rupiah(item.price), columns[2], y + 2, { align: 'right' });
    doc.text(rupiah(line), right - 6, y + 2, { align: 'right' });
    y += Math.max(20, description.length * 12 + 8);
  });

  doc.setDrawColor(220);
  doc.line(left, y - 6, right, y - 6);
  y += 10;

  const tax = Math.round((subtotal * input.taxPercent) / 100);
  const total = subtotal + tax;
  const totals = [
    ['Subtotal', rupiah(subtotal)],
    [`Pajak ${input.taxPercent}%`, rupiah(tax)],
    ['Total', rupiah(total)],
  ];
  totals.forEach(([label, value], index) => {
    const bold = index === totals.length - 1;
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 11 : 9);
    doc.setTextColor(bold ? 20 : 80);
    doc.text(label, columns[2] - 30, y, { align: 'right' });
    doc.text(value, right - 6, y, { align: 'right' });
    y += bold ? 20 : 15;
  });

  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90);
  doc.splitTextToSize(input.notes, right - left).forEach((line: string) => {
    doc.text(line, left, y);
    y += 12;
  });

  const signY = Math.min(pageHeight - 96, y + 36);
  doc.setDrawColor(150);
  doc.line(left, signY, left + 170, signY);
  doc.setFontSize(8.5);
  doc.setTextColor(60);
  doc.text(input.signer, left, signY + 14);
  doc.setTextColor(120);
  doc.text(input.issuer, left, signY + 26);

  doc.setFontSize(7.5);
  doc.setTextColor(150);
  doc.text(`Halaman 1 dari 1 · ${input.number}`, pageWidth / 2, pageHeight - 32, { align: 'center' });

  return doc.output('blob');
}
