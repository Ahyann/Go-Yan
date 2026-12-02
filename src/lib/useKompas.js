import { useEffect, useState } from 'react'

// Arah hadap HP dari sensor kompas (derajat, searah jarum jam dari utara), untuk saat motor diam atau pelan: arah
// gerak dari GPS baru berubah setelah berpindah beberapa meter, sehingga panahnya terasa tidak ikut waktu berbelok
// di tempat. Hasilnya null kalau HP tidak punya sensor atau izinnya belum diberikan.
const SELANG_MS = 120
const BEDA_MINIMUM = 3

// iPhone hanya memberi data kompas setelah izin diminta dari ketukan pengguna. Panggil dari handler klik.
export function mintaIzinKompas() {
  const jenis = typeof window !== 'undefined' ? window.DeviceOrientationEvent : null
  if (typeof jenis?.requestPermission === 'function') jenis.requestPermission().catch(() => {})
}

export function useKompas() {
  const [arah, setArah] = useState(null)

  useEffect(() => {
    let terakhir = 0
    let lama = null
    const baca = (e) => {
      let h = null
      if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading // iPhone
      else if (e.absolute && typeof e.alpha === 'number') h = 360 - e.alpha // Android
      if (h == null) return
      h = (h + (window.screen?.orientation?.angle || 0) + 360) % 360
      const kini = performance.now()
      if (kini - terakhir < SELANG_MS) return
      if (lama != null && Math.abs(((h - lama + 540) % 360) - 180) < BEDA_MINIMUM) return
      terakhir = kini
      lama = h
      setArah(h)
    }
    const nama = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'
    window.addEventListener(nama, baca)
    return () => window.removeEventListener(nama, baca)
  }, [])

  return arah
}
