import L from 'leaflet'

// Apakah titik itu sudah ada ikonnya di peta (Office, rumah, kampus)? Kalau ya, penanda jemput/tujuan tidak perlu
// digambar lagi karena akan menimpa ikon tempat itu.
export function dekatIkon(titik, daftarIkon, meter = 40) {
  if (!titik) return false
  const p = L.latLng(titik)
  return daftarIkon.some((ikon) => ikon && p.distanceTo(ikon) < meter)
}
