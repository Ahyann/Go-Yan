import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import { LanguageProvider } from './context/LanguageContext.jsx'
import { usePermintaanAktif } from './lib/usePermintaanAktif'
import { useRiwayat } from './lib/useRiwayat'
import { useJadwalMingguan } from './lib/useJadwalMingguan'
import { dengarkanNotifForeground, kirimNotifikasi, segarkanTokenNotifikasi, tampilkanNotifSaatTerbuka } from './lib/notifikasi'
import { usePresence } from './lib/usePresence'
import { usePesananSelesai } from './lib/usePesananSelesai'
import LoginPage from './pages/LoginPage.jsx'
import TransisiDemo from './components/TransisiDemo.jsx'
import { tampilkanMaintenance } from './lib/transisiDemo'
import { bacaMaintenance, perangkatPemilik, tandaiPerangkatPemilik } from './lib/maintenance'
import { ROLE, TARIF_PER_RIDE, STATUS_BAYAR, STATUS_PERMINTAAN } from './lib/constants'
import { kosongkanRiwayatChat } from './lib/useRiwayatChat'
import { ambilRekaman, hapusRekaman } from './lib/rekamPerjalanan'

// Lazy-load: Ojek & Penumpang gak pernah kepake bareng dalam satu sesi
// (dipilih berdasarkan role sekali login), jadi gak perlu ikut kebawa
// di bundle awal punya peran yang satunya (termasuk Leaflet/peta yang
// lumayan berat, cuma dipake di dalem 2 komponen ini).
const OjekView = lazy(() => import('./pages/OjekView.jsx'))
const PenumpangView = lazy(() => import('./pages/PenumpangView.jsx'))

function tanggalLokalHariIni() {
  const d = new Date()
  const tahun = d.getFullYear()
  const bulan = String(d.getMonth() + 1).padStart(2, '0')
  const tanggal = String(d.getDate()).padStart(2, '0')
  return `${tahun}-${bulan}-${tanggal}`
}

export default function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <AppIsi />
        {/* layar welcome akun demo: di atas halaman login maupun app demo, jadi tetap tampil saat halamannya berganti */}
        <TransisiDemo />
      </LanguageProvider>
    </AuthProvider>
  )
}

function AppIsi() {
  const { user, role, isDemo, logout } = useAuth()
  const { permintaan, kirimGo, terima, tolak, selesai, batal, ubahStatusOjek } = usePermintaanAktif()
  const { riwayat, siap: riwayatSiap, tambahRiwayat, tandaiLunas, hapusRiwayat, editRiwayat } = useRiwayat()
  const { jadwal: jadwalMingguan, simpanJadwal, tandaiSelesai: tandaiSelesaiJadwal, akhiriMinggu } = useJadwalMingguan()
  const { data: notifSelesaiData, tandaiSelesai, hapusNotifSelesai } = usePesananSelesai()
  usePresence(role)

  // Riwayat chat dikosongkan begitu perjalanan yang tadinya berjalan berakhir (selesai atau batal).
  const statusSebelumnya = useRef(null)
  useEffect(() => {
    const status = permintaan?.status ?? null
    if (statusSebelumnya.current === STATUS_PERMINTAAN.DITERIMA && status !== STATUS_PERMINTAAN.DITERIMA) {
      kosongkanRiwayatChat()
    }
    statusSebelumnya.current = status
  }, [permintaan?.status])

  useEffect(() => {
    dengarkanNotifForeground(tampilkanNotifSaatTerbuka)
  }, [])

  // Token push disegarkan saat app dibuka dan tiap kali kembali ke layar.
  useEffect(() => {
    if (!user || !role || isDemo) return
    const segarkan = () => {
      if (document.visibilityState === 'visible') segarkanTokenNotifikasi(user.uid, role)
    }
    segarkan()
    document.addEventListener('visibilitychange', segarkan)
    return () => document.removeEventListener('visibilitychange', segarkan)
  }, [user, role, isDemo])

  // Perangkat yang dipakai login akun ojek ditandai sebagai milik pemilik: demo tetap bisa dibuka saat maintenance.
  useEffect(() => {
    if (user && !isDemo && role === ROLE.OJEK) tandaiPerangkatPemilik()
  }, [user, role, isDemo])

  // Demo yang sudah terbuka (atau dibuka ulang) diperiksa juga: pengunjung melihat layar maintenance, perangkat pemilik
  // hanya diberi label pengingat.
  const [labelMaintenance, setLabelMaintenance] = useState(false)
  const refLogout = useRef(logout)
  refLogout.current = logout
  useEffect(() => {
    setLabelMaintenance(false)
    if (!user || !isDemo) return undefined
    let batal = false
    async function periksa() {
      if (document.visibilityState !== 'visible') return
      const nyala = await bacaMaintenance()
      if (batal || nyala === null) return
      if (perangkatPemilik()) setLabelMaintenance(nyala)
      else if (nyala) tampilkanMaintenance(() => refLogout.current())
    }
    periksa()
    document.addEventListener('visibilitychange', periksa)
    return () => {
      batal = true
      document.removeEventListener('visibilitychange', periksa)
    }
  }, [user, isDemo])

  // Slide selesai: perjalanan ditutup dan penumpang diberi tahu. Catatan riwayat baru dibuat saat ojek menekan OK
  // di kartu MISSION COMPLETE (catatRiwayatSelesai), jadi info perjalanan dikembalikan untuk disimpan sementara.
  async function selesaikanRide() {
    if (!permintaan) return null
    const tanggal = tanggalLokalHariIni()
    // rekaman rute, status, dan chat diambil sebelum pesanan ditutup (chat dikosongkan begitu pesanan berakhir)
    const info = { tanggal, jam: new Date().toTimeString().slice(0, 5), aksi: permintaan.aksi, where: permintaan.where, tarif: Number(permintaan.tarif) || TARIF_PER_RIDE, rekaman: ambilRekaman(permintaan) }
    // Penulisan ke server tidak ditunggu: saat sinyal jelek, menunggu balasan server membuat pesanan belum terhapus
    // sementara kartu MISSION COMPLETE sudah ditutup, lalu layar geser-selesai muncul lagi. Firestore dan RTDB
    // menerapkan perubahan di HP seketika dan mengirimnya ke server begitu sinyal ada.
    selesai().catch((err) => console.error('Gagal menutup pesanan:', err))
    tandaiSelesai({ tanggal, tarif: info.tarif }).catch((err) => console.error('Gagal menandai selesai:', err))
    kirimNotifikasi(
      'penumpang',
      'Perjalanan Selesai! 🎉',
      `${permintaan.aksi === 'jemput' ? 'Jemput' : 'Antar'} · ${permintaan.where}`,
      'selesai'
    )
    hapusRekaman()
    return info
  }

  async function catatRiwayatSelesai(info) {
    if (!info) return
    const catatan = {
      tanggal: info.tanggal || tanggalLokalHariIni(),
      jam: info.jam || new Date().toTimeString().slice(0, 5),
      tarif: info.tarif || TARIF_PER_RIDE,
      statusBayar: STATUS_BAYAR.BELUM,
      aksi: info.aksi,
      where: info.where,
    }
    if (!info.rekaman) return tambahRiwayat(catatan)
    try {
      await tambahRiwayat({ ...catatan, rekaman: info.rekaman })
    } catch (err) {
      // rekaman ditolak (aturan atau ukuran): riwayatnya tetap harus tercatat
      console.error('Gagal menyimpan rekaman perjalanan:', err)
      await tambahRiwayat(catatan)
    }
  }

  if (user === undefined) {
    return <LoadingScreen />
  }

  if (!user) {
    return <LoginPage />
  }

  if (!role) {
    return (
      <div style={s.loading}>
        <p>Akun ini belum terdaftar sebagai ojek atau penumpang.</p>
        <p style={s.uidDebug}>UID: {user.uid}</p>
        <button style={s.logoutBtn} onClick={logout}>Keluar</button>
      </div>
    )
  }

  return (
    <Suspense fallback={<LoadingScreen />}>
      {labelMaintenance && <div style={s.labelMaintenance} role="status">MAINTENANCE ON</div>}
      {role === ROLE.OJEK ? (
        <OjekView
          permintaan={permintaan}
          riwayat={riwayat}
          riwayatSiap={riwayatSiap}
          jadwalMingguan={jadwalMingguan}
          onTandaiSelesaiJadwal={tandaiSelesaiJadwal}
          simpanJadwal={simpanJadwal}
          onAkhiriMinggu={akhiriMinggu}
          onTerima={terima}
          onTolak={tolak}
          onUbahStatus={ubahStatusOjek}
          onSelesai={selesaikanRide}
          onCatatRiwayat={catatRiwayatSelesai}
          onTandaiLunas={tandaiLunas}
          onHapusRiwayat={hapusRiwayat}
          onEditRiwayat={editRiwayat}
        />
      ) : (
        <PenumpangView
          permintaanAktif={permintaan}
          riwayat={riwayat}
          riwayatSiap={riwayatSiap}
          jadwalMingguan={jadwalMingguan}
          simpanJadwal={simpanJadwal}
          kirimGo={kirimGo}
          onBatal={batal}
          notifSelesaiData={notifSelesaiData}
          onDismissNotifSelesai={hapusNotifSelesai}
        />
      )}
    </Suspense>
  )
}

const BAR_LOADING = [0, 1, 2, 3, 4, 5, 6]

function LoadingScreen() {
  return (
    <div style={s.loading}>
      <div style={s.loadingEyebrow}>GO-YAN</div>
      <div aria-hidden="true">
        <div style={s.eqRow}>
          {BAR_LOADING.map((i) => (
            <span key={i} className="eq-bar" style={{ ...s.eqBar, animationDelay: `${(i % 4) * 0.12}s` }} />
          ))}
        </div>
        {/* pantulan: salinan bar yang dibalik, diperpendek, dan memudar ke bawah; animasinya sama persis dengan bar di atasnya */}
        <div style={s.eqPantul}>
          <div style={s.eqRowPantul}>
            {BAR_LOADING.map((i) => (
              <span key={i} className="eq-bar" style={{ ...s.eqBar, boxShadow: 'none', animationDelay: `${(i % 4) * 0.12}s` }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

const s = {
  // pengingat untuk pemilik: mode maintenance masih nyala
  labelMaintenance: {
    position: 'fixed',
    top: 'calc(var(--safe-top, 0px) + 4px)',
    right: 'max(14px, calc((100vw - 430px) / 2 + 14px))',
    zIndex: 8000,
    pointerEvents: 'none',
    whiteSpace: 'nowrap',
    background: '#FFD23F',
    color: '#111',
    fontFamily: 'var(--font-data)',
    fontSize: 8,
    fontWeight: 700,
    letterSpacing: '0.04em',
    padding: '3px 6px',
  },
  loading: {
    minHeight: 'var(--app-height, 100dvh)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    color: 'var(--text-dim)',
    fontSize: 14,
    padding: 24,
    textAlign: 'center',
  },
  loadingEyebrow: {
    fontFamily: 'var(--font-judul)',
    fontSize: 20,
    letterSpacing: '1px',
    color: 'var(--glow-blue)',
    textShadow: '0 0 8px var(--glow-blue-mid)',
  },
  eqRow: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 5,
    height: 26,
  },
  eqBar: {
    width: 6,
    height: 26,
    borderRadius: 0,
    background: 'var(--glow-blue)',
    boxShadow: '0 0 6px var(--glow-blue-mid)',
  },
  // pantulan: baris bar dibalik terhadap tepi BAWAHnya (jadi hasilnya jatuh ke bawah) dan diperpendek setengah. Barisnya
  // ditaruh di atas pembungkus (top: -26) supaya tepi bawahnya tepat di tepi atas pembungkus.
  eqPantul: {
    position: 'relative',
    height: 13,
    overflow: 'hidden',
    marginTop: 3,
    opacity: 0.35,
    WebkitMaskImage: 'linear-gradient(to bottom, #000, transparent)',
    maskImage: 'linear-gradient(to bottom, #000, transparent)',
  },
  eqRowPantul: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -26,
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 5,
    height: 26,
    transform: 'scaleY(-0.5)',
    transformOrigin: 'bottom',
  },
  uidDebug: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: 'var(--text-dim)',
    background: 'var(--surface)',
    border: '1px solid var(--line)',
    borderRadius: 0,
    padding: '8px 12px',
    userSelect: 'all',
  },
  logoutBtn: {
    background: 'var(--surface)',
    border: '1px solid var(--line)',
    borderRadius: 0,
    padding: '10px 18px',
    color: 'var(--text)',
    fontSize: 13.5,
  },
}
