import { useCallback, useEffect, useRef } from 'react'
import L from 'leaflet'
import { useMap, useMapEvents } from 'react-leaflet'

// Mode peta ojek: UTARA (peta diam, panah di ikon yang berputar) dan ARAH (peta berputar mengikuti arah motor, ikon
// dan tulisan marker tetap tegak). Peta raster tidak bisa diputar oleh Leaflet sendiri, jadi seluruh peta dibungkus
// kotak yang lebih besar dan diputar dengan CSS (lihat PetaLokasiPenumpang), lalu marker dan popup diputar balik
// supaya tetap tegak.

// Putar balik semua marker dan popup sebesar sudut peta. Marker diputar di titik jangkarnya sendiri. Popup diputar di
// titik marker pemiliknya (bukan di ujung ekornya sendiri), supaya bubble tetap berada di sisi yang sama dari ikon
// dan tidak mengitari ikon saat peta berputar.
function luruskan(map, sudut) {
  const wadah = map.getContainer()
  const rotasi = sudut ? `${-sudut}deg` : ''
  wadah.querySelectorAll('.leaflet-marker-icon').forEach((el) => {
    const isi = el.firstElementChild
    if (!isi) return
    // Leaflet menaruh jangkar ikon sebagai margin negatif; jangkar itulah titik koordinatnya
    isi.style.transformOrigin = `${-(parseFloat(el.style.marginLeft) || 0)}px ${-(parseFloat(el.style.marginTop) || 0)}px`
    isi.style.rotate = rotasi
  })
  map.eachLayer((layer) => {
    const el = layer instanceof L.Popup ? layer._container : null
    if (!el) return
    // Leaflet menaruh popup di titik marker + jangkar popup, lalu menggeser kotaknya dengan left (setengah lebar) dan
    // bottom (offset), dengan margin bawah 20 px. Dari situ titik marker di dalam kotak popup dihitung.
    const jangkar = layer._getAnchor ? layer._getAnchor() : { x: 0, y: 0 }
    const kiri = parseFloat(el.style.left) || 0
    const bawah = parseFloat(el.style.bottom) || 0
    const titikX = -jangkar.x - kiri
    const titikY = el.offsetHeight + 20 + bawah - jangkar.y
    ;[el.querySelector('.leaflet-popup-content-wrapper'), el.querySelector('.leaflet-popup-tip-container')].forEach((anak) => {
      if (!anak) return
      anak.style.transformOrigin = `${titikX - anak.offsetLeft}px ${titikY - anak.offsetTop}px`
      anak.style.rotate = rotasi
    })
  })
}

// Dipasang di dalam MapContainer. Menjalankan: ikut posisi (peta mengikuti motor), putaran peta, dan pelepasan ikut
// saat peta digeser tangan.
export function ArahPeta({ posisi, arah, mode, ikut, onLepasIkut, kendaliRef, putarRef, jarumRef }) {
  const map = useMap()
  const sudutRef = useRef(0)
  const targetRef = useRef(0)
  const rafRef = useRef(0)
  const terakhirRef = useRef(0)

  const memutar = mode === 'arah' && ikut && arah != null
  targetRef.current = memutar ? -arah : 0

  useMapEvents({ dragstart: () => onLepasIkut() })

  const terapkan = useCallback(() => {
    const s = sudutRef.current
    if (putarRef.current) putarRef.current.style.transform = s ? `rotate(${s}deg)` : ''
    if (jarumRef.current) jarumRef.current.style.transform = s ? `rotate(${s}deg)` : ''
    luruskan(map, s)
  }, [map, putarRef, jarumRef])

  const jalankan = useCallback(() => {
    if (rafRef.current) return
    const langkah = (now) => {
      rafRef.current = 0
      const dt = Math.min(64, now - (terakhirRef.current || now))
      terakhirRef.current = now
      const target = targetRef.current
      const selisih = ((target - sudutRef.current + 540) % 360) - 180
      if (Math.abs(selisih) < 0.05) sudutRef.current = target
      else sudutRef.current += selisih * (1 - Math.exp(-dt / 110))
      terapkan()
      if (sudutRef.current !== 0 || target !== 0) rafRef.current = requestAnimationFrame(langkah)
      else terakhirRef.current = 0
    }
    rafRef.current = requestAnimationFrame(langkah)
  }, [terapkan])

  useEffect(() => {
    kendaliRef.current = {
      // dipanggil saat peta disentuh di mode ARAH: peta langsung lurus ke utara supaya bisa digeser dengan benar
      lurus: () => {
        sudutRef.current = 0
        targetRef.current = 0
        terapkan()
      },
    }
    return () => {
      kendaliRef.current = null
      cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
      luruskan(map, 0)
    }
  }, [map, kendaliRef, terapkan])

  // arah atau mode berubah: mulai (atau lanjutkan) putaran halus menuju sudut barunya
  useEffect(() => { jalankan() }, [mode, ikut, arah, jalankan])
  // popup baru yang terbuka saat peta berputar ikut diluruskan
  useMapEvents({ popupopen: jalankan, layeradd: jalankan })

  // ikut posisi: peta mengikuti motor sampai digeser tangan, zoom dari pengguna tidak diganggu
  useEffect(() => {
    if (!ikut || !posisi) return
    map.setView(posisi, map.getZoom(), { animate: true, duration: 0.4 })
  }, [ikut, posisi, map])

  return null
}

const PETA_TOMBOL = { position: 'absolute', zIndex: 1000, width: 38, height: 38, boxSizing: 'border-box', padding: 0, borderRadius: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(1, 42, 64, 0.88)', border: '1px solid rgba(96, 192, 240, 0.5)', color: 'var(--glow-blue)' }

// Tombol kompas (ketuk untuk pindah mode), tombol recenter (muncul kalau peta digeser), dan keterangan singkat saat
// mode berganti. Dipasang di luar MapContainer supaya tidak ikut berputar.
export function TombolArahPeta({ mode, ikut, onGantiMode, onPusatkan, jarumRef, kabar, atas, t }) {
  return (
    <>
      <button
        type="button"
        onClick={onGantiMode}
        aria-label={t.ariaModePeta}
        style={{ ...PETA_TOMBOL, right: 14, top: atas, flexDirection: 'column', gap: 1 }}
      >
        <span ref={jarumRef} style={{ display: 'flex' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 1l5 11H7z" fill="#FF6B78" />
            <path d="M12 23l5-11H7z" fill="#8FB4DC" />
          </svg>
        </span>
        <span style={{ fontFamily: "'Silkscreen', monospace", fontSize: 6, letterSpacing: '0.04em', lineHeight: 1, color: '#BFE9FF' }}>
          {mode === 'arah' ? t.petaLabelArah : t.petaLabelUtara}
        </span>
      </button>
      {!ikut && (
        <button
          type="button"
          onClick={onPusatkan}
          aria-label={t.ariaRecenter}
          className="recenter-peta"
          style={{ ...PETA_TOMBOL, right: 14, top: atas + 44, borderColor: 'var(--glow-blue)' }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <circle cx="12" cy="12" r="8" />
            <path d="M12 1v4M12 19v4M1 12h4M19 12h4" />
          </svg>
        </button>
      )}
      {kabar && (
        <div role="status" className="kabar-peta" key={kabar.kunci} style={{ position: 'absolute', zIndex: 1000, left: '50%', top: 44, transform: 'translateX(-50%)', background: '#FFD23F', color: '#04192A', fontFamily: "'Silkscreen', monospace", fontSize: 9, letterSpacing: '0.05em', padding: '4px 9px 3px', whiteSpace: 'nowrap', pointerEvents: 'none' }}>
          {kabar.teks}
        </div>
      )}
    </>
  )
}
