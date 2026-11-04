import { BIDANG_MATERIAL, formatAngka, formatRupiah, formatTanggal, KLASIFIKASI, KONDISI, STATUS, effectiveKlasifikasi } from '@simantap/shared';
import { lokasiLabel } from '../../components/ui';
import { api } from '../../lib/api';
import { dateStamp, exportExcel, exportPdf, type ExcelColumn } from '../../lib/export';
import type { MaterialListItem, Page } from '../../lib/types';

// Semua baris sesuai filter aktif (bukan hanya halaman yang tampil).
export const fetchAllMaterials = async (params: URLSearchParams) => {
  const p = new URLSearchParams(params);
  p.delete('page');
  p.set('all', '1');
  return api<Page<MaterialListItem>>(`/materials?${p}`);
};

// FR-DB-06: 16 kolom.
export const MATERIAL_EXCEL_COLUMNS: ExcelColumn<MaterialListItem>[] = [
  { header: 'No', value: (_m, i) => i + 1, width: 6 },
  { header: 'Kode', value: (m) => m.kodeMaterial, width: 16 },
  { header: 'Nama', value: (m) => m.namaMaterial, width: 36 },
  { header: 'Nomor Aset', value: (m) => m.nomorAset ?? '', width: 14 },
  { header: 'Jenis', value: (m) => m.category.name, width: 26 },
  { header: 'Bidang', value: (m) => BIDANG_MATERIAL[m.bidang], width: 14 },
  { header: 'Lokasi', value: (m) => lokasiLabel(m), width: 28 },
  { header: 'Jumlah', value: (m) => `${m.jumlah} ${m.satuan}`, width: 10 },
  { header: 'Kondisi', value: (m) => KONDISI[m.kondisi].label, width: 18 },
  { header: 'Lama Idle (Bulan)', value: (m) => m.lamaIdleBulan, width: 10 },
  { header: 'Estimasi Nilai (Rp)', value: (m) => m.nilaiEstimasi, width: 16, numFmt: '#,##0' },
  { header: 'Klasifikasi Awal', value: (m) => KLASIFIKASI[m.klasifikasiAwal].label, width: 16 },
  { header: 'Klasifikasi Final', value: (m) => (m.klasifikasiFinal ? KLASIFIKASI[m.klasifikasiFinal].label : ''), width: 16 },
  { header: 'Status', value: (m) => STATUS[m.status].label, width: 28 },
  { header: 'Tgl Inventarisasi', value: (m) => formatTanggal(m.tanggalInventarisasi), width: 16 },
  { header: 'Petugas Input', value: (m) => m.inputBy.name, width: 22 },
];

export async function exportMaterialsExcel(params: URLSearchParams) {
  const { items } = await fetchAllMaterials(params);
  await exportExcel({ filename: `SIMANTAP_Database_Material_${dateStamp()}.xlsx`, sheet: 'Database Material', columns: MATERIAL_EXCEL_COLUMNS, rows: items });
  return items.length;
}

// FR-DB-07
export async function exportMaterialsPdf(params: URLSearchParams, filterText: string, print = false) {
  const { items, total, totalNilai } = await fetchAllMaterials(params);
  await exportPdf({
    filename: `SIMANTAP_Laporan_Material_${dateStamp()}.pdf`,
    kop: 'PLN INDONESIA POWER - UBP KEPULAUAN RIAU',
    title: 'DATABASE INVENTARISASI MATERIAL (SIMANTAP)',
    meta: [`Filter: ${filterText || 'Semua material'}`, `Total item: ${total} · Total estimasi nilai: ${formatRupiah(totalNilai)}`],
    head: ['No', 'Kode', 'Nama', 'Bidang', 'Lokasi', 'Jumlah', 'Kondisi', 'Idle', 'Nilai (Rp)', 'Klasifikasi', 'Status', 'Tgl Inv.', 'PIC'],
    body: items.map((m, i) => [
      i + 1,
      m.kodeMaterial,
      m.namaMaterial,
      BIDANG_MATERIAL[m.bidang],
      lokasiLabel(m),
      `${m.jumlah} ${m.satuan}`,
      KONDISI[m.kondisi].label,
      `${formatAngka(m.lamaIdleBulan)} bln`,
      formatRupiah(m.nilaiEstimasi).replace('Rp ', ''),
      KLASIFIKASI[effectiveKlasifikasi(m)].label,
      STATUS[m.status].label,
      formatTanggal(m.tanggalInventarisasi),
      m.inputBy.name,
    ]),
    print,
  });
  return items.length;
}
