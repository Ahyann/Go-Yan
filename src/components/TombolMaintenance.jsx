import { useEffect, useState } from 'react'
import { aturMaintenance, bacaMaintenance } from '../lib/maintenance'
import { useLanguage } from '../context/LanguageContext.jsx'

// Sakelar mode maintenance di tab Akun ojek (bukan akun demo). Selama nyala, orang lain yang membuka demo melihat layar
// maintenance.
export default function TombolMaintenance() {
  const { t } = useLanguage()
  const [aktif, setAktif] = useState(null) // null = belum diketahui
  const [sibuk, setSibuk] = useState(true)
  const [gagal, setGagal] = useState(false)

  const muat = async () => {
    setSibuk(true)
    const hasil = await bacaMaintenance(8000)
    setAktif(hasil)
    setGagal(hasil === null)
    setSibuk(false)
  }

  useEffect(() => { muat() }, [])

  async function ketuk() {
    if (aktif === null) return muat()
    setSibuk(true)
    setGagal(false)
    try {
      setAktif(await aturMaintenance(!aktif))
    } catch (err) {
      console.error('Gagal mengubah maintenance:', err)
      setGagal(true)
    }
    setSibuk(false)
  }

  const nyala = aktif === true
  let keterangan = nyala ? t.maintenanceKetNyala : t.maintenanceKetMati
  if (sibuk) keterangan = t.maintenanceMemuat
  else if (gagal) keterangan = t.maintenanceGagal

  return (
    <button type="button" role="switch" aria-checked={nyala} className="tekan" style={{ ...s.kartu, ...(nyala ? s.kartuNyala : null) }} onClick={ketuk} disabled={sibuk}>
      <span style={s.teks}>
        <span style={s.judul}>{t.maintenanceMode}</span>
        <span style={{ ...s.ket, ...(gagal && !sibuk ? s.ketGagal : null) }} aria-live="polite">{keterangan}</span>
      </span>
      <span style={{ ...s.rel, ...(nyala ? s.relNyala : null), opacity: sibuk ? 0.5 : 1 }} aria-hidden="true">
        <span style={{ ...s.knop, ...(nyala ? s.knopNyala : null) }} />
      </span>
    </button>
  )
}

const s = {
  kartu: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    minHeight: 66,
    padding: '12px 14px',
    background: 'var(--card-blue)',
    border: '1px solid var(--blue-border)',
    borderRadius: 0,
    textAlign: 'left',
  },
  kartuNyala: { border: '1px solid #FFD23F' },
  teks: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 },
  judul: { fontFamily: 'var(--font-data)', fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--glow-blue)' },
  ket: { fontSize: 12.5, lineHeight: 1.45, color: 'var(--text)' },
  ketGagal: { color: '#FF8F98' },
  rel: { position: 'relative', width: 52, height: 28, flexShrink: 0, background: '#011A29', border: '2px solid var(--blue-border)', boxSizing: 'border-box' },
  relNyala: { background: '#4A3A05', border: '2px solid #FFD23F' },
  knop: { position: 'absolute', left: 3, top: 3, width: 18, height: 18, background: '#8FB6CD', transition: 'transform 0.2s cubic-bezier(0.23, 1, 0.32, 1), background-color 0.2s ease' },
  knopNyala: { transform: 'translateX(24px)', background: '#FFD23F' },
}
