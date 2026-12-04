import { useCallback, useSyncExternalStore } from 'react'
import { jarakMeter } from './rekamPerjalanan'
import { saatSesiBerakhir } from './bersihkanSesi'

// Garis rute riwayat mengikuti jalan. Titik GPS yang rapat dipakai apa adanya; bagian yang bolong (layar mati, pindah
// app, atau data contoh demo yang hanya punya dua ujung) tidak ditarik garis lurus, tetapi diisi rute jalan dari OSRM.
const SERVER_RUTE = 'https://router.project-osrm.org/route/v1/driving'
const KUNCI = 'goyan:rute-riwayat'
const BOLONG_METER = 150
const MAKS_SIMPAN = 80

function muat() {
  try { return JSON.parse(localStorage.getItem(KUNCI)) || {} } catch { return {} }
}

let simpanan = muat()
let versi = 0
const diminta = new Set()
const pendengar = new Set()
let antrean = Promise.resolve()

saatSesiBerakhir(() => {
  simpanan = {}
  diminta.clear()
  try { localStorage.removeItem(KUNCI) } catch { /* abaikan */ }
})

// permintaan dijalankan satu per satu supaya layanan rute umum tidak dibanjiri
function minta(kunci, a, b) {
  if (diminta.has(kunci)) return
  diminta.add(kunci)
  antrean = antrean.then(() =>
    fetch(`${SERVER_RUTE}/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`rute ${res.status}`))))
      .then((data) => {
        const koordinat = data?.routes?.[0]?.geometry?.coordinates
        if (!koordinat?.length) return
        simpanan = Object.fromEntries([...Object.entries(simpanan), [kunci, koordinat.map(([lng, lat]) => [lat, lng])]].slice(-MAKS_SIMPAN))
        try { localStorage.setItem(KUNCI, JSON.stringify(simpanan)) } catch { /* penuh: cukup di memori */ }
        versi += 1
        pendengar.forEach((f) => f())
      })
      .catch(() => { diminta.delete(kunci) /* gagal: garisnya lurus dulu, dicoba lagi saat dibuka berikutnya */ })
  )
}

// data contoh demo hanya punya dua ujung: warna statusnya dibagi menurut lama tiap status
function warnaiContoh(jalur, status) {
  const total = status.reduce((n, s) => n + s.sampai - s.dari, 0) || 1
  const urutan = ['siap', 'otw', 'tunggu', 'antar']
  return jalur.map((p, i) => {
    let sisa = (i / jalur.length) * total
    const s = status.find((x) => (sisa -= x.sampai - x.dari) < 0) || status[status.length - 1]
    return [p[0], p[1], Math.max(0, urutan.indexOf(s?.id))]
  })
}

function susun(data) {
  if (!data || data.jalur.length < 2) return data
  const hasil = [data.jalur[0]]
  let berubah = false
  for (let i = 1; i < data.jalur.length; i += 1) {
    const a = data.jalur[i - 1]
    const b = data.jalur[i]
    if (jarakMeter(a, b) > BOLONG_METER) {
      const kunci = `${a[0]},${a[1]};${b[0]},${b[1]}`
      const isi = simpanan[kunci]
      if (isi) {
        berubah = true
        isi.forEach((p) => hasil.push([p[0], p[1], a[2]]))
      } else minta(kunci, a, b)
    }
    hasil.push(b)
  }
  if (!berubah) return data
  const jalur = data.contoh ? warnaiContoh(hasil, data.status) : hasil
  return { ...data, jalur, jarak: jalur.reduce((n, p, i) => (i ? n + jarakMeter(jalur[i - 1], p) : 0), 0) }
}

export function useRapikanRute() {
  const v = useSyncExternalStore(
    (f) => { pendengar.add(f); return () => pendengar.delete(f) },
    () => versi
  )
  return useCallback((data) => susun(data), [v])
}
