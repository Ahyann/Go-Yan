import { useEffect, useMemo, useState } from 'react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from './firebase'
import { firestoreId } from './demoPath'
import { useAuth } from '../context/AuthContext.jsx'

const KOSONG = {
  senin: { antar: { aktif: false, jam: '' }, jemput: { aktif: false, jam: '' }, selesai: false },
  selasa: { antar: { aktif: false, jam: '' }, jemput: { aktif: false, jam: '' }, selesai: false },
  rabu: { antar: { aktif: false, jam: '' }, jemput: { aktif: false, jam: '' }, selesai: false },
  kamis: { antar: { aktif: false, jam: '' }, jemput: { aktif: false, jam: '' }, selesai: false },
  jumat: { antar: { aktif: false, jam: '' }, jemput: { aktif: false, jam: '' }, selesai: false },
  sabtu: { antar: { aktif: false, jam: '' }, jemput: { aktif: false, jam: '' }, selesai: false },
  minggu: { antar: { aktif: false, jam: '' }, jemput: { aktif: false, jam: '' }, selesai: false },
}

// Kode minggu = tanggal hari Seninnya (jam HP). geser 1 = minggu depan.
export function kodeMinggu(geser = 0, sekarang = new Date()) {
  const d = new Date(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate())
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + geser * 7)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Isi dokumen jadwal menjadi jadwal yang ditampilkan. Jadwal milik minggu yang sudah lewat dianggap kosong (reset Senin
// 00:00). Jadwal yang dibuat sesudah minggunya diakhiri berkode minggu depan, jadi lolos dari reset itu.
// Data tanpa kode (disimpan saat reset sempat dimatikan) tetap ditampilkan sampai disimpan ulang.
function bacaJadwal(data, mingguIni) {
  if (!data || (data.kodeMinggu && data.kodeMinggu < mingguIni)) return { ...KOSONG }
  return { ...KOSONG, ...data, mingguDepan: Boolean(data.kodeMinggu && data.kodeMinggu > mingguIni) }
}

export function adaJadwalAktif(jadwal) {
  return Object.values(jadwal || {}).some((h) => h?.antar?.aktif || h?.jemput?.aktif)
}

export function useJadwalMingguan() {
  const { user, isDemo } = useAuth()
  // undefined: belum terjawab server; null: dokumennya belum ada
  const [data, setData] = useState(undefined)
  const [mingguIni, setMingguIni] = useState(() => kodeMinggu())
  const REF = useMemo(
    () => doc(db, 'state', firestoreId('jadwalMingguan', isDemo, user?.uid)),
    [isDemo, user?.uid]
  )

  useEffect(() => {
    if (!user) return

    const berhentiDengar = onSnapshot(REF, (snap) => {
      setData(snap.exists() ? snap.data() : null)
    })
    return berhentiDengar
  }, [user, REF])

  // App yang tetap terbuka melewati Senin 00:00 ikut direset, begitu juga saat app dibangunkan lagi
  useEffect(() => {
    const cek = () => setMingguIni(kodeMinggu())
    const id = setInterval(cek, 30000)
    document.addEventListener('visibilitychange', cek)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', cek) }
  }, [])

  const jadwal = useMemo(() => (data === undefined ? undefined : bacaJadwal(data, mingguIni)), [data, mingguIni])

  async function simpanJadwal(dataBaru) {
    const { diakhiri, mingguDepan, kodeMinggu: kodeLama, ...isi } = dataBaru
    const sekarang = kodeMinggu()
    // sesudah minggunya diakhiri: ini jadwal minggu depan, centang tiap hari mulai kosong. Jadwal minggu depan yang
    // diubah lagi tetap milik minggu depan.
    const sesudahDiakhiri = Boolean(jadwal?.diakhiri)
    if (sesudahDiakhiri) Object.keys(KOSONG).forEach((hari) => { if (isi[hari]) isi[hari] = { ...isi[hari], selesai: false } })
    const kode = sesudahDiakhiri ? kodeMinggu(1) : data?.kodeMinggu > sekarang ? data.kodeMinggu : sekarang
    await setDoc(REF, { ...isi, kodeMinggu: kode })
  }

  // Minggu ini ditandai selesai (atau dibuka lagi). Jadwalnya tetap tersimpan.
  async function akhiriMinggu(nilai) {
    await setDoc(REF, { diakhiri: nilai ? Date.now() : false }, { merge: true })
  }

  async function tandaiSelesai(hari, nilaiBaru) {
    await setDoc(REF, { [hari]: { selesai: nilaiBaru } }, { merge: true })
  }

  return { jadwal, simpanJadwal, tandaiSelesai, akhiriMinggu }
}