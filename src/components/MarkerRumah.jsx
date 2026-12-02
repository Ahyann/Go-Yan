import { useMemo, useRef } from 'react'
import { Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { useRumah } from '../lib/useRumah'

function buatIkonRumah(filter) {
  return L.divIcon({
    className: '',
    html: `<div style="isolation: isolate;">
    <img src="/icons/rumah.png" style="
      width:24px;height:24px;display:block;
      image-rendering: pixelated;
      pointer-events:none;-webkit-user-drag:none;-webkit-touch-callout:none;user-select:none;
      ${filter ? `filter:${filter};` : ''}
    " />
  </div>`,
    iconSize: [24, 24],
    // titiknya di tengah ikon, supaya rumah tidak tampak naik dari tempatnya saat peta diperkecil
    iconAnchor: [12, 12],
    popupAnchor: [46, 4],
  })
}

const ikonRumah = buatIkonRumah('')

// Ikon rumah di peta. Diketuk memunculkan nama tempatnya sebentar, sama seperti ikon kantor dan kampus. `gayaBubble` dan
// `gayaTeks` mengikuti gaya bubble peta pemanggilnya. `filter` mengubah warna ikon (rumah Ahyan dibuat biru).
export function MarkerRumahDi({ titik, label, gayaBubble, gayaTeks, filter }) {
  const ref = useRef(null)
  const ikon = useMemo(() => (filter ? buatIkonRumah(filter) : ikonRumah), [filter])
  if (!titik) return null

  return (
    <Marker
      ref={ref}
      position={titik}
      icon={ikon}
      zIndexOffset={-100}
      eventHandlers={{ popupopen: () => setTimeout(() => ref.current?.closePopup(), 2500) }}
    >
      <Popup closeButton={false} autoClose={false} closeOnClick={false}>
        <div style={gayaBubble}>
          <span style={gayaTeks}>{label}</span>
        </div>
      </Popup>
    </Marker>
  )
}

// Rumah penumpang, dipakai kedua akun.
export default function MarkerRumah({ label, gayaBubble, gayaTeks }) {
  const titik = useRumah()
  return <MarkerRumahDi titik={titik} label={label} gayaBubble={gayaBubble} gayaTeks={gayaTeks} />
}
