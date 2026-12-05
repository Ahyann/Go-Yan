import { RUMAH_FAJRI, TARIF_PER_RIDE, TITIK_TURUN } from './constants'
import { jarakMeter } from './rekamPerjalanan'

// Tarif perjalanan: rute harian rumah dan Office selalu TARIF_PER_RIDE. Rute lain mengikuti jarak: di zona 6-8 km sama
// dengan rute harian, di luar zona itu naik atau turun per km, dibulatkan ke ribuan, dan tidak pernah di bawah minimum.
const ZONA_BAWAH_KM = 6
const ZONA_ATAS_KM = 8
const PER_KM = 3000
const MINIMUM = 20000
const DEKAT_METER = 500

const dekat = (a, b) => Boolean(a && b) && jarakMeter(a, b) < DEKAT_METER

export function ruteHarian(jemput, antar, rumah = RUMAH_FAJRI) {
  return (dekat(jemput, TITIK_TURUN) && dekat(antar, rumah)) || (dekat(jemput, rumah) && dekat(antar, TITIK_TURUN))
}

export function tarifDariJarak(meter) {
  const km = meter / 1000
  const tambah = km > ZONA_ATAS_KM ? (km - ZONA_ATAS_KM) * PER_KM : km < ZONA_BAWAH_KM ? -(ZONA_BAWAH_KM - km) * PER_KM : 0
  return Math.max(MINIMUM, Math.round((TARIF_PER_RIDE + tambah) / 1000) * 1000)
}
