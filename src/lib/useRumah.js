import { useAuth } from '../context/AuthContext.jsx'
import { RUMAH_FAJRI } from './constants'

// Titik rumah penumpang (Fajri), dipakai kedua akun dan popup GO. Koordinatnya tetap di constants.js; dulu dibaca dari
// Firestore `state/tempat`, tapi dokumen itu bisa berisi titik lain sehingga hasilnya meleset.
// TODO: kalau nanti dipindah ke Firestore, pastikan isinya titik rumah Fajri.
//
// Hanya untuk `npm run dev`: VITE_RUMAH_LOKAL="lat,lng" di .env.development.local. Tidak ikut ke hasil build.
function bacaTitikLokal() {
  if (!import.meta.env.DEV || !import.meta.env.VITE_RUMAH_LOKAL) return null
  const [lat, lng] = import.meta.env.VITE_RUMAH_LOKAL.split(',').map(Number)
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null
}
const TITIK_LOKAL = bacaTitikLokal()

// Demo memakai rumah contoh yang posisinya diacak tiap app dibuka, di sekitar satu titik permukiman yang dipilih bebas.
const PUSAT_DEMO = [-6.2045, 106.866]
const SEBARAN_DEMO = 0.004 // derajat, sekitar 450 m ke tiap arah
const TITIK_DEMO = PUSAT_DEMO.map((nilai) => nilai + (Math.random() * 2 - 1) * SEBARAN_DEMO)

export function useRumah() {
  const { isDemo } = useAuth()
  if (isDemo) return TITIK_DEMO
  return TITIK_LOKAL || RUMAH_FAJRI
}
