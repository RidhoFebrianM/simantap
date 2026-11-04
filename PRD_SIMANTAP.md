# PRD — SIMANTAP
### Sistem Inventarisasi Material Terintegrasi Akuntansi & Pemeliharaan
**PLN Indonesia Power UBP Kepulauan Riau**

| Elemen | Keterangan |
|---|---|
| Versi dokumen | 1.0 (hasil inspeksi kode aplikasi referensi) |
| Tanggal | 4 November 2026 |
| Referensi | Aplikasi Google AI Studio "SIMANTAP PLN Indonesia Power UBP Kepri" (ID `90402343-fcb9-4c72-9e44-b4bbb60454bd`) |
| Target pembangun | Claude Code |
| Status | Siap implementasi; poin di §17 perlu dijawab pemilik produk, tetapi tidak memblokir MVP |

---

## 0. Cara Membaca Dokumen Ini

- Seluruh fitur, field, status, dan teks antarmuka di dokumen ini **diambil dari kode sumber aplikasi referensi** (dibaca langsung pada 4 Nov 2026), bukan asumsi.
- Aplikasi referensi adalah **prototipe demo**: tidak memiliki login sungguhan, tidak memeriksa hak akses di server, dan memiliki beberapa halaman yang rusak. Bagian §2.3 mendaftar cacat tersebut. **Jangan direplikasi**; ikuti perilaku yang benar sesuai PRD ini.
- Label prioritas: **Must** (wajib MVP), **Should** (dikerjakan setelah Must selesai), **Could** (opsional), **Won't** (tidak dikerjakan di versi ini).

---

## 1. Ringkasan Produk

### 1.1 Deskripsi
SIMANTAP adalah aplikasi web internal untuk mencatat material idle/rusak di unit pembangkit, lalu memprosesnya melalui alur empat tahap: **inventarisasi oleh bidang Operasi/Pemeliharaan → validasi klasifikasi oleh Akuntansi → persetujuan Manajemen → eksekusi dan pengarsipan**. Setiap langkah tercatat di timeline material, audit trail, dan notifikasi peran terkait.

### 1.2 Masalah yang Diselesaikan
| Masalah saat ini | Solusi SIMANTAP |
|---|---|
| Material idle tercatat terpisah di bidang teknis dan akuntansi | Satu database material dengan status alur yang jelas |
| Klasifikasi akuntansi (aset tetap / persediaan / scrap) lambat ditetapkan | Antrean validasi khusus Akuntansi dengan panduan klasifikasi |
| Material idle lama tidak terpantau | Peringatan otomatis material idle > 3 bulan di banner, dashboard, dan monitoring |
| Bukti proses tersebar saat audit (BPKP/KAP/SPI) | Timeline per material, audit trail, dan laporan PDF/Excel siap cetak |

### 1.3 Tujuan dan Indikator Keberhasilan
| Tujuan | Indikator |
|---|---|
| Satu sumber data material idle | 100% usulan penghapusan/scrap unit diinput lewat SIMANTAP |
| Alur dapat ditelusuri | Setiap perubahan status punya entri timeline + audit log dengan pelaku dan waktu |
| Percepatan disposisi | Jumlah material idle > 3 bulan yang belum selesai terlihat real-time di dashboard |
| Siap audit | Laporan rekap dapat diekspor ke PDF dan Excel dengan filter periode, bidang, status, klasifikasi |

---

## 2. Hasil Inspeksi Aplikasi Referensi

### 2.1 Stack Referensi
| Lapisan | Teknologi |
|---|---|
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS 4, lucide-react, motion |
| Backend | Express 4 dalam `server.ts`, dijalankan dengan `tsx`; Vite dipasang sebagai middleware saat dev |
| Penyimpanan | Satu file `data/db.json` (dibaca/ditulis utuh setiap request) |
| Ekspor | `xlsx` (Excel), `jspdf` + `jspdf-autotable` (PDF), `window.print()` |
| Sinkronisasi | Polling `GET /api/sync` setiap 3,5 detik, mengunduh seluruh database |
| AI | Paket `@google/genai` terpasang tetapi **tidak dipakai** di kode mana pun |

### 2.2 Inventaris Halaman Referensi
| ID | Halaman (id tab) | Fungsi |
|---|---|---|
| P-01 | Dashboard (`dashboard`) | 9 kartu KPI, 4 grafik, tabel 7 material terbaru |
| P-02 | Inventarisasi Material (`inventory-form`) | Form 18 field + upload foto |
| P-03 | Database Material (`material-database`) | Tabel, 6 filter, sort, paginasi 10 baris, ekspor Excel/PDF/print |
| P-04 | Validasi Akuntansi (`accounting-validation`) | Antrean `MENUNGGU_VALIDASI_AKUNTANSI` + form validasi |
| P-05 | Approval Manajemen (`management-approval`) | Antrean `MENUNGGU_APPROVAL` + approve/reject |
| P-06 | Monitoring & Tracking (`monitoring`) | Kartu progres per material, 4 tab filter |
| P-07 | Laporan (`reports`) | Filter periode, ringkasan, pratinjau, ekspor, blok tanda tangan BA |
| P-08 | Notifikasi (`notifications`) | Daftar notifikasi |
| P-09 | Activity Log / Audit Trail (`activity-logs`) | Tabel log, filter, ekspor Excel |
| P-10 | Master Data & Users (`master-data`) | Tab: Tim SK & pengguna, Master Lokasi, Master Kategori |
| M-01 | Modal Detail Material (global) | Tab: Rincian & Foto, Timeline, Tindakan & Keputusan |

### 2.3 Cacat Referensi yang Wajib Diperbaiki (Jangan Direplikasi)
| # | Temuan di referensi | Perilaku yang benar di SIMANTAP baru |
|---|---|---|
| D-01 | `POST /api/auth/login` tidak memeriksa password; UI memakai dropdown "ganti peran" tanpa login | Login email/NIP + password (hash bcrypt/argon2), sesi cookie httpOnly |
| D-02 | Semua endpoint tanpa pemeriksaan sesi/peran; identitas pelaku dikirim dari body request | Pelaku diambil dari sesi server; setiap endpoint dijaga peran (§9) |
| D-03 | Password default `password123` tersimpan teks biasa | Password di-hash; seed memakai password dari `.env`, wajib ganti saat login pertama (Should) |
| D-04 | Menu Notifikasi ber-id `notifications-view`, router menunggu `notifications` → halaman tidak tampil | Satu konstanta route per halaman |
| D-05 | Halaman Audit Trail memakai field yang tidak ada (`activityLogs`, `action`, `details`, `kodeMaterial`) → halaman rusak | Pakai model `ActivityLog` di §8 |
| D-06 | Halaman Notifikasi memanggil fungsi yang tidak ada (`markNotificationAsRead`) | Implementasi tandai-baca yang berfungsi |
| D-07 | Status baca notifikasi disimpan global (satu user membaca = semua user dianggap membaca) | Status baca per pengguna |
| D-08 | Form tindakan di modal detail tampil untuk semua peran | Tombol/form aksi hanya untuk peran berwenang; server tetap menolak peran lain |
| D-09 | Kode material otomatis = `jumlah material + 1` → bentrok setelah ada penghapusan; ID dari 4 digit terakhir timestamp → bisa bentrok | Nomor urut dibuat server dalam transaksi, unik per tahun |
| D-10 | Foto disimpan base64 di JSON (limit body 50 MB) | File disimpan di storage (folder `uploads/` atau object storage), DB menyimpan path |
| D-11 | Status `DRAFT`, `INVENTARISASI`, `VALIDASI_AKUNTANSI`, `PROSES_EKSEKUSI` didefinisikan tetapi tidak pernah di-set | Pakai 5 status di §4.2 |
| D-12 | Tombol "Kosongkan Data" (reset database) tampil untuk semua pengguna | Hanya tersedia saat `DEMO_MODE=true` dan untuk ADMIN |
| D-13 | "Template SK" menimpa seluruh user beserta ID → rujukan material ke user lama rusak | Tidak diimplementasikan (Won't); data tim diisi lewat seed/admin |
| D-14 | Hapus user/material menghapus permanen | Soft delete (`deletedAt`/`isActive`) + entri audit log |
| D-15 | Rentang tanggal laporan di-hardcode 2026 | Default 1 Januari s/d 31 Desember tahun berjalan |

---

## 3. Pengguna dan Hak Akses

### 3.1 Peran
| Peran | Padanan di SK Tim Penghapusan | Tanggung jawab |
|---|---|---|
| `OPERATOR` | Anggota Tim Teknis (Operasi/Pemeliharaan/Logistik) | Menginput inventarisasi material, mengunggah foto dan dokumen |
| `AKUNTANSI` | Sekretaris Tim (Verifikasi Aset & Keuangan) | Menetapkan klasifikasi final dan tindakan eksekusi, menyelesaikan eksekusi |
| `MANAJEMEN` | Ketua/Wakil Ketua Tim | Menyetujui atau menolak usulan |
| `ADMIN` | Sekretariat IT & Tata Usaha SK Tim | Mengelola pengguna dan master data, menghapus material |

### 3.2 Matriks Akses Menu
| Menu | OPERATOR | AKUNTANSI | MANAJEMEN | ADMIN |
|---|:-:|:-:|:-:|:-:|
| Dashboard | ✓ | ✓ | ✓ | ✓ |
| Inventarisasi Material | ✓ | – | – | ✓ |
| Database Material | ✓ | ✓ | ✓ | ✓ |
| Validasi Akuntansi | – | ✓ | ✓ (lihat) | ✓ (lihat) |
| Approval Manajemen | – | ✓ (lihat) | ✓ | ✓ (lihat) |
| Monitoring & Tracking | ✓ | ✓ | ✓ | ✓ |
| Laporan | ✓ | ✓ | ✓ | ✓ |
| Notifikasi | ✓ | ✓ | ✓ | ✓ |
| Activity Log | ✓ | ✓ | ✓ | ✓ |
| Master Data & Users | – | – | ✓ (lihat) | ✓ |

Matriks ini mengikuti referensi, kecuali menu Inventarisasi yang di referensi terbuka untuk semua peran; di sini dibatasi agar sesuai §3.3. "(lihat)" berarti halaman dapat dibuka tetapi tombol aksi tidak tampil. Tombol "+ Tambah Material" di Dashboard dan Database Material juga hanya tampil untuk OPERATOR dan ADMIN.

### 3.3 Matriks Aksi (dijaga di server)
| Aksi | Peran yang diizinkan | Status material yang disyaratkan |
|---|---|---|
| Input material baru | OPERATOR, ADMIN | – |
| Ubah data material | Penginput (selama `MENUNGGU_VALIDASI_AKUNTANSI`), ADMIN | Bukan `SELESAI` |
| Validasi akuntansi | AKUNTANSI | `MENUNGGU_VALIDASI_AKUNTANSI` |
| Approve / Reject | MANAJEMEN | `MENUNGGU_APPROVAL` |
| Selesaikan eksekusi | AKUNTANSI, ADMIN (lihat §17 Q-03) | `DISETUJUI` |
| Hapus material (soft delete) | ADMIN | Apa pun |
| Kelola pengguna, lokasi, kategori | ADMIN | – |

Request dengan peran atau status yang tidak sesuai → HTTP 403 / 409 dengan pesan Bahasa Indonesia.

---

## 4. Alur Bisnis

### 4.1 Alur Utama
1. OPERATOR mengisi form inventarisasi dan menyimpan → status `MENUNGGU_VALIDASI_AKUNTANSI`, notifikasi ke AKUNTANSI & ADMIN.
2. AKUNTANSI menetapkan klasifikasi final + catatan telaah (+ tindakan eksekusi opsional) → status `MENUNGGU_APPROVAL`, notifikasi ke MANAJEMEN & ADMIN.
3. MANAJEMEN menyetujui (catatan opsional) → status `DISETUJUI`, notifikasi ke OPERATOR, AKUNTANSI, ADMIN; **atau** menolak dengan alasan wajib → status `DITOLAK`, notifikasi WARNING ke peran yang sama.
4. AKUNTANSI/ADMIN memasukkan nomor surat/BA eksekusi (+ catatan) → status `SELESAI`, notifikasi SUCCESS ke semua peran.

### 4.2 Status Material
| Status | Label UI | Progres | Warna badge |
|---|---|---|---|
| `MENUNGGU_VALIDASI_AKUNTANSI` | Menunggu Validasi Akuntansi | 40% | amber |
| `MENUNGGU_APPROVAL` | Menunggu Approval Manajemen | 70% | purple |
| `DISETUJUI` | Disetujui Manajemen (proses eksekusi) | 85% | teal |
| `DITOLAK` | Ditolak | 50% | rose |
| `SELESAI` | Selesai | 100% | emerald |

Transisi yang sah: `MENUNGGU_VALIDASI_AKUNTANSI → MENUNGGU_APPROVAL → DISETUJUI → SELESAI`, dan `MENUNGGU_APPROVAL → DITOLAK`. Transisi lain ditolak server (HTTP 409).

### 4.3 Timeline Material
Dibuat saat material disimpan, berisi 6 langkah tetap. Setiap langkah: `status` (PENDING / IN_PROGRESS / COMPLETED / REJECTED), `timestamp`, `actorName`, `actorRole`, `notes`.

| Langkah | Saat input | Saat validasi | Saat approve | Saat reject | Saat eksekusi |
|---|---|---|---|---|---|
| TL-1 Material Terdeteksi | COMPLETED (tgl inventarisasi) | | | | |
| TL-2 Inventarisasi | COMPLETED (catatan operator) | | | | |
| TL-3 Validasi Akuntansi | IN_PROGRESS | COMPLETED ("Klasifikasi Final: X. catatan") | | | |
| TL-4 Approval Manajemen | PENDING | IN_PROGRESS | COMPLETED | REJECTED ("Ditolak: alasan") | |
| TL-5 Eksekusi Usulan | PENDING | | IN_PROGRESS ("Eksekusi: tindakan") | | COMPLETED ("Surat/Dokumen: nomor") |
| TL-6 Selesai | PENDING | | | | COMPLETED (aktor: "Sistem SIMANTAP") |

### 4.4 Efek Samping per Transisi
Setiap transisi status dijalankan dalam **satu transaksi database** yang sekaligus: memperbarui material, memperbarui timeline, menulis `ActivityLog`, dan membuat `Notification`.

| Transisi | Aktivitas log | Notifikasi (tipe → target) |
|---|---|---|
| Input baru | "Input Inventarisasi Material Baru" | INFO "Material Baru Menunggu Validasi Akuntansi" → AKUNTANSI, ADMIN. Jika idle > 3 bln: URGENT "Material Idle > 3 Bulan Ditambahkan" → semua peran |
| Validasi | "Validasi Klasifikasi Material" | INFO "Usulan Baru Siap Direview Manajemen" → MANAJEMEN, ADMIN |
| Approve | "Approval Usulan Material" | SUCCESS "Usulan Material Disetujui" → OPERATOR, AKUNTANSI, ADMIN |
| Reject | "Penolakan Usulan Material" | WARNING "Usulan Material Ditolak Manajemen" (berisi alasan) → OPERATOR, AKUNTANSI, ADMIN |
| Eksekusi | "Penyelesaian Eksekusi Material" | SUCCESS "Proses Material Selesai" → semua peran |
| Ubah data | "Update Data Material" | – |
| Hapus | "Penghapusan Data Material" | – |
| Kelola user | "Penambahan / Pembaruan / Penonaktifan Anggota Tim SK" | – |

---

## 5. Ruang Lingkup

### 5.1 Termasuk MVP
Seluruh halaman P-01 s/d P-10 dan modal M-01, login, penjagaan peran di server, upload foto ke storage, ekspor Excel/PDF, notifikasi in-app, audit trail, desain responsif.

### 5.2 Di Luar Ruang Lingkup
| Item | Prioritas | Alasan |
|---|---|---|
| Fitur AI / Gemini | Won't | Tidak dipakai di referensi |
| Template SK yang menimpa semua user | Won't | Merusak rujukan data (D-13) |
| Email/WhatsApp notifikasi | Won't | Tidak ada di referensi |
| Integrasi SAP S/4HANA untuk nomor aset | Won't | Nomor aset diinput manual seperti referensi |
| Tanda tangan digital tersertifikasi | Won't | Referensi hanya menampilkan placeholder "[ Tanda Tangan Digital ]" |
| Pengajuan ulang material ditolak | Could | Tidak ada di referensi (§17 Q-02) |
| Aplikasi native Android/iOS | Won't | Web responsif sudah cukup |

---

## 6. Kebutuhan Fungsional

### 6.1 Autentikasi & Layout
| ID | Kebutuhan | Prioritas | Kriteria penerimaan |
|---|---|---|---|
| FR-AUTH-01 | Halaman login dengan email **atau** NIP + password | Must | Kredensial salah → pesan "Email/NIP atau password salah", tanpa membocorkan mana yang salah |
| FR-AUTH-02 | Sesi cookie httpOnly, SameSite=Lax, Secure di produksi; logout menghapus sesi | Must | Refresh halaman tetap login; setelah logout, endpoint API → 401 |
| FR-AUTH-03 | Batas percobaan login (5 kali gagal / 15 menit per akun & IP) | Should | Percobaan ke-6 → 429 |
| FR-AUTH-04 | Ganti password sendiri dari menu profil | Should | Password lama wajib benar; minimal 8 karakter |
| FR-LAY-01 | Header: nama unit "PLN Indonesia Power — UBP Kepulauan Riau (Tanjung Kasam – Baloi – Air Raja)", pencarian global, indikator sinkron, lonceng notifikasi, menu profil (nama, peran, peran SK, logout) | Must | Semua elemen tampil di desktop; di mobile pencarian bisa dibuka lewat ikon |
| FR-LAY-02 | Pencarian global atas kode, nama, nomor aset, lokasi, nama PIC; hasil berupa dropdown (foto kecil, kode, no. aset, bidang, nama, lokasi, PIC); klik → buka modal detail | Must | Tidak ada hasil → "Tidak ditemukan material yang cocok dengan "{kata}"" |
| FR-LAY-03 | Sidebar: logo/teks "SIMANTAP v1.0 — PLN IP UBP Kepri", kartu pengguna aktif (nama, peran SK, peran, NIP), menu sesuai §3.2 dengan badge jumlah, kartu bantuan alur "Operasi/Pemeliharaan → Validasi Akuntansi → Approval Manajemen → Eksekusi Aset/Stock/Scrap", footer "© 2026 PLN IP UBP Kepri" | Must | Badge: Validasi = jumlah `MENUNGGU_VALIDASI_AKUNTANSI` (amber), Approval = `MENUNGGU_APPROVAL` (ungu), Monitoring = jumlah idle urgent (merah), Notifikasi = belum dibaca (biru). Di mobile sidebar jadi drawer |
| FR-LAY-04 | Banner urgent di atas setiap halaman bila ada material idle > 3 bulan yang belum `SELESAI`/`DITOLAK`: jumlah item, total nilai terikat, tombol "Lihat Semua" (→ Monitoring) dan "PROSES SEKARANG" (buka detail item pertama), chip maks. 4 item | Must | Banner hilang bila tidak ada item urgent |
| FR-LAY-05 | Indikator sinkron: "Database Live" / "Sinkronisasi..." / "Offline Mode" + jam sinkron terakhir; data diperbarui otomatis (polling default 10 detik, dapat diatur lewat env) | Must | Perubahan dari pengguna lain tampil tanpa reload dalam ≤ 1 interval |
| FR-LAY-06 | Dropdown notifikasi di header: 10 terbaru, ikon per tipe, "Tandai Semua Dibaca", klik → tandai baca + buka detail material (atau Monitoring bila tanpa material) | Must | Hitungan belum dibaca berkurang seketika |

### 6.2 Dashboard (P-01)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-DSB-01 | Judul "Dashboard Inventarisasi Material" + subjudul; tombol "+ Tambah Material", "Validasi Akuntansi (n)" (AKUNTANSI/ADMIN), "Approval Manajemen (n)" (MANAJEMEN/ADMIN) | Must |
| FR-DSB-02 | Kartu KPI: Total Material (+ total estimasi Rp), Validasi Akuntansi, Approval Manajer, Idle > 3 Bulan, Aset Tetap, Inventory (Stock), Limbah/Scrap, Sudah Diproses (DISETUJUI + SELESAI). Kartu Validasi/Approval/Idle dapat diklik menuju halamannya | Must |
| FR-DSB-03 | Grafik 1 Status Material (bar horizontal + persen), Grafik 2 Klasifikasi (donut Aset Tetap/Inventory/Limbah), Grafik 3 Umur Idle (< 1 bln, 1–3 bln, > 3 bln), Grafik 4 Bidang Penginput (Pemeliharaan vs Operasi) | Must |
| FR-DSB-04 | Tabel "Material Terbaru" (7 baris): No, Kode (+ no. aset), Nama (+ chip idle bila > 3 bln, lokasi), Bidang, Kondisi, Klasifikasi, Status, Tanggal Input, tombol Detail; tombol "Lihat Seluruh Database (n)" | Must |
| FR-DSB-05 | Empty state: "Belum Ada Data Material" + tombol "+ Input Material Pertama" | Must |

Klasifikasi yang dihitung di semua ringkasan = `klasifikasiFinal` bila ada, selain itu `klasifikasiAwal`.

### 6.3 Form Inventarisasi (P-02)
Judul "Formulir Inventarisasi Material Baru"; info unit dan petugas input; catatan "Setelah disimpan, status otomatis menjadi MENUNGGU VALIDASI AKUNTANSI". Form terbagi 3 seksi.

| No | Field | Tipe | Wajib | Aturan |
|---|---|---|:-:|---|
| 1 | Kode Material | teks | ✓ | Default saran `MTR-{tahun}-{urut 3 digit}` dari server; unik |
| 2 | Nama / Deskripsi Lengkap | teks | ✓ | Maks. 200 karakter |
| 3 | Nomor Aset (SAP) | teks | – | Kosong = non-aset |
| 4 | Kategori / Jenis Material | select dari Master Kategori | ✓ | |
| 5 | Bidang Pengusul | select: PEMELIHARAAN / OPERASI | ✓ | Default dari bidang pengguna |
| 6 | Lokasi Material Ditemukan | select dari Master Lokasi + "Lokasi Lainnya di UBP Kepri" | ✓ | Disimpan sebagai `locationId` (null untuk "Lainnya" + teks bebas) |
| 7 | Jumlah | angka ≥ 1 | ✓ | |
| 8 | Satuan | select: Unit, Set, Pcs, Batang, Meter, Kg, Lot | ✓ | |
| 9 | Kondisi Fisik | select: Baik (Layak Operasi), Rusak Ringan, Rusak Berat, Tidak Layak (Scrap/Limbah) | ✓ | Default Rusak Berat |
| 10 | Tgl Inventarisasi | tanggal | ✓ | Default hari ini; tidak boleh di masa depan |
| 11 | Lama Idle (Bulan) | angka ≥ 0, step 0,5 | ✓ | Tampilkan chip "URGENT > 3 Bln" bila > 3 |
| 12 | Estimasi Nilai (IDR) | angka ≥ 0 | ✓ | Simpan sebagai integer rupiah |
| 13 | Klasifikasi Awal | radio: Aset Tetap (Usulan Penghapusan Aset), Inventory (Stock/Buffer Gudang), Limbah/Scrap (Lelang Scrap Industri), Belum Ditentukan (Butuh telaah akuntansi) | ✓ | Default Aset Tetap |
| 14 | Alasan / Latar Belakang Idle | textarea | ✓ | |
| 15 | Deskripsi Detail Kerusakan | textarea | – | Default "Pemeriksaan visual fisik di unit." |
| 16 | Foto Fisik Material | upload gambar (JPG/PNG/WebP, maks. 10 MB) | ✓ | Preview, "Ganti Foto", "Hapus Foto"; di mobile bisa langsung dari kamera (`capture`) |
| 17 | Dokumen Pendukung / Berita Acara | teks nomor dokumen + upload PDF opsional (maks. 10 MB) | – | |
| 18 | Catatan Operator Lapangan | textarea | – | |

| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-INV-01 | Validasi frontend dan backend dengan pesan per field (mis. "Foto material wajib diunggah sesuai ketentuan SIMANTAP") | Must |
| FR-INV-02 | Tombol "Batal" dan "Simpan & Kirim ke Akuntansi"; tombol nonaktif + spinner saat menyimpan; input tidak hilang bila gagal | Must |
| FR-INV-03 | Modal sukses "Inventarisasi Berhasil Disimpan!" berisi kode, nama, bidang, klasifikasi awal; tombol "Lihat Database" dan "Lihat Detail Item" | Must |
| FR-INV-04 | Foto contoh Unsplash dari referensi **tidak** disertakan | Must |
| FR-INV-05 | Foto tambahan (maks. 4) | Could |

### 6.4 Database Material (P-03)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-DB-01 | Tabel kolom: No, Kode (+ no. aset), Nama (+ jenis), Bidang, Lokasi, Jumlah, Kondisi, Nilai (Rp), Klasifikasi, Status, Tgl Input, Lama Idle, PIC, Aksi (Detail; Hapus hanya ADMIN, dengan konfirmasi) | Must |
| FR-DB-02 | Pencarian (kode, nama, no. aset, lokasi, PIC) + filter Status, Bidang, Klasifikasi, Kondisi, Umur Idle (< 1, 1–3, > 3 bln); tombol "Reset Filter" | Must |
| FR-DB-03 | Sort pada Kode, Nama, Nilai, Tgl Input, Lama Idle (default Tgl Input menurun) | Must |
| FR-DB-04 | Paginasi 10 baris: "Menampilkan a – b dari n data material", "Halaman x / y" | Must |
| FR-DB-05 | Filter, sort, dan paginasi dijalankan di server (query parameter) | Should |
| FR-DB-06 | Ekspor Excel `SIMANTAP_Database_Material_{YYYY-MM-DD}.xlsx` (16 kolom: No, Kode, Nama, Nomor Aset, Jenis, Bidang, Lokasi, Jumlah, Kondisi, Lama Idle, Estimasi Nilai, Klasifikasi Awal, Klasifikasi Final, Status, Tgl Inventarisasi, Petugas Input) sesuai filter aktif | Must |
| FR-DB-07 | Ekspor PDF landscape `SIMANTAP_Laporan_Material_{tanggal}.pdf`: kop "PLN INDONESIA POWER - UBP KEPULAUAN RIAU", judul "DATABASE INVENTARISASI MATERIAL (SIMANTAP)", waktu cetak, total item; header tabel biru `#005999`; tombol Print | Must |
| FR-DB-08 | Di mobile tabel berubah menjadi daftar kartu | Must |

### 6.5 Validasi Akuntansi (P-04)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-VAL-01 | Header "Validasi Klasifikasi Material" (label "MODUL KHUSUS AKUNTANSI"), ringkasan jumlah antrean dan total nilai | Must |
| FR-VAL-02 | Panel panduan 3 kategori: Aset Tetap → Usulan Penghapusan Aset Tetap ke Kantor Pusat; Inventory → Penyesuaian Stock/Buffer Stock Gudang Sentral atau mutasi inter-unit; Limbah/Scrap → Usulan Paket Lelang Scrap | Must |
| FR-VAL-03 | Kartu antrean: foto, kode, no. aset / "Non-Aset", bidang, nama, chip idle, jumlah, kondisi, nilai, klasifikasi awal, alasan idle; tombol "Rincian Lengkap" dan "Validasi Sekarang" | Must |
| FR-VAL-04 | Modal validasi: pilih klasifikasi final (Aset Tetap / Inventory / Limbah-Scrap; default = klasifikasi awal, atau Aset Tetap bila Belum Ditentukan), catatan telaah (wajib), tindakan eksekusi (opsional, teks) → "VALIDASI & LANJUTKAN" | Must |
| FR-VAL-05 | Bila tindakan eksekusi kosong, server mengisi default: ASET_TETAP → "Usulan Penghapusan Aset Tetap ke PLN IP Kantor Pusat"; INVENTORY → "Penyesuaian Stock Persediaan / Buffer Stock Gudang Sentral"; LIMBAH_SCRAP → "Usulan Lelang/Pemusnahan Limbah & Scrap Logam" | Must |
| FR-VAL-06 | Empty state "Seluruh Material Telah Selesai Divalidasi!" | Must |
| FR-VAL-07 | Konfirmasi memakai toast, bukan `alert()` | Must |

### 6.6 Approval Manajemen (P-05)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-APR-01 | Header "Persetujuan (Approval) Usulan Material" (label "MODUL MANAJEMEN UNIT"), jumlah usulan dan "Total Nilai Exposure" | Must |
| FR-APR-02 | Kartu usulan: foto, kode, no. SAP, bidang, chip idle, nama, lokasi, kuantitas, kondisi, blok "Hasil Telaah Akuntansi" (nilai, klasifikasi final, catatan akuntansi); tombol "Buka Audit Trail & Timeline Lengkap", "REJECT", "APPROVE USULAN" | Must |
| FR-APR-03 | Modal approve: catatan opsional (default "Disetujui untuk diproses ke Kantor Pusat / Eksekusi") → "Setujui Sekarang" | Must |
| FR-APR-04 | Modal reject: alasan wajib, keterangan "penolakan wajib mencantumkan alasan tertulis untuk kepatuhan audit" → "Konfirmasi Tolak" | Must |
| FR-APR-05 | Empty state "Tidak Ada Usulan Menunggu Persetujuan" | Must |

### 6.7 Modal Detail Material (M-01)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-DTL-01 | Header: kode, nama, badge status, "PLN Indonesia Power UBP Kepri • bidang • Lokasi"; tombol Print dan Tutup | Must |
| FR-DTL-02 | Tab 1 "Rincian & Foto Material": peringatan idle > 3 bln ("PRIORITAS DISPOSISI"); Informasi Material (kode, no. aset SAP atau "Non-Aktiva (Persediaan/Limbah)", jumlah & satuan, nilai, bidang, lokasi, PIC + NIP); Kondisi & Durasi Idle; Foto & dokumen pendukung (unduh bila ada file); catatan operator; Klasifikasi & Telaah Akuntansi (awal, final, tindakan, catatan, validator + waktu); alasan penolakan bila ada | Must |
| FR-DTL-03 | Tab 2 "Status Proses & Audit Timeline": progress bar persen (§4.2) dan 6 langkah timeline dengan ikon selesai/ditolak/nomor, waktu, PIC, catatan | Must |
| FR-DTL-04 | Tab 3 "Tindakan & Keputusan": form sesuai status **dan** peran — validasi (AKUNTANSI, `MENUNGGU_VALIDASI_AKUNTANSI`), approve/reject (MANAJEMEN, `MENUNGGU_APPROVAL`), eksekusi (AKUNTANSI/ADMIN, `DISETUJUI`: nomor surat/BA wajib, catatan opsional → "SELESAIKAN PROSES SIMANTAP"), ringkasan selesai (`SELESAI`: no. surat, waktu). Peran lain melihat teks "Menunggu tindakan dari {peran}" | Must |
| FR-DTL-05 | Titik merah di tab 3 bila pengguna aktif punya tindakan tertunda pada material ini | Should |
| FR-DTL-06 | Footer: peran aktif, ID material, tanggal dibuat | Must |
| FR-DTL-07 | Edit data material oleh penginput/ADMIN sesuai §3.3 | Should |

### 6.8 Monitoring & Tracking (P-06)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-MON-01 | Header "Monitoring & Tracking Progres Material" | Must |
| FR-MON-02 | Tab filter dengan jumlah: Semua Material, Dalam Proses (MENUNGGU_VALIDASI, MENUNGGU_APPROVAL, DISETUJUI), ⚠️ Idle > 3 Bulan (belum SELESAI), Selesai; pencarian kode/nama/lokasi | Must |
| FR-MON-03 | Kartu per material: kode, status, chip idle, nama, lokasi, nilai, progress bar persen, 4 sub-tahap (Inventarisasi, Validasi, Approval, Eksekusi) dengan persen tiap tahap, tombol "Detail & Aksi" | Must |

### 6.9 Laporan (P-07)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-RPT-01 | Header "Laporan & Cetak Inventarisasi Material" (label "MODUL PELAPORAN EKSEKUTIF") | Must |
| FR-RPT-02 | Parameter: Dari/Sampai Tanggal (berdasarkan tgl inventarisasi), Bidang, Status Alur, Klasifikasi | Must |
| FR-RPT-03 | Ringkasan: total material, total nilai estimasi, usulan disetujui/selesai, jumlah Aset Tetap, jumlah Scrap/Limbah | Must |
| FR-RPT-04 | Tabel pratinjau (No, Kode, Nama, Bidang, Lokasi, Jumlah, Nilai, Klasifikasi, Status) | Must |
| FR-RPT-05 | Ekspor Excel `SIMANTAP_Laporan_Eksekutif_{tanggal}.xlsx` dan PDF `SIMANTAP_Laporan_Resmi_{tanggal}.pdf` (kop "PT PLN INDONESIA POWER - UBP KEPULAUAN RIAU", judul "LAPORAN REKAPITULASI INVENTARISASI MATERIAL (SIMANTAP)", periode & filter, total item & nilai) | Must |
| FR-RPT-06 | Blok "Penetapan & Penandatangan Berita Acara Inventarisasi": nomor SK tim, tempat & tanggal (default "Batam, {tanggal hari ini}"), 3 kolom tanda tangan — Tim Pemeriksa Fisik/Teknis (OPERATOR), Tim Verifikasi Aset & Keuangan (AKUNTANSI), Mengetahui & Menyetujui (MANAJEMEN) — dengan nama, peran SK, NIP dari pengguna aktif masing-masing peran; ikut tercetak dan masuk PDF | Must |
| FR-RPT-07 | Tampilan cetak (`@media print`) menyembunyikan sidebar, header, tombol | Must |

### 6.10 Activity Log / Audit Trail (P-09)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-LOG-01 | Header "Riwayat Aktivitas & Audit Trail" (label "KEPATUHAN AUDIT & TRANSPARANSI") | Must |
| FR-LOG-02 | Tabel: Waktu, Kode Material (klik → detail), Aksi, Petugas, Peran, Status sebelum → sesudah, Rincian | Must |
| FR-LOG-03 | Pencarian (kode, petugas, rincian), filter Peran, filter Jenis Aksi (Input Material Baru, Validasi Akuntansi, Approval Manajemen, Penolakan Manajemen, Eksekusi Selesai, Ubah Data, Hapus Data, Kelola Pengguna) | Must |
| FR-LOG-04 | Ekspor Excel `SIMANTAP_Audit_Trail_{tanggal}.xlsx` | Must |
| FR-LOG-05 | Log hanya bisa ditambah; tidak ada endpoint ubah/hapus log | Must |
| FR-LOG-06 | Paginasi server 25 baris | Should |

### 6.11 Notifikasi (P-08)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-NTF-01 | Header "Notifikasi & Peringatan Sistem"; daftar notifikasi yang `targetRoles`-nya memuat peran pengguna, terbaru di atas | Must |
| FR-NTF-02 | Ikon dan warna per tipe (URGENT merah, WARNING amber, SUCCESS hijau, INFO biru), penanda belum dibaca, tombol "Lihat" (buka detail) dan "Tandai dibaca" | Must |
| FR-NTF-03 | Status baca tersimpan per pengguna (D-07) | Must |

### 6.12 Master Data & Pengguna (P-10)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-MST-01 | Tab "Tim Penghapusan SK & Pengguna": kartu info SK aktif (nomor SK), ringkasan jumlah per peran (Ketua & Manajemen, Sekretaris & Akuntansi, Tim Teknis/Operator, Admin Sistem & IT), pencarian (nama, NIP, peran SK, jabatan, bidang), filter peran | Must |
| FR-MST-02 | Kartu pengguna: inisial, nama, badge "Login Aktif" untuk diri sendiri, NIP, bidang, peran, peran SK, jabatan pokok, nomor SK, email; tombol Edit dan Nonaktifkan (ADMIN) | Must |
| FR-MST-03 | Modal tambah/edit pengguna: Hak Akses (4 kartu peran dengan deskripsi), Nama Lengkap & Gelar*, NIP (unik), Peran dalam SK* (teks + chip saran: 10 peran SK baku dari referensi), Jabatan Pokok, Bidang (Pemeliharaan, Operasi, Keuangan & Akuntansi, Logistik & Pergudangan, Manajemen Unit, Sistem Informasi & IT), Nomor SK, Email korporat (unik), Password awal (hanya saat tambah). Memilih peran mengisi otomatis peran SK, jabatan, bidang default | Must |
| FR-MST-04 | Tidak bisa menonaktifkan diri sendiri maupun ADMIN aktif terakhir | Must |
| FR-MST-05 | Tab "Master Lokasi Unit": form Nama Lokasi*, Unit Pembangkit (PLTU Tanjung Kasam, PLTD Baloi, PLTD Air Raja, PLTD Sekupang, UBP Kepri Logistik Sentral), Kode, Deskripsi; daftar dengan tombol hapus | Must |
| FR-MST-06 | Tab "Master Kategori Material": form Nama*, Kode, Deskripsi; daftar dengan tombol hapus | Must |
| FR-MST-07 | Lokasi/kategori yang sudah dipakai material tidak bisa dihapus permanen; tampilkan pesan dan tawarkan nonaktifkan | Must |
| FR-MST-08 | Fitur "Uji Sebagai User Ini" (impersonasi) dari referensi hanya aktif bila `DEMO_MODE=true`, dan tercatat di audit log | Could |

---

## 7. Aturan Bisnis

| ID | Aturan |
|---|---|
| BR-01 | Material **urgent** = `lamaIdleBulan > 3` dan status bukan `SELESAI`/`DITOLAK`. Dipakai di banner, badge sidebar, KPI, dan Monitoring |
| BR-02 | Kategori umur idle: < 1 bln "Fresh", 1–3 bln "Medium", > 3 bln "URGENT" |
| BR-03 | Klasifikasi efektif = `klasifikasiFinal ?? klasifikasiAwal` |
| BR-04 | Klasifikasi final hanya ASET_TETAP, INVENTORY, atau LIMBAH_SCRAP (tidak boleh BELUM_DITENTUKAN) |
| BR-05 | Catatan telaah akuntansi, alasan penolakan, dan nomor surat/BA eksekusi wajib diisi |
| BR-06 | Kode material unik; nomor urut dibuat server di dalam transaksi |
| BR-07 | Semua nilai uang dalam rupiah bulat, tampil dengan format `Rp 12.000.000` (`Intl.NumberFormat('id-ID')`) |
| BR-08 | Tanggal tampil format Indonesia (`4 November 2026`; tanggal-waktu `4 Nov 2026 13.52`), zona waktu Asia/Jakarta (WIB) |
| BR-09 | Material berstatus `SELESAI` tidak dapat diubah |
| BR-10 | Pelaku setiap aksi diambil dari sesi, bukan dari body request |

---

## 8. Model Data

Gunakan database relasional. Nama tabel/kolom boleh disesuaikan konvensi ORM, tetapi field berikut wajib ada.

**User**: `id`, `name`, `nip` (unik), `email` (unik), `passwordHash`, `role` (OPERATOR/AKUNTANSI/MANAJEMEN/ADMIN), `bidang`, `position`, `skRole`, `skNomor`, `isActive`, `mustChangePassword`, `createdAt`, `updatedAt`.

**Session**: `id`, `userId`, `tokenHash`, `expiresAt` (default 8 jam, diperpanjang saat aktif), `createdAt`.

**Location**: `id`, `code`, `name`, `unit`, `description`, `isActive`.

**Category**: `id`, `code`, `name`, `description`, `isActive`.

**Material**: `id`, `kodeMaterial` (unik), `namaMaterial`, `nomorAset?`, `categoryId`, `bidang` (OPERASI/PEMELIHARAAN), `locationId?`, `lokasiLainnya?`, `jumlah`, `satuan`, `kondisi` (BAIK/RUSAK_RINGAN/RUSAK_BERAT/TIDAK_LAYAK), `tanggalInventarisasi`, `lamaIdleBulan` (desimal), `nilaiEstimasi` (integer), `klasifikasiAwal` (ASET_TETAP/INVENTORY/LIMBAH_SCRAP/BELUM_DITENTUKAN), `klasifikasiFinal?`, `alasanIdle`, `deskripsiKondisi`, `catatanOperator?`, `catatanAkuntansi?`, `catatanManajemen?`, `alasanPenolakan?`, `tindakanEksekusi?`, `nomorSuratEksekusi?`, `catatanEksekusi?`, `status`, `inputById`, `validatedById?`, `validatedAt?`, `decidedById?`, `decidedAt?`, `decision?` (APPROVED/REJECTED), `executedById?`, `executedAt?`, `createdAt`, `updatedAt`, `deletedAt?`.

**MaterialFile**: `id`, `materialId`, `kind` (FOTO_UTAMA/FOTO_TAMBAHAN/DOKUMEN), `path`, `originalName`, `mimeType`, `sizeBytes`, `uploadedById`, `createdAt`. Nomor dokumen pendukung (teks) disimpan di Material sebagai `dokumenPendukungNama?`.

**TimelineStep**: `id`, `materialId`, `stepCode` (TL-1…TL-6), `title`, `order`, `status` (PENDING/IN_PROGRESS/COMPLETED/REJECTED), `timestamp?`, `actorId?`, `actorName?`, `actorRole?`, `notes?`.

**ActivityLog**: `id`, `timestamp`, `userId`, `userName`, `userRole`, `actionType` (INPUT_MATERIAL/VALIDASI_AKUNTANSI/APPROVAL_MANAJEMEN/PENOLAKAN_MANAJEMEN/EKSEKUSI_SELESAI/UPDATE_MATERIAL/HAPUS_MATERIAL/KELOLA_USER/KELOLA_MASTER), `activity` (teks), `materialId?`, `materialKode?`, `materialNama?`, `statusSebelum?`, `statusSesudah?`, `catatan?`. Nama/peran pelaku disalin saat log dibuat agar log tetap terbaca walau pengguna dinonaktifkan.

**Notification**: `id`, `title`, `message`, `type` (INFO/WARNING/SUCCESS/URGENT), `materialId?`, `targetRoles` (array/JSON), `createdAt`.

**NotificationRead**: `notificationId`, `userId`, `readAt` (primary key gabungan).

Index minimal: `Material(status)`, `Material(tanggalInventarisasi)`, `Material(lamaIdleBulan)`, `Material(kodeMaterial)` unik, `ActivityLog(timestamp)`, `ActivityLog(materialId)`, `Notification(createdAt)`.

### 8.1 Seed
- **Lokasi**: TKSM-BLR Area Boiler PLTU Tanjung Kasam; TKSM-TRB Turbine Hall PLTU Tanjung Kasam; ARJ-ENG Engine Room PLTD Air Raja; BLOI-SWG Switchgear Yard PLTD Baloi; GDG-STB Gudang Sentral Logistik Batu Hitam (UBP Kepri Logistik); WTP-TKSM Water Treatment Plant Tanjung Kasam.
- **Kategori**: MEK Mekanikal & Rotating Equipment; ELK Elektrikal & Switchgear; INS Instrumentasi & Kontrol (I&C); PVF Piping, Valve & Fittings; CSF Consumable & Filter; CHM Bahan Kimia & Pelumas.
- **Pengguna**: satu akun per peran dengan nama netral (mis. "Operator Pemeliharaan", "Officer Akuntansi", "Senior Manager", "Administrator"), email `@example.com`, nomor SK default `SK.0024.K/UBP-KPR/2026`, password dari `SEED_DEFAULT_PASSWORD` di `.env`, `mustChangePassword = true`.
- **Material**: kosong (sama dengan referensi). Sediakan skrip terpisah `seed:demo` berisi 10–15 material contoh yang mencakup semua status, untuk pengujian.

---

## 9. API

Semua endpoint di bawah `/api`, JSON, wajib sesi kecuali login dan health. Validasi body memakai skema (zod). Error memakai format `{ "error": "pesan Bahasa Indonesia" }`.

| Method & path | Peran | Keterangan |
|---|---|---|
| `GET /health` | publik | Status server |
| `POST /auth/login` | publik | `{ identifier, password }` → set cookie |
| `POST /auth/logout` | semua | Hapus sesi |
| `GET /auth/me` | semua | Profil pengguna aktif |
| `POST /auth/change-password` | semua | |
| `GET /materials` | semua | Query: `q, status, bidang, klasifikasi, kondisi, idle, from, to, sort, order, page, pageSize` |
| `GET /materials/:id` | semua | Termasuk timeline dan file |
| `GET /materials/next-code` | OPERATOR, ADMIN | Saran kode berikutnya |
| `POST /materials` | OPERATOR, ADMIN | multipart (field + foto + dokumen) |
| `PATCH /materials/:id` | penginput / ADMIN | §3.3 |
| `POST /materials/:id/validate` | AKUNTANSI | `{ klasifikasiFinal, catatanAkuntansi, tindakanEksekusi? }` |
| `POST /materials/:id/approve` | MANAJEMEN | `{ catatanManajemen? }` |
| `POST /materials/:id/reject` | MANAJEMEN | `{ alasanPenolakan }` |
| `POST /materials/:id/execute` | AKUNTANSI, ADMIN | `{ nomorSurat, catatan? }` |
| `DELETE /materials/:id` | ADMIN | Soft delete |
| `GET /files/:id` | semua | Unduh/tampil file dengan pemeriksaan sesi |
| `GET /dashboard/summary` | semua | KPI, data 4 grafik, 7 material terbaru, ringkasan urgent |
| `GET /reports/materials` | semua | Data laporan sesuai filter |
| `GET /activity-logs` | semua | Filter + paginasi |
| `GET /notifications` | semua | Sesuai peran + status baca pengguna |
| `POST /notifications/:id/read`, `POST /notifications/read-all` | semua | Per pengguna |
| `GET/POST/PATCH /users`, `POST /users/:id/deactivate` | ADMIN (GET juga MANAJEMEN) | |
| `GET/POST/PATCH/DELETE /locations`, `/categories` | GET semua; tulis ADMIN | |
| `GET /sync/version` | semua | Mengembalikan `updatedAt` terakhir; klien hanya mengambil ulang data bila berubah |
| `POST /dev/reset` | ADMIN, hanya bila `DEMO_MODE=true` | Reset data demo |

---

## 10. Kebutuhan Non-Fungsional

### 10.1 Keamanan
- Password di-hash (bcrypt cost ≥ 10 atau argon2id); tidak pernah dikirim ke klien.
- Cookie sesi httpOnly, SameSite=Lax, Secure di produksi; proteksi CSRF untuk request yang mengubah data (cek header `Origin` atau token).
- Otorisasi peran dan status di server pada setiap endpoint (§3.3, §9).
- Upload: cek MIME dan ekstensi, batas 10 MB per file, nama file diganti UUID, file disajikan lewat endpoint terautentikasi.
- `helmet`, rate limit login, body limit JSON 1 MB.
- Secret hanya di `.env`; sediakan `.env.example`.
- Stack trace tidak dikirim ke klien di produksi.

### 10.2 Kinerja
- Halaman utama interaktif < 2 detik di jaringan kantor untuk 5.000 material.
- Dashboard memakai satu endpoint agregat; daftar besar dipaginasi di server.
- Polling ringan via `/sync/version`; tidak mengunduh seluruh database tiap interval.
- Foto ditampilkan dengan thumbnail/`loading="lazy"`.

### 10.3 Kegunaan & Bahasa
- Seluruh antarmuka Bahasa Indonesia, memakai istilah referensi (Inventarisasi, Validasi Akuntansi, Approval Manajemen, Eksekusi, Aset Tetap, Inventory, Limbah/Scrap).
- `alert()`/`confirm()` bawaan browser diganti toast dan dialog konfirmasi.
- Setiap proses async punya state loading, sukses, kosong, error; tombol submit nonaktif saat proses.
- Navigasi memakai URL (React Router), sehingga halaman dan detail material bisa dibuka lewat tautan (`/materials/:id`) dan tombol Back browser berfungsi.

### 10.4 Kompatibilitas
- Chrome, Edge, Firefox, Safari versi terbaru; viewport 360 px, 768 px, 1280 px, 1920 px tanpa scroll horizontal yang tidak disengaja.

---

## 11. UI/UX

### 11.1 Struktur Layout
Header atas (tinggi tetap) → di bawahnya sidebar kiri (lebar ±260 px, drawer di < 1024 px) + area konten `max-w-7xl` dengan padding 14/24/32 px (mobile/tablet/desktop). Banner urgent selalu di atas konten.

### 11.2 Design Token (dari referensi)
| Token | Nilai |
|---|---|
| Latar aplikasi | `slate-100` |
| Teks utama | `slate-900`; sekunder `slate-500/600` |
| Primer / aksi | biru (`blue-600`); header tabel PDF `#005999` |
| Warna peran | OPERATOR biru, AKUNTANSI amber, MANAJEMEN ungu, ADMIN rose (`bg-*-100 text-*-800 border-*-200`) |
| Warna status | lihat §4.2 (`bg-*-50 text-*-700 border-*-200`) |
| Warna kondisi | Baik emerald, Rusak Ringan amber, Rusak Berat orange, Tidak Layak rose |
| Warna klasifikasi | Aset Tetap biru, Inventory emerald, Limbah/Scrap amber |
| Urgent | merah (`red-600`) |
| Font | sans-serif sistem / Inter, `antialiased` |
| Ikon | lucide-react |
| Komponen | kartu putih rounded-xl, border tipis slate-200, shadow kecil |

### 11.3 Aset
Jangan memakai logo resmi PLN tanpa file dari pemilik produk. Pakai ikon petir (lucide `Zap`) + teks "SIMANTAP" seperti referensi, dan sediakan slot logo di `public/` yang dapat diganti.

---

## 12. Arsitektur & Teknologi

### 12.1 Stack yang Disarankan
Mempertahankan stack referensi agar mudah dibandingkan, dengan penggantian pada lapisan data dan auth.

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS 4 + lucide-react | Sama dengan referensi |
| Routing & data fetching | React Router + TanStack Query | URL per halaman; cache dan refetch terkontrol |
| Form & validasi | react-hook-form + zod (skema dibagi frontend–backend) | Satu sumber aturan validasi |
| Backend | Express + TypeScript | Sama dengan referensi |
| Database | Prisma + SQLite untuk dev; PostgreSQL untuk produksi (cukup ganti `DATABASE_URL`) | Transaksi, relasi, migrasi |
| Upload | multer → folder `uploads/` (path dapat dikonfigurasi) | Sederhana; mudah dipindah ke object storage |
| Ekspor | `exceljs` (pengganti `xlsx` 0.18.5 yang punya kerentanan diketahui) + jspdf + jspdf-autotable | |
| Test | Vitest, Supertest, Playwright | Unit, API, E2E |

Bila repository sudah berisi kode, ikuti stack yang ada dan catat perbedaannya di README.

### 12.2 Struktur Folder
```
simantap/
├─ apps/
│  ├─ web/            # React + Vite
│  │  └─ src/{routes,components,features,lib,hooks}
│  └─ server/         # Express
│     └─ src/{routes,services,middleware,lib}
├─ packages/shared/   # tipe, enum, skema zod, label & warna status
├─ prisma/            # schema.prisma, migrations, seed.ts, seed-demo.ts
├─ uploads/           # .gitignore
├─ e2e/               # Playwright
├─ .env.example
├─ README.md
└─ PRD_SIMANTAP.md
```
Monorepo ringan dengan npm/pnpm workspaces. Bila dirasa berlebihan untuk tim kecil, satu paket dengan folder `src/client` dan `src/server` juga dapat diterima selama `shared` tetap terpisah.

### 12.3 Variabel Lingkungan (`.env.example`)
`DATABASE_URL`, `SESSION_SECRET`, `SEED_DEFAULT_PASSWORD`, `UPLOAD_DIR`, `MAX_UPLOAD_MB=10`, `SYNC_INTERVAL_MS=10000`, `DEMO_MODE=false`, `APP_TIMEZONE=Asia/Jakarta`, `PORT=3000`.

---

## 13. Pengujian

### 13.1 Wajib
- Unit: aturan transisi status, default tindakan eksekusi, perhitungan KPI/grafik, urgent idle, generator kode, formatter rupiah & tanggal.
- API (Supertest): setiap endpoint untuk peran benar (2xx), peran salah (403), status salah (409), tanpa sesi (401), input tidak valid (400).
- E2E (Playwright): alur penuh 4 peran dari input hingga SELESAI; alur penolakan; ekspor file terunduh; tampilan mobile 360 px.

### 13.2 Test Case Inti
| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| TC-01 | Login dengan password salah | Ditolak, pesan umum, tidak ada sesi |
| TC-02 | OPERATOR menyimpan form tanpa foto | Error "Foto material wajib diunggah…", data form tetap |
| TC-03 | OPERATOR menyimpan material idle 4 bulan | Status MENUNGGU_VALIDASI_AKUNTANSI, TL-1/TL-2 COMPLETED, TL-3 IN_PROGRESS, 2 notifikasi (INFO + URGENT), 1 log, banner urgent muncul |
| TC-04 | OPERATOR memanggil `POST /materials/:id/validate` langsung | 403 |
| TC-05 | AKUNTANSI memvalidasi tanpa catatan | 400 |
| TC-06 | AKUNTANSI memvalidasi sebagai INVENTORY tanpa tindakan | tindakanEksekusi = "Penyesuaian Stock Persediaan / Buffer Stock Gudang Sentral", status MENUNGGU_APPROVAL |
| TC-07 | MANAJEMEN menolak tanpa alasan | 400 |
| TC-08 | MANAJEMEN menolak dengan alasan | DITOLAK, TL-4 REJECTED, notifikasi WARNING, banner tidak lagi menghitung item ini |
| TC-09 | MANAJEMEN menyetujui material yang masih MENUNGGU_VALIDASI | 409 |
| TC-10 | AKUNTANSI menyelesaikan eksekusi dengan nomor BA | SELESAI, TL-5 & TL-6 COMPLETED, progres 100% |
| TC-11 | Dua material disimpan bersamaan | Kode material berbeda |
| TC-12 | ADMIN menghapus material | Hilang dari daftar, masih ada di audit log |
| TC-13 | Pengguna A membaca notifikasi | Status belum dibaca pengguna B tidak berubah |
| TC-14 | Ekspor Excel dengan filter Bidang = OPERASI | Hanya baris OPERASI, nama file sesuai pola |
| TC-15 | Membuka `/materials/:id` langsung dari URL | Modal/halaman detail tampil |
| TC-16 | Viewport 360 px | Sidebar jadi drawer, tabel jadi kartu, tidak ada scroll horizontal |

---

## 14. Tahapan Implementasi

| Tahap | Pekerjaan | Selesai bila |
|---|---|---|
| 1. Fondasi | Setup monorepo, Prisma schema + migrasi + seed, Express, Vite, Tailwind, shared enums/label/warna | `npm run dev` jalan, seed masuk, lint & typecheck lulus |
| 2. Auth & layout | Login/logout/sesi, middleware peran, header, sidebar, routing, banner urgent, toast | Login 4 peran, menu sesuai §3.2 |
| 3. Inventarisasi | Form, upload file, generator kode, timeline, log, notifikasi | TC-02, TC-03, TC-11 lulus |
| 4. Alur | Validasi, approval/reject, eksekusi, modal detail 3 tab | TC-04 s/d TC-10 lulus |
| 5. Data & pantauan | Database Material, Dashboard, Monitoring, Notifikasi, Audit Trail | Semua angka cocok dengan data seed demo |
| 6. Laporan & admin | Laporan + ekspor + blok tanda tangan, Master Data & Pengguna | TC-12, TC-14 lulus |
| 7. QA & rilis | E2E, audit responsif, keamanan dasar, README | §18 terpenuhi |

Setiap tahap diakhiri dengan lint, typecheck, test, dan ringkasan perubahan.

---

## 15. Instruksi untuk Claude Code

1. Baca seluruh PRD ini sebelum membuat file. Rencanakan dulu (plan mode), tunjukkan rencana tahap 1, lalu kerjakan per tahap §14.
2. PRD ini sudah berisi hasil inspeksi referensi; jangan mengarang fitur di luar §6. Bila ada yang ambigu dan tidak tercakup §17, pilih opsi paling sederhana yang konsisten dengan referensi dan catat di `DECISIONS.md`.
3. Jangan mereplikasi cacat §2.3.
4. Satu sumber kebenaran untuk enum, label, warna status, dan skema validasi di `packages/shared`.
5. Setiap transisi status = satu fungsi service dalam satu transaksi (material + timeline + log + notifikasi). Route hanya memvalidasi input, memeriksa peran, lalu memanggil service.
6. Jangan menaruh secret di kode atau repository; jangan memakai data dummy di luar skrip `seed:demo`.
7. Jangan membuat tombol atau menu yang tidak berfungsi.
8. Sebelum menyatakan tahap selesai: jalankan lint, typecheck, test, build; perbaiki kegagalan; laporkan file yang diubah, test yang lulus, dan sisa pekerjaan.

---

## 16. Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Lama idle diinput manual sehingga tidak bertambah seiring waktu | Peringatan urgent terlambat | Q-01; opsi hitung otomatis dari tanggal mulai idle |
| Material ditolak tidak punya jalur lanjut | Pengguna menginput ulang dari nol | Q-02 |
| Hosting di jaringan internal PLN belum diketahui | Konfigurasi deployment berubah | Stack netral (Node + PostgreSQL), Dockerfile disiapkan (Should) |
| File foto membesar | Disk server penuh | Batas 10 MB, kompresi gambar di klien (Could), pindah ke object storage |
| Data riil pegawai di seed | Kebocoran data | Seed memakai nama netral dan domain `example.com` |

---

## 17. Pertanyaan Terbuka (tidak memblokir MVP)

| ID | Pertanyaan | Default sementara |
|---|---|---|
| Q-01 | Apakah lama idle dihitung otomatis dari "tanggal mulai idle" atau tetap input manual? | Input manual, sama dengan referensi |
| Q-02 | Apakah material DITOLAK bisa direvisi dan diajukan ulang? | Tidak; status final |
| Q-03 | Siapa yang berwenang menyelesaikan eksekusi? | AKUNTANSI dan ADMIN |
| Q-04 | Apakah OPERATOR hanya melihat material bidangnya sendiri? | Tidak; semua peran melihat semua material, sama dengan referensi |
| Q-05 | Lokasi unit mana saja yang masuk seed (mis. unit pembangkit lain di bawah UBP Kepri)? | 6 lokasi referensi |
| Q-06 | Server target: on-premise PLN, VPS, atau cloud? | Tidak ditentukan; aplikasi berjalan di Node 20+ dengan PostgreSQL |
| Q-07 | Apakah logo resmi tersedia untuk dipakai? | Ikon + teks |

---

## 18. Definition of Done

- [ ] Semua kebutuhan **Must** di §6 berfungsi dan diuji.
- [ ] Alur penuh dan alur penolakan berjalan dengan 4 akun berbeda.
- [ ] Seluruh cacat §2.3 tidak muncul.
- [ ] Endpoint menolak peran/status yang salah (test API lulus).
- [ ] Angka dashboard, monitoring, dan laporan konsisten untuk data yang sama.
- [ ] Ekspor Excel/PDF dan cetak berfungsi.
- [ ] Tampilan dapat dipakai di 360 px hingga 1920 px.
- [ ] Lint, typecheck, test, dan build lulus.
- [ ] Tidak ada secret di repository; `.env.example` lengkap.
- [ ] README berisi cara instal, menjalankan, seed, akun demo, dan deploy; `DECISIONS.md` mencatat keputusan di luar PRD.
