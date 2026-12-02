import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { perkirakanDurasi } from './estimasiWaktu'

// Rute mengemudi dari layanan OSRM umum (tanpa kunci API). Rute diambil ulang kalau motor sudah bergeser cukup jauh
// dan sudah lewat jedanya, atau kalau tujuannya berubah jauh (misalnya status pindah ke Mengantar, tujuan jadi Office).
const SERVER_RUTE = 'https://router.project-osrm.org/route/v1/driving'
const JEDA_MIN_MS = 15000
const JEDA_TUJUAN_BARU_MS = 2500
const GESER_ULANG_METER = 60
// Motor menyimpang dari garis rute sejauh ini: dianggap lewat jalan lain, rute dicari ulang dari posisi sekarang
const MELENCENG_METER = 45
const JEDA_MELENCENG_MS = 5000
const TUJUAN_BERUBAH_METER = 300

// Dua koordinat dianggap sama kalau tidak jauh berbeda
function jarak(a, b) {
  return L.latLng(a).distanceTo(b)
}

// Jarak terdekat titik ke garis rute (cukup memakai titik-titik garisnya, karena rute OSRM penuh rapat)
function jarakKeGaris(titik, garis) {
  let terdekat = Infinity
  for (const p of garis) {
    const d = jarak(titik, p)
    if (d < terdekat) terdekat = d
  }
  return terdekat
}

// Jarak kumulatif sepanjang garis (meter) dan langkah belokan yang dipetakan ke titik terdekat di garis. Dipakai untuk
// memotong garis di belakang motor dan menghitung jarak ke belokan berikutnya tanpa meminta rute baru.
function hitungKum(garis) {
  const kum = [0]
  for (let i = 1; i < garis.length; i += 1) kum.push(kum[i - 1] + jarak(garis[i - 1], garis[i]))
  return kum
}

function siapkanLangkah(garis, langkahOsrm) {
  const kum = hitungKum(garis)
  const langkah = []
  let dari = 0
  ;(langkahOsrm || []).forEach((l) => {
    const lok = l.maneuver?.location
    if (!lok) return
    const titik = [lok[1], lok[0]]
    let idx = dari
    let terdekat = Infinity
    for (let i = dari; i < garis.length; i += 1) {
      const d = jarak(titik, garis[i])
      if (d < terdekat) { terdekat = d; idx = i }
    }
    dari = idx
    langkah.push({ idx, jenis: l.maneuver.type, arah: l.maneuver.modifier || null, jalan: l.name || '' })
  })
  return { kum, langkah }
}

// Titik di garis yang paling dekat dengan posisi: indeks ruas dan jarak ke ujung ruas berikutnya
function proyeksi(garis, posisi) {
  const k = Math.cos((posisi[0] * Math.PI) / 180)
  const m = (a) => [(a[1] - posisi[1]) * 111320 * k, (a[0] - posisi[0]) * 110540]
  let terbaik = 0
  let jarakMin = Infinity
  for (let i = 0; i < garis.length - 1; i += 1) {
    const [ax, ay] = m(garis[i])
    const [bx, by] = m(garis[i + 1])
    const dx = bx - ax
    const dy = by - ay
    const pj = dx * dx + dy * dy
    const u = pj ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / pj)) : 0
    const d = Math.hypot(ax + u * dx, ay + u * dy)
    if (d < jarakMin) { jarakMin = d; terbaik = i }
  }
  return terbaik
}

// Rute yang dipakai tampilan: garis hanya dari posisi motor ke tujuan (bagian yang sudah dilewati dipotong), sisa
// jarak dan waktu, serta belokan berikutnya.
export function sisaRute(rute, posisi) {
  if (!rute?.garis?.length) return null
  if (!posisi || rute.garis.length < 2) return { ...rute, garisSisa: rute.garis, belokan: null, jarakBelokan: 0 }
  const i = proyeksi(rute.garis, posisi)
  // rute yang dibagikan ke Fajri tidak membawa jarak kumulatif, jadi dihitung di sini
  const kum = rute.kum || hitungKum(rute.garis)
  const total = kum[kum.length - 1] || 1
  const keUjungRuas = jarak(posisi, rute.garis[i + 1])
  const sisa = Math.max(0, total - kum[i + 1] + keUjungRuas)
  const belokan = rute.langkah?.find((l) => l.idx > i && l.jenis !== 'depart') || null
  return {
    ...rute,
    garisSisa: [posisi, ...rute.garis.slice(i + 1)],
    jarak: sisa,
    durasi: rute.durasi * (sisa / total),
    belokan,
    jarakBelokan: belokan ? Math.max(0, kum[belokan.idx] - kum[i + 1] + keUjungRuas) : 0,
  }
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
      const melenceng = Boolean(t.garis) && jarakKeGaris(dari, t.garis) > MELENCENG_METER
      const lewatJeda = sekarang - t.waktu >= (melenceng ? JEDA_MELENCENG_MS : JEDA_MIN_MS)
      const bergeser = melenceng || jarak(t.dari, dari) > GESER_ULANG_METER || jarak(t.ke, ke) > GESER_ULANG_METER
      if (!lewatJeda || !bergeser) return
    } else if (t && sekarang - t.waktu < JEDA_TUJUAN_BARU_MS) {
      return
    }

    terakhirRef.current = { dari, ke, waktu: sekarang }
    if (tujuanBerubah) setRute(null)
    kendaliRef.current?.abort()
    const kendali = new AbortController()
    kendaliRef.current = kendali
    const url = `${SERVER_RUTE}/${dari[1]},${dari[0]};${ke[1]},${ke[0]}?overview=full&geometries=geojson&steps=true`
    fetch(url, { signal: kendali.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`rute ${res.status}`))))
      .then((data) => {
        const jalur = data?.routes?.[0]
        if (!jalur?.geometry?.coordinates?.length) return
        const garis = jalur.geometry.coordinates.map(([lng, lat]) => [lat, lng])
        if (terakhirRef.current) terakhirRef.current.garis = garis
        setRute({
          garis,
          jarak: jalur.distance,
          durasi: perkirakanDurasi(jalur.duration),
          ...siapkanLangkah(garis, jalur.legs?.[0]?.steps),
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
