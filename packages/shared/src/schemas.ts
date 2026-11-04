import { z } from 'zod';
import { BIDANG_MATERIALS, KLASIFIKASIS, KLASIFIKASI_FINALS, KONDISIS, ROLES, SATUANS } from './enums';
import { todayWib } from './format';

const wajib = (field: string) => z.string().trim().min(1, `${field} wajib diisi`);
// Angka dari form/multipart: string kosong = belum diisi (bukan 0, yang dihasilkan coerce bawaan).
const angka = (field: string) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), z.coerce.number({ error: `${field} wajib diisi` }));

export const loginSchema = z.object({
  identifier: wajib('Email/NIP'),
  password: wajib('Password'),
});

export const changePasswordSchema = z.object({
  oldPassword: wajib('Password lama'),
  newPassword: z.string().min(8, 'Password baru minimal 8 karakter'),
});

// Field teks form inventarisasi (§6.3). Dikirim sebagai multipart, jadi angka di-coerce.
export const materialCreateSchema = z
  .object({
    kodeMaterial: wajib('Kode material'),
    namaMaterial: wajib('Nama material').max(200, 'Nama material maksimal 200 karakter'),
    nomorAset: z.string().trim().optional().transform((v) => v || null),
    categoryId: wajib('Kategori'),
    bidang: z.enum(BIDANG_MATERIALS, 'Bidang pengusul wajib dipilih'),
    locationId: z.string().trim().optional().transform((v) => v || null),
    lokasiLainnya: z.string().trim().optional().transform((v) => v || null),
    jumlah: angka('Jumlah').pipe(z.number().int('Jumlah harus bilangan bulat').min(1, 'Jumlah minimal 1')),
    satuan: z.enum(SATUANS, 'Satuan wajib dipilih'),
    kondisi: z.enum(KONDISIS, 'Kondisi fisik wajib dipilih'),
    tanggalInventarisasi: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal inventarisasi tidak valid')
      .refine((d) => d <= todayWib(), 'Tanggal inventarisasi tidak boleh di masa depan'),
    lamaIdleBulan: angka('Lama idle').pipe(z.number().min(0, 'Lama idle minimal 0').multipleOf(0.5, 'Lama idle kelipatan 0,5 bulan')),
    nilaiEstimasi: angka('Estimasi nilai').pipe(z.number().int('Estimasi nilai harus rupiah bulat').min(0, 'Estimasi nilai minimal 0')),
    klasifikasiAwal: z.enum(KLASIFIKASIS, 'Klasifikasi awal wajib dipilih'),
    alasanIdle: wajib('Alasan / latar belakang idle'),
    deskripsiKondisi: z.string().trim().optional().transform((v) => v || 'Pemeriksaan visual fisik di unit.'),
    dokumenPendukungNama: z.string().trim().optional().transform((v) => v || null),
    catatanOperator: z.string().trim().optional().transform((v) => v || null),
  })
  .refine((m) => m.locationId || m.lokasiLainnya, { path: ['locationId'], message: 'Lokasi material wajib diisi' });

export const validateSchema = z.object({
  klasifikasiFinal: z.enum(KLASIFIKASI_FINALS, 'Klasifikasi final wajib Aset Tetap, Inventory, atau Limbah/Scrap'),
  catatanAkuntansi: wajib('Catatan telaah akuntansi'),
  tindakanEksekusi: z.string().trim().optional(),
});

export const approveSchema = z.object({ catatanManajemen: z.string().trim().optional() });
export const rejectSchema = z.object({ alasanPenolakan: wajib('Alasan penolakan') });
export const executeSchema = z.object({ nomorSurat: wajib('Nomor surat/BA eksekusi'), catatan: z.string().trim().optional() });

export const userBaseSchema = z.object({
  role: z.enum(ROLES, 'Hak akses wajib dipilih'),
  name: wajib('Nama lengkap'),
  nip: wajib('NIP'),
  skRole: wajib('Peran dalam SK'),
  position: z.string().trim().optional().default(''),
  bidang: z.string().trim().optional().default(''),
  skNomor: z.string().trim().optional().default(''),
  email: z.email('Email tidak valid').transform((v) => v.toLowerCase()),
});
export const userCreateSchema = userBaseSchema.extend({ password: z.string().min(8, 'Password awal minimal 8 karakter') });

export const locationSchema = z.object({
  name: wajib('Nama lokasi'),
  unit: z.string().trim().optional().default(''),
  code: z.string().trim().optional().default(''),
  description: z.string().trim().optional().default(''),
});
export const categorySchema = z.object({
  name: wajib('Nama kategori'),
  code: z.string().trim().optional().default(''),
  description: z.string().trim().optional().default(''),
});

export type MaterialCreateInput = z.infer<typeof materialCreateSchema>;
