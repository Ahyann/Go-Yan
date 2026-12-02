import { useEffect, useMemo } from 'react'
import { ref, set, remove } from 'firebase/database'
import { rtdb } from './firebase'
import { rtdbPath } from './demoPath'
import { useAuth } from '../context/AuthContext.jsx'
import { ringkasGaris } from './useRute'

// Ojek menulis rutenya (garis yang diringkas, jarak, waktu, tujuan) ke `rute/ojek` supaya Fajri bisa ikut melihat
// navigasinya. Dihapus saat rute hilang (misi selesai atau lokasi mati).
export function useBagikanRute(rute, tujuan) {
  const { user, isDemo } = useAuth()
  const RUTE_REF = useMemo(() => ref(rtdb, rtdbPath('rute/ojek', isDemo)), [isDemo])

  useEffect(() => {
    if (!user || !rute) return
    set(RUTE_REF, {
      garis: ringkasGaris(rute.garis),
      jarak: Math.round(rute.jarak),
      durasi: Math.round(rute.durasi),
      tujuan: tujuan || null,
      pada: Date.now(),
    }).catch(() => { /* aturan RTDB mungkin belum mengizinkan jalur rute: abaikan */ })
  }, [user, rute, tujuan, RUTE_REF])

  useEffect(() => {
    if (!user || rute) return
    remove(RUTE_REF).catch(() => {})
  }, [user, rute, RUTE_REF])

  // komponen dilepas (misi selesai atau pindah akun): rute ikut dihapus
  useEffect(() => () => { remove(RUTE_REF).catch(() => {}) }, [RUTE_REF])
}
