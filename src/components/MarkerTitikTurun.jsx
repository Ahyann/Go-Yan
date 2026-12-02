import { useRef } from 'react'
import { Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { TITIK_TURUN } from '../lib/constants'

// Penanda titik biasa Fajri diturunkan: cincin kuning bergaya piksel dengan titik di tengah
const ikonTurun = L.divIcon({
  className: '',
  html: `<div style="isolation:isolate;width:22px;height:22px;box-sizing:border-box;border:3px solid #FFD23F;background:rgba(4,25,42,0.55);box-shadow:0 0 0 2px #04192A,0 0 10px #FFD23F;display:flex;align-items:center;justify-content:center;pointer-events:none;">
    <i style="width:6px;height:6px;background:#FFD23F;display:block;"></i>
  </div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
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
