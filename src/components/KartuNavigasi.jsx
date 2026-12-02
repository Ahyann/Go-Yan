import { useLayoutEffect, useRef, useState } from 'react'

// Kartu navigasi di bawah peta ojek: belokan berikutnya (panah, perintah, nama jalan, jarak) dan ringkasan sisa rute.
// Tinggi kartu dilaporkan lewat onBawah supaya ikon chat dan penunjuk karakter naik di atasnya.
const SUDUT = {
  straight: 0,
  'slight right': 35,
  right: 90,
  'sharp right': 135,
  uturn: 180,
  'sharp left': -135,
  left: -90,
  'slight left': -35,
}

function perintah(belokan, t) {
  if (!belokan || belokan.jenis === 'arrive') return t.navTiba
  if (belokan.jenis === 'roundabout' || belokan.jenis === 'rotary' || belokan.jenis === 'exit roundabout') return t.navBundaran
  switch (belokan.arah) {
    case 'uturn': return t.navPutarBalik
    case 'left': case 'sharp left': return t.navKiri
    case 'right': case 'sharp right': return t.navKanan
    case 'slight left': return t.navSerongKiri
    case 'slight right': return t.navSerongKanan
    case 'straight': return t.navLurus
    default: return t.navLanjut
  }
}

function formatJarak(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} KM` : `${Math.max(10, Math.round(m / 10) * 10)} M`
}

// Pilihan buka/tutup dipertahankan selama app terbuka
let kartuDitutup = false

export default function KartuNavigasi({ rute, labelTujuan, t, onBawah }) {
  const kartuRef = useRef(null)
  const ada = Boolean(rute)
  const [tutup, setTutup] = useState(kartuDitutup)

  useLayoutEffect(() => {
    const el = kartuRef.current
    if (!el) {
      onBawah?.(0)
      return undefined
    }
    const ukur = () => onBawah?.(Math.round(el.offsetHeight) + 14)
    ukur()
    const pengamat = new ResizeObserver(ukur)
    pengamat.observe(el)
    return () => {
      pengamat.disconnect()
      onBawah?.(0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ada, tutup])

  if (!rute) return null
  const { belokan, jarakBelokan } = rute
  const tiba = !belokan || belokan.jenis === 'arrive'
  const sudut = belokan ? SUDUT[belokan.arah] ?? 0 : 0
  const ringkas = `${labelTujuan} ${formatJarak(rute.jarak)} ${Math.max(1, Math.round(rute.durasi / 60))} ${t.ruteMenit}`
  function ganti() {
    kartuDitutup = !tutup
    setTutup(!tutup)
  }
  const panah = (ukuran) => tiba ? (
    <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square">
      <path d="M12 21s-6-6.2-6-11a6 6 0 0 1 12 0c0 4.8-6 11-6 11z" />
      <circle cx="12" cy="10" r="2" fill="currentColor" />
    </svg>
  ) : (
    <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" style={{ transform: `rotate(${sudut}deg)`, transition: 'transform 0.2s ease-out' }}>
      <path d="M12 21V4M5 11l7-7 7 7" />
    </svg>
  )

  // Ditutup: hanya satu strip kecil, supaya peta (ikon kantor dan posisimu) tetap kelihatan
  if (tutup) {
    return (
      <button ref={kartuRef} type="button" onClick={ganti} aria-expanded="false" style={s.strip}>
        <span style={{ color: '#5ED0FF', display: 'flex' }} aria-hidden="true">{panah(14)}</span>
        <span style={{ color: '#FFD23F' }}>{formatJarak(jarakBelokan)}</span>
        <span>{ringkas}</span>
      </button>
    )
  }

  return (
    <div ref={kartuRef} role="status" style={s.kartu} onClick={ganti}>
      <div style={s.kotakPanah} aria-hidden="true">{panah(20)}</div>
      <div style={s.teks}>
        <span style={s.perintah}>{perintah(belokan, t)}</span>
        {belokan?.jalan && !tiba ? <span style={s.jalan}>{t.navDi} {belokan.jalan}</span> : null}
      </div>
      <div style={s.kanan}>
        <span style={s.jarakBelokan}>{formatJarak(jarakBelokan)}</span>
        <span style={s.ringkas}>{ringkas}</span>
      </div>
    </div>
  )
}

const s = {
  kartu: { position: 'absolute', left: 14, right: 14, bottom: 14, zIndex: 1100, display: 'flex', alignItems: 'center', gap: 8, padding: '5px 8px', background: 'var(--panel)', borderTop: '2px solid var(--nav-red)', color: 'var(--text)', boxShadow: '0 6px 14px rgba(0,0,0,0.4)', cursor: 'pointer' },
  strip: { position: 'absolute', left: 14, bottom: 14, zIndex: 1100, display: 'flex', alignItems: 'center', gap: 8, height: 26, padding: '0 8px', background: 'rgba(1, 42, 64, 0.88)', border: '1px solid rgba(96, 192, 240, 0.5)', fontFamily: "'Silkscreen', monospace", fontSize: 9, letterSpacing: '0.05em', color: '#BFE9FF', whiteSpace: 'nowrap' },
  kotakPanah: { width: 30, height: 30, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(1, 42, 64, 0.9)', border: '1px solid rgba(96, 192, 240, 0.5)', color: '#5ED0FF' },
  teks: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 },
  perintah: { fontSize: 13, fontWeight: 700, lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  jalan: { fontSize: 10.5, color: 'var(--text-dim)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  kanan: { flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 },
  jarakBelokan: { fontFamily: "'Silkscreen', monospace", fontSize: 13, color: '#FFD23F', letterSpacing: '0.04em' },
  ringkas: { fontFamily: "'Silkscreen', monospace", fontSize: 7, letterSpacing: '0.05em', color: '#BFE9FF', whiteSpace: 'nowrap' },
}
