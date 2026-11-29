import { useEffect } from 'react'
import { useLanguage } from '../context/LanguageContext.jsx'
import { playMingguSelesai } from '../lib/sound'
import { ambilHariAktif } from './JadwalBacaOjek.jsx'

// Layar kaca "minggu ini selesai" yang menutup halaman jadwal: kotak centang tergambar, tulisan naik, lalu rekap
// berapa hari berjadwal yang dicentang selesai. Tetap tampil selama minggunya masih ditandai selesai.
// Gaya dan animasinya di index.css (.layar-selesai).

// Bunyinya sekali untuk tiap kali minggu diakhiri, tidak diulang tiap pindah tab. kunci = waktu minggu itu diakhiri.
let sudahBunyi = null

function RekapHari({ jadwal }) {
  const { t, lang } = useLanguage()
  const hari = ambilHariAktif(jadwal)
  const sisa = hari.filter((h) => !h.data.selesai)
  const beres = hari.length - sisa.length
  const daftarSisa = sisa.map((h) => t.hariLabel[h.i].slice(0, 3)).join(', ')

  return (
    <div className="rekap-minggu">
      <div className="rekap-angka">{beres}<small> / {hari.length} {lang === 'en' ? 'DAYS' : 'HARI'}</small></div>
      <div className="rekap-bar" aria-hidden="true">
        {hari.map((h, n) => <i key={h.key} className={h.data.selesai ? 'beres' : undefined} style={{ animationDelay: `${0.95 + n * 0.09}s` }} />)}
      </div>
      <p className={sisa.length ? 'rekap-sisa' : 'rekap-sisa semua'}>
        {sisa.length
          ? `${lang === 'en' ? 'REMAINING' : 'SISA'}: ${daftarSisa}`
          : lang === 'en' ? 'ALL DAYS COMPLETED' : 'SEMUA HARI SELESAI'}
      </p>
    </div>
  )
}

// anak: isi tambahan di bawah rekap (tombol isi jadwal baru)
export default function LayarMingguSelesai({ jadwal, gaya, children }) {
  const { lang } = useLanguage()
  const kunci = jadwal?.diakhiri
  useEffect(() => {
    if (sudahBunyi === kunci) return
    sudahBunyi = kunci
    playMingguSelesai()
  }, [kunci])

  return (
    <div className="layar-selesai" style={gaya} role="status">
      <svg className="layar-selesai-centang" width="52" height="52" viewBox="0 0 84 84" fill="none" stroke="#4ADE80" strokeWidth="6" strokeLinecap="square" aria-hidden="true">
        <rect x="4" y="4" width="76" height="76" />
        <path d="M23 43l13 13 26-27" pathLength="1" />
      </svg>
      <div className="layar-selesai-teks">
        {lang === 'en' ? <>THIS WEEK<br />IS OVER</> : <>MINGGU INI<br />SELESAI</>}
      </div>
      <RekapHari jadwal={jadwal} />
      {children}
    </div>
  )
}
