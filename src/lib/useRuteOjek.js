import { useEffect, useMemo, useState } from 'react'
import { ref, onValue } from 'firebase/database'
import { rtdb } from './firebase'
import { rtdbPath } from './demoPath'
import { useAuth } from '../context/AuthContext.jsx'

// Dipakai akun Fajri: rute yang ditulis ojek ke `rute/ojek` (lihat useBagikanRute). Rute dianggap basi kalau ojek sudah
// lama tidak memperbaruinya (aplikasinya ditutup atau lokasinya mati).
const BASI_MS = 120000

export function useRuteOjek() {
  const { user, isDemo } = useAuth()
  const [data, setData] = useState(null)
  const [sekarang, setSekarang] = useState(() => Date.now())
  const RUTE_REF = useMemo(() => ref(rtdb, rtdbPath('rute/ojek', isDemo)), [isDemo])

  useEffect(() => {
    if (!user) return undefined
    const berhenti = onValue(
      RUTE_REF,
      (snap) => setData(snap.exists() ? snap.val() : null),
      () => setData(null)
    )
    return berhenti
  }, [user, RUTE_REF])

  // cek kebasian secara berkala, karena kalau ojek berhenti menulis tidak ada data baru yang memicu render
  useEffect(() => {
    if (!data) return undefined
    const pewaktu = setInterval(() => setSekarang(Date.now()), 15000)
    return () => clearInterval(pewaktu)
  }, [data])

  return useMemo(() => {
    if (!data?.garis?.length || !data.pada || sekarang - data.pada > BASI_MS) return null
    return {
      garis: Object.values(data.garis).filter((p) => Array.isArray(p) || (p && typeof p === 'object')).map((p) => (Array.isArray(p) ? p : Object.values(p))),
      jarak: Number(data.jarak) || 0,
      durasi: Number(data.durasi) || 0,
      tujuan: data.tujuan || null,
    }
  }, [data, sekarang])
}
