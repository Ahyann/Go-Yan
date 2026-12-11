import { RUMAH_FAJRI, TITIK_TURUN } from './constants'
import { jarakMeter } from './rekamPerjalanan'

// Tarif perjalanan: rute harian rumah dan Office selalu TARIF_PER_RIDE. Rute lain dihitung per km seperti ojek online
// (sekitar Rp2.750/km, 6 km kira-kira Rp16.500), dibulatkan ke Rp500 terdekat, dan tidak pernah di bawah minimum.
const PER_KM = 2750
const MINIMUM = 10000
const DEKAT_METER = 500

const dekat = (a, b) => Boolean(a && b) && jarakMeter(a, b) < DEKAT_METER

export function ruteHarian(jemput, antar, rumah = RUMAH_FAJRI) {
  return (dekat(jemput, TITIK_TURUN) && dekat(antar, rumah)) || (dekat(jemput, rumah) && dekat(antar, TITIK_TURUN))
}

export function tarifDariJarak(meter) {
  const km = meter / 1000
  return Math.max(MINIMUM, Math.round((km * PER_KM) / 500) * 500)
}
