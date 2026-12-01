import { useRef } from 'react'
import { Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { useRumah } from '../lib/useRumah'

const ikonRumah = L.divIcon({
  className: '',
  html: `<div style="isolation: isolate;">
    <img src="/icons/rumah.png" style="
      width:24px;height:24px;display:block;
      image-rendering: pixelated;
      pointer-events:none;-webkit-user-drag:none;-webkit-touch-callout:none;user-select:none;
    " />
  </div>`,
  iconSize: [24, 24],
  // titiknya di tengah ikon, supaya rumah tidak tampak naik dari tempatnya saat peta diperkecil
  iconAnchor: [12, 12],
  popupAnchor: [46, 4],
})

// Ikon rumah penumpang di peta, dipakai kedua akun. Diketuk memunculkan nama tempatnya sebentar, sama seperti ikon
// kantor dan kampus. `gayaBubble` dan `gayaTeks` mengikuti gaya bubble peta pemanggilnya.
export default function MarkerRumah({ label, gayaBubble, gayaTeks }) {
  const titik = useRumah()
  const ref = useRef(null)
  if (!titik) return null

  return (
    <Marker
      ref={ref}
      position={titik}
      icon={ikonRumah}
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
