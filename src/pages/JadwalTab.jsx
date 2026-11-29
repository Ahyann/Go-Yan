import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../context/LanguageContext.jsx'
import JadwalMingguan from '../components/JadwalMingguan.jsx'
import TombolSiku from '../components/TombolSiku.jsx'
import LayarMingguSelesai from '../components/LayarMingguSelesai.jsx'
import { adaJadwalAktif } from '../lib/useJadwalMingguan'

export default function JadwalTab({ jadwalMingguan, simpanJadwal }) {
  const { t } = useLanguage()
  const jadwalRef = useRef(null)
  // Jadwal yang sudah terisi tampil sebagai kartu; mengisi/mengubah memakai daftar ringkas satu layar
  const [modeIsi, setModeIsi] = useState(null)
  const jadwalAda = adaJadwalAktif(jadwalMingguan)
  useEffect(() => {
    if (jadwalMingguan && (modeIsi === null || (modeIsi === false && !jadwalAda))) setModeIsi(!jadwalAda)
  }, [jadwalMingguan, jadwalAda, modeIsi])
  const mengisi = modeIsi !== false

  return (
    <main style={s.wrap}>
      <header style={s.header}>
        <div style={s.barisAtas}>
          <div style={s.eyebrow}>{t.jadwalEyebrow}</div>
          <TombolSiku ikon={mengisi ? 'ulang' : 'pensil'} onClick={() => (mengisi ? jadwalRef.current?.reset() : setModeIsi(true))}>
            {mengisi ? t.resetJadwal : t.aturJadwalSendiri}
          </TombolSiku>
        </div>
        {/* judul memakai lebar penuh, sama seperti halaman jadwal ojek */}
        <h1 style={s.title}>{t.jadwalTitlePenumpang}</h1>
      </header>

      <JadwalMingguan
        ref={jadwalRef}
        jadwal={jadwalMingguan}
        onSimpan={async (d) => { await simpanJadwal(d); if (Object.values(d).some((h) => h?.antar?.aktif || h?.jemput?.aktif)) setModeIsi(false) }}
        bisaEdit={mengisi}
      />

      <p style={s.catatan}>{t.jadwalCatatanPenumpang}</p>

      {/* minggu diakhiri: layar kaca menutup halaman (dock tetap bisa dipakai). Penumpang tidak punya konsol, jadi
          tombol untuk mengisi jadwal baru ada di layarnya. Dipasang di #root supaya posisinya mengikuti layar app. */}
      {jadwalMingguan?.diakhiri && jadwalAda && !mengisi && createPortal(
        <LayarMingguSelesai kunci={jadwalMingguan.diakhiri} gaya={s.layarSelesai}>
          <TombolSiku ikon="pensil" onClick={() => { jadwalRef.current?.reset(); setModeIsi(true) }}>{t.jadwalBaru}</TombolSiku>
        </LayarMingguSelesai>,
        document.getElementById('root'),
      )}
    </main>
  )
}

const s = {
  wrap: {
    minHeight: '100%',
    padding: 'calc(var(--safe-top) + 24px) 20px 110px',
    maxWidth: 480,
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  header: { display: 'flex', flexDirection: 'column', gap: 6 },
  barisAtas: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  eyebrow: { fontSize: 11, letterSpacing: '0.12em', color: 'var(--text-dim)' },
  title: {
    fontFamily: 'var(--font-judul)',
    fontSize: 24,
    color: 'var(--text)',
    letterSpacing: '1px',
    lineHeight: 1.3,
    textWrap: 'balance',
  },
  // di bawah dock (z 1200); ruang bawah disisakan supaya isinya tetap di tengah area yang terlihat
  layarSelesai: { position: 'fixed', inset: 0, zIndex: 1100, paddingBottom: 'calc(var(--safe-bottom) + 74px)' },
  catatan: { fontSize: 12.5, color: 'var(--text-dim)', lineHeight: 1.5, textAlign: 'center' },
}
