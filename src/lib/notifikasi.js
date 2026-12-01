import { doc, setDoc, deleteDoc, getDoc } from 'firebase/firestore'
import { db, auth, getMessagingInstance } from './firebase'
import { catat } from './debugLog'

const VAPID_KEY = import.meta.env.VITE_FB_VAPID_KEY

// Penanda bahwa notifikasi dinyalakan di HP ini. Pengaturan perangkat, jadi sengaja tidak dihapus saat logout.
const kunciNyala = (uid) => `goyan:notif-nyala:${uid}`
const bacaNyala = (uid) => {
  try { return localStorage.getItem(kunciNyala(uid)) === '1' } catch { return false }
}
const simpanNyala = (uid, nyala) => {
  try {
    if (nyala) localStorage.setItem(kunciNyala(uid), '1')
    else localStorage.removeItem(kunciNyala(uid))
  } catch { /* abaikan */ }
}

async function ambilToken(messaging) {
  const { getToken } = await import('firebase/messaging')
  await navigator.serviceWorker.register('/firebase-messaging-sw.js')
  // ditunggu sampai aktif: saat pertama kali dipasang, langganan push gagal kalau service worker belum aktif
  const registration = await navigator.serviceWorker.ready
  return getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration })
}

async function simpanToken(uid, role, token) {
  await setDoc(doc(db, 'pushTokens', uid), { token, role, updatedAt: Date.now() })
  simpanNyala(uid, true)
}

export async function mintaIzinDanSimpanToken(uid, role) {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { berhasil: false, alasan: 'Browser ini gak dukung notifikasi.' }
  }

  const izin = await Notification.requestPermission()
  if (izin !== 'granted') {
    return { berhasil: false, alasan: 'Izin notifikasi ditolak.' }
  }

  const messaging = await getMessagingInstance()
  if (!messaging) {
    return {
      berhasil: false,
      alasan: 'Browser ini gak dukung push notification. Di iPhone, app harus di-install ke Home Screen dulu (Add to Home Screen).',
    }
  }

  try {
    const token = await ambilToken(messaging)

    if (!token) {
      return { berhasil: false, alasan: 'Gagal dapetin token notifikasi.' }
    }

    await simpanToken(uid, role, token)

    return { berhasil: true }
  } catch (err) {
    return { berhasil: false, alasan: err.message }
  }
}

// Token push bisa berganti atau kedaluwarsa. Dipanggil tiap app dibuka supaya token yang tersimpan tetap yang berlaku,
// tanpa meminta izin lagi.
export async function segarkanTokenNotifikasi(uid, role) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return

    // HP yang menyalakan notifikasi sebelum ada penanda: hanya diambil alih kalau token tersimpan memang miliknya
    let tersimpan = null
    if (!bacaNyala(uid)) {
      const snap = await getDoc(doc(db, 'pushTokens', uid))
      if (!snap.exists()) return
      tersimpan = snap.data().token
    }

    const messaging = await getMessagingInstance()
    if (!messaging) return
    const token = await ambilToken(messaging)
    if (!token || (tersimpan && token !== tersimpan)) return
    await simpanToken(uid, role, token)
  } catch (err) {
    catat('notif: gagal segarkan token', err.message)
  }
}

// Selama app terbuka, Firebase menyerahkan push ke app dan tidak menampilkan apa pun, jadi ditampilkan di sini.
// Pesan chat dilewati karena bubble-nya sudah terlihat di layar.
export async function tampilkanNotifSaatTerbuka(payload) {
  const { title, body = '', type, tag = 'go-yan-umum' } = payload.data || {}
  if (!title || type === 'pesan' || Notification.permission !== 'granted') return
  try {
    const registration = await navigator.serviceWorker.ready
    await registration.showNotification(title, {
      body,
      icon: '/icons/spidericon.png',
      badge: '/icons/spidericon.png',
      tag,
      renotify: true,
    })
  } catch (err) {
    catat('notif: gagal tampil', err.message)
  }
}

export function dengarkanNotifForeground(callback) {
  getMessagingInstance().then(async (messaging) => {
    if (!messaging) return
    const { onMessage } = await import('firebase/messaging')
    onMessage(messaging, callback)
  })
}

export async function cekStatusNotifikasi(uid) {
  try {
    const snap = await getDoc(doc(db, 'pushTokens', uid))
    return snap.exists()
  } catch {
    return false
  }
}

export async function matikanNotifikasi(uid) {
  try {
    await deleteDoc(doc(db, 'pushTokens', uid))
    simpanNyala(uid, false)
    return { berhasil: true }
  } catch (err) {
    return { berhasil: false, alasan: err.message }
  }
}

// Dicoba sampai 3 kali kalau jaringan putus atau server error. `keepalive` membuat kiriman tetap jalan walau app
// langsung ditutup atau layar dikunci. Kiriman ganda aman karena notifikasi bertag sama saling menggantikan.
export async function kirimNotifikasi(targetRole, title, body, type = 'umum', tag = type) {
  for (let coba = 1; coba <= 3; coba++) {
    try {
      const token = await auth?.currentUser?.getIdToken()
      if (!token) return

      const res = await fetch('/api/send-notification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ targetRole, title, body, type, tag }),
        keepalive: true,
      })
      const hasil = await res.json().catch(() => null)
      catat('notif', type, res.status, JSON.stringify(hasil))
      if (res.status < 500) return
    } catch (err) {
      catat('notif: gagal kirim', type, err.message)
    }
    if (coba < 3) await new Promise((lanjut) => setTimeout(lanjut, coba * 1500))
  }
}
