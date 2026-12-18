import { useEffect, useRef, useState } from 'react'
import { Marker, Polyline, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { usePetaGo } from '../lib/petaGo'
import { dekatIkon } from '../lib/tempatBerikon'

// Lapisan popup GO di atas peta Home (lihat lib/petaGo.js). Dipasang di dalam MapContainer milik PetaStatus.
// Saat popup muncul kamera hanya bergerak sekali, langsung ke bingkai seluruh rute (tahap 1), lalu garis rute tergambar
// dari awal ke akhir dan titiknya muncul. Urutan yang sama dipakai setiap kali titik baru dikonfirmasi ("Pakai titik ini").

function ikonPin(warna) {
  return L.divIcon({
    className: 'gp-titik',
    html: `<svg width="26" height="34" viewBox="0 0 24 32" style="display:block;filter:drop-shadow(0 2px 2px rgba(0,0,0,.5))"><path d="M12 31s-10-11-10-18a10 10 0 0 1 20 0c0 7-10 18-10 18z" fill="${warna}" stroke="#04192A" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="#fff"/></svg>`,
    iconSize: [26, 34],
    iconAnchor: [13, 34],
  })
}
// Titik jemput dibuat bulat (titik awal), tujuan tetap berbentuk pin
const PIN_JEMPUT = L.divIcon({
  className: 'gp-titik',
  html: '<div style="width:18px;height:18px;border-radius:50%;background:#E2323F;border:4px solid #fff;box-shadow:0 0 0 2px #04192A,0 2px 6px rgba(0,0,0,.5);box-sizing:border-box"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})
const PIN_ANTAR = ikonPin('#5ED0FF')

// Peta Home memenuhi layar, sedangkan bagian popup yang "tembus" ke peta (lubang) hanya sebagian di antara header dan
// panel. Pusat lubang dan ruang yang tertutup dihitung dari posisinya di layar.
function ukurLubang(map, lubang) {
  const m = map.getContainer().getBoundingClientRect()
  if (!lubang) return { pusat: L.point(m.width / 2, m.height / 2), atas: 0, bawah: 0 }
  const r = lubang.getBoundingClientRect()
  return {
    pusat: L.point(r.left + r.width / 2 - m.left, r.top + r.height / 2 - m.top),
    atas: Math.max(0, r.top - m.top),
    bawah: Math.max(0, m.bottom - r.bottom),
  }
}

// Letakkan titik tepat di tengah lubang (bukan di tengah seluruh peta)
function pindahKe(map, lubang, titik, zoom, animate) {
  const z = zoom ?? map.getZoom()
  const geser = ukurLubang(map, lubang).pusat.subtract(map.getSize().divideBy(2))
  map.setView(map.unproject(map.project(titik, z).subtract(geser), z), z, { animate })
}

// Peta mengikuti titik kolom yang sedang diatur. Saat konfirmasi, titik di tengah lubang adalah titiknya.
function IkutTitik({ titik, bebas, onGeser, pusatkan, animasi, lubang }) {
  const map = useMap()
  useEffect(() => {
    if (titik && !bebas) pindahKe(map, lubang, titik, 17, animasi)
  }, [titik, bebas, map]) // eslint-disable-line react-hooks/exhaustive-deps
  // titik baru saat konfirmasi (hasil cari dipilih): pindahkan peta sekali
  useEffect(() => {
    if (pusatkan) pindahKe(map, lubang, pusatkan, 17, animasi)
  }, [pusatkan, map]) // eslint-disable-line react-hooks/exhaustive-deps
  // Hanya geseran tangan yang mengubah titik; pemindahan peta lewat kode tidak dihitung
  const digeser = useRef(false)
  useMapEvents({
    dragstart: () => { digeser.current = true },
    moveend: () => {
      if (!bebas || !digeser.current) return
      digeser.current = false
      const c = map.containerPointToLatLng(ukurLubang(map, lubang).pusat)
      onGeser([c.lat, c.lng])
    },
  })
  return null
}

// Geser langsung (bukan terbang zoom-keluar-lalu-masuk, yang terlihat seperti mencari-cari) ke bingkai yang memuat semua titik,
// dengan ruang untuk kolom cari di atas dan panel di bawah
function terbangKe(map, lubang, titik, maxZoom) {
  const g = ukurLubang(map, lubang)
  map.fitBounds(L.latLngBounds(titik), {
    paddingTopLeft: [32, g.atas + 130],
    paddingBottomRight: [32, g.bawah + 50],
    maxZoom,
    animate: true,
    duration: 0.55,
    easeLinearity: 0.2,
  })
}

// Begitu popup terbuka, peta langsung bergerak ke bingkai jemput-tujuan tanpa menunggu rute dari server. Rute yang datang
// kemudian hanya menyesuaikan sedikit (bingkainya hampir sama), jadi kamera tidak menunggu lalu mencari-cari.
function GeserAwal({ a, b, aktif, adaRute, lubang }) {
  const map = useMap()
  const sudah = useRef(false)
  useEffect(() => {
    if (!aktif || sudah.current || !a || !b) return
    sudah.current = true
    // rutenya sudah ada (datang sebelum peta mulai bergerak): RuteTampil yang membingkai, jangan ditimpa garis lurus
    if (!adaRute) terbangKe(map, lubang, [a, b], 17)
  }, [aktif, adaRute, a, b, map]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

// Garis rute tergambar dari awal ke akhir (stroke-dashoffset dianimasikan sepanjang jalurnya)
function RuteGambar({ garis, onTergambar }) {
  const bayang = useRef(null)
  const isi = useRef(null)
  useEffect(() => {
    const kurangiGerak = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ;[bayang.current, isi.current].forEach((lapis) => {
      const el = lapis?.getElement?.()
      if (!el || !el.animate || !el.getTotalLength || kurangiGerak) return
      const panjang = el.getTotalLength()
      el.style.strokeDasharray = `${panjang}`
      const anim = el.animate([{ strokeDashoffset: panjang }, { strokeDashoffset: 0 }], { duration: 1000, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' })
      anim.onfinish = () => { el.style.strokeDasharray = '' }
    })
    // popup baru menulis tarif setelah garisnya selesai tergambar
    const selesai = setTimeout(() => onTergambar?.(garis), kurangiGerak ? 0 : 1000)
    return () => clearTimeout(selesai)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Polyline ref={bayang} positions={garis} pathOptions={{ className: 'gp-garis', color: '#04192A', weight: 9, opacity: 0.85, lineCap: 'round', lineJoin: 'round' }} interactive={false} />
      <Polyline ref={isi} positions={garis} pathOptions={{ className: 'gp-garis', color: '#5ED0FF', weight: 5, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }} interactive={false} />
    </>
  )
}

// Rute baru: peta terbang (zoom keluar) ke seluruh jalurnya dulu, baru garisnya digambar setelah peta berhenti.
function RuteTampil({ garis, lubang, onTergambar }) {
  const map = useMap()
  const [tampil, setTampil] = useState(false)
  useEffect(() => {
    setTampil(false)
    if (!garis?.length) return undefined
    let selesai = false
    const gambar = () => {
      if (selesai) return
      selesai = true
      map.off('moveend', gambar)
      clearTimeout(cadangan)
      setTampil(true)
    }
    // Kalau bingkainya sudah pas, peta tidak bergerak dan moveend tidak datang; cadangan ini tetap menggambar garisnya
    const cadangan = setTimeout(gambar, 900)
    map.on('moveend', gambar)
    terbangKe(map, lubang, garis, 17)
    return () => {
      selesai = true
      map.off('moveend', gambar)
      clearTimeout(cadangan)
    }
  }, [garis, map]) // eslint-disable-line react-hooks/exhaustive-deps
  return tampil ? <RuteGambar garis={garis} onTergambar={onTergambar} /> : null
}

// Saat tombol posisi dinyalakan: kalau karakter Fajri tidak terlihat di lubang peta, peta zoom keluar sampai terlihat
function LihatPosisi({ posisi, sinyal, lubang }) {
  const map = useMap()
  const dipakai = useRef(0)
  useEffect(() => {
    if (!sinyal || sinyal === dipakai.current || !posisi) return
    dipakai.current = sinyal
    if (map.getBounds().pad(-0.12).contains(posisi)) return
    const pusat = map.containerPointToLatLng(ukurLubang(map, lubang).pusat)
    const bayangan = L.latLng(pusat.lat * 2 - posisi[0], pusat.lng * 2 - posisi[1])
    const zoom = map.getBoundsZoom(L.latLngBounds([posisi, bayangan]), false, L.point(90, 250))
    pindahKe(map, lubang, pusat, Math.min(zoom, map.getZoom()), true)
  }, [sinyal, posisi, map]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

export default function LapisanGoBersama() {
  const g = usePetaGo()
  if (!g.aktif) return null
  const { tahap, jemput, antar, kolomKonfirmasi, konfirmasi, lihatRute, siapRute, rute, posisiSaya, ikonSaya, titikPeta, sinyalLihat, onGeser, onTergambar, adaIkon, lubang, siap } = g
  // Selama rute sedang ditunggu atau tampil, peta tidak ditarik ke titik kolom (supaya tidak ada gerakan patah sebelum zoom keluar)
  const titikFokus = tahap < 3 || siapRute ? null : titikPeta
  return (
    <>
      {posisiSaya && ikonSaya && <Marker position={posisiSaya} icon={ikonSaya} interactive={false} zIndexOffset={400} />}
      {tahap >= 2 && jemput?.titik && kolomKonfirmasi !== 'jemput' && !dekatIkon(jemput.titik, adaIkon) && <Marker position={jemput.titik} icon={PIN_JEMPUT} interactive={false} zIndexOffset={600} />}
      {tahap >= 2 && antar?.titik && kolomKonfirmasi !== 'antar' && !dekatIkon(antar.titik, adaIkon) && <Marker position={antar.titik} icon={PIN_ANTAR} interactive={false} zIndexOffset={600} />}
      {lihatRute && tahap >= 1 && <RuteTampil garis={rute.garis} lubang={lubang} onTergambar={onTergambar} />}
      <GeserAwal a={jemput?.titik} b={antar?.titik} aktif={tahap >= 1} adaRute={lihatRute} lubang={lubang} />
      <IkutTitik animasi={siap} titik={titikFokus} bebas={Boolean(konfirmasi)} pusatkan={konfirmasi?.pusat} onGeser={onGeser} lubang={lubang} />
      <LihatPosisi posisi={posisiSaya} sinyal={sinyalLihat} lubang={lubang} />
    </>
  )
}
