import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'

// Rute mengemudi dari layanan OSRM umum (tanpa kunci API). Rute diambil ulang kalau motor sudah bergeser cukup jauh
// dan sudah lewat jedanya, atau kalau tujuannya berubah jauh (misalnya status pindah ke Mengantar, tujuan jadi Office).
const SERVER_RUTE = 'https://router.project-osrm.org/route/v1/driving'
const JEDA_MIN_MS = 15000
const JEDA_TUJUAN_BARU_MS = 2500
const GESER_ULANG_METER = 60
const TUJUAN_BERUBAH_METER = 300

// Dua koordinat dianggap sama kalau tidak jauh berbeda
function jarak(a, b) {
  return L.latLng(a).distanceTo(b)
}

export function useRute(dari, ke) {
  const [rute, setRute] = useState(null)
  const terakhirRef = useRef(null) // { dari, ke, waktu }
  const kendaliRef = useRef(null)

  useEffect(() => () => kendaliRef.current?.abort(), [])

  useEffect(() => {
    if (!dari || !ke) {
      if (!ke) {
        setRute(null)
        terakhirRef.current = null
      }
      return
    }
    const sekarang = Date.now()
    const t = terakhirRef.current
    const tujuanBerubah = t ? jarak(t.ke, ke) > TUJUAN_BERUBAH_METER : true
    if (t && !tujuanBerubah) {
      const lewatJeda = sekarang - t.waktu >= JEDA_MIN_MS
      const bergeser = jarak(t.dari, dari) > GESER_ULANG_METER || jarak(t.ke, ke) > GESER_ULANG_METER
      if (!lewatJeda || !bergeser) return
    } else if (t && sekarang - t.waktu < JEDA_TUJUAN_BARU_MS) {
      return
    }

    terakhirRef.current = { dari, ke, waktu: sekarang }
    if (tujuanBerubah) setRute(null)
    kendaliRef.current?.abort()
    const kendali = new AbortController()
    kendaliRef.current = kendali
    const url = `${SERVER_RUTE}/${dari[1]},${dari[0]};${ke[1]},${ke[0]}?overview=full&geometries=geojson`
    fetch(url, { signal: kendali.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`rute ${res.status}`))))
      .then((data) => {
        const jalur = data?.routes?.[0]
        if (!jalur?.geometry?.coordinates?.length) return
        setRute({
          garis: jalur.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
          jarak: jalur.distance,
          durasi: jalur.duration,
        })
      })
      .catch(() => { /* gagal atau dibatalkan: rute lama tetap tampil, dicoba lagi setelah jeda */ })
  }, [dari, ke])

  return rute
}

// Garis rute yang dikecilkan untuk dikirim ke Firebase: titik diambil merata dan ujungnya selalu ikut
export function ringkasGaris(garis, maks = 60) {
  if (!garis || garis.length <= maks) return garis || []
  const langkah = (garis.length - 1) / (maks - 1)
  const hasil = []
  for (let i = 0; i < maks; i += 1) hasil.push(garis[Math.round(i * langkah)])
  return hasil
}
