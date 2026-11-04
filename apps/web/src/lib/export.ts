import { formatTanggalWaktu, todayWib } from '@simantap/shared';

// Library ekspor dimuat saat tombol ditekan (code-split) agar bundle utama tetap kecil.

export const dateStamp = () => todayWib();
const PLN_BLUE = '005999';

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ExcelColumn<T> {
  header: string;
  value: (row: T, index: number) => string | number | null;
  width?: number;
  /** Format angka Excel, mis. '#,##0' untuk rupiah. */
  numFmt?: string;
}

export async function exportExcel<T>(opts: { filename: string; sheet: string; title?: string[]; columns: ExcelColumn<T>[]; rows: T[] }) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SIMANTAP';
  const ws = wb.addWorksheet(opts.sheet);
  const title = opts.title ?? [];
  title.forEach((t, i) => {
    const cell = ws.getCell(i + 1, 1);
    cell.value = t;
    cell.font = { bold: i < 2, size: i === 0 ? 13 : 11 };
  });
  const headerRow = ws.getRow(title.length ? title.length + 2 : 1);
  opts.columns.forEach((c, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = c.header;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${PLN_BLUE}` } };
    cell.alignment = { vertical: 'middle', wrapText: true };
    ws.getColumn(i + 1).width = c.width ?? 16;
    if (c.numFmt) ws.getColumn(i + 1).numFmt = c.numFmt;
  });
  opts.rows.forEach((r, idx) => ws.addRow(opts.columns.map((c) => c.value(r, idx))));
  ws.views = [{ state: 'frozen', ySplit: headerRow.number }];
  ws.autoFilter = { from: { row: headerRow.number, column: 1 }, to: { row: headerRow.number, column: opts.columns.length } };
  download(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), opts.filename);
}

export interface PdfOptions {
  filename: string;
  kop: string;
  title: string;
  meta: string[];
  head: string[];
  body: (string | number)[][];
  /** Gambar tambahan di bawah tabel (mis. blok tanda tangan); menerima posisi Y terakhir. */
  after?: (doc: import('jspdf').jsPDF, y: number) => void;
  /** true → buka dialog cetak alih-alih mengunduh. */
  print?: boolean;
}

export async function exportPdf(o: PdfOptions) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const x = 14;
  doc.setFont('helvetica', 'bold').setFontSize(12).text(o.kop, x, 14);
  doc.setFontSize(11).text(o.title, x, 21);
  doc.setFont('helvetica', 'normal').setFontSize(8.5);
  const meta = [...o.meta, `Dicetak: ${formatTanggalWaktu(new Date())} WIB`];
  meta.forEach((m, i) => doc.text(m, x, 27 + i * 4.5));
  autoTable(doc, {
    head: [o.head],
    body: o.body,
    startY: 27 + meta.length * 4.5 + 2,
    styles: { fontSize: 7, cellPadding: 1.5, overflow: 'linebreak' },
    headStyles: { fillColor: [0, 89, 153], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    margin: { left: x, right: x },
    didDrawPage: () => {
      const page = doc.getCurrentPageInfo().pageNumber;
      doc.setFontSize(7).setTextColor(120).text(`SIMANTAP · Halaman ${page}`, doc.internal.pageSize.getWidth() - x, doc.internal.pageSize.getHeight() - 6, { align: 'right' });
      doc.setTextColor(0);
    },
  });
  o.after?.(doc, (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY);
  if (o.print) {
    doc.autoPrint();
    window.open(doc.output('bloburl'), '_blank');
  } else doc.save(o.filename);
}
