import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from './firebase'
import { firestoreId } from './demoPath'
import { useAuth } from '../context/AuthContext.jsx'
import { catat } from './debugLog'
import { RUMAH_FAJRI } from './constants'

// Titik rumah penumpang. Ini alamat pribadi, jadi sengaja tidak ditulis di kode: akun asli mengambilnya dari Firestore
// `state/tempat` (field `rumah`). Akun demo tidak pernah membacanya.
function bacaTitik(nilai) {
  const lat = Number(nilai?.lat ?? nilai?.latitude)
  const lng = Number(nilai?.lng ?? nilai?.longitude)
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null
}

// Hanya untuk `npm run dev`: VITE_RUMAH_LOKAL="lat,lng" di .env.development.local. Tidak ikut ke hasil build.
function bacaTitikLokal() {
  if (!import.meta.env.DEV || !import.meta.env.VITE_RUMAH_LOKAL) return null
  const [lat, lng] = import.meta.env.VITE_RUMAH_LOKAL.split(',')
  return bacaTitik({ lat, lng })
}
const TITIK_LOKAL = bacaTitikLokal()

// Demo memakai rumah contoh yang posisinya diacak tiap app dibuka, di sekitar satu titik permukiman yang dipilih bebas.
// Titik pusatnya sengaja tidak diturunkan dari rumah asli, supaya alamatnya tidak bisa ditebak dari sebaran demo.
const PUSAT_DEMO = [-6.2045, 106.866]
const SEBARAN_DEMO = 0.004 // derajat, sekitar 450 m ke tiap arah
const TITIK_DEMO = PUSAT_DEMO.map((nilai) => nilai + (Math.random() * 2 - 1) * SEBARAN_DEMO)

export function useRumah() {
  const { user, isDemo } = useAuth()
  const [titik, setTitik] = useState(null)

  useEffect(() => {
    if (!user || isDemo) return undefined
    const berhenti = onSnapshot(
      doc(db, 'state', firestoreId('tempat', isDemo)),
      (snap) => {
        const hasil = bacaTitik(snap.data()?.rumah)
        if (!hasil) catat(snap.exists() ? 'rumah: dokumen state/tempat ada tapi field "rumah" kosong atau bukan lat/lng' : 'rumah: dokumen state/tempat belum dibuat')
        setTitik(hasil)
      },
      (galat) => {
        catat(`rumah: gagal membaca state/tempat (${galat.code}), cek aturan Firestore`)
        setTitik(null)
      }
    )
    return () => {
      berhenti()
      setTitik(null)
    }
  }, [user, isDemo])

  if (isDemo) return TITIK_DEMO
  return TITIK_LOKAL || titik || RUMAH_FAJRI
}
