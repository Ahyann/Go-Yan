export const TARIF_PER_RIDE = 32000
export const LOKASI_OFFICE = [-6.2146935, 106.8208587]
// Titik biasa Ahyan menurunkan Fajri dekat kantor, diperkirakan dari tampilan peta (sekitar 150 m dari ikon kantor, ke tenggara)
export const TITIK_TURUN = [-6.21602, 106.82216]
// TODO: sementara ditulis di kode; pindahkan ke Firestore (state/tempat) lalu bersihkan riwayat git sebelum repo dibuka
export const RUMAH_AHYAN = [-6.212139, 106.872278]
export const RUMAH_FAJRI = [-6.212806, 106.872444]
export const LOKASI_UPN = [-6.315979, 106.794749]

export const ROLE = {
  OJEK: 'ojek',
  PENUMPANG: 'penumpang',
}

export const STATUS_BAYAR = {
  BELUM: 'belum',
  LUNAS: 'lunas',
}

export const AKSI = {
  JEMPUT: 'jemput',
  ANTAR: 'antar',
}

export const STATUS_PERMINTAAN = {
  MENUNGGU: 'menunggu',
  DITERIMA: 'diterima',
  DITOLAK: 'ditolak',
}

// Hari yang bisa dijadwalkan: Senin sampai Minggu
export const HARI_KERJA_KEYS = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu']

export const formatRupiah = (angka) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(angka)
