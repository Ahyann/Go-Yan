import { useEffect, useMemo, useRef, useState } from 'react'
import { GAMBAR, KOLOM } from './SplashLabaLaba.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useLanguage } from '../context/LanguageContext.jsx'
import { useTransisiDemo, selesaiTransisiDemo, tandaiPulang } from '../lib/transisiDemo'
import { playMaintenanceMasuk, playMaintenanceBar, playMaintenancePulang } from '../lib/sound'

const BARIS = GAMBAR.length
const LAMA_FOKUS = 650 // kaca dari buram ke bening
const TINGGI_PESAN = 270 // ruang di bawah layar maintenance untuk bar, tulisan, dan tombol
const SIKLUS_PASANG = 3000 // lama satu putaran potongan logo copot lalu terpasang lagi
// bar kotak layar maintenance (detik); satu putaran sama dengan lama animasinya di index.css
const BAR_MULAI = 0.9 // sesudah bunyi pembuka selesai
const BAR_PUTARAN = 3
const BAR_JEDA = 0.18
const BAR_BERBUNYI = 3 // bunyinya hanya di tiga putaran pertama, supaya tidak mengganggu kalau layarnya dibiarkan terbuka
const LAMA_TUTUP = 220 // memudar biasa, dipakai kalau logo di halaman login tidak ada
const LAMA_RAPAT = 260 // potongan merapat dan berkilat sebelum logo terbang pulang
const LAMA_PULANG = 650

const tunggu = (ms) => new Promise((lanjut) => setTimeout(lanjut, ms))

// Kotak logo di halaman login, ditunggu sampai selesai digambar (halaman login bisa baru dipasang lagi sesudah keluar
// dari demo). null kalau tidak muncul, misalnya di layar yang terlalu pendek.
async function cariLogoLogin() {
  for (let coba = 0; coba < 30; coba++) {
    await tunggu(50)
    const logo = document.querySelector('.login-logo-wadah [role="img"]')
    if (logo?.getBoundingClientRect().width) return logo
  }
  return null
}

// ukuran dan posisi logo, sama persis dengan logo yang baru terbang dari halaman login
function ukurLogo() {
  // lebar kolom app (di layar lebar app hanya 430px di tengah, dan lapisan fixed ini mengikuti kolom itu)
  const lebar = document.getElementById('root')?.clientWidth || window.innerWidth
  const tinggi = window.innerHeight
  const sk = Math.max(8, Math.min(Math.floor((lebar * 0.8) / KOLOM), Math.floor((tinggi * 0.62) / BARIS)))
  const kiri = Math.round(lebar / 2 - (KOLOM * sk) / 2)
  const atas = Math.round(tinggi * 0.47 - (BARIS * sk) / 2)
  return { tinggi, sk, kiri, atas }
}

// Layar welcome akun demo, dipasang di tingkat App (di atas halaman login maupun app demo). Logo laba-laba besar di
// tengah (posisi dan ukurannya sama persis dengan logo yang baru terbang dari halaman login), kaca buram di
// belakangnya, dan tulisan welcome. Login demo berjalan di balik layar ini; begitu app demo siap, logo dan tulisan
// memudar lalu kacanya berubah dari buram ke bening, seperti kamera mencari fokus ke app.
// Saat mode maintenance nyala, layar ini tidak membuka app, tapi berlanjut jadi pemberitahuan maintenance.
export default function TransisiDemo() {
  const transisi = useTransisiDemo()
  const { user } = useAuth()
  const { t } = useLanguage()
  const [fokus, setFokus] = useState(false)
  const [menutup, setMenutup] = useState(false)
  // 'rapat' = tulisan turun dan potongan merapat, 'terbang' = logo pulang dan latar memudar
  const [tahapPulang, setTahapPulang] = useState(null)
  const maintenance = Boolean(transisi?.maintenance)

  const kotak = useMemo(() => {
    const hasil = []
    GAMBAR.forEach((baris, r) => {
      for (let c = 0; c < KOLOM; c++) {
        if (baris[c] === '#' || baris[KOLOM - 1 - c] === '#') hasil.push({ r, c })
      }
    })
    return hasil
  }, [])

  useEffect(() => {
    setFokus(false)
    setMenutup(false)
    setTahapPulang(null)
  }, [transisi])

  // gelombang cahaya saat logo "mendarat": dari tengah logo menyebar ke seluruh kotak (sama seperti saat logo disentuh)
  const refKotak = useRef([])
  const mulaiTransisi = transisi?.mulai
  useEffect(() => {
    if (!mulaiTransisi) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const cx = KOLOM / 2
    const cy = BARIS / 2
    kotak.forEach((k, i) => {
      const n = refKotak.current[i]
      if (!n) return
      const jarak = Math.hypot(k.c + 0.5 - cx, k.r + 0.5 - cy)
      n.animate(
        [
          { background: '#5ED0FF', opacity: 0.35, transform: 'scale(1)' },
          { background: '#FFFFFF', opacity: 1, transform: 'scale(1.25)', offset: 0.35 },
          { background: '#5ED0FF', opacity: 0.35, transform: 'scale(1)' },
        ],
        { duration: 520, delay: jarak * 28, easing: 'ease-out' },
      )
    })
  }, [mulaiTransisi, kotak])

  // Maintenance: logo naik dan mengecil, lalu potongannya copot dan terpasang lagi terus-menerus
  const refLogo = useRef(null)
  const refGerak = useRef({ potongan: [], hentikanBunyi: () => {} })
  useEffect(() => {
    if (!maintenance) return undefined
    playMaintenanceMasuk()
    const diam = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const { tinggi, sk, atas } = ukurLogo()
    const ruang = Math.max(120, tinggi - TINGGI_PESAN)
    const skala = Math.min(0.74, (ruang * 0.78) / (BARIS * sk))
    const geser = ruang / 2 + 16 - (atas + (BARIS * sk) / 2)
    const animasi = []
    const potongan = []
    const gerakkan = (n, kunci, opsi, wadah = animasi) => { if (n) wadah.push(n.animate(kunci, opsi)) }
    gerakkan(refLogo.current, [{ transform: 'none' }, { transform: `translateY(${geser}px) scale(${skala})` }], { duration: diam ? 1 : 500, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' })
    const satuan = sk / 15
    kotak.forEach((k, i) => {
      const n = refKotak.current[i]
      gerakkan(n, [{ opacity: 0.35 }, { opacity: 1 }], { duration: diam ? 1 : 300, fill: 'forwards' })
      if (diam || i % 4) return
      const x = (k.c < KOLOM / 2 ? -1 : 1) * (40 + Math.random() * 50) * satuan
      const y = (Math.random() * 60 - 30) * satuan
      const lepas = `translate(${x}px, ${y}px) rotate(90deg)`
      gerakkan(n, [
        { transform: 'none', background: '#5ED0FF', offset: 0 },
        { transform: 'none', offset: 0.2 },
        { transform: lepas, background: '#FFD23F', offset: 0.45 },
        { transform: lepas, offset: 0.6 },
        { transform: 'none', background: '#FFFFFF', offset: 0.85 },
        { transform: 'none', background: '#5ED0FF', offset: 1 },
      ], { duration: SIKLUS_PASANG, delay: 500 + (i % 48) * 45, iterations: Infinity, easing: 'ease-in-out' }, potongan)
    })
    const hentikanBunyi = diam ? () => {} : playMaintenanceBar(BAR_MULAI, BAR_PUTARAN, BAR_JEDA, BAR_BERBUNYI)
    refGerak.current = { potongan, hentikanBunyi }
    return () => {
      animasi.concat(potongan).forEach((a) => a.cancel())
      hentikanBunyi()
    }
  }, [maintenance, kotak])

  // begitu akun demo sudah login (app demo sudah ada di balik kaca), langsung masuk ke transisi fokus, tanpa menunggu
  useEffect(() => {
    if (!transisi || maintenance || fokus || !user) return undefined
    const sisa = (transisi.fokusSetelah || 0) - Date.now()
    if (sisa <= 0) {
      setFokus(true)
      return undefined
    }
    const id = setTimeout(() => setFokus(true), sisa)
    return () => clearTimeout(id)
  }, [transisi, maintenance, user, fokus])

  useEffect(() => {
    if (!fokus) return undefined
    const id = setTimeout(selesaiTransisiDemo, LAMA_FOKUS + 50)
    return () => clearTimeout(id)
  }, [fokus])

  // Kebalikan animasi masuk: potongan merapat, tulisan turun, lalu logo terbang balik ke tempatnya di halaman login.
  async function kembali() {
    if (tahapPulang || menutup) return
    const diam = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    tandaiPulang()
    setTahapPulang('rapat')
    playMaintenancePulang()
    refGerak.current.hentikanBunyi()
    refGerak.current.potongan.forEach((a) => a.cancel())
    if (!diam) {
      refKotak.current.forEach((n) => n?.animate([{ background: '#FFFFFF', transform: 'scale(1.18)' }, { background: '#5ED0FF', transform: 'none' }], { duration: LAMA_RAPAT, easing: 'ease-out' }))
    }
    let tempatLogin = null
    try {
      await Promise.all([transisi.kembali?.(), tunggu(diam ? 0 : LAMA_RAPAT)])
      const logoLogin = diam ? null : await cariLogoLogin()
      const logo = refLogo.current
      if (!logoLogin || !logo) {
        setMenutup(true)
        await tunggu(LAMA_TUTUP)
        return
      }
      // logo di halaman login disembunyikan selama logo ini terbang, supaya tidak tampak dua
      tempatLogin = logoLogin.parentElement
      tempatLogin.style.visibility = 'hidden'
      setTahapPulang('terbang')
      const tujuan = logoLogin.getBoundingClientRect()
      const lapis = logo.parentElement.getBoundingClientRect()
      const geserX = tujuan.left + tujuan.width / 2 - (lapis.left + logo.offsetLeft + logo.offsetWidth / 2)
      const geserY = tujuan.top + tujuan.height / 2 - (lapis.top + logo.offsetTop + logo.offsetHeight / 2)
      refKotak.current.forEach((n) => n?.animate([{ opacity: 1 }, { opacity: 0.35 }], { duration: 350, delay: 300, fill: 'forwards' }))
      const terbang = logo.animate(
        [
          { transform: getComputedStyle(logo).transform },
          { transform: `translate(${geserX}px, ${geserY}px) scale(${tujuan.width / logo.offsetWidth})` },
        ],
        { duration: LAMA_PULANG, easing: 'cubic-bezier(0.34, 1.45, 0.64, 1)', fill: 'forwards' },
      )
      // batas waktu: kalau animasinya tertahan (app di belakang), layar ini tetap dilepas
      await Promise.race([terbang.finished, tunggu(LAMA_PULANG + 300)])
    } catch (err) {
      console.error('Gagal kembali dari layar maintenance:', err)
    } finally {
      if (tempatLogin) tempatLogin.style.visibility = ''
      selesaiTransisiDemo()
    }
  }

  if (!transisi) return null

  const { tinggi, sk, kiri, atas } = ukurLogo()
  const atasTeks = Math.min(atas + BARIS * sk + 34, tinggi - 130)
  // akun demo menampilkan perannya; login biasa menampilkan sambutan
  const peran = (transisi.peran === 'ojek' ? t.demoOjek : transisi.peran === 'penumpang' ? t.demoPenumpang : t.demoSelamatDatangJudul).toUpperCase()

  return (
    <div
      className={`td-lapis${fokus ? ' td-fokus' : ''}${menutup ? ' td-mt-tutup' : ''}${tahapPulang ? ' td-mt-pulang' : ''}${tahapPulang === 'terbang' ? ' td-mt-terbang' : ''}`}
      role={maintenance ? 'alertdialog' : 'status'}
      aria-label={maintenance ? t.maintenanceJudul : undefined}
      data-popup={maintenance ? '' : undefined}
    >
      <div className="td-kaca" />
      {maintenance && <div className="td-mt-latar" />}
      <div ref={refLogo} className="td-isi" aria-hidden="true" style={{ position: 'absolute', left: kiri, top: atas, width: KOLOM * sk, height: BARIS * sk }}>
        {kotak.map((k, i) => (
          <span key={`${k.r}-${k.c}`} ref={(n) => { refKotak.current[i] = n }} style={{ ...s.kotak, left: k.c * sk, top: k.r * sk, width: sk, height: sk }} />
        ))}
      </div>
      {maintenance ? (
        <div className="td-mt-isi" style={s.pesan}>
          <div className="td-mt-bar" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ animationDelay: `${BAR_MULAI + i * BAR_JEDA}s` }} />)}
          </div>
          <div style={s.judulMt}>{t.maintenanceJudul}</div>
          <div style={s.isiMt}>{t.maintenancePesan}</div>
          <button type="button" className="tekan" style={s.kembali} onClick={kembali}>{t.maintenanceKembali}</button>
        </div>
      ) : (
        <div className="td-isi td-teks" style={{ ...s.teks, top: atasTeks }}>
          <div style={s.judul}>{peran}</div>
          <div className="td-titik" aria-hidden="true"><i /><i /><i /></div>
        </div>
      )}
    </div>
  )
}

const bayang = '0 1px 3px rgba(0, 0, 0, 0.9), 0 0 2px rgba(0, 0, 0, 0.9)'
const s = {
  kotak: { position: 'absolute', background: '#5ED0FF', opacity: 0.35 },
  teks: { position: 'absolute', left: 16, right: 16, textAlign: 'center' },
  // sama dengan judul dan sub di layar menunggu ojek (SpideyMenunggu)
  judul: { fontFamily: 'var(--font-judul)', fontSize: 32, letterSpacing: 1, lineHeight: 1, color: '#FFFFFF', textShadow: bayang },
  pesan: { position: 'absolute', left: 24, right: 24, bottom: 'calc(var(--safe-bottom, 0px) + 24px)', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' },
  judulMt: { fontFamily: 'var(--font-judul)', fontSize: 36, letterSpacing: 2, lineHeight: 1, color: '#FFFFFF', textShadow: bayang, marginTop: 36 },
  isiMt: { fontFamily: 'var(--font-data)', fontSize: 13, lineHeight: 1.8, color: '#CFE8F7', marginTop: 14 },
  kembali: { minHeight: 44, padding: '0 28px', marginTop: 40, background: 'transparent', border: 'none', fontFamily: 'var(--font-data)', fontSize: 12, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', textDecoration: 'underline', textUnderlineOffset: 5, color: 'var(--glow-blue)' },
}
