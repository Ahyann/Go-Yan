import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapContainer, TileLayer, Marker, Polyline } from 'react-leaflet'
import { useLanguage } from '../context/LanguageContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useProfilIkon } from '../lib/useProfilIkon'
import { STATUS_BAYAR, formatRupiah } from '../lib/constants'
import { STATUS_OJEK, ambilStatusOjek } from '../lib/statusOjek'
import { bacaPerjalanan, teksJam, teksJarak } from '../lib/rekamPerjalanan'
import RuteMini from './RuteMini.jsx'
import { useRapikanRute } from '../lib/rapikanRute'

const TEKS = {
  id: { ringkas: 'RINGKAS', waktu: 'WAKTU', chat: 'CHAT', jarak: 'JARAK', durasi: 'DURASI', rata: 'RATA-RATA', menit: 'mnt', tarif: 'Tarif', status: 'Status', lunas: 'LUNAS', belum: 'BELUM', habis: 'WAKTUNYA HABIS DI MANA', tanpaRute: 'Live location tidak nyala, jadi rute tidak terekam', tanpaChat: 'Tidak ada chat di perjalanan ini', foto: 'Foto', suara: 'Pesan suara', kembali: 'Kembali', ulang: 'PUTAR RUTE' },
  en: { ringkas: 'SUMMARY', waktu: 'TIME', chat: 'CHAT', jarak: 'DISTANCE', durasi: 'DURATION', rata: 'AVERAGE', menit: 'min', tarif: 'Fare', status: 'Status', lunas: 'PAID', belum: 'UNPAID', habis: 'WHERE THE TIME WENT', tanpaRute: 'Live location was off, so no route was recorded', tanpaChat: 'No chat during this ride', foto: 'Photo', suara: 'Voice note', kembali: 'Back', ulang: 'REPLAY ROUTE' },
}

const ikonKarakter = (file) => L.divIcon({
  className: '',
  html: `<img src="/icons/${file}" alt="" style="width:100%;height:100%;object-fit:contain;image-rendering:pixelated;pointer-events:none;filter:drop-shadow(0 0 5px #5ED0FF)" />`,
  iconSize: [24, 28],
  iconAnchor: [12, 24],
})

function ikonTujuan(tempat) {
  if (tempat) {
    return L.divIcon({ className: '', html: `<img src="/icons/${tempat.ikon}" alt="" style="width:100%;height:100%;object-fit:contain;image-rendering:pixelated;pointer-events:none" />`, iconSize: [28, 34], iconAnchor: [14, 32] })
  }
  return L.divIcon({
    className: '',
    html: '<svg width="26" height="34" viewBox="0 0 26 34"><path d="M13 33C5 22 2 18 2 12a11 11 0 0 1 22 0c0 6-3 10-11 21z" fill="#BC1E2F" stroke="#fff" stroke-width="2"/><circle cx="13" cy="12" r="4" fill="#fff"/></svg>',
    iconSize: [26, 34],
    iconAnchor: [13, 33],
  })
}

// Transisi "kartu mekar": halaman dipotong seukuran kartu asalnya lalu membesar penuh, dan sebaliknya saat kembali
const LENGKUNG = 'cubic-bezier(0.32, 0.72, 0, 1)'
const LAMA_BUKA = 420
const LAMA_TUTUP = 380
const PENUH = 'inset(0px 0px 0px 0px)'
const tanpaGerak = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function potonganKartu(asal) {
  if (!asal?.isConnected) return null
  const r = asal.getBoundingClientRect()
  return `inset(${r.top}px ${window.innerWidth - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px)`
}

// Garis rute digambar dari awal ke ujung. Diulang tiap `putaran` berubah.
function GarisRute({ posisi, putaran }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current?._path
    if (!el?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const panjang = el.getTotalLength()
    const anim = el.animate(
      [{ strokeDasharray: `${panjang}`, strokeDashoffset: panjang }, { strokeDasharray: `${panjang}`, strokeDashoffset: 0 }],
      { duration: 1100, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' }
    )
    return () => anim.cancel()
  }, [putaran, posisi.length])
  return <Polyline ref={ref} positions={posisi} pathOptions={{ color: '#5ED0FF', weight: 5 }} interactive={false} />
}

// potong jalur per status, tiap potongan menyambung ke titik pertama potongan berikutnya
function potongPerStatus(jalur) {
  const hasil = []
  jalur.forEach((p) => {
    const akhir = hasil[hasil.length - 1]
    if (akhir && akhir.k === p[2]) akhir.titik.push([p[0], p[1]])
    else {
      if (akhir) akhir.titik.push([p[0], p[1]])
      hasil.push({ k: p[2], titik: [[p[0], p[1]]] })
    }
  })
  return hasil
}

export default function DetailPerjalanan({ item, asal, onTutup }) {
  const { lang } = useLanguage()
  const x = TEKS[lang] || TEKS.en
  const { isDemo, role } = useAuth()
  const { ikonAhyan, ikonFajri } = useProfilIkon()
  const rapikan = useRapikanRute()
  const data = useMemo(() => rapikan(bacaPerjalanan(item, lang)), [item, lang, rapikan])
  const [tab, setTab] = useState('ringkas')
  const [petaSiap, setPetaSiap] = useState(false)
  const [menutup, setMenutup] = useState(false)
  const [putaran, setPutaran] = useState(0)
  const layarRef = useRef(null)

  useLayoutEffect(() => {
    const kartu = potonganKartu(asal)
    if (!kartu || !layarRef.current.animate || tanpaGerak()) return undefined
    const anim = layarRef.current.animate([{ clipPath: kartu }, { clipPath: PENUH }], { duration: LAMA_BUKA, easing: LENGKUNG })
    return () => anim.cancel()
  }, [])

  // peta baru dipasang sesudah animasi masuk selesai, supaya pembukaannya tidak tersendat
  useEffect(() => {
    const id = setTimeout(() => setPetaSiap(true), LAMA_BUKA + 20)
    return () => clearTimeout(id)
  }, [])

  const ojek = role === 'ojek'
  const ikonAwal = ojek ? ikonAhyan : ikonFajri
  const jalur = useMemo(() => data.jalur.map((p) => [p[0], p[1]]), [data])
  const adaRute = jalur.length > 1
  // akun ojek mulai dari titik pertama rute, akun penumpang dari titik jemput
  const awal = ojek ? jalur[0] || data.jemput : data.jemput || jalur[0]
  const batas = useMemo(() => L.latLngBounds([...jalur, data.jemput, data.antar].filter(Boolean)), [jalur, data])
  const ikon = useMemo(() => ({ awal: ikonKarakter(ikonAwal), akhir: ikonTujuan(data.tempatAntar) }), [ikonAwal, data])

  function tutup() {
    if (menutup) return
    setMenutup(true)
    const el = layarRef.current
    const kartu = potonganKartu(asal)
    if (!el.animate || tanpaGerak()) return onTutup()
    // mengecil ke kartu asal dan baru memudar di ujungnya; kalau kartunya sudah tidak ada, cukup memudar
    el.animate(
      kartu
        ? [{ clipPath: PENUH, opacity: 1 }, { opacity: 1, offset: 0.7 }, { clipPath: kartu, opacity: 0 }]
        : [{ opacity: 1 }, { opacity: 0 }],
      { duration: LAMA_TUTUP, easing: LENGKUNG, fill: 'forwards' }
    )
    setTimeout(onTutup, LAMA_TUTUP)
  }

  const nama = (siapa) => (siapa === 'ojek' ? (isDemo ? 'Driver' : 'Ahyan') : isDemo ? 'Passenger' : 'Fajri')
  const lunas = item.statusBayar === STATUS_BAYAR.LUNAS
  const totalStatus = data.status.reduce((n, s) => n + (s.sampai - s.dari), 0) || 1
  const rata = data.jarak / 1000 / (data.durasi / 60)

  return createPortal(
    <div ref={layarRef} data-popup className={menutup ? 'detail-trip detail-trip-tutup' : 'detail-trip'} style={s.layar} role="dialog" aria-modal="true">
      <div style={s.kolom}>
        <div style={s.peta}>
          <div style={s.petaCadangan}><RuteMini data={data} ikonAwal={ikonAwal} lebar={300} tinggi={220} /></div>
          {petaSiap && (
            <MapContainer bounds={batas} boundsOptions={{ padding: [48, 48], maxZoom: 17 }} zoomControl={false} attributionControl={false} style={s.leaflet}>
              <TileLayer url={`https://api.maptiler.com/maps/streets-v4-dark/256/{z}/{x}/{y}.png?key=${import.meta.env.VITE_MAPTILER_KEY}`} maxZoom={20} />
              {adaRute && <Polyline positions={jalur} pathOptions={{ color: '#04192A', weight: 9, opacity: 0.85 }} interactive={false} />}
              {adaRute && tab !== 'waktu' && <GarisRute posisi={jalur} putaran={putaran} />}
              {adaRute && tab === 'waktu' && potongPerStatus(data.jalur).map((g, i) => (
                <Polyline key={i} positions={g.titik} pathOptions={{ color: STATUS_OJEK[g.k]?.warna || '#5ED0FF', weight: 5 }} interactive={false} />
              ))}
              {awal && <Marker position={awal} icon={ikon.awal} interactive={false} zIndexOffset={500} />}
              {data.antar && <Marker position={data.antar} icon={ikon.akhir} interactive={false} />}
            </MapContainer>
          )}
          <button type="button" className="tekan" style={s.mundur} onClick={tutup} aria-label={x.kembali}>‹</button>
          {adaRute && tab !== 'waktu' && <button type="button" className="tekan" style={s.ulang} onClick={() => setPutaran((n) => n + 1)}>{x.ulang}</button>}
          {!adaRute && <div style={s.tanpaRute}>{x.tanpaRute}</div>}
        </div>

        <div style={s.panel}>
          <div className="detail-muncul" style={{ ...s.kepala, '--i': 0 }}>
            <div style={{ minWidth: 0 }}>
              <h2 style={s.judul}>{data.namaJemput} → {data.namaAntar}</h2>
              <div style={s.sub}>{item.tanggal.split('-').reverse().join('/')} · {teksJam(data.mulai)} - {teksJam(data.selesai)}</div>
            </div>
            <span style={{ ...s.lencana, background: lunas ? '#4ADE80' : '#FFD23F' }}>{lunas ? x.lunas : x.belum}</span>
          </div>

          <div className="detail-muncul" style={{ ...s.tabBaris, '--i': 1 }} role="tablist">
            {['ringkas', 'waktu', 'chat'].map((id) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} style={{ ...s.tab, ...(tab === id ? s.tabAktif : null) }} onClick={() => setTab(id)}>{x[id]}</button>
            ))}
          </div>

          <div className="detail-muncul" style={{ ...s.isi, '--i': 2 }}>
          {tab === 'ringkas' && (
            <div style={s.isi}>
              <div style={s.tiga}>
                {[[x.jarak, adaRute ? teksJarak(data.jarak, lang) : '-'], [x.durasi, `${data.durasi} ${x.menit}`], [x.rata, adaRute ? `${Math.round(rata)} km/j` : '-']].map(([k, v]) => (
                  <div key={k} style={s.kotak}><span style={s.kecil}>{k}</span><b style={s.angka}>{v}</b></div>
                ))}
              </div>
              <div style={{ ...s.blok, flex: 1 }}>
                <div style={s.baris}><span style={{ ...s.bulat, background: '#BC1E2F' }} /><span style={s.tumbuh}>{data.namaJemput}</span><span style={s.redup}>{teksJam(data.mulai)}</span></div>
                <div style={s.baris}><span style={{ ...s.bulat, background: '#5ED0FF', borderRadius: 0 }} /><span style={s.tumbuh}>{data.namaAntar}</span><span style={s.redup}>{teksJam(data.selesai)}</span></div>
              </div>
              <div style={{ ...s.blok, flex: 1 }}>
                <div style={s.baris}><span style={{ ...s.tumbuh, ...s.redup }}>{x.tarif}</span><b>{formatRupiah(item.tarif)}</b></div>
                <div style={s.baris}><span style={{ ...s.tumbuh, ...s.redup }}>{x.status}</span><b style={{ color: lunas ? '#4ADE80' : '#FFD23F' }}>{lunas ? x.lunas : x.belum}</b></div>
              </div>
            </div>
          )}

          {tab === 'waktu' && (
            <div style={s.isi}>
              <div style={{ ...s.blok, flex: 1, justifyContent: 'flex-start' }}>
                <span style={s.kecil}>{x.habis}</span>
                <div style={s.batang}>
                  {data.status.map((g, i) => <span key={i} style={{ flex: Math.max((g.sampai - g.dari) / totalStatus, 0.02), background: ambilStatusOjek(g.id).warna }} />)}
                </div>
                <div style={s.daftarWaktu}>
                  {data.status.map((g, i) => (
                    <div key={i} style={{ ...s.baris, ...s.barisWaktu }}>
                      <span style={{ ...s.bulat, borderRadius: 0, background: ambilStatusOjek(g.id).warna }} />
                      <span style={s.tumbuh}>{ambilStatusOjek(g.id).nama[lang]}<span style={s.rentang}>{teksJam(g.dari)} - {teksJam(g.sampai)}</span></span>
                      <b>{Math.max(1, Math.round((g.sampai - g.dari) / 60000))} {x.menit}</b>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'chat' && (
            <div style={s.isi}>
              {data.chat.length === 0 ? <div style={{ ...s.blok, flex: 1, alignItems: 'center', ...s.redup }}>{x.tanpaChat}</div> : (
                <div style={s.chat}>
                  {data.chat.map((p, i) => {
                    const saya = (p.siapa === 'ojek') === ojek
                    return (
                      <div key={i} style={{ ...s.gelembung, alignSelf: saya ? 'flex-end' : 'flex-start', background: saya ? '#0D5A86' : '#04466A' }}>
                        <div>{p.teks || (p.foto ? `[${x.foto}]` : p.suara ? `[${x.suara}]` : '')}</div>
                        <div style={s.siapa}>{nama(p.siapa)} · {teksJam(p.waktu)}</div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}

const GARIS = '1px solid rgba(96, 192, 240, 0.28)'

const s = {
  layar: { position: 'fixed', inset: 0, zIndex: 9500, display: 'flex', justifyContent: 'center', background: 'var(--bg)' },
  kolom: { width: '100%', maxWidth: 480, height: '100%', display: 'flex', flexDirection: 'column' },
  peta: { flex: 1, minHeight: 160, position: 'relative', overflow: 'hidden', background: '#062C44', isolation: 'isolate' },
  petaCadangan: { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  leaflet: { position: 'absolute', inset: 0, background: 'transparent' },
  mundur: { position: 'absolute', zIndex: 1000, left: 14, top: 'calc(var(--safe-top, 0px) + 14px)', width: 44, height: 44, fontSize: 24, lineHeight: 1, color: '#5ED0FF', background: 'rgba(1, 42, 64, 0.92)', border: '1px solid #5ED0FF', borderRadius: 0 },
  ulang: { position: 'absolute', zIndex: 1000, right: 14, bottom: 12, minHeight: 36, padding: '0 12px', fontFamily: 'var(--font-pixel)', fontSize: 9, color: '#5ED0FF', background: 'rgba(1, 42, 64, 0.92)', border: '1px solid #5ED0FF', borderRadius: 0 },
  tanpaRute: { position: 'absolute', zIndex: 1000, left: 14, right: 14, bottom: 12, padding: '8px 10px', fontSize: 12, textAlign: 'center', color: '#FFD23F', background: 'rgba(1, 42, 64, 0.92)', border: '1px solid #FFD23F' },
  panel: { height: 'min(430px, 60%)', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px calc(var(--safe-bottom, 0px) + 14px)', background: 'var(--panel)', borderTop: '3px solid #BC1E2F' },
  kepala: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  judul: { margin: 0, fontFamily: 'var(--font-judul)', fontWeight: 400, fontSize: 22, letterSpacing: '1px', lineHeight: 1.2, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  sub: { marginTop: 2, fontFamily: 'var(--font-data)', fontSize: 12, color: 'var(--text-dim)' },
  lencana: { flexShrink: 0, padding: '3px 7px', fontFamily: 'var(--font-pixel)', fontSize: 8, color: '#04192A' },
  tabBaris: { display: 'flex', flexShrink: 0, border: GARIS },
  tab: { flex: 1, minHeight: 38, padding: 0, fontFamily: 'var(--font-pixel)', fontSize: 9, color: 'var(--text-dim)', background: 'transparent', border: 'none', borderRadius: 0 },
  tabAktif: { background: '#5ED0FF', color: '#04192A' },
  isi: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8 },
  tiga: { display: 'flex', gap: 8 },
  kotak: { flex: 1, minWidth: 0, padding: '10px 9px', border: GARIS, display: 'flex', flexDirection: 'column', gap: 5 },
  kecil: { fontFamily: 'var(--font-pixel)', fontSize: 8, color: 'var(--text-dim)' },
  angka: { fontFamily: 'var(--font-judul)', fontWeight: 400, fontSize: 18, letterSpacing: '0.5px', whiteSpace: 'nowrap' },
  blok: { minHeight: 0, padding: '8px 12px', border: GARIS, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', gap: 6 },
  baris: { display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, color: 'var(--text)' },
  bulat: { width: 10, height: 10, flexShrink: 0, borderRadius: '50%' },
  tumbuh: { flex: 1, minWidth: 0 },
  redup: { fontSize: 12.5, color: 'var(--text-dim)' },
  batang: { display: 'flex', gap: 2, height: 14, flexShrink: 0, margin: '4px 0' },
  daftarWaktu: { flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' },
  barisWaktu: { flex: '1 0 38px' },
  rentang: { display: 'block', fontFamily: 'var(--font-data)', fontSize: 11, color: 'var(--text-dim)' },
  chat: { flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, padding: 10, border: GARIS },
  // sisa ruang dibagi rata di antara gelembung (margin auto), jadi chat yang sedikit tidak menyisakan kekosongan besar
  gelembung: { margin: 'auto 0', maxWidth: '80%', flexShrink: 0, padding: '8px 11px', fontSize: 13, color: 'var(--text)', border: GARIS, wordBreak: 'break-word' },
  siapa: { marginTop: 3, fontFamily: 'var(--font-data)', fontSize: 10, color: 'var(--text-dim)' },
}
