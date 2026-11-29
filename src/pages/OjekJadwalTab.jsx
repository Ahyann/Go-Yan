import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../context/LanguageContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import JadwalMingguan from '../components/JadwalMingguan.jsx'
import KonsolJadwal from '../components/KonsolJadwal.jsx'
import TombolSiku from '../components/TombolSiku.jsx'
import { adaJadwalAktif } from '../lib/useJadwalMingguan'

export default function OjekJadwalTab({ jadwalMingguan, onTandaiSelesai, simpanJadwal, onAkhiriMinggu, slotKonsol, konsolSendiri = true, tvNyala = false, buatBaru = false, onBatalBaru }) {
  const { t } = useLanguage()
  const { isDemo } = useAuth()
  const [modeAtur, setModeAtur] = useState(false)
  const [hariBaru, setHariBaru] = useState(null)
  const [sedangIsi, setSedangIsi] = useState(false)
  const jadwalRef = useRef(null)
  // Jadwal sudah terisi kalau ada satu slot yang aktif; kosong lagi setelah direset tiap Senin
  // jadwal baru (sesudah minggunya diakhiri): formulir kosong, konsol kembali ke "geser untuk isi jadwal"
  const jadwalAda = !buatBaru && adaJadwalAktif(jadwalMingguan)
  useEffect(() => {
    if (!buatBaru) return
    jadwalRef.current?.reset()
    setModeAtur(true)
  }, [buatBaru])

  function tekanUbah() {
    // selesai ditekan tanpa menyimpan jadwal baru: batal, layar "minggu ini selesai" tampil lagi
    if (buatBaru) {
      jadwalRef.current?.pasangDraft(jadwalMingguan)
      setModeAtur(false)
      onBatalBaru?.()
      return
    }
    setModeAtur((v) => !v)
  }

  return (
    <main style={s.wrap}>
      <header style={s.header}>
        <div style={s.barisAtas}>
          <div style={s.eyebrow}>{t.jadwalEyebrow}</div>
          <TombolSiku ikon={modeAtur ? 'centang' : 'pensil'} aktif={modeAtur} onClick={tekanUbah}>
            {modeAtur ? t.selesaiAturJadwal : t.aturJadwalSendiri}
          </TombolSiku>
        </div>
        {/* judul memakai lebar penuh supaya tidak terpotong jadi tiga baris di layar HP */}
        <h1 style={s.title}>{isDemo ? t.jadwalTitleOjekDemo : t.jadwalTitleOjek}</h1>
      </header>

      <JadwalMingguan
        ref={jadwalRef}
        hariBaru={hariBaru}
        tahanSinkron={sedangIsi}
        jadwal={jadwalMingguan}
        onSimpan={async (d) => { await simpanJadwal(d); setModeAtur(false) }} // simpan manual juga kembali ke tampilan kartu, sama seperti hasil isi lewat konsol
        bisaEdit={modeAtur}
        bisaTandaiSelesai={!modeAtur}
        onTandaiSelesai={onTandaiSelesai}
      />

      <p style={s.catatan}>{isDemo ? t.jadwalCatatanOjekDemo : t.jadwalCatatanOjek}</p>

      {slotKonsol && konsolSendiri && createPortal(<div className={tvNyala ? 'tv-nyala' : undefined}><KonsolJadwal jadwalRef={jadwalRef} onHariBaru={setHariBaru} onMasukAtur={() => setModeAtur(true)} onSelesaiIsi={() => setModeAtur(false)} onSedangIsi={setSedangIsi} jadwalAda={jadwalAda} onSimpan={simpanJadwal} diakhiri={!buatBaru && Boolean(jadwalMingguan?.diakhiri)} mingguDepan={Boolean(jadwalMingguan?.mingguDepan)} onAkhiri={(nilai) => { setModeAtur(false); Promise.resolve(onAkhiriMinggu?.(nilai)).catch((e) => console.error('Gagal mengubah status minggu:', e)) }} /></div>, slotKonsol)}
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
    fontSize: 22,
    color: 'var(--text)',
    letterSpacing: '1px',
    lineHeight: 1.3,
    textWrap: 'balance',
  },
  catatan: { fontSize: 12.5, color: 'var(--text-dim)', lineHeight: 1.5, textAlign: 'center' },
}
