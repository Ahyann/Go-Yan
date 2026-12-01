import { useEffect, useRef, useState } from 'react'

// Arah gerak motor (derajat, searah jarum jam dari utara) dihitung dari dua posisi berurutan, bukan dari sensor arah
// HP, karena sensor itu tidak akurat di dalam bodi motor dan butuh izin tambahan. Titik yang terlalu dekat dilewati
// supaya goyangan GPS saat berhenti tidak memutar-mutar arah.
const JARAK_MINIMUM_METER = 8
const RADIUS_BUMI = 6371000

const keRad = (d) => (d * Math.PI) / 180

function jarakMeter([lat1, lng1], [lat2, lng2]) {
  const dLat = keRad(lat2 - lat1)
  const dLng = keRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(keRad(lat1)) * Math.cos(keRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * RADIUS_BUMI * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function arahDerajat([lat1, lng1], [lat2, lng2]) {
  const y = Math.sin(keRad(lng2 - lng1)) * Math.cos(keRad(lat2))
  const x = Math.cos(keRad(lat1)) * Math.sin(keRad(lat2)) - Math.sin(keRad(lat1)) * Math.cos(keRad(lat2)) * Math.cos(keRad(lng2 - lng1))
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

// posisi: [lat, lng] atau null (referensi stabil, berubah hanya kalau koordinatnya berubah). Hasilnya null sampai
// motor sudah berpindah cukup jauh, dan arah terakhir dipertahankan selama motor berhenti.
export function useArahGerak(posisi) {
  const [arah, setArah] = useState(null)
  const titikRef = useRef(null)
  const arahRef = useRef(null)

  useEffect(() => {
    if (!posisi) {
      titikRef.current = null
      arahRef.current = null
      setArah(null)
      return
    }
    const titik = titikRef.current
    if (!titik) {
      titikRef.current = posisi
      return
    }
    if (jarakMeter(titik, posisi) < JARAK_MINIMUM_METER) return
    const baru = arahDerajat(titik, posisi)
    const lama = arahRef.current
    // dihaluskan lewat jalur putar terpendek supaya satu titik GPS yang meleset tidak membanting arah
    const halus = lama == null ? baru : (lama + (((baru - lama + 540) % 360) - 180) * 0.6 + 360) % 360
    titikRef.current = posisi
    arahRef.current = halus
    setArah(halus)
  }, [posisi])

  return arah
}
