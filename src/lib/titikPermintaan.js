import { TITIK_TURUN } from './constants'

function baca(nilai) {
  const lat = Number(nilai?.lat)
  const lng = Number(nilai?.lng)
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null
}

// Titik jemput dan titik tujuan sebuah permintaan. Permintaan baru membawa keduanya (`titik`, `titikTujuan`);
// permintaan lama hanya punya aksi dan nama tempat, jadi titiknya ditebak: jemput = Office ke rumah Fajri,
// antar ke Office = rumah Fajri ke Office.
export function titikPermintaan(permintaan, rumahFajri) {
  if (!permintaan) return null
  const jemputLama = permintaan.aksi === 'jemput' ? TITIK_TURUN : rumahFajri
  const antarLama = permintaan.aksi === 'jemput' ? rumahFajri : (permintaan.where === 'Office' ? TITIK_TURUN : rumahFajri)
  return {
    jemput: baca(permintaan.titik) || jemputLama,
    antar: baca(permintaan.titikTujuan) || antarLama,
  }
}
