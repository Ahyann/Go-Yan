import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from './firebase'
import { firestoreId } from './demoPath'
import { useAuth } from '../context/AuthContext.jsx'

// Titik rumah penumpang. Ini alamat pribadi, jadi sengaja tidak ditulis di kode: diambil dari Firestore
// `state/tempat` (field `rumah`), dan akun demo membaca dokumen demonya sendiri.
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

export function useRumah() {
  const { user, isDemo } = useAuth()
  const [titik, setTitik] = useState(null)

  useEffect(() => {
    if (!user) return undefined
    return onSnapshot(
      doc(db, 'state', firestoreId('tempat', isDemo)),
      (snap) => setTitik(bacaTitik(snap.data()?.rumah)),
      () => setTitik(null)
    )
  }, [user, isDemo])

  return TITIK_LOKAL || titik
}
