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

export function adaJadwalAktif(jadwal) {
  return Object.values(jadwal || {}).some((h) => h?.antar?.aktif || h?.jemput?.aktif)
}

export function useJadwalMingguan() {
  const { user, isDemo } = useAuth()
  const [jadwal, setJadwal] = useState(undefined)
  const REF = useMemo(
    () => doc(db, 'state', firestoreId('jadwalMingguan', isDemo, user?.uid)),
    [isDemo, user?.uid]
  )

  useEffect(() => {
    if (!user) return

    // Jadwal tidak direset otomatis: tetap tampil sampai diubah, dikosongkan, atau minggunya diakhiri
    const berhentiDengar = onSnapshot(REF, (snap) => {
      setJadwal(snap.exists() ? { ...KOSONG, ...snap.data() } : { ...KOSONG })
    })
    return berhentiDengar
  }, [user, REF])

  async function simpanJadwal(dataBaru) {
    // Jadwal yang disimpan ulang sesudah minggunya diakhiri dianggap minggu baru: tanda selesai dan centang tiap hari
    // tidak ikut terbawa. kodeMinggu (sisa data lama dari zaman reset mingguan) ikut dibuang.
    const { diakhiri, kodeMinggu, ...isi } = dataBaru
    if (diakhiri) Object.keys(KOSONG).forEach((hari) => { if (isi[hari]) isi[hari] = { ...isi[hari], selesai: false } })
    await setDoc(REF, isi)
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