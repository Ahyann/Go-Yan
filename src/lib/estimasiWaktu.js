// OSRM menghitung waktu tempuh dengan kecepatan jalan lengang, tanpa data macet, jadi di Jakarta hasilnya jauh terlalu
// cepat (rumah ke kantor 25 menit di jam sibuk, OSRM bilang 9-11 menit). Durasinya dikalikan faktor menurut hari dan jam.
// Ini perkiraan kasar, bukan data lalu lintas langsung; angkanya sengaja gampang diubah di sini setelah dicocokkan
// dengan waktu tempuh sebenarnya.
export function faktorMacet(waktu = new Date()) {
  const hari = waktu.getDay() // 0 minggu, 6 sabtu
  const jam = waktu.getHours() + waktu.getMinutes() / 60
  const akhirPekan = hari === 0 || hari === 6
  if (akhirPekan) return jam >= 10 && jam < 21 ? 1.5 : 1.15
  if ((jam >= 6 && jam < 10) || (jam >= 16 && jam < 21)) return 2.3
  if (jam >= 10 && jam < 16) return 1.6
  return 1.15
}

export function perkirakanDurasi(detikOsrm, waktu) {
  return detikOsrm * faktorMacet(waktu)
}

// Jam "HH:MM" dari popup GO menjadi Date hari ini (kalau sudah lewat, besok)
export function waktuDariJam(jamMenit) {
  const [j, m] = String(jamMenit).split(':').map(Number)
  const d = new Date()
  d.setHours(Number.isFinite(j) ? j : d.getHours(), Number.isFinite(m) ? m : 0, 0, 0)
  if (d.getTime() < Date.now() - 30 * 60000) d.setDate(d.getDate() + 1)
  return d
}
