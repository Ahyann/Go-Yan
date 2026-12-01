import { useEffect } from 'react'
import { ref, set, onDisconnect, onValue, remove } from 'firebase/database'
import { rtdb } from './firebase'
import { rtdbPath } from './demoPath'
import { useAuth } from '../context/AuthContext.jsx'

export function usePresence(role) {
  const { user, isDemo } = useAuth()

  useEffect(() => {
    if (!role) return
    const presenceRef = ref(rtdb, rtdbPath(`presence/${role}`, isDemo, user?.uid))

    function updatePresence() {
      set(presenceRef, document.visibilityState === 'visible')
    }

    // onDisconnect hanya berlaku sekali per sambungan, jadi dipasang ulang tiap tersambung lagi. Kalau tidak, status
    // "app terbuka" bisa tersangkut dan semua notifikasi chat ke akun ini dilewati.
    const lepasSambungan = onValue(ref(rtdb, '.info/connected'), (snap) => {
      if (snap.val() !== true) return
      onDisconnect(presenceRef).remove().then(updatePresence)
    })

    document.addEventListener('visibilitychange', updatePresence)
    window.addEventListener('focus', updatePresence)
    window.addEventListener('blur', updatePresence)

    return () => {
      lepasSambungan()
      document.removeEventListener('visibilitychange', updatePresence)
      window.removeEventListener('focus', updatePresence)
      window.removeEventListener('blur', updatePresence)
      remove(presenceRef)
    }
  }, [role, isDemo, user?.uid])
}