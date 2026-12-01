// Urutan daftar riwayat: yang paling baru di atas, yang paling lama di bawah (tanggal lalu jam). Kalau jamnya sama,
// antar ditaruh di bawah jemput karena antar terjadi lebih dulu.
export function bandingRiwayat(a, b) {
  if (a.tanggal !== b.tanggal) return b.tanggal.localeCompare(a.tanggal)
  const selisihJam = (b.jam || '').localeCompare(a.jam || '')
  if (selisihJam !== 0) return selisihJam
  if (a.aksi !== b.aksi) return a.aksi === 'antar' ? 1 : -1
  return (b.dibuatPada || 0) - (a.dibuatPada || 0)
}
