import { jalurSejakJemput } from '../lib/rekamPerjalanan'

// Gambar kecil bentuk rute untuk daftar riwayat. SVG murni (tanpa tile peta) supaya daftar tetap ringan saat dibuka.
export default function RuteMini({ data, ikonAwal, lebar = 62, tinggi = 54, dariJemput = false }) {
  const jalur = dariJemput ? jalurSejakJemput(data) : data.jalur
  const titik = jalur.length > 1 ? jalur : [data.jemput, data.antar].filter(Boolean)
  const semua = [...titik, data.antar].filter(Boolean)
  if (semua.length === 0) return null
  const lat = semua.map((p) => p[0])
  const lng = semua.map((p) => p[1])
  const [bawah, atas, kiri, kanan] = [Math.min(...lat), Math.max(...lat), Math.min(...lng), Math.max(...lng)]
  const tepi = 11
  const skala = Math.min((lebar - tepi * 2) / (kanan - kiri || 1e-5), (tinggi - tepi * 2) / (atas - bawah || 1e-5))
  const xy = (p) => [lebar / 2 + (p[1] - (kiri + kanan) / 2) * skala, tinggi / 2 - (p[0] - (bawah + atas) / 2) * skala]
  const garis = titik.map((p) => xy(p).map((n) => n.toFixed(1)).join(',')).join(' ')
  // akun penumpang menaruh ikonnya di titik jemput, akun ojek di titik berangkat
  const mula = (dariJemput && data.jemput) || titik[0]
  const awal = mula && xy(mula)
  const akhir = data.antar && xy(data.antar)
  const tempat = data.tempatAntar
  return (
    <svg width={lebar} height={tinggi} viewBox={`0 0 ${lebar} ${tinggi}`} aria-hidden="true" style={{ display: 'block', flexShrink: 0, background: '#062C44' }}>
      <path d={`M0 ${tinggi / 3}H${lebar}M0 ${(tinggi * 2) / 3}H${lebar}M${lebar / 3} 0V${tinggi}M${(lebar * 2) / 3} 0V${tinggi}`} stroke="#0E4666" strokeWidth="1" />
      <polyline points={garis} fill="none" stroke="#5ED0FF" strokeWidth="2.5" strokeLinejoin="round" strokeDasharray={data.jalur.length > 1 ? undefined : '3 3'} />
      {akhir && (tempat
        ? <image href={`/icons/${tempat.ikon}`} x={akhir[0] - 8} y={akhir[1] - 11} width="16" height="20" style={{ imageRendering: 'pixelated' }} />
        : <path d={`M${akhir[0]} ${akhir[1] + 5}c-4-5-6-7-6-10a6 6 0 0 1 12 0c0 3-2 5-6 10z`} fill="#BC1E2F" stroke="#FFFFFF" strokeWidth="1.2" />)}
      {awal && <image href={`/icons/${ikonAwal}`} x={awal[0] - 7} y={awal[1] - 9} width="14" height="16" style={{ imageRendering: 'pixelated' }} />}
    </svg>
  )
}
