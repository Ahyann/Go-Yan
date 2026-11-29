import { useEffect } from 'react'
import { useLanguage } from '../context/LanguageContext.jsx'
import { playMingguSelesai } from '../lib/sound'

// Layar kaca "minggu ini selesai" yang menutup halaman jadwal: kotak centang tergambar lalu tulisan naik. Tetap tampil
// selama minggunya masih ditandai selesai. Gaya dan animasinya di index.css (.layar-selesai).

// Bunyinya sekali untuk tiap kali minggu diakhiri, tidak diulang tiap pindah tab. kunci = waktu minggu itu diakhiri.
let sudahBunyi = null

// anak: isi tambahan di bawah tulisan (misalnya tombol isi jadwal baru di akun penumpang)
export default function LayarMingguSelesai({ kunci, gaya, children }) {
  const { lang } = useLanguage()
  useEffect(() => {
    if (sudahBunyi === kunci) return
    sudahBunyi = kunci
    playMingguSelesai()
  }, [kunci])

  return (
    <div className="layar-selesai" style={gaya} role="status">
      <svg className="layar-selesai-centang" width="84" height="84" viewBox="0 0 84 84" fill="none" stroke="#4ADE80" strokeWidth="5" strokeLinecap="square" aria-hidden="true">
        <rect x="4" y="4" width="76" height="76" />
        <path d="M23 43l13 13 26-27" pathLength="1" />
      </svg>
      <div className="layar-selesai-teks">
        {lang === 'en' ? <>THIS WEEK<br />IS OVER</> : <>MINGGU INI<br />SELESAI</>}
      </div>
      {children}
    </div>
  )
}
