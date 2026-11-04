// BR-07, BR-08
export const APP_TIMEZONE = 'Asia/Jakarta';

const num = new Intl.NumberFormat('id-ID');
export const formatRupiah = (n: number) => `Rp ${num.format(Math.round(n))}`;
// Angka umum gaya Indonesia (desimal koma): 1,5
export const formatAngka = (n: number) => num.format(n);

const tanggal = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: APP_TIMEZONE });
export const formatTanggal = (d: Date | string) => tanggal.format(new Date(d));

const tanggalWaktu = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: APP_TIMEZONE,
});
// Disusun dari parts agar hasil tetap "4 Nov 2026 13.52" di semua engine.
export const formatTanggalWaktu = (d: Date | string) => {
  const p = Object.fromEntries(tanggalWaktu.formatToParts(new Date(d)).map((x) => [x.type, x.value]));
  return `${p.day} ${p.month.replace('.', '')} ${p.year} ${p.hour}.${p.minute}`;
};

const jam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: APP_TIMEZONE });
export const formatJam = (d: Date | string | number) => jam.format(new Date(d));

// Tanggal hari ini (YYYY-MM-DD) di zona WIB, untuk default & validasi "tidak di masa depan".
export const todayWib = () => new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIMEZONE }).format(new Date());
