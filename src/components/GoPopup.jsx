import { useState, useEffect, useRef, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { MapContainer, TileLayer, Marker, Polyline, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { AKSI, TITIK_TURUN } from '../lib/constants'
import { useLanguage } from '../context/LanguageContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useLockBodyScroll } from '../lib/useLockBodyScroll'
import { useRumah } from '../lib/useRumah'
import { useRumahOjek } from '../lib/useRumahOjek'
import { dekatIkon } from '../lib/tempatBerikon'
import { useProfilIkon } from '../lib/useProfilIkon'
import { perkirakanDurasi, waktuDariJam } from '../lib/estimasiWaktu'
import TimeWheelPicker from './TimeWheelPicker.jsx'
import { playGoBuka, playGoTutup } from '../lib/sound'

// Popup GO layar penuh, seperti aplikasi ojek: kolom "jemput di mana" dan "antar ke mana" di pojok kiri atas peta.
// Kolom diisi lewat empat kotak pintasan (Office = titik temu, Rumah, Lokasiku, Pilih di peta) atau pencarian
// tempat (MapTiler, dijalankan dengan tombol cari). Hasil cari dan "Pilih di peta" masuk ke konfirmasi titik dulu:
// peta bisa digeser untuk membetulkan pin. Tombol lokasi menampilkan posisi Fajri sebagai patokan.
// Aksi jemput/antar ditentukan dari isinya supaya bentuk data riwayat tidak berubah.
const KUNCI = import.meta.env.VITE_MAPTILER_KEY

// Peta kecil mengikuti titik kolom yang sedang diatur. Saat konfirmasi, pusat peta adalah titiknya.
function IkutTitik({ titik, bebas, onGeser, pusatkan, animasi }) {
  const map = useMap()
  useEffect(() => {
    if (titik && !bebas) map.setView(titik, 17, { animate: animasi })
  }, [titik, bebas, map])
  // titik baru saat konfirmasi (hasil cari dipilih): pindahkan peta sekali
  useEffect(() => {
    if (pusatkan) map.setView(pusatkan, 17, { animate: animasi })
  }, [pusatkan, map])
  // Hanya geseran tangan yang mengubah titik; pemindahan peta lewat kode (setView) tidak dihitung
  const digeser = useRef(false)
  useMapEvents({
    dragstart: () => { digeser.current = true },
    moveend: () => {
      if (!bebas || !digeser.current) return
      digeser.current = false
      const c = map.getCenter()
      onGeser([c.lat, c.lng])
    },
  })
  return null
}

// Gambar rute jemput ke tujuan dan zoom keluar supaya seluruh jalurnya terlihat, seperti Gojek. Ruang di atas dan bawah
// disisakan untuk kolom cari dan tombol.
// Setelah popup muncul, peta bergeser (zoom + geser halus) dari tampilan lebar ke bingkai jemput-tujuan.
function GeserAwal({ a, b, aktif }) {
  const map = useMap()
  const sudah = useRef(false)
  useEffect(() => {
    if (!aktif || sudah.current || !a || !b) return
    sudah.current = true
    map.fitBounds(L.latLngBounds([a, b]), { paddingTopLeft: [40, 130], paddingBottomRight: [40, 60], animate: true, duration: 0.9, maxZoom: 16 })
  }, [aktif, a, b, map])
  return null
}

function PasKeRute({ garis, animasi }) {
  const map = useMap()
  useEffect(() => {
    if (!garis?.length) return
    map.fitBounds(L.latLngBounds(garis), { paddingTopLeft: [24, 120], paddingBottomRight: [24, 60], animate: animasi, maxZoom: 17 })
  }, [garis, map])
  return null
}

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
// Ikon Office di titik temu, supaya tempatnya selalu terlihat di peta popup
const IKON_OFFICE = L.divIcon({
  className: '',
  html: '<img src="/icons/office.png" alt="" style="width:20px;height:30px;image-rendering:pixelated;pointer-events:none;display:block" />',
  iconSize: [20, 30],
  iconAnchor: [10, 30],
})
// Ikon rumah di peta popup (rumah Ahyan dibuat biru seperti di peta utama)
const ikonRumah = (filter) => L.divIcon({
  className: '',
  html: `<img src="/icons/rumah.png" alt="" style="width:24px;height:24px;image-rendering:pixelated;pointer-events:none;display:block;${filter ? `filter:${filter};` : ''}" />`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
})
const IKON_RUMAH_FAJRI = ikonRumah('')
const IKON_RUMAH_AHYAN = ikonRumah('hue-rotate(200deg) saturate(1.3)')
const PIN_ANTAR = ikonPin('#5ED0FF')

// Saat tombol posisi dinyalakan: kalau karakter Fajri tidak terlihat di peta, peta zoom keluar sampai terlihat. Pusat peta
// tidak bergeser (supaya pin pilihan tetap di tengah), jadi yang diperlukan hanya zoom yang cukup untuk memuat kedua titik.
function LihatPosisi({ posisi, sinyal }) {
  const map = useMap()
  const dipakai = useRef(0)
  useEffect(() => {
    if (!sinyal || sinyal === dipakai.current || !posisi) return
    dipakai.current = sinyal
    if (map.getBounds().pad(-0.12).contains(posisi)) return
    const pusat = map.getCenter()
    const bayangan = L.latLng(pusat.lat * 2 - posisi[0], pusat.lng * 2 - posisi[1])
    const zoom = map.getBoundsZoom(L.latLngBounds([posisi, bayangan]), false, L.point(90, 250))
    map.setView(pusat, Math.min(zoom, map.getZoom()), { animate: true })
  }, [sinyal, posisi, map])
  return null
}

const IKON = {
  lokasi: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 21s-6-6.2-6-11a6 6 0 0 1 12 0c0 4.8-6 11-6 11z" /><circle cx="12" cy="10" r="2" /></svg>
  ),
  peta: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 21s-6-6.2-6-11a6 6 0 0 1 12 0c0 4.8-6 11-6 11z" /><circle cx="12" cy="10" r="2" /></svg>
  ),
  cari: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" aria-hidden="true"><circle cx="10" cy="10" r="6" /><path d="M15 15l6 6" /></svg>
  ),
  x: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
  ),
}

// Titik dari Lokasiku atau pin di peta tidak punya nama, jadi namanya diganti alamat (reverse geocoding MapTiler).
// Selama alamat belum ada, nama sementara ("Lokasiku" / "Titik jemput") tetap tampil.
function useAlamat(nilai, setNilai) {
  const lat = nilai.titik?.[0]
  const lng = nilai.titik?.[1]
  const perlu = (nilai.jenis === 'lokasi' || nilai.jenis === 'peta') && lat != null && lng != null
  useEffect(() => {
    if (!perlu) return undefined
    const kendali = new AbortController()
    const jeda = setTimeout(() => {
      fetch(`https://api.maptiler.com/geocoding/${lng},${lat}.json?key=${KUNCI}&language=id&limit=1`, { signal: kendali.signal })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
        .then((d) => {
          const f = d?.features?.[0]
          if (!f) return
          const alamat = `${f.text || ''}${f.address ? ` ${f.address}` : ''}`.trim() || String(f.place_name || '').split(',')[0]
          if (!alamat) return
          // hanya dipakai kalau titiknya belum berubah lagi
          setNilai((prev) => (prev.titik?.[0] === lat && prev.titik?.[1] === lng ? { ...prev, nama: alamat } : prev))
        })
        .catch(() => {})
    }, 500)
    return () => {
      clearTimeout(jeda)
      kendali.abort()
    }
  }, [perlu, lat, lng]) // eslint-disable-line react-hooks/exhaustive-deps
}

export default function GoPopup({ onClose, onSubmit }) {
  const { t } = useLanguage()
  const { isDemo } = useAuth()
  const rumah = useRumah()
  const rumahAhyan = useRumahOjek()
  // Tempat yang sudah punya ikon di peta popup: penanda jemput/tujuan tidak digambar di atasnya
  const adaIkon = [TITIK_TURUN, rumah, rumahAhyan]
  const { ikonFajri } = useProfilIkon()
  // Posisi Fajri di peta memakai ikon karakternya sendiri
  const ikonSaya = useMemo(() => L.divIcon({
    className: '',
    html: `<img src="/icons/${ikonFajri}" style="width:16px;height:24px;image-rendering:pixelated;pointer-events:none;filter:drop-shadow(0 0 6px #5ED0FF);" />`,
    iconSize: [16, 24],
    iconAnchor: [8, 24],
  }), [ikonFajri])
  useLockBodyScroll()
  // Transisi masuk/keluar: `tampil` menyalakan kelas gp-buka (lihat index.css). Masuk: tombol GO di dock melebar jadi
  // "Send to Ahyan", lalu panel naik dan peta bergeser ke bingkai baru. Batal dan kirim memakai urutan yang sama terbalik.
  const [tampil, setTampil] = useState(false)
  const [siap, setSiap] = useState(false) // tombol kirim baru bisa dipencet setelah transisi masuk selesai
  // Urutan isi peta setelah popup muncul: 1 peta bergeser, 2 titik jemput/tujuan muncul, 3 rute dan navigasi muncul
  const [tahap, setTahap] = useState(0)
  const [menutup, setMenutup] = useState(false)
  useEffect(() => {
    playGoBuka()
    // Animasi baru mulai setelah dua frame, supaya biaya memasang peta tidak memotong gerakan awal
    let r2 = 0
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setTampil(true)) })
    const b = setTimeout(() => setSiap(true), 620)
    const urut = [[700, 1], [1700, 2], [2050, 3]].map(([ms, n]) => setTimeout(() => setTahap(n), ms))
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); clearTimeout(b); urut.forEach(clearTimeout) }
  }, [])
  const akhiri = (denganSuara) => {
    if (menutup) return
    setMenutup(true)
    setTampil(false)
    if (denganSuara) playGoTutup()
    setTimeout(onClose, 480)
  }
  const tutup = () => akhiri(true)
  const jamSekarang = new Date().toTimeString().slice(0, 2) + ':00'
  const [waktu, setWaktu] = useState(jamSekarang)

  const OFFICE = { jenis: 'office', nama: 'Office', titik: TITIK_TURUN }
  const RUMAH = { jenis: 'rumah', nama: t.goRumah, titik: rumah }
  const [jemput, setJemput] = useState(RUMAH)
  const [antar, setAntar] = useState(OFFICE)
  const [aktif, setAktif] = useState(null) // kolom yang sedang diisi: 'jemput' | 'antar' | null
  const [teks, setTeks] = useState('')
  const [hasil, setHasil] = useState(null) // null = belum dicari, [] = tidak ada hasil
  const [mencari, setMencari] = useState(false)
  const [konfirmasi, setKonfirmasi] = useState(null) // { kolom, pusat }: pin sedang dikonfirmasi di peta
  const [galat, setGalat] = useState('')
  const [live, setLive] = useState(false)
  const [mencariLokasi, setMencariLokasi] = useState(false)
  const [posisiSaya, setPosisiSaya] = useState(null)
  const [sinyalLihat, setSinyalLihat] = useState(0)
  const inputRef = useRef(null)
  const [rute, setRute] = useState(null) // rute jemput -> tujuan untuk pratinjau
  const kendaliCari = useRef(null)

  // Lokasi Fajri sebagai patokan di peta, hanya selama tombolnya menyala dan popup terbuka
  useEffect(() => {
    if (!live || !navigator.geolocation) return undefined
    const id = navigator.geolocation.watchPosition(
      (p) => setPosisiSaya([p.coords.latitude, p.coords.longitude]),
      () => { setLive(false); setGalat(t.goLokasiGagal) },
      { enableHighAccuracy: true, timeout: 15000 }
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [live]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => kendaliCari.current?.abort(), [])

  useAlamat(jemput, setJemput)
  useAlamat(antar, setAntar)

  const isi = (kolom, nilai) => (kolom === 'jemput' ? setJemput(nilai) : setAntar(nilai))
  const nilaiKolom = (kolom) => (kolom === 'jemput' ? jemput : antar)

  // Begitu kolom dibuka, pin muncul di tengah peta dan peta langsung bisa digeser untuk memilih titik (tanpa tombol
  // "pilih di peta"). Kolom tetap bisa diisi lewat ketikan, pintasan, atau hasil cari.
  function buka(kolom) {
    const sekarang = nilaiKolom(kolom)
    setAktif(kolom)
    setTeks('')
    setHasil(null)
    setGalat('')
    setKonfirmasi({ kolom, pusat: sekarang.titik ? [...sekarang.titik] : null, sebelum: sekarang })
  }
  function tutupKolom() {
    kendaliCari.current?.abort()
    setAktif(null)
    setTeks('')
    setHasil(null)
    setMencari(false)
  }
  // Batal: kolom kembali ke isi sebelum dibuka
  function batal() {
    if (konfirmasi) isi(konfirmasi.kolom, konfirmasi.sebelum)
    setKonfirmasi(null)
    tutupKolom()
  }
  function selesai(kolom, nilai) {
    isi(kolom, nilai)
    setKonfirmasi(null)
    tutupKolom()
  }
  // Hasil cari dan Lokasiku: peta pindah ke titiknya dan pin bisa digeser lagi sebelum dipakai
  function mintaKonfirmasi(kolom, nilai) {
    const sebelum = konfirmasi?.sebelum || nilaiKolom(kolom)
    isi(kolom, nilai)
    tutupKolom()
    setKonfirmasi({ kolom, pusat: [...nilai.titik], sebelum })
  }
  // Pin digeser dengan tangan: titiknya jadi titik di peta, namanya diganti alamat oleh useAlamat
  function saatPinDigeser(p) {
    if (!konfirmasi) return
    const kolom = konfirmasi.kolom
    isi(kolom, { jenis: 'peta', nama: kolom === 'jemput' ? t.goTitikJemputPeta : t.goTitikTujuan, titik: p })
  }

  function cari() {
    const q = teks.trim()
    if (!q) return
    kendaliCari.current?.abort()
    const kendali = new AbortController()
    kendaliCari.current = kendali
    setMencari(true)
    setGalat('')
    fetch(`https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json?key=${KUNCI}&country=id&limit=5&proximity=${TITIK_TURUN[1]},${TITIK_TURUN[0]}`, { signal: kendali.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        setHasil((d.features || []).map((f) => ({ nama: f.text || f.place_name, ket: f.place_name, titik: [f.center[1], f.center[0]] })))
        setMencari(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setMencari(false)
        setHasil([])
        setGalat(t.goCariGagal)
      })
  }

  function pilihPintas(kolom, jenis) {
    if (jenis === 'office') selesai(kolom, OFFICE)
    else if (jenis === 'rumah') selesai(kolom, RUMAH)
    else if (jenis === 'lokasi') {
      setGalat('')
      const pakai = (titik) => {
        setMencariLokasi(false)
        mintaKonfirmasi(kolom, { jenis: 'lokasi', nama: t.goLokasiku, titik })
      }
      if (posisiSaya) {
        pakai(posisiSaya)
        return
      }
      setMencariLokasi(true)
      navigator.geolocation?.getCurrentPosition(
        (p) => pakai([p.coords.latitude, p.coords.longitude]),
        () => { setMencariLokasi(false); setGalat(t.goLokasiGagal) },
        { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 }
      )
    }
  }
  function tukar() {
    setJemput(antar)
    setAntar(jemput)
    setKonfirmasi(null)
  }
  function nyalakanLive() {
    setGalat('')
    if (live) {
      setLive(false)
      setPosisiSaya(null)
      return
    }
    setLive(true)
    setSinyalLihat((n) => n + 1)
  }

  // Rute pratinjau diambil dari OSRM begitu kedua titik sudah pasti (tidak sedang mengisi kolom atau konfirmasi)
  const latJ = jemput.titik?.[0]
  const lngJ = jemput.titik?.[1]
  const latA = antar.titik?.[0]
  const lngA = antar.titik?.[1]
  const siapRute = latJ != null && latA != null && !aktif && !konfirmasi
  useEffect(() => {
    if (!siapRute) {
      setRute(null)
      return undefined
    }
    const kendali = new AbortController()
    fetch(`https://router.project-osrm.org/route/v1/driving/${lngJ},${latJ};${lngA},${latA}?overview=full&geometries=geojson`, { signal: kendali.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((d) => {
        const j = d?.routes?.[0]
        if (!j?.geometry?.coordinates?.length) { setRute(null); return }
        setRute({ garis: j.geometry.coordinates.map(([ln, lt]) => [lt, ln]), jarak: j.distance, durasiOsrm: j.duration })
      })
      .catch(() => { if (!kendali.signal.aborted) setRute(null) })
    return () => kendali.abort()
  }, [siapRute, latJ, lngJ, latA, lngA])
  const lihatRute = Boolean(rute) && siapRute

  const kolomKonfirmasi = konfirmasi?.kolom || null
  // Tampilan awal peta: lebar, berpusat di antara titik jemput dan tujuan; lalu digeser oleh GeserAwal
  const [awal] = useState(() => {
    const a = jemput.titik
    const b = antar.titik
    return { pusat: a && b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : TITIK_TURUN, zoom: 13 }
  })
  const fokusPeta = kolomKonfirmasi || aktif || 'jemput'
  const titikPeta = nilaiKolom(fokusPeta).titik
  const sama = jemput.jenis === antar.jenis && (jemput.jenis === 'office' || jemput.jenis === 'rumah')
  const bisaKirim = Boolean(jemput.titik && antar.titik) && !sama && !konfirmasi

  function handleKirim() {
    if (!bisaKirim || menutup) return
    const keTitik = (v) => ({ lat: v.titik[0], lng: v.titik[1] })
    // Aksi dan nama tempat tetap berbentuk lama (Office ke Rumah = jemput di Office, selain itu = antar ke tujuan);
    // titik jemput dan tujuan selalu ikut, supaya peta ojek bisa menggambar rutenya.
    const jemputDiOffice = jemput.jenis === 'office' && antar.jenis === 'rumah'
    onSubmit({
      aksi: jemputDiOffice ? AKSI.JEMPUT : AKSI.ANTAR,
      where: jemputDiOffice ? 'Office' : antar.nama,
      waktu,
      titik: keTitik(jemput),
      titikTujuan: keTitik(antar),
    })
    // Pesanan langsung dikirim; popup menutup dengan transisi yang sama dengan batal (bunyi kirim dimainkan pemanggil)
    akhiri(false)
  }

  const labelPeta = `${fokusPeta === 'jemput' ? t.goJemputDi : t.goTujuan}: ${nilaiKolom(fokusPeta).nama}`.toUpperCase()

  const PINTAS = [
    { jenis: 'office', label: 'Office', ikon: <img src="/icons/office.png" alt="" style={s.ikonGambar} /> },
    { jenis: 'rumah', label: t.goRumah, ikon: <img src="/icons/rumah.png" alt="" style={s.ikonGambar} /> },
    { jenis: 'lokasi', label: t.goLokasiku, ikon: IKON.lokasi },
  ]

  const kolomBaris = (kolom) => {
    const v = nilaiKolom(kolom)
    const sedang = aktif === kolom
    const warna = kolom === 'jemput' ? '#E2323F' : '#5ED0FF'
    if (sedang) {
      return (
        <form style={{ ...s.kolom, ...s.kolomAktif }} onSubmit={(e) => { e.preventDefault(); cari() }}>
          <span style={{ ...s.titikWarna, background: warna }} aria-hidden="true" />
          <input
            ref={inputRef}
            className="input-pesan"
            style={s.input}
            value={teks}
            onChange={(e) => setTeks(e.target.value)}
            placeholder={kolom === 'jemput' ? t.goCariJemput : t.goCariAntar}
            aria-label={kolom === 'jemput' ? t.goCariJemput : t.goCariAntar}
            enterKeyHint="search"
          />
          <button type="submit" className="tekan" style={s.tombolCari} aria-label={t.goCari}>{IKON.cari}</button>
          <button type="button" className="tekan" style={s.tombolX} onClick={batal} aria-label={t.goBatal}>{IKON.x}</button>
        </form>
      )
    }
    return (
      <div style={{ ...s.kolom, ...(kolomKonfirmasi === kolom ? s.kolomAktif : null) }}>
        <span style={{ ...s.titikWarna, background: warna }} aria-hidden="true" />
        <button type="button" style={s.kolomTombol} onClick={() => buka(kolom)}>
          <small style={s.kolomLabel}>{kolom === 'jemput' ? t.goJemputDi : t.goTujuan}</small>
          <span style={s.kolomNama}>{v.nama}</span>
        </button>
      </div>
    )
  }

  return createPortal(
    <div className={`gp${tampil ? ' gp-buka' : ''}${siap && !menutup ? ' gp-diam' : ''}`} data-popup style={s.overlay}>
      <div style={s.sheet}>
        <div className="gp-kepala" style={s.kepala}>
          <span style={s.judul}>GO!</span>
          <button type="button" className="tekan" style={s.tutup} onClick={tutup} aria-label={t.goTutup}>{IKON.x}</button>
        </div>

        <div className="gp-peta" style={s.peta}>
          <MapContainer center={awal.pusat} zoom={awal.zoom} style={{ height: '100%', width: '100%' }} zoomControl={false} attributionControl={false} dragging scrollWheelZoom="center" touchZoom="center" doubleClickZoom={false}>
            <TileLayer url={`https://api.maptiler.com/maps/streets-v4-dark/{z}/{x}/{y}.png?key=${KUNCI}`} maxZoom={22} maxNativeZoom={22} />
            <Marker position={TITIK_TURUN} icon={IKON_OFFICE} interactive={false} zIndexOffset={-100} />
            {rumah && <Marker position={rumah} icon={IKON_RUMAH_FAJRI} interactive={false} zIndexOffset={-100} />}
            {rumahAhyan && <Marker position={rumahAhyan} icon={IKON_RUMAH_AHYAN} interactive={false} zIndexOffset={-100} />}
            {posisiSaya && <Marker position={posisiSaya} icon={ikonSaya} interactive={false} zIndexOffset={400} />}
            {lihatRute && tahap >= 3 && (
              <>
                <Polyline positions={rute.garis} pathOptions={{ color: '#04192A', weight: 9, opacity: 0.85, className: 'gp-rute', lineCap: 'round', lineJoin: 'round' }} interactive={false} />
                <Polyline positions={rute.garis} pathOptions={{ color: '#5ED0FF', weight: 5, opacity: 0.95, className: 'gp-rute', lineCap: 'round', lineJoin: 'round' }} interactive={false} />
                <PasKeRute garis={rute.garis} animasi={siap} />
              </>
            )}
            {tahap >= 2 && jemput.titik && kolomKonfirmasi !== 'jemput' && !dekatIkon(jemput.titik, adaIkon) && <Marker position={jemput.titik} icon={PIN_JEMPUT} interactive={false} zIndexOffset={600} />}
            {tahap >= 2 && antar.titik && kolomKonfirmasi !== 'antar' && !dekatIkon(antar.titik, adaIkon) && <Marker position={antar.titik} icon={PIN_ANTAR} interactive={false} zIndexOffset={600} />}
            <GeserAwal a={jemput.titik} b={antar.titik} aktif={tahap >= 1} />
            <IkutTitik animasi={siap} titik={tahap < 3 || lihatRute ? null : titikPeta} bebas={Boolean(konfirmasi)} pusatkan={konfirmasi?.pusat} onGeser={saatPinDigeser} />
            <LihatPosisi posisi={posisiSaya} sinyal={sinyalLihat} />
          </MapContainer>
          {titikPeta && konfirmasi && (
            fokusPeta === 'jemput' ? (
              <div style={s.bulatTengah} aria-hidden="true" />
            ) : <svg style={s.pin} width="26" height="34" viewBox="0 0 24 32" aria-hidden="true">
              <path d="M12 31s-10-11-10-18a10 10 0 0 1 20 0c0 7-10 18-10 18z" fill={fokusPeta === 'jemput' ? '#E2323F' : '#5ED0FF'} stroke="#04192A" strokeWidth="2" />
              <circle cx="12" cy="12" r="4" fill="#fff" />
            </svg>
          )}

          <div style={s.atasPeta}>
            <div style={s.duaKolom}>
              {kolomBaris('jemput')}
              {kolomBaris('antar')}
              <button type="button" className="tekan" style={s.tukar} onClick={tukar} aria-label={t.goTukar}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" aria-hidden="true"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" /></svg>
              </button>
            </div>

            {aktif && (
              <>
                <div style={s.grid}>
                  {PINTAS.map((p) => (
                    <button key={p.jenis} type="button" className="tekan" style={s.kotak} onClick={() => pilihPintas(aktif, p.jenis)}>
                      <span style={s.kotakIkon}>{p.ikon}</span>
                      <span style={s.kotakLabel}>{p.label}</span>
                    </button>
                  ))}
                </div>
                {(mencari || mencariLokasi || hasil || galat) && (
                  <div style={s.daftar} role="listbox">
                    {(mencari || mencariLokasi) && <p style={s.info}>{mencariLokasi ? t.goMencariLokasi : t.goMencari}</p>}
                    {!mencari && hasil?.length === 0 && !galat && <p style={s.info}>{t.goTidakKetemu}</p>}
                    {!mencari && hasil?.map((h) => (
                      <button key={h.ket} type="button" style={s.baris} onClick={() => mintaKonfirmasi(aktif, { jenis: 'cari', nama: h.nama, titik: h.titik })}>
                        <span style={s.ikonKecil}>{IKON.cari}</span>
                        <span style={{ minWidth: 0 }}>
                          <b style={s.barisNama}>{h.nama}</b>
                          <small style={s.ket}>{h.ket}</small>
                        </span>
                      </button>
                    ))}
                    {galat && <p style={{ ...s.info, color: '#FF8A8A' }}>{galat}</p>}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Tombol lokasi: menampilkan posisi Fajri di peta sebagai patokan */}
          <button type="button" className="tekan" style={{ ...s.tombolLive, ...(live ? s.tombolLiveNyala : null) }} onClick={nyalakanLive} aria-pressed={live}>
            {IKON.lokasi}
            <span>{live ? t.goPosisiAktif : t.goPosisiku}</span>
          </button>

          {konfirmasi ? (
            <div style={s.kartuKonfirmasi}>
              <span style={s.konfirmasiJudul}>{t.goKonfirmasiJudul}</span>
              <b style={s.konfirmasiNama}>{nilaiKolom(konfirmasi.kolom).nama}</b>
              <small style={s.ket}>{t.goKonfirmasiInfo}</small>
              <div style={s.barisKonfirmasi}>
                <button type="button" className="tekan" style={s.tombolBatalKonfirmasi} onClick={batal}>{t.goBatal.toUpperCase()}</button>
                <button type="button" className="tekan" style={s.tombolKonfirmasi} onClick={() => { setKonfirmasi(null); tutupKolom() }}>{t.goKonfirmasi}</button>
              </div>
            </div>
          ) : (
            !aktif && (lihatRute ? (
              <div style={s.labelPeta}>
                <span style={{ color: '#5ED0FF' }}>{rute.jarak >= 1000 ? `${(rute.jarak / 1000).toFixed(1)} KM` : `${Math.round(rute.jarak / 10) * 10} M`}</span>
                {'  '}~{Math.max(1, Math.round(perkirakanDurasi(rute.durasiOsrm, waktuDariJam(waktu)) / 60))} {t.ruteMenit}
              </div>
            ) : <div style={s.labelPeta}>{labelPeta}</div>)
          )}
        </div>

        <div className="gp-isi" style={s.isi}>
          <div style={s.lbl}>
            {t.labelWaktu}
            {/* Roda jam (588 baris) dipasang setelah transisi masuk selesai; sebelumnya diganti kotak kosong setinggi roda */}
            {siap ? <TimeWheelPicker value={waktu} onChange={setWaktu} kecil /> : <div style={{ height: 90 }} />}
          </div>
        </div>
      </div>

      {/* Pengganti dock bawah: tepat di atas dock asli. Tombol merahnya mulai seukuran tombol GO lalu melebar jadi tombol kirim. */}
      <div className="gp-dock" style={s.dock}>
        <div className="gp-tombol-luar" style={s.tombolLuar}>
          <button type="button" className="tekan gp-kirim" style={{ ...s.kirim, opacity: bisaKirim ? 1 : 0.5 }} onClick={handleKirim} disabled={!bisaKirim || !siap || menutup}>
            <span className="gp-t1" style={s.kirimT1}>GO!</span>
            <span className="gp-t2" style={s.kirimT2}>{isDemo ? t.kirimKeDriver : t.kirimKeAhyan}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

const MONO = 'var(--font-data)'
const PIX = "'Silkscreen', monospace"
const GELAP = 'rgba(1, 26, 41, 0.95)'
const GARIS = '1px solid rgba(96, 192, 240, 0.4)'

const s = {
  // Latar overlay transparan: selama transisi masuk, halaman Home dan dock asli masih terlihat di belakang.
  overlay: { position: 'fixed', inset: 0, display: 'flex', justifyContent: 'center', zIndex: 9999 },
  sheet: { width: '100%', maxWidth: 480, height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', overflowY: 'hidden', overscrollBehavior: 'contain' },
  kepala: { flexShrink: 0, background: 'var(--panel)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'max(12px, env(safe-area-inset-top)) 14px 10px', borderBottom: '3px solid var(--nav-red)' },
  judul: { fontFamily: 'var(--font-judul)', fontSize: 28, letterSpacing: '0.06em', color: '#fff', transform: 'skewX(-8deg)' },
  tutup: { width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text)', border: GARIS },
  peta: { flex: 1, minHeight: 300, position: 'relative', borderBottom: GARIS },
  pin: { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -100%)', zIndex: 500, pointerEvents: 'none' },
  atasPeta: { position: 'absolute', left: 10, top: 10, zIndex: 600, width: 'min(240px, calc(100% - 20px))', display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 'calc(100% - 20px)' },
  duaKolom: { position: 'relative', display: 'flex', flexDirection: 'column', gap: 3, paddingRight: 38 },
  kolom: { display: 'flex', alignItems: 'center', gap: 6, minHeight: 40, padding: '0 4px 0 8px', background: GELAP, boxShadow: '0 4px 12px rgba(0,0,0,0.35)', border: GARIS, margin: 0 },
  kolomAktif: { borderColor: 'var(--glow-blue)', boxShadow: 'inset 0 0 0 1px var(--glow-blue)' },
  titikWarna: { width: 8, height: 8, flexShrink: 0, boxShadow: '0 0 0 2px #04192A' },
  kolomTombol: { flex: 1, minWidth: 0, minHeight: 38, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 1, textAlign: 'left', color: 'var(--text)' },
  kolomLabel: { fontFamily: PIX, fontSize: 7, letterSpacing: '0.05em', color: 'var(--text-dim)', textTransform: 'uppercase' },
  kolomNama: { fontSize: 13, fontWeight: 700, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  input: { flex: 1, minWidth: 0, height: 36, background: 'transparent', border: 'none', borderRadius: 0, fontSize: 16, color: 'var(--text)', padding: 0 },
  tombolCari: { width: 30, height: 30, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--nav-red)', color: '#fff' },
  tombolX: { width: 28, height: 30, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)' },
  tukar: { position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--glow-blue)', border: GARIS, background: GELAP },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 3 },
  kotak: { minHeight: 58, padding: '5px 2px', background: GELAP, border: GARIS, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, color: 'var(--text)' },
  kotakIkon: { width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0B3A5C', border: GARIS, color: 'var(--glow-blue)' },
  kotakLabel: { fontFamily: PIX, fontSize: 7, letterSpacing: '0.03em', textTransform: 'uppercase', textAlign: 'center', lineHeight: 1.15 },
  ikonGambar: { width: 16, height: 16, imageRendering: 'pixelated' },
  daftar: { display: 'flex', flexDirection: 'column', overflowY: 'auto', background: GELAP, border: GARIS, boxShadow: '0 6px 16px rgba(0,0,0,0.4)' },
  baris: { display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, padding: '6px 8px', textAlign: 'left', color: 'var(--text)', borderBottom: '1px solid rgba(96, 192, 240, 0.15)' },
  ikonKecil: { width: 24, height: 24, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0B3A5C', border: GARIS, color: 'var(--glow-blue)' },
  barisNama: { display: 'block', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  ket: { display: 'block', fontSize: 10.5, color: 'var(--text-dim)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' },
  info: { margin: 0, padding: '10px', fontFamily: PIX, fontSize: 8, letterSpacing: '0.05em', color: 'var(--text-dim)' },
  tombolLive: { position: 'absolute', right: 10, top: 10, zIndex: 600, height: 38, padding: '0 9px', display: 'flex', alignItems: 'center', gap: 6, background: GELAP, border: GARIS, color: 'var(--glow-blue)', fontFamily: PIX, fontSize: 8, letterSpacing: '0.05em', whiteSpace: 'nowrap', textTransform: 'uppercase' },
  bulatTengah: { position: 'absolute', left: '50%', top: '50%', width: 20, height: 20, marginLeft: -10, marginTop: -10, borderRadius: '50%', background: '#E2323F', border: '4px solid #fff', boxSizing: 'border-box', boxShadow: '0 0 0 2px #04192A, 0 2px 6px rgba(0,0,0,.5)', zIndex: 500, pointerEvents: 'none' },
  tombolLiveNyala: { background: 'var(--glow-blue)', color: '#04192A', borderColor: 'var(--glow-blue)' },
  labelPeta: { position: 'absolute', left: 10, bottom: 10, zIndex: 500, maxWidth: 'calc(100% - 20px)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', boxSizing: 'border-box', background: 'rgba(1, 42, 64, 0.9)', border: '1px solid rgba(96, 192, 240, 0.5)', color: '#BFE9FF', fontFamily: PIX, fontSize: 9, letterSpacing: '0.05em', padding: '5px 8px 4px', pointerEvents: 'none' },
  kartuKonfirmasi: { position: 'absolute', left: 10, right: 10, bottom: 10, zIndex: 600, display: 'flex', flexDirection: 'column', gap: 3, padding: '8px 10px 10px', background: GELAP, borderTop: '2px solid var(--nav-red)', boxShadow: '0 6px 16px rgba(0,0,0,0.4)' },
  konfirmasiJudul: { fontFamily: PIX, fontSize: 7, letterSpacing: '0.05em', color: 'var(--text-dim)' },
  konfirmasiNama: { fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  barisKonfirmasi: { display: 'flex', gap: 6, marginTop: 5 },
  tombolBatalKonfirmasi: { height: 40, padding: '0 12px', border: GARIS, color: 'var(--text)', fontFamily: PIX, fontSize: 10, letterSpacing: '0.05em' },
  tombolKonfirmasi: { flex: 1, height: 40, background: 'var(--glow-blue)', color: '#04192A', fontFamily: PIX, fontSize: 10, letterSpacing: '0.05em' },
  isi: { flexShrink: 0, background: 'var(--panel)', padding: '8px 16px calc(var(--safe-bottom) + 84px)', display: 'flex', flexDirection: 'column', gap: 4 },
  lbl: { display: 'flex', flexDirection: 'column', gap: 6, fontFamily: MONO, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#B0BAD6' },
  // Ukuran dan posisi meniru dock di BottomNav.jsx (tinggi 60, tepi 14, tombol 46 di dalamnya)
  dock: { position: 'fixed', left: 14, right: 14, bottom: 'calc(var(--safe-bottom) + 14px)', maxWidth: 452, margin: '0 auto', height: 60, boxSizing: 'border-box', border: '1px solid transparent', zIndex: 2 },
  tombolLuar: { position: 'absolute', top: 6, left: 5, right: 5, height: 46 },
  kirim: { position: 'relative', display: 'block', width: '100%', height: 46, padding: 0, background: 'var(--nav-red)', border: 0, borderRadius: 0, color: '#fff', transform: 'skewX(-8deg)', overflow: 'hidden', boxShadow: '3px 3px 0 #000, inset 0 -4px 0 rgba(0, 0, 0, 0.28)', fontFamily: 'var(--font-judul)', letterSpacing: '2px' },
  kirimT1: { position: 'absolute', top: 0, bottom: 0, left: 'calc(100% - 85px)', right: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingBottom: 3, fontSize: 28 },
  kirimT2: { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingBottom: 3, fontSize: 22, whiteSpace: 'nowrap', textTransform: 'uppercase' },
}
