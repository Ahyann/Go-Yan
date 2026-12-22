import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet'
import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import QuickChatMarker from './QuickChatMarker.jsx'
import { PenunjukKarakter } from './PetaStatus.jsx'
import PusatkanKeSaya from './PusatkanKeSaya.jsx'
import { useBubblePesan } from '../lib/useBubblePesan'
import { useLokasiOjek } from '../lib/useLokasiOjek'
import { usePesanPenumpang } from '../lib/usePesanPenumpang'
import { usePesanOjek } from '../lib/usePesanOjek'
import { useProfilIkon } from '../lib/useProfilIkon'
import { useWarnaGlow } from '../lib/useWarnaGlow'
import { ambilWarnaGlow } from '../lib/warnaGlow'
import { ambilPetaTerakhir, simpanPetaTerakhir } from '../lib/petaTerakhir'
import BubblePesan, { geserPopupCermin, geserPopupFoto, geserPopupTeksCermin } from './BubblePesan.jsx'
import { useLanguage } from '../context/LanguageContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { LOKASI_OFFICE, LOKASI_UPN, TITIK_TURUN } from '../lib/constants'
import { useRumah } from '../lib/useRumah'
import { dekatIkon } from '../lib/tempatBerikon'
import MarkerRumah, { MarkerRumahDi } from './MarkerRumah.jsx'
import KartuNavigasi from './KartuNavigasi.jsx'
import { useRumahOjek } from '../lib/useRumahOjek'
import { ArahPeta, TombolArahPeta } from './KendaliArahPeta.jsx'
import { mintaIzinKompas } from '../lib/useKompas'
import { useArahGerak } from '../lib/useArahGerak'
import { bacaSlotChat, EVENT_SLOT_CHAT } from '../lib/slotChat'
import { useRute, sisaRute } from '../lib/useRute'
import { useBagikanRute } from '../lib/useBagikanRute'
import { Polyline } from 'react-leaflet'

const PUSAT_DEFAULT = [-6.2088, 106.8456]
// Ukuran dan jarak tombol kontrol, hampir sama dengan peta di akun Fajri tapi sedikit lebih kecil.
const JARAK_TOMBOL = 10
const UKURAN_TOMBOL = 44
const KEY_PETA_TERAKHIR = 'go-yan-peta-terakhir-ojek'
// Mode ARAH kembali ke UTARA saat motor tinggal sekian meter dari penumpang (titik jemput dan Fajri lebih mudah
// dilihat di peta yang diam), dan pulih lagi setelah menjauh.
const JARAK_DEKAT_METER = 100
const JARAK_JAUH_METER = 180
// Pilihan mode terakhir ojek, dipertahankan selama app terbuka supaya pindah tab tidak mengembalikannya ke UTARA
let modePetaPilihan = 'utara'

function ikonPin(warna) {
  return L.divIcon({
    className: '',
    html: `<svg width="22" height="29" viewBox="0 0 24 32" style="display:block;filter:drop-shadow(0 2px 2px rgba(0,0,0,.5))"><path d="M12 31s-10-11-10-18a10 10 0 0 1 20 0c0 7-10 18-10 18z" fill="${warna}" stroke="#04192A" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="#fff"/></svg>`,
    iconSize: [22, 29],
    iconAnchor: [11, 29],
  })
}
const PIN_JEMPUT = L.divIcon({
  className: '',
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#E2323F;border:3px solid #fff;box-shadow:0 0 0 2px #04192A,0 2px 6px rgba(0,0,0,.5);box-sizing:border-box"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
})
const PIN_ANTAR = ikonPin('#5ED0FF')
const BATAS_PETA = [
  [-11.5, 94.5],
  [6.5, 141.5],
]

function buatIkonPenumpang(namaFile, warna) {
  return L.divIcon({
    className: '',
    html: `<div style="isolation: isolate;">
      <img src="/icons/${namaFile}" style="
        width:16px;height:24px;
        image-rendering: pixelated;
        pointer-events:none;-webkit-user-drag:none;-webkit-touch-callout:none;user-select:none;
        filter: drop-shadow(0 0 6px ${warna.utama}) drop-shadow(0 0 10px ${warna.kuat});
      " />
    </div>`,
    iconSize: [16, 24],
    iconAnchor: [8, 24],
    popupAnchor: [37, -10],
  })
}

function buatIkonSaya(namaFile, warna) {
  return L.divIcon({
    className: '',
    html: `<div style="isolation: isolate; position: relative; width: 24px; height: 24px;">
      <div data-arah style="position:absolute;left:0;top:0;width:24px;height:24px;pointer-events:none;opacity:0;transition:transform 0.25s linear, opacity 0.2s;">
        <i style="position:absolute;left:50%;top:-10px;margin-left:-5px;border:5px solid transparent;border-bottom:8px solid #fff;border-top:0;filter:drop-shadow(0 1px 2px #000);"></i>
      </div>
      <img src="/icons/${namaFile}" style="
        width:24px;height:24px;
        image-rendering: pixelated;
        pointer-events:none;-webkit-user-drag:none;-webkit-touch-callout:none;user-select:none;
        filter: drop-shadow(0 0 6px ${warna.utama}) drop-shadow(0 0 10px ${warna.kuat});
      " />
    </div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [42, 6],
  })
}

const ikonOffice = L.divIcon({
  className: '',
  html: `<div style="isolation: isolate;">
    <img src="/icons/office.png" style="
      width:20px;height:30px;
      image-rendering: pixelated;
        pointer-events:none;-webkit-user-drag:none;-webkit-touch-callout:none;user-select:none;
    " />
  </div>`,
  iconSize: [20, 30],
  iconAnchor: [6, 33],
  popupAnchor: [46, -11],
})

const ikonKampus = L.divIcon({
  className: '',
  html: `<div style="isolation: isolate;">
    <img src="/icons/UPN.png" style="
      width:38px;height:38px;
      image-rendering: pixelated;
        pointer-events:none;-webkit-user-drag:none;-webkit-touch-callout:none;user-select:none;
    " />
  </div>`,
  iconSize: [38, 38],
  iconAnchor: [19, 38],
  popupAnchor: [46, -14],
})

// Nandain kalau user udah geser/zoom peta sendiri. Disimpan di objek peta
// (bukan di komponen) supaya tetap kebaca walau GeserKePosisi dipasang ulang.
function TandaiGeserUser() {
  const map = useMap()
  useMapEvents({
    dragstart: () => { map.userSudahGeser = true },
    zoomstart: () => { map.userSudahGeser = true },
  })
  return null
}

// Pusatin peta ke posisi sekali di awal, tapi jangan pernah narik balik peta
// yang udah digeser atau di-zoom user.
function GeserKePosisi({ lat, lng }) {
  const map = useMap()
  const sudahDicenter = useRef(false)
  useEffect(() => {
    if (!sudahDicenter.current) {
      if (!map.userSudahGeser) map.setView([lat, lng])
      sudahDicenter.current = true
    }
  }, [lat, lng, map])
  return null
}

// Kartu di bawah peta muncul/hilang bikin tinggi peta berubah, tapi Leaflet
// gak sadar sendiri, jadi "tengah" peta jadi meleset. Pantau ukurannya.
function PantauUkuran() {
  const map = useMap()
  useEffect(() => {
    const el = map.getContainer()
    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [map])
  return null
}

function SimpanPosisiPeta() {
  useMapEvents({
    moveend: (e) => {
      const map = e.target
      simpanPetaTerakhir(KEY_PETA_TERAKHIR, map.getCenter(), map.getZoom())
    },
  })
  return null
}

export default function PetaLokasiPenumpang({
  lokasi,
  teksKosong,
  isiPenuh = false,
  bawahTertutup = 0,
  lokasiAktif,
  onToggleLokasi,
  tujuanRute = null, // 'jemput' (menuju titik jemput), 'antar' (menuju tujuan), 'rumah' (status Pulang), atau null (tanpa rute)
  titikJemput = null,
  titikAntar = null,
  namaTujuan = '',
  onBawahNavigasi,
}) {
  const { t } = useLanguage()
  const { isDemo } = useAuth()
  const posisiValid = lokasi?.lat != null && lokasi?.lng != null
  const lokasiSaya = useLokasiOjek()
  const posisiSayaValid = lokasiSaya?.lat != null && lokasiSaya?.lng != null
  const { pesan, hapusPesan } = usePesanPenumpang()
  const { pesan: pesanSaya, hapusPesan: hapusPesanSaya, kirimPesan: kirimPesanSaya } = usePesanOjek()
  const { ikonAhyan, ikonFajri } = useProfilIkon()
  const { warnaAhyan, warnaFajri } = useWarnaGlow()
  const warnaAktif = ambilWarnaGlow(warnaAhyan)
  const warnaAktifFajri = ambilWarnaGlow(warnaFajri)
  const ikonSaya = useMemo(() => buatIkonSaya(ikonAhyan, warnaAktif), [ikonAhyan, warnaAktif])
  const ikonPenumpang = useMemo(() => buatIkonPenumpang(ikonFajri, warnaAktifFajri), [ikonFajri, warnaAktifFajri])
  const posisiAwal = useMemo(() => ambilPetaTerakhir(KEY_PETA_TERAKHIR, PUSAT_DEFAULT, 13), [])
  // Posisi marker dibikin stabil, biar Leaflet gak ngegeser ulang marker (dan
  // popup yang kebuka) tiap render.
  const posisiPenumpangMarker = useMemo(
    () => (posisiValid ? [lokasi.lat, lokasi.lng] : null),
    [posisiValid, lokasi?.lat, lokasi?.lng]
  )
  const posisiSayaMarker = useMemo(
    () => (posisiSayaValid ? [lokasiSaya.lat, lokasiSaya.lng] : null),
    [posisiSayaValid, lokasiSaya?.lat, lokasiSaya?.lng]
  )
  const pusat = posisiValid ? [lokasi.lat, lokasi.lng] : posisiAwal.center
  const mapRef = useRef(null)
  const wrapRef = useRef(null)
  const bubblePenumpang = useBubblePesan(pesan, hapusPesan, 'peta-ahyan:bubble-fajri')
  const bubbleSaya = useBubblePesan(pesanSaya, hapusPesanSaya, 'peta-ahyan:bubble-ahyan')
  const [sinyalLive] = useState(0)
  const markerOfficeRef = useRef(null)

  // Mode peta: 'utara' (peta diam, panah di ikon berputar) atau 'arah' (peta berputar mengikuti arah motor)
  const [mode, setMode] = useState(modePetaPilihan)
  const modeAsalRef = useRef(null)
  const sudahJauhRef = useRef(false)
  const [ikut, setIkut] = useState(true) // peta mengikuti motor sampai digeser tangan
  const [kabar, setKabar] = useState(null)
  const [ukuran, setUkuran] = useState({ w: 0, h: 0 })
  const [slotChat, setSlotChat] = useState(bacaSlotChat)
  const arahMotor = useArahGerak(posisiSayaMarker)
  const rumahSaya = useRumahOjek()
  const rumahFajri = useRumah()
  const titikTujuan = tujuanRute === 'antar' ? titikAntar : tujuanRute === 'rumah' ? rumahSaya : tujuanRute === 'jemput' ? (titikJemput || posisiPenumpangMarker) : null
  const ruteAsli = useRute(isiPenuh ? posisiSayaMarker : null, isiPenuh ? titikTujuan : null)
  // Garis dipotong di posisi motor, jadi bagian yang sudah dilewati tidak tertinggal di belakang ikon
  const rute = useMemo(() => sisaRute(ruteAsli, posisiSayaMarker), [ruteAsli, posisiSayaMarker])
  // Rute pulang ke rumah tidak dibagikan ke Fajri
  useBagikanRute(isiPenuh && tujuanRute !== 'rumah' ? ruteAsli : null, tujuanRute)
  const putarRef = useRef(null)
  const jarumRef = useRef(null)
  const kendaliRef = useRef(null)
  const arahTampilRef = useRef(null)
  const kabarTimerRef = useRef(null)

  function tampilkanKabar(teks) {
    setKabar({ teks, kunci: Date.now() })
    clearTimeout(kabarTimerRef.current)
    kabarTimerRef.current = setTimeout(() => setKabar(null), 1800)
  }
  useEffect(() => () => clearTimeout(kabarTimerRef.current), [])

  function gantiMode() {
    mintaIzinKompas()
    const baru = mode === 'utara' ? 'arah' : 'utara'
    modeAsalRef.current = null
    modePetaPilihan = baru
    setMode(baru)
    setIkut(true)
    tampilkanKabar(baru === 'arah' ? t.petaModeArah : t.petaModeUtara)
  }

  // Ukuran area peta, untuk membuat kotak putar yang cukup besar supaya tidak ada sudut kosong saat peta miring
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return undefined
    const ukur = () => setUkuran({ w: el.clientWidth, h: el.clientHeight })
    ukur()
    const pengamat = new ResizeObserver(ukur)
    pengamat.observe(el)
    return () => pengamat.disconnect()
  }, [])

  // Ikon chat dipindah ke bawah: kompas naik ke pojok kanan atas
  useEffect(() => {
    const baca = () => setSlotChat(bacaSlotChat())
    window.addEventListener(EVENT_SLOT_CHAT, baca)
    return () => window.removeEventListener(EVENT_SLOT_CHAT, baca)
  }, [])

  // Live location baru menyala lagi: peta kembali mengikuti motor
  useEffect(() => {
    if (posisiSayaValid) setIkut(true)
  }, [posisiSayaValid])

  // Mode ARAH dekat penumpang: kembali ke UTARA, lalu pulih setelah menjauh. Hanya berlaku kalau lokasi Fajri ada,
  // dan tidak membanting mode yang baru saja dipilih ojek saat sudah di dekat Fajri.
  useEffect(() => {
    if (!posisiSayaMarker || !posisiPenumpangMarker) return
    const jarak = L.latLng(posisiSayaMarker).distanceTo(posisiPenumpangMarker)
    if (jarak > JARAK_JAUH_METER) {
      sudahJauhRef.current = true
      if (modeAsalRef.current) {
        setMode(modeAsalRef.current)
        modeAsalRef.current = null
      }
    } else if (jarak < JARAK_DEKAT_METER && sudahJauhRef.current && mode === 'arah') {
      sudahJauhRef.current = false
      modeAsalRef.current = 'arah'
      setMode('utara')
      setIkut(true)
      tampilkanKabar(t.petaModeDekat)
    }
  }, [posisiSayaMarker, posisiPenumpangMarker, mode]) // eslint-disable-line react-hooks/exhaustive-deps

  // Panah arah gerak di ikon sendiri, selalu tampil selama arahnya diketahui. Mode UTARA: panah berputar mengikuti arah
  // motor. Mode ARAH saat peta ikut berputar: petanya yang berputar dan ikon ditegakkan, jadi panah tetap menunjuk ke
  // atas layar (arah hadap kita). Sudutnya dibuat terus bertambah supaya melewati 360 derajat tidak memutar panah
  // satu putaran penuh.
  useEffect(() => {
    const el = bubbleSaya.marker?.getElement()?.querySelector('[data-arah]')
    if (!el) return
    if (arahMotor == null) {
      el.style.opacity = '0'
      return
    }
    if (mode === 'arah' && ikut) {
      arahTampilRef.current = null
      el.style.transform = 'rotate(0deg)'
      el.style.opacity = '1'
      return
    }
    const lama = arahTampilRef.current
    const baru = lama == null ? arahMotor : lama + (((arahMotor - lama) + 540) % 360) - 180
    arahTampilRef.current = baru
    el.style.transform = `rotate(${baru}deg)`
    el.style.opacity = '1'
  }, [arahMotor, mode, ikut, ikonSaya, bubbleSaya.marker, posisiSayaValid])

  // Peta disentuh saat mode ARAH dan sedang ikut: langsung lurus ke utara supaya bisa digeser dengan benar.
  // Ketukan di marker, popup, atau tombol tidak dihitung.
  function saatSentuhPeta(e) {
    if (mode !== 'arah' || !ikut) return
    if (e.target.closest?.('.leaflet-marker-icon, .leaflet-popup, button')) return
    kendaliRef.current?.lurus()
    setIkut(false)
  }
  const kotakPutar = isiPenuh && mode === 'arah' && ukuran.w > 0
  const sisiPutar = kotakPutar ? Math.ceil(Math.hypot(ukuran.w, ukuran.h)) : 0
  const gayaPutar = kotakPutar
    ? { position: 'absolute', left: '50%', top: '50%', width: sisiPutar, height: sisiPutar, marginLeft: -sisiPutar / 2, marginTop: -sisiPutar / 2 }
    : { position: 'absolute', inset: 0 }
  const markerKampusRef = useRef(null)

  // Teks & foto sama-sama diturunkan langsung dari pesan (bukan state terpisah)
  // supaya popup gak sempat dirender kosong sesaat saat pesan berganti, karena
  // popup yang terlepas memicu popupclose dan menghapus pesan barunya.
  const teksBubble = pesan?.teks ?? ''
  const teksBubbleSaya = pesanSaya?.teks ?? ''
  const fotoBubble = pesan?.foto ?? ''
  const fotoBubbleSaya = pesanSaya?.foto ?? ''
  const suaraBubble = pesan?.suara ?? ''
  const suaraBubbleSaya = pesanSaya?.suara ?? ''

  return (
    <div ref={wrapRef} className="peta-embed" style={isiPenuh ? s.wrapPolos : s.wrap} onPointerDownCapture={saatSentuhPeta}>
      <div ref={putarRef} style={gayaPutar}>
      <MapContainer
        ref={mapRef}
        center={pusat}
        zoom={lokasi ? 16 : posisiAwal.zoom}
        minZoom={5}
        maxZoom={22}
        maxBounds={BATAS_PETA}
        maxBoundsViscosity={1.0}
        style={s.map}
        zoomControl={false}
        attributionControl={false}
        dragging={true}
        scrollWheelZoom={true}
      >
        <SimpanPosisiPeta />
        <TandaiGeserUser />
        {isiPenuh && (
          <ArahPeta
            posisi={posisiSayaMarker}
            arah={arahMotor}
            mode={mode}
            ikut={ikut}
            onLepasIkut={() => setIkut(false)}
            kendaliRef={kendaliRef}
            putarRef={putarRef}
            jarumRef={jarumRef}
          />
        )}
        <PusatkanKeSaya sinyal={sinyalLive} posisi={posisiSayaMarker} />
        <PantauUkuran />
        {isiPenuh && mode !== 'arah' && posisiPenumpangMarker && <PenunjukKarakter posisi={posisiPenumpangMarker} ikon={{ file: ikonFajri, w: 24, h: 24 }} label={isDemo ? t.ariaKembaliLokasiPassenger : t.ariaKembaliLokasiFajri} bawah={bawahTertutup} />}
        {isiPenuh && mode !== 'arah' && posisiSayaMarker && <PenunjukKarakter posisi={posisiSayaMarker} ikon={{ file: ikonAhyan, w: 24, h: 24 }} label={t.ariaKembaliKarakterSaya} bawah={bawahTertutup} />}

        <TileLayer
          maxNativeZoom={22}
          maxZoom={22}
          // Alamat tanpa "256/" mengirim kotak 512 px (sekitar 4x lebih berat, 100-130 KB per kotak di zoom jauh), padahal
          // ditampilkan 256 px. Di zoom 15 ke bawah dipakai kotak 256 px (sekitar 30 KB) supaya peta cepat terisi;
          // di zoom dekat (16+) isi kotaknya sedikit, jadi tetap pakai yang 512 px supaya tajam di layar HP.
          ukuran={(d) => (d.z <= 13 ? '256/' : '')}
          updateWhenZooming={false}
          url={`https://api.maptiler.com/maps/streets-v4-dark/{ukuran}{z}/{x}/{y}.png?key=${import.meta.env.VITE_MAPTILER_KEY}`}
        />

        {rute && (
          <>
            <Polyline positions={rute.garisSisa} pathOptions={{ color: '#04192A', weight: 9, opacity: 0.8, lineCap: 'round', lineJoin: 'round' }} interactive={false} />
            <Polyline positions={rute.garisSisa} pathOptions={{ color: '#5ED0FF', weight: 5, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }} interactive={false} />
          </>
        )}

        {posisiValid && (
          <>
            <GeserKePosisi lat={lokasi.lat} lng={lokasi.lng} />
            <Marker
              ref={bubblePenumpang.refMarker}
              position={posisiPenumpangMarker}
              icon={ikonPenumpang}
              zIndexOffset={500}
              eventHandlers={bubblePenumpang.eventHandlers}
            >
              {(teksBubble || fotoBubble || suaraBubble) && (
<Popup closeButton={false} autoClose={false} closeOnClick={false} autoPan={false}>
<BubblePesan teks={teksBubble} foto={fotoBubble} suara={suaraBubble} durasi={pesan?.durasiSuara} cermin onTutup={bubblePenumpang.tutup} geser={geserPopupCermin(37)} geserTeks={geserPopupTeksCermin(37)} />
</Popup>
)}
            </Marker>
          </>
        )}

        {posisiSayaValid && (
          <>
            <GeserKePosisi lat={lokasiSaya.lat} lng={lokasiSaya.lng} />
            <Marker
              ref={bubbleSaya.refMarker}
              position={posisiSayaMarker}
              icon={ikonSaya}
              zIndexOffset={1000}
              eventHandlers={bubbleSaya.eventHandlers}
            >
              {(teksBubbleSaya || fotoBubbleSaya || suaraBubbleSaya) && (
<Popup closeButton={false} autoClose={false} closeOnClick={false} autoPan={false}>
<BubblePesan teks={teksBubbleSaya} foto={fotoBubbleSaya} suara={suaraBubbleSaya} durasi={pesanSaya?.durasiSuara} onTutup={bubbleSaya.tutup} geser={geserPopupFoto} />
</Popup>
)}
            </Marker>
            <QuickChatMarker
              marker={bubbleSaya.marker}
              siap={Boolean(bubbleSaya.marker)}
              ikon={ikonSaya}
              aktif
              onKirim={kirimPesanSaya}
              pesanCepat={isDemo ? t.quickChatPesanDemo : t.quickChatPesan}
            />
          </>
        )}

        <Marker
          ref={markerOfficeRef}
          position={LOKASI_OFFICE}
          icon={ikonOffice}
          zIndexOffset={-100}
          eventHandlers={{
            popupopen: () => {
              setTimeout(() => {
                markerOfficeRef.current?.closePopup()
              }, 2500)
            },
          }}
        >
          <Popup closeButton={false} autoClose={false} closeOnClick={false}>
            <div style={s.bubbleWrap}>
              <span style={s.bubbleText}>{isDemo ? t.passengerOffice : t.fajriOffice}</span>
            </div>
          </Popup>
        </Marker>

        <MarkerRumah label={isDemo ? t.passengerHome : t.fajriHome} gayaBubble={s.bubbleWrap} gayaTeks={s.bubbleText} />
        {[['jemput', titikJemput, PIN_JEMPUT], ['antar', titikAntar, PIN_ANTAR]].map(([kunci, titik, ikon]) => (
          titik && !dekatIkon(titik, [LOKASI_OFFICE, LOKASI_UPN, rumahFajri, rumahSaya]) ? <Marker key={kunci} position={titik} icon={ikon} interactive={false} zIndexOffset={200} /> : null
        ))}
        {<MarkerRumahDi titik={rumahSaya} label={isDemo ? t.driverHome : t.ahyanHome} gayaBubble={s.bubbleWrap} gayaTeks={s.bubbleText} filter="hue-rotate(200deg) saturate(1.3)" />}

        <Marker
          ref={markerKampusRef}
          position={LOKASI_UPN}
          icon={ikonKampus}
          zIndexOffset={-100}
          eventHandlers={{
            popupopen: () => {
              setTimeout(() => {
                markerKampusRef.current?.closePopup()
              }, 2500)
            },
          }}
        >
          <Popup closeButton={false} autoClose={false} closeOnClick={false}>
            <div style={s.bubbleWrap}>
              <span style={s.bubbleText}>UPN Veteran Jakarta</span>
            </div>
          </Popup>
        </Marker>
      </MapContainer>
      </div>

      {isiPenuh && rute && (
        <KartuNavigasi
          rute={rute}
          labelTujuan={tujuanRute === 'antar' ? (namaTujuan ? `${t.ruteKe} ${namaTujuan.toUpperCase().slice(0, 16)}` : t.ruteKeTujuan) : tujuanRute === 'rumah' ? t.ruteKeRumah : t.ruteKeJemput}
          t={t}
          onBawah={onBawahNavigasi}
        />
      )}

      {isiPenuh && posisiSayaValid && (
        <TombolArahPeta
          mode={mode}
          ikut={ikut}
          onGantiMode={gantiMode}
          onPusatkan={() => setIkut(true)}
          jarumRef={jarumRef}
          kabar={kabar}
          atas={slotChat === 'kanan-atas' ? 70 : 14}
          t={t}
        />
      )}

      {/* Label status di peta (No requests yet / lokasi live) sengaja tidak ditampilkan dulu */}
    </div>
  )
}

const s = {
  chipRute: { position: 'absolute', zIndex: 1000, left: 12, top: 50, display: 'flex', gap: 8, alignItems: 'center', background: 'rgba(1, 42, 64, 0.88)', border: '1px solid rgba(96, 192, 240, 0.5)', color: '#BFE9FF', fontFamily: "'Silkscreen', monospace", fontSize: 9, letterSpacing: '0.05em', padding: '4px 8px 3px', whiteSpace: 'nowrap', pointerEvents: 'none' },
  wrap: {
    position: 'relative',
    height: 420,
    borderRadius: 0,
    overflow: 'hidden',
    border: '1px solid var(--blue-border)',
  },
  wrapPolos: {
    position: 'relative',
    height: '100%',
  },
  map: { height: '100%', width: '100%' },
  bubbleWrap: {
    backgroundImage: 'url(/icons/bubbletext.png)',
    backgroundSize: '100% 100%',
    backgroundRepeat: 'no-repeat',
    imageRendering: 'pixelated',
    width: 102,
    height: 51,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 14,
    paddingLeft: 6,
    paddingRight: 6,
  },
  bubbleText: {
    fontFamily: 'var(--font-pixel)',
    fontSize: 9,
    color: '#0B0E1A',
    textAlign: 'center',
    lineHeight: 1.2,
  },
  // Baris tombol di tepi atas peta: LIVE di kiri, tombol lokasi di kanan.
  barTambahan: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    zIndex: 1000,
    display: 'flex',
    alignItems: 'flex-start',
    gap: JARAK_TOMBOL,
    pointerEvents: 'none',
  },
  grupLokasi: { marginLeft: 'auto', display: 'flex', background: 'var(--panel)', pointerEvents: 'auto' },
  liveMati: {
    pointerEvents: 'auto',
    height: UKURAN_TOMBOL,
    padding: '0 12px',
    background: 'var(--panel)',
    color: 'var(--text)',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: '0.06em',
  },
  liveAktif: {
    pointerEvents: 'auto',
    height: UKURAN_TOMBOL,
    padding: '0 12px',
    background: 'var(--nav-red)',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: '0.06em',
  },
  kotakKontrol: {
    width: UKURAN_TOMBOL,
    height: UKURAN_TOMBOL,
    borderRadius: 0,
    background: 'var(--panel)',
    color: 'var(--text)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lokasiIconAktif: {
    width: UKURAN_TOMBOL,
    height: UKURAN_TOMBOL,
    borderRadius: 0,
    background: 'var(--nav-red)',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Label status bergaya piksel, serasi dengan bingkai GO-YAN TRACKER
  badge: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    background: 'rgba(4, 25, 42, 0.82)',
    color: '#BFE9FF',
    fontFamily: "'Silkscreen', monospace",
    fontSize: 9,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    padding: '4px 7px 3px',
    borderRadius: 0,
    // Garis tipis redup supaya label tidak lebih mencolok dari petanya
    border: '1px solid rgba(94, 208, 255, 0.3)',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    zIndex: 1000,
  },
  dotHijau: { width: 6, height: 6, background: 'var(--signal)', boxShadow: '0 0 0 1px #04192A' },
  dotMerah: { width: 6, height: 6, background: 'var(--web-red)', boxShadow: '0 0 0 1px #04192A' },
}