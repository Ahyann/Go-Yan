import { useRef } from 'react'
import { Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { TITIK_TURUN } from '../lib/constants'

// Penanda titik temu: berlian biru kecil dengan denyut pelan (gaya di index.css, .titik-temu)
const ikonTurun = L.divIcon({
  className: '',
  html: '<div class="titik-temu"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
  popupAnchor: [46, 4],
})

export default function MarkerTitikTurun({ label, gayaBubble, gayaTeks }) {
  const ref = useRef(null)
  return (
    <Marker
      ref={ref}
      position={TITIK_TURUN}
      icon={ikonTurun}
      zIndexOffset={-150}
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
