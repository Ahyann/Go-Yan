import { useLayoutEffect, useRef, useState } from 'react'
import { STATUS_OJEK } from '../lib/statusOjek'

export function IkonStatus({ status, ukuran = 14 }) {
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 8 8" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
      {status.piksel.flatMap((baris, y) => [...baris].map((c, x) => (c === '#' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)))}
    </svg>
  )
}

// Kotak 3 x 2 di dalam layar konsol untuk memilih status perjalanan. Ikon di atas nama; kalau ada nama yang tidak muat
// (misalnya bahasa yang namanya lebih panjang), semua kotak beralih ke ikon di kiri dengan nama di sebelahnya.
export default function PilihStatusOjek({ aktif, lang, onPilih }) {
  const ref = useRef(null)
  const [sebaris, setSebaris] = useState(false)

  useLayoutEffect(() => {
    if (sebaris || !ref.current) return
    const terpotong = [...ref.current.querySelectorAll('[data-nama]')].some((el) => el.scrollWidth > el.clientWidth + 1)
    if (terpotong) setSebaris(true)
  }, [lang, sebaris])

  return (
    <div ref={ref} className="status-tv" style={s.kisi}>
      {STATUS_OJEK.map((st) => {
        const dipilih = st.id === aktif
        return (
          <button
            key={st.id}
            type="button"
            className="tekan"
            onClick={() => onPilih(st.id)}
            aria-pressed={dipilih}
            style={{
              ...s.kotak,
              ...(sebaris ? s.kotakSebaris : null),
              color: dipilih ? st.teks : '#94DDF4',
              background: dipilih ? st.warna : 'transparent',
              borderColor: dipilih ? st.warna : '#5C7F96',
              textShadow: dipilih ? 'none' : undefined,
            }}
          >
            <span style={{ color: dipilih ? st.teks : st.warna }}><IkonStatus status={st} ukuran={sebaris ? 12 : 14} /></span>
            <span data-nama style={{ ...s.nama, fontSize: sebaris ? 8.5 : 7.5 }}>{st.nama[lang] || st.nama.en}</span>
          </button>
        )
      })}
    </div>
  )
}

const s = {
  kisi: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 4, marginTop: -2 },
  kotak: {
    height: 35, minWidth: 0, padding: '0 3px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3,
    border: '1px solid', borderRadius: 0, fontFamily: "'Silkscreen', monospace", letterSpacing: '0.03em', textTransform: 'uppercase',
  },
  kotakSebaris: { flexDirection: 'row', gap: 5 },
  nama: { maxWidth: '100%', whiteSpace: 'nowrap', overflow: 'hidden', lineHeight: 1 },
}
